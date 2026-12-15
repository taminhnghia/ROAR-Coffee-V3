export interface SeoLandingFaq {
  qVi: string;
  aVi: string;
  qEn: string;
  aEn: string;
}

export interface SeoLandingGuidePoint {
  headingVi: string;
  bodyVi: string;
  headingEn: string;
  bodyEn: string;
}

export interface SeoLandingHubItem {
  slug: string;
  directPath: string;
  keywordTagVi: string;
  keywordTagEn: string;
  titleVi: string;
  titleEn: string;
  metaDescVi: string;
  metaDescEn: string;
  heroHeadingVi: string;
  heroHeadingEn: string;
  heroSubVi: string;
  heroSubEn: string;
  promoCode: string;
  promoLabelVi: string;
  promoLabelEn: string;
  categoryFilter: string[];
  keywordRegex: string;
  defaultGrindVi: string;
  brewSpecHighlight: Array<{ labelVi: string; labelEn: string; value: string }>;
  guidePoints: SeoLandingGuidePoint[];
  comparisonRows: Array<{ criteriaVi: string; roarVi: string; marketVi: string }>;
  relatedTools: Array<{ path: string; labelVi: string; labelEn: string; descVi: string }>;
  faqs: SeoLandingFaq[];
}

export const SEO_LANDING_HUBS: SeoLandingHubItem[] = [
  {
    slug: 'ca-phe-rang-moc-pha-phin',
    directPath: '/ca-phe-rang-moc-pha-phin',
    keywordTagVi: 'Cà phê rang mộc pha phin ngon',
    keywordTagEn: 'Pure-Roasted Vietnamese Phin Coffee',
    titleVi: 'Cà Phê Rang Mộc Pha Phin Ngon — 100% Hái Chín Tây Nguyên | ROAR',
    titleEn: 'Best Pure-Roasted Vietnamese Phin Coffee Beans | ROAR COFFEE®',
    metaDescVi: 'Tuyển chọn cà phê rang mộc pha phin nguyên chất không tẩm bơ đậu nành, đậm vị hậu ngọt tự nhiên, xay đúng cỡ phin và giao tươi trong 48h.',
    metaDescEn: '100% pure-roasted Robusta & Arabica blends ground specifically for Vietnamese Phin brewing — rich body, zero butter or soy fillers.',
    heroHeadingVi: 'Cà Phê Rang Mộc Pha Phin — Đậm Bản Lĩnh, Sạch Hậu Vị',
    heroHeadingEn: 'Pure-Roasted Vietnamese Phin Coffee — Bold & Additive-Free',
    heroSubVi: 'Cỡ xay trung bình thô chuẩn lọc phin nhôm/inox không nghẹt, giữ trọn vị đắng thanh sô-cô-la đen và hậu ngọt sâu từ hạt Robusta Honey Đắk Lắk phối Arabica Cầu Đất.',
    heroSubEn: 'Dialed medium-coarse grind for drip-steady Phin extraction, highlighting dark cocoa notes and clean highland sweetness.',
    promoCode: 'ROARCOMBO15',
    promoLabelVi: 'Giảm 15% + Freeship 0₫ cho Bộ Ba Pha Phin',
    promoLabelEn: '15% Off + Free Shipping on Phin Trio',
    categoryFilter: ['roasted', 'drip_bag'],
    keywordRegex: 'robusta|house|phin|đậm|signature|gu việt',
    defaultGrindVi: 'Xay pha Phin truyền thống (650–800µm)',
    brewSpecHighlight: [
      { labelVi: 'Tỷ lệ pha Phin chuẩn', labelEn: 'Ideal Phin Ratio', value: '25g : 85ml' },
      { labelVi: 'Nhiệt độ nước tối ưu', labelEn: 'Water Temp', value: '92–94°C' },
      { labelVi: 'Thời gian nhỏ giọt', labelEn: 'Drawdown Time', value: '4:30 – 5:30' },
    ],
    guidePoints: [
      {
        headingVi: 'Vì sao cà phê pha phin rang mộc không có màu đen kịt?',
        bodyVi: 'Hạt rang mộc không tẩm màu Caramel E150d hay đậu nành cháy nên nước cốt đầu luôn ánh nâu cánh gián trong trẻo. Khi thêm đá hoặc sữa đặc, hương cà phê bật rõ mùi cacao hạt rang mà không gắt cổ.',
        headingEn: 'Why pure Phin coffee pours chestnut-amber, not pitch black',
        bodyEn: 'Without caramel colorings or roasted soy fillers, pure coffee brews a clear amber-chestnut liquor with authentic roasted cocoa aromatics.',
      },
      {
        headingVi: 'Chọn đúng tỷ lệ Robusta : Arabica cho Phin Đen & Phin Sữa Đá',
        bodyVi: 'Pha cà phê sữa đá nên chọn 80% Robusta Honey + 20% Arabica (hoặc 100% Robusta S18) để giữ độ sánh dày qua lớp sữa đặc. Uống đen đá không đường nên chọn 50/50 để hậu vị ngọt thanh dài lâu.',
        headingEn: 'Dialing Robusta : Arabica ratios for Iced Milk vs Black Phin',
        bodyEn: 'Choose 80/20 Robusta-forward blends to cut through condensed milk, or 50/50 balanced blends for smooth unsweetened black iced coffee.',
      },
      {
        headingVi: 'Mẹo ủ Bloom 30 giây giúp phin nhỏ giọt đều tăm tắp',
        bodyVi: 'Rót trước 25ml nước 92°C vào bột cà phê, đậy nắp ủ 30–40 giây để bột nở đều và xả khí CO₂ tươi của mẻ rang mới. Sau đó rót phần nước còn lại để chiết xuất ngọt đậm nhất.',
        headingEn: '30-second bloom tip for syrupy extraction',
        bodyEn: 'Pre-infuse 25g grounds with 25ml water at 92°C for 35 seconds to release fresh roast CO₂ before completing your pour.',
      },
    ],
    comparisonRows: [
      { criteriaVi: 'Thành phần hạt', roarVi: '100% hạt chín đỏ Tây Nguyên rang mộc', marketVi: 'Thường độn 20–40% đậu nành, bắp rang' },
      { criteriaVi: 'Màu nước cốt khi tan đá', roarVi: 'Nâu cánh gián hổ phách trong veo', marketVi: 'Đen kịt đục ngầu do màu Caramel E150d' },
      { criteriaVi: 'Cảm giác sau khi uống', roarVi: 'Tỉnh táo êm, không cồn ruột hay khé cổ', marketVi: 'Dễ hồi hộp, khát nước, đắng chát gắt' },
    ],
    relatedTools: [
      { path: '/soi-nhan-ca-phe-sach', labelVi: 'Soi Nhãn Cà Phê Sạch 30s', labelEn: '30s Clean Coffee Decoder', descVi: 'Kiểm tra túi cà phê đang uống có bị độn không' },
      { path: '/dong-ho-pha-che', labelVi: 'Đồng Hồ Pha Phin Có Giọng Đọc', labelEn: 'Guided Phin Brew Timer', descVi: 'Canh giây ủ bloom và nhỏ giọt chuẩn Barista' },
      { path: '/tinh-calo-ly-ca-phe', labelVi: 'Tính Calo Ly Cà Phê Sữa Đá', labelEn: 'Coffee Calorie Calculator', descVi: 'Xem ly sữa đá sáng nay bao nhiêu Kcal & đường' },
    ],
    faqs: [
      {
        qVi: 'Cà phê rang mộc pha phin có bị nhạt hơn cà phê tẩm không?',
        aVi: 'Không nhạt nếu chọn đúng dòng Robusta Honey/S18 rang chuẩn Medium-Dark và xay cỡ phin hợp lý. Độ đậm của cà phê mộc đến từ body thật và hàm lượng caffeine tự nhiên, hậu vị ngọt lâu chứ không đắng khét.',
        qEn: 'Is pure-roasted Phin coffee weaker than butter-roasted coffee?',
        aEn: 'Not when brewed with ripe-picked S18 Robusta Honey at the right Phin grind—you get syrupy natural body without burnt bitterness.',
      },
      {
        qVi: 'Nên mua cà phê pha phin nguyên hạt hay xay sẵn?',
        aVi: 'Nếu có máy xay tại nhà hãy chọn nguyên hạt để giữ hương lâu nhất. Nếu chưa có máy xay, ROAR xay tươi đúng cỡ Phin ngay trước khi đóng túi van 1 chiều và giao trong 48h.',
        qEn: 'Should I buy whole bean or pre-ground for Phin?',
        aEn: 'Whole bean stays aromatic longest, or select ROAR Traditional Phin Grind milled fresh right before sealing in one-way valve bags.',
      },
      {
        qVi: '1 gói 500g cà phê rang mộc pha được bao nhiêu ly phin?',
        aVi: 'Với định lượng chuẩn 22–25g/phin, 1 gói 500g pha được khoảng 20–22 ly cà phê đậm chuẩn quán, tính ra chỉ khoảng 6.000₫–8.000₫/ly nguyên chất.',
        qEn: 'How many Phin cups does a 500g bag brew?',
        aEn: 'At 22–25g per Phin, one 500g pouch brews 20–22 rich cups—roughly 6,000–8,000 VND per pure cup.',
      },
    ],
  },
  {
    slug: 'ca-phe-pha-may-espresso-cho-quan',
    directPath: '/ca-phe-pha-may-espresso-cho-quan',
    keywordTagVi: 'Cà phê hạt pha máy cho quán giá sỉ',
    keywordTagEn: 'Wholesale Espresso Beans for Cafés',
    titleVi: 'Cà Phê Hạt Pha Máy Espresso Cho Quán Giá Sỉ 5 Bậc | ROAR',
    titleEn: 'Wholesale Espresso Coffee Beans for Cafés (5-Tier Pricing) | ROAR',
    metaDescVi: 'Cung cấp cà phê hạt rang mộc pha máy Espresso S18 giá sỉ tận xưởng 5 mức kg, crema dày mịn, không bết lưỡi dao máy xay, tặng bộ mẫu thử 3×200g.',
    metaDescEn: 'Roastery-direct S18 Espresso whole beans with 5-tier kg wholesale pricing, thick hazelnut crema, dry non-oily beans & free café sample kits.',
    heroHeadingVi: 'Cà Phê Hạt Pha Máy Espresso Giá Sỉ Cho Quán — Crema Dày, Ổn Định Mẻ Rang',
    heroHeadingEn: 'Commercial Espresso Whole Beans — Thick Crema & Batch Consistency',
    heroSubVi: 'Hạt rang mộc khô ráo 100% bảo vệ lưỡi dao máy xay công suất lớn, kiểm soát RoR chuẩn từng mẻ để quán giữ ổn định 100% hương vị từ ly đầu đến ly thứ 500 mỗi ngày.',
    heroSubEn: 'Dry, additive-free medium-dark roasts engineered to protect commercial grinder burrs while delivering rich tiger-stripe crema.',
    promoCode: 'ROARB2B',
    promoLabelVi: 'Giá Sỉ 5 Bậc Kg + Bộ 3 Mẫu Thử Quán 200g',
    promoLabelEn: '5-Tier Wholesale Pricing + 3×200g Café Sample Kit',
    categoryFilter: ['roasted_beans', 'roasted'],
    keywordRegex: 'espresso|s18|robusta|arabica|culi',
    defaultGrindVi: 'Nguyên hạt (Whole Bean — Phù hợp mọi máy pha 1–2 Group)',
    brewSpecHighlight: [
      { labelVi: 'Liều bột Double Shot', labelEn: 'Double Shot Dose', value: '18g → 36–40g' },
      { labelVi: 'Thời gian chiết xuất', labelEn: 'Shot Time', value: '25 – 30 giây' },
      { labelVi: 'Giá vốn hạt / ly quán', labelEn: 'Bean Cost / Cup', value: '4.200 – 5.800₫' },
    ],
    guidePoints: [
      {
        headingVi: 'Tại sao chủ quán nên tuyệt đối tránh hạt tẩm bơ khi chạy máy pha?',
        bodyVi: 'Hạt tẩm bơ/dầu gây bết dính buồng xay, mài mòn lưỡi dao nhanh gấp 3 lần và tạo mùi khét dầu trong grouphead. Hạt rang mộc ROAR khô bề mặt, giữ vệ sinh máy và tiết kiệm hàng triệu đồng bảo trì mỗi năm.',
        headingEn: 'Why butter-coated beans ruin commercial espresso grinders',
        bodyEn: 'Oily or margarine-coated beans clog burrs and leave rancid residue in groupheads. Dry ROAR pure roasts keep grinders clean and consistent.',
      },
      {
        headingVi: '3 công thức phối trộn chủ lực theo tệp khách của quán',
        bodyVi: 'Quán take-away & văn phòng chuộng 70% Robusta Honey + 30% Arabica (crema cực dày, hợp cà phê sữa/bạc xỉu). Quán Specialty/Latte chọn 70–100% Arabica Cầu Đất CBU thơm hoa quả, hậu ngọt caramel.',
        headingEn: '3 flagship espresso blends matched to café demographics',
        bodyEn: '70/30 Robusta-Arabica powers bold iced milk menus; 70–100% Cau Dat Washed Arabica shines in lattes and americanos.',
      },
      {
        headingVi: 'Đồng bộ kiểm soát Cost ly & vận hành quán miễn phí từ ROAR',
        bodyVi: 'Đối tác lấy hạt sỉ được dùng trọn bộ phần mềm miễn phí: Chấm điểm mặt bằng, tính giá app Grab/Shopee, chọn máy pha & sổ Dial-In Espresso hàng ngày.',
        headingEn: 'Free café operating toolkit included for wholesale partners',
        bodyEn: 'Wholesale accounts unlock ROAR site scorecards, delivery pricing calculators, machine selectors, and daily dial-in logs.',
      },
    ],
    comparisonRows: [
      { criteriaVi: 'Bề mặt hạt & lưỡi dao máy xay', roarVi: 'Rang mộc khô sạch, không bám dầu bơ', marketVi: 'Bóng dầu/tẩm bơ gây kẹt phễu & nghẹt dao' },
      { criteriaVi: 'Độ ổn định giữa các lô giao', roarVi: 'Lưu hồ sơ nhiệt RoR & kiểm ẩm ≤12.5%', marketVi: 'Lô đậm lô nhạt khiến quán liên tục chỉnh xay' },
      { criteriaVi: 'Chính sách giá sỉ & VAT', roarVi: 'Công khai 5 bậc từ 1kg đến ≥100kg, có VAT', marketVi: 'Giá biến động thiếu minh bạch chứng từ' },
    ],
    relatedTools: [
      { path: '/mau-thu-quan-cafe', labelVi: 'Đăng Ký Bộ Mẫu Thử Quán 3×200g', labelEn: 'Request 3×200g Sample Kit', descVi: 'Test trực tiếp trên máy pha quán trước khi chốt sỉ' },
      { path: '/chon-may-pha-ca-phe', labelVi: 'Tư Vấn Chọn Máy Pha & Máy Xay', labelEn: 'Espresso Gear Recommender', descVi: 'Tối ưu ngân sách theo sản lượng ly/ngày' },
      { path: '/cham-diem-mat-bang-quan', labelVi: 'Chấm Điểm Mặt Bằng Mở Quán', labelEn: 'Café Site Scorecard', descVi: 'Tính số ly tối thiểu trả tiền thuê mặt bằng' },
    ],
    faqs: [
      {
        qVi: 'Lấy sỉ cà phê hạt pha máy ROAR từ bao nhiêu kg được tính giá ưu đãi?',
        aVi: 'ROAR áp dụng bảng giá 5 bậc minh bạch ngay từ nấc 5kg, 15kg, 50kg và ≥100kg/tháng. Quán mới mở có thể đặt Bộ Mẫu Thử 3×200g để test trực tiếp trên máy trước.',
        qEn: 'What is the minimum volume for wholesale espresso bean tiers?',
        aEn: 'Transparent 5-tier pricing starts at 5kg, 15kg, 50kg, and 100kg+, with 3×200g sample kits available to dial in first.',
      },
      {
        qVi: 'Xưởng có nhận rang phối trộn theo gu riêng (OEM / Custom Blend) cho quán không?',
        aVi: 'Có. Với sản lượng từ 20kg/tháng trở lên, Head Roaster ROAR sẽ chốt tỷ lệ Robusta/Arabica/Culi và hồ sơ nhiệt riêng khóa độc quyền cho quán.',
        qEn: 'Can ROAR roast a custom house blend exclusively for our café?',
        aEn: 'Yes—from 20kg/month upward, our Head Roaster locks your bespoke origin ratio and roast curve.',
      },
      {
        qVi: 'Hạt mới rang xong mấy ngày thì pha Espresso ngon nhất?',
        aVi: 'Hạt Espresso ngon nhất sau khi degas (xả khí) từ ngày thứ 5 đến ngày thứ 35 kể từ ngày rang. ROAR luôn in rõ ngày rang và mã QR truy xuất mẻ trên từng túi.',
        qEn: 'When is peak espresso window after roasting?',
        aEn: 'Espresso peaks between days 5 and 35 post-roast; every ROAR bag stamps the exact roast date and QR batch trace.',
      },
    ],
  },
  {
    slug: 'ca-phe-robusta-honey-tay-nguyen',
    directPath: '/ca-phe-robusta-honey-tay-nguyen',
    keywordTagVi: 'Cà phê Robusta Honey Tây Nguyên',
    keywordTagEn: 'Central Highlands Honey Robusta',
    titleVi: 'Cà Phê Robusta Honey Tây Nguyên S18 — Ngọt Hậu, Đậm Vị | ROAR',
    titleEn: 'Central Highlands Fine Robusta Honey S18 | ROAR COFFEE®',
    metaDescVi: 'Cà phê Robusta Honey hái chín >95% tại Buôn Ma Thuột & Đắk Nông, phơi giàn giữ lớp mật nhầy tự nhiên, body dày, hậu ngọt mật ong không đắng gắt.',
    metaDescEn: 'Ripe-harvested >95% Dak Lak Fine Robusta Honey dried on raised beds for syrupy body, dark chocolate richness, and lingering honey sweetness.',
    heroHeadingVi: 'Robusta Honey Tây Nguyên S18 — Cuộc Cách Mạng Về Độ Ngọt Của Robusta Việt',
    heroHeadingEn: 'Highland Robusta Honey S18 — Syrupy Body Meets Natural Sweetness',
    heroSubVi: 'Thu hái chọn lọc trái chín đỏ trên 95%, xát vỏ giữ nguyên lớp chất nhầy giàu đường tự nhiên và phơi giàn 14–18 ngày dưới nắng cao nguyên Đắk Lắk.',
    heroSubEn: 'Hand-picked >95% ripe cherries pulped with sweet mucilage intact and slow-dried on raised beds across Dak Lak.',
    promoCode: 'ROARCOMBO10',
    promoLabelVi: 'Ưu đãi 10% trải nghiệm Robusta Honey mẻ mới',
    promoLabelEn: '10% Off Fresh-Crop Honey Robusta',
    categoryFilter: ['roasted_beans', 'roasted', 'green_coffee'],
    keywordRegex: 'honey|robusta|s18|đậm',
    defaultGrindVi: 'Tùy chọn Nguyên hạt / Phin / Espresso',
    brewSpecHighlight: [
      { labelVi: 'Độ cao vùng trồng', labelEn: 'Elevation', value: '650 – 850m' },
      { labelVi: 'Tỷ lệ chín cây', labelEn: 'Ripe Cherry Rate', value: '≥ 95% Chín đỏ' },
      { labelVi: 'Nốt hương chủ đạo', labelEn: 'Tasting Notes', value: 'Mật ong · Cacao · Hạt dẻ' },
    ],
    guidePoints: [
      {
        headingVi: 'Sơ chế Honey khác gì Robusta chế biến khô (Natural) thông thường?',
        bodyVi: 'Thay vì phơi nguyên trái lẫn hạt xanh, Robusta Honey chỉ chọn trái chín mọng, xát bỏ vỏ ngoài và giữ nguyên lớp màng nhầy ngọt bám quanh hạt thóc. Đường tự nhiên thẩm thấu vào nhân giúp vị cà phê êm mượt, giảm hẳn vị gắt.',
        headingEn: 'How Honey processing transforms Robusta flavor',
        bodyEn: 'Retaining ripe fruit mucilage during raised-bed drying infuses natural sweetness into the bean, rounding out harsh bitterness.',
      },
      {
        headingVi: 'Pha phương pháp nào khai thác ngon nhất Robusta Honey?',
        bodyVi: 'Robusta Honey tỏa sáng rực rỡ nhất ở Phin Việt Nam (đen đá không đường hoặc ít sữa đặc), Espresso tạo lớp crema nâu hổ phách siêu dày và Cold Brew ủ lạnh 14 giờ ngọt sâu như sô-cô-la.',
        headingEn: 'Best brew methods for Honey Robusta',
        bodyEn: 'Excels in traditional Vietnamese Phin, thick-crema Espresso, and 14-hour sweet chocolatey Cold Brew.',
      },
      {
        headingVi: 'Có sẵn cả Hạt Rang S18 và Nhân Xanh B2B chuẩn COA',
        bodyVi: 'ROAR cung cấp song song dòng rang mộc đóng gói 250g/500g/1kg cho người uống & quán, cùng dòng nhân xanh RO-S18-HON đóng bao GrainPro cho nhà rang xay và xuất khẩu.',
        headingEn: 'Available in Roasted S18 and Export Green Lots',
        bodyEn: 'Available both as fresh-roasted retail/café packs and COA-certified green coffee lots for roasters.',
      },
    ],
    comparisonRows: [
      { criteriaVi: 'Tỷ lệ trái chín thu hái', roarVi: '≥ 95% chín đỏ, nổi loại hạt lép', marketVi: 'Hái tuốt cành lẫn nhiều trái xanh non' },
      { criteriaVi: 'Phương pháp phơi', roarVi: 'Phơi giàn nâng cao sạch đất cát', marketVi: 'Phơi sân xi măng dễ lẫn tạp mùi' },
      { criteriaVi: 'Hậu vị khi uống đen', roarVi: 'Ngọt mật ong, cacao béo dịu', marketVi: 'Đắng gắt, chát đầu lưỡi' },
    ],
    relatedTools: [
      { path: '/ban-do-mua-vu-ca-phe', labelVi: 'Bản Đồ Mùa Vụ 6 Vùng Cà Phê', labelEn: 'Vietnam Harvest Terroir Map', descVi: 'Xem thổ nhưỡng & lịch thu hoạch Tây Nguyên' },
      { path: '/so-sanh-ca-phe', labelVi: 'So Sánh Radar 5 Trục Hương Vị', labelEn: '5-Axis Coffee Sensory Radar', descVi: 'Đặt Robusta Honey cạnh Arabica Cầu Đất' },
      { path: '/truy-xuat-me-rang', labelVi: 'Truy Xuất Đường Cong Nhiệt Lô Rang', labelEn: 'Roast Batch Traceability', descVi: 'Kiểm tra ngày rang & hồ sơ RoR từng mẻ' },
    ],
    faqs: [
      {
        qVi: 'Cà phê Robusta Honey có tẩm mật ong thật vào khi rang không?',
        aVi: 'Hoàn toàn KHÔNG. Tên gọi "Honey" (chế biến mật ong) chỉ lớp màng nhầy màu vàng óng dính như mật của chính trái cà phê chín khi phơi khô, 100% tự nhiên và rang mộc hoàn toàn.',
        qEn: 'Is actual bee honey added to Honey Robusta?',
        aEn: 'No—the name comes strictly from the golden, honey-like fruit mucilage left on the bean during natural drying.',
      },
      {
        qVi: 'Robusta Honey có bị quá nhiều caffeine gây say cà phê không?',
        aVi: 'Vì làm từ hạt chín đỏ hoàn toàn không độn tạp chất hay hạt lỗi mốc, cảm giác tỉnh táo từ Fine Robusta Honey rất sạch và bền bỉ; nếu bạn nhạy caffeine có thể pha liều 15–18g hoặc chọn phối Arabica.',
        qEn: 'Is Fine Robusta Honey harsh on caffeine sensitivity?',
        aEn: 'Ripe defect-free beans yield clean, steady energy without jittery crash; adjust dose to 15–18g if caffeine-sensitive.',
      },
    ],
  },
  {
    slug: 'ca-phe-arabica-cau-dat',
    directPath: '/ca-phe-arabica-cau-dat',
    keywordTagVi: 'Cà phê Arabica Cầu Đất nguyên chất',
    keywordTagEn: 'Cau Dat 1,500m Highland Arabica',
    titleVi: 'Cà Phê Arabica Cầu Đất 1.500m — Thơm Thanh, Chua Dịu | ROAR',
    titleEn: 'Cau Dat 1,500m Specialty Arabica Coffee | ROAR COFFEE®',
    metaDescVi: 'Arabica Bourbon & Catimor Cầu Đất Đà Lạt độ cao 1.500m chế biến ướt CBU rang mộc Light–Medium: hương hoa trắng, cam chanh, hậu ngọt caramel tinh tế.',
    metaDescEn: 'Washed Cau Dat Da Lat Arabica grown at 1,500m elevation—bright citrus, floral aroma, and sweet caramel finish for Pour-Over, Drip Bag & Latte.',
    heroHeadingVi: 'Arabica Cầu Đất 1.500m — Hương Hoa Cao Nguyên, Hậu Ngọt Tinh Tế',
    heroHeadingEn: 'Cau Dat 1,500m Highland Arabica — Floral Aroma & Clean Acidity',
    heroSubVi: 'Khí hậu sương mù quanh năm ở độ cao 1.500m Đà Lạt giúp trái cà phê chín chậm, tích lũy axit hữu cơ thanh tao và hương trái cây sáng mượt khó trộn lẫn.',
    heroSubEn: 'Cool misty 1,500m Da Lat microclimates slow cherry maturation, building complex floral aromatics and bright stone-fruit sweetness.',
    promoCode: 'ROARCOMBO10',
    promoLabelVi: 'Giảm 10% khi chọn Arabica Cầu Đất & Phin Giấy Vị Thanh',
    promoLabelEn: '10% Off Cau Dat Arabica & Drip Bags',
    categoryFilter: ['roasted', 'roasted_beans', 'drip_bag'],
    keywordRegex: 'arabica|vị thanh|signature|cbu|espresso gold',
    defaultGrindVi: 'Tùy chọn Nguyên hạt / Pour-Over V60 / Espresso / Phin Giấy',
    brewSpecHighlight: [
      { labelVi: 'Độ cao vùng trồng', labelEn: 'Elevation', value: '1.450 – 1.600m' },
      { labelVi: 'Sơ chế chuẩn mực', labelEn: 'Processing', value: 'Full Washed (CBU)' },
      { labelVi: 'Nốt hương đặc trưng', labelEn: 'Tasting Notes', value: 'Hoa trắng · Cam · Caramel' },
    ],
    guidePoints: [
      {
        headingVi: 'Vị chua thanh của Arabica khác hoàn toàn vị chua hỏng',
        bodyVi: 'Arabica Cầu Đất chế biến ướt mang độ chua sáng mượt như cam vàng và táo xanh, chuyển nhanh sang hậu ngọt caramel sạch miệng — rất hợp uống Americano đá, V60 Pour-Over hoặc Latte ít ngọt.',
        headingEn: 'Understanding bright fruit acidity vs sour under-extraction',
        bodyEn: 'Washed Cau Dat Arabica expresses crisp citrus and green-apple brightness resolving into clean caramel sweetness.',
      },
      {
        headingVi: 'Hàm lượng Caffeine thấp hơn 45% — Uống chiều vẫn ngủ ngon',
        bodyVi: 'Với lượng caffeine chỉ ~1.1–1.4% (bằng gần một nửa Robusta), Arabica Cầu Đất là lựa chọn số 1 cho dân văn phòng, phái nữ và người muốn thưởng thức ly thứ 2 trong ngày mà không mất ngủ.',
        headingEn: '45% lower caffeine for relaxed afternoon rituals',
        bodyEn: 'Naturally lighter in caffeine (~1.2%), ideal for afternoon Americanos, V60 sessions, and sleep-conscious drinkers.',
      },
      {
        headingVi: 'Gợi ý thông số pha V60 & Cold Brew cho Arabica Cầu Đất',
        bodyVi: 'Dùng tỷ lệ 1:15 (15g cà phê : 225ml nước 91°C), chia 3 lần rót trong 2 phút 30 giây để mở tối đa tầng hương hoa và vị ngọt trà đào.',
        headingEn: 'Dial-in V60 recipe for maximum florals',
        bodyEn: 'Brew 15g coffee to 225ml water at 91°C across three pours over 2:30 for tea-like clarity.',
      },
    ],
    comparisonRows: [
      { criteriaVi: 'Nguồn gốc lô hạt', roarVi: '100% Cầu Đất (Đà Lạt) sàng S18 chuẩn vụ', marketVi: 'Thường pha trộn Arabica vùng thấp kém thơm' },
      { criteriaVi: 'Mức rang bảo toàn hương', roarVi: 'Rang mộc Light–Medium kiểm soát DTR 15–18%', marketVi: 'Rang cháy đen làm mất sạch hương hoa quả' },
      { criteriaVi: 'Lựa chọn tiện lợi', roarVi: 'Có cả Hạt rang, Xay V60 & Phin Giấy 10/30 gói', marketVi: 'Ít lựa chọn độ xay theo dụng cụ' },
    ],
    relatedTools: [
      { path: '/can-pha-che-bluetooth', labelVi: 'Cân Pha Chế Bluetooth & Tốc Độ Rót V60', labelEn: 'Bluetooth V60 Flow-Rate Scale', descVi: 'Theo dõi biểu đồ rót chuẩn Barista tại nhà' },
      { path: '/lich-caffeine', labelVi: 'Tính Giờ Cắt Caffeine Ngủ Ngon', labelEn: 'Caffeine Sleep Cutoff Planner', descVi: 'Canh thời điểm uống Arabica không mất ngủ' },
      { path: '/cam-nang-pha-che', labelVi: '50 Bài Cẩm Nang Pha Chế Chuyên Sâu', labelEn: '50-Chapter Brewing Handbook', descVi: 'Công thức V60, Kalita, Cold Brew chi tiết' },
    ],
    faqs: [
      {
        qVi: 'Arabica Cầu Đất có hợp pha Phin truyền thống không?',
        aVi: 'Có thể pha phin nếu bạn thích gu nhẹ nhàng, thơm sâu và ít đắng. Nếu muốn ly phin đậm hơn nhưng vẫn thơm hương hoa Arabica, hãy chọn dòng phối trộn ROAR Espresso Gold hoặc Signature.',
        qEn: 'Can Cau Dat Arabica be brewed in a Vietnamese Phin?',
        aEn: 'Yes for a fragrant, tea-like Phin cup, or try ROAR Espresso Gold for balanced richness with floral aromatics.',
      },
      {
        qVi: 'Làm sao bảo quản hạt Arabica để giữ hương hoa lâu nhất?',
        aVi: 'Giữ hạt trong túi zip van 1 chiều nguyên bản của ROAR, bóp nhẹ đẩy không khí thừa ra sau mỗi lần mở, tránh nắng trực tiếp và KHÔNG bỏ vào tủ lạnh.',
        qEn: 'How should I store Cau Dat Arabica beans?',
        aEn: 'Keep in the original ROAR one-way valve zip pouch away from sunlight and heat—never refrigerate roasted beans.',
      },
    ],
  },
  {
    slug: 'ca-phe-giam-can-eat-clean',
    directPath: '/ca-phe-giam-can-eat-clean',
    keywordTagVi: 'Cà phê giảm cân không đường Eat-Clean',
    keywordTagEn: 'Eat-Clean & Keto Zero-Sugar Coffee',
    titleVi: 'Cà Phê Đen Giảm Cân Eat-Clean & Keto (0g Đường, 2 Kcal) | ROAR',
    titleEn: 'Eat-Clean & Keto Zero-Sugar Pure Coffee (2 Kcal) | ROAR COFFEE®',
    metaDescVi: 'Cà phê rang mộc 100% không tẩm bơ đường (chỉ 2 kcal/ly) chuẩn Eat-Clean, Keto & nhịn ăn gián đoạn IF 16/8. Kèm công cụ tính Calo & Combo Hạt Dinh Dưỡng.',
    metaDescEn: '100% additive-free pure roast coffee (2 kcal, 0g sugar) ideal for Eat-Clean, Keto, and Intermittent Fasting—paired with raw highland nuts.',
    heroHeadingVi: 'Cà Phê Rang Mộc Chuẩn Eat-Clean & Keto — Chỉ 2 Kcal, 0g Đường, Không Bơ Tẩm',
    heroHeadingEn: 'Eat-Clean & Keto Pure Coffee — 2 Kcal, 0g Sugar, Zero Hidden Fats',
    heroSubVi: 'Khác với cà phê tẩm bơ thực vật và caramel ẩn calo rỗng, cà phê rang mộc 100% giữ trọn hoạt chất Chlorogenic Acid tự nhiên giúp tỉnh táo, bền sức tập luyện mà không phá vỡ trạng thái nhịn ăn IF 16/8.',
    heroSubEn: 'Free from hidden margarine fats and caramel syrups—pure roasted beans fuel workouts and intermittent fasting cleanly.',
    promoCode: 'ROARCALO30',
    promoLabelVi: 'Nhập mã ROARCALO30 giảm ngay 30.000₫ đơn Eat-Clean',
    promoLabelEn: 'Use ROARCALO30 for 30,000 VND Off Eat-Clean Orders',
    categoryFilter: ['drip_bag', 'roasted', 'nuts_snacks_cacao'],
    keywordRegex: 'arabica|vị thanh|phin giấy|macca|điều|hạnh nhân|cacao|signature',
    defaultGrindVi: 'Phin Giấy Tiện Lợi 0g Đường / Xay Cold Brew / Americano',
    brewSpecHighlight: [
      { labelVi: 'Năng lượng / ly đen', labelEn: 'Calories / Black Cup', value: '2 – 5 kcal' },
      { labelVi: 'Đường & chất béo tẩm', labelEn: 'Added Sugar / Butter', value: '0g (100% Mộc)' },
      { labelVi: 'Chuẩn chế độ ăn', labelEn: 'Diet Compatibility', value: 'IF 16/8 · Keto · Eat-Clean' },
    ],
    guidePoints: [
      {
        headingVi: 'Cảnh giác "calo ẩn" trong cà phê tẩm bơ & cà phê hòa tan 3-in-1',
        bodyVi: 'Một gói 3-in-1 hoặc ly cà phê sữa đặc chứa 140–280 kcal và tới 4–6 viên đường trắng. Chuyển sang Americano hoặc Phin Giấy rang mộc ROAR giúp bạn cắt ngay 4.000–6.000 kcal rỗng mỗi tháng!',
        headingEn: 'Watch out for hidden calories in 3-in-1 mixes & sweetened cups',
        bodyEn: 'Switching from daily sweetened milk coffee to pure black ROAR Drip Bags saves 4,000–6,000 empty calories every month.',
      },
      {
        headingVi: 'Thời điểm vàng uống cà phê đen hỗ trợ đốt mỡ trước tập (Pre-Workout)',
        bodyVi: 'Uống 1 ly cà phê đen rang mộc (120–160mg caffeine) trước buổi tập Cardio hoặc Gym 30–40 phút giúp tăng sự tập trung, cải thiện sức bền và huy động năng lượng hiệu quả.',
        headingEn: 'Best timing for pre-workout black coffee',
        bodyEn: 'Drink one pure black cup 30–40 minutes before training for clean alertness without artificial pre-workout sweeteners.',
      },
      {
        headingVi: 'Bữa sáng Keto hoàn hảo: Phin Giấy ROAR + 25g Hạt Macca / Điều Tây Nguyên',
        bodyVi: 'Kết hợp 1 gói Phin Giấy Vị Thanh (2 kcal) cùng 25g hạt Macca hoặc Điều rang mộc không dầu giúp no lâu 4 tiếng, giàu chất béo tốt Omega-7/9 và ổn định đường huyết.',
        headingEn: 'Complete Keto breakfast: Drip Bag + 25g Highland Macadamia',
        bodyEn: 'Pair a zero-sugar ROAR Drip Bag with dry-roasted highland nuts for steady blood sugar and four hours of clean focus.',
      },
    ],
    comparisonRows: [
      { criteriaVi: 'Tổng Kcal mỗi ly', roarVi: '2–5 kcal (0g đường, 0g bơ tẩm)', marketVi: '160–320 kcal (sữa đặc, kem, syrup)' },
      { criteriaVi: 'Phù hợp Nhịn ăn IF 16/8', roarVi: '100% an toàn, không phá vỡ Fast', marketVi: 'Phá vỡ trạng thái nhịn ăn ngay lập tức' },
      { criteriaVi: 'Tiện lợi mang đi tập / đi làm', roarVi: 'Phin Giấy xé rót 2 phút có ly cà phê thật', marketVi: 'Phải mua ngoài khó kiểm soát thành phần' },
    ],
    relatedTools: [
      { path: '/tinh-calo-ly-ca-phe', labelVi: 'Tính Calo & Đường Ly Cà Phê + Mã 30K', labelEn: 'Coffee Calorie Builder + 30K', descVi: 'So sánh ly đang uống và đổi Eat-Clean 1 chạm' },
      { path: '/ghep-cap-ca-phe-hat', labelVi: 'Ghép Cặp Cà Phê × Hạt Dinh Dưỡng (-10%)', labelEn: 'Coffee × Nuts Pairing (-10%)', descVi: 'Tạo combo Eat-Clean chuẩn Macro' },
      { path: '/so-sanh-chi-phi-1-ly', labelVi: 'Tính Tiền Tiết Kiệm Khi Tự Pha Mỗi Năm', labelEn: 'Annual Coffee Savings Calculator', descVi: 'Xem 1 năm tiết kiệm được bao nhiêu triệu' },
    ],
    faqs: [
      {
        qVi: 'Uống cà phê đen rang mộc ROAR có làm phá vỡ nhịn ăn gián đoạn IF 16/8 không?',
        aVi: 'Không. Cà phê đen rang mộc nguyên chất không đường, không sữa, không bơ tẩm chỉ chứa ~2 kcal nên hoàn toàn an toàn trong khung giờ nhịn ăn 16 tiếng.',
        qEn: 'Does black ROAR coffee break an Intermittent Fasting window?',
        aEn: 'No—additive-free black roasted coffee contains roughly 2 kcal and zero sugar, keeping your fast intact.',
      },
      {
        qVi: 'Người hay bị cồn ruột có uống cà phê đen Eat-Clean được không?',
        aVi: 'Bạn nên chọn dòng Arabica Cầu Đất hoặc Phin Giấy Vị Thanh (hàm lượng caffeine nhẹ và ít đắng gắt), uống sau khi uống 1 ly nước lọc ấm hoặc ăn kèm vài hạt Macca/Điều.',
        qEn: 'What if black coffee upsets my stomach?',
        aEn: 'Choose smoother Cau Dat Arabica or Drip Bag Vị Thanh, hydrate with warm water first, or pair with a few roasted macadamias.',
      },
    ],
  },
  {
    slug: 'ca-phe-van-phong-tiet-kiem',
    directPath: '/ca-phe-van-phong-tiet-kiem',
    keywordTagVi: 'Cà phê văn phòng ngon tiết kiệm',
    keywordTagEn: 'Office Pantry & Team Coffee Solutions',
    titleVi: 'Cà Phê Văn Phòng Rang Mộc Chỉ Từ 4.900₫/Ly — Phin Giấy & Hạt | ROAR',
    titleEn: 'Office Coffee From 4,900 VND/Cup — Drip Bags & Beans | ROAR',
    metaDescVi: 'Giải pháp cà phê sạch cho văn phòng 5–200 nhân sự: Phin giấy túi 30 gói tiện lợi & hạt rang máy tự động chỉ 4.900₫/ly, có hóa đơn VAT & chia bill VietQR.',
    metaDescEn: 'Pure-roasted office coffee from 4,900 VND/cup across 30-pack Drip Bags and whole beans—VAT invoices, free shipping & automated team bill splitting.',
    heroHeadingVi: 'Cà Phê Văn Phòng Nguyên Chất Chỉ Từ ~4.900₫/Ly — Cả Team Tỉnh Táo, Tiết Kiệm 80%',
    heroHeadingEn: 'Pure-Roasted Office Coffee From ~4,900 VND/Cup — Save 80% vs Delivery',
    heroSubVi: 'Thay vì mỗi sáng tốn 45.000₫ gọi ship ngoài nhiều đá ít cà phê, cả phòng thưởng thức Phin Giấy ROAR 2 phút hoặc máy pha hạt rang mộc chuẩn vị với chi phí chỉ bằng 1/8.',
    heroSubEn: 'Replace expensive 45K delivery drinks with 2-minute ROAR Drip Bags or fresh-ground office espresso at one-eighth the cost.',
    promoCode: 'ROARCOMBO15',
    promoLabelVi: 'Giảm 15% + Freeship 0₫ cho Đơn Nhóm & Văn Phòng',
    promoLabelEn: '15% Off + Free Shipping for Office Teams',
    categoryFilter: ['drip_bag', 'roasted_beans', 'instant'],
    keywordRegex: 'phin giấy|30 phin|s18|espresso|3 in 1|gold',
    defaultGrindVi: 'Phin Giấy xé rót 2 phút / Nguyên hạt máy pha tự động',
    brewSpecHighlight: [
      { labelVi: 'Chi phí thực tế / ly', labelEn: 'Cost Per Cup', value: '4.900 – 8.500₫' },
      { labelVi: 'Thời gian pha tại bàn', labelEn: 'Desk Brew Time', value: '90 – 120 giây' },
      { labelVi: 'Chứng từ doanh nghiệp', labelEn: 'Corporate Billing', value: 'Hóa đơn VAT đầy đủ' },
    ],
    guidePoints: [
      {
        headingVi: 'Phòng không có máy pha: Chọn Túi Zip 30 Phin Giấy ROAR',
        bodyVi: 'Chỉ cần bình nước nóng văn phòng và ly cá nhân. Mỗi phin bọc kín giữ hương 12 tháng, pha xong bỏ gọn không cần rửa phin nhôm, có đủ 3 gu Đậm Vị – Gu Việt – Vị Thanh chiều lòng cả phòng.',
        headingEn: 'No office machine? Choose 30-Pack Drip Bag Pouches',
        bodyEn: 'Only hot water and a mug needed—individually sealed drip bags brew real ground coffee in 2 minutes with zero cleanup.',
      },
      {
        headingVi: 'Công ty có máy pha tự động (15–100 nhân sự): Tài trợ hạt & xuất VAT',
        bodyVi: 'Đặt định kỳ từ 5–15kg hạt rang mộc khô sạch giúp máy tự động văn phòng không bị tắc cối xay, nhận giá sỉ bậc kg và xuất hóa đơn VAT hợp lệ cho phòng HCNS.',
        headingEn: 'Automatic office machines: dry whole beans + VAT invoicing',
        bodyEn: 'Dry non-oily whole beans protect bean-to-cup office machines with tiered volume pricing and full VAT invoices.',
      },
      {
        headingVi: 'Dùng công cụ Chia Quỹ Cà Phê Nhóm + VietQR tự động',
        bodyVi: 'Nếu đồng nghiệp tự góp quỹ uống chung, dùng ngay công cụ Chia Bill Văn Phòng của ROAR để tính số kg/tháng và sinh mã VietQR chia tiền công bằng theo từng người.',
        headingEn: 'Automated team pool bill splitting with VietQR',
        bodyEn: 'Split shared office bean orders fairly by daily cup count and send individual VietQR codes to Zalo in one click.',
      },
    ],
    comparisonRows: [
      { criteriaVi: 'Chi phí mỗi nhân sự / tháng (22 ngày)', roarVi: '~110.000₫ – 180.000₫', marketVi: '880.000₫ – 1.200.000₫ (mua ship ngoài)' },
      { criteriaVi: 'Độ chủ động & vệ sinh', roarVi: 'Pha ngay tại bàn 2 phút, sạch 100%', marketVi: 'Chờ ship 30–45 phút, đá tan loãng vị' },
      { criteriaVi: 'Hỗ trợ kế toán công ty', roarVi: 'Xuất hóa đơn VAT & giao định kỳ hàng tháng', marketVi: 'Khó lấy hóa đơn lẻ từng ly' },
    ],
    relatedTools: [
      { path: '/chia-bill-van-phong', labelVi: 'Chia Quỹ Cà Phê Văn Phòng + VietQR', labelEn: 'Office Coffee Pool Splitter', descVi: 'Tự tính kg hạt/tháng và chia tiền từng người' },
      { path: '/ca-phe-van-phong-su-kien', labelVi: 'Dự Toán Pantry Công Ty & Coffee Break', labelEn: 'Corporate Pantry Estimator', descVi: 'Xuất báo giá PDF chuẩn hóa đơn VAT cho HCNS' },
      { path: '/so-sanh-chi-phi-1-ly', labelVi: 'So Sánh Tiền Cà Phê 1 Năm: Quán vs Tự Pha', labelEn: 'Annual Savings Calculator', descVi: 'Tính ngay khoản tiết kiệm của cả team' },
    ],
    faqs: [
      {
        qVi: 'Công ty mua lẻ vài túi Phin Giấy hoặc 5kg hạt có xuất hóa đơn VAT không?',
        aVi: 'Có. ROAR COFFEE® hỗ trợ xuất hóa đơn điện tử VAT đầy đủ cho mọi đơn hàng văn phòng và doanh nghiệp theo thông tin mã số thuế bạn cung cấp khi thanh toán.',
        qEn: 'Do office orders qualify for electronic VAT invoices?',
        aEn: 'Yes—we issue compliant Vietnamese e-VAT invoices for all corporate and office orders.',
      },
      {
        qVi: 'Văn phòng 20 người cần đặt khoảng bao nhiêu kg cà phê mỗi tháng?',
        aVi: 'Trung bình mỗi người uống 1 ly/ngày (15g) trong 22 ngày làm việc, team 20 người dùng khoảng 6–7kg hạt (hoặc 14–15 túi zip 30 Phin Giấy) mỗi tháng.',
        qEn: 'How much coffee does a 20-person office need monthly?',
        aEn: 'At 1 cup per workday (15g × 22 days), a 20-person team uses roughly 6–7kg of whole beans or 14–15 pouches of 30 Drip Bags monthly.',
      },
    ],
  },
  {
    slug: 'mua-ca-phe-sach-tphcm',
    directPath: '/mua-ca-phe-sach-tphcm',
    keywordTagVi: 'Mua cà phê sạch rang mộc TP.HCM',
    keywordTagEn: 'Buy Pure Roasted Coffee in Ho Chi Minh City',
    titleVi: 'Mua Cà Phê Sạch Rang Mộc TP.HCM — Giao Nhanh Trong Ngày | ROAR',
    titleEn: 'Buy 100% Pure-Roasted Coffee in Ho Chi Minh City | ROAR COFFEE®',
    metaDescVi: 'Địa chỉ mua cà phê rang mộc nguyên chất tại TP.HCM giao nhanh 2–4 giờ nội thành, rang mới mỗi tuần từ hạt Đắk Lắk & Cầu Đất, Freeship đơn từ 500K.',
    metaDescEn: 'Order fresh-roasted 100% pure highland coffee in Ho Chi Minh City with fast same-day delivery, custom grind, and free shipping from 500K VND.',
    heroHeadingVi: 'Mua Cà Phê Sạch Rang Mộc Tại TP.HCM — Rang Mới Trong Tuần, Giao Nhanh Nội Thành',
    heroHeadingEn: 'Fresh Pure-Roasted Coffee in Ho Chi Minh City — Fast Same-Day Delivery',
    heroSubVi: 'Khách hàng tại Quận 1, 3, 7, Bình Thạnh, Thủ Đức, Tân Bình, Phú Nhuận… nhận hạt rang mộc mới hạ mẻ chỉ sau 2–4 giờ đặt hàng, có sẵn mã QR truy xuất mẻ rang và đổi gu 7 ngày.',
    heroSubEn: 'Same-day urban delivery across District 1, 3, 7, Binh Thanh, and Thu Duc straight from our freshly roasted weekly batches.',
    promoCode: 'ROARSACH30',
    promoLabelVi: 'Nhập mã ROARSACH30 giảm ngay 30.000₫ giao nhanh TP.HCM',
    promoLabelEn: 'Use ROARSACH30 for 30,000 VND Off HCMC Delivery',
    categoryFilter: ['roasted', 'roasted_beans', 'drip_bag'],
    keywordRegex: 'robusta|arabica|espresso|phin|signature',
    defaultGrindVi: 'Xay tươi ngay trước khi shipper lấy hàng tại TP.HCM',
    brewSpecHighlight: [
      { labelVi: 'Giao nhanh TP.HCM', labelEn: 'HCMC Same-Day', value: '2 – 4 giờ' },
      { labelVi: 'Freeship toàn quốc', labelEn: 'Free Shipping', value: 'Đơn từ 500K' },
      { labelVi: 'Đổi trả linh hoạt', labelEn: 'Taste Guarantee', value: 'Đổi gu 7 ngày' },
    ],
    guidePoints: [
      {
        headingVi: 'Xay theo đơn đặt — Không trữ sẵn bột xay cũ mất mùi',
        bodyVi: 'Mọi đơn đặt cà phê xay Phin, Espresso hay Pour-Over tại TP.HCM đều được đóng gói từ hạt mới rang trong tuần, đảm bảo mở nắp túi là tỏa hương thơm ngát khắp gian bếp hay văn phòng.',
        headingEn: 'Ground to order right before HCMC dispatch',
        bodyEn: 'We mill fresh weekly batches to your exact brew method right before dispatch so aroma peaks in your cup.',
      },
      {
        headingVi: 'Hỗ trợ thử nếm Cupping & tư vấn trực tiếp cho chủ quán Sài Gòn',
        bodyVi: 'Chủ quán cà phê, nhà hàng, văn phòng tại TP.HCM có thể đặt lịch thử nếm hoặc yêu cầu giao Bộ Mẫu Thử 3×200g trong ngày để test thẳng trên máy pha.',
        headingEn: 'Direct cupping & same-day café sample kits in Saigon',
        bodyEn: 'Ho Chi Minh City cafés and offices can book guided cupping sessions or request same-day 3×200g roast sample kits.',
      },
      {
        headingVi: 'Thanh toán linh hoạt VietQR, COD, Ví ROAR & xuất VAT ngay',
        bodyVi: 'Hỗ trợ kiểm tra bao bì và ngày rang trước khi nhận hàng (COD), quét VietQR 0 phí hoặc thanh toán đơn doanh nghiệp xuất hóa đơn điện tử trong ngày.',
        headingEn: 'Flexible VietQR, COD & same-day VAT billing',
        bodyEn: 'Inspect roast date labels upon delivery with COD, instant zero-fee VietQR, or corporate VAT invoicing.',
      },
    ],
    comparisonRows: [
      { criteriaVi: 'Thời gian nhận hàng tại TP.HCM', roarVi: 'Giao hỏa tốc 2–4h hoặc giao chuẩn 24h', marketVi: 'Chờ 3–5 ngày từ kho xa, hạt dễ cũ' },
      { criteriaVi: 'Minh bạch ngày rang', roarVi: 'In rõ ngày rang & QR truy xuất mẻ', marketVi: 'Chỉ ghi HSD 1–2 năm, không rõ ngày rang' },
      { criteriaVi: 'Bảo đảm hợp khẩu vị', roarVi: 'Hỗ trợ đổi gu miễn phí trong 7 ngày', marketVi: 'Không hỗ trợ đổi khi không hợp vị' },
    ],
    relatedTools: [
      { path: '/he-thong-cua-hang', labelVi: 'Xem Showroom & Xưởng Rang ROAR', labelEn: 'ROAR Store & Roastery Locator', descVi: 'Địa chỉ, giờ mở cửa và chỉ đường bản đồ' },
      { path: '/soi-nhan-ca-phe-sach', labelVi: 'Kiểm Định Cà Phê Sạch 30 Giây', labelEn: '30-Second Purity Check', descVi: 'Test ngay túi cà phê nhà bạn đang uống' },
      { path: '/mua-ngay', labelVi: 'Trang Ưu Đãi Combo Rang Mộc (-22%)', labelEn: 'Direct Pure Roast Offer (-22%)', descVi: 'Chọn combo tiết kiệm Freeship 0₫' },
    ],
    faqs: [
      {
        qVi: 'Đặt cà phê ROAR ở TP.HCM mất bao lâu nhận được hàng?',
        aVi: 'Đơn đặt nội thành TP.HCM trước 16h được hỗ trợ giao nhanh trong ngày (2–4 giờ) hoặc giao tiêu chuẩn ngay ngày hôm sau.',
        qEn: 'How fast is coffee delivery inside Ho Chi Minh City?',
        aEn: 'Urban HCMC orders placed before 4 PM qualify for 2–4 hour express delivery or next-day standard shipping.',
      },
      {
        qVi: 'Đơn hàng bao nhiêu tiền thì được miễn phí giao hàng tại TP.HCM?',
        aVi: 'Mọi đơn hàng từ 500.000₫ (hoặc khi chọn Bộ Ba Chinh Phục Gu Việt) đều được Freeship 0₫ toàn quốc.',
        qEn: 'When is delivery free in Ho Chi Minh City?',
        aEn: 'Orders from 500,000 VND or our Signature Trio bundle receive 0 VND free shipping.',
      },
    ],
  },
  {
    slug: 'mua-ca-phe-sach-ha-noi',
    directPath: '/mua-ca-phe-sach-ha-noi',
    keywordTagVi: 'Mua cà phê sạch rang mộc Hà Nội',
    keywordTagEn: 'Buy Pure Roasted Coffee in Hanoi',
    titleVi: 'Mua Cà Phê Sạch Rang Mộc Tại Hà Nội — Giao Tươi 48H | ROAR',
    titleEn: 'Buy 100% Pure-Roasted Coffee in Hanoi — Fresh 48H Dispatch | ROAR',
    metaDescVi: 'Đặt mua cà phê rang mộc Tây Nguyên nguyên chất giao nhanh ra Hà Nội, đóng gói túi van 1 chiều giữ nguyên hương vừa degas tới đỉnh ngon nhất.',
    metaDescEn: 'Fresh Central Highlands pure-roasted coffee shipped to Hanoi in one-way valve bags—arriving right at peak degas flavor window.',
    heroHeadingVi: 'Mua Cà Phê Sạch Rang Mộc Tại Hà Nội — Vừa Tới Đỉnh Hương Degas Khi Nhận Hàng',
    heroHeadingEn: 'Pure-Roasted Highland Coffee Delivered Fresh to Hanoi',
    heroSubVi: 'Đóng gói túi van 1 chiều khóa kín ngay sau khi hạ mẻ tại xưởng — khi bưu kiện tới tay khách hàng Hà Nội (2–3 ngày) cũng đúng lúc hạt vừa degas hoàn hảo để pha Phin, V60 hay Espresso ngon nhất.',
    heroSubEn: 'Sealed in one-way valve bags immediately after roasting so beans arrive in Hanoi right as they hit peak aroma.',
    promoCode: 'ROARSACH30',
    promoLabelVi: 'Nhập mã ROARSACH30 giảm ngay 30.000₫ ship nhanh Hà Nội',
    promoLabelEn: 'Use ROARSACH30 for 30,000 VND Off Hanoi Delivery',
    categoryFilter: ['roasted', 'roasted_beans', 'drip_bag'],
    keywordRegex: 'arabica|robusta|espresso|phin|signature',
    defaultGrindVi: 'Đóng túi van 1 chiều chống ẩm thời tiết miền Bắc',
    brewSpecHighlight: [
      { labelVi: 'Giao nhanh Hà Nội', labelEn: 'Hanoi Delivery', value: '2 – 3 ngày' },
      { labelVi: 'Bao bì chống ẩm nồm', labelEn: 'Humidity Lock', value: 'Túi van 1 chiều' },
      { labelVi: 'Freeship toàn quốc', labelEn: 'Free Shipping', value: 'Đơn từ 500K' },
    ],
    guidePoints: [
      {
        headingVi: 'Túi khóa zip 4 lớp van 1 chiều — Khắc tinh của mùa nồm Hà Nội',
        bodyVi: 'Cà phê rất dễ hút ẩm mất hương trong thời tiết ẩm miền Bắc. Bao bì ROAR có màng nhôm chắn sáng 4 lớp, khóa zip kín và van xả khí 1 chiều bảo vệ hạt giòn thơm trọn tháng.',
        headingEn: '4-layer valve zip pouches built for Northern humidity',
        bodyEn: 'Foil-lined zip pouches with one-way degassing valves lock out moisture during humid Hanoi seasons.',
      },
      {
        headingVi: 'Chuẩn gu cà phê Hà Nội: Từ Phin Nâu Đậm đến Cà Phê Trứng & Pour-Over',
        bodyVi: 'Dòng Robusta Honey & Lion Phin cho cốt cà phê đậm dày làm nền hoàn hảo cho Cà Phê Trứng hoặc Nâu Đá, trong khi Arabica Cầu Đất rất hợp sáng sớm se lạnh Hà Nội.',
        headingEn: 'Tailored for Hanoi coffee culture: Egg Coffee, Nau Da & V60',
        bodyEn: 'Bold Robusta Honey anchors traditional Egg Coffee and Nau Da, while Cau Dat Arabica shines on crisp Hanoi mornings.',
      },
      {
        headingVi: 'Chính sách sỉ & mẫu thử cho chủ quán, văn phòng khu vực miền Bắc',
        bodyVi: 'Quán cà phê & doanh nghiệp tại Hà Nội, Hải Phòng, Quảng Ninh, Đà Nẵng được áp dụng đồng giá sỉ 5 bậc và hỗ trợ gửi bộ mẫu thử 3×200g nhanh chóng.',
        headingEn: 'Wholesale 5-tier pricing across Northern Vietnam',
        bodyEn: 'Cafés and offices across Hanoi and Northern provinces access identical 5-tier roastery rates and sample kits.',
      },
    ],
    comparisonRows: [
      { criteriaVi: 'Chất lượng khi tới tay tại Hà Nội', roarVi: 'Rang mới 48h, tới nơi vừa đẹp khung degas', marketVi: 'Hàng tồn kho siêu thị 4–8 tháng bay hương' },
      { criteriaVi: 'Chống ẩm bảo quản', roarVi: 'Túi nhôm 4 lớp + zip + van 1 chiều', marketVi: 'Túi mỏng hở khí nhanh ỉu mùa nồm' },
      { criteriaVi: 'Cam kết đổi trả', roarVi: 'Đổi gu miễn phí 7 ngày · Kiểm hàng trước', marketVi: 'Khó đổi trả khi đặt online xa' },
    ],
    relatedTools: [
      { path: '/tu-hat-ca-phe-tai-nha', labelVi: 'Tủ Hạt Tại Nhà & Nhắc Độ Tươi Degas', labelEn: 'Home Bean Freshness Vault', descVi: 'Canh đúng cửa sổ đỉnh hương vị từng túi' },
      { path: '/tinh-calo-ly-ca-phe', labelVi: 'Tính Calo Ly Nâu Đá & Cà Phê Trứng', labelEn: 'Coffee Calorie Calculator', descVi: 'Kiểm tra lượng Kcal & đường từng ly quen' },
      { path: '/mua-ngay', labelVi: 'Đặt Combo Rang Mộc (-22% + Freeship)', labelEn: 'Direct Pure Roast Offer', descVi: 'Freeship 0₫ toàn quốc đơn từ 500K' },
    ],
    faqs: [
      {
        qVi: 'Đặt cà phê ROAR giao ra Hà Nội có mất phí ship cao không?',
        aVi: 'Phí giao chuẩn toàn quốc chỉ từ 25.000₫–30.000₫ và được MIỄN PHÍ 100% (Freeship 0₫) cho mọi đơn từ 500.000₫ hoặc khi chọn Bộ Ba Chinh Phục Gu Việt.',
        qEn: 'How much is shipping to Hanoi?',
        aEn: 'Standard nationwide shipping is 25K–30K VND and 100% FREE on orders from 500,000 VND or Signature Trio packs.',
      },
      {
        qVi: 'Có thể kiểm tra túi cà phê nguyên tem và ngày rang trước khi thanh toán COD không?',
        aVi: 'Hoàn toàn được. Bạn được kiểm tra đúng loại hạt, cỡ xay, tem niêm phong và ngày rang mới in trên bao bì trước khi thanh toán cho bưu tá.',
        qEn: 'Can I inspect the package and roast date before COD payment?',
        aEn: 'Yes—you may verify the grind, seal, and roast date stamp before paying COD.',
      },
    ],
  },
  {
    slug: 'ca-phe-phin-giay-du-lich',
    directPath: '/ca-phe-phin-giay-du-lich',
    keywordTagVi: 'Cà phê phin giấy tiện lợi du lịch',
    keywordTagEn: 'Specialty Drip Bag Coffee for Travel',
    titleVi: 'Cà Phê Phin Giấy ROAR — 100% Rang Xay Mộc Pha 2 Phút | ROAR',
    titleEn: 'ROAR Drip Bag Coffee — Pure Ground Coffee Brewed in 2 Min | ROAR',
    metaDescVi: 'Cà phê phin giấy quai gài miệng ly 100% rang xay nguyên chất, mỗi gói bọc kín riêng: hộp 10 phin thử gu & túi zip 30 phin tiết kiệm cho văn phòng, du lịch.',
    metaDescEn: '100% pure ground specialty drip bag coffee individually sealed—10-pack tasting boxes and 30-pack pouches for desk, camping, and travel.',
    heroHeadingVi: 'Cà Phê Phin Giấy ROAR — Cà Phê Rang Mộc Thật Trong 2 Phút, Mọi Lúc Mọi Nơi',
    heroHeadingEn: 'ROAR Specialty Drip Bags — Real Fresh-Ground Coffee Anywhere in 2 Minutes',
    heroSubVi: 'Mỗi phin giấy chứa 12–15g cà phê rang mộc xay chuẩn, quai gài chắc chắn mọi miệng ly. Chỉ cần xé túi và rót nước nóng — thưởng thức trọn vẹn gu Việt giữa văn phòng, khách sạn hay đỉnh núi cắm trại.',
    heroSubEn: 'Each individually sealed filter holds pure freshly milled highland coffee—just tear, hook onto your mug, and pour hot water.',
    promoCode: 'ROARCOMBO10',
    promoLabelVi: 'Giảm 10% khi chọn Combo 3 Gu Phin Giấy (Đậm – Gu Việt – Thanh)',
    promoLabelEn: '10% Off 3-Flavor Drip Bag Combo',
    categoryFilter: ['drip_bag', 'roasted'],
    keywordRegex: 'phin giấy|drip|đậm vị|gu việt|vị thanh',
    defaultGrindVi: 'Phin giấy đóng gói sẵn từng phin (Hộp 10 phin / Túi 30 phin)',
    brewSpecHighlight: [
      { labelVi: 'Thời gian pha hoàn chỉnh', labelEn: 'Total Brew Time', value: '90 – 120 giây' },
      { labelVi: 'Lượng nước lý tưởng', labelEn: 'Ideal Water Pour', value: '120 – 160ml' },
      { labelVi: '3 Gu bản sắc rõ rệt', labelEn: '3 Signature Profiles', value: 'Đậm · Gu Việt · Thanh' },
    ],
    guidePoints: [
      {
        headingVi: 'Khác biệt hoàn toàn so với cà phê hòa tan công nghiệp',
        bodyVi: 'Phin giấy là 100% bột cà phê rang xay thật được lọc qua màng giấy tiêu chuẩn Nhật Bản, KHÔNG chất tạo bọt, KHÔNG đường ẩn, giữ trọn hương thơm tự nhiên như pha phin tại quán.',
        headingEn: 'Real brewed coffee, never industrial instant powder',
        bodyEn: 'Japanese-grade filter bags brew genuine pure-roasted grounds with zero instant additives or hidden sweeteners.',
      },
      {
        headingVi: '3 dòng vị chọn đúng gu trong 3 giây',
        bodyVi: 'Đậm Vị (Robusta đậm chắc cho người mê cà phê sữa đá), Gu Việt (cân bằng Robusta × Arabica dễ uống mỗi sáng) và Vị Thanh (100% Arabica Cầu Đất thơm hoa nhẹ nhàng).',
        headingEn: 'Three distinct profiles for every palate',
        bodyEn: 'Bold (Đậm Vị) for iced milk lovers, Balanced (Gu Việt) for everyday mornings, and Floral (Vị Thanh) 100% Cau Dat Arabica.',
      },
      {
        headingVi: 'Chọn Hộp 10 phin để biếu tặng · Túi Zip 30 phin để tiết kiệm mỗi ngày',
        bodyVi: 'Hộp cứng sang trọng 10 phin rất gọn mang đi công tác hoặc tặng đồng nghiệp; Túi Zip 30 phin tối ưu chi phí cho bàn làm việc hằng ngày.',
        headingEn: '10-pack gift boxes or 30-pack everyday value pouches',
        bodyEn: 'Pick sleek 10-bag boxes for travel and gifting, or 30-bag zip pouches for everyday office value.',
      },
    ],
    comparisonRows: [
      { criteriaVi: 'Bản chất cà phê', roarVi: '100% cà phê rang xay thật lọc màng giấy', marketVi: 'Hòa tan sấy phun pha hương liệu & đường' },
      { criteriaVi: 'Dụng cụ cần mang theo', roarVi: 'Chỉ cần ly + nước nóng, không cần rửa phin', marketVi: 'Cần mang phin, muỗng, khay rửa bất tiện' },
      { criteriaVi: 'Độ tươi mỗi ly', roarVi: 'Từng phin hàn kín tách biệt từng gói', marketVi: 'Mở 1 gói lớn dễ bay mùi cả túi' },
    ],
    relatedTools: [
      { path: '/ca-phe-du-lich', labelVi: 'Lập Kế Hoạch Cà Phê Du Lịch & Camping', labelEn: 'Travel & Altitude Brew Planner', descVi: 'Tính đúng số gói cần mang & nhiệt độ nước theo độ cao' },
      { path: '/tinh-calo-ly-ca-phe', labelVi: 'Tính Calo Ly Cà Phê Phin Giấy', labelEn: 'Drip Bag Calorie Checker', descVi: 'Kiểm tra 2 kcal chuẩn Eat-Clean' },
      { path: '/chia-bill-van-phong', labelVi: 'Đặt Chung Phin Giấy Văn Phòng', labelEn: 'Office Group Order Splitter', descVi: 'Rủ đồng nghiệp đặt túi 30 phin chia bill VietQR' },
    ],
    faqs: [
      {
        qVi: '1 gói cà phê phin giấy ROAR pha được bao nhiêu ml nước là ngon nhất?',
        aVi: 'Nếu uống đá hoặc thêm sữa đặc, rót từ từ 60–80ml nước sôi 92°C để có cốt đậm. Nếu uống nóng kiểu Americano/Pour-Over, rót 130–160ml nước chia làm 3 nhịp.',
        qEn: 'How much water should I pour per ROAR Drip Bag?',
        aEn: 'Pour 60–80ml for rich iced/milk coffee, or 130–160ml across 3 pours for hot Americano style.',
      },
      {
        qVi: 'Phin giấy ROAR có hạn sử dụng bao lâu và bảo quản thế nào?',
        aVi: 'Mỗi phin được bọc kín riêng chống oxy hóa, giữ hương vị tốt nhất trong 12 tháng ở nơi khô ráo thoáng mát.',
        qEn: 'What is the shelf life of individually sealed drip bags?',
        aEn: 'Each individually sealed sachet stays fresh for up to 12 months in a cool, dry place.',
      },
    ],
  },
];

export function findSeoLandingHub(slug?: string): SeoLandingHubItem | undefined {
  if (!slug) return undefined;
  const clean = slug.replace(/^\/+|\/+$/g, '').replace(/^giai-phap\//, '');
  return SEO_LANDING_HUBS.find((h) => h.slug === clean);
}
