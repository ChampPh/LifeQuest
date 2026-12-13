import React, { useRef, useState } from 'react';
import { AccessibilityModal } from '../components/AccessibilityModal';
import { QuickAccessibilityControl } from '../components/QuickAccessibilityControl';
import { SafeImage } from '../components/SafeImage';
import { useGame } from '../context/GameContext';
import { UI_COPY } from '../data/translations';
import type { PlayerProfile } from '../types/game';

const GOAL_LABELS: Record<string, { th: string; en: string; colorClass: string }> = {
  vocabulary: { th: 'คำศัพท์ (Vocabulary)', en: 'Vocabulary', colorClass: 'text-secondary' },
  grammar: { th: 'ไวยากรณ์ (Grammar)', en: 'Grammar', colorClass: 'text-tertiary' },
  conversation: { th: 'บทสนทนา (Conversation)', en: 'Conversation', colorClass: 'text-tertiary' },
  general: { th: 'ภาษาอังกฤษทั่วไป', en: 'General English', colorClass: 'text-primary' },
};

const LEVEL_BADGE_STYLES: Record<string, string> = {
  'Pre-A1': 'bg-primary-container text-on-primary-container',
  A1: 'bg-secondary-container text-on-secondary-container',
  A2: 'bg-tertiary-container text-on-tertiary-container',
};

export function ProfileSelectionScreen() {
  const {
    profiles,
    activeProfile,
    maxProfiles,
    navigate,
    selectProfile,
    setEditingProfileId,
    deleteProfile,
    exportSavesJson,
    importSavesJson,
    cloudUser,
    authReady,
    cloudSyncStatus,
    cloudSyncError,
    signInWithGoogle,
    signOutCloud,
    pushSaveToCloud,
    uiLanguage,
    showToast,
  } = useGame();

  const copy = UI_COPY[uiLanguage];
  const [deleteTarget, setDeleteTarget] = useState<PlayerProfile | null>(null);
  const [a11yModalOpen, setA11yModalOpen] = useState(false);
  const [cloudBusy, setCloudBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePlayProfile = (profile: PlayerProfile) => {
    selectProfile(profile.id);
    navigate('character-creator');
  };

  const handleEditProfile = (profile: PlayerProfile) => {
    setEditingProfileId(profile.id);
    navigate('create-profile');
  };

  const handleCreateNew = () => {
    setEditingProfileId(null);
    navigate('create-profile');
  };

  const handleExport = () => {
    const json = exportSavesJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lifequest-saves-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(
      uiLanguage === 'th'
        ? 'ส่งออกไฟล์สำรองข้อมูล (.json) สำเร็จ'
        : 'Exported backup file (.json) successfully'
    );
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const result = importSavesJson(text);
    showToast(result.message);
    e.target.value = '';
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    if (profiles.length <= 1) {
      showToast(
        uiLanguage === 'th'
          ? 'ต้องมีโปรไฟล์ผู้เล่นอย่างน้อย 1 โปรไฟล์'
          : 'At least 1 player profile is required'
      );
      setDeleteTarget(null);
      return;
    }
    deleteProfile(deleteTarget.id);
    showToast(
      uiLanguage === 'th'
        ? `ลบโปรไฟล์ "${deleteTarget.nickname}" เรียบร้อยแล้ว`
        : `Deleted profile "${deleteTarget.nickname}"`
    );
    setDeleteTarget(null);
  };

  const emptyCount = Math.max(0, maxProfiles - profiles.length);

  return (
    <main className="studio-mesh-bg min-h-screen w-full p-gutter-md md:p-gutter-xl pb-24 flex flex-col gap-gutter-md md:gap-gutter-lg max-w-[1440px] mx-auto">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        onChange={handleImportFile}
        className="hidden"
      />

      {/* Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-3 md:gap-gutter-md">
          <button
            type="button"
            onClick={() => navigate('create-profile')}
            className="inline-flex items-center justify-center gap-2 w-12 h-12 md:w-auto md:min-h-12 md:px-5 md:py-2.5 rounded-full glass-panel text-on-surface hover:brightness-95 cursor-pointer shrink-0"
            aria-label={uiLanguage === 'th' ? 'กลับหน้าสร้างบัญชี' : 'Back to Account Creation'}
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              arrow_back
            </span>
            <span className="hidden md:inline font-headline text-label-lg">
              {uiLanguage === 'th' ? 'สร้างบัญชี / แต่งตัว' : 'Create Account'}
            </span>
          </button>
          <div>
            <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
              {copy.whoIsPlaying}
            </h1>
            <p className="font-body text-label-sm md:text-body-md text-on-surface-variant">
              {copy.whoIsPlayingSub}
            </p>
          </div>
        </div>

        {/* Save Backup & Quick Accessibility Controls */}
        <div className="w-full md:w-auto flex flex-wrap items-center gap-2 md:gap-gutter-sm">
          <QuickAccessibilityControl
            compact
            onOpenFullSettings={() => setA11yModalOpen(true)}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-1.5 md:gap-2 min-h-[44px] md:min-h-12 px-3 md:px-5 py-2 md:py-2.5 rounded-full bg-surface-container-low text-on-surface border border-outline-variant md:border-2 shadow-sm hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-blue/50 cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md md:text-title-lg text-primary" aria-hidden="true">
              upload_file
            </span>
            <span className="font-headline text-label-sm md:text-label-lg">{copy.importSave}</span>
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center justify-center gap-1.5 md:gap-2 min-h-[44px] md:min-h-12 px-3 md:px-5 py-2 md:py-2.5 rounded-full bg-surface-container-low text-on-surface border border-outline-variant md:border-2 shadow-sm hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-blue/50 cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md md:text-title-lg text-secondary" aria-hidden="true">
              download
            </span>
            <span className="font-headline text-label-sm md:text-label-lg">{copy.exportSave}</span>
          </button>
        </div>
      </header>

      {/* Firebase Google Cloud Account Banner */}
      <section
        aria-label={uiLanguage === 'th' ? 'บัญชีคลาวด์ Firebase' : 'Firebase Cloud Account'}
        className="rounded-3xl glass-panel p-4 flex flex-col gap-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {cloudUser?.photoURL ? (
              <img
                src={cloudUser.photoURL}
                alt={cloudUser.displayName || 'Google User'}
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-full border-2 border-white shadow-sm shrink-0"
              />
            ) : (
              <div className="w-11 h-11 rounded-full bg-primary-container text-primary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
                  {cloudUser ? 'cloud_done' : 'cloud_sync'}
                </span>
              </div>
            )}
            <div className="min-w-0">
              <h2 className="font-title text-title-sm md:text-title-md text-on-surface truncate">
                {cloudUser
                  ? `${cloudUser.displayName || cloudUser.email}`
                  : uiLanguage === 'th'
                  ? 'ซิงค์ความคืบหน้าขึ้นคลาวด์ด้วย Google (Firebase)'
                  : 'Sync Progress to Cloud with Google (Firebase)'}
              </h2>
              <p className="font-label text-label-sm text-on-surface-variant truncate">
                {cloudUser
                  ? cloudSyncStatus === 'syncing'
                    ? uiLanguage === 'th'
                      ? 'กำลังบันทึกข้อมูลขึ้นคลาวด์...'
                      : 'Syncing to cloud...'
                    : uiLanguage === 'th'
                    ? `เชื่อมต่อบัญชี ${cloudUser.email} แล้ว · บันทึกอัตโนมัติ`
                    : `Connected ${cloudUser.email} · Auto-sync active`
                  : uiLanguage === 'th'
                  ? 'ล็อกอินครั้งเดียวเพื่อเก็บคำศัพท์ ประวัติการเรียน และสถิติจรวดข้ามทุกอุปกรณ์'
                  : 'Sign in once to back up vocabulary, study logs, and Rocket stats across devices'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!cloudUser ? (
              <button
                type="button"
                disabled={!authReady || cloudBusy}
                onClick={async () => {
                  setCloudBusy(true);
                  const res = await signInWithGoogle();
                  setCloudBusy(false);
                  showToast(res.message);
                }}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2 rounded-full bg-primary text-on-primary font-headline text-label-md shadow-sm hover:brightness-110 disabled:opacity-60 cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  login
                </span>
                <span>
                  {cloudBusy
                    ? uiLanguage === 'th'
                      ? 'กำลังเข้าสู่ระบบ...'
                      : 'Signing in...'
                    : uiLanguage === 'th'
                    ? 'เข้าสู่ระบบ Google'
                    : 'Google Sign-In'}
                </span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={cloudBusy || cloudSyncStatus === 'syncing'}
                  onClick={async () => {
                    setCloudBusy(true);
                    const res = await pushSaveToCloud();
                    setCloudBusy(false);
                    showToast(res.message);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-1.5 rounded-full bg-secondary text-on-secondary font-headline text-label-sm cursor-pointer disabled:opacity-60"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    cloud_upload
                  </span>
                  <span>{uiLanguage === 'th' ? 'ซิงค์ตอนนี้' : 'Sync Now'}</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await signOutCloud();
                    showToast(
                      uiLanguage === 'th' ? 'ออกจากระบบคลาวด์แล้ว' : 'Signed out of cloud'
                    );
                  }}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-1.5 rounded-full bg-surface-container text-on-surface border border-outline-variant font-headline text-label-sm cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    logout
                  </span>
                  <span>{uiLanguage === 'th' ? 'ออกจากระบบ' : 'Sign Out'}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {cloudSyncError && (
          <p className="rounded-xl bg-error-container/80 border border-error/40 px-3 py-2 text-xs text-on-error-container font-medium">
            {cloudSyncError}
          </p>
        )}
      </section>

      {/* Up to 5 Local Profiles Grid */}
      <section aria-label="รายการโปรไฟล์ผู้เล่น" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-gutter-lg items-stretch">
        {profiles.map((profile) => {
          const isActive = profile.id === activeProfile.id;
          const pct = Math.min(100, Math.round((profile.exp / Math.max(1, profile.expToNext)) * 100));
          const goalInfo = GOAL_LABELS[profile.goal] || GOAL_LABELS.general;
          const levelBadge = LEVEL_BADGE_STYLES[profile.startingLevel] || LEVEL_BADGE_STYLES['Pre-A1'];

          return (
            <article
              key={profile.id}
              className={`h-full rounded-3xl glass-panel ${
                isActive ? 'ring-2 ring-sky-blue' : ''
              } p-gutter-md md:p-gutter-lg flex flex-col justify-between gap-3 md:gap-gutter-md`}
            >
              <div className="flex flex-col gap-3 md:gap-gutter-md">
                <header className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <SafeImage
                      src={profile.avatarUrl}
                      alt={`ตัวละครของ${profile.nickname}`}
                      className={`w-14 h-14 md:w-16 md:h-16 rounded-full object-cover border-2 ${profile.borderColor} shrink-0`}
                      fallbackIcon="person"
                    />
                    <div className="min-w-0">
                      <h2 className="font-title text-title-md md:text-title-lg text-on-surface truncate">
                        {profile.nickname}
                      </h2>
                      <p className="font-body text-label-sm md:text-body-md text-on-surface-variant truncate">
                        {profile.characterName} · {profile.pronouns.toUpperCase()}
                      </p>
                    </div>
                  </div>
                  <span className={`font-accent text-label-sm px-2.5 md:px-3 py-1 rounded-full shrink-0 ${levelBadge}`}>
                    Lv. {profile.level}
                  </span>
                </header>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-sm text-on-surface-variant">
                      {uiLanguage === 'th' ? 'ความคืบหน้า EXP' : 'EXP Progress'}
                    </span>
                    <span className="font-accent text-label-sm text-primary tabular-nums">
                      {profile.exp} / {profile.expToNext.toLocaleString()} EXP
                    </span>
                  </div>
                  <div className="w-full h-2 md:h-2.5 rounded-full bg-surface-container overflow-hidden">
                    <div
                      className="h-full rounded-full bg-secondary-mint transition-all duration-300"
                      style={{ width: `${Math.max(8, pct)}%` }}
                    />
                  </div>
                </div>

                <div className="rounded-lg bg-surface-container p-3 flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-sm text-on-surface-variant">
                      {uiLanguage === 'th' ? 'เป้าหมาย:' : 'Goal:'}{' '}
                      {uiLanguage === 'th' ? goalInfo.th : goalInfo.en}
                    </span>
                    <span className={`font-accent text-label-sm ${goalInfo.colorClass}`}>
                      {profile.startingLevel}
                    </span>
                  </div>
                  <span className="font-body text-body-md text-on-surface">{profile.summaryText}</span>
                </div>
              </div>

              <footer className="flex items-center gap-2 pt-2 border-t border-outline-variant/60">
                <button
                  type="button"
                  onClick={() => handlePlayProfile(profile)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-full bg-primary text-on-primary font-headline text-label-lg hover:brightness-110 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    play_arrow
                  </span>
                  <span>{copy.playBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleEditProfile(profile)}
                  aria-label={`แก้ไขโปรไฟล์ ${profile.nickname}`}
                  className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container text-on-surface border border-outline-variant hover:bg-surface-container-high cursor-pointer"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    edit
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(profile)}
                  aria-label={`ลบโปรไฟล์ ${profile.nickname}`}
                  className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-coral-container text-error hover:brightness-95 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    delete
                  </span>
                </button>
              </footer>
            </article>
          );
        })}

        {/* Create New Profile Slot */}
        {emptyCount > 0 && (
          <button
            type="button"
            onClick={handleCreateNew}
            className="h-full min-h-[112px] md:min-h-[260px] rounded-xl md:rounded-2xl bg-surface-container/80 border-2 border-dashed border-sky-blue p-4 md:p-gutter-lg flex md:flex-col items-center justify-center gap-3 text-left md:text-center hover:bg-primary-container/50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-blue/50 transition-colors cursor-pointer"
          >
            <div className="w-12 h-12 md:w-16 md:h-16 rounded-full bg-primary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-headline-md text-primary" aria-hidden="true">
                person_add
              </span>
            </div>
            <div>
              <h2 className="font-title text-title-md md:text-title-lg text-on-surface">
                {copy.createNewProfile}
              </h2>
              <p className="font-body text-label-sm md:text-body-md text-on-surface-variant">
                {copy.emptySlotsLabel(emptyCount)}
              </p>
            </div>
          </button>
        )}

        {/* Additional Empty Slots up to 5 */}
        {Array.from({ length: Math.max(0, emptyCount - 1) }).map((_, idx) => {
          const slotNumber = profiles.length + idx + 2;
          return (
            <button
              key={`empty-${slotNumber}`}
              type="button"
              onClick={handleCreateNew}
              className="hidden md:flex h-full min-h-[260px] rounded-2xl bg-surface-container/50 border-2 border-dashed border-outline-variant p-gutter-lg flex-col items-center justify-center gap-3 text-center hover:border-sky-blue hover:bg-primary-container/30 transition-colors cursor-pointer"
            >
              <div className="w-14 h-14 rounded-full bg-surface-container-low border border-outline-variant flex items-center justify-center">
                <span className="material-symbols-outlined text-title-lg text-on-surface-variant" aria-hidden="true">
                  add
                </span>
              </div>
              <span className="font-title text-title-md text-on-surface-variant">
                {copy.emptySlotLabel(slotNumber)}
              </span>
            </button>
          );
        })}
      </section>

      {/* Confirmation Modal for Destructive Delete */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-dark-navy/45 backdrop-blur-sm flex items-center justify-center p-gutter-lg"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
        >
          <div className="w-full max-w-md rounded-3xl glass-panel p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-coral-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-headline-md text-error" aria-hidden="true">
                  warning
                </span>
              </div>
              <div>
                <h2 id="delete-modal-title" className="font-title text-title-lg text-on-surface">
                  {copy.deleteConfirmTitle}
                </h2>
                <p className="font-body text-body-md text-on-surface-variant">
                  {uiLanguage === 'th'
                    ? `คุณต้องการลบโปรไฟล์ "${deleteTarget.nickname}" ใช่หรือไม่? การกระทำนี้ไม่สามารถย้อนกลับได้`
                    : `Delete profile "${deleteTarget.nickname}" permanently? This action cannot be undone.`}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-gutter-sm pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[44px] px-5 py-2 rounded-full bg-surface-container text-on-surface border border-outline-variant font-headline text-label-lg cursor-pointer"
              >
                {copy.cancelBtn}
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="min-h-[44px] px-5 py-2 rounded-full bg-error text-on-error font-headline text-label-lg cursor-pointer"
              >
                {copy.deleteConfirmBtn}
              </button>
            </div>
          </div>
        </div>
      )}
      <AccessibilityModal
        isOpen={a11yModalOpen}
        mode="accessibility"
        onClose={() => setA11yModalOpen(false)}
      />
    </main>
  );
}
