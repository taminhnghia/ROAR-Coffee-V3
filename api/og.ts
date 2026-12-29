import type { IncomingMessage, ServerResponse } from 'http';
import fs from 'fs';
import path from 'path';
import { getPgExecutor } from '../server/supabasePostgres.ts';
import { isMarketNewsArticle, isPublishedArticleRecord } from '../shared/editorialStreams.ts';

const SITE_ORIGIN = 'https://roarcoffee.vn';
const DEFAULT_IMAGE = `${SITE_ORIGIN}/og-thumbnail.png`;
const SITE_NAME = 'ROAR COFFEE®';

interface SnapshotProduct {
  slug?: string;
  sku?: string;
  name_vi?: string;
  name_en?: string;
  subtitle_vi?: string;
  description_vi?: string;
  tasting_notes_vi?: string;
  origin_region?: string;
  price_vnd?: number;
  inventory?: number;
  status?: string;
  image_key?: string;
  variants_json?: string;
}

interface SnapshotArticle {
  slug?: string;
  stream?: string;
  series?: string;
  workflow_status?: string;
  published?: number | boolean;
  title_vi?: string;
  title_en?: string;
  excerpt_vi?: string;
  excerpt_en?: string;
  author?: string;
  published_at?: string;
  updated_at?: string;
  bulletin_date?: string;
  image_key?: string;
  category?: string;
}

interface SnapshotCache {
  products: SnapshotProduct[];
  articles: SnapshotArticle[];
}

let cachedSnapshot: SnapshotCache | null = null;

function loadSnapshot(): SnapshotCache {
  if (cachedSnapshot) return cachedSnapshot;
  try {
    const candidates = [
      path.join(process.cwd(), 'public', 'roar-snapshot.json'),
      path.join(process.cwd(), 'dist', 'roar-snapshot.json'),
    ];
    for (const filePath of candidates) {
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf-8');
        const parsed = JSON.parse(raw) as {
          tables?: {
            products?: SnapshotProduct[];
            journal_articles?: SnapshotArticle[];
          };
        };
        cachedSnapshot = {
          products: Array.isArray(parsed?.tables?.products) ? parsed.tables!.products! : [],
          articles: Array.isArray(parsed?.tables?.journal_articles) ? parsed.tables!.journal_articles! : [],
        };
        return cachedSnapshot;
      }
    }
  } catch {
    // Graceful fallback to static route metadata
  }
  return { products: [], articles: [] };
}

function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonLd(obj: unknown): string {
  return JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

function resolveAbsoluteImage(imageKey?: string): string {
  if (!imageKey) return DEFAULT_IMAGE;
  const trimmed = imageKey.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/')) return `${SITE_ORIGIN}${trimmed}`;
  return DEFAULT_IMAGE;
}

function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')}₫`;
}

function resolveProductMinPrice(product: SnapshotProduct): number {
  let minPrice = typeof product.price_vnd === 'number' && product.price_vnd > 0 ? product.price_vnd : 0;
  if (product.variants_json) {
    try {
      const variants = JSON.parse(product.variants_json) as Array<{ priceVnd?: number }>;
      if (Array.isArray(variants)) {
        for (const v of variants) {
          if (typeof v?.priceVnd === 'number' && v.priceVnd > 0) {
            minPrice = minPrice === 0 ? v.priceVnd : Math.min(minPrice, v.priceVnd);
          }
        }
      }
    } catch {
      // ignore malformed variants_json
    }
  }
  return minPrice;
}

function sanitizePath(rawPath: string): string {
  const cleaned = String(rawPath || '/').split('?')[0].split('#')[0].trim();
  if (!cleaned.startsWith('/')) return '/';
  // Reject protocol-relative paths
  if (cleaned.startsWith('//')) return '/';
  return cleaned.replace(/[^a-zA-Z0-9/_-]/g, '');
}

interface RouteMeta {
  statusCode?: number;
  title: string;
  description: string;
  image: string;
  type: 'website' | 'product' | 'article';
  canonicalUrl: string;
  locale?: string;
  noIndex?: boolean;
  extraMetaTags?: string[];
  jsonLd: Record<string, unknown>;
}

const STATIC_ROUTE_META: Record<string, { title: string; description: string; schemaType?: string }> = {
  '/shop': {
    title: 'Cửa Hàng Cà Phê Rang Mộc & Nhân Xanh 27 SKU | ROAR COFFEE®',
    description:
      'Khám phá đầy đủ bộ sưu tập ROAR COFFEE®: Cà phê rang xay, hạt rang S18, phin giấy, 27 SKU nhân xanh chuẩn xuất khẩu, tiêu hữu cơ & hạt dinh dưỡng.',
    schemaType: 'CollectionPage',
  },
  '/b2b': {
    title: 'Cung Ứng Cà Phê Sỉ Quán, OEM & Xuất Khẩu B2B | ROAR COFFEE®',
    description:
      'Đối tác cung ứng cà phê rang mộc & nhân xanh Tây Nguyên chuẩn FOB/CIF cho chuỗi quán, nhà phân phối, khách sạn và đối tác quốc tế.',
    schemaType: 'WebPage',
  },
  '/coffee-lab': {
    title: 'ROAR Coffee Lab — Công Cụ Barista, Tỷ Lệ Pha & Thẩm Định Gu | ROAR COFFEE®',
    description:
      'Bộ công cụ pha chế tương tác chuẩn Barista: tính tỷ lệ nước/cà phê Phin, Espresso, V60, Cold Brew, tính giá vốn ly quán & trắc nghiệm gu vị.',
    schemaType: 'WebApplication',
  },
  '/gift': {
    title: 'Quà Tặng Doanh Nghiệp & Hộp Quà Cà Phê Cao Cấp | ROAR COFFEE®',
    description:
      'Thiết kế hộp quà Tết, quà tặng đối tác B2B khắc logo riêng với cà phê đặc sản Tây Nguyên & đặc sản cao nguyên từ ROAR COFFEE®.',
    schemaType: 'CollectionPage',
  },
  '/gia-thi-truong': {
    title: 'Giá Cà Phê Hôm Nay — Tây Nguyên, London Robusta & New York Arabica | ROAR COFFEE®',
    description:
      'Cập nhật nhanh giá cà phê nhân xô Đắk Lắk, Lâm Đồng, Gia Lai, Đắk Nông cùng sàn London Robusta & New York Arabica trực quan theo ngày.',
    schemaType: 'WebApplication',
  },
  '/ban-tin-thi-truong': {
    title: 'Bản Tin Thị Trường Cà Phê & ROAR Journey | ROAR COFFEE®',
    description:
      'Tổng hợp bản tin thị trường cà phê trong nước & quốc tế, phân tích mùa vụ Tây Nguyên và nhật ký ROAR Journey từ tòa soạn ROAR COFFEE®.',
    schemaType: 'CollectionPage',
  },
  '/lich-nhac-giong-noi': {
    title: 'Lịch Nhắc Giọng Nói & Âm Lịch Việt Nam Thông Minh | ROAR COFFEE®',
    description:
      'Tiện ích lịch vạn niên âm dương, tạo lịch nhắc nhở bằng giọng nói tự nhiên, đồng bộ đa thiết bị hoàn toàn miễn phí từ ROAR COFFEE®.',
    schemaType: 'WebApplication',
  },
  '/play': {
    title: 'ROAR Play — Săn Xu, Vòng Quay & Ưu Đãi Cà Phê Mỗi Ngày | ROAR COFFEE®',
    description:
      'Trải nghiệm mini-game nhận xu ROAR, đổi mã giảm giá cà phê rang mộc và quà tặng độc quyền mỗi ngày.',
    schemaType: 'WebApplication',
  },
  '/he-thong-cua-hang': {
    title: 'Hệ Thống Cửa Hàng & Xưởng Rang ROAR COFFEE®',
    description:
      'Tìm địa chỉ cửa hàng trải nghiệm, xưởng rang mộc và điểm kết nối đại lý ROAR COFFEE® trên toàn quốc.',
    schemaType: 'WebPage',
  },
  '/tinh-calo-ly-ca-phe': {
    title: 'Tính Calo, Đường & Macro Ly Cà Phê Việt (Eat-Clean / Keto) | ROAR COFFEE®',
    description:
      'Tính nhanh Kcal, lượng đường, protein/fat/carb của ly cà phê sữa đá, bạc xỉu, cà phê muối, cà phê trứng và đổi công thức Eat-Clean 1 chạm.',
    schemaType: 'WebApplication',
  },
  '/soi-nhan-ca-phe-sach': {
    title: 'Soi Thành Phần & Kiểm Định Cà Phê Sạch Rang Mộc 100% | ROAR COFFEE®',
    description:
      'Kiểm tra nhanh phụ gia độn bắp, đậu nành, bơ, caramel trên bao bì cà phê, chấm điểm Thuần Khiết 0–100 và xem 3 bài test nhận biết tại nhà.',
    schemaType: 'WebApplication',
  },
  '/ca-phe-du-lich': {
    title: 'Lập Kế Hoạch Cà Phê Du Lịch & Camping Theo Độ Cao | ROAR COFFEE®',
    description:
      'Tính số gói cà phê phin giấy theo ngày đi, hiệu chỉnh nhiệt độ nước sôi tại Đà Lạt, Sapa, Măng Đen và checklist dụng cụ pha gọn nhẹ.',
    schemaType: 'WebApplication',
  },
  '/can-pha-che-bluetooth': {
    title: 'Cân Pha Chế Bluetooth & Biểu Đồ Tốc Độ Rót (Flow-Rate) | ROAR COFFEE®',
    description:
      'Kết nối cân pha chế Web Bluetooth hoặc mô phỏng rót Pour-Over/V60, theo dõi biểu đồ Weight × Flow-Rate theo giây và lưu Nhật Ký Chiết Xuất.',
    schemaType: 'WebApplication',
  },
  '/kiem-dinh-nhan-xanh': {
    title: 'Máy Đếm Lỗi Cà Phê Nhân Xanh Chuẩn SCA / CQI (Mẫu 350g) | ROAR COFFEE®',
    description:
      'Đếm lỗi Cat 1 & Cat 2 quy đổi Full Defect Equivalents chuẩn quốc tế, kiểm tra độ ẩm, cỡ sàng S18/S16 và in phiếu QC nhân xanh A4.',
    schemaType: 'WebApplication',
  },
  '/eudr-xuat-khau': {
    title: 'Kiểm Tra Tọa Độ Xuất Khẩu Châu Âu EUDR (GeoJSON DDS) | ROAR COFFEE®',
    description:
      'Xác thực tọa độ WGS84 6 chữ số, tự tính diện tích hecta polygon >4ha chuẩn EUDR không phá rừng và tải tệp .geojson nộp hồ sơ DDS.',
    schemaType: 'WebApplication',
  },
  '/cham-diem-mat-bang-quan': {
    title: 'Chấm Điểm Mặt Bằng Mở Quán Café & So Sánh 3 Vị Trí | ROAR COFFEE®',
    description:
      'Thẩm định mặt bằng quán qua 10 tiêu chí F&B, cảnh báo Red Flag, tính số ly tối thiểu trả tiền thuê nhà và so sánh trực quan 3 địa điểm.',
    schemaType: 'WebApplication',
  },
  '/tinh-gia-san-tmdt': {
    title: 'Tính Giá Bán, Phí Sàn Shopee / TikTok Shop / Lazada & ROAS Hòa Vốn | ROAR COFFEE®',
    description:
      'Tính lãi ròng từng gói cà phê đóng gói trên 4 sàn TMĐT sau phí cố định, thanh toán, Freeship Xtra, hoa hồng KOC, thuế và chi phí quảng cáo.',
    schemaType: 'WebApplication',
  },
  '/thiet-ke-tem-nhan-ca-phe': {
    title: 'Thiết Kế & In Tem Nhãn Túi Cà Phê Chuẩn Nghị Định 43 + EAN-13 | ROAR COFFEE®',
    description:
      'Kiểm tra đủ 7 thông tin bắt buộc trên bao bì cà phê, tạo mã vạch GS1 EAN-13 kèm QR truy xuất mẻ rang và tải file in nhiệt 50×70mm / 70×100mm.',
    schemaType: 'WebApplication',
  },
  '/phan-tich-me-rang-ror': {
    title: 'Phân Tích Mẻ Rang Chuyên Sâu DTR% & Biểu Đồ RoR (Artisan CSV) | ROAR COFFEE®',
    description:
      'Nạp log CSV từ Artisan/Cropster vẽ đường nhiệt Bean Temp × RoR, tính DTR%, hao hụt rang và tự động chẩn đoán lỗi Crash, Flick, Baking.',
    schemaType: 'WebApplication',
  },
  '/chon-may-pha-ca-phe': {
    title: 'Tư Vấn Chọn Máy Pha & Máy Xay Cà Phê Theo Ngân Sách & Công Suất | ROAR COFFEE®',
    description:
      'Gợi ý cấu hình máy pha Espresso, máy xay và hệ lọc nước tối ưu cho Gia đình, Văn phòng, Xe Take-away và Quán 1–2 Group kèm bảng hoàn vốn.',
    schemaType: 'WebApplication',
  },
  '/mua-ngay': {
    title: 'Cà Phê Rang Mộc 100% Hái Chín Tây Nguyên — Combo Ưu Đãi Đến 22% | ROAR COFFEE®',
    description:
      'Không tẩm bơ, không độn đậu nành/bắp. Giao tươi trong 48h sau hạ mẻ, chọn cỡ xay theo dụng cụ pha, Freeship 0₫ & đổi gu miễn phí 7 ngày.',
    schemaType: 'OfferCatalog',
  },
  '/landing': {
    title: 'Cà Phê Rang Mộc 100% Hái Chín Tây Nguyên — Combo Ưu Đãi Đến 22% | ROAR COFFEE®',
    description:
      'Không tẩm bơ, không độn đậu nành/bắp. Giao tươi trong 48h sau hạ mẻ, chọn cỡ xay theo dụng cụ pha, Freeship 0₫ & đổi gu miễn phí 7 ngày.',
    schemaType: 'OfferCatalog',
  },
  '/giai-phap': {
    title: 'Chọn Cà Phê Rang Mộc Chuẩn Gu Theo Nhu Cầu (9 Chuyên Trang) | ROAR COFFEE®',
    description:
      'Tổng hợp 9 chuyên trang giải pháp chọn cà phê rang mộc ROAR: pha phin, pha máy Espresso cho quán, Robusta Honey, Arabica Cầu Đất, Eat-Clean, văn phòng & giao nhanh TPHCM/Hà Nội.',
    schemaType: 'CollectionPage',
  },
  '/so-sanh-chi-phi-1-ly': {
    title: 'Tính Chi Phí Uống Cà Phê Quán vs Tự Pha 1 Năm Tiết Kiệm Bao Nhiêu? | ROAR COFFEE®',
    description:
      'Tính tiền uống cà phê quán 1 năm vs tự pha cà phê rang mộc ROAR chỉ 8.000₫/ly, quy đổi ra chuyến đi Đà Lạt / chỉ vàng, xuất thẻ 9:16 & nhận mã ROARSAVE30.',
    schemaType: 'WebApplication',
  },
  '/mo-khoa-qua-nhom': {
    title: 'Rủ 2 Bạn Mở Khóa Quà Nhóm — Voucher 50K Hoặc Hộp Phin Giấy 0₫ | ROAR COFFEE®',
    description:
      'Tạo phòng nhóm 3 người kèm mã QR gửi Zalo/Messenger. Khi đủ 3/3 thành viên, cả nhóm mở khóa mã ROARNHOM50 (-50K) hoặc ROARPHINGIAY0D.',
    schemaType: 'WebApplication',
  },
  '/tuyen-koc-ctv': {
    title: 'Tuyển KOC & Cộng Tác Viên Bán Cà Phê Không Cần Vốn — Hoa Hồng 8% | ROAR COFFEE®',
    description:
      'Làm CTV / KOC bán cà phê rang mộc ROAR 0₫ vốn: bảng tính thu nhập thụ động, 4 kịch bản quay TikTok 15 giây & tạo Link/QR giới thiệu cá nhân trong 10 giây.',
    schemaType: 'WebApplication',
  },
  '/tim-gu-ca-phe': {
    title: 'Trắc Nghiệm Tìm Gu Cà Phê 30 Giây + Xuất Thẻ Tính Cách 9:16 | ROAR COFFEE®',
    description:
      'Trả lời 4 câu hỏi nhanh khám phá bản đồ gu cà phê cá nhân (Hổ, Sư Tử, Cáo, Đại Bàng...), tải thẻ Story 9:16 kèm QR & đặt Combo chuẩn gu giảm 15% (ROARGU15).',
    schemaType: 'WebApplication',
  },
  '/ca-phe-rang-moc-pha-phin': {
    title: 'Cà Phê Rang Mộc Pha Phin Ngon — 100% Hái Chín Tây Nguyên | ROAR COFFEE®',
    description:
      'Tuyển chọn cà phê rang mộc pha phin nguyên chất không tẩm bơ đậu nành, đậm vị hậu ngọt tự nhiên, xay đúng cỡ phin và giao tươi trong 48h.',
    schemaType: 'CollectionPage',
  },
  '/ca-phe-pha-may-espresso-cho-quan': {
    title: 'Cà Phê Hạt Rang Pha Máy Espresso Cho Quán — Giá Sỉ Xưởng 5 Mức Kg | ROAR COFFEE®',
    description:
      'Nguồn cà phê hạt rang mộc S18 chuẩn pha máy Espresso cho quán: lớp crema dày bền, hậu ngọt sô-cô-la, giá vốn tối ưu chỉ từ 3.200₫/shot & hỗ trợ test mẫu.',
    schemaType: 'CollectionPage',
  },
  '/ca-phe-robusta-honey-tay-nguyen': {
    title: 'Cà Phê Robusta Honey Tây Nguyên S18 — Ngọt Mật Ong, Đậm Mượt | ROAR COFFEE®',
    description:
      'Robusta chín đỏ 100% chế biến mật ong (Honey Process) phơi giàn Đắk Lắk — hậu ngọt mật mía, đậm đà không chát gắt, rang mộc giao tươi 48h.',
    schemaType: 'CollectionPage',
  },
  '/ca-phe-arabica-cau-dat': {
    title: 'Cà Phê Arabica Cầu Đất Đà Lạt 1.500m — Thơm Hoa Quả, Chua Thanh | ROAR COFFEE®',
    description:
      'Arabica Cầu Đất (Lâm Đồng) độ cao 1.500m sơ chế ướt CBU rang vừa — hương hoa cam, caramel và chua thanh tự nhiên cho V60, Cold Brew & Espresso.',
    schemaType: 'CollectionPage',
  },
  '/ca-phe-giam-can-eat-clean': {
    title: 'Cà Phê Đen Rang Mộc Giảm Cân Eat-Clean & Keto — Chỉ 2 Kcal, 0g Đường | ROAR COFFEE®',
    description:
      'Cà phê rang mộc 100% không tẩm bơ, không đường, không hương liệu — chỉ 2–5 kcal mỗi ly, giàu Chlorogenic Acid hỗ trợ tỉnh táo và kiểm soát cân nặng.',
    schemaType: 'CollectionPage',
  },
  '/ca-phe-van-phong-tiet-kiem': {
    title: 'Cà Phê Văn Phòng Tiết Kiệm — Phin Giấy 90 Giây & Túi 1Kg Chỉ 8.000₫/Ly | ROAR COFFEE®',
    description:
      'Giải pháp cà phê rang mộc sạch cho dân văn phòng & pantry công ty: phin giấy tiện lợi 90 giây, hạt pha máy tự động, xuất hóa đơn VAT & đặt chung tiết kiệm 70%.',
    schemaType: 'CollectionPage',
  },
  '/mua-ca-phe-sach-tphcm': {
    title: 'Mua Cà Phê Sạch Rang Mộc Tại TP.HCM — Giao Nhanh 2H–24H | ROAR COFFEE®',
    description:
      'Đặt mua cà phê rang mộc 100% nguyên chất tại TP.HCM (Quận 1, 3, 7, Bình Thạnh, Thủ Đức...): rang mới mỗi tuần, xay theo dụng cụ pha, Freeship từ 299K.',
    schemaType: 'CollectionPage',
  },
  '/mua-ca-phe-sach-ha-noi': {
    title: 'Mua Cà Phê Sạch Rang Mộc Tại Hà Nội — Giao Nhanh & Đổi Gu 7 Ngày | ROAR COFFEE®',
    description:
      'Cà phê rang mộc Tây Nguyên nguyên chất giao tận nơi Hà Nội: gu đậm tinh tế, thơm bền không tẩm bơ đậu nành, bảo hành đổi gu 7 ngày miễn phí.',
    schemaType: 'CollectionPage',
  },
  '/ca-phe-phin-giay-du-lich': {
    title: 'Cà Phê Phin Giấy Du Lịch & Công Tác — Pha 90 Giây Nguyên Chất 100% | ROAR COFFEE®',
    description:
      'Cà phê phin giấy ROAR rang mộc 100% không phải hòa tan: pha chỉ 90 giây với nước nóng, gọn nhẹ cho du lịch Đà Lạt, camping & bàn làm việc.',
    schemaType: 'CollectionPage',
  },
  '/dung-thu-99k': {
    title: 'Dùng Thử Cà Phê Rang Mộc 100% ROAR Chỉ Từ 99K — Đổi Gu Miễn Phí 7 Ngày | ROAR COFFEE®',
    description:
      'Trải nghiệm lần đầu cà phê rang mộc Tây Nguyên không tẩm bơ đậu nành chỉ từ 99.000₫: chọn sẵn gu Đậm/Êm/Eat-Clean & cỡ xay, tặng thêm mã -15% đơn sau.',
    schemaType: 'OfferCatalog',
  },
  '/combo-dung-thu': {
    title: 'Dùng Thử Cà Phê Rang Mộc 100% ROAR Chỉ Từ 99K — Đổi Gu Miễn Phí 7 Ngày | ROAR COFFEE®',
    description:
      'Trải nghiệm lần đầu cà phê rang mộc Tây Nguyên không tẩm bơ đậu nành chỉ từ 99.000₫: chọn sẵn gu Đậm/Êm/Eat-Clean & cỡ xay, tặng thêm mã -15% đơn sau.',
    schemaType: 'OfferCatalog',
  },
  '/bao-gia-si': {
    title: 'Bảng Giá Sỉ Cà Phê Hạt Rang Mộc Cho Quán (5 Bậc Kg) & Tính Lợi Nhuận | ROAR COFFEE®',
    description:
      'Tra cứu bảng giá sỉ hạt rang mộc 1kg–100kg+ cho quán Espresso & Pha Phin, tính cost/ly, chép báo giá Zalo 1 chạm & tải Huy Hiệu Quán Sạch.',
    schemaType: 'OfferCatalog',
  },
  '/bang-gia-si': {
    title: 'Bảng Giá Sỉ Cà Phê Hạt Rang Mộc Cho Quán (5 Bậc Kg) & Tính Lợi Nhuận | ROAR COFFEE®',
    description:
      'Tra cứu bảng giá sỉ hạt rang mộc 1kg–100kg+ cho quán Espresso & Pha Phin, tính cost/ly, chép báo giá Zalo 1 chạm & tải Huy Hiệu Quán Sạch.',
    schemaType: 'OfferCatalog',
  },
  '/qua-tang': {
    title: 'Tạo Thiệp Chúc Sáng 9:16 Tặng Mã Cà Phê Sạch (-10%) & Hộp Quà ROAR | ROAR COFFEE®',
    description:
      'Tạo miễn phí thiệp chúc buổi sáng 9:16 kèm mã ROARWELCOME10 gửi Zalo/Story, hoặc đặt hộp quà cà phê niêm phong sáp vàng cao cấp.',
    schemaType: 'CollectionPage',
  },
  '/qua-tang-doanh-nghiep': {
    title: 'Quà Tặng Cà Phê Doanh Nghiệp In Logo (20–500 Hộp · Chiết Khấu 22%) | ROAR COFFEE®',
    description:
      'Tính ngân sách hộp quà doanh nghiệp từ 249K/hộp, miễn phí ép kim logo, xuất báo giá Zalo & hóa đơn VAT đầy đủ từ ROAR COFFEE®.',
    schemaType: 'OfferCatalog',
  },
  '/so-sanh-ca-phe': {
    title: 'So Sánh Cà Phê ROAR Rang Mộc vs Quán Chuỗi 45K vs Cà Phê Tẩm | ROAR COFFEE®',
    description:
      'Đặt lên bàn cân 5 chỉ số: giá/ly chỉ 6.000₫, 2 kcal Eat-Clean, độ sạch hạt chín Tây Nguyên và xuất ảnh Infographic 9:16 chia sẻ ngay.',
    schemaType: 'WebApplication',
  },
  '/tra-cuu-don-hang': {
    title: 'Tra Cứu Đơn Hàng Bằng SĐT / Mã Đơn & Mua Lại 3s (-5%) | ROAR COFFEE®',
    description:
      'Theo dõi trực tiếp tiến độ rang — đóng gói — giao hàng, đặt lại đúng gu cũ giảm 5% (ROARREFILL5) hoặc gửi ảnh nhận ngay voucher -20K.',
    schemaType: 'WebPage',
  },
  '/anh-danh-gia': {
    title: 'Tường Ảnh Đánh Giá Khách Thật (4.9★) — Gửi Ảnh Nhận Ngay -20K | ROAR COFFEE®',
    description:
      'Xem ảnh pha Phin, Espresso, Eat-Clean thực tế từ khách hàng ROAR COFFEE® và đăng ảnh tách cà phê của bạn để mở khóa mã ROARREVIEW20 (-20K).',
    schemaType: 'CollectionPage',
  },
  '/thu-thach-7-ngay': {
    title: 'Thử Thách 7 Ngày Uống Cà Phê Rang Mộc + Khung Ảnh Polaroid 9:16 | ROAR COFFEE®',
    description:
      'Check-in 7 ngày uống cà phê sạch không tẩm bơ đậu nành, ghép khung ảnh Polaroid sáng 9:16 đăng Story & nhận ưu đãi độc quyền.',
    schemaType: 'WebApplication',
  },
  '/nhac-het-hat': {
    title: 'Nhắc Hết Hạt Thông Minh & Mua Lại Đúng Gu Trong 3 Giây (-5%) | ROAR COFFEE®',
    description:
      'Tự tính ngày hết túi cà phê theo thói quen uống mỗi ngày, đặt lại 1 chạm giảm 5% (ROARREFILL5) để luôn có mẻ rang mới 48h.',
    schemaType: 'WebApplication',
  },
  '/van-phong': {
    title: 'Gom Đơn Cà Phê Văn Phòng & Chia Tiền Tự Động (-15% + Freeship) | ROAR COFFEE®',
    description:
      'Chia quỹ cà phê tháng cho phòng ban theo số ly uống, tự áp mã ROARCOMBO15 (-15%) và xuất bảng chia bill gửi thẳng nhóm Zalo/Slack.',
    schemaType: 'WebApplication',
  },
};

const ROUTE_FAQ_SNIPPETS: Record<string, Array<{ q: string; a: string }>> = {
  '/mua-ngay': [
    {
      q: 'Cà phê ROAR có cam kết 100% rang mộc không tẩm bơ, đậu nành không?',
      a: 'Có. Mọi lô hạt ROAR COFFEE® đều rang mộc 100% từ hạt hái chín Tây Nguyên, không độn đậu nành/bắp, không tẩm bơ thực vật hay hương liệu tổng hợp.',
    },
    {
      q: 'Khi đặt hàng có được chọn cỡ xay theo phin hoặc máy pha không?',
      a: 'Có. Bạn có thể chọn Nguyên hạt, Xay pha Phin truyền thống, Xay máy Espresso hoặc Xay Pour-Over / Cold Brew ngay tại trang đặt hàng.',
    },
  ],
  '/tinh-calo-ly-ca-phe': [
    {
      q: '1 ly cà phê sữa đá Việt Nam bao nhiêu calo?',
      a: 'Một ly cà phê sữa đá tiêu chuẩn (phin Robusta + 30ml sữa đặc) chứa khoảng 135–160 kcal và 18–22g đường.',
    },
    {
      q: 'Cà phê đen rang mộc không đường có giảm cân không?',
      a: 'Cà phê đen rang mộc nguyên chất chỉ chứa 2–5 kcal, 0g đường và giàu chất chống oxy hóa Chlorogenic Acid phù hợp chế độ Eat-Clean & Keto.',
    },
  ],
  '/soi-nhan-ca-phe-sach': [
    {
      q: 'Làm sao phân biệt cà phê nguyên chất và cà phê độn đậu nành, bắp?',
      a: 'Bột cà phê rang mộc thật nhẹ, nổi lâu trên mặt nước lọc và tan màu nâu cánh gián chậm; cà phê độn bắp/đậu nành nặng, chìm nhanh và loang đen kịt.',
    },
    {
      q: 'Tại sao cà phê rang mộc thật có màu nâu cánh gián chứ không đen đặc?',
      a: 'Không tẩm màu Caramel E150d nên cà phê nguyên chất luôn có màu nâu hổ phách đến nâu cánh gián trong trẻo khi tan đá.',
    },
  ],
  '/cham-diem-mat-bang-quan': [
    {
      q: 'Tiền thuê mặt bằng quán cà phê nên chiếm bao nhiêu phần trăm doanh thu?',
      a: 'Mức an toàn cho quán cà phê F&B là 10%–18% doanh thu dự kiến để đảm bảo biên lợi nhuận và hoàn vốn ổn định.',
    },
  ],
  '/tinh-gia-san-tmdt': [
    {
      q: 'Làm sao tính ROAS hòa vốn khi bán cà phê trên Shopee / TikTok Shop?',
      a: 'ROAS hòa vốn = Giá bán / Lợi nhuận gộp trước quảng cáo sau khi trừ giá vốn, bao bì, phí sàn, Freeship Xtra, hoa hồng KOC và thuế.',
    },
  ],
  '/so-sanh-chi-phi-1-ly': [
    {
      q: 'Tự pha 1 ly cà phê rang mộc tại nhà hết bao nhiêu tiền?',
      a: 'Với 20–25g cà phê rang mộc ROAR, giá vốn 1 ly tự pha chỉ khoảng 7.500₫–9.500₫, tiết kiệm hơn 12 triệu đồng mỗi năm so với mua ngoài.',
    },
  ],
  '/dung-thu-99k': [
    {
      q: 'Gói dùng thử 99K của ROAR có được chọn cỡ xay và đổi gu miễn phí không?',
      a: 'Có. Bạn được chọn cỡ xay Phin, Máy Espresso, Nguyên hạt hoặc Phin giấy 90s và áp dụng bảo hành đổi gu miễn phí 7 ngày.',
    },
  ],
  '/bao-gia-si': [
    {
      q: 'Mua sỉ cà phê hạt rang cho quán từ bao nhiêu kg được tính giá xưởng?',
      a: 'ROAR áp dụng bảng giá 5 bậc minh bạch ngay từ 5kg, 20kg, 50kg và ≥100kg, kèm hỗ trợ bộ 3 mẫu thử 200g và hóa đơn VAT đầy đủ.',
    },
  ],
};

async function buildRouteMeta(reqPath: string): Promise<RouteMeta> {
  const rawClean = sanitizePath(reqPath);
  const isEn = rawClean === '/en' || rawClean.startsWith('/en/');
  const cleanPath = isEn ? (rawClean.slice(3) || '/') : rawClean;
  const ogLocale = isEn ? 'en_US' : 'vi_VN';
  const canonicalUrl = `${SITE_ORIGIN}${isEn ? `/en${cleanPath === '/' ? '' : cleanPath}` : (cleanPath === '/' ? '/' : cleanPath)}`;
  const snapshot = loadSnapshot();

  // 1. Dynamic Product page: /product/:slug
  const productMatch = cleanPath.match(/^\/product\/([^/]+)$/);
  if (productMatch) {
    const slug = decodeURIComponent(productMatch[1]);
    const product = snapshot.products.find((p) => p.slug === slug);
    if (product) {
      const name = product.name_vi || product.name_en || 'Sản phẩm ROAR COFFEE®';
      const minPrice = resolveProductMinPrice(product);
      const priceLabel = minPrice > 0 ? ` — Chỉ từ ${formatVnd(minPrice)}` : '';
      const rawDesc =
        product.subtitle_vi ||
        product.tasting_notes_vi ||
        product.description_vi ||
        'Cà phê rang mộc nguyên chất Tây Nguyên từ ROAR COFFEE® Vietnam.';
      const description = rawDesc.replace(/\s+/g, ' ').trim().slice(0, 185);
      const image = resolveAbsoluteImage(product.image_key);
      const inStock = typeof product.inventory === 'number' ? product.inventory > 0 : true;

      const extraMetaTags: string[] = [];
      if (minPrice > 0) {
        extraMetaTags.push(`<meta property="product:price:amount" content="${minPrice}" />`);
        extraMetaTags.push(`<meta property="product:price:currency" content="VND" />`);
      }
      extraMetaTags.push(
        `<meta property="product:availability" content="${inStock ? 'in stock' : 'out of stock'}" />`
      );

      return {
        title: `${name}${priceLabel} | ${SITE_NAME}`,
        description,
        image,
        type: 'product',
        canonicalUrl,
        extraMetaTags,
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'Product',
          name,
          sku: product.sku || slug,
          description,
          image: [image],
          brand: { '@type': 'Brand', name: SITE_NAME },
          offers: {
            '@type': 'Offer',
            url: canonicalUrl,
            priceCurrency: 'VND',
            price: minPrice || 0,
            availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
            seller: { '@type': 'Organization', name: SITE_NAME },
          },
        },
      };
    }
  }

  // 2. Dynamic Journal article: /journal/:slug & Market Bulletin: /ban-tin-thi-truong/:slug
  const journalMatch = cleanPath.match(/^\/(journal|ban-tin-thi-truong)\/([^/]+)$/);
  if (journalMatch) {
    const isBulletin = journalMatch[1] === 'ban-tin-thi-truong';
    const slug = decodeURIComponent(journalMatch[2]);
    let article: SnapshotArticle | null = null;
    const pgExecutor = getPgExecutor();
    if (pgExecutor) {
      // Trusted durable PostgreSQL lookup first — NEVER requires redeploy for newly published bulletins.
      // When PG is configured and returns no row (draft/unpublished/wrong stream), DO NOT fall back to stale snapshot.
      try {
        const clauses = [
          'slug = $1',
          'published = TRUE',
          "workflow_status = 'published'",
        ];
        const params: unknown[] = [slug];
        if (isBulletin) {
          clauses.push("stream = 'market_news'");
        }
        const pgRes = await pgExecutor.query<SnapshotArticle>(
          `SELECT slug, stream, series, workflow_status, published, title_vi, title_en, excerpt_vi, excerpt_en,
                  author, published_at, updated_at, bulletin_date, image_key, category
           FROM public.roar_editorial_articles
           WHERE ${clauses.join(' AND ')}
           LIMIT 1`,
          params
        );
        article = pgRes.rows[0] || null;
      } catch {
        article = null;
      }
      if (!article) {
        return {
          statusCode: 404,
          title: isBulletin
            ? 'Không tìm thấy bản tin thị trường | ROAR COFFEE®'
            : 'Không tìm thấy bài viết | ROAR COFFEE®',
          description: 'Nội dung đang ở trạng thái bản nháp, chờ duyệt QC, đã gỡ xuất bản hoặc không tồn tại.',
          image: DEFAULT_IMAGE,
          type: 'website',
          canonicalUrl,
          locale: ogLocale,
          noIndex: true,
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: 'Not Found',
            url: canonicalUrl,
          },
        };
      }
    } else {
      const snapMatch = snapshot.articles.find(
        (a) =>
          a.slug === slug &&
          isPublishedArticleRecord(a) &&
          (!isBulletin || isMarketNewsArticle(a))
      );
      article = snapMatch || null;
      if (!article && isBulletin) {
        return {
          statusCode: 404,
          title: 'Không tìm thấy bản tin thị trường | ROAR COFFEE®',
          description: 'Bản tin thị trường chưa được xuất bản hoặc không tồn tại.',
          image: DEFAULT_IMAGE,
          type: 'website',
          canonicalUrl,
          locale: ogLocale,
          noIndex: true,
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: 'Not Found',
            url: canonicalUrl,
          },
        };
      }
    }

    if (article) {
      const title =
        (isEn ? article.title_en || article.title_vi : article.title_vi || article.title_en) ||
        (isBulletin ? 'Bản Tin Thị Trường ROAR COFFEE®' : 'Tạp chí Cà phê ROAR COFFEE®');
      const description = (
        (isEn ? article.excerpt_en || article.excerpt_vi : article.excerpt_vi || article.excerpt_en) ||
        'Kiến thức cà phê chuyên sâu từ đội ngũ rang xay ROAR COFFEE® Vietnam.'
      )
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 185);
      const image = resolveAbsoluteImage(article.image_key);
      const publishedTs = article.published_at || article.bulletin_date || '';
      const modifiedTs = article.updated_at || publishedTs;
      const extraMetaTags: string[] = [];
      if (publishedTs) {
        extraMetaTags.push(`<meta property="article:published_time" content="${escapeHtml(publishedTs)}" />`);
      }
      if (modifiedTs) {
        extraMetaTags.push(`<meta property="article:modified_time" content="${escapeHtml(modifiedTs)}" />`);
      }
      if (article.author) {
        extraMetaTags.push(`<meta property="article:author" content="${escapeHtml(article.author)}" />`);
      }
      return {
        title: `${title} | ${SITE_NAME} ${isBulletin ? 'Market Bulletin' : 'Journal'}`,
        description,
        image,
        type: 'article',
        canonicalUrl,
        locale: ogLocale,
        extraMetaTags,
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': isBulletin ? 'NewsArticle' : 'Article',
          headline: title,
          description,
          image: [image],
          inLanguage: isEn ? 'en-US' : 'vi-VN',
          ...(publishedTs ? { datePublished: publishedTs } : {}),
          ...(modifiedTs ? { dateModified: modifiedTs } : {}),
          author: { '@type': 'Organization', name: article.author || SITE_NAME },
          publisher: {
            '@type': 'Organization',
            name: SITE_NAME,
            logo: { '@type': 'ImageObject', url: `${SITE_ORIGIN}/pwa-512x512.png` },
          },
          mainEntityOfPage: canonicalUrl,
        },
      };
    }
  }

  // 3. Key static pages & Programmatic SEO Hubs (/giai-phap/:slug normalizes to /:slug)
  const normalizedStaticPath = cleanPath.startsWith('/giai-phap/')
    ? `/${cleanPath.slice('/giai-phap/'.length)}`
    : cleanPath;
  const matchedStatic = STATIC_ROUTE_META[cleanPath] || STATIC_ROUTE_META[normalizedStaticPath];
  if (matchedStatic) {
    const isWebApp = matchedStatic.schemaType === 'WebApplication';
    const primaryNode: Record<string, unknown> = {
      '@type': matchedStatic.schemaType || 'WebPage',
      name: matchedStatic.title,
      description: matchedStatic.description,
      url: canonicalUrl,
      ...(isWebApp
        ? {
            applicationCategory: 'UtilitiesApplication',
            operatingSystem: 'All',
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'VND' },
          }
        : {}),
      publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_ORIGIN },
    };
    const graph: Array<Record<string, unknown>> = [
      primaryNode,
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${SITE_ORIGIN}/` },
          { '@type': 'ListItem', position: 2, name: matchedStatic.title.split('|')[0].trim(), item: canonicalUrl },
        ],
      },
    ];
    const faqs = ROUTE_FAQ_SNIPPETS[cleanPath];
    if (faqs && faqs.length > 0) {
      graph.push({
        '@type': 'FAQPage',
        mainEntity: faqs.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
      });
    }
    return {
      title: matchedStatic.title,
      description: matchedStatic.description,
      image: DEFAULT_IMAGE,
      type: 'website',
      canonicalUrl,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': graph,
      },
    };
  }

  // 4. Default Brand Meta
  return {
    title: 'ROAR COFFEE® — Cà Phê Rang Mộc Tây Nguyên & Xuất Khẩu B2B',
    description:
      'Khơi bản lĩnh. Đậm chất riêng. Cà phê rang mộc cao nguyên Việt Nam: Rang Xay, Hạt Rang S18, Phin Giấy, Nhân Xanh 27 SKU và Hòa Tan cao cấp.',
    image: DEFAULT_IMAGE,
    type: 'website',
    canonicalUrl,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: SITE_NAME,
      url: SITE_ORIGIN,
    },
  };
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const urlObj = new URL(req.url || '/api/og', SITE_ORIGIN);
  const targetPath = urlObj.searchParams.get('path') || '/';
  const meta = await buildRouteMeta(targetPath);
  const isEnLocale = meta.locale === 'en_US';

  const html = `<!doctype html>
<html lang="${isEnLocale ? 'en' : 'vi'}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(meta.title)}</title>
    <meta name="description" content="${escapeHtml(meta.description)}" />
    <link rel="canonical" href="${escapeHtml(meta.canonicalUrl)}" />
    <meta name="robots" content="${meta.noIndex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large'}" />
    <meta property="og:site_name" content="${escapeHtml(SITE_NAME)}" />
    <meta property="og:locale" content="${escapeHtml(meta.locale || 'vi_VN')}" />
    <meta property="og:type" content="${meta.type}" />
    <meta property="og:url" content="${escapeHtml(meta.canonicalUrl)}" />
    <meta property="og:title" content="${escapeHtml(meta.title)}" />
    <meta property="og:description" content="${escapeHtml(meta.description)}" />
    <meta property="og:image" content="${escapeHtml(meta.image)}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${escapeHtml(meta.title)}" />
    ${(meta.extraMetaTags || []).join('\n    ')}
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(meta.title)}" />
    <meta name="twitter:description" content="${escapeHtml(meta.description)}" />
    <meta name="twitter:image" content="${escapeHtml(meta.image)}" />
    <script type="application/ld+json">${safeJsonLd(meta.jsonLd)}</script>
  </head>
  <body style="font-family:system-ui,sans-serif;background:#F8F5EF;color:#003D25;padding:32px;">
    <main style="max-width:720px;margin:0 auto;">
      <h1>${escapeHtml(meta.title)}</h1>
      <p>${escapeHtml(meta.description)}</p>
      <p><a href="${escapeHtml(meta.canonicalUrl)}">Truy cập ROAR COFFEE® Vietnam</a></p>
      <nav aria-label="ROAR Key Links" style="margin-top:24px;font-size:14px;line-height:1.8;">
        <a href="${SITE_ORIGIN}/dung-thu-99k">Dùng Thử Rang Mộc 99K</a> ·
        <a href="${SITE_ORIGIN}/mua-ngay">Combo Cà Phê Rang Mộc 100% (-22%)</a> ·
        <a href="${SITE_ORIGIN}/bao-gia-si">Bảng Giá Sỉ Quán Café</a> ·
        <a href="${SITE_ORIGIN}/qua-tang-doanh-nghiep">Quà Tặng Doanh Nghiệp In Logo</a> ·
        <a href="${SITE_ORIGIN}/qua-tang">Thiệp Sáng 0₫ Tặng Mã -10%</a> ·
        <a href="${SITE_ORIGIN}/giai-phap">9 Chuyên Trang Chọn Cà Phê</a> ·
        <a href="${SITE_ORIGIN}/so-sanh-chi-phi-1-ly">Tính Tiền Cà Phê 1 Năm</a> ·
        <a href="${SITE_ORIGIN}/mo-khoa-qua-nhom">Rủ 2 Bạn Mở Khóa Quà 50K</a> ·
        <a href="${SITE_ORIGIN}/tuyen-koc-ctv">Tuyển KOC / CTV Vốn 0₫</a> ·
        <a href="${SITE_ORIGIN}/shop">Cửa Hàng ROAR COFFEE®</a>
      </nav>
    </main>
  </body>
</html>`;

  res.statusCode = meta.statusCode || 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader(
    'Cache-Control',
    meta.noIndex ? 'no-store' : 'public, s-maxage=300, stale-while-revalidate=600'
  );
  res.end(html);
}
