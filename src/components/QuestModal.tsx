import { useEffect, useMemo, useRef, useState } from 'react';
import { EasyListenBar } from './EasyListenBar';
import { RoleplaySimulator } from './RoleplaySimulator';
import { SafeImage } from './SafeImage';
import { useGame } from '../context/GameContext';
import { STITCH_IMAGES } from '../data/assets';
import { LINGUA_QUESTS, VOCAB_DICTIONARY } from '../data/curriculum';
import { ROLEPLAY_SCENARIOS } from '../data/roleplayScenarios';
import { VOCAB_ATLAS_ENTRIES } from '../data/vocabAtlas';
import type { LessonQuestion, NpcId, QuestDefinition, VocabCategoryId } from '../types/game';
import {
  isSpeechRecognitionAvailable,
  scoreSpokenMatch,
  speakEasyEnglish,
  startSpeechRecognitionOnce,
} from '../utils/speechTools';

interface QuestModalProps {
  quest: QuestDefinition | null;
  onSelectQuest?: (q: QuestDefinition) => void;
  onClose: () => void;
}

const NPC_CATEGORY_MAP: Record<NpcId, VocabCategoryId> = {
  emma: 'academy',
  leo: 'cafe',
  maya: 'park',
  may: 'market',
  arthur: 'station',
  alice: 'clinic',
  mayor: 'directions',
};

function deterministicShuffle<T>(items: T[], seedStr: string): T[] {
  const copy = [...items];
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  for (let i = copy.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function QuestModal({ quest, onSelectQuest, onClose }: QuestModalProps) {
  const {
    activeProfile,
    updateActiveAccessibility,
    emitSoundRadar,
    completeQuest,
    uiLanguage,
    showToast,
  } = useGame();
  const [modalMode, setModalMode] = useState<'quest' | 'roleplay'>('quest');
  const [stage, setStage] = useState<'greeting' | 'lesson' | 'complete'>('greeting');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [feedbackState, setFeedbackState] = useState<'none' | 'correct' | 'try-again'>('none');
  const [showZoneWords, setShowZoneWords] = useState(false);

  // Sentence-order state
  const [placedBankIndices, setPlacedBankIndices] = useState<number[]>([]);

  // Word-match state
  const [selectedEnId, setSelectedEnId] = useState<string | null>(null);
  const [matchedPairIds, setMatchedPairIds] = useState<string[]>([]);
  const [matchWrongFlash, setMatchWrongFlash] = useState(false);

  // Speak-practice state
  const [listeningMic, setListeningMic] = useState(false);
  const [spokenResult, setSpokenResult] = useState<{
    transcript: string;
    scorePct: number;
    errorReason?: string;
  } | null>(null);
  const stopMicRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      stopMicRef.current?.();
    };
  }, []);

  const currentQuestion: LessonQuestion | undefined = quest?.questions[questionIndex];
  const mode = currentQuestion?.mode || 'multiple-choice';

  const shuffledOrderTokens = useMemo(() => {
    if (!currentQuestion?.orderedTokens) return [];
    const indexed = currentQuestion.orderedTokens.map((tok, idx) => ({ tok, origIdx: idx }));
    return deterministicShuffle(indexed, `${currentQuestion.id}-order`);
  }, [currentQuestion]);

  const shuffledMatchTh = useMemo(() => {
    if (!currentQuestion?.matchPairs) return [];
    return deterministicShuffle(currentQuestion.matchPairs, `${currentQuestion.id}-match`);
  }, [currentQuestion]);

  const zoneAtlasWords = useMemo(() => {
    if (!quest) return [];
    const cat = NPC_CATEGORY_MAP[quest.npcId] || 'greetings';
    return VOCAB_ATLAS_ENTRIES.filter((entry) => entry.category === cat);
  }, [quest]);

  const matchingRoleplay = useMemo(() => {
    if (!quest) return undefined;
    return ROLEPLAY_SCENARIOS.find((s) => s.npcId === quest.npcId);
  }, [quest]);

  if (!quest) return null;

  const isTh = uiLanguage === 'th';
  const isDeafMode = activeProfile.accessibility.deafFriendlyMode;

  const lookupMeaning = (phrase: string) => {
    const atlasMatch = VOCAB_ATLAS_ENTRIES.find(
      (e) => e.word.toLowerCase() === phrase.toLowerCase()
    );
    if (atlasMatch) {
      return { th: atlasMatch.th, pos: atlasMatch.partOfSpeech };
    }
    const dictMatch = VOCAB_DICTIONARY[phrase];
    return { th: dictMatch?.th, pos: undefined };
  };

  const resetQuestionInteractions = () => {
    stopMicRef.current?.();
    setListeningMic(false);
    setSelectedOptionId(null);
    setFeedbackState('none');
    setPlacedBankIndices([]);
    setSelectedEnId(null);
    setMatchedPairIds([]);
    setMatchWrongFlash(false);
    setSpokenResult(null);
  };

  const switchQuest = (nextQuest: QuestDefinition) => {
    resetQuestionInteractions();
    setModalMode('quest');
    setStage('greeting');
    setQuestionIndex(0);
    setShowZoneWords(false);
    onSelectQuest?.(nextQuest);
  };

  const toggleDeafMode = () => {
    const nextDeaf = !isDeafMode;
    updateActiveAccessibility({
      ...activeProfile.accessibility,
      deafFriendlyMode: nextDeaf,
      visualCaptions: nextDeaf ? true : activeProfile.accessibility.visualCaptions,
    });
    showToast(
      nextDeaf
        ? isTh
          ? 'เปิดโหมดผู้พิการทางการได้ยินแล้ว (มีคำแปลและผ่านข้อเสียงด้วยภาพอัตโนมัติ)'
          : 'Deaf-Friendly Visual Mode enabled'
        : isTh
        ? 'ปิดโหมดผู้พิการทางการได้ยินแล้ว'
        : 'Deaf-Friendly Visual Mode disabled'
    );
  };

  const speakQuick = (text: string) => {
    if (!activeProfile.accessibility.soundEnabled) return;
    speakEasyEnglish(text, activeProfile.audioPreferences, {
      silentVisualOnly: isDeafMode && !activeProfile.accessibility.soundEnabled,
    });
  };

  const handleChooseOption = (optionId: string, isCorrect: boolean) => {
    setSelectedOptionId(optionId);
    if (isCorrect && currentQuestion) {
      setFeedbackState('correct');
      speakQuick(currentQuestion.wordOrPhrase);
      emitSoundRadar({
        category: 'hit',
        direction: 'center',
        labelTh: `✓ คำตอบถูกต้อง: ${currentQuestion.wordOrPhrase}`,
        labelEn: `✓ Correct: ${currentQuestion.wordOrPhrase}`,
        subText: currentQuestion.karaokeTh
          ? `อ่านว่า "${currentQuestion.karaokeTh}"`
          : undefined,
      });
    } else {
      setFeedbackState('try-again');
      emitSoundRadar({
        category: 'danger',
        direction: 'center',
        labelTh: '✕ ยังไม่ตรง ลองเลือกใหม่อีกครั้ง',
        labelEn: '✕ Try another option',
      });
    }
  };

  const handleCheckSentenceOrder = () => {
    if (!currentQuestion?.orderedTokens) return;
    const built = placedBankIndices.map((bankIdx) => shuffledOrderTokens[bankIdx]?.tok || '');
    const target = currentQuestion.orderedTokens;
    const isExact =
      built.length === target.length && built.every((w, i) => w === target[i]);
    if (isExact) {
      setFeedbackState('correct');
      speakQuick(currentQuestion.wordOrPhrase);
      emitSoundRadar({
        category: 'hit',
        direction: 'center',
        labelTh: '✓ เรียงประโยคถูกต้อง!',
        labelEn: '✓ Sentence order matched!',
        subText: currentQuestion.wordOrPhrase,
      });
    } else {
      setFeedbackState('try-again');
      emitSoundRadar({
        category: 'danger',
        direction: 'center',
        labelTh: '✕ ลำดับคำยังไม่ตรง ลองเรียงใหม่',
        labelEn: '✕ Order mismatch—try rearranging',
      });
    }
  };

  const handleSelectMatchTh = (thPairId: string) => {
    if (!selectedEnId || !currentQuestion?.matchPairs) return;
    if (selectedEnId === thPairId) {
      const nextMatched = Array.from(new Set([...matchedPairIds, thPairId]));
      setMatchedPairIds(nextMatched);
      setSelectedEnId(null);
      setMatchWrongFlash(false);
      if (nextMatched.length === currentQuestion.matchPairs.length) {
        setFeedbackState('correct');
        speakQuick(currentQuestion.wordOrPhrase);
        emitSoundRadar({
          category: 'reward',
          direction: 'center',
          labelTh: '✦ จับคู่คำศัพท์ครบทุกคู่แล้ว!',
          labelEn: '✦ All vocabulary pairs matched!',
        });
      } else {
        emitSoundRadar({
          category: 'hit',
          direction: 'center',
          labelTh: '✓ จับคู่ถูกต้อง!',
          labelEn: '✓ Pair matched!',
        });
      }
    } else {
      setMatchWrongFlash(true);
      setSelectedEnId(null);
      emitSoundRadar({
        category: 'danger',
        direction: 'center',
        labelTh: '✕ คู่นี้ยังไม่ตรงกัน',
        labelEn: '✕ Pair mismatch',
      });
    }
  };

  const handleStartMic = () => {
    if (!currentQuestion) return;
    if (!isSpeechRecognitionAvailable()) {
      setSpokenResult({
        transcript: '',
        scorePct: 0,
        errorReason: 'unsupported',
      });
      return;
    }

    setSpokenResult(null);
    setListeningMic(true);
    stopMicRef.current = startSpeechRecognitionOnce(
      activeProfile.audioPreferences.accent,
      (transcript) => {
        const res = scoreSpokenMatch(transcript, currentQuestion.wordOrPhrase);
        setSpokenResult({ transcript, scorePct: res.scorePct });
        if (res.scorePct >= 50) {
          setFeedbackState('correct');
          emitSoundRadar({
            category: 'voice',
            direction: 'center',
            labelTh: `✓ จับเสียงพูดผ่าน (${res.scorePct}%): "${transcript}"`,
            labelEn: `✓ Speech matched (${res.scorePct}%): "${transcript}"`,
          });
        } else {
          setFeedbackState('try-again');
          emitSoundRadar({
            category: 'danger',
            direction: 'center',
            labelTh: `✕ ได้ยิน "${transcript}" (${res.scorePct}%) ลองพูดอีกครั้ง`,
            labelEn: `✕ Heard "${transcript}" (${res.scorePct}%) — try again`,
          });
        }
      },
      (reason) => {
        setSpokenResult({ transcript: '', scorePct: 0, errorReason: reason });
      },
      () => {
        setListeningMic(false);
      }
    );
  };

  const handleRhythmPracticePass = () => {
    if (!currentQuestion) return;
    speakEasyEnglish(currentQuestion.wordOrPhrase, activeProfile.audioPreferences, {
      forceSlowRate: 0.7,
      forceWordByWord: true,
      silentVisualOnly: isDeafMode && !activeProfile.accessibility.soundEnabled,
    });
    setFeedbackState('correct');
  };

  const handleDeafVisualSkipPass = () => {
    if (!currentQuestion) return;
    setFeedbackState('correct');
  };

  const handleNextQuestion = () => {
    resetQuestionInteractions();
    if (questionIndex + 1 < quest.questions.length) {
      setQuestionIndex((i) => i + 1);
    } else {
      const words = [
        ...quest.questions.map((q) => q.wordOrPhrase),
        ...zoneAtlasWords.slice(0, 3).map((w) => w.word),
      ];
      completeQuest(quest.id, quest.rewardExp, quest.rewardCoins, words);
      setStage('complete');
      showToast(
        isTh
          ? `สำเร็จภารกิจ! ได้รับ +${quest.rewardExp} EXP และ +${quest.rewardCoins} Coins`
          : `Quest complete! +${quest.rewardExp} EXP & +${quest.rewardCoins} Coins`
      );
    }
  };

  const npcPortrait =
    quest.npcId === 'emma'
      ? STITCH_IMAGES.npcEmmaPortrait
      : quest.npcId === 'leo' || quest.npcId === 'arthur'
      ? STITCH_IMAGES.avatarTonkla
      : quest.npcId === 'mayor'
      ? STITCH_IMAGES.explorerFull
      : STITCH_IMAGES.avatarNamo;

  const modeBadgeLabel = () => {
    if (!currentQuestion) return 'Lesson';
    if (mode === 'sentence-order') return isTh ? 'เรียงประโยค (Sentence Order)' : 'Sentence Order';
    if (mode === 'word-match') return isTh ? 'จับคู่คำศัพท์ (Word Match)' : 'Word Match';
    if (mode === 'listen-pick')
      return isDeafMode
        ? isTh
          ? 'โหมดภาพแทนการฟัง (Deaf-Friendly)'
          : 'Visual Reading Mode'
        : isTh
        ? 'ฟังเสียงเลือกคำตอบ (Listening)'
        : 'Easy Listening';
    if (mode === 'speak-practice')
      return isDeafMode
        ? isTh
          ? 'ฝึกจังหวะคำแบบภาพ (Deaf-Friendly)'
          : 'Visual Rhythm Practice'
        : isTh
        ? 'ฝึกพูดออกเสียง (Speaking)'
        : 'Speak Practice';
    return currentQuestion.type === 'grammar'
      ? 'Grammar'
      : currentQuestion.type === 'conversation'
      ? 'Conversation'
      : 'Vocabulary';
  };

  const currentMeaning: { th?: string; pos?: string } = currentQuestion
    ? lookupMeaning(currentQuestion.wordOrPhrase)
    : {};

  return (
    <div
      className="fixed inset-0 z-40 bg-dark-navy/45 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quest-dialog-title"
    >
      <div className="w-full max-w-2xl rounded-3xl glass-panel shadow-2xl p-4 sm:p-5 md:p-6 flex flex-col gap-3.5 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <SafeImage
              src={npcPortrait}
              alt={quest.npcName}
              className="w-11 h-11 md:w-12 md:h-12 rounded-full object-cover border-2 border-secondary-mint shrink-0"
              fallbackIcon="person"
            />
            <div className="min-w-0">
              <h3 id="quest-dialog-title" className="font-title text-title-md text-on-surface truncate">
                {quest.npcName} · {isTh ? quest.npcRoleTh : quest.npcRoleEn}
              </h3>
              <span className="font-label text-label-sm text-secondary">
                {quest.locationName} · {quest.cefrLevel}
                {quest.isBoss ? ' · Boss Quiz' : ''}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Quick Deaf-Friendly Toggle */}
            <button
              type="button"
              onClick={toggleDeafMode}
              title={isTh ? 'สลับโหมดผู้พิการทางการได้ยิน' : 'Toggle Deaf-Friendly Mode'}
              className={`min-h-9 px-2.5 py-1 rounded-full font-label text-label-sm inline-flex items-center gap-1 border cursor-pointer transition-colors ${
                isDeafMode
                  ? 'bg-tertiary text-on-tertiary border-tertiary shadow-sm'
                  : 'bg-white/80 text-on-surface-variant border-outline-variant hover:border-tertiary'
              }`}
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                hearing_disabled
              </span>
              <span className="hidden sm:inline">
                {isDeafMode
                  ? isTh
                    ? 'โหมดภาพ: เปิด'
                    : 'Deaf Mode: ON'
                  : isTh
                  ? 'โหมดผู้พิการทางหู'
                  : 'Deaf Mode'}
              </span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label={isTh ? 'ปิดหน้าต่างสนทนา' : 'Close dialog'}
              className="w-9 h-9 rounded-full bg-surface-container hover:bg-surface-container-high flex items-center justify-center shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                close
              </span>
            </button>
          </div>
        </div>

        {/* Chapter Quick Switcher + Extra Zone Vocabulary Bank Toggle */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          {stage === 'greeting' && onSelectQuest ? (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 max-w-full">
              {LINGUA_QUESTS.map((q) => {
                const isCurrent = q.id === quest.id;
                const isDone = activeProfile.completedQuests.includes(q.id);
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => switchQuest(q)}
                    className={`px-2.5 py-1 rounded-lg font-label text-label-sm whitespace-nowrap shrink-0 border cursor-pointer transition-colors ${
                      isCurrent
                        ? 'bg-primary text-on-primary border-primary'
                        : isDone
                        ? 'bg-mint-container/60 text-on-secondary-container border-secondary/30'
                        : 'bg-surface-container text-on-surface-variant border-outline-variant hover:border-sky-blue'
                    }`}
                  >
                    {isTh ? `บท ${q.chapter}` : `Ch.${q.chapter}`} ({q.cefrLevel})
                  </button>
                );
              })}
            </div>
          ) : (
            <span className="font-label text-label-sm text-on-surface-variant">
              {isTh ? quest.titleTh : quest.titleEn}
            </span>
          )}

          <button
            type="button"
            onClick={() => setShowZoneWords((s) => !s)}
            className={`px-3 py-1 rounded-full font-headline text-label-sm inline-flex items-center gap-1 border cursor-pointer whitespace-nowrap ${
              showZoneWords
                ? 'bg-secondary text-on-secondary border-secondary'
                : 'bg-sky-container text-primary border-outline-variant hover:border-primary'
            }`}
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              menu_book
            </span>
            <span>
              {showZoneWords
                ? isTh
                  ? 'ซ่อนคลังคำโซนนี้'
                  : 'Hide Zone Words'
                : isTh
                ? `คำศัพท์ประจำโซน (${zoneAtlasWords.length} คำ)`
                : `Zone Vocab (${zoneAtlasWords.length})`}
            </span>
          </button>
        </div>

        {/* Rich Zone Vocabulary Knowledge Drawer */}
        {showZoneWords && (
          <div className="rounded-2xl bg-white/80 border border-outline-variant p-3 flex flex-col gap-2 max-h-60 overflow-y-auto">
            <div className="flex items-center justify-between">
              <span className="font-headline text-label-sm text-primary">
                {isTh
                  ? `คลังความรู้คำศัพท์โซน ${quest.locationName} (กดฟังเสียงพร้อมคำแปลได้ทุกคำ)`
                  : `${quest.locationName} Vocabulary Knowledge`}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {zoneAtlasWords.map((entry) => (
                <div
                  key={entry.word}
                  className="rounded-xl bg-surface-container p-2.5 border border-outline-variant/60 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-accent text-title-md text-on-surface truncate">
                        {entry.word}
                      </span>
                      <span className="font-label text-[11px] text-primary">
                        ({entry.cefrLevel})
                      </span>
                    </div>
                    <span className="font-body text-label-sm text-on-surface-variant block truncate">
                      {entry.th} · &ldquo;{entry.karaokeTh}&rdquo;
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      speakEasyEnglish(entry.word, activeProfile.audioPreferences, {
                        silentVisualOnly: isDeafMode && !activeProfile.accessibility.soundEnabled,
                      })
                    }
                    aria-label={`ฟังคำว่า ${entry.word}`}
                    className="w-9 h-9 rounded-full bg-primary-container text-primary flex items-center justify-center shrink-0 hover:brightness-95 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      volume_up
                    </span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Mode Switcher when NPC has Real-Life Branching Roleplay Scenario */}
        {matchingRoleplay && (
          <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-surface-container border border-outline-variant">
            <button
              type="button"
              onClick={() => setModalMode('quest')}
              className={`min-h-9 px-3 py-1 rounded-xl font-headline text-label-sm cursor-pointer transition-colors ${
                modalMode === 'quest'
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {isTh ? 'ภารกิจบทเรียน (Quest)' : 'Main Quest'}
            </button>
            <button
              type="button"
              onClick={() => setModalMode('roleplay')}
              className={`min-h-9 px-3 py-1 rounded-xl font-headline text-label-sm inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                modalMode === 'roleplay'
                  ? 'bg-tertiary text-on-tertiary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                forum
              </span>
              <span>
                {isTh ? 'บทสนทนาจำลอง (Roleplay)' : 'Real-Life Roleplay'}
              </span>
              {activeProfile.completedRoleplays.includes(matchingRoleplay.id) && (
                <span className="text-[11px]">✓</span>
              )}
            </button>
          </div>
        )}

        {modalMode === 'roleplay' && matchingRoleplay ? (
          <RoleplaySimulator
            key={matchingRoleplay.id}
            scenario={matchingRoleplay}
            npcName={quest.npcName}
            onFinish={onClose}
          />
        ) : (
          <>
            {/* Stage 1: Greeting */}
            {stage === 'greeting' && (
              <>
                <EasyListenBar
                  text={quest.greetingEn}
                  meaningTh={quest.greetingTh}
                  toneTag={isTh ? 'ทักทายประจำโซน' : 'Zone Greeting'}
                  labelTh="ฟังเสียงทักทาย"
                  labelEn="Hear Greeting"
                />
                <p className="font-body text-body-md text-on-surface-variant px-1">
                  {quest.greetingTh}
                </p>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-outline-variant/60">
              <span className="font-label text-label-sm text-on-surface-variant">
                {quest.questions.length}{' '}
                {isTh ? 'กิจกรรมหลากหลาย • ไม่มีหักคะแนน' : 'interactive steps • zero penalty'}
              </span>
              <button
                type="button"
                onClick={() => setStage('lesson')}
                className="min-h-11 px-5 py-2 rounded-full bg-primary text-on-primary font-headline text-label-lg hover:brightness-110 cursor-pointer"
              >
                {isTh
                  ? `เริ่มภารกิจ (+${quest.rewardExp} EXP · +${quest.rewardCoins} Coins)`
                  : `Start Quest (+${quest.rewardExp} EXP · +${quest.rewardCoins} Coins)`}
              </button>
            </div>
          </>
        )}

        {/* Stage 2: Interactive Multi-Mode Lesson */}
        {stage === 'lesson' && currentQuestion && (
          <>
            <div className="flex items-center justify-between text-label-sm">
              <span className="font-headline text-tertiary">{modeBadgeLabel()}</span>
              <span className="font-accent text-primary tabular-nums">
                {questionIndex + 1} / {quest.questions.length}
              </span>
            </div>

            <div className="rounded-xl bg-surface-container p-3.5 flex flex-col gap-1.5">
              <p className="font-accent text-title-md text-on-surface">{currentQuestion.promptEn}</p>
              <p className="font-body text-body-md text-on-surface-variant">{currentQuestion.promptTh}</p>
            </div>

            {/* Easy Listen Bar prominently shown for Listening / Speaking / Deaf Mode */}
            {(mode === 'listen-pick' || mode === 'speak-practice' || isDeafMode) && (
              <EasyListenBar
                text={currentQuestion.wordOrPhrase}
                phonetic={currentQuestion.phonetic}
                karaokeTh={currentQuestion.karaokeTh}
                meaningTh={currentMeaning.th}
                partOfSpeech={currentMeaning.pos}
                labelTh={mode === 'listen-pick' ? 'กดฟังโจทย์เสียง' : 'ฟังตัวอย่างสำเนียง'}
                labelEn={mode === 'listen-pick' ? 'Play Listening Prompt' : 'Hear Pronunciation'}
              />
            )}

            {/* Deaf-Friendly Auto-Adapt & Instant Visual Pass Banner for Audio-Dependent Modes */}
            {isDeafMode &&
              (mode === 'listen-pick' || mode === 'speak-practice') &&
              feedbackState !== 'correct' && (
                <div className="rounded-2xl bg-purple-container/80 border border-tertiary/40 p-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <span className="font-headline text-label-sm text-tertiary block">
                      {isTh
                        ? 'โหมดผู้พิการทางการได้ยิน: อ่านความหมายและจังหวะภาพแทนการฟัง/พูด'
                        : 'Deaf-Friendly Visual Mode: Learn via visual rhythm & meaning'}
                    </span>
                    <span className="font-body text-label-sm text-on-surface-variant">
                      {isTh
                        ? 'คุณสามารถเลือกคำตอบจากคำแปลด้านล่าง หรือกดผ่านด้วยโหมดภาพอัตโนมัติได้เลย'
                        : 'Pick from the translated options below or complete immediately in Visual Mode'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleDeafVisualSkipPass}
                    className="min-h-9 px-3.5 py-1.5 rounded-full bg-tertiary text-on-tertiary font-headline text-label-sm shrink-0 hover:brightness-110 cursor-pointer"
                  >
                    {isTh ? 'ผ่านข้อเสียงด้วยโหมดภาพ' : 'Complete in Visual Mode'}
                  </button>
                </div>
              )}

            {/* Mode A & B: Multiple Choice / Listen & Pick */}
            {(mode === 'multiple-choice' || mode === 'listen-pick') && (
              <div className="flex flex-col gap-2">
                {currentQuestion.options.map((opt) => {
                  const isSelected = selectedOptionId === opt.id;
                  let styleClass =
                    'border-outline-variant bg-surface-container-low hover:border-sky-blue';
                  if (isSelected && feedbackState === 'correct') {
                    styleClass = 'border-secondary bg-secondary-container/60';
                  } else if (isSelected && feedbackState === 'try-again') {
                    styleClass = 'border-accent-coral bg-coral-container';
                  }
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleChooseOption(opt.id, opt.isCorrect)}
                      className={`w-full text-left p-3 rounded-xl border-2 flex items-center justify-between gap-3 transition-colors cursor-pointer ${styleClass}`}
                    >
                      <div className="flex flex-col">
                        <span className="font-accent text-title-md text-on-surface">{opt.text}</span>
                        <span className="font-body text-label-sm text-on-surface-variant">
                          {opt.subtextTh}
                        </span>
                      </div>
                      {isSelected && feedbackState === 'correct' && (
                        <span className="inline-flex items-center gap-1 font-accent text-label-sm font-bold text-secondary shrink-0">
                          <span>✓</span>
                          <span className="material-symbols-outlined" aria-hidden="true">
                            check_circle
                          </span>
                        </span>
                      )}
                      {isSelected && feedbackState === 'try-again' && (
                        <span className="inline-flex items-center gap-1 font-accent text-label-sm font-bold text-error shrink-0">
                          <span>✕</span>
                          <span className="material-symbols-outlined" aria-hidden="true">
                            refresh
                          </span>
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Mode C: Sentence Builder (Word Ordering) */}
            {mode === 'sentence-order' && currentQuestion.orderedTokens && (
              <div className="flex flex-col gap-3">
                <div className="min-h-14 rounded-xl border-2 border-dashed border-sky-blue bg-surface-container p-3 flex flex-wrap items-center gap-2">
                  {placedBankIndices.length === 0 ? (
                    <span className="font-body text-label-sm text-on-surface-variant">
                      {isTh
                        ? 'แตะคำด้านล่างตามลำดับเพื่อสร้างประโยค...'
                        : 'Tap words below in order to build the sentence...'}
                    </span>
                  ) : (
                    placedBankIndices.map((bankIdx, pos) => (
                      <button
                        key={`placed-${pos}-${bankIdx}`}
                        type="button"
                        onClick={() => {
                          setFeedbackState('none');
                          setPlacedBankIndices((prev) => prev.filter((_, idx) => idx !== pos));
                        }}
                        className="px-3 py-1 rounded-lg bg-primary text-on-primary font-accent text-title-md cursor-pointer"
                      >
                        {shuffledOrderTokens[bankIdx]?.tok}
                      </button>
                    ))
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {shuffledOrderTokens.map((item, bankIdx) => {
                    const used = placedBankIndices.includes(bankIdx);
                    return (
                      <button
                        key={`bank-${bankIdx}-${item.origIdx}`}
                        type="button"
                        disabled={used}
                        onClick={() => {
                          setFeedbackState('none');
                          setPlacedBankIndices((prev) => [...prev, bankIdx]);
                        }}
                        className={`px-3 py-1.5 rounded-xl border font-accent text-title-md transition-colors ${
                          used
                            ? 'bg-surface-container text-on-surface-variant/40 border-outline-variant/40 cursor-default'
                            : 'bg-surface-container-low border-outline-variant hover:border-primary text-on-surface cursor-pointer'
                        }`}
                      >
                        {item.tok}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPlacedBankIndices([]);
                      setFeedbackState('none');
                    }}
                    className="min-h-9 px-3.5 py-1 rounded-full bg-surface-container text-on-surface-variant hover:bg-surface-container-high font-label text-label-sm cursor-pointer"
                  >
                    {isTh ? 'ล้างคำตอบ' : 'Clear'}
                  </button>
                  <button
                    type="button"
                    disabled={placedBankIndices.length !== currentQuestion.orderedTokens.length}
                    onClick={handleCheckSentenceOrder}
                    className="min-h-9 px-5 py-1.5 rounded-full bg-primary text-on-primary disabled:opacity-45 font-headline text-label-sm cursor-pointer"
                  >
                    {isTh ? 'ตรวจประโยค' : 'Check Sentence'}
                  </button>
                </div>
              </div>
            )}

            {/* Mode D: Word Matching */}
            {mode === 'word-match' && currentQuestion.matchPairs && (
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-2">
                    <span className="font-label text-label-sm text-primary">English</span>
                    {currentQuestion.matchPairs.map((pair) => {
                      const matched = matchedPairIds.includes(pair.id);
                      const selected = selectedEnId === pair.id;
                      return (
                        <button
                          key={pair.id}
                          type="button"
                          disabled={matched}
                          onClick={() => {
                            setMatchWrongFlash(false);
                            setSelectedEnId(pair.id);
                          }}
                          className={`p-2.5 rounded-xl border-2 text-left font-accent text-title-md flex items-center justify-between gap-2 cursor-pointer ${
                            matched
                              ? 'border-secondary bg-secondary-container/60 text-on-secondary-container'
                              : selected
                              ? 'border-primary bg-primary-container text-on-primary-container'
                              : 'border-outline-variant bg-surface-container-low hover:border-sky-blue'
                          }`}
                        >
                          <span>{pair.en}</span>
                          {matched && (
                            <span className="material-symbols-outlined text-secondary text-title-md" aria-hidden="true">
                              check_circle
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-col gap-2">
                    <span className="font-label text-label-sm text-secondary">
                      {isTh ? 'ความหมายภาษาไทย' : 'Thai Meaning'}
                    </span>
                    {shuffledMatchTh.map((pair) => {
                      const matched = matchedPairIds.includes(pair.id);
                      return (
                        <button
                          key={`th-${pair.id}`}
                          type="button"
                          disabled={matched || !selectedEnId}
                          onClick={() => handleSelectMatchTh(pair.id)}
                          className={`p-2.5 rounded-xl border-2 text-left font-body text-body-md transition-colors ${
                            matched
                              ? 'border-secondary bg-secondary-container/60 text-on-secondary-container'
                              : selectedEnId
                              ? 'border-outline-variant bg-surface-container-low hover:border-secondary cursor-pointer'
                              : 'border-outline-variant/60 bg-surface-container text-on-surface-variant'
                          }`}
                        >
                          {pair.th}
                        </button>
                      );
                    })}
                  </div>
                </div>
                {matchWrongFlash && (
                  <p className="font-body text-label-sm text-error">
                    {isTh
                      ? 'คู่นี้ยังไม่ตรงกัน ลองเลือกคำภาษาอังกฤษแล้วจับคู่ใหม่นะครับ'
                      : 'Those two do not match yet—pick an English word and try again!'}
                  </p>
                )}
              </div>
            )}

            {/* Mode E: Speak Pronunciation Practice */}
            {mode === 'speak-practice' && (
              <div className="flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  {!isDeafMode && (
                    <button
                      type="button"
                      onClick={handleStartMic}
                      disabled={listeningMic}
                      className={`min-h-11 px-4 py-2 rounded-full font-headline text-label-lg inline-flex items-center gap-2 cursor-pointer ${
                        listeningMic
                          ? 'bg-accent-coral text-dark-navy'
                          : 'bg-primary text-on-primary hover:brightness-110'
                      }`}
                    >
                      <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                        {listeningMic ? 'graphic_eq' : 'mic'}
                      </span>
                      <span>
                        {listeningMic
                          ? isTh
                            ? 'กำลังฟังเสียงของคุณ...'
                            : 'Listening...'
                          : isTh
                          ? 'กดเพื่อพูด (Mic)'
                          : 'Tap to Speak'}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleRhythmPracticePass}
                    className="min-h-11 px-4 py-2 rounded-full bg-surface-container border border-outline-variant hover:bg-primary-container font-label text-label-sm text-on-surface cursor-pointer"
                  >
                    {isDeafMode
                      ? isTh
                        ? 'แสดงจังหวะคำแบบภาพและบันทึกผล'
                        : 'Play Visual Beat & Complete'
                      : isTh
                      ? 'ไม่สะดวกใช้ไมค์? ฝึกอ่านตามจังหวะช้า'
                      : 'Practice slow rhythm'}
                  </button>
                </div>

                {spokenResult && (
                  <div className="rounded-xl bg-surface-container border border-outline-variant p-3 text-body-md">
                    {spokenResult.errorReason ? (
                      <span className="text-on-surface-variant">
                        {spokenResult.errorReason === 'unsupported'
                          ? isTh
                            ? 'เบราว์เซอร์นี้ไม่รองรับไมโครโฟน กดปุ่มฝึกตามจังหวะเพื่อไปต่อได้เลยค่ะ'
                            : 'Speech recognition unavailable—use slow rhythm mode.'
                          : isTh
                          ? 'ไม่ได้ยินเสียงชัดเจน ลองพูดใกล้ไมค์อีกครั้ง หรือใช้โหมดฝึกตามจังหวะค่ะ'
                          : 'Could not catch speech clearly—try slow rhythm mode.'}
                      </span>
                    ) : (
                      <div className="flex flex-col gap-1">
                        <span className="font-label text-label-sm text-on-surface-variant">
                          {isTh ? 'ระบบได้ยินว่า:' : 'Recognized:'}{' '}
                          <strong className="font-accent text-on-surface">
                            &ldquo;{spokenResult.transcript}&rdquo;
                          </strong>
                        </span>
                        <span className="font-accent text-label-sm text-primary tabular-nums">
                          {isTh
                            ? `ความแม่นยำคำสำคัญ: ${spokenResult.scorePct}%`
                            : `Accuracy: ${spokenResult.scorePct}%`}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Shared Lesson Feedback Banner */}
            {feedbackState === 'correct' && (
              <div className="rounded-xl bg-mint-container/70 border border-secondary/30 p-3 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="text-body-md text-on-secondary-container">
                    <span className="font-headline block">
                      {isTh ? 'ยอดเยี่ยมมาก! (Great job!)' : 'Great job!'}
                    </span>
                    <span className="font-body text-label-sm">
                      {isTh ? currentQuestion.explanationTh : currentQuestion.explanationEn}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleNextQuestion}
                    className="min-h-[40px] px-4 py-1.5 rounded-full bg-secondary text-on-secondary font-headline text-label-lg shrink-0 cursor-pointer"
                  >
                    {questionIndex + 1 < quest.questions.length
                      ? isTh
                        ? 'ข้อถัดไป'
                        : 'Next'
                      : isTh
                      ? 'รับรางวัล!'
                      : 'Claim Reward'}
                  </button>
                </div>
                {mode !== 'listen-pick' && mode !== 'speak-practice' && !isDeafMode && (
                  <EasyListenBar
                    text={currentQuestion.wordOrPhrase}
                    phonetic={currentQuestion.phonetic}
                    karaokeTh={currentQuestion.karaokeTh}
                    meaningTh={currentMeaning.th}
                    labelTh="ฟังประโยคซ้ำ"
                    labelEn="Hear Answer"
                    compact
                  />
                )}
              </div>
            )}

            {feedbackState === 'try-again' && (
              <div className="rounded-xl bg-reward-container p-3 font-body text-body-md text-on-surface">
                {isTh
                  ? 'ใกล้แล้วค่ะ! ลองอ่านคำอธิบายหรือสลับคำตอบใหม่อีกครั้งได้เลย (ไม่มีหักคะแนน)'
                  : 'Almost! Check the meaning or try another option—no points lost.'}
              </div>
            )}
          </>
        )}

        {/* Stage 3: Quest Complete Celebration */}
        {stage === 'complete' && (
          <div className="flex flex-col items-center text-center gap-3 py-2">
            <div className="w-16 h-16 rounded-full bg-reward-container border-2 border-reward-yellow flex items-center justify-center">
              <span className="material-symbols-outlined text-4xl text-warning" aria-hidden="true">
                emoji_events
              </span>
            </div>
            <h4 className="font-headline text-headline-md text-on-surface">
              {isTh ? 'ภารกิจสำเร็จแล้ว!' : 'Quest Completed!'}
            </h4>
            <p className="font-body text-body-md text-on-surface-variant">
              {isTh ? quest.titleTh : quest.titleEn}
            </p>
            <div className="flex items-center gap-3">
              <span className="px-4 py-1.5 rounded-full bg-primary-container text-primary font-accent text-title-md tabular-nums">
                +{quest.rewardExp} EXP
              </span>
              <span className="px-4 py-1.5 rounded-full bg-reward-container text-warning font-accent text-title-md tabular-nums">
                +{quest.rewardCoins} Coins
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="mt-2 min-h-11 px-7 py-2 rounded-full bg-primary text-on-primary font-headline text-label-lg cursor-pointer"
            >
              {isTh ? 'ออกสำรวจเมืองต่อ' : 'Keep Exploring'}
            </button>
          </div>
        )}
          </>
        )}
      </div>
    </div>
  );
}
