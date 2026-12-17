import React, { useEffect, useState } from 'react';
import { CheckCircle2, Plus, Sparkles, X } from 'lucide-react';
import type {
  ErpApprovalRecord,
  ErpESignDocument,
  ErpShiftPlan,
  ErpSubModuleId,
  ErpSuiteState,
  ErpWorkspaceDocItem,
} from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import { ErpSmartProductPicker, type SmartProductOption } from './ErpSmartProductPicker';

interface ErpQuickCreateModalProps {
  open: boolean;
  onClose: () => void;
  activeSubModule: ErpSubModuleId;
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  isManager: boolean;
  currentUserName?: string;
}

export const ERP_QUICK_CREATE_LABEL: Record<ErpSubModuleId, string> = {
  system_setup: 'Khởi tạo Biến Setup',
  approvals: 'Tạo Phiếu duyệt',
  esign: 'Tạo Văn bản ký',
  mrp_qc: 'Tạo Lệnh SX',
  accounting_gl: 'Hạch toán nhanh',
  sales_fmcg: 'Tạo Đơn bán SO',
  warehouse_wms: 'Nhập Lô hàng / HSD',
  cash_treasury: 'Lập Phiếu Thu / Chi',
  chain_ops: 'Tạo Phiếu Bếp KDS',
  retail_loyalty: 'Đăng ký Thành viên Loyalty',
  chain_finance: 'Nhập dòng Đối soát Sàn/NH',
  store_ops: 'Mở Phiên Kiểm kê Kho',
  omnichannel_tax: 'Tiếp nhận Đơn Giao hàng',
  dms_franchise: 'Tạo Tuyến Bán hàng DMS',
  power_governance: 'Thêm Kỳ Khóa sổ Kế toán',
  enterprise_suite: 'Lập Định mức Ngân sách',
  nexo_tier1_suite: 'Lập Định mức Ngân sách',
  nexo_frontier_suite: 'Chạy AI Action Copilot',
  nexo_apex_suite: 'Mở Phòng Giọng nói Multi-Agent',
  nexo_horizon_suite: 'Mở NEXO Horizon 2028+',
  procurement_rfq: 'Tạo RFQ mua hàng',
  hrm_suite: 'Tạo Đơn nghỉ phép',
  maintenance: 'Tạo Phiếu bảo dưỡng',
  pos_restaurant: 'Thêm Bàn phục vụ',
  rental: 'Tạo Lịch cho thuê',
  fleet: 'Thêm Xe đội xe',
  timesheet_budget: 'Ghi Giờ dự án',
  planning_referrals: 'Xếp Ca làm mới',
  discuss: 'Tạo Kênh thảo luận',
  docs_sheets_esg: 'Lưu Tài liệu mới',
  knowledge_lms: 'Viết Bài kiến thức',
  events_surveys: 'Tạo Sự kiện mới',
  studio: 'Thêm Bản ghi Studio',
  marketing_campaigns: 'Tạo Chiến dịch MKT',
  marketing_trade_promo: 'Tạo CT Trade & POSM',
  marketing_content_social: 'Thêm Lịch Content',
  marketing_crm_leads: 'Thêm Lead Khách hàng',
  executive_pro: 'Quét Hóa Đơn AI',
  reports_hub: 'Xuất Báo cáo 360°',
  roastery_pro_ops: 'Chốt Mẻ Rang & Đồng bộ Web',
};

const ERP_QUICK_GUIDE: Record<ErpSubModuleId, string> = {
  system_setup:
    'Sử dụng 7 tab trong phân hệ Setup Hệ thống để khai báo Logo công ty, Kho hàng 4 cấp (Trung tâm → Điều phối → Phân phối → Dropshipping), Sản phẩm, Nhân sự, Tiền mặt 111, Ngân hàng 112 và nối kết tới từng phân hệ.',
  approvals:
    'Bước 1: Chọn mẫu nhanh hoặc nhập tiêu đề & số tiền. Từ 5.000.000đ trở lên hệ thống tự động định tuyến qua 2 cấp duyệt.',
  esign:
    'Bước 1: Chọn mẫu điều khoản hoặc soạn nội dung, nhập tên đối tác rồi phát hành. Sau khi phát hành có thể Trình duyệt hoặc Ký tay cấp mã SHA-256.',
  mrp_qc:
    'Bước 1: Chọn định mức nguyên vật liệu (BoM) và số lượng sản xuất. Khi hoàn thành lệnh, hệ thống tự động định khoản Nợ 155 / Có 152, 334.',
  accounting_gl:
    'Bước 1: Chọn 1 trong 4 mẫu nghiệp vụ chuẩn để điền sẵn cặp tài khoản Nợ / Có cân đối, sau đó điều chỉnh số tiền và bấm Ghi sổ.',
  sales_fmcg:
    'Bước 1: Nhập khách hàng, kênh bán và sản phẩm. Khi xác nhận, hệ thống tự động tạo Công nợ Phải thu (TK 131), hạch toán Doanh thu (TK 511) và đẩy Phiếu xuất kho (XK-SO) xuống Kho.',
  warehouse_wms:
    'Bước 1: Chọn kho chi nhánh, nhập mã SKU, số Lô (Lot/Batch), Ngày sản xuất và Hạn sử dụng để theo dõi cảnh báo cận date & xuất kho theo FEFO.',
  cash_treasury:
    'Bước 1: Chọn Phiếu Thu hoặc Phiếu Chi, chọn Két chi nhánh và số tiền. Hệ thống tự động cập nhật tồn quỹ, ca thu ngân đang mở và ghi Sổ cái Kế toán.',
  chain_ops:
    'Bước 1: Nhập tên bàn/mã đơn và tên món để đẩy nhanh xuống màn hình Bếp / Bar (KDS), sẵn sàng theo dõi tiến độ chế biến và tách bill thanh toán.',
  retail_loyalty:
    'Bước 1: Nhập họ tên và số điện thoại khách hàng để cấp mã thành viên Loyalty, tích điểm tự động tại quầy POS bán lẻ.',
  chain_finance:
    'Bước 1: Nhập dòng tiền về từ ngân hàng hoặc sàn giao đồ ăn (kèm hoa hồng sàn nếu có) để kế toán khớp sổ & tách chi phí tự động.',
  store_ops:
    'Bước 1: Chọn kho/chi nhánh cần kiểm kê để hệ thống tự động nạp toàn bộ tồn kho theo từng lô & HSD sẵn sàng đếm thực tế.',
  omnichannel_tax:
    'Bước 1: Nhập thông tin khách và món từ sàn giao đồ ăn (GrabFood/ShopeeFood/BeFood) để đẩy thẳng vào Bếp KDS và tính hoa hồng sàn.',
  dms_franchise:
    'Bước 1: Đặt tên tuyến bán hàng, chọn thứ trong tuần và điểm bán đầu tiên để Sales đi thị trường check-in & chốt đơn SO.',
  power_governance:
    'Bước 1: Chọn kỳ kế toán (YYYY-MM) cần quản lý khóa sổ để kiểm soát chứng từ thuế, kiểm kê và hạch toán theo tháng.',
  enterprise_suite:
    'Bước 1: Nhập tên bộ phận/chi nhánh và hạn mức ngân sách tháng. Hệ thống tự cảnh báo khi đạt 80% và chặn vượt 100% định mức.',
  nexo_tier1_suite:
    'Mở trực tiếp 6 phân hệ Tier-1 ERP (3-Way Match, Ngân sách & FX, No-Code Rules, Xưởng OEE, TMĐT/API và Hợp đồng Định kỳ) để thao tác trực tiếp.',
  nexo_frontier_suite:
    'Sử dụng trực tiếp 7 hệ thống NEXO Frontier 2026+: AI Action Copilot & OCR, Process Mining, Hợp nhất & What-If 13 tuần, Heat-map Kho, QR ESG, Smart Bank và Fraud Shield.',
  nexo_apex_suite:
    'Sử dụng trực tiếp 5 hệ thống NEXO Apex 2027+: Phòng Điều hành Giọng nói & Multi-Agent, Định giá Động AI theo FEFO, AI Camera chấm kệ DMS & IoT dự báo hỏng máy, Cổng EDI/ASN & Đàm phán HĐ, Zero-Trust ABAC & Sandbox 1 chạm.',
  nexo_horizon_suite:
    'Sử dụng trực tiếp 4 hệ thống NEXO Horizon 2028+: Chia Doanh thu Nhượng quyền & VietQR tự động, AI Định tuyến VRP & Ghép chuyến đội xe, Sàn Đấu giá Ngược NCC và Cổng Cổ đông & Kiểm toán bảo mật.',
  procurement_rfq:
    'Bước 1: Nhập tên vật tư, số lượng cần mua và ít nhất 1 báo giá nhà cung cấp. Sau khi tạo có thể thêm tiếp nhiều báo giá để so sánh & chốt PO.',
  hrm_suite:
    'Bước 1: Chọn loại nghỉ phép, ngày bắt đầu/kết thúc và lý do để gửi trưởng bộ phận phê duyệt trực tiếp.',
  maintenance:
    'Bước 1: Chọn thiết bị cần kiểm tra, phân loại sự cố hoặc định kỳ và mô tả hiện trạng để đội kỹ thuật tiếp nhận.',
  pos_restaurant:
    'Bước 1: Đặt tên bàn, chọn khu vực (Tầng 1, Tầng 2, Sân vườn...) và sức chứa ghế để bổ sung ngay vào sơ đồ gọi món.',
  rental:
    'Bước 1: Nhập tài sản, khách thuê và khoảng ngày. Hệ thống tự kiểm tra chống trùng lịch trên cùng mã tài sản.',
  fleet:
    'Bước 1: Nhập biển số, dòng xe và tài xế phụ trách để theo dõi hạn đăng kiểm, bảo hiểm và chi phí nhiên liệu.',
  timesheet_budget:
    'Bước 1: Chọn dự án, mô tả đầu việc và số giờ thực hiện để tự động tính chi phí nội bộ và doanh thu Billable.',
  planning_referrals:
    'Bước 1: Chọn nhân sự, ngày và khung ca làm việc. Hệ thống tự kiểm tra trùng lịch trước khi lưu.',
  discuss:
    'Bước 1: Đặt tên kênh thảo luận phòng ban hoặc dự án. Sau khi tạo có thể nhắn tin và mở phòng họp Video trực tuyến ngay.',
  docs_sheets_esg:
    'Bước 1: Chọn thư mục lưu trữ, đặt tên tài liệu và dán liên kết (nếu có) để đồng bộ cho toàn bộ đội ngũ.',
  knowledge_lms:
    'Bước 1: Đặt tiêu đề, chọn danh mục SOP và viết nội dung hướng dẫn quy trình nội bộ.',
  events_surveys:
    'Bước 1: Nhập tên sự kiện, ngày tổ chức, địa điểm và sức chứa để mở danh sách đăng ký & check-in QR.',
  studio:
    'Bước 1: Chọn ứng dụng nội bộ đã thiết kế trong NEXO Studio và nhập nhanh dữ liệu bản ghi mới.',
  marketing_campaigns:
    'Tạo chiến dịch Marketing mới (Facebook, TikTok, Zalo, Trade, Event), đặt ngân sách và theo dõi chi tiêu, lượt tiếp cận, Lead và doanh thu ROAS trực tiếp trong phân hệ.',
  marketing_trade_promo:
    'Khởi tạo chương trình Trade Marketing, trưng bày POSM, Sampling hoặc chiết khấu sản lượng theo kênh GT/MT/HoReCa và chọn sản phẩm áp dụng.',
  marketing_content_social:
    'Lập lịch đăng bài Content & Social Media đa nền tảng, gắn người thực hiện và theo dõi trạng thái duyệt bài đến khi xuất bản.',
  marketing_crm_leads:
    'Nhập nhanh Lead từ quảng cáo, hội chợ hoặc giới thiệu để phân công nhân sự kinh doanh chăm sóc và chuyển đổi sang đơn hàng SO.',
  executive_pro:
    'Sử dụng AI Vision Quét Hóa Đơn & Ủy nhiệm chi, Dự báo Đứt hàng, Tuổi nợ AR/AP, Bảng lương BHXH/TNCN, Cây OKR và Màn hình Phụ POS.',
  reports_hub:
    'Trung tâm Báo cáo Tổng hợp 360° ROAR Coffee: phân tích Bán hàng đa chiều (Chi nhánh, Nhân viên, Tuyến DMS, Địa bàn, Kênh, SKU, Khách hàng), Kho & Xuất-Nhập-Tồn FEFO, Mua hàng PO/NCC, Đi tuyến & Giao vận, Hợp đồng, Thu Chi & Công nợ, Sản xuất, Nhân sự & Marketing. Xuất Excel 10 sheet hoặc In/PDF chuẩn CIP.',
  roastery_pro_ops:
    'Bộ 5 công cụ Vận hành ROAR ERP Pro: Đồng bộ đơn Web↔ERP trừ kho BOM FEFO, Tính giá thành & hao hụt mẻ rang, Kiểm kê quét mã vạch/QR, Mô phỏng dòng tiền 90 ngày + VietQR thu nợ B2B, và Đối soát sao kê Excel + Khóa kỳ kế toán.',
};

export const ErpQuickCreateModal: React.FC<ErpQuickCreateModalProps> = ({
  open,
  onClose,
  activeSubModule,
  state,
  onStateChange,
  isManager,
  currentUserName = 'Thành viên NEXO',
}) => {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);
  const plus3Days = new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10);

  // Approvals
  const [aprCat, setAprCat] = useState<ErpApprovalRecord['category']>('expense');
  const [aprTitle, setAprTitle] = useState('');
  const [aprDept, setAprDept] = useState('Kinh doanh');
  const [aprAmount, setAprAmount] = useState('2500000');
  const [aprDesc, setAprDesc] = useState('');

  // E-Sign
  const [docType, setDocType] = useState<ErpESignDocument['docType']>('contract');
  const [docTitle, setDocTitle] = useState('');
  const [docPartner, setDocPartner] = useState('');
  const [docContent, setDocContent] = useState('');

  // MRP
  const [bomId, setBomId] = useState(state.boms?.[0]?.id || '');
  const [moQty, setMoQty] = useState('50');
  const [moAssignee, setMoAssignee] = useState(currentUserName);
  const [moDueDate, setMoDueDate] = useState(plus3Days);

  // Accounting quick balanced entry
  const [jeRef, setJeRef] = useState(`CT-${today.slice(5).replace('-', '')}`);
  const [jeDesc, setJeDesc] = useState('Thu tiền khách hàng thanh toán đơn hàng');
  const [jeDebitAcc, setJeDebitAcc] = useState('112');
  const [jeCreditAcc, setJeCreditAcc] = useState('511');
  const [jeAmount, setJeAmount] = useState('15000000');

  // RFQ
  const [rfqItem, setRfqItem] = useState('');
  const [rfqQty, setRfqQty] = useState('100');
  const [rfqUnit, setRfqUnit] = useState('kg');
  const [rfqVendor, setRfqVendor] = useState('');
  const [rfqPrice, setRfqPrice] = useState('120000');

  // Sales FMCG SO
  const [soCustomer, setSoCustomer] = useState('');
  const [soChannel, setSoChannel] = useState<'distributor_gt' | 'supermarket_mt' | 'retail_store' | 'fnb_b2b'>('distributor_gt');
  const [soTerms, setSoTerms] = useState<'immediate' | 'net_7' | 'net_15' | 'net_30'>('net_15');
  const [soWarehouseId, setSoWarehouseId] = useState(state.warehouses?.[0]?.id || 'wh_dc');
  const [soSku, setSoSku] = useState(state.stockLots?.[0]?.sku || 'CF-ARABICA-500');
  const [soProductName, setSoProductName] = useState(state.stockLots?.[0]?.productName || 'Cà phê hạt Arabica 500g');
  const [soQty, setSoQty] = useState('10');
  const [soUnitPrice, setSoUnitPrice] = useState('220000');

  // Warehouse WMS New Lot
  const [lotWarehouseId, setLotWarehouseId] = useState(state.warehouses?.[0]?.id || 'wh_dc');
  const [lotSku, setLotSku] = useState('');
  const [lotProductName, setLotProductName] = useState('');
  const [lotNumber, setLotNumber] = useState(`LOT-${today.slice(2).replace(/-/g, '')}`);
  const [lotQty, setLotQty] = useState('50');
  const [lotUnit, setLotUnit] = useState('thùng');
  const [lotUnitCost, setLotUnitCost] = useState('180000');
  const [lotExpiryDate, setLotExpiryDate] = useState(
    new Date(Date.now() + 180 * 86400_000).toISOString().slice(0, 10)
  );

  // Cash Treasury quick voucher
  const [cashDir, setCashDir] = useState<'in' | 'out'>('in');
  const [cashVaultId, setCashVaultId] = useState(state.cashVaults?.[1]?.id || state.cashVaults?.[0]?.id || 'vault_retail_q1');
  const [cashParty, setCashParty] = useState('');
  const [cashAmount, setCashAmount] = useState('1500000');
  const [cashDesc, setCashDesc] = useState('');

  // Chain Ops / Retail Loyalty / Chain Finance quick create
  const [qkTable, setQkTable] = useState('Bàn 06 — Tầng 1');
  const [qkDish, setQkDish] = useState('Cà phê Sữa Đá NEXO');
  const [qkPrice, setQkPrice] = useState('45000');
  const [qkMemName, setQkMemName] = useState('');
  const [qkMemPhone, setQkMemPhone] = useState('');
  const [qkReconRef, setQkReconRef] = useState('');
  const [qkReconGross, setQkReconGross] = useState('3500000');
  const [qkReconFee, setQkReconFee] = useState('700000');
  const [qkStWh, setQkStWh] = useState('wh_store_q1');
  const [qkStNote, setQkStNote] = useState('');
  const [qkDelCust, setQkDelCust] = useState('');
  const [qkDelDish, setQkDelDish] = useState('Matcha Latte Kem Cheese');
  const [qkDmsName, setQkDmsName] = useState('');
  const [qkDmsOutlet, setQkDmsOutlet] = useState('');
  const [qkPeriodYm, setQkPeriodYm] = useState(today.slice(0, 7));

  // Enterprise budget control quick create
  const [entBudgetDept, setEntBudgetDept] = useState('Phòng Kinh doanh GT');
  const [entBudgetLimit, setEntBudgetLimit] = useState('120000000');

  // HRM leave
  const [lvType, setLvType] = useState<'annual' | 'sick' | 'unpaid' | 'business_trip'>('annual');
  const [lvFrom, setLvFrom] = useState(today);
  const [lvTo, setLvTo] = useState(today);
  const [lvReason, setLvReason] = useState('');

  // Maintenance
  const [mrEqId, setMrEqId] = useState(state.maintenanceEquipment?.[0]?.id || '');
  const [mrType, setMrType] = useState<'corrective' | 'preventive'>('corrective');
  const [mrIssue, setMrIssue] = useState('');

  // POS Table
  const [tblName, setTblName] = useState('');
  const [tblZone, setTblZone] = useState('Tầng 1');
  const [tblSeats, setTblSeats] = useState('4');

  // Rental
  const [rentAsset, setRentAsset] = useState('');
  const [rentCode, setRentCode] = useState('TS-THUE-01');
  const [rentCust, setRentCust] = useState('');
  const [rentStart, setRentStart] = useState(today);
  const [rentEnd, setRentEnd] = useState(plus3Days);
  const [rentRate, setRentRate] = useState('350000');

  // Fleet
  const [vehPlate, setVehPlate] = useState('');
  const [vehModel, setVehModel] = useState('');
  const [vehDriver, setVehDriver] = useState('');

  // Timesheet
  const [tsProject, setTsProject] = useState('');
  const [tsTask, setTsTask] = useState('');
  const [tsHours, setTsHours] = useState('4');

  // Planning shift
  const [shEmp, setShEmp] = useState(currentUserName);
  const [shDate, setShDate] = useState(today);
  const [shType, setShType] = useState<ErpShiftPlan['shiftType']>('full_day');

  // Discuss channel
  const [chName, setChName] = useState('');
  const [chDesc, setChDesc] = useState('');

  // Docs
  const [wDocFolder, setWDocFolder] = useState<ErpWorkspaceDocItem['folder']>('operations');
  const [wDocTitle, setWDocTitle] = useState('');
  const [wDocSummary, setWDocSummary] = useState('');

  // Knowledge
  const [kbTitle, setKbTitle] = useState('');
  const [kbCategory, setKbCategory] = useState('Quy trình vận hành');
  const [kbContent, setKbContent] = useState('');

  // Event
  const [evtTitle, setEvtTitle] = useState('');
  const [evtDate, setEvtDate] = useState(plus3Days);
  const [evtLoc, setEvtLoc] = useState('Văn phòng NEXO');

  // Studio record
  const [studioAppId, setStudioAppId] = useState(state.studioApps?.[0]?.id || '');
  const [studioValues, setStudioValues] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setErr(null);
    if (!bomId && state.boms?.[0]?.id) setBomId(state.boms[0].id);
    if (!mrEqId && state.maintenanceEquipment?.[0]?.id) setMrEqId(state.maintenanceEquipment[0].id);
    if (!studioAppId && state.studioApps?.[0]?.id) setStudioAppId(state.studioApps[0].id);
  }, [open, bomId, mrEqId, studioAppId, state.boms, state.maintenanceEquipment, state.studioApps]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const submit = async (url: string, body: Record<string, unknown>) => {
    setBusy(true);
    setErr(null);
    try {
      const res = await memberAuthFetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(res);
      if (errorText || !res.ok) {
        setErr(errorText || 'Không thể lưu bản ghi mới.');
        return;
      }
      if (data?.state) onStateChange(data.state);
      onClose();
    } catch {
      setErr('Không thể kết nối máy chủ ERP. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    switch (activeSubModule) {
      case 'approvals':
        await submit('/api/erp/approvals', {
          category: aprCat,
          title: aprTitle,
          department: aprDept,
          amountVnd: Number(aprAmount) || 0,
          neededByDate: plus3Days,
          approverLevel1: 'Trưởng bộ phận',
          approverLevel2: 'Ban Giám đốc',
          description: aprDesc,
        });
        break;
      case 'esign':
        await submit('/api/erp/esign', {
          docType,
          title: docTitle,
          counterpartyName: docPartner,
          content: docContent,
        });
        break;
      case 'mrp_qc':
        await submit('/api/erp/manufacturing-orders', {
          bomId,
          plannedQty: Math.max(1, Number(moQty) || 1),
          assignee: moAssignee,
          dueDate: moDueDate,
        });
        break;
      case 'accounting_gl': {
        const amt = Math.max(1, Number(jeAmount) || 0);
        await submit('/api/erp/accounting/journals', {
          date: today,
          reference: jeRef,
          description: jeDesc,
          lines: [
            { accountCode: jeDebitAcc, debitVnd: amt, creditVnd: 0 },
            { accountCode: jeCreditAcc, debitVnd: 0, creditVnd: amt },
          ],
        });
        break;
      }
      case 'sales_fmcg':
        await submit('/api/erp/sales-orders', {
          customerName: soCustomer,
          channel: soChannel,
          paymentTerms: soTerms,
          warehouseId: soWarehouseId,
          autoConfirm: true,
          lines: [
            {
              sku: soSku.trim() || 'SKU-FMCG',
              productName: soProductName.trim() || 'Sản phẩm FMCG',
              unit: 'đơn vị',
              qty: Math.max(1, Number(soQty) || 1),
              bonusQty: 0,
              unitPriceVnd: Math.max(0, Number(soUnitPrice) || 0),
              discountPct: 0,
            },
          ],
        });
        break;
      case 'warehouse_wms':
        await submit('/api/erp/wms/lots', {
          warehouseId: lotWarehouseId,
          sku: lotSku.trim() || 'SKU-MOI',
          productName: lotProductName.trim() || 'Hàng hóa nhập lô mới',
          category: 'fmcg_finished',
          lotNumber: lotNumber.trim() || `LOT-${today.replace(/-/g, '')}`,
          mfgDate: today,
          expiryDate: lotExpiryDate,
          qtyOnHand: Math.max(1, Number(lotQty) || 1),
          unit: lotUnit.trim() || 'thùng',
          unitCostVnd: Math.max(0, Number(lotUnitCost) || 0),
          minStockLevel: 10,
        });
        break;
      case 'cash_treasury':
        await submit('/api/erp/cash/transactions', {
          vaultId: cashVaultId,
          direction: cashDir,
          category: cashDir === 'in' ? 'receipt_sales' : 'payment_expense',
          counterpartyName: cashParty,
          amountVnd: Math.max(1000, Number(cashAmount) || 0),
          description: cashDesc,
        });
        break;
      case 'chain_ops':
        await submit('/api/erp/chain/kds', {
          branchId: 'wh_fnb_td',
          tableLabel: qkTable,
          channel: 'dine_in',
          items: [
            {
              name: qkDish,
              qty: 1,
              unitPriceVnd: Math.max(1000, Number(qkPrice) || 45000),
              station: 'bar',
            },
          ],
        });
        break;
      case 'retail_loyalty':
        await submit('/api/erp/retail/loyalty/members', {
          fullName: qkMemName,
          phone: qkMemPhone,
          pointsBalance: 50,
        });
        break;
      case 'chain_finance':
        await submit('/api/erp/finance-chain/reconciliations', {
          sourceChannel: 'grabfood',
          branchId: 'wh_fnb_td',
          referenceText: qkReconRef,
          grossAmountVnd: Math.max(1000, Number(qkReconGross) || 0),
          platformFeeVnd: Math.max(0, Number(qkReconFee) || 0),
        });
        break;
      case 'store_ops':
        await submit('/api/erp/store-ops/stocktakes', {
          warehouseId: qkStWh,
          note: qkStNote || 'Kiểm kê nhanh chi nhánh',
        });
        break;
      case 'omnichannel_tax':
        await submit('/api/erp/omni/delivery-orders', {
          channel: 'grabfood',
          branchId: 'wh_fnb_td',
          customerName: qkDelCust || 'Khách đặt GrabFood',
          commissionPct: 20,
          autoPushKds: true,
          lines: [{ sku: 'FNB-DEL', itemName: qkDelDish || 'Matcha Latte', qty: 2, unitPriceVnd: 59000 }],
        });
        break;
      case 'dms_franchise':
        await submit('/api/erp/dms/routes', {
          routeName: qkDmsName || 'Tuyến Sales thị trường mới',
          dayOfWeek: 'T4',
          visits: [{ outletName: qkDmsOutlet || 'Đại lý Minh Tâm', channel: 'GT', address: 'TP.HCM' }],
        });
        break;
      case 'power_governance':
        await submit('/api/erp/governance/periods', {
          period: qkPeriodYm,
          status: 'open',
          note: 'Kỳ kế toán tạo nhanh',
        });
        break;
      case 'enterprise_suite':
        await submit('/api/erp/enterprise/budgets', {
          period: qkPeriodYm,
          branchName: entBudgetDept.trim() || 'Chi nhánh Trung tâm',
          costGroup: 'marketing_platform',
          budgetLimitVnd: Math.max(1_000_000, Number(entBudgetLimit) || 100_000_000),
          warningPct: 80,
          hardCap: true,
        });
        break;
      case 'procurement_rfq':
        await submit('/api/erp/rfqs', {
          itemName: rfqItem,
          requestedQty: Math.max(1, Number(rfqQty) || 1),
          unit: rfqUnit,
          quotes: rfqVendor.trim()
            ? [
                {
                  vendorName: rfqVendor.trim(),
                  unitPriceVnd: Number(rfqPrice) || 0,
                  leadTimeDays: 3,
                  paymentTerms: 'Chuyển khoản 15 ngày',
                },
              ]
            : [],
        });
        break;
      case 'hrm_suite':
        await submit('/api/erp/hrm/leaves', {
          employeeName: currentUserName,
          type: lvType,
          fromDate: lvFrom,
          toDate: lvTo,
          days: 1,
          reason: lvReason,
        });
        break;
      case 'maintenance':
        await submit('/api/erp/maintenance/requests', {
          equipmentId: mrEqId,
          type: mrType,
          priority: 'normal',
          issueSummary: mrIssue,
          scheduledDate: today,
        });
        break;
      case 'pos_restaurant':
        if (!isManager) {
          setErr('Chỉ tài khoản Quản trị / Quản lý mới có quyền thêm bàn phục vụ mới.');
          return;
        }
        await submit('/api/erp/restaurant/tables', {
          name: tblName,
          zone: tblZone,
          seats: Math.max(1, Number(tblSeats) || 4),
        });
        break;
      case 'rental':
        await submit('/api/erp/rentals', {
          assetName: rentAsset,
          assetCode: rentCode,
          customerName: rentCust,
          startDate: rentStart,
          endDate: rentEnd,
          dailyRateVnd: Number(rentRate) || 0,
        });
        break;
      case 'fleet':
        await submit('/api/erp/fleet/vehicles', {
          plateNumber: vehPlate,
          model: vehModel,
          driverName: vehDriver,
        });
        break;
      case 'timesheet_budget':
        await submit('/api/erp/timesheets', {
          projectName: tsProject,
          taskTitle: tsTask,
          hours: Math.max(0.5, Number(tsHours) || 1),
          billable: true,
          hourlyCostVnd: 150000,
          billableRateVnd: 400000,
        });
        break;
      case 'planning_referrals':
        await submit('/api/erp/planning/shifts', {
          employeeName: shEmp,
          department: 'Vận hành',
          date: shDate,
          shiftType: shType,
          hours: shType === 'full_day' ? 8 : 4,
        });
        break;
      case 'discuss':
        await submit('/api/erp/discuss/channels', {
          name: chName,
          description: chDesc,
        });
        break;
      case 'docs_sheets_esg':
        await submit('/api/erp/docs', {
          folder: wDocFolder,
          title: wDocTitle,
          fileType: 'doc',
          summary: wDocSummary,
        });
        break;
      case 'knowledge_lms':
        await submit('/api/erp/knowledge/articles', {
          title: kbTitle,
          category: kbCategory,
          content: kbContent,
        });
        break;
      case 'events_surveys':
        await submit('/api/erp/events', {
          title: evtTitle,
          date: evtDate,
          location: evtLoc,
          capacity: 50,
        });
        break;
      case 'studio': {
        const app = (state.studioApps || []).find((a) => a.id === studioAppId);
        if (!app) {
          setErr('Chưa có ứng dụng Studio nào. Hãy tạo ứng dụng mới trong màn hình NEXO Studio.');
          return;
        }
        await submit(`/api/erp/studio/apps/${app.id}/records`, {
          values: studioValues,
        });
        break;
      }
    }
  };

  const selectedStudioApp = (state.studioApps || []).find((a) => a.id === studioAppId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-[1px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl dark:border-slate-800 dark:bg-slate-900 max-h-[88vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile drag handle */}
        <div className="flex justify-center pt-2.5 sm:hidden">
          <span className="h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
              <Plus className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                {ERP_QUICK_CREATE_LABEL[activeSubModule]}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Tạo nhanh theo quy trình chuẩn ERP NEXO
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ tạo mới"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Guided Creation Form Body */}
        <form onSubmit={handleConfirm} className="overflow-y-auto px-5 py-4 space-y-3.5 text-xs">
          {/* Step-by-step contextual guidance */}
          <div className="flex items-start gap-2 rounded-lg border border-slate-200/80 bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
            <span>{ERP_QUICK_GUIDE[activeSubModule]}</span>
          </div>

          {err && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
              {err}
            </div>
          )}

          {activeSubModule === 'approvals' && (
            <>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  {
                    label: 'Mua thiết bị',
                    cat: 'purchase' as const,
                    title: 'Đề xuất mua thiết bị kho & mã vạch',
                    dept: 'Vận hành',
                    amount: '8500000',
                    desc: 'Nâng cấp thiết bị kiểm kho định kỳ.',
                  },
                  {
                    label: 'Tạm ứng công tác',
                    cat: 'travel' as const,
                    title: 'Tạm ứng công tác gặp đại lý tỉnh',
                    dept: 'Kinh doanh',
                    amount: '4200000',
                    desc: 'Chi phí di chuyển & lưu trú 2 ngày.',
                  },
                  {
                    label: 'Thanh toán NCC',
                    cat: 'payment' as const,
                    title: 'Thanh toán công nợ NCC nguyên liệu',
                    dept: 'Mua hàng',
                    amount: '18000000',
                    desc: 'Đã nghiệm thu kho và hóa đơn VAT.',
                  },
                  {
                    label: 'Hợp đồng đại lý',
                    cat: 'contract' as const,
                    title: 'Duyệt chính sách Hợp đồng Đại lý mới',
                    dept: 'Kinh doanh B2B',
                    amount: '35000000',
                    desc: 'Cam kết doanh số quý & công nợ 15 ngày.',
                  },
                ].map((t) => (
                  <button
                    key={t.label}
                    type="button"
                    onClick={() => {
                      setAprCat(t.cat);
                      setAprTitle(t.title);
                      setAprDept(t.dept);
                      setAprAmount(t.amount);
                      setAprDesc(t.desc);
                    }}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left font-medium text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    Mẫu: {t.label}
                  </button>
                ))}
              </div>
              <input
                type="text"
                required
                value={aprTitle}
                onChange={(e) => setAprTitle(e.target.value)}
                placeholder="Tiêu đề đề xuất phê duyệt..."
                className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={aprDept}
                  onChange={(e) => setAprDept(e.target.value)}
                  placeholder="Phòng ban"
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="number"
                  min={0}
                  value={aprAmount}
                  onChange={(e) => setAprAmount(e.target.value)}
                  placeholder="Số tiền (VNĐ)"
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-3 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <textarea
                rows={3}
                value={aprDesc}
                onChange={(e) => setAprDesc(e.target.value)}
                placeholder="Mô tả chi tiết lý do và căn cứ đề xuất..."
                className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </>
          )}

          {activeSubModule === 'esign' && (
            <>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  {
                    label: 'HĐ Đại lý',
                    type: 'contract' as const,
                    title: 'Hợp đồng Phân phối Sản phẩm',
                    content:
                      'Điều 1: Cung cấp hàng hóa đúng tiêu chuẩn chất lượng.\nĐiều 2: Thanh toán chuyển khoản trong vòng 15 ngày.\nĐiều 3: Cam kết bảo mật chính sách giá đại lý.',
                  },
                  {
                    label: 'BB Bàn giao',
                    type: 'handover' as const,
                    title: 'Biên bản Bàn giao Thiết bị',
                    content:
                      'Hai bên xác nhận bàn giao tài sản trong tình trạng hoạt động tốt, đầy đủ phụ kiện đi kèm và cam kết bảo quản đúng quy định.',
                  },
                  {
                    label: 'NDA Bảo mật',
                    type: 'nda' as const,
                    title: 'Thỏa thuận Bảo mật Thông tin (NDA)',
                    content:
                      'Các bên cam kết bảo mật toàn bộ danh sách khách hàng, bảng giá và quy trình vận hành nội bộ trong suốt thời gian hợp tác.',
                  },
                ].map((t) => (
                  <button
                    key={t.label}
                    type="button"
                    onClick={() => {
                      setDocType(t.type);
                      setDocTitle(t.title);
                      setDocContent(t.content);
                    }}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-center font-medium text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <input
                type="text"
                required
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                placeholder="Tên văn bản / hợp đồng..."
                className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                type="text"
                required
                value={docPartner}
                onChange={(e) => setDocPartner(e.target.value)}
                placeholder="Tên đối tác / Khách hàng / Nhân sự nhận ký"
                className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <textarea
                rows={4}
                required
                value={docContent}
                onChange={(e) => setDocContent(e.target.value)}
                placeholder="Nội dung điều khoản chính của văn bản..."
                className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </>
          )}

          {activeSubModule === 'mrp_qc' && (
            <>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">
                  Định mức thành phẩm (BoM)
                </label>
                <select
                  value={bomId}
                  onChange={(e) => setBomId(e.target.value)}
                  className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  {(state.boms || []).map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.productSku} — {b.productName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-500">
                    Số lượng kế hoạch
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={moQty}
                    onChange={(e) => setMoQty(e.target.value)}
                    className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-500">
                    Hạn hoàn thành
                  </label>
                  <input
                    type="date"
                    value={moDueDate}
                    onChange={(e) => setMoDueDate(e.target.value)}
                    className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>
              <input
                type="text"
                value={moAssignee}
                onChange={(e) => setMoAssignee(e.target.value)}
                placeholder="Tổ / Nhân sự phụ trách sản xuất"
                className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </>
          )}

          {activeSubModule === 'accounting_gl' && (
            <>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  {
                    label: 'Thu tiền bán hàng',
                    ref: 'PT-BH',
                    desc: 'Thu tiền bán hàng chuyển khoản',
                    d: '112',
                    c: '511',
                    amt: '15000000',
                  },
                  {
                    label: 'Thanh toán NCC',
                    ref: 'PC-NCC',
                    desc: 'Thanh toán công nợ nhà cung cấp',
                    d: '331',
                    c: '112',
                    amt: '12000000',
                  },
                  {
                    label: 'Chi phí văn phòng',
                    ref: 'PC-VP',
                    desc: 'Chi phí điện nước & vận hành văn phòng',
                    d: '642',
                    c: '111',
                    amt: '3500000',
                  },
                  {
                    label: 'Chi trả lương',
                    ref: 'PC-LUONG',
                    desc: 'Chi trả lương nhân sự định kỳ',
                    d: '334',
                    c: '112',
                    amt: '25000000',
                  },
                ].map((t) => (
                  <button
                    key={t.ref}
                    type="button"
                    onClick={() => {
                      setJeRef(`${t.ref}-${today.slice(5).replace('-', '')}`);
                      setJeDesc(t.desc);
                      setJeDebitAcc(t.d);
                      setJeCreditAcc(t.c);
                      setJeAmount(t.amt);
                    }}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left font-medium text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    {t.label} (Nợ {t.d}/Có {t.c})
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={jeRef}
                  onChange={(e) => setJeRef(e.target.value)}
                  placeholder="Số chứng từ"
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="number"
                  min={1}
                  required
                  value={jeAmount}
                  onChange={(e) => setJeAmount(e.target.value)}
                  placeholder="Số tiền cân đối (VNĐ)"
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-3 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <input
                type="text"
                required
                value={jeDesc}
                onChange={(e) => setJeDesc(e.target.value)}
                placeholder="Diễn giải bút toán..."
                className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Tài khoản Nợ</label>
                  <select
                    value={jeDebitAcc}
                    onChange={(e) => setJeDebitAcc(e.target.value)}
                    className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    {(state.glAccounts || []).map((a) => (
                      <option key={a.code} value={a.code}>
                        {a.code} — {a.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Tài khoản Có</label>
                  <select
                    value={jeCreditAcc}
                    onChange={(e) => setJeCreditAcc(e.target.value)}
                    className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    {(state.glAccounts || []).map((a) => (
                      <option key={a.code} value={a.code}>
                        {a.code} — {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </>
          )}

          {activeSubModule === 'sales_fmcg' && (
            <>
              <input
                type="text"
                required
                value={soCustomer}
                onChange={(e) => setSoCustomer(e.target.value)}
                placeholder="Tên đại lý / Chuỗi siêu thị / Khách sỉ F&B..."
                className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={soChannel}
                  onChange={(e) =>
                    setSoChannel(
                      e.target.value as 'distributor_gt' | 'supermarket_mt' | 'retail_store' | 'fnb_b2b'
                    )
                  }
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="distributor_gt">Đại lý / Kênh GT</option>
                  <option value="supermarket_mt">Siêu thị / Kênh MT</option>
                  <option value="retail_store">Chuỗi Bán lẻ</option>
                  <option value="fnb_b2b">Khách sỉ F&B</option>
                </select>
                <select
                  value={soTerms}
                  onChange={(e) =>
                    setSoTerms(e.target.value as 'immediate' | 'net_7' | 'net_15' | 'net_30')
                  }
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="immediate">Thanh toán ngay</option>
                  <option value="net_7">Công nợ 7 ngày (TK 131)</option>
                  <option value="net_15">Công nợ 15 ngày (TK 131)</option>
                  <option value="net_30">Công nợ 30 ngày (TK 131)</option>
                </select>
              </div>
              <select
                value={soWarehouseId}
                onChange={(e) => setSoWarehouseId(e.target.value)}
                className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                {(state.warehouses || []).map((w) => (
                  <option key={w.id} value={w.id}>
                    Xuất từ: {w.code} — {w.name}
                  </option>
                ))}
              </select>
              <ErpSmartProductPicker
                selectedSku={soSku}
                selectedLabel={soSku && soProductName ? `${soSku} — ${soProductName}` : undefined}
                options={(state.productCatalog || []).map<SmartProductOption>((p) => ({
                  sku: p.sku,
                  productName: p.name,
                  nameEn: p.nameEn,
                  barcode: p.barcode,
                  unit: p.unit,
                  categoryLabel: p.catalogGroup || p.subCategory,
                  originRegion: p.originRegion,
                  priceVnd: p.baseListPriceVnd,
                }))}
                onSelect={(opt) => {
                  setSoSku(opt.sku);
                  setSoProductName(opt.productName);
                  if (opt.priceVnd) setSoUnitPrice(String(opt.priceVnd));
                }}
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  required
                  value={soSku}
                  onChange={(e) => setSoSku(e.target.value)}
                  placeholder="Mã SKU"
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  required
                  value={soProductName}
                  onChange={(e) => setSoProductName(e.target.value)}
                  placeholder="Tên sản phẩm"
                  className="col-span-2 h-9.5 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={1}
                  required
                  value={soQty}
                  onChange={(e) => setSoQty(e.target.value)}
                  placeholder="Số lượng bán"
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-3 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="number"
                  min={0}
                  required
                  value={soUnitPrice}
                  onChange={(e) => setSoUnitPrice(e.target.value)}
                  placeholder="Đơn giá bán (VNĐ)"
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-3 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </>
          )}

          {activeSubModule === 'warehouse_wms' && (
            <>
              <select
                value={lotWarehouseId}
                onChange={(e) => setLotWarehouseId(e.target.value)}
                className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                {(state.warehouses || []).map((w) => (
                  <option key={w.id} value={w.id}>
                    Kho lưu: {w.code} — {w.name}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  required
                  value={lotSku}
                  onChange={(e) => setLotSku(e.target.value)}
                  placeholder="Mã SKU"
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  required
                  value={lotProductName}
                  onChange={(e) => setLotProductName(e.target.value)}
                  placeholder="Tên hàng hóa / nguyên liệu..."
                  className="col-span-2 h-9.5 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={lotNumber}
                  onChange={(e) => setLotNumber(e.target.value)}
                  placeholder="Số Lô (VD: LOT-2606A)"
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-3 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <div>
                  <input
                    type="date"
                    required
                    value={lotExpiryDate}
                    onChange={(e) => setLotExpiryDate(e.target.value)}
                    title="Hạn sử dụng (HSD)"
                    className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  min={1}
                  required
                  value={lotQty}
                  onChange={(e) => setLotQty(e.target.value)}
                  placeholder="Số lượng"
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  value={lotUnit}
                  onChange={(e) => setLotUnit(e.target.value)}
                  placeholder="ĐVT"
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="number"
                  min={0}
                  value={lotUnitCost}
                  onChange={(e) => setLotUnitCost(e.target.value)}
                  placeholder="Giá vốn (đ)"
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </>
          )}

          {activeSubModule === 'cash_treasury' && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCashDir('in')}
                  className={`h-9 rounded-lg text-xs font-semibold cursor-pointer ${
                    cashDir === 'in'
                      ? 'bg-emerald-700 text-white'
                      : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                  }`}
                >
                  Phiếu Thu (Tiền vào két)
                </button>
                <button
                  type="button"
                  onClick={() => setCashDir('out')}
                  className={`h-9 rounded-lg text-xs font-semibold cursor-pointer ${
                    cashDir === 'out'
                      ? 'bg-rose-700 text-white'
                      : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                  }`}
                >
                  Phiếu Chi (Tiền ra két)
                </button>
              </div>
              <select
                value={cashVaultId}
                onChange={(e) => setCashVaultId(e.target.value)}
                className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                {(state.cashVaults || []).map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} (TK {v.accountCode})
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={cashParty}
                  onChange={(e) => setCashParty(e.target.value)}
                  placeholder={cashDir === 'in' ? 'Người nộp / Khách hàng' : 'Người nhận / Đơn vị chi'}
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="number"
                  min={1000}
                  required
                  value={cashAmount}
                  onChange={(e) => setCashAmount(e.target.value)}
                  placeholder="Số tiền (VNĐ)"
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-3 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <input
                type="text"
                required
                value={cashDesc}
                onChange={(e) => setCashDesc(e.target.value)}
                placeholder="Diễn giải nội dung thu / chi..."
                className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </>
          )}

          {activeSubModule === 'chain_ops' && (
            <>
              <input
                type="text"
                required
                value={qkTable}
                onChange={(e) => setQkTable(e.target.value)}
                placeholder="Số bàn / Mã đơn mang đi..."
                className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={qkDish}
                  onChange={(e) => setQkDish(e.target.value)}
                  placeholder="Tên món gửi bếp..."
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="number"
                  min={1000}
                  value={qkPrice}
                  onChange={(e) => setQkPrice(e.target.value)}
                  placeholder="Đơn giá (VNĐ)"
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-3 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </>
          )}

          {activeSubModule === 'retail_loyalty' && (
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={qkMemName}
                onChange={(e) => setQkMemName(e.target.value)}
                placeholder="Họ tên thành viên mới..."
                className="h-9.5 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                type="text"
                required
                value={qkMemPhone}
                onChange={(e) => setQkMemPhone(e.target.value)}
                placeholder="Số điện thoại (VD: 0909...)"
                className="h-9.5 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          )}

          {activeSubModule === 'chain_finance' && (
            <>
              <input
                type="text"
                required
                value={qkReconRef}
                onChange={(e) => setQkReconRef(e.target.value)}
                placeholder="Nội dung sao kê / mã đợt đối soát sàn..."
                className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={1000}
                  value={qkReconGross}
                  onChange={(e) => setQkReconGross(e.target.value)}
                  placeholder="Tổng doanh thu sàn (VNĐ)"
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-3 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="number"
                  min={0}
                  value={qkReconFee}
                  onChange={(e) => setQkReconFee(e.target.value)}
                  placeholder="Phí hoa hồng sàn (VNĐ)"
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-3 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </>
          )}

          {activeSubModule === 'store_ops' && (
            <>
              <select
                value={qkStWh}
                onChange={(e) => setQkStWh(e.target.value)}
                className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                {(state.warehouses || []).map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={qkStNote}
                onChange={(e) => setQkStNote(e.target.value)}
                placeholder="Ghi chú đợt kiểm kê kho..."
                className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </>
          )}

          {activeSubModule === 'omnichannel_tax' && (
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={qkDelCust}
                onChange={(e) => setQkDelCust(e.target.value)}
                placeholder="Tên khách đặt giao hàng..."
                className="h-9.5 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                type="text"
                required
                value={qkDelDish}
                onChange={(e) => setQkDelDish(e.target.value)}
                placeholder="Tên món (VD: Latte Hạnh Nhân)"
                className="h-9.5 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          )}

          {activeSubModule === 'dms_franchise' && (
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={qkDmsName}
                onChange={(e) => setQkDmsName(e.target.value)}
                placeholder="Tên tuyến bán hàng (VD: Tuyến Q3)"
                className="h-9.5 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                type="text"
                required
                value={qkDmsOutlet}
                onChange={(e) => setQkDmsOutlet(e.target.value)}
                placeholder="Điểm bán đầu tiên..."
                className="h-9.5 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          )}

          {activeSubModule === 'power_governance' && (
            <input
              type="month"
              required
              value={qkPeriodYm}
              onChange={(e) => setQkPeriodYm(e.target.value)}
              className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          )}

          {activeSubModule === 'enterprise_suite' && (
            <div className="space-y-2">
              <input
                type="text"
                required
                value={entBudgetDept}
                onChange={(e) => setEntBudgetDept(e.target.value)}
                placeholder="Chi nhánh / Bộ phận áp dụng định mức..."
                className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="month"
                  required
                  value={qkPeriodYm}
                  onChange={(e) => setQkPeriodYm(e.target.value)}
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="number"
                  min={1000000}
                  step={5000000}
                  required
                  value={entBudgetLimit}
                  onChange={(e) => setEntBudgetLimit(e.target.value)}
                  placeholder="Hạn mức ngân sách (VNĐ)"
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-3 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>
          )}

          {activeSubModule === 'procurement_rfq' && (
            <>
              <input
                type="text"
                required
                value={rfqItem}
                onChange={(e) => setRfqItem(e.target.value)}
                placeholder="Tên hàng hóa / vật tư cần gọi báo giá..."
                className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={1}
                  value={rfqQty}
                  onChange={(e) => setRfqQty(e.target.value)}
                  placeholder="Số lượng"
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-3 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  value={rfqUnit}
                  onChange={(e) => setRfqUnit(e.target.value)}
                  placeholder="Đơn vị (kg, thùng, cái)"
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={rfqVendor}
                  onChange={(e) => setRfqVendor(e.target.value)}
                  placeholder="NCC báo giá đầu tiên"
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="number"
                  min={0}
                  value={rfqPrice}
                  onChange={(e) => setRfqPrice(e.target.value)}
                  placeholder="Đơn giá (VNĐ)"
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-3 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </>
          )}

          {activeSubModule === 'hrm_suite' && (
            <>
              <select
                value={lvType}
                onChange={(e) =>
                  setLvType(e.target.value as 'annual' | 'sick' | 'unpaid' | 'business_trip')
                }
                className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="annual">Nghỉ phép năm</option>
                <option value="sick">Nghỉ ốm / Khám bệnh</option>
                <option value="business_trip">Đi công tác ngoài</option>
                <option value="unpaid">Nghỉ không lương</option>
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={lvFrom}
                  onChange={(e) => setLvFrom(e.target.value)}
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="date"
                  value={lvTo}
                  onChange={(e) => setLvTo(e.target.value)}
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <textarea
                rows={3}
                required
                value={lvReason}
                onChange={(e) => setLvReason(e.target.value)}
                placeholder="Lý do nghỉ phép / bàn giao công việc..."
                className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </>
          )}

          {activeSubModule === 'maintenance' && (
            <>
              <select
                value={mrEqId}
                onChange={(e) => setMrEqId(e.target.value)}
                className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                {(state.maintenanceEquipment || []).map((eq) => (
                  <option key={eq.id} value={eq.id}>
                    {eq.code} — {eq.name}
                  </option>
                ))}
              </select>
              <select
                value={mrType}
                onChange={(e) => setMrType(e.target.value as 'corrective' | 'preventive')}
                className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="corrective">Sửa chữa sự cố đột xuất</option>
                <option value="preventive">Bảo dưỡng định kỳ</option>
              </select>
              <textarea
                rows={3}
                required
                value={mrIssue}
                onChange={(e) => setMrIssue(e.target.value)}
                placeholder="Mô tả dấu hiệu sự cố hoặc hạng mục bảo dưỡng..."
                className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </>
          )}

          {activeSubModule === 'pos_restaurant' && (
            <>
              <input
                type="text"
                required
                value={tblName}
                onChange={(e) => setTblName(e.target.value)}
                placeholder="Tên bàn mới (VD: Bàn VIP 02)"
                className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={tblZone}
                  onChange={(e) => setTblZone(e.target.value)}
                  placeholder="Khu vực (VD: Tầng 2)"
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={tblSeats}
                  onChange={(e) => setTblSeats(e.target.value)}
                  placeholder="Số chỗ ngồi"
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-3 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </>
          )}

          {activeSubModule === 'rental' && (
            <>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  required
                  value={rentAsset}
                  onChange={(e) => setRentAsset(e.target.value)}
                  placeholder="Tên tài sản cho thuê"
                  className="col-span-2 h-9.5 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  value={rentCode}
                  onChange={(e) => setRentCode(e.target.value)}
                  placeholder="Mã TS"
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <input
                type="text"
                required
                value={rentCust}
                onChange={(e) => setRentCust(e.target.value)}
                placeholder="Tên khách hàng / đơn vị thuê"
                className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="date"
                  value={rentStart}
                  onChange={(e) => setRentStart(e.target.value)}
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="date"
                  value={rentEnd}
                  onChange={(e) => setRentEnd(e.target.value)}
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="number"
                  min={0}
                  value={rentRate}
                  onChange={(e) => setRentRate(e.target.value)}
                  placeholder="Giá/ngày"
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-2 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </>
          )}

          {activeSubModule === 'fleet' && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={vehPlate}
                  onChange={(e) => setVehPlate(e.target.value)}
                  placeholder="Biển số (VD: 51C-889.12)"
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  required
                  value={vehModel}
                  onChange={(e) => setVehModel(e.target.value)}
                  placeholder="Dòng xe (VD: Ford Transit)"
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <input
                type="text"
                value={vehDriver}
                onChange={(e) => setVehDriver(e.target.value)}
                placeholder="Tài xế phụ trách"
                className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </>
          )}

          {activeSubModule === 'timesheet_budget' && (
            <>
              <input
                type="text"
                required
                value={tsProject}
                onChange={(e) => setTsProject(e.target.value)}
                placeholder="Tên dự án / khách hàng"
                className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  required
                  value={tsTask}
                  onChange={(e) => setTsTask(e.target.value)}
                  placeholder="Đầu việc thực hiện"
                  className="col-span-2 h-9.5 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="number"
                  step="0.5"
                  min={0.5}
                  max={24}
                  value={tsHours}
                  onChange={(e) => setTsHours(e.target.value)}
                  placeholder="Số giờ"
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </>
          )}

          {activeSubModule === 'planning_referrals' && (
            <>
              <input
                type="text"
                required
                value={shEmp}
                onChange={(e) => setShEmp(e.target.value)}
                placeholder="Họ tên nhân sự"
                className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={shDate}
                  onChange={(e) => setShDate(e.target.value)}
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <select
                  value={shType}
                  onChange={(e) => setShType(e.target.value as ErpShiftPlan['shiftType'])}
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="full_day">Hành chính cả ngày</option>
                  <option value="morning">Ca sáng (08:00–12:00)</option>
                  <option value="afternoon">Ca chiều (13:30–17:30)</option>
                  <option value="evening">Ca tối (17:30–21:30)</option>
                  <option value="onsite">Đi tuyến / Công tác</option>
                </select>
              </div>
            </>
          )}

          {activeSubModule === 'discuss' && (
            <>
              <input
                type="text"
                required
                value={chName}
                onChange={(e) => setChName(e.target.value)}
                placeholder="Tên kênh thảo luận (VD: Dự án Khai trương Q3)"
                className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                type="text"
                value={chDesc}
                onChange={(e) => setChDesc(e.target.value)}
                placeholder="Mô tả mục đích trao đổi của kênh"
                className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </>
          )}

          {activeSubModule === 'docs_sheets_esg' && (
            <>
              <select
                value={wDocFolder}
                onChange={(e) => setWDocFolder(e.target.value as ErpWorkspaceDocItem['folder'])}
                className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="operations">Vận hành & POSM</option>
                <option value="contracts">Hợp đồng & Pháp lý</option>
                <option value="finance">Tài chính & Kế toán</option>
                <option value="hr">Nhân sự & Chính sách</option>
              </select>
              <input
                type="text"
                required
                value={wDocTitle}
                onChange={(e) => setWDocTitle(e.target.value)}
                placeholder="Tên tài liệu..."
                className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <textarea
                rows={3}
                value={wDocSummary}
                onChange={(e) => setWDocSummary(e.target.value)}
                placeholder="Tóm tắt nội dung tài liệu..."
                className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </>
          )}

          {activeSubModule === 'knowledge_lms' && (
            <>
              <input
                type="text"
                required
                value={kbTitle}
                onChange={(e) => setKbTitle(e.target.value)}
                placeholder="Tiêu đề bài SOP / Kiến thức nội bộ..."
                className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                type="text"
                value={kbCategory}
                onChange={(e) => setKbCategory(e.target.value)}
                placeholder="Chuyên mục"
                className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <textarea
                rows={4}
                required
                value={kbContent}
                onChange={(e) => setKbContent(e.target.value)}
                placeholder="Nội dung hướng dẫn chi tiết từng bước..."
                className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </>
          )}

          {activeSubModule === 'events_surveys' && (
            <>
              <input
                type="text"
                required
                value={evtTitle}
                onChange={(e) => setEvtTitle(e.target.value)}
                placeholder="Tên sự kiện / Hội thảo khách hàng..."
                className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={evtDate}
                  onChange={(e) => setEvtDate(e.target.value)}
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  value={evtLoc}
                  onChange={(e) => setEvtLoc(e.target.value)}
                  placeholder="Địa điểm tổ chức"
                  className="h-9.5 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </>
          )}

          {activeSubModule === 'studio' && (
            <>
              {(state.studioApps || []).length === 0 ? (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950">
                  Chưa có ứng dụng nào trong NEXO Studio. Hãy bấm "Tạo ứng dụng mới" trực tiếp trong phân hệ để thiết kế biểu mẫu đầu tiên.
                </div>
              ) : (
                <>
                  <select
                    value={studioAppId}
                    onChange={(e) => {
                      setStudioAppId(e.target.value);
                      setStudioValues({});
                    }}
                    className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    {(state.studioApps || []).map((app) => (
                      <option key={app.id} value={app.id}>
                        {app.name}
                      </option>
                    ))}
                  </select>
                  {selectedStudioApp?.fields.map((field) => (
                    <div key={field.id}>
                      <label className="mb-1 block text-[11px] font-medium text-slate-500">
                        {field.label}
                        {field.required ? ' *' : ''}
                      </label>
                      <input
                        type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
                        required={field.required}
                        value={studioValues[field.id] || ''}
                        onChange={(e) =>
                          setStudioValues((prev) => ({ ...prev, [field.id]: e.target.value }))
                        }
                        className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                      />
                    </div>
                  ))}
                </>
              )}
            </>
          )}

          {/* Footer actions */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            >
              Đóng
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {busy ? 'Đang lưu...' : 'Lưu & Tạo mới'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
