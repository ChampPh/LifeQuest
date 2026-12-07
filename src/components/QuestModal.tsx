import { useState } from 'react';
import { SafeImage } from './SafeImage';
import { useGame } from '../context/GameContext';
import { STITCH_IMAGES } from '../data/assets';
import type { QuestDefinition } from '../types/game';

interface QuestModalProps {
  quest: QuestDefinition | null;
  onClose: () => void;
}

export function QuestModal({ quest, onClose }: QuestModalProps) {
  const { activeProfile, completeQuest, uiLanguage, showToast } = useGame();
  const [stage, setStage] = useState<'greeting' | 'lesson' | 'complete'>('greeting');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [feedbackState, setFeedbackState] = useState<'none' | 'correct' | 'try-again'>('none');

  if (!quest) return null;

  const isTh = uiLanguage === 'th';
  const currentQuestion = quest.questions[questionIndex];

  const speakPhrase = (text: string) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'en-US';
      utter.rate = 0.92;
      window.speechSynthesis.speak(utter);
    }
  };

  const handleChooseOption = (optionId: string, isCorrect: boolean) => {
    setSelectedOptionId(optionId);
    if (isCorrect) {
      setFeedbackState('correct');
      if (activeProfile.accessibility.soundEnabled) {
        speakPhrase(currentQuestion.wordOrPhrase);
      }
    } else {
      setFeedbackState('try-again');
    }
  };

  const handleNextQuestion = () => {
    if (questionIndex + 1 < quest.questions.length) {
      setQuestionIndex((i) => i + 1);
      setSelectedOptionId(null);
      setFeedbackState('none');
    } else {
      const words = quest.questions.map((q) => q.wordOrPhrase);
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
      : quest.npcId === 'leo'
      ? STITCH_IMAGES.avatarTonkla
      : STITCH_IMAGES.avatarNamo;

  return (
    <div
      className="fixed inset-0 z-40 bg-dark-navy/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quest-dialog-title"
    >
      <div className="w-full max-w-xl rounded-2xl bg-surface-container-low border-2 border-sky-blue shadow-2xl p-5 md:p-gutter-lg flex flex-col gap-4">
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <SafeImage
              src={npcPortrait}
              alt={quest.npcName}
              className="w-12 h-12 md:w-14 md:h-14 rounded-full object-cover border-2 border-secondary-mint shrink-0"
              fallbackIcon="person"
            />
            <div className="min-w-0">
              <h3 id="quest-dialog-title" className="font-title text-title-md text-on-surface truncate">
                {quest.npcName} • {isTh ? quest.npcRoleTh : quest.npcRoleEn}
              </h3>
              <span className="font-label text-label-sm text-secondary">
                {activeProfile.accessibility.visualCaptions
                  ? isTh
                    ? 'คำบรรยายภาษาไทยเปิดอยู่'
                    : 'Bilingual captions active'
                  : quest.locationName}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างสนทนา"
            className="w-10 h-10 rounded-full bg-surface-container hover:bg-surface-container-high flex items-center justify-center shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        {/* Stage 1: Greeting (Matches Stitch Dialogue Card) */}
        {stage === 'greeting' && (
          <>
            <div className="rounded-xl bg-surface-container p-4 flex flex-col gap-1.5">
              <div className="flex items-start justify-between gap-2">
                <p className="font-accent text-body-lg text-on-surface">
                  &ldquo;{quest.greetingEn}&rdquo;
                </p>
                <button
                  type="button"
                  onClick={() => speakPhrase(quest.greetingEn)}
                  aria-label="ฟังเสียงภาษาอังกฤษ"
                  className="w-9 h-9 rounded-full bg-primary-container text-primary flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    volume_up
                  </span>
                </button>
              </div>
              <p className="font-body text-body-md text-on-surface-variant">{quest.greetingTh}</p>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="font-label text-label-sm text-on-surface-variant">
                {quest.questions.length} {isTh ? 'กิจกรรมสั้นๆ • ไม่มีหักคะแนน' : 'quick steps • zero penalty'}
              </span>
              <button
                type="button"
                onClick={() => setStage('lesson')}
                className="min-h-12 px-5 py-2.5 rounded-full bg-primary text-on-primary font-headline text-label-lg hover:brightness-110 cursor-pointer"
              >
                {isTh ? `รับภารกิจ (+${quest.rewardExp} EXP)` : `Start Quest (+${quest.rewardExp} EXP)`}
              </button>
            </div>
          </>
        )}

        {/* Stage 2: Interactive Lesson Question */}
        {stage === 'lesson' && currentQuestion && (
          <>
            <div className="flex items-center justify-between text-label-sm">
              <span className="px-2.5 py-0.5 rounded-full bg-purple-container text-on-tertiary-container font-headline">
                {currentQuestion.type === 'vocab'
                  ? 'Vocabulary'
                  : currentQuestion.type === 'grammar'
                  ? 'Grammar'
                  : 'Conversation'}
              </span>
              <span className="font-accent text-primary tabular-nums">
                {questionIndex + 1} / {quest.questions.length}
              </span>
            </div>

            <div className="rounded-xl bg-surface-container p-4 flex flex-col gap-1.5">
              <div className="flex items-start justify-between gap-2">
                <p className="font-accent text-title-md text-on-surface">{currentQuestion.promptEn}</p>
                <button
                  type="button"
                  onClick={() => speakPhrase(currentQuestion.wordOrPhrase)}
                  aria-label="ฟังเสียงคำตอบตัวอย่าง"
                  className="w-9 h-9 rounded-full bg-primary-container text-primary flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    volume_up
                  </span>
                </button>
              </div>
              <p className="font-body text-body-md text-on-surface-variant">{currentQuestion.promptTh}</p>
            </div>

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
                    className={`w-full text-left p-3.5 rounded-xl border-2 flex items-center justify-between gap-3 transition-colors cursor-pointer ${styleClass}`}
                  >
                    <div className="flex flex-col">
                      <span className="font-accent text-title-md text-on-surface">{opt.text}</span>
                      <span className="font-body text-label-sm text-on-surface-variant">
                        {opt.subtextTh}
                      </span>
                    </div>
                    {isSelected && feedbackState === 'correct' && (
                      <span className="material-symbols-outlined text-secondary" aria-hidden="true">
                        check_circle
                      </span>
                    )}
                    {isSelected && feedbackState === 'try-again' && (
                      <span className="material-symbols-outlined text-error" aria-hidden="true">
                        refresh
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {feedbackState === 'correct' && (
              <div className="rounded-xl bg-mint-container/70 border border-secondary/30 p-3 flex items-center justify-between gap-3">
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
                  className="min-h-[44px] px-5 py-2 rounded-full bg-secondary text-on-secondary font-headline text-label-lg shrink-0 cursor-pointer"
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
            )}

            {feedbackState === 'try-again' && (
              <div className="rounded-xl bg-reward-container p-3 font-body text-body-md text-on-surface">
                {isTh
                  ? 'ยังไม่ใช่นะคะ ลองเลือกคำตอบใหม่อีกครั้งได้เลย (ไม่มีหักคะแนน!)'
                  : 'Almost! Feel free to try another option—no points lost.'}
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
              className="mt-2 min-h-12 px-7 py-2.5 rounded-full bg-primary text-on-primary font-headline text-label-lg cursor-pointer"
            >
              {isTh ? 'ออกสำรวจเมืองต่อ' : 'Keep Exploring'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
