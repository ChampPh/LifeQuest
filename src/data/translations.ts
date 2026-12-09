import type { UiLanguage } from '../types/game';

export const UI_COPY: Record<
  UiLanguage,
  {
    splashLocation: string;
    splashCaptionsReady: string;
    splashSubtitle: string;
    splashTipLabel: string;
    splashTipText: string;
    splashReadyBadge: string;
    splashLoadingStatus: string;
    splashDoneStatus: string;
    enterMainMenu: string;
    currentPlayer: string;
    accessibility: string;
    settings: string;
    welcomeBadge: string;
    welcomeTagline: string;
    startAdventure: string;
    startAdventureSub: string;
    continueGame: string;
    selectProfile: string;
    learningModes: string;
    freedomTitle: string;
    freedomSub: string;
    localStorageNote: string;
    backToSplash: string;
    whoIsPlaying: string;
    whoIsPlayingSub: string;
    backToMenu: string;
    importSave: string;
    exportSave: string;
    createNewProfile: string;
    emptySlotsLabel: (emptyCount: number) => string;
    emptySlotLabel: (slotNum: number) => string;
    playBtn: string;
    deleteConfirmTitle: string;
    deleteConfirmBtn: string;
    cancelBtn: string;
    createProfileTitle: string;
    createProfileStep: string;
    editProfileTitle: string;
    privacyBadge: string;
    playerInfoTitle: string;
    nicknameLabel: string;
    characterNameLabel: string;
    learningGoalTitle: string;
    learningGoalSub: string;
    startingLevelTitle: string;
    startingLevelSub: string;
    preferredLangTitle: string;
    a11yTitle: string;
    nextToStudio: string;
    saveProfileOnly: string;
    studioTitle: string;
    studioBadge: string;
    naturalStudioLight: string;
    randomize: string;
    reset: string;
    savePreset: string;
    confirmEnterTown: string;
    hudRelaxedNote: string;
    townMapTitle: string;
    wardrobe: string;
    shop: string;
    backpack: string;
    learningHub: string;
  }
> = {
  th: {
    splashLocation: 'Lingua Town • Morning Plaza',
    splashCaptionsReady: 'โหมดอ่านได้โดยไม่ต้องเปิดเสียงพร้อมใช้งาน',
    splashSubtitle: 'ผจญภัย เรียนรู้ เติบโตไปด้วยกัน',
    splashTipLabel: 'เคล็ดลับนักผจญภัย • Learning Tip',
    splashTipText:
      'ในเมือง Lingua Town ไม่มีบทลงโทษเมื่อหยุดพัก คุณสามารถเลือกเรียนคำศัพท์ บทสนทนา หรือแกรมมาร์ได้ตามจังหวะของตัวเอง',
    splashReadyBadge: 'พร้อมออกเดินทาง',
    splashLoadingStatus: 'กำลังเตรียมเมือง Lingua Town และแสงแดดยามเช้า...',
    splashDoneStatus: 'เมือง Lingua Town พร้อมต้อนรับนักผจญภัยแล้ว!',
    enterMainMenu: 'เข้าสู่เมนูหลัก',
    currentPlayer: 'ผู้เล่นปัจจุบัน',
    accessibility: 'การเข้าถึง',
    settings: 'ตั้งค่าเกม',
    welcomeBadge: 'Welcome to Lingua Town',
    welcomeTagline: 'ผจญภัย เรียนรู้ เติบโตไปด้วยกัน • Explore. Learn. Grow.',
    startAdventure: 'เริ่มผจญภัย',
    startAdventureSub: 'สร้างโปรไฟล์และออกแบบตัวละคร 3D',
    continueGame: 'เล่นต่อ (Continue)',
    selectProfile: 'เลือกโปรไฟล์',
    learningModes: 'โหมดการเรียนรู้',
    freedomTitle: 'อิสระในการเรียนรู้ (Freedom to Learn)',
    freedomSub: 'เลือกบทเรียนได้ทุกเมื่อ ไม่มีระบบบังคับต่อเนื่อง',
    localStorageNote: 'บันทึกข้อมูลในเบราว์เซอร์เครื่องนี้ (Local Profiles • สูงสุด 5 โปรไฟล์)',
    backToSplash: 'กลับไปหน้าโหลด',
    whoIsPlaying: 'ใครกำลังเล่นอยู่?',
    whoIsPlayingSub: 'เลือกโปรไฟล์ผู้เล่นในเครื่องนี้ (รองรับสูงสุด 5 โปรไฟล์ • ข้อมูลแยกอิสระต่อโปรไฟล์)',
    backToMenu: 'กลับเมนูหลัก',
    importSave: 'นำเข้าเซฟ (Import)',
    exportSave: 'ส่งออกเซฟ (Export)',
    createNewProfile: 'สร้างโปรไฟล์ใหม่',
    emptySlotsLabel: (n) => `ว่าง ${n} ช่องจากทั้งหมด 5 โปรไฟล์ • Create Profile`,
    emptySlotLabel: (slot) => `ช่องโปรไฟล์ว่าง #${slot}`,
    playBtn: 'เลือกเล่น',
    deleteConfirmTitle: 'ยืนยันการลบโปรไฟล์?',
    deleteConfirmBtn: 'ยืนยันลบโปรไฟล์',
    cancelBtn: 'ยกเลิก',
    createProfileTitle: 'สร้างโปรไฟล์ผู้เล่นใหม่',
    createProfileStep: 'ขั้นตอนที่ 1 จาก 2 • ตั้งค่าเป้าหมายการเรียนและการเข้าถึงที่เหมาะกับคุณ',
    editProfileTitle: 'แก้ไขโปรไฟล์ผู้เล่น',
    privacyBadge: 'ไม่ต้องใช้ชื่อจริง วันเกิด หรืออีเมล',
    playerInfoTitle: 'ข้อมูลผู้เล่นและตัวละคร',
    nicknameLabel: 'ชื่อเล่นผู้เล่น (Player Nickname)',
    characterNameLabel: 'ชื่อตัวละคร (Character Name)',
    learningGoalTitle: 'เป้าหมายการเรียนภาษาอังกฤษ',
    learningGoalSub: 'เลือกสิ่งที่อยากเน้นเป็นพิเศษ (เปลี่ยนได้ทุกเมื่อในเกม)',
    startingLevelTitle: 'ระดับภาษาอังกฤษเริ่มต้น (Starting Level)',
    startingLevelSub: 'ใช้เพื่อแนะนำภารกิจเริ่มต้นเท่านั้น คุณสามารถเลือกเล่นบทเรียนทุกระดับได้อิสระ',
    preferredLangTitle: 'ภาษาของเมนู (Preferred Language)',
    a11yTitle: 'การตั้งค่าการเข้าถึง (Accessibility)',
    nextToStudio: 'ถัดไป: ออกแบบตัวละคร 3D',
    saveProfileOnly: 'บันทึกการแก้ไขโปรไฟล์',
    studioTitle: 'สตูดิโอออกแบบตัวละคร 3D',
    studioBadge: '3D Character Studio',
    naturalStudioLight: 'แสงสตูดิโอธรรมชาติ',
    randomize: 'สุ่มลุค (Randomize)',
    reset: 'รีเซ็ต (Reset)',
    savePreset: 'บันทึกพรีเซ็ต (Save Preset)',
    confirmEnterTown: 'ยืนยันตัวละครเข้าสู่ Lingua Town',
    hudRelaxedNote: 'เรียนรู้สบายๆ ไม่กดดัน',
    townMapTitle: 'แผนที่เมือง',
    wardrobe: 'ตู้เสื้อผ้า',
    shop: 'ร้านค้าเหรียญ',
    backpack: 'กระเป๋า',
    learningHub: 'โหมดการเรียนรู้',
  },
  en: {
    splashLocation: 'Lingua Town • Morning Plaza',
    splashCaptionsReady: 'Visual captions & sound-off mode ready',
    splashSubtitle: 'Explore. Learn. Grow Together.',
    splashTipLabel: 'Explorer Tip • Learning Pace',
    splashTipText:
      'In Lingua Town there are no penalties for taking breaks. Practice vocabulary, grammar, or conversation at your own comfortable pace.',
    splashReadyBadge: 'Ready to Explore',
    splashLoadingStatus: 'Preparing Lingua Town and warm morning sunlight...',
    splashDoneStatus: 'Lingua Town is ready for your adventure!',
    enterMainMenu: 'Enter Main Menu',
    currentPlayer: 'Current Player',
    accessibility: 'Accessibility',
    settings: 'Game Settings',
    welcomeBadge: 'Welcome to Lingua Town',
    welcomeTagline: 'Explore. Learn. Grow Together.',
    startAdventure: 'Start Adventure',
    startAdventureSub: 'Create profile & design your 3D explorer',
    continueGame: 'Continue Adventure',
    selectProfile: 'Select Profile',
    learningModes: 'Learning Modes',
    freedomTitle: 'Freedom to Learn',
    freedomSub: 'Choose any lesson anytime with zero streak pressure',
    localStorageNote: 'Saved locally in this browser (Up to 5 Local Profiles)',
    backToSplash: 'Back to Loading',
    whoIsPlaying: 'Who is playing?',
    whoIsPlayingSub: 'Choose a local player profile (up to 5 independent save slots)',
    backToMenu: 'Main Menu',
    importSave: 'Import Save',
    exportSave: 'Export Save',
    createNewProfile: 'Create New Profile',
    emptySlotsLabel: (n) => `${n} of 5 profile slots available`,
    emptySlotLabel: (slot) => `Empty Profile Slot #${slot}`,
    playBtn: 'Play',
    deleteConfirmTitle: 'Delete this profile?',
    deleteConfirmBtn: 'Confirm Delete',
    cancelBtn: 'Cancel',
    createProfileTitle: 'Create New Player Profile',
    createProfileStep: 'Step 1 of 2 • Set your English learning goal & comfort options',
    editProfileTitle: 'Edit Player Profile',
    privacyBadge: 'No real name, birthday, or email needed',
    playerInfoTitle: 'Player & Character Identity',
    nicknameLabel: 'Player Nickname',
    characterNameLabel: 'Character Name',
    learningGoalTitle: 'English Learning Goal',
    learningGoalSub: 'Pick what you want to focus on (changeable anytime)',
    startingLevelTitle: 'Starting English Level',
    startingLevelSub: 'Used for initial quest suggestions—all lessons remain open',
    preferredLangTitle: 'Preferred Menu Language',
    a11yTitle: 'Accessibility Preferences',
    nextToStudio: 'Next: 3D Character Studio',
    saveProfileOnly: 'Save Profile Changes',
    studioTitle: '3D Character Studio',
    studioBadge: '3D Character Studio',
    naturalStudioLight: 'Natural Studio Light',
    randomize: 'Randomize',
    reset: 'Reset',
    savePreset: 'Save Preset',
    confirmEnterTown: 'Confirm & Enter Lingua Town',
    hudRelaxedNote: 'Learn at your own pace',
    townMapTitle: 'Town Map',
    wardrobe: 'Wardrobe',
    shop: 'Coin Shop',
    backpack: 'Backpack',
    learningHub: 'Learning Hub',
  },
};
