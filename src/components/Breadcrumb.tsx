import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, ChevronRight, Compass, Home } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type BreadcrumbNode, useStore } from '../context/StoreContext';

interface QuickLink {
  labelVi: string;
  labelEn: string;
  to: string;
}

function getQuickInterlinks(cleanPath: string): QuickLink[] {
  if (
    cleanPath.startsWith('/shop') ||
    cleanPath.startsWith('/coffee') ||
    cleanPath.startsWith('/product') ||
    cleanPath.startsWith('/cart') ||
    cleanPath.startsWith('/checkout') ||
    cleanPath.startsWith('/promotions')
  ) {
    return [
      { labelVi: 'Rang xay', labelEn: 'Roasted', to: '/coffee/roasted' },
      { labelVi: 'Hạt rang (kg)', labelEn: 'Roasted Beans', to: '/coffee/roasted-beans' },
      { labelVi: 'Nhân xanh', labelEn: 'Green Coffee', to: '/coffee/green-coffee' },
      { labelVi: 'Ma trận 27 SKU', labelEn: '27-SKU Matrix', to: '/coffee/green-beans' },
      { labelVi: 'Hòa tan', labelEn: 'Instant', to: '/coffee/instant' },
      { labelVi: 'Gift Voucher', labelEn: 'Gift Voucher', to: '/coffee/gift-vouchers' },
      { labelVi: 'Ưu đãi', labelEn: 'Offers', to: '/promotions' },
    ];
  }

  if (
    cleanPath.startsWith('/partners') ||
    cleanPath.startsWith('/oem-export') ||
    cleanPath.startsWith('/contact')
  ) {
    return [
      { labelVi: 'Hợp tác B2B', labelEn: 'B2B Partners', to: '/partners' },
      { labelVi: 'Ma trận Nhân xanh', labelEn: 'Green Matrix', to: '/coffee/green-beans' },
      { labelVi: 'OEM & Xuất khẩu', labelEn: 'OEM & Export', to: '/oem-export' },
      { labelVi: 'Signature Reserve', labelEn: 'Reserve', to: '/signature-reserve' },
    ];
  }

  if (cleanPath.startsWith('/account') || cleanPath.startsWith('/orders')) {
    return [
      { labelVi: 'Cửa hàng', labelEn: 'Shop', to: '/shop' },
      { labelVi: 'Ưu đãi Thành viên', labelEn: 'Offers', to: '/promotions' },
      { labelVi: 'Theo dõi đơn', labelEn: 'Track Order', to: '/orders/track' },
      { labelVi: 'Trang trại & Thẻ', labelEn: 'Farm Pass', to: '/farm-membership' },
    ];
  }

  return [
    { labelVi: 'Cửa hàng ROAR', labelEn: 'Shop', to: '/shop' },
    { labelVi: 'Bản đồ vùng trồng', labelEn: 'Origins Map', to: '/origins' },
    { labelVi: '8 Linh Vật', labelEn: '8 Archetypes', to: '/personalities' },
    { labelVi: 'Quy trình 8 bước', labelEn: 'Farm to Cup', to: '/farm-to-cup' },
    { labelVi: 'Tạp chí', labelEn: 'Journal', to: '/journal' },
  ];
}

function getDefaultTrail(cleanPath: string): BreadcrumbNode[] {
  if (cleanPath === '/shop') {
    return [{ labelVi: 'Tất cả sản phẩm', labelEn: 'All Products' }];
  }
  if (cleanPath === '/coffee/roasted') {
    return [
      { labelVi: 'Cửa hàng', labelEn: 'Shop', to: '/shop' },
      { labelVi: 'Cà phê Rang xay', labelEn: 'Roasted Coffee' },
    ];
  }
  if (cleanPath === '/coffee/roasted-beans') {
    return [
      { labelVi: 'Cửa hàng', labelEn: 'Shop', to: '/shop' },
      { labelVi: 'Cà phê Hạt rang', labelEn: 'Roasted Coffee Beans' },
    ];
  }
  if (cleanPath === '/coffee/instant') {
    return [
      { labelVi: 'Cửa hàng', labelEn: 'Shop', to: '/shop' },
      { labelVi: 'Cà phê Hòa tan', labelEn: 'Instant Coffee' },
    ];
  }
  if (cleanPath === '/coffee/green-coffee') {
    return [
      { labelVi: 'Cửa hàng', labelEn: 'Shop', to: '/shop' },
      { labelVi: 'Cà phê Nhân xanh', labelEn: 'Green Coffee Beans' },
    ];
  }
  if (cleanPath === '/coffee/green-beans' || cleanPath === '/green-coffee') {
    return [
      { labelVi: 'Cửa hàng', labelEn: 'Shop', to: '/shop' },
      { labelVi: 'Ma trận Nhân xanh B2B (27 SKU)', labelEn: 'Green Coffee Matrix (27 SKUs)' },
    ];
  }
  if (cleanPath === '/coffee/gift-vouchers') {
    return [
      { labelVi: 'Cửa hàng', labelEn: 'Shop', to: '/shop' },
      { labelVi: 'Thẻ Quà Tặng ROAR Gift Voucher', labelEn: 'ROAR Gift Vouchers' },
    ];
  }
  if (cleanPath.startsWith('/product/')) {
    return [
      { labelVi: 'Cửa hàng', labelEn: 'Shop', to: '/shop' },
      { labelVi: 'Chi tiết sản phẩm', labelEn: 'Product Detail' },
    ];
  }
  if (cleanPath === '/personalities') {
    return [
      { labelVi: 'Về ROAR COFFEE', labelEn: 'About ROAR', to: '/about' },
      { labelVi: '8 Linh Vật Bản Sắc', labelEn: 'Eight Brand Personalities' },
    ];
  }
  if (cleanPath.startsWith('/personalities/')) {
    return [
      { labelVi: '8 Linh Vật Bản Sắc', labelEn: 'Eight Brand Personalities', to: '/personalities' },
      { labelVi: 'Hồ sơ Linh Vật', labelEn: 'Archetype Profile' },
    ];
  }
  if (cleanPath === '/origins') {
    return [
      { labelVi: 'Từ Nông Trại Đến Tách Cà Phê', labelEn: 'Farm to Cup', to: '/farm-to-cup' },
      { labelVi: 'Bản đồ Vùng Nguyên Liệu Việt Nam', labelEn: 'Vietnam Coffee Origins Map' },
    ];
  }
  if (cleanPath === '/farm-to-cup') {
    return [
      { labelVi: 'Vùng Nguyên Liệu', labelEn: 'Coffee Origins', to: '/origins' },
      { labelVi: 'Hành trình 8 Bước Từ Nông Trại Đến Ly', labelEn: 'From Farm to Cup (8 Stages)' },
    ];
  }
  if (cleanPath === '/brewing') {
    return [
      { labelVi: 'Cửa hàng', labelEn: 'Shop', to: '/shop' },
      { labelVi: 'Hướng dẫn Pha chế Chuẩn mực', labelEn: 'Coffee Brewing Guide' },
    ];
  }
  if (cleanPath === '/brewing-handbook' || cleanPath === '/cam-nang-pha-che') {
    return [
      { labelVi: 'Hướng dẫn Pha chế', labelEn: 'Brewing Guide', to: '/brewing' },
      { labelVi: 'Cẩm nang Pha chế (15 Chuyên đề)', labelEn: 'Brewing Handbook (15 Guides)' },
    ];
  }
  if (cleanPath === '/about') {
    return [{ labelVi: 'Về ROAR COFFEE', labelEn: 'About ROAR COFFEE' }];
  }
  if (cleanPath === '/signature-reserve') {
    return [
      { labelVi: 'Cà phê Rang xay', labelEn: 'Roasted Coffee', to: '/coffee/roasted' },
      { labelVi: 'ROAR Signature Reserve (Báo Đen)', labelEn: 'ROAR Signature Reserve' },
    ];
  }
  if (cleanPath === '/farm-membership') {
    return [
      { labelVi: 'Thành viên ROAR', labelEn: 'ROAR Members', to: '/account' },
      { labelVi: 'Trang trại ROAR & Đặc quyền', labelEn: 'ROAR Farm & Membership' },
    ];
  }
  if (cleanPath === '/promotions') {
    return [
      { labelVi: 'Cửa hàng', labelEn: 'Shop', to: '/shop' },
      { labelVi: 'Khuyến mãi & Mã ưu đãi', labelEn: 'Promotions & Vouchers' },
    ];
  }
  if (cleanPath === '/journal') {
    return [{ labelVi: 'Tạp chí Cà phê ROAR', labelEn: 'ROAR Coffee Journal' }];
  }
  if (cleanPath.startsWith('/journal/')) {
    return [
      { labelVi: 'Tạp chí Cà phê', labelEn: 'Coffee Journal', to: '/journal' },
      { labelVi: 'Bài viết chuyên sâu', labelEn: 'Article' },
    ];
  }
  if (cleanPath === '/partners') {
    return [{ labelVi: 'Cổng Đối tác B2B & Phân phối', labelEn: 'B2B Wholesale & Partners' }];
  }
  if (cleanPath === '/oem-export') {
    return [
      { labelVi: 'Đối tác B2B', labelEn: 'B2B Partners', to: '/partners' },
      { labelVi: 'Gia công OEM, Nhãn riêng & Xuất khẩu', labelEn: 'OEM, Private Label & Export' },
    ];
  }
  if (cleanPath === '/gia-thi-truong' || cleanPath === '/market-prices') {
    return [
      { labelVi: 'Giá thị trường · Cà phê & Hồ tiêu', labelEn: 'Market Prices · Coffee & Pepper' },
    ];
  }
  if (cleanPath === '/contact') {
    return [
      { labelVi: 'Đối tác B2B', labelEn: 'B2B Partners', to: '/partners' },
      { labelVi: 'Liên hệ & Kết nối', labelEn: 'Contact Us' },
    ];
  }
  if (cleanPath === '/cart') {
    return [
      { labelVi: 'Cửa hàng', labelEn: 'Shop', to: '/shop' },
      { labelVi: 'Giỏ hàng', labelEn: 'Shopping Cart' },
    ];
  }
  if (cleanPath === '/checkout') {
    return [
      { labelVi: 'Cửa hàng', labelEn: 'Shop', to: '/shop' },
      { labelVi: 'Giỏ hàng', labelEn: 'Cart', to: '/cart' },
      { labelVi: 'Thanh toán đơn hàng', labelEn: 'Checkout' },
    ];
  }
  if (cleanPath === '/orders/track') {
    return [
      { labelVi: 'Tài khoản thành viên', labelEn: 'Member Account', to: '/account' },
      { labelVi: 'Tra cứu & Theo dõi đơn hàng', labelEn: 'Track Order' },
    ];
  }
  if (cleanPath === '/account') {
    return [{ labelVi: 'Tài khoản Thành viên & Điểm thưởng', labelEn: 'Member Account & Rewards' }];
  }
  if (cleanPath === '/privacy') {
    return [{ labelVi: 'Chính sách Bảo mật', labelEn: 'Privacy Policy' }];
  }
  if (cleanPath === '/terms') {
    return [{ labelVi: 'Điều khoản Sử dụng', labelEn: 'Terms & Conditions' }];
  }
  if (cleanPath === '/shipping') {
    return [{ labelVi: 'Chính sách Vận chuyển & Đổi trả', labelEn: 'Shipping & Returns Policy' }];
  }
  if (cleanPath === '/tinh-calo-ly-ca-phe' || cleanPath === '/coffee-calories') {
    return [
      { labelVi: 'Trung tâm Tiện ích', labelEn: 'Tools Hub', to: '/tien-ich' },
      { labelVi: 'Tính Calo & Macro Ly Cà Phê', labelEn: 'Coffee Calorie & Macro Calculator' },
    ];
  }
  if (cleanPath === '/soi-nhan-ca-phe-sach' || cleanPath === '/clean-coffee-check') {
    return [
      { labelVi: 'Trung tâm Tiện ích', labelEn: 'Tools Hub', to: '/tien-ich' },
      { labelVi: 'Soi Nhãn Cà Phê Sạch Rang Mộc', labelEn: 'Clean Coffee Label Checker' },
    ];
  }
  if (cleanPath === '/ca-phe-du-lich' || cleanPath === '/travel-coffee-kit') {
    return [
      { labelVi: 'Trung tâm Tiện ích', labelEn: 'Tools Hub', to: '/tien-ich' },
      { labelVi: 'Kế Hoạch Cà Phê Du Lịch', labelEn: 'Travel Coffee Kit Planner' },
    ];
  }
  if (cleanPath === '/can-pha-che-bluetooth' || cleanPath === '/bluetooth-scale') {
    return [
      { labelVi: 'Trung tâm Tiện ích', labelEn: 'Tools Hub', to: '/tien-ich' },
      { labelVi: 'Cân Pha Chế Bluetooth & Flow-Rate', labelEn: 'Bluetooth Coffee Scale & Flow-Rate' },
    ];
  }
  if (cleanPath === '/kiem-dinh-nhan-xanh' || cleanPath === '/green-bean-grading') {
    return [
      { labelVi: 'Trung tâm Tiện ích', labelEn: 'Tools Hub', to: '/tien-ich' },
      { labelVi: 'Kiểm Định Nhân Xanh SCA 350g', labelEn: 'SCA 350g Green Bean Grading' },
    ];
  }
  if (cleanPath === '/eudr-xuat-khau' || cleanPath === '/eudr-compliance') {
    return [
      { labelVi: 'Trung tâm Tiện ích', labelEn: 'Tools Hub', to: '/tien-ich' },
      { labelVi: 'Kiểm Tra Tọa Độ Xuất Khẩu EUDR', labelEn: 'EUDR GeoJSON Validator' },
    ];
  }
  if (cleanPath === '/cham-diem-mat-bang-quan' || cleanPath === '/cafe-location-scorecard') {
    return [
      { labelVi: 'Trung tâm Tiện ích', labelEn: 'Tools Hub', to: '/tien-ich' },
      { labelVi: 'Chấm Điểm Mặt Bằng Mở Quán', labelEn: 'Cafe Site Selection Scorecard' },
    ];
  }
  if (cleanPath === '/tinh-gia-san-tmdt' || cleanPath === '/ecommerce-fee-calculator') {
    return [
      { labelVi: 'Trung tâm Tiện ích', labelEn: 'Tools Hub', to: '/tien-ich' },
      { labelVi: 'Tính Giá Bán & Phí Sàn TMĐT', labelEn: 'E-Commerce Fee & ROAS Calculator' },
    ];
  }
  if (cleanPath === '/thiet-ke-tem-nhan-ca-phe' || cleanPath === '/coffee-label-studio') {
    return [
      { labelVi: 'Trung tâm Tiện ích', labelEn: 'Tools Hub', to: '/tien-ich' },
      { labelVi: 'Thiết Kế Tem Nhãn & Mã Vạch EAN-13', labelEn: 'Legal Coffee Label Studio' },
    ];
  }
  if (cleanPath === '/phan-tich-me-rang-ror' || cleanPath === '/roast-ror-analyzer') {
    return [
      { labelVi: 'Trung tâm Tiện ích', labelEn: 'Tools Hub', to: '/tien-ich' },
      { labelVi: 'Phân Tích Mẻ Rang DTR% & RoR', labelEn: 'Roast Profile RoR Analyzer' },
    ];
  }
  if (cleanPath === '/chon-may-pha-ca-phe' || cleanPath === '/equipment-advisor') {
    return [
      { labelVi: 'Trung tâm Tiện ích', labelEn: 'Tools Hub', to: '/tien-ich' },
      { labelVi: 'Tư Vấn Chọn Máy Pha & Máy Xay', labelEn: 'Coffee Machine & Grinder Advisor' },
    ];
  }

  return [];
}

export const Breadcrumb: React.FC = () => {
  const { pathname } = useLocation();
  const { t, localePath, stripLocale } = useI18n();
  const { customBreadcrumb } = useStore();

  const cleanPath = stripLocale(pathname);

  if (
    cleanPath === '/' ||
    cleanPath.startsWith('/admin') ||
    cleanPath === '/mua-ngay' ||
    cleanPath === '/landing' ||
    cleanPath === '/offer' ||
    cleanPath === '/bo-suu-tap-rang-moc'
  ) {
    return null;
  }

  const trail = customBreadcrumb && customBreadcrumb.length > 0 ? customBreadcrumb : getDefaultTrail(cleanPath);
  if (trail.length === 0) {
    return null;
  }

  const isPantherTheme = cleanPath === '/personalities/black-panther';
  const quickLinks = getQuickInterlinks(cleanPath).filter((ql) => ql.to !== cleanPath);
  const backNode = trail.length > 1 ? trail[trail.length - 2] : { labelVi: 'Trang chủ', labelEn: 'Home', to: '/' };

  return (
    <div
      className={
        isPantherTheme
          ? 'bg-[#121212] text-[#F8F5EF] border-b border-white/10 transition-colors'
          : 'bg-white/80 dark:bg-[#131E18]/90 text-[#202020] dark:text-[#F1EFEA] border-b border-[#202020]/10 dark:border-white/10 transition-colors'
      }
    >
      <div className="max-w-[1280px] mx-auto px-3 sm:px-6 py-1 sm:py-2.5 flex items-center justify-between gap-2 sm:gap-3">
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1">
          {backNode.to && (
            <Link
              to={localePath(backNode.to)}
              title={t(`Quay lại ${backNode.labelVi}`, `Back to ${backNode.labelEn}`)}
              aria-label={t(`Quay lại ${backNode.labelVi}`, `Back to ${backNode.labelEn}`)}
              className={`sm:hidden inline-flex items-center justify-center w-6 h-6 rounded border shrink-0 ${
                isPantherTheme
                  ? 'border-[#C6A667]/40 text-[#C6A667]'
                  : 'border-[#202020]/15 dark:border-white/15 text-[#00552B] dark:text-[#C6A667]'
              }`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </Link>
          )}

          <nav aria-label="Breadcrumb" className="min-w-0 flex-1 overflow-x-auto no-scrollbar">
            <ol className="flex flex-nowrap items-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs whitespace-nowrap">
              <li className="inline-flex items-center shrink-0">
                <Link
                  to={localePath('/')}
                  aria-label={t('Trang chủ', 'Home')}
                  className={`inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                    isPantherTheme
                      ? 'text-[#F8F5EF]/70 hover:text-[#C6A667]'
                      : 'text-[#202020]/65 dark:text-[#F1EFEA]/65 hover:text-[#00552B] dark:hover:text-[#C6A667]'
                  }`}
                >
                  <Home className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">{t('Trang chủ', 'Home')}</span>
                </Link>
              </li>

              {trail.map((node, index) => {
                const isLast = index === trail.length - 1;
                const label = t(node.labelVi, node.labelEn);
                return (
                  <li key={`${label}-${index}`} className="inline-flex items-center gap-1 sm:gap-1.5 shrink-0">
                    <ChevronRight
                      className={`w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 ${
                        isPantherTheme ? 'text-white/35' : 'text-[#202020]/35 dark:text-[#F1EFEA]/35'
                      }`}
                    />
                    {!isLast && node.to ? (
                      <Link
                        to={localePath(node.to)}
                        className={`transition-colors truncate max-w-[115px] sm:max-w-[220px] ${
                          isPantherTheme
                            ? 'text-[#F8F5EF]/75 hover:text-[#C6A667]'
                            : 'text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-[#00552B] dark:hover:text-[#C6A667]'
                        }`}
                      >
                        {label}
                      </Link>
                    ) : (
                      <span
                        aria-current="page"
                        className={`font-semibold truncate max-w-[175px] sm:max-w-[340px] ${
                          isPantherTheme ? 'text-[#C6A667]' : 'text-[#00552B] dark:text-[#C6A667]'
                        }`}
                      >
                        {label}
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
          </nav>
        </div>

        {/* Web Interlinks for quick cross-navigation */}
        {quickLinks.length > 0 && (
          <div className="hidden lg:flex items-center gap-3 text-[11px] shrink-0">
            <span
              className={`inline-flex items-center gap-1 uppercase tracking-wider font-semibold ${
                isPantherTheme ? 'text-white/45' : 'text-[#202020]/45 dark:text-[#F1EFEA]/45'
              }`}
            >
              <Compass className="w-3 h-3" />
              {t('Liên kết nhanh:', 'Quick Links:')}
            </span>
            <div className="flex items-center gap-2.5">
              {quickLinks.slice(0, 4).map((ql, idx) => (
                <React.Fragment key={ql.to}>
                  {idx > 0 && (
                    <span className={isPantherTheme ? 'text-white/20' : 'text-[#202020]/20 dark:text-white/20'}>·</span>
                  )}
                  <Link
                    to={localePath(ql.to)}
                    className={`transition-colors whitespace-nowrap hover:underline ${
                      isPantherTheme
                        ? 'text-[#F8F5EF]/75 hover:text-[#C6A667]'
                        : 'text-[#202020]/75 dark:text-[#F1EFEA]/75 hover:text-[#00552B] dark:hover:text-[#C6A667]'
                    }`}
                  >
                    {t(ql.labelVi, ql.labelEn)}
                  </Link>
                </React.Fragment>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
