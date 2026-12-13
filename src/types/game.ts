export type ScreenId =
  | 'splash'
  | 'welcome'
  | 'profiles'
  | 'create-profile'
  | 'character-creator'
  | 'game-hud';

export type LearningGoal = 'vocabulary' | 'grammar' | 'conversation' | 'general';

export type StartingLevel = 'Pre-A1' | 'A1' | 'A2';
export type CefrLevel = StartingLevel | 'B1';

export type UiLanguage = 'th' | 'en';
export type UiScaleId = 'compact' | 'normal' | 'large';
export type GraphicsQualityId = 'auto' | 'high' | 'medium' | 'low';
export type SrsGradeId = 'again' | 'hard' | 'good' | 'easy';

export interface SrsCardProgress {
  word: string;
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  lastReviewedAt: number;
  nextReviewAt: number;
}

export type HairStyleId =
  | 'short-fade'
  | 'wolf-cut'
  | 'bob'
  | 'wavy'
  | 'twintails'
  | 'ponytail'
  | 'bun';
export type GenderIdentityId = 'male' | 'female' | 'lgbtq';
export type PronounId = 'he' | 'she' | 'they' | 'any';
export type EyeStyleId = 'round' | 'almond' | 'sparkle' | 'crescent' | 'wink';
export type EyebrowStyleId = 'soft' | 'arch' | 'bold' | 'curved';
export type MouthStyleId = 'smile' | 'grin' | 'cat' | 'smirk' | 'curious';
export type CheekStyleId = 'none' | 'blush' | 'freckles';

export type BodyTypeId = 'balanced' | 'athletic' | 'compact' | 'tall';
export type FaceExpressionId = 'smile' | 'cheerful' | 'curious' | 'cool';
export type OutfitStyleId =
  | 'explorer'
  | 'academy'
  | 'casual'
  | 'adventurer'
  | 'pride-hoodie'
  | 'chef'
  | 'doctor'
  | 'stationmaster'
  | 'streetwear';
export type ShoeStyleId = 'sneakers' | 'boots' | 'loafers' | 'sandals';
export type AccessoryId =
  | 'none'
  | 'glasses'
  | 'backpack'
  | 'cap'
  | 'pride-scarf'
  | 'earrings'
  | 'headphones'
  | 'sunglasses'
  | 'beret'
  | 'satchel'
  | 'crown';
export type AvatarPoseId = 'idle' | 'wave' | 'cheer' | 'dance' | 'salute';

export type TimeOfDayId = 'auto' | 'morning' | 'sunset' | 'night';
export type WeatherModeId = 'clear' | 'rain' | 'fireflies';
export type SpeechRateOption = 0.7 | 0.85 | 1.0;

export interface AudioPreferences {
  rate: SpeechRateOption;
  accent: 'en-US' | 'en-GB';
  wordByWord: boolean;
  autoPlay: boolean;
}

export interface WorldAtmosphereSettings {
  timeOfDay: TimeOfDayId;
  weather: WeatherModeId;
}

export interface CharacterAppearance {
  genderIdentity: GenderIdentityId;
  pronouns: PronounId;
  hairStyle: HairStyleId;
  hairColor: string;
  hairLength: number; // 0 - 100
  bodyType: BodyTypeId;
  height: number; // 80 - 120
  faceExpression: FaceExpressionId;
  eyeStyle: EyeStyleId;
  eyeColor: string;
  eyebrowStyle: EyebrowStyleId;
  mouthStyle: MouthStyleId;
  cheekStyle: CheekStyleId;
  eyelashes: boolean;
  skinTone: string;
  outfitStyle: OutfitStyleId;
  outfitColor: string;
  shoeStyle: ShoeStyleId;
  accessory: AccessoryId;
  pose: AvatarPoseId;
}

export type ColorVisionMode = 'standard' | 'universal-cb' | 'deuteranopia' | 'tritanopia';
export type RadarDirection = 'left' | 'right' | 'center';
export type SoundRadarCategory = 'hit' | 'danger' | 'boss' | 'powerup' | 'voice' | 'reward';

export interface SoundRadarCue {
  id: string;
  category: SoundRadarCategory;
  direction: RadarDirection;
  labelTh: string;
  labelEn: string;
  subText?: string;
  intensity?: 'low' | 'medium' | 'high';
  createdAt: number;
}

export interface AccessibilitySettings {
  visualCaptions: boolean;
  largeText: boolean;
  reducedMotion: boolean;
  soundEnabled: boolean;
  deafFriendlyMode: boolean;
  visualSoundRadar: boolean;
  hapticFeedback: boolean;
  readerPacing: boolean;
  highContrast: boolean;
  colorVisionMode: ColorVisionMode;
}

export type VocabCategoryId =
  | 'greetings'
  | 'cafe'
  | 'market'
  | 'station'
  | 'clinic'
  | 'academy'
  | 'park'
  | 'directions';

export interface VocabAtlasEntry {
  word: string;
  category: VocabCategoryId;
  partOfSpeech: string;
  cefrLevel: CefrLevel;
  th: string;
  enNote: string;
  phonetic: string;
  karaokeTh: string;
  exampleEn: string;
  exampleTh: string;
}

export type RocketDifficultyId = 'easy' | 'medium' | 'hard';

export type RocketCategoryId =
  | 'all'
  | 'animals'
  | 'food'
  | 'travel'
  | 'emotions'
  | 'science'
  | 'daily'
  | 'school'
  | 'nature';

export interface RocketWordEntry {
  word: string;
  category: Exclude<RocketCategoryId, 'all'>;
  difficulty: RocketDifficultyId;
  cefrLevel: CefrLevel;
  th: string;
  karaokeTh: string;
}

export interface RocketRunRecord {
  id: string;
  playedAt: string;
  category: RocketCategoryId;
  difficulty: RocketDifficultyId;
  chillMode: boolean;
  score: number;
  wordsBlasted: number;
  wpm: number;
  accuracyPct: number;
  maxCombo: number;
  reviewWords: string[];
}

export interface RocketStats {
  highScore: number;
  bestWpm: number;
  bestAccuracy: number;
  bestCombo: number;
  totalRuns: number;
  totalBlasted: number;
  recentRuns: RocketRunRecord[];
  weakWords: string[];
}

export interface VoiceRocketBossWord {
  word: string;
  th: string;
  karaokeTh: string;
  cefrLevel: CefrLevel;
}

export interface VoiceRocketStageDef {
  stageNumber: number;
  titleTh: string;
  titleEn: string;
  subtitleTh: string;
  category: RocketCategoryId;
  cefrLevel: CefrLevel;
  timePerWordSec: number;
  words: RocketWordEntry[];
  bossWord: VoiceRocketBossWord;
  rewardExp: number;
  rewardCoins: number;
}

export interface VoiceRocketRunRecord {
  id: string;
  playedAt: string;
  stageNumber: number;
  stageTitleTh: string;
  starsEarned: number;
  cleared: boolean;
  score: number;
  wordsSpoken: number;
  totalWords: number;
  accuracyPct: number;
  maxCombo: number;
  reviewWords: string[];
}

export interface VoiceRocketStats {
  highestUnlockedStage: number;
  stageStars: Record<string, number>;
  highScore: number;
  bestAccuracy: number;
  bestCombo: number;
  totalRuns: number;
  totalSpokenWords: number;
  recentRuns: VoiceRocketRunRecord[];
  practiceWords: string[];
}

export type ZombieInputMode = 'type' | 'voice';

export interface ZombieRunRecord {
  id: string;
  playedAt: string;
  inputMode: ZombieInputMode;
  category: RocketCategoryId;
  difficulty: RocketDifficultyId;
  waveReached: number;
  score: number;
  zombiesDefeated: number;
  accuracyPct: number;
  maxCombo: number;
  reviewWords: string[];
}

export interface ZombieStats {
  highScore: number;
  bestWave: number;
  bestAccuracy: number;
  bestCombo: number;
  totalRuns: number;
  totalDefeated: number;
  recentRuns: ZombieRunRecord[];
  weakWords: string[];
}

export interface StudyActivityEntry {
  id: string;
  timestamp: string;
  kind: 'quest' | 'roleplay' | 'srs' | 'rocket' | 'voice-rocket' | 'zombie' | 'prop';
  titleTh: string;
  titleEn: string;
  expEarned: number;
  coinsEarned: number;
}

export interface PlayerProfile {
  id: string;
  nickname: string;
  characterName: string;
  genderIdentity: GenderIdentityId;
  pronouns: PronounId;
  avatarUrl: string;
  borderColor: string;
  level: number;
  exp: number;
  expToNext: number;
  coins: number;
  goal: LearningGoal;
  startingLevel: StartingLevel;
  preferredLanguage: UiLanguage;
  uiScale: UiScaleId;
  graphicsQuality: GraphicsQualityId;
  accessibility: AccessibilitySettings;
  appearance: CharacterAppearance;
  completedQuests: string[];
  completedRoleplays: string[];
  learnedWords: string[];
  unlockedItems: string[];
  discoveredProps: string[];
  flashcardMastery: Record<string, 'learning' | 'mastered'>;
  srsProgress: Record<string, SrsCardProgress>;
  rocketStats: RocketStats;
  voiceRocketStats: VoiceRocketStats;
  zombieStats: ZombieStats;
  studyLog: StudyActivityEntry[];
  streakDays: number;
  lastStudyDate: string;
  audioPreferences: AudioPreferences;
  worldAtmosphere: WorldAtmosphereSettings;
  summaryText: string;
  lastPlayedLabel: string;
}

export interface CharacterPreset {
  id: string;
  name: string;
  appearance: CharacterAppearance;
}

export type NpcId = 'emma' | 'leo' | 'maya' | 'may' | 'arthur' | 'alice' | 'mayor';
export type ZoneId =
  | 'plaza'
  | 'academy'
  | 'cafe'
  | 'park'
  | 'market'
  | 'station'
  | 'clinic'
  | 'waterfront'
  | 'harbor';

export interface TownZoneDefinition {
  id: ZoneId;
  name: string;
  nameTh: string;
  x: number;
  z: number;
  spawnX: number;
  spawnZ: number;
  icon: string;
  levelLabel: string;
  npcId?: NpcId;
  minimapLeftPct: number;
  minimapTopPct: number;
}

export type WorldPropKind =
  | 'mailbox'
  | 'bookshelf'
  | 'coffee-cart'
  | 'menu-board'
  | 'bench'
  | 'flower-bed'
  | 'fruit-crate'
  | 'scale-stall'
  | 'ticket-kiosk'
  | 'luggage'
  | 'clock-post'
  | 'first-aid'
  | 'ambulance-cone'
  | 'fountain-plaque'
  | 'splash-fountain'
  | 'boardwalk-sign'
  | 'lighthouse-plaque'
  | 'sailboat-helm';

export interface WorldPropDefinition {
  id: string;
  zoneId: ZoneId;
  wordEn: string;
  wordTh: string;
  phonetic: string;
  karaokeTh: string;
  exampleEn: string;
  exampleTh: string;
  x: number;
  z: number;
  kind: WorldPropKind;
  rewardExp: number;
  rewardCoins: number;
}

export type QuestionMode =
  | 'multiple-choice'
  | 'sentence-order'
  | 'word-match'
  | 'listen-pick'
  | 'speak-practice';

export interface LessonQuestion {
  id: string;
  mode?: QuestionMode;
  type: 'vocab' | 'grammar' | 'conversation' | 'pronunciation' | 'boss';
  promptEn: string;
  promptTh: string;
  wordOrPhrase: string;
  phonetic?: string;
  karaokeTh?: string;
  options: {
    id: string;
    text: string;
    subtextTh: string;
    isCorrect: boolean;
  }[];
  orderedTokens?: string[];
  matchPairs?: {
    id: string;
    en: string;
    th: string;
  }[];
  explanationTh: string;
  explanationEn: string;
}

export interface QuestDefinition {
  id: string;
  chapter: number;
  cefrLevel: CefrLevel;
  isBoss?: boolean;
  npcId: NpcId;
  npcName: string;
  npcRoleTh: string;
  npcRoleEn: string;
  locationName: string;
  titleTh: string;
  titleEn: string;
  objectiveTh: string;
  objectiveEn: string;
  rewardExp: number;
  rewardCoins: number;
  greetingEn: string;
  greetingTh: string;
  questions: LessonQuestion[];
}

export type ShopCategory = 'outfit' | 'accessory' | 'pose';

export interface ShopItemDefinition {
  id: string;
  category: ShopCategory;
  itemKey: OutfitStyleId | AccessoryId | AvatarPoseId;
  nameTh: string;
  nameEn: string;
  descTh: string;
  descEn: string;
  price: number;
  icon: string;
  accentColor?: string;
}

export interface RoleplayChoice {
  id: string;
  textEn: string;
  textTh: string;
  isNatural: boolean;
  toneLabel: string;
  feedbackTh: string;
  feedbackEn: string;
  grammarTipTh: string;
}

export interface RoleplayTurn {
  id: string;
  speakerEn: string;
  speakerTh: string;
  phonetic: string;
  karaokeTh: string;
  toneTagTh: string;
  toneTagEn: string;
  visualCueTh: string;
  choices: RoleplayChoice[];
}

export interface RoleplayScenario {
  id: string;
  npcId: NpcId;
  cefrLevel: CefrLevel;
  sceneTitleTh: string;
  sceneTitleEn: string;
  settingTh: string;
  settingEn: string;
  rewardExp: number;
  rewardCoins: number;
  keyWords: string[];
  turns: RoleplayTurn[];
}
