import { useEffect, useMemo, useState } from 'react';
import { EasyListenBar } from './EasyListenBar';
import { useGame } from '../context/GameContext';
import { LINGUA_QUESTS, TOWN_ZONES, VOCAB_DICTIONARY, WORLD_PROPS } from '../data/curriculum';
import { VOCAB_ATLAS_ENTRIES, VOCAB_CATEGORIES } from '../data/vocabAtlas';
import type { CefrLevel, SrsGradeId, VocabCategoryId } from '../types/game';
import { speakEasyEnglish } from '../utils/speechTools';
import { formatIntervalLabel, isSrsDue, previewGradeIntervals } from '../utils/srsEngine';

export type BackpackTab = 'atlas' | 'travel' | 'flashcards' | 'wordbook' | 'quests';

interface BackpackModalProps {
  isOpen: boolean;
  initialTab?: BackpackTab;
  onClose: () => void;
  onFastTravel: (x: number, z: number, label: string) => void;
}

export function BackpackModal({
  isOpen,
  initialTab = 'atlas',
  onClose,
  onFastTravel,
}: BackpackModalProps) {
  const { activeProfile, setFlashcardMastery, reviewSrsWord, uiLanguage, showToast } = useGame();
  const [tab, setTab] = useState<BackpackTab>(initialTab);
  const [atlasCategory, setAtlasCategory] = useState<'all' | VocabCategoryId>('all');
  const [atlasLevel, setAtlasLevel] = useState<'all' | CefrLevel>('all');
  const [atlasSearch, setAtlasSearch] = useState('');
  const [expandedWord, setExpandedWord] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
    }
  }, [isOpen, initialTab]);

  const [cardFilter, setCardFilter] = useState<'due' | 'all' | 'learning' | 'mastered'>('due');
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const filteredAtlas = useMemo(() => {
    const q = atlasSearch.trim().toLowerCase();
    return VOCAB_ATLAS_ENTRIES.filter((entry) => {
      if (atlasCategory !== 'all' && entry.category !== atlasCategory) return false;
      if (atlasLevel !== 'all' && entry.cefrLevel !== atlasLevel) return false;
      if (!q) return true;
      return (
        entry.word.toLowerCase().includes(q) ||
        entry.th.toLowerCase().includes(q) ||
        entry.exampleEn.toLowerCase().includes(q)
      );
    });
  }, [atlasCategory, atlasLevel, atlasSearch]);

  if (!isOpen) return null;

  const isTh = uiLanguage === 'th';
  const isDeafMode = activeProfile.accessibility.deafFriendlyMode;

  const dueWords = activeProfile.learnedWords.filter((w) =>
    isSrsDue(activeProfile.srsProgress[w])
  );

  const filteredWords = activeProfile.learnedWords.filter((w) => {
    if (cardFilter === 'due') return isSrsDue(activeProfile.srsProgress[w]);
    const status = activeProfile.flashcardMastery[w] || 'learning';
    if (cardFilter === 'all') return true;
    return status === cardFilter;
  });
  const safeIdx = filteredWords.length > 0 ? cardIdx % filteredWords.length : 0;
  const currentCardWord = filteredWords[safeIdx];
  const currentAtlasCard = currentCardWord
    ? VOCAB_ATLAS_ENTRIES.find((e) => e.word.toLowerCase() === currentCardWord.toLowerCase())
    : undefined;
  const currentCardInfo = currentCardWord ? VOCAB_DICTIONARY[currentCardWord] : undefined;
  const currentCardStatus = currentCardWord
    ? activeProfile.flashcardMastery[currentCardWord] || 'learning'
    : 'learning';
  const currentSrsCard = currentCardWord ? activeProfile.srsProgress[currentCardWord] : undefined;
  const gradeIntervals = currentCardWord
    ? previewGradeIntervals(currentSrsCard, currentCardWord, isTh)
    : null;

  const masteredCount = activeProfile.learnedWords.filter(
    (w) => activeProfile.flashcardMastery[w] === 'mastered'
  ).length;

  const handleSrsGrade = (grade: SrsGradeId) => {
    if (!currentCardWord) return;
    const nextCard = reviewSrsWord(currentCardWord, grade);
    const nextLabel = formatIntervalLabel(nextCard.intervalDays, isTh);
    showToast(
      isTh
        ? `บันทึก "${currentCardWord}" แล้ว! นัดทบทวนอีกครั้งใน ${nextLabel} (+${grade === 'again' ? 3 : 8} EXP)`
        : `Scheduled "${currentCardWord}" in ${nextLabel} (+${grade === 'again' ? 3 : 8} EXP)`
    );
    setFlipped(false);
    if (filteredWords.length > 1) {
      setCardIdx((prev) => (prev + 1) % filteredWords.length);
    } else {
      setCardIdx(0);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-dark-navy/45 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="backpack-title"
    >
      <div className="w-full max-w-3xl rounded-3xl glass-panel shadow-2xl p-4 sm:p-5 md:p-6 flex flex-col gap-3.5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-outline-variant pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="material-symbols-outlined text-headline-md text-primary" aria-hidden="true">
              menu_book
            </span>
            <div className="min-w-0">
              <h2 id="backpack-title" className="font-title text-title-lg text-on-surface truncate">
                {isTh ? 'คลังความรู้ 100+ คำ & กระเป๋าผจญภัย' : '100+ Word Knowledge Atlas & Backpack'}
              </h2>
              <p className="font-label text-label-sm text-on-surface-variant tabular-nums">
                {isTh
                  ? `คลังความรู้ ${VOCAB_ATLAS_ENTRIES.length} คำ · จำได้ ${masteredCount} · วัตถุ ${activeProfile.discoveredProps.length}/${WORLD_PROPS.length}`
                  : `${VOCAB_ATLAS_ENTRIES.length} Atlas Words · ${masteredCount} mastered · ${activeProfile.discoveredProps.length}/${WORLD_PROPS.length} props`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isTh ? 'ปิดกระเป๋า' : 'Close backpack'}
            className="w-9 h-9 rounded-full bg-surface-container hover:bg-surface-container-high flex items-center justify-center shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 p-1 rounded-2xl bg-surface-container border border-outline-variant overflow-x-auto">
          {(
            [
              { id: 'atlas', th: `คลังคำ ${VOCAB_ATLAS_ENTRIES.length}+`, en: '100+ Atlas' },
              {
                id: 'flashcards',
                th: `ทบทวน SRS (${dueWords.length})`,
                en: `SRS (${dueWords.length})`,
              },
              { id: 'travel', th: `วาร์ป ${TOWN_ZONES.length} โซน`, en: `${TOWN_ZONES.length} Zones` },
              { id: 'wordbook', th: 'คำที่เก็บได้', en: 'Collected' },
              { id: 'quests', th: 'ภารกิจ', en: 'Quests' },
            ] as const
          ).map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex-1 min-h-8 px-2.5 py-1 rounded-xl font-headline text-label-sm whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {isTh ? t.th : t.en}
              </button>
            );
          })}
        </div>

        {/* Tab 0: 100+ Categorized Vocabulary Atlas */}
        {tab === 'atlas' && (
          <div className="flex flex-col gap-3">
            {/* Search & Level Filter */}
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <span
                  className="material-symbols-outlined text-title-md text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                >
                  search
                </span>
                <input
                  type="text"
                  value={atlasSearch}
                  onChange={(e) => setAtlasSearch(e.target.value)}
                  placeholder={isTh ? 'ค้นหาคำศัพท์อังกฤษ หรือ ความหมายไทย...' : 'Search English or Thai meaning...'}
                  className="w-full min-h-10 pl-9 pr-3 py-1.5 rounded-xl bg-white/90 border border-outline-variant text-body-md text-on-surface focus:border-primary focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1 p-0.5 rounded-xl bg-surface-container border border-outline-variant shrink-0 overflow-x-auto">
                {(['all', 'Pre-A1', 'A1', 'A2', 'B1'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setAtlasLevel(lvl)}
                    className={`px-2.5 py-1 rounded-lg font-accent text-label-sm whitespace-nowrap cursor-pointer ${
                      atlasLevel === lvl
                        ? 'bg-secondary text-on-secondary'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {lvl === 'all' ? (isTh ? 'ทุกระดับ' : 'All') : lvl}
                  </button>
                ))}
              </div>
            </div>

            {/* 8 Real-Life Category Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setAtlasCategory('all')}
                className={`px-3 py-1 rounded-full font-headline text-label-sm whitespace-nowrap shrink-0 cursor-pointer border ${
                  atlasCategory === 'all'
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-white/80 text-on-surface-variant border-outline-variant'
                }`}
              >
                {isTh ? `ทั้งหมด (${VOCAB_ATLAS_ENTRIES.length})` : `All (${VOCAB_ATLAS_ENTRIES.length})`}
              </button>
              {VOCAB_CATEGORIES.map((cat) => {
                const active = atlasCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setAtlasCategory(cat.id)}
                    className={`px-3 py-1 rounded-full font-headline text-label-sm whitespace-nowrap shrink-0 inline-flex items-center gap-1 cursor-pointer border ${
                      active
                        ? 'bg-primary text-on-primary border-primary'
                        : 'bg-white/80 text-on-surface-variant border-outline-variant hover:border-sky-blue'
                    }`}
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      {cat.icon}
                    </span>
                    <span>{isTh ? cat.labelTh : cat.labelEn}</span>
                  </button>
                );
              })}
            </div>

            {/* Word Cards Grid */}
            <div className="flex flex-col gap-2 max-h-[48vh] overflow-y-auto pr-0.5">
              {filteredAtlas.length === 0 ? (
                <div className="p-6 rounded-2xl bg-surface-container text-center font-body text-body-md text-on-surface-variant">
                  {isTh ? 'ไม่พบคำศัพท์ที่ค้นหา ลองคำอื่นดูนะครับ' : 'No matching words found.'}
                </div>
              ) : (
                filteredAtlas.map((entry) => {
                  const isExpanded = expandedWord === entry.word;
                  const alreadyMastered = activeProfile.flashcardMastery[entry.word] === 'mastered';
                  return (
                    <div
                      key={entry.word}
                      className="rounded-2xl bg-white/85 border border-outline-variant p-3 flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setExpandedWord(isExpanded ? null : entry.word)}
                          className="flex-1 min-w-0 text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-accent text-title-md text-on-surface font-bold">
                              {entry.word}
                            </span>
                            <span className="font-label text-[11px] text-primary">
                              {entry.cefrLevel} · {entry.partOfSpeech}
                            </span>
                            {alreadyMastered && (
                              <span className="font-label text-[11px] text-secondary">✓</span>
                            )}
                          </div>
                          <span className="font-body text-body-md text-on-surface-variant block">
                            {entry.th}
                            <span className="text-secondary ml-2 text-label-sm">
                              &ldquo;{entry.karaokeTh}&rdquo;
                            </span>
                          </span>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              speakEasyEnglish(entry.word, activeProfile.audioPreferences, {
                                silentVisualOnly:
                                  isDeafMode && !activeProfile.accessibility.soundEnabled,
                              })
                            }
                            aria-label={`ฟังคำว่า ${entry.word}`}
                            className="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center hover:brightness-110 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                              {isDeafMode && !activeProfile.accessibility.soundEnabled
                                ? 'subtitles'
                                : 'volume_up'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setExpandedWord(isExpanded ? null : entry.word)}
                            aria-label={isTh ? 'ดูตัวอย่างประโยค' : 'Expand details'}
                            className="w-9 h-9 rounded-full bg-surface-container hover:bg-primary-container text-on-surface flex items-center justify-center cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                              {isExpanded ? 'expand_less' : 'expand_more'}
                            </span>
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="pt-2 border-t border-outline-variant/60 flex flex-col gap-2">
                          <p className="font-body text-label-sm text-on-surface-variant">
                            {entry.enNote}
                          </p>
                          <EasyListenBar
                            text={entry.exampleEn}
                            meaningTh={entry.exampleTh}
                            phonetic={entry.phonetic}
                            karaokeTh={entry.karaokeTh}
                            partOfSpeech={entry.partOfSpeech}
                            labelTh="ฟังตัวอย่างประโยค"
                            labelEn="Hear Example"
                            compact
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setFlashcardMastery(entry.word, 'learning');
                                showToast(
                                  isTh
                                    ? `เพิ่ม "${entry.word}" เข้าชุด Flashcard แล้ว`
                                    : `Added "${entry.word}" to Flashcards`
                                );
                              }}
                              className="px-3 py-1 rounded-full bg-sky-container text-primary font-label text-label-sm hover:brightness-95 cursor-pointer"
                            >
                              {isTh ? '+ เพิ่มเข้า Flashcard' : '+ Add to Flashcards'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Tab 1: 9-Zone Fast Travel */}
        {tab === 'travel' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {TOWN_ZONES.map((zone) => {
              const quest = zone.npcId
                ? LINGUA_QUESTS.find((q) => q.npcId === zone.npcId)
                : undefined;
              const questDone = quest ? activeProfile.completedQuests.includes(quest.id) : false;
              return (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() => {
                    onFastTravel(zone.spawnX, zone.spawnZ, zone.name);
                    onClose();
                  }}
                  className="p-3 rounded-xl bg-surface-container border border-outline-variant hover:border-primary text-left flex items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="material-symbols-outlined text-title-lg text-primary" aria-hidden="true">
                      {zone.icon}
                    </span>
                    <div className="min-w-0">
                      <span className="font-title text-label-lg text-on-surface block truncate">
                        {zone.name}
                      </span>
                      <span className="font-body text-label-sm text-on-surface-variant block truncate">
                        {isTh ? zone.nameTh : zone.levelLabel} · {zone.levelLabel}
                      </span>
                    </div>
                  </div>
                  {questDone && (
                    <span className="material-symbols-outlined text-secondary shrink-0" aria-hidden="true">
                      check_circle
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Tab 2: SM-2 Smart SRS Review Deck */}
        {tab === 'flashcards' && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'due', th: `ต้องทบทวนวันนี้ (${dueWords.length})`, en: `Due (${dueWords.length})` },
                    { id: 'all', th: 'ทั้งหมด', en: 'All' },
                    { id: 'learning', th: 'กำลังฝึก', en: 'Learning' },
                    { id: 'mastered', th: 'จำแม่นแล้ว', en: 'Mastered' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setCardFilter(f.id);
                      setCardIdx(0);
                      setFlipped(false);
                    }}
                    className={`px-3 py-1 rounded-lg font-label text-label-sm cursor-pointer ${
                      cardFilter === f.id
                        ? 'bg-secondary text-on-secondary'
                        : 'bg-surface-container text-on-surface-variant'
                    }`}
                  >
                    {isTh ? f.th : f.en}
                  </button>
                ))}
              </div>
              <span className="font-accent text-label-sm text-primary tabular-nums">
                {filteredWords.length > 0 ? `${safeIdx + 1} / ${filteredWords.length}` : '0 / 0'}
              </span>
            </div>

            {!currentCardWord ? (
              <div className="p-6 rounded-2xl bg-surface-container text-center flex flex-col items-center gap-2.5">
                <span className="material-symbols-outlined text-3xl text-secondary" aria-hidden="true">
                  task_alt
                </span>
                <p className="font-body text-body-md text-on-surface-variant">
                  {cardFilter === 'due' && activeProfile.learnedWords.length > 0
                    ? isTh
                      ? 'ทบทวนคำศัพท์ที่ถึงกำหนดครบหมดแล้ววันนี้! เก่งมากครับ/ค่ะ'
                      : 'All due SRS reviews complete for today! Great job!'
                    : isTh
                    ? 'ไม่มีคำศัพท์ในหมวดนี้ ลองเพิ่มคำจากแท็บ "คลังคำ 100+" หรือคุยกับชาวเมืองได้เลย!'
                    : 'No words in this filter yet. Add from the 100+ Word Atlas or explore town!'}
                </p>
                {cardFilter === 'due' && activeProfile.learnedWords.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setCardFilter('all');
                      setCardIdx(0);
                    }}
                    className="px-4 py-1.5 rounded-full bg-primary text-on-primary font-headline text-label-sm cursor-pointer"
                  >
                    {isTh ? 'ดูคำศัพท์ทั้งหมดเพื่อฝึกเพิ่ม' : 'Browse All Cards'}
                  </button>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="rounded-2xl border-2 border-sky-blue bg-surface-container p-4 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-label text-label-sm text-secondary">
                        {currentCardStatus === 'mastered'
                          ? isTh
                            ? 'จำแม่นแล้ว'
                            : 'Mastered'
                          : isTh
                          ? 'กำลังฝึกจำ'
                          : 'Practicing'}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-white/80 font-accent text-[11px] text-primary tabular-nums">
                        {isTh
                          ? `รอบ ${currentSrsCard?.repetitions ?? 0} · ความง่าย ${(currentSrsCard?.easeFactor ?? 2.5).toFixed(2)}`
                          : `Reps ${currentSrsCard?.repetitions ?? 0} · Ease ${(currentSrsCard?.easeFactor ?? 2.5).toFixed(2)}`}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFlipped((f) => !f)}
                      className="px-3 py-1 rounded-full bg-primary-container text-primary font-headline text-label-sm cursor-pointer"
                    >
                      {flipped
                        ? isTh
                          ? 'ดูด้านหน้า (EN)'
                          : 'Show Front (EN)'
                        : isTh
                        ? 'พลิกดูคำแปล (TH)'
                        : 'Flip for Meaning'}
                    </button>
                  </div>

                  {!flipped ? (
                    <EasyListenBar
                      text={currentCardWord}
                      phonetic={currentAtlasCard?.phonetic || currentCardInfo?.phonetic}
                      karaokeTh={currentAtlasCard?.karaokeTh || currentCardInfo?.karaokeTh}
                      meaningTh={
                        isDeafMode
                          ? currentAtlasCard?.th || currentCardInfo?.th
                          : undefined
                      }
                      labelTh="ฟังเสียงคำศัพท์"
                      labelEn="Hear Card"
                    />
                  ) : (
                    <div className="rounded-xl bg-surface-container-low border border-outline-variant p-4 flex flex-col gap-2">
                      <span className="font-title text-headline-md text-on-surface">
                        {currentAtlasCard?.th ||
                          currentCardInfo?.th ||
                          (isTh ? 'สำนวนจากภารกิจในเมือง' : 'Town Quest Phrase')}
                      </span>
                      {(currentAtlasCard || currentCardInfo) && (
                        <>
                          <p className="font-accent text-body-lg text-primary">
                            &ldquo;{currentAtlasCard?.exampleEn || currentCardInfo?.exampleEn}&rdquo;
                          </p>
                          <p className="font-body text-body-md text-on-surface-variant">
                            {currentAtlasCard?.exampleTh || currentCardInfo?.exampleTh}
                          </p>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* SM-2 Smart Spaced Repetition Rating Buttons */}
                {gradeIntervals && (
                  <div className="flex flex-col gap-1.5">
                    <span className="font-label text-[11px] text-on-surface-variant text-center">
                      {isTh
                        ? 'ประเมินความจำของคุณ ระบบ SM-2 จะจัดตารางทบทวนอัตโนมัติ:'
                        : 'Rate recall to schedule your next SM-2 review:'}
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {(
                        [
                          {
                            id: 'again',
                            th: 'ลืม/ทวนใหม่',
                            en: 'Again',
                            cls: 'bg-coral-container text-on-surface border-accent-coral/50',
                          },
                          {
                            id: 'hard',
                            th: 'นึกยาก',
                            en: 'Hard',
                            cls: 'bg-reward-container text-on-surface border-warning/40',
                          },
                          {
                            id: 'good',
                            th: 'จำได้ดี',
                            en: 'Good',
                            cls: 'bg-sky-container text-primary border-primary/40',
                          },
                          {
                            id: 'easy',
                            th: 'ง่ายมาก',
                            en: 'Easy',
                            cls: 'bg-secondary text-on-secondary border-secondary',
                          },
                        ] as const
                      ).map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => handleSrsGrade(g.id)}
                          className={`min-h-11 px-3 py-1.5 rounded-xl border flex flex-col items-center justify-center cursor-pointer hover:brightness-95 ${g.cls}`}
                        >
                          <span className="font-headline text-label-sm">
                            {isTh ? g.th : g.en}
                          </span>
                          <span className="font-accent text-[10px] opacity-85 tabular-nums">
                            {gradeIntervals[g.id]}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setFlipped(false);
                      setCardIdx(
                        (prev) => (prev - 1 + filteredWords.length) % filteredWords.length
                      );
                    }}
                    className="min-h-9 px-3 py-1 rounded-full bg-surface-container border border-outline-variant font-label text-label-sm cursor-pointer"
                  >
                    {isTh ? 'ก่อนหน้า' : 'Prev'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFlipped(false);
                      setCardIdx((prev) => (prev + 1) % filteredWords.length);
                    }}
                    className="min-h-9 px-3 py-1 rounded-full bg-surface-container border border-outline-variant font-label text-label-sm cursor-pointer"
                  >
                    {isTh ? 'ข้ามไปคำถัดไป' : 'Skip Card'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Wordbook Dictionary */}
        {tab === 'wordbook' && (
          <div className="flex flex-col gap-2">
            {activeProfile.learnedWords.length === 0 ? (
              <p className="p-4 rounded-xl bg-surface-container font-body text-body-md text-on-surface-variant">
                {isTh
                  ? 'คุยกับชาวเมืองหรือกดสำรวจสิ่งของในเมืองเพื่อสะสมคำศัพท์!'
                  : 'Talk to NPCs or inspect 3D props around town to collect words!'}
              </p>
            ) : (
              activeProfile.learnedWords.map((w) => {
                const atlasMatch = VOCAB_ATLAS_ENTRIES.find(
                  (e) => e.word.toLowerCase() === w.toLowerCase()
                );
                const info = VOCAB_DICTIONARY[w];
                return (
                  <div
                    key={w}
                    className="p-3 rounded-xl bg-surface-container border border-outline-variant flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <span className="font-accent text-title-md text-on-surface block truncate">
                        {w}
                      </span>
                      <span className="font-body text-label-sm text-on-surface-variant block truncate">
                        {atlasMatch?.th || info?.th || (isTh ? 'คำศัพท์จากภารกิจ' : 'Quest vocabulary')}
                        {(atlasMatch?.karaokeTh || info?.karaokeTh)
                          ? ` · "${atlasMatch?.karaokeTh || info?.karaokeTh}"`
                          : ''}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        speakEasyEnglish(w, activeProfile.audioPreferences, {
                          silentVisualOnly:
                            isDeafMode && !activeProfile.accessibility.soundEnabled,
                        })
                      }
                      aria-label={`ฟังคำว่า ${w}`}
                      className="min-h-9 px-3 py-1 rounded-full bg-primary-container text-primary font-label text-label-sm inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        volume_up
                      </span>
                      <span>{activeProfile.audioPreferences.rate}x</span>
                    </button>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Tab 4: 7-Chapter Quest Log */}
        {tab === 'quests' && (
          <div className="flex flex-col gap-2">
            {LINGUA_QUESTS.map((q) => {
              const done = activeProfile.completedQuests.includes(q.id);
              const zone = TOWN_ZONES.find((z) => z.npcId === q.npcId);
              return (
                <div
                  key={q.id}
                  className="p-3 rounded-xl bg-surface-container border border-outline-variant flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <span className="font-title text-label-lg text-on-surface block truncate">
                      {isTh ? q.titleTh : q.titleEn}
                    </span>
                    <span className="font-body text-label-sm text-on-surface-variant">
                      {q.locationName} · {q.cefrLevel} · {q.npcName}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {zone && (
                      <button
                        type="button"
                        onClick={() => {
                          onFastTravel(zone.spawnX, zone.spawnZ, zone.name);
                          onClose();
                        }}
                        className="min-h-8 px-3 py-1 rounded-full bg-surface-container-low border border-outline-variant text-primary font-label text-label-sm hover:bg-primary-container cursor-pointer"
                      >
                        {isTh ? 'ไปหา NPC' : 'Go'}
                      </button>
                    )}
                    <span
                      className={`font-accent text-label-sm tabular-nums ${
                        done ? 'text-secondary' : 'text-warning'
                      }`}
                    >
                      {done ? (isTh ? 'สำเร็จแล้ว' : 'Done') : `+${q.rewardCoins}c`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
