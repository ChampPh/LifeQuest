import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type {
  AccessibilitySettings,
  AudioPreferences,
  CharacterAppearance,
  CharacterPreset,
  GenderIdentityId,
  GraphicsQualityId,
  LearningGoal,
  PlayerProfile,
  PronounId,
  ScreenId,
  ShopItemDefinition,
  SrsCardProgress,
  SrsGradeId,
  StartingLevel,
  UiLanguage,
  UiScaleId,
  WorldAtmosphereSettings,
} from '../types/game';
import {
  DEFAULT_APPEARANCE,
  DEFAULT_ATMOSPHERE,
  DEFAULT_AUDIO_PREFERENCES,
  STARTER_UNLOCKED_ITEMS,
  STITCH_IMAGES,
} from '../data/assets';
import { STARTER_PROFILES } from '../data/curriculum';
import { createInitialSrsCard, scheduleSrsReview } from '../utils/srsEngine';

const STORAGE_KEY = 'lifequest_english_world_v1';
const MAX_PROFILES = 5;

interface PersistedState {
  profiles: PlayerProfile[];
  activeProfileId: string;
  uiLanguage: UiLanguage;
  presets: CharacterPreset[];
}

interface GameContextValue {
  screen: ScreenId;
  navigate: (screen: ScreenId) => void;
  profiles: PlayerProfile[];
  activeProfile: PlayerProfile;
  editingProfileId: string | null;
  setEditingProfileId: (id: string | null) => void;
  selectProfile: (id: string) => void;
  createOrUpdateProfile: (data: {
    id?: string;
    nickname: string;
    characterName: string;
    genderIdentity?: GenderIdentityId;
    pronouns?: PronounId;
    appearance?: CharacterAppearance;
    goal: LearningGoal;
    startingLevel: StartingLevel;
    preferredLanguage: UiLanguage;
    accessibility: AccessibilitySettings;
  }) => PlayerProfile;
  deleteProfile: (id: string) => void;
  updateActiveAppearance: (appearance: CharacterAppearance) => void;
  equipAppearancePatch: (patch: Partial<CharacterAppearance>) => void;
  updateActiveAccessibility: (accessibility: AccessibilitySettings) => void;
  updateUiScale: (uiScale: UiScaleId) => void;
  updateGraphicsQuality: (quality: GraphicsQualityId) => void;
  updateAudioPreferences: (patch: Partial<AudioPreferences>) => void;
  updateWorldAtmosphere: (patch: Partial<WorldAtmosphereSettings>) => void;
  completeQuest: (questId: string, rewardExp: number, rewardCoins: number, newWords: string[]) => void;
  completeRoleplay: (scenarioId: string, rewardExp: number, rewardCoins: number, keyWords: string[]) => void;
  discoverWorldProp: (propId: string, wordEn: string, rewardExp: number, rewardCoins: number) => boolean;
  setFlashcardMastery: (word: string, status: 'learning' | 'mastered') => void;
  reviewSrsWord: (word: string, grade: SrsGradeId) => SrsCardProgress;
  purchaseShopItem: (item: ShopItemDefinition) => { ok: boolean; message: string };
  uiLanguage: UiLanguage;
  setUiLanguage: (lang: UiLanguage) => void;
  presets: CharacterPreset[];
  savePreset: (name: string, appearance: CharacterAppearance) => void;
  exportSavesJson: () => string;
  importSavesJson: (jsonText: string) => { ok: boolean; message: string };
  toastMessage: string | null;
  showToast: (msg: string) => void;
  maxProfiles: number;
}

const GameContext = createContext<GameContextValue | null>(null);

function applyExpAndLevel(
  currentLevel: number,
  currentExp: number,
  currentCap: number,
  addedExp: number
) {
  let nextExp = currentExp + addedExp;
  let nextLevel = currentLevel;
  let nextCap = currentCap;
  while (nextExp >= nextCap) {
    nextExp -= nextCap;
    nextLevel += 1;
    nextCap = Math.round(nextCap * 1.25);
  }
  return { nextLevel, nextExp, nextCap };
}

function normalizeProfile(raw: Partial<PlayerProfile>): PlayerProfile {
  const mergedUnlocked = Array.from(
    new Set([
      ...STARTER_UNLOCKED_ITEMS,
      ...(Array.isArray(raw.unlockedItems) ? raw.unlockedItems : []),
    ])
  );

  const genderIdentity: GenderIdentityId =
    raw.genderIdentity === 'male' || raw.genderIdentity === 'lgbtq'
      ? raw.genderIdentity
      : raw.appearance?.genderIdentity || 'female';
  const pronouns: PronounId =
    raw.pronouns ||
    raw.appearance?.pronouns ||
    (genderIdentity === 'male' ? 'he' : genderIdentity === 'lgbtq' ? 'they' : 'she');

  return {
    id: raw.id || `profile-${Date.now()}`,
    nickname: raw.nickname || 'Explorer',
    characterName: raw.characterName || 'LinguaHero',
    genderIdentity,
    pronouns,
    avatarUrl: raw.avatarUrl || STITCH_IMAGES.explorerFull,
    borderColor: raw.borderColor || 'border-sky-blue',
    level: typeof raw.level === 'number' ? raw.level : 1,
    exp: typeof raw.exp === 'number' ? raw.exp : 0,
    expToNext: typeof raw.expToNext === 'number' ? raw.expToNext : 200,
    coins: typeof raw.coins === 'number' ? raw.coins : 100,
    goal: raw.goal || 'general',
    startingLevel: raw.startingLevel || 'Pre-A1',
    preferredLanguage: raw.preferredLanguage === 'en' ? 'en' : 'th',
    uiScale:
      raw.uiScale === 'compact' || raw.uiScale === 'large' ? raw.uiScale : 'normal',
    graphicsQuality:
      raw.graphicsQuality === 'high' ||
      raw.graphicsQuality === 'medium' ||
      raw.graphicsQuality === 'low'
        ? raw.graphicsQuality
        : 'auto',
    accessibility: {
      visualCaptions: raw.accessibility?.visualCaptions ?? true,
      largeText: raw.accessibility?.largeText ?? false,
      reducedMotion: raw.accessibility?.reducedMotion ?? false,
      soundEnabled: raw.accessibility?.soundEnabled ?? true,
      deafFriendlyMode: raw.accessibility?.deafFriendlyMode ?? false,
    },
    appearance: {
      ...DEFAULT_APPEARANCE,
      genderIdentity,
      pronouns,
      ...(raw.appearance || {}),
    },
    completedQuests: Array.isArray(raw.completedQuests) ? raw.completedQuests : [],
    completedRoleplays: Array.isArray(raw.completedRoleplays) ? raw.completedRoleplays : [],
    learnedWords: Array.isArray(raw.learnedWords) ? raw.learnedWords : [],
    unlockedItems: mergedUnlocked,
    discoveredProps: Array.isArray(raw.discoveredProps) ? raw.discoveredProps : [],
    flashcardMastery:
      raw.flashcardMastery && typeof raw.flashcardMastery === 'object' ? raw.flashcardMastery : {},
    srsProgress:
      raw.srsProgress && typeof raw.srsProgress === 'object' ? raw.srsProgress : {},
    streakDays: typeof raw.streakDays === 'number' ? raw.streakDays : 1,
    lastStudyDate: typeof raw.lastStudyDate === 'string' ? raw.lastStudyDate : '',
    audioPreferences: {
      ...DEFAULT_AUDIO_PREFERENCES,
      ...(raw.audioPreferences || {}),
    },
    worldAtmosphere: {
      ...DEFAULT_ATMOSPHERE,
      ...(raw.worldAtmosphere || {}),
    },
    summaryText: raw.summaryText || 'พร้อมผจญภัยใน Lingua Town',
    lastPlayedLabel: raw.lastPlayedLabel || 'วันนี้',
  };
}

function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function computeNextStreak(lastDate: string, currentStreak: number): { streakDays: number; lastStudyDate: string } {
  const today = getTodayKey();
  if (lastDate === today) {
    return { streakDays: Math.max(1, currentStreak), lastStudyDate: today };
  }
  if (!lastDate) {
    return { streakDays: Math.max(1, currentStreak), lastStudyDate: today };
  }
  const prevMs = new Date(`${lastDate}T00:00:00`).getTime();
  const todayMs = new Date(`${today}T00:00:00`).getTime();
  const diffDays = Math.round((todayMs - prevMs) / (24 * 60 * 60 * 1000));
  if (diffDays === 1) {
    return { streakDays: currentStreak + 1, lastStudyDate: today };
  }
  return { streakDays: 1, lastStudyDate: today };
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (Array.isArray(parsed.profiles) && parsed.profiles.length > 0) {
        const normalizedProfiles = parsed.profiles.slice(0, MAX_PROFILES).map(normalizeProfile);
        const activeId = normalizedProfiles.some((p) => p.id === parsed.activeProfileId)
          ? (parsed.activeProfileId as string)
          : normalizedProfiles[0].id;
        return {
          profiles: normalizedProfiles,
          activeProfileId: activeId,
          uiLanguage: parsed.uiLanguage === 'en' ? 'en' : 'th',
          presets: Array.isArray(parsed.presets) ? parsed.presets : [],
        };
      }
    }
  } catch {
    // Ignore corrupt localStorage and fall back to starter profiles
  }
  return {
    profiles: STARTER_PROFILES,
    activeProfileId: STARTER_PROFILES[0].id,
    uiLanguage: 'th',
    presets: [],
  };
}

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedState>(() => loadInitialState());
  const [screen, setScreen] = useState<ScreenId>('create-profile');
  const [editingProfileId, setEditingProfileId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage full or unavailable
    }
  }, [state]);

  const activeProfile = useMemo(() => {
    return state.profiles.find((p) => p.id === state.activeProfileId) || state.profiles[0];
  }, [state.profiles, state.activeProfileId]);

  useEffect(() => {
    const root = document.documentElement;
    if (activeProfile?.accessibility.largeText) {
      root.classList.add('a11y-large-text');
    } else {
      root.classList.remove('a11y-large-text');
    }
    if (activeProfile?.accessibility.reducedMotion) {
      root.classList.add('a11y-reduced-motion');
    } else {
      root.classList.remove('a11y-reduced-motion');
    }
    root.classList.remove('ui-scale-compact', 'ui-scale-normal', 'ui-scale-large');
    root.classList.add(`ui-scale-${activeProfile?.uiScale || 'normal'}`);
    root.lang = state.uiLanguage;
  }, [
    activeProfile?.accessibility.largeText,
    activeProfile?.accessibility.reducedMotion,
    activeProfile?.uiScale,
    state.uiLanguage,
  ]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const navigate = (nextScreen: ScreenId) => {
    setScreen(nextScreen);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const selectProfile = (id: string) => {
    const found = state.profiles.find((p) => p.id === id);
    if (!found) return;
    setState((prev) => ({
      ...prev,
      activeProfileId: id,
      uiLanguage: found.preferredLanguage,
    }));
  };

  const createOrUpdateProfile: GameContextValue['createOrUpdateProfile'] = (data) => {
    const existing = data.id ? state.profiles.find((p) => p.id === data.id) : undefined;
    if (existing) {
      const nextGender = data.genderIdentity || existing.genderIdentity;
      const nextPronouns = data.pronouns || existing.pronouns;
      const updated: PlayerProfile = {
        ...existing,
        nickname: data.nickname.trim() || existing.nickname,
        characterName: data.characterName.trim() || existing.characterName,
        genderIdentity: nextGender,
        pronouns: nextPronouns,
        appearance: data.appearance
          ? { ...data.appearance, genderIdentity: nextGender, pronouns: nextPronouns }
          : { ...existing.appearance, genderIdentity: nextGender, pronouns: nextPronouns },
        goal: data.goal,
        startingLevel: data.startingLevel,
        preferredLanguage: data.preferredLanguage,
        accessibility: data.accessibility,
        lastPlayedLabel: 'วันนี้',
      };
      setState((prev) => ({
        ...prev,
        profiles: prev.profiles.map((p) => (p.id === updated.id ? updated : p)),
        activeProfileId: updated.id,
        uiLanguage: data.preferredLanguage,
      }));
      return updated;
    }

    const avatars = [
      STITCH_IMAGES.explorerFull,
      STITCH_IMAGES.avatarMint,
      STITCH_IMAGES.avatarTonkla,
      STITCH_IMAGES.avatarNamo,
    ];
    const borders = ['border-sky-blue', 'border-secondary-mint', 'border-accent-coral', 'border-story-purple'];
    const idx = state.profiles.length;
    const nextGender = data.genderIdentity || 'female';
    const nextPronouns = data.pronouns || 'she';
    const newProfile: PlayerProfile = normalizeProfile({
      id: `profile-${Date.now()}`,
      nickname: data.nickname.trim() || 'น้ำใส',
      characterName: data.characterName.trim() || 'NamsaiSky',
      genderIdentity: nextGender,
      pronouns: nextPronouns,
      avatarUrl: avatars[idx % avatars.length],
      borderColor: borders[idx % borders.length],
      level: 1,
      exp: 0,
      expToNext: 200,
      coins: 150,
      goal: data.goal,
      startingLevel: data.startingLevel,
      preferredLanguage: data.preferredLanguage,
      accessibility: data.accessibility,
      appearance: {
        ...(data.appearance || DEFAULT_APPEARANCE),
        genderIdentity: nextGender,
        pronouns: nextPronouns,
      },
      completedQuests: [],
      learnedWords: [],
      unlockedItems: [...STARTER_UNLOCKED_ITEMS],
      discoveredProps: [],
      flashcardMastery: {},
      audioPreferences: { ...DEFAULT_AUDIO_PREFERENCES },
      worldAtmosphere: { ...DEFAULT_ATMOSPHERE },
      summaryText: 'นักผจญภัยใหม่ • เพิ่งสร้างโปรไฟล์',
      lastPlayedLabel: 'วันนี้',
    });

    setState((prev) => ({
      ...prev,
      profiles: [...prev.profiles.slice(0, MAX_PROFILES - 1), newProfile],
      activeProfileId: newProfile.id,
      uiLanguage: data.preferredLanguage,
    }));
    return newProfile;
  };

  const deleteProfile = (id: string) => {
    setState((prev) => {
      if (prev.profiles.length <= 1) {
        return prev;
      }
      const remaining = prev.profiles.filter((p) => p.id !== id);
      const nextActive = prev.activeProfileId === id ? remaining[0].id : prev.activeProfileId;
      return {
        ...prev,
        profiles: remaining,
        activeProfileId: nextActive,
      };
    });
  };

  const updateActiveAppearance = (appearance: CharacterAppearance) => {
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.id === prev.activeProfileId ? { ...p, appearance } : p
      ),
    }));
  };

  const equipAppearancePatch = (patch: Partial<CharacterAppearance>) => {
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.id === prev.activeProfileId
          ? { ...p, appearance: { ...p.appearance, ...patch } }
          : p
      ),
    }));
  };

  const updateActiveAccessibility = (accessibility: AccessibilitySettings) => {
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.id === prev.activeProfileId ? { ...p, accessibility } : p
      ),
    }));
  };

  const updateUiScale = (uiScale: UiScaleId) => {
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.id === prev.activeProfileId ? { ...p, uiScale } : p
      ),
    }));
  };

  const updateGraphicsQuality = (graphicsQuality: GraphicsQualityId) => {
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.id === prev.activeProfileId ? { ...p, graphicsQuality } : p
      ),
    }));
  };

  const updateAudioPreferences = (patch: Partial<AudioPreferences>) => {
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.id === prev.activeProfileId
          ? { ...p, audioPreferences: { ...p.audioPreferences, ...patch } }
          : p
      ),
    }));
  };

  const updateWorldAtmosphere = (patch: Partial<WorldAtmosphereSettings>) => {
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.id === prev.activeProfileId
          ? { ...p, worldAtmosphere: { ...p.worldAtmosphere, ...patch } }
          : p
      ),
    }));
  };

  const completeQuest = (
    questId: string,
    rewardExp: number,
    rewardCoins: number,
    newWords: string[]
  ) => {
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => {
        if (p.id !== prev.activeProfileId) return p;
        const alreadyDone = p.completedQuests.includes(questId);
        const earnedExp = alreadyDone ? Math.round(rewardExp * 0.4) : rewardExp;
        const earnedCoins = alreadyDone ? Math.round(rewardCoins * 0.4) : rewardCoins;
        const { nextLevel, nextExp, nextCap } = applyExpAndLevel(
          p.level,
          p.exp,
          p.expToNext,
          earnedExp
        );
        const mergedWords = Array.from(new Set([...p.learnedWords, ...newWords]));
        const nextCompleted = alreadyDone ? p.completedQuests : [...p.completedQuests, questId];
        const nextSrs = { ...p.srsProgress };
        for (const w of newWords) {
          if (!nextSrs[w]) nextSrs[w] = createInitialSrsCard(w);
        }
        const streak = computeNextStreak(p.lastStudyDate, p.streakDays);
        return {
          ...p,
          level: nextLevel,
          exp: nextExp,
          expToNext: nextCap,
          coins: p.coins + earnedCoins,
          completedQuests: nextCompleted,
          learnedWords: mergedWords,
          srsProgress: nextSrs,
          streakDays: streak.streakDays,
          lastStudyDate: streak.lastStudyDate,
          lastPlayedLabel: 'วันนี้',
          summaryText: `ผ่านภารกิจ ${nextCompleted.length} บท • คำศัพท์ ${mergedWords.length} คำ`,
        };
      }),
    }));
  };

  const completeRoleplay = (
    scenarioId: string,
    rewardExp: number,
    rewardCoins: number,
    keyWords: string[]
  ) => {
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => {
        if (p.id !== prev.activeProfileId) return p;
        const alreadyDone = p.completedRoleplays.includes(scenarioId);
        const earnedExp = alreadyDone ? Math.round(rewardExp * 0.45) : rewardExp;
        const earnedCoins = alreadyDone ? Math.round(rewardCoins * 0.45) : rewardCoins;
        const { nextLevel, nextExp, nextCap } = applyExpAndLevel(
          p.level,
          p.exp,
          p.expToNext,
          earnedExp
        );
        const mergedWords = Array.from(new Set([...p.learnedWords, ...keyWords]));
        const nextRoleplays = alreadyDone
          ? p.completedRoleplays
          : [...p.completedRoleplays, scenarioId];
        const nextSrs = { ...p.srsProgress };
        for (const w of keyWords) {
          if (!nextSrs[w]) nextSrs[w] = createInitialSrsCard(w);
        }
        const streak = computeNextStreak(p.lastStudyDate, p.streakDays);
        return {
          ...p,
          level: nextLevel,
          exp: nextExp,
          expToNext: nextCap,
          coins: p.coins + earnedCoins,
          completedRoleplays: nextRoleplays,
          learnedWords: mergedWords,
          srsProgress: nextSrs,
          streakDays: streak.streakDays,
          lastStudyDate: streak.lastStudyDate,
          lastPlayedLabel: 'วันนี้',
        };
      }),
    }));
  };

  const discoverWorldProp = (
    propId: string,
    wordEn: string,
    rewardExp: number,
    rewardCoins: number
  ): boolean => {
    const isNewDiscovery = !activeProfile.discoveredProps.includes(propId);
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => {
        if (p.id !== prev.activeProfileId) return p;
        const firstTime = !p.discoveredProps.includes(propId);
        const mergedWords = Array.from(new Set([...p.learnedWords, wordEn]));
        if (!firstTime) {
          return {
            ...p,
            learnedWords: mergedWords,
          };
        }
        const { nextLevel, nextExp, nextCap } = applyExpAndLevel(
          p.level,
          p.exp,
          p.expToNext,
          rewardExp
        );
        return {
          ...p,
          level: nextLevel,
          exp: nextExp,
          expToNext: nextCap,
          coins: p.coins + rewardCoins,
          discoveredProps: [...p.discoveredProps, propId],
          learnedWords: mergedWords,
          lastPlayedLabel: 'วันนี้',
          summaryText: `ผ่านภารกิจ ${p.completedQuests.length} บท • คำศัพท์ ${mergedWords.length} คำ`,
        };
      }),
    }));
    return isNewDiscovery;
  };

  const setFlashcardMastery = (word: string, status: 'learning' | 'mastered') => {
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => {
        if (p.id !== prev.activeProfileId) return p;
        const prevStatus = p.flashcardMastery[word];
        const bonusCoins = status === 'mastered' && prevStatus !== 'mastered' ? 5 : 0;
        const bonusExp = status === 'mastered' && prevStatus !== 'mastered' ? 10 : 0;
        const { nextLevel, nextExp, nextCap } = applyExpAndLevel(
          p.level,
          p.exp,
          p.expToNext,
          bonusExp
        );
        const nextWords = Array.from(new Set([...p.learnedWords, word]));
        const nextSrs = { ...p.srsProgress };
        if (!nextSrs[word]) nextSrs[word] = createInitialSrsCard(word);
        return {
          ...p,
          level: nextLevel,
          exp: nextExp,
          expToNext: nextCap,
          coins: p.coins + bonusCoins,
          learnedWords: nextWords,
          srsProgress: nextSrs,
          flashcardMastery: {
            ...p.flashcardMastery,
            [word]: status,
          },
        };
      }),
    }));
  };

  const reviewSrsWord = (word: string, grade: SrsGradeId): SrsCardProgress => {
    const updated = scheduleSrsReview(activeProfile.srsProgress[word], word, grade);
    const rewardExp = grade === 'again' ? 3 : 8;
    const rewardCoins = grade === 'again' ? 1 : 5;
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => {
        if (p.id !== prev.activeProfileId) return p;
        const card = scheduleSrsReview(p.srsProgress[word], word, grade);
        const { nextLevel, nextExp, nextCap } = applyExpAndLevel(
          p.level,
          p.exp,
          p.expToNext,
          rewardExp
        );
        const streak = computeNextStreak(p.lastStudyDate, p.streakDays);
        const nextMasteryStatus: 'learning' | 'mastered' =
          card.intervalDays >= 3 ? 'mastered' : 'learning';
        return {
          ...p,
          level: nextLevel,
          exp: nextExp,
          expToNext: nextCap,
          coins: p.coins + rewardCoins,
          learnedWords: Array.from(new Set([...p.learnedWords, word])),
          srsProgress: {
            ...p.srsProgress,
            [word]: card,
          },
          flashcardMastery: {
            ...p.flashcardMastery,
            [word]: nextMasteryStatus,
          },
          streakDays: streak.streakDays,
          lastStudyDate: streak.lastStudyDate,
          lastPlayedLabel: 'วันนี้',
        };
      }),
    }));
    return updated;
  };

  const purchaseShopItem = (item: ShopItemDefinition): { ok: boolean; message: string } => {
    const isTh = state.uiLanguage === 'th';
    if (activeProfile.unlockedItems.includes(item.id)) {
      return {
        ok: true,
        message: isTh ? 'คุณเป็นเจ้าของไอเทมนี้แล้ว' : 'You already own this item.',
      };
    }
    if (activeProfile.coins < item.price) {
      return {
        ok: false,
        message: isTh
          ? `เหรียญยังไม่พอ (ต้องการอีก ${item.price - activeProfile.coins} Coins)`
          : `Not enough coins (need ${item.price - activeProfile.coins} more Coins).`,
      };
    }

    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => {
        if (p.id !== prev.activeProfileId) return p;
        const nextAppearance = { ...p.appearance };
        if (item.category === 'outfit') {
          nextAppearance.outfitStyle = item.itemKey as CharacterAppearance['outfitStyle'];
          if (item.accentColor) nextAppearance.outfitColor = item.accentColor;
        } else if (item.category === 'accessory') {
          nextAppearance.accessory = item.itemKey as CharacterAppearance['accessory'];
        } else if (item.category === 'pose') {
          nextAppearance.pose = item.itemKey as CharacterAppearance['pose'];
        }
        return {
          ...p,
          coins: p.coins - item.price,
          unlockedItems: [...p.unlockedItems, item.id],
          appearance: nextAppearance,
        };
      }),
    }));

    return {
      ok: true,
      message: isTh
        ? `ซื้อและสวมใส่ "${item.nameTh}" เรียบร้อย!`
        : `Purchased & equipped "${item.nameEn}"!`,
    };
  };

  const setUiLanguage = (lang: UiLanguage) => {
    setState((prev) => ({
      ...prev,
      uiLanguage: lang,
      profiles: prev.profiles.map((p) =>
        p.id === prev.activeProfileId ? { ...p, preferredLanguage: lang } : p
      ),
    }));
  };

  const savePreset = (name: string, appearance: CharacterAppearance) => {
    setState((prev) => ({
      ...prev,
      presets: [
        ...prev.presets.slice(-4),
        { id: `preset-${Date.now()}`, name, appearance },
      ],
    }));
  };

  const exportSavesJson = () => {
    return JSON.stringify(
      {
        app: 'LifeQuest English World',
        version: 2,
        exportedAt: new Date().toISOString(),
        profiles: state.profiles,
      },
      null,
      2
    );
  };

  const importSavesJson = (jsonText: string) => {
    try {
      const parsed = JSON.parse(jsonText) as { profiles?: Partial<PlayerProfile>[] };
      if (!Array.isArray(parsed.profiles) || parsed.profiles.length === 0) {
        return {
          ok: false,
          message:
            state.uiLanguage === 'th' ? 'ไม่พบข้อมูลโปรไฟล์ในไฟล์นี้' : 'No profiles found in save file.',
        };
      }
      const imported = parsed.profiles.slice(0, MAX_PROFILES).map(normalizeProfile);
      setState((prev) => ({
        ...prev,
        profiles: imported,
        activeProfileId: imported[0].id,
      }));
      return {
        ok: true,
        message:
          state.uiLanguage === 'th'
            ? `นำเข้าไฟล์เซฟเรียบร้อยแล้ว (${imported.length} โปรไฟล์)`
            : `Imported ${imported.length} profile(s) successfully.`,
      };
    } catch {
      return {
        ok: false,
        message:
          state.uiLanguage === 'th' ? 'รูปแบบไฟล์ JSON ไม่ถูกต้อง' : 'Invalid JSON save file format.',
      };
    }
  };

  return (
    <GameContext.Provider
      value={{
        screen,
        navigate,
        profiles: state.profiles,
        activeProfile,
        editingProfileId,
        setEditingProfileId,
        selectProfile,
        createOrUpdateProfile,
        deleteProfile,
        updateActiveAppearance,
        equipAppearancePatch,
        updateActiveAccessibility,
        updateUiScale,
        updateGraphicsQuality,
        updateAudioPreferences,
        updateWorldAtmosphere,
        completeQuest,
        completeRoleplay,
        discoverWorldProp,
        setFlashcardMastery,
        reviewSrsWord,
        purchaseShopItem,
        uiLanguage: state.uiLanguage,
        setUiLanguage,
        presets: state.presets,
        savePreset,
        exportSavesJson,
        importSavesJson,
        toastMessage,
        showToast,
        maxProfiles: MAX_PROFILES,
      }}
    >
      {children}
    </GameContext.Provider>
  );
}

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used inside GameProvider');
  return ctx;
}
