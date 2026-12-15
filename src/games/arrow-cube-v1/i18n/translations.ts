import { Language } from '../types/game';

export interface Translations {
  appName: string;
  level: string;
  score: string;
  combo: string;
  blocksLeft: string;
  hearts: string;
  coins: string;
  modeEndless: string;
  modeTimed: string;
  modePvP: string;
  hint: string;
  bomb: string;
  scan: string;
  resetView: string;
  hideControls: string;
  showControls: string;
  dragOrTapTip: string;
  bombArmedTip: string;
  shop: string;
  leaderboard: string;
  missions: string;
  pvpArena: string;
  settings: string;
  signInGoogle: string;
  signOut: string;
  cloudSynced: string;
  localMode: string;
  offlineBanner: string;
  levelComplete: string;
  nextLevel: string;
  replayLevel: string;
  outOfHearts: string;
  outOfHeartsDesc: string;
  refillHearts: string;
  timesUp: string;
  timesUpDesc: string;
  tryAgain: string;
  rewardEarned: string;
  shopPowerups: string;
  shopUpgrades: string;
  shopCoinPacks: string;
  buy: string;
  maxed: string;
  owned: string;
  hintPackTitle: string;
  hintPackDesc: string;
  bombPackTitle: string;
  bombPackDesc: string;
  scanPackTitle: string;
  scanPackDesc: string;
  fullHealTitle: string;
  fullHealDesc: string;
  maxHeartsTitle: string;
  maxHeartsDesc: string;
  regenUpgradeTitle: string;
  regenUpgradeDesc: string;
  coinStarter: string;
  coinPro: string;
  coinMaster: string;
  topUpSimulatedNote: string;
  notEnoughCoins: string;
  purchasedSuccess: string;
  tabGlobal: string;
  tabFriends: string;
  sortLevel: string;
  sortScore: string;
  sortTimed: string;
  sortPvP: string;
  yourFriendCode: string;
  copyCode: string;
  copied: string;
  addFriendPlaceholder: string;
  addFriend: string;
  noEntriesYet: string;
  signInToCompete: string;
  dailyMissionsTitle: string;
  claim: string;
  claimed: string;
  missionClearBlocks: string;
  missionCompleteLevels: string;
  missionComboStreak: string;
  missionTimedOrPvP: string;
  dailyReminderToggle: string;
  dailyReminderDesc: string;
  reminderEnabledMsg: string;
  pvpCreateRoom: string;
  pvpJoinCode: string;
  pvpJoinPlaceholder: string;
  pvpOpenRooms: string;
  pvpWaitingForOpponent: string;
  pvpRoomCode: string;
  pvpCancelRoom: string;
  pvpPracticeBot: string;
  pvpPracticeBotDesc: string;
  pvpYou: string;
  pvpOpponent: string;
  pvpVictory: string;
  pvpDefeat: string;
  pvpLeaveMatch: string;
  pvpSignInRequired: string;
  settingsAccount: string;
  settingsLanguage: string;
  settingsTheme: string;
  themeLight: string;
  themeDark: string;
  settingsAudio: string;
  soundEffects: string;
  bgMusic: string;
  vibration: string;
  hapticIntensityLabel: string;
  hapticWeak: string;
  hapticMedium: string;
  hapticStrong: string;
  settingsBackup: string;
  exportJson: string;
  exportCsv: string;
  importJson: string;
  importSuccess: string;
  importError: string;
  installApp: string;
  installIOS: string;
  installIOSDesc: string;
  close: string;
  syncNow: string;
  regenIn: string;
  fullHearts: string;
  displayNameLabel: string;
  saveName: string;
  levelsTitle: string;
  selectLevel: string;
  unlockLevel: string;
  unlockedBadge: string;
  completedBadge: string;
  lockedBadge: string;
  playNow: string;
  loadMoreLevels: string;
  allTiers: string;
  unlockSuccess: string;
  musicUpbeat: string;
  musicChill: string;
  musicOff: string;
  startLevel: string;
  difficultyEasy: string;
  difficultyNormal: string;
  difficultyHard: string;
  difficultyMaster: string;
  difficultyLegend: string;
  arrowsCountLabel: string;
  gridSizeLabel: string;
  mechRedirect: string;
  mechSpinner: string;
  mechReflect: string;
  mechStop: string;
  mechEdgeRail: string;
  mechFaceRail: string;
  mechDualArrow: string;
  mechTripleArrow: string;
  mechFrozen: string;
  mechKeyLock: string;
  levelBriefingSub: string;
  modeDaily: string;
  dailyCubeTitle: string;
  dailyCubeSub: string;
  dailyCompletedBadge: string;
  dailyBestTime: string;
  wand: string;
  undo: string;
  wandPackTitle: string;
  wandPackDesc: string;
  shopSkins: string;
  skinEquipped: string;
  skinEquip: string;
  skinNeonName: string;
  skinNeonDesc: string;
  skinInkName: string;
  skinInkDesc: string;
  skinArcticName: string;
  skinArcticDesc: string;
  skinLuxuryName: string;
  skinLuxuryDesc: string;
  skinLegendaryName: string;
  skinLegendaryDesc: string;
  skinLegendaryExclusive: string;
  legendaryChestTitle: string;
  legendaryChestSub: string;
  legendaryChestTapOpen: string;
  legendaryChestEquipNow: string;
  legendaryChestRewardLabel: string;
  frozenBlockedTip: string;
  lockedBlockedTip: string;
  keyUnlockedToast: string;
  iceThawedToast: string;
  stopUnlockedToast: string;
  tutGotIt: string;
  tutDualDesc: string;
  tutTripleDesc: string;
  tutRedirectDesc: string;
  tutSpinnerDesc: string;
  tutReflectDesc: string;
  tutStopDesc: string;
  tutEdgeRailDesc: string;
  tutFaceRailDesc: string;
  tutFrozenDesc: string;
  tutKeyLockDesc: string;
  winStreakLabel: string;
  feverModeLabel: string;
  perfectClearBadge: string;
  streakBonusLabel: string;
  shareResult: string;
  shareCopied: string;
  starsEarned: string;
  tabMissions: string;
  tabLoginStreak: string;
  tabSeasonPass: string;
  loginStreakTitle: string;
  loginStreakSub: string;
  dayLabel: string;
  claimToday: string;
  claimedToday: string;
  seasonPassTitle: string;
  seasonPassSub: string;
  tierLabel: string;
  starsRequired: string;
  shopBundles: string;
  bundleStarterTitle: string;
  bundleStarterDesc: string;
  bundleMasterTitle: string;
  bundleMasterDesc: string;
  bundleLegendTitle: string;
  bundleLegendDesc: string;
  bestValueTag: string;
  saveTag: string;
  arenaSelectTier: string;
  arenaBronze: string;
  arenaSilver: string;
  arenaGold: string;
  arenaLegend: string;
  arenaReward: string;
  inviteFriendsTitle: string;
  inviteFriendsDesc: string;
  copyInviteLink: string;
  inviteLinkCopied: string;
  challengeFriend: string;
  challengeLoadedToast: string;
  inviteBonusToast: string;
  world1: string;
  world2: string;
  world3: string;
  world4: string;
  modeZen: string;
  zenBadge: string;
  zenActiveTip: string;
  mechPortal: string;
  tutPortalDesc: string;
  magnetChainBanner: string;
  cubeEditor: string;
  editorTitle: string;
  editorSubtitle: string;
  editorNameLabel: string;
  editorShapeLabel: string;
  editorReroll: string;
  editorPlayNow: string;
  editorSave: string;
  editorSaved: string;
  editorCopyLink: string;
  editorLinkCopied: string;
  editorImportPlaceholder: string;
  editorImportBtn: string;
  editorImportError: string;
  editorSavedList: string;
  editorNoSaved: string;
  editorPortalPairs: string;
  editorMultiHead: string;
  densityLow: string;
  densityMed: string;
  densityHigh: string;
  customLoadedToast: string;
  customCubeLabel: string;
  dailyStreakBonusTitle: string;
  dailyStreakBonusSub: string;
  dailyStreakClaimCta: string;
  dailyStreakActiveLabel: string;
  roarBeansUnit: string;
}

export const TRANSLATIONS: Record<Language, Translations> = {
  vi: {
    appName: 'Arrow Puzzle 3D',
    level: 'Cấp độ',
    score: 'Điểm',
    combo: 'Chuỗi',
    blocksLeft: 'Khối còn lại',
    hearts: 'Máu',
    coins: 'Xu',
    modeEndless: 'Vô tận',
    modeTimed: 'Tính giờ',
    modePvP: 'Đấu 1v1',
    hint: 'Gợi ý',
    bomb: 'Phá khối',
    scan: 'Quét X-Ray',
    resetView: 'Đặt lại góc',
    hideControls: 'Ẩn thanh điều khiển',
    showControls: 'Hiện điều khiển',
    dragOrTapTip: 'Kéo khối theo mũi tên hoặc chạm để phóng · Kéo nền để xoay 360°',
    bombArmedTip: 'Chế độ Phá khối đã bật: Chạm bất kỳ khối nào để kích nổ',
    shop: 'Cửa hàng',
    leaderboard: 'Bảng xếp hạng',
    missions: 'Nhiệm vụ',
    pvpArena: 'Đấu trường',
    settings: 'Cài đặt',
    signInGoogle: 'Đăng nhập Thành viên',
    signOut: 'Đăng xuất',
    cloudSynced: 'Đã đồng bộ đám mây',
    localMode: 'Lưu ngoại tuyến',
    offlineBanner: 'Chế độ Offline — Tiến độ vẫn được lưu tự động và đồng bộ khi có mạng.',
    levelComplete: 'Hoàn thành cấp độ',
    nextLevel: 'Cấp độ tiếp theo',
    replayLevel: 'Chơi lại',
    outOfHearts: 'Hết máu rồi',
    outOfHeartsDesc: 'Bạn đã va chạm quá nhiều lần. Hồi máu ngay hoặc chờ tự phục hồi.',
    refillHearts: 'Hồi đầy máu',
    timesUp: 'Hết giờ',
    timesUpDesc: 'Đồng hồ đã kết thúc trước khi bạn dọn sạch khối mũi tên.',
    tryAgain: 'Thử lại',
    rewardEarned: 'Phần thưởng nhận được',
    shopPowerups: 'Vật phẩm hỗ trợ',
    shopUpgrades: 'Nâng cấp sinh lực',
    shopCoinPacks: 'Nạp xu',
    buy: 'Mua',
    maxed: 'Tối đa',
    owned: 'Đang có',
    hintPackTitle: 'Gói 3 Gợi ý',
    hintPackDesc: 'Chỉ định chính xác khối đang mở đường và xoay camera tới vị trí đó.',
    bombPackTitle: 'Gói 2 Bom phá khối',
    bombPackDesc: 'Kích nổ và loại bỏ tức thì bất kỳ khối nào kể cả khi đang bị chặn.',
    scanPackTitle: 'Gói 3 Quét X-Ray',
    scanPackDesc: 'Phát sáng toàn bộ các khối có thể kéo ra trong 4 giây.',
    fullHealTitle: 'Hồi đầy máu tức thì',
    fullHealDesc: 'Lập tức phục hồi toàn bộ số máu tối đa hiện tại của bạn.',
    maxHeartsTitle: 'Tăng giới hạn máu (+1)',
    maxHeartsDesc: 'Mở rộng thanh máu tối đa để trụ lâu hơn ở các màn khó.',
    regenUpgradeTitle: 'Tăng tốc hồi máu',
    regenUpgradeDesc: 'Giảm 20% thời gian chờ hồi phục mỗi tim máu.',
    coinStarter: 'Gói Khởi đầu · 500 Xu',
    coinPro: 'Gói Cao thủ · 1.500 Xu',
    coinMaster: 'Gói Huyền thoại · 5.000 Xu',
    topUpSimulatedNote: 'Gói nạp xu nhanh trong ứng dụng để trải nghiệm nâng cấp và vật phẩm ngay lập tức.',
    notEnoughCoins: 'Không đủ xu!',
    purchasedSuccess: 'Đã mua thành công!',
    tabGlobal: 'Toàn cầu',
    tabFriends: 'Bạn bè',
    sortLevel: 'Cấp cao nhất',
    sortScore: 'Tổng điểm',
    sortTimed: 'Tính giờ',
    sortPvP: 'Thắng PvP',
    yourFriendCode: 'Mã kết bạn của bạn',
    copyCode: 'Sao chép',
    copied: 'Đã sao chép',
    addFriendPlaceholder: 'Nhập mã UID bạn bè...',
    addFriend: 'Thêm bạn',
    noEntriesYet: 'Chưa có dữ liệu xếp hạng. Hãy đăng nhập và hoàn thành 1 màn chơi!',
    signInToCompete: 'Đăng nhập Tài khoản Thành viên ROAR để lên bảng xếp hạng và so tài cùng bạn bè.',
    dailyMissionsTitle: 'Nhiệm vụ hàng ngày',
    claim: 'Nhận thưởng',
    claimed: 'Đã nhận',
    missionClearBlocks: 'Phóng thành công {target} khối mũi tên',
    missionCompleteLevels: 'Hoàn thành {target} màn chơi bất kỳ',
    missionComboStreak: 'Đạt chuỗi combo {target}x liên tiếp',
    missionTimedOrPvP: 'Hoàn thành {target} trận Tính giờ hoặc Đấu 1v1',
    dailyReminderToggle: 'Nhắc nhở nhiệm vụ hàng ngày',
    dailyReminderDesc: 'Bật thông báo trình duyệt để không bỏ lỡ phần thưởng mỗi ngày.',
    reminderEnabledMsg: 'Đã bật nhắc nhở nhiệm vụ hàng ngày!',
    pvpCreateRoom: 'Tạo phòng đấu 1v1',
    pvpJoinCode: 'Vào phòng',
    pvpJoinPlaceholder: 'Nhập mã phòng (VD: ARW4K2)',
    pvpOpenRooms: 'Phòng đang chờ đối thủ',
    pvpWaitingForOpponent: 'Đang chờ đối thủ vào phòng...',
    pvpRoomCode: 'Mã phòng của bạn',
    pvpCancelRoom: 'Hủy phòng',
    pvpPracticeBot: 'Đấu tốc độ với Đối thủ Ảo (Offline)',
    pvpPracticeBotDesc: 'Đua giải cùng một khối 3D với tốc độ thực tế ngay cả khi không có mạng.',
    pvpYou: 'Bạn',
    pvpOpponent: 'Đối thủ',
    pvpVictory: 'Chiến thắng!',
    pvpDefeat: 'Thất bại',
    pvpLeaveMatch: 'Rời trận',
    pvpSignInRequired: 'Đăng nhập Tài khoản Thành viên ROAR để tạo hoặc tham gia phòng đấu trực tuyến thời gian thực.',
    settingsAccount: 'Tài khoản & Đồng bộ đám mây',
    settingsLanguage: 'Ngôn ngữ',
    settingsTheme: 'Giao diện 3D',
    themeLight: 'Sáng tối giản',
    themeDark: 'Tối hiện đại',
    settingsAudio: 'Âm thanh & Cảm giác',
    soundEffects: 'Hiệu ứng âm thanh',
    bgMusic: 'Nhạc nền sôi động',
    vibration: 'Rung phản hồi mạnh',
    hapticIntensityLabel: 'Cường độ rung phản hồi',
    hapticWeak: 'Nhẹ',
    hapticMedium: 'Vừa',
    hapticStrong: 'Mạnh',
    settingsBackup: 'Sao lưu & Xuất dữ liệu',
    exportJson: 'Xuất JSON',
    exportCsv: 'Xuất CSV',
    importJson: 'Khôi phục JSON',
    importSuccess: 'Khôi phục dữ liệu thành công!',
    importError: 'Tệp sao lưu không hợp lệ.',
    installApp: 'Cài đặt ứng dụng (Offline)',
    installIOS: 'Cài trên iPhone / iPad',
    installIOSDesc: 'Nhấn nút Chia sẻ trên Safari, sau đó chọn "Thêm vào Màn hình chính".',
    close: 'Đóng',
    syncNow: 'Đồng bộ ngay',
    regenIn: 'Hồi tim sau',
    fullHearts: 'Máu đầy',
    displayNameLabel: 'Tên hiển thị',
    saveName: 'Lưu tên',
    levelsTitle: 'Chọn & Mở khóa Cấp độ',
    selectLevel: 'Chọn màn',
    unlockLevel: 'Mở khóa',
    unlockedBadge: 'Đã mở',
    completedBadge: 'Đã vượt',
    lockedBadge: 'Đang khóa',
    playNow: 'Chơi ngay',
    loadMoreLevels: 'Tải thêm +20 màn khó hơn',
    allTiers: 'Tất cả',
    unlockSuccess: 'Đã mở khóa cấp độ mới!',
    musicUpbeat: 'Nhạc sôi động',
    musicChill: 'Nhạc Chill Lo-Fi',
    musicOff: 'Tắt nhạc nền',
    startLevel: 'Bắt đầu chơi',
    difficultyEasy: 'Dễ',
    difficultyNormal: 'Trung bình',
    difficultyHard: 'Khó',
    difficultyMaster: 'Siêu khó',
    difficultyLegend: 'Huyền thoại',
    arrowsCountLabel: 'Mũi tên',
    gridSizeLabel: 'Kích thước',
    mechRedirect: 'Ô đổi hướng 90°',
    mechSpinner: 'Ô xoay hướng ↻',
    mechReflect: 'Ô bật ngược 180°',
    mechStop: 'Nút dừng STOP',
    mechEdgeRail: 'Thanh vàng 2 cạnh',
    mechFaceRail: 'Thanh vàng 1 mặt',
    mechDualArrow: 'Mũi tên 2 đầu',
    mechTripleArrow: 'Mũi tên 3 đầu',
    mechFrozen: 'Mũi tên Đóng băng',
    mechKeyLock: 'Chìa khóa & Ổ khóa',
    levelBriefingSub: 'Quan sát khối 3D và chọn hướng thoát chính xác',
    modeDaily: 'Hàng ngày',
    dailyCubeTitle: 'Khối 3D Hàng Ngày',
    dailyCubeSub: 'Thử thách đặc biệt hôm nay — Hoàn thành để nhận +350 Xu & 1 Đũa thần!',
    dailyCompletedBadge: 'Đã xong hôm nay',
    dailyBestTime: 'Kỷ lục nhanh nhất',
    wand: 'Đũa thần',
    undo: 'Hoàn tác',
    wandPackTitle: 'Gói 3 Đũa thần',
    wandPackDesc: 'Tự động phóng liên tiếp 4 mũi tên đang mở đường — xả chuỗi cực đã!',
    shopSkins: 'Giao diện khối',
    skinEquipped: 'Đang dùng',
    skinEquip: 'Áp dụng',
    skinNeonName: 'Rubik Pha Lê Đa Sắc',
    skinNeonDesc: 'Khối Rubik pha lê 6 mặt đa sắc màu thay đổi theo màn cùng mũi tên phát sáng nổi bật.',
    skinInkName: 'Giấy Trắng – Mực Đen',
    skinInkDesc: 'Phong cách tối giản thanh lịch: khối kính trắng tinh khôi & mũi tên đen sắc nét.',
    skinArcticName: 'Băng Tuyết Pha Lê',
    skinArcticDesc: 'Khối băng trong suốt sắc lạnh cùng ánh cực quang xanh ngọc.',
    skinLuxuryName: 'Vàng Đen Luxury',
    skinLuxuryDesc: 'Khối đen Obsidian sang trọng nổi bật cùng mũi tên vàng 24K đẳng cấp.',
    skinLegendaryName: 'Thái Dương Huyền Thoại 3D',
    skinLegendaryDesc: 'Skin độc quyền Rương 7 Ngày: Khối pha lê hoàng kim-ngọc bích phát sáng cực quang rực rỡ.',
    skinLegendaryExclusive: 'Độc quyền Chuỗi 7 Ngày',
    legendaryChestTitle: 'Rương Huyền Thoại 7 Ngày!',
    legendaryChestSub: 'Chúc mừng bạn hoàn thành chuỗi điểm danh 7 ngày liên tiếp!',
    legendaryChestTapOpen: 'Chạm vào Rương để mở khóa báu vật!',
    legendaryChestEquipNow: 'Trang bị Skin 3D ngay',
    legendaryChestRewardLabel: 'Skin Khối 3D Độc Quyền',
    frozenBlockedTip: 'Mũi tên đang đóng băng! Hãy gỡ các mũi tên khác để làm tan băng trước.',
    lockedBlockedTip: 'Đang bị khóa! Hãy phóng mũi tên Chìa khóa Vàng trước để mở khóa.',
    keyUnlockedToast: 'Đã mở khóa toàn bộ chốt vàng trên khối!',
    iceThawedToast: 'Lớp băng đã tan — mũi tên được giải phóng!',
    stopUnlockedToast: 'Nút STOP đã mở xanh! Chạm lại mũi tên lần nữa để trượt qua.',
    tutGotIt: 'Đã hiểu',
    tutDualDesc: 'Mũi tên 2 đầu gradient xanh–vàng chill: Chạm hoặc kéo đầu Vàng hay đầu Xanh thì mũi tên sẽ bay đúng theo chiều đầu bạn chọn!',
    tutTripleDesc: 'Mũi tên 3 đầu: TẤT CẢ 3 hướng đều phải thông thoáng mới có thể phóng ra an toàn.',
    tutRedirectDesc: 'Ô mũi tên kép xanh >> sẽ bẻ hướng 90° cho mũi tên đang trượt qua nó.',
    tutSpinnerDesc: 'Ô xoay hướng tím ↻: Mỗi lần mũi tên đi qua sẽ tự xoay hướng 90° sang lượt tiếp theo (hoặc chạm trực tiếp để xoay!).',
    tutReflectDesc: 'Ô gương cam ⇄: Phản xạ bật ngược mũi tên 180° quay lại theo đường thoát phía sau.',
    tutStopDesc: 'Nút STOP đỏ: Lần đầu đâm vào sẽ dừng & mở chốt xanh (không mất tim), chạm lại lần kế sẽ trượt qua luôn!',
    tutEdgeRailDesc: 'Thanh cạnh vàng uốn cong mũi tên trượt vòng qua góc sang mặt thứ 2.',
    tutFaceRailDesc: 'Thanh ray vàng 1 mặt ◄══► cho phép mũi tên trượt thông suốt cả 2 chiều xuôi ngược trên cùng mặt.',
    tutFrozenDesc: 'Mũi tên đóng băng cần gỡ vài mũi tên khác để tan băng trước khi phóng.',
    tutKeyLockDesc: 'Hãy phóng mũi tên mang Chìa khóa Vàng để mở toàn bộ mũi tên có Ổ khóa.',
    winStreakLabel: 'Chuỗi thắng',
    feverModeLabel: 'FEVER ×2 ĐIỂM',
    perfectClearBadge: 'HOÀN HẢO · 0 LỖI (+50% XU)',
    streakBonusLabel: 'Thưởng chuỗi thắng',
    shareResult: 'Chia sẻ thành tích',
    shareCopied: 'Đã sao chép bảng điểm!',
    starsEarned: 'Tổng sao đạt được',
    tabMissions: 'Nhiệm vụ',
    tabLoginStreak: 'Điểm danh 7 ngày',
    tabSeasonPass: 'Season Pass',
    loginStreakTitle: 'Quà Điểm Danh 7 Ngày',
    loginStreakSub: 'Đăng nhập mỗi ngày để nhận chuỗi phần thưởng tăng dần và Rương Ngày 7 siêu khủng.',
    dayLabel: 'Ngày',
    claimToday: 'Nhận hôm nay',
    claimedToday: 'Đã nhận hôm nay',
    seasonPassTitle: 'Season 1 · Prism Mastery',
    seasonPassSub: 'Tích lũy Sao từ mỗi màn chơi để mở khóa rương thưởng cao cấp miễn phí.',
    tierLabel: 'Mốc',
    starsRequired: 'sao',
    shopBundles: 'Gói Ưu Đãi',
    bundleStarterTitle: 'Gói Tân Thủ Siêu Hời',
    bundleStarterDesc: '+600 Xu · +2 Đũa thần · +3 Gợi ý · +2 Bom phá khối',
    bundleMasterTitle: 'Gói Chiến Thuật Cao Thủ',
    bundleMasterDesc: '+1.800 Xu · +5 Đũa thần · +6 Gợi ý · +4 Bom · +4 X-Ray',
    bundleLegendTitle: 'Gói Huyền Thoại VIP',
    bundleLegendDesc: '+5.500 Xu · +12 Đũa thần · +12 Gợi ý · +8 Bom · Hồi đầy máu',
    bestValueTag: 'PHỔ BIẾN NHẤT',
    saveTag: 'Tiết kiệm',
    arenaSelectTier: 'Chọn Đấu Trường',
    arenaBronze: 'Đấu trường Đồng',
    arenaSilver: 'Đấu trường Bạc',
    arenaGold: 'Đấu trường Vàng',
    arenaLegend: 'Đấu trường Huyền Thoại',
    arenaReward: 'Thưởng thắng',
    inviteFriendsTitle: 'Mời bạn bè chơi cùng',
    inviteFriendsDesc: 'Gửi link phòng đấu hoặc khối 3D thử thách — nhận +100 Xu thưởng giới thiệu mỗi ngày!',
    copyInviteLink: 'Chép link mời',
    inviteLinkCopied: 'Đã chép link mời bạn bè!',
    challengeFriend: 'Thách đấu bạn bè',
    challengeLoadedToast: 'Đã tải khối 3D thử thách từ bạn bè — chiến thôi!',
    inviteBonusToast: 'Thưởng giới thiệu bạn bè hôm nay: +100 Xu!',
    world1: 'Vùng 1 · Thung lũng (1–10)',
    world2: 'Vùng 2 · Cầu trời (11–20)',
    world3: 'Vùng 3 · Thành cổ (21–35)',
    world4: 'Vùng 4 · Vô cực (36+)',
    modeZen: 'Zen Chill',
    zenBadge: '∞ Zen',
    zenActiveTip: 'Chế độ Zen Chill: Không mất máu · Không giới hạn giờ · Nhạc Lo-Fi thư giãn',
    mechPortal: 'Cổng dịch chuyển ◎',
    tutPortalDesc: 'Cổng dịch chuyển theo cặp 2 mặt: Mũi tên đi vào Cổng A sẽ lập tức xuyên không trồi ra ở Cổng B cùng màu!',
    magnetChainBanner: 'NAM CHÂM CHUỖI ×5 · HÚT TỰ ĐỘNG!',
    cubeEditor: 'Tạo khối 3D',
    editorTitle: 'Xưởng Tạo Khối Rubik 3D',
    editorSubtitle: 'Tự thiết kế khối giải đố có cổng dịch chuyển, nút STOP & chia sẻ link cho bạn bè',
    editorNameLabel: 'Tên khối tự tạo',
    editorShapeLabel: 'Chọn hình khối 3D',
    editorReroll: 'Đổi ngẫu nhiên',
    editorPlayNow: 'Chơi khối này ngay',
    editorSave: 'Lưu lại',
    editorSaved: 'Đã lưu!',
    editorCopyLink: 'Chép link chia sẻ',
    editorLinkCopied: 'Đã chép link!',
    editorImportPlaceholder: 'Dán link ?custom=... hoặc mã khối bạn bè gửi...',
    editorImportBtn: 'Nhập khối',
    editorImportError: 'Mã hoặc link khối không hợp lệ.',
    editorSavedList: 'Khối đã lưu của bạn',
    editorNoSaved: 'Chưa có khối nào được lưu — hãy bấm Lưu lại để giữ thiết kế yêu thích!',
    editorPortalPairs: 'Cặp cổng dịch chuyển',
    editorMultiHead: 'Mật độ mũi tên 2–3 đầu',
    densityLow: 'Ít',
    densityMed: 'Vừa',
    densityHigh: 'Nhiều',
    customLoadedToast: 'Đã tải khối Rubik tự tạo thành công!',
    customCubeLabel: 'Khối tự tạo',
    dailyStreakBonusTitle: 'Thưởng Chuỗi Ngày',
    dailyStreakBonusSub: 'Điểm danh đầu ngày để kích hoạt hệ số ROAR Beans hôm nay',
    dailyStreakClaimCta: 'Nhận & Kích hoạt',
    dailyStreakActiveLabel: 'Hệ số ROAR Beans hôm nay',
    roarBeansUnit: 'ROAR Beans',
  },
  en: {
    appName: 'Arrow Puzzle 3D',
    level: 'Level',
    score: 'Score',
    combo: 'Combo',
    blocksLeft: 'Blocks left',
    hearts: 'Hearts',
    coins: 'Coins',
    modeEndless: 'Endless',
    modeTimed: 'Timed',
    modePvP: '1v1 PvP',
    hint: 'Hint',
    bomb: 'Blast',
    scan: 'X-Ray',
    resetView: 'Reset View',
    hideControls: 'Hide Controls',
    showControls: 'Show Controls',
    dragOrTapTip: 'Drag block along arrow or tap to launch · Drag background to orbit 360°',
    bombArmedTip: 'Blast mode active: Tap any block to shatter it immediately',
    shop: 'Shop',
    leaderboard: 'Leaderboard',
    missions: 'Missions',
    pvpArena: 'Online PvP',
    settings: 'Settings',
    signInGoogle: 'ROAR Member Sign In',
    signOut: 'Sign Out',
    cloudSynced: 'Cloud synced',
    localMode: 'Offline save',
    offlineBanner: 'Offline Mode — Progress is saved locally and syncs automatically when online.',
    levelComplete: 'Level Complete',
    nextLevel: 'Next Level',
    replayLevel: 'Replay',
    outOfHearts: 'Out of Hearts',
    outOfHeartsDesc: 'Too many blocked collisions. Refill now or wait for automatic recovery.',
    refillHearts: 'Refill Hearts',
    timesUp: "Time's Up",
    timesUpDesc: 'The countdown finished before all arrow blocks were cleared.',
    tryAgain: 'Try Again',
    rewardEarned: 'Rewards Earned',
    shopPowerups: 'Power-Ups',
    shopUpgrades: 'Health Upgrades',
    shopCoinPacks: 'Coin Packs',
    buy: 'Buy',
    maxed: 'Maxed',
    owned: 'Owned',
    hintPackTitle: '3x Hint Pack',
    hintPackDesc: 'Highlights a free arrow block and smoothly rotates the camera to face it.',
    bombPackTitle: '2x Blast Pack',
    bombPackDesc: 'Detonates and clears any block even when trapped by neighbors.',
    scanPackTitle: '3x X-Ray Scan',
    scanPackDesc: 'Illuminates every currently removable block for 4 seconds.',
    fullHealTitle: 'Instant Full Heal',
    fullHealDesc: 'Immediately restores all your hearts up to your current maximum.',
    maxHeartsTitle: 'Max Hearts (+1)',
    maxHeartsDesc: 'Permanently increase your maximum heart capacity for harder stages.',
    regenUpgradeTitle: 'Faster Heart Regen',
    regenUpgradeDesc: 'Reduces passive heart recovery cooldown by 20% per upgrade.',
    coinStarter: 'Starter Pack · 500 Coins',
    coinPro: 'Pro Pack · 1,500 Coins',
    coinMaster: 'Master Vault · 5,000 Coins',
    topUpSimulatedNote: 'Instant in-app coin top-up preview so you can test all upgrades and packs immediately.',
    notEnoughCoins: 'Not enough coins!',
    purchasedSuccess: 'Purchased successfully!',
    tabGlobal: 'Global',
    tabFriends: 'Friends',
    sortLevel: 'Top Level',
    sortScore: 'Total Score',
    sortTimed: 'Timed Best',
    sortPvP: 'PvP Wins',
    yourFriendCode: 'Your Friend Code',
    copyCode: 'Copy',
    copied: 'Copied',
    addFriendPlaceholder: 'Enter friend UID...',
    addFriend: 'Add',
    noEntriesYet: 'No leaderboard entries yet. Sign in and finish a stage!',
    signInToCompete: 'Sign in with your ROAR Member Account to join the global rankings and compare with friends.',
    dailyMissionsTitle: 'Daily Missions',
    claim: 'Claim',
    claimed: 'Claimed',
    missionClearBlocks: 'Launch {target} arrow blocks cleanly',
    missionCompleteLevels: 'Complete {target} puzzle stages',
    missionComboStreak: 'Reach a {target}x combo streak',
    missionTimedOrPvP: 'Finish {target} Timed or 1v1 PvP match',
    dailyReminderToggle: 'Daily mission reminders',
    dailyReminderDesc: 'Enable browser notifications so you never miss daily coin bonuses.',
    reminderEnabledMsg: 'Daily reminders enabled!',
    pvpCreateRoom: 'Create 1v1 Room',
    pvpJoinCode: 'Join Room',
    pvpJoinPlaceholder: 'Room code (e.g. ARW4K2)',
    pvpOpenRooms: 'Open Waiting Rooms',
    pvpWaitingForOpponent: 'Waiting for an opponent to join...',
    pvpRoomCode: 'Your Room Code',
    pvpCancelRoom: 'Cancel Room',
    pvpPracticeBot: 'Race Ghost Rival (Offline)',
    pvpPracticeBotDesc: 'Compete on the exact same 3D puzzle against a live pace rival anytime.',
    pvpYou: 'You',
    pvpOpponent: 'Rival',
    pvpVictory: 'Victory!',
    pvpDefeat: 'Defeat',
    pvpLeaveMatch: 'Leave Match',
    pvpSignInRequired: 'Sign in with your ROAR Member Account to host or join live real-time multiplayer rooms.',
    settingsAccount: 'Account & Cloud Sync',
    settingsLanguage: 'Language',
    settingsTheme: '3D Studio Theme',
    themeLight: 'Light Studio',
    themeDark: 'Dark Obsidian',
    settingsAudio: 'Audio & Haptics',
    soundEffects: 'Sound effects',
    bgMusic: 'Upbeat BGM',
    vibration: 'Haptic vibration',
    hapticIntensityLabel: 'Haptic feedback intensity',
    hapticWeak: 'Weak',
    hapticMedium: 'Medium',
    hapticStrong: 'Strong',
    settingsBackup: 'Backup & Export Data',
    exportJson: 'Export JSON',
    exportCsv: 'Export CSV',
    importJson: 'Import JSON',
    importSuccess: 'Backup restored successfully!',
    importError: 'Invalid backup file format.',
    installApp: 'Install App (Offline)',
    installIOS: 'Install on iPhone / iPad',
    installIOSDesc: 'Tap Share in Safari, then choose "Add to Home Screen".',
    close: 'Close',
    syncNow: 'Sync Now',
    regenIn: 'Next heart in',
    fullHearts: 'Full HP',
    displayNameLabel: 'Display Name',
    saveName: 'Save',
    levelsTitle: 'Select & Unlock Levels',
    selectLevel: 'Levels',
    unlockLevel: 'Unlock',
    unlockedBadge: 'Unlocked',
    completedBadge: 'Cleared',
    lockedBadge: 'Locked',
    playNow: 'Play',
    loadMoreLevels: 'Load +20 Harder Levels',
    allTiers: 'All',
    unlockSuccess: 'Level unlocked!',
    musicUpbeat: 'Upbeat Synth',
    musicChill: 'Chill Lo-Fi',
    musicOff: 'Music Off',
    startLevel: 'Start Level',
    difficultyEasy: 'Easy',
    difficultyNormal: 'Normal',
    difficultyHard: 'Hard',
    difficultyMaster: 'Super Hard',
    difficultyLegend: 'Legend',
    arrowsCountLabel: 'Arrows',
    gridSizeLabel: 'Grid',
    mechRedirect: '90° Redirect Pads',
    mechSpinner: 'Rotating Turntable ↻',
    mechReflect: '180° Mirror Pad ⇄',
    mechStop: 'Stop Barriers',
    mechEdgeRail: '2-Face Edge Rails',
    mechFaceRail: '1-Face 2-Way Gold Rail',
    mechDualArrow: '2-Head Arrows',
    mechTripleArrow: '3-Head Fork Arrows',
    mechFrozen: 'Frozen Arrows',
    mechKeyLock: 'Key & Lock Pairs',
    levelBriefingSub: 'Inspect the 3D polycube and plan your escape sequence',
    modeDaily: 'Daily',
    dailyCubeTitle: 'Daily 3D Cube',
    dailyCubeSub: "Today's global challenge — clear it for +350 Coins & 1 Magic Wand!",
    dailyCompletedBadge: 'Cleared Today',
    dailyBestTime: 'Best Time',
    wand: 'Wand',
    undo: 'Undo',
    wandPackTitle: '3x Magic Wands',
    wandPackDesc: 'Automatically cascades and launches 4 clear arrows in a row!',
    shopSkins: 'Cube Skins',
    skinEquipped: 'Equipped',
    skinEquip: 'Equip',
    skinNeonName: 'Prism Rubik',
    skinNeonDesc: 'Vibrant 6-face jewel Rubik crystal that rotates palettes every stage with luminous arrows.',
    skinInkName: 'Minimal Ink',
    skinInkDesc: 'Crisp translucent porcelain cube with razor-sharp obsidian black arrows.',
    skinArcticName: 'Arctic Frost',
    skinArcticDesc: 'Glacial ice-blue crystal with shimmering aurora cyan & mint arrows.',
    skinLuxuryName: 'Obsidian Gold',
    skinLuxuryDesc: 'Matte black obsidian cube paired with molten 24K gold & champagne arrows.',
    skinLegendaryName: 'Solaris Dragon 3D',
    skinLegendaryDesc: 'Exclusive 7-Day Streak Chest reward: Royal obsidian-gold prism crystal with celestial aurora arrows.',
    skinLegendaryExclusive: '7-Day Streak Exclusive',
    legendaryChestTitle: 'Legendary 7-Day Chest!',
    legendaryChestSub: 'You completed a full 7-day check-in streak and unlocked an exclusive relic!',
    legendaryChestTapOpen: 'Tap the chest to unleash your reward!',
    legendaryChestEquipNow: 'Equip 3D Skin Now',
    legendaryChestRewardLabel: 'Unique 3D Cube Skin',
    frozenBlockedTip: 'Arrow is frozen! Clear other arrows first to crack the ice.',
    lockedBlockedTip: 'Padlocked! Launch the Golden Key arrow first to unlock it.',
    keyUnlockedToast: 'Golden locks unlocked across the cube!',
    iceThawedToast: 'Ice shattered — frozen arrows thawed!',
    stopUnlockedToast: 'STOP unlocked to green! Tap the arrow again to sail right through.',
    tutGotIt: 'Got it',
    tutDualDesc: '2-Head chill blue–gold gradient arrows: Tap or drag either the Gold or Blue head — the arrow launches strictly in whichever head you pick!',
    tutTripleDesc: '3-Head fork arrows require ALL 3 directions to be clear before they can escape safely.',
    tutRedirectDesc: 'Cyan >> pads bend any sliding arrow 90° onto a new escape path.',
    tutSpinnerDesc: 'Magenta ↻ turntables bend an arrow 90° and rotate clockwise every time an arrow crosses (or tap directly to spin!).',
    tutReflectDesc: 'Coral ⇄ mirror pads rebound sliding arrows 180° back along the reverse path.',
    tutStopDesc: 'Red STOP buttons stop your 1st hit and unlock green (no heart lost) — tap again to pass straight through!',
    tutEdgeRailDesc: 'Golden edge rails wrap escaping arrows 90° over the corner onto the 2nd face.',
    tutFaceRailDesc: '1-Face ◄══► golden tracks glide arrows smoothly in BOTH directions along the surface.',
    tutFrozenDesc: 'Frozen arrows thaw layer-by-layer each time you clear any other arrow.',
    tutKeyLockDesc: 'Clear the Golden Key arrow first to shatter all golden padlocks.',
    winStreakLabel: 'Win Streak',
    feverModeLabel: 'FEVER ×2 SCORE',
    perfectClearBadge: 'PERFECT · 0 MISTAKES (+50% COINS)',
    streakBonusLabel: 'Streak Bonus',
    shareResult: 'Share Result',
    shareCopied: 'Score card copied to clipboard!',
    starsEarned: 'Total Stars',
    tabMissions: 'Missions',
    tabLoginStreak: '7-Day Streak',
    tabSeasonPass: 'Season Pass',
    loginStreakTitle: '7-Day Login Streak',
    loginStreakSub: 'Check in daily to unlock escalating power-ups and the Day 7 Grand Chest.',
    dayLabel: 'Day',
    claimToday: 'Claim Today',
    claimedToday: 'Claimed Today',
    seasonPassTitle: 'Season 1 · Prism Mastery',
    seasonPassSub: 'Earn stars on every puzzle to unlock milestone reward chests.',
    tierLabel: 'Tier',
    starsRequired: 'stars',
    shopBundles: 'Value Bundles',
    bundleStarterTitle: 'Starter Value Bundle',
    bundleStarterDesc: '+600 Coins · +2 Wands · +3 Hints · +2 Blasts',
    bundleMasterTitle: 'Master Tactician Pack',
    bundleMasterDesc: '+1,800 Coins · +5 Wands · +6 Hints · +4 Blasts · +4 Scans',
    bundleLegendTitle: 'VIP Legend Vault',
    bundleLegendDesc: '+5,500 Coins · +12 Wands · +12 Hints · +8 Blasts · Full Heal',
    bestValueTag: 'BEST VALUE',
    saveTag: 'Save',
    arenaSelectTier: 'Select Arena Tier',
    arenaBronze: 'Bronze Prism Arena',
    arenaSilver: 'Silver Sky Arena',
    arenaGold: 'Gold Citadel Arena',
    arenaLegend: 'Legend Nexus Arena',
    arenaReward: 'Win Prize',
    inviteFriendsTitle: 'Play Together & Invite Friends',
    inviteFriendsDesc: 'Send a direct room or 3D cube challenge link — earn +100 bonus Coins daily!',
    copyInviteLink: 'Copy Invite Link',
    inviteLinkCopied: 'Invite link copied!',
    challengeFriend: 'Challenge Friend',
    challengeLoadedToast: 'Friend 3D Cube Challenge loaded — good luck!',
    inviteBonusToast: 'Daily Invite Bonus earned: +100 Coins!',
    world1: 'World 1 · Valley (1–10)',
    world2: 'World 2 · Sky Bridges (11–20)',
    world3: 'World 3 · Citadel (21–35)',
    world4: 'World 4 · Infinity (36+)',
    modeZen: 'Zen Chill',
    zenBadge: '∞ Zen',
    zenActiveTip: 'Zen Chill Mode: Infinite hearts · No timer · Relaxing Lo-Fi beats',
    mechPortal: 'Wormhole Portals ◎',
    tutPortalDesc: 'Paired cross-face portals: Sliding into Portal A instantly teleports the arrow out of matching Portal B!',
    magnetChainBanner: '5× CHAIN MAGNET · AUTO-PULL!',
    cubeEditor: 'Cube Studio',
    editorTitle: '3D Rubik Cube Studio',
    editorSubtitle: 'Design custom solvable cubes with portals, stops & share direct play links',
    editorNameLabel: 'Custom Cube Name',
    editorShapeLabel: 'Choose 3D Shape',
    editorReroll: 'Re-roll Seed',
    editorPlayNow: 'Play Cube Now',
    editorSave: 'Save',
    editorSaved: 'Saved!',
    editorCopyLink: 'Copy Share Link',
    editorLinkCopied: 'Link Copied!',
    editorImportPlaceholder: 'Paste a friend ?custom=... link or code...',
    editorImportBtn: 'Import',
    editorImportError: 'Invalid custom cube link or code.',
    editorSavedList: 'Your Saved Cubes',
    editorNoSaved: 'No saved cubes yet — tap Save to keep your favorite layouts!',
    editorPortalPairs: 'Portal Pairs',
    editorMultiHead: 'Multi-Head Density',
    densityLow: 'Low',
    densityMed: 'Med',
    densityHigh: 'High',
    customLoadedToast: 'Custom 3D Cube loaded — enjoy!',
    customCubeLabel: 'Custom Cube',
    dailyStreakBonusTitle: 'Daily Streak Bonus',
    dailyStreakBonusSub: 'First login today unlocks your ROAR Bean multiplier',
    dailyStreakClaimCta: 'Claim & Activate',
    dailyStreakActiveLabel: 'Active ROAR Bean boost',
    roarBeansUnit: 'ROAR Beans',
  },
  ja: {
    appName: 'Arrow Puzzle 3D',
    level: 'レベル',
    score: 'スコア',
    combo: 'コンボ',
    blocksLeft: '残りブロック',
    hearts: 'ライフ',
    coins: 'コイン',
    modeEndless: 'エンドレス',
    modeTimed: 'タイムアタック',
    modePvP: '1v1対戦',
    hint: 'ヒント',
    bomb: '爆破',
    scan: 'X線スキャン',
    resetView: '視点リセット',
    hideControls: 'パネルを隠す',
    showControls: '操作を表示',
    dragOrTapTip: '矢印方向にドラッグまたはタップで発射 · 背景ドラッグで360°回転',
    bombArmedTip: '爆破モード有効：任意のブロックをタップして破壊',
    shop: 'ショップ',
    leaderboard: 'ランキング',
    missions: 'ミッション',
    pvpArena: 'オンライン対戦',
    settings: '設定',
    signInGoogle: 'ROAR会員ログイン',
    signOut: 'ログアウト',
    cloudSynced: 'クラウド同期済み',
    localMode: 'オフライン保存',
    offlineBanner: 'オフラインモード — 進行状況は自動保存され、オンライン時に同期されます。',
    levelComplete: 'ステージクリア',
    nextLevel: '次のレベル',
    replayLevel: 'もう一度',
    outOfHearts: 'ライフ切れ',
    outOfHeartsDesc: '衝突しすぎました。回復するか時間経過をお待ちください。',
    refillHearts: 'ライフ全回復',
    timesUp: 'タイムアップ',
    timesUpDesc: '制限時間内にすべての矢印ブロックを消せませんでした。',
    tryAgain: '再挑戦',
    rewardEarned: '獲得報酬',
    shopPowerups: 'アイテム',
    shopUpgrades: 'ライフ強化',
    shopCoinPacks: 'コイン購入',
    buy: '購入',
    maxed: '最大',
    owned: '所持',
    hintPackTitle: 'ヒント 3個セット',
    hintPackDesc: '動かせるブロックを強調表示し、カメラを自動で向けます。',
    bombPackTitle: '爆弾 2個セット',
    bombPackDesc: '塞がれているブロックでも即座に爆破して消去します。',
    scanPackTitle: 'X線スキャン 3個セット',
    scanPackDesc: '現在外せるすべてのブロックを4秒間ハイライトします。',
    fullHealTitle: 'ライフ全回復',
    fullHealDesc: '現在の最大値までライフを即座に回復します。',
    maxHeartsTitle: '最大ライフ +1',
    maxHeartsDesc: '高難易度ステージ向けに最大ライフ上限を増やします。',
    regenUpgradeTitle: '回復速度アップ',
    regenUpgradeDesc: 'ライフ自動回復の待ち時間を20%短縮します。',
    coinStarter: 'スターター · 500コイン',
    coinPro: 'プロパック · 1,500コイン',
    coinMaster: 'マスター · 5,000コイン',
    topUpSimulatedNote: 'アプリ内プレビュー用の即時コインチャージ機能です。',
    notEnoughCoins: 'コインが足りません！',
    purchasedSuccess: '購入しました！',
    tabGlobal: 'グローバル',
    tabFriends: 'フレンド',
    sortLevel: '最高レベル',
    sortScore: '合計スコア',
    sortTimed: 'タイム記録',
    sortPvP: 'PvP勝利数',
    yourFriendCode: 'あなたのフレンドID',
    copyCode: 'コピー',
    copied: 'コピー完了',
    addFriendPlaceholder: 'フレンドUIDを入力...',
    addFriend: '追加',
    noEntriesYet: 'ランキングデータがまだありません。',
    signInToCompete: 'ROAR会員アカウントでログインして世界中のプレイヤーと競いましょう。',
    dailyMissionsTitle: 'デイリーミッション',
    claim: '受け取る',
    claimed: '受取済',
    missionClearBlocks: '矢印ブロックを{target}個クリア',
    missionCompleteLevels: 'ステージを{target}回クリア',
    missionComboStreak: '{target}コンボを達成',
    missionTimedOrPvP: 'タイムアタックまたは1v1を{target}回完了',
    dailyReminderToggle: 'デイリーリマインダー通知',
    dailyReminderDesc: '毎日の報酬を逃さないようブラウザ通知を受け取ります。',
    reminderEnabledMsg: 'デイリー通知が有効になりました！',
    pvpCreateRoom: '1v1ルーム作成',
    pvpJoinCode: '参加',
    pvpJoinPlaceholder: 'ルームコード入力',
    pvpOpenRooms: '待機中のルーム',
    pvpWaitingForOpponent: '対戦相手を待っています...',
    pvpRoomCode: 'ルームコード',
    pvpCancelRoom: 'キャンセル',
    pvpPracticeBot: 'ゴースト対戦 (オフライン)',
    pvpPracticeBotDesc: 'オフラインでも同じ3Dパズルでスピード対決できます。',
    pvpYou: 'あなた',
    pvpOpponent: '相手',
    pvpVictory: '勝利！',
    pvpDefeat: '敗北',
    pvpLeaveMatch: '退出',
    pvpSignInRequired: 'リアルタイム対戦にはROAR会員ログインが必要です。',
    settingsAccount: 'アカウント・クラウド同期',
    settingsLanguage: '言語',
    settingsTheme: '3Dテーマ',
    themeLight: 'ライト',
    themeDark: 'ダーク',
    settingsAudio: 'サウンド・振動',
    soundEffects: '効果音',
    bgMusic: 'BGM音楽',
    vibration: '振動フィードバック',
    hapticIntensityLabel: '振動フィードバック強度',
    hapticWeak: '弱',
    hapticMedium: '中',
    hapticStrong: '強',
    settingsBackup: 'バックアップ・エクスポート',
    exportJson: 'JSON出力',
    exportCsv: 'CSV出力',
    importJson: 'JSON復元',
    importSuccess: 'データを復元しました！',
    importError: '無効なバックアップファイルです。',
    installApp: 'アプリをインストール',
    installIOS: 'iOSに追加',
    installIOSDesc: 'Safariの共有ボタンから「ホーム画面に追加」を選択してください。',
    close: '閉じる',
    syncNow: '今すぐ同期',
    regenIn: '次の回復まで',
    fullHearts: 'ライフ満タン',
    displayNameLabel: '表示名',
    saveName: '保存',
    levelsTitle: 'ステージ選択・解放',
    selectLevel: 'ステージ',
    unlockLevel: '解放',
    unlockedBadge: '解放済',
    completedBadge: 'クリア',
    lockedBadge: 'ロック中',
    playNow: 'プレイ',
    loadMoreLevels: 'さらに+20ステージ表示',
    allTiers: 'すべて',
    unlockSuccess: 'ステージを解放しました！',
    musicUpbeat: 'アップビート',
    musicChill: 'チル Lo-Fi',
    musicOff: 'BGMオフ',
    startLevel: 'ステージ開始',
    difficultyEasy: 'かんたん',
    difficultyNormal: 'ふつう',
    difficultyHard: 'むずかしい',
    difficultyMaster: '激ムズ',
    difficultyLegend: 'レジェンド',
    arrowsCountLabel: '矢印数',
    gridSizeLabel: 'サイズ',
    mechRedirect: '90°方向転換パッド',
    mechSpinner: '回転方向パッド ↻',
    mechReflect: '180°反射パッド ⇄',
    mechStop: 'ストップ障害物',
    mechEdgeRail: '2面エッジレール',
    mechFaceRail: '1面双方向ゴールドレール',
    mechDualArrow: '2方向ダブル矢印',
    mechTripleArrow: '3方向トリプル矢印',
    mechFrozen: '氷結矢印',
    mechKeyLock: '鍵＆南京錠',
    levelBriefingSub: '3Dブロックを回転して脱出ルートを見極めよう',
    modeDaily: 'デイリー',
    dailyCubeTitle: 'デイリー3Dキューブ',
    dailyCubeSub: '本日の特別チャレンジ — クリアで+350コイン＆魔法の杖×1！',
    dailyCompletedBadge: '本日クリア済',
    dailyBestTime: '最速タイム',
    wand: '魔法の杖',
    undo: '戻す',
    wandPackTitle: '魔法の杖 3本セット',
    wandPackDesc: '動かせる矢印を4本連続で自動発射します！',
    shopSkins: 'スキン',
    skinEquipped: '使用中',
    skinEquip: '装備',
    skinNeonName: 'プリズムルービック',
    skinNeonDesc: 'ステージごとに配色が変わる6面ジュエルルービックと鮮明な発光矢印。',
    skinInkName: 'ミニマル墨絵',
    skinInkDesc: '透き通る白キューブにシャープな黒矢印の洗練スタイル。',
    skinArcticName: '氷河フロスト',
    skinArcticDesc: '透き通る氷塊とオーロラブルーの矢印。',
    skinLuxuryName: 'ブラックゴールド',
    skinLuxuryDesc: '漆黒のオブシディアンに24金ゴールドの矢印が映える高級感。',
    skinLegendaryName: 'ソラリス・レジェンド 3D',
    skinLegendaryDesc: '7日連続ログイン限定：黄金と極光が輝く伝説の3Dプリズムキューブ。',
    skinLegendaryExclusive: '7日連続達成限定',
    legendaryChestTitle: '伝説の7日目チェスト！',
    legendaryChestSub: '7日連続ログイン達成！限定3Dキューブスキンを獲得しました！',
    legendaryChestTapOpen: 'チェストをタップして開封！',
    legendaryChestEquipNow: '今すぐ3Dスキンを装備',
    legendaryChestRewardLabel: '限定3Dキューブスキン',
    frozenBlockedTip: '氷結中！他の矢印を消して氷を溶かしてください。',
    lockedBlockedTip: 'ロック中！先に金の鍵矢印を発射して解錠してください。',
    keyUnlockedToast: '金のロックをすべて解除しました！',
    iceThawedToast: '氷が砕けて矢印が解放されました！',
    stopUnlockedToast: 'STOPボタンが緑に解除！もう一度タップで通過できます。',
    tutGotIt: '了解',
    tutDualDesc: '2ヘッド矢印は選んだ方の先端（黄または青）の方向へ発射されます！',
    tutTripleDesc: '3方向矢印は3つすべての進行方向が空いていないと安全に脱出できません。',
    tutRedirectDesc: '青い>>パッドを通過すると矢印の進行方向が90°曲がります。',
    tutSpinnerDesc: '紫の↻回転パッドは矢印が通るたびに90°回転します（直接タップでも回転可能）。',
    tutReflectDesc: 'オレンジの⇄反射パッドは矢印を180°反転させます。',
    tutStopDesc: '赤いSTOPボタンは1回目で止めて緑に解除（ライフ減少なし）、次のタップでそのまま通過できます！',
    tutEdgeRailDesc: '金色のエッジレールは矢印を角に沿って隣の面へ90°誘導します。',
    tutFaceRailDesc: '1面の金色双方向レール◄══►は同じ面上で両方向に矢印を通します。',
    tutFrozenDesc: '氷結矢印は他の矢印を消すごとに氷が1層ずつ溶けて動かせます。',
    tutKeyLockDesc: '金の鍵が付いた矢印を先に消すと、錠前付きの矢印がすべて解錠されます。',
    winStreakLabel: '連勝中',
    feverModeLabel: 'フィーバー ×2',
    perfectClearBadge: 'パーフェクト · ノーミス (+50% コイン)',
    streakBonusLabel: '連勝ボーナス',
    shareResult: '結果をシェア',
    shareCopied: 'スコアカードをコピーしました！',
    starsEarned: '獲得スター合計',
    tabMissions: 'ミッション',
    tabLoginStreak: '7日ログイン',
    tabSeasonPass: 'シーズンパス',
    loginStreakTitle: '7日間ログインボーナス',
    loginStreakSub: '毎日ログインして豪華アイテムと7日目の大宝箱を獲得しましょう。',
    dayLabel: '日目',
    claimToday: '本日の報酬を受取',
    claimedToday: '本日受取済',
    seasonPassTitle: 'Season 1 · プリズムマスター',
    seasonPassSub: 'ステージで獲得したスター数に応じてマイルストーン宝箱を解放。',
    tierLabel: 'ティア',
    starsRequired: 'スター',
    shopBundles: 'お得パック',
    bundleStarterTitle: 'スターターお得パック',
    bundleStarterDesc: '+600コイン · 杖×2 · ヒント×3 · 爆弾×2',
    bundleMasterTitle: 'マスター戦略パック',
    bundleMasterDesc: '+1,800コイン · 杖×5 · ヒント×6 · 爆弾×4 · スキャン×4',
    bundleLegendTitle: 'VIPレジェンド宝箱',
    bundleLegendDesc: '+5,500コイン · 杖×12 · ヒント×12 · 爆弾×8 · 全回復',
    bestValueTag: '一番人気',
    saveTag: 'お得',
    arenaSelectTier: 'アリーナを選択',
    arenaBronze: 'ブロンズアリーナ',
    arenaSilver: 'シルバーアリーナ',
    arenaGold: 'ゴールドアリーナ',
    arenaLegend: 'レジェンドアリーナ',
    arenaReward: '勝利報酬',
    inviteFriendsTitle: 'フレンドと一緒に対戦',
    inviteFriendsDesc: '対戦リンクや3Dチャレンジを共有して毎日+100コインを獲得！',
    copyInviteLink: '招待リンクをコピー',
    inviteLinkCopied: '招待リンクをコピーしました！',
    challengeFriend: 'フレンドに挑戦状',
    challengeLoadedToast: 'フレンドからの3Dチャレンジを読み込みました！',
    inviteBonusToast: '本日の招待ボーナス +100コイン獲得！',
    world1: 'ワールド1 (1–10)',
    world2: 'ワールド2 (11–20)',
    world3: 'ワールド3 (21–35)',
    world4: 'ワールド4 (36+)',
    modeZen: 'Zenチル',
    zenBadge: '∞ Zen',
    zenActiveTip: 'Zenチルモード：ライフ無限・時間無制限・Lo-FiリラックスBGM',
    mechPortal: 'ワープポータル ◎',
    tutPortalDesc: '2つの面をつなぐペアポータル：ポータルAに入ると同じ色のポータルBから飛び出します！',
    magnetChainBanner: '5連続マグネット発動 · 自動発射！',
    cubeEditor: 'キューブ作成',
    editorTitle: '3Dキューブスタジオ',
    editorSubtitle: 'ポータルやストップ付きのオリジナル3Dパズルを作って共有しよう',
    editorNameLabel: 'キューブ名',
    editorShapeLabel: '3D形状を選択',
    editorReroll: 'シード変更',
    editorPlayNow: '今すぐプレイ',
    editorSave: '保存',
    editorSaved: '保存完了!',
    editorCopyLink: '共有リンクをコピー',
    editorLinkCopied: 'コピー完了!',
    editorImportPlaceholder: 'フレンドの ?custom=... リンクまたはコードを貼り付け...',
    editorImportBtn: '読込',
    editorImportError: '無効なカスタムコードです。',
    editorSavedList: '保存済みキューブ',
    editorNoSaved: '保存されたキューブはありません。',
    editorPortalPairs: 'ポータル対',
    editorMultiHead: '複数ヘッド密度',
    densityLow: '少',
    densityMed: '中',
    densityHigh: '多',
    customLoadedToast: 'カスタム3Dキューブを読み込みました！',
    customCubeLabel: 'カスタム',
    dailyStreakBonusTitle: 'デイリー連続ボーナス',
    dailyStreakBonusSub: '本日の初回ログインでROAR Beans倍率を有効化',
    dailyStreakClaimCta: '受け取って有効化',
    dailyStreakActiveLabel: '本日のROAR Beans倍率',
    roarBeansUnit: 'ROAR Beans',
  },
  ko: {
    appName: 'Arrow Puzzle 3D',
    level: '레벨',
    score: '점수',
    combo: '콤보',
    blocksLeft: '남은 블록',
    hearts: '하트',
    coins: '코인',
    modeEndless: '무한 모드',
    modeTimed: '타임어택',
    modePvP: '1v1 대전',
    hint: '힌트',
    bomb: '폭파',
    scan: 'X-Ray 스캔',
    resetView: '시점 초기화',
    hideControls: '컨트롤 숨기기',
    showControls: '컨트롤 보기',
    dragOrTapTip: '화살표 방향으로 드래그하거나 탭해서 발사 · 배경 드래그로 360° 회전',
    bombArmedTip: '폭파 모드 활성화: 아무 블록이나 탭하여 즉시 제거',
    shop: '상점',
    leaderboard: '순위표',
    missions: '미션',
    pvpArena: '온라인 대전',
    settings: '설정',
    signInGoogle: 'ROAR 회원 로그인',
    signOut: '로그아웃',
    cloudSynced: '클라우드 동기화됨',
    localMode: '오프라인 저장',
    offlineBanner: '오프라인 모드 — 진행 상황이 자동 저장되며 온라인 연결 시 동기화됩니다.',
    levelComplete: '스테이지 클리어',
    nextLevel: '다음 레벨',
    replayLevel: '다시 하기',
    outOfHearts: '하트 부족',
    outOfHeartsDesc: '충돌이 너무 많았습니다. 하트를 충전하거나 자동 회복을 기다리세요.',
    refillHearts: '하트 전체 회복',
    timesUp: '시간 초과',
    timesUpDesc: '제한 시간 내에 모든 화살표 블록을 제거하지 못했습니다.',
    tryAgain: '다시 시도',
    rewardEarned: '획득 보상',
    shopPowerups: '아이템',
    shopUpgrades: '체력 업그레이드',
    shopCoinPacks: '코인 충전',
    buy: '구매',
    maxed: '최대',
    owned: '보유',
    hintPackTitle: '힌트 3개 팩',
    hintPackDesc: '제거 가능한 블록을 강조하고 카메라를 자동으로 회전합니다.',
    bombPackTitle: '폭탄 2개 팩',
    bombPackDesc: '막혀 있는 블록도 즉시 폭파하여 제거합니다.',
    scanPackTitle: 'X-Ray 스캔 3개',
    scanPackDesc: '현재 제거 가능한 모든 블록을 4초 동안 표시합니다.',
    fullHealTitle: '하트 즉시 전체 회복',
    fullHealDesc: '현재 최대치까지 하트를 즉시 회복합니다.',
    maxHeartsTitle: '최대 하트 +1',
    maxHeartsDesc: '고난이도 스테이지를 위해 최대 하트 수를 늘립니다.',
    regenUpgradeTitle: '회복 속도 향상',
    regenUpgradeDesc: '하트 자동 회복 대기 시간을 20% 단축합니다.',
    coinStarter: '스타터 팩 · 500 코인',
    coinPro: '프로 팩 · 1,500 코인',
    coinMaster: '마스터 팩 · 5,000 코인',
    topUpSimulatedNote: '업그레이드와 아이템을 바로 체험할 수 있는 즉시 코인 충전입니다.',
    notEnoughCoins: '코인이 부족합니다!',
    purchasedSuccess: '구매 완료!',
    tabGlobal: '글로벌',
    tabFriends: '친구',
    sortLevel: '최고 레벨',
    sortScore: '총 점수',
    sortTimed: '타임 기록',
    sortPvP: 'PvP 승리',
    yourFriendCode: '내 친구 코드',
    copyCode: '복사',
    copied: '복사됨',
    addFriendPlaceholder: '친구 UID 입력...',
    addFriend: '추가',
    noEntriesYet: '아직 순위 데이터가 없습니다.',
    signInToCompete: 'ROAR 회원 계정으로 로그인하여 글로벌 순위와 친구 대결에 참여하세요.',
    dailyMissionsTitle: '일일 미션',
    claim: '보상 받기',
    claimed: '수령 완료',
    missionClearBlocks: '화살표 블록 {target}개 제거',
    missionCompleteLevels: '스테이지 {target}회 클리어',
    missionComboStreak: '{target}x 콤보 달성',
    missionTimedOrPvP: '타임어택 또는 1v1 대전 {target}회 완료',
    dailyReminderToggle: '일일 미션 알림',
    dailyReminderDesc: '매일 보상을 놓치지 않도록 브라우저 알림을 켭니다.',
    reminderEnabledMsg: '일일 알림이 활성화되었습니다!',
    pvpCreateRoom: '1v1 방 만들기',
    pvpJoinCode: '참여',
    pvpJoinPlaceholder: '방 코드 입력',
    pvpOpenRooms: '대기 중인 방',
    pvpWaitingForOpponent: '상대방을 기다리는 중...',
    pvpRoomCode: '방 코드',
    pvpCancelRoom: '방 취소',
    pvpPracticeBot: '고스트 대전 (오프라인)',
    pvpPracticeBotDesc: '오프라인에서도 동일한 3D 퍼즐로 속도 대결을 즐기세요.',
    pvpYou: '나',
    pvpOpponent: '상대',
    pvpVictory: '승리!',
    pvpDefeat: '패배',
    pvpLeaveMatch: '나가기',
    pvpSignInRequired: '실시간 1v1 대전을 하려면 ROAR 회원 로그인이 필요합니다.',
    settingsAccount: '계정 및 클라우드 동기화',
    settingsLanguage: '언어',
    settingsTheme: '3D 테마',
    themeLight: '라이트 스튜디오',
    themeDark: '다크 옵시디언',
    settingsAudio: '사운드 및 진동',
    soundEffects: '효과음',
    bgMusic: '신나는 배경음악',
    vibration: '햅틱 진동',
    hapticIntensityLabel: '햅틱 진동 강도',
    hapticWeak: '약함',
    hapticMedium: '보통',
    hapticStrong: '강함',
    settingsBackup: '데이터 백업 및 내보내기',
    exportJson: 'JSON 내보내기',
    exportCsv: 'CSV 내보내기',
    importJson: 'JSON 불러오기',
    importSuccess: '백업 복원이 완료되었습니다!',
    importError: '잘못된 백업 파일입니다.',
    installApp: '앱 설치 (오프라인)',
    installIOS: 'iOS에 설치',
    installIOSDesc: 'Safari 공유 버튼을 누른 뒤 "홈 화면에 추가"를 선택하세요.',
    close: '닫기',
    syncNow: '지금 동기화',
    regenIn: '다음 회복까지',
    fullHearts: '하트 가득',
    displayNameLabel: '표시 이름',
    saveName: '저장',
    levelsTitle: '레벨 선택 및 잠금 해제',
    selectLevel: '레벨',
    unlockLevel: '잠금 해제',
    unlockedBadge: '열림',
    completedBadge: '완료',
    lockedBadge: '잠김',
    playNow: '플레이',
    loadMoreLevels: '+20개 고난도 레벨 더 보기',
    allTiers: '전체',
    unlockSuccess: '새 레벨이 잠금 해제되었습니다!',
    musicUpbeat: '신나는 신스팝',
    musicChill: '칠 Lo-Fi',
    musicOff: '음악 끄기',
    startLevel: '스테이지 시작',
    difficultyEasy: '쉬움',
    difficultyNormal: '보통',
    difficultyHard: '어려움',
    difficultyMaster: '매우 어려움',
    difficultyLegend: '전설',
    arrowsCountLabel: '화살표',
    gridSizeLabel: '크기',
    mechRedirect: '90° 방향 전환 패드',
    mechSpinner: '회전 방향 패드 ↻',
    mechReflect: '180° 반사 패드 ⇄',
    mechStop: '정지 장애물',
    mechEdgeRail: '2면 엣지 레일',
    mechFaceRail: '1면 양방향 골드 레일',
    mechDualArrow: '양방향 2헤드 화살표',
    mechTripleArrow: '3방향 분기 화살표',
    mechFrozen: '얼음 화살표',
    mechKeyLock: '열쇠 & 자물쇠',
    levelBriefingSub: '3D 큐브를 회전하며 탈출 경로를 파악하세요',
    modeDaily: '데일리',
    dailyCubeTitle: '오늘의 3D 큐브',
    dailyCubeSub: '오늘의 특별 챌린지 — 클리어 시 +350 코인 & 마법봉 1개 지급!',
    dailyCompletedBadge: '오늘 완료',
    dailyBestTime: '최고 기록',
    wand: '마법봉',
    undo: '되돌리기',
    wandPackTitle: '마법봉 3개 팩',
    wandPackDesc: '제거 가능한 화살표 4개를 연속으로 자동 발사합니다!',
    shopSkins: '큐브 스킨',
    skinEquipped: '장착 중',
    skinEquip: '적용',
    skinNeonName: '프리즘 루빅',
    skinNeonDesc: '레벨마다 다채롭게 바뀌는 6면 루빅 크리스탈과 선명한 발광 화살표.',
    skinInkName: '미니멀 화이트 잉크',
    skinInkDesc: '깔끔한 반투명 화이트 큐브와 또렷한 블랙 화살표 스타일.',
    skinArcticName: '아크틱 프로스트',
    skinArcticDesc: '시원한 빙하 크리스탈과 오로라 민트 화살표.',
    skinLuxuryName: '옵시디언 골드',
    skinLuxuryDesc: '고급스러운 블랙 옵시디언과 24K 골드 화살표.',
    skinLegendaryName: '솔라리스 레전드 3D',
    skinLegendaryDesc: '7일 연속 출석 전용 보상: 황금빛 오로라가 빛나는 전설의 3D 프리즘 큐브.',
    skinLegendaryExclusive: '7일 출석 전용',
    legendaryChestTitle: '전설의 7일 보물 상자!',
    legendaryChestSub: '7일 연속 출석을 달성하여 한정판 3D 큐브 스킨을 획득했습니다!',
    legendaryChestTapOpen: '상자를 탭하여 전설 보상을 여세요!',
    legendaryChestEquipNow: '지금 3D 스킨 장착',
    legendaryChestRewardLabel: '한정판 3D 큐브 스킨',
    frozenBlockedTip: '얼어붙은 화살표입니다! 다른 화살표를 제거해 얼음을 녹이세요.',
    lockedBlockedTip: '잠겨 있습니다! 황금 열쇠 화살표를 먼저 발사해 잠금을 해제하세요.',
    keyUnlockedToast: '큐브의 모든 황금 자물쇠가 해제되었습니다!',
    iceThawedToast: '얼음이 깨져 화살표가 풀려났습니다!',
    stopUnlockedToast: 'STOP 버튼이 초록색으로 열렸습니다! 한 번 더 탭하면 통과합니다.',
    tutGotIt: '확인',
    tutDualDesc: '2헤드 화살표는 선택한 머리(노랑 또는 파랑) 방향으로만 발사됩니다!',
    tutTripleDesc: '3헤드 화살표는 3방향 모두가 뚫려 있어야 안전하게 탈출할 수 있습니다.',
    tutRedirectDesc: '파란 >> 패드는 미끄러지는 화살표를 90°로 꺾어줍니다.',
    tutSpinnerDesc: '보라색 ↻ 회전 패드는 화살표가 지날 때마다 90° 회전합니다 (직접 탭해서 회전 가능).',
    tutReflectDesc: '코랄 ⇄ 반사 패드는 화살표를 180° 반대로 튕겨 보냅니다.',
    tutStopDesc: '빨간 STOP 버튼은 첫 충돌 시 멈추고 초록색으로 열리며(하트 차감 없음), 다음 탭에 바로 통과합니다!',
    tutEdgeRailDesc: '황금 모서리 레일은 화살표를 90° 감아 옆면으로 이동시킵니다.',
    tutFaceRailDesc: '1면 황금 양방향 레일 ◄══►은 같은 면에서 양방향 모두 화살표를 통과시킵니다.',
    tutFrozenDesc: '얼음 화살표는 다른 화살표를 제거할 때마다 얼음이 한 겹씩 녹습니다.',
    tutKeyLockDesc: '황금 열쇠 화살표를 먼저 제거하면 모든 자물쇠 화살표가 풀립니다.',
    winStreakLabel: '연승',
    feverModeLabel: '피버 ×2 점수',
    perfectClearBadge: '퍼펙트 · 실수 0회 (+50% 코인)',
    streakBonusLabel: '연승 보너스',
    shareResult: '기록 공유',
    shareCopied: '점수 카드가 복사되었습니다!',
    starsEarned: '총 획득 별',
    tabMissions: '미션',
    tabLoginStreak: '7일 출석',
    tabSeasonPass: '시즌 패스',
    loginStreakTitle: '7일 연속 출석 보상',
    loginStreakSub: '매일 출석하고 7일차 대형 보물 상자까지 모든 보상을 받으세요.',
    dayLabel: '일차',
    claimToday: '오늘 보상 받기',
    claimedToday: '오늘 수령 완료',
    seasonPassTitle: 'Season 1 · 프리즘 마스터',
    seasonPassSub: '스테이지 별로 획득한 별로 시즌 보상 상자를 잠금 해제하세요.',
    tierLabel: '티어',
    starsRequired: '별',
    shopBundles: '추천 번들',
    bundleStarterTitle: '스타터 밸류 번들',
    bundleStarterDesc: '+600 코인 · 마법봉×2 · 힌트×3 · 폭탄×2',
    bundleMasterTitle: '마스터 전략 팩',
    bundleMasterDesc: '+1,800 코인 · 마법봉×5 · 힌트×6 · 폭탄×4 · 스캔×4',
    bundleLegendTitle: 'VIP 레전드 볼트',
    bundleLegendDesc: '+5,500 코인 · 마법봉×12 · 힌트×12 · 폭탄×8 · 하트 완충',
    bestValueTag: '최고 인기',
    saveTag: '할인',
    arenaSelectTier: '아레나 등급 선택',
    arenaBronze: '브론즈 아레나',
    arenaSilver: '실버 아레나',
    arenaGold: '골드 아레나',
    arenaLegend: '레전드 아레나',
    arenaReward: '승리 보상',
    inviteFriendsTitle: '친구와 함께 플레이',
    inviteFriendsDesc: '방 링크나 3D 큐브 챌린지를 공유하고 매일 +100 코인을 받으세요!',
    copyInviteLink: '초대 링크 복사',
    inviteLinkCopied: '초대 링크가 복사되었습니다!',
    challengeFriend: '친구에게 도전장',
    challengeLoadedToast: '친구가 보낸 3D 큐브 챌린지가 로드되었습니다!',
    inviteBonusToast: '일일 친구 초대 보너스 +100 코인 획득!',
    world1: '월드 1 (1–10)',
    world2: '월드 2 (11–20)',
    world3: '월드 3 (21–35)',
    world4: '월드 4 (36+)',
    modeZen: 'Zen 칠',
    zenBadge: '∞ Zen',
    zenActiveTip: 'Zen 칠 모드: 하트 무제한 · 시간 제한 없음 · Lo-Fi 휴식 음악',
    mechPortal: '워프 포털 ◎',
    tutPortalDesc: '서로 다른 두 면을 연결하는 쌍 포털: 포털 A로 들어가면 같은 색 포털 B로 순간이동합니다!',
    magnetChainBanner: '5콤보 슈퍼 마그넷 · 자동 발사!',
    cubeEditor: '큐브 제작',
    editorTitle: '3D 큐브 스튜디오',
    editorSubtitle: '포털·스톱이 포함된 나만의 3D 큐브를 만들고 링크로 공유하세요',
    editorNameLabel: '커스텀 큐브 이름',
    editorShapeLabel: '3D 모양 선택',
    editorReroll: '시드 변경',
    editorPlayNow: '바로 플레이',
    editorSave: '저장',
    editorSaved: '저장됨!',
    editorCopyLink: '공유 링크 복사',
    editorLinkCopied: '링크 복사됨!',
    editorImportPlaceholder: '친구의 ?custom=... 링크 또는 코드 붙여넣기...',
    editorImportBtn: '불러오기',
    editorImportError: '올바르지 않은 커스텀 코드입니다.',
    editorSavedList: '저장된 내 큐브',
    editorNoSaved: '저장된 큐브가 없습니다.',
    editorPortalPairs: '포털 쌍',
    editorMultiHead: '다중 화살표 밀도',
    densityLow: '적음',
    densityMed: '보통',
    densityHigh: '많음',
    customLoadedToast: '커스텀 3D 큐브가 로드되었습니다!',
    customCubeLabel: '커스텀',
    dailyStreakBonusTitle: '일일 출석 보너스',
    dailyStreakBonusSub: '오늘 첫 로그인으로 ROAR Beans 배율을 활성화하세요',
    dailyStreakClaimCta: '받기 및 활성화',
    dailyStreakActiveLabel: '오늘 ROAR Beans 배율',
    roarBeansUnit: 'ROAR Beans',
  },
};
