export interface AcademyQuizQuestion {
  qVi: string;
  qEn: string;
  optionsVi: string[];
  optionsEn: string[];
  answerIndex: number;
}

export interface AcademyLesson {
  id: string;
  trackId: string;
  order: number;
  titleVi: string;
  titleEn: string;
  durationMin: number;
  summaryVi: string;
  summaryEn: string;
  keyPointsVi: string[];
  keyPointsEn: string[];
  practiceToolPath: string;
  practiceToolLabelVi: string;
  practiceToolLabelEn: string;
  quiz: AcademyQuizQuestion[];
}

export interface AcademyTrack {
  id: string;
  code: string;
  levelVi: string;
  levelEn: string;
  titleVi: string;
  titleEn: string;
  subtitleVi: string;
  subtitleEn: string;
  rewardPoints: number;
  lessons: AcademyLesson[];
}

export const ACADEMY_TRACKS: AcademyTrack[] = [
  {
    id: 'home-brewer',
    code: 'HB-101',
    levelVi: 'Cơ bản · Tại nhà',
    levelEn: 'Foundation · Home',
    titleVi: 'Home Brewer Mastery',
    titleEn: 'Home Brewer Mastery',
    subtitleVi: 'Làm chủ Phin Việt Nam, Pour-over V60, Cold Brew và kiểm soát cỡ xay chuẩn vị.',
    subtitleEn: 'Master Vietnamese Phin, V60 Pour-over, Cold Brew, and precision grind dialing.',
    rewardPoints: 150,
    lessons: [
      {
        id: 'hb-1',
        trackId: 'home-brewer',
        order: 1,
        titleVi: 'Tỉ lệ vàng cà phê : nước & nhiệt độ chiết xuất',
        titleEn: 'Golden Coffee-to-Water Ratios & Brew Temperature',
        durationMin: 6,
        summaryVi:
          'Hiểu bản chất tỉ lệ 1:15 – 1:17 cho Pour-over, 1:4 cho Phin truyền thống và cách nhiệt độ nước (88°C–94°C) quyết định độ ngọt – chua – đắng.',
        summaryEn:
          'Understand 1:15–1:17 ratios for Pour-over, 1:4 for traditional Phin, and how water temp (88°C–94°C) balances sweetness, acidity, and body.',
        keyPointsVi: [
          'Hạt rang sáng (Light) cần nước nóng 92°C–94°C để mở hương hoa trái.',
          'Hạt rang vừa/đậm (Medium-Dark) hợp 88°C–91°C để tránh chiết xuất vị khét đắng.',
          'Luôn cân gram bột và gram nước bằng cân điện tử thay vì ước lượng muỗng.',
        ],
        keyPointsEn: [
          'Light roasts need 92°C–94°C water to unlock floral and fruity aromatics.',
          'Medium-Dark roasts shine at 88°C–91°C to avoid harsh bitterness.',
          'Always weigh coffee and water in grams rather than using scoops.',
        ],
        practiceToolPath: '/thuoc-co-xay-ty-le-pha',
        practiceToolLabelVi: 'Thực hành trên Thước Cỡ Xay & Tỉ Lệ Pha',
        practiceToolLabelEn: 'Practice in Grind & Ratio Studio',
        quiz: [
          {
            qVi: 'Tỉ lệ phổ biến nhất cho Pour-over V60 cân bằng là gì?',
            qEn: 'What is the most common balanced ratio for V60 Pour-over?',
            optionsVi: ['1:2', '1:6', '1:15 – 1:16', '1:30'],
            optionsEn: ['1:2', '1:6', '1:15 – 1:16', '1:30'],
            answerIndex: 2,
          },
          {
            qVi: 'Nếu pha hạt rang đậm (Dark Roast) bằng nước 98°C, ly cà phê dễ bị lỗi nào nhất?',
            qEn: 'Brewing Dark Roast at 98°C most commonly causes which defect?',
            optionsVi: ['Quá nhạt vị', 'Đắng gắt, chát do quá chiết xuất', 'Không ra màu', 'Vị chua chanh tươi'],
            optionsEn: ['Too watery', 'Harsh bitterness & astringency from over-extraction', 'No color', 'Bright lemon acidity'],
            answerIndex: 1,
          },
        ],
      },
      {
        id: 'hb-2',
        trackId: 'home-brewer',
        order: 2,
        titleVi: 'Giai đoạn ủ (Blooming) & kỹ thuật rót vòng đồng tâm',
        titleEn: 'Blooming Phase & Concentric Pouring Technique',
        durationMin: 7,
        summaryVi:
          'Khí CO₂ tích trữ trong hạt rang mới cản nước thấm đều. Rót gấp đôi lượng bột trong 30–45 giây đầu giúp giải phóng CO₂ và tăng độ ngọt sạch.',
        summaryEn:
          'Trapped CO₂ in fresh beans repels water. Pouring 2x the dose weight for 30–45s degasses the bed for an even, sweet extraction.',
        keyPointsVi: [
          'Lượng nước ủ lý tưởng = 2× đến 3× trọng lượng bột cà phê.',
          'Quan sát bề mặt bột nở phồng và sủi bọt khí — dấu hiệu hạt còn tươi.',
          'Giữ dòng rót mảnh, đều tay, tránh xối thẳng vào thành giấy lọc.',
        ],
        keyPointsEn: [
          'Ideal bloom water weight = 2x to 3x the dry coffee dose.',
          'A rising dome with bubbles confirms fresh roast degassing.',
          'Keep a steady, gentle pour avoiding the paper filter walls.',
        ],
        practiceToolPath: '/dong-ho-pha-che',
        practiceToolLabelVi: 'Thực hành bấm giờ trên Brew Timer',
        practiceToolLabelEn: 'Practice with Interactive Brew Timer',
        quiz: [
          {
            qVi: 'Mục đích chính của giai đoạn Blooming 30–45 giây đầu tiên là gì?',
            qEn: 'What is the primary goal of the initial 30–45s Blooming phase?',
            optionsVi: [
              'Làm nguội bình đựng',
              'Giải phóng khí CO₂ để nước thấm đều vào bột cà phê',
              'Tăng độ đắng tối đa',
              'Làm giấy lọc dày hơn',
            ],
            optionsEn: [
              'Cool down the server',
              'Release CO₂ gas so water saturates grounds evenly',
              'Maximize bitterness',
              'Thicken the paper filter',
            ],
            answerIndex: 1,
          },
        ],
      },
      {
        id: 'hb-3',
        trackId: 'home-brewer',
        order: 3,
        titleVi: 'Pha Phin Việt Nam hiện đại: Ngon đậm không khét',
        titleEn: 'Modern Vietnamese Phin: Rich Body Without Bitterness',
        durationMin: 6,
        summaryVi:
          'Ứng dụng tư duy Specialty cho Phin nhôm/inox: cỡ xay Medium-Coarse, ủ 45 giây, kiểm soát tốc độ nhỏ giọt 45–60 giọt/phút.',
        summaryEn:
          'Applying specialty discipline to Vietnamese Phin: medium-coarse grind, 45s bloom, and a steady 45–60 drops/minute flow.',
        keyPointsVi: [
          'Không nén nắp gài quá chặt vì sẽ làm tắc dòng và chiết xuất đắng chát.',
          'Dùng 25g Fine Robusta Honey hoặc Blend 70/30 cho hậu vị sô-cô-la ngọt.',
          'Tổng thời gian nhỏ giọt lý tưởng từ 4 phút 30 giây đến 6 phút.',
        ],
        keyPointsEn: [
          'Avoid pressing the gravity insert too hard to prevent choking and harshness.',
          'Use 25g Fine Robusta Honey or a 70/30 blend for sweet chocolate body.',
          'Target total drip time between 4m30s and 6m00s.',
        ],
        practiceToolPath: '/cong-thuc-pha-che',
        practiceToolLabelVi: 'Xem thư viện Công Thức Pha Chế',
        practiceToolLabelEn: 'Open Brew Recipes Library',
        quiz: [
          {
            qVi: 'Nếu Phin chảy quá nhanh (chỉ 1 phút 30 giây là xong), cần điều chỉnh gì?',
            qEn: 'If a Phin finishes dripping in just 1m30s, what should you adjust?',
            optionsVi: [
              'Xay mịn hơn một chút hoặc tăng nhẹ lượng bột',
              'Xay thô hơn nữa',
              'Dùng nước lạnh',
              'Bỏ nắp gài ra ngoài',
            ],
            optionsEn: [
              'Grind slightly finer or increase dose slightly',
              'Grind even coarser',
              'Use cold water',
              'Remove the filter insert',
            ],
            answerIndex: 0,
          },
        ],
      },
      {
        id: 'hb-4',
        trackId: 'home-brewer',
        order: 4,
        titleVi: 'Chẩn đoán lỗi vị giác: Chua gắt, Đắng chát & Loãng',
        titleEn: 'Taste Diagnostics: Sour, Bitter, and Hollow Cups',
        durationMin: 6,
        summaryVi:
          'Sử dụng nguyên tắc Coffee Compass: chua gắt là thiếu chiết xuất (Under-extracted), đắng khô là quá chiết xuất (Over-extracted).',
        summaryEn:
          'Use Coffee Compass logic: sharp sourness indicates under-extraction; dry bitterness indicates over-extraction.',
        keyPointsVi: [
          'Chua gắt + loãng → Xay mịn hơn hoặc tăng thời gian chiết xuất.',
          'Đắng khét + khô miệng → Xay thô hơn hoặc hạ nhiệt độ nước 2–3°C.',
          'Mỗi lần tinh chỉnh chỉ thay đổi DUY NHẤT 1 biến số (thường là cỡ xay trước).',
        ],
        keyPointsEn: [
          'Sharp & sour → Grind finer or extend brew time.',
          'Bitter & dry → Grind coarser or lower water temp by 2–3°C.',
          'Change ONLY ONE variable at a time (adjust grind size first).',
        ],
        practiceToolPath: '/cham-diem-ly-ca-phe',
        practiceToolLabelVi: 'Ghi nhật ký vị giác tại Coffee Tasting Lab',
        practiceToolLabelEn: 'Log flavor notes in Coffee Tasting Lab',
        quiz: [
          {
            qVi: 'Nguyên tắc vàng khi chỉnh công thức pha bị lỗi vị là gì?',
            qEn: 'What is the golden rule when troubleshooting a coffee recipe?',
            optionsVi: [
              'Đổi đồng thời cả cỡ xay, nhiệt độ và loại hạt',
              'Chỉ thay đổi 1 biến số mỗi lần để biết chính xác tác động',
              'Luôn đổ thêm đường để che vị',
              'Tăng lượng nước lên gấp đôi',
            ],
            optionsEn: [
              'Change grind, temperature, and beans all at once',
              'Change only 1 variable per brew to isolate its effect',
              'Always add sugar to mask defects',
              'Double the water volume',
            ],
            answerIndex: 1,
          },
        ],
      },
    ],
  },
  {
    id: 'barista-espresso',
    code: 'BE-201',
    levelVi: 'Chuyên nghiệp · Quầy Bar',
    levelEn: 'Professional · Barista',
    titleVi: 'Barista Pro & Espresso Extraction',
    titleEn: 'Barista Pro & Espresso Extraction',
    subtitleVi: 'Dial-in Espresso 1:2 chuẩn xác, kiểm soát channeling và đánh sữa Microfoam mượt như lụa.',
    subtitleEn: 'Precision 1:2 Espresso dialing, channeling prevention, and silky Latte Art microfoam.',
    rewardPoints: 150,
    lessons: [
      {
        id: 'be-1',
        trackId: 'barista-espresso',
        order: 1,
        titleVi: 'Quy trình Dial-in Espresso buổi sáng trong 3 shot',
        titleEn: '3-Shot Morning Espresso Dial-In Protocol',
        durationMin: 7,
        summaryVi:
          'Thiết lập điểm chuẩn 18g bột → 36g chiết xuất trong 25–30 giây ở 9 bar và 93°C, ghi lại biến thiên độ ẩm không khí.',
        summaryEn:
          'Establish your 18g in → 36g out in 25–30s baseline at 9 bar and 93°C, adapting for daily ambient humidity shifts.',
        keyPointsVi: [
          'Cố định Dose (18g) và Yield (36g), chỉ xoay cỡ xay để đưa thời gian về 27s.',
          'Luôn purge (xả) 2–3g bột cũ sau khi chỉnh vòng xay để bột mới thực sự ra tay pha.',
          'Nếm thử sau khi khuấy đều crema để cảm nhận toàn bộ độ cân bằng.',
        ],
        keyPointsEn: [
          'Lock Dose (18g) and Yield (36g); adjust grind only to land near 27s.',
          'Purge 2–3g after every burr adjustment to clear retention.',
          'Stir the crema before tasting to evaluate true sweetness and balance.',
        ],
        practiceToolPath: '/thuoc-co-xay-ty-le-pha',
        practiceToolLabelVi: 'Mở Thước Cỡ Xay Espresso',
        practiceToolLabelEn: 'Open Espresso Grind Studio',
        quiz: [
          {
            qVi: 'Sau khi chỉnh vòng máy xay mịn hơn, tại sao Barista nên xả bỏ 2–3g bột đầu?',
            qEn: 'Why should a barista purge 2–3g after adjusting the grinder finer?',
            optionsVi: [
              'Để đẩy hết bột cũ còn tồn trong buồng xay ra ngoài',
              'Để làm nóng lưỡi dao',
              'Để tăng lượng caffeine',
              'Không cần thiết vì máy tự sạch',
            ],
            optionsEn: [
              'To clear old retained grounds from the grind chamber',
              'To heat up the burrs',
              'To boost caffeine',
              'Unnecessary as burrs are self-cleaning',
            ],
            answerIndex: 0,
          },
        ],
      },
      {
        id: 'be-2',
        trackId: 'barista-espresso',
        order: 2,
        titleVi: 'Puck Prep: WDT, dàn phẳng & lực nén (Tamping) chuẩn',
        titleEn: 'Puck Prep: WDT, Distribution & Level Tamping',
        durationMin: 6,
        summaryVi:
          'Loại bỏ hiện tượng dòng chảy rẽ nhánh (Channeling) giúp tăng tỷ lệ chiết xuất đồng đều và crema mịn dày.',
        summaryEn:
          'Eliminate channeling to boost extraction uniformity and achieve tiger-striped, dense crema.',
        keyPointsVi: [
          'Đánh tơi bột bằng kim WDT (0.3–0.4mm) giúp phá vỡ cục vón tĩnh điện.',
          'Nén thẳng mặt phẳng (Level tamp) quan trọng hơn việc dùng lực quá mạnh.',
          'Dùng tay pha không đáy (Bottomless portafilter) để phát hiện tia phun channeling.',
        ],
        keyPointsEn: [
          'WDT needles (0.3–0.4mm) break clumps and homogenize puck density.',
          'A perfectly level tamp matters far more than excessive downward force.',
          'A bottomless portafilter immediately exposes spurting channels.',
        ],
        practiceToolPath: '/cong-cu',
        practiceToolLabelVi: 'Khám phá Bộ Công Cụ Barista',
        practiceToolLabelEn: 'Explore Barista Toolkit',
        quiz: [
          {
            qVi: 'Trong kỹ thuật nén bột (Tamping), yếu tố nào quan trọng nhất để tránh Channeling?',
            qEn: 'During tamping, which factor matters most to prevent channeling?',
            optionsVi: [
              'Nén càng mạnh càng tốt (trên 40kg)',
              'Mặt bánh cà phê phẳng tuyệt đối và mật độ đồng đều',
              'Gõ mạnh vào thành tay pha sau khi nén',
              'Xoay tamper 10 vòng',
            ],
            optionsEn: [
              'Pressing as hard as humanly possible (40kg+)',
              'A completely level puck surface with uniform density',
              'Tapping the side of the portafilter hard after tamping',
              'Polishing by spinning 10 times',
            ],
            answerIndex: 1,
          },
        ],
      },
      {
        id: 'be-3',
        trackId: 'barista-espresso',
        order: 3,
        titleVi: 'Đánh sữa Microfoam bằng âm thanh & nhiệt độ 60°C',
        titleEn: 'Acoustic Microfoam Steaming & 60°C Sweet Spot',
        durationMin: 7,
        summaryVi:
          'Phân biệt âm thanh "xé giấy" (1.8kHz–4.2kHz) khi kéo khí và chuyển sang xoáy cuộn (Vortex) mượt bóng sơn trắng.',
        summaryEn:
          'Recognize the signature "paper-tearing" aeration sound (1.8–4.2kHz) before transitioning into a silky paint-like vortex.',
        keyPointsVi: [
          'Chỉ nạp khí (Stretching) khi sữa còn mát dưới 37°C.',
          'Ngừng đánh ở 60°C–63°C (khi thành ca bắt đầu nóng tay sau 1–2 giây) để giữ vị ngọt lactose.',
          'Kiểm tra âm thanh trực tiếp bằng Phòng Lab Âm Thanh ROAR để luyện tai Barista.',
        ],
        keyPointsEn: [
          'Only aerate (stretch) while the milk is still cool below 37°C.',
          'Stop steaming at 60°C–63°C to preserve natural lactose sweetness.',
          'Verify your steam wand pitch live inside the ROAR Acoustic Coffee Lab.',
        ],
        practiceToolPath: '/phan-tich-am-thanh',
        practiceToolLabelVi: 'Luyện âm đánh sữa tại Acoustic Coffee Lab',
        practiceToolLabelEn: 'Test Steaming Sound in Acoustic Coffee Lab',
        quiz: [
          {
            qVi: 'Âm thanh đặc trưng chuẩn xác nhất khi nạp khí (Stretching) cho Microfoam là gì?',
            qEn: 'What is the signature sound of ideal microfoam stretching?',
            optionsVi: [
              'Tiếng rít chói tai thật lớn',
              'Tiếng "xé giấy" nhẹ nhàng, đều đặn',
              'Tiếng ục ục bọt lớn liên tục',
              'Im lặng hoàn toàn từ đầu đến cuối',
            ],
            optionsEn: [
              'Loud high-pitched screeching',
              'Soft, rhythmic "paper-tearing" sips',
              'Deep loud bubbling and gurgling',
              'Complete silence from start to finish',
            ],
            answerIndex: 1,
          },
        ],
      },
      {
        id: 'be-4',
        trackId: 'barista-espresso',
        order: 4,
        titleVi: 'Vệ sinh cuối ca & bảo trì máy pha Espresso kéo dài tuổi thọ',
        titleEn: 'End-of-Shift Backflush & Preventive Machine Care',
        durationMin: 5,
        summaryVi:
          'Backflush bằng nước nóng hàng ngày, bột vệ sinh mỗi tuần, kiểm tra nguồn nước lọc chống đóng cặn nồi hơi.',
        summaryEn:
          'Daily water backflushing, weekly detergent cycles, and water hardness management to protect boilers and solenoid valves.',
        keyPointsVi: [
          'Xả hơi vòi đánh sữa ngay trước và sau mỗi ly để tránh sữa đóng khô trong vòi.',
          'Kiểm tra độ cứng nước (TDS 75–150 ppm) định kỳ mỗi tháng.',
          'Ghi lịch bảo trì thiết bị tự động để không quên thay gioăng cao su grouphead.',
        ],
        keyPointsEn: [
          'Purge and wipe the steam wand immediately before and after every drink.',
          'Check filtration water hardness (75–150 ppm TDS) monthly.',
          'Track gasket and burr replacement schedules systematically.',
        ],
        practiceToolPath: '/cho-thiet-bi-cu',
        practiceToolLabelVi: 'Định giá & Chăm sóc Thiết Bị Quầy Bar',
        practiceToolLabelEn: 'Value & Inspect Bar Equipment',
        quiz: [
          {
            qVi: 'Khi nào Barista cần xả hơi và lau sạch vòi đánh sữa?',
            qEn: 'When should a barista purge and wipe the steam wand?',
            optionsVi: [
              'Cuối ngày mới cần lau 1 lần',
              'Ngay trước và ngay sau mỗi lần đánh sữa',
              'Mỗi tuần 1 lần',
              'Chỉ khi thấy sữa đổi màu',
            ],
            optionsEn: [
              'Once at closing time',
              'Immediately before and right after every single steam',
              'Once a week',
              'Only when milk discolors',
            ],
            answerIndex: 1,
          },
        ],
      },
    ],
  },
  {
    id: 'artisan-roaster',
    code: 'AR-301',
    levelVi: 'Chuyên sâu · Xưởng Rang',
    levelEn: 'Advanced · Roastery',
    titleVi: 'Artisan Roaster Foundation',
    titleEn: 'Artisan Roaster Foundation',
    subtitleVi: 'Kiểm soát 3 giai đoạn rang, đường cong RoR, First Crack và tỷ lệ phát triển DTR%.',
    subtitleEn: 'Master the 3 roast phases, Rate of Rise (RoR), First Crack timing, and DTR% development.',
    rewardPoints: 150,
    lessons: [
      {
        id: 'ar-1',
        trackId: 'artisan-roaster',
        order: 1,
        titleVi: '3 giai đoạn của một mẻ rang: Drying, Maillard & Development',
        titleEn: 'The 3 Roast Phases: Drying, Maillard & Development',
        durationMin: 7,
        summaryVi:
          'Phân bổ thời gian chuẩn: Drying (~40–45%), Maillard (~35–40% tạo hương caramel/hạt dẻ), và Development (DTR 15%–25% sau First Crack).',
        summaryEn:
          'Balance your roast timeline: Drying (~40–45%), Maillard (~35–40% building caramel aromatics), and Development (15%–25% DTR after First Crack).',
        keyPointsVi: [
          'Giai đoạn Drying kết thúc khoảng 150°C khi hạt chuyển từ xanh sang vàng cỏ khô.',
          'Phản ứng Maillard (150°C–195°C) hình thành hàng trăm hợp chất hương thơm và body.',
          'Giai đoạn Development quyết định độ chua sáng hay ngọt tròn của ly cuối cùng.',
        ],
        keyPointsEn: [
          'Drying completes around 150°C as beans turn from green to pale yellow.',
          'Maillard reactions (150°C–195°C) generate key aromatic and body compounds.',
          'Development time governs bright acidity versus round chocolate sweetness.',
        ],
        practiceToolPath: '/phong-rang-ao',
        practiceToolLabelVi: 'Thực hành mô phỏng tại Phòng Rang Ảo',
        practiceToolLabelEn: 'Simulate Roasts in Virtual Roast Lab',
        quiz: [
          {
            qVi: 'Tỷ lệ DTR (Development Time Ratio) được tính bằng công thức nào?',
            qEn: 'How is Development Time Ratio (DTR) calculated?',
            optionsVi: [
              'Thời gian từ First Crack đến khi xả hạt ÷ Tổng thời gian rang × 100%',
              'Nhiệt độ đầu vào ÷ Nhiệt độ đầu ra',
              'Trọng lượng hạt rang ÷ Trọng lượng nhân xanh',
              'Thời gian làm nguội ÷ Tổng thời gian rang',
            ],
            optionsEn: [
              'Time from First Crack to Drop ÷ Total Roast Time × 100%',
              'Charge temp ÷ Drop temp',
              'Roasted weight ÷ Green weight',
              'Cooling time ÷ Total roast time',
            ],
            answerIndex: 0,
          },
        ],
      },
      {
        id: 'ar-2',
        trackId: 'artisan-roaster',
        order: 2,
        titleVi: 'Lắng nghe First Crack & kiểm soát đường cong RoR giảm đều',
        titleEn: 'Detecting First Crack & Declining RoR Curves',
        durationMin: 6,
        summaryVi:
          'Giảm lửa chủ động trước First Crack để tránh "RoR Crash & Flick" — nguyên nhân gây vị rang khét hoặc vị nướng phẳng (baked).',
        summaryEn:
          'Step down gas ahead of First Crack to avoid RoR Crash & Flick, preventing roasty harshness or flat baked flavors.',
        keyPointsVi: [
          'First Crack thường bắt đầu quanh 194°C–198°C tùy cảm biến đầu dò.',
          'Nghe tiếng nổ giòn lách tách như bắp rang (2.2kHz–6.5kHz) qua Acoustic Lab.',
          'Duy trì RoR giảm mượt mà liên tục từ Turning Point cho đến Drop.',
        ],
        keyPointsEn: [
          'First Crack typically starts around 194°C–198°C depending on probe placement.',
          'Track crisp popcorn-like crack transients (2.2–6.5kHz) in the Acoustic Lab.',
          'Maintain a steadily declining RoR curve from Turning Point to Drop.',
        ],
        practiceToolPath: '/phan-tich-am-thanh',
        practiceToolLabelVi: 'Mở Máy Đo First Crack (Acoustic Lab)',
        practiceToolLabelEn: 'Open First Crack Acoustic Detector',
        quiz: [
          {
            qVi: 'Hiện tượng "RoR Crash & Flick" sau First Crack thường gây ra mùi vị nào?',
            qEn: 'What taste defect does an "RoR Crash & Flick" after First Crack typically cause?',
            optionsVi: [
              'Hương hoa nhài thanh mát',
              'Vị khét bề mặt hoặc phẳng lặng mất độ ngọt sạch',
              'Tăng độ ẩm nhân xanh',
              'Làm hạt nhẹ mùi hơn',
            ],
            optionsEn: [
              'Clean jasmine florals',
              'Roasty scorched notes or flat, muted sweetness',
              'Higher green moisture',
              'Lighter aroma',
            ],
            answerIndex: 1,
          },
        ],
      },
      {
        id: 'ar-3',
        trackId: 'artisan-roaster',
        order: 3,
        titleVi: 'Độ ẩm, tỷ trọng nhân xanh & sự khác biệt Arabica – Fine Robusta',
        titleEn: 'Green Bean Moisture, Density & Arabica vs. Fine Robusta',
        durationMin: 6,
        summaryVi:
          'Hạt Arabica độ cao 1.500m (Cầu Đất) có tỷ trọng cao cần nhiệt đầu vào mạnh hơn Robusta mật độ mềm hơn.',
        summaryEn:
          'High-elevation 1,500m Arabica (Cau Dat) is denser and requires stronger charge energy than softer low-density beans.',
        keyPointsVi: [
          'Độ ẩm nhân xanh chuẩn xuất khẩu nằm trong khoảng 10.5% – 12.0%.',
          'Fine Robusta sơ chế Honey/Natural có nhiều đường bề mặt → dễ cháy cạnh nếu lửa quá gắt giai đoạn đầu.',
          'Kiểm tra tỷ lệ hao hụt trọng lượng (Weight loss 12%–16%) sau mỗi mẻ.',
        ],
        keyPointsEn: [
          'Ideal export green bean moisture sits between 10.5% and 12.0%.',
          'Honey/Natural Fine Robusta holds surface sugars → avoid overly aggressive early heat.',
          'Log weight loss percentage (typically 12%–16%) after every batch.',
        ],
        practiceToolPath: '/kham-pha-nguon-goc',
        practiceToolLabelVi: 'Xem Bản Đồ Vùng Nguyên Liệu Việt Nam',
        practiceToolLabelEn: 'Explore Vietnam Coffee Origins Map',
        quiz: [
          {
            qVi: 'Vì sao hạt sơ chế Honey hoặc Natural cần kiểm soát nhiệt đầu vào mềm hơn Washed?',
            qEn: 'Why do Honey and Natural beans need gentler early heat than Washed beans?',
            optionsVi: [
              'Vì lớp đường tự nhiên bám bên ngoài dễ bị cháy xém (tipping/scorching)',
              'Vì hạt Honey không chứa nước',
              'Vì hạt Natural cứng gấp 5 lần',
              'Không có sự khác biệt nào',
            ],
            optionsEn: [
              'Surface natural sugars scorch or tip more easily under high heat',
              'Honey beans contain zero moisture',
              'Natural beans are 5x harder',
              'There is no difference',
            ],
            answerIndex: 0,
          },
        ],
      },
      {
        id: 'ar-4',
        trackId: 'artisan-roaster',
        order: 4,
        titleVi: 'Degassing, đóng gói van 1 chiều & QC Cupping sau 24 giờ',
        titleEn: 'Degassing, One-Way Valve Packaging & 24h QC Cupping',
        durationMin: 5,
        summaryVi:
          'Làm nguội hạt dưới 4 phút sau Drop, đóng gói túi ghép van 1 chiều và đánh giá Cupping chuẩn SCA để đảm bảo đồng nhất giữa các lô.',
        summaryEn:
          'Cool beans under 4 minutes post-drop, pack in one-way valve bags, and run SCA QC cupping to guarantee lot-to-lot consistency.',
        keyPointsVi: [
          'Hạt Espresso thường đạt đỉnh hương vị sau 7–14 ngày nghỉ khí (Degassing).',
          'Van 1 chiều cho CO₂ thoát ra ngoài mà không để Oxy lọt vào làm ôi dầu cà phê.',
          'Lưu mẫu QC đối chiếu giữa các mẻ rang định kỳ.',
        ],
        keyPointsEn: [
          'Espresso roasts typically peak in sweetness after 7–14 days of degassing.',
          'One-way valves vent CO₂ while blocking oxygen oxidation.',
          'Keep reference QC samples to compare batch consistency.',
        ],
        practiceToolPath: '/cham-diem-ly-ca-phe',
        practiceToolLabelVi: 'Chấm điểm QC trên Tasting Lab',
        practiceToolLabelEn: 'Score QC Batches in Tasting Lab',
        quiz: [
          {
            qVi: 'Công dụng của van 1 chiều trên túi cà phê rang xay là gì?',
            qEn: 'What is the purpose of a one-way degassing valve on roasted coffee bags?',
            optionsVi: [
              'Cho khí CO₂ thoát ra ngoài và ngăn Oxy xâm nhập vào túi',
              'Chỉ để trang trí cho đẹp',
              'Để bơm thêm không khí vào bên trong',
              'Để giữ nhiệt nóng',
            ],
            optionsEn: [
              'Let CO₂ escape while preventing oxygen from entering',
              'Purely decorative',
              'To pump air inside the bag',
              'To keep beans hot',
            ],
            answerIndex: 0,
          },
        ],
      },
    ],
  },
  {
    id: 'cafe-owner-fb',
    code: 'CO-401',
    levelVi: 'Quản trị · Chủ Quán F&B',
    levelEn: 'Management · Cafe Owner',
    titleVi: 'Chủ Quán F&B & Lợi Nhuận Bền Vững',
    titleEn: 'Cafe Business & Sustainable Profit',
    subtitleVi: 'Kiểm soát COGS dưới 30%, tính điểm hòa vốn (BEP), định giá Menu và chọn thiết bị thông minh.',
    subtitleEn: 'Keep COGS under 30%, compute break-even point (BEP), engineer menu pricing, and source equipment wisely.',
    rewardPoints: 150,
    lessons: [
      {
        id: 'co-1',
        trackId: 'cafe-owner-fb',
        order: 1,
        titleVi: 'Cấu trúc chi phí chuẩn quán cà phê: 30% COGS – 25% Nhân sự – 15% Mặt bằng',
        titleEn: 'Healthy Cafe Cost Structure: 30% COGS · 25% Labor · 15% Rent',
        durationMin: 6,
        summaryVi:
          'Hiểu rõ cấu trúc P&L để biết giới hạn trần tiền thuê mặt bằng và giá vốn nguyên liệu cho từng món bán chạy.',
        summaryEn:
          'Master cafe P&L ratios so rent ceilings and beverage food-cost stay healthy from day one.',
        keyPointsVi: [
          'Giá vốn nguyên liệu (COGS) toàn menu nên giữ từ 25% – 32% doanh thu.',
          'Tiền thuê mặt bằng vượt quá 18%–20% doanh thu dự kiến là dấu hiệu rủi ro cao.',
          'Luôn tính cả ly, nắp, ống hút, đá và hao hụt 5% vào giá vốn thực tế.',
        ],
        keyPointsEn: [
          'Keep blended menu COGS between 25% and 32% of revenue.',
          'Rent exceeding 18%–20% of realistic revenue signals high risk.',
          'Include cups, lids, ice, and 5% wastage in every recipe cost.',
        ],
        practiceToolPath: '/du-toan-quan-cafe',
        practiceToolLabelVi: 'Chạy bài toán trên Máy Tính Dự Toán Quán',
        practiceToolLabelEn: 'Model Numbers in Cafe Profit Calculator',
        quiz: [
          {
            qVi: 'Mức COGS (giá vốn nguyên liệu) lý tưởng cho một quán cà phê bền vững thường nằm ở khoảng nào?',
            qEn: 'What is the healthy target COGS percentage for a sustainable cafe?',
            optionsVi: ['5% – 10%', '25% – 32%', '55% – 65%', '75% – 85%'],
            optionsEn: ['5% – 10%', '25% – 32%', '55% – 65%', '75% – 85%'],
            answerIndex: 1,
          },
        ],
      },
      {
        id: 'co-2',
        trackId: 'cafe-owner-fb',
        order: 2,
        titleVi: 'Tính Điểm Hòa Vốn (BEP) theo số ly mỗi ngày',
        titleEn: 'Daily Cup Break-Even Point (BEP) Calculation',
        durationMin: 6,
        summaryVi:
          'Quy đổi toàn bộ định phí hàng tháng ra mục tiêu số ly bán tối thiểu mỗi ngày để điều hành ca làm việc rõ ràng.',
        summaryEn:
          'Translate monthly fixed overhead into a clear daily cup target your team can track every shift.',
        keyPointsVi: [
          'BEP (ly/tháng) = Tổng Định Phí ÷ (Giá bán TB − Biến phí TB mỗi ly).',
          'Chia cho 30 ngày để ra KPI số ly tối thiểu mỗi ngày trước khi có lợi nhuận ròng.',
          'Tăng giá trị đơn trung bình (AOV) bằng combo bánh hoặc cà phê gói mang về.',
        ],
        keyPointsEn: [
          'Monthly BEP cups = Fixed Costs ÷ (Avg Selling Price − Variable Cost per cup).',
          'Divide by 30 days for your daily minimum cup floor.',
          'Lift Average Order Value (AOV) with pastry pairings and retail bean bags.',
        ],
        practiceToolPath: '/tinh-gia-cost-menu',
        practiceToolLabelVi: 'Tính giá vốn từng món tại Menu Cost Engine',
        practiceToolLabelEn: 'Cost Each Drink in Menu Cost Engine',
        quiz: [
          {
            qVi: 'Nếu định phí là 30 triệu/tháng và lãi gộp mỗi ly là 25.000đ, cần bán bao nhiêu ly/tháng để hòa vốn?',
            qEn: 'With 30M VND monthly fixed costs and 25,000 VND contribution margin per cup, what is the monthly BEP?',
            optionsVi: ['600 ly', '1.200 ly (40 ly/ngày)', '2.400 ly', '3.000 ly'],
            optionsEn: ['600 cups', '1,200 cups (40 cups/day)', '2,400 cups', '3,000 cups'],
            answerIndex: 1,
          },
        ],
      },
      {
        id: 'co-3',
        trackId: 'cafe-owner-fb',
        order: 3,
        titleVi: 'Đầu tư Thiết bị Quầy Bar: Mới 100% hay Máy Cũ Kiểm Định?',
        titleEn: 'Bar Equipment Strategy: Brand New vs. Verified Pre-Owned',
        durationMin: 5,
        summaryVi:
          'Tối ưu vốn khởi đầu (CAPEX) bằng cách phân bổ đúng ngân sách cho máy xay lưỡi phẳng tốt và cân nhắc máy pha 2nd-hand đã kiểm định áp suất.',
        summaryEn:
          'Protect startup CAPEX by investing first in a strong flat-burr grinder and evaluating pressure-tested pre-owned espresso machines.',
        keyPointsVi: [
          'Máy xay đồng đều quan trọng ngang máy pha trong việc giữ ổn định hương vị giờ cao điểm.',
          'Kiểm tra số shot, tình trạng nồi hơi đồng/inox và bảo hành kỹ thuật khi mua máy qua sử dụng.',
          'Giữ tối thiểu 3–6 tháng quỹ dự phòng vận hành thay vì dồn 100% vốn vào nội thất.',
        ],
        keyPointsEn: [
          'A consistent grinder matters just as much as the espresso machine during rush hour.',
          'Inspect shot counter, boiler scale, and technician warranty on used gear.',
          'Keep 3–6 months of operating runway instead of spending 100% on decor.',
        ],
        practiceToolPath: '/cho-thiet-bi-cu',
        practiceToolLabelVi: 'Xem Chợ Thiết Bị Cũ Kiểm Định & Định Giá',
        practiceToolLabelEn: 'Open Verified Equipment Exchange',
        quiz: [
          {
            qVi: 'Lời khuyên tài chính quan trọng nhất khi phân bổ vốn mở quán mới là gì?',
            qEn: 'What is the most important capital allocation rule when opening a new cafe?',
            optionsVi: [
              'Dồn 100% vốn trang trí nội thất thật lộng lẫy',
              'Giữ lại 3–6 tháng vốn lưu động dự phòng vận hành',
              'Mua máy xay rẻ nhất có thể',
              'Không cần tính chi phí điện nước',
            ],
            optionsEn: [
              'Spend 100% of capital on interior decoration',
              'Reserve 3–6 months of operating runway capital',
              'Buy the cheapest grinder available',
              'Ignore utilities and maintenance',
            ],
            answerIndex: 1,
          },
        ],
      },
      {
        id: 'co-4',
        trackId: 'cafe-owner-fb',
        order: 4,
        titleVi: 'Xây dựng nguồn cung hạt rang ổn định & giữ chân khách quen',
        titleEn: 'Consistent Roasted Bean Supply & Guest Retention',
        durationMin: 5,
        summaryVi:
          'Chọn đối tác rang gia công minh bạch hồ sơ rang (roast log), ngày rang tươi mỗi tuần và chương trình tích điểm quay lại.',
        summaryEn:
          'Partner with a transparent roastery offering weekly fresh batches, consistent roast curves, and loyalty retention programs.',
        keyPointsVi: [
          'Yêu cầu mẫu thử (Sample) và hồ sơ ngày rang mới trong vòng 7 ngày.',
          'Đa dạng 2 lựa chọn hạt: Blend giá tốt cho cà phê sữa đá + Specialty cho khách gu thanh.',
          'Theo dõi vòng đời khách quay lại bằng CRM tích điểm & ưu đãi đúng chu kỳ.',
        ],
        keyPointsEn: [
          'Request cupping samples and verify fresh roast dates within 7 days.',
          'Offer two tiers: a cost-efficient iced milk blend plus a clean specialty option.',
          'Track repeat guest cadence with automated loyalty rewards.',
        ],
        practiceToolPath: '/b2b-gia-si',
        practiceToolLabelVi: 'Xem Chính Sách Giá Sỉ B2B ROAR Coffee',
        practiceToolLabelEn: 'View ROAR Coffee B2B Wholesale Program',
        quiz: [
          {
            qVi: 'Vì sao quán cà phê nên tách riêng dòng hạt Blend sữa đá và dòng Specialty?',
            qEn: 'Why should cafes stock both an iced milk blend and a specialty bean tier?',
            optionsVi: [
              'Tối ưu cả giá vốn cho món đại chúng lẫn biên lợi nhuận cao ở phân khúc trải nghiệm',
              'Để kho chứa nhiều bao hơn',
              'Vì không có loại hạt nào pha được đá',
              'Chỉ để làm menu dài thêm',
            ],
            optionsEn: [
              'Optimize COGS on high-volume milk drinks while capturing higher margin on specialty',
              'To fill storage shelves',
              'Because no bean works over ice',
              'Just to make the menu longer',
            ],
            answerIndex: 0,
          },
        ],
      },
    ],
  },
];

export interface IssuedAcademyCertificate {
  certCode: string;
  recipientName: string;
  trackId: string;
  trackTitleVi: string;
  trackTitleEn: string;
  scorePct: number;
  issuedDate: string;
  status: 'valid' | 'revoked';
}

const PROGRESS_STORAGE_KEY = 'roar_academy_progress_v1';
const CERTS_STORAGE_KEY = 'roar_academy_certs_v1';

export function loadLocalAcademyProgress(): Record<string, { scorePct: number; completedAt: string }> {
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveLocalAcademyProgress(
  map: Record<string, { scorePct: number; completedAt: string }>
): void {
  try {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore quota
  }
}

export function loadLocalAcademyCertificates(): IssuedAcademyCertificate[] {
  try {
    const raw = localStorage.getItem(CERTS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalAcademyCertificates(certs: IssuedAcademyCertificate[]): void {
  try {
    localStorage.setItem(CERTS_STORAGE_KEY, JSON.stringify(certs));
  } catch {
    // ignore quota
  }
}

/**
 * Render a crisp 1600x1100 ROAR Coffee Academy electronic certificate PNG on Canvas and trigger download.
 */
export function downloadCertificatePng(cert: IssuedAcademyCertificate, verifyUrl: string): void {
  const canvas = document.createElement('canvas');
  canvas.width = 1600;
  canvas.height = 1100;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Warm parchment background
  ctx.fillStyle = '#F8F5EF';
  ctx.fillRect(0, 0, 1600, 1100);

  // Outer forest green frame
  ctx.strokeStyle = '#00552B';
  ctx.lineWidth = 24;
  ctx.strokeRect(36, 36, 1528, 1028);

  // Inner metallic gold double line
  ctx.strokeStyle = '#C6A667';
  ctx.lineWidth = 4;
  ctx.strokeRect(68, 68, 1464, 964);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(82, 82, 1436, 936);

  // Corner flourishes
  ctx.fillStyle = '#00552B';
  const corners = [
    [82, 82],
    [1518, 82],
    [82, 1018],
    [1518, 1018],
  ];
  corners.forEach(([x, y]) => {
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.fill();
  });

  // Top crest
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8F6E2E';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText('ROAR COFFEE VIETNAM · HỌC VIỆN CÀ PHÊ CHUYÊN SÂU', 800, 175);

  ctx.fillStyle = '#00552B';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('CHỨNG CHỈ HOÀN THÀNH', 800, 265);

  ctx.fillStyle = '#52665C';
  ctx.font = 'italic 26px Georgia, serif';
  ctx.fillText('CERTIFICATE OF COMPLETION', 800, 312);

  // Divider line
  ctx.strokeStyle = '#C6A667';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(540, 345);
  ctx.lineTo(1060, 345);
  ctx.stroke();

  // Presented to
  ctx.fillStyle = '#4A5E54';
  ctx.font = '24px sans-serif';
  ctx.fillText('Chứng nhận học viên · Proudly presented to', 800, 415);

  ctx.fillStyle = '#17261F';
  ctx.font = 'bold 62px Georgia, serif';
  ctx.fillText(cert.recipientName.toUpperCase(), 800, 500);

  // Track details
  ctx.fillStyle = '#4A5E54';
  ctx.font = '24px sans-serif';
  ctx.fillText('Đã hoàn thành xuất sắc chương trình đào tạo và bài kiểm tra thực hành:', 800, 575);

  ctx.fillStyle = '#00552B';
  ctx.font = 'bold 42px sans-serif';
  ctx.fillText(cert.trackTitleVi, 800, 642);

  ctx.fillStyle = '#8F6E2E';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`${cert.trackTitleEn}  ·  ĐIỂM ĐÁNH GIÁ: ${cert.scorePct}%`, 800, 692);

  // Gold Seal Badge (drawn cleanly on Canvas)
  ctx.save();
  ctx.translate(800, 815);
  ctx.fillStyle = '#00552B';
  ctx.beginPath();
  ctx.arc(0, 0, 64, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#C6A667';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 54, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#F2DCAB';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('VERIFIED', 0, -4);
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('ROAR 2026', 0, 22);
  ctx.restore();

  // Left signature block
  ctx.textAlign = 'left';
  ctx.fillStyle = '#17261F';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('ROAR COFFEE ACADEMY', 160, 845);
  ctx.fillStyle = '#52665C';
  ctx.font = '18px sans-serif';
  ctx.fillText(`Ngày cấp: ${cert.issuedDate}`, 160, 880);
  ctx.fillText('Ban Chuyên Môn Rang Xay & Barista', 160, 910);

  // Right verification block
  ctx.textAlign = 'right';
  ctx.fillStyle = '#00552B';
  ctx.font = 'bold 22px monospace';
  ctx.fillText(cert.certCode, 1440, 845);
  ctx.fillStyle = '#52665C';
  ctx.font = '17px sans-serif';
  ctx.fillText('Xác thực điện tử công khai tại:', 1440, 880);
  ctx.fillStyle = '#00552B';
  ctx.font = '16px monospace';
  ctx.fillText(verifyUrl.slice(0, 64), 1440, 910);

  const link = document.createElement('a');
  link.download = `${cert.certCode}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
