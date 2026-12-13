import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { QuickAccessibilityControl } from './QuickAccessibilityControl';
import { useGame } from '../context/GameContext';
import {
  ROCKET_CATEGORIES,
  ROCKET_POWERUP_WORDS,
  ROCKET_VOCAB_BANK,
  type PowerUpWordDef,
} from '../data/rocketVocab';
import {
  createRocketSpaceEngine,
  type ProjectedScreenPoint,
  type RocketMorphTier,
  type RocketSpaceEngineApi,
} from '../three/rocketSpaceScene';
import type {
  RadarDirection,
  RocketCategoryId,
  RocketDifficultyId,
  RocketWordEntry,
} from '../types/game';
import {
  playLaserBlast,
  playMeteorHit,
  playPowerUpFanfare,
  playTypingTick,
  playWrongKeyBuzz,
  speakBlastedWord,
} from '../utils/arcadeAudio';

function getRocketRadarDirection(worldX: number): RadarDirection {
  if (worldX < -1.1) return 'left';
  if (worldX > 1.1) return 'right';
  return 'center';
}

interface RocketWordBlasterModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ActiveWordTarget {
  id: string;
  word: string;
  th: string;
  karaokeTh: string;
  isPowerUp: boolean;
  powerUpKind?: PowerUpWordDef['word'];
  worldX: number;
  worldY: number;
  worldZ: number;
  age: number;
  maxAge: number;
}

interface ActiveMeteor {
  id: string;
  worldX: number;
  worldY: number;
  worldZ: number;
  progress: number;
}

interface LastBlastedFlash {
  word: string;
  karaokeTh: string;
  th: string;
  isPowerUp: boolean;
}

const ROUND_SECONDS = 75;
const MAX_SHIELDS = 4;
const FILLER_ALPHA = 'etaoinshrdlcumwfgypbvkjxqz';

function getMorphTier(combo: number): RocketMorphTier {
  if (combo >= 25) return 3;
  if (combo >= 12) return 2;
  if (combo >= 5) return 1;
  return 0;
}

function getMorphLabel(tier: RocketMorphTier, isTh: boolean): { label: string; colorClass: string } {
  if (tier === 3) {
    return {
      label: isTh ? 'พลังงานนีออน ⚡' : 'Neon Hyper ⚡',
      colorClass: 'text-cyan-300 border-cyan-400/60 bg-cyan-950/80',
    };
  }
  if (tier === 2) {
    return {
      label: isTh ? 'เรืองแสงทอง ✨' : 'Golden Glow ✨',
      colorClass: 'text-amber-300 border-amber-400/60 bg-amber-950/80',
    };
  }
  if (tier === 1) {
    return {
      label: isTh ? 'จรวดติดไฟ 🔥' : 'Flame Boost 🔥',
      colorClass: 'text-orange-300 border-orange-400/60 bg-orange-950/80',
    };
  }
  return {
    label: isTh ? 'โหมดปกติ' : 'Standard',
    colorClass: 'text-slate-200 border-slate-600/60 bg-slate-900/80',
  };
}

export function RocketWordBlasterModal({ isOpen, onClose }: RocketWordBlasterModalProps) {
  const {
    activeProfile,
    recordRocketRun,
    uiLanguage,
    showToast,
    emitSoundRadar,
    patchActiveAccessibility,
  } = useGame();
  const isTh = uiLanguage === 'th';
  const a11y = activeProfile.accessibility;
  const readerPacing = a11y.readerPacing;
  const highContrast = a11y.highContrast;
  const deafFriendly = a11y.deafFriendlyMode;

  const [phase, setPhase] = useState<'setup' | 'playing' | 'paused' | 'summary'>('setup');
  const [category, setCategory] = useState<RocketCategoryId>('all');
  const [difficulty, setDifficulty] = useState<RocketDifficultyId>('easy');
  const [chillMode, setChillMode] = useState(false);
  const [showThaiHint, setShowThaiHint] = useState(true);
  const [showTouchKeys, setShowTouchKeys] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 900 : true
  );
  const [speakAfterBlast, setSpeakAfterBlast] = useState(true);

  // HUD Render Snapshot State (updated at ~15-20Hz or on input, never creating Three.js GC)
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [shields, setShields] = useState(MAX_SHIELDS);
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [wordsBlasted, setWordsBlasted] = useState(0);
  const [wpm, setWpm] = useState(0);
  const [accuracyPct, setAccuracyPct] = useState(100);
  const [boostTimer, setBoostTimer] = useState(0);
  const [shieldDomeTimer, setShieldDomeTimer] = useState(0);
  const [lockedId, setLockedId] = useState<string | null>(null);
  const [typedIdx, setTypedIdx] = useState(0);
  const [wrongFlash, setWrongFlash] = useState(false);
  const [edgeDanger, setEdgeDanger] = useState(false);
  const [edgeHitFlash, setEdgeHitFlash] = useState(false);
  const [lastBlasted, setLastBlasted] = useState<LastBlastedFlash | null>(null);
  const [hudTargets, setHudTargets] = useState<
    (ActiveWordTarget & { screenX: number; screenY: number; visible: boolean })[]
  >([]);
  const [summaryData, setSummaryData] = useState<{
    score: number;
    wordsBlasted: number;
    wpm: number;
    accuracyPct: number;
    maxCombo: number;
    reviewWords: RocketWordEntry[];
    rewardExp: number;
    rewardCoins: number;
  } | null>(null);

  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<RocketSpaceEngineApi | null>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const [mobileInputMirror, setMobileInputMirror] = useState('');

  // Mutable Game Loop Refs
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const targetsRef = useRef<ActiveWordTarget[]>([]);
  const meteorsRef = useRef<ActiveMeteor[]>([]);
  const lockedIdRef = useRef<string | null>(null);
  const typedIdxRef = useRef(0);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const maxComboRef = useRef(0);
  const shieldsRef = useRef(MAX_SHIELDS);
  const timeLeftRef = useRef(ROUND_SECONDS);
  const elapsedPlayRef = useRef(0);
  const blastedCountRef = useRef(0);
  const correctCharsRef = useRef(0);
  const totalKeyPressesRef = useRef(0);
  const boostTimerRef = useRef(0);
  const shieldDomeTimerRef = useRef(0);
  const spawnTimerRef = useRef(0);
  const blastedWordsRef = useRef<string[]>([]);
  const missedWordEntriesRef = useRef<RocketWordEntry[]>([]);
  const summaryRecordedRef = useRef(false);
  const wordIdSeqRef = useRef(1);

  const filteredPool = useMemo(() => {
    const base = ROCKET_VOCAB_BANK.filter((w) => {
      if (category !== 'all' && w.category !== category) return false;
      if (difficulty === 'easy') return w.difficulty === 'easy';
      if (difficulty === 'medium') return w.difficulty === 'easy' || w.difficulty === 'medium';
      return true;
    });
    return base.length >= 12 ? base : ROCKET_VOCAB_BANK;
  }, [category, difficulty]);

  const soundAllowed = activeProfile.accessibility.soundEnabled;

  // Mount Three.js Space Engine while modal is open
  useEffect(() => {
    if (!isOpen) return;
    const container = canvasMountRef.current;
    if (!container) return;

    const engine = createRocketSpaceEngine(
      container,
      activeProfile.graphicsQuality,
      activeProfile.accessibility.reducedMotion
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [isOpen]);

  useEffect(() => {
    engineRef.current?.setReducedMotion(activeProfile.accessibility.reducedMotion);
    engineRef.current?.setGraphicsQuality(activeProfile.graphicsQuality);
  }, [activeProfile.accessibility.reducedMotion, activeProfile.graphicsQuality]);

  useEffect(() => {
    if (!isOpen) {
      setPhase('setup');
      targetsRef.current = [];
      meteorsRef.current = [];
    }
  }, [isOpen]);

  const finishMission = useCallback(() => {
    if (summaryRecordedRef.current) return;
    summaryRecordedRef.current = true;
    setPhase('summary');

    const minutes = Math.max(0.15, elapsedPlayRef.current / 60);
    const finalWpm = Math.round(correctCharsRef.current / 5 / minutes);
    const finalAcc =
      totalKeyPressesRef.current > 0
        ? Math.min(100, Math.round((correctCharsRef.current / totalKeyPressesRef.current) * 100))
        : 100;

    // Deduplicate missed review words
    const uniqueReviewMap = new Map<string, RocketWordEntry>();
    for (const rw of missedWordEntriesRef.current) {
      uniqueReviewMap.set(rw.word.toLowerCase(), rw);
    }
    const reviewWordsList = Array.from(uniqueReviewMap.values()).slice(0, 12);

    const rewardExp = Math.max(15, Math.round(blastedCountRef.current * 8 + maxComboRef.current * 2));
    const rewardCoins = Math.max(10, Math.round(blastedCountRef.current * 4 + maxComboRef.current));

    recordRocketRun(
      {
        category,
        difficulty,
        chillMode,
        score: scoreRef.current,
        wordsBlasted: blastedCountRef.current,
        wpm: finalWpm,
        accuracyPct: finalAcc,
        maxCombo: maxComboRef.current,
        reviewWords: reviewWordsList.map((r) => r.word),
      },
      blastedWordsRef.current,
      rewardExp,
      rewardCoins
    );

    setSummaryData({
      score: scoreRef.current,
      wordsBlasted: blastedCountRef.current,
      wpm: finalWpm,
      accuracyPct: finalAcc,
      maxCombo: maxComboRef.current,
      reviewWords: reviewWordsList,
      rewardExp,
      rewardCoins,
    });

    showToast(
      isTh
        ? `จบภารกิจจรวด! ได้รับ +${rewardExp} EXP และ +${rewardCoins} Coins`
        : `Mission complete! Earned +${rewardExp} EXP & +${rewardCoins} Coins`
    );
  }, [category, difficulty, chillMode, recordRocketRun, showToast, isTh]);

  const spawnWordTarget = useCallback(() => {
    const maxConcurrent = difficulty === 'easy' ? 3 : difficulty === 'medium' ? 4 : 5;
    if (targetsRef.current.length >= maxConcurrent) return;

    const activeFirstLetters = new Set(
      targetsRef.current.map((t) => t.word[0]?.toLowerCase())
    );

    // ~11% chance to spawn a Power-Up word if none currently active
    const hasPowerUp = targetsRef.current.some((t) => t.isPowerUp);
    const shouldPowerUp = !hasPowerUp && blastedCountRef.current >= 3 && Math.random() < 0.12;

    let word = '';
    let th = '';
    let karaokeTh = '';
    let isPowerUp = false;
    let powerUpKind: PowerUpWordDef['word'] | undefined;

    if (shouldPowerUp) {
      const pu = ROCKET_POWERUP_WORDS[Math.floor(Math.random() * ROCKET_POWERUP_WORDS.length)];
      if (!activeFirstLetters.has(pu.word[0].toLowerCase())) {
        word = pu.word;
        th = pu.labelTh;
        karaokeTh = pu.word;
        isPowerUp = true;
        powerUpKind = pu.word;
      }
    }

    if (!word) {
      // Pick word avoiding same initial letter as currently active words when possible
      let picked = filteredPool[Math.floor(Math.random() * filteredPool.length)];
      for (let attempt = 0; attempt < 12; attempt++) {
        const candidate = filteredPool[Math.floor(Math.random() * filteredPool.length)];
        if (!activeFirstLetters.has(candidate.word[0].toLowerCase())) {
          picked = candidate;
          break;
        }
      }
      word = picked.word;
      th = picked.th;
      karaokeTh = picked.karaokeTh;
    }

    // Spread horizontal slots cleanly to avoid overlapping word cards
    const lanes = [-2.9, -1.45, 0, 1.45, 2.9];
    const usedLanes = targetsRef.current.map((t) => t.worldX);
    let chosenX = lanes[Math.floor(Math.random() * lanes.length)];
    for (const lx of lanes.sort(() => Math.random() - 0.5)) {
      if (usedLanes.every((ux) => Math.abs(ux - lx) > 1.1)) {
        chosenX = lx;
        break;
      }
    }

    const baseTtl =
      difficulty === 'easy'
        ? 11.5
        : difficulty === 'medium'
        ? 9.5
        : 8.0;
    const ttl = chillMode ? baseTtl + 4.5 : baseTtl;

    targetsRef.current.push({
      id: `w-${wordIdSeqRef.current++}`,
      word,
      th,
      karaokeTh,
      isPowerUp,
      powerUpKind,
      worldX: chosenX + (Math.random() - 0.5) * 0.28,
      worldY: 3.15 + Math.random() * 0.65,
      worldZ: (Math.random() - 0.5) * 0.6,
      age: 0,
      maxAge: ttl,
    });
  }, [difficulty, chillMode, filteredPool]);

  const startNewRun = useCallback(() => {
    targetsRef.current = [];
    meteorsRef.current = [];
    lockedIdRef.current = null;
    typedIdxRef.current = 0;
    scoreRef.current = 0;
    comboRef.current = 0;
    maxComboRef.current = 0;
    shieldsRef.current = MAX_SHIELDS;
    timeLeftRef.current = ROUND_SECONDS;
    elapsedPlayRef.current = 0;
    blastedCountRef.current = 0;
    correctCharsRef.current = 0;
    totalKeyPressesRef.current = 0;
    boostTimerRef.current = 0;
    shieldDomeTimerRef.current = 0;
    spawnTimerRef.current = 0;
    blastedWordsRef.current = [];
    missedWordEntriesRef.current = [];
    summaryRecordedRef.current = false;

    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setShields(MAX_SHIELDS);
    setTimeLeft(ROUND_SECONDS);
    setWordsBlasted(0);
    setWpm(0);
    setAccuracyPct(100);
    setBoostTimer(0);
    setShieldDomeTimer(0);
    setLockedId(null);
    setTypedIdx(0);
    setEdgeDanger(false);
    setLastBlasted(null);
    setSummaryData(null);
    setPhase('playing');

    engineRef.current?.setMorphTier(0);
    engineRef.current?.setBoostActive(false);
    engineRef.current?.setShieldActive(false);

    // Spawn 2 starter words right away
    spawnWordTarget();
    spawnWordTarget();
  }, [spawnWordTarget]);

  const blastTarget = useCallback(
    (target: ActiveWordTarget, triggerSecondaryLaser = true) => {
      targetsRef.current = targetsRef.current.filter((t) => t.id !== target.id);
      if (lockedIdRef.current === target.id) {
        lockedIdRef.current = null;
        typedIdxRef.current = 0;
        setLockedId(null);
        setTypedIdx(0);
      }

      comboRef.current += 1;
      maxComboRef.current = Math.max(maxComboRef.current, comboRef.current);
      blastedCountRef.current += 1;

      const tier = getMorphTier(comboRef.current);
      engineRef.current?.setMorphTier(tier);

      const mult = 1 + Math.floor(comboRef.current / 5) * 0.5;
      const boostMul = boostTimerRef.current > 0 ? 2 : 1;
      const pts = Math.round((90 + target.word.length * 14) * mult * boostMul);
      scoreRef.current += pts;

      const beamColor = target.isPowerUp
        ? '#F59E0B'
        : tier === 3
        ? '#22D3EE'
        : tier === 2
        ? '#FCD34D'
        : tier === 1
        ? '#FB923C'
        : '#38BDF8';

      engineRef.current?.triggerLaserStrike(target.worldX, target.worldY, target.worldZ, beamColor);

      if (target.isPowerUp) {
        playPowerUpFanfare(soundAllowed);
        if (target.powerUpKind === 'BOOST') {
          boostTimerRef.current = 7.5;
          engineRef.current?.setBoostActive(true);
        } else if (target.powerUpKind === 'SHIELD') {
          shieldsRef.current = Math.min(MAX_SHIELDS, shieldsRef.current + 1);
          shieldDomeTimerRef.current = 6.0;
          engineRef.current?.setShieldActive(true);
        } else if (target.powerUpKind === 'LASER' && triggerSecondaryLaser) {
          // Sweep up to 3 remaining targets immediately
          const extra = targetsRef.current.slice(0, 3);
          extra.forEach((ex) => blastTarget(ex, false));
        }
      } else {
        playLaserBlast(soundAllowed, comboRef.current);
        blastedWordsRef.current.push(target.word);
      }

      if (speakAfterBlast && soundAllowed && !target.isPowerUp) {
        speakBlastedWord(target.word, activeProfile.audioPreferences.accent, true);
      } else if (speakAfterBlast && soundAllowed && target.isPowerUp) {
        speakBlastedWord(target.word.toLowerCase(), activeProfile.audioPreferences.accent, true);
      }

      emitSoundRadar({
        category: target.isPowerUp ? 'powerup' : 'hit',
        direction: getRocketRadarDirection(target.worldX),
        labelTh: target.isPowerUp
          ? `เก็บพลังพิเศษ: ${target.word}`
          : `ยิงโดนคำว่า ${target.word}`,
        labelEn: target.isPowerUp ? `Power-up: ${target.word}` : `Blasted: ${target.word}`,
        subText: target.karaokeTh ? `"${target.karaokeTh}" · ${target.th}` : target.th,
      });

      setLastBlasted({
        word: target.word,
        karaokeTh: target.karaokeTh,
        th: target.th,
        isPowerUp: target.isPowerUp,
      });
    },
    [soundAllowed, speakAfterBlast, activeProfile.audioPreferences.accent, emitSoundRadar]
  );

  const handleCharInput = useCallback(
    (rawChar: string) => {
      if (phaseRef.current !== 'playing') return;
      const ch = rawChar.toLowerCase();
      if (!/^[a-z]$/.test(ch)) return;

      totalKeyPressesRef.current += 1;

      // Acquire lock if none active
      let locked = lockedIdRef.current
        ? targetsRef.current.find((t) => t.id === lockedIdRef.current)
        : undefined;

      if (!locked) {
        // Choose lowest (most urgent) target starting with this letter
        const candidates = targetsRef.current
          .filter((t) => t.word.toLowerCase().startsWith(ch))
          .sort((a, b) => a.worldY - b.worldY);
        if (candidates.length === 0) {
          playWrongKeyBuzz(soundAllowed);
          setWrongFlash(true);
          window.setTimeout(() => setWrongFlash(false), 180);
          return;
        }
        locked = candidates[0];
        lockedIdRef.current = locked.id;
        typedIdxRef.current = 1;
        correctCharsRef.current += 1;
      } else {
        const lowerWord = locked.word.toLowerCase();
        let nextPos = typedIdxRef.current;
        // Auto-skip spaces in multi-word phrases cleanly
        while (nextPos < lowerWord.length && lowerWord[nextPos] === ' ') {
          nextPos += 1;
        }
        if (lowerWord[nextPos] === ch) {
          nextPos += 1;
          // Advance past trailing space if any
          while (nextPos < lowerWord.length && lowerWord[nextPos] === ' ') {
            nextPos += 1;
          }
          typedIdxRef.current = nextPos;
          correctCharsRef.current += 1;
        } else {
          playWrongKeyBuzz(soundAllowed);
          setWrongFlash(true);
          window.setTimeout(() => setWrongFlash(false), 180);
          return;
        }
      }

      // Check completion
      if (typedIdxRef.current >= locked.word.length) {
        blastTarget(locked);
      } else {
        playTypingTick(soundAllowed);
        setLockedId(locked.id);
        setTypedIdx(typedIdxRef.current);
      }
    },
    [blastTarget, soundAllowed]
  );

  // Keyboard listener during flight
  useEffect(() => {
    if (!isOpen || phase !== 'playing') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') {
        setPhase('paused');
        return;
      }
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
        // Skip duplicate handling if hidden mobile input is focused
        if (document.activeElement === mobileInputRef.current) return;
        e.preventDefault();
        handleCharInput(e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, phase, handleCharInput]);

  // Main Simulation Tick (50ms logic cadence + Three.js projection sync)
  useEffect(() => {
    if (!isOpen || phase !== 'playing') return;

    let lastTs = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;

      elapsedPlayRef.current += dt;
      if (!chillMode) {
        timeLeftRef.current = Math.max(0, timeLeftRef.current - dt);
        if (timeLeftRef.current <= 0) {
          finishMission();
          return;
        }
      }

      if (boostTimerRef.current > 0) {
        boostTimerRef.current = Math.max(0, boostTimerRef.current - dt);
        if (boostTimerRef.current <= 0) engineRef.current?.setBoostActive(false);
      }
      if (shieldDomeTimerRef.current > 0) {
        shieldDomeTimerRef.current = Math.max(0, shieldDomeTimerRef.current - dt);
        if (shieldDomeTimerRef.current <= 0) engineRef.current?.setShieldActive(false);
      }

      // Spawn words rhythmically
      spawnTimerRef.current += dt;
      const spawnCadence = difficulty === 'easy' ? 2.2 : difficulty === 'medium' ? 1.8 : 1.45;
      if (spawnTimerRef.current >= spawnCadence) {
        spawnTimerRef.current = 0;
        spawnWordTarget();
      }

      // Advance words downward & detect expiry into meteors
      const wordPaceScale = readerPacing ? 0.72 : 1.0;
      const meteorPaceScale = readerPacing ? 0.75 : 1.0;
      let anyDanger = false;
      const survivingTargets: ActiveWordTarget[] = [];
      for (const t of targetsRef.current) {
        t.age += dt * wordPaceScale;
        const lifeFrac = t.age / t.maxAge;
        t.worldY = 3.25 - lifeFrac * 3.75;
        if (lifeFrac > 0.72) anyDanger = true;

        if (t.age >= t.maxAge) {
          if (lockedIdRef.current === t.id) {
            lockedIdRef.current = null;
            typedIdxRef.current = 0;
            setLockedId(null);
            setTypedIdx(0);
          }
          if (!t.isPowerUp) {
            // Turn expired word into fiery meteor rushing at rocket
            meteorsRef.current.push({
              id: `m-${t.id}`,
              worldX: t.worldX,
              worldY: t.worldY,
              worldZ: t.worldZ,
              progress: 0,
            });
            const vocabLookup = filteredPool.find(
              (v) => v.word.toLowerCase() === t.word.toLowerCase()
            );
            missedWordEntriesRef.current.push(
              vocabLookup || {
                word: t.word,
                category: 'daily',
                difficulty,
                cefrLevel: 'A1',
                th: t.th,
                karaokeTh: t.karaokeTh,
              }
            );
          }
        } else {
          survivingTargets.push(t);
        }
      }
      targetsRef.current = survivingTargets;

      // Advance Meteors toward rocket
      const activeMeteors: ActiveMeteor[] = [];
      for (const m of meteorsRef.current) {
        m.progress += dt * 1.65 * meteorPaceScale;
        if (m.progress >= 1) {
          // Collision!
          engineRef.current?.triggerRocketHitShake();
          playMeteorHit(soundAllowed);
          setEdgeHitFlash(true);
          window.setTimeout(() => setEdgeHitFlash(false), 320);

          emitSoundRadar({
            category: 'danger',
            direction: getRocketRadarDirection(m.worldX),
            labelTh: chillMode ? 'อุกกาบาตเฉียดยาน (โหมดชิล)' : 'อุกกาบาตชนยาน! เกราะ -1',
            labelEn: chillMode ? 'Meteor grazed ship (Chill)' : 'Meteor impact! Shield -1',
          });

          comboRef.current = 0;
          engineRef.current?.setMorphTier(0);

          if (!chillMode) {
            shieldsRef.current = Math.max(0, shieldsRef.current - 1);
            if (shieldsRef.current <= 0) {
              setShields(0);
              finishMission();
              return;
            }
          }
        } else {
          anyDanger = true;
          activeMeteors.push(m);
        }
      }
      meteorsRef.current = activeMeteors;

      // Sync with Three.js & get 2D projected coordinates
      const projectedPoints: ProjectedScreenPoint[] =
        engineRef.current?.syncDynamicEntities(
          targetsRef.current.map((t) => ({
            id: t.id,
            worldX: t.worldX,
            worldY: t.worldY,
            worldZ: t.worldZ,
            isPowerUp: t.isPowerUp,
            isDanger: t.age / t.maxAge > 0.72,
            isLocked: lockedIdRef.current === t.id,
          })),
          meteorsRef.current.map((m) => ({
            id: m.id,
            worldX: m.worldX,
            worldY: m.worldY,
            worldZ: m.worldZ,
            progress: m.progress,
          }))
        ) || [];

      const projMap = new Map(projectedPoints.map((p) => [p.id, p]));
      setHudTargets(
        targetsRef.current.map((t) => {
          const p = projMap.get(t.id);
          return {
            ...t,
            screenX: p?.screenX ?? 400,
            screenY: p?.screenY ?? 180,
            visible: p?.visible ?? true,
          };
        })
      );

      // Update React HUD snapshot
      const mins = Math.max(0.08, elapsedPlayRef.current / 60);
      setWpm(Math.round(correctCharsRef.current / 5 / mins));
      setAccuracyPct(
        totalKeyPressesRef.current > 0
          ? Math.min(100, Math.round((correctCharsRef.current / totalKeyPressesRef.current) * 100))
          : 100
      );
      setScore(scoreRef.current);
      setCombo(comboRef.current);
      setMaxCombo(maxComboRef.current);
      setShields(shieldsRef.current);
      setTimeLeft(Math.ceil(timeLeftRef.current));
      setWordsBlasted(blastedCountRef.current);
      setBoostTimer(boostTimerRef.current);
      setShieldDomeTimer(shieldDomeTimerRef.current);
      setEdgeDanger(anyDanger);
    }, 50);

    return () => window.clearInterval(timer);
  }, [
    isOpen,
    phase,
    chillMode,
    difficulty,
    filteredPool,
    soundAllowed,
    readerPacing,
    emitSoundRadar,
    spawnWordTarget,
    finishMission,
  ]);

  // Smart Tactile Letter Keys for Mobile & Beginner Typing Assist
  const smartTouchKeys = useMemo(() => {
    const neededSet = new Set<string>();
    const lockedTarget = hudTargets.find((t) => t.id === lockedId);

    if (lockedTarget) {
      const lower = lockedTarget.word.toLowerCase();
      let idx = typedIdx;
      while (idx < lower.length && lower[idx] === ' ') idx += 1;
      if (lower[idx]) neededSet.add(lower[idx]);
      // Also include next 2 upcoming letters of the locked word for smooth flow
      for (let k = idx + 1; k < Math.min(lower.length, idx + 4); k++) {
        if (/^[a-z]$/.test(lower[k])) neededSet.add(lower[k]);
      }
    } else {
      for (const t of hudTargets) {
        const first = t.word[0]?.toLowerCase();
        if (first && /^[a-z]$/.test(first)) neededSet.add(first);
      }
    }

    // Pad up to 8 tactile keys deterministically based on active locked word
    const seed = (lockedTarget?.word || hudTargets[0]?.word || 'rocket')
      .split('')
      .reduce((acc, c) => acc + c.charCodeAt(0), 0);
    let offset = seed % FILLER_ALPHA.length;
    while (neededSet.size < 8) {
      neededSet.add(FILLER_ALPHA[offset % FILLER_ALPHA.length]);
      offset += 3;
    }

    return Array.from(neededSet).sort();
  }, [hudTargets, lockedId, typedIdx]);

  if (!isOpen) return null;

  const morphTier = getMorphTier(combo);
  const morphBadge = getMorphLabel(morphTier, isTh);
  const lockedTarget = hudTargets.find((t) => t.id === lockedId) || null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#070D19] text-slate-100 flex flex-col overflow-hidden select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Rocket Word Blaster"
    >
      {/* Dedicated WebGL 3D Space Canvas Mount */}
      <div ref={canvasMountRef} className="absolute inset-0 z-0" />

      {/* Deaf-Friendly Visual Alert Edge Glow (Zero Audio Dependency) */}
      {(edgeDanger || edgeHitFlash) && phase === 'playing' && (
        <div
          className={`pointer-events-none absolute inset-0 z-10 transition-opacity duration-200 ${
            edgeHitFlash
              ? 'ring-8 ring-inset ring-red-500/80 bg-red-900/15'
              : 'ring-4 ring-inset ring-amber-400/50'
          }`}
        />
      )}

      {/* Top Arcade HUD Bar */}
      <header className="relative z-20 px-3 sm:px-6 pt-2.5 pb-2 flex items-center justify-between gap-2 bg-slate-950/75 border-b border-slate-800/80">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="material-symbols-outlined text-cyan-400 text-[24px] shrink-0" aria-hidden="true">
            rocket_launch
          </span>
          <div className="min-w-0">
            <h1 className="font-display text-sm sm:text-base font-bold text-white truncate">
              {isTh ? 'จรวดยิงคำศัพท์อังกฤษ' : 'Rocket Word Blaster'}
            </h1>
            {phase === 'playing' && (
              <div className="flex items-center gap-2 text-[11px] text-slate-300 tabular-nums">
                <span>{score.toLocaleString()} pts</span>
                <span aria-hidden="true">·</span>
                <span>{wpm} WPM</span>
                <span aria-hidden="true">·</span>
                <span>{accuracyPct}%</span>
              </div>
            )}
          </div>
        </div>

        {phase === 'playing' && (
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Morph Tier & Combo Indicator */}
            <div className={`px-2.5 py-1 rounded-lg border text-xs font-semibold tabular-nums ${morphBadge.colorClass}`}>
              {combo}x · {morphBadge.label}
            </div>

            {/* Visual Shields */}
            {!chillMode ? (
              <div className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900/90 border border-slate-700" title="โล่ป้องกัน">
                {Array.from({ length: MAX_SHIELDS }).map((_, i) => (
                  <span
                    key={i}
                    className={`material-symbols-outlined text-[16px] ${
                      i < shields ? 'text-cyan-400' : 'text-slate-700'
                    }`}
                    aria-hidden="true"
                  >
                    shield
                  </span>
                ))}
              </div>
            ) : (
              <span className="hidden sm:inline-block text-xs text-emerald-300 font-medium">
                {isTh ? 'โหมดฝึกชิล' : 'Chill Mode'}
              </span>
            )}

            {/* Timer */}
            {!chillMode && (
              <span
                className={`px-2.5 py-1 rounded-lg font-mono text-xs sm:text-sm font-bold tabular-nums border ${
                  timeLeft <= 12
                    ? 'bg-red-950/90 border-red-500/70 text-red-300'
                    : 'bg-slate-900/90 border-slate-700 text-amber-300'
                }`}
              >
                {timeLeft}s
              </span>
            )}

            <button
              type="button"
              onClick={() => setPhase('paused')}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white cursor-pointer"
            >
              {isTh ? 'พัก' : 'Pause'}
            </button>
          </div>
        )}

        <div className="flex items-center gap-1.5 shrink-0">
          <QuickAccessibilityControl compact darkSurface />
          <button
            type="button"
            onClick={() => {
              if (phase === 'playing' && wordsBlasted > 0) {
                finishMission();
              } else {
                onClose();
              }
            }}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 shrink-0 cursor-pointer whitespace-nowrap"
          >
            {phase === 'playing' ? (isTh ? 'จบภารกิจ' : 'Finish') : isTh ? 'ออก' : 'Exit'}
          </button>
        </div>
      </header>

      {/* Active Power-Up / Last Blasted Pronunciation Flash (Audio + Visual Deaf-Friendly Sync) */}
      {phase === 'playing' && (
        <div className="relative z-20 flex flex-col items-center gap-1 pt-2 px-3 pointer-events-none">
          {(boostTimer > 0 || shieldDomeTimer > 0) && (
            <div className="flex items-center gap-2 text-xs font-semibold">
              {boostTimer > 0 && (
                <span className="px-2.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/60 text-amber-200 tabular-nums">
                  BOOST x2 ({boostTimer.toFixed(1)}s)
                </span>
              )}
              {shieldDomeTimer > 0 && (
                <span className="px-2.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/60 text-cyan-200 tabular-nums">
                  SHIELD ACTIVE ({shieldDomeTimer.toFixed(1)}s)
                </span>
              )}
            </div>
          )}

          {lastBlasted && (
            <div
              className={`px-3.5 py-1.5 rounded-xl bg-slate-900/95 shadow-lg flex flex-wrap items-center justify-center gap-2 text-xs sm:text-sm ${
                highContrast ? 'border-2 border-amber-300' : 'border border-cyan-400/50'
              }`}
            >
              <span className="font-accent font-bold text-amber-300" aria-hidden="true">
                {lastBlasted.isPowerUp ? '★' : '✓'}
              </span>
              <span className="material-symbols-outlined text-[16px] text-cyan-400" aria-hidden="true">
                {lastBlasted.isPowerUp ? 'bolt' : 'record_voice_over'}
              </span>
              <span className="font-display font-bold text-white">{lastBlasted.word}</span>
              <span className="text-slate-400" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 flex-wrap">
                {lastBlasted.karaokeTh
                  .split('-')
                  .filter(Boolean)
                  .map((syllable, idx) => (
                    <span
                      key={`${syllable}-${idx}`}
                      className="px-1.5 py-0.5 rounded bg-cyan-950/90 border border-cyan-400/40 text-cyan-200 font-semibold text-xs"
                    >
                      {syllable}
                    </span>
                  ))}
              </span>
              <span className="text-slate-400" aria-hidden="true">·</span>
              <span className="text-amber-200">{lastBlasted.th}</span>
            </div>
          )}
        </div>
      )}

      {/* Floating 3D-Projected Word Target Overlay */}
      {phase === 'playing' && (
        <div className="relative flex-1 z-10 pointer-events-none overflow-hidden">
          {hudTargets.map((t) => {
            if (!t.visible) return null;
            const isLocked = t.id === lockedId;
            const lifeRatio = Math.max(0, 1 - t.age / t.maxAge);
            const isDanger = lifeRatio < 0.28;
            const clampedX = Math.max(92, Math.min((typeof window !== 'undefined' ? window.innerWidth : 900) - 92, t.screenX));
            const clampedY = Math.max(36, Math.min((typeof window !== 'undefined' ? window.innerHeight : 650) * 0.56, t.screenY));

            const typedLen = isLocked ? typedIdx : 0;
            const typedPart = t.word.slice(0, typedLen);
            const remainingPart = t.word.slice(typedLen);

            return (
              <div
                key={t.id}
                style={{
                  transform: `translate3d(${clampedX}px, ${clampedY}px, 0) translate(-50%, -50%)`,
                }}
                className={`absolute top-0 left-0 px-3 py-1.5 rounded-xl transition-colors ${
                  highContrast ? 'border-2' : 'border'
                } ${
                  t.isPowerUp
                    ? 'bg-amber-950/95 border-amber-400 shadow-lg shadow-amber-500/20'
                    : isLocked
                    ? 'bg-slate-950 border-cyan-300 shadow-lg shadow-cyan-500/25 ring-2 ring-cyan-400/60'
                    : isDanger
                    ? 'bg-red-950/95 border-red-400'
                    : highContrast
                    ? 'bg-slate-950 border-slate-300'
                    : 'bg-slate-900/88 border-slate-600/80'
                }`}
              >
                {(t.isPowerUp || isDanger || isLocked) && (
                  <div className="flex items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-wider mb-0.5 whitespace-nowrap">
                    {t.isPowerUp && <span className="text-amber-300">★ {t.powerUpKind || 'BOOST'}</span>}
                    {isLocked && <span className="text-cyan-300">◎ {isTh ? 'ล็อกเป้า' : 'LOCKED'}</span>}
                    {isDanger && <span className="text-red-300">▲ {isTh ? 'ใกล้ชน!' : 'URGENT'}</span>}
                  </div>
                )}

                <div className="flex items-center justify-center gap-1.5 font-mono text-base sm:text-lg font-bold tracking-wide whitespace-nowrap">
                  {t.isPowerUp && (
                    <span className="material-symbols-outlined text-[16px] text-amber-400" aria-hidden="true">
                      bolt
                    </span>
                  )}
                  <span className="text-cyan-300">{typedPart}</span>
                  <span className="text-white">{remainingPart}</span>
                </div>

                {showThaiHint && (
                  <div className="text-center text-[11px] text-slate-200 leading-tight mt-0.5 whitespace-nowrap">
                    {t.th}
                    {deafFriendly && t.karaokeTh ? ` · ${t.karaokeTh}` : ''}
                  </div>
                )}

                {/* Visual Timer Bar (essential for Deaf-Friendly urgency cue) */}
                <div className="w-full h-1.5 rounded-full bg-slate-800 mt-1 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-75 ${
                      t.isPowerUp ? 'bg-amber-400' : isDanger ? 'bg-red-400' : 'bg-cyan-400'
                    }`}
                    style={{ width: `${Math.round(lifeRatio * 100)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Unified Bottom Typing & Mobile Smart Key Dock */}
      {phase === 'playing' && (
        <footer className="relative z-20 px-3 pb-3 pt-2 bg-slate-950/88 border-t border-slate-800/90">
          <div className="max-w-2xl mx-auto flex flex-col gap-2">
            {/* Active Lock Status + Mobile Soft Keyboard Toggle */}
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-slate-400 shrink-0">
                  {isTh ? 'เป้าหมายที่ล็อก:' : 'Locked Target:'}
                </span>
                {lockedTarget ? (
                  <span className="font-mono font-bold text-sm text-cyan-300 truncate">
                    <span className="underline decoration-cyan-400">
                      {lockedTarget.word.slice(0, typedIdx)}
                    </span>
                    <span className="text-white">{lockedTarget.word.slice(typedIdx)}</span>
                  </span>
                ) : (
                  <span className="text-slate-300 truncate">
                    {isTh ? 'พิมพ์ตัวอักษรแรกของคำที่ลอยอยู่ได้เลย' : 'Type the first letter of any floating word'}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowThaiHint((v) => !v)}
                  className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 cursor-pointer"
                >
                  {showThaiHint ? (isTh ? 'ซ่อนคำแปล' : 'Hide TH') : isTh ? 'แสดงคำแปล' : 'Show TH'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowTouchKeys((v) => !v)}
                  className={`px-2 py-1 rounded text-[11px] cursor-pointer ${
                    showTouchKeys
                      ? 'bg-cyan-600 text-white'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  {isTh ? 'ปุ่มตัวอักษร' : 'Touch Keys'}
                </button>
                <button
                  type="button"
                  onClick={() => mobileInputRef.current?.focus()}
                  className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 cursor-pointer"
                >
                  {isTh ? 'คีย์บอร์ดมือถือ' : 'Keyboard'}
                </button>
              </div>
            </div>

            {/* Hidden/Compact Mobile Keyboard Input Receiver */}
            <input
              ref={mobileInputRef}
              type="text"
              value={mobileInputMirror}
              inputMode="text"
              autoCapitalize="none"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              aria-label={isTh ? 'ช่องรับการพิมพ์คำศัพท์' : 'Word typing input'}
              onChange={(e) => {
                const val = e.target.value;
                const lastChar = val.slice(-1);
                if (lastChar) handleCharInput(lastChar);
                setMobileInputMirror('');
              }}
              className="sr-only"
            />

            {/* Smart Tactile Letter Assist Bar (Thumb-friendly 44px+ targets) */}
            {showTouchKeys && (
              <div
                className={`grid grid-cols-4 sm:grid-cols-8 gap-1.5 p-1.5 rounded-xl border ${
                  wrongFlash
                    ? 'border-red-500 bg-red-950/40'
                    : 'border-slate-800 bg-slate-900/90'
                }`}
              >
                {smartTouchKeys.map((letter) => (
                  <button
                    key={letter}
                    type="button"
                    onClick={() => handleCharInput(letter)}
                    className="min-h-11 rounded-lg bg-slate-800 hover:bg-cyan-600 active:scale-95 border border-slate-700 font-mono text-lg font-bold text-white uppercase transition-transform cursor-pointer"
                  >
                    {letter}
                  </button>
                ))}
              </div>
            )}
          </div>
        </footer>
      )}

      {/* Pre-Flight Briefing Modal */}
      {phase === 'setup' && (
        <div className="relative z-30 flex-1 overflow-y-auto p-4 flex items-center justify-center">
          <div className="w-full max-w-2xl rounded-2xl bg-slate-950/92 border border-slate-800 p-5 sm:p-6 shadow-2xl flex flex-col gap-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                  {isTh ? 'เตรียมปล่อยจรวดยิงคำศัพท์ 3D' : 'Rocket Word Blaster Briefing'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
                  {isTh
                    ? 'พิมพ์คำศัพท์อังกฤษให้ไวเพื่อยิงทำลาย สะสมคอมโบแปลงร่างจรวด และฟังเสียงอ่านทันทีหลังยิง'
                    : 'Type English words to blast targets, morph your rocket with combos, and hear spoken pronunciation.'}
                </p>
              </div>
              <div className="text-right text-xs text-slate-300 tabular-nums shrink-0">
                <div>High Score: {activeProfile.rocketStats?.highScore?.toLocaleString() || 0}</div>
                <div>Best WPM: {activeProfile.rocketStats?.bestWpm || 0}</div>
              </div>
            </div>

            {/* Category Selection */}
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-slate-300">
                {isTh ? '1. เลือกหมวดคำศัพท์' : '1. Choose Vocabulary Category'}
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {ROCKET_CATEGORIES.map((cat) => {
                  const active = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`px-3 py-2 rounded-xl border text-left flex items-center gap-2 text-xs transition-colors cursor-pointer ${
                        active
                          ? 'bg-cyan-600/25 border-cyan-400 text-white font-semibold'
                          : 'bg-slate-900/90 border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[17px] text-cyan-400 shrink-0" aria-hidden="true">
                        {cat.icon}
                      </span>
                      <span className="truncate">{isTh ? cat.labelTh : cat.labelEn}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Difficulty & Arcade/Chill Mode */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-slate-300">
                  {isTh ? '2. ระดับความยากคำศัพท์' : '2. Difficulty Tier'}
                </span>
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-900 border border-slate-800">
                  {(
                    [
                      { id: 'easy', th: 'ง่าย', en: 'Easy' },
                      { id: 'medium', th: 'ปานกลาง', en: 'Medium' },
                      { id: 'hard', th: 'ยาก', en: 'Hard' },
                    ] as const
                  ).map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setDifficulty(d.id)}
                      className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                        difficulty === d.id
                          ? 'bg-cyan-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {isTh ? d.th : d.en}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-slate-300">
                  {isTh ? '3. รูปแบบการบิน' : '3. Flight Mode'}
                </span>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-900 border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setChillMode(false)}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold cursor-pointer ${
                      !chillMode ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {isTh ? 'อาร์เคด (75 วิ)' : 'Arcade (75s)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setChillMode(true)}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold cursor-pointer ${
                      chillMode ? 'bg-emerald-400 text-slate-950' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {isTh ? 'ฝึกชิลไร้ดาเมจ' : 'Chill No-Damage'}
                  </button>
                </div>
              </div>
            </div>

            {/* Assist & Accessibility Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setShowThaiHint((v) => !v)}
                className={`px-3 py-2 rounded-xl border text-xs text-left cursor-pointer ${
                  showThaiHint
                    ? 'bg-slate-800 border-cyan-400/70 text-white'
                    : 'bg-slate-900 border-slate-800 text-slate-400'
                }`}
              >
                {showThaiHint ? '✓ ' : ''}
                {isTh ? 'แสดงคำแปลไทยใต้คำศัพท์' : 'Show Thai Hints'}
              </button>
              <button
                type="button"
                onClick={() => setShowTouchKeys((v) => !v)}
                className={`px-3 py-2 rounded-xl border text-xs text-left cursor-pointer ${
                  showTouchKeys
                    ? 'bg-slate-800 border-cyan-400/70 text-white'
                    : 'bg-slate-900 border-slate-800 text-slate-400'
                }`}
              >
                {showTouchKeys ? '✓ ' : ''}
                {isTh ? 'ปุ่มตัวอักษรเสริมสำหรับมือถือ' : 'Mobile Touch Keys'}
              </button>
              <button
                type="button"
                onClick={() => setSpeakAfterBlast((v) => !v)}
                className={`px-3 py-2 rounded-xl border text-xs text-left cursor-pointer ${
                  speakAfterBlast
                    ? 'bg-slate-800 border-cyan-400/70 text-white'
                    : 'bg-slate-900 border-slate-800 text-slate-400'
                }`}
              >
                {speakAfterBlast ? '✓ ' : ''}
                {isTh ? 'อ่านออกเสียงคำหลังยิง' : 'Speak Blasted Words'}
              </button>
              <button
                type="button"
                onClick={() => patchActiveAccessibility({ readerPacing: !readerPacing })}
                className={`px-3 py-2 rounded-xl border text-xs text-left cursor-pointer ${
                  readerPacing
                    ? 'bg-emerald-950/70 border-emerald-400 text-emerald-100'
                    : 'bg-slate-900 border-slate-800 text-slate-400'
                }`}
              >
                {readerPacing ? '✓ ' : ''}
                {isTh ? 'โหมดอ่านสบาย 0.75x (สำหรับผู้พิการทางหู)' : 'Reader Pacing 0.75x (Slower Flow)'}
              </button>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-medium text-slate-200 cursor-pointer"
              >
                {isTh ? 'กลับสู่เมือง' : 'Back to Town'}
              </button>
              <button
                type="button"
                onClick={startNewRun}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-sky-500 hover:brightness-110 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-500/25 inline-flex items-center gap-2 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  rocket_launch
                </span>
                <span>{isTh ? 'จุดระเบิดปล่อยจรวด!' : 'Launch Rocket!'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pause Overlay */}
      {phase === 'paused' && (
        <div className="relative z-30 flex-1 flex items-center justify-center p-4 bg-slate-950/65">
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-700 p-6 text-center flex flex-col gap-3">
            <h2 className="font-display text-xl font-bold text-white">
              {isTh ? 'พักการบินชั่วคราว' : 'Mission Paused'}
            </h2>
            <button
              type="button"
              onClick={() => setPhase('playing')}
              className="w-full py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-bold text-sm cursor-pointer"
            >
              {isTh ? 'บินต่อ' : 'Resume Flight'}
            </button>
            <button
              type="button"
              onClick={finishMission}
              className="w-full py-2.5 rounded-xl bg-slate-800 text-slate-200 font-medium text-sm cursor-pointer"
            >
              {isTh ? 'จบภารกิจและดูสรุปผล' : 'Finish & View Summary'}
            </button>
          </div>
        </div>
      )}

      {/* Post-Round Arcade & Learning Summary */}
      {phase === 'summary' && summaryData && (
        <div className="relative z-30 flex-1 overflow-y-auto p-4 flex items-center justify-center">
          <div className="w-full max-w-2xl rounded-2xl bg-slate-950/95 border border-slate-800 p-5 sm:p-6 shadow-2xl flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                  {isTh ? 'สรุปผลการบินจรวดคำศัพท์' : 'Flight Mission Summary'}
                </h2>
                <p className="text-xs text-cyan-300 mt-0.5 tabular-nums">
                  +{summaryData.rewardExp} EXP · +{summaryData.rewardCoins} Coins ·{' '}
                  {isTh ? 'บันทึกเข้าคลัง SRS แล้ว' : 'Synced to SRS Deck'}
                </p>
              </div>
              <span className="font-mono text-2xl font-extrabold text-amber-400 tabular-nums">
                {summaryData.score.toLocaleString()}
              </span>
            </div>

            {/* 4-Metric Tabular Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-[11px] text-slate-400">{isTh ? 'คำที่ยิงสำเร็จ' : 'Words Blasted'}</div>
                <div className="font-mono text-xl font-bold text-white tabular-nums mt-0.5">
                  {summaryData.wordsBlasted}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-[11px] text-slate-400">{isTh ? 'ความเร็ว (WPM)' : 'Typing Speed'}</div>
                <div className="font-mono text-xl font-bold text-cyan-300 tabular-nums mt-0.5">
                  {summaryData.wpm} WPM
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-[11px] text-slate-400">{isTh ? 'ความแม่นยำ' : 'Accuracy'}</div>
                <div className="font-mono text-xl font-bold text-emerald-300 tabular-nums mt-0.5">
                  {summaryData.accuracyPct}%
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-[11px] text-slate-400">{isTh ? 'คอมโบสูงสุด' : 'Max Combo'}</div>
                <div className="font-mono text-xl font-bold text-amber-300 tabular-nums mt-0.5">
                  {summaryData.maxCombo}x
                </div>
              </div>
            </div>

            {/* Words Needing Review */}
            <div className="flex flex-col gap-2">
              <h3 className="text-xs font-semibold text-slate-300">
                {isTh
                  ? `คำศัพท์ที่ควรทบทวน (${summaryData.reviewWords.length} คำ)`
                  : `Words to Review (${summaryData.reviewWords.length})`}
              </h3>
              {summaryData.reviewWords.length === 0 ? (
                <div className="p-3 rounded-xl bg-emerald-950/35 border border-emerald-700/40 text-xs text-emerald-200">
                  {isTh
                    ? 'ยอดเยี่ยมมาก! รอบนี้ไม่มีคำศัพท์ที่หลุดเลย'
                    : 'Flawless flight! No missed words this round.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                  {summaryData.reviewWords.map((rw) => (
                    <div
                      key={rw.word}
                      className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-display font-bold text-sm text-white truncate">
                          {rw.word}
                        </div>
                        <div className="text-[11px] text-slate-300 truncate">
                          {rw.karaokeTh} · {rw.th}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          speakBlastedWord(rw.word, activeProfile.audioPreferences.accent, true)
                        }
                        aria-label={`Listen to ${rw.word}`}
                        className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-cyan-600 flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          volume_up
                        </span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs sm:text-sm font-medium text-slate-200 cursor-pointer"
              >
                {isTh ? 'กลับเมือง Lingua Town' : 'Return to Town'}
              </button>
              <button
                type="button"
                onClick={() => setPhase('setup')}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs sm:text-sm font-medium text-white cursor-pointer"
              >
                {isTh ? 'เปลี่ยนหมวดคำศัพท์' : 'Change Settings'}
              </button>
              <button
                type="button"
                onClick={startNewRun}
                className="px-5 py-2 rounded-xl bg-cyan-500 hover:brightness-110 text-xs sm:text-sm font-bold text-slate-950 cursor-pointer"
              >
                {isTh ? 'บินอีกครั้ง!' : 'Fly Again!'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
