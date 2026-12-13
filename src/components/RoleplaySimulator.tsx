import { useState } from 'react';
import { EasyListenBar } from './EasyListenBar';
import { useGame } from '../context/GameContext';
import type { RoleplayChoice, RoleplayScenario } from '../types/game';

interface RoleplaySimulatorProps {
  scenario: RoleplayScenario;
  npcName: string;
  onFinish?: () => void;
}

interface TranscriptEntry {
  turnId: string;
  npcEn: string;
  userEn: string;
  userTh: string;
  toneLabel: string;
}

export function RoleplaySimulator({ scenario, npcName, onFinish }: RoleplaySimulatorProps) {
  const { activeProfile, completeRoleplay, uiLanguage, showToast } = useGame();
  const isTh = uiLanguage === 'th';

  const [turnIndex, setTurnIndex] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<RoleplayChoice | null>(null);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [finished, setFinished] = useState(false);

  const currentTurn = scenario.turns[turnIndex];
  const alreadyCompleted = activeProfile.completedRoleplays.includes(scenario.id);

  const handleChoose = (choice: RoleplayChoice) => {
    setSelectedChoice(choice);
  };

  const handleAdvance = () => {
    if (!currentTurn || !selectedChoice || !selectedChoice.isNatural) return;
    const nextTranscript: TranscriptEntry[] = [
      ...transcript,
      {
        turnId: currentTurn.id,
        npcEn: currentTurn.speakerEn,
        userEn: selectedChoice.textEn,
        userTh: selectedChoice.textTh,
        toneLabel: selectedChoice.toneLabel,
      },
    ];
    setTranscript(nextTranscript);
    setSelectedChoice(null);

    if (turnIndex + 1 < scenario.turns.length) {
      setTurnIndex((idx) => idx + 1);
    } else {
      completeRoleplay(
        scenario.id,
        scenario.rewardExp,
        scenario.rewardCoins,
        scenario.keyWords
      );
      setFinished(true);
      showToast(
        isTh
          ? `ฝึกสนทนาสถานการณ์จริงสำเร็จ! +${alreadyCompleted ? Math.round(scenario.rewardExp * 0.45) : scenario.rewardExp} EXP`
          : `Roleplay complete! +${alreadyCompleted ? Math.round(scenario.rewardExp * 0.45) : scenario.rewardExp} EXP`
      );
    }
  };

  const handleRestart = () => {
    setTurnIndex(0);
    setSelectedChoice(null);
    setTranscript([]);
    setFinished(false);
  };

  if (finished) {
    return (
      <div className="flex flex-col items-center text-center gap-3 py-2">
        <div className="w-14 h-14 rounded-full bg-mint-container border-2 border-secondary flex items-center justify-center">
          <span className="material-symbols-outlined text-3xl text-secondary" aria-hidden="true">
            forum
          </span>
        </div>
        <h4 className="font-headline text-headline-md text-on-surface">
          {isTh ? 'สนทนาสถานการณ์จริงสำเร็จ!' : 'Real-Life Roleplay Complete!'}
        </h4>
        <p className="font-body text-body-md text-on-surface-variant">
          {isTh ? scenario.sceneTitleTh : scenario.sceneTitleEn}
        </p>

        {/* Full Conversation Recap */}
        <div className="w-full rounded-2xl bg-surface-container border border-outline-variant p-3 text-left flex flex-col gap-2 max-h-52 overflow-y-auto">
          <span className="font-headline text-label-sm text-primary">
            {isTh ? 'สรุปบทสนทนาของคุณ (บันทึกคำสำคัญเข้า SRS แล้ว):' : 'Dialogue Recap (Keywords saved to SRS):'}
          </span>
          {transcript.map((item) => (
            <div key={item.turnId} className="rounded-xl bg-white/80 p-2.5 flex flex-col gap-1">
              <span className="font-body text-label-sm text-on-surface-variant">
                <strong>{npcName}:</strong> {item.npcEn}
              </span>
              <span className="font-accent text-label-sm text-secondary">
                <strong>{isTh ? 'คุณ' : 'You'}:</strong> {item.userEn}
              </span>
              <span className="font-body text-[11px] text-on-surface-variant">
                ({item.userTh})
              </span>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={handleRestart}
            className="min-h-10 px-4 py-2 rounded-full bg-surface-container border border-outline-variant text-on-surface font-headline text-label-sm cursor-pointer"
          >
            {isTh ? 'ฝึกซ้ำอีกครั้ง' : 'Replay Scene'}
          </button>
          {onFinish && (
            <button
              type="button"
              onClick={onFinish}
              className="min-h-10 px-6 py-2 rounded-full bg-primary text-on-primary font-headline text-label-sm cursor-pointer"
            >
              {isTh ? 'กลับสู่เมือง Lingua Town' : 'Back to Town'}
            </button>
          )}
        </div>
      </div>
    );
  }

  if (!currentTurn) return null;

  return (
    <div className="flex flex-col gap-3">
      {/* Scenario Header Banner */}
      <div className="rounded-2xl bg-surface-container border border-outline-variant p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-md bg-tertiary text-on-tertiary font-accent text-[11px]">
              {scenario.cefrLevel} Roleplay
            </span>
            <span className="font-title text-title-sm text-on-surface truncate">
              {isTh ? scenario.sceneTitleTh : scenario.sceneTitleEn}
            </span>
          </div>
          <p className="font-body text-label-sm text-on-surface-variant mt-0.5">
            {isTh ? scenario.settingTh : scenario.settingEn}
          </p>
        </div>
        <span className="font-accent text-label-sm text-primary tabular-nums shrink-0">
          {isTh ? `รอบที่ ${turnIndex + 1}/${scenario.turns.length}` : `Turn ${turnIndex + 1}/${scenario.turns.length}`}
        </span>
      </div>

      {/* Previous Turns Transcript Preview */}
      {transcript.length > 0 && (
        <div className="rounded-xl bg-white/60 border border-outline-variant/60 px-3 py-2 flex flex-col gap-1">
          {transcript.map((entry) => (
            <div key={entry.turnId} className="text-[11px] font-body text-on-surface-variant truncate">
              <strong className="text-secondary">{isTh ? 'คุณ:' : 'You:'}</strong> {entry.userEn}
            </div>
          ))}
        </div>
      )}

      {/* NPC Prompt via Deaf-Friendly EasyListenBar */}
      <EasyListenBar
        text={currentTurn.speakerEn}
        meaningTh={currentTurn.speakerTh}
        phonetic={currentTurn.phonetic}
        karaokeTh={currentTurn.karaokeTh}
        toneTag={isTh ? currentTurn.toneTagTh : currentTurn.toneTagEn}
        visualCue={currentTurn.visualCueTh}
        labelTh={`ฟังเสียง ${npcName}`}
        labelEn={`Hear ${npcName}`}
      />

      {/* Branching Choices */}
      <div className="flex flex-col gap-2">
        <span className="font-headline text-label-sm text-on-surface-variant">
          {isTh
            ? 'เลือกประโยคตอบกลับที่เป็นธรรมชาติและเหมาะสมกับสถานการณ์:'
            : 'Choose the most natural reply for this real-life situation:'}
        </span>

        {currentTurn.choices.map((choice) => {
          const isPicked = selectedChoice?.id === choice.id;
          let cardClass = 'border-outline-variant bg-surface-container-low hover:border-sky-blue';
          if (isPicked) {
            cardClass = choice.isNatural
              ? 'border-secondary bg-secondary-container/65'
              : 'border-accent-coral bg-coral-container';
          }
          return (
            <button
              key={choice.id}
              type="button"
              onClick={() => handleChoose(choice)}
              className={`w-full text-left p-3 rounded-xl border-2 flex items-center justify-between gap-2 transition-colors cursor-pointer ${cardClass}`}
            >
              <div className="min-w-0">
                <span className="font-accent text-title-md text-on-surface block">
                  {choice.textEn}
                </span>
                <span className="font-body text-label-sm text-on-surface-variant block">
                  {choice.textTh}
                </span>
              </div>
              {isPicked && (
                <span
                  className={`px-2 py-0.5 rounded-md font-label text-[11px] shrink-0 ${
                    choice.isNatural
                      ? 'bg-secondary text-on-secondary'
                      : 'bg-error text-on-error'
                  }`}
                >
                  {choice.isNatural ? '✓ ' : '✕ '}
                  {choice.toneLabel}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Instant Politeness & Grammar Coaching Feedback */}
      {selectedChoice && (
        <div
          className={`rounded-2xl p-3 border-2 flex flex-col gap-2 ${
            selectedChoice.isNatural
              ? 'bg-mint-container/75 border-secondary/50'
              : 'bg-reward-container border-warning/60'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <span className="font-headline text-label-sm text-on-surface block">
                {selectedChoice.isNatural ? '✓ ' : '▲ '}
                {isTh ? selectedChoice.feedbackTh : selectedChoice.feedbackEn}
              </span>
              <span className="font-body text-label-sm text-on-surface-variant block mt-0.5">
                {isTh ? 'เคล็ดลับการใช้ภาษา: ' : 'Usage Tip: '}
                {selectedChoice.grammarTipTh}
              </span>
            </div>
            {selectedChoice.isNatural && (
              <button
                type="button"
                onClick={handleAdvance}
                className="min-h-10 px-4 py-1.5 rounded-full bg-secondary text-on-secondary font-headline text-label-sm shrink-0 hover:brightness-110 cursor-pointer"
              >
                {turnIndex + 1 < scenario.turns.length
                  ? isTh
                    ? 'สนทนาต่อ'
                    : 'Continue'
                  : isTh
                  ? `รับ +${scenario.rewardExp} EXP`
                  : `Finish (+${scenario.rewardExp} EXP)`}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
