import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  Check,
  CheckCircle2,
  Coffee,
  Copy,
  Download,
  Flame,
  Lightbulb,
  MessageSquare,
  Quote,
  Send,
  ShoppingBag,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { type Product, useStore } from '../context/StoreContext';
import { useI18n } from '../i18n/I18nContext';
import { MediaImage } from './MediaImage';
import { copyShareText } from '../lib/socialShare';

interface JournalEngagementSuiteProps {
  slug: string;
  code?: string;
  pillarId?: string;
  titleVi: string;
  titleEn: string;
  excerptVi: string;
  excerptEn: string;
  contentVi: string;
  contentEn: string;
  products: Product[];
}

interface ArticleComment {
  id: number;
  author_name: string;
  author_badge: string;
  favorite_product: string;
  body: string;
  created_at: string;
}

interface QuizQuestion {
  qVi: string;
  qEn: string;
  optionsVi: string[];
  optionsEn: string[];
  correctIndex: number;
  explainVi: string;
  explainEn: string;
}

const QUIZ_STORAGE_KEY = 'roar_journal_quiz_mastered_v1';
const REACTION_STORAGE_KEY = 'roar_journal_user_reactions_v1';

const PILLAR_QUIZ_BANK: Record<string, QuizQuestion[]> = {
  'pillar-01': [
    {
      qVi: 'Yếu tố nào giúp cà phê nguyên chất Việt Nam giữ trọn hương thơm tự nhiên khi rang?',
      qEn: 'What helps pure Vietnamese coffee preserve its natural aroma during roasting?',
      optionsVi: ['Rang mộc không tẩm hương liệu hay bơ dầu công nghiệp', 'Tẩm thêm caramel và muối đường đậm đặc', 'Xay siêu mịn trước khi rang'],
      optionsEn: ['Pure dry roasting without artificial flavoring or butter oils', 'Coating heavily with caramel and sugar', 'Grinding extra fine before roasting'],
      correctIndex: 0,
      explainVi: 'Rang mộc kiểm soát nhiệt độ chuẩn giúp giữ nguyên đặc tính hạt và hậu vị ngọt sạch.',
      explainEn: 'Pure controlled roasting preserves origin aromatics and a clean sweet aftertaste.',
    },
    {
      qVi: 'Bốn giá trị cốt lõi R – O – A – R của ROAR COFFEE® đại diện cho điều gì?',
      qEn: 'What do the four R – O – A – R pillars of ROAR COFFEE® stand for?',
      optionsVi: ['Roots · Originality · Artistry · Refinement', 'Roast · Oil · Aroma · Richness', 'Robusta · Origin · Acid · Recipe'],
      optionsEn: ['Roots · Originality · Artistry · Refinement', 'Roast · Oil · Aroma · Richness', 'Robusta · Origin · Acid · Recipe'],
      correctIndex: 0,
      explainVi: 'R-O-A-R là bản sắc từ Cội nguồn (Roots), Nguyên bản (Originality), Nghệ thuật (Artistry) đến Tinh tế (Refinement).',
      explainEn: 'R-O-A-R embodies Roots, Originality, Artistry, and Refinement across every roast.',
    },
    {
      qVi: 'Khi thưởng thức cà phê sạch, dấu hiệu nào cho thấy hạt được rang chuẩn thay vì cháy khét?',
      qEn: 'Which sensory cue indicates a well-developed pure roast rather than burnt beans?',
      optionsVi: ['Hậu vị ngọt dịu, không gắt cổ và hương thơm mở dần khi nguội', 'Màu nước đen kịt, dính sánh và mùi khói hắc', 'Vị đắng chát kéo dài kèm cảm giác khô lưỡi'],
      optionsEn: ['Sweet lingering finish, smooth throat feel, evolving aroma as it cools', 'Pitch-black syrupy liquid with harsh acrid smoke', 'Persistent astringent bitterness with dry mouthfeel'],
      correctIndex: 0,
      explainVi: 'Cà phê rang chuẩn luôn có độ cân bằng và mở ra tầng hương rõ ràng khi nhiệt độ ly giảm nhẹ.',
      explainEn: 'Properly developed beans reveal balanced sweetness and layered aromatics as the cup cools.',
    },
  ],
  'pillar-02': [
    {
      qVi: 'Vùng đất đỏ bazan Tây Nguyên (Đắk Lắk, Gia Lai, Đắk Nông) nổi tiếng nhất với dòng cà phê nào?',
      qEn: 'Which coffee species is Vietnam’s Central Highlands basalt soil most celebrated for?',
      optionsVi: ['Robusta chất lượng cao thân dày, vị đậm', 'Chỉ trồng duy nhất giống Geisha', 'Cà phê không chứa caffeine tự nhiên'],
      optionsEn: ['Full-bodied, high-quality Robusta', 'Exclusively Geisha varietal', 'Naturally zero-caffeine beans'],
      correctIndex: 0,
      explainVi: 'Đất đỏ bazan giàu khoáng chất ở độ cao 500–800m tạo nên cấu trúc thân dày trứ danh của Robusta Tây Nguyên.',
      explainEn: 'Mineral-rich basalt soil at 500–800m elevation produces signature full-bodied Robusta.',
    },
    {
      qVi: 'Arabica Cầu Đất (Lâm Đồng) có lợi thế khí hậu nào giúp hạt tích lũy nhiều axit hữu cơ thơm ngon?',
      qEn: 'What climatic advantage gives Cau Dat (Lam Dong) Arabica its vibrant organic acidity?',
      optionsVi: ['Độ cao ~1.500–1.650m, khí hậu mát mẻ và chênh lệch nhiệt ngày đêm lớn', 'Nắng nóng quanh năm trên 38°C gần mực nước biển', 'Mưa bão liên tục quanh năm không có mùa khô'],
      optionsEn: ['High elevation (~1,500–1,650m) with cool temperatures and wide day-night swings', 'Year-round 38°C coastal heat', 'Continuous storms with no dry harvest window'],
      correctIndex: 0,
      explainVi: 'Độ cao lớn làm quả chín chậm hơn, giúp đường tự nhiên và hương hoa quả phát triển sâu sắc.',
      explainEn: 'High elevation slows cherry maturation, concentrating natural sugars and floral-fruity aromatics.',
    },
    {
      qVi: 'Truy xuất nguồn gốc (Traceability) từ nông hộ đến nhà rang mang lại giá trị gì cho người uống?',
      qEn: 'Why does farm-to-roastery traceability matter to coffee drinkers?',
      optionsVi: ['Đảm bảo độ đồng nhất chất lượng, mùa vụ minh bạch và canh tác bền vững', 'Chỉ để in thêm chữ lên bao bì', 'Làm cà phê mất đi hương vị truyền thống'],
      optionsEn: ['Ensures consistent cup quality, transparent harvest lots, and sustainable farming', 'Purely decorative packaging text', 'Removes traditional Vietnamese character'],
      correctIndex: 0,
      explainVi: 'Minh bạch vùng trồng, giống hạt và vụ thu hoạch là nền tảng kiểm soát chất lượng ổn định quanh năm.',
      explainEn: 'Transparent region, varietal, and harvest data underpin reliable year-round cup consistency.',
    },
  ],
  'pillar-03': [
    {
      qVi: 'Điểm khác biệt cốt lõi của sơ chế Honey so với Washed (chế biến ướt) là gì?',
      qEn: 'What distinguishes Honey processing from Washed processing?',
      optionsVi: ['Giữ lại một phần lớp nhớt (mucilage) giàu đường khi phơi', 'Ngâm hạt với mật ong rừng thật', 'Phơi nguyên quả không tách vỏ trong 60 ngày'],
      optionsEn: ['Retaining part of the sugar-rich mucilage layer during drying', 'Soaking green beans in real wild honey', 'Drying whole cherries for 60 days'],
      correctIndex: 0,
      explainVi: 'Lớp nhớt mucilage giàu đường chuyển hóa khi phơi giúp cà phê Honey ngọt mượt và cân bằng.',
      explainEn: 'Drying beans with mucilage intact imparts rounded sweetness and silky body.',
    },
    {
      qVi: 'Vì sao tỷ lệ hái chín (trên 95% quả đỏ) quyết định trực tiếp đến chất lượng ly cà phê?',
      qEn: 'Why does selective ripe cherry harvesting (>95% red cherries) directly determine cup quality?',
      optionsVi: ['Quả xanh gây vị chát gắt, mùi cỏ và thiếu độ ngọt tự nhiên', 'Quả xanh có nhiều đường hơn quả chín', 'Không ảnh hưởng vì rang đậm sẽ giống nhau'],
      optionsEn: ['Unripe green cherries cause harsh astringency, grassy notes, and low sweetness', 'Unripe cherries contain more sugar than ripe ones', 'It has no impact once roasted dark'],
      correctIndex: 0,
      explainVi: 'Chỉ khi quả đạt độ chín sinh lý tối ưu, hàm lượng đường sucrose và tiền chất hương thơm mới đạt đỉnh.',
      explainEn: 'Only fully ripe cherries reach peak sucrose and aromatic precursor development.',
    },
    {
      qVi: 'Sơ chế Natural (khô tự nhiên) thường mang lại đặc trưng cảm quan nào nổi bật?',
      qEn: 'Which sensory profile is most characteristic of Natural (dry) processing?',
      optionsVi: ['Thân dày (heavy body), hương trái cây chín mọng và hậu vị ngọt đậm', 'Vị nhạt loãng, không có hương thơm', 'Chỉ có duy nhất vị chua gắt'],
      optionsEn: ['Heavy body, ripe berry/tropical fruit notes, and rich sweetness', 'Watery body with zero aroma', 'Exclusively sharp sourness'],
      correctIndex: 0,
      explainVi: 'Phơi nguyên trái giúp hạt hấp thụ trọn vẹn đường và hợp chất thơm từ thịt quả trong quá trình làm khô.',
      explainEn: 'Drying inside the whole cherry lets the seed absorb fruit sugars and intense aromatic compounds.',
    },
  ],
  'pillar-04': [
    {
      qVi: 'Phản ứng hóa học chính tạo nên hương caramel, chocolate và màu nâu cánh gián khi rang cà phê là gì?',
      qEn: 'Which chemical reaction primarily creates caramel, chocolate notes, and brown color during roasting?',
      optionsVi: ['Phản ứng Maillard và Caramel hóa đường', 'Phản ứng quang hợp dưới ánh nắng', 'Phản ứng đóng băng tinh thể'],
      optionsEn: ['Maillard reaction and sugar caramelization', 'Photosynthesis under sunlight', 'Crystal freezing reaction'],
      correctIndex: 0,
      explainVi: 'Phản ứng Maillard giữa axit amin và đường khử ở ~140–170°C tạo ra hàng trăm hợp chất hương thơm.',
      explainEn: 'Maillard browning between amino acids and reducing sugars (~140–170°C) generates hundreds of aromatics.',
    },
    {
      qVi: 'Giai đoạn "First Crack" (tiếng nổ lần 1) xảy ra vì nguyên nhân vật lý nào?',
      qEn: 'What physical event causes "First Crack" inside the roaster?',
      optionsVi: ['Áp suất hơi nước và khí CO2 tích tụ bên trong làm nứt giãn cấu trúc tế bào hạt', 'Hạt bị cháy thành than hoàn toàn', 'Máy rang ngừng cấp nhiệt'],
      optionsEn: ['Internal steam and CO2 pressure fracturing and expanding the bean cell structure', 'Beans completely turning into ash', 'The roaster shutting off heat'],
      correctIndex: 0,
      explainVi: 'First Crack ở khoảng ~196°C đánh dấu bước chuyển vào giai đoạn phát triển hương vị (Development Time).',
      explainEn: 'First Crack around ~196°C marks the transition into the flavor development phase.',
    },
    {
      qVi: 'Vì sao hạt mới rang xong nên để nghỉ (degassing) khoảng 5–14 ngày trước khi pha Espresso?',
      qEn: 'Why should freshly roasted beans rest (degas) for 5–14 days before pulling Espresso?',
      optionsVi: ['Giúp khí CO2 dư thoát bớt để chiết xuất ổn định, không bị bọt khí phá dòng', 'Để hạt bay hết mùi thơm cho dễ uống', 'Để hạt hút thêm độ ẩm từ không khí'],
      optionsEn: ['Allows excess CO2 to escape so extraction stays even without channeling', 'To remove all aroma from the beans', 'To let beans absorb ambient moisture'],
      correctIndex: 0,
      explainVi: 'Quá nhiều CO2 tạo lớp bọt cản trở nước tiếp xúc bột cà phê, dễ gây chiết xuất thiếu đồng đều.',
      explainEn: 'Excess CO2 repels water during brewing, causing uneven extraction and unstable crema.',
    },
  ],
  'pillar-05': [
    {
      qVi: 'Tỷ lệ pha Phin Việt Nam phổ biến để có ly cà phê đậm tròn, sạch vị thường là bao nhiêu?',
      qEn: 'What is a reliable Vietnamese Phin brew ratio for a rich, clean cup?',
      optionsVi: ['25g cà phê với ~75–85ml nước nóng 92–95°C', '5g cà phê với 250ml nước sôi 100°C', '50g cà phê với 20ml nước lạnh'],
      optionsEn: ['25g coffee with ~75–85ml hot water at 92–95°C', '5g coffee with 250ml boiling 100°C water', '50g coffee with 20ml cold water'],
      correctIndex: 0,
      explainVi: 'Tỷ lệ ~1:3 đến 1:3.5 cùng bước ủ nở (bloom) 30–45 giây giúp chiết xuất cốt phin sánh thơm.',
      explainEn: 'A ~1:3 to 1:3.5 ratio with a 30–45s bloom yields syrupy, aromatic Phin concentrate.',
    },
    {
      qVi: 'Bước "ủ nở" (Blooming) trong 30–45 giây đầu khi pha Phin hay Pour-Over có tác dụng gì?',
      qEn: 'What is the purpose of the 30–45 second "Bloom" phase in Phin or Pour-Over brewing?',
      optionsVi: ['Giải phóng khí CO2 để nước thẩm thấu đều vào toàn bộ lớp bột cà phê', 'Làm nguội nhanh nước pha xuống 40°C', 'Giảm lượng caffeine về 0'],
      optionsEn: ['Releases trapped CO2 so brewing water saturates coffee grounds evenly', 'Cools water rapidly to 40°C', 'Eliminates all caffeine'],
      correctIndex: 0,
      explainVi: 'Không ủ nở sẽ khiến khí CO2 đẩy nước chảy lệch, tạo vị chua loãng lẫn đắng chát.',
      explainEn: 'Skipping the bloom lets CO2 channel water unevenly, mixing sour under-extraction with bitterness.',
    },
    {
      qVi: 'Nếu phin chảy quá nhanh (dưới 2 phút đã hết nước), bạn nên điều chỉnh thế nào ở lần pha tiếp theo?',
      qEn: 'If your Phin drips too fast (finishing under 2 minutes), how should you adjust next time?',
      optionsVi: ['Xay mịn hơn một chút hoặc tăng nhẹ lượng cà phê và lực nén gài vừa phải', 'Xay thô hơn nữa', 'Dùng nước lạnh để pha'],
      optionsEn: ['Grind slightly finer or slightly increase dose with gentle even leveling', 'Grind even coarser', 'Brew with ice-cold water'],
      correctIndex: 0,
      explainVi: 'Giảm kích thước hạt xay tăng trở lực dòng chảy, giúp thời gian nhỏ giọt đạt chuẩn 4–6 phút.',
      explainEn: 'A slightly finer grind adds flow resistance to bring drawdown into the ideal 4–6 minute window.',
    },
  ],
  'pillar-11': [
    {
      qVi: 'So sánh lưỡi xay Flat Burr (đĩa phẳng) và Conical Burr (hình nón), đặc trưng cảm quan thường thấy là gì?',
      qEn: 'Comparing Flat Burr vs Conical Burr grinders, what sensory difference is commonly observed?',
      optionsVi: ['Flat Burr cho hương vị trong trẻo (clarity), Conical Burr nổi bật độ dày thân (body)', 'Conical Burr không dùng được cho Espresso', 'Hai loại luôn tạo phân bố cỡ hạt giống hệt nhau'],
      optionsEn: ['Flat burrs emphasize clarity and sweetness; conical burrs accentuate rich body', 'Conical burrs cannot grind for Espresso', 'Both produce identical unimodal particle curves'],
      correctIndex: 0,
      explainVi: 'Flat Burr tạo phân bố hạt hẹp hơn giúp tách lớp hương rõ; Conical Burr tạo độ sánh và texture tròn đầy.',
      explainEn: 'Flat burrs yield narrower particle distributions for clarity; conical burrs create lush textured body.',
    },
    {
      qVi: 'Khi pha Moka Pot để tránh vị cháy khét và kim loại, mẹo quan trọng nhất là gì?',
      qEn: 'What is the most effective tip to prevent burnt, metallic taste in a Moka Pot?',
      optionsVi: ['Đổ nước nóng (~85–90°C) sẵn vào bình dưới và tắt bếp sớm trước khi phun bọt trắng', 'Đun lửa thật to đến khi bình khô cạn nước', 'Nén chặt bột cà phê thật mạnh như Espresso'],
      optionsEn: ['Preheat water (~85–90°C) in the base and remove from heat before sputtering starts', 'Blast high flame until the boiler runs completely dry', 'Tamp the coffee basket as hard as an Espresso puck'],
      correctIndex: 0,
      explainVi: 'Dùng nước nóng giúp thân bình không nung cháy bột quá lâu, và nhấc khỏi bếp sớm tránh pha loãng hơi quá nhiệt.',
      explainEn: 'Preheated water prevents baking the grounds, and stopping before sputtering avoids overheated bitterness.',
    },
    {
      qVi: 'Trong khoa học chiết xuất, chỉ số Extraction Yield (EY%) lý tưởng theo biểu đồ kiểm soát thường nằm ở khoảng nào?',
      qEn: 'In extraction science, what is the classic target range for Extraction Yield (EY%)?',
      optionsVi: ['Khoảng 18% – 22% khối lượng bột cà phê hòa tan', 'Khoảng 2% – 5%', 'Trên 60%'],
      optionsEn: ['Approximately 18% – 22% dissolved coffee solids', 'Around 2% – 5%', 'Above 60%'],
      correctIndex: 0,
      explainVi: 'Dưới 18% thường chua gắt thiếu ngọt (under-extracted), trên 22% dễ đắng chát và khô hậu vị (over-extracted).',
      explainEn: 'Below 18% leans sour/under-extracted; above 22% tends to turn bitter and astringent.',
    },
  ],
  'pillar-12': [
    {
      qVi: 'Kỹ thuật WDT (Weiss Distribution Technique) dùng kim mảnh khuấy bột trong tay pha Espresso nhằm mục đích gì?',
      qEn: 'What is the main goal of using a fine-needle WDT tool on Espresso grounds?',
      optionsVi: ['Phá vón cục, dàn mật độ bột đồng đều để ngăn hiện tượng channeling (xé dòng)', 'Làm nguội tay pha nhanh hơn', 'Tăng gấp đôi lượng caffeine trong hạt'],
      optionsEn: ['Break clumps and homogenize puck density to prevent channeling', 'Cool down the portafilter quickly', 'Double the caffeine content of the beans'],
      correctIndex: 0,
      explainVi: 'Puck đồng đều giúp nước 9 bar đi xuyên đều qua toàn bộ bề mặt, cho shot Espresso ngọt và dày crema.',
      explainEn: 'An even puck density lets pressurized water flow uniformly, unlocking sweeter, cleaner shots.',
    },
    {
      qVi: 'Khoảng thời gian vàng uống cà phê buổi sáng giúp tỉnh táo bền vững mà ít gây mệt mỏi đột ngột là khi nào?',
      qEn: 'When is an optimal morning window to drink coffee for steady alertness without an afternoon crash?',
      optionsVi: ['Sau khi thức dậy khoảng 60–90 phút (khi cortisol tự nhiên bắt đầu hạ nhẹ)', 'Ngay lập tức khi vừa mở mắt lúc đói cồn cào', 'Ngay trước khi đi ngủ 15 phút'],
      optionsEn: ['About 60–90 minutes after waking, once natural cortisol starts tapering', 'The very second you wake up on an empty stomach', '15 minutes before bedtime'],
      correctIndex: 0,
      explainVi: 'Đợi 60–90 phút giúp caffeine gắn vào thụ thể adenosine hiệu quả hơn và tránh bồn chồn buổi sáng.',
      explainEn: 'Waiting 60–90 minutes lets caffeine block adenosine smoothly while minimizing morning jitters.',
    },
    {
      qVi: 'Hợp chất chống oxy hóa nổi tiếng dồi dào nhất trong cà phê rang vừa và rang sáng là gì?',
      qEn: 'Which renowned antioxidant compound is especially abundant in light-to-medium roasted coffee?',
      optionsVi: ['Chlorogenic Acid (CGA) & Polyphenol', 'Vitamin D3 tổng hợp', 'Axit clohydric'],
      optionsEn: ['Chlorogenic Acid (CGA) & Polyphenols', 'Synthetic Vitamin D3', 'Hydrochloric acid'],
      correctIndex: 0,
      explainVi: 'Chlorogenic Acid là nhóm polyphenol tự nhiên hỗ trợ chống oxy hóa và tạo vị sáng dễ chịu cho cà phê.',
      explainEn: 'Chlorogenic acids are potent natural polyphenols supporting antioxidant defense and lively cup brightness.',
    },
  ],
  'pillar-13': [
    {
      qVi: 'Vì sao một nhúm muối nhỏ trong Cà phê Muối Huế lại làm ly cà phê đậm vị nhưng êm dịu hơn?',
      qEn: 'Why does a pinch of salt in Hue Salt Coffee make bold coffee taste smoother and sweeter?',
      optionsVi: ['Ion Natri (Na+) tạm thời ức chế cảm nhận thụ thể vị đắng trên lưỡi, làm nổi bật vị ngọt béo', 'Muối làm bay hơi toàn bộ caffeine', 'Muối biến cà phê thành nước khoáng'],
      optionsEn: ['Sodium ions (Na+) temper bitter taste receptors on the tongue, elevating sweetness and creaminess', 'Salt evaporates all caffeine', 'Salt neutralizes coffee aroma'],
      correctIndex: 0,
      explainVi: 'Hiệu ứng sinh học của ion Na+ giúp làm tròn cạnh đắng của Robusta rang đậm mà không cần cho quá nhiều đường.',
      explainEn: 'Sodium ions round out Robusta’s bitter edge naturally without needing excessive sugar.',
    },
    {
      qVi: 'Bí quyết đánh kem trứng cho Cà phê Trứng Hà Nội bông mịn, thơm ngậy mà không bị tanh là gì?',
      qEn: 'What is the key to whipping Hanoi Egg Coffee cream so it stays velvety with zero eggy smell?',
      optionsVi: ['Tách sạch hoàn toàn lòng trắng, đánh lòng đỏ tươi với sữa đặc, chút vani/mật ong và giữ ấm ly', 'Đánh cả lòng trắng sống với nước lạnh', 'Đun sôi trực tiếp lòng đỏ trên chảo'],
      optionsEn: ['Separate all egg white cleanly, whip fresh yolk with condensed milk & vanilla/honey, and serve warm', 'Whip raw egg whites with cold water', 'Boil yolks directly in a pan'],
      correctIndex: 0,
      explainVi: 'Lòng trắng là nguyên nhân chính gây mùi tanh; nhiệt ấm nhẹ từ cốt cà phê giúp kem dậy hương thơm béo.',
      explainEn: 'Removing all egg white eliminates eggy odor, while warm coffee beneath releases rich custard notes.',
    },
    {
      qVi: 'Điểm đặc trưng của ly Dirty Espresso so với Iced Latte thông thường nằm ở đâu?',
      qEn: 'What makes a Dirty Espresso different from a standard Iced Latte?',
      optionsVi: ['Chiết Ristretto nóng trực tiếp lên trên sữa siêu lạnh không đá tạo hiệu ứng phân tầng sốc nhiệt', 'Xay chung cà phê với đá viên thành sinh tố', 'Chỉ dùng nước lọc không có sữa'],
      optionsEn: ['Pulling hot Ristretto directly over super-chilled no-ice milk for a layered thermal contrast', 'Blending coffee and ice into a smoothie', 'Serving espresso over plain water without milk'],
      correctIndex: 0,
      explainVi: 'Sự tương phản nóng – lạnh trong cùng ngụm uống đầu tiên tạo cảm giác đậm béo sắc nét đặc trưng của Dirty.',
      explainEn: 'The hot-over-cold contrast delivers an intensely rich, velvety first sip unique to Dirty Espresso.',
    },
  ],
  'pillar-14': [
    {
      qVi: 'Van 1 chiều (One-way degassing valve) trên túi cà phê ROAR COFFEE® có chức năng gì?',
      qEn: 'What is the function of the one-way degassing valve on ROAR COFFEE® bags?',
      optionsVi: ['Cho khí CO2 từ hạt mới rang thoát ra ngoài nhưng chặn oxy & độ ẩm xâm nhập ngược lại', 'Dùng để đổ nước nóng trực tiếp vào túi', 'Chỉ là chi tiết trang trí trên bao bì'],
      optionsEn: ['Lets CO2 from fresh beans escape while blocking outside oxygen and moisture from entering', 'Used for pouring hot water into the bag', 'Purely decorative packaging element'],
      correctIndex: 0,
      explainVi: 'Oxy và độ ẩm là hai kẻ thù lớn nhất làm hạt cà phê nhanh bị ôi dầu và mất hương thơm.',
      explainEn: 'Oxygen and humidity are the primary drivers of coffee staling and aroma loss.',
    },
    {
      qVi: 'Khi tính Cost (COGS) cho một ly cà phê tại quán, chi phí nào thường bị chủ quán mới bỏ sót?',
      qEn: 'When calculating beverage COGS for a café, which cost item do new owners most commonly overlook?',
      optionsVi: ['Hao hụt chỉnh xay (dial-in waste), đá viên, ly nắp ống hút và chiết khấu nền tảng giao hàng', 'Giá hạt cà phê nguyên liệu', 'Giá bán niêm yết trên menu'],
      optionsEn: ['Dial-in grind waste, ice, cups/lids/straws, and delivery platform commissions', 'Roasted bean cost', 'Menu retail price'],
      correctIndex: 0,
      explainVi: 'Tính đủ hao hụt thực tế và bao bì giúp biên lợi nhuận vận hành bền vững và không bị âm dòng tiền.',
      explainEn: 'Accounting for real dial-in waste and packaging ensures sustainable café margins.',
    },
    {
      qVi: 'Khi đọc nhãn bao bì chuyên nghiệp, chỉ số Agtron cho biết thông tin gì về mẻ rang?',
      qEn: 'On a professional coffee label, what does the Agtron number tell you about the roast?',
      optionsVi: ['Mức độ màu rang chuẩn hóa (số càng cao rang càng sáng, số càng thấp rang càng đậm)', 'Số lượng hạt có trong túi', 'Năm sản xuất máy rang'],
      optionsEn: ['Standardized roast color level (higher number = lighter roast, lower number = darker roast)', 'Exact bean count inside the bag', 'Manufacturing year of the roaster'],
      correctIndex: 0,
      explainVi: 'Đo màu Agtron giúp nhà rang lặp lại chính xác hồ sơ màu và vị giữa các mẻ rang khác nhau.',
      explainEn: 'Agtron color readings let roasters reproduce exact roast degrees reliably from batch to batch.',
    },
  ],
};

function getQuizForPillar(pillarId?: string, slug?: string): QuizQuestion[] {
  if (pillarId && PILLAR_QUIZ_BANK[pillarId]) {
    return PILLAR_QUIZ_BANK[pillarId];
  }
  const s = (slug || '').toLowerCase();
  if (/(muoi|trung|bac-xiu|cold-brew|dirty|cacao|mocha)/.test(s)) return PILLAR_QUIZ_BANK['pillar-13'];
  if (/(espresso|channeling|pre-infusion|caffeine|the-thao|polyphenol|say|decaf|hat-dinh-duong)/.test(s)) return PILLAR_QUIZ_BANK['pillar-12'];
  if (/(burr|moka|aeropress|syphon|kalita|french-press|phin-giay|tds)/.test(s)) return PILLAR_QUIZ_BANK['pillar-11'];
  if (/(bao-quan|bao-tri|cogs|robusta|geisha|agtron|oem)/.test(s)) return PILLAR_QUIZ_BANK['pillar-14'];
  if (/(rang|maillard|degas|roast)/.test(s)) return PILLAR_QUIZ_BANK['pillar-04'];
  if (/(so-che|honey|natural|washed)/.test(s)) return PILLAR_QUIZ_BANK['pillar-03'];
  if (/(vung-trong|cau-dat|tay-nguyen|dak-lak)/.test(s)) return PILLAR_QUIZ_BANK['pillar-02'];
  if (/(phin|pha|pour)/.test(s)) return PILLAR_QUIZ_BANK['pillar-05'];
  return PILLAR_QUIZ_BANK['pillar-01'];
}

function matchShoppableProducts(slug: string, pillarId: string | undefined, products: Product[]): Product[] {
  const active = products.filter((p) => p && p.status !== 'draft' && p.status !== 'out_of_stock' && p.price_vnd > 0);
  if (active.length === 0) return [];
  const lower = `${slug} ${pillarId || ''}`.toLowerCase();

  const keywordSets: Array<{ test: RegExp; slugs: string[] }> = [
    { test: /cacao|mocha/, slugs: ['bot-cacao', 'roar-espresso', 'roar-dam-bold'] },
    { test: /hat-dinh-duong|mac-ca|suc-khoe|the-thao|polyphenol/, slugs: ['hat-mac-ca', 'hat-dieu', 'arabica-cau-dat', 'roar-espresso'] },
    { test: /phin-giay|drip-bag/, slugs: ['phin-giay', 'drip-bag', 'roar-dam-bold'] },
    { test: /muoi|trung|bac-xiu|phin|robusta/, slugs: ['roar-dam-bold', 'ca-phe-muoi', 'roar-signature', 'roar-traditional'] },
    { test: /espresso|dirty|channeling|pre-infusion|moka|burr/, slugs: ['roar-espresso', 'roar-dam-bold', 'arabica'] },
    { test: /pour|v60|kalita|syphon|aeropress|chemex|cold-brew|arabica|geisha|light/, slugs: ['arabica', 'cau-dat', 'owl', 'roar-espresso'] },
    { test: /french-press|decaf|bao-quan|oem|cogs/, slugs: ['roar-espresso', 'roar-dam-bold', 'arabica'] },
  ];

  const picked: Product[] = [];
  const seen = new Set<number>();

  const addMatching = (needle: string) => {
    const found = active.find(
      (p) =>
        !seen.has(p.id) &&
        (`${p.slug} ${p.name_vi} ${p.name_en} ${p.category}`.toLowerCase().includes(needle))
    );
    if (found) {
      seen.add(found.id);
      picked.push(found);
    }
  };

  for (const rule of keywordSets) {
    if (rule.test.test(lower)) {
      for (const kw of rule.slugs) {
        addMatching(kw);
        if (picked.length >= 3) break;
      }
      break;
    }
  }

  // Ensure 2-3 cohesive roasted / companion items
  for (const p of active) {
    if (picked.length >= 3) break;
    if (!seen.has(p.id) && (p.featured === 1 || p.category === 'roasted' || p.category === 'roasted_beans' || p.category === 'drip_bag')) {
      seen.add(p.id);
      picked.push(p);
    }
  }

  return picked.slice(0, 3);
}

function extractQuoteCandidates(excerpt: string, content: string): string[] {
  const clean = `${excerpt}\n${content}`
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^#{1,6}\s+.*$/gm, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`>#|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const sentences = clean
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 42 && s.length <= 185);

  const unique: string[] = [];
  for (const s of sentences) {
    if (!unique.includes(s)) unique.push(s);
    if (unique.length >= 3) break;
  }
  if (unique.length === 0 && excerpt.trim()) {
    unique.push(excerpt.trim().slice(0, 180));
  }
  return unique;
}

function wrapCanvasLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
      if (lines.length >= maxLines - 1) break;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, maxLines);
}

export const JournalEngagementSuite: React.FC<JournalEngagementSuiteProps> = ({
  slug,
  code,
  pillarId,
  titleVi,
  titleEn,
  excerptVi,
  excerptEn,
  contentVi,
  contentEn,
  products,
}) => {
  const { lang, t, localePath } = useI18n();
  const { user, apiFetch, refreshUser, addToCart, formatPrice, showToast, setCartOpen } = useStore();

  const title = lang === 'vi' ? titleVi : titleEn;
  const excerpt = lang === 'vi' ? excerptVi : excerptEn;
  const content = lang === 'vi' ? contentVi : contentEn;

  // 1. Shoppable Recipe Bundle
  const bundleProducts = useMemo(
    () => matchShoppableProducts(slug, pillarId, products),
    [slug, pillarId, products]
  );

  const bundleTotalVnd = useMemo(
    () =>
      bundleProducts.reduce((sum, p) => {
        const v = p.variants?.[0];
        return sum + (v?.priceVnd ?? p.price_vnd);
      }, 0),
    [bundleProducts]
  );

  const handleAddBundleToCart = () => {
    if (bundleProducts.length === 0) return;
    for (const p of bundleProducts) {
      const v = p.variants?.[0];
      addToCart({
        productId: p.id,
        slug: p.slug,
        sku: v?.sku || p.sku,
        nameVi: p.name_vi,
        nameEn: p.name_en,
        variantLabel: v?.label || 'Standard',
        unitPriceVnd: v?.priceVnd ?? p.price_vnd,
        unitPriceUsd: v?.priceUsd ?? p.price_usd,
        category: p.category,
        quantity: 1,
        imageKey: v?.imageKey || p.image_key,
        pricingTiers: p.pricing_tiers,
      });
    }
    showToast(
      t(
        `Đã thêm trọn bộ ${bundleProducts.length} nguyên liệu theo bài viết vào giỏ hàng!`,
        `Added all ${bundleProducts.length} article recipe items to your cart!`
      )
    );
    setCartOpen(true);
  };

  // 2. Inline 3-Question Knowledge Mini-Quiz
  const quizQuestions = useMemo(() => getQuizForPillar(pillarId, slug), [pillarId, slug]);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizClaimed, setQuizClaimed] = useState(false);
  const [quizClaiming, setQuizClaiming] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);

  const answeredCount = Object.keys(quizAnswers).length;
  const quizScore = useMemo(
    () =>
      quizQuestions.reduce((acc, q, idx) => (quizAnswers[idx] === q.correctIndex ? acc + 1 : acc), 0),
    [quizAnswers, quizQuestions]
  );
  const quizFinished = answeredCount === quizQuestions.length;

  // 3. Reactions, Comments & Quote Card Studio
  const [reactions, setReactions] = useState<Record<'coffee' | 'fire' | 'bulb', number>>({
    coffee: 12,
    fire: 8,
    bulb: 15,
  });
  const [reactedKeys, setReactedKeys] = useState<string[]>([]);
  const [comments, setComments] = useState<ArticleComment[]>([]);
  const [commentBody, setCommentBody] = useState('');
  const [commentAuthor, setCommentAuthor] = useState('');
  const [favoriteProduct, setFavoriteProduct] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  const quoteCandidates = useMemo(() => extractQuoteCandidates(excerpt, content), [excerpt, content]);
  const [quoteStudioOpen, setQuoteStudioOpen] = useState(false);
  const [quoteText, setQuoteText] = useState('');

  useEffect(() => {
    setQuizAnswers({});
    setQuizOpen(false);
    setQuoteStudioOpen(false);
    setQuoteText(quoteCandidates[0] || excerpt);

    // Load local quiz mastered state
    try {
      const mastered = JSON.parse(localStorage.getItem(QUIZ_STORAGE_KEY) || '[]');
      if (Array.isArray(mastered) && mastered.includes(slug)) {
        setQuizClaimed(true);
      } else {
        setQuizClaimed(false);
      }
      const savedReacts = JSON.parse(localStorage.getItem(REACTION_STORAGE_KEY) || '{}');
      setReactedKeys(Array.isArray(savedReacts[slug]) ? savedReacts[slug] : []);
    } catch {
      setQuizClaimed(false);
      setReactedKeys([]);
    }

    // Load server engagement (reactions, comments, quizClaimed) with offline fallback
    let cancelled = false;
    apiFetch(`/api/journal/${encodeURIComponent(slug)}/engagement`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        if (data.reactions) {
          setReactions({
            coffee: Number(data.reactions.coffee ?? 12),
            fire: Number(data.reactions.fire ?? 8),
            bulb: Number(data.reactions.bulb ?? 15),
          });
        }
        if (Array.isArray(data.comments)) {
          setComments(data.comments);
        }
        if (data.quizClaimed) {
          setQuizClaimed(true);
        }
      })
      .catch(() => {
        // Fallback from localStorage comments if static mode
        try {
          const localComments = JSON.parse(localStorage.getItem(`roar_comments_${slug}`) || '[]');
          if (!cancelled && Array.isArray(localComments)) setComments(localComments);
        } catch {
          // ignore
        }
      });

    return () => {
      cancelled = true;
    };
  }, [slug, apiFetch, quoteCandidates, excerpt]);

  const handleReact = async (reaction: 'coffee' | 'fire' | 'bulb') => {
    if (reactedKeys.includes(reaction)) {
      showToast(t('Bạn đã thả cảm xúc này cho bài viết rồi', 'You already reacted to this article'));
      return;
    }
    const nextReacted = [...reactedKeys, reaction];
    setReactedKeys(nextReacted);
    setReactions((prev) => ({ ...prev, [reaction]: prev[reaction] + 1 }));
    try {
      const saved = JSON.parse(localStorage.getItem(REACTION_STORAGE_KEY) || '{}');
      saved[slug] = nextReacted;
      localStorage.setItem(REACTION_STORAGE_KEY, JSON.stringify(saved));
    } catch {
      // ignore
    }

    try {
      const res = await apiFetch(`/api/journal/${encodeURIComponent(slug)}/react`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reaction }),
      });
      if (res.ok) {
        const data = await res.json();
        if (typeof data.count === 'number') {
          setReactions((prev) => ({ ...prev, [reaction]: data.count }));
        }
      }
    } catch {
      // keep optimistic count
    }
  };

  const handleClaimQuizPoints = async () => {
    if (quizClaimed || quizScore < 2) return;
    setQuizClaiming(true);
    try {
      if (user) {
        const res = await apiFetch(`/api/journal/${encodeURIComponent(slug)}/quiz-claim`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ score: quizScore }),
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.ok) {
          setQuizClaimed(true);
          try {
            const mastered = JSON.parse(localStorage.getItem(QUIZ_STORAGE_KEY) || '[]');
            if (!mastered.includes(slug)) {
              localStorage.setItem(QUIZ_STORAGE_KEY, JSON.stringify([...mastered, slug]));
            }
          } catch {
            // ignore
          }
          await refreshUser().catch(() => {});
          showToast(
            data.alreadyClaimed
              ? t('Bạn đã nhận điểm Quiz bài này trước đó.', 'You already claimed points for this article.')
              : t('Xuất sắc! +15 điểm ROAR đã cộng vào ví thành viên.', 'Awesome! +15 ROAR points credited to your wallet.')
          );
          return;
        }
      }

      // Guest or static preview mastery stamp
      setQuizClaimed(true);
      try {
        const mastered = JSON.parse(localStorage.getItem(QUIZ_STORAGE_KEY) || '[]');
        if (!mastered.includes(slug)) {
          localStorage.setItem(QUIZ_STORAGE_KEY, JSON.stringify([...mastered, slug]));
        }
      } catch {
        // ignore
      }
      showToast(
        user
          ? t('Đã lưu thành tích hoàn thành Quiz!', 'Saved your quiz mastery!')
          : t('Đã lưu dấu Quiz! Đăng nhập thành viên để nhận +15 điểm ROAR vào ví.', 'Quiz mastered! Sign in to credit +15 ROAR points to your wallet.')
      );
    } finally {
      setQuizClaiming(false);
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commentBody.trim();
    if (trimmed.length < 3) {
      showToast(t('Vui lòng viết ít nhất 3 ký tự', 'Please enter at least 3 characters'));
      return;
    }
    setSubmittingComment(true);
    try {
      const res = await apiFetch(`/api/journal/${encodeURIComponent(slug)}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          body: trimmed,
          authorName: user?.fullName || commentAuthor.trim() || t('Độc giả ROAR', 'ROAR Reader'),
          favoriteProduct,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.comment) {
          setComments((prev) => [data.comment, ...prev]);
          setCommentBody('');
          setFavoriteProduct('');
          showToast(t('Đã đăng bình luận của bạn!', 'Your comment has been posted!'));
          return;
        }
      }
      // Static fallback
      const localItem: ArticleComment = {
        id: Date.now(),
        author_name: user?.fullName || commentAuthor.trim() || t('Độc giả ROAR', 'ROAR Reader'),
        author_badge: user ? 'ROAR Member' : 'Coffee Reader',
        favorite_product: favoriteProduct,
        body: trimmed,
        created_at: new Date().toISOString().slice(0, 16).replace('T', ' '),
      };
      setComments((prev) => {
        const next = [localItem, ...prev];
        try {
          localStorage.setItem(`roar_comments_${slug}`, JSON.stringify(next.slice(0, 20)));
        } catch {
          // ignore
        }
        return next;
      });
      setCommentBody('');
      setFavoriteProduct('');
      showToast(t('Đã đăng bình luận của bạn!', 'Your comment has been posted!'));
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleDownloadQuotePng = () => {
    const activeQuote = (quoteText || excerpt || title).trim();
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Deep ROAR forest backdrop
    const grad = ctx.createLinearGradient(0, 0, 1080, 1080);
    grad.addColorStop(0, '#003B1E');
    grad.addColorStop(0.55, '#00552B');
    grad.addColorStop(1, '#0A2217');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1080);

    // Subtle editorial gold frame
    ctx.strokeStyle = 'rgba(198, 166, 103, 0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(56, 56, 968, 968);

    // Header label
    ctx.fillStyle = '#C6A667';
    ctx.font = '700 26px system-ui, -apple-system, sans-serif';
    ctx.fillText(`ROAR COFFEE® JOURNAL${code ? `  ·  ${code}` : ''}`, 110, 145);

    // Large quote mark
    ctx.fillStyle = 'rgba(198, 166, 103, 0.28)';
    ctx.font = '700 160px Georgia, serif';
    ctx.fillText('“', 100, 310);

    // Quote body
    ctx.fillStyle = '#F8F5EF';
    ctx.font = '600 44px Georgia, "Times New Roman", serif';
    const lines = wrapCanvasLines(ctx, activeQuote, 850, 8);
    let y = 355;
    for (const line of lines) {
      ctx.fillText(line, 110, y);
      y += 66;
    }

    // Divider hairline
    ctx.fillStyle = 'rgba(198, 166, 103, 0.5)';
    ctx.fillRect(110, 845, 180, 3);

    // Article title & brand footer
    ctx.fillStyle = '#E6DFD2';
    ctx.font = '600 26px system-ui, -apple-system, sans-serif';
    const titleLines = wrapCanvasLines(ctx, title, 850, 2);
    ctx.fillText(titleLines[0] || '', 110, 900);
    if (titleLines[1]) ctx.fillText(titleLines[1], 110, 936);

    ctx.fillStyle = '#C6A667';
    ctx.font = '700 22px monospace';
    ctx.fillText('roarcoffee.vn  ·  R–O–A–R  ·  KHƠI BẢN LĨNH, ĐẬM CHẤT RIÊNG', 110, 985);

    const link = document.createElement('a');
    link.download = `roar-quote-${slug.slice(0, 40)}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    showToast(t('Đã tải ảnh Quote Card ROAR (1080×1080 PNG)!', 'Downloaded ROAR Quote Card (1080×1080 PNG)!'));
  };

  const handleCopyQuote = async () => {
    const activeQuote = (quoteText || excerpt).trim();
    const ok = await copyShareText(`"${activeQuote}" — ${title} (ROAR COFFEE® · roarcoffee.vn/journal/${slug})`);
    if (ok) {
      showToast(t('Đã sao chép trích dẫn!', 'Quote copied to clipboard!'));
    }
  };

  return (
    <div className="space-y-5">
      {/* 1. 1-Click Shoppable Recipe Bundle */}
      {bundleProducts.length > 0 && (
        <section className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#00552B]/20 dark:border-[#C6A667]/25 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>{t('Pha chuẩn vị như bài viết · 1 chạm', 'Brew This Guide · 1-Click Kit')}</span>
              </p>
              <h3 className="text-base sm:text-lg font-bold text-[#202020] dark:text-[#F1EFEA] mt-0.5">
                {t('Trọn bộ nguyên liệu ROAR gợi ý cho công thức này', 'Curated ROAR Ingredients for This Guide')}
              </h3>
            </div>
            <button
              type="button"
              onClick={handleAddBundleToCart}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>
                {t(`Thêm trọn bộ (${bundleProducts.length} món)`, `Add Full Kit (${bundleProducts.length})`)} ·{' '}
                <span className="tabular-nums">{formatPrice(bundleTotalVnd)}</span>
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {bundleProducts.map((p) => {
              const v = p.variants?.[0];
              const priceVnd = v?.priceVnd ?? p.price_vnd;
              return (
                <Link
                  key={p.id}
                  to={localePath(`/product/${p.slug}`)}
                  className="flex items-center gap-3 p-2.5 rounded-xl bg-[#F8F5EF]/80 dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 hover:border-[#00552B] dark:hover:border-[#C6A667] transition-colors"
                >
                  <div className="w-14 h-14 rounded-lg overflow-hidden shrink-0 bg-white dark:bg-[#16221C]">
                    <MediaImage
                      imageKey={v?.imageKey || p.image_key}
                      alt={lang === 'vi' ? p.name_vi : p.name_en}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA] truncate">
                      {lang === 'vi' ? p.name_vi : p.name_en}
                    </p>
                    <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 truncate">
                      {v?.label || (lang === 'vi' ? p.roast_profile_vi : p.roast_profile_en)}
                    </p>
                    <p className="text-xs font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums mt-0.5">
                      {formatPrice(priceVnd, v?.priceUsd ?? p.price_usd)}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. Inline 3-Question Knowledge Mini-Quiz (+15 ROAR Points) */}
      <section className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/12 dark:border-white/12 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5" />
              <span>{t('Kiểm tra nhanh 3 câu · +15 điểm ROAR', '3-Question Quick Quiz · +15 ROAR Points')}</span>
            </p>
            <h3 className="text-base font-bold text-[#202020] dark:text-[#F1EFEA]">
              {quizClaimed
                ? t('Bạn đã hoàn thành Quiz bài viết này', 'You have completed this article quiz')
                : t('Đọc xong nhớ lâu hơn — trả lời đúng từ 2/3 câu để nhận thưởng điểm', 'Lock in what you learned — score 2/3 or higher to earn points')}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setQuizOpen((o) => !o)}
            className="px-3.5 py-2 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#00552B]/25 dark:border-[#C6A667]/30 text-xs font-bold text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B] hover:text-white transition-colors cursor-pointer"
          >
            {quizOpen
              ? t('Thu gọn Quiz', 'Hide Quiz')
              : quizClaimed
              ? t('Xem lại câu hỏi', 'Review Quiz')
              : t('Bắt đầu Quiz (30 giây)', 'Start Quiz (30s)')}
          </button>
        </div>

        {quizOpen && (
          <div className="space-y-4 pt-2 border-t border-[#202020]/10 dark:border-white/10">
            {quizQuestions.map((q, qIdx) => {
              const chosen = quizAnswers[qIdx];
              const isAnswered = typeof chosen === 'number';
              const isCorrect = chosen === q.correctIndex;
              const opts = lang === 'vi' ? q.optionsVi : q.optionsEn;
              return (
                <div key={qIdx} className="space-y-2">
                  <p className="text-sm font-semibold text-[#202020] dark:text-[#F1EFEA]">
                    <span className="font-mono text-[#00552B] dark:text-[#C6A667] mr-1.5">0{qIdx + 1}.</span>
                    {lang === 'vi' ? q.qVi : q.qEn}
                  </p>
                  <div className="grid grid-cols-1 gap-1.5">
                    {opts.map((opt, optIdx) => {
                      const selected = chosen === optIdx;
                      const showRight = isAnswered && optIdx === q.correctIndex;
                      const showWrong = isAnswered && selected && !isCorrect;
                      return (
                        <button
                          key={optIdx}
                          type="button"
                          onClick={() => setQuizAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))}
                          className={`text-left px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                            showRight
                              ? 'bg-[#00552B]/10 dark:bg-[#00552B]/30 border-[#00552B] text-[#00552B] dark:text-[#A9E5C1] font-semibold'
                              : showWrong
                              ? 'bg-red-50 dark:bg-red-950/30 border-red-400 text-red-700 dark:text-red-300'
                              : 'bg-[#F8F5EF]/60 dark:bg-[#0E1512] border-[#202020]/10 dark:border-white/10 text-[#202020]/85 dark:text-[#F1EFEA]/85 hover:border-[#00552B]/50'
                          }`}
                        >
                          <span>{opt}</span>
                          {showRight && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                          {showWrong && <XCircle className="w-4 h-4 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                  {isAnswered && (
                    <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 pl-1">
                      {lang === 'vi' ? q.explainVi : q.explainEn}
                    </p>
                  )}
                </div>
              );
            })}

            {quizFinished && (
              <div className="pt-3 border-t border-[#202020]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] tabular-nums">
                  {t(`Kết quả: ${quizScore}/${quizQuestions.length} câu đúng`, `Score: ${quizScore}/${quizQuestions.length} correct`)}
                </div>
                {quizClaimed ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#00552B] dark:text-[#C6A667]">
                    <Check className="w-4 h-4" />
                    {t('Đã ghi nhận hoàn thành Quiz', 'Quiz reward claimed')}
                  </span>
                ) : quizScore >= 2 ? (
                  <button
                    type="button"
                    disabled={quizClaiming}
                    onClick={handleClaimQuizPoints}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#C6A667]" />
                    <span>
                      {quizClaiming
                        ? t('Đang cộng điểm...', 'Crediting...')
                        : user
                        ? t('Nhận +15 điểm ROAR', 'Claim +15 ROAR Points')
                        : t('Lưu dấu Quiz (+15đ khi đăng nhập)', 'Save Quiz Stamp (+15 pts when signed in)')}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setQuizAnswers({})}
                    className="px-3.5 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] cursor-pointer"
                  >
                    {t('Làm lại để đạt ≥ 2/3 câu', 'Try again for ≥ 2/3')}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 3. Reactions, Quote Card Studio & Community Comments */}
      <section className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/12 dark:border-white/12 p-5 space-y-5">
        {/* Reaction Bar + Quote Card Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { key: 'coffee', labelVi: 'Đúng gu', labelEn: 'My Taste', icon: <Coffee className="w-3.5 h-3.5" /> },
                { key: 'fire', labelVi: 'Rất hay', labelEn: 'Great Read', icon: <Flame className="w-3.5 h-3.5" /> },
                { key: 'bulb', labelVi: 'Mới biết', labelEn: 'TIL', icon: <Lightbulb className="w-3.5 h-3.5" /> },
              ] as const
            ).map((item) => {
              const active = reactedKeys.includes(item.key);
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleReact(item.key)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#00552B] border-[#00552B] text-white'
                      : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/12 dark:border-white/12 text-[#202020] dark:text-[#F1EFEA] hover:border-[#00552B] dark:hover:border-[#C6A667]'
                  }`}
                >
                  {item.icon}
                  <span>{lang === 'vi' ? item.labelVi : item.labelEn}</span>
                  <span className="font-mono tabular-nums opacity-80">{reactions[item.key]}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setQuoteStudioOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#C6A667]/50 bg-[#C6A667]/12 text-xs font-bold text-[#202020] dark:text-[#C6A667] hover:bg-[#C6A667]/25 transition-colors cursor-pointer"
          >
            <Quote className="w-3.5 h-3.5" />
            <span>{t('Tạo ảnh trích dẫn ROAR', 'Create ROAR Quote Card')}</span>
          </button>
        </div>

        {/* Quote Card Studio */}
        {quoteStudioOpen && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-xl bg-[#F8F5EF]/80 dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10">
            <div className="rounded-xl bg-gradient-to-br from-[#003B1E] via-[#00552B] to-[#0A2217] p-5 text-[#F8F5EF] border border-[#C6A667]/45 flex flex-col justify-between min-h-[210px]">
              <div className="text-[10px] font-bold tracking-widest uppercase text-[#C6A667]">
                ROAR COFFEE® JOURNAL {code ? `· ${code}` : ''}
              </div>
              <p className="font-serif text-sm sm:text-base leading-relaxed my-3">
                “{quoteText || excerpt}”
              </p>
              <div className="pt-2 border-t border-[#C6A667]/35 flex items-center justify-between text-[10px] text-[#C6A667] font-mono">
                <span className="truncate max-w-[65%]">{title}</span>
                <span>roarcoffee.vn</span>
              </div>
            </div>

            <div className="space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Chọn câu trích dẫn nổi bật hoặc tự sửa:', 'Pick a highlight or customize:')}
                </p>
                {quoteCandidates.length > 1 && (
                  <div className="flex flex-wrap gap-1.5">
                    {quoteCandidates.map((cand, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setQuoteText(cand)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                          quoteText === cand
                            ? 'bg-[#00552B] text-white border-[#00552B]'
                            : 'bg-white dark:bg-[#16221C] border-[#202020]/15 dark:border-white/15 text-[#202020]/75 dark:text-[#F1EFEA]/75'
                        }`}
                      >
                        {t(`Câu #${idx + 1}`, `Quote #${idx + 1}`)}
                      </button>
                    ))}
                  </div>
                )}
                <textarea
                  value={quoteText}
                  onChange={(e) => setQuoteText(e.target.value.slice(0, 220))}
                  rows={3}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/15 dark:border-white/15 text-xs text-[#202020] dark:text-[#F1EFEA] focus:outline-none focus:border-[#00552B]"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleDownloadQuotePng}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t('Tải ảnh PNG (1080×1080)', 'Download PNG (1080×1080)')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyQuote}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{t('Chép chữ', 'Copy Text')}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Community Comments */}
        <div className="pt-4 border-t border-[#202020]/10 dark:border-white/10 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              <span>
                {t('Góc trao đổi cùng cộng đồng ROAR', 'ROAR Reader Discussion')}{' '}
                <span className="font-mono tabular-nums text-xs text-[#202020]/55 dark:text-[#F1EFEA]/55">
                  ({comments.length})
                </span>
              </span>
            </h3>
          </div>

          <form onSubmit={handlePostComment} className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {!user && (
                <input
                  type="text"
                  value={commentAuthor}
                  onChange={(e) => setCommentAuthor(e.target.value)}
                  maxLength={60}
                  placeholder={t('Tên của bạn (tùy chọn)', 'Your name (optional)')}
                  className="px-3 py-2 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/12 dark:border-white/12 text-xs text-[#202020] dark:text-[#F1EFEA] focus:outline-none focus:border-[#00552B]"
                />
              )}
              <select
                value={favoriteProduct}
                onChange={(e) => setFavoriteProduct(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/12 dark:border-white/12 text-xs text-[#202020] dark:text-[#F1EFEA] focus:outline-none focus:border-[#00552B]"
              >
                <option value="">{t('Gắn gu ROAR yêu thích (tùy chọn)', 'Tag favorite ROAR coffee (optional)')}</option>
                {products.slice(0, 12).map((p) => (
                  <option key={p.id} value={lang === 'vi' ? p.name_vi : p.name_en}>
                    {lang === 'vi' ? p.name_vi : p.name_en}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
                maxLength={400}
                placeholder={t(
                  'Chia sẻ mẹo pha, cảm nhận hương vị hoặc câu hỏi của bạn về bài viết này...',
                  'Share your brew tweak, tasting note, or question on this guide...'
                )}
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/12 dark:border-white/12 text-xs sm:text-sm text-[#202020] dark:text-[#F1EFEA] focus:outline-none focus:border-[#00552B]"
              />
              <button
                type="submit"
                disabled={submittingComment}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold transition-colors cursor-pointer shrink-0 disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{t('Gửi', 'Post')}</span>
              </button>
            </div>
          </form>

          {comments.length > 0 ? (
            <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
              {comments.map((c) => (
                <div
                  key={c.id}
                  className="p-3 rounded-xl bg-[#F8F5EF]/70 dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/8 space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#202020] dark:text-[#F1EFEA]">{c.author_name}</span>
                      <span className="text-[#00552B] dark:text-[#C6A667] font-semibold">{c.author_badge}</span>
                      {c.favorite_product && (
                        <span className="text-[#202020]/55 dark:text-[#F1EFEA]/55">· {c.favorite_product}</span>
                      )}
                    </div>
                    <span className="font-mono text-[#202020]/45 dark:text-[#F1EFEA]/45">
                      {String(c.created_at || '').slice(0, 10)}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#202020]/85 dark:text-[#F1EFEA]/85 leading-relaxed">
                    {c.body}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#202020]/55 dark:text-[#F1EFEA]/55">
              {t('Hãy là người đầu tiên chia sẻ cảm nhận hoặc mẹo pha cho bài viết này!', 'Be the first to share your brew tip or note on this guide!')}
            </p>
          )}
        </div>
      </section>
    </div>
  );
};
