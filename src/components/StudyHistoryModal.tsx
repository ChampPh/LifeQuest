import React, { useEffect, useRef, useState } from 'react';
import { useGame } from '../context/GameContext';
import { VOCAB_DICTIONARY } from '../data/curriculum';
import { findRocketVocabEntry, ROCKET_CATEGORIES } from '../data/rocketVocab';
import { speakEasyEnglish } from '../utils/speechTools';
import { isSrsDue } from '../utils/srsEngine';

export type StudyHistoryTab = 'overview' | 'review' | 'sync';

interface StudyHistoryModalProps {
  isOpen: boolean;
  initialTab?: StudyHistoryTab;
  onClose: () => void;
  onOpenFlashcards: () => void;
  onOpenRocket: () => void;
  onOpenVoiceRocket?: () => void;
  onOpenZombie?: () => void;
}

export function StudyHistoryModal({
  isOpen,
  initialTab = 'overview',
  onClose,
  onOpenFlashcards,
  onOpenRocket,
  onOpenVoiceRocket,
  onOpenZombie,
}: StudyHistoryModalProps) {
  const {
    activeProfile,
    uiLanguage,
    exportSyncCode,
    importSyncCode,
    exportSavesJson,
    importSavesJson,
    cloudUser,
    authReady,
    cloudSyncStatus,
    cloudSyncError,
    lastSyncedAt,
    signInWithGoogle,
    signOutCloud,
    pushSaveToCloud,
    pullSaveFromCloud,
    navigate,
    showToast,
  } = useGame();

  const [tab, setTab] = useState<StudyHistoryTab>(initialTab);
  const [generatedCode, setGeneratedCode] = useState<string>('');
  const [importInput, setImportInput] = useState<string>('');
  const [syncFeedback, setSyncFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const isTh = uiLanguage === 'th';
  const rStats = activeProfile.rocketStats;
  const vStats = activeProfile.voiceRocketStats;
  const zStats = activeProfile.zombieStats;
  const combinedWeakWords = Array.from(
    new Set([
      ...(rStats.weakWords || []),
      ...(vStats?.practiceWords || []),
      ...(zStats?.weakWords || []),
    ])
  );
  const vStarsTotal = Object.values(vStats?.stageStars || {}).reduce((acc, s) => acc + s, 0);
  const dueSrsCount = activeProfile.learnedWords.filter((w) =>
    isSrsDue(activeProfile.srsProgress[w])
  ).length;
  const masteredCount = activeProfile.learnedWords.filter(
    (w) => activeProfile.flashcardMastery[w] === 'mastered'
  ).length;

  const handleGenerateCode = () => {
    const code = exportSyncCode();
    setGeneratedCode(code);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setSyncFeedback({
      ok: true,
      msg: isTh
        ? 'สร้างและคัดลอกรหัสซิงค์เรียบร้อย! นำรหัสนี้ไปวางในอุปกรณ์อื่นได้เลย'
        : 'Sync code generated & copied! Paste it on another device.',
    });
  };

  const handleImportCode = () => {
    const res = importSyncCode(importInput);
    setSyncFeedback({ ok: res.ok, msg: res.message });
    if (res.ok) {
      setImportInput('');
      showToast(res.message);
    }
  };

  const handleDownloadJson = () => {
    const json = exportSavesJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lifequest-save-${activeProfile.characterName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setSyncFeedback({
      ok: true,
      msg: isTh ? 'ดาวน์โหลดไฟล์สำรอง .json เรียบร้อย' : 'Downloaded .json save backup!',
    });
  };

  const handleUploadJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const res = importSavesJson(text);
      setSyncFeedback({ ok: res.ok, msg: res.message });
      if (res.ok) showToast(res.message);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const formatTimestamp = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleString(isTh ? 'th-TH' : 'en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  const getActivityIcon = (kind: string) => {
    if (kind === 'zombie') return 'security';
    if (kind === 'voice-rocket') return 'graphic_eq';
    if (kind === 'rocket') return 'rocket_launch';
    if (kind === 'quest') return 'school';
    if (kind === 'roleplay') return 'forum';
    if (kind === 'prop') return 'search';
    return 'style';
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-dark-navy/45 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="study-history-title"
    >
      <div className="w-full max-w-3xl rounded-3xl glass-panel shadow-2xl p-4 sm:p-5 md:p-6 flex flex-col gap-4 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-outline-variant pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-full bg-primary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-title-lg text-primary" aria-hidden="true">
                insights
              </span>
            </div>
            <div className="min-w-0">
              <h2 id="study-history-title" className="font-title text-title-lg text-on-surface truncate">
                {isTh ? 'ประวัติการเรียน & ซิงค์ข้อมูล' : 'Study History & Save Sync'}
              </h2>
              <p className="font-label text-label-sm text-on-surface-variant truncate">
                {activeProfile.nickname} · Lv.{activeProfile.level} ·{' '}
                {isTh ? `ต่อเนื่อง ${activeProfile.streakDays} วัน` : `${activeProfile.streakDays}-day streak`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isTh ? 'ปิดหน้าต่างประวัติการเรียน' : 'Close study history'}
            className="w-10 h-10 rounded-full bg-surface-container hover:bg-surface-container-high flex items-center justify-center shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-1.5">
          {[
            {
              id: 'overview' as const,
              icon: 'rocket_launch',
              th: 'ภาพรวม & สถิติจรวด',
              en: 'Overview & Rocket',
            },
            {
              id: 'review' as const,
              icon: 'history_edu',
              th: `คำควรทบทวน & ประวัติ (${combinedWeakWords.length})`,
              en: `Review & Log (${combinedWeakWords.length})`,
            },
            {
              id: 'sync' as const,
              icon: 'sync',
              th: 'บัญชี & ซิงค์ข้อมูล',
              en: 'Account & Sync',
            },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-9 px-3.5 py-1.5 rounded-full font-headline text-label-sm inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                tab === item.id
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'glass-card-soft text-on-surface hover:bg-white/90'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                {item.icon}
              </span>
              <span>{isTh ? item.th : item.en}</span>
            </button>
          ))}
        </div>

        {/* TAB 1: Overview & Rocket Career Stats */}
        {tab === 'overview' && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-2xl glass-card-soft p-3">
                <span className="font-label text-label-sm text-on-surface-variant block">
                  {isTh ? 'คำศัพท์ที่เรียนแล้ว' : 'Words Learned'}
                </span>
                <strong className="font-title text-headline-sm text-primary tabular-nums">
                  {activeProfile.learnedWords.length}
                </strong>
              </div>
              <div className="rounded-2xl glass-card-soft p-3">
                <span className="font-label text-label-sm text-on-surface-variant block">
                  {isTh ? 'จำได้แม่น / รอทบทวน' : 'Mastered / Due'}
                </span>
                <strong className="font-title text-headline-sm text-secondary tabular-nums">
                  {masteredCount} <span className="text-body-sm text-on-surface-variant">/ {dueSrsCount}</span>
                </strong>
              </div>
              <div className="rounded-2xl glass-card-soft p-3">
                <span className="font-label text-label-sm text-on-surface-variant block">
                  {isTh ? 'ภารกิจ & บทบาทสมมติ' : 'Quests & Roleplays'}
                </span>
                <strong className="font-title text-headline-sm text-tertiary tabular-nums">
                  {activeProfile.completedQuests.length + activeProfile.completedRoleplays.length}
                </strong>
              </div>
              <div className="rounded-2xl glass-card-soft p-3">
                <span className="font-label text-label-sm text-on-surface-variant block">
                  {isTh ? 'สถิติต่อเนื่อง' : 'Study Streak'}
                </span>
                <strong className="font-title text-headline-sm text-warning tabular-nums">
                  {activeProfile.streakDays} {isTh ? 'วัน' : 'd'}
                </strong>
              </div>
            </div>

            {/* Rocket Word Blaster Telemetry Card */}
            <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-4 sm:p-5 border border-cyan-400/30 shadow-lg flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-cyan-300 text-title-lg" aria-hidden="true">
                    rocket_launch
                  </span>
                  <div>
                    <h3 className="font-title text-title-md text-white">
                      {isTh ? 'สถิติจรวดยิงคำศัพท์ (Rocket Blaster)' : 'Rocket Word Blaster Stats'}
                    </h3>
                    <p className="font-label text-label-sm text-slate-300">
                      {isTh
                        ? `เล่นไปแล้ว ${rStats.totalRuns} รอบ · ยิงคำศัพท์สำเร็จ ${rStats.totalBlasted} คำ`
                        : `${rStats.totalRuns} missions · ${rStats.totalBlasted} words blasted`}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenRocket();
                  }}
                  className="min-h-9 px-4 py-1.5 rounded-full bg-cyan-400 text-slate-950 font-headline text-label-sm hover:bg-cyan-300 cursor-pointer"
                >
                  {isTh ? 'ขึ้นบินเลย!' : 'Launch Now'}
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="rounded-2xl bg-white/10 p-2.5">
                  <span className="text-[11px] text-slate-300 block">{isTh ? 'คะแนนสูงสุด' : 'High Score'}</span>
                  <strong className="font-title text-title-lg text-amber-300 tabular-nums">
                    {rStats.highScore.toLocaleString()}
                  </strong>
                </div>
                <div className="rounded-2xl bg-white/10 p-2.5">
                  <span className="text-[11px] text-slate-300 block">{isTh ? 'ความเร็วสูงสุด' : 'Best WPM'}</span>
                  <strong className="font-title text-title-lg text-cyan-300 tabular-nums">
                    {rStats.bestWpm} WPM
                  </strong>
                </div>
                <div className="rounded-2xl bg-white/10 p-2.5">
                  <span className="text-[11px] text-slate-300 block">{isTh ? 'แม่นยำสูงสุด' : 'Best Accuracy'}</span>
                  <strong className="font-title text-title-lg text-emerald-300 tabular-nums">
                    {rStats.bestAccuracy}%
                  </strong>
                </div>
                <div className="rounded-2xl bg-white/10 p-2.5">
                  <span className="text-[11px] text-slate-300 block">{isTh ? 'คอมโบสูงสุด' : 'Max Combo'}</span>
                  <strong className="font-title text-title-lg text-fuchsia-300 tabular-nums">
                    x{rStats.bestCombo}
                  </strong>
                </div>
              </div>

              {/* Recent Runs */}
              {rStats.recentRuns.length > 0 ? (
                <div className="flex flex-col gap-1.5 pt-1">
                  <span className="font-label text-label-sm text-slate-300">
                    {isTh ? 'ภารกิจล่าสุด' : 'Recent Missions'}
                  </span>
                  <div className="flex flex-col gap-1.5 max-h-40 overflow-y-auto pr-1">
                    {rStats.recentRuns.slice(0, 6).map((run) => {
                      const catInfo = ROCKET_CATEGORIES.find((c) => c.id === run.category);
                      return (
                        <div
                          key={run.id}
                          className="rounded-xl bg-white/8 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-200 font-accent">
                              {isTh ? catInfo?.labelTh || run.category : catInfo?.labelEn || run.category}
                            </span>
                            <span className="text-slate-300">
                              {run.wordsBlasted} {isTh ? 'คำ' : 'words'} · {run.wpm} WPM · {run.accuracyPct}%
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <strong className="text-amber-300 tabular-nums">
                              {run.score.toLocaleString()} pts
                            </strong>
                            <span className="text-slate-400">{formatTimestamp(run.playedAt)}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <p className="font-body text-body-sm text-slate-300">
                  {isTh
                    ? 'ยังไม่มีประวัติการบิน ลองกด "ขึ้นบินเลย!" เพื่อทำสถิติรอบแรกกันเถอะ'
                    : 'No rocket missions yet. Launch a run to record your first stats!'}
                </p>
              )}
            </div>

            {/* Voice Rocket Starfighter Telemetry Card */}
            <div className="rounded-3xl bg-gradient-to-br from-[#0E1E2B] via-[#13193A] to-[#0B0924] text-white p-4 sm:p-5 border border-emerald-400/35 shadow-lg flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-emerald-300 text-title-lg" aria-hidden="true">
                    graphic_eq
                  </span>
                  <div>
                    <h3 className="font-title text-title-md text-white">
                      {isTh ? 'สถิติจรวดพลังเสียง (Voice Rocket)' : 'Voice Rocket Starfighter Stats'}
                    </h3>
                    <p className="font-label text-label-sm text-slate-300">
                      {isTh
                        ? `ปลดล็อกด่าน ${vStats?.highestUnlockedStage || 1} · พูดถูกสะสม ${vStats?.totalSpokenWords || 0} คำ · ⭐ ${vStarsTotal} ดาว`
                        : `Unlocked Stage ${vStats?.highestUnlockedStage || 1} · ${vStats?.totalSpokenWords || 0} spoken words · ⭐ ${vStarsTotal}`}
                    </p>
                  </div>
                </div>
                {onOpenVoiceRocket && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenVoiceRocket();
                    }}
                    className="min-h-9 px-4 py-1.5 rounded-full bg-emerald-400 text-slate-950 font-headline text-label-sm hover:bg-emerald-300 cursor-pointer"
                  >
                    {isTh ? 'ฝึกพูดขึ้นบิน!' : 'Launch Voice'}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="rounded-2xl bg-white/10 p-2.5">
                  <span className="text-[11px] text-slate-300 block">{isTh ? 'ด่านสูงสุด' : 'Max Stage'}</span>
                  <strong className="font-title text-title-lg text-emerald-300 tabular-nums">
                    {vStats?.highestUnlockedStage || 1}
                  </strong>
                </div>
                <div className="rounded-2xl bg-white/10 p-2.5">
                  <span className="text-[11px] text-slate-300 block">{isTh ? 'คะแนนสูงสุด' : 'High Score'}</span>
                  <strong className="font-title text-title-lg text-amber-300 tabular-nums">
                    {(vStats?.highScore || 0).toLocaleString()}
                  </strong>
                </div>
                <div className="rounded-2xl bg-white/10 p-2.5">
                  <span className="text-[11px] text-slate-300 block">{isTh ? 'แม่นยำสูงสุด' : 'Best Acc.'}</span>
                  <strong className="font-title text-title-lg text-cyan-300 tabular-nums">
                    {vStats?.bestAccuracy || 0}%
                  </strong>
                </div>
                <div className="rounded-2xl bg-white/10 p-2.5">
                  <span className="text-[11px] text-slate-300 block">{isTh ? 'คอมโบพูดสูงสุด' : 'Best Combo'}</span>
                  <strong className="font-title text-title-lg text-purple-300 tabular-nums">
                    x{vStats?.bestCombo || 0}
                  </strong>
                </div>
              </div>
            </div>

            {/* Zombie Word Defense Telemetry Card */}
            <div className="rounded-3xl bg-gradient-to-br from-[#0D1322] via-[#13221F] to-[#0A101D] text-white p-4 sm:p-5 border border-lime-400/35 shadow-lg flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-lime-300 text-title-lg" aria-hidden="true">
                    security
                  </span>
                  <div>
                    <h3 className="font-title text-title-md text-white">
                      {isTh ? 'สถิติป้อมต้านซอมบี้คำศัพท์ (Zombie Defense)' : 'Zombie Word Defense Stats'}
                    </h3>
                    <p className="font-label text-label-sm text-slate-300">
                      {isTh
                        ? `เล่นไปแล้ว ${zStats?.totalRuns || 0} รอบ · กำจัดซอมบี้สะสม ${zStats?.totalDefeated || 0} ตัว`
                        : `${zStats?.totalRuns || 0} runs · ${zStats?.totalDefeated || 0} zombies defeated`}
                    </p>
                  </div>
                </div>
                {onOpenZombie && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenZombie();
                    }}
                    className="min-h-9 px-4 py-1.5 rounded-full bg-lime-400 text-slate-950 font-headline text-label-sm hover:bg-lime-300 cursor-pointer"
                  >
                    {isTh ? 'ลุยต้านซอมบี้!' : 'Play Zombie'}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="rounded-2xl bg-white/10 p-2.5">
                  <span className="text-[11px] text-slate-300 block">{isTh ? 'เวฟสูงสุด' : 'Best Wave'}</span>
                  <strong className="font-title text-title-lg text-lime-300 tabular-nums">
                    Wave {zStats?.bestWave || 0}
                  </strong>
                </div>
                <div className="rounded-2xl bg-white/10 p-2.5">
                  <span className="text-[11px] text-slate-300 block">{isTh ? 'คะแนนสูงสุด' : 'High Score'}</span>
                  <strong className="font-title text-title-lg text-amber-300 tabular-nums">
                    {(zStats?.highScore || 0).toLocaleString()}
                  </strong>
                </div>
                <div className="rounded-2xl bg-white/10 p-2.5">
                  <span className="text-[11px] text-slate-300 block">{isTh ? 'แม่นยำสูงสุด' : 'Best Acc.'}</span>
                  <strong className="font-title text-title-lg text-cyan-300 tabular-nums">
                    {zStats?.bestAccuracy || 0}%
                  </strong>
                </div>
                <div className="rounded-2xl bg-white/10 p-2.5">
                  <span className="text-[11px] text-slate-300 block">{isTh ? 'คอมโบสูงสุด' : 'Best Combo'}</span>
                  <strong className="font-title text-title-lg text-emerald-300 tabular-nums">
                    x{zStats?.bestCombo || 0}
                  </strong>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Weak Words & Activity Log */}
        {tab === 'review' && (
          <div className="flex flex-col gap-4">
            <div className="rounded-2xl glass-card-soft p-3.5 flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-title text-title-sm text-on-surface">
                    {isTh ? 'คำศัพท์ที่ควรทบทวนจากจรวดอวกาศ' : 'Words to Review from Rocket Missions'}
                  </h3>
                  <p className="font-label text-label-sm text-on-surface-variant">
                    {isTh
                      ? 'คำที่หลุดหรือพิมพ์ไม่ทันจะถูกส่งเข้าคลัง SRS ให้อัตโนมัติ'
                      : 'Missed or timed-out words are automatically queued in your SRS deck'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenFlashcards();
                  }}
                  className="min-h-9 px-3.5 py-1.5 rounded-full bg-secondary text-on-secondary font-headline text-label-sm inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    style
                  </span>
                  {isTh ? `ไปทบทวนใน SRS (${dueSrsCount})` : `Open SRS (${dueSrsCount})`}
                </button>
              </div>

              {combinedWeakWords.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                  {combinedWeakWords.map((word) => {
                    const dict = VOCAB_DICTIONARY[word];
                    const rEntry = findRocketVocabEntry(word);
                    const thMeaning = dict?.th || rEntry?.th || '';
                    const karaoke = dict?.karaokeTh || rEntry?.karaokeTh || '';
                    return (
                      <div
                        key={word}
                        className="rounded-xl bg-white/85 border border-outline-variant/60 px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <span className="font-title text-label-lg text-on-surface block truncate">
                            {word}
                          </span>
                          <span className="font-label text-[11px] text-on-surface-variant block truncate">
                            {karaoke ? `${karaoke} · ` : ''}
                            {thMeaning || (isTh ? 'คำศัพท์จากภารกิจจรวด' : 'Rocket mission word')}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            speakEasyEnglish(word, activeProfile.audioPreferences, {
                              silentVisualOnly: !activeProfile.accessibility.soundEnabled,
                            })
                          }
                          aria-label={`Listen to ${word}`}
                          className="w-8 h-8 rounded-full bg-sky-container text-primary flex items-center justify-center shrink-0 cursor-pointer hover:brightness-95"
                        >
                          <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                            volume_up
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="font-body text-body-sm text-on-surface-variant">
                  {isTh
                    ? 'ยอดเยี่ยม! ยังไม่มีคำที่พลาดจากการยิงจรวด'
                    : 'Great job! No weak words flagged yet.'}
                </p>
              )}
            </div>

            {/* Study Activity Feed */}
            <div className="rounded-2xl glass-card-soft p-3.5 flex flex-col gap-2">
              <h3 className="font-title text-title-sm text-on-surface">
                {isTh ? 'บันทึกกิจกรรมการเรียนล่าสุด' : 'Recent Study Activity Log'}
              </h3>
              {activeProfile.studyLog && activeProfile.studyLog.length > 0 ? (
                <div className="flex flex-col gap-1.5 max-h-56 overflow-y-auto pr-1">
                  {activeProfile.studyLog.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-xl bg-white/80 px-3 py-2 flex items-center justify-between gap-2 border border-outline-variant/40"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-primary-container text-primary flex items-center justify-center shrink-0">
                          <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                            {getActivityIcon(entry.kind)}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <span className="font-headline text-label-sm text-on-surface block truncate">
                            {isTh ? entry.titleTh : entry.titleEn}
                          </span>
                          <span className="font-label text-[11px] text-on-surface-variant">
                            {formatTimestamp(entry.timestamp)}
                          </span>
                        </div>
                      </div>
                      <span className="font-accent text-[11px] text-secondary whitespace-nowrap tabular-nums">
                        +{entry.expEarned} EXP · +{entry.coinsEarned}c
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="font-body text-body-sm text-on-surface-variant">
                  {isTh
                    ? 'เริ่มทำภารกิจ สำรวจเมือง หรือเล่นจรวดคำศัพท์เพื่อบันทึกประวัติการเรียน'
                    : 'Complete quests, explore props, or play Rocket Blaster to populate your study log.'}
                </p>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: Cloud Account (Firebase), Sync Code & JSON Save Backup */}
        {tab === 'sync' && (
          <div className="flex flex-col gap-3.5">
            {/* Firebase Google Auth & Cloud Firestore Card */}
            <div className="rounded-2xl bg-sky-container/55 border border-primary/35 p-4 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  {cloudUser?.photoURL ? (
                    <img
                      src={cloudUser.photoURL}
                      alt={cloudUser.displayName || 'Google Account'}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-full border-2 border-white shadow-sm shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        {cloudUser ? 'cloud_done' : 'cloud_upload'}
                      </span>
                    </div>
                  )}
                  <div className="min-w-0">
                    <strong className="font-title block text-label-lg text-on-surface truncate">
                      {cloudUser
                        ? cloudUser.displayName || cloudUser.email
                        : isTh
                        ? 'เข้าสู่ระบบด้วย Google เพื่อซิงค์คลาวด์ Firebase'
                        : 'Sign in with Google for Firebase Cloud Sync'}
                    </strong>
                    <span className="font-label text-label-sm text-on-surface-variant block truncate">
                      {cloudUser
                        ? cloudSyncStatus === 'syncing'
                          ? isTh
                            ? 'กำลังซิงค์ข้อมูลขึ้นคลาวด์...'
                            : 'Syncing to Firebase cloud...'
                          : cloudSyncStatus === 'error'
                          ? isTh
                            ? 'เชื่อมต่อคลาวด์ติดปัญหา (ข้อมูลในเครื่องยังปลอดภัย)'
                            : 'Cloud sync warning (local save is safe)'
                          : lastSyncedAt
                          ? isTh
                            ? `ซิงค์ล่าสุด ${formatTimestamp(lastSyncedAt)}`
                            : `Last synced ${formatTimestamp(lastSyncedAt)}`
                          : cloudUser.email
                        : isTh
                        ? 'บันทึกโปรไฟล์ คำศัพท์ ประวัติการเรียน และสถิติจรวดข้ามทุกอุปกรณ์อัตโนมัติ'
                        : 'Automatically save profiles, vocabulary, SRS, and Rocket stats across devices'}
                    </span>
                  </div>
                </div>

                {!cloudUser ? (
                  <button
                    type="button"
                    disabled={!authReady || cloudBusy}
                    onClick={async () => {
                      setCloudBusy(true);
                      const res = await signInWithGoogle();
                      setCloudBusy(false);
                      setSyncFeedback({ ok: res.ok, msg: res.message });
                      if (res.ok) showToast(res.message);
                    }}
                    className="min-h-10 px-4 py-2 rounded-full bg-primary text-on-primary font-headline text-label-sm inline-flex items-center gap-2 shadow-sm hover:brightness-110 disabled:opacity-60 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      login
                    </span>
                    {cloudBusy
                      ? isTh
                        ? 'กำลังเข้าสู่ระบบ...'
                        : 'Signing in...'
                      : isTh
                      ? 'เข้าสู่ระบบด้วย Google'
                      : 'Sign in with Google'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={async () => {
                      await signOutCloud();
                      setSyncFeedback({
                        ok: true,
                        msg: isTh ? 'ออกจากระบบคลาวด์แล้ว (ข้อมูลในเครื่องยังอยู่ครบ)' : 'Signed out of cloud.',
                      });
                    }}
                    className="min-h-9 px-3.5 py-1.5 rounded-full bg-white/85 text-on-surface border border-outline-variant font-headline text-label-sm inline-flex items-center gap-1.5 cursor-pointer hover:bg-white"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      logout
                    </span>
                    {isTh ? 'ออกจากระบบ' : 'Sign Out'}
                  </button>
                )}
              </div>

              {cloudUser && (
                <div className="flex flex-wrap gap-2 pt-2 border-t border-primary/20">
                  <button
                    type="button"
                    disabled={cloudBusy || cloudSyncStatus === 'syncing'}
                    onClick={async () => {
                      setCloudBusy(true);
                      const res = await pushSaveToCloud();
                      setCloudBusy(false);
                      setSyncFeedback({ ok: res.ok, msg: res.message });
                      if (res.ok) showToast(res.message);
                    }}
                    className="min-h-9 px-3.5 py-1.5 rounded-full bg-primary text-on-primary font-headline text-label-sm inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      cloud_upload
                    </span>
                    {isTh ? 'บันทึกขึ้นคลาวด์ตอนนี้' : 'Save to Cloud Now'}
                  </button>
                  <button
                    type="button"
                    disabled={cloudBusy || cloudSyncStatus === 'syncing'}
                    onClick={async () => {
                      setCloudBusy(true);
                      const res = await pullSaveFromCloud();
                      setCloudBusy(false);
                      setSyncFeedback({ ok: res.ok, msg: res.message });
                      if (res.ok) showToast(res.message);
                    }}
                    className="min-h-9 px-3.5 py-1.5 rounded-full bg-white/90 text-primary border border-primary/40 font-headline text-label-sm inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      cloud_download
                    </span>
                    {isTh ? 'โหลดล่าสุดจากคลาวด์' : 'Pull from Cloud'}
                  </button>
                </div>
              )}

              {cloudSyncError && (
                <div className="rounded-xl bg-error-container/80 border border-error/40 px-3 py-2 text-xs text-on-error-container font-medium">
                  {cloudSyncError}
                </div>
              )}
            </div>

            {syncFeedback && (
              <div
                className={`rounded-2xl px-3.5 py-2.5 text-xs font-headline border ${
                  syncFeedback.ok
                    ? 'bg-mint-container/70 border-secondary/40 text-on-secondary-container'
                    : 'bg-error-container/70 border-error/40 text-on-error-container'
                }`}
              >
                {syncFeedback.msg}
              </div>
            )}

            {/* Explorer Sync Code Export & Import */}
            <div className="rounded-2xl glass-card-soft p-3.5 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-title text-title-sm text-on-surface">
                    {isTh ? 'รหัสซิงค์ข้อมูลผู้เล่น (Explorer Sync Code)' : 'Explorer Sync Code (LQ2)'}
                  </h3>
                  <p className="font-label text-label-sm text-on-surface-variant">
                    {isTh
                      ? 'คัดลอกรหัสเพื่อย้ายตัวละคร คำศัพท์ และสถิติจรวดไปยังมือถือหรือคอมเครื่องอื่น'
                      : 'Copy a compact code to restore your character, vocabulary, and rocket stats elsewhere'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleGenerateCode}
                  className="min-h-9 px-3.5 py-1.5 rounded-full bg-primary text-on-primary font-headline text-label-sm inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    content_copy
                  </span>
                  {isTh ? 'สร้าง & คัดลอกรหัสซิงค์' : 'Generate & Copy Code'}
                </button>
              </div>

              {generatedCode && (
                <textarea
                  readOnly
                  value={generatedCode}
                  onClick={(e) => e.currentTarget.select()}
                  rows={2}
                  className="w-full rounded-xl bg-white/90 border border-outline-variant p-2.5 font-mono text-[11px] text-on-surface"
                />
              )}

              <div className="flex flex-col sm:flex-row gap-2 pt-1 border-t border-outline-variant/50">
                <input
                  type="text"
                  value={importInput}
                  onChange={(e) => setImportInput(e.target.value)}
                  placeholder={isTh ? 'วางรหัสซิงค์ LQ2:... ที่นี่' : 'Paste LQ2:... sync code here'}
                  className="flex-1 min-h-10 rounded-xl bg-white/90 border border-outline-variant px-3 text-xs text-on-surface"
                />
                <button
                  type="button"
                  onClick={handleImportCode}
                  disabled={!importInput.trim()}
                  className="min-h-10 px-4 rounded-xl bg-secondary text-on-secondary font-headline text-label-sm disabled:opacity-50 cursor-pointer"
                >
                  {isTh ? 'นำเข้ารหัสซิงค์' : 'Import Code'}
                </button>
              </div>
            </div>

            {/* JSON File Backup & Profile Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleDownloadJson}
                  className="min-h-10 px-3.5 py-1.5 rounded-full glass-card-soft font-headline text-label-sm text-on-surface inline-flex items-center gap-1.5 cursor-pointer hover:brightness-95"
                >
                  <span className="material-symbols-outlined text-[17px] text-primary" aria-hidden="true">
                    download
                  </span>
                  {isTh ? 'ดาวน์โหลดไฟล์ .json' : 'Download .json'}
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-10 px-3.5 py-1.5 rounded-full glass-card-soft font-headline text-label-sm text-on-surface inline-flex items-center gap-1.5 cursor-pointer hover:brightness-95"
                >
                  <span className="material-symbols-outlined text-[17px] text-secondary" aria-hidden="true">
                    upload
                  </span>
                  {isTh ? 'อัปโหลดไฟล์ .json' : 'Upload .json'}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleUploadJson}
                  className="hidden"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('profiles');
                }}
                className="min-h-10 px-4 py-1.5 rounded-full bg-dark-navy text-surface font-headline text-label-sm inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                  group
                </span>
                {isTh ? 'จัดการ / สลับโปรไฟล์' : 'Switch Profiles'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
