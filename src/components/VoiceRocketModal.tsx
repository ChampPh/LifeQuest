import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { QuickAccessibilityControl } from './QuickAccessibilityControl';
import { useGame } from '../context/GameContext';
import {
  getVoiceStageConfig,
  ROCKET_VOCAB_BANK,
  VOICE_ROCKET_STAGES,
} from '../data/rocketVocab';
import {
  createRocketSpaceEngine,
  type RocketMorphTier,
  type RocketSpaceEngineApi,
} from '../three/rocketSpaceScene';
import type { VoiceRocketStageDef } from '../types/game';
import {
  playLaserBlast,
  playMeteorHit,
  playPowerUpFanfare,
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

interface VoiceRocketModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface StageWordItem {
  id: string;
  word: string;
  th: string;
  karaokeTh: string;
  cefrLevel: string;
  isBoss: boolean;
}

interface SummaryResultState {
  stageNumber: number;
  stageTitleTh: string;
  stageTitleEn: string;
  cleared: boolean;
  starsEarned: number;
  score: number;
  wordsSpoken: number;
  totalWords: number;
  accuracyPct: number;
  maxCombo: number;
  spokenWords: StageWordItem[];
  reviewWords: StageWordItem[];
  rewardExp: number;
  rewardCoins: number;
}

const MAX_SHIELDS = 3;

function getVoiceMorphTier(combo: number): RocketMorphTier {
  if (combo >= 8) return 3;
  if (combo >= 5) return 2;
  if (combo >= 3) return 1;
  return 0;
}

function getVoiceMorphLabel(tier: RocketMorphTier, isTh: boolean): { label: string; badgeClass: string } {
  if (tier === 3) {
    return {
      label: isTh ? 'ซูเปอร์โนวา ⚡' : 'Sonic Nova ⚡',
      badgeClass: 'bg-purple-950/90 border-purple-400/70 text-purple-200',
    };
  }
  if (tier === 2) {
    return {
      label: isTh ? 'ออร่าทองคำ ✨' : 'Solar Gold ✨',
      badgeClass: 'bg-amber-950/90 border-amber-400/70 text-amber-200',
    };
  }
  if (tier === 1) {
    return {
      label: isTh ? 'พลังคลื่นเสียง 🔥' : 'Aurora Flame 🔥',
      badgeClass: 'bg-emerald-950/90 border-emerald-400/70 text-emerald-200',
    };
  }
  return {
    label: isTh ? 'พร้อมทะยาน' : 'Standard',
    badgeClass: 'bg-slate-900/90 border-slate-600/70 text-slate-200',
  };
}

function buildStagePlaylist(stage: VoiceRocketStageDef): StageWordItem[] {
  const regulars: StageWordItem[] = stage.words.map((w, idx) => ({
    id: `w-${stage.stageNumber}-${idx}`,
    word: w.word,
    th: w.th,
    karaokeTh: w.karaokeTh,
    cefrLevel: w.cefrLevel,
    isBoss: false,
  }));
  regulars.push({
    id: `boss-${stage.stageNumber}`,
    word: stage.bossWord.word,
    th: stage.bossWord.th,
    karaokeTh: stage.bossWord.karaokeTh,
    cefrLevel: stage.bossWord.cefrLevel,
    isBoss: true,
  });
  return regulars;
}

export function VoiceRocketModal({ isOpen, onClose }: VoiceRocketModalProps) {
  const {
    activeProfile,
    recordVoiceRocketRun,
    uiLanguage,
    updateAudioPreferences,
    emitSoundRadar,
    patchActiveAccessibility,
  } = useGame();
  const isTh = uiLanguage === 'th';
  const a11y = activeProfile.accessibility;
  const deafFriendly = a11y.deafFriendlyMode;
  const readerPacing = a11y.readerPacing;
  const highContrast = a11y.highContrast;

  const voiceStats = activeProfile.voiceRocketStats;
  const highestUnlocked = Math.max(1, voiceStats?.highestUnlockedStage || 1);

  const [phase, setPhase] = useState<'setup' | 'playing' | 'paused' | 'summary'>('setup');
  const [selectedStageNum, setSelectedStageNum] = useState<number>(highestUnlocked);
  const [showThaiHint, setShowThaiHint] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(activeProfile.accessibility.soundEnabled);
  const [speakEchoEnabled, setSpeakEchoEnabled] = useState(true);

  // Mic & Speech state
  const speechSupported = useMemo(() => isVoiceRecognitionSupported(), []);
  const meterSupported = useMemo(() => isMicMeterSupported(), []);
  const [micActive, setMicActive] = useState(true);
  const [isListening, setIsListening] = useState(false);
  const [micPermissionError, setMicPermissionError] = useState<string | null>(null);
  const [micLevel, setMicLevel] = useState(0);
  const [testingMicSetup, setTestingMicSetup] = useState(false);

  // Flight state
  const [playlist, setPlaylist] = useState<StageWordItem[]>([]);
  const [wordIndex, setWordIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [shields, setShields] = useState(MAX_SHIELDS);
  const [wordTimeLeft, setWordTimeLeft] = useState(18);
  const [wordDuration, setWordDuration] = useState(18);
  const [heardText, setHeardText] = useState('');
  const [nearMissMsg, setNearMissMsg] = useState<string | null>(null);
  const [blastFlash, setBlastFlash] = useState<StageWordItem | null>(null);
  const [hitFlash, setHitFlash] = useState(false);
  const [fallbackTapMode, setFallbackTapMode] = useState(!speechSupported);
  const [summaryData, setSummaryData] = useState<SummaryResultState | null>(null);

  // Refs for game loop & controllers
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<RocketSpaceEngineApi | null>(null);
  const voiceLoopRef = useRef<ContinuousVoiceLoopController | null>(null);
  const micMeterRef = useRef<MicLevelController | null>(null);
  const setupMeterRef = useRef<MicLevelController | null>(null);

  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const playlistRef = useRef(playlist);
  playlistRef.current = playlist;
  const wordIndexRef = useRef(wordIndex);
  wordIndexRef.current = wordIndex;
  const stageConfigRef = useRef<VoiceRocketStageDef>(getVoiceStageConfig(selectedStageNum));
  const scoreRef = useRef(score);
  scoreRef.current = score;
  const comboRef = useRef(combo);
  comboRef.current = combo;
  const maxComboRef = useRef(maxCombo);
  maxComboRef.current = maxCombo;
  const shieldsRef = useRef(shields);
  shieldsRef.current = shields;
  const spokenListRef = useRef<StageWordItem[]>([]);
  const missedListRef = useRef<StageWordItem[]>([]);
  const transitionLockRef = useRef(false);
  const attemptsOnCurrentWordRef = useRef(0);
  const totalAttemptsRef = useRef(0);
  const advanceTimerRef = useRef(0);
  const echoStopTimerRef = useRef(0);

  const currentStageConfig = useMemo(
    () => getVoiceStageConfig(selectedStageNum),
    [selectedStageNum]
  );

  // Sync stage choice when modal opens
  useEffect(() => {
    if (!isOpen) return;
    setSelectedStageNum(Math.max(1, activeProfile.voiceRocketStats?.highestUnlockedStage || 1));
    setPhase('setup');
    setSoundEnabled(activeProfile.accessibility.soundEnabled);
    setFallbackTapMode(!speechSupported || activeProfile.accessibility.deafFriendlyMode);
    setMicPermissionError(null);
  }, [
    isOpen,
    activeProfile.accessibility.soundEnabled,
    activeProfile.accessibility.deafFriendlyMode,
    activeProfile.voiceRocketStats?.highestUnlockedStage,
    speechSupported,
  ]);

  // Setup screen mic tester toggle
  const stopSetupMicTest = useCallback(() => {
    if (setupMeterRef.current) {
      setupMeterRef.current.stop();
      setupMeterRef.current = null;
    }
    setTestingMicSetup(false);
    setMicLevel(0);
  }, []);

  const toggleSetupMicTest = useCallback(async () => {
    if (testingMicSetup) {
      stopSetupMicTest();
      return;
    }
    setMicPermissionError(null);
    setTestingMicSetup(true);
    const ctrl = await createMicLevelMonitor(
      (lvl) => setMicLevel(lvl),
      (err) => {
        setTestingMicSetup(false);
        setMicPermissionError(
          err === 'not-allowed'
            ? isTh
              ? 'กรุณาอนุญาตการใช้ไมโครโฟนในเบราว์เซอร์ หรือใช้โหมดแตะคำตอบแทน'
              : 'Microphone permission denied. Tap mode is still available.'
            : isTh
            ? 'ไม่พบไมโครโฟนบนอุปกรณ์นี้ สามารถใช้โหมดแตะยิงแทนได้'
            : 'No microphone detected. Tap-to-blast mode is available.'
        );
      }
    );
    setupMeterRef.current = ctrl;
  }, [testingMicSetup, stopSetupMicTest, isTh]);

  // Initialize Three.js 3D Voice Rocket scene whenever in flight or summary
  useEffect(() => {
    if (!isOpen || phase === 'setup') return;
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = createRocketSpaceEngine(
      mount,
      activeProfile.graphicsQuality,
      activeProfile.accessibility.reducedMotion,
      'voice'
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

  // Cleanup all audio/mic resources when closing or leaving flight
  const stopFlightAudioAndMic = useCallback(() => {
    window.clearTimeout(advanceTimerRef.current);
    window.clearTimeout(echoStopTimerRef.current);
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

  useEffect(() => {
    if (!isOpen) {
      stopSetupMicTest();
      stopFlightAudioAndMic();
    }
  }, [isOpen, stopSetupMicTest, stopFlightAudioAndMic]);

  const finishStageRun = useCallback(
    (cleared: boolean) => {
      stopFlightAudioAndMic();
      const stageCfg = stageConfigRef.current;
      const total = playlistRef.current.length || 1;
      const spokenWords = spokenListRef.current;
      const reviewWords = missedListRef.current;
      const wordsSpoken = spokenWords.length;
      const ratio = wordsSpoken / total;
      const accuracyPct =
        totalAttemptsRef.current > 0
          ? Math.min(100, Math.round((wordsSpoken / Math.max(wordsSpoken, totalAttemptsRef.current)) * 100))
          : Math.round(ratio * 100);

      let starsEarned = 0;
      if (cleared) {
        if (shieldsRef.current === MAX_SHIELDS && reviewWords.length === 0) starsEarned = 3;
        else if (shieldsRef.current >= 2 || ratio >= 0.8) starsEarned = 2;
        else starsEarned = 1;
      }

      const expScale = cleared ? 1 : Math.max(0.25, ratio * 0.6);
      const rewardExp = Math.round(stageCfg.rewardExp * expScale) + wordsSpoken * 4;
      const rewardCoins = Math.round(stageCfg.rewardCoins * expScale) + starsEarned * 10;

      recordVoiceRocketRun(
        {
          stageNumber: stageCfg.stageNumber,
          stageTitleTh: stageCfg.titleTh,
          starsEarned,
          cleared,
          score: scoreRef.current,
          wordsSpoken,
          totalWords: total,
          accuracyPct,
          maxCombo: maxComboRef.current,
          reviewWords: reviewWords.map((w) => w.word),
        },
        spokenWords.map((w) => w.word),
        rewardExp,
        rewardCoins
      );

      setSummaryData({
        stageNumber: stageCfg.stageNumber,
        stageTitleTh: stageCfg.titleTh,
        stageTitleEn: stageCfg.titleEn,
        cleared,
        starsEarned,
        score: scoreRef.current,
        wordsSpoken,
        totalWords: total,
        accuracyPct,
        maxCombo: maxComboRef.current,
        spokenWords: [...spokenWords],
        reviewWords: [...reviewWords],
        rewardExp,
        rewardCoins,
      });
      setPhase('summary');
    },
    [recordVoiceRocketRun, stopFlightAudioAndMic]
  );

  const getPacedWordSec = useCallback(
    (baseSec: number) => Math.round(baseSec * (readerPacing || deafFriendly ? 1.35 : 1)),
    [readerPacing, deafFriendly]
  );

  const advanceToNextWordOrFinish = useCallback(
    (clearedByBoss: boolean) => {
      const nextIdx = wordIndexRef.current + 1;
      if (clearedByBoss || nextIdx >= playlistRef.current.length) {
        finishStageRun(true);
        return;
      }
      wordIndexRef.current = nextIdx;
      setWordIndex(nextIdx);
      const dur = getPacedWordSec(stageConfigRef.current.timePerWordSec);
      setWordDuration(dur);
      setWordTimeLeft(dur);
      setHeardText('');
      setNearMissMsg(null);
      setBlastFlash(null);
      attemptsOnCurrentWordRef.current = 0;
      transitionLockRef.current = false;
    },
    [finishStageRun, getPacedWordSec]
  );

  const handleCorrectWordBlast = useCallback(
    (item: StageWordItem) => {
      if (transitionLockRef.current || phaseRef.current !== 'playing') return;
      transitionLockRef.current = true;
      totalAttemptsRef.current += 1;

      const nextCombo = comboRef.current + 1;
      comboRef.current = nextCombo;
      setCombo(nextCombo);
      const nextMax = Math.max(maxComboRef.current, nextCombo);
      maxComboRef.current = nextMax;
      setMaxCombo(nextMax);

      const tier = getVoiceMorphTier(nextCombo);
      engineRef.current?.setMorphTier(tier);
      engineRef.current?.setBoostActive(nextCombo >= 4 || item.isBoss);
      engineRef.current?.triggerLaserStrike(
        (Math.random() - 0.5) * 2.2,
        2.1,
        -3.6,
        item.isBoss ? '#F59E0B' : '#10B981'
      );

      const bonus = item.isBoss ? 320 : 120;
      const comboMult = 1 + Math.min(2.0, nextCombo * 0.15);
      const nextScore = scoreRef.current + Math.round(bonus * comboMult);
      scoreRef.current = nextScore;
      setScore(nextScore);

      spokenListRef.current = [...spokenListRef.current, item];
      setBlastFlash(item);
      setNearMissMsg(null);

      if (item.isBoss) {
        playPowerUpFanfare(soundEnabled);
      } else {
        playLaserBlast(soundEnabled, nextCombo);
      }

      emitSoundRadar({
        category: item.isBoss ? 'boss' : 'voice',
        direction: 'center',
        labelTh: item.isBoss
          ? `โค่นบอส "${item.word}" สำเร็จ!`
          : `ยิงเลเซอร์โดนคำว่า ${item.word}`,
        labelEn: item.isBoss ? `Boss "${item.word}" Defeated!` : `Hit: ${item.word}`,
        subText: item.karaokeTh ? `"${item.karaokeTh}" · ${item.th}` : item.th,
      });

      // Pause voice matching briefly while TTS speaks back the word (prevents mobile speaker self-echo)
      if (speakEchoEnabled && soundEnabled) {
        voiceLoopRef.current?.pauseTemporarily(1300);
        echoStopTimerRef.current = window.setTimeout(() => {
          speakBlastedWord(item.word, activeProfile.audioPreferences.accent, true);
        }, 120);
      }

      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = window.setTimeout(() => {
        advanceToNextWordOrFinish(item.isBoss);
      }, 950);
    },
    [
      activeProfile.audioPreferences.accent,
      advanceToNextWordOrFinish,
      emitSoundRadar,
      soundEnabled,
      speakEchoEnabled,
    ]
  );

  const handleWordMissedTimeout = useCallback(
    (item: StageWordItem) => {
      if (transitionLockRef.current || phaseRef.current !== 'playing') return;
      transitionLockRef.current = true;
      totalAttemptsRef.current += 1;

      comboRef.current = 0;
      setCombo(0);
      engineRef.current?.setMorphTier(0);
      engineRef.current?.setBoostActive(false);
      engineRef.current?.triggerRocketHitShake();
      playMeteorHit(soundEnabled);

      emitSoundRadar({
        category: 'danger',
        direction: 'center',
        labelTh: `หมดเวลาคำว่า "${item.word}" · เกราะ -1`,
        labelEn: `Time out on "${item.word}" · Shield -1`,
        subText: item.th,
      });

      const nextShields = Math.max(0, shieldsRef.current - 1);
      shieldsRef.current = nextShields;
      setShields(nextShields);
      setHitFlash(true);
      window.setTimeout(() => setHitFlash(false), 380);

      if (!missedListRef.current.some((m) => m.word === item.word)) {
        missedListRef.current = [...missedListRef.current, item];
      }

      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = window.setTimeout(() => {
        if (nextShields <= 0) {
          finishStageRun(false);
        } else {
          advanceToNextWordOrFinish(false);
        }
      }, 720);
    },
    [advanceToNextWordOrFinish, emitSoundRadar, finishStageRun, soundEnabled]
  );

  const handleManualSkip = useCallback(() => {
    const current = playlistRef.current[wordIndexRef.current];
    if (!current || transitionLockRef.current || phaseRef.current !== 'playing') return;
    transitionLockRef.current = true;
    totalAttemptsRef.current += 1;
    comboRef.current = 0;
    setCombo(0);
    engineRef.current?.setMorphTier(0);
    engineRef.current?.setBoostActive(false);

    if (!missedListRef.current.some((m) => m.word === current.word)) {
      missedListRef.current = [...missedListRef.current, current];
    }

    advanceTimerRef.current = window.setTimeout(() => {
      advanceToNextWordOrFinish(false);
    }, 240);
  }, [advanceToNextWordOrFinish]);

  const handleHearExample = useCallback(() => {
    const current = playlistRef.current[wordIndexRef.current];
    if (!current) return;
    // Prevent phone speaker playback from triggering mic recognition
    voiceLoopRef.current?.pauseTemporarily(1450);
    speakEasyEnglish(current.word, activeProfile.audioPreferences, {
      forceSlowRate: 0.85,
      silentVisualOnly: !soundEnabled,
    });
  }, [activeProfile.audioPreferences, soundEnabled]);

  // Start / Restart stage flight
  const startStageMission = useCallback(
    (stageNum: number) => {
      stopSetupMicTest();
      stopFlightAudioAndMic();

      const cfg = getVoiceStageConfig(stageNum);
      stageConfigRef.current = cfg;
      setSelectedStageNum(cfg.stageNumber);

      const items = buildStagePlaylist(cfg);
      playlistRef.current = items;
      setPlaylist(items);
      wordIndexRef.current = 0;
      setWordIndex(0);

      scoreRef.current = 0;
      setScore(0);
      comboRef.current = 0;
      setCombo(0);
      maxComboRef.current = 0;
      setMaxCombo(0);
      shieldsRef.current = MAX_SHIELDS;
      setShields(MAX_SHIELDS);
      spokenListRef.current = [];
      missedListRef.current = [];
      transitionLockRef.current = false;
      attemptsOnCurrentWordRef.current = 0;
      totalAttemptsRef.current = 0;

      const pacedSec = getPacedWordSec(cfg.timePerWordSec);
      setWordDuration(pacedSec);
      setWordTimeLeft(pacedSec);
      setHeardText('');
      setNearMissMsg(null);
      setBlastFlash(null);
      setSummaryData(null);
      setMicPermissionError(null);
      setMicActive(speechSupported);
      setFallbackTapMode(!speechSupported || deafFriendly);
      setPhase('playing');
    },
    [deafFriendly, getPacedWordSec, speechSupported, stopFlightAudioAndMic, stopSetupMicTest]
  );

  // Manage continuous speech recognition & audio level meter during 'playing' phase
  useEffect(() => {
    if (!isOpen || phase !== 'playing') {
      stopFlightAudioAndMic();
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
            setFallbackTapMode(true);
            setMicPermissionError(
              isTh
                ? 'ไมโครโฟนถูกปิดกั้น — ระบบเปิดปุ่ม "แตะคำศัพท์เพื่อยิง" ให้แล้ว!'
                : 'Microphone blocked — Tap-to-Blast mode enabled!'
            );
          }
        },
        onTranscript: (alternatives, isFinal) => {
          if (cancelled || phaseRef.current !== 'playing' || transitionLockRef.current) return;
          const current = playlistRef.current[wordIndexRef.current];
          if (!current) return;

          setHeardText(alternatives[0] || '');
          const evaluation = evaluateSpokenMatch(alternatives, current.word);
          if (evaluation.matched) {
            handleCorrectWordBlast(current);
          } else if (isFinal) {
            attemptsOnCurrentWordRef.current += 1;
            totalAttemptsRef.current += 1;
            if (evaluation.nearMiss) {
              setNearMissMsg(
                isTh
                  ? `ใกล้เคียงมาก (${evaluation.confidencePct}%) ลองออกเสียง "${current.word}" อีกครั้ง!`
                  : `So close (${evaluation.confidencePct}%)! Say "${current.word}" again.`
              );
            } else {
              setNearMissMsg(
                isTh
                  ? `ได้ยินเป็น "${evaluation.bestHeard}" ลองพูด "${current.word}" ชัดๆ อีกที`
                  : `Heard "${evaluation.bestHeard}" — try saying "${current.word}" clearly.`
              );
            }
          }
        },
      });
      voiceLoopRef.current = loop;
    }

    return () => {
      cancelled = true;
      if (voiceLoopRef.current) {
        voiceLoopRef.current.stop();
        voiceLoopRef.current = null;
      }
      if (micMeterRef.current) {
        micMeterRef.current.stop();
        micMeterRef.current = null;
      }
      setIsListening(false);
    };
  }, [
    isOpen,
    phase,
    micActive,
    speechSupported,
    meterSupported,
    activeProfile.audioPreferences.accent,
    handleCorrectWordBlast,
    stopFlightAudioAndMic,
    isTh,
  ]);

  // Countdown timer per target word + continuous rocket beacon visual sync
  useEffect(() => {
    if (!isOpen || phase !== 'playing') return;

    const timer = window.setInterval(() => {
      if (phaseRef.current !== 'playing') return;
      const current = playlistRef.current[wordIndexRef.current];
      if (!current) return;

      // Keep 3D beacon hovering smoothly ahead of the rocket
      const tNow = performance.now() * 0.0018;
      engineRef.current?.syncDynamicEntities(
        transitionLockRef.current
          ? []
          : [
              {
                id: current.id,
                worldX: Math.sin(tNow) * 0.9,
                worldY: 2.0 + Math.cos(tNow * 1.3) * 0.25,
                worldZ: -3.6,
                isPowerUp: current.isBoss,
                isDanger: false,
                isLocked: true,
              },
            ],
        []
      );

      if (!transitionLockRef.current) {
        setWordTimeLeft((prev) => {
          const next = Math.max(0, prev - 0.1);
          if (next <= 0 && !transitionLockRef.current) {
            handleWordMissedTimeout(current);
          }
          return next;
        });
      }
    }, 100);

    return () => window.clearInterval(timer);
  }, [isOpen, phase, handleWordMissedTimeout]);

  // Tap-to-Blast 3-option fallback choices (for browsers without SpeechRecognition or denied mic)
  const currentTarget = playlist[wordIndex] || null;
  const tapFallbackChoices = useMemo(() => {
    if (!currentTarget) return [];
    const pool = ROCKET_VOCAB_BANK.filter(
      (w) => w.word.toLowerCase() !== currentTarget.word.toLowerCase()
    );
    const seed = currentTarget.word.length + wordIndex * 11;
    const decoys: StageWordItem[] = [];
    for (let i = 0; i < 2; i += 1) {
      const pick = pool[(seed + i * 29) % pool.length];
      decoys.push({
        id: `decoy-${i}-${pick.word}`,
        word: pick.word,
        th: pick.th,
        karaokeTh: pick.karaokeTh,
        cefrLevel: pick.cefrLevel,
        isBoss: false,
      });
    }
    const combined = [currentTarget, ...decoys];
    // Deterministic shuffle per wordIndex
    return combined.sort((a, b) => {
      const ha = (a.word.charCodeAt(0) + wordIndex * 7) % 13;
      const hb = (b.word.charCodeAt(0) + wordIndex * 7) % 13;
      return ha - hb;
    });
  }, [currentTarget, wordIndex]);

  if (!isOpen) return null;

  const morphTier = getVoiceMorphTier(combo);
  const morphInfo = getVoiceMorphLabel(morphTier, isTh);
  const totalWordsInStage = playlist.length || 9;
  const timePct = Math.max(0, Math.min(100, (wordTimeLeft / Math.max(1, wordDuration)) * 100));
  const totalEarnedStars = Object.values(voiceStats?.stageStars || {}).reduce((acc, s) => acc + s, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/95 text-slate-100"
      role="dialog"
      aria-modal="true"
      aria-label={isTh ? 'จรวดพลังเสียงทะลุอวกาศ' : 'Voice Rocket Starfighter'}
    >
      {/* SETUP & 24+ STAGE SELECTOR SCREEN */}
      {phase === 'setup' && (
        <div className="relative flex h-full w-full flex-col overflow-y-auto bg-gradient-to-b from-[#0B0924] via-[#10183A] to-[#081523] px-4 py-5 sm:px-8">
          <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 pb-10">
            {/* Top Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/25 bg-slate-900/90 px-4 py-3.5 shadow-xl">
              <div className="flex items-center gap-3">
                <div className="flex size-12 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-amber-500 text-slate-950 shadow-lg shadow-emerald-500/25">
                  <span className="material-symbols-outlined text-2xl">graphic_eq</span>
                </div>
                <div>
                  <h2 className="text-lg font-extrabold tracking-tight text-white sm:text-xl">
                    {isTh ? 'จรวดพลังเสียงทะลุอวกาศ' : 'Voice Rocket Starfighter'}
                  </h2>
                  <p className="text-xs font-medium text-emerald-300 sm:text-sm">
                    {isTh
                      ? 'พูดคำศัพท์ภาษาอังกฤษใส่ไมค์เพื่อยิงเลเซอร์ผ่านด่านต่อเนื่อง (510+ คำ • 24+ ด่าน)'
                      : 'Speak English words aloud to fire plasma lasers & clear progressive stages'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <QuickAccessibilityControl compact darkSurface />
                <button
                  type="button"
                  onClick={onClose}
                  className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-bold text-slate-200 transition hover:bg-slate-700 whitespace-nowrap cursor-pointer"
                >
                  <span className="material-symbols-outlined text-lg">close</span>
                  <span>{isTh ? 'กลับเข้าเมือง' : 'Exit'}</span>
                </button>
              </div>
            </div>

            {/* Career Stats & Controls Row */}
            <div className="grid gap-4 lg:grid-cols-12">
              {/* Mic Check & Audio Preferences */}
              <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-700/80 bg-slate-900/90 p-4 lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-white sm:text-base">
                      {isTh ? '1. เช็กไมโครโฟน & สำเนียงฝึกพูด' : '1. Microphone & Accent Check'}
                    </h3>
                    <p className="text-xs text-slate-300">
                      {speechSupported
                        ? isTh
                          ? 'รองรับเปิดไมค์พูดต่อเนื่องบนมือถือและคอมพิวเตอร์ ยืดหยุ่นตามสำเนียง'
                          : 'Continuous hands-free speech recognition ready.'
                        : isTh
                        ? 'เบราว์เซอร์นี้ยังไม่รองรับ Speech Recognition — สามารถเล่นผ่านปุ่ม "แตะคำศัพท์เพื่อยิง" ได้ทันที!'
                        : 'Speech recognition unavailable here — Tap-to-Blast mode works seamlessly!'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 p-1">
                    {(['en-US', 'en-GB'] as const).map((acc) => (
                      <button
                        key={acc}
                        type="button"
                        onClick={() => updateAudioPreferences({ accent: acc })}
                        className={`min-h-[36px] rounded-md px-3 text-xs font-bold transition ${
                          activeProfile.audioPreferences.accent === acc
                            ? 'bg-emerald-500 text-slate-950'
                            : 'text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {acc === 'en-US' ? '🇺🇸 US' : '🇬🇧 UK'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Mic Test Meter */}
                <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/90 px-3.5 py-2.5">
                  <button
                    type="button"
                    disabled={!meterSupported}
                    onClick={toggleSetupMicTest}
                    className={`flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                      testingMicSetup
                        ? 'bg-rose-500 text-white'
                        : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50 hover:bg-emerald-500/30'
                    } disabled:opacity-40`}
                  >
                    <span className="material-symbols-outlined text-lg">
                      {testingMicSetup ? 'stop_circle' : 'mic'}
                    </span>
                    <span>
                      {testingMicSetup
                        ? isTh
                          ? 'หยุดทดสอบไมค์'
                          : 'Stop Mic Test'
                        : isTh
                        ? 'ทดสอบไมโครโฟน'
                        : 'Test Microphone'}
                    </span>
                  </button>

                  {/* 12 Audio Spectrum Bars */}
                  <div className="flex flex-1 items-center gap-1 h-8 px-2">
                    {Array.from({ length: 12 }).map((_, i) => {
                      const threshold = (i + 1) / 12;
                      const lit = micLevel >= threshold * 0.72;
                      return (
                        <div
                          key={i}
                          className={`flex-1 rounded-full transition-all duration-75 ${
                            lit
                              ? i >= 9
                                ? 'bg-amber-400 h-7'
                                : 'bg-emerald-400 h-6'
                              : 'bg-slate-800 h-2'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>

                {micPermissionError && (
                  <p className="rounded-lg border border-amber-500/40 bg-amber-950/60 px-3 py-2 text-xs font-semibold text-amber-200">
                    {micPermissionError}
                  </p>
                )}

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setShowThaiHint((v) => !v)}
                    className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                      showThaiHint
                        ? 'border-emerald-400/60 bg-emerald-950/60 text-emerald-200'
                        : 'border-slate-700 bg-slate-800 text-slate-300'
                    }`}
                  >
                    {showThaiHint
                      ? isTh
                        ? '✓ แสดงคำแปล + คำอ่านไทย'
                        : '✓ Thai Meaning & Reading ON'
                      : isTh
                      ? 'ซ่อนคำแปลไทย (ท้าทาย)'
                      : 'Thai Hints OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSpeakEchoEnabled((v) => !v)}
                    className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                      speakEchoEnabled
                        ? 'border-amber-400/60 bg-amber-950/60 text-amber-200'
                        : 'border-slate-700 bg-slate-800 text-slate-300'
                    }`}
                  >
                    {speakEchoEnabled
                      ? isTh
                        ? '🔊 ออกเสียงทวนเมื่อยิงโดน'
                        : '🔊 Echo Word on Hit'
                      : isTh
                      ? '🔇 ปิดเสียงพูดทวน'
                      : '🔇 Echo OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={() => patchActiveAccessibility({ readerPacing: !readerPacing })}
                    className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                      readerPacing || deafFriendly
                        ? 'border-cyan-400/70 bg-cyan-950/60 text-cyan-100'
                        : 'border-slate-700 bg-slate-800 text-slate-300'
                    }`}
                  >
                    {readerPacing || deafFriendly
                      ? isTh
                        ? '✓ โหมดอ่านสบาย + ปุ่มแตะยิง (ผู้พิการทางหู)'
                        : '✓ Reader Pacing + Tap Ready'
                      : isTh
                      ? '⏱️ เพิ่มเวลาคิด (Reader Pace)'
                      : '⏱️ Reader Pacing'}
                  </button>
                </div>
              </div>

              {/* Career Overview & Quick Launch */}
              <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-400/30 bg-gradient-to-br from-slate-900 to-[#141A36] p-4 lg:col-span-5">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                      {isTh ? 'สถิตินักบินพลังเสียง' : 'Voice Pilot Record'}
                    </span>
                    <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-xs font-bold text-amber-200 tabular-nums">
                      ⭐ {totalEarnedStars} {isTh ? 'ดาวสะสม' : 'Stars'}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-2.5">
                      <p className="text-[11px] text-slate-400">{isTh ? 'ปลดล็อกถึงด่าน' : 'Unlocked'}</p>
                      <p className="text-lg font-black text-emerald-300 tabular-nums">
                        {highestUnlocked}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-2.5">
                      <p className="text-[11px] text-slate-400">{isTh ? 'พูดถูกสะสม' : 'Spoken'}</p>
                      <p className="text-lg font-black text-white tabular-nums">
                        {voiceStats?.totalSpokenWords || 0}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-2.5">
                      <p className="text-[11px] text-slate-400">{isTh ? 'แม่นยำสูงสุด' : 'Best Acc.'}</p>
                      <p className="text-lg font-black text-amber-300 tabular-nums">
                        {voiceStats?.bestAccuracy || 0}%
                      </p>
                    </div>
                  </div>
                </div>

                {/* Selected Stage Launch Card */}
                <div className="rounded-xl border border-emerald-400/35 bg-emerald-950/40 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-emerald-300">
                      {currentStageConfig.cefrLevel} • {currentStageConfig.words.length + 1}{' '}
                      {isTh ? 'คำ (รวมบอส)' : 'Words + Boss'}
                    </span>
                    <span className="text-xs font-bold text-amber-300">
                      👑 {currentStageConfig.bossWord.word}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-extrabold text-white">
                    {isTh ? currentStageConfig.titleTh : currentStageConfig.titleEn}
                  </p>
                  <button
                    type="button"
                    onClick={() => startStageMission(selectedStageNum)}
                    className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-400 to-amber-400 px-4 py-3 text-base font-black text-slate-950 shadow-lg shadow-emerald-500/25 transition hover:brightness-105 active:scale-[0.99]"
                  >
                    <span className="material-symbols-outlined text-2xl">rocket_launch</span>
                    <span>
                      {isTh
                        ? `ขึ้นบินลุยด่าน ${selectedStageNum} เลย!`
                        : `Launch Stage ${selectedStageNum}!`}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {/* Stage Selector Grid (Stages 1..24 + Endless Sector if unlocked) */}
            <div className="rounded-2xl border border-slate-700/80 bg-slate-900/90 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-white sm:text-base">
                    {isTh
                      ? '2. เลือกด่านภารกิจ (ผ่านด่านเพื่อปลดล็อกด่านต่อไปเรื่อยๆ)'
                      : '2. Mission Stages (Clear each boss to unlock the next sector)'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {isTh
                      ? 'แต่ละด่านมี 8-9 คำศัพท์หลัก + 1 คำบอสท้ายด่าน ยิ่งพูดคล่องยิ่งได้ 3 ดาว'
                      : 'Each stage features 8-9 vocabulary targets + 1 Boss Word at the end.'}
                  </p>
                </div>
                {highestUnlocked > VOICE_ROCKET_STAGES.length && (
                  <button
                    type="button"
                    onClick={() => startStageMission(highestUnlocked)}
                    className="min-h-[40px] rounded-xl border border-amber-400/60 bg-amber-500/20 px-3.5 py-2 text-xs font-extrabold text-amber-200"
                  >
                    ⚡ {isTh ? `ด่านไร้ขีดจำกัด ${highestUnlocked}` : `Endless Stage ${highestUnlocked}`}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {VOICE_ROCKET_STAGES.map((st) => {
                  const unlocked = st.stageNumber <= highestUnlocked;
                  const stars = voiceStats?.stageStars?.[String(st.stageNumber)] || 0;
                  const selected = selectedStageNum === st.stageNumber;
                  return (
                    <button
                      key={st.stageNumber}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => setSelectedStageNum(st.stageNumber)}
                      className={`flex min-h-[96px] flex-col justify-between rounded-xl border p-3 text-left transition ${
                        !unlocked
                          ? 'cursor-not-allowed border-slate-800 bg-slate-950/60 opacity-50'
                          : selected
                          ? 'border-emerald-400 bg-emerald-950/55 ring-2 ring-emerald-400/40'
                          : 'border-slate-700/80 bg-slate-950/80 hover:border-emerald-400/50 hover:bg-slate-800/80'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-black ${
                            unlocked
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-slate-800 text-slate-500'
                          }`}
                        >
                          {unlocked ? st.cefrLevel : '🔒'}
                        </span>
                        <div className="flex items-center gap-0.5 text-sm">
                          {[1, 2, 3].map((sIdx) => (
                            <span
                              key={sIdx}
                              className={sIdx <= stars ? 'text-amber-400' : 'text-slate-700'}
                            >
                              ★
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="mt-1.5">
                        <p className="line-clamp-1 text-xs font-extrabold text-white sm:text-sm">
                          {isTh ? st.titleTh : st.titleEn}
                        </p>
                        <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-400">
                          Boss: <span className="font-semibold text-amber-300">{st.bossWord.word}</span>
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ACTIVE 3D VOICE FLIGHT & SUMMARY STAGE */}
      {phase !== 'setup' && (
        <div
          className={`relative h-full w-full overflow-hidden bg-[#0B0924] transition-colors ${
            hitFlash ? 'ring-4 ring-inset ring-rose-500/70' : ''
          }`}
        >
          {/* Full-screen 3D Space Canvas */}
          <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

          {/* HUD Overlay during Active Flight */}
          {(phase === 'playing' || phase === 'paused') && currentTarget && (
            <div className="pointer-events-none relative z-10 flex h-full w-full flex-col justify-between p-3 sm:p-5">
              {/* Top Flight Telemetry Bar (opaque high-contrast dark surface, no backdrop-blur) */}
              <div className="pointer-events-auto mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-700/80 bg-slate-950/90 px-3.5 py-2.5 shadow-xl">
                <div className="flex items-center gap-2.5">
                  <span className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-xs font-black text-emerald-300 tabular-nums">
                    {isTh ? `ด่าน ${currentStageConfig.stageNumber}` : `Stage ${currentStageConfig.stageNumber}`}
                  </span>
                  <span className="text-xs font-extrabold text-white sm:text-sm tabular-nums">
                    {isTh
                      ? `คำที่ ${wordIndex + 1}/${totalWordsInStage}`
                      : `Word ${wordIndex + 1}/${totalWordsInStage}`}
                  </span>
                  <span
                    className={`hidden sm:inline-flex rounded-lg border px-2 py-0.5 text-[11px] font-bold ${morphInfo.badgeClass}`}
                  >
                    {morphInfo.label}
                  </span>
                </div>

                {/* Shield Hearts + Combo + Score */}
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-0.5" aria-label="Shields">
                    {Array.from({ length: MAX_SHIELDS }).map((_, i) => (
                      <span
                        key={i}
                        className={`material-symbols-outlined text-lg ${
                          i < shields ? 'text-rose-400' : 'text-slate-700'
                        }`}
                      >
                        favorite
                      </span>
                    ))}
                  </div>
                  <div className="text-right tabular-nums">
                    <span className="text-xs font-bold text-amber-300">x{combo}</span>
                    <span className="mx-1.5 text-slate-600">|</span>
                    <span className="text-sm font-black text-white">{score.toLocaleString()}</span>
                  </div>
                </div>

                {/* Quick Controls */}
                <div className="flex items-center gap-1.5">
                  <QuickAccessibilityControl compact darkSurface />
                  <button
                    type="button"
                    onClick={() => setShowThaiHint((v) => !v)}
                    className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs font-bold text-slate-200 hover:bg-slate-800"
                    title={isTh ? 'เปิด/ปิดคำแปลไทย' : 'Toggle Thai Hint'}
                  >
                    {showThaiHint ? 'TH' : 'EN'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSoundEnabled((s) => !s)}
                    className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                    title={isTh ? 'เปิด/ปิดเสียง' : 'Toggle Sound'}
                  >
                    <span className="material-symbols-outlined text-lg">
                      {soundEnabled ? 'volume_up' : 'volume_off'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhase((p) => (p === 'paused' ? 'playing' : 'paused'))}
                    className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                    title={isTh ? 'พักเกม' : 'Pause'}
                  >
                    <span className="material-symbols-outlined text-lg">
                      {phase === 'paused' ? 'play_arrow' : 'pause'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Center Target Word Card (upper sky, keeping 3D rocket clear below) */}
              <div className="mx-auto mt-2 flex w-full max-w-lg flex-col items-center gap-2.5">
                <div
                  className={`pointer-events-auto w-full rounded-3xl px-5 py-4 text-center shadow-2xl transition-all ${
                    highContrast ? 'border-4' : 'border-2'
                  } ${
                    blastFlash
                      ? 'border-emerald-400 bg-emerald-950/95 scale-[1.03]'
                      : currentTarget.isBoss
                      ? 'border-amber-400 bg-[#1B1035]/95 shadow-amber-500/20'
                      : highContrast
                      ? 'border-amber-300 bg-black'
                      : 'border-emerald-400/70 bg-slate-950/92 shadow-emerald-500/15'
                  }`}
                >
                  {/* Card Badge */}
                  <div className="flex items-center justify-between text-xs font-extrabold">
                    <span
                      className={`rounded-lg px-2.5 py-0.5 ${
                        currentTarget.isBoss
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-emerald-500/20 text-emerald-300'
                      }`}
                    >
                      {currentTarget.isBoss
                        ? isTh
                          ? '♛ บอสท้ายด่าน (BOSS WORD)'
                          : '♛ BOSS TARGET'
                        : `${currentTarget.cefrLevel} • ${
                            deafFriendly
                              ? isTh
                                ? 'พูดหรือแตะคำด้านล่าง'
                                : 'Speak or Tap'
                              : isTh
                              ? 'พูดออกเสียงคำนี้'
                              : 'Speak this word'
                          }`}
                    </span>
                    <span className="text-slate-200 tabular-nums">
                      {wordTimeLeft.toFixed(1)}s
                    </span>
                  </div>

                  {/* Main English Word */}
                  <p className="mt-2 text-4xl font-black tracking-wide text-white sm:text-5xl">
                    {currentTarget.word}
                  </p>

                  {/* Thai Karaoke Syllable Beat & Meaning */}
                  {(showThaiHint || deafFriendly) && (
                    <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5 text-sm">
                      {currentTarget.karaokeTh
                        .split('-')
                        .filter(Boolean)
                        .map((syllable, idx) => (
                          <span
                            key={`${syllable}-${idx}`}
                            className="rounded-lg bg-slate-900 border border-amber-400/40 px-2.5 py-0.5 font-bold text-amber-300"
                          >
                            {syllable}
                          </span>
                        ))}
                      <span className="font-semibold text-emerald-200">{currentTarget.th}</span>
                    </div>
                  )}

                  {/* Countdown Progress Bar */}
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full transition-all duration-100 ${
                        timePct < 30
                          ? 'bg-rose-500'
                          : currentTarget.isBoss
                          ? 'bg-amber-400'
                          : 'bg-emerald-400'
                      }`}
                      style={{ width: `${timePct}%` }}
                    />
                  </div>
                </div>

                {/* Live Recognition Feedback Pill */}
                {blastFlash ? (
                  <div className="rounded-2xl border border-emerald-400 bg-emerald-950/95 px-4 py-2 text-sm font-extrabold text-emerald-200 shadow-lg">
                    🎯 {isTh ? 'ยิงโดนเต็มเปา!' : 'Direct Hit!'} &ldquo;{blastFlash.word}&rdquo; ({blastFlash.th})
                  </div>
                ) : nearMissMsg ? (
                  <div className="rounded-2xl border border-amber-400/70 bg-amber-950/95 px-4 py-2 text-xs font-bold text-amber-200 sm:text-sm">
                    {nearMissMsg}
                  </div>
                ) : heardText ? (
                  <div className="rounded-2xl border border-slate-700 bg-slate-950/90 px-4 py-1.5 text-xs font-semibold text-slate-300">
                    {isTh ? 'ได้ยินเสียง:' : 'Heard:'}{' '}
                    <span className="font-bold text-white">&ldquo;{heardText}&rdquo;</span>
                  </div>
                ) : null}

                {micPermissionError && (
                  <div className="rounded-xl border border-amber-500/50 bg-amber-950/90 px-3 py-1.5 text-xs font-bold text-amber-200">
                    {micPermissionError}
                  </div>
                )}
              </div>

              {/* Bottom Thumb-Zone Control Deck */}
              <div className="pointer-events-auto mx-auto flex w-full max-w-2xl flex-col gap-2.5 pb-1">
                {/* Tap-to-Blast 3-Choice Fallback (visible when mic blocked/unsupported or toggled) */}
                {fallbackTapMode && (
                  <div className="rounded-2xl border border-emerald-400/40 bg-slate-950/95 p-2.5 shadow-xl">
                    <p className="mb-1.5 text-center text-[11px] font-bold text-emerald-300">
                      {isTh
                        ? 'โหมดแตะยิงสำรอง: แตะคำที่ตรงกับเป้าหมายด้านบน'
                        : 'Tap-to-Blast Mode: Tap the matching word'}
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {tapFallbackChoices.map((choice) => (
                        <button
                          key={choice.id}
                          type="button"
                          onClick={() => {
                            if (choice.word.toLowerCase() === currentTarget.word.toLowerCase()) {
                              handleCorrectWordBlast(currentTarget);
                            } else {
                              setNearMissMsg(
                                isTh ? 'ยังไม่ใช่คำนี้ ลองดูคำศัพท์ด้านบนอีกครั้ง!' : 'Not quite! Check the word above.'
                              );
                            }
                          }}
                          className="min-h-[46px] rounded-xl border border-slate-700 bg-slate-900 px-2 py-2 text-xs font-extrabold text-white transition hover:border-emerald-400 hover:bg-emerald-950/60 sm:text-sm"
                        >
                          {choice.word}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Primary 3-Button Thumb Row */}
                <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-slate-700/80 bg-slate-950/92 px-3 py-2.5 shadow-2xl">
                  {/* Hear Example */}
                  <button
                    type="button"
                    onClick={handleHearExample}
                    className="flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-extrabold text-sky-200 transition hover:bg-slate-800 sm:text-sm"
                  >
                    <span className="material-symbols-outlined text-xl">hearing</span>
                    <span>{isTh ? 'ฟังตัวอย่าง' : 'Hear'}</span>
                  </button>

                  {/* Hero Mic Toggle + Live Spectrum */}
                  {speechSupported ? (
                    <button
                      type="button"
                      onClick={() => setMicActive((v) => !v)}
                      className={`flex min-h-[54px] flex-[1.6] items-center justify-center gap-2 rounded-2xl px-4 text-sm font-black shadow-lg transition ${
                        micActive
                          ? isListening
                            ? 'bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 shadow-emerald-500/30'
                            : 'bg-emerald-600 text-white'
                          : 'border border-slate-600 bg-slate-800 text-slate-200'
                      }`}
                    >
                      <span className="material-symbols-outlined text-2xl">
                        {micActive ? 'mic' : 'mic_off'}
                      </span>
                      <span>
                        {micActive
                          ? isListening
                            ? isTh
                              ? 'กำลังฟัง — พูดเลย!'
                              : 'Listening — Speak!'
                            : isTh
                            ? 'เปิดไมค์อยู่...'
                            : 'Starting Mic...'
                          : isTh
                          ? 'กดเปิดไมค์'
                          : 'Tap to Enable Mic'}
                      </span>
                      {/* Live 4-bar equalizer */}
                      {micActive && (
                        <span className="flex items-end gap-0.5 h-4">
                          {[0.25, 0.5, 0.75, 1].map((lvl, idx) => (
                            <span
                              key={idx}
                              className={`w-1 rounded-full transition-all ${
                                micLevel >= lvl * 0.6
                                  ? 'bg-slate-950 h-4'
                                  : 'bg-slate-950/35 h-1.5'
                              }`}
                            />
                          ))}
                        </span>
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setFallbackTapMode((v) => !v)}
                      className="flex min-h-[54px] flex-[1.6] items-center justify-center gap-2 rounded-2xl bg-amber-500 px-4 text-sm font-black text-slate-950"
                    >
                      <span className="material-symbols-outlined text-xl">touch_app</span>
                      <span>{isTh ? 'ใช้ปุ่มแตะยิงคำ' : 'Tap Mode Active'}</span>
                    </button>
                  )}

                  {/* Skip / Toggle Tap Fallback */}
                  <div className="flex flex-1 items-center justify-end gap-1.5">
                    {speechSupported && (
                      <button
                        type="button"
                        onClick={() => setFallbackTapMode((v) => !v)}
                        className="flex min-h-[48px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 px-2.5 text-slate-300 hover:bg-slate-800"
                        title={isTh ? 'สลับปุ่มแตะยิงสำรอง' : 'Toggle Tap Mode'}
                      >
                        <span className="material-symbols-outlined text-xl">touch_app</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleManualSkip}
                      className="flex min-h-[48px] flex-1 items-center justify-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 text-xs font-bold text-slate-300 transition hover:bg-slate-800 sm:text-sm"
                    >
                      <span>{isTh ? 'ข้าม' : 'Skip'}</span>
                      <span className="material-symbols-outlined text-lg">skip_next</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* PAUSE OVERLAY */}
          {phase === 'paused' && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/85 p-4">
              <div className="w-full max-w-sm rounded-3xl border border-slate-700 bg-slate-900 p-6 text-center shadow-2xl">
                <h3 className="text-xl font-black text-white">
                  {isTh ? 'พักการบินชั่วคราว' : 'Mission Paused'}
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  {isTh ? currentStageConfig.titleTh : currentStageConfig.titleEn}
                </p>
                <div className="mt-5 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPhase('playing')}
                    className="min-h-[48px] rounded-xl bg-emerald-500 font-black text-slate-950"
                  >
                    {isTh ? 'พูดลุยต่อเลย!' : 'Resume Flight'}
                  </button>
                  <button
                    type="button"
                    onClick={() => startStageMission(currentStageConfig.stageNumber)}
                    className="min-h-[44px] rounded-xl border border-slate-700 bg-slate-800 text-sm font-bold text-white"
                  >
                    {isTh ? 'เริ่มด่านนี้ใหม่' : 'Restart Stage'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stopFlightAudioAndMic();
                      setPhase('setup');
                    }}
                    className="min-h-[44px] rounded-xl border border-slate-700 bg-slate-950 text-sm font-bold text-slate-300"
                  >
                    {isTh ? 'กลับหน้าเลือกด่าน' : 'Back to Stage Map'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STAGE CLEAR / SUMMARY SCREEN */}
          {phase === 'summary' && summaryData && (
            <div className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto bg-slate-950/90 p-4">
              <div className="w-full max-w-2xl rounded-3xl border border-emerald-400/35 bg-slate-900 p-5 shadow-2xl sm:p-6">
                <div className="text-center">
                  <div className="flex justify-center gap-2 text-4xl">
                    {[1, 2, 3].map((sIdx) => (
                      <span
                        key={sIdx}
                        className={
                          sIdx <= summaryData.starsEarned
                            ? 'text-amber-400 drop-shadow'
                            : 'text-slate-700'
                        }
                      >
                        ★
                      </span>
                    ))}
                  </div>
                  <h3 className="mt-2 text-2xl font-black text-white">
                    {summaryData.cleared
                      ? isTh
                        ? `ผ่าน ${summaryData.stageTitleTh} สำเร็จ!`
                        : `${summaryData.stageTitleEn} Cleared!`
                      : isTh
                      ? 'โล่พลังหมด — มาฝึกใหม่อีกครั้งนะ!'
                      : 'Shields Depleted — Try Again!'}
                  </h3>
                  <p className="mt-1 text-xs font-semibold text-emerald-300">
                    +{summaryData.rewardExp} EXP • +{summaryData.rewardCoins} Coins
                  </p>
                </div>

                {/* Metrics Grid */}
                <div className="mt-4 grid grid-cols-4 gap-2 text-center">
                  <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
                    <p className="text-[11px] text-slate-400">{isTh ? 'คะแนน' : 'Score'}</p>
                    <p className="text-base font-black text-white tabular-nums">
                      {summaryData.score.toLocaleString()}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
                    <p className="text-[11px] text-slate-400">{isTh ? 'พูดผ่าน' : 'Words'}</p>
                    <p className="text-base font-black text-emerald-300 tabular-nums">
                      {summaryData.wordsSpoken}/{summaryData.totalWords}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
                    <p className="text-[11px] text-slate-400">{isTh ? 'แม่นยำ' : 'Accuracy'}</p>
                    <p className="text-base font-black text-amber-300 tabular-nums">
                      {summaryData.accuracyPct}%
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
                    <p className="text-[11px] text-slate-400">{isTh ? 'คอมโบสูงสุด' : 'Max Combo'}</p>
                    <p className="text-base font-black text-sky-300 tabular-nums">
                      x{summaryData.maxCombo}
                    </p>
                  </div>
                </div>

                {/* Words to Practice Review List */}
                {summaryData.reviewWords.length > 0 && (
                  <div className="mt-4 rounded-2xl border border-amber-400/30 bg-amber-950/30 p-3">
                    <p className="text-xs font-extrabold text-amber-300">
                      {isTh ? 'คำที่ควรฝึกพูดเพิ่มเติม (แตะเพื่อฟังตัวอย่าง)' : 'Practice Words (Tap to Hear)'}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {summaryData.reviewWords.map((rw) => (
                        <button
                          key={rw.id}
                          type="button"
                          onClick={() =>
                            speakEasyEnglish(rw.word, activeProfile.audioPreferences, {
                              forceSlowRate: 0.85,
                            })
                          }
                          className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-amber-400/40 bg-slate-950 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
                        >
                          <span className="material-symbols-outlined text-sm text-amber-300">
                            volume_up
                          </span>
                          <span>{rw.word}</span>
                          <span className="text-slate-400">({rw.th})</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Next / Retry Actions */}
                <div className="mt-5 flex flex-wrap gap-2.5">
                  {summaryData.cleared && (
                    <button
                      type="button"
                      onClick={() => startStageMission(summaryData.stageNumber + 1)}
                      className="flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-amber-400 px-4 font-black text-slate-950 shadow-lg"
                    >
                      <span className="material-symbols-outlined text-xl">fast_forward</span>
                      <span>
                        {isTh
                          ? `ลุยด่านถัดไป (ด่าน ${summaryData.stageNumber + 1})`
                          : `Next Stage (${summaryData.stageNumber + 1})`}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => startStageMission(summaryData.stageNumber)}
                    className="min-h-[48px] flex-1 rounded-xl border border-slate-700 bg-slate-800 px-4 text-sm font-extrabold text-white hover:bg-slate-700"
                  >
                    {isTh ? 'เล่นด่านนี้อีกครั้ง' : 'Replay Stage'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhase('setup')}
                    className="min-h-[48px] rounded-xl border border-slate-700 bg-slate-950 px-4 text-sm font-bold text-slate-300 hover:bg-slate-800"
                  >
                    {isTh ? 'เลือกด่าน' : 'Stages'}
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
