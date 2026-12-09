import { useEffect, useRef, useState } from 'react';
import { useGame } from '../context/GameContext';
import type { SpeechRateOption } from '../types/game';
import { speakEasyEnglish, stopSpeaking } from '../utils/speechTools';

interface EasyListenBarProps {
  text: string;
  phonetic?: string;
  karaokeTh?: string;
  meaningTh?: string;
  partOfSpeech?: string;
  toneTag?: string;
  visualCue?: string;
  labelTh?: string;
  labelEn?: string;
  compact?: boolean;
}

const SPEED_CHOICES: { value: SpeechRateOption; th: string; en: string }[] = [
  { value: 0.7, th: '0.7x ช้า', en: '0.7x Slow' },
  { value: 0.85, th: '0.85x กลาง', en: '0.85x Study' },
  { value: 1.0, th: '1.0x ปกติ', en: '1.0x Normal' },
];

export function EasyListenBar({
  text,
  phonetic,
  karaokeTh,
  meaningTh,
  partOfSpeech,
  toneTag,
  visualCue,
  labelTh,
  labelEn,
  compact = false,
}: EasyListenBarProps) {
  const { activeProfile, updateAudioPreferences, uiLanguage } = useGame();
  const isTh = uiLanguage === 'th';
  const prefs = activeProfile.audioPreferences;
  const isDeafMode = activeProfile.accessibility.deafFriendlyMode;
  const silentVisualOnly = isDeafMode && !activeProfile.accessibility.soundEnabled;

  const [speaking, setSpeaking] = useState(false);
  const [activeWordIdx, setActiveWordIdx] = useState(-1);
  const [showVisualCue, setShowVisualCue] = useState(false);
  const cancelRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      cancelRef.current?.();
      stopSpeaking();
    };
  }, [text]);

  const handlePlay = (forceSlow?: SpeechRateOption, forceWordByWord?: boolean) => {
    cancelRef.current?.();
    setSpeaking(true);
    cancelRef.current = speakEasyEnglish(text, prefs, {
      forceSlowRate: forceSlow,
      forceWordByWord,
      silentVisualOnly,
      onWordHighlight: (idx) => setActiveWordIdx(idx),
      onFinish: () => {
        setSpeaking(false);
        setActiveWordIdx(-1);
      },
    });
  };

  const handleStop = () => {
    cancelRef.current?.();
    stopSpeaking();
    setSpeaking(false);
    setActiveWordIdx(-1);
  };

  const words = text.trim().split(/\s+/).filter(Boolean);
  const beatExpanded = showVisualCue || (isDeafMode && Boolean(visualCue));

  return (
    <div className="rounded-2xl bg-sky-container/75 border border-outline-variant p-3 flex flex-col gap-2">
      {/* Top row: Visual Sound-Wave + Deaf-Friendly / Tone Cue / Part-of-Speech */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
          {/* 7-bar Visual Sound-Wave Visualizer */}
          <div
            className="inline-flex items-end gap-0.5 h-4 px-1.5 py-0.5 rounded-md bg-white/85 border border-outline-variant/60 shrink-0"
            aria-hidden="true"
          >
            {[0, 1, 2, 3, 4, 5, 6].map((bar) => (
              <span
                key={bar}
                className={`w-1 rounded-full transition-all duration-150 ${
                  speaking
                    ? (bar + Math.max(0, activeWordIdx)) % 3 === 0
                      ? 'h-3.5 bg-primary'
                      : (bar + Math.max(0, activeWordIdx)) % 3 === 1
                      ? 'h-2.5 bg-secondary'
                      : 'h-1.5 bg-tertiary'
                    : 'h-1 bg-outline/60'
                }`}
              />
            ))}
          </div>
          {isDeafMode && (
            <span className="font-label text-[11px] text-tertiary truncate">
              {isTh ? 'โหมดภาพพร้อมคำแปล' : 'Visual Deaf-Friendly'}
            </span>
          )}
          {partOfSpeech && (
            <span className="font-accent text-[11px] text-primary">
              · {partOfSpeech}
            </span>
          )}
          {toneTag && (
            <span className="px-2 py-0.5 rounded-md bg-purple-container/80 text-tertiary font-label text-[10px]">
              {toneTag}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {speaking && (
            <span className="font-label text-[11px] text-primary">
              {isTh ? 'กำลังเน้นจังหวะ...' : 'Beat sync...'}
            </span>
          )}
          <button
            type="button"
            onClick={() => setShowVisualCue((v) => !v)}
            className={`px-2 py-0.5 rounded-full font-label text-[10px] border cursor-pointer transition-colors ${
              beatExpanded
                ? 'bg-tertiary text-on-tertiary border-tertiary'
                : 'bg-white/80 text-on-surface-variant border-outline-variant hover:border-tertiary'
            }`}
          >
            {isTh ? 'ตัวช่วยจังหวะภาพ' : 'Rhythm Cue'}
          </button>
        </div>
      </div>

      {/* Highlighted Word-by-Word Phrase Preview */}
      <div className="flex flex-wrap items-baseline gap-1.5 leading-relaxed">
        {words.map((w, idx) => (
          <span
            key={`${w}-${idx}`}
            className={`font-accent ${
              compact ? 'text-title-md' : 'text-title-lg'
            } px-1.5 py-0.5 rounded-lg transition-colors ${
              idx === activeWordIdx
                ? 'bg-reward-yellow text-dark-navy font-bold shadow-sm'
                : 'text-on-surface'
            }`}
          >
            {w}
          </span>
        ))}
      </div>

      {/* Visual Word-Beat Rhythm Track (lights up left-to-right for Deaf-Friendly tracking) */}
      {(speaking || beatExpanded) && words.length > 0 && (
        <div
          className="flex items-center gap-1"
          aria-label={isTh ? 'แถบจังหวะคำภาษาอังกฤษ' : 'Visual word rhythm track'}
        >
          {words.map((w, idx) => (
            <span
              key={`beat-${w}-${idx}`}
              className={`h-1.5 flex-1 rounded-full transition-all duration-150 ${
                idx === activeWordIdx
                  ? 'bg-primary scale-y-125'
                  : activeWordIdx > idx
                  ? 'bg-secondary/75'
                  : 'bg-outline-variant/55'
              }`}
            />
          ))}
        </div>
      )}

      {/* Deaf-Friendly Visual Context, Sign-Rhythm & Articulation Guide */}
      {beatExpanded && (
        <div className="rounded-xl bg-purple-container/65 border border-tertiary/30 px-2.5 py-2 flex flex-col gap-1">
          {visualCue && (
            <span className="font-body text-label-sm text-on-surface">
              <strong className="font-headline text-tertiary">
                {isTh ? 'บริบทท่าทาง/สีหน้า: ' : 'Visual Context: '}
              </strong>
              {visualCue}
            </span>
          )}
          <span className="font-label text-[11px] text-on-surface-variant">
            {isTh
              ? `จำนวนจังหวะคำ: ${words.length} จังหวะ · กด "ทีละคำ" เพื่อดูไฟเน้นทีละจังหวะโดยไม่ต้องพึ่งเสียง`
              : `${words.length} visual beats · Tap "Word by Word" for silent step-by-step highlight`}
          </span>
        </div>
      )}

      {/* Meaning + Phonetic + Thai Easy Pronunciation Hint */}
      {(meaningTh || phonetic || karaokeTh) && (
        <div className="flex flex-col gap-0.5 rounded-xl bg-white/75 px-2.5 py-1.5 border border-white">
          {meaningTh && (
            <span className="font-title text-body-md text-on-surface">
              {isTh ? `ความหมาย: ${meaningTh}` : `Meaning (TH): ${meaningTh}`}
            </span>
          )}
          {(phonetic || karaokeTh) && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-label-sm text-on-surface-variant">
              {phonetic && <span className="font-accent text-primary">{phonetic}</span>}
              {karaokeTh && (
                <span className="font-body text-secondary">
                  {isTh ? `อ่านว่า: "${karaokeTh}"` : `Guide: "${karaokeTh}"`}
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Easy-Listen / Visual Beat Controls Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-outline-variant/60">
        <div className="flex flex-wrap items-center gap-1.5">
          {speaking ? (
            <button
              type="button"
              onClick={handleStop}
              className="min-h-8 px-3 py-1 rounded-full bg-error text-on-error font-headline text-label-sm inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                stop_circle
              </span>
              <span>{isTh ? 'หยุด' : 'Stop'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handlePlay()}
              className="min-h-8 px-3 py-1 rounded-full bg-primary text-on-primary font-headline text-label-sm inline-flex items-center gap-1 whitespace-nowrap hover:brightness-110 cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                {silentVisualOnly ? 'subtitles' : 'volume_up'}
              </span>
              <span>
                {silentVisualOnly
                  ? isTh
                    ? 'แสดงจังหวะคำ'
                    : 'Visual Beat'
                  : isTh
                  ? labelTh || 'ฟังเสียง'
                  : labelEn || 'Listen'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handlePlay(0.7, true)}
            title={isTh ? 'แสดงเน้นทีละคำช้าๆ' : 'Highlight & speak word by word'}
            className="min-h-8 px-2.5 py-1 rounded-full bg-surface-container-low border border-outline-variant text-on-surface hover:bg-primary-container font-label text-label-sm inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md text-secondary" aria-hidden="true">
              slow_motion_video
            </span>
            <span>{isTh ? 'ทีละคำ' : 'Word by Word'}</span>
          </button>
        </div>

        {/* Speed & Accent Selectors */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div
            role="group"
            aria-label={isTh ? 'ความเร็วเสียงพูด' : 'Speech speed'}
            className="inline-flex items-center p-0.5 rounded-full bg-surface-container-low border border-outline-variant"
          >
            {SPEED_CHOICES.map((spd) => {
              const active = prefs.rate === spd.value;
              return (
                <button
                  key={spd.value}
                  type="button"
                  onClick={() => updateAudioPreferences({ rate: spd.value })}
                  className={`px-2 py-0.5 rounded-full font-accent text-[11px] whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'bg-secondary text-on-secondary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {isTh ? spd.th : spd.en}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() =>
              updateAudioPreferences({ accent: prefs.accent === 'en-US' ? 'en-GB' : 'en-US' })
            }
            aria-label={isTh ? 'สลับสำเนียง US/UK' : 'Toggle US/UK accent'}
            className="min-h-7 px-2 py-0.5 rounded-full bg-surface-container-low border border-outline-variant font-accent text-[11px] text-primary hover:bg-primary-container whitespace-nowrap cursor-pointer"
          >
            {prefs.accent === 'en-US' ? 'US' : 'UK'}
          </button>
        </div>
      </div>
    </div>
  );
}
