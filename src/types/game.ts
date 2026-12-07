export type ScreenId =
  | 'splash'
  | 'welcome'
  | 'profiles'
  | 'create-profile'
  | 'character-creator'
  | 'game-hud';

export type LearningGoal = 'vocabulary' | 'grammar' | 'conversation' | 'general';

export type StartingLevel = 'Pre-A1' | 'A1' | 'A2';

export type UiLanguage = 'th' | 'en';

export type HairStyleId = 'bob' | 'wavy' | 'twintails' | 'ponytail';
export type BodyTypeId = 'balanced' | 'athletic' | 'compact' | 'tall';
export type FaceExpressionId = 'smile' | 'cheerful' | 'curious' | 'cool';
export type OutfitStyleId = 'explorer' | 'academy' | 'casual' | 'adventurer';
export type ShoeStyleId = 'sneakers' | 'boots' | 'loafers' | 'sandals';
export type AccessoryId = 'none' | 'glasses' | 'backpack' | 'cap';
export type AvatarPoseId = 'idle' | 'wave' | 'cheer';

export interface CharacterAppearance {
  hairStyle: HairStyleId;
  hairColor: string;
  hairLength: number; // 0 - 100
  bodyType: BodyTypeId;
  height: number; // 80 - 120
  faceExpression: FaceExpressionId;
  skinTone: string;
  outfitStyle: OutfitStyleId;
  outfitColor: string;
  shoeStyle: ShoeStyleId;
  accessory: AccessoryId;
  pose: AvatarPoseId;
}

export interface AccessibilitySettings {
  visualCaptions: boolean;
  largeText: boolean;
  reducedMotion: boolean;
  soundEnabled: boolean;
}

export interface PlayerProfile {
  id: string;
  nickname: string;
  characterName: string;
  avatarUrl: string;
  borderColor: string;
  level: number;
  exp: number;
  expToNext: number;
  coins: number;
  goal: LearningGoal;
  startingLevel: StartingLevel;
  preferredLanguage: UiLanguage;
  accessibility: AccessibilitySettings;
  appearance: CharacterAppearance;
  completedQuests: string[];
  learnedWords: string[];
  summaryText: string;
  lastPlayedLabel: string;
}

export interface CharacterPreset {
  id: string;
  name: string;
  appearance: CharacterAppearance;
}

export type NpcId = 'emma' | 'leo' | 'maya';

export interface LessonQuestion {
  id: string;
  type: 'vocab' | 'grammar' | 'conversation';
  promptEn: string;
  promptTh: string;
  wordOrPhrase: string;
  phonetic?: string;
  options: {
    id: string;
    text: string;
    subtextTh: string;
    isCorrect: boolean;
  }[];
  explanationTh: string;
  explanationEn: string;
}

export interface QuestDefinition {
  id: string;
  chapter: number;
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
