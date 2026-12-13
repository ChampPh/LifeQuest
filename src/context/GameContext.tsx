import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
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
  RocketRunRecord,
  ScreenId,
  ShopItemDefinition,
  SoundRadarCue,
  SrsCardProgress,
  SrsGradeId,
  StartingLevel,
  StudyActivityEntry,
  UiLanguage,
  UiScaleId,
  VoiceRocketRunRecord,
  WorldAtmosphereSettings,
  ZombieRunRecord,
} from '../types/game';
import {
  DEFAULT_APPEARANCE,
  DEFAULT_ATMOSPHERE,
  DEFAULT_AUDIO_PREFERENCES,
  STARTER_UNLOCKED_ITEMS,
  STITCH_IMAGES,
} from '../data/assets';
import {
  DEFAULT_ACCESSIBILITY,
  DEFAULT_ROCKET_STATS,
  DEFAULT_VOICE_ROCKET_STATS,
  DEFAULT_ZOMBIE_STATS,
  STARTER_PROFILES,
} from '../data/curriculum';
import { triggerHaptic } from '../utils/haptics';
import { createInitialSrsCard, scheduleSrsReview } from '../utils/srsEngine';

const STORAGE_KEY = 'lifequest_english_world_v1';
const MAX_PROFILES = 5;

export type CloudSyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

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
  patchActiveAccessibility: (patch: Partial<AccessibilitySettings>) => void;
  radarCues: SoundRadarCue[];
  emitSoundRadar: (
    cue: Omit<SoundRadarCue, 'id' | 'createdAt'>,
    options?: { forceVisual?: boolean }
  ) => void;
  clearSoundRadar: () => void;
  updateUiScale: (uiScale: UiScaleId) => void;
  updateGraphicsQuality: (quality: GraphicsQualityId) => void;
  updateAudioPreferences: (patch: Partial<AudioPreferences>) => void;
  updateWorldAtmosphere: (patch: Partial<WorldAtmosphereSettings>) => void;
  completeQuest: (questId: string, rewardExp: number, rewardCoins: number, newWords: string[]) => void;
  completeRoleplay: (scenarioId: string, rewardExp: number, rewardCoins: number, keyWords: string[]) => void;
  discoverWorldProp: (propId: string, wordEn: string, rewardExp: number, rewardCoins: number) => boolean;
  setFlashcardMastery: (word: string, status: 'learning' | 'mastered') => void;
  reviewSrsWord: (word: string, grade: SrsGradeId) => SrsCardProgress;
  recordRocketRun: (
    run: Omit<RocketRunRecord, 'id' | 'playedAt'>,
    blastedWords: string[],
    rewardExp: number,
    rewardCoins: number
  ) => void;
  recordVoiceRocketRun: (
    run: Omit<VoiceRocketRunRecord, 'id' | 'playedAt'>,
    spokenWords: string[],
    rewardExp: number,
    rewardCoins: number
  ) => void;
  recordZombieRun: (
    run: Omit<ZombieRunRecord, 'id' | 'playedAt'>,
    defeatedWords: string[],
    rewardExp: number,
    rewardCoins: number
  ) => void;
  purchaseShopItem: (item: ShopItemDefinition) => { ok: boolean; message: string };
  uiLanguage: UiLanguage;
  setUiLanguage: (lang: UiLanguage) => void;
  presets: CharacterPreset[];
  savePreset: (name: string, appearance: CharacterAppearance) => void;
  exportSavesJson: () => string;
  importSavesJson: (jsonText: string) => { ok: boolean; message: string };
  exportSyncCode: () => string;
  importSyncCode: (code: string) => { ok: boolean; message: string };
  cloudUser: User | null;
  authReady: boolean;
  cloudSyncStatus: CloudSyncStatus;
  cloudSyncError: string | null;
  lastSyncedAt: string | null;
  signInWithGoogle: () => Promise<{ ok: boolean; message: string }>;
  signOutCloud: () => Promise<void>;
  pushSaveToCloud: () => Promise<{ ok: boolean; message: string }>;
  pullSaveFromCloud: () => Promise<{ ok: boolean; message: string }>;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  maxProfiles: number;
}

const GameContext = createContext<GameContextValue | null>(null);

function stripUndefinedDeep<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function scoreProfileProgress(p: PlayerProfile): number {
  return (
    p.level * 10000 +
    p.exp +
    p.learnedWords.length * 40 +
    p.completedQuests.length * 120 +
    p.completedRoleplays.length * 100 +
    (p.rocketStats?.totalBlasted || 0) * 25 +
    (p.voiceRocketStats?.totalSpokenWords || 0) * 30 +
    (p.zombieStats?.totalDefeated || 0) * 28 +
    (p.studyLog?.length || 0) * 10
  );
}

function mergeProfileLists(localList: PlayerProfile[], cloudList: PlayerProfile[]): PlayerProfile[] {
  const byId = new Map<string, PlayerProfile>();
  for (const cp of cloudList) {
    byId.set(cp.id, normalizeProfile(cp));
  }
  for (const lp of localList) {
    const normalizedLocal = normalizeProfile(lp);
    const existing = byId.get(normalizedLocal.id);
    if (!existing) {
      byId.set(normalizedLocal.id, normalizedLocal);
    } else if (scoreProfileProgress(normalizedLocal) > scoreProfileProgress(existing)) {
      byId.set(normalizedLocal.id, normalizedLocal);
    }
  }
  return Array.from(byId.values()).slice(0, MAX_PROFILES);
}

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
      ...DEFAULT_ACCESSIBILITY,
      ...(raw.accessibility || {}),
      colorVisionMode:
        raw.accessibility?.colorVisionMode === 'universal-cb' ||
        raw.accessibility?.colorVisionMode === 'deuteranopia' ||
        raw.accessibility?.colorVisionMode === 'tritanopia'
          ? raw.accessibility.colorVisionMode
          : 'standard',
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
    rocketStats: {
      ...DEFAULT_ROCKET_STATS,
      ...(raw.rocketStats && typeof raw.rocketStats === 'object' ? raw.rocketStats : {}),
      recentRuns: Array.isArray(raw.rocketStats?.recentRuns)
        ? raw.rocketStats!.recentRuns
        : [],
      weakWords: Array.isArray(raw.rocketStats?.weakWords)
        ? raw.rocketStats!.weakWords
        : [],
    },
    voiceRocketStats: {
      ...DEFAULT_VOICE_ROCKET_STATS,
      ...(raw.voiceRocketStats && typeof raw.voiceRocketStats === 'object'
        ? raw.voiceRocketStats
        : {}),
      stageStars:
        raw.voiceRocketStats?.stageStars && typeof raw.voiceRocketStats.stageStars === 'object'
          ? raw.voiceRocketStats.stageStars
          : {},
      recentRuns: Array.isArray(raw.voiceRocketStats?.recentRuns)
        ? raw.voiceRocketStats!.recentRuns
        : [],
      practiceWords: Array.isArray(raw.voiceRocketStats?.practiceWords)
        ? raw.voiceRocketStats!.practiceWords
        : [],
    },
    zombieStats: {
      ...DEFAULT_ZOMBIE_STATS,
      ...(raw.zombieStats && typeof raw.zombieStats === 'object' ? raw.zombieStats : {}),
      recentRuns: Array.isArray(raw.zombieStats?.recentRuns)
        ? raw.zombieStats!.recentRuns
        : [],
      weakWords: Array.isArray(raw.zombieStats?.weakWords)
        ? raw.zombieStats!.weakWords
        : [],
    },
    studyLog: Array.isArray(raw.studyLog) ? raw.studyLog : [],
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
  const [radarCues, setRadarCues] = useState<SoundRadarCue[]>([]);
  const radarTimersRef = useRef<number[]>([]);

  // Firebase Auth & Cloud Firestore Sync State
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>('idle');
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;
  const hydratedUidRef = useRef<string | null>(null);
  const hasCloudDocRef = useRef(false);
  const lastPushedDigestRef = useRef<string>('');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage full or unavailable
    }
  }, [state]);

  const formatCloudErrorText = useCallback((err: unknown, lang: UiLanguage): string => {
    const msg = err instanceof Error ? err.message : String(err);
    const isTh = lang === 'th';
    if (msg.includes('permission') || msg.includes('PERMISSION_DENIED')) {
      return isTh
        ? 'สิทธิ์ Firestore ยังไม่อนุญาต (Missing permissions) กรุณานำกฎใน firestore.rules ไปวางใน Firebase Console -> Firestore -> Rules'
        : 'Firestore permission denied. Please paste firestore.rules in Firebase Console -> Firestore -> Rules.';
    }
    if (msg.includes('auth/operation-not-allowed')) {
      return isTh
        ? 'ยังไม่ได้เปิดใช้ Google Sign-In ใน Firebase Console -> Authentication -> Sign-in method'
        : 'Enable Google Sign-In in Firebase Console -> Authentication -> Sign-in method.';
    }
    if (msg.includes('auth/unauthorized-domain')) {
      return isTh
        ? 'โดเมนนี้ยังไม่อยู่ในรายการอนุญาตของ Firebase Console -> Authentication -> Settings -> Authorized domains'
        : 'Add this domain to Firebase Console -> Authentication -> Settings -> Authorized domains.';
    }
    if (msg.includes('auth/popup-blocked')) {
      return isTh
        ? 'เบราว์เซอร์บล็อกหน้าต่างป๊อปอัป กรุณาอนุญาตป๊อปอัปเพื่อเข้าสู่ระบบ Google'
        : 'Popup blocked by browser. Please allow popups to sign in with Google.';
    }
    if (msg.includes('offline')) {
      return isTh
        ? 'ยังเชื่อมต่อ Firestore ของโปรเจกต์ lifequest-7e014 ไม่ได้ (หากยังไม่ได้สร้างฐานข้อมูล ให้ไปที่ Firebase Console -> Firestore Database -> กด Create database)'
        : 'Firestore is offline or not yet created in lifequest-7e014 (check Firebase Console -> Firestore Database -> Create database).';
    }
    return isTh ? `เชื่อมต่อคลาวด์ไม่สำเร็จ: ${msg}` : `Cloud sync error: ${msg}`;
  }, []);

  const writeCloudSave = useCallback(
    async (user: User, payloadState: PersistedState): Promise<{ ok: boolean; message: string }> => {
      const path = `users/${user.uid}`;
      const docRef = doc(db, 'users', user.uid);
      const cleanProfiles = stripUndefinedDeep(payloadState.profiles.slice(0, MAX_PROFILES));
      const cleanPresets = stripUndefinedDeep(payloadState.presets.slice(0, 5));
      const displayName = (user.displayName || user.email || 'Explorer').slice(0, 120);

      setCloudSyncStatus('syncing');
      setCloudSyncError(null);
      try {
        if (hasCloudDocRef.current) {
          await updateDoc(docRef, {
            displayName,
            activeProfileId: payloadState.activeProfileId,
            uiLanguage: payloadState.uiLanguage,
            profiles: cleanProfiles,
            presets: cleanPresets,
            schemaVersion: 2,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(docRef, {
            ownerId: user.uid,
            displayName,
            activeProfileId: payloadState.activeProfileId,
            uiLanguage: payloadState.uiLanguage,
            profiles: cleanProfiles,
            presets: cleanPresets,
            schemaVersion: 2,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          hasCloudDocRef.current = true;
        }
        lastPushedDigestRef.current = JSON.stringify({
          profiles: payloadState.profiles,
          activeProfileId: payloadState.activeProfileId,
          uiLanguage: payloadState.uiLanguage,
          presets: payloadState.presets,
        });
        setCloudSyncStatus('synced');
        setLastSyncedAt(new Date().toISOString());
        return {
          ok: true,
          message:
            payloadState.uiLanguage === 'th'
              ? 'บันทึกข้อมูลขึ้นคลาวด์ Firebase เรียบร้อย'
              : 'Saved progress to Firebase cloud!',
        };
      } catch (err) {
        try {
          handleFirestoreError(err, hasCloudDocRef.current ? OperationType.UPDATE : OperationType.CREATE, path);
        } catch (wrapped) {
          const msg = formatCloudErrorText(wrapped, payloadState.uiLanguage);
          setCloudSyncStatus('error');
          setCloudSyncError(msg);
          return { ok: false, message: msg };
        }
        return { ok: false, message: 'Cloud write failed.' };
      }
    },
    [formatCloudErrorText]
  );

  const hydrateFromCloud = useCallback(
    async (user: User, overwriteLocal: boolean): Promise<{ ok: boolean; message: string }> => {
      const path = `users/${user.uid}`;
      const docRef = doc(db, 'users', user.uid);
      setCloudSyncStatus('syncing');
      setCloudSyncError(null);
      try {
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          hasCloudDocRef.current = true;
          const data = snap.data() as {
            profiles?: Partial<PlayerProfile>[];
            activeProfileId?: string;
            uiLanguage?: UiLanguage;
            presets?: CharacterPreset[];
          };
          const cloudProfiles = Array.isArray(data.profiles)
            ? data.profiles.slice(0, MAX_PROFILES).map(normalizeProfile)
            : [];

          if (cloudProfiles.length > 0) {
            const currentLocal = stateRef.current;
            const finalProfiles = overwriteLocal
              ? cloudProfiles
              : mergeProfileLists(currentLocal.profiles, cloudProfiles);
            const finalActiveId = finalProfiles.some((p) => p.id === data.activeProfileId)
              ? (data.activeProfileId as string)
              : finalProfiles.some((p) => p.id === currentLocal.activeProfileId)
              ? currentLocal.activeProfileId
              : finalProfiles[0].id;
            const finalPresets =
              Array.isArray(data.presets) && data.presets.length > 0
                ? data.presets.slice(0, 5)
                : currentLocal.presets;
            const nextState: PersistedState = {
              profiles: finalProfiles,
              activeProfileId: finalActiveId,
              uiLanguage: data.uiLanguage === 'en' ? 'en' : currentLocal.uiLanguage,
              presets: finalPresets,
            };
            lastPushedDigestRef.current = JSON.stringify({
              profiles: nextState.profiles,
              activeProfileId: nextState.activeProfileId,
              uiLanguage: nextState.uiLanguage,
              presets: nextState.presets,
            });
            setState(nextState);
          }
          hydratedUidRef.current = user.uid;
          setCloudSyncStatus('synced');
          setLastSyncedAt(new Date().toISOString());
          return {
            ok: true,
            message:
              stateRef.current.uiLanguage === 'th'
                ? 'ซิงค์ข้อมูลจากคลาวด์ Firebase เรียบร้อย'
                : 'Synced progress from Firebase cloud!',
          };
        } else {
          hasCloudDocRef.current = false;
          hydratedUidRef.current = user.uid;
          return await writeCloudSave(user, stateRef.current);
        }
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.GET, path);
        } catch (wrapped) {
          const msg = formatCloudErrorText(wrapped, stateRef.current.uiLanguage);
          setCloudSyncStatus('error');
          setCloudSyncError(msg);
          return { ok: false, message: msg };
        }
        return { ok: false, message: 'Cloud read failed.' };
      }
    },
    [formatCloudErrorText, writeCloudSave]
  );

  // Subscribe to Firebase Authentication state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCloudUser(user);
      setAuthReady(true);
      if (user) {
        void hydrateFromCloud(user, false);
      } else {
        hydratedUidRef.current = null;
        hasCloudDocRef.current = false;
        lastPushedDigestRef.current = '';
        setCloudSyncStatus('idle');
        setCloudSyncError(null);
      }
    });
    return unsubscribe;
  }, [hydrateFromCloud]);

  // Debounced automatic Cloud Firestore persistence whenever state changes while signed in
  useEffect(() => {
    if (!authReady || !cloudUser || hydratedUidRef.current !== cloudUser.uid) return;
    const digest = JSON.stringify({
      profiles: state.profiles,
      activeProfileId: state.activeProfileId,
      uiLanguage: state.uiLanguage,
      presets: state.presets,
    });
    if (digest === lastPushedDigestRef.current) return;

    const timer = window.setTimeout(() => {
      void writeCloudSave(cloudUser, stateRef.current);
    }, 1600);
    return () => window.clearTimeout(timer);
  }, [authReady, cloudUser, state, writeCloudSave]);

  const activeProfile = useMemo(() => {
    return state.profiles.find((p) => p.id === state.activeProfileId) || state.profiles[0];
  }, [state.profiles, state.activeProfileId]);

  useEffect(() => {
    const root = document.documentElement;
    const a11y = activeProfile?.accessibility;
    root.classList.toggle('a11y-large-text', Boolean(a11y?.largeText));
    root.classList.toggle('a11y-reduced-motion', Boolean(a11y?.reducedMotion));
    root.classList.toggle('a11y-high-contrast', Boolean(a11y?.highContrast));
    root.classList.toggle('a11y-deaf-friendly', Boolean(a11y?.deafFriendlyMode));
    root.classList.remove('a11y-cb-universal', 'a11y-cb-deuteranopia', 'a11y-cb-tritanopia');
    if (a11y?.colorVisionMode === 'universal-cb') {
      root.classList.add('a11y-cb-universal');
    } else if (a11y?.colorVisionMode === 'deuteranopia') {
      root.classList.add('a11y-cb-deuteranopia');
    } else if (a11y?.colorVisionMode === 'tritanopia') {
      root.classList.add('a11y-cb-tritanopia');
    }
    root.classList.remove('ui-scale-compact', 'ui-scale-normal', 'ui-scale-large');
    root.classList.add(`ui-scale-${activeProfile?.uiScale || 'normal'}`);
    root.lang = state.uiLanguage;
  }, [
    activeProfile?.accessibility,
    activeProfile?.uiScale,
    state.uiLanguage,
  ]);

  useEffect(() => {
    return () => {
      radarTimersRef.current.forEach((id) => window.clearTimeout(id));
      radarTimersRef.current = [];
    };
  }, []);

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

  const patchActiveAccessibility = useCallback((patch: Partial<AccessibilitySettings>) => {
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => {
        if (p.id !== prev.activeProfileId) return p;
        const next: AccessibilitySettings = {
          ...p.accessibility,
          ...patch,
        };
        if (patch.deafFriendlyMode === true) {
          next.visualCaptions = true;
          next.visualSoundRadar = true;
        }
        return { ...p, accessibility: next };
      }),
    }));
  }, []);

  const clearSoundRadar = useCallback(() => {
    radarTimersRef.current.forEach((id) => window.clearTimeout(id));
    radarTimersRef.current = [];
    setRadarCues([]);
  }, []);

  const emitSoundRadar = useCallback(
    (cue: Omit<SoundRadarCue, 'id' | 'createdAt'>, options?: { forceVisual?: boolean }) => {
      const profile =
        stateRef.current.profiles.find((p) => p.id === stateRef.current.activeProfileId) ||
        stateRef.current.profiles[0];
      const a11y = profile?.accessibility;
      if (!a11y) return;

      if (a11y.hapticFeedback) {
        triggerHaptic(cue.category, true);
      }

      const showVisual = Boolean(
        options?.forceVisual || a11y.visualSoundRadar || a11y.deafFriendlyMode
      );
      if (!showVisual) return;

      const id = `radar-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const entry: SoundRadarCue = {
        ...cue,
        id,
        createdAt: Date.now(),
      };
      setRadarCues((prev) => [...prev.slice(-1), entry]);
      const t = window.setTimeout(() => {
        setRadarCues((prev) => prev.filter((item) => item.id !== id));
      }, 2400);
      radarTimersRef.current.push(t);
    },
    []
  );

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
        const logEntry: StudyActivityEntry = {
          id: `log-${Date.now()}`,
          timestamp: new Date().toISOString(),
          kind: 'quest',
          titleTh: `ผ่านภารกิจ ${questId}`,
          titleEn: `Completed ${questId}`,
          expEarned: earnedExp,
          coinsEarned: earnedCoins,
        };
        return {
          ...p,
          level: nextLevel,
          exp: nextExp,
          expToNext: nextCap,
          coins: p.coins + earnedCoins,
          completedQuests: nextCompleted,
          learnedWords: mergedWords,
          srsProgress: nextSrs,
          studyLog: [logEntry, ...(p.studyLog || [])].slice(0, 40),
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
        const logEntry: StudyActivityEntry = {
          id: `log-${Date.now()}`,
          timestamp: new Date().toISOString(),
          kind: 'roleplay',
          titleTh: `บทบาทสมมติ: ${scenarioId}`,
          titleEn: `Roleplay: ${scenarioId}`,
          expEarned: earnedExp,
          coinsEarned: earnedCoins,
        };
        return {
          ...p,
          level: nextLevel,
          exp: nextExp,
          expToNext: nextCap,
          coins: p.coins + earnedCoins,
          completedRoleplays: nextRoleplays,
          learnedWords: mergedWords,
          srsProgress: nextSrs,
          studyLog: [logEntry, ...(p.studyLog || [])].slice(0, 40),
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
        const logEntry: StudyActivityEntry = {
          id: `log-${Date.now()}`,
          timestamp: new Date().toISOString(),
          kind: 'prop',
          titleTh: `ค้นพบคำศัพท์ในเมือง: ${wordEn}`,
          titleEn: `Discovered prop: ${wordEn}`,
          expEarned: rewardExp,
          coinsEarned: rewardCoins,
        };
        return {
          ...p,
          level: nextLevel,
          exp: nextExp,
          expToNext: nextCap,
          coins: p.coins + rewardCoins,
          discoveredProps: [...p.discoveredProps, propId],
          learnedWords: mergedWords,
          studyLog: [logEntry, ...(p.studyLog || [])].slice(0, 40),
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
        const logEntry: StudyActivityEntry = {
          id: `log-${Date.now()}`,
          timestamp: new Date().toISOString(),
          kind: 'srs',
          titleTh: `ทบทวนคำศัพท์ SRS: ${word}`,
          titleEn: `SRS review: ${word}`,
          expEarned: rewardExp,
          coinsEarned: rewardCoins,
        };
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
          studyLog: [logEntry, ...(p.studyLog || [])].slice(0, 40),
          streakDays: streak.streakDays,
          lastStudyDate: streak.lastStudyDate,
          lastPlayedLabel: 'วันนี้',
        };
      }),
    }));
    return updated;
  };

  const recordRocketRun: GameContextValue['recordRocketRun'] = (
    run,
    blastedWords,
    rewardExp,
    rewardCoins
  ) => {
    const fullRun: RocketRunRecord = {
      ...run,
      id: `rocket-${Date.now()}`,
      playedAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => {
        if (p.id !== prev.activeProfileId) return p;
        const { nextLevel, nextExp, nextCap } = applyExpAndLevel(
          p.level,
          p.exp,
          p.expToNext,
          rewardExp
        );
        const streak = computeNextStreak(p.lastStudyDate, p.streakDays);
        const allNewWords = Array.from(new Set([...blastedWords, ...run.reviewWords]));
        const mergedWords = Array.from(new Set([...p.learnedWords, ...allNewWords]));
        const nextSrs = { ...p.srsProgress };
        const nextMastery = { ...p.flashcardMastery };
        for (const w of allNewWords) {
          if (!nextSrs[w]) nextSrs[w] = createInitialSrsCard(w);
        }
        for (const rw of run.reviewWords) {
          nextMastery[rw] = 'learning';
        }
        const prevStats = p.rocketStats || DEFAULT_ROCKET_STATS;
        const weakWordsMerged = Array.from(
          new Set([...run.reviewWords, ...prevStats.weakWords])
        ).slice(0, 30);
        const logEntry: StudyActivityEntry = {
          id: `log-${Date.now()}`,
          timestamp: fullRun.playedAt,
          kind: 'rocket',
          titleTh: `จรวดคำศัพท์: ยิง ${run.wordsBlasted} คำ (${run.wpm} WPM)`,
          titleEn: `Rocket Blaster: ${run.wordsBlasted} words (${run.wpm} WPM)`,
          expEarned: rewardExp,
          coinsEarned: rewardCoins,
        };
        return {
          ...p,
          level: nextLevel,
          exp: nextExp,
          expToNext: nextCap,
          coins: p.coins + rewardCoins,
          learnedWords: mergedWords,
          srsProgress: nextSrs,
          flashcardMastery: nextMastery,
          rocketStats: {
            highScore: Math.max(prevStats.highScore, run.score),
            bestWpm: Math.max(prevStats.bestWpm, run.wpm),
            bestAccuracy: Math.max(prevStats.bestAccuracy, run.accuracyPct),
            bestCombo: Math.max(prevStats.bestCombo, run.maxCombo),
            totalRuns: prevStats.totalRuns + 1,
            totalBlasted: prevStats.totalBlasted + run.wordsBlasted,
            recentRuns: [fullRun, ...prevStats.recentRuns].slice(0, 15),
            weakWords: weakWordsMerged,
          },
          studyLog: [logEntry, ...(p.studyLog || [])].slice(0, 40),
          streakDays: streak.streakDays,
          lastStudyDate: streak.lastStudyDate,
          lastPlayedLabel: 'วันนี้',
          summaryText: `ผ่านภารกิจ ${p.completedQuests.length} บท • คำศัพท์ ${mergedWords.length} คำ`,
        };
      }),
    }));
  };

  const recordVoiceRocketRun: GameContextValue['recordVoiceRocketRun'] = (
    run,
    spokenWords,
    rewardExp,
    rewardCoins
  ) => {
    const fullRun: VoiceRocketRunRecord = {
      ...run,
      id: `voice-rocket-${Date.now()}`,
      playedAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => {
        if (p.id !== prev.activeProfileId) return p;
        const { nextLevel, nextExp, nextCap } = applyExpAndLevel(
          p.level,
          p.exp,
          p.expToNext,
          rewardExp
        );
        const streak = computeNextStreak(p.lastStudyDate, p.streakDays);
        const allWords = Array.from(new Set([...spokenWords, ...run.reviewWords]));
        const mergedWords = Array.from(new Set([...p.learnedWords, ...allWords]));
        const nextSrs = { ...p.srsProgress };
        const nextMastery = { ...p.flashcardMastery };
        for (const w of allWords) {
          if (!nextSrs[w]) nextSrs[w] = createInitialSrsCard(w);
        }
        for (const rw of run.reviewWords) {
          nextMastery[rw] = 'learning';
        }
        const prevStats = p.voiceRocketStats || DEFAULT_VOICE_ROCKET_STATS;
        const stageKey = String(run.stageNumber);
        const nextStarsMap = {
          ...prevStats.stageStars,
          [stageKey]: Math.max(prevStats.stageStars?.[stageKey] || 0, run.starsEarned),
        };
        const nextUnlocked = run.cleared
          ? Math.max(prevStats.highestUnlockedStage, run.stageNumber + 1)
          : prevStats.highestUnlockedStage;
        const practiceMerged = Array.from(
          new Set([...run.reviewWords, ...prevStats.practiceWords])
        ).slice(0, 35);
        const logEntry: StudyActivityEntry = {
          id: `log-${Date.now()}`,
          timestamp: fullRun.playedAt,
          kind: 'voice-rocket',
          titleTh: `จรวดพลังเสียง ${run.stageTitleTh}: พูดผ่าน ${run.wordsSpoken}/${run.totalWords} คำ`,
          titleEn: `Voice Rocket Stage ${run.stageNumber}: ${run.wordsSpoken}/${run.totalWords} spoken`,
          expEarned: rewardExp,
          coinsEarned: rewardCoins,
        };
        return {
          ...p,
          level: nextLevel,
          exp: nextExp,
          expToNext: nextCap,
          coins: p.coins + rewardCoins,
          learnedWords: mergedWords,
          srsProgress: nextSrs,
          flashcardMastery: nextMastery,
          voiceRocketStats: {
            highestUnlockedStage: nextUnlocked,
            stageStars: nextStarsMap,
            highScore: Math.max(prevStats.highScore, run.score),
            bestAccuracy: Math.max(prevStats.bestAccuracy, run.accuracyPct),
            bestCombo: Math.max(prevStats.bestCombo, run.maxCombo),
            totalRuns: prevStats.totalRuns + 1,
            totalSpokenWords: prevStats.totalSpokenWords + run.wordsSpoken,
            recentRuns: [fullRun, ...prevStats.recentRuns].slice(0, 20),
            practiceWords: practiceMerged,
          },
          studyLog: [logEntry, ...(p.studyLog || [])].slice(0, 40),
          streakDays: streak.streakDays,
          lastStudyDate: streak.lastStudyDate,
          lastPlayedLabel: 'วันนี้',
          summaryText: `ผ่านภารกิจ ${p.completedQuests.length} บท • คำศัพท์ ${mergedWords.length} คำ`,
        };
      }),
    }));
  };

  const recordZombieRun: GameContextValue['recordZombieRun'] = (
    run,
    defeatedWords,
    rewardExp,
    rewardCoins
  ) => {
    const fullRun: ZombieRunRecord = {
      ...run,
      id: `zombie-${Date.now()}`,
      playedAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => {
        if (p.id !== prev.activeProfileId) return p;
        const { nextLevel, nextExp, nextCap } = applyExpAndLevel(
          p.level,
          p.exp,
          p.expToNext,
          rewardExp
        );
        const streak = computeNextStreak(p.lastStudyDate, p.streakDays);
        const allWords = Array.from(new Set([...defeatedWords, ...run.reviewWords]));
        const mergedWords = Array.from(new Set([...p.learnedWords, ...allWords]));
        const nextSrs = { ...p.srsProgress };
        const nextMastery = { ...p.flashcardMastery };
        for (const w of allWords) {
          if (!nextSrs[w]) nextSrs[w] = createInitialSrsCard(w);
        }
        for (const rw of run.reviewWords) {
          nextMastery[rw] = 'learning';
        }
        const prevStats = p.zombieStats || DEFAULT_ZOMBIE_STATS;
        const weakMerged = Array.from(
          new Set([...run.reviewWords, ...prevStats.weakWords])
        ).slice(0, 35);
        const logEntry: StudyActivityEntry = {
          id: `log-${Date.now()}`,
          timestamp: fullRun.playedAt,
          kind: 'zombie',
          titleTh: `ป้อมต้านซอมบี้ (${run.inputMode === 'voice' ? 'พูด' : 'พิมพ์'}): เวฟ ${run.waveReached} · กำจัด ${run.zombiesDefeated} ตัว`,
          titleEn: `Zombie Defense (${run.inputMode}): Wave ${run.waveReached} · ${run.zombiesDefeated} defeated`,
          expEarned: rewardExp,
          coinsEarned: rewardCoins,
        };
        return {
          ...p,
          level: nextLevel,
          exp: nextExp,
          expToNext: nextCap,
          coins: p.coins + rewardCoins,
          learnedWords: mergedWords,
          srsProgress: nextSrs,
          flashcardMastery: nextMastery,
          zombieStats: {
            highScore: Math.max(prevStats.highScore, run.score),
            bestWave: Math.max(prevStats.bestWave, run.waveReached),
            bestAccuracy: Math.max(prevStats.bestAccuracy, run.accuracyPct),
            bestCombo: Math.max(prevStats.bestCombo, run.maxCombo),
            totalRuns: prevStats.totalRuns + 1,
            totalDefeated: prevStats.totalDefeated + run.zombiesDefeated,
            recentRuns: [fullRun, ...prevStats.recentRuns].slice(0, 20),
            weakWords: weakMerged,
          },
          studyLog: [logEntry, ...(p.studyLog || [])].slice(0, 40),
          streakDays: streak.streakDays,
          lastStudyDate: streak.lastStudyDate,
          lastPlayedLabel: 'วันนี้',
          summaryText: `ผ่านภารกิจ ${p.completedQuests.length} บท • คำศัพท์ ${mergedWords.length} คำ`,
        };
      }),
    }));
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

  const exportSyncCode = () => {
    const json = exportSavesJson();
    try {
      const bytes = new TextEncoder().encode(json);
      let bin = '';
      bytes.forEach((b) => {
        bin += String.fromCharCode(b);
      });
      return `LQ2:${btoa(bin)}`;
    } catch {
      return json;
    }
  };

  const importSyncCode = (rawCode: string) => {
    const trimmed = rawCode.trim();
    if (!trimmed) {
      return {
        ok: false,
        message: state.uiLanguage === 'th' ? 'กรุณาวางโค้ดซิงค์ก่อนนำเข้า' : 'Please paste a sync code.',
      };
    }
    try {
      let jsonText = trimmed;
      if (trimmed.startsWith('LQ2:')) {
        const b64 = trimmed.slice(4);
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        jsonText = new TextDecoder().decode(bytes);
      }
      return importSavesJson(jsonText);
    } catch {
      return {
        ok: false,
        message:
          state.uiLanguage === 'th'
            ? 'โค้ดซิงค์ไม่ถูกต้องหรือคัดลอกมาไม่ครบ'
            : 'Invalid or incomplete sync code.',
      };
    }
  };

  const signInWithGoogle = async (): Promise<{ ok: boolean; message: string }> => {
    const isTh = stateRef.current.uiLanguage === 'th';
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const user = cred.user;
      const syncRes = await hydrateFromCloud(user, false);
      return {
        ok: true,
        message: syncRes.ok
          ? isTh
            ? `เข้าสู่ระบบด้วย ${user.displayName || user.email} และซิงค์ข้อมูลแล้ว`
            : `Signed in as ${user.displayName || user.email} and synced!`
          : syncRes.message,
      };
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return {
          ok: false,
          message: isTh ? 'ยกเลิกการเข้าสู่ระบบด้วย Google' : 'Google sign-in cancelled.',
        };
      }
      const msg = formatCloudErrorText(err, stateRef.current.uiLanguage);
      setCloudSyncError(msg);
      return { ok: false, message: msg };
    }
  };

  const signOutCloud = async () => {
    await signOut(auth);
    hydratedUidRef.current = null;
    hasCloudDocRef.current = false;
    lastPushedDigestRef.current = '';
    setCloudSyncStatus('idle');
    setCloudSyncError(null);
  };

  const pushSaveToCloud = async (): Promise<{ ok: boolean; message: string }> => {
    if (!cloudUser) {
      return {
        ok: false,
        message:
          stateRef.current.uiLanguage === 'th'
            ? 'กรุณาเข้าสู่ระบบด้วย Google ก่อนบันทึกขึ้นคลาวด์'
            : 'Please sign in with Google first.',
      };
    }
    return writeCloudSave(cloudUser, stateRef.current);
  };

  const pullSaveFromCloud = async (): Promise<{ ok: boolean; message: string }> => {
    if (!cloudUser) {
      return {
        ok: false,
        message:
          stateRef.current.uiLanguage === 'th'
            ? 'กรุณาเข้าสู่ระบบด้วย Google ก่อนโหลดข้อมูลจากคลาวด์'
            : 'Please sign in with Google first.',
      };
    }
    return hydrateFromCloud(cloudUser, true);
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
        patchActiveAccessibility,
        radarCues,
        emitSoundRadar,
        clearSoundRadar,
        updateUiScale,
        updateGraphicsQuality,
        updateAudioPreferences,
        updateWorldAtmosphere,
        completeQuest,
        completeRoleplay,
        discoverWorldProp,
        setFlashcardMastery,
        reviewSrsWord,
        recordRocketRun,
        recordVoiceRocketRun,
        recordZombieRun,
        purchaseShopItem,
        uiLanguage: state.uiLanguage,
        setUiLanguage,
        presets: state.presets,
        savePreset,
        exportSavesJson,
        importSavesJson,
        exportSyncCode,
        importSyncCode,
        cloudUser,
        authReady,
        cloudSyncStatus,
        cloudSyncError,
        lastSyncedAt,
        signInWithGoogle,
        signOutCloud,
        pushSaveToCloud,
        pullSaveFromCloud,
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
