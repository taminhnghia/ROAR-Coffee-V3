import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { OemBagMockupStudio } from '../components/OemBagMockupStudio';
import { DigitalCoaCenter } from '../components/DigitalCoaCenter';
import { B2BCreditVatPortal } from '../components/B2BCreditVatPortal';
import { CuppingTourBookingHub } from '../components/CuppingTourBookingHub';
import { RmaTicketCenter } from '../components/RmaTicketCenter';
import { BaristaSopCostingKit } from '../components/BaristaSopCostingKit';

interface ProPageShellProps {
  kicker: string;
  title: string;
  subtitle: string;
  relatedLinks?: { to: string; label: string }[];
  children: React.ReactNode;
}

const ProPageShell: React.FC<ProPageShellProps> = ({ kicker, title, subtitle, relatedLinks = [], children }) => (
  <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
    <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[#202020]/10 dark:border-white/10 print:hidden">
      <div className="space-y-1.5 max-w-2xl">
        <p className="text-xs font-semibold tracking-wider text-[#00552B] dark:text-[#C6A667]">{kicker}</p>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111111] dark:text-[#F8F5EF]">
          {title}
        </h1>
        <p className="text-sm text-[#202020]/70 dark:text-white/70 leading-relaxed">{subtitle}</p>
      </div>
      {relatedLinks.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
          {relatedLinks.map((lnk) => (
            <Link
              key={lnk.to}
              to={lnk.to}
              className="inline-flex items-center gap-1 text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap"
            >
              <span>{lnk.label}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          ))}
        </div>
      )}
    </header>
    {children}
  </div>
);

export const OemStudioPage: React.FC = () => {
  const { t } = useI18n();
  return (
    <ProPageShell
      kicker="ROAR ROASTERY OEM · PRIVATE LABEL"
      title={t('Thiết Kế Bao Bì & Gia Công Thương Hiệu Riêng', 'Private Label Bag & OEM Mockup Studio')}
      subtitle={t(
        'Tự phối màu túi cà phê, tải logo thương hiệu của bạn, xem mặt trước & mặt sau trực tiếp rồi đính kèm ngay vào Link Báo Giá Ký Điện Tử.',
        'Customize pouch finish, upload your logo, preview front & back labels, and attach specs directly to an E-Sign Proposal.'
      )}
      relatedLinks={[
        { to: '/bao-gia-dien-tu', label: t('Báo giá Ký Điện Tử', 'E-Sign Proposal') },
        { to: '/chung-thu-coa', label: t('Chứng thư COA', 'Digital COA') },
        { to: '/cong-no-b2b', label: t('Công nợ & VAT B2B', 'B2B Credit & VAT') },
      ]}
    >
      <OemBagMockupStudio />
    </ProPageShell>
  );
};

export const DigitalCoaPage: React.FC = () => {
  const { t } = useI18n();
  const { code } = useParams<{ code?: string }>();
  return (
    <ProPageShell
      kicker="QUALITY ASSURANCE · DIGITAL COA"
      title={t('Chứng Thư Chất Lượng Số & Truy Xuất Lô Rang (COA)', 'Digital COA & Roast Batch Traceability')}
      subtitle={t(
        'Tra cứu minh bạch điểm chấm SCA Cupping, độ ẩm, tỷ trọng hạt, vùng nguyên liệu và thời điểm Degas tối ưu của từng mẻ rang tại ROAR Coffee.',
        'Inspect SCA cupping scores, bean moisture, density, farm elevation, and optimal degas windows for every ROAR Coffee roast batch.'
      )}
      relatedLinks={[
        { to: '/trace', label: t('Theo dõi Mẻ Rang', 'Roast Tracker') },
        { to: '/dat-lich-thu-nem', label: t('Đặt lịch Thử Nếm', 'Book Cupping') },
      ]}
    >
      <DigitalCoaCenter initialCode={code} />
    </ProPageShell>
  );
};

export const B2BCreditPortalPage: React.FC = () => {
  const { t } = useI18n();
  return (
    <ProPageShell
      kicker="ROAR B2B FINANCE · NET 15 / NET 30"
      title={t('Cổng Công Nợ, Hạn Mức & Hóa Đơn VAT Doanh Nghiệp', 'B2B Credit Limit, Ledger & VAT E-Invoice Portal')}
      subtitle={t(
        'Theo dõi hạn mức công nợ theo kỳ thanh toán, đối chiếu lịch sử chứng từ và gửi yêu cầu xuất hóa đơn điện tử VAT chuẩn kế toán chỉ trong 1 phút.',
        'Track Net 15/30 credit utilization, reconcile invoices and payments, and request compliant VAT e-invoices in one place.'
      )}
      relatedLinks={[
        { to: '/bao-gia-dien-tu', label: t('Tạo Báo Giá E-Sign', 'Create E-Sign Quote') },
        { to: '/oem-studio', label: t('Thiết kế Bao bì OEM', 'OEM Bag Studio') },
      ]}
    >
      <B2BCreditVatPortal />
    </ProPageShell>
  );
};

export const CuppingTourPage: React.FC = () => {
  const { t } = useI18n();
  return (
    <ProPageShell
      kicker="ROAR ROASTERY HOSPITALITY"
      title={t('Đặt Lịch Thử Nếm (Cupping) & Tham Quan Xưởng Rang', 'Book Specialty Cupping & Roastery Tour')}
      subtitle={t(
        'Chọn khung giờ trải nghiệm trực tiếp cùng Head Roaster tại xưởng rang ROAR Coffee và nhận ngay vé điện tử có mã QR check-in.',
        'Reserve a guided cupping table or B2B sample roast session with our Head Roaster and receive an instant QR boarding pass.'
      )}
      relatedLinks={[
        { to: '/chung-thu-coa', label: t('Xem Chứng Thư COA', 'Inspect Digital COA') },
        { to: '/coffee-lab', label: t('Coffee Lab', 'Coffee Lab') },
      ]}
    >
      <CuppingTourBookingHub />
    </ProPageShell>
  );
};

export const RmaSupportPage: React.FC = () => {
  const { t } = useI18n();
  return (
    <ProPageShell
      kicker="ROAR CARE · 7-DAY FRESH ROAST GUARANTEE"
      title={t('Trung Tâm Hỗ Trợ Đơn Hàng & Đổi Trả (RMA)', 'Order Support & RMA Ticket Center')}
      subtitle={t(
        'Gửi yêu cầu đổi độ xay, xử lý hư hại vận chuyển, bảo hành hạt rang hoặc hỗ trợ đơn hàng trực tiếp tới đội ngũ ROAR Care.',
        'Open a support ticket for grind exchanges, shipping issues, or roast warranty claims with real-time resolution tracking.'
      )}
      relatedLinks={[
        { to: '/tra-cuu-don-hang', label: t('Tra cứu đơn hàng', 'Track Order') },
        { to: '/account', label: t('Tài khoản thành viên', 'Member Account') },
      ]}
    >
      <RmaTicketCenter />
    </ProPageShell>
  );
};

export const BaristaSopPage: React.FC = () => {
  const { t } = useI18n();
  return (
    <ProPageShell
      kicker="HORECA PARTNER TOOLKIT · BARISTA SOP"
      title={t('Bộ Công Thức Pha Chế Chuẩn Quán & Tính Cost Ly', 'Barista SOP & Drink Menu Costing Kit')}
      subtitle={t(
        'Định lượng chuẩn cho 6 món cà phê chủ lực theo giá hạt sỉ ROAR, tự tính lãi gộp từng ly và checklist mở ca / đóng ca in được cho nhân viên quán.',
        'Standardized recipes for 6 flagship drinks tied to ROAR wholesale bean cost, plus printable opening and closing shift checklists.'
      )}
      relatedLinks={[
        { to: '/cafe-calculator', label: t('Tính Lợi Nhuận Mở Quán', 'Café Margin Calculator') },
        { to: '/oem-studio', label: t('Thiết kế Bao bì OEM', 'OEM Bag Studio') },
        { to: '/cong-no-b2b', label: t('Công nợ B2B', 'B2B Credit Portal') },
      ]}
    >
      <BaristaSopCostingKit />
    </ProPageShell>
  );
};
