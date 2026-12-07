import React, { useState } from 'react';
import { useGame } from '../context/GameContext';
import { UI_COPY } from '../data/translations';
import type {
  AccessibilitySettings,
  LearningGoal,
  StartingLevel,
  UiLanguage,
} from '../types/game';

const GOAL_CARDS: {
  id: LearningGoal;
  icon: string;
  iconColor: string;
  titleTh: string;
  titleEn: string;
  descTh: string;
  descEn: string;
}[] = [
  {
    id: 'vocabulary',
    icon: 'menu_book',
    iconColor: 'text-primary',
    titleTh: 'คำศัพท์ (Vocabulary)',
    titleEn: 'Vocabulary',
    descTh: 'จำคำศัพท์ที่ใช้จริงในชีวิตประจำวัน',
    descEn: 'Build practical everyday English words',
  },
  {
    id: 'grammar',
    icon: 'extension',
    iconColor: 'text-tertiary',
    titleTh: 'ไวยากรณ์ (Grammar)',
    titleEn: 'Grammar',
    descTh: 'เรียงประโยคและเข้าใจโครงสร้างง่ายๆ',
    descEn: 'Master clear sentence structure easily',
  },
  {
    id: 'conversation',
    icon: 'forum',
    iconColor: 'text-secondary',
    titleTh: 'บทสนทนา (Conversation)',
    titleEn: 'Conversation',
    descTh: 'ฝึกโต้ตอบกับชาวเมือง Lingua Town',
    descEn: 'Practice talking with Lingua Town residents',
  },
  {
    id: 'general',
    icon: 'public',
    iconColor: 'text-warning',
    titleTh: 'ภาษาอังกฤษทั่วไป (General)',
    titleEn: 'General English',
    descTh: 'ผสมผสานทุกทักษะอย่างสมดุล',
    descEn: 'Balanced mix across all English skills',
  },
];

const LEVELS: {
  id: StartingLevel;
  descTh: string;
  descEn: string;
}[] = [
  { id: 'Pre-A1', descTh: 'เริ่มต้นใหม่จากพื้นฐาน', descEn: 'Starting from basics' },
  { id: 'A1', descTh: 'สื่อสารประโยคสั้นๆ ได้', descEn: 'Short simple phrases' },
  { id: 'A2', descTh: 'เข้าใจบทสนทนาทั่วไป', descEn: 'Everyday conversations' },
];

export function ProfileCreationScreen() {
  const {
    profiles,
    editingProfileId,
    setEditingProfileId,
    createOrUpdateProfile,
    navigate,
    uiLanguage,
    showToast,
  } = useGame();

  const existing = editingProfileId
    ? profiles.find((p) => p.id === editingProfileId)
    : undefined;

  const [nickname, setNickname] = useState(existing?.nickname ?? 'น้ำใส');
  const [characterName, setCharacterName] = useState(existing?.characterName ?? 'NamsaiSky');
  const [goal, setGoal] = useState<LearningGoal>(existing?.goal ?? 'vocabulary');
  const [startingLevel, setStartingLevel] = useState<StartingLevel>(existing?.startingLevel ?? 'Pre-A1');
  const [preferredLanguage, setPreferredLanguage] = useState<UiLanguage>(
    existing?.preferredLanguage ?? uiLanguage
  );
  const [accessibility, setAccessibility] = useState<AccessibilitySettings>(
    existing?.accessibility ?? {
      visualCaptions: true,
      largeText: false,
      reducedMotion: false,
      soundEnabled: true,
    }
  );

  const copy = UI_COPY[preferredLanguage];
  const isTh = preferredLanguage === 'th';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const saved = createOrUpdateProfile({
      id: existing?.id,
      nickname,
      characterName,
      goal,
      startingLevel,
      preferredLanguage,
      accessibility,
    });
    setEditingProfileId(null);
    showToast(
      isTh
        ? `บันทึกโปรไฟล์ "${saved.nickname}" เรียบร้อยแล้ว`
        : `Saved profile "${saved.nickname}"`
    );
    navigate('character-creator');
  };

  return (
    <main className="min-h-screen w-full max-w-[1280px] mx-auto p-gutter-md md:p-gutter-xl flex flex-col gap-gutter-md md:gap-gutter-lg pb-12">
      {/* Header with Back Navigation & Step Progress */}
      <header className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-3 md:gap-gutter-md">
          <button
            type="button"
            onClick={() => {
              setEditingProfileId(null);
              navigate('profiles');
            }}
            aria-label="ย้อนกลับ"
            className="inline-flex items-center justify-center gap-2 w-12 h-12 md:w-auto md:min-h-[48px] md:px-5 md:py-2.5 rounded-full bg-surface-container-low text-on-surface border border-outline-variant md:border-2 shadow-sm hover:bg-surface-container-high cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              arrow_back
            </span>
            <span className="hidden md:inline font-headline text-label-lg">
              {isTh ? 'ย้อนกลับ' : 'Back'}
            </span>
          </button>
          <div>
            <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
              {existing ? copy.editProfileTitle : copy.createProfileTitle}
            </h1>
            <p className="font-body text-label-sm md:text-body-md text-on-surface-variant">
              {copy.createProfileStep}
            </p>
          </div>
        </div>

        <div className="hidden md:inline-flex items-center gap-2 px-4 py-2 rounded-full bg-mint-container text-on-secondary-container">
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            shield
          </span>
          <span className="font-label text-label-sm">{copy.privacyBadge}</span>
        </div>
      </header>

      {/* Two-Column Onboarding Form */}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md lg:gap-gutter-lg items-start">
        {/* Left Column: Identity, Goal, Starting Level */}
        <div className="lg:col-span-7 flex flex-col gap-gutter-md lg:gap-gutter-lg">
          {/* Names Card */}
          <section className="rounded-xl md:rounded-2xl bg-surface-container-low border border-outline-variant shadow-sm md:shadow-md p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="hidden md:block font-title text-title-lg text-on-surface">
              {copy.playerInfoTitle}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-gutter-md">
              <label className="flex flex-col gap-1.5">
                <span className="font-headline text-label-lg text-on-surface">
                  {copy.nicknameLabel}
                </span>
                <input
                  type="text"
                  required
                  maxLength={24}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="เช่น น้ำใส, พี่ต้น"
                  className="w-full min-h-12 px-4 py-2.5 rounded-md md:rounded-xl bg-surface-container border border-outline-variant md:border-2 text-body-lg text-on-surface focus:border-primary focus:ring-4 focus:ring-sky-blue/25 focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-headline text-label-lg text-on-surface">
                  {copy.characterNameLabel}
                </span>
                <div className="relative flex items-center">
                  <span
                    aria-hidden="true"
                    className="material-symbols-outlined absolute left-3.5 text-title-lg text-primary pointer-events-none"
                  >
                    badge
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={24}
                    value={characterName}
                    onChange={(e) => setCharacterName(e.target.value)}
                    placeholder="เช่น NamsaiSky"
                    className="w-full min-h-12 pl-11 pr-4 py-2.5 rounded-md md:rounded-xl bg-surface-container border border-outline-variant md:border-2 text-body-lg text-on-surface focus:border-primary focus:ring-4 focus:ring-sky-blue/25 focus:outline-none"
                  />
                </div>
              </label>
            </div>
          </section>

          {/* Learning Goal Card */}
          <section className="rounded-xl md:rounded-2xl bg-surface-container-low border border-outline-variant shadow-sm md:shadow-md p-gutter-md md:p-gutter-lg flex flex-col gap-3 md:gap-gutter-md">
            <div>
              <h2 className="font-title text-title-md md:text-title-lg text-on-surface">
                {copy.learningGoalTitle}
              </h2>
              <p className="hidden md:block font-body text-body-md text-on-surface-variant">
                {copy.learningGoalSub}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 md:gap-gutter-sm">
              {GOAL_CARDS.map((card) => {
                const selected = goal === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => setGoal(card.id)}
                    className={`text-left p-2.5 md:p-4 rounded-lg md:rounded-xl border-2 flex items-center md:items-start gap-2 md:gap-3 transition-colors cursor-pointer ${
                      selected
                        ? 'border-primary bg-primary-container/70'
                        : 'border-outline-variant bg-surface-container md:bg-surface-container-low hover:border-sky-blue'
                    }`}
                  >
                    <span
                      className={`material-symbols-outlined text-title-lg md:text-headline-md shrink-0 ${
                        selected ? 'text-primary' : card.iconColor
                      }`}
                      aria-hidden="true"
                    >
                      {card.icon}
                    </span>
                    <span className="flex flex-col min-w-0">
                      <span
                        className={`font-title text-label-sm md:text-title-md ${
                          selected ? 'text-on-primary-container' : 'text-on-surface'
                        }`}
                      >
                        {isTh ? card.titleTh : card.titleEn}
                      </span>
                      <span className="hidden md:block font-body text-body-md text-on-surface-variant">
                        {isTh ? card.descTh : card.descEn}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Starting Level Card */}
          <section className="rounded-xl md:rounded-2xl bg-surface-container-low border border-outline-variant shadow-sm md:shadow-md p-gutter-md md:p-gutter-lg flex flex-col gap-3 md:gap-gutter-md">
            <div>
              <h2 className="font-title text-title-md md:text-title-lg text-on-surface">
                {copy.startingLevelTitle}
              </h2>
              <p className="hidden md:block font-body text-body-md text-on-surface-variant">
                {copy.startingLevelSub}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2 md:gap-gutter-sm">
              {LEVELS.map((lvl) => {
                const selected = startingLevel === lvl.id;
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => setStartingLevel(lvl.id)}
                    className={`min-h-[48px] p-2.5 md:p-4 rounded-lg md:rounded-xl border-2 text-center md:text-left flex flex-col justify-center gap-1 transition-colors cursor-pointer ${
                      selected
                        ? 'border-primary bg-primary-container/70'
                        : 'border-outline-variant bg-surface-container md:bg-surface-container-low hover:border-sky-blue'
                    }`}
                  >
                    <span
                      className={`font-accent text-label-lg md:text-title-lg ${
                        selected ? 'text-primary' : 'text-on-surface'
                      }`}
                    >
                      {lvl.id}
                    </span>
                    <span className="hidden md:block font-body text-body-md text-on-surface-variant">
                      {isTh ? lvl.descTh : lvl.descEn}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right Column: Language, Accessibility Preferences & Next CTA */}
        <div className="lg:col-span-5 flex flex-col gap-gutter-md lg:gap-gutter-lg">
          {/* Preferred Language */}
          <section className="rounded-xl md:rounded-2xl bg-surface-container-low border border-outline-variant shadow-sm md:shadow-md p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-title text-title-md md:text-title-lg text-on-surface">
              {copy.preferredLangTitle}
            </h2>
            <div className="grid grid-cols-2 gap-gutter-sm">
              <button
                type="button"
                onClick={() => setPreferredLanguage('th')}
                className={`min-h-12 px-4 py-2.5 rounded-xl border-2 font-headline text-label-lg cursor-pointer ${
                  preferredLanguage === 'th'
                    ? 'border-primary bg-primary-container text-on-primary-container'
                    : 'border-outline-variant bg-surface-container-low text-on-surface-variant hover:border-sky-blue'
                }`}
              >
                ภาษาไทย (แนะนำ)
              </button>
              <button
                type="button"
                onClick={() => setPreferredLanguage('en')}
                className={`min-h-12 px-4 py-2.5 rounded-xl border-2 font-accent text-label-lg cursor-pointer ${
                  preferredLanguage === 'en'
                    ? 'border-primary bg-primary-container text-on-primary-container'
                    : 'border-outline-variant bg-surface-container-low text-on-surface-variant hover:border-sky-blue'
                }`}
              >
                English
              </button>
            </div>
          </section>

          {/* Accessibility Preferences */}
          <section className="rounded-xl md:rounded-2xl bg-surface-container-low border border-outline-variant shadow-sm md:shadow-md p-gutter-md md:p-gutter-lg flex flex-col gap-3 md:gap-gutter-md">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-title-lg text-tertiary" aria-hidden="true">
                accessibility_new
              </span>
              <h2 className="font-title text-title-md md:text-title-lg text-on-surface">
                {copy.a11yTitle}
              </h2>
            </div>

            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-container cursor-pointer">
              <span className="flex flex-col min-w-0">
                <span className="font-title text-body-md md:text-title-md text-on-surface">
                  {isTh ? 'โหมดแจ้งเตือนด้วยภาพและคำบรรยาย' : 'Visual Captions Mode'}
                </span>
                <span className="hidden md:block font-body text-body-md text-on-surface-variant">
                  {isTh ? 'เล่นได้ครบทุกภารกิจโดยไม่ต้องเปิดเสียง' : 'Play completely without sound'}
                </span>
              </span>
              <input
                type="checkbox"
                checked={accessibility.visualCaptions}
                onChange={() =>
                  setAccessibility((a) => ({ ...a, visualCaptions: !a.visualCaptions }))
                }
                className="w-6 h-6 rounded text-primary focus:ring-sky-blue shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-container cursor-pointer">
              <span className="flex flex-col min-w-0">
                <span className="font-title text-body-md md:text-title-md text-on-surface">
                  {isTh ? 'ตัวอักษรขนาดใหญ่พิเศษ' : 'Extra Large Text'}
                </span>
                <span className="hidden md:block font-body text-body-md text-on-surface-variant">
                  {isTh ? 'ขยายข้อความบทสนทนาและคำอธิบาย' : 'Enlarge dialogue and lesson text'}
                </span>
              </span>
              <input
                type="checkbox"
                checked={accessibility.largeText}
                onChange={() => setAccessibility((a) => ({ ...a, largeText: !a.largeText }))}
                className="w-6 h-6 rounded text-primary focus:ring-sky-blue shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-container cursor-pointer">
              <span className="flex flex-col min-w-0">
                <span className="font-title text-body-md md:text-title-md text-on-surface">
                  {isTh ? 'ลดการเคลื่อนไหว (Reduced Motion)' : 'Reduced Motion'}
                </span>
                <span className="hidden md:block font-body text-body-md text-on-surface-variant">
                  {isTh ? 'ลดเอฟเฟกต์แอนิเมชันเพื่อความสบายตา' : 'Gentle transitions and reduced animations'}
                </span>
              </span>
              <input
                type="checkbox"
                checked={accessibility.reducedMotion}
                onChange={() =>
                  setAccessibility((a) => ({ ...a, reducedMotion: !a.reducedMotion }))
                }
                className="w-6 h-6 rounded text-primary focus:ring-sky-blue shrink-0"
              />
            </label>
          </section>

          {/* Primary Action to Character Creator */}
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 min-h-14 px-6 py-3.5 rounded-full bg-primary text-on-primary border-b-4 border-on-primary-container/30 shadow-lg hover:brightness-110 active:translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-blue/50 transition-transform duration-150 cursor-pointer"
          >
            <span className="font-headline text-label-lg">{copy.nextToStudio}</span>
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              arrow_forward
            </span>
          </button>
        </div>
      </form>
    </main>
  );
}
