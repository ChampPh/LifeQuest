import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type {
  AccessibilitySettings,
  CharacterAppearance,
  CharacterPreset,
  LearningGoal,
  PlayerProfile,
  ScreenId,
  StartingLevel,
  UiLanguage,
} from '../types/game';
import { DEFAULT_APPEARANCE, STITCH_IMAGES } from '../data/assets';
import { STARTER_PROFILES } from '../data/curriculum';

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
    goal: LearningGoal;
    startingLevel: StartingLevel;
    preferredLanguage: UiLanguage;
    accessibility: AccessibilitySettings;
  }) => PlayerProfile;
  deleteProfile: (id: string) => void;
  updateActiveAppearance: (appearance: CharacterAppearance) => void;
  updateActiveAccessibility: (accessibility: AccessibilitySettings) => void;
  completeQuest: (questId: string, rewardExp: number, rewardCoins: number, newWords: string[]) => void;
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

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (Array.isArray(parsed.profiles) && parsed.profiles.length > 0) {
        const activeId =
          parsed.profiles.some((p) => p.id === parsed.activeProfileId)
            ? (parsed.activeProfileId as string)
            : parsed.profiles[0].id;
        return {
          profiles: parsed.profiles.slice(0, MAX_PROFILES),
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
  const [screen, setScreen] = useState<ScreenId>('splash');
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

  // Sync accessibility DOM modifiers cleanly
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
    root.lang = state.uiLanguage;
  }, [activeProfile?.accessibility.largeText, activeProfile?.accessibility.reducedMotion, state.uiLanguage]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3000);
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
      const updated: PlayerProfile = {
        ...existing,
        nickname: data.nickname.trim() || existing.nickname,
        characterName: data.characterName.trim() || existing.characterName,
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
    const newProfile: PlayerProfile = {
      id: `profile-${Date.now()}`,
      nickname: data.nickname.trim() || 'น้ำใส',
      characterName: data.characterName.trim() || 'NamsaiSky',
      avatarUrl: avatars[idx % avatars.length],
      borderColor: borders[idx % borders.length],
      level: 1,
      exp: 0,
      expToNext: 200,
      coins: 100,
      goal: data.goal,
      startingLevel: data.startingLevel,
      preferredLanguage: data.preferredLanguage,
      accessibility: data.accessibility,
      appearance: { ...DEFAULT_APPEARANCE },
      completedQuests: [],
      learnedWords: [],
      summaryText: 'นักผจญภัยใหม่ • เพิ่งสร้างโปรไฟล์',
      lastPlayedLabel: 'วันนี้',
    };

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
      const nextActive =
        prev.activeProfileId === id ? remaining[0].id : prev.activeProfileId;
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

  const updateActiveAccessibility = (accessibility: AccessibilitySettings) => {
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.id === prev.activeProfileId ? { ...p, accessibility } : p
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
        let nextExp = p.exp + earnedExp;
        let nextLevel = p.level;
        let nextCap = p.expToNext;
        while (nextExp >= nextCap) {
          nextExp -= nextCap;
          nextLevel += 1;
          nextCap = Math.round(nextCap * 1.25);
        }
        const mergedWords = Array.from(new Set([...p.learnedWords, ...newWords]));
        const nextCompleted = alreadyDone ? p.completedQuests : [...p.completedQuests, questId];
        return {
          ...p,
          level: nextLevel,
          exp: nextExp,
          expToNext: nextCap,
          coins: p.coins + earnedCoins,
          completedQuests: nextCompleted,
          learnedWords: mergedWords,
          lastPlayedLabel: 'วันนี้',
          summaryText: `ผ่านภารกิจ ${nextCompleted.length} บท • คำศัพท์ ${mergedWords.length} คำ`,
        };
      }),
    }));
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
        version: 1,
        exportedAt: new Date().toISOString(),
        profiles: state.profiles,
      },
      null,
      2
    );
  };

  const importSavesJson = (jsonText: string) => {
    try {
      const parsed = JSON.parse(jsonText) as { profiles?: PlayerProfile[] };
      if (!Array.isArray(parsed.profiles) || parsed.profiles.length === 0) {
        return {
          ok: false,
          message: state.uiLanguage === 'th' ? 'ไม่พบข้อมูลโปรไฟล์ในไฟล์นี้' : 'No profiles found in save file.',
        };
      }
      const imported = parsed.profiles.slice(0, MAX_PROFILES);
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
        message: state.uiLanguage === 'th' ? 'รูปแบบไฟล์ JSON ไม่ถูกต้อง' : 'Invalid JSON save file format.',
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
        updateActiveAccessibility,
        completeQuest,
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
