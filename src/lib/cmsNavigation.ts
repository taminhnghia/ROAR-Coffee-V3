export type CmsMenuLocation = 'header' | 'header_quickbar' | 'footer_explore' | 'footer_support';

export interface CmsSubMenuItem {
  id: string;
  labelVi: string;
  labelEn: string;
  path: string;
  groupVi?: string;
  groupEn?: string;
  highlight?: boolean;
  visible: boolean;
  openInNewTab?: boolean;
}

export interface CmsMenuItem {
  id: string;
  location: CmsMenuLocation;
  labelVi: string;
  labelEn: string;
  path: string;
  visible: boolean;
  openInNewTab?: boolean;
  children?: CmsSubMenuItem[];
}

export interface CmsCategoryItem {
  id: string;
  slug: string;
  nameVi: string;
  nameEn: string;
  type: 'product' | 'journal';
  parentId?: string;
  descriptionVi: string;
  descriptionEn: string;
  visible: boolean;
}

export const DEFAULT_CMS_MENUS: CmsMenuItem[] = [
  // Header Primary Navigation (Level 1 + Level 2 Mega-Menu & Mobile Submenus)
  {
    id: 'm-home',
    location: 'header',
    labelVi: 'Trang chủ',
    labelEn: 'Home',
    path: '/',
    visible: true,
    children: [],
  },
  {
    id: 'm-coffee',
    location: 'header',
    labelVi: 'Cà phê',
    labelEn: 'Coffee',
    path: '/shop',
    visible: true,
    children: [
      // Group 1: Cà Phê Rang Xay (Full 14 Roasted Coffee Lines)
      {
        id: 'm-coffee-robusta-hb',
        labelVi: 'Robusta House Blend',
        labelEn: 'Robusta House Blend',
        path: '/product/robusta-house-blend',
        groupVi: 'Cà Phê Rang Xay',
        groupEn: 'Roasted Coffee',
        visible: true,
      },
      {
        id: 'm-coffee-arabica-sel',
        labelVi: 'Arabica Selection',
        labelEn: 'Arabica Selection',
        path: '/product/arabica-selection',
        groupVi: 'Cà Phê Rang Xay',
        groupEn: 'Roasted Coffee',
        visible: true,
      },
      {
        id: 'm-coffee-roar-dam',
        labelVi: 'ROAR Đậm (Linh vật Hổ)',
        labelEn: 'ROAR Đậm Bold (Tiger)',
        path: '/product/roar-dam-bold',
        groupVi: 'Cà Phê Rang Xay',
        groupEn: 'Roasted Coffee',
        visible: true,
      },
      {
        id: 'm-coffee-roar-phin',
        labelVi: 'ROAR Phin (Linh vật Sư Tử)',
        labelEn: 'ROAR Phin Heritage (Lion)',
        path: '/product/roar-phin-heritage',
        groupVi: 'Cà Phê Rang Xay',
        groupEn: 'Roasted Coffee',
        visible: true,
      },
      {
        id: 'm-coffee-espresso',
        labelVi: 'ROAR Espresso (Linh vật Cáo)',
        labelEn: 'ROAR Espresso (Fox)',
        path: '/product/roar-espresso',
        groupVi: 'Cà Phê Rang Xay',
        groupEn: 'Roasted Coffee',
        visible: true,
      },
      {
        id: 'm-coffee-espresso-gold',
        labelVi: 'ROAR Espresso Gold (Đại Bàng)',
        labelEn: 'ROAR Espresso Gold (Eagle)',
        path: '/product/roar-espresso-gold',
        groupVi: 'Cà Phê Rang Xay',
        groupEn: 'Roasted Coffee',
        visible: true,
      },
      {
        id: 'm-coffee-roar-wolf',
        labelVi: 'ROAR Sói Bền Bỉ 500g (Sói)',
        labelEn: 'ROAR Enduring Wolf 500g',
        path: '/product/roar-soi-ben-bi',
        groupVi: 'Cà Phê Rang Xay',
        groupEn: 'Roasted Coffee',
        visible: true,
      },
      {
        id: 'm-coffee-roar-owl',
        labelVi: 'ROAR Cú Mèo Thanh Tao 500g',
        labelEn: 'ROAR Serene Owl 500g (Pour-Over)',
        path: '/product/roar-cu-meo-thanh-tao',
        groupVi: 'Cà Phê Rang Xay',
        groupEn: 'Roasted Coffee',
        visible: true,
      },
      {
        id: 'm-coffee-roar-dragon',
        labelVi: 'ROAR Rồng Thăng Long 500g',
        labelEn: 'ROAR Imperial Dragon 500g',
        path: '/product/roar-rong-thang-long',
        groupVi: 'Cà Phê Rang Xay',
        groupEn: 'Roasted Coffee',
        visible: true,
      },
      {
        id: 'm-coffee-sig-reserve',
        labelVi: 'Signature Reserve (Báo Đen)',
        labelEn: 'Signature Reserve (Panther)',
        path: '/signature-reserve',
        groupVi: 'Cà Phê Rang Xay',
        groupEn: 'Roasted Coffee',
        highlight: true,
        visible: true,
      },
      {
        id: 'm-coffee-rx-dam-500g',
        labelVi: 'Cà Phê Rang Xay Đậm 500g',
        labelEn: 'Roasted Ground Bold 500g',
        path: '/product/ca-phe-rang-xay-dam-500g',
        groupVi: 'Cà Phê Rang Xay',
        groupEn: 'Roasted Coffee',
        visible: true,
      },
      {
        id: 'm-coffee-rx-hai-hoa-500g',
        labelVi: 'Cà Phê Rang Xay Hài Hoà 500g',
        labelEn: 'Roasted Ground Balanced 500g',
        path: '/product/ca-phe-rang-xay-hai-hoa-500g',
        groupVi: 'Cà Phê Rang Xay',
        groupEn: 'Roasted Coffee',
        visible: true,
      },
      {
        id: 'm-coffee-rx-thom-500g',
        labelVi: 'Cà Phê Rang Xay Thơm 500g',
        labelEn: 'Roasted Ground Aromatic 500g',
        path: '/product/ca-phe-rang-xay-thom-500g',
        groupVi: 'Cà Phê Rang Xay',
        groupEn: 'Roasted Coffee',
        visible: true,
      },
      {
        id: 'm-coffee-rx-espresso-500g',
        labelVi: 'Cà Phê Rang Xay Espresso 500g',
        labelEn: 'Roasted Ground Espresso 500g',
        path: '/product/ca-phe-rang-xay-espresso-500g',
        groupVi: 'Cà Phê Rang Xay',
        groupEn: 'Roasted Coffee',
        visible: true,
      },
      {
        id: 'm-coffee-all-roasted',
        labelVi: 'Tất cả dòng Cà Phê Rang Xay →',
        labelEn: 'All Roasted Collections →',
        path: '/coffee/roasted',
        groupVi: 'Cà Phê Rang Xay',
        groupEn: 'Roasted Coffee',
        highlight: true,
        visible: true,
      },

      // Group 2: Cà Phê Hạt Rang (Dedicated Category)
      {
        id: 'm-beans-robusta',
        labelVi: 'Hạt Rang Robusta Nguyên Chất',
        labelEn: 'Whole Roasted Robusta',
        path: '/coffee/roasted-beans?q=robusta',
        groupVi: 'Cà Phê Hạt Rang',
        groupEn: 'Roasted Coffee Beans',
        visible: true,
      },
      {
        id: 'm-beans-arabica',
        labelVi: 'Hạt Rang Arabica Cầu Đất',
        labelEn: 'Whole Roasted Arabica',
        path: '/coffee/roasted-beans?q=arabica',
        groupVi: 'Cà Phê Hạt Rang',
        groupEn: 'Roasted Coffee Beans',
        visible: true,
      },
      {
        id: 'm-beans-culi',
        labelVi: 'Hạt Rang Culi Thượng Hạng',
        labelEn: 'Whole Roasted Culi Peaberry',
        path: '/coffee/roasted-beans?q=culi',
        groupVi: 'Cà Phê Hạt Rang',
        groupEn: 'Roasted Coffee Beans',
        visible: true,
      },
      {
        id: 'm-beans-espresso',
        labelVi: 'Hạt Pha Máy Espresso (Quán)',
        labelEn: 'Espresso Machine Beans',
        path: '/coffee/roasted-beans?q=espresso',
        groupVi: 'Cà Phê Hạt Rang',
        groupEn: 'Roasted Coffee Beans',
        visible: true,
      },
      {
        id: 'm-coffee-roasted-beans',
        labelVi: 'Tất cả Cà Phê Hạt Rang (Bảng giá kg) →',
        labelEn: 'All Roasted Beans (Kg Tiers) →',
        path: '/coffee/roasted-beans',
        groupVi: 'Cà Phê Hạt Rang',
        groupEn: 'Roasted Coffee Beans',
        highlight: true,
        visible: true,
      },

      // Group 2: Cà Phê Nhân Xanh
      {
        id: 'm-green-robusta',
        labelVi: 'Robusta Nhân Xanh',
        labelEn: 'Green Robusta',
        path: '/coffee/green-coffee?type=Robusta',
        groupVi: 'Cà Phê Nhân Xanh',
        groupEn: 'Green Coffee Beans',
        visible: true,
      },
      {
        id: 'm-green-arabica',
        labelVi: 'Arabica Nhân Xanh',
        labelEn: 'Green Arabica',
        path: '/coffee/green-coffee?type=Arabica',
        groupVi: 'Cà Phê Nhân Xanh',
        groupEn: 'Green Coffee Beans',
        visible: true,
      },
      {
        id: 'm-green-culi',
        labelVi: 'Culi (Hạt tròn / Peaberry)',
        labelEn: 'Culi / Peaberry',
        path: '/coffee/green-coffee?type=Culi',
        groupVi: 'Cà Phê Nhân Xanh',
        groupEn: 'Green Coffee Beans',
        visible: true,
      },
      {
        id: 'm-green-s14',
        labelVi: 'Cỡ sàng S14',
        labelEn: 'Screen S14',
        path: '/coffee/green-coffee?screen=S14',
        groupVi: 'Cà Phê Nhân Xanh',
        groupEn: 'Green Coffee Beans',
        visible: true,
      },
      {
        id: 'm-green-s16',
        labelVi: 'Cỡ sàng S16',
        labelEn: 'Screen S16',
        path: '/coffee/green-coffee?screen=S16',
        groupVi: 'Cà Phê Nhân Xanh',
        groupEn: 'Green Coffee Beans',
        visible: true,
      },
      {
        id: 'm-green-s18',
        labelVi: 'Cỡ sàng S18',
        labelEn: 'Screen S18',
        path: '/coffee/green-coffee?screen=S18',
        groupVi: 'Cà Phê Nhân Xanh',
        groupEn: 'Green Coffee Beans',
        visible: true,
      },
      {
        id: 'm-green-nat',
        labelVi: 'Sơ chế Khô (Natural)',
        labelEn: 'Natural Process',
        path: '/coffee/green-coffee?proc=NAT',
        groupVi: 'Cà Phê Nhân Xanh',
        groupEn: 'Green Coffee Beans',
        visible: true,
      },
      {
        id: 'm-green-hon',
        labelVi: 'Sơ chế Mật ong (Honey)',
        labelEn: 'Honey Process',
        path: '/coffee/green-coffee?proc=HON',
        groupVi: 'Cà Phê Nhân Xanh',
        groupEn: 'Green Coffee Beans',
        visible: true,
      },
      {
        id: 'm-green-cbu',
        labelVi: 'Chế biến ướt (Washed / CBU)',
        labelEn: 'Washed / CBU',
        path: '/coffee/green-coffee?proc=CBU',
        groupVi: 'Cà Phê Nhân Xanh',
        groupEn: 'Green Coffee Beans',
        visible: true,
      },
      {
        id: 'm-green-matrix',
        labelVi: 'Mở Ma trận Nhân xanh (27 SKU) →',
        labelEn: 'Open 27-SKU Green Matrix →',
        path: '/coffee/green-beans',
        groupVi: 'Cà Phê Nhân Xanh',
        groupEn: 'Green Coffee Beans',
        highlight: true,
        visible: true,
      },

      // Group 3: Cà Phê Phin Giấy (Dedicated Subcategory)
      {
        id: 'm-drip-dam-vi',
        labelVi: 'Phin Giấy Đậm Vị (Đậm đà · Khởi năng lượng)',
        labelEn: 'Drip Bag Đậm Vị (Bold & Rich)',
        path: '/product/phin-giay-dam-vi',
        groupVi: 'Cà Phê Phin Giấy',
        groupEn: 'Drip Bag Coffee',
        visible: true,
      },
      {
        id: 'm-drip-gu-viet',
        labelVi: 'Phin Giấy Gu Việt (Chuẩn Phin truyền thống)',
        labelEn: 'Drip Bag Gu Việt (Classic Phin)',
        path: '/product/phin-giay-gu-viet',
        groupVi: 'Cà Phê Phin Giấy',
        groupEn: 'Drip Bag Coffee',
        visible: true,
      },
      {
        id: 'm-drip-vi-thanh',
        labelVi: 'Phin Giấy Vị Thanh (Êm dịu · Hương hoa quả)',
        labelEn: 'Drip Bag Vị Thanh (Smooth & Aromatic)',
        path: '/product/phin-giay-vi-thanh',
        groupVi: 'Cà Phê Phin Giấy',
        groupEn: 'Drip Bag Coffee',
        visible: true,
      },
      {
        id: 'm-drip-bag',
        labelVi: 'Tất cả Cà Phê Phin Giấy (Hộp 10 · Túi 30) →',
        labelEn: 'All Drip Bag Coffee (Box 10 · Pouch 30) →',
        path: '/coffee/ca-phe-phin-giay',
        groupVi: 'Cà Phê Phin Giấy',
        groupEn: 'Drip Bag Coffee',
        highlight: true,
        visible: true,
      },

      // Group 4: Cà Phê Hòa Tan
      {
        id: 'm-inst-silver',
        labelVi: 'Bộ sưu tập Hòa tan Silver',
        labelEn: 'Silver Collection',
        path: '/product/instant-silver-collection',
        groupVi: 'Cà Phê Hòa Tan',
        groupEn: 'Instant Coffee',
        visible: true,
      },
      {
        id: 'm-inst-gold',
        labelVi: 'Bộ sưu tập Hòa tan Gold',
        labelEn: 'Gold Collection',
        path: '/product/instant-gold-collection',
        groupVi: 'Cà Phê Hòa Tan',
        groupEn: 'Instant Coffee',
        visible: true,
      },
      {
        id: 'm-inst-all',
        labelVi: 'Xem tất cả Cà phê Hòa tan →',
        labelEn: 'All Instant Coffee →',
        path: '/coffee/instant',
        groupVi: 'Cà Phê Hòa Tan',
        groupEn: 'Instant Coffee',
        highlight: true,
        visible: true,
      },

      // Group 5: Tiêu Tây Nguyên (Dedicated Subcategory)
      {
        id: 'm-pepper-black-ground',
        labelVi: 'Tiêu Đen Xay Nguyên Chất (45g / 90g)',
        labelEn: 'Highland Ground Black Pepper (45g / 90g)',
        path: '/product/tieu-den-xay-90g',
        groupVi: 'Tiêu Tây Nguyên',
        groupEn: 'Highland Pepper',
        visible: true,
      },
      {
        id: 'm-pepper-white-ground',
        labelVi: 'Tiêu Sọ Xay Tây Nguyên (45g / 90g)',
        labelEn: 'Highland Ground White Pepper (45g / 90g)',
        path: '/product/tieu-den-so-90g',
        groupVi: 'Tiêu Tây Nguyên',
        groupEn: 'Highland Pepper',
        visible: true,
      },
      {
        id: 'm-pepper-black-grinder',
        labelVi: 'Tiêu Đen Hạt Cối Xay 70g',
        labelEn: 'Whole Black Pepper Grinder 70g',
        path: '/product/tieu-den-hat-coi-xay-70g',
        groupVi: 'Tiêu Tây Nguyên',
        groupEn: 'Highland Pepper',
        visible: true,
      },
      {
        id: 'm-pepper-white-grinder',
        labelVi: 'Tiêu Sọ Hạt Cối Xay 70g',
        labelEn: 'Whole White Pepper Grinder 70g',
        path: '/product/tieu-so-hat-coi-xay-70g',
        groupVi: 'Tiêu Tây Nguyên',
        groupEn: 'Highland Pepper',
        visible: true,
      },
      {
        id: 'm-spec-pepper',
        labelVi: 'Tất cả Tiêu Đen & Tiêu Sọ Tây Nguyên →',
        labelEn: 'All Highland Black & White Pepper →',
        path: '/coffee/pepper',
        groupVi: 'Tiêu Tây Nguyên',
        groupEn: 'Highland Pepper',
        highlight: true,
        visible: true,
      },

      // Group 5B: Hạt, Đồ ăn nhẹ & Cacao (22 SKUs · 44 Variants)
      {
        id: 'm-nuts-dm',
        labelVi: 'Điều rang muối vỏ lụa (ROAR-HT-DM)',
        labelEn: 'Salted Skin-on Cashews',
        path: '/product/dieu-rang-muoi-vo-lua',
        groupVi: 'Hạt, Đồ ăn nhẹ & Cacao',
        groupEn: 'Nuts, Snacks & Cacao',
        visible: true,
      },
      {
        id: 'm-nuts-dn',
        labelVi: 'Điều nguyên vị tách vỏ (ROAR-HT-DN)',
        labelEn: 'Plain Cashew Kernels',
        path: '/product/dieu-nguyen-vi-tach-vo',
        groupVi: 'Hạt, Đồ ăn nhẹ & Cacao',
        groupEn: 'Nuts, Snacks & Cacao',
        visible: true,
      },
      {
        id: 'm-nuts-mv23',
        labelVi: 'Mắc ca nứt vỏ size 23–26',
        labelEn: 'Cracked Macadamias 23–26',
        path: '/product/mac-ca-nut-vo-size-23-26',
        groupVi: 'Hạt, Đồ ăn nhẹ & Cacao',
        groupEn: 'Nuts, Snacks & Cacao',
        visible: true,
      },
      {
        id: 'm-nuts-mx5',
        labelVi: 'Hạt hỗn hợp 5 loại',
        labelEn: 'Five-Nut & Seed Mix',
        path: '/product/hat-hon-hop-5-loai',
        groupVi: 'Hạt, Đồ ăn nhẹ & Cacao',
        groupEn: 'Nuts, Snacks & Cacao',
        visible: true,
      },
      {
        id: 'm-nuts-fruit',
        labelVi: 'Trái cây sấy · Granola · Bánh hạt',
        labelEn: 'Dried Fruit · Granola · Nut Bites',
        path: '/coffee/hat-do-an-nhe-cacao?sub_group=Granola%20%26%20B%C3%A1nh%20h%E1%BA%A1t',
        groupVi: 'Hạt, Đồ ăn nhẹ & Cacao',
        groupEn: 'Nuts, Snacks & Cacao',
        visible: true,
      },
      {
        id: 'm-nuts-cacao',
        labelVi: 'Bột cacao nguyên chất 100%',
        labelEn: '100% Pure Cacao Powder',
        path: '/product/bot-cacao',
        groupVi: 'Hạt, Đồ ăn nhẹ & Cacao',
        groupEn: 'Nuts, Snacks & Cacao',
        visible: true,
      },
      {
        id: 'm-nuts-all',
        labelVi: 'Tất cả 22 sản phẩm Hạt, Đồ ăn nhẹ & Cacao →',
        labelEn: 'All 22 Nuts, Snacks & Cacao →',
        path: '/coffee/hat-do-an-nhe-cacao',
        groupVi: 'Hạt, Đồ ăn nhẹ & Cacao',
        groupEn: 'Nuts, Snacks & Cacao',
        highlight: true,
        visible: true,
      },

      // Group 6: Quà Tặng & Gift Voucher (Merchandise + Gift Vouchers)
      {
        id: 'm-merch-ly-su',
        labelVi: 'Ly Sứ ROAR Heritage 350ml',
        labelEn: 'ROAR Heritage Ceramic Mug 350ml',
        path: '/product/merch-ly-su-roar',
        groupVi: 'Quà Tặng & Gift Voucher',
        groupEn: 'Gifts & Gift Vouchers',
        visible: true,
      },
      {
        id: 'm-merch-phin',
        labelVi: 'Phin Cà Phê Nhôm Anodized ROAR',
        labelEn: 'ROAR Anodized Aluminum Phin Filter',
        path: '/product/merch-phin-ca-phe-roar',
        groupVi: 'Quà Tặng & Gift Voucher',
        groupEn: 'Gifts & Gift Vouchers',
        visible: true,
      },
      {
        id: 'm-merch-thermos',
        labelVi: 'Bình Giữ Nhiệt Inox 304 ROAR 500ml',
        labelEn: 'ROAR Vacuum Tumbler 500ml',
        path: '/product/merch-binh-giu-nhiet-roar',
        groupVi: 'Quà Tặng & Gift Voucher',
        groupEn: 'Gifts & Gift Vouchers',
        visible: true,
      },
      {
        id: 'm-merch-cap',
        labelVi: 'Nón Lưỡi Trai ROAR COFFEE®',
        labelEn: 'ROAR Embroidered Cotton Cap',
        path: '/product/merch-non-luoi-trai-roar',
        groupVi: 'Quà Tặng & Gift Voucher',
        groupEn: 'Gifts & Gift Vouchers',
        visible: true,
      },
      {
        id: 'm-merch-umbrella',
        labelVi: 'Dù Gập Tự Động 2 Chiều ROAR UV 50+',
        labelEn: 'ROAR Auto-Fold UV50+ Umbrella',
        path: '/product/merch-du-gap-tu-dong-roar',
        groupVi: 'Quà Tặng & Gift Voucher',
        groupEn: 'Gifts & Gift Vouchers',
        visible: true,
      },
      {
        id: 'm-merch-tote',
        labelVi: 'Túi Tote Canvas & Sổ Tay ROAR',
        labelEn: 'ROAR Canvas Tote & Tasting Notebook',
        path: '/product/merch-tui-tote-canvas-roar',
        groupVi: 'Quà Tặng & Gift Voucher',
        groupEn: 'Gifts & Gift Vouchers',
        visible: true,
      },
      {
        id: 'm-gift-voucher-50k',
        labelVi: 'Thẻ Quà Tặng 50.000đ',
        labelEn: 'Gift Voucher 50,000₫',
        path: '/product/gift-voucher-50k',
        groupVi: 'Quà Tặng & Gift Voucher',
        groupEn: 'Gifts & Gift Vouchers',
        visible: true,
      },
      {
        id: 'm-gift-voucher-100k',
        labelVi: 'Thẻ Quà Tặng 100.000đ',
        labelEn: 'Gift Voucher 100,000₫',
        path: '/product/gift-voucher-100k',
        groupVi: 'Quà Tặng & Gift Voucher',
        groupEn: 'Gifts & Gift Vouchers',
        visible: true,
      },
      {
        id: 'm-gift-voucher-500k',
        labelVi: 'Thẻ Quà Tặng 500.000đ',
        labelEn: 'Gift Voucher 500,000₫',
        path: '/product/gift-voucher-500k',
        groupVi: 'Quà Tặng & Gift Voucher',
        groupEn: 'Gifts & Gift Vouchers',
        visible: true,
      },
      {
        id: 'm-gift-voucher-1m',
        labelVi: 'Thẻ Quà Tặng 1.000.000đ',
        labelEn: 'Gift Voucher 1,000,000₫',
        path: '/product/gift-voucher-1m',
        groupVi: 'Quà Tặng & Gift Voucher',
        groupEn: 'Gifts & Gift Vouchers',
        visible: true,
      },
      {
        id: 'm-gift-custom-box',
        labelVi: 'Thiết Kế Hộp Quà & Thiệp Riêng',
        labelEn: 'Custom Gift Box & E-Card',
        path: '/hop-qua-tang',
        groupVi: 'Quà Tặng & Gift Voucher',
        groupEn: 'Gifts & Gift Vouchers',
        highlight: true,
        visible: true,
      },
      {
        id: 'm-gift-corporate',
        labelVi: 'Quà Tặng Doanh Nghiệp (Reserve)',
        labelEn: 'Corporate Reserve Gifting',
        path: '/signature-reserve#gifting',
        groupVi: 'Quà Tặng & Gift Voucher',
        groupEn: 'Gifts & Gift Vouchers',
        visible: true,
      },
      {
        id: 'm-spec-voucher',
        labelVi: 'Tất cả Quà Tặng & Gift Voucher →',
        labelEn: 'All Gifts & Gift Vouchers →',
        path: '/coffee/gift-vouchers',
        groupVi: 'Quà Tặng & Gift Voucher',
        groupEn: 'Gifts & Gift Vouchers',
        highlight: true,
        visible: true,
      },
    ],
  },
  {
    id: 'm-discover',
    location: 'header',
    labelVi: 'Khám phá',
    labelEn: 'Discover',
    path: '#discover',
    visible: true,
    children: [
      // Group 1: Bản sắc & Câu chuyện
      {
        id: 'm-disc-about',
        labelVi: 'Về ROAR COFFEE',
        labelEn: 'About ROAR COFFEE',
        path: '/about',
        groupVi: 'Bản sắc & Câu chuyện',
        groupEn: 'Brand & Identity',
        visible: true,
      },
      {
        id: 'm-disc-personalities',
        labelVi: '8 Linh Vật Bản Sắc ROAR',
        labelEn: 'Eight Brand Mascots',
        path: '/personalities',
        groupVi: 'Bản sắc & Câu chuyện',
        groupEn: 'Brand & Identity',
        highlight: true,
        visible: true,
      },
      {
        id: 'm-disc-sig',
        labelVi: 'Signature Reserve',
        labelEn: 'Signature Reserve',
        path: '/signature-reserve',
        groupVi: 'Bản sắc & Câu chuyện',
        groupEn: 'Brand & Identity',
        visible: true,
      },
      {
        id: 'm-disc-farm-mem',
        labelVi: 'Trang trại ROAR & Thành viên',
        labelEn: 'ROAR Coffee Farm & Membership',
        path: '/farm-membership',
        groupVi: 'Bản sắc & Câu chuyện',
        groupEn: 'Brand & Identity',
        visible: true,
      },

      // Group 2: Nguồn gốc & Pha chế
      {
        id: 'm-disc-origins',
        labelVi: 'Bản đồ Vùng Nguyên Liệu',
        labelEn: 'Coffee Origins Map',
        path: '/origins',
        groupVi: 'Nguồn gốc & Pha chế',
        groupEn: 'Origins & Brewing',
        visible: true,
      },
      {
        id: 'm-disc-farm',
        labelVi: 'Từ Nông Trại Đến Tách Cà Phê',
        labelEn: 'From Farm to Cup',
        path: '/farm-to-cup',
        groupVi: 'Nguồn gốc & Pha chế',
        groupEn: 'Origins & Brewing',
        visible: true,
      },
      {
        id: 'm-disc-brewing',
        labelVi: 'Hướng Dẫn Pha Chế',
        labelEn: 'Brewing Guide',
        path: '/brewing',
        groupVi: 'Nguồn gốc & Pha chế',
        groupEn: 'Origins & Brewing',
        visible: true,
      },
      {
        id: 'm-disc-handbook',
        labelVi: 'Cẩm Nang Pha Chế (15 chuyên đề)',
        labelEn: 'Brewing Handbook (15 Guides)',
        path: '/brewing-handbook',
        groupVi: 'Nguồn gốc & Pha chế',
        groupEn: 'Origins & Brewing',
        highlight: true,
        visible: true,
      },

      // Group 3: ROAR Coffee Lab
      {
        id: 'm-disc-coffee-lab-pairing',
        labelVi: 'Ghép Cặp Cà Phê × Hạt (-10%)',
        labelEn: 'Coffee × Nuts Pairing (-10%)',
        path: '/ghep-cap-ca-phe-hat',
        groupVi: 'ROAR Coffee Lab',
        groupEn: 'ROAR Coffee Lab',
        highlight: true,
        visible: true,
      },
      {
        id: 'm-disc-coffee-lab-quiz',
        labelVi: 'Tìm Gu 30s & Bánh Xe Hương Vị',
        labelEn: '30s Quiz & Flavor Wheel',
        path: '/tim-gu-ca-phe',
        groupVi: 'ROAR Coffee Lab',
        groupEn: 'ROAR Coffee Lab',
        highlight: true,
        visible: true,
      },
      {
        id: 'm-disc-coffee-lab-blend',
        labelVi: 'Tự Phối Trộn Gu & In Nhãn Riêng',
        labelEn: 'Custom Blend & Label Studio',
        path: '/tu-phoi-tron',
        groupVi: 'ROAR Coffee Lab',
        groupEn: 'ROAR Coffee Lab',
        highlight: true,
        visible: true,
      },
      {
        id: 'm-disc-coffee-lab-doctor',
        labelVi: 'Bác Sĩ Pha Chế · Chẩn Đoán Lỗi',
        labelEn: 'Barista Brew Troubleshooter',
        path: '/bac-si-pha-che',
        groupVi: 'ROAR Coffee Lab',
        groupEn: 'ROAR Coffee Lab',
        visible: true,
      },
      {
        id: 'm-disc-coffee-lab-caffeine',
        labelVi: 'Lịch Caffeine & Tối Ưu Giấc Ngủ',
        labelEn: 'Caffeine & Sleep Planner',
        path: '/lich-caffeine',
        groupVi: 'ROAR Coffee Lab',
        groupEn: 'ROAR Coffee Lab',
        visible: true,
      },
      {
        id: 'm-disc-coffee-lab-timer',
        labelVi: 'Đồng Hồ Pha Chế (Phin · V60)',
        labelEn: 'Live Brew Timer & Ratio Scaler',
        path: '/dong-ho-pha-che',
        groupVi: 'ROAR Coffee Lab',
        groupEn: 'ROAR Coffee Lab',
        visible: true,
      },
      {
        id: 'm-disc-coffee-lab-giftbox',
        labelVi: 'Thiết Kế Hộp Quà & Thiệp Riêng',
        labelEn: 'Custom Gift Box & E-Card',
        path: '/hop-qua-tang',
        groupVi: 'ROAR Coffee Lab',
        groupEn: 'ROAR Coffee Lab',
        highlight: true,
        visible: true,
      },

      // Group 4: Tạp chí & Trò chơi
      {
        id: 'm-disc-journal-all',
        labelVi: 'Tất cả Tạp chí Cà Phê →',
        labelEn: 'All Coffee Journal →',
        path: '/journal',
        groupVi: 'Tạp chí & Trò chơi',
        groupEn: 'Journal & Play',
        highlight: true,
        visible: true,
      },
      {
        id: 'm-disc-journal-proc',
        labelVi: '· Sơ chế & Chế biến',
        labelEn: '· Coffee Processing',
        path: '/journal?category=Coffee%20processing',
        groupVi: 'Tạp chí & Trò chơi',
        groupEn: 'Journal & Play',
        visible: true,
      },
      {
        id: 'm-disc-journal-var',
        labelVi: '· Giống & Phân loại hạt',
        labelEn: '· Coffee Varieties',
        path: '/journal?category=Coffee%20varieties',
        groupVi: 'Tạp chí & Trò chơi',
        groupEn: 'Journal & Play',
        visible: true,
      },
      {
        id: 'm-disc-journal-brew',
        labelVi: '· Kỹ thuật Pha chế',
        labelEn: '· Brewing Techniques',
        path: '/journal?category=Brewing%20techniques',
        groupVi: 'Tạp chí & Trò chơi',
        groupEn: 'Journal & Play',
        visible: true,
      },
      {
        id: 'm-disc-journal-know',
        labelVi: '· Kiến thức & Vùng trồng',
        labelEn: '· Coffee Knowledge & Origins',
        path: '/journal?category=Coffee%20knowledge',
        groupVi: 'Tạp chí & Trò chơi',
        groupEn: 'Journal & Play',
        visible: true,
      },
      {
        id: 'm-disc-play',
        labelVi: 'ROAR Play & Win — Kho Game & Săn Quà',
        labelEn: 'ROAR Play & Win — Full Games Hub',
        path: '/play',
        groupVi: 'Tạp chí & Trò chơi',
        groupEn: 'Journal & Play',
        highlight: true,
        visible: true,
      },

      // Group 5: Cộng đồng ROAR
      {
        id: 'm-disc-community',
        labelVi: 'Cộng Đồng Khoe Ly & Mua Chung',
        labelEn: 'Brew Feed & Group Order',
        path: '/community',
        groupVi: 'Cộng đồng ROAR',
        groupEn: 'ROAR Community',
        highlight: true,
        visible: true,
      },
      {
        id: 'm-disc-coffee-match',
        labelVi: 'So Độ Hợp Gu 2 Người',
        labelEn: 'Two-Person Coffee Match',
        path: '/hop-gu-ca-phe',
        groupVi: 'Cộng đồng ROAR',
        groupEn: 'ROAR Community',
        highlight: true,
        visible: true,
      },
      {
        id: 'm-disc-clan-war',
        labelVi: 'Đại Chiến 8 Bộ Lạc Linh Vật',
        labelEn: '8-Mascot Clan War',
        path: '/dai-chien-bo-lac',
        groupVi: 'Cộng đồng ROAR',
        groupEn: 'ROAR Community',
        visible: true,
      },
      {
        id: 'm-disc-suspended',
        labelVi: 'Bức Tường Cà Phê Treo',
        labelEn: 'Suspended Coffee Wall',
        path: '/ca-phe-treo',
        groupVi: 'Cộng đồng ROAR',
        groupEn: 'ROAR Community',
        visible: true,
      },
      {
        id: 'm-disc-habit7',
        labelVi: 'Thử Thách 7 Ngày Chuẩn Gu',
        labelEn: '7-Day Coffee Challenge',
        path: '/thu-thach-7-ngay',
        groupVi: 'Cộng đồng ROAR',
        groupEn: 'ROAR Community',
        visible: true,
      },
      {
        id: 'm-disc-roast-drop',
        labelVi: 'Săn Mẻ Rang Mới (-25% Nhóm)',
        labelEn: 'Live Roast Drop (-25% Group)',
        path: '/san-me-rang-moi',
        groupVi: 'Cộng đồng ROAR',
        groupEn: 'ROAR Community',
        highlight: true,
        visible: true,
      },
      {
        id: 'm-disc-cupping',
        labelVi: 'Phòng Thử Nếm & Đấu Trường Q-Grader',
        labelEn: 'Cupping Radar & Blind Q-Grader',
        path: '/phong-thu-nem',
        groupVi: 'Cộng đồng ROAR',
        groupEn: 'ROAR Community',
        visible: true,
      },
      {
        id: 'm-disc-wrapped',
        labelVi: 'ROAR Wrapped — Poster Gu 9:16',
        labelEn: 'ROAR Wrapped 9:16 Poster',
        path: '/roar-wrapped',
        groupVi: 'Cộng đồng ROAR',
        groupEn: 'ROAR Community',
        highlight: true,
        visible: true,
      },
      {
        id: 'm-disc-story-card',
        labelVi: 'Tạo Thẻ Gu Story 9:16',
        labelEn: '9:16 Coffee Story Card',
        path: '/the-gu-story',
        groupVi: 'Cộng đồng ROAR',
        groupEn: 'ROAR Community',
        visible: true,
      },
    ],
  },
  {
    id: 'm-partners',
    location: 'header',
    labelVi: 'Hợp tác',
    labelEn: 'Partners',
    path: '#partners',
    visible: true,
    children: [
      {
        id: 'm-part-dist-apply',
        labelVi: 'Đăng ký Đại lý Phân phối (Chính sách chiết khấu)',
        labelEn: 'Become a Distributor (Wholesale Tiers)',
        path: '/dai-ly',
        groupVi: 'Thương mại Nội địa',
        groupEn: 'Domestic Commercial',
        highlight: true,
        visible: true,
      },
      {
        id: 'm-part-dist',
        labelVi: 'Nhà phân phối & Hợp tác B2B',
        labelEn: 'Distributors & B2B',
        path: '/partners?tab=distributors',
        groupVi: 'Thương mại Nội địa',
        groupEn: 'Domestic Commercial',
        visible: true,
      },
      {
        id: 'm-part-wholesale',
        labelVi: 'Bán sỉ cà phê rang & nhân xanh',
        labelEn: 'Wholesale',
        path: '/partners?tab=wholesale',
        groupVi: 'Thương mại Nội địa',
        groupEn: 'Domestic Commercial',
        visible: true,
      },
      {
        id: 'm-part-horeca',
        labelVi: 'Quán cà phê · Nhà hàng · Khách sạn (HORECA)',
        labelEn: 'HORECA',
        path: '/partners?tab=horeca',
        groupVi: 'Thương mại Nội địa',
        groupEn: 'Domestic Commercial',
        visible: true,
      },
      {
        id: 'm-part-oem',
        labelVi: 'Gia công OEM & Nhãn riêng',
        labelEn: 'OEM / Private Label',
        path: '/oem-export',
        groupVi: 'Sản xuất & Quốc tế',
        groupEn: 'Manufacturing & Global',
        visible: true,
      },
      {
        id: 'm-part-export',
        labelVi: 'Xuất khẩu cà phê Việt Nam',
        labelEn: 'Export',
        path: '/oem-export#export',
        groupVi: 'Sản xuất & Quốc tế',
        groupEn: 'Manufacturing & Global',
        visible: true,
      },
      {
        id: 'm-part-green-quote',
        labelVi: 'Báo giá Nhân xanh S14/S16/S18',
        labelEn: 'Green Coffee Quotations',
        path: '/coffee/green-beans',
        groupVi: 'Sản xuất & Quốc tế',
        groupEn: 'Manufacturing & Global',
        visible: true,
      },
      {
        id: 'm-part-gifting',
        labelVi: 'Tìm hiểu Quà tặng Doanh nghiệp →',
        labelEn: 'Explore Corporate Gifting →',
        path: '/signature-reserve#gifting',
        groupVi: 'Quà tặng Doanh nghiệp',
        groupEn: 'Corporate Gifting',
        highlight: true,
        visible: true,
      },
    ],
  },
  {
    id: 'm-market-prices',
    location: 'header',
    labelVi: 'Giá thị trường',
    labelEn: 'Market Prices',
    path: '/gia-thi-truong',
    visible: true,
    children: [],
  },
  {
    id: 'm-contact',
    location: 'header',
    labelVi: 'Liên hệ',
    labelEn: 'Contact',
    path: '/contact',
    visible: true,
    children: [],
  },

  // Quick-Access Secondary Bar below Header
  { id: 'qb-roasted', location: 'header_quickbar', labelVi: 'Cà phê Rang Xay', labelEn: 'Roasted Coffee', path: '/coffee/roasted', visible: true },
  { id: 'qb-beans', location: 'header_quickbar', labelVi: 'Cà phê Hạt Rang (kg)', labelEn: 'Roasted Beans (kg)', path: '/coffee/roasted-beans', visible: true },
  { id: 'qb-drip-bag', location: 'header_quickbar', labelVi: 'Cà phê phin giấy', labelEn: 'Drip Bag Coffee', path: '/coffee/ca-phe-phin-giay', visible: true },
  { id: 'qb-green', location: 'header_quickbar', labelVi: 'Cà phê Nhân Xanh', labelEn: 'Green Coffee', path: '/coffee/green-coffee', visible: true },
  { id: 'qb-instant', location: 'header_quickbar', labelVi: 'Cà phê Hòa Tan', labelEn: 'Instant Coffee', path: '/coffee/instant', visible: true },
  { id: 'qb-pepper', location: 'header_quickbar', labelVi: 'Tiêu Tây Nguyên', labelEn: 'Highland Pepper', path: '/coffee/pepper', visible: true },
  { id: 'qb-nuts-snacks', location: 'header_quickbar', labelVi: 'Hạt, Đồ ăn nhẹ & Cacao', labelEn: 'Nuts, Snacks & Cacao', path: '/coffee/hat-do-an-nhe-cacao', visible: true },
  { id: 'qb-combo-builder', location: 'header_quickbar', labelVi: 'Tự Chọn Combo (-15%)', labelEn: 'Mix & Match (-15%)', path: '/combo-tiet-kiem', visible: true },
  { id: 'qb-nutrition-planner', location: 'header_quickbar', labelVi: 'Thực đơn 7 ngày', labelEn: '7-Day Nutrition', path: '/dinh-duong-7-ngay', visible: true },
  { id: 'qb-vouchers', location: 'header_quickbar', labelVi: 'Gift Voucher', labelEn: 'Gift Voucher', path: '/coffee/gift-vouchers', visible: true },
  { id: 'qb-coffeelab', location: 'header_quickbar', labelVi: 'ROAR Coffee Lab', labelEn: 'ROAR Coffee Lab', path: '/coffee-lab', visible: true },
  { id: 'qb-community', location: 'header_quickbar', labelVi: 'Cộng đồng & Hợp Gu', labelEn: 'Community & Match', path: '/community', visible: true },
  { id: 'qb-roarcube', location: 'header_quickbar', labelVi: 'ROAR Play & Win · Kho Game', labelEn: 'ROAR Play & Win · Games', path: '/play', visible: true },
  { id: 'qb-market-prices', location: 'header_quickbar', labelVi: 'Giá thị trường', labelEn: 'Market Prices', path: '/gia-thi-truong', visible: true },
  { id: 'qb-shop', location: 'header_quickbar', labelVi: 'Tất cả sản phẩm', labelEn: 'All Products', path: '/shop', visible: true },

  // Footer Explore
  { id: 'fe-shop', location: 'footer_explore', labelVi: 'Cửa hàng cà phê', labelEn: 'Coffee Shop', path: '/shop', visible: true },
  { id: 'fe-green', location: 'footer_explore', labelVi: 'Cà phê nhân xanh S14/S16/S18', labelEn: 'Green Coffee S14/S16/S18', path: '/coffee/green-beans', visible: true },
  { id: 'fe-market-prices', location: 'footer_explore', labelVi: 'Giá thị trường', labelEn: 'Market Prices', path: '/gia-thi-truong', visible: true },
  { id: 'fe-b2b', location: 'footer_explore', labelVi: 'Hợp tác B2B & Xuất khẩu', labelEn: 'B2B & Export', path: '/partners', visible: true },
  { id: 'fe-journal', location: 'footer_explore', labelVi: 'Nhật ký & Kiến thức', labelEn: 'Journal & Guides', path: '/journal', visible: true },

  // Footer Support
  { id: 'fs-account', location: 'footer_support', labelVi: 'Tài khoản & Ví ROAR', labelEn: 'Account & ROAR Wallet', path: '/account', visible: true },
  { id: 'fs-track', location: 'footer_support', labelVi: 'Tra cứu đơn hàng', labelEn: 'Track Order', path: '/orders/track', visible: true },
  { id: 'fs-contact', location: 'footer_support', labelVi: 'Liên hệ & Showroom', labelEn: 'Contact & Showroom', path: '/contact', visible: true },
];

export const DEFAULT_CMS_CATEGORIES: CmsCategoryItem[] = [
  {
    id: 'cat-roasted-ground',
    slug: 'roasted-coffee',
    nameVi: 'Cà phê Rang Xay & Phin',
    nameEn: 'Roasted & Phin Coffee',
    type: 'product',
    descriptionVi: 'Dòng cà phê rang xay chuẩn gu Việt & quốc tế',
    descriptionEn: 'Signature roasted Vietnamese & international profiles',
    visible: true,
  },
  {
    id: 'cat-whole-beans',
    slug: 'roasted-beans',
    nameVi: 'Hạt Rang Nguyên Chất (5 mốc kg)',
    nameEn: 'Whole Roasted Beans (5 kg tiers)',
    type: 'product',
    descriptionVi: '6 dòng hạt rang chuyên biệt cho quán & văn phòng',
    descriptionEn: '6 specialty roasted bean lines for cafes & offices',
    visible: true,
  },
  {
    id: 'cat-drip-bag',
    slug: 'ca-phe-phin-giay',
    nameVi: 'Cà phê phin giấy',
    nameEn: 'Drip Bag Coffee',
    type: 'product',
    descriptionVi:
      'Cà phê rang xay trong phin giấy có quai gài miệng ly. Mỗi phin được bọc kín riêng. Chọn hộp 10 phin để thử gu hoặc túi zip 30 phin để pha hằng ngày.',
    descriptionEn:
      'Ground coffee in a paper filter that hooks onto your cup. Each drip bag is individually sealed. Choose a box of 10 to find your favorite or a zip pouch of 30 for everyday brewing.',
    visible: true,
  },
  {
    id: 'cat-green-beans',
    slug: 'green-coffee',
    nameVi: 'Cà phê Nhân Xanh S14/S16/S18',
    nameEn: 'Green Coffee Beans S14/S16/S18',
    type: 'product',
    descriptionVi: '27 dòng nhân xanh tuyển chọn từ 10 vùng trồng Việt Nam',
    descriptionEn: '27 curated green bean lots across 10 Vietnamese origins',
    visible: true,
  },
  {
    id: 'cat-instant',
    slug: 'instant',
    nameVi: 'Cà phê Hòa Tan Silver & Gold',
    nameEn: 'Instant Coffee Silver & Gold',
    type: 'product',
    descriptionVi: 'Cà phê hòa tan Silver, Gold, Cà phê Muối & 3in1 tiện lợi chuẩn vị',
    descriptionEn: 'Silver, Gold, Salted Coffee & 3-in-1 specialty instant blends',
    visible: true,
  },
  {
    id: 'cat-pepper',
    slug: 'pepper',
    nameVi: 'Tiêu Đen & Tiêu Sọ Tây Nguyên',
    nameEn: 'Highland Black & White Pepper',
    type: 'product',
    descriptionVi: '6 dòng tiêu xay, tiêu sọ & cối xay 70g Đắk Lắk – Gia Lai',
    descriptionEn: '6 highland ground, whole & built-in grinder pepper lines',
    visible: true,
  },
  {
    id: 'cat-nuts-snacks-cacao',
    slug: 'nuts_snacks_cacao',
    nameVi: 'Hạt, Đồ ăn nhẹ & Cacao',
    nameEn: 'Nuts, Snacks & Cacao',
    type: 'product',
    descriptionVi: '22 sản phẩm (44 biến thể): Hạt dinh dưỡng, Trái cây sấy, Granola, Bánh hạt & Bột Cacao nguyên chất',
    descriptionEn: '22 products (44 active variants): Curated nuts, dried fruit, granola, nut bites & pure cacao',
    visible: true,
  },
  {
    id: 'cat-gift-vouchers',
    slug: 'gift-vouchers',
    nameVi: 'Gift Voucher & Quà Tặng ROAR',
    nameEn: 'Gift Vouchers & Reserve Gifting',
    type: 'product',
    descriptionVi: 'Phiếu quà tặng 50.000đ–1.000.000đ & bộ quà tặng cao cấp',
    descriptionEn: '50.000–1.000.000 VND gift vouchers & luxury Reserve gift sets',
    visible: true,
  },
  {
    id: 'cat-journal-processing',
    slug: 'coffee-processing',
    nameVi: 'Sơ chế & Chế biến',
    nameEn: 'Coffee processing',
    type: 'journal',
    descriptionVi: 'Quy trình phơi giàn Natural, Honey & chế biến ướt CBU sạch vị',
    descriptionEn: 'Natural, Honey, and CBU Washed fermentation & drying protocols',
    visible: true,
  },
  {
    id: 'cat-journal-varieties',
    slug: 'coffee-varieties',
    nameVi: 'Giống & Phân loại hạt',
    nameEn: 'Coffee varieties',
    type: 'journal',
    descriptionVi: 'Hình thái Culi Peaberry, Robusta TR4/TR9, Arabica và tiêu chuẩn sàng S14–S18',
    descriptionEn: 'Culi Peaberry morphology, Robusta TR4/TR9, Arabica, and S14–S18 grading',
    visible: true,
  },
  {
    id: 'cat-journal-brewing',
    slug: 'brewing-techniques',
    nameVi: 'Kỹ thuật Pha chế',
    nameEn: 'Brewing techniques',
    type: 'journal',
    descriptionVi: 'Nghệ thuật pha Phin truyền thống, Ristretto/Espresso và kỹ thuật ủ Bloom',
    descriptionEn: 'Vietnamese Phin craft, Ristretto/Espresso dialing, and Pour Over bloom control',
    visible: true,
  },
  {
    id: 'cat-journal-knowledge',
    slug: 'coffee-knowledge',
    nameVi: 'Kiến thức Cà phê',
    nameEn: 'Coffee knowledge',
    type: 'journal',
    descriptionVi: 'Phản ứng Maillard, nhận biết cà phê rang mộc, 8 linh vật bản sắc & giải pháp HORECA',
    descriptionEn: 'Maillard roast chemistry, 100% pure coffee verification, 8 personalities & HORECA',
    visible: true,
  },
  {
    id: 'cat-journal-origins',
    slug: 'coffee-origins',
    nameVi: 'Vùng Nguyên liệu',
    nameEn: 'Coffee origins',
    type: 'journal',
    descriptionVi: 'Đất đỏ bazan Đắk Lắk – Đắk Nông, Cầu Đất 1.500m, Sơn La, Điện Biên & Măng Đen',
    descriptionEn: 'Central Highlands basalt terroirs, Cầu Đất 1,500m, Sơn La, Điện Biên & Măng Đen',
    visible: true,
  },
];

export const QUICK_CMS_PAGES = [
  { labelVi: 'Trang chủ', labelEn: 'Home', path: '/' },
  { labelVi: 'Cửa hàng (Tất cả sản phẩm)', labelEn: 'Shop (All Products)', path: '/shop' },
  { labelVi: 'Cà phê Rang xay', labelEn: 'Roasted Coffee', path: '/coffee/roasted' },
  { labelVi: 'Cà phê Hạt rang (Bảng giá kg / Sỉ)', labelEn: 'Roasted Beans (Kg Tiers)', path: '/coffee/roasted-beans' },
  { labelVi: 'Cà phê Nhân xanh', labelEn: 'Green Coffee', path: '/coffee/green-coffee' },
  { labelVi: 'Ma trận Nhân xanh B2B (27 SKU)', labelEn: 'B2B Green Matrix (27 SKUs)', path: '/coffee/green-beans' },
  { labelVi: 'Cà phê Hòa tan', labelEn: 'Instant Coffee', path: '/coffee/instant' },
  { labelVi: 'Tiêu Đen & Tiêu Sọ Tây Nguyên', labelEn: 'Highland Pepper', path: '/coffee/pepper' },
  { labelVi: 'Hạt, Đồ ăn nhẹ & Cacao (22 SKUs)', labelEn: 'Nuts, Snacks & Cacao', path: '/coffee/hat-do-an-nhe-cacao' },
  { labelVi: 'Trung tâm Tồn kho & Doanh thu (/ops)', labelEn: 'Real-Time Ops Center (/ops)', path: '/ops' },
  { labelVi: 'Thẻ Quà Tặng Gift Voucher', labelEn: 'Gift Voucher', path: '/coffee/gift-vouchers' },
  { labelVi: 'Signature Reserve', labelEn: 'Signature Reserve', path: '/signature-reserve' },
  { labelVi: '8 Linh Vật Bản Sắc', labelEn: '8 Personalities', path: '/personalities' },
  { labelVi: 'Bản đồ Vùng Nguyên Liệu', labelEn: 'Origins Map', path: '/origins' },
  { labelVi: 'Từ Nông Trại Đến Tách Cà Phê', labelEn: 'From Farm to Cup', path: '/farm-to-cup' },
  { labelVi: 'Hướng dẫn Pha chế', labelEn: 'Brewing Guide', path: '/brewing' },
  { labelVi: 'Cẩm nang Pha chế (15 chuyên đề)', labelEn: 'Brewing Handbook', path: '/brewing-handbook' },
  { labelVi: 'Tạp chí Cà phê (Tất cả B001–B050)', labelEn: 'Journal (All)', path: '/journal' },
  { labelVi: 'Tạp chí: Sơ chế & Chế biến', labelEn: 'Journal: Processing', path: '/journal?category=Coffee%20processing' },
  { labelVi: 'Tạp chí: Giống & Phân loại hạt', labelEn: 'Journal: Varieties', path: '/journal?category=Coffee%20varieties' },
  { labelVi: 'Tạp chí: Kỹ thuật Pha chế', labelEn: 'Journal: Brewing', path: '/journal?category=Brewing%20techniques' },
  { labelVi: 'Tạp chí: Kiến thức Cà phê', labelEn: 'Journal: Knowledge', path: '/journal?category=Coffee%20knowledge' },
  { labelVi: 'Tạp chí: Vùng Nguyên liệu', labelEn: 'Journal: Origins', path: '/journal?category=Coffee%20origins' },
  { labelVi: 'ROAR Cube 3D (Săn Voucher & Giải Đấu Tuần)', labelEn: 'ROAR Cube 3D (Vouchers & Tournament)', path: '/game' },
  { labelVi: 'ROAR Play & Win (Game Săn Quà)', labelEn: 'ROAR Play & Win', path: '/play' },
  { labelVi: 'Cộng đồng Khoe ly & Công thức pha', labelEn: 'Brew Community Feed', path: '/community' },
  { labelVi: 'Mua chung Văn phòng (Chia bill)', labelEn: 'Office Group Order', path: '/group-order' },
  { labelVi: 'Tạo Thẻ Gu Cà Phê Story 9:16', labelEn: '9:16 Coffee Identity Card', path: '/community?tab=story' },
  { labelVi: 'Trắc nghiệm 30s Tìm Gu Cà Phê', labelEn: '30s Coffee Taste Quiz', path: '/coffee-lab?tab=quiz' },
  { labelVi: 'Bánh Xe Hương Vị Tương Tác', labelEn: 'Interactive Flavor Wheel', path: '/coffee-lab?tab=wheel' },
  { labelVi: 'Tự Thiết Kế Hộp Quà Tặng & Thiệp', labelEn: 'Custom Gift Box & E-Card', path: '/coffee-lab?tab=giftbox' },
  { labelVi: 'Đồng Hồ Pha Chế Trực Tiếp', labelEn: 'Live Brew Timer', path: '/coffee-lab?tab=timer' },
  { labelVi: 'Ưu đãi & Voucher', labelEn: 'Promotions', path: '/promotions' },
  { labelVi: 'Giao cà phê định kỳ (-15%)', labelEn: 'Coffee Subscription', path: '/subscriptions' },
  { labelVi: 'Truy xuất lô rang', labelEn: 'Roast Batch Tracker', path: '/trace' },
  { labelVi: 'Về ROAR COFFEE', labelEn: 'About ROAR COFFEE', path: '/about' },
  { labelVi: 'Trang trại ROAR & Thành viên', labelEn: 'ROAR Farm & Membership', path: '/farm-membership' },
  { labelVi: 'Hợp tác B2B / HORECA', labelEn: 'B2B Partner / HORECA', path: '/partners' },
  { labelVi: 'Gia công OEM & Xuất khẩu', labelEn: 'OEM & Export', path: '/oem-export' },
  { labelVi: 'Giá thị trường (Cà phê & Hồ tiêu)', labelEn: 'Market Prices (Coffee & Pepper)', path: '/gia-thi-truong' },
  { labelVi: 'Tài khoản & Ví ROAR', labelEn: 'Account & Wallet', path: '/account' },
  { labelVi: 'Liên hệ & Showroom', labelEn: 'Contact & Showroom', path: '/contact' },
];

export function parseCmsMenus(rawJson?: string): CmsMenuItem[] {
  if (!rawJson) return DEFAULT_CMS_MENUS;
  try {
    const parsed = JSON.parse(rawJson);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_CMS_MENUS;
    const normalized: CmsMenuItem[] = parsed.map((m: any, idx: number) => ({
      id: String(m.id || `m-${idx}`),
      location: (['header', 'header_quickbar', 'footer_explore', 'footer_support'].includes(m.location)
        ? m.location
        : 'header') as CmsMenuLocation,
      labelVi: String(m.labelVi || ''),
      labelEn: String(m.labelEn || m.labelVi || ''),
      path: String(m.path || '/'),
      visible: m.visible !== false,
      openInNewTab: Boolean(m.openInNewTab),
      children: Array.isArray(m.children)
        ? m.children.map((c: any, cIdx: number) => ({
            id: String(c.id || `sub-${idx}-${cIdx}`),
            labelVi: String(c.labelVi || ''),
            labelEn: String(c.labelEn || c.labelVi || ''),
            path: String(c.path || '/'),
            groupVi: c.groupVi ? String(c.groupVi) : '',
            groupEn: c.groupEn ? String(c.groupEn) : '',
            highlight: Boolean(c.highlight),
            visible: c.visible !== false,
            openInNewTab: Boolean(c.openInNewTab),
          }))
        : [],
    }));
    // Backward compatibility: if an older saved config doesn't have header_quickbar or Market Prices yet, inject defaults
    const result = [...normalized];
    if (!result.some((m) => m.location === 'header_quickbar')) {
      result.push(...DEFAULT_CMS_MENUS.filter((m) => m.location === 'header_quickbar'));
    }
    if (!result.some((m) => m.location === 'header' && m.path === '/gia-thi-truong')) {
      const contactIdx = result.findIndex((m) => m.location === 'header' && (m.id === 'm-contact' || m.path === '/contact'));
      const marketItem: CmsMenuItem = {
        id: 'm-market-prices',
        location: 'header',
        labelVi: 'Giá thị trường',
        labelEn: 'Market Prices',
        path: '/gia-thi-truong',
        visible: true,
        children: [],
      };
      if (contactIdx >= 0) {
        result.splice(contactIdx, 0, marketItem);
      } else {
        result.push(marketItem);
      }
    }
    if (!result.some((m) => m.location === 'header_quickbar' && m.path === '/gia-thi-truong')) {
      const shopIdx = result.findIndex((m) => m.location === 'header_quickbar' && m.path === '/shop');
      const marketQuick: CmsMenuItem = {
        id: 'qb-market-prices',
        location: 'header_quickbar',
        labelVi: 'Giá thị trường',
        labelEn: 'Market Prices',
        path: '/gia-thi-truong',
        visible: true,
      };
      if (shopIdx >= 0) {
        result.splice(shopIdx, 0, marketQuick);
      } else {
        result.push(marketQuick);
      }
    }
    // Backward-compat upgrade: ensure Cà Phê Hạt Rang is split into its own category group under m-coffee
    const coffeeMenu = result.find((m) => m.location === 'header' && m.id === 'm-coffee');
    if (coffeeMenu && Array.isArray(coffeeMenu.children)) {
      const hasBeansGroup = coffeeMenu.children.some(
        (c) => (c.groupVi || '').toLowerCase().includes('hạt rang')
      );
      if (!hasBeansGroup) {
        const defaultCoffee = DEFAULT_CMS_MENUS.find((m) => m.id === 'm-coffee');
        const defaultBeansItems = (defaultCoffee?.children || []).filter(
          (c) => c.groupVi === 'Cà Phê Hạt Rang'
        );
        const filtered = coffeeMenu.children.filter(
          (c) => c.id !== 'm-coffee-roasted-beans' && c.path !== '/coffee/roasted-beans'
        );
        const firstGreenIdx = filtered.findIndex((c) => (c.groupVi || '').includes('Nhân Xanh'));
        if (firstGreenIdx >= 0) {
          filtered.splice(firstGreenIdx, 0, ...defaultBeansItems);
        } else {
          filtered.push(...defaultBeansItems);
        }
        coffeeMenu.children = filtered;
      }

      // Backward-compat upgrade: split Drip Bag, Pepper, and Gifts into dedicated subcategories under m-coffee
      const hasDripGroup = coffeeMenu.children.some((c) => (c.groupVi || '').toLowerCase().includes('phin giấy'));
      const hasPepperGroup = coffeeMenu.children.some((c) => (c.groupVi || '').toLowerCase().includes('tiêu'));
      const hasGiftGroup = coffeeMenu.children.some(
        (c) => (c.groupVi || '').toLowerCase().includes('quà tặng') && !(c.groupVi || '').toLowerCase().includes('hòa tan')
      );
      if (!hasDripGroup || !hasPepperGroup || !hasGiftGroup) {
        const defaultCoffee = DEFAULT_CMS_MENUS.find((m) => m.id === 'm-coffee');
        const splitGroupNames = new Set([
          'Cà Phê Phin Giấy',
          'Cà Phê Hòa Tan',
          'Tiêu Tây Nguyên',
          'Quà Tặng & Gift Voucher',
        ]);
        const defaultSplitItems = (defaultCoffee?.children || []).filter((c) =>
          splitGroupNames.has(c.groupVi || '')
        );
        const retained = coffeeMenu.children.filter((c) => {
          const g = (c.groupVi || '').toLowerCase();
          return (
            !g.includes('hòa tan') &&
            !g.includes('phin giấy') &&
            !g.includes('tiêu') &&
            !g.includes('quà tặng') &&
            c.id !== 'm-drip-bag' &&
            c.id !== 'm-spec-pepper' &&
            c.id !== 'm-spec-voucher' &&
            c.id !== 'm-inst-silver' &&
            c.id !== 'm-inst-gold' &&
            c.id !== 'm-inst-all'
          );
        });
        coffeeMenu.children = [...retained, ...defaultSplitItems];
      }

      // Backward-compat upgrade: ensure all 14 Roasted Coffee products appear in Level-3 under Cà Phê Rang Xay
      const defaultCoffee = DEFAULT_CMS_MENUS.find((m) => m.id === 'm-coffee');
      const hasFullRoastedItems =
        coffeeMenu.children.some((c) => c.path === '/product/roar-dam-bold') &&
        coffeeMenu.children.some((c) => c.path === '/product/roar-rong-thang-long') &&
        coffeeMenu.children.some((c) => c.path === '/product/ca-phe-rang-xay-dam-500g');
      if (!hasFullRoastedItems && defaultCoffee?.children) {
        const defaultRoastedItems = defaultCoffee.children.filter((c) => c.groupVi === 'Cà Phê Rang Xay');
        const firstRoastedIdx = coffeeMenu.children.findIndex(
          (c) => (c.groupVi || '').toLowerCase() === 'cà phê rang xay'
        );
        const withoutOldRoasted = coffeeMenu.children.filter(
          (c) => (c.groupVi || '').toLowerCase() !== 'cà phê rang xay'
        );
        if (firstRoastedIdx >= 0) {
          withoutOldRoasted.splice(firstRoastedIdx, 0, ...defaultRoastedItems);
        } else {
          withoutOldRoasted.unshift(...defaultRoastedItems);
        }
        coffeeMenu.children = withoutOldRoasted;
      }

      // Backward-compat upgrade: ensure the 6 ROAR Merchandise gift items appear under Quà Tặng & Gift Voucher
      const hasMerchGiftItems = coffeeMenu.children.some((c) => c.path === '/product/merch-ly-su-roar');
      if (!hasMerchGiftItems && defaultCoffee?.children) {
        const defaultMerchItems = defaultCoffee.children.filter(
          (c) => c.groupVi === 'Quà Tặng & Gift Voucher' && c.path.startsWith('/product/merch-')
        );
        const firstGiftIdx = coffeeMenu.children.findIndex((c) =>
          (c.groupVi || '').toLowerCase().includes('quà tặng')
        );
        if (firstGiftIdx >= 0) {
          coffeeMenu.children.splice(firstGiftIdx, 0, ...defaultMerchItems);
        } else {
          coffeeMenu.children.push(...defaultMerchItems);
        }
      }

      // Backward-compat upgrade: ensure Hạt, Đồ ăn nhẹ & Cacao appears in m-coffee mega-menu
      const hasNutsGroup = coffeeMenu.children.some((c) => c.path === '/coffee/hat-do-an-nhe-cacao' || c.id === 'm-nuts-all');
      if (!hasNutsGroup && defaultCoffee?.children) {
        const defaultNutsItems = defaultCoffee.children.filter((c) => c.groupVi === 'Hạt, Đồ ăn nhẹ & Cacao');
        const firstGiftIdx = coffeeMenu.children.findIndex((c) =>
          (c.groupVi || '').toLowerCase().includes('quà tặng')
        );
        if (firstGiftIdx >= 0) {
          coffeeMenu.children.splice(firstGiftIdx, 0, ...defaultNutsItems);
        } else {
          coffeeMenu.children.push(...defaultNutsItems);
        }
      }
    }
    // Backward-compat upgrade: ensure Hạt, Đồ ăn nhẹ & Cacao appears in header_quickbar
    if (!result.some((m) => m.location === 'header_quickbar' && m.path === '/coffee/hat-do-an-nhe-cacao')) {
      const pepperIdx = result.findIndex((m) => m.location === 'header_quickbar' && m.path === '/coffee/pepper');
      const nutsQuickItem: CmsMenuItem = {
        id: 'qb-nuts-snacks',
        location: 'header_quickbar',
        labelVi: 'Hạt, Đồ ăn nhẹ & Cacao',
        labelEn: 'Nuts, Snacks & Cacao',
        path: '/coffee/hat-do-an-nhe-cacao',
        visible: true,
      };
      if (pepperIdx >= 0) result.splice(pepperIdx + 1, 0, nutsQuickItem);
      else result.push(nutsQuickItem);
    }
    if (!result.some((m) => m.location === 'header_quickbar' && m.path === '/combo-tiet-kiem')) {
      const nutsIdx = result.findIndex((m) => m.location === 'header_quickbar' && m.path === '/coffee/hat-do-an-nhe-cacao');
      const comboQuickItem: CmsMenuItem = {
        id: 'qb-combo-builder',
        location: 'header_quickbar',
        labelVi: 'Tự Chọn Combo (-15%)',
        labelEn: 'Mix & Match (-15%)',
        path: '/combo-tiet-kiem',
        visible: true,
      };
      if (nutsIdx >= 0) result.splice(nutsIdx + 1, 0, comboQuickItem);
      else result.push(comboQuickItem);
    }
    if (!result.some((m) => m.location === 'header_quickbar' && m.path === '/dinh-duong-7-ngay')) {
      const comboIdx = result.findIndex((m) => m.location === 'header_quickbar' && m.path === '/combo-tiet-kiem');
      const nutritionQuickItem: CmsMenuItem = {
        id: 'qb-nutrition-planner',
        location: 'header_quickbar',
        labelVi: 'Thực đơn 7 ngày',
        labelEn: '7-Day Nutrition',
        path: '/dinh-duong-7-ngay',
        visible: true,
      };
      if (comboIdx >= 0) result.splice(comboIdx + 1, 0, nutritionQuickItem);
      else result.push(nutritionQuickItem);
    }
    // Backward-compat upgrade: redirect standalone ROAR Cube 3D menu shortcuts into full ROAR Play & Win (/play)
    for (const m of result) {
      if (m.location === 'header_quickbar' && (m.id === 'qb-roarcube' || m.path === '/game')) {
        m.path = '/play';
        m.labelVi = 'ROAR Play & Win · Kho Game';
        m.labelEn = 'ROAR Play & Win · Games';
      }
      if (m.location === 'header' && m.id === 'm-discover' && Array.isArray(m.children)) {
        m.children = m.children.filter((c) => c.id !== 'm-disc-roar-cube' && c.path !== '/game');
        const playItem = m.children.find((c) => c.id === 'm-disc-play' || c.path === '/play');
        if (playItem) {
          playItem.labelVi = 'ROAR Play & Win — Kho Game & Săn Quà';
          playItem.labelEn = 'ROAR Play & Win — Full Games Hub';
        }
      }
    }
    // Backward-compat upgrade: ensure Distributor Registration is present under Partners
    const partnersMenu = result.find((m) => m.location === 'header' && m.id === 'm-partners');
    if (partnersMenu && Array.isArray(partnersMenu.children) && !partnersMenu.children.some((c) => c.path === '/dai-ly')) {
      partnersMenu.children.unshift({
        id: 'm-part-dist-apply',
        labelVi: 'Đăng ký Đại lý Phân phối (Chính sách chiết khấu)',
        labelEn: 'Become a Distributor (Wholesale Tiers)',
        path: '/dai-ly',
        groupVi: 'Thương mại Nội địa',
        groupEn: 'Domestic Commercial',
        highlight: true,
        visible: true,
      });
    }
    return result;
  } catch {
    return DEFAULT_CMS_MENUS;
  }
}

export function parseCmsCategories(rawJson?: string): CmsCategoryItem[] {
  if (!rawJson) return DEFAULT_CMS_CATEGORIES;
  try {
    const parsed = JSON.parse(rawJson);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_CMS_CATEGORIES;
    return parsed.map((c: any, idx: number) => ({
      id: String(c.id || `cat-${idx}`),
      slug: String(c.slug || `cat-${idx}`),
      nameVi: String(c.nameVi || ''),
      nameEn: String(c.nameEn || c.nameVi || ''),
      type: c.type === 'journal' ? 'journal' : 'product',
      parentId: c.parentId ? String(c.parentId) : undefined,
      descriptionVi: String(c.descriptionVi || ''),
      descriptionEn: String(c.descriptionEn || c.descriptionVi || ''),
      visible: c.visible !== false,
    }));
  } catch {
    return DEFAULT_CMS_CATEGORIES;
  }
}

export interface SubMenuGroup {
  key: string;
  groupVi: string;
  groupEn: string;
  items: CmsSubMenuItem[];
}

export function groupSubMenuItems(children: CmsSubMenuItem[]): SubMenuGroup[] {
  const visibleItems = children.filter((c) => c.visible !== false);
  const groups: SubMenuGroup[] = [];
  const byKey = new Map<string, SubMenuGroup>();

  for (const item of visibleItems) {
    const gVi = (item.groupVi || '').trim();
    const gEn = (item.groupEn || gVi).trim();
    const key = gVi || gEn || '__default__';
    let grp = byKey.get(key);
    if (!grp) {
      grp = { key, groupVi: gVi, groupEn: gEn, items: [] };
      byKey.set(key, grp);
      groups.push(grp);
    }
    grp.items.push(item);
  }
  return groups;
}
