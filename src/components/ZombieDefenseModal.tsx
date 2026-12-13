import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { QuickAccessibilityControl } from './QuickAccessibilityControl';
import { useGame } from '../context/GameContext';
import { ROCKET_CATEGORIES, ROCKET_VOCAB_BANK } from '../data/rocketVocab';
import {
  createZombieArenaEngine,
  type ProjectedZombiePoint,
  type ZombieArenaEngineApi,
  type ZombieVariant,
} from '../three/zombieArenaScene';
import type {
  RadarDirection,
  RocketCategoryId,
  RocketDifficultyId,
  RocketWordEntry,
  ZombieInputMode,
} from '../types/game';

function getZombieRadarDir(worldX: number): RadarDirection {
  if (worldX < -1.1) return 'left';
  if (worldX > 1.1) return 'right';
  return 'center';
}
import {
  playBarricadeDamage,
  playFreezeBurst,
  playPowerUpFanfare,
  playTypingTick,
  playWrongKeyBuzz,
  playZombieHitChime,
  playZombieZap,
  speakBlastedWord,
} from '../utils/arcadeAudio';
import { speakEasyEnglish, stopSpeaking } from '../utils/speechTools';
import {
  createMicLevelMonitor,
  evaluateSpokenMatch,
  isMicMeterSupported,
  isVoiceRecognitionSupported,
  startContinuousVoiceLoop,
  type ContinuousVoiceLoopController,
  type MicLevelController,
} from '../utils/voiceSpeechEngine';

interface ZombieDefenseModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ActiveZombie {
  id: string;
  word: string;
  th: string;
  karaokeTh: string;
  variant: ZombieVariant;
  worldX: number;
  worldZ: number;
  speed: number;
  walkPhase: number;
  hp: number;
  maxHp: number;
}

interface LastKillFlash {
  word: string;
  th: string;
  karaokeTh: string;
  variant: ZombieVariant;
}

interface ZombieSummaryState {
  waveReached: number;
  score: number;
  zombiesDefeated: number;
  accuracyPct: number;
  maxCombo: number;
  inputMode: ZombieInputMode;
  reviewWords: RocketWordEntry[];
  rewardExp: number;
  rewardCoins: number;
}

const MAX_BARRICADE_HP = 5;
const BARRICADE_Z = 2.15;
const SPAWN_Z = -18.5;
const LANE_X_OPTIONS = [-4.2, -2.5, -0.8, 0.9, 2.6, 4.3];
const FILLER_ALPHA = 'etaoinshrdlcumwfgypbvkjxqz';

const ZOMBIE_POWERUP_WORDS: {
  word: string;
  variant: 'freeze' | 'bomb' | 'heal';
  th: string;
  karaokeTh: string;
}[] = [
  { word: 'freeze', variant: 'freeze', th: 'แช่แข็งซอมบี้ 5 วิ', karaokeTh: 'ฟรีซ' },
  { word: 'thunder', variant: 'bomb', th: 'ระเบิดสายฟ้าล้างสนาม', karaokeTh: 'ธัน-เดอร์' },
  { word: 'heal', variant: 'heal', th: 'ซ่อมกำแพง +1 HP', karaokeTh: 'ฮีล' },
];

function getTurretTier(combo: number): 0 | 1 | 2 | 3 {
  if (combo >= 15) return 3;
  if (combo >= 8) return 2;
  if (combo >= 4) return 1;
  return 0;
}

export function ZombieDefenseModal({ isOpen, onClose }: ZombieDefenseModalProps) {
  const { activeProfile, recordZombieRun, uiLanguage, emitSoundRadar, patchActiveAccessibility } =
    useGame();
  const isTh = uiLanguage === 'th';
  const a11y = activeProfile.accessibility;
  const deafFriendly = a11y.deafFriendlyMode;
  const readerPacing = a11y.readerPacing;
  const highContrast = a11y.highContrast;

  const speechSupported = useMemo(() => isVoiceRecognitionSupported(), []);
  const meterSupported = useMemo(() => isMicMeterSupported(), []);

  // Setup Preferences
  const [phase, setPhase] = useState<'setup' | 'playing' | 'paused' | 'summary'>('setup');
  const [inputMode, setInputMode] = useState<ZombieInputMode>('type');
  const [category, setCategory] = useState<RocketCategoryId>('all');
  const [difficulty, setDifficulty] = useState<RocketDifficultyId>('easy');
  const [showThaiHint, setShowThaiHint] = useState(true);
  const [speakOnKill, setSpeakOnKill] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(activeProfile.accessibility.soundEnabled);
  const [showTouchKeys, setShowTouchKeys] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 900 : true
  );

  // Voice Mic State
  const [micActive, setMicActive] = useState(true);
  const [isListening, setIsListening] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const [heardText, setHeardText] = useState('');
  const [voiceFeedback, setVoiceFeedback] = useState<string | null>(null);
  const [voiceTapFallback, setVoiceTapFallback] = useState(false);

  // Active HUD Snapshot State
  const [wave, setWave] = useState(1);
  const [waveRemaining, setWaveRemaining] = useState(7);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [barricadeHp, setBarricadeHp] = useState(MAX_BARRICADE_HP);
  const [defeatedCount, setDefeatedCount] = useState(0);
  const [accuracyPct, setAccuracyPct] = useState(100);
  const [freezeTimer, setFreezeTimer] = useState(0);
  const [lockedId, setLockedId] = useState<string | null>(null);
  const [typedIdx, setTypedIdx] = useState(0);
  const [wrongFlash, setWrongFlash] = useState(false);
  const [hitFlash, setHitFlash] = useState(false);
  const [waveBanner, setWaveBanner] = useState<string | null>(null);
  const [lastKill, setLastKill] = useState<LastKillFlash | null>(null);
  const [hudZombies, setHudZombies] = useState<
    (ActiveZombie & { screenX: number; screenY: number; visible: boolean })[]
  >([]);
  const [summaryData, setSummaryData] = useState<ZombieSummaryState | null>(null);

  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ZombieArenaEngineApi | null>(null);
  const voiceLoopRef = useRef<ContinuousVoiceLoopController | null>(null);
  const micMeterRef = useRef<MicLevelController | null>(null);

  // Simulation Refs
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const inputModeRef = useRef(inputMode);
  inputModeRef.current = inputMode;
  const zombiesRef = useRef<ActiveZombie[]>([]);
  const lockedIdRef = useRef<string | null>(null);
  const typedIdxRef = useRef(0);
  const waveRef = useRef(1);
  const waveToSpawnRef = useRef(7);
  const bossSpawnedInWaveRef = useRef(false);
  const spawnCooldownRef = useRef(0.5);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const maxComboRef = useRef(0);
  const hpRef = useRef(MAX_BARRICADE_HP);
  const defeatedRef = useRef(0);
  const correctActionsRef = useRef(0);
  const totalActionsRef = useRef(0);
  const freezeTimerRef = useRef(0);
  const defeatedWordsRef = useRef<string[]>([]);
  const missedEntriesRef = useRef<RocketWordEntry[]>([]);
  const summarySavedRef = useRef(false);
  const seqRef = useRef(1);
  const bannerTimerRef = useRef(0);
  const echoTimerRef = useRef(0);

  const filteredPool = useMemo(() => {
    const base = ROCKET_VOCAB_BANK.filter((w) => {
      if (category !== 'all' && w.category !== category) return false;
      if (difficulty === 'easy') return w.difficulty === 'easy';
      if (difficulty === 'medium') return w.difficulty === 'easy' || w.difficulty === 'medium';
      return true;
    });
    return base.length >= 12 ? base : ROCKET_VOCAB_BANK;
  }, [category, difficulty]);

  // Reset to setup whenever modal opens/closes
  useEffect(() => {
    if (!isOpen) {
      setPhase('setup');
      zombiesRef.current = [];
      stopSpeaking();
      return;
    }
    setPhase('setup');
    setSoundEnabled(activeProfile.accessibility.soundEnabled);
    setMicError(null);
    setVoiceTapFallback(!speechSupported || activeProfile.accessibility.deafFriendlyMode);
  }, [
    isOpen,
    activeProfile.accessibility.soundEnabled,
    activeProfile.accessibility.deafFriendlyMode,
    speechSupported,
  ]);

  // Mount Three.js Zombie Arena Scene
  useEffect(() => {
    if (!isOpen || phase === 'setup') return;
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = createZombieArenaEngine(
      mount,
      activeProfile.graphicsQuality,
      activeProfile.accessibility.reducedMotion
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [
    isOpen,
    phase === 'setup',
    activeProfile.graphicsQuality,
    activeProfile.accessibility.reducedMotion,
  ]);

  useEffect(() => {
    engineRef.current?.setReducedMotion(activeProfile.accessibility.reducedMotion);
    engineRef.current?.setGraphicsQuality(activeProfile.graphicsQuality);
  }, [activeProfile.accessibility.reducedMotion, activeProfile.graphicsQuality]);

  const stopAudioAndMic = useCallback(() => {
    window.clearTimeout(echoTimerRef.current);
    stopSpeaking();
    if (voiceLoopRef.current) {
      voiceLoopRef.current.stop();
      voiceLoopRef.current = null;
    }
    if (micMeterRef.current) {
      micMeterRef.current.stop();
      micMeterRef.current = null;
    }
    setIsListening(false);
    setMicLevel(0);
  }, []);

  const showBanner = useCallback((msg: string) => {
    window.clearTimeout(bannerTimerRef.current);
    setWaveBanner(msg);
    bannerTimerRef.current = window.setTimeout(() => setWaveBanner(null), 2200);
  }, []);

  const finishDefenseRun = useCallback(() => {
    if (summarySavedRef.current) return;
    summarySavedRef.current = true;
    stopAudioAndMic();
    setPhase('summary');

    const acc =
      totalActionsRef.current > 0
        ? Math.min(100, Math.round((correctActionsRef.current / totalActionsRef.current) * 100))
        : 100;
    const defeated = defeatedRef.current;
    const reachedWave = waveRef.current;
    const rewardExp = Math.max(12, defeated * 5 + (reachedWave - 1) * 14);
    const rewardCoins = Math.max(10, defeated * 3 + (reachedWave - 1) * 10);

    const uniqueMissed: RocketWordEntry[] = [];
    const seen = new Set<string>();
    for (const item of missedEntriesRef.current) {
      const k = item.word.toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        uniqueMissed.push(item);
      }
    }

    recordZombieRun(
      {
        inputMode: inputModeRef.current,
        category,
        difficulty,
        waveReached: reachedWave,
        score: scoreRef.current,
        zombiesDefeated: defeated,
        accuracyPct: acc,
        maxCombo: maxComboRef.current,
        reviewWords: uniqueMissed.map((m) => m.word),
      },
      defeatedWordsRef.current,
      rewardExp,
      rewardCoins
    );

    setSummaryData({
      waveReached: reachedWave,
      score: scoreRef.current,
      zombiesDefeated: defeated,
      accuracyPct: acc,
      maxCombo: maxComboRef.current,
      inputMode: inputModeRef.current,
      reviewWords: uniqueMissed,
      rewardExp,
      rewardCoins,
    });
  }, [category, difficulty, recordZombieRun, stopAudioAndMic]);

  const pickFreshWord = useCallback(
    (preferSingleWord: boolean): RocketWordEntry => {
      const used = new Set(zombiesRef.current.map((z) => z.word.toLowerCase()));
      const candidates = filteredPool.filter((w) => {
        if (used.has(w.word.toLowerCase())) return false;
        if (preferSingleWord && w.word.includes(' ')) return false;
        return true;
      });
      const pool = candidates.length > 0 ? candidates : filteredPool;
      return pool[Math.floor(Math.random() * pool.length)];
    },
    [filteredPool]
  );

  const spawnNextZombie = useCallback(
    (forceBoss = false) => {
      const maxOnField = Math.min(7, 3 + Math.floor(waveRef.current * 0.75));
      if (zombiesRef.current.length >= maxOnField && !forceBoss) return;

      // Pick lane avoiding stacking too closely on X
      const usedLanes = zombiesRef.current
        .filter((z) => z.worldZ < -12)
        .map((z) => z.worldX);
      const openLanes = LANE_X_OPTIONS.filter(
        (lx) => !usedLanes.some((ux) => Math.abs(ux - lx) < 1.1)
      );
      const lanePool = openLanes.length > 0 ? openLanes : LANE_X_OPTIONS;
      const worldX = lanePool[Math.floor(Math.random() * lanePool.length)];

      const waveSpeedBonus = 1 + (waveRef.current - 1) * 0.12;
      const diffMult = difficulty === 'easy' ? 0.85 : difficulty === 'medium' ? 1.05 : 1.25;
      const voiceSlowFactor = inputModeRef.current === 'voice' ? 0.65 : 1.0;
      const paceSlowFactor = readerPacing ? 0.72 : 1.0;

      if (forceBoss) {
        const entry = pickFreshWord(false);
        const bossId = `z-boss-${seqRef.current++}`;
        zombiesRef.current.push({
          id: bossId,
          word: entry.word,
          th: entry.th,
          karaokeTh: entry.karaokeTh,
          variant: 'boss',
          worldX: 0,
          worldZ: SPAWN_Z - 1.2,
          speed: 0.95 * waveSpeedBonus * diffMult * voiceSlowFactor * paceSlowFactor,
          walkPhase: Math.random() * Math.PI * 2,
          hp: 2,
          maxHp: 2,
        });
        showBanner(isTh ? `บอสเวฟ ${waveRef.current} บุกมาแล้ว!` : `Wave ${waveRef.current} Boss Approaching!`);
        emitSoundRadar({
          category: 'boss',
          direction: 'center',
          labelTh: `บอสเวฟ ${waveRef.current}: ${entry.word}`,
          labelEn: `Wave ${waveRef.current} Boss: ${entry.word}`,
          subText: `${entry.karaokeTh} · ${entry.th}`,
        });
        return;
      }

      const roll = Math.random();
      const canSpawnPowerUp =
        zombiesRef.current.filter((z) => z.variant === 'freeze' || z.variant === 'bomb' || z.variant === 'heal').length === 0;

      if (canSpawnPowerUp && roll < 0.13) {
        const pu = ZOMBIE_POWERUP_WORDS[Math.floor(Math.random() * ZOMBIE_POWERUP_WORDS.length)];
        zombiesRef.current.push({
          id: `z-${seqRef.current++}`,
          word: pu.word,
          th: pu.th,
          karaokeTh: pu.karaokeTh,
          variant: pu.variant,
          worldX,
          worldZ: SPAWN_Z,
          speed: 1.35 * waveSpeedBonus * diffMult * voiceSlowFactor * paceSlowFactor,
          walkPhase: Math.random() * Math.PI * 2,
          hp: 1,
          maxHp: 1,
        });
        return;
      }

      const isRunner = roll > 0.74 && waveRef.current >= 2;
      const entry = pickFreshWord(inputModeRef.current === 'type');
      zombiesRef.current.push({
        id: `z-${seqRef.current++}`,
        word: entry.word,
        th: entry.th,
        karaokeTh: entry.karaokeTh,
        variant: isRunner ? 'runner' : 'normal',
        worldX,
        worldZ: SPAWN_Z,
        speed: (isRunner ? 1.82 : 1.28) * waveSpeedBonus * diffMult * voiceSlowFactor * paceSlowFactor,
        walkPhase: Math.random() * Math.PI * 2,
        hp: 1,
        maxHp: 1,
      });
    },
    [difficulty, emitSoundRadar, isTh, pickFreshWord, readerPacing, showBanner]
  );

  const damageOrDefeatZombie = useCallback(
    (target: ActiveZombie) => {
      const boltColor =
        target.variant === 'freeze'
          ? '#38BDF8'
          : target.variant === 'bomb'
          ? '#F59E0B'
          : target.variant === 'heal'
          ? '#10B981'
          : target.variant === 'boss'
          ? '#C084FC'
          : '#34D399';

      // Clear lock
      if (lockedIdRef.current === target.id) {
        lockedIdRef.current = null;
        typedIdxRef.current = 0;
        setLockedId(null);
        setTypedIdx(0);
      }

      const nextCombo = comboRef.current + 1;
      comboRef.current = nextCombo;
      if (nextCombo > maxComboRef.current) maxComboRef.current = nextCombo;
      engineRef.current?.setTurretTier(getTurretTier(nextCombo));

      // Boss with 2 HP loses 1 HP and switches to a new word before dying
      const radarDir = getZombieRadarDir(target.worldX);
      if (target.hp > 1) {
        target.hp -= 1;
        const nextEntry = pickFreshWord(false);
        const defeatedFirstWord = target.word;
        defeatedWordsRef.current.push(defeatedFirstWord);
        target.word = nextEntry.word;
        target.th = nextEntry.th;
        target.karaokeTh = nextEntry.karaokeTh;
        target.worldZ = Math.max(SPAWN_Z, target.worldZ - 2.8); // Knockback!
        scoreRef.current += 120;
        engineRef.current?.triggerZombieShot(target.worldX, target.worldZ, boltColor, false);
        playZombieZap(soundEnabled, nextCombo);
        emitSoundRadar({
          category: 'boss',
          direction: radarDir,
          labelTh: `โจมตีบอสโดนแล้ว! คำถัดไป: ${nextEntry.word}`,
          labelEn: `Boss Hit! Next word: ${nextEntry.word}`,
          subText: nextEntry.karaokeTh ? `"${nextEntry.karaokeTh}" · ${nextEntry.th}` : nextEntry.th,
        });
        setLastKill({
          word: defeatedFirstWord,
          th: isTh ? 'โจมตีบอสโดนแล้ว! พูด/พิมพ์อีกคำเพื่อโค่นบอส' : 'Boss Hit! One more word!',
          karaokeTh: nextEntry.karaokeTh,
          variant: 'boss',
        });
        return;
      }

      // Remove zombie from arena
      zombiesRef.current = zombiesRef.current.filter((z) => z.id !== target.id);
      defeatedRef.current += 1;
      engineRef.current?.triggerZombieShot(target.worldX, target.worldZ, boltColor, true);

      const isPower =
        target.variant === 'freeze' || target.variant === 'bomb' || target.variant === 'heal';
      if (!isPower) {
        defeatedWordsRef.current.push(target.word);
      }

      // Power-up effects
      if (target.variant === 'freeze') {
        freezeTimerRef.current = 5.5;
        engineRef.current?.setFrozenMode(true);
        engineRef.current?.triggerFreezeBurstEffect();
        playFreezeBurst(soundEnabled);
        showBanner(isTh ? 'แช่แข็งซอมบี้ทั้งสนาม 5 วินาที!' : 'Zombies Frozen for 5s!');
      } else if (target.variant === 'bomb') {
        playPowerUpFanfare(soundEnabled);
        const swept = [...zombiesRef.current];
        zombiesRef.current = [];
        for (const sz of swept) {
          defeatedRef.current += 1;
          scoreRef.current += 75;
          defeatedWordsRef.current.push(sz.word);
          engineRef.current?.triggerZombieShot(sz.worldX, sz.worldZ, '#F59E0B', true);
        }
        showBanner(isTh ? 'สายฟ้าล้างฝูงซอมบี้!' : 'Thunder Nuke Cleared Horde!');
      } else if (target.variant === 'heal') {
        playPowerUpFanfare(soundEnabled);
        hpRef.current = Math.min(MAX_BARRICADE_HP, hpRef.current + 1);
        showBanner(isTh ? 'ซ่อมกำแพงป้อม +1 HP!' : 'Barricade Repaired +1 HP!');
      } else if (target.variant === 'boss') {
        playZombieHitChime(soundEnabled, true);
        hpRef.current = Math.min(MAX_BARRICADE_HP, hpRef.current + 1);
      } else {
        playZombieZap(soundEnabled, nextCombo);
        playZombieHitChime(soundEnabled, false);
      }

      emitSoundRadar({
        category: isPower ? 'powerup' : target.variant === 'boss' ? 'boss' : 'hit',
        direction: radarDir,
        labelTh: isPower
          ? target.th
          : target.variant === 'boss'
          ? `โค่นบอส "${target.word}" สำเร็จ!`
          : `กำจัด "${target.word}"`,
        labelEn: isPower
          ? target.th
          : target.variant === 'boss'
          ? `Boss "${target.word}" Defeated!`
          : `Defeated "${target.word}"`,
        subText: target.karaokeTh ? `"${target.karaokeTh}" · ${target.th}` : target.th,
      });

      const basePts = target.variant === 'boss' ? 350 : isPower ? 160 : 90 + target.word.length * 8;
      const mult = 1 + Math.min(2.0, nextCombo * 0.12);
      scoreRef.current += Math.round(basePts * mult);

      setLastKill({
        word: target.word,
        th: target.th,
        karaokeTh: target.karaokeTh,
        variant: target.variant,
      });

      if (speakOnKill && soundEnabled && !isPower) {
        if (inputModeRef.current === 'voice') {
          voiceLoopRef.current?.pauseTemporarily(1150);
        }
        echoTimerRef.current = window.setTimeout(() => {
          speakBlastedWord(target.word, activeProfile.audioPreferences.accent, true);
        }, 90);
      }

      // Check Wave Completion -> Advance Wave!
      if (waveToSpawnRef.current <= 0 && zombiesRef.current.length === 0) {
        const nextWave = waveRef.current + 1;
        waveRef.current = nextWave;
        waveToSpawnRef.current = 6 + nextWave * 2;
        bossSpawnedInWaveRef.current = false;
        spawnCooldownRef.current = 1.1;
        showBanner(isTh ? `เวฟที่ ${nextWave} เริ่มขึ้นแล้ว!` : `Wave ${nextWave} Incoming!`);
      }
    },
    [
      activeProfile.audioPreferences.accent,
      emitSoundRadar,
      isTh,
      pickFreshWord,
      showBanner,
      soundEnabled,
      speakOnKill,
    ]
  );

  // Typing Mode Character Handler
  const handleCharInput = useCallback(
    (rawChar: string) => {
      if (phaseRef.current !== 'playing' || inputModeRef.current !== 'type') return;
      const ch = rawChar.toLowerCase();
      if (!/^[a-z]$/.test(ch)) return;

      totalActionsRef.current += 1;

      let locked = zombiesRef.current.find((z) => z.id === lockedIdRef.current) || null;
      if (!locked) {
        const candidates = zombiesRef.current
          .filter((z) => z.word[0]?.toLowerCase() === ch)
          .sort((a, b) => b.worldZ - a.worldZ); // Closest to barricade first
        if (candidates.length === 0) {
          comboRef.current = 0;
          engineRef.current?.setTurretTier(0);
          playWrongKeyBuzz(soundEnabled);
          setWrongFlash(true);
          window.setTimeout(() => setWrongFlash(false), 200);
          return;
        }
        locked = candidates[0];
        lockedIdRef.current = locked.id;
        typedIdxRef.current = 0;
      }

      let cursor = typedIdxRef.current;
      const targetLower = locked.word.toLowerCase();
      while (cursor < targetLower.length && targetLower[cursor] === ' ') {
        cursor += 1;
      }

      if (targetLower[cursor] !== ch) {
        comboRef.current = 0;
        engineRef.current?.setTurretTier(0);
        playWrongKeyBuzz(soundEnabled);
        setWrongFlash(true);
        window.setTimeout(() => setWrongFlash(false), 200);
        return;
      }

      correctActionsRef.current += 1;
      cursor += 1;
      while (cursor < targetLower.length && targetLower[cursor] === ' ') {
        cursor += 1;
      }
      typedIdxRef.current = cursor;

      if (cursor >= targetLower.length) {
        damageOrDefeatZombie(locked);
      } else {
        playTypingTick(soundEnabled);
        setLockedId(locked.id);
        setTypedIdx(cursor);
      }
    },
    [damageOrDefeatZombie, soundEnabled]
  );

  // Physical Keyboard Listener in Typing Mode
  useEffect(() => {
    if (!isOpen || phase !== 'playing') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') {
        setPhase('paused');
        return;
      }
      if (inputModeRef.current !== 'type') return;
      if (e.key === 'Backspace') {
        e.preventDefault();
        if (lockedIdRef.current) {
          if (typedIdxRef.current <= 1) {
            lockedIdRef.current = null;
            typedIdxRef.current = 0;
            setLockedId(null);
            setTypedIdx(0);
          } else {
            typedIdxRef.current -= 1;
            setTypedIdx(typedIdxRef.current);
          }
        }
        return;
      }
      if (e.key.length === 1 && /^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        handleCharInput(e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, phase, handleCharInput]);

  // Voice Recognition & Mic Level Loop when in Voice Mode
  useEffect(() => {
    if (!isOpen || phase !== 'playing' || inputMode !== 'voice') {
      stopAudioAndMic();
      return;
    }

    let cancelled = false;

    if (meterSupported && micActive) {
      createMicLevelMonitor(
        (lvl) => {
          if (!cancelled) setMicLevel(lvl);
        },
        () => {}
      ).then((ctrl) => {
        if (cancelled) ctrl.stop();
        else micMeterRef.current = ctrl;
      });
    }

    if (speechSupported && micActive) {
      const loop = startContinuousVoiceLoop({
        accent: activeProfile.audioPreferences.accent,
        onListeningChange: (listening) => {
          if (!cancelled) setIsListening(listening);
        },
        onError: (code) => {
          if (cancelled) return;
          if (code === 'not-allowed' || code === 'service-not-allowed' || code === 'audio-capture') {
            setMicActive(false);
            setVoiceTapFallback(true);
            setMicError(
              isTh
                ? 'ไมโครโฟนถูกปิดกั้น — ใช้ปุ่มแตะคำด้านล่างเพื่อยิงซอมบี้แทนได้ทันที'
                : 'Mic blocked — Tap-to-Shoot choices enabled below.'
            );
          }
        },
        onTranscript: (alternatives, isFinal) => {
          if (cancelled || phaseRef.current !== 'playing' || inputModeRef.current !== 'voice') return;
          setHeardText(alternatives[0] || '');

          // Check locked zombie first, otherwise any active zombie on screen
          const sorted = [...zombiesRef.current].sort((a, b) => {
            if (a.id === lockedIdRef.current) return -1;
            if (b.id === lockedIdRef.current) return 1;
            return b.worldZ - a.worldZ;
          });
          if (sorted.length === 0) return;

          let hitTarget: ActiveZombie | null = null;
          for (const z of sorted) {
            const evalRes = evaluateSpokenMatch(alternatives, z.word);
            if (evalRes.matched) {
              hitTarget = z;
              break;
            }
          }

          if (hitTarget) {
            totalActionsRef.current += 1;
            correctActionsRef.current += 1;
            setVoiceFeedback(null);
            damageOrDefeatZombie(hitTarget);
          } else if (isFinal) {
            totalActionsRef.current += 1;
            const focus = sorted[0];
            const evalFocus = evaluateSpokenMatch(alternatives, focus.word);
            if (evalFocus.nearMiss) {
              setVoiceFeedback(
                isTh
                  ? `ใกล้เคียง (${evalFocus.confidencePct}%) ลองพูด "${focus.word}" ชัดๆ อีกที!`
                  : `Close (${evalFocus.confidencePct}%)! Say "${focus.word}" again.`
              );
            } else {
              setVoiceFeedback(
                isTh
                  ? `ได้ยินเป็น "${alternatives[0]}" · ลองพูด "${focus.word}"`
                  : `Heard "${alternatives[0]}" · Say "${focus.word}"`
              );
            }
          }
        },
      });
      voiceLoopRef.current = loop;
    }

    return () => {
      cancelled = true;
      stopAudioAndMic();
    };
  }, [
    isOpen,
    phase,
    inputMode,
    micActive,
    speechSupported,
    meterSupported,
    activeProfile.audioPreferences.accent,
    damageOrDefeatZombie,
    stopAudioAndMic,
    isTh,
  ]);

  // Main 50ms Simulation Tick (Spawning, Marching, Barricade Hits, 3D Projection)
  useEffect(() => {
    if (!isOpen || phase !== 'playing') return;

    let lastTs = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;

      if (freezeTimerRef.current > 0) {
        freezeTimerRef.current = Math.max(0, freezeTimerRef.current - dt);
        if (freezeTimerRef.current <= 0) {
          engineRef.current?.setFrozenMode(false);
        }
      }

      // Spawn rhythmically for current wave
      if (waveToSpawnRef.current > 0) {
        spawnCooldownRef.current -= dt;
        if (spawnCooldownRef.current <= 0) {
          const isFinalInWave = waveToSpawnRef.current === 1 && !bossSpawnedInWaveRef.current;
          if (isFinalInWave) {
            bossSpawnedInWaveRef.current = true;
            waveToSpawnRef.current -= 1;
            spawnNextZombie(true);
            spawnCooldownRef.current = 2.6;
          } else {
            waveToSpawnRef.current -= 1;
            spawnNextZombie(false);
            spawnCooldownRef.current =
              inputModeRef.current === 'voice'
                ? Math.max(1.9, 3.2 - waveRef.current * 0.14)
                : Math.max(1.15, 2.2 - waveRef.current * 0.12);
          }
        }
      }

      const frozenNow = freezeTimerRef.current > 0;
      const moveScale = frozenNow ? 0.15 : 1.0;
      const survivors: ActiveZombie[] = [];

      for (const z of zombiesRef.current) {
        z.worldZ += z.speed * moveScale * dt;
        z.walkPhase += z.speed * (frozenNow ? 0.6 : 4.2) * dt;

        if (z.worldZ >= BARRICADE_Z) {
          // Zombie reached the barricade!
          if (lockedIdRef.current === z.id) {
            lockedIdRef.current = null;
            typedIdxRef.current = 0;
            setLockedId(null);
            setTypedIdx(0);
          }
          comboRef.current = 0;
          engineRef.current?.setTurretTier(0);
          engineRef.current?.triggerBarricadeHit();
          playBarricadeDamage(soundEnabled);
          setHitFlash(true);
          window.setTimeout(() => setHitFlash(false), 320);

          emitSoundRadar({
            category: 'danger',
            direction: getZombieRadarDir(z.worldX),
            labelTh:
              z.variant === 'boss' ? 'บอสบุกชนกำแพงป้อม! -2 HP' : 'ซอมบี้ชนกำแพงป้อม! -1 HP',
            labelEn:
              z.variant === 'boss' ? 'Boss breached barricade! -2 HP' : 'Zombie hit barricade! -1 HP',
            subText: `${z.word} · ${z.th}`,
          });

          const isPower = z.variant === 'freeze' || z.variant === 'bomb' || z.variant === 'heal';
          if (!isPower) {
            const vocabEntry = filteredPool.find(
              (v) => v.word.toLowerCase() === z.word.toLowerCase()
            );
            missedEntriesRef.current.push(
              vocabEntry || {
                word: z.word,
                category: 'daily',
                difficulty,
                cefrLevel: 'A1',
                th: z.th,
                karaokeTh: z.karaokeTh,
              }
            );
            hpRef.current = Math.max(0, hpRef.current - (z.variant === 'boss' ? 2 : 1));
            if (hpRef.current <= 0) {
              setBarricadeHp(0);
              finishDefenseRun();
              return;
            }
          }
        } else {
          survivors.push(z);
        }
      }
      zombiesRef.current = survivors;

      // In Voice mode, automatically lock onto the closest zombie if none is locked
      if (inputModeRef.current === 'voice' && zombiesRef.current.length > 0) {
        const curLocked = zombiesRef.current.find((z) => z.id === lockedIdRef.current);
        if (!curLocked) {
          const closest = [...zombiesRef.current].sort((a, b) => b.worldZ - a.worldZ)[0];
          lockedIdRef.current = closest.id;
          setLockedId(closest.id);
        }
      }

      // Check wave completion if the final zombie hit the barricade instead of being killed
      if (waveToSpawnRef.current <= 0 && zombiesRef.current.length === 0) {
        const nextWave = waveRef.current + 1;
        waveRef.current = nextWave;
        waveToSpawnRef.current = 6 + nextWave * 2;
        bossSpawnedInWaveRef.current = false;
        spawnCooldownRef.current = 1.0;
        showBanner(isTh ? `เวฟที่ ${nextWave} เริ่มขึ้นแล้ว!` : `Wave ${nextWave} Incoming!`);
      }

      const projected: ProjectedZombiePoint[] =
        engineRef.current?.syncZombies(
          zombiesRef.current.map((z) => ({
            id: z.id,
            worldX: z.worldX,
            worldZ: z.worldZ,
            variant: z.variant,
            isLocked: lockedIdRef.current === z.id,
            isDanger: z.worldZ > -3.2,
            isFrozen: frozenNow,
            walkPhase: z.walkPhase,
            hpRatio: z.hp / z.maxHp,
          }))
        ) || [];

      const projMap = new Map(projected.map((p) => [p.id, p]));
      setHudZombies(
        zombiesRef.current.map((z) => {
          const pt = projMap.get(z.id);
          return {
            ...z,
            screenX: pt?.screenX ?? 400,
            screenY: pt?.screenY ?? 220,
            visible: pt?.visible ?? true,
          };
        })
      );

      setWave(waveRef.current);
      setWaveRemaining(waveToSpawnRef.current + zombiesRef.current.length);
      setScore(scoreRef.current);
      setCombo(comboRef.current);
      setMaxCombo(maxComboRef.current);
      setBarricadeHp(hpRef.current);
      setDefeatedCount(defeatedRef.current);
      setFreezeTimer(freezeTimerRef.current);
      setAccuracyPct(
        totalActionsRef.current > 0
          ? Math.min(100, Math.round((correctActionsRef.current / totalActionsRef.current) * 100))
          : 100
      );
    }, 50);

    return () => window.clearInterval(timer);
  }, [
    isOpen,
    phase,
    difficulty,
    filteredPool,
    isTh,
    soundEnabled,
    emitSoundRadar,
    spawnNextZombie,
    finishDefenseRun,
    showBanner,
  ]);

  const startDefenseGame = useCallback(() => {
    stopAudioAndMic();
    zombiesRef.current = [];
    lockedIdRef.current = null;
    typedIdxRef.current = 0;
    waveRef.current = 1;
    waveToSpawnRef.current = 7;
    bossSpawnedInWaveRef.current = false;
    spawnCooldownRef.current = 0.25;
    scoreRef.current = 0;
    comboRef.current = 0;
    maxComboRef.current = 0;
    hpRef.current = MAX_BARRICADE_HP;
    defeatedRef.current = 0;
    correctActionsRef.current = 0;
    totalActionsRef.current = 0;
    freezeTimerRef.current = 0;
    defeatedWordsRef.current = [];
    missedEntriesRef.current = [];
    summarySavedRef.current = false;

    setLockedId(null);
    setTypedIdx(0);
    setWave(1);
    setWaveRemaining(7);
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setBarricadeHp(MAX_BARRICADE_HP);
    setDefeatedCount(0);
    setAccuracyPct(100);
    setFreezeTimer(0);
    setLastKill(null);
    setHeardText('');
    setVoiceFeedback(null);
    setMicError(null);
    setMicActive(speechSupported);
    setVoiceTapFallback(!speechSupported || deafFriendly);
    setSummaryData(null);
    setPhase('playing');
    showBanner(isTh ? 'เวฟที่ 1: ป้องกันป้อม Lingua!' : 'Wave 1: Defend the Outpost!');
  }, [deafFriendly, isTh, showBanner, speechSupported, stopAudioAndMic]);

  // Smart Touch Keys for Typing Mode on Mobile
  const smartTouchKeys = useMemo(() => {
    const needed = new Set<string>();
    const locked = hudZombies.find((z) => z.id === lockedId);
    if (locked) {
      const lower = locked.word.toLowerCase();
      let idx = typedIdx;
      while (idx < lower.length && lower[idx] === ' ') idx += 1;
      for (let k = idx; k < Math.min(lower.length, idx + 4); k++) {
        if (/^[a-z]$/.test(lower[k])) needed.add(lower[k]);
      }
    } else {
      for (const z of hudZombies) {
        const first = z.word[0]?.toLowerCase();
        if (first && /^[a-z]$/.test(first)) needed.add(first);
      }
    }
    const seed = (locked?.word || hudZombies[0]?.word || 'zombie')
      .split('')
      .reduce((acc, c) => acc + c.charCodeAt(0), 0);
    let offset = seed % FILLER_ALPHA.length;
    while (needed.size < 8) {
      needed.add(FILLER_ALPHA[offset % FILLER_ALPHA.length]);
      offset += 3;
    }
    return Array.from(needed).sort();
  }, [hudZombies, lockedId, typedIdx]);

  // Focused zombie & 3-option tap fallback for Voice Mode
  const lockedZombie = useMemo(
    () => hudZombies.find((z) => z.id === lockedId) || hudZombies[0] || null,
    [hudZombies, lockedId]
  );

  const voiceTapChoices = useMemo(() => {
    if (!lockedZombie) return [];
    const pool = ROCKET_VOCAB_BANK.filter(
      (w) => w.word.toLowerCase() !== lockedZombie.word.toLowerCase()
    );
    const seed = lockedZombie.word.length * 13 + lockedZombie.word.charCodeAt(0);
    const decoys = [pool[seed % pool.length], pool[(seed + 41) % pool.length]];
    return [
      { word: lockedZombie.word, th: lockedZombie.th, isCorrect: true },
      { word: decoys[0].word, th: decoys[0].th, isCorrect: false },
      { word: decoys[1].word, th: decoys[1].th, isCorrect: false },
    ].sort((a, b) => a.word.localeCompare(b.word));
  }, [lockedZombie]);

  const handleHearLockedWord = useCallback(() => {
    const target = zombiesRef.current.find((z) => z.id === lockedIdRef.current) || zombiesRef.current[0];
    if (!target) return;
    if (inputModeRef.current === 'voice') {
      voiceLoopRef.current?.pauseTemporarily(1350);
    }
    speakEasyEnglish(target.word, activeProfile.audioPreferences, {
      forceSlowRate: 0.85,
      silentVisualOnly: !soundEnabled,
    });
  }, [activeProfile.audioPreferences, soundEnabled]);

  if (!isOpen) return null;

  const zStats = activeProfile.zombieStats;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0D1322] text-slate-100 flex flex-col overflow-hidden select-none"
      role="dialog"
      aria-modal="true"
      aria-label={isTh ? 'ป้อมปราการต้านซอมบี้คำศัพท์' : 'Zombie Word Defense'}
    >
      {/* SETUP SCREEN */}
      {phase === 'setup' && (
        <div className="relative flex-1 overflow-y-auto bg-gradient-to-b from-[#0D1322] via-[#131C31] to-[#0A101D] px-4 py-5 sm:px-8">
          <div className="mx-auto max-w-4xl flex flex-col gap-5 pb-10">
            {/* Top Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-lime-400/25 bg-slate-900/95 px-4 py-3.5 shadow-xl">
              <div className="flex items-center gap-3">
                <div className="flex size-12 items-center justify-center rounded-xl bg-gradient-to-br from-lime-400 to-emerald-600 text-slate-950 shadow-lg shadow-lime-500/20">
                  <span className="material-symbols-outlined text-2xl">security</span>
                </div>
                <div>
                  <h2 className="text-lg font-extrabold tracking-tight text-white sm:text-xl">
                    {isTh ? 'ป้อมปราการต้านซอมบี้คำศัพท์' : 'Zombie Word Defense'}
                  </h2>
                  <p className="text-xs font-medium text-lime-300 sm:text-sm">
                    {isTh
                      ? 'เลือกได้ทั้ง "พิมพ์กำจัดซอมบี้" หรือ "พูดออกเสียงยิงซอมบี้" · มีบอสทุกเวฟ + 510+ คำ'
                      : 'Choose Typing Defense or Voice Shooter · Wave Bosses & 510+ Words'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <QuickAccessibilityControl compact darkSurface />
                <button
                  type="button"
                  onClick={onClose}
                  className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-bold text-slate-200 transition hover:bg-slate-700 cursor-pointer whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-lg">close</span>
                  <span>{isTh ? 'กลับเข้าเมือง' : 'Exit'}</span>
                </button>
              </div>
            </div>

            {/* Career Stats Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-3">
                <span className="text-xs text-slate-400 block">{isTh ? 'เวฟสูงสุด' : 'Best Wave'}</span>
                <strong className="text-xl font-black text-lime-400 tabular-nums">
                  Wave {zStats?.bestWave || 0}
                </strong>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-3">
                <span className="text-xs text-slate-400 block">{isTh ? 'คะแนนสูงสุด' : 'High Score'}</span>
                <strong className="text-xl font-black text-amber-300 tabular-nums">
                  {(zStats?.highScore || 0).toLocaleString()}
                </strong>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-3">
                <span className="text-xs text-slate-400 block">{isTh ? 'กำจัดซอมบี้สะสม' : 'Total Defeated'}</span>
                <strong className="text-xl font-black text-emerald-300 tabular-nums">
                  {zStats?.totalDefeated || 0}
                </strong>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-3">
                <span className="text-xs text-slate-400 block">{isTh ? 'คอมโบสูงสุด' : 'Best Combo'}</span>
                <strong className="text-xl font-black text-cyan-300 tabular-nums">
                  x{zStats?.bestCombo || 0}
                </strong>
              </div>
            </div>

            {/* Control Mode Picker: Typing vs Voice */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 flex flex-col gap-3">
              <h3 className="text-sm font-bold text-slate-200">
                {isTh ? '1. เลือกวิธีโจมตีซอมบี้' : '1. Choose Attack Mode'}
              </h3>
              <div className="grid sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setInputMode('type')}
                  className={`p-3.5 rounded-2xl border text-left transition cursor-pointer flex items-start gap-3 ${
                    inputMode === 'type'
                      ? 'border-lime-400 bg-lime-950/45 shadow-md'
                      : 'border-slate-700/80 bg-slate-800/50 hover:bg-slate-800'
                  }`}
                >
                  <div className="w-10 h-10 rounded-xl bg-lime-500/20 text-lime-300 flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-2xl">keyboard</span>
                  </div>
                  <div>
                    <strong className="block text-sm font-extrabold text-white">
                      {isTh ? 'พิมพ์คำศัพท์ / แตะแป้นตัวอักษร' : 'Typing & Touch Keys'}
                    </strong>
                    <span className="text-xs text-slate-300">
                      {isTh
                        ? 'พิมพ์ตัวอักษรตามคำบนหัวซอมบี้ มีปุ่มกดอัจฉริยะให้บนมือถือ'
                        : 'Type letters above zombies or use smart mobile touch keys'}
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setInputMode('voice')}
                  className={`p-3.5 rounded-2xl border text-left transition cursor-pointer flex items-start gap-3 ${
                    inputMode === 'voice'
                      ? 'border-emerald-400 bg-emerald-950/45 shadow-md'
                      : 'border-slate-700/80 bg-slate-800/50 hover:bg-slate-800'
                  }`}
                >
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-2xl">mic</span>
                  </div>
                  <div>
                    <strong className="block text-sm font-extrabold text-white">
                      {isTh ? 'พูดออกเสียงผ่านไมค์กำจัดซอมบี้' : 'Voice Shooter (Speak Words)'}
                    </strong>
                    <span className="text-xs text-slate-300">
                      {isTh
                        ? 'เปิดไมค์พูดคำภาษาอังกฤษให้ถูก เพื่อยิงป้อมกำจัดซอมบี้ทันที!'
                        : 'Speak the English word aloud to fire crossbow bolts!'}
                    </span>
                  </div>
                </button>
              </div>
            </div>

            {/* Vocabulary Category & Difficulty */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 flex flex-col gap-4">
              <div>
                <h3 className="text-sm font-bold text-slate-200 mb-2">
                  {isTh ? '2. เลือกหมวดคำศัพท์และระดับความยาก' : '2. Vocabulary & Difficulty'}
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {ROCKET_CATEGORIES.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCategory(c.id)}
                      className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer transition ${
                        category === c.id
                          ? 'border-lime-400 bg-lime-500/20 text-lime-200'
                          : 'border-slate-700/80 bg-slate-800/50 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <span className="material-symbols-outlined text-base shrink-0">{c.icon}</span>
                      <span className="truncate">{isTh ? c.labelTh : c.labelEn}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
                <div className="flex items-center gap-2">
                  {([
                    { id: 'easy' as const, th: 'ง่าย (Pre-A1)', en: 'Easy' },
                    { id: 'medium' as const, th: 'กลาง (A1-A2)', en: 'Medium' },
                    { id: 'hard' as const, th: 'ท้าทาย (A2-B1)', en: 'Hard' },
                  ]).map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setDifficulty(d.id)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer border ${
                        difficulty === d.id
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-slate-700 bg-slate-800/60 text-slate-300'
                      }`}
                    >
                      {isTh ? d.th : d.en}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowThaiHint((v) => !v)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                      showThaiHint
                        ? 'border-cyan-400/60 bg-cyan-950/60 text-cyan-200'
                        : 'border-slate-700 bg-slate-800 text-slate-400'
                    }`}
                  >
                    {isTh ? 'แปลไทย + คาราโอเกะ' : 'Thai Hints'}: {showThaiHint ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSoundEnabled((v) => !v)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                      soundEnabled
                        ? 'border-emerald-400/60 bg-emerald-950/60 text-emerald-200'
                        : 'border-slate-700 bg-slate-800 text-slate-400'
                    }`}
                  >
                    {isTh ? 'เสียงเอฟเฟกต์' : 'SFX'}: {soundEnabled ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSpeakOnKill((v) => !v)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                      speakOnKill
                        ? 'border-purple-400/60 bg-purple-950/60 text-purple-200'
                        : 'border-slate-700 bg-slate-800 text-slate-400'
                    }`}
                  >
                    {isTh ? 'อ่านออกเสียงเมื่อโดน' : 'Speak on Hit'}: {speakOnKill ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={() => patchActiveAccessibility({ readerPacing: !readerPacing })}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                      readerPacing
                        ? 'border-lime-400/70 bg-lime-950/60 text-lime-200'
                        : 'border-slate-700 bg-slate-800 text-slate-400'
                    }`}
                  >
                    {readerPacing ? '✓ ' : ''}
                    {isTh ? 'ซอมบี้เดินช้า 0.72x (Reader Pace)' : 'Reader Pace 0.72x'}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={startDefenseGame}
              className="w-full min-h-[54px] rounded-2xl bg-gradient-to-r from-lime-400 via-emerald-400 to-cyan-400 text-slate-950 font-black text-base sm:text-lg shadow-xl shadow-emerald-500/20 hover:brightness-105 active:scale-[0.99] transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <span className="material-symbols-outlined text-2xl">shield</span>
              <span>
                {inputMode === 'voice'
                  ? isTh
                    ? 'เริ่มเกมต้านซอมบี้ด้วยเสียงพูด!'
                    : 'Start Voice Zombie Defense!'
                  : isTh
                  ? 'เริ่มเกมต้านซอมบี้คำศัพท์!'
                  : 'Start Zombie Word Defense!'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* ACTIVE 3D ARENA & SUMMARY */}
      {phase !== 'setup' && (
        <div className="relative flex-1 flex flex-col overflow-hidden">
          {/* 3D Three.js Arena Mount */}
          <div ref={canvasMountRef} className="absolute inset-0 z-0" />

          {/* Hit Red Flash */}
          {hitFlash && phase === 'playing' && (
            <div className="pointer-events-none absolute inset-0 z-10 ring-8 ring-inset ring-red-500/80 bg-red-900/20" />
          )}

          {/* Freeze Frost Border */}
          {freezeTimer > 0 && phase === 'playing' && (
            <div className="pointer-events-none absolute inset-0 z-10 ring-4 ring-inset ring-sky-400/60" />
          )}

          {/* Top Compact Arena HUD */}
          <header className="relative z-20 px-3 sm:px-5 pt-2.5 pb-2 flex flex-wrap items-center justify-between gap-2 bg-slate-950/85 border-b border-slate-800">
            <div className="flex items-center gap-2.5">
              <span className="material-symbols-outlined text-lime-400 text-2xl">security</span>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-sm sm:text-base font-black text-white">
                    {isTh ? `เวฟ ${wave}` : `Wave ${wave}`}
                  </h1>
                  <span className="text-xs font-semibold text-lime-300 tabular-nums">
                    ({waveRemaining} {isTh ? 'ตัว' : 'left'})
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-slate-300 tabular-nums">
                  <span>{score.toLocaleString()} pts</span>
                  <span>·</span>
                  <span>x{combo} combo</span>
                  <span>·</span>
                  <span>{accuracyPct}%</span>
                </div>
              </div>
            </div>

            {/* Barricade HP + Mode Switch + Pause */}
            <div className="flex items-center gap-2 sm:gap-3">
              {/* Barricade Shields */}
              <div className="flex items-center gap-0.5 px-2 py-1 rounded-xl bg-slate-900 border border-slate-700">
                {Array.from({ length: MAX_BARRICADE_HP }).map((_, i) => (
                  <span
                    key={i}
                    className={`material-symbols-outlined text-[18px] ${
                      i < barricadeHp ? 'text-emerald-400' : 'text-slate-700'
                    }`}
                  >
                    shield
                  </span>
                ))}
              </div>

              {/* Hot-Switch Typing <-> Voice */}
              <button
                type="button"
                onClick={() => {
                  const next = inputMode === 'type' ? 'voice' : 'type';
                  lockedIdRef.current = null;
                  typedIdxRef.current = 0;
                  setLockedId(null);
                  setTypedIdx(0);
                  setInputMode(next);
                  setMicActive(next === 'voice' && speechSupported);
                  setVoiceTapFallback(next === 'voice' && (!speechSupported || deafFriendly));
                }}
                className={`min-h-9 px-2.5 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  inputMode === 'voice'
                    ? 'border-emerald-400 bg-emerald-950/80 text-emerald-200'
                    : 'border-lime-400 bg-lime-950/80 text-lime-200'
                }`}
              >
                <span className="material-symbols-outlined text-base">
                  {inputMode === 'voice' ? 'mic' : 'keyboard'}
                </span>
                <span className="hidden sm:inline">
                  {inputMode === 'voice' ? (isTh ? 'โหมดพูด' : 'Voice') : isTh ? 'โหมดพิมพ์' : 'Type'}
                </span>
              </button>

              <QuickAccessibilityControl compact darkSurface />

              <button
                type="button"
                onClick={() => setPhase(phase === 'paused' ? 'playing' : 'paused')}
                aria-label={isTh ? 'หยุดชั่วคราว' : 'Pause'}
                className="w-9 h-9 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-white cursor-pointer"
              >
                <span className="material-symbols-outlined text-lg">
                  {phase === 'paused' ? 'play_arrow' : 'pause'}
                </span>
              </button>
            </div>
          </header>

          {/* 3D Projected Floating Word Cards Above Zombies */}
          {phase === 'playing' && (
            <div className="relative flex-1 overflow-hidden pointer-events-none z-10">
              {waveBanner && (
                <div className="absolute top-3 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-2xl bg-slate-950/90 border border-amber-400/70 text-amber-200 text-xs sm:text-sm font-black shadow-xl whitespace-nowrap">
                  {waveBanner}
                </div>
              )}

              {hudZombies.map((z) => {
                if (!z.visible) return null;
                const isLocked = z.id === lockedId;
                const isDanger = z.worldZ > -3.2;
                const typedPart = isLocked && inputMode === 'type' ? z.word.slice(0, typedIdx) : '';
                const restPart = isLocked && inputMode === 'type' ? z.word.slice(typedIdx) : z.word;
                const isPower =
                  z.variant === 'freeze' || z.variant === 'bomb' || z.variant === 'heal';
                const variantBadge =
                  z.variant === 'boss'
                    ? `♛ BOSS (${z.hp}/${z.maxHp} HP)`
                    : z.variant === 'freeze'
                    ? '❄ ICE'
                    : z.variant === 'bomb'
                    ? '⚡ ZAP'
                    : z.variant === 'heal'
                    ? '✚ HEAL'
                    : isDanger
                    ? `▲ ${isTh ? 'ใกล้ป้อม!' : 'DANGER'}`
                    : null;

                return (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => {
                      lockedIdRef.current = z.id;
                      typedIdxRef.current = 0;
                      setLockedId(z.id);
                      setTypedIdx(0);
                    }}
                    style={{
                      left: `${Math.max(70, Math.min(window.innerWidth - 70, z.screenX))}px`,
                      top: `${Math.max(40, z.screenY)}px`,
                    }}
                    className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-full px-2.5 py-1.5 rounded-xl shadow-lg text-center transition-transform cursor-pointer ${
                      highContrast ? 'border-2' : 'border'
                    } ${
                      z.variant === 'boss'
                        ? 'bg-purple-950/95 border-purple-300 ring-2 ring-purple-400/60'
                        : isPower
                        ? 'bg-amber-950/95 border-amber-400'
                        : isLocked
                        ? 'bg-slate-950 border-cyan-300 scale-105 ring-2 ring-cyan-400/50'
                        : isDanger
                        ? 'bg-red-950/95 border-red-400'
                        : highContrast
                        ? 'bg-slate-950 border-slate-300'
                        : 'bg-slate-950/90 border-slate-600/80'
                    }`}
                  >
                    {variantBadge && (
                      <span
                        className={`block text-[10px] font-black uppercase tracking-wider ${
                          z.variant === 'boss'
                            ? 'text-purple-200'
                            : isPower
                            ? 'text-amber-300'
                            : 'text-red-300'
                        }`}
                      >
                        {variantBadge}
                      </span>
                    )}
                    <div className="font-mono text-sm sm:text-base font-extrabold tracking-wide whitespace-nowrap">
                      {typedPart && <span className="text-emerald-400">{typedPart}</span>}
                      <span className={wrongFlash && isLocked ? 'text-red-400' : 'text-white'}>
                        {restPart}
                      </span>
                    </div>
                    {(showThaiHint || deafFriendly) && (
                      <span className="block text-[10px] sm:text-[11px] text-slate-200 whitespace-nowrap">
                        {z.th} {z.karaokeTh ? `· ${z.karaokeTh}` : ''}
                      </span>
                    )}
                  </button>
                );
              })}

              {/* Last Killed Confirmation Flash with syllable beat */}
              {lastKill && (
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-xl bg-emerald-950/95 border-2 border-emerald-400/70 text-xs text-emerald-100 shadow-lg flex items-center gap-2 whitespace-nowrap">
                  <span className="font-bold text-amber-300" aria-hidden="true">✓</span>
                  <strong className="text-emerald-300">{lastKill.word}</strong>
                  {lastKill.karaokeTh && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-900/90 text-emerald-200 font-semibold">
                      {lastKill.karaokeTh}
                    </span>
                  )}
                  <span>— {lastKill.th}</span>
                </div>
              )}
            </div>
          )}

          {/* Bottom Controls Bar (Typing Touch Keys OR Voice Mic Shooter) */}
          {phase === 'playing' && (
            <div className="relative z-20 bg-slate-950/95 border-t border-slate-800 px-3 py-2.5 sm:px-5">
              {inputMode === 'type' ? (
                <div className="mx-auto max-w-3xl flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-300">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-slate-400 shrink-0">
                        {isTh ? 'เป้าหมาย:' : 'Target:'}
                      </span>
                      <span className="font-mono font-bold text-white truncate">
                        {lockedZombie ? lockedZombie.word : isTh ? 'พิมพ์ตัวแรกของคำใดก็ได้' : 'Type any starting letter'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={handleHearLockedWord}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-cyan-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-sm">volume_up</span>
                        <span>{isTh ? 'ฟังคำ' : 'Hear'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowTouchKeys((v) => !v)}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
                      >
                        {showTouchKeys ? (isTh ? 'ซ่อนแป้น' : 'Hide Keys') : isTh ? 'แป้นแตะ' : 'Keys'}
                      </button>
                    </div>
                  </div>

                  {showTouchKeys && (
                    <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                      {smartTouchKeys.map((letter) => (
                        <button
                          key={letter}
                          type="button"
                          onClick={() => handleCharInput(letter)}
                          className="min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 active:bg-lime-500 active:text-slate-950 border border-slate-600 font-mono text-base font-black uppercase text-white shadow cursor-pointer"
                        >
                          {letter}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                /* VOICE SHOOTER BOTTOM CONTROLS */
                <div className="mx-auto max-w-3xl flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (!speechSupported) {
                            setVoiceTapFallback(true);
                            return;
                          }
                          setMicActive((prev) => !prev);
                        }}
                        className={`min-h-[44px] px-3.5 rounded-xl border font-bold text-xs flex items-center gap-1.5 cursor-pointer ${
                          micActive && isListening
                            ? 'border-emerald-400 bg-emerald-600 text-white'
                            : 'border-slate-600 bg-slate-800 text-slate-200'
                        }`}
                      >
                        <span className="material-symbols-outlined text-lg">
                          {micActive ? 'mic' : 'mic_off'}
                        </span>
                        <span>
                          {micActive
                            ? isListening
                              ? isTh
                                ? 'กำลังฟังเสียงพูด...'
                                : 'Listening...'
                              : isTh
                              ? 'กำลังเปิดไมค์'
                              : 'Starting...'
                            : isTh
                            ? 'เปิดไมค์'
                            : 'Enable Mic'}
                        </span>
                      </button>

                      {/* Live Audio Meter */}
                      <div className="w-20 h-2.5 rounded-full bg-slate-800 overflow-hidden border border-slate-700">
                        <div
                          className="h-full bg-gradient-to-r from-emerald-400 to-lime-300 transition-all duration-75"
                          style={{ width: `${Math.round(micLevel * 100)}%` }}
                        />
                      </div>

                      {heardText && (
                        <span className="text-xs text-slate-300 truncate max-w-[160px]">
                          "{heardText}"
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleHearLockedWord}
                        className="min-h-[40px] px-3 rounded-xl bg-slate-800 border border-cyan-500/40 text-cyan-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-base">volume_up</span>
                        <span>{isTh ? 'ฟังตัวอย่าง' : 'Example'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setVoiceTapFallback((v) => !v)}
                        className="min-h-[40px] px-3 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
                      >
                        {voiceTapFallback
                          ? isTh
                            ? 'ซ่อนปุ่มแตะ'
                            : 'Hide Tap'
                          : isTh
                          ? 'แตะยิงแทน'
                          : 'Tap Mode'}
                      </button>
                    </div>
                  </div>

                  {(micError || voiceFeedback) && (
                    <p className="text-xs font-medium text-amber-300">
                      {micError || voiceFeedback}
                    </p>
                  )}

                  {voiceTapFallback && lockedZombie && (
                    <div className="grid grid-cols-3 gap-2">
                      {voiceTapChoices.map((ch) => (
                        <button
                          key={ch.word}
                          type="button"
                          onClick={() => {
                            totalActionsRef.current += 1;
                            if (ch.isCorrect) {
                              correctActionsRef.current += 1;
                              const target = zombiesRef.current.find(
                                (z) => z.id === lockedZombie.id
                              );
                              if (target) damageOrDefeatZombie(target);
                            } else {
                              comboRef.current = 0;
                              playWrongKeyBuzz(soundEnabled);
                            }
                          }}
                          className="min-h-[44px] px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-emerald-400/35 text-white text-xs font-bold truncate cursor-pointer"
                        >
                          {ch.word}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* PAUSED OVERLAY */}
          {phase === 'paused' && (
            <div className="absolute inset-0 z-30 bg-slate-950/90 flex items-center justify-center p-4">
              <div className="w-full max-w-sm rounded-3xl border border-slate-700 bg-slate-900 p-6 flex flex-col gap-3 text-center shadow-2xl">
                <h2 className="text-xl font-black text-white">
                  {isTh ? 'พักรบชั่วคราว' : 'Defense Paused'}
                </h2>
                <p className="text-xs text-slate-300">
                  {isTh
                    ? `เวฟ ${wave} · คะแนน ${score.toLocaleString()} · กำจัดไปแล้ว ${defeatedCount} ตัว`
                    : `Wave ${wave} · Score ${score.toLocaleString()} · ${defeatedCount} defeated`}
                </p>
                <button
                  type="button"
                  onClick={() => setPhase('playing')}
                  className="min-h-[44px] rounded-xl bg-lime-400 text-slate-950 font-black text-sm cursor-pointer"
                >
                  {isTh ? 'เล่นต่อทันที' : 'Resume'}
                </button>
                <button
                  type="button"
                  onClick={startDefenseGame}
                  className="min-h-[44px] rounded-xl bg-slate-800 border border-slate-700 text-white font-bold text-sm cursor-pointer"
                >
                  {isTh ? 'เริ่มเวฟ 1 ใหม่' : 'Restart Run'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopAudioAndMic();
                    setPhase('setup');
                  }}
                  className="min-h-[44px] rounded-xl bg-slate-800/70 border border-slate-700 text-slate-300 font-semibold text-sm cursor-pointer"
                >
                  {isTh ? 'กลับหน้าตั้งค่า' : 'Back to Setup'}
                </button>
              </div>
            </div>
          )}

          {/* SUMMARY SCREEN */}
          {phase === 'summary' && summaryData && (
            <div className="absolute inset-0 z-30 bg-slate-950/95 overflow-y-auto px-4 py-6 flex items-center justify-center">
              <div className="w-full max-w-2xl rounded-3xl border border-lime-400/35 bg-slate-900 p-5 sm:p-6 flex flex-col gap-4 shadow-2xl my-auto">
                <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-3">
                  <div>
                    <h2 className="text-xl font-black text-white">
                      {isTh ? 'สรุปผลการป้องกันป้อม!' : 'Defense Mission Summary'}
                    </h2>
                    <p className="text-xs text-lime-300">
                      {summaryData.inputMode === 'voice'
                        ? isTh
                          ? 'โหมดพูดออกเสียง · Lingua Outpost'
                          : 'Voice Shooter Mode'
                        : isTh
                        ? 'โหมดพิมพ์คำศัพท์ · Lingua Outpost'
                        : 'Typing Defense Mode'}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-amber-300 font-bold block">
                      +{summaryData.rewardExp} EXP · +{summaryData.rewardCoins} Coins
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="rounded-2xl bg-slate-800/80 p-3">
                    <span className="text-[11px] text-slate-400 block">{isTh ? 'ถึงเวฟที่' : 'Wave Reached'}</span>
                    <strong className="text-lg font-black text-lime-400 tabular-nums">
                      Wave {summaryData.waveReached}
                    </strong>
                  </div>
                  <div className="rounded-2xl bg-slate-800/80 p-3">
                    <span className="text-[11px] text-slate-400 block">{isTh ? 'กำจัดซอมบี้' : 'Defeated'}</span>
                    <strong className="text-lg font-black text-emerald-300 tabular-nums">
                      {summaryData.zombiesDefeated}
                    </strong>
                  </div>
                  <div className="rounded-2xl bg-slate-800/80 p-3">
                    <span className="text-[11px] text-slate-400 block">{isTh ? 'คะแนนรวม' : 'Score'}</span>
                    <strong className="text-lg font-black text-amber-300 tabular-nums">
                      {summaryData.score.toLocaleString()}
                    </strong>
                  </div>
                  <div className="rounded-2xl bg-slate-800/80 p-3">
                    <span className="text-[11px] text-slate-400 block">{isTh ? 'แม่นยำ / คอมโบ' : 'Acc / Combo'}</span>
                    <strong className="text-lg font-black text-cyan-300 tabular-nums">
                      {summaryData.accuracyPct}% · x{summaryData.maxCombo}
                    </strong>
                  </div>
                </div>

                {summaryData.reviewWords.length > 0 && (
                  <div className="rounded-2xl bg-slate-800/60 border border-slate-700 p-3 flex flex-col gap-2">
                    <span className="text-xs font-bold text-amber-300">
                      {isTh
                        ? `คำที่ซอมบี้หลุดเข้าป้อม (${summaryData.reviewWords.length} คำ — กดฟังเพื่อทบทวน)`
                        : `Words to Review (${summaryData.reviewWords.length})`}
                    </span>
                    <div className="grid sm:grid-cols-2 gap-1.5 max-h-40 overflow-y-auto">
                      {summaryData.reviewWords.map((rw) => (
                        <div
                          key={rw.word}
                          className="rounded-xl bg-slate-900/90 px-3 py-2 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <strong className="text-xs text-white block truncate">{rw.word}</strong>
                            <span className="text-[11px] text-slate-400 block truncate">
                              {rw.th} · {rw.karaokeTh}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              speakEasyEnglish(rw.word, activeProfile.audioPreferences, {
                                silentVisualOnly: !soundEnabled,
                              })
                            }
                            aria-label={`Listen ${rw.word}`}
                            className="w-8 h-8 rounded-full bg-slate-800 text-cyan-300 flex items-center justify-center shrink-0 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-base">volume_up</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid sm:grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={startDefenseGame}
                    className="min-h-[46px] rounded-xl bg-gradient-to-r from-lime-400 to-emerald-400 text-slate-950 font-black text-sm cursor-pointer"
                  >
                    {isTh ? 'เล่นอีกครั้ง' : 'Play Again'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stopAudioAndMic();
                      onClose();
                    }}
                    className="min-h-[46px] rounded-xl bg-slate-800 border border-slate-700 text-white font-bold text-sm cursor-pointer"
                  >
                    {isTh ? 'กลับเข้าเมือง Lingua Town' : 'Return to Town'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
