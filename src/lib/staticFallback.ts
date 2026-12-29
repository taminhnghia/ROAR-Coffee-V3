import type { Product, CmsPageData, CoffeeOrigin, Personality } from '../context/StoreContext';
import type { BrewingHandbookArticle } from '../data/brewingHandbook';
import { standardizeCoffeeProductName } from './coffeeProductNaming';
import { productHasCategory, resolveProductCategories } from './productCategories';

interface SnapshotFile {
  version: number;
  exportedAt: string;
  tables: {
    products: any[];
    coffee_origins: any[];
    personalities: any[];
    cms_pages: any[];
    journal_articles: any[];
    brewing_handbook_articles?: any[];
    promotions: any[];
    membership_tiers: any[];
    loyalty_settings: any[];
    site_settings: Array<{ key: string; value: string }>;
    media_assets: any[];
    game_configs?: any[];
    game_rewards?: any[];
    combos?: any[];
    roast_batches?: any[];
    inventory_logs?: any[];
    crm_automation_rules?: any[];
    crm_automation_runs?: any[];
  };
}

let cachedSnapshotPromise: Promise<SnapshotFile | null> | null = null;

async function fetchJsonSafe(url: string): Promise<any | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) return null;
    return await res.json();
  } catch {
    return null;
  }
}

const SNAPSHOT_CACHE_BUSTER = '20261209-59';

export async function loadStaticSnapshot(): Promise<SnapshotFile | null> {
  if (!cachedSnapshotPromise) {
    cachedSnapshotPromise = fetch(`/roar-snapshot.json?v=${SNAPSHOT_CACHE_BUSTER}`, { cache: 'no-store' })
      .catch(() => fetch('/roar-snapshot.json', { cache: 'no-store' }))
      .then((res) => (res.ok ? (res.json() as Promise<SnapshotFile>) : null))
      .then((data) => {
        if (!data) {
          cachedSnapshotPromise = null;
        }
        return data;
      })
      .catch(() => {
        cachedSnapshotPromise = null;
        return null;
      });
  }
  return cachedSnapshotPromise;
}

function safeParseJson<T>(raw: string | undefined | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function mapProductRow(p: any): Product {
  const normalized = standardizeCoffeeProductName(p);
  return {
    ...normalized,
    categories: resolveProductCategories(normalized),
    barcode: normalized.barcode || '',
    blend_summary_vi: normalized.blend_public ? normalized.blend_summary_vi : 'Tỷ lệ phối trộn bảo mật nội bộ',
    blend_summary_en: normalized.blend_public ? normalized.blend_summary_en : 'Confidential proprietary blend ratio',
    brewing_methods: Array.isArray(normalized.brewing_methods) ? normalized.brewing_methods : safeParseJson(normalized.brewing_methods_json, []),
    variants: Array.isArray(normalized.variants) ? normalized.variants : safeParseJson(normalized.variants_json, []),
    pricing_tiers: Array.isArray(normalized.pricing_tiers) ? normalized.pricing_tiers : safeParseJson(normalized.pricing_tiers_json, []),
    packaging_options: Array.isArray(normalized.packaging_options) ? normalized.packaging_options : safeParseJson(normalized.packaging_options_json, []),
    gallery_images: Array.isArray(normalized.gallery_images) ? normalized.gallery_images : safeParseJson(normalized.gallery_images_json, []),
  };
}

const PRO_PERSONALITY_COPY: Record<
  string,
  Pick<
    Personality,
    | 'traits_vi'
    | 'traits_en'
    | 'story_vi'
    | 'story_en'
    | 'product_association_vi'
    | 'product_association_en'
    | 'associated_product_slug'
  >
> = {
  tiger: {
    traits_vi: 'Uy Lực Khai Nguyên · Quyết Đoán · Kỷ Luật Thép · Tiên Phong',
    traits_en: 'Primal Authority · Iron Discipline · Decisive Power · Vanguard',
    story_vi:
      'Trước khi tia nắng bình minh đầu tiên xé toạc màn sương dày trên sườn đất đỏ bazan Tây Nguyên, Chúa Sơn Lâm đã định đoạt trọn vẹn lãnh địa bằng sự tĩnh lặng đầy uy lực. Kẻ mang khí chất Hổ không bao giờ cần tiếng vỗ tay ồn ào để chứng minh vị thế — sức mạnh tối thượng nằm ở kỷ luật thép, ánh nhìn không dao động và cú ra đòn dứt khoát đúng thời khắc sinh tử.\n\nI. Huyền Tích Đại Ngàn — Tiếng Gầm Của Đỉnh Bình Minh\nGiữa những cánh rừng già Đắk Lắk nơi mạch đất núi lửa hàng triệu năm lắng tụ khoáng chất, cây cà phê Robusta cắm rễ sâu qua từng tầng đá ong để trụ vững trước nắng gió khắc nghiệt. Hổ sinh ra từ chính tinh thần sinh tồn mãnh liệt ấy: lặng lẽ tích tụ nội lực trong bóng râm, rèn giũa từng nhịp thở đều đặn, để rồi khi bước ra ánh sáng là toàn bộ khu rừng phải nghiêng mình lắng nghe.\n\nII. Khí Chất & Bản Lĩnh — Người Mở Đường Không Thỏa Hiệp\nLinh vật Hổ là tấm gương phản chiếu những nhà sáng lập, chiến binh thương trường và những con người đặt tiêu chuẩn kỷ luật lên trên sự dễ dãi. Họ không chờ đợi thời cơ thuận lợi mới bắt đầu; họ tự tay khai phá lối đi giữa địa hình hiểm trở nhất, gánh vác áp lực lớn nhất và biến thử thách thành bàn đạp cho những bước nhảy vọt không thể cản phá.\n\nIII. Nghệ Thuật Rang & Hợp Âm Hương Vị — ROAR COFFEE ĐẬM\nToàn bộ uy lực ấy được nghệ nhân rang ROAR COFFEE® cô đọng trong ROAR COFFEE ĐẬM: những lô Robusta sàng tuyển từ thủ phủ Buôn Ma Thuột – Đắk Lắk được rang mộc ở ngưỡng Full City+ kiểm soát chính xác đến từng giây sau tiếng nổ thứ nhất. Khi giọt chiết xuất đặc sánh rơi xuống đáy ly, tầng hương sô-cô-la đen 75%, đường nâu thắng caramel cháy cạnh và cacao rang bùng nổ mạnh mẽ, nâng đỡ bởi thể chất (body) dày quánh như nhung đen. Điểm khác biệt đẳng cấp nằm ở vị đắng trầm hùng, sạch sâu chứ không hề gắt khét — để lại dư vị ngọt ấm và cơn sóng tỉnh táo lan tỏa tức thì.\n\nIV. Nghi Thức Thưởng Thức & Tuyên Ngôn\nMột ly đen đá đậm đặc hoặc Phin cô đặc lúc 6 giờ sáng trước phiên họp chiến lược trọng đại hay trước khi mở màn một ngày chinh phục mới. Hãy nâng tách ROAR Đậm như lời tuyên thệ của riêng bạn: tĩnh tại trước giông bão, quyết liệt khi hành động, và luôn đứng ở tuyến đầu dẫn lối.',
    story_en:
      'Long before the first golden shaft of dawn pierces the highland mist over Vietnam’s red basalt plateaus, the Tiger has already claimed its dominion in focused silence. True strength never begs for applause—it lives in iron discipline, unblinking clarity, and decisive execution at the exact hour that decides everything.\n\nI. Highland Chronicle — The Roar Before Sunrise\nAcross the volcanic red soil of Dak Lak, where ancient lava beds feed highland roots through scorching dry seasons and monsoon storms, Robusta trees forge an unbreakable character. The Tiger archetype rises from this exact crucible of endurance: gathering coiled power in stillness until a single stride commands the entire valley.\n\nII. Character & Ethos — The Uncompromising Vanguard\nThe Tiger mirrors founders, frontline commanders, and relentless builders who hold personal discipline higher than comfort. They never wait for calm weather to march forward; they carve roads through uncharted terrain, shoulder the heaviest decisions, and convert pressure into unmistakable momentum.\n\nIII. Roast Architecture & Sensory Symphony — ROAR COFFEE ĐẬM\nEvery ounce of that inner force lives inside ROAR COFFEE ĐẬM. Carefully screened Dak Lak highland Robusta follows a calibrated Full City+ thermal curve, stopping with surgical precision to unlock 75% dark cacao, toasted brown-sugar caramel, and a dense, velvety full body. Instead of scorched harshness, each sip delivers clean authority, deep chocolate resonance, and an electrifying wave of clarity.\n\nIV. Ritual & Manifesto\nBrew it strong over crystal ice or in a concentrated Phin at 6:00 AM before high-stakes negotiations or marathon creative sprints. Raise the Tiger crest as your daily vow: composed in preparation, fearless in action, and forever first across the line.',
    product_association_vi: 'ROAR COFFEE ĐẬM',
    product_association_en: 'ROAR COFFEE ĐẬM',
    associated_product_slug: 'roar-dam-bold',
  },
  lion: {
    traits_vi: 'Vương Giả Tĩnh Tại · Uy Nghi · Chuẩn Mực · Hồn Cốt Di Sản',
    traits_en: 'Sovereign Poise · Dignified Authority · Mastery · Timeless Heritage',
    story_vi:
      'Bậc quân vương đích thực chưa từng bị cuốn vào nhịp hối hả của đám đông. Uy nghi của Sư Tử nằm ở cốt cách đĩnh đạc, sự điềm tĩnh giữa tâm bão và sức nặng của một tầm vóc đủ khả năng neo giữ niềm tin cho cả một vương triều. Trong vũ trụ ROAR COFFEE®, Sư Tử là người gác đền của nghi thức cà phê Phin truyền thống Việt Nam — nơi từng giọt rơi chậm rãi chính là thước đo của chiều sâu tư duy.\n\nI. Huyền Tích Vương Giả — Nghệ Thuật Của Sự Chờ Đợi\nTừ hơn một thế kỷ nay, chiếc Phin nhôm nhỏ bé đã trở thành biểu tượng văn hóa không thể thay thế trên mọi góc phố Việt Nam. Sư Tử không chinh phục thế giới bằng sự nóng vội; ngài quan sát toàn cảnh từ đỉnh đồi cao, lắng nghe nhịp chảy của thời gian qua từng giọt cà phê óng ánh nhỏ xuống đáy ly thủy tinh — chậm rãi, đều đặn và đầy tự tôn.\n\nII. Khí Chất & Bản Lĩnh — Bậc Thầy Của Trật Tự & Tầm Vóc\nNhững người mang bản sắc Sư Tử là những nhà lãnh đạo bẩm sinh, những người đứng đầu gia tộc, doanh nghiệp và các đội ngũ kiến tạo giá trị bền vững. Họ mang lại cảm giác vững chãi ngay khi bước vào căn phòng: điềm đạm lắng nghe mọi góc nhìn, sắc bén tổng hợp đại cục và đưa ra quyết định mang tính định hướng dài hạn.\n\nIII. Nghệ Thuật Rang & Hợp Âm Hương Vị — ROAR COFFEE PHIN\nGắn liền với ROAR COFFEE PHIN, công thức phối trộn kinh điển kết hợp độ đầm chắc của Robusta Tây Nguyên chín cây cùng hạt Culi đơn nhân tuyển chọn giàu dưỡng chất. Qua dải rang Medium-Dark chuẩn xác, mỗi giọt Phin mở ra mùi thơm quyến rũ của ca cao rang nguyên chất, gỗ tuyết tùng trầm ấm, kẹo bơ cứng và hậu ngọt tròn trịa kéo dài. Khi uống đen không đường, cấu trúc vị cân bằng trang trọng; khi hòa cùng sữa đặc có đường và đá già, nó hóa thân thành ly Cà Phê Sữa Đá kinh điển đậm đà không thể chối từ.\n\nIV. Nghi Thức Thưởng Thức & Tuyên Ngôn\nHãy dành trọn 5 phút buổi sáng không màn hình, không vội vã — rót 25ml nước sôi 92°C ủ nở lớp bột cà phê thơm lừng, rồi lặng nhìn từng giọt vàng nâu lắng đọng. Đó là khoảng lặng vương giả để người dẫn dắt nhìn rõ toàn bộ bàn cờ lớn trước khi định đoạt ngày mới.',
    story_en:
      'True royalty never surrenders to the frantic tempo of the crowd. The Lion’s dominion lies in unshakable composure, majestic stillness at the eye of the storm, and a presence substantial enough to anchor an entire enterprise. Within ROAR COFFEE®, the Lion stands guardian over Vietnam’s classic Phin filter ritual—where patience itself becomes an exercise in statesmanship.\n\nI. Sovereign Chronicle — The Discipline of Time\nFor more than a century, the humble stainless Phin has shaped Vietnam’s contemplative morning rhythm. The Lion never rushes the crown; watching from the highland crest, it honors every deliberate amber drop gathering slowly inside the glass—measured, stately, and proud.\n\nII. Character & Ethos — Custodians of Order and Legacy\nThose aligned with the Lion are natural stewards, executives, and mentors who build institutions meant to endure across generations. Their arrival calms turbulent rooms: listening with breadth, synthesizing complexity, and speaking only when their verdict settles the path ahead.\n\nIII. Roast Architecture & Sensory Symphony — ROAR COFFEE PHIN\nPaired with ROAR COFFEE PHIN, this heritage architecture unites full-bodied Central Highlands Robusta with rounded, sun-ripened Culi Peaberry. Roasted to a balanced Medium-Dark sheen, it releases warm roasted cacao, aromatic cedarwood, and butterscotch sweetness. Savored black, it carries regal structure; stirred with condensed milk over ice, it elevates traditional Cà Phê Sữa Đá into an unforgettable signature.\n\nIV. Ritual & Manifesto\nClaim five unhurried morning minutes free of screens—bloom the grounds with 92°C water and watch each slow drop build quiet depth. Great leadership begins in stillness before it resounds in action.',
    product_association_vi: 'ROAR COFFEE PHIN',
    product_association_en: 'ROAR COFFEE PHIN',
    associated_product_slug: 'roar-phin-heritage',
  },
  fox: {
    traits_vi: 'Mưu Lược Tinh Anh · Nhạy Bén · Sáng Tạo · Chuẩn Xác Hiện Đại',
    traits_en: 'Tactical Brilliance · Creative Agility · Urban Wit · Precision',
    story_vi:
      'Trong kỷ nguyên mà luật chơi đổi thay từng giờ và thông tin cuộn chảy như thác lũ, lợi thế tuyệt đối không thuộc về kẻ to lớn nhất mà thuộc về khối óc đọc được chuyển động vi tế trước khi phần còn lại kịp nhận ra. Cáo là hiện thân của trí tuệ sắc sảo, khả năng xoay chuyển linh hoạt và gu thẩm mỹ hiện đại không ngừng tái định nghĩa giới hạn.\n\nI. Huyền Tích Bóng Rừng Sương — Bản Năng Của Bậc Quân Sư\nKhi ánh đèn thành phố lên cao cũng là lúc những ý tưởng đột phá nhất nảy mầm. Trong truyền thuyết phương Đông lẫn phương Tây, Cáo luôn là biểu tượng của bậc quân sư tinh anh: bước chân êm không để lại dấu vết, đôi mắt đọc vị mọi biến số và khả năng tìm ra lời giải thanh lịch nhất cho những bài toán hóc búa nhất.\n\nII. Khí Chất & Bản Lĩnh — Thế Hệ Kiến Tạo & Nghệ Nhân Hiện Đại\nBiểu tượng Cáo sinh ra cho các nhà thiết kế, kiến trúc sư, kỹ sư công nghệ, doanh nhân khởi nghiệp và những Barista hiện đại đầy đam mê. Họ yêu tốc độ nhưng không bao giờ đánh đổi sự tinh xảo; họ biến áp suất, nhiệt độ và thời gian thành sân chơi của những sáng tạo bất ngờ và phong cách sống đầy cá tính.\n\nIII. Nghệ Thuật Rang & Hợp Âm Hương Vị — ROAR COFFEE ESPRESSO\nROAR COFFEE ESPRESSO được thiết kế với độ chính xác như một cỗ máy đồng hồ Thụy Sĩ dành riêng cho bản sắc Cáo. Dải rang Medium-Dark cân bằng khéo léo giữa độ chua thanh lịch của Arabica cao nguyên Lâm Đồng và nền thể chất dày mượt từ Robusta tuyển chọn. Khi chiết xuất chuẩn 18g bột ở áp suất 9 bar trong đúng 28 giây (tỷ lệ 1:2), tách Espresso tỏa sáng với lớp crema hạt dẻ mịn màng, bùng mở nốt hạnh nhân rang giòn, bơ caramel mặn và sô-cô-la sữa ngọt thanh.\n\nIV. Nghi Thức Thưởng Thức & Tuyên Ngôn\nMột shot Double Espresso gọn ghẽ khởi động buổi brainstorm sáng, một ly Flat White mịn lụa cho cuộc gặp đối tác chiều, hay một ly Espresso Tonic cam vàng bùng nổ cảm hứng. Với Cáo, sáng tạo không phải khoảnh khắc ngẫu hứng — đó là nghệ thuật làm chủ từng chi tiết nhỏ nhất.',
    story_en:
      'In an era where playbooks rewrite themselves overnight, lasting advantage belongs not to the loudest giant, but to sharp minds that detect subtle patterns before anyone else notices. The Fox incarnates tactical brilliance, creative agility, and contemporary taste that continually redefines the frontier.\n\nI. Chronicle of the Shifting Horizon — The Strategist’s Instinct\nAcross Eastern lore and modern fable alike, the Fox is revered as the agile master strategist: moving lightly across complex terrain, reading hidden variables at a glance, and discovering the most elegant breakthrough where others see only dead ends.\n\nII. Character & Ethos — The Modern Creators and Craftspeople\nThe Fox belongs to designers, architects, engineers, creative directors, and progressive baristas. They embrace velocity without sacrificing finesse—transforming pressure, grind geometry, and timing into a playground for bold ideas.\n\nIII. Roast Architecture & Sensory Symphony — ROAR COFFEE ESPRESSO\nEngineered with Swiss-watch precision, ROAR COFFEE ESPRESSO balances luminous Lam Dong highland Arabica against silky, structured Robusta at a calibrated Medium-Dark profile. Pulled at 18g in to 36g out over 28 seconds at 9 bars, it crowns the cup with hazelnut crema and unfolds toasted almond, salted butter caramel, and polished milk chocolate.\n\nIV. Ritual & Manifesto\nEnjoy it as a crisp double shot before a product sprint, a velvety Flat White during afternoon studio reviews, or a sparkling iced Espresso Tonic. For the Fox, brilliance is never accidental—it is precision turned into art.',
    product_association_vi: 'ROAR COFFEE ESPRESSO',
    product_association_en: 'ROAR COFFEE ESPRESSO',
    associated_product_slug: 'roar-espresso',
  },
  eagle: {
    traits_vi: 'Tầm Nhìn Ngàn Mét · Đỉnh Cao · Hoàn Mỹ · Khát Vọng Chinh Phục',
    traits_en: 'Panoramic Vision · Altitude · Unyielding Excellence · Mastery',
    story_vi:
      'Sải đôi cánh kiêu hãnh trên tầng mây ngàn mét nhìn xuống toàn bộ dải đại ngàn trùng điệp, Đại Bàng chưa từng tìm kiếm những lối mòn an toàn. Khát vọng của Chúa Tể Bầu Trời hướng thẳng tới những đỉnh cao nơi không khí loãng nhất, gió mạnh nhất và tiêu chuẩn chất lượng được thiết lập ở mức tuyệt đối không khoan nhượng.\n\nI. Huyền Tích Đỉnh Mây — Ánh Mắt Xuyên Qua Chân Trời\nTrên những triền núi cao nguyên lộng gió nơi quả cà phê chín chậm dưới nắng vàng hanh và sương đêm mát lạnh, chỉ những hạt lớn nhất, chắc mẩy nhất mới tích tụ trọn vẹn tinh hoa đất trời. Đại Bàng chọn những đỉnh núi cao nhất làm tổ cũng như ROAR COFFEE® chỉ chọn lọc những lô hạt vượt qua sàng chuẩn S18 khắt khe nhất.\n\nII. Khí Chất & Bản Lĩnh — Chuẩn Mực Của Những Nhà Chinh Phục\nĐại Bàng là biểu tượng của những nhà hoạch định chiến lược, chủ đầu tư hệ thống khách sạn – nhà hàng hạng sang và những người thưởng thức coi sự hoàn mỹ là danh dự cá nhân. Họ nhìn xa hơn những biến động ngắn hạn, đặt ra chuẩn mực dẫn dắt thị trường và không bao giờ hài lòng với mức trung bình.\n\nIII. Nghệ Thuật Rang & Hợp Âm Hương Vị — ROAR COFFEE ESPRESSO GOLD\nROAR COFFEE ESPRESSO GOLD là bản tuyên ngôn kỹ thuật đỉnh cao gắn với huy hiệu Đại Bàng. Được kiến tạo từ các lô hạt sàng S18 đồng nhất theo phương pháp chế biến ướt (Washed CBU) và Honey cao cấp, từng mẻ rang tuân thủ biểu đồ nhiệt tinh vi nhằm bảo toàn trọn vẹn hương hoa cà phê trắng thanh khiết, vị ngọt sâu của mật ong rừng và cấu trúc axit sáng mượt. Dưới áp suất chiết xuất 9 bar chuẩn quốc tế, tách cà phê khoác lên lớp crema vằn hổ óng ánh như sắc vàng ròng.\n\nIV. Nghi Thức Thưởng Thức & Tuyên Ngôn\nSinh ra để tỏa sáng tại những quầy bar chuẩn Specialty, phòng chờ thương gia và bàn làm việc của những tầm nhìn lớn. Mỗi ngụm Espresso Gold là lời nhắc đầy kiêu hãnh: khi bạn nâng chuẩn của chính mình lên đỉnh cao, cả thế giới sẽ phải ngước nhìn.',
    story_en:
      'Soaring proudly above the thousand-meter cloud canopy over endless highland ridges, the Eagle never settles for comfortable valleys. The Sovereign of the Sky seeks summits where the air runs thin, the winds test every feather, and standards brook zero compromise.\n\nI. Chronicle of the Cloudline — Eyes Across the Horizon\nAlong windswept volcanic slopes where coffee cherries ripen slowly beneath crisp sun and cool mountain mist, only the densest, fullest beans lock in pure highland brilliance. Just as the Eagle builds its eyrie on the highest crag, ROAR COFFEE® reserves this crest strictly for top-tier Grade S18 selections.\n\nII. Character & Ethos — Architects of Benchmark Standards\nThe Eagle resonates with visionary strategists, luxury hospitality directors, and discerning connoisseurs who treat excellence as personal honor. Looking far beyond short-term noise, they define industry benchmarks and never accept mediocrity.\n\nIII. Roast Architecture & Sensory Symphony — ROAR COFFEE ESPRESSO GOLD\nROAR COFFEE ESPRESSO GOLD embodies the technical apex of the Eagle crest. Crafted from uniform Grade S18 Washed (CBU) and Honey-processed highland lots, precision roast curves safeguard luminous coffee-blossom fragrance, wildflower honey sweetness, and silky acidity. Extracted at 9 bars, it crowns the demitasse with gleaming golden tiger-striped crema.\n\nIV. Ritual & Manifesto\nBuilt to command flagship specialty espresso bars, executive lounges, and ambitious mornings. Every sip affirms a singular creed: elevate your standard to the summit, and the horizon opens beneath your wings.',
    product_association_vi: 'ROAR COFFEE ESPRESSO GOLD',
    product_association_en: 'ROAR COFFEE ESPRESSO GOLD',
    associated_product_slug: 'roar-espresso-gold',
  },
  wolf: {
    traits_vi: 'Bản Lĩnh Bền Bỉ · Kiên Định · Độc Lập · Trung Thành Sắt Đá',
    traits_en: 'Unbreakable Endurance · Grit · Independent Spirit · Fierce Loyalty',
    story_vi:
      'Giữa sương lạnh đại ngàn và những cung đường đèo kéo dài bất tận, Sói không giành chiến thắng bằng một khoảnh khắc bùng nổ hào nhoáng rồi tắt lịm, mà bằng sức bền sắt đá đi tới tận cùng mục tiêu. Độc lập khi dấn thân một mình trước gió sương, trung thành tuyệt đối khi sát cánh cùng bầy đàn — đó là khí phách của những con người giữ lửa bền gan qua mọi thử thách.\n\nI. Huyền Tích Rừng Thông Đêm — Tiếng Hú Của Lòng Kiên Định\nKhi màn sương núi Tây Nguyên phủ kín lối đi và cái lạnh buốt giá thử thách mọi ý chí yếu mềm, Sói vẫn sải bước đều đặn hàng chục dặm đường mà không một giây lạc hướng. Sức mạnh của Sói đến từ nhịp tim ổn định, sự bền bỉ đáng kinh ngạc và niềm tin không lay chuyển vào con đường đã chọn.\n\nII. Khí Chất & Bản Lĩnh — Người Đồng Hành Của Những Hành Trình Dài Hơi\nLinh vật Sói thuộc về những nhà xây dựng đường dài, những tay lái xuyên màn đêm, những đội ngũ kỹ thuật bền bỉ giải quyết bài toán lớn và những tâm hồn tự do trọng chữ tín. Họ ít nói những lời hoa mỹ, nhưng luôn là người cuối cùng đứng vững khi dự án bước vào chặng nước rút cam go nhất.\n\nIII. Nghệ Thuật Rang & Hợp Âm Hương Vị — ROAR SÓI BỀN BỈ 500G\nROAR SÓI BỀN BỈ 500G được chế tác riêng để giữ vững bản lĩnh ngay cả trong điều kiện khắc nghiệt nhất của ly cà phê đá Việt Nam. Công thức phối trộn chuẩn mực 70% Robusta Honey S18 Đắk Lắk hòa quyện 30% Culi Natural Lâm Đồng được rang mộc ở ngưỡng Medium-Dark Agtron #46, khóa chặt cấu trúc sô-cô-la đắng 75%, gỗ tuyết tùng ấm và hạnh nhân rang bùi béo. Nhờ mật độ chiết xuất dày bền, dù đá tan dần theo thời gian, từng ngụm cà phê vẫn giữ trọn chiều sâu êm ái, không hề loãng vị hay gắt chát.\n\nIV. Nghi Thức Thưởng Thức & Tuyên Ngôn\nPha Phin đậm rót qua đá già cho hành trình dài cả buổi, hoặc ủ Cold Brew 14 giờ để nạp nguồn năng lượng bền bỉ suốt ngày làm việc. Biểu tượng Sói là lời nhắc kiên trung: đi nhanh có thể đi một đoạn, nhưng chính sức bền mới đưa bạn chạm tới đỉnh vinh quang.',
    story_en:
      'Across mist-veiled highland passes and unforgiving miles, the Wolf does not win by flashing briefly and fading—it prevails through iron endurance to the final horizon. Self-reliant when walking alone through mountain chill and fiercely loyal beside its pack, the Wolf embodies grit that outlasts every storm.\n\nI. Chronicle of the Pine Ridge — The Call of Endurance\nWhen highland fog swallows the trail and biting cold tests fragile resolve, the Wolf keeps a steady, unbroken stride for miles without losing its bearing. Its mastery is born of measured cadence, quiet stamina, and unshakable devotion to its north star.\n\nII. Character & Ethos — Companions of the Long Road\nThe Wolf archetype speaks to marathon builders, late-night drivers, dedicated project teams, and independent spirits whose word is their bond. Sparing with boasts yet relentless in follow-through, they are always the last ones standing when the hardest stretch arrives.\n\nIII. Roast Architecture & Sensory Symphony — ROAR STEADFAST WOLF 500G\nROAR STEADFAST WOLF 500G is engineered to hold unyielding structure even over melting ice. Uniting 70% Dak Lak Robusta Honey S18 with 30% Lam Dong Culi Natural clean-roasted to Agtron #46, it locks in 75% dark chocolate, warm cedarwood, and toasted almond richness. Even as ice slowly melts across a long afternoon, the cup remains dense, smooth, and deeply resonant.\n\nIV. Ritual & Manifesto\nBrew it in a Vietnamese Phin poured over solid ice or steep a 14-hour Cold Brew for steady all-day momentum. Speed wins sprints, the Wolf reminds us—endurance claims the territory.',
    product_association_vi: 'ROAR SÓI BỀN BỈ (RANG XAY 500G)',
    product_association_en: 'ROAR STEADFAST WOLF (GROUND 500G)',
    associated_product_slug: 'roar-soi-ben-bi',
  },
  owl: {
    traits_vi: 'Minh Triết Đêm Sâu · Tĩnh Tại · Thanh Tao · Chiều Sâu Trí Tuệ',
    traits_en: 'Midnight Wisdom · Luminous Clarity · Refinement · Deep Insight',
    story_vi:
      'Khi ánh đèn phố thị dịu xuống và mọi thanh âm ồn ã của ban ngày tan vào màn đêm tĩnh mịch, Cú Mèo mở rộng đôi mắt tinh anh để thấu cảm những tầng nghĩa sâu lắng mà sự vội vã thường che khuất. Đó là biểu tượng của trí tuệ điềm đạm, nghệ thuật lắng nghe tinh tế và gu thưởng thức đặt độ trong trẻo của hương hoa lên trên sức nặng của lửa rang.\n\nI. Huyền Tích Đồi Thông Sương — Minh Triết Ở Độ Cao 1.500 Mét\nTrên những triền đồi Cầu Đất – Đà Lạt quanh năm bảng lảng mây mù ở độ cao 1.500m, biên độ nhiệt ngày đêm chênh lệch lớn giúp từng trái Arabica chín chậm rãi, tích tụ dồi dào axit hữu cơ thanh tao và tinh dầu hoa quả quý giá. Cú Mèo chính là người gìn giữ vùng đất tri thức ấy — lặng lẽ, sáng suốt và đầy thi vị.\n\nII. Khí Chất & Bản Lĩnh — Những Tâm Hồn Chiêm Nghiệm & Sành Điệu\nBiểu tượng Cú Mèo tìm thấy sự đồng điệu sâu sắc nơi các học giả, nhà văn, nghệ sĩ, chuyên gia phân tích chiến lược và những người yêu cà phê đặc sản (Specialty Coffee) thực thụ. Họ không uống cà phê chỉ để chống buồn ngủ; họ thưởng thức từng tầng hương chuyển biến theo nhiệt độ tách cà phê như đọc một trang sách hay.\n\nIII. Nghệ Thuật Rang & Hợp Âm Hương Vị — ROAR CÚ MÈO THANH TAO\nROAR CÚ MÈO THANH TAO được tuyển tác thuần khiết từ 100% Arabica Cầu Đất 1.500m, rang sáng-vừa chuẩn mực (Light-Medium · Agtron #64) nhằm tôn vinh tối đa bản sắc vùng trồng (terroir) thay vì che lấp bằng mùi khói rang. Khi rót nước nóng 91°C xoay vòng qua phễu Pour-Over V60 hoặc ủ lạnh Cold Brew 18 giờ, dòng cà phê trong vắt tựa hổ phách bừng tỏa hương hoa nhài trắng, vỏ cam chanh chín mọng và khép lại bằng hậu ngọt thanh tao, tinh khiết tựa trà ô long thượng hạng.\n\nIV. Nghi Thức Thưởng Thức & Tuyên Ngôn\nHoàn hảo cho những đêm nghiên cứu minh mẫn, những sáng cuối tuần tĩnh lặng bên trang sách hay cuộc trò chuyện tri âm kéo dài hàng giờ. Nhấp một ngụm Cú Mèo Thanh Tao để lắng nghe thế giới bằng đôi tai sáng tỏ nhất của tâm trí.',
    story_en:
      'When urban clamor settles beneath a midnight sky, the Owl opens its luminous gaze to perceive subtle truths veiled by daytime haste. It embodies contemplative intellect, unhurried discernment, and a connoisseur’s palate devoted to floral clarity over heavy roast weight.\n\nI. Chronicle of the Mist Plateau — Wisdom at 1,500 Meters\nAcross the cloud-wrapped slopes of Cau Dat in Da Lat at 1,500 meters elevation, crisp alpine nights slow cherry maturation so every Arabica bean concentrates delicate organic acids and fragrant botanical oils. The Owl watches over this sanctuary of clarity—unhurried, observant, and poetic.\n\nII. Character & Ethos — Scholars, Thinkers, and Sensory Purists\nThe Owl finds deep kinship with researchers, writers, strategists, artists, and true specialty coffee devotees. They never drink merely to chase fatigue; they trace how aromatics evolve from hot bloom to cool finish like turning pages in a treasured classic.\n\nIII. Roast Architecture & Sensory Symphony — ROAR SCHOLAR OWL\nCrafted from 100% single-origin Cau Dat 1,500m Arabica and Light-Medium roasted to Agtron #64, ROAR SCHOLAR OWL celebrates pure terroir transparency. Poured gracefully through a V60 filter at 91°C or cold-steeped for 18 hours, its amber clarity opens with white jasmine blossoms, sweet candied citrus peel, and a pristine oolong tea sweetness.\n\nIV. Ritual & Manifesto\nTailored for lucid midnight studies, serene Sunday reading hours, and unhurried dialogue among kindred minds. Sip slowly—clarity always speaks clearest in stillness.',
    product_association_vi: 'ROAR CÚ MÈO THANH TAO (POUR-OVER & COLD BREW)',
    product_association_en: 'ROAR SCHOLAR OWL (FILTER & COLD BREW)',
    associated_product_slug: 'roar-cu-meo-thanh-tao',
  },
  'black-panther': {
    traits_vi: 'Huyền Thoại Ẩn Mình · Độc Bản Thượng Lưu · Quyền Lực Lặng Lẽ · Kiệt Tác Reserve',
    traits_en: 'Silent Sovereign · Quiet Luxury · Rare Exclusivity · Collector Masterpiece',
    story_vi:
      'Trong bóng đêm tĩnh mịch như nhung đen của đại ngàn nguyên sinh, Báo Đen lướt đi không một tiếng động — nhưng mọi giác quan trong khu rừng đều lập tức nhận ra sự hiện diện của bậc đế vương ẩn mình. Không cần phô trương danh xưng hay ánh hào quang ồn ã, Báo Đen định nghĩa đẳng cấp tối thượng của giới tinh hoa: sắc đen huyền bí, ánh vàng champagne trầm mặc và sức hút độc bản không thể sao chép.\n\nI. Huyền Tích Đêm Huyền Diệu — Vẻ Đẹp Của Sự Quý Hiếm Tuyệt Đối\nTrong tự nhiên, Báo Đen là kỳ quan hiếm gặp bậc nhất — mang trong mình cấu trúc sắc tố huyền bí ẩn chứa hoa văn chìm chỉ khẽ lộ diện dưới góc sáng tinh tế nhất. Tại ROAR COFFEE®, Báo Đen đại diện cho nghệ thuật "Quiet Luxury" (xa xỉ thầm lặng): càng chiêm nghiệm lâu, người thưởng thức càng khám phá thêm những tầng sâu tinh xảo mà ánh nhìn vội vã không thể chạm tới.\n\nII. Khí Chất & Bản Lĩnh — Giới Tinh Hoa & Những Khoảnh Khắc Lịch Sử\nBiểu tượng Báo Đen được dành riêng cho những nhà lãnh đạo đỉnh cao, các nhà sưu tầm duy mỹ và những cuộc gặp gỡ mang tính bước ngoặt. Đó là cốt cách của người không bao giờ cần nâng giọng để khẳng định uy tín — chỉ một ánh nhìn điềm tĩnh, một cái bắt tay chắc chắn và sự lựa chọn hoàn hảo đến từng chi tiết cũng đủ nói lên tất cả.\n\nIII. Nghệ Thuật Rang & Hợp Âm Hương Vị — ROAR COFFEE SIGNATURE RESERVE\nKiệt tác độc bản ấy kết tinh trong ROAR COFFEE SIGNATURE RESERVE — bản giao hưởng kiến trúc mang tỷ lệ vàng bất hủ: 60% Robusta đại ngàn chín mọng tạo nền uy lực sâu lắng, 20% hạt Culi đơn nhân quý hiếm (chỉ chiếm chưa đầy 5% sản lượng thu hoạch tự nhiên) mang lại độ tròn đầy nhung lụa, và 20% Arabica cao nguyên 1.500m nâng tầng hương phức hợp. Qua quy trình rang chậm từng mẻ nhỏ và ủ ổn định hương khí kiểm soát chặt chẽ, tách cà phê mở ra bản hòa âm đa tầng của cacao nguyên bản, vani ấm Madagascar, quả sung chín sấy khô cùng lớp hậu vị nhung lụa (cashmere finish) lưu luyến bất tận.\n\nIV. Nghi Thức Thưởng Thức & Tuyên Ngôn Độc Bản\nKhoác lên diện mạo hộp thiếc đen mờ dập nổi ánh vàng champagne chuẩn mực quà tặng ngoại giao, Báo Đen Signature Reserve sinh ra cho những phòng họp thượng đỉnh, những bản ký kết lịch sử và những phòng khách hạng sang. Bởi có những đỉnh cao không dành cho số đông — chỉ dành cho những tâm hồn biết nhận ra giá trị của kiệt tác độc bản.',
    story_en:
      'Through the velvet stillness of the primeval midnight canopy, the Black Panther glides without a single sound—yet every living instinct immediately senses an unrivaled sovereign. Requiring neither fanfare nor proclamation, it defines the supreme register of quiet luxury: obsidian depth, burnished champagne gold, and an aura impossible to imitate.\n\nI. Midnight Chronicle — The Majesty of Absolute Rarity\nIn nature, the melanistic Black Panther is an extraordinary marvel—concealing ghostly rosettes beneath a coat of liquid obsidian that reveal themselves only under discerning light. Within ROAR COFFEE®, it embodies true quiet luxury: the deeper you contemplate its craft, the more luminous layers emerge beyond casual sight.\n\nII. Character & Ethos — Connoisseurs of Milestone Moments\nThe Black Panther crest is reserved for apex executives, aesthetic collectors, and decisive encounters that shape legacies. It reflects those who never raise their voice to command respect—where poise, restraint, and exacting taste speak volumes.\n\nIII. Roast Architecture & Sensory Symphony — ROAR COFFEE SIGNATURE RESERVE\nThat pinnacle craftsmanship culminates in ROAR COFFEE SIGNATURE RESERVE—an architectural golden triad of 60% selected highland Robusta for commanding gravity, 20% rare single-bean Culi Peaberry (under 5% of natural harvests) for seamless velvety density, and 20% high-altitude Arabica for soaring aromatic nuance. Small-batch slow-roasted and rested under strict atmospheric control, every cup unfolds pure cacao nib, warm Madagascar vanilla, dried dark fig, and a lingering cashmere finish.\n\nIV. Collector Ritual & Manifesto\nPresented in an embossed matte-obsidian canister accented in champagne gold, Black Panther Signature Reserve graces diplomatic gift exchanges, landmark signings, and private tasting sanctuaries. Some summits are never built for the crowd—only for collectors of the extraordinary.',
    product_association_vi: 'ROAR COFFEE SIGNATURE RESERVE',
    product_association_en: 'ROAR COFFEE SIGNATURE RESERVE',
    associated_product_slug: 'signature-reserve',
  },
  dragon: {
    traits_vi: 'Hào Khí Ngàn Năm · Khí Phách Bứt Phá · Vươn Tầm Thế Giới · Di Sản Đại Ngàn Việt',
    traits_en: 'Millennial Heritage · Breakthrough Fire · Global Ascent · Sovereign Vietnamese Craft',
    story_vi:
      'Nơi mây ngàn hội tụ trên miền đất đỏ bazan trăm triệu năm tuổi của dải trường sơn hùng vĩ, Rồng Thăng Long vươn mình giữa trời cao như biểu tượng tối thượng của hào khí Á Đông và khát vọng đưa hạt cà phê Việt Nam bước lên đỉnh vinh quang thế giới. Nếu Báo Đen là quyền lực trầm mặc của chiều sâu tinh hoa, thì Rồng Thăng Long chính là ngọn lửa khai vận — biểu trưng cho thế hệ tiên phong dám mơ lớn, phá vỡ mọi giới hạn và khắc tên mình vào lịch sử.\n\nI. Huyền Tích Long Mạch Cao Nguyên — Khí Thiêng Đất Đỏ & Mây Ngàn\nTừ thuở kinh thành Thăng Long rực rỡ ánh rồng bay lên giữa trời phương Nam, hình tượng Rồng đã trở thành mạch nguồn của ý chí vươn tầm, trí tuệ khai phóng và phồn vinh bền vững. Trên dải cao nguyên Tây Nguyên – Lâm Đồng, nơi đất đỏ bazan ôm ấp dòng nước suối nguồn và gió biển Đông hòa quyện cùng mây núi 1.500m, những hạt cà phê tinh túy nhất của Việt Nam kết tinh trọn vẹn linh khí trời đất — chờ ngày cất cánh vươn ra năm châu.\n\nII. Khí Chất & Bản Lĩnh — Hào Khí Của Những Nhà Kiến Tạo Thời Đại\nRồng Thăng Long là linh vật dành cho những nhà tiên phong mang khát vọng lớn lao, những doanh nhân đưa thương hiệu Việt chinh phục thị trường quốc tế và những trái tim rực cháy niềm tự hào nguồn cội. Họ không bị trói buộc bởi lối mòn cũ kỹ; mỗi bước tiến của họ đều mang tầm vóc mở đường, truyền cảm hứng và nâng tầm cả một cộng đồng phía sau.\n\nIII. Nghệ Thuật Rang & Hợp Âm Hương Vị — ROAR RỒNG THĂNG LONG 500G\nHào khí ngàn năm ấy được nghệ nhân ROAR COFFEE® rèn giũa thành ROAR RỒNG THĂNG LONG (TUYỂN CHỌN 500G) — tuyệt phẩm hội tụ tam tinh hoa vùng nguyên liệu trứ danh bậc nhất Việt Nam: 50% Robusta Honey S18 Đắk Lắk phơi giàn mật ong tạo nội lực dày sâu rực rỡ, 30% Arabica Cầu Đất 1.500m chế biến ướt Washed CBU mở tầng hương hoa núi thanh thoát, và 20% Culi S18 Tuyển Chọn mang độ cân bằng uy nghi trọn vẹn. Dưới ngọn lửa rang chuẩn nghệ nhân, tách cà phê bùng tỏa hương mật ong rừng đại ngàn, cacao rang đậm quyện chút gia vị quế hồi ấm áp, khép lại bằng dư vị vương giả kéo dài bất tận.\n\nIV. Nghi Thức Thưởng Thức & Tuyên Ngôn Hào Khí\nHãy thưởng thức ROAR Rồng Thăng Long trong những buổi sáng khai trương, trước thời khắc khởi động dự án trọng đại hay trong những buổi tiếp đón bằng hữu phương xa để kể câu chuyện tự hào về hạt cà phê Việt Nam. Một tách cà phê, ngàn năm hào khí — cùng ROAR COFFEE® vươn mình chạm tới đỉnh cao thế giới.',
    story_en:
      'Where monsoon clouds crown the hundred-million-year-old red basalt plateaus of Vietnam’s majestic highlands, the Imperial Dragon ascends as the supreme crest of Eastern dignity and the audacious ambition to place Vietnamese specialty coffee atop the world stage. If the Black Panther embodies whispered midnight elegance, the Imperial Dragon is the rising flame of destiny—honoring visionaries who shatter ceilings and carve their mark into history.\n\nI. Chronicle of the Highland Dragon Vein — Volcanic Earth & Mountain Mist\nSince the golden dawn when the ascending dragon named Thang Long, its silhouette has signified soaring intellect, sovereign courage, and enduring prosperity. Across Vietnam’s Central Highlands—where volcanic basalt earth meets crisp 1,500-meter mountain air—our finest cherries absorb the elemental vitality of sky and soil, poised to carry Vietnamese excellence across every continent.\n\nII. Character & Ethos — Pioneers Who Elevate an Era\nThe Imperial Dragon belongs to visionary founders, global ambassadors of Vietnamese enterprise, and bold spirits fueled by pride in their roots. Unbound by convention, every stride they take opens new skies and elevates everyone marching beside them.\n\nIII. Roast Architecture & Sensory Symphony — ROAR IMPERIAL DRAGON 500G\nThat millennial fire is forged into ROAR IMPERIAL DRAGON (HERITAGE 500G)—a triumphant triad uniting Vietnam’s three crowning terroirs: 50% Dak Lak Robusta Honey S18 sun-dried on raised beds for resonant inner power, 30% Cau Dat 1,500m Washed CBU Arabica for luminous floral lift, and 20% Hand-Selected Culi S18 Peaberry for regal roundness. Master-roasted to perfection, every cup unveils wild highland honey, deep dark cacao, hints of warm spiced cinnamon, and an unbroken imperial finish.\n\nIV. Ceremonial Ritual & Manifesto\nPour ROAR Imperial Dragon on grand opening mornings, ahead of landmark launches, or when welcoming international guests to share the proud heritage of Vietnamese coffee. One cup, a thousand years of rising spirit—soaring with ROAR COFFEE® onto the global stage.',
    product_association_vi: 'ROAR RỒNG THĂNG LONG (TUYỂN CHỌN 500G)',
    product_association_en: 'ROAR IMPERIAL DRAGON (HERITAGE 500G)',
    associated_product_slug: 'roar-rong-thang-long',
  },
};

const DRAGON_PERSONALITY_FALLBACK: Personality = {
  id: 8,
  slug: 'dragon',
  animal_en: 'Imperial Dragon',
  animal_vi: 'Rồng Thăng Long',
  ...PRO_PERSONALITY_COPY.dragon,
  is_future_collection: 0,
  image_key: 'mascot_dragon',
  custom_image_url: '',
};

function ensureDragonPersonality(list: Personality[]): Personality[] {
  if (!Array.isArray(list)) return [DRAGON_PERSONALITY_FALLBACK];
  const patched = list.map((p) => {
    const pro = PRO_PERSONALITY_COPY[p.slug];
    if (pro) {
      return {
        ...p,
        ...pro,
        is_future_collection: 0,
      };
    }
    return p;
  });
  if (patched.some((p) => p.slug === 'dragon')) return patched;
  return [...patched, DRAGON_PERSONALITY_FALLBACK];
}

export async function fetchBootstrapWithFallback(): Promise<{
  settings: Record<string, string>;
  personalities: Personality[];
  origins: CoffeeOrigin[];
  tiers: any[];
  loyaltySettings: any;
  cmsPages: Record<string, CmsPageData>;
} | null> {
  const live = await fetchJsonSafe('/api/site-bootstrap');
  if (live && (live.origins?.length || live.personalities?.length || Object.keys(live.cmsPages || {}).length)) {
    return {
      ...live,
      personalities: ensureDragonPersonality(live.personalities || []),
    };
  }

  const snap = await loadStaticSnapshot();
  if (!snap?.tables) return live;

  const settings: Record<string, string> = {};
  for (const row of snap.tables.site_settings || []) {
    settings[row.key] = row.value;
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const rawStatic = window.localStorage.getItem('roar_static_runtime_v1');
      if (rawStatic) {
        const parsedStatic = JSON.parse(rawStatic);
        if (parsedStatic?.settingsOverlay && typeof parsedStatic.settingsOverlay === 'object') {
          for (const [k, v] of Object.entries(parsedStatic.settingsOverlay)) {
            if (!k.startsWith('_')) {
              settings[k] = String(v ?? '');
            }
          }
        }
      }
    }
  } catch {
    // ignore storage read errors
  }

  const origins: CoffeeOrigin[] = (snap.tables.coffee_origins || []).map((o) => ({
    ...o,
    related_skus: safeParseJson(o.related_skus_json, []),
  }));

  const cmsPages: Record<string, CmsPageData> = {};
  for (const p of snap.tables.cms_pages || []) {
    cmsPages[p.slug] = {
      ...p,
      sections: safeParseJson(p.sections_json, []),
    };
  }

  return {
    settings,
    personalities: ensureDragonPersonality(snap.tables.personalities || []),
    origins,
    tiers: snap.tables.membership_tiers || [],
    loyaltySettings: (snap.tables.loyalty_settings || [])[0] || null,
    cmsPages,
  };
}

const MASCOT_TRIO_FALLBACK_PRODUCTS: any[] = [
  {
    id: 9291,
    slug: 'roar-soi-ben-bi',
    sku: 'RC-RX-WOLF-500G',
    barcode: '8936192092911',
    category: 'roasted',
    sub_category: 'Rang xay Linh Vật 500g',
    name_vi: 'ROAR Sói Bền Bỉ — Cà Phê Rang Xay Chịu Đá 500 G',
    name_en: 'ROAR Steadfast Wolf — Endurance Ground Coffee 500g',
    subtitle_vi: 'Gói 500g · 70% Robusta Honey S18 & 30% Culi Natural · Đậm êm bền bỉ, chịu đá cực tốt',
    subtitle_en: '500g Pack · 70% Robusta Honey S18 & 30% Culi Natural · Smooth endurance, built for iced phin',
    description_vi:
      'Mang biểu tượng Linh Vật Sói Kiên Định, ROAR Sói Bền Bỉ phối trộn 70% Robusta Honey Đắk Lắk sàng S18 cùng 30% Culi Natural Lâm Đồng rang mộc vừa-đậm.',
    description_en:
      'Inspired by the Steadfast Wolf archetype, uniting 70% Dak Lak Robusta Honey S18 with 30% Lam Dong Culi Natural.',
    coffee_type: '500g Mascot Ground Roast',
    blend_summary_vi: '70% Robusta Honey S18 Đắk Lắk · 30% Culi Natural Lâm Đồng',
    blend_summary_en: '70% Dak Lak Robusta Honey S18 · 30% Lam Dong Culi Natural',
    blend_public: 1,
    roast_profile_vi: 'Rang Vừa-Đậm (Medium-Dark · Agtron #46)',
    roast_profile_en: 'Medium-Dark Clean Roast (Agtron #46)',
    tasting_notes_vi: 'Sô-cô-la đắng 75% · Gỗ tuyết tùng · Hạnh nhân rang · Chịu đá bền vị',
    tasting_notes_en: '75% dark chocolate · Cedarwood · Roasted almond · Iced endurance',
    brewing_methods_json: JSON.stringify(['Vietnamese Phin', 'Iced Milk Coffee', 'Cold Brew']),
    variants_json: JSON.stringify([{ label: 'Gói 500g (Xay chuẩn Phin)', priceVnd: 169000, priceUsd: 6.6 }]),
    packaging_options_json: JSON.stringify(['Gói 500g']),
    pricing_tiers_json: '[]',
    price_vnd: 169000,
    price_usd: 6.6,
    inventory: 150,
    moq: '1 gói',
    status: 'active',
    is_demo_data: 0,
    mascot_slug: 'wolf',
    screen_size: 'S18 Selected',
    processing_method: 'Honey & Natural',
    origin_region: 'Đắk Lắk & Lâm Đồng',
    harvest_year: 'Vụ mùa mới nhất',
    moisture_content: '≤ 5.0% (Rang xay)',
    density: 'N/A',
    defect_info: 'Kiểm soát sạch tạp chất',
    grading_spec: 'Gói 500g van 1 chiều · Bản Linh Vật Sói',
    image_key: 'product_wolf_roast',
    gallery_images_json: '[]',
    featured: 1,
  },
  {
    id: 9292,
    slug: 'roar-cu-meo-thanh-tao',
    sku: 'RC-RX-OWL-500G',
    barcode: '8936192092928',
    category: 'roasted',
    sub_category: 'Rang xay Linh Vật 500g',
    name_vi: 'ROAR Cú Mèo Thanh Tao — Rang Xay Pour-Over & Cold Brew 500 G',
    name_en: 'ROAR Scholar Owl — Pour-Over & Cold Brew Ground 500g',
    subtitle_vi: 'Gói 500g · 100% Arabica Cầu Đất 1.500m · Hương hoa nhài, cam chanh & trà ô long trong trẻo',
    subtitle_en: '500g Pack · 100% Cau Dat 1,500m Arabica · Jasmine blossom, citrus zest & crisp oolong finish',
    description_vi:
      'Mang biểu tượng Linh Vật Cú Mèo Tri Thức, ROAR Cú Mèo Thanh Tao tuyển chọn 100% Arabica Cầu Đất độ cao 1.500m rang sáng-vừa cho Pour-Over V60 và Cold Brew 18 giờ.',
    description_en:
      'Embodying the Scholar Owl archetype, 100% Cau Dat 1,500m Arabica roasted Light-Medium for V60 Pour-Over and 18h Cold Brew.',
    coffee_type: '500g Mascot Filter Roast',
    blend_summary_vi: '100% Arabica Cầu Đất 1.500m (80% CBU Washed · 20% Honey)',
    blend_summary_en: '100% Cau Dat 1,500m Arabica (80% CBU Washed · 20% Honey)',
    blend_public: 1,
    roast_profile_vi: 'Rang Sáng-Vừa (Light-Medium · Agtron #62)',
    roast_profile_en: 'Light-Medium Filter Roast (Agtron #62)',
    tasting_notes_vi: 'Hoa nhài trắng · Vỏ cam chanh · Trà ô long · Hậu mật ong thanh',
    tasting_notes_en: 'White jasmine · Citrus zest · Oolong tea · Silky honey finish',
    brewing_methods_json: JSON.stringify(['Pour-over', 'Cold Brew', 'French Press']),
    variants_json: JSON.stringify([{ label: 'Gói 500g (Xay vừa Pour-Over/Cold Brew)', priceVnd: 219000, priceUsd: 8.6 }]),
    packaging_options_json: JSON.stringify(['Gói 500g']),
    pricing_tiers_json: '[]',
    price_vnd: 219000,
    price_usd: 8.6,
    inventory: 120,
    moq: '1 gói',
    status: 'active',
    is_demo_data: 0,
    mascot_slug: 'owl',
    screen_size: 'S18 Selected',
    processing_method: 'CBU Washed & Honey',
    origin_region: 'Cầu Đất – Đà Lạt (1.500m)',
    harvest_year: 'Vụ mùa mới nhất',
    moisture_content: '≤ 5.0% (Rang xay)',
    density: 'N/A',
    defect_info: 'Kiểm soát sạch tạp chất',
    grading_spec: 'Gói 500g van 1 chiều · Bản Linh Vật Cú Mèo',
    image_key: 'product_owl_roast',
    gallery_images_json: '[]',
    featured: 1,
  },
  {
    id: 9293,
    slug: 'roar-rong-thang-long',
    sku: 'RC-RX-DRG-500G',
    barcode: '8936192092935',
    category: 'roasted',
    sub_category: 'Rang xay Linh Vật 500g',
    name_vi: 'ROAR Rồng Thăng Long — Rang Xay Khí Phách Tuyển Chọn 500 G',
    name_en: 'ROAR Imperial Dragon — Heritage Highland Ground 500g',
    subtitle_vi: 'Gói 500g · 50% Robusta Honey S18 · 30% Arabica CBU · 20% Culi S18 · Đậm uy lực, hậu mật ong & cacao',
    subtitle_en: '500g Pack · 50% Robusta Honey S18 · 30% Cau Dat Arabica · 20% Culi · Regal depth & honey-cacao finish',
    description_vi:
      'Phiên bản Rang Xay Linh Vật thứ 8 — ROAR Rồng Thăng Long hội tụ 50% Robusta Honey S18 Đắk Lắk, 30% Arabica Cầu Đất CBU và 20% Culi S18 Tuyển Chọn.',
    description_en:
      'ROAR’s eighth flagship mascot roast uniting 50% Dak Lak Robusta Honey S18, 30% Cau Dat CBU Arabica, and 20% Selected Culi Peaberry.',
    coffee_type: '500g Flagship Mascot Roast',
    blend_summary_vi: '50% Robusta Honey S18 · 30% Arabica Cầu Đất CBU · 20% Culi S18',
    blend_summary_en: '50% Robusta Honey S18 · 30% Cau Dat CBU Arabica · 20% Culi S18',
    blend_public: 1,
    roast_profile_vi: 'Rang Tinh Chỉnh Cao Cấp (Medium-Dark Artisanal · Agtron #50)',
    roast_profile_en: 'Artisanal Medium-Dark Roast (Agtron #50)',
    tasting_notes_vi: 'Mật ong rừng · Cacao nguyên chất · Gia vị quế ấm · Trái cây chín · Hậu uy lực',
    tasting_notes_en: 'Wild honey · Pure cacao · Warm cinnamon spice · Ripe fruit · Regal finish',
    brewing_methods_json: JSON.stringify(['Vietnamese Phin', 'Espresso', 'Moka Pot', 'Iced Milk Coffee']),
    variants_json: JSON.stringify([{ label: 'Gói 500g (Tuyển Chọn Bản Rồng)', priceVnd: 249000, priceUsd: 9.8 }]),
    packaging_options_json: JSON.stringify(['Gói 500g']),
    pricing_tiers_json: '[]',
    price_vnd: 249000,
    price_usd: 9.8,
    inventory: 110,
    moq: '1 gói',
    status: 'active',
    is_demo_data: 0,
    mascot_slug: 'dragon',
    screen_size: 'S18 Selected',
    processing_method: 'Honey & CBU Washed',
    origin_region: 'Đắk Lắk & Cầu Đất – Lâm Đồng',
    harvest_year: 'Vụ mùa tuyển chọn mới nhất',
    moisture_content: '≤ 5.0% (Rang xay)',
    density: 'N/A',
    defect_info: 'Kiểm soát sạch tạp chất',
    grading_spec: 'Gói 500g van 1 chiều · Phiên bản Linh Vật Rồng Thăng Long',
    image_key: 'product_dragon_roast',
    gallery_images_json: '[]',
    featured: 1,
  },
];

export const ROAR_MERCHANDISE_FALLBACK_PRODUCTS: any[] = [
  {
    id: 9401,
    slug: 'merch-ly-su-roar',
    sku: 'RC-MERCH-MUG-350',
    barcode: '8936192094014',
    category: 'gift_voucher',
    sub_category: 'Quà Tặng Merchandise',
    name_vi: 'Ly Sứ ROAR Heritage 350ml (Viền Vàng Kim)',
    name_en: 'ROAR Heritage Matte Ceramic Mug 350ml',
    subtitle_vi: 'Gốm sứ men lì xanh rừng #003D25 viền mạ vàng champagne · Logo ROAR in nổi sang trọng',
    subtitle_en: 'Matte forest-green ceramic mug with brushed gold rim & embossed ROAR crest',
    description_vi:
      'Ly sứ cao cấp ROAR Heritage dung tích 350ml nung ở 1.280°C, lớp men lì xanh rừng đặc trưng viền mạ vàng champagne tinh tế. Giữ nhiệt tốt cho cà phê Phin, Espresso Americano hoặc Latte, đi kèm hộp giấy quà tặng cứng sang trọng.',
    description_en:
      'High-fired 350ml matte forest-green ceramic mug finished with a subtle champagne-gold rim and ROAR crest. Ideal for Vietnamese Phin, Americano, or Latte, delivered in a rigid gift box.',
    coffee_type: 'ROAR Merchandise',
    blend_summary_vi: 'Gốm sứ nung 1.280°C · Men lì cao cấp viền mạ vàng',
    blend_summary_en: '1,280°C stoneware ceramic · Matte glaze & gold rim',
    blend_public: 1,
    roast_profile_vi: 'Dung tích 350ml · Kèm hộp quà ROAR',
    roast_profile_en: '350ml capacity · Includes ROAR gift box',
    tasting_notes_vi: 'Chịu nhiệt cao · Quà tặng văn phòng & người yêu cà phê',
    tasting_notes_en: 'Heat-retaining stoneware · Ideal desk & coffee gift',
    brewing_methods_json: '[]',
    variants_json: JSON.stringify([
      { label: 'Ly Sứ Đơn 350ml (Kèm hộp quà)', priceVnd: 185000, priceUsd: 7.5 },
      { label: 'Bộ 2 Ly Sứ Heritage + Hộp Quà Đôi', priceVnd: 349000, priceUsd: 14.0 },
    ]),
    packaging_options_json: JSON.stringify(['Hộp quà ROAR']),
    pricing_tiers_json: '[]',
    price_vnd: 185000,
    price_usd: 7.5,
    inventory: 180,
    moq: '1 sản phẩm',
    status: 'active',
    is_demo_data: 0,
    mascot_slug: '',
    origin_region: 'ROAR COFFEE® Merchandise',
    image_key: 'merch_roar_mug',
    gallery_images_json: '[]',
    featured: 1,
  },
  {
    id: 9402,
    slug: 'merch-phin-ca-phe-roar',
    sku: 'RC-MERCH-PHIN-01',
    barcode: '8936192094021',
    category: 'gift_voucher',
    sub_category: 'Quà Tặng Merchandise',
    name_vi: 'Phin Cà Phê Nhôm Anodized Cao Cấp ROAR',
    name_en: 'ROAR Anodized Aluminum Vietnamese Phin Filter',
    subtitle_vi: 'Nhôm Anodized xanh rừng kết hợp nắp & gài mạ vàng champagne · Lỗ chiết xuất chuẩn dòng chảy',
    subtitle_en: 'Forest-green anodized aluminum phin with brushed gold lid & calibrated extraction holes',
    description_vi:
      'Phin cà phê ROAR chế tác từ nhôm Anodized siêu bền chống oxy hóa, an toàn thực phẩm tuyệt đối, thiết kế mật độ lỗ chiết xuất chuẩn giúp từng giọt cà phê nhỏ đều, đậm hương và sạch cặn. Logo ROAR khắc laser tinh xảo.',
    description_en:
      'Precision-machined food-grade anodized aluminum Vietnamese Phin with calibrated perforation for clean, aromatic slow-drip extraction. Laser-engraved with the ROAR emblem.',
    coffee_type: 'ROAR Merchandise',
    blend_summary_vi: 'Nhôm Anodized cao cấp không gỉ · Khắc laser ROAR',
    blend_summary_en: 'Food-grade anodized aluminum · Laser-engraved ROAR',
    blend_public: 1,
    roast_profile_vi: 'Phin tiêu chuẩn pha 20–25g bột cà phê',
    roast_profile_en: 'Standard size for 20–25g ground coffee',
    tasting_notes_vi: 'Nhỏ giọt đều 4–5 phút · Sạch cặn · Bền màu theo năm tháng',
    tasting_notes_en: 'Even 4–5 min drip · Clean cup · Scratch-resistant finish',
    brewing_methods_json: '[]',
    variants_json: JSON.stringify([
      { label: 'Phin Tiêu Chuẩn 25g (Xanh Rừng · Vàng)', priceVnd: 149000, priceUsd: 6.0 },
      { label: 'Bộ Phin + Ly Thủy Tinh Sọc + Hộp Quà', priceVnd: 219000, priceUsd: 8.8 },
    ]),
    packaging_options_json: JSON.stringify(['Hộp quà ROAR']),
    pricing_tiers_json: '[]',
    price_vnd: 149000,
    price_usd: 6.0,
    inventory: 180,
    moq: '1 sản phẩm',
    status: 'active',
    is_demo_data: 0,
    mascot_slug: '',
    origin_region: 'ROAR COFFEE® Merchandise',
    image_key: 'merch_roar_phin',
    gallery_images_json: '[]',
    featured: 1,
  },
  {
    id: 9403,
    slug: 'merch-binh-giu-nhiet-roar',
    sku: 'RC-MERCH-TRM-500',
    barcode: '8936192094038',
    category: 'gift_voucher',
    sub_category: 'Quà Tặng Merchandise',
    name_vi: 'Bình Giữ Nhiệt ROAR Inox 304 Cao Cấp 500ml',
    name_en: 'ROAR 304 Stainless Insulated Vacuum Bottle 500ml',
    subtitle_vi: 'Inox 304 hai lớp chân không · Giữ nóng 12h / lạnh 24h · Sơn tĩnh điện xanh rừng viền cổ vàng',
    subtitle_en: 'Double-wall vacuum 304 stainless steel · 12h hot / 24h cold · Matte forest green & gold ring',
    description_vi:
      'Bình giữ nhiệt ROAR dung tích 500ml làm từ thép không gỉ Inox 304 an toàn tuyệt đối, không bám mùi cà phê. Công nghệ cách nhiệt chân không 2 lớp giữ cà phê đá lạnh suốt 24 giờ và cà phê nóng đến 12 giờ, chống đọng sương ngoài thân bình.',
    description_en:
      '500ml double-wall vacuum insulated flask in taste-neutral 304 stainless steel. Keeps iced coffee cold for 24 hours and hot brews steaming for 12 hours with zero exterior condensation.',
    coffee_type: 'ROAR Merchandise',
    blend_summary_vi: 'Inox 304 chuẩn thực phẩm · Gioăng silicone chống tràn',
    blend_summary_en: 'Food-grade 304 stainless steel · Leakproof silicone seal',
    blend_public: 1,
    roast_profile_vi: 'Dung tích 500ml · Giữ nóng 12h · Giữ lạnh 24h',
    roast_profile_en: '500ml · 12h hot / 24h cold retention',
    tasting_notes_vi: 'Không bám mùi cà phê · Vừa hộc đựng ly ô tô & balo',
    tasting_notes_en: 'Odor-free interior · Fits standard car cupholders',
    brewing_methods_json: '[]',
    variants_json: JSON.stringify([
      { label: 'Bình Giữ Nhiệt 500ml (Xanh Rừng · Viền Vàng)', priceVnd: 349000, priceUsd: 14.0 },
      { label: 'Bản Khắc Tên Cá Nhân + Hộp Quà Doanh Nghiệp', priceVnd: 389000, priceUsd: 15.6 },
    ]),
    packaging_options_json: JSON.stringify(['Hộp quà ROAR']),
    pricing_tiers_json: '[]',
    price_vnd: 349000,
    price_usd: 14.0,
    inventory: 180,
    moq: '1 sản phẩm',
    status: 'active',
    is_demo_data: 0,
    mascot_slug: '',
    origin_region: 'ROAR COFFEE® Merchandise',
    image_key: 'merch_roar_thermos',
    gallery_images_json: '[]',
    featured: 1,
  },
  {
    id: 9404,
    slug: 'merch-non-luoi-trai-roar',
    sku: 'RC-MERCH-CAP-01',
    barcode: '8936192094045',
    category: 'gift_voucher',
    sub_category: 'Quà Tặng Merchandise',
    name_vi: 'Nón Lưỡi Trai ROAR COFFEE® Cotton Thêu Nổi',
    name_en: 'ROAR COFFEE® Embroidered Cotton Twill Cap',
    subtitle_vi: 'Vải kaki cotton 100% thoáng khí · Logo ROAR thêu chỉ vàng kim 3D sắc nét · Khóa đồng điều chỉnh',
    subtitle_en: '100% breathable cotton twill · 3D metallic gold embroidered ROAR crest · Brass strap buckle',
    description_vi:
      'Nón lưỡi trai form chuẩn cổ điển ROAR COFFEE® may từ vải kaki cotton dày dặn, thấm hút mồ hôi tốt, giữ form cứng cáp. Nổi bật với biểu tượng ROAR thêu nổi 3D bằng chỉ vàng ánh kim và khóa gài đồng khắc chìm phía sau.',
    description_en:
      'Classic structured 6-panel cap crafted from heavyweight breathable cotton twill with 3D metallic-gold ROAR crest embroidery and an adjustable antique brass strap.',
    coffee_type: 'ROAR Merchandise',
    blend_summary_vi: 'Cotton Twill 100% cao cấp · Thêu nổi 3D chỉ vàng kim',
    blend_summary_en: '100% heavyweight cotton twill · 3D gold embroidery',
    blend_public: 1,
    roast_profile_vi: 'Freesize (54–60cm) · Khóa đồng tinh chỉnh linh hoạt',
    roast_profile_en: 'One size (54–60cm) · Adjustable brass buckle',
    tasting_notes_vi: 'Phù hợp dã ngoại, đi cà phê cuối tuần & quà tặng đồng phục',
    tasting_notes_en: 'Ideal for daily wear, travel & coffee lover gifting',
    brewing_methods_json: '[]',
    variants_json: JSON.stringify([
      { label: 'Xanh Rừng Thêu Chỉ Vàng (Freesize)', priceVnd: 229000, priceUsd: 9.2 },
    ]),
    packaging_options_json: JSON.stringify(['Túi rút ROAR']),
    pricing_tiers_json: '[]',
    price_vnd: 229000,
    price_usd: 9.2,
    inventory: 180,
    moq: '1 sản phẩm',
    status: 'active',
    is_demo_data: 0,
    mascot_slug: '',
    origin_region: 'ROAR COFFEE® Merchandise',
    image_key: 'merch_roar_cap',
    gallery_images_json: '[]',
    featured: 1,
  },
  {
    id: 9405,
    slug: 'merch-du-gap-tu-dong-roar',
    sku: 'RC-MERCH-UMB-UV',
    barcode: '8936192094052',
    category: 'gift_voucher',
    sub_category: 'Quà Tặng Merchandise',
    name_vi: 'Dù Gập Tự Động 2 Chiều ROAR Chống Tia UV 50+',
    name_en: 'ROAR Auto-Open/Close UV50+ Folding Umbrella',
    subtitle_vi: 'Tán dù xanh rừng phủ đen chống tia UV 99% · Khung sợi thủy tinh chống lật gió · Cán gỗ óc chó nút đồng',
    subtitle_en: 'UPF 50+ windproof fiberglass frame · Forest-green canopy · Walnut handle with brass button',
    description_vi:
      'Dù gập tự động 2 chiều ROAR thiết kế đóng mở 1 chạm mượt mà, vải Pongee 210T trượt nước siêu nhanh và phủ lớp chống tia cực tím UPF 50+. Tay cầm gỗ óc chó thật phối nút bấm mạ vàng sang trọng, vừa lịch lãm vừa bền bỉ trong mọi thời tiết.',
    description_en:
      'One-touch auto open/close folding umbrella with water-repellent UPF 50+ 210T Pongee canopy, 8 wind-resistant fiberglass ribs, and a sculpted walnut handle with brass push-button.',
    coffee_type: 'ROAR Merchandise',
    blend_summary_vi: 'Vải Pongee 210T chống UV50+ · Nan sợi thủy tinh · Cán gỗ óc chó',
    blend_summary_en: '210T Pongee UPF50+ · Fiberglass ribs · Walnut handle',
    blend_public: 1,
    roast_profile_vi: 'Đường kính mở 102cm · Gấp gọn 31cm · Kèm bao vải',
    roast_profile_en: '102cm canopy · 31cm folded · Includes matching sleeve',
    tasting_notes_vi: 'Đóng mở tự động 1 nút bấm · Quà tặng khách hàng & doanh nghiệp',
    tasting_notes_en: 'One-hand auto button · Executive corporate gift favorite',
    brewing_methods_json: '[]',
    variants_json: JSON.stringify([
      { label: 'Xanh Rừng Cán Gỗ Óc Chó (Tự động 2 chiều)', priceVnd: 289000, priceUsd: 11.5 },
    ]),
    packaging_options_json: JSON.stringify(['Bao vải đồng bộ ROAR']),
    pricing_tiers_json: '[]',
    price_vnd: 289000,
    price_usd: 11.5,
    inventory: 180,
    moq: '1 sản phẩm',
    status: 'active',
    is_demo_data: 0,
    mascot_slug: '',
    origin_region: 'ROAR COFFEE® Merchandise',
    image_key: 'merch_roar_umbrella',
    gallery_images_json: '[]',
    featured: 1,
  },
  {
    id: 9406,
    slug: 'merch-tui-tote-canvas-roar',
    sku: 'RC-MERCH-TOTE-SET',
    barcode: '8936192094069',
    category: 'gift_voucher',
    sub_category: 'Quà Tặng Merchandise',
    name_vi: 'Túi Tote Canvas ROAR & Bộ Sổ Tay Thưởng Vị',
    name_en: 'ROAR Heavyweight Canvas Tote & Tasting Notebook Set',
    subtitle_vi: 'Canvas mộc 12oz quai xanh rừng đinh tán đồng · Tùy chọn kèm sổ tay bìa cứng & bút kim loại',
    subtitle_en: '12oz organic canvas tote with forest-green straps · Optional tasting notebook & brass pen',
    description_vi:
      'Túi Tote ROAR may từ vải bố canvas mộc 12oz dày dặn, đựng vừa laptop 15 inch và 2 túi cà phê 500g, quai dệt xanh rừng gia cố đinh tán chắc chắn. Bản Combo tặng kèm Sổ Tay Thưởng Vị bìa cứng ép kim vàng và bút kim loại đồng.',
    description_en:
      'Heavyweight 12oz unbleached canvas tote with riveted forest-green webbing straps that comfortably fits a 15" laptop. Available solo or as a gift set with our gold-foiled coffee tasting notebook and brass pen.',
    coffee_type: 'ROAR Merchandise',
    blend_summary_vi: 'Vải bố Canvas 12oz dày dặn · In lụa xanh rừng & ánh kim',
    blend_summary_en: '12oz heavyweight canvas · Forest-green & gold print',
    blend_public: 1,
    roast_profile_vi: 'Kích thước 36×40×10cm · Chịu tải 10kg',
    roast_profile_en: '36×40×10cm · 10kg load capacity',
    tasting_notes_vi: 'Thân thiện môi trường · Đựng vừa laptop 15" & hộp cà phê',
    tasting_notes_en: 'Eco-friendly daily carry · Fits 15" laptop & coffee bags',
    brewing_methods_json: '[]',
    variants_json: JSON.stringify([
      { label: 'Túi Tote Canvas 12oz (Bản lẻ)', priceVnd: 169000, priceUsd: 6.8 },
      { label: 'Combo Quà Tặng (Túi Tote + Sổ Tay + Bút Đồng)', priceVnd: 259000, priceUsd: 10.4 },
    ]),
    packaging_options_json: JSON.stringify(['Túi vải & hộp quà']),
    pricing_tiers_json: '[]',
    price_vnd: 259000,
    price_usd: 10.4,
    inventory: 180,
    moq: '1 sản phẩm',
    status: 'active',
    is_demo_data: 0,
    mascot_slug: '',
    origin_region: 'ROAR COFFEE® Merchandise',
    image_key: 'merch_roar_tote',
    gallery_images_json: '[]',
    featured: 1,
  },
];

export async function fetchProductsWithFallback(queryParams?: URLSearchParams): Promise<Product[]> {
  const qs = queryParams ? queryParams.toString() : '';
  const live = await fetchJsonSafe(`/api/products${qs ? `?${qs}` : ''}`);
  if (live && Array.isArray(live.products)) {
    return live.products.map((p: any) => ({
      ...standardizeCoffeeProductName(p),
      categories: resolveProductCategories(p),
    }));
  }

  const snap = await loadStaticSnapshot();
  if (!snap?.tables?.products) return [];

  const mergedRawProducts = [...snap.tables.products];
  for (const extra of [...MASCOT_TRIO_FALLBACK_PRODUCTS, ...ROAR_MERCHANDISE_FALLBACK_PRODUCTS]) {
    if (!mergedRawProducts.some((p) => p.slug === extra.slug)) {
      mergedRawProducts.push(extra);
    }
  }

  const category = queryParams?.get('category');
  const subGroup = queryParams?.get('sub_group');
  const screen = queryParams?.get('screen');
  const processing = queryParams?.get('processing');
  const coffeeType = queryParams?.get('coffee_type');
  const mascot = queryParams?.get('mascot');
  const status = queryParams?.get('status');
  const search = queryParams?.get('search')?.trim().toLowerCase();

  const normalizedCategory =
    category === 'ca-phe-phin-giay' || category === 'drip-bag'
      ? 'drip_bag'
      : category === 'hat-do-an-nhe-cacao' || category === 'nuts-snacks-cacao'
      ? 'nuts_snacks_cacao'
      : category;
  const dripBagOrder: Record<string, number> = {
    'phin-giay-dam-vi': 1,
    'phin-giay-gu-viet': 2,
    'phin-giay-vi-thanh': 3,
  };
  const nutsPriorityOrder: Record<string, number> = {
    'ROAR-HT-DM': 1,
    'ROAR-HT-DN': 2,
    'ROAR-HT-MV23': 3,
    'ROAR-HT-MX5': 4,
  };

  return mergedRawProducts
    .map((p) => {
      const isLegacyGiftOrMerch =
        p.category === 'roasted' &&
        (p.sub_category === 'Gift Voucher' ||
          p.sub_category === 'Quà Tặng Merchandise' ||
          String(p.slug || '').startsWith('gift-voucher-') ||
          String(p.slug || '').startsWith('merch-'));
      return isLegacyGiftOrMerch ? { ...p, category: 'gift_voucher' } : p;
    })
    .filter((p) => p.status !== 'draft')
    .filter((p) => {
      if (!normalizedCategory || normalizedCategory === 'all') return true;
      if (normalizedCategory === 'gift_voucher') {
        return (
          productHasCategory(p, 'gift_voucher') ||
          p.sub_category === 'Gift Voucher' ||
          p.sub_category === 'Quà Tặng Merchandise' ||
          String(p.slug || '').startsWith('gift-voucher-') ||
          String(p.slug || '').startsWith('merch-')
        );
      }
      if (normalizedCategory === 'roasted') {
        return (
          productHasCategory(p, 'roasted') &&
          p.sub_category !== 'Gift Voucher' &&
          p.sub_category !== 'Quà Tặng Merchandise' &&
          !String(p.slug || '').startsWith('merch-')
        );
      }
      return productHasCategory(p, normalizedCategory);
    })
    .filter((p) => {
      if (!subGroup || subGroup === 'all') return true;
      const g = subGroup.trim().toLowerCase();
      return String(p.sub_category || '').trim().toLowerCase() === g;
    })
    .filter((p) => (!screen || screen === 'all' ? true : p.screen_size === screen))
    .filter((p) => (!processing || processing === 'all' ? true : p.processing_method === processing))
    .filter((p) => (!coffeeType || coffeeType === 'all' ? true : String(p.coffee_type || '').toLowerCase().includes(coffeeType.toLowerCase())))
    .filter((p) => (!mascot ? true : p.mascot_slug === mascot))
    .filter((p) => (!status || status === 'all' ? true : p.status === status))
    .filter((p) => {
      if (!search) return true;
      return (
        String(p.name_vi || '').toLowerCase().includes(search) ||
        String(p.name_en || '').toLowerCase().includes(search) ||
        String(p.sku || '').toLowerCase().includes(search) ||
        String(p.variants_json || '').toLowerCase().includes(search) ||
        String(p.barcode || '').toLowerCase().includes(search) ||
        String(p.sub_category || '').toLowerCase().includes(search) ||
        String(p.grading_spec || '').toLowerCase().includes(search) ||
        String(p.coffee_type || '').toLowerCase().includes(search) ||
        String(p.origin_region || '').toLowerCase().includes(search)
      );
    })
    .sort((a, b) => {
      if (normalizedCategory === 'drip_bag' || (a.category === 'drip_bag' && b.category === 'drip_bag')) {
        const oa = dripBagOrder[String(a.slug)] ?? 99;
        const ob = dripBagOrder[String(b.slug)] ?? 99;
        if (oa !== ob) return oa - ob;
      }
      if (normalizedCategory === 'nuts_snacks_cacao' || (a.category === 'nuts_snacks_cacao' && b.category === 'nuts_snacks_cacao')) {
        const na = nutsPriorityOrder[String(a.sku)] ?? 99;
        const nb = nutsPriorityOrder[String(b.sku)] ?? 99;
        if (na !== nb) return na - nb;
        return (a.id || 0) - (b.id || 0);
      }
      return (b.featured || 0) - (a.featured || 0) || (a.id || 0) - (b.id || 0);
    })
    .map(mapProductRow);
}

export async function fetchProductBySlugWithFallback(
  slug: string
): Promise<{ product: Product; reviews: any[]; related: Product[] } | null> {
  const live = await fetchJsonSafe(`/api/products/${encodeURIComponent(slug)}`);
  if (live?.product) {
    return {
      ...live,
      product: {
        ...standardizeCoffeeProductName(live.product),
        categories: resolveProductCategories(live.product),
      },
      related: Array.isArray(live.related)
        ? live.related.map((r: any) => ({
            ...standardizeCoffeeProductName(r),
            categories: resolveProductCategories(r),
          }))
        : [],
    };
  }

  const snap = await loadStaticSnapshot();
  const baseProducts = snap?.tables?.products ? [...snap.tables.products] : [];
  for (const extra of [...MASCOT_TRIO_FALLBACK_PRODUCTS, ...ROAR_MERCHANDISE_FALLBACK_PRODUCTS]) {
    if (!baseProducts.some((p) => p.slug === extra.slug)) {
      baseProducts.push(extra);
    }
  }
  if (baseProducts.length === 0) return null;

  const found = baseProducts.find((p) => p.slug === slug && p.status !== 'draft');
  if (!found) return null;

  const related = baseProducts
    .filter((p) => p.category === found.category && p.id !== found.id && p.status !== 'draft')
    .slice(0, 4)
    .map(mapProductRow);

  let reviews: any[] = [];
  try {
    const { getStaticProductReviews } = await import('./staticRuntime');
    reviews = getStaticProductReviews(slug);
  } catch {
    reviews = [];
  }

  return {
    product: mapProductRow(found),
    reviews,
    related,
  };
}

let cachedBundledJournal: any[] | null = null;

async function loadBundledJournalArticles(): Promise<any[]> {
  if (cachedBundledJournal) return cachedBundledJournal;
  try {
    const mod = await import('../data/journalArticlesBundle.json');
    const arr = Array.isArray(mod.default) ? mod.default : [];
    cachedBundledJournal = arr;
    return arr;
  } catch {
    return [];
  }
}

function normalizeJournalArticle(a: any) {
  return {
    ...a,
    published: a.published === 0 || a.published === false ? 0 : 1,
    tags: Array.isArray(a.tags) ? a.tags : safeParseJson(a.tags_json, []),
    gallery: Array.isArray(a.gallery) ? a.gallery : safeParseJson(a.gallery_json, []),
    chart_type: String(a.chart_type || ''),
  };
}

function mergeJournalLists(bundled: any[], primary: any[]): any[] {
  const bySlug = new Map<string, any>();
  for (const a of bundled) {
    if (a?.slug) bySlug.set(String(a.slug), normalizeJournalArticle(a));
  }
  for (const a of primary) {
    if (a?.slug) bySlug.set(String(a.slug), normalizeJournalArticle(a));
  }
  return Array.from(bySlug.values()).filter((a) => a.published === 1 || a.published === true);
}

export async function fetchJournalWithFallback(queryParams?: URLSearchParams): Promise<any[]> {
  const qs = queryParams ? queryParams.toString() : '';
  const category = queryParams?.get('category');
  const stream = queryParams?.get('stream')?.trim().toLowerCase();
  const series = queryParams?.get('series')?.trim().toLowerCase();
  const search = queryParams?.get('search')?.trim().toLowerCase();
  const isMarketStream =
    stream === 'market_news' ||
    stream === 'market-news' ||
    series === 'market_news' ||
    series === 'market-news';

  const live = await fetchJsonSafe(`/api/journal${qs ? `?${qs}` : ''}`);
  if (isMarketStream) {
    // Strictly trust the live API for Market Bulletin (even when empty []) — never fall back to legacy Journal.
    if (live && Array.isArray(live.articles)) {
      return live.articles.map(normalizeJournalArticle).filter((a: any) => {
        if (!(a.published === 1 || a.published === true)) return false;
        const wf = String(a.workflow_status || '').trim().toLowerCase();
        if (wf && wf !== 'published') return false;
        const st = String(a.stream || '').trim().toLowerCase();
        const ser = String(a.series || '').trim().toLowerCase().replace(/[\s_]+/g, '-');
        return st === 'market_news' || ser === 'market-news' || ser === 'market-bulletin' || ser === 'ban-tin-thi-truong';
      });
    }
    const snap = await loadStaticSnapshot();
    return (snap?.tables?.journal_articles || [])
      .map(normalizeJournalArticle)
      .filter((a: any) => {
        if (!(a.published === 1 || a.published === true)) return false;
        const wf = String(a.workflow_status || '').trim().toLowerCase();
        if (wf && wf !== 'published') return false;
        const st = String(a.stream || '').trim().toLowerCase();
        const ser = String(a.series || '').trim().toLowerCase().replace(/[\s_]+/g, '-');
        return st === 'market_news' || ser === 'market-news' || ser === 'market-bulletin' || ser === 'ban-tin-thi-truong';
      });
  }

  const [snap, bundled] = await Promise.all([
    loadStaticSnapshot(),
    loadBundledJournalArticles(),
  ]);

  const primary =
    live && Array.isArray(live.articles) && live.articles.length > 0
      ? live.articles
      : snap?.tables?.journal_articles || [];

  // Always merge with the 80-article bundled curriculum unless filtered server-side
  const merged = qs && live && Array.isArray(live.articles) && live.articles.length >= 80
    ? live.articles.map(normalizeJournalArticle)
    : mergeJournalLists(bundled, primary);

  return merged
    .filter((a: any) => (!category || category === 'all' ? true : a.category === category))
    .filter((a: any) => (!stream || stream === 'all' ? true : String(a.stream || 'journal').trim().toLowerCase() === stream))
    .filter((a: any) => (!series || series === 'all' ? true : String(a.series || '').trim().toLowerCase() === series))
    .filter((a: any) => {
      if (!search) return true;
      return (
        String(a.title_vi || '').toLowerCase().includes(search) ||
        String(a.title_en || '').toLowerCase().includes(search) ||
        String(a.excerpt_vi || '').toLowerCase().includes(search) ||
        String(a.excerpt_en || '').toLowerCase().includes(search) ||
        String(a.slug || '').toLowerCase().includes(search)
      );
    });
}

export async function fetchArticleBySlugWithFallback(
  slug: string,
  opts?: { stream?: string }
): Promise<{ article: any; related: any[] } | null> {
  const qs = opts?.stream ? `?stream=${encodeURIComponent(opts.stream)}` : '';
  const isMarketStream =
    opts?.stream === 'market_news' || opts?.stream === 'market-news';
  try {
    const res = await fetch(`/api/journal/${encodeURIComponent(slug)}${qs}`);
    if (res.status === 404) {
      // Authoritative 404 from live API (draft, unpublished, or wrong stream) — never leak from stale static snapshot!
      return null;
    }
    if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
      const live = await res.json();
      if (live?.article) return live;
    }
  } catch {
    // Network unreachable — fall through to static snapshot only
  }

  const snap = await loadStaticSnapshot();
  if (isMarketStream) {
    const list = (snap?.tables?.journal_articles || [])
      .map(normalizeJournalArticle)
      .filter((a: any) => {
        if (!(a.published === 1 || a.published === true)) return false;
        const wf = String(a.workflow_status || '').trim().toLowerCase();
        if (wf && wf !== 'published') return false;
        const st = String(a.stream || '').trim().toLowerCase();
        const ser = String(a.series || '').trim().toLowerCase().replace(/[\s_]+/g, '-');
        return st === 'market_news' || ser === 'market-news' || ser === 'market-bulletin' || ser === 'ban-tin-thi-truong';
      });
    const found = list.find((a) => a.slug === slug);
    if (!found) return null;
    return {
      article: found,
      related: list.filter((a) => a.slug !== found.slug).slice(0, 3),
    };
  }

  const bundled = await loadBundledJournalArticles();
  const all = mergeJournalLists(bundled, snap?.tables?.journal_articles || []);
  const found = all.find((a) => a.slug === slug);
  if (!found) return null;

  const related = all
    .filter((a) => a.slug !== found.slug)
    .sort((a, b) => (a.category === found.category ? 0 : 1) - (b.category === found.category ? 0 : 1))
    .slice(0, 3);

  return {
    article: found,
    related,
  };
}

export async function fetchPromotionsWithFallback(): Promise<any[]> {
  const live = await fetchJsonSafe('/api/promotions');
  if (live && Array.isArray(live.promotions)) {
    return live.promotions;
  }

  const snap = await loadStaticSnapshot();
  if (!snap?.tables?.promotions) return [];

  const today = new Date().toISOString().slice(0, 10);
  return snap.tables.promotions.filter(
    (p) => (p.active === 1 || p.active === true) && p.start_date <= today && p.end_date >= today
  );
}

function hydrateAndMergeHandbook(
  source: BrewingHandbookArticle[],
  canonicalArticles: BrewingHandbookArticle[]
): BrewingHandbookArticle[] {
  const canonicalBySlug = new Map(canonicalArticles.map((a) => [a.slug, a]));
  const result: BrewingHandbookArticle[] = [];
  const seen = new Set<string>();

  for (const raw of source) {
    if (!raw?.slug || seen.has(raw.slug)) continue;
    seen.add(raw.slug);
    const canon = canonicalBySlug.get(raw.slug);
    if (canon) {
      result.push({
        ...canon,
        ...raw,
        coverImageKey: canon.coverImageKey,
        galleryImages: raw.galleryImages?.length ? raw.galleryImages : canon.galleryImages,
        interlinks: raw.interlinks?.length ? raw.interlinks : canon.interlinks,
        faqs: raw.faqs?.length ? raw.faqs : canon.faqs,
        seoKeywordsVi: raw.seoKeywordsVi || canon.seoKeywordsVi,
        seoKeywordsEn: raw.seoKeywordsEn || canon.seoKeywordsEn,
      });
    } else {
      result.push(raw);
    }
  }

  for (const canon of canonicalArticles) {
    if (!seen.has(canon.slug)) {
      seen.add(canon.slug);
      result.push(canon);
    }
  }

  return result.sort((a, b) => a.id - b.id);
}

export async function fetchBrewingHandbookWithFallback(): Promise<BrewingHandbookArticle[]> {
  const { BREWING_HANDBOOK_ARTICLES } = await import('../data/brewingHandbook');
  const live = await fetchJsonSafe('/api/brewing-handbook');
  if (live && Array.isArray(live.articles) && live.articles.length > 0) {
    return hydrateAndMergeHandbook(live.articles as BrewingHandbookArticle[], BREWING_HANDBOOK_ARTICLES);
  }
  const snap = await loadStaticSnapshot();
  if (snap?.tables?.brewing_handbook_articles?.length) {
    const mapped: BrewingHandbookArticle[] = snap.tables.brewing_handbook_articles
      .filter((r) => r.published === 1 || r.published === true)
      .map((r) => ({
        id: Number(r.id),
        slug: String(r.slug),
        topic: (r.topic || 'phin') as BrewingHandbookArticle['topic'],
        topicVi: String(r.topic_vi || ''),
        topicEn: String(r.topic_en || ''),
        titleVi: String(r.title_vi || ''),
        titleEn: String(r.title_en || r.title_vi || ''),
        excerptVi: String(r.excerpt_vi || ''),
        excerptEn: String(r.excerpt_en || r.excerpt_vi || ''),
        readMinutes: Number(r.read_minutes || 4),
        coverImageKey: String(r.cover_image_key || 'journal_phin_ritual'),
        spec: safeParseJson(r.spec_json, { dose: '', water: '', temp: '', time: '', grindVi: '', grindEn: '' }),
        introVi: safeParseJson(r.intro_vi_json, []),
        introEn: safeParseJson(r.intro_en_json, []),
        stepsVi: safeParseJson(r.steps_vi_json, []),
        stepsEn: safeParseJson(r.steps_en_json, []),
        baristaTipVi: String(r.barista_tip_vi || ''),
        baristaTipEn: String(r.barista_tip_en || ''),
        primaryProductSlug: String(r.primary_product_slug || 'roar-phin-heritage'),
        secondaryProductSlug: String(r.secondary_product_slug || 'roar-dam-bold'),
        upsellHeadlineVi: String(r.upsell_headline_vi || ''),
        upsellHeadlineEn: String(r.upsell_headline_en || ''),
        upsellReasonVi: String(r.upsell_reason_vi || ''),
        upsellReasonEn: String(r.upsell_reason_en || ''),
      }));
    return hydrateAndMergeHandbook(mapped, BREWING_HANDBOOK_ARTICLES);
  }
  return BREWING_HANDBOOK_ARTICLES;
}
