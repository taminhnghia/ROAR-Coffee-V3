import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Flame,
  Link2,
  MessageSquare,
  QrCode,
  Rocket,
  Sparkles,
  Video,
  X,
} from 'lucide-react';

interface ViralCampaignPreset {
  id: string;
  name: string;
  tag: string;
  targetPath: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  voucherCode: string;
  goalSummary: string;
  videoScript30s: (url: string, code: string) => string;
  socialPost: (url: string, code: string) => string;
  zaloBroadcast: (url: string, code: string) => string;
}

const VIRAL_CAMPAIGN_PRESETS: ViralCampaignPreset[] = [
  {
    id: 'purity_calo_challenge',
    name: 'Soi Cà Phê Sạch & Calo (TikTok / Reels)',
    tag: 'Viral D2C · Tương tác cực cao',
    targetPath: '/soi-nhan-ca-phe-sach',
    utmSource: 'tiktok',
    utmMedium: 'short_video',
    utmCampaign: 'soi_ca_phe_sach_30k',
    voucherCode: 'ROARSACH30',
    goalSummary: 'Đánh vào nỗi lo uống cà phê độn đậu nành/bắp & dư đường, dẫn người xem tự test 30s rồi tải thẻ 9:16 nhận mã 30K.',
    videoScript30s: (url, code) =>
      `[0–3s HOOK · Cận cảnh rắc bột cà phê vào ly nước lọc]\n"Khoan uống đã! 90% người uống cà phê mỗi sáng không biết ly trên tay mình có bị độn đậu nành & bơ thực vật hay không!"\n\n[3–22s DEMO · Quay màn hình vào roarcoffee.vn/soi-nhan-ca-phe-sach]\n"Chỉ cần dán thành phần trên túi cà phê đang uống vào công cụ soi miễn phí này — 5 giây ra ngay Điểm Rang Mộc 0–100. Bột rang mộc thật nổi nhẹ, nước nâu cánh gián trong veo. Còn bột chìm nhanh, loang đen kịt là dính độn rồi đó!"\n\n[22–30s CTA · Hiện thẻ kết quả 9:16 kèm mã QR]\n"Bấm tải Thẻ Kiểm Định 9:16 khoe lên Story là tự mở khóa mã ${code} giảm 30K thử ROAR Rang Mộc 100% tại đây:\n👉 ${url}"`,
    socialPost: (url, code) =>
      `☕️ BẠN ĐANG UỐNG CÀ PHÊ RANG MỘC THẬT HAY CÀ PHÊ TẨM ĐỘN?\n\nNhiều người cứ nghĩ cà phê càng đen đặc, bọt càng dày càng "nguyên chất" — nhưng thực tế cà phê rang mộc 100% lại có màu nâu cánh gián trong trẻo và lớp bọt tan tự nhiên!\n\n✅ Thử ngay công cụ Soi Thành Phần & 3 Bài Test Tại Nhà (30 giây, miễn phí):\n👉 ${url}\n\n🎁 Tải xong Thẻ Kiểm Định 9:16 nhận ngay mã ${code} giảm 30.000₫ trải nghiệm ROAR Rang Mộc hái chín Tây Nguyên (rang mới 48h, không tẩm bơ/đậu nành).\n\nComment điểm Rang Mộc túi cà phê nhà bạn xuống dưới nhé! 👇\n#ROARCoffee #CaPheRangMoc #SoiCaPheSach #CaPheNguyenChat`,
    zaloBroadcast: (url, code) =>
      `Chào anh/chị ạ ☕️ ROAR COFFEE vừa ra mắt công cụ miễn phí "Soi Nhãn Cà Phê Sạch & Tính Calo Ly Cà Phê" trong 30 giây.\nAnh/chị bấm vào link bên dưới để kiểm tra túi cà phê đang uống ở nhà/văn phòng, tải thẻ kết quả nhận ngay ưu đãi giảm 30K (mã ${code}) cho mẻ rang mới tuần này nhé:\n${url}`,
  },
  {
    id: 'office_coffee_pool',
    name: 'Thứ 2 Không Ngủ Gật · Quỹ Cà Phê Văn Phòng 4.900₫',
    tag: 'B2B Văn Phòng · Đơn Combo',
    targetPath: '/chia-bill-van-phong',
    utmSource: 'zalo_fb',
    utmMedium: 'office_viral',
    utmCampaign: 'quy_ca_phe_van_phong',
    voucherCode: 'ROARCOMBO15',
    goalSummary: 'Giải quyết nỗi đau đặt cà phê nhóm tốn 45–60K/ly mỗi sáng bằng bài toán chia quỹ văn phòng chỉ ~4.900₫/ly rang mộc.',
    videoScript30s: (url, code) =>
      `[0–3s HOOK · Cầm 2 ly cà phê văn phòng]\n"Một tháng đi làm 22 ngày × 45K/ly = gần 1 triệu tiền cà phê mỗi người! Team mình mới tìm ra cách uống cà phê rang mộc ngon hơn mà chỉ 4.900₫/ly!"\n\n[3–22s DEMO · Mở công cụ /chia-bill-van-phong]\n"Nhập số người trong phòng và gu uống vào đây — web tự tính cần bao nhiêu kg hạt/phin giấy mỗi tháng, chia bill công bằng từng đồng theo số ly và tạo sẵn mã VietQR gửi thẳng nhóm chat công ty."\n\n[22–30s CTA]\n"Tag ngay 'thủ quỹ' văn phòng vào chia kèo đặt Combo tiết kiệm 15% + Freeship 0₫ với mã ${code} nhé:\n👉 ${url}"`,
    socialPost: (url, code) =>
      `💼 TEAM VĂN PHÒNG ĐANG TỐN BAO NHIÊU TIỀN CÀ PHÊ MỖI THÁNG?\n\nGọi ship ngoài 35–55K/ly vừa tốn gần 1 triệu/người/tháng, vừa dễ dính nhiều đường & sữa đặc.\nVới ROAR Rang Mộc pha phin / phin giấy / máy văn phòng:\n• Chi phí chỉ từ ~4.900₫/ly nguyên chất 100%\n• Tự tính số kg/tháng & chia bill công bằng + VietQR tự động cho từng đồng nghiệp\n\n👉 Thử chia quỹ cho team mình ngay: ${url}\n🎁 Áp mã ${code} giảm 15% + Freeship 0₫ toàn quốc.\n#CaPheVanPhong #ROARCoffee #TietKiem #PhinGiay`,
    zaloBroadcast: (url, code) =>
      `Sáng đầu tuần cả phòng đặt chung cà phê rang mộc ROAR cho tiết kiệm không mọi người ơi? ☕️\nTính ra chỉ ~4.900₫/ly nguyên chất, không tẩm bơ đường. Mình tạo sẵn bảng chia quỹ & lịch tiếp hạt tự động tại đây (đang có mã ${code} giảm 15% + Freeship):\n${url}`,
  },
  {
    id: 'b2b_cafe_tools_lead',
    name: 'Tặng Bộ Công Cụ Mở Quán F&B → Mẫu Thử Quán',
    tag: 'Lead Chủ Quán B2B · Google SEO',
    targetPath: '/cham-diem-mat-bang-quan',
    utmSource: 'facebook_group',
    utmMedium: 'b2b_magnet',
    utmCampaign: 'bo_cong_cu_chu_quan_b2b',
    voucherCode: 'ROARB2B',
    goalSummary: 'Kéo chủ quán F&B & người chuẩn bị mở quán dùng miễn phí bộ công cụ chấm mặt bằng, tính giá app, chọn máy pha rồi đăng ký mẫu thử hạt rang sỉ.',
    videoScript30s: (url, code) =>
      `[0–3s HOOK · Góc quay quầy bar máy pha Espresso]\n"Đừng xuống tiền đặt cọc mặt bằng mở quán cà phê trước khi kiểm tra 10 tiêu chí sống còn này!"\n\n[3–22s DEMO · Trình diễn bảng Chấm Điểm Mặt Bằng & Chọn Máy Pha]\n"Nhập tiền thuê nhà, giá bán ly dự kiến và tick các dấu hiệu mặt bằng — hệ thống tự cảnh báo Red Flag, tính chính xác phải bán bao nhiêu ly/ngày mới đủ trả tiền nhà và so sánh 3 mặt bằng cùng lúc."\n\n[22–30s CTA]\n"Bộ công cụ hoàn toàn miễn phí cho chủ quán F&B — tặng kèm bộ 3 mẫu thử hạt rang sỉ 200g từ xưởng ROAR (mã ${code}):\n👉 ${url}"`,
    socialPost: (url, code) =>
      `🏪 CHUẨN BỊ MỞ QUÁN CÀ PHÊ? TẶNG MIỄN PHÍ BỘ CÔNG CỤ CHẤM MẶT BẰNG & TÍNH COST LY F&B\n\nKhông cần tải Excel rườm rà, anh/chị chủ quán dùng trực tiếp trên điện thoại:\n1️⃣ Chấm điểm mặt bằng 10 tiêu chí + tính số ly hòa vốn tiền thuê nhà\n2️⃣ Tính giá bán App giao hàng (GrabFood / ShopeeFood) & sàn TMĐT không bị lỗ ẩn\n3️⃣ Tư vấn chọn máy pha & máy xay theo ngân sách\n\n👉 Dùng miễn phí ngay: ${url}\n📦 Chủ quán cần test hạt rang mộc giá sỉ (5 bậc kg), nhắn mã ${code} để xưởng gửi bộ mẫu thử 3×200g rang mới 48h nhé!\n#MoQuanCaPhe #KinhDoanhFnB #CaPheGiaSi #ROARCoffee`,
    zaloBroadcast: (url, code) =>
      `Chào anh/chị chủ quán ạ! Xưởng rang ROAR COFFEE gửi tặng bộ công cụ miễn phí dành riêng cho quán F&B (Chấm điểm mặt bằng, tính giá Grab/Shopee, chọn máy pha & in tem nhãn).\nAnh/chị dùng trực tiếp tại đây & nhận ưu đãi mẫu thử hạt sỉ (${code}):\n${url}`,
  },
  {
    id: 'flagship_sales_landing',
    name: 'Trang Bán Hàng Rang Mộc 100% (Chốt Đơn -22%)',
    tag: 'Direct Conversion · /mua-ngay',
    targetPath: '/mua-ngay',
    utmSource: 'meta_ads',
    utmMedium: 'conversion',
    utmCampaign: 'landing_rang_moc_22pct',
    voucherCode: 'ROARCOMBO15',
    goalSummary: 'Đẩy traffic nóng từ quảng cáo, bio TikTok/IG và bài SEO về thẳng trang bán hàng tập trung /mua-ngay với 3 combo tối ưu AOV.',
    videoScript30s: (url, code) =>
      `[0–3s HOOK · Shot cận cảnh cà phê rang mộc nhỏ giọt phin & crema espresso]\n"Vì sao uống xong ly cà phê rang mộc thật lại thấy tỉnh táo êm dịu, không hồi hộp, không khé cổ?"\n\n[3–22s DEMO · Giới thiệu hạt hái chín Tây Nguyên & 3 bước chọn cỡ xay]\n"Vì 100% hạt chín cây Đắk Lắk & Cầu Đất rang mộc trong 48 giờ, hoàn toàn không tẩm bơ đậu nành hay hương liệu. Chọn đúng cỡ xay Phin, Espresso hay Pour-Over ngay khi đặt — mở túi là thơm lừng!"\n\n[22–30s CTA]\n"Bấm vào link bên dưới chọn Bộ Ba Chinh Phục Gu Việt — giảm ngay 15% với mã ${code}, Freeship 0₫ & đổi gu miễn phí 7 ngày:\n👉 ${url}"`,
    socialPost: (url, code) =>
      `🔥 CÀ PHÊ RANG MỘC 100% HÁI CHÍN TÂY NGUYÊN — GIAO TƯƠI TRONG 48H SAU HẠ MẺ\n\nCam kết 3 KHÔNG từ xưởng rang ROAR COFFEE®:\n✓ Không độn đậu nành, bắp rang\n✓ Không tẩm bơ thực vật, caramel E150d\n✓ Không hương liệu tổng hợp\n\n🎁 Ưu đãi đặt trực tiếp tại xưởng hôm nay:\n• Combo tiết kiệm đến 22% + Freeship 0₫ toàn quốc\n• Chọn cỡ xay riêng theo dụng cụ pha (Phin / Espresso / Pour-Over / Nguyên hạt)\n• Đổi gu miễn phí trong 7 ngày nếu chưa hợp khẩu vị\n\n👉 Đặt ngay tại đây (nhập mã ${code}): ${url}\n#ROARCoffee #CaPheRangMoc #CaPheTayNguyen #KhoiBanLinh`,
    zaloBroadcast: (url, code) =>
      `Mẻ rang mộc tuần này vừa hạ mẻ thơm lừng ạ! ☕️ ROAR COFFEE gửi anh/chị ưu đãi đặt nhanh tại trang ưu đãi xưởng (giảm 15–22% + Freeship 0₫ + chọn cỡ xay theo dụng cụ pha, mã ${code}):\n${url}`,
  },
];

interface SocialFlowViralCampaignModalProps {
  open: boolean;
  onClose: () => void;
  showToast: (msg: string) => void;
  onPushToStudio: (topicText: string, promoCode: string) => void;
}

export const SocialFlowViralCampaignModal: React.FC<SocialFlowViralCampaignModalProps> = ({
  open,
  onClose,
  showToast,
  onPushToStudio,
}) => {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(VIRAL_CAMPAIGN_PRESETS[0].id);
  const [targetPath, setTargetPath] = useState(VIRAL_CAMPAIGN_PRESETS[0].targetPath);
  const [utmSource, setUtmSource] = useState(VIRAL_CAMPAIGN_PRESETS[0].utmSource);
  const [utmMedium, setUtmMedium] = useState(VIRAL_CAMPAIGN_PRESETS[0].utmMedium);
  const [utmCampaign, setUtmCampaign] = useState(VIRAL_CAMPAIGN_PRESETS[0].utmCampaign);
  const [voucherCode, setVoucherCode] = useState(VIRAL_CAMPAIGN_PRESETS[0].voucherCode);
  const [activeAssetTab, setActiveAssetTab] = useState<'video' | 'social' | 'zalo'>('video');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const preset = useMemo(
    () => VIRAL_CAMPAIGN_PRESETS.find((p) => p.id === selectedPresetId) || VIRAL_CAMPAIGN_PRESETS[0],
    [selectedPresetId]
  );

  const applyPreset = (p: ViralCampaignPreset) => {
    setSelectedPresetId(p.id);
    setTargetPath(p.targetPath);
    setUtmSource(p.utmSource);
    setUtmMedium(p.utmMedium);
    setUtmCampaign(p.utmCampaign);
    setVoucherCode(p.voucherCode);
  };

  const fullUtmUrl = useMemo(() => {
    const cleanPath = targetPath.startsWith('/') ? targetPath : `/${targetPath}`;
    const params = new URLSearchParams();
    if (utmSource.trim()) params.set('utm_source', utmSource.trim());
    if (utmMedium.trim()) params.set('utm_medium', utmMedium.trim());
    if (utmCampaign.trim()) params.set('utm_campaign', utmCampaign.trim());
    if (voucherCode.trim()) params.set('ref', voucherCode.trim().toUpperCase());
    const qs = params.toString();
    return `https://roarcoffee.vn${cleanPath}${qs ? `?${qs}` : ''}`;
  }, [targetPath, utmSource, utmMedium, utmCampaign, voucherCode]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    QRCode.toDataURL(fullUtmUrl, {
      width: 320,
      margin: 2,
      color: { dark: '#003D25', light: '#FFFFFF' },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open, fullUtmUrl]);

  const activeCopyText = useMemo(() => {
    const code = voucherCode.trim().toUpperCase() || 'ROARCOMBO15';
    if (activeAssetTab === 'video') return preset.videoScript30s(fullUtmUrl, code);
    if (activeAssetTab === 'social') return preset.socialPost(fullUtmUrl, code);
    return preset.zaloBroadcast(fullUtmUrl, code);
  }, [activeAssetTab, preset, fullUtmUrl, voucherCode]);

  if (!open) return null;

  const copyText = async (text: string, key: string, toastMsg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      showToast(toastMsg);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      showToast('Không thể sao chép tự động, vui lòng bôi đen copy.');
    }
  };

  const downloadQrPng = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `ROAR-QR-${(utmCampaign || 'campaign').replace(/[^a-z0-9-_]+/gi, '-')}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Đã tải ảnh QR chiến dịch độ nét cao!');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Trình Khởi Tạo Chiến Dịch Viral & UTM ROAR"
    >
      <div className="w-full max-w-5xl rounded-3xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#C6A667]/35 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="bg-[#003D25] text-white px-5 py-4 sm:px-6 flex items-center justify-between gap-4 border-b border-[#C6A667]/30 shrink-0">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6A667] flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5" />
              ROAR GROWTH VIRAL KIT · UTM & 30S SCRIPT LAUNCHER
            </p>
            <h3 className="text-lg sm:text-xl font-serif font-bold mt-0.5">
              Khởi Chạy Chiến Dịch Viral, Link UTM, Mã QR & Kịch Bản 30 Giây
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
          {/* 1. 4 Flagship Viral Campaign Presets */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {VIRAL_CAMPAIGN_PRESETS.map((item) => {
              const active = item.id === selectedPresetId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => applyPreset(item)}
                  className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                    active
                      ? 'bg-[#003D25] text-white border-[#C6A667] shadow-md'
                      : 'bg-white dark:bg-[#16221C] text-[#202020] dark:text-[#F1EFEA] border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/50'
                  }`}
                >
                  <p className={`text-[10px] font-mono uppercase tracking-wider font-bold ${active ? 'text-[#C6A667]' : 'text-[#00552B] dark:text-[#C6A667]'}`}>
                    {item.tag}
                  </p>
                  <p className="text-xs font-bold mt-1 leading-snug">{item.name}</p>
                  <p className={`text-[11px] font-mono mt-1.5 ${active ? 'text-emerald-200' : 'text-[#202020]/55 dark:text-[#F1EFEA]/55'}`}>
                    {item.targetPath} · {item.voucherCode}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left: UTM Builder + Live QR */}
            <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 space-y-4">
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5" />
                  1. Cấu hình Link UTM & Mã Quà Tặng
                </p>
                <p className="text-[11.5px] text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
                  {preset.goalSummary}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <label className="col-span-2 space-y-1">
                  <span className="text-[11px] font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70">Trang đích (Landing / Tool Path)</span>
                  <input
                    type="text"
                    value={targetPath}
                    onChange={(e) => setTargetPath(e.target.value)}
                    className="w-full rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 px-3 py-2 font-mono text-xs"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70">utm_source</span>
                  <input
                    type="text"
                    value={utmSource}
                    onChange={(e) => setUtmSource(e.target.value)}
                    className="w-full rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 px-3 py-2 font-mono text-xs"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70">utm_medium</span>
                  <input
                    type="text"
                    value={utmMedium}
                    onChange={(e) => setUtmMedium(e.target.value)}
                    className="w-full rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 px-3 py-2 font-mono text-xs"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70">utm_campaign</span>
                  <input
                    type="text"
                    value={utmCampaign}
                    onChange={(e) => setUtmCampaign(e.target.value)}
                    className="w-full rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 px-3 py-2 font-mono text-xs"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70">Mã Voucher / Ref</span>
                  <input
                    type="text"
                    value={voucherCode}
                    onChange={(e) => setVoucherCode(e.target.value.toUpperCase())}
                    className="w-full rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 px-3 py-2 font-mono font-bold text-xs text-[#00552B] dark:text-[#C6A667]"
                  />
                </label>
              </div>

              {/* Live URL Box */}
              <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 p-3 space-y-2">
                <p className="text-[10.5px] font-mono uppercase tracking-wider text-[#202020]/55 dark:text-[#F1EFEA]/55">
                  Đường dẫn đo lường UTM hoàn chỉnh
                </p>
                <p className="text-[11px] font-mono break-all text-[#003D25] dark:text-emerald-300 select-all">
                  {fullUtmUrl}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => copyText(fullUtmUrl, 'utm', 'Đã sao chép Link UTM chiến dịch!')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-bold cursor-pointer"
                  >
                    {copiedKey === 'utm' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedKey === 'utm' ? 'Đã copy Link' : 'Copy Link UTM'}
                  </button>
                  <a
                    href={targetPath}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-[11px] font-semibold hover:bg-[#202020]/5"
                  >
                    <ExternalLink className="w-3 h-3" /> Xem trang đích
                  </a>
                </div>
              </div>

              {/* Scannable QR Preview + Download */}
              <div className="flex items-center gap-4 p-3.5 rounded-xl bg-[#003D25] text-white border border-[#C6A667]/35">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="QR Chiến dịch ROAR"
                    className="w-24 h-24 rounded-xl bg-white p-1 shrink-0"
                  />
                ) : (
                  <div className="w-24 h-24 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                    <QrCode className="w-8 h-8 text-[#C6A667]" />
                  </div>
                )}
                <div className="space-y-1.5 min-w-0">
                  <p className="text-xs font-bold text-[#C6A667]">Mã QR Chiến Dịch (PNG)</p>
                  <p className="text-[11px] text-emerald-100/85 leading-snug">
                    Dán lên góc cuối video TikTok, Standee quầy hoặc tờ rơi hộp giao hàng để khách quét thẳng vào trang đích.
                  </p>
                  <button
                    type="button"
                    onClick={downloadQrPng}
                    disabled={!qrDataUrl}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] text-[11px] font-bold cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Tải QR PNG
                  </button>
                </div>
              </div>
            </div>

            {/* Right: 30s Script / Social Post / Zalo Broadcast Studio */}
            <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                  2. Bộ Nội Dung Sẵn Sàng Đăng Đa Kênh (Kèm UTM + Mã)
                </p>
                <div className="inline-flex rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] p-1 border border-[#202020]/10 dark:border-white/10 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setActiveAssetTab('video')}
                    className={`px-3 py-1.5 rounded-lg inline-flex items-center gap-1 cursor-pointer transition-colors ${
                      activeAssetTab === 'video' ? 'bg-[#003D25] text-white' : 'text-[#202020]/70 dark:text-[#F1EFEA]/70'
                    }`}
                  >
                    <Video className="w-3 h-3" /> Kịch bản 30s
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveAssetTab('social')}
                    className={`px-3 py-1.5 rounded-lg inline-flex items-center gap-1 cursor-pointer transition-colors ${
                      activeAssetTab === 'social' ? 'bg-[#003D25] text-white' : 'text-[#202020]/70 dark:text-[#F1EFEA]/70'
                    }`}
                  >
                    <Rocket className="w-3 h-3" /> FB / Threads
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveAssetTab('zalo')}
                    className={`px-3 py-1.5 rounded-lg inline-flex items-center gap-1 cursor-pointer transition-colors ${
                      activeAssetTab === 'zalo' ? 'bg-[#003D25] text-white' : 'text-[#202020]/70 dark:text-[#F1EFEA]/70'
                    }`}
                  >
                    <MessageSquare className="w-3 h-3" /> Zalo Broadcast
                  </button>
                </div>
              </div>

              <textarea
                readOnly
                rows={12}
                value={activeCopyText}
                className="w-full rounded-2xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/12 dark:border-white/12 p-4 text-xs sm:text-[13px] leading-relaxed font-sans text-[#202020] dark:text-[#F1EFEA] focus:outline-none"
              />

              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => copyText(activeCopyText, 'asset', 'Đã sao chép toàn bộ nội dung chiến dịch!')}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold cursor-pointer"
                >
                  {copiedKey === 'asset' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copiedKey === 'asset' ? 'Đã sao chép nội dung' : 'Sao chép nội dung này'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onPushToStudio(
                      `${preset.name} — Link UTM: ${fullUtmUrl} — Mã ưu đãi: ${voucherCode.trim().toUpperCase()}`,
                      voucherCode.trim().toUpperCase()
                    );
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d6b676] text-[#111111] text-xs font-bold cursor-pointer shadow-sm"
                >
                  <Sparkles className="w-4 h-4" />
                  Nạp thẳng vào AI Content Studio
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
