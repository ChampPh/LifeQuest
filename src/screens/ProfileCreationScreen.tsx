import React, { useState } from 'react';
import { AccessibilityModal } from '../components/AccessibilityModal';
import { CharacterStudioCanvas } from '../components/CharacterStudioCanvas';
import { QuickAccessibilityControl } from '../components/QuickAccessibilityControl';
import { useGame } from '../context/GameContext';
import {
  DEFAULT_APPEARANCE,
  EYE_OPTIONS,
  GENDER_IDENTITY_OPTIONS,
  MOUTH_OPTIONS,
  PRONOUN_OPTIONS,
  SKIN_TONE_SWATCHES,
} from '../data/assets';
import { DEFAULT_ACCESSIBILITY } from '../data/curriculum';
import { UI_COPY } from '../data/translations';
import type {
  AccessibilitySettings,
  CharacterAppearance,
  ColorVisionMode,
  GenderIdentityId,
  LearningGoal,
  PronounId,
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
    activeProfile,
    editingProfileId,
    setEditingProfileId,
    createOrUpdateProfile,
    navigate,
    uiLanguage,
    setUiLanguage,
    showToast,
  } = useGame();

  const existing = editingProfileId
    ? profiles.find((p) => p.id === editingProfileId)
    : undefined;

  const [nickname, setNickname] = useState(existing?.nickname ?? '');
  const [characterName, setCharacterName] = useState(existing?.characterName ?? '');
  const [genderIdentity, setGenderIdentity] = useState<GenderIdentityId>(
    existing?.genderIdentity ?? 'female'
  );
  const [pronouns, setPronouns] = useState<PronounId>(existing?.pronouns ?? 'she');
  const [draftAppearance, setDraftAppearance] = useState<CharacterAppearance>(
    existing?.appearance ?? { ...DEFAULT_APPEARANCE }
  );
  const [focusTarget, setFocusTarget] = useState<'full' | 'face'>('full');
  const [angleDeg, setAngleDeg] = useState(0);

  const [goal, setGoal] = useState<LearningGoal>(existing?.goal ?? 'vocabulary');
  const [startingLevel, setStartingLevel] = useState<StartingLevel>(
    existing?.startingLevel ?? 'Pre-A1'
  );
  const [preferredLanguage, setPreferredLanguage] = useState<UiLanguage>(
    existing?.preferredLanguage ?? uiLanguage
  );
  const [accessibility, setAccessibility] = useState<AccessibilitySettings>(
    existing?.accessibility ?? { ...DEFAULT_ACCESSIBILITY }
  );
  const [a11yModalOpen, setA11yModalOpen] = useState(false);

  const applyDraftPreset = (preset: 'standard' | 'deaf' | 'vision' | 'both') => {
    if (preset === 'deaf') {
      setAccessibility((a) => ({
        ...a,
        deafFriendlyMode: true,
        visualCaptions: true,
        visualSoundRadar: true,
        hapticFeedback: true,
        readerPacing: true,
      }));
    } else if (preset === 'vision') {
      setAccessibility((a) => ({
        ...a,
        highContrast: true,
        largeText: true,
        colorVisionMode: a.colorVisionMode === 'standard' ? 'universal-cb' : a.colorVisionMode,
      }));
    } else if (preset === 'both') {
      setAccessibility((a) => ({
        ...a,
        deafFriendlyMode: true,
        visualCaptions: true,
        visualSoundRadar: true,
        hapticFeedback: true,
        readerPacing: true,
        highContrast: true,
        largeText: true,
        colorVisionMode: 'universal-cb',
      }));
    } else {
      setAccessibility({ ...DEFAULT_ACCESSIBILITY });
    }
  };

  const copy = UI_COPY[preferredLanguage];
  const isTh = preferredLanguage === 'th';

  const handleSelectGender = (opt: (typeof GENDER_IDENTITY_OPTIONS)[number]) => {
    setGenderIdentity(opt.id);
    setPronouns(opt.defaultPronoun);
    setDraftAppearance((prev) => ({
      ...prev,
      ...opt.presetPatch,
      genderIdentity: opt.id,
      pronouns: opt.defaultPronoun,
    }));
  };

  const handleSaveAndGo = (targetScreen: 'character-creator' | 'game-hud') => {
    const cleanNick = nickname.trim() || (isTh ? 'นักผจญภัย' : 'Explorer');
    const cleanChar = characterName.trim() || 'LinguaHero';
    const saved = createOrUpdateProfile({
      id: existing?.id,
      nickname: cleanNick,
      characterName: cleanChar,
      genderIdentity,
      pronouns,
      appearance: {
        ...draftAppearance,
        genderIdentity,
        pronouns,
      },
      goal,
      startingLevel,
      preferredLanguage,
      accessibility,
    });
    setEditingProfileId(null);
    showToast(
      isTh
        ? `สร้างบัญชี "${saved.nickname}" เรียบร้อยแล้ว!`
        : `Account "${saved.nickname}" is ready!`
    );
    navigate(targetScreen);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSaveAndGo('character-creator');
  };

  return (
    <main className="studio-mesh-bg h-[100dvh] w-full flex flex-col overflow-hidden">
      {/* Compact Glass Top Bar */}
      <header className="shrink-0 w-full max-w-[1440px] mx-auto px-3 md:px-gutter-xl pt-2.5 pb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {existing ? (
            <button
              type="button"
              onClick={() => {
                setEditingProfileId(null);
                navigate('profiles');
              }}
              aria-label={isTh ? 'ย้อนกลับ' : 'Back'}
              className="w-10 h-10 md:w-11 md:h-11 rounded-full glass-panel flex items-center justify-center text-on-surface hover:brightness-95 cursor-pointer shrink-0"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                arrow_back
              </span>
            </button>
          ) : (
            <div className="w-10 h-10 rounded-2xl bg-primary text-on-primary shadow-md flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                explore
              </span>
            </div>
          )}
          <div className="min-w-0">
            <h1 className="font-headline text-title-md md:text-headline-md text-on-surface truncate">
              {existing
                ? copy.editProfileTitle
                : isTh
                ? 'สร้างบัญชีและออกแบบตัวละคร'
                : 'Create Account & Hero'}
            </h1>
            <p className="hidden sm:block font-body text-label-sm text-on-surface-variant truncate">
              {isTh
                ? 'เลือกเพศ ชาย / หญิง / LGBTQ+ และดูตัวอย่าง 3 มิติสดๆ ไปพร้อมกัน'
                : 'Customize your account, Male / Female / LGBTQ+ identity, and live 3D look'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 md:gap-2 shrink-0">
          <QuickAccessibilityControl
            compact
            onOpenFullSettings={() => setA11yModalOpen(true)}
          />
          {/* Language Switch */}
          <div
            className="inline-flex items-center p-0.5 rounded-full glass-panel"
            role="group"
            aria-label="เลือกภาษา"
          >
            <button
              type="button"
              onClick={() => {
                setPreferredLanguage('th');
                setUiLanguage('th');
              }}
              className={`min-h-[34px] px-2.5 md:px-3 rounded-full font-headline text-label-sm cursor-pointer whitespace-nowrap ${
                preferredLanguage === 'th' ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface'
              }`}
            >
              ไทย
            </button>
            <button
              type="button"
              onClick={() => {
                setPreferredLanguage('en');
                setUiLanguage('en');
              }}
              className={`min-h-[34px] px-2.5 md:px-3 rounded-full font-accent text-label-sm cursor-pointer whitespace-nowrap ${
                preferredLanguage === 'en' ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface'
              }`}
            >
              EN
            </button>
          </div>

          {!existing && (
            <>
              <button
                type="button"
                onClick={() => navigate('profiles')}
                className="min-h-[40px] px-3 md:px-4 rounded-full glass-panel font-headline text-label-sm text-on-surface inline-flex items-center gap-1.5 hover:bg-surface-container-low cursor-pointer whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-title-md text-primary" aria-hidden="true">
                  group
                </span>
                <span className="hidden sm:inline">
                  {isTh ? `บัญชีที่บันทึก (${profiles.length})` : `Saved (${profiles.length})`}
                </span>
                <span className="sm:hidden tabular-nums">{profiles.length}</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('game-hud')}
                className="hidden md:inline-flex min-h-[40px] px-4 rounded-full bg-secondary text-on-secondary shadow-md font-headline text-label-sm items-center gap-1.5 hover:brightness-110 cursor-pointer whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  play_arrow
                </span>
                <span>{isTh ? `เข้าเล่นต่อ (${activeProfile.nickname})` : `Continue (${activeProfile.nickname})`}</span>
              </button>
            </>
          )}
        </div>
      </header>

      {/* Main Split Workspace: Pinned Live 3D Stage + Scrollable Account & Quick Face Form */}
      <div className="flex-1 min-h-0 w-full max-w-[1440px] mx-auto px-3 md:px-gutter-xl pb-2 md:pb-gutter-lg flex flex-col lg:grid lg:grid-cols-12 gap-2.5 md:gap-gutter-lg">
        {/* Pinned Live 3D Preview Stage (Top on Mobile, Left on Desktop) */}
        <section
          aria-label="ตัวอย่างตัวละคร 3 มิติแบบเรียลไทม์"
          className="shrink-0 h-[33dvh] min-h-[210px] lg:h-full lg:col-span-5 rounded-3xl glass-panel p-2.5 md:p-gutter-md flex flex-col justify-between relative overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 z-10">
            <div className="inline-flex items-center gap-1 p-1 rounded-full glass-card-soft">
              <button
                type="button"
                onClick={() => setFocusTarget('full')}
                className={`min-h-[34px] px-3 rounded-full font-headline text-label-sm cursor-pointer whitespace-nowrap ${
                  focusTarget === 'full' ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface'
                }`}
              >
                {isTh ? 'เต็มตัว' : 'Full Body'}
              </button>
              <button
                type="button"
                onClick={() => setFocusTarget('face')}
                className={`min-h-[34px] px-3 rounded-full font-headline text-label-sm cursor-pointer whitespace-nowrap ${
                  focusTarget === 'face' ? 'bg-tertiary text-on-tertiary shadow-sm' : 'text-on-surface'
                }`}
              >
                {isTh ? 'ซูมใบหน้า' : 'Face Zoom'}
              </button>
            </div>

            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => setAngleDeg((a) => a - 45)}
                aria-label={isTh ? 'หมุนซ้าย' : 'Rotate left'}
                className="w-9 h-9 rounded-full glass-card-soft flex items-center justify-center text-primary hover:bg-surface-container-low cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  rotate_left
                </span>
              </button>
              <button
                type="button"
                onClick={() => setAngleDeg((a) => a + 45)}
                aria-label={isTh ? 'หมุนขวา' : 'Rotate right'}
                className="w-9 h-9 rounded-full glass-card-soft flex items-center justify-center text-primary hover:bg-surface-container-low cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  rotate_right
                </span>
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 flex items-center justify-center">
            <CharacterStudioCanvas
              appearance={draftAppearance}
              turntableAngleDeg={angleDeg}
              zoomPercent={105}
              focusTarget={focusTarget}
              reducedMotion={accessibility.reducedMotion}
              className="h-full min-h-[150px]"
            />
          </div>

          <div className="flex items-center justify-between gap-2 text-label-sm text-on-surface-variant z-10 px-1">
            <span className="font-title text-on-surface truncate">
              {characterName.trim() || 'LinguaHero'} · {pronouns.toUpperCase()}
            </span>
            <span className="font-label text-label-sm text-primary shrink-0">
              {isTh ? 'ลากเพื่อหมุน 360°' : 'Drag to orbit 360°'}
            </span>
          </div>
        </section>

        {/* Scrollable Glass Account & Quick Face Customization Form */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 min-h-0 lg:col-span-7 overflow-y-auto pr-0.5 flex flex-col gap-3 md:gap-gutter-md pb-4"
        >
          {/* 1. Account Names */}
          <section className="rounded-3xl glass-panel p-3.5 md:p-gutter-lg flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-title text-title-md md:text-title-lg text-on-surface">
                {copy.playerInfoTitle}
              </h2>
              <span className="font-label text-label-sm text-secondary hidden sm:inline">
                {copy.privacyBadge}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 md:gap-gutter-md">
              <label className="flex flex-col gap-1">
                <span className="font-headline text-label-sm md:text-label-lg text-on-surface">
                  {copy.nicknameLabel}
                </span>
                <input
                  type="text"
                  maxLength={24}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder={isTh ? 'เช่น น้ำใส, ต้นกล้า, Alex' : 'e.g., Alex, Mint'}
                  className="w-full min-h-11 px-3.5 py-2 rounded-2xl bg-surface-container-low/90 border border-outline-variant text-body-md md:text-body-lg text-on-surface focus:border-primary focus:ring-4 focus:ring-sky-blue/25 focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-headline text-label-sm md:text-label-lg text-on-surface">
                  {copy.characterNameLabel}
                </span>
                <input
                  type="text"
                  maxLength={24}
                  value={characterName}
                  onChange={(e) => setCharacterName(e.target.value)}
                  placeholder={isTh ? 'เช่น SkyExplorer' : 'e.g., SkyExplorer'}
                  className="w-full min-h-11 px-3.5 py-2 rounded-2xl bg-surface-container-low/90 border border-outline-variant text-body-md md:text-body-lg text-on-surface focus:border-primary focus:ring-4 focus:ring-sky-blue/25 focus:outline-none"
                />
              </label>
            </div>
          </section>

          {/* 2. Inclusive Gender Identity (Male / Female / LGBTQ+) & Pronouns */}
          <section className="rounded-3xl glass-panel p-3.5 md:p-gutter-lg flex flex-col gap-3">
            <div>
              <h2 className="font-title text-title-md md:text-title-lg text-on-surface">
                {isTh ? 'เลือกเพศและสไตล์ตัวละคร (Male / Female / LGBTQ+)' : 'Identity & Style (Male / Female / LGBTQ+)'}
              </h2>
              <p className="font-body text-label-sm text-on-surface-variant">
                {isTh
                  ? 'กดเลือกแล้วดูตัวอย่างตัวละคร 3 มิติเปลี่ยนตามได้ทันที (ปรับแต่งรายละเอียดเพิ่มได้ทุกส่วน)'
                  : 'Tap to preview live on your 3D character (fully customizable anytime)'}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {GENDER_IDENTITY_OPTIONS.map((opt) => {
                const selected = genderIdentity === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectGender(opt)}
                    className={`min-h-[68px] p-2.5 md:p-3 rounded-2xl border-2 flex flex-col items-center justify-center text-center gap-1 transition-all cursor-pointer ${
                      selected
                        ? opt.id === 'lgbtq'
                          ? 'border-tertiary bg-purple-container/80 shadow-sm'
                          : 'border-primary bg-primary-container/80 shadow-sm'
                        : 'border-outline-variant/80 bg-surface-container-low/80 hover:border-sky-blue'
                    }`}
                  >
                    <span
                      className={`material-symbols-outlined text-title-lg md:text-headline-md ${
                        selected
                          ? opt.id === 'lgbtq'
                            ? 'text-tertiary'
                            : 'text-primary'
                          : 'text-on-surface-variant'
                      }`}
                      aria-hidden="true"
                    >
                      {opt.icon}
                    </span>
                    <span className="font-headline text-label-sm text-on-surface">
                      {isTh ? opt.labelTh : opt.labelEn}
                    </span>
                    <span className="hidden sm:block font-body text-[11px] text-on-surface-variant">
                      {isTh ? opt.subTh : opt.subEn}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Pronoun selector */}
            <div className="flex items-center gap-1.5 flex-wrap pt-1">
              <span className="font-label text-label-sm text-on-surface-variant mr-1">
                {isTh ? 'สรรพนาม:' : 'Pronouns:'}
              </span>
              {PRONOUN_OPTIONS.map((p) => {
                const active = pronouns === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setPronouns(p.id);
                      setDraftAppearance((d) => ({ ...d, pronouns: p.id }));
                    }}
                    className={`min-h-[34px] px-3 py-1 rounded-full font-label text-label-sm border cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-dark-navy text-surface border-dark-navy'
                        : 'bg-surface-container-low/80 text-on-surface border-outline-variant hover:border-primary'
                    }`}
                  >
                    {isTh ? p.labelTh : p.labelEn}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Live Quick Face & Skin Preview (Auto-Zooms Face!) */}
          <section className="rounded-3xl glass-panel p-3.5 md:p-gutter-lg flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-title text-title-md md:text-title-lg text-on-surface">
                {isTh ? 'ลองปรับหน้าตาแบบด่วน (ดูตัวอย่างสดบนจอ 3 มิติ)' : 'Quick Face & Skin Live Preview'}
              </h2>
              <button
                type="button"
                onClick={() => handleSaveAndGo('character-creator')}
                className="font-headline text-label-sm text-tertiary hover:underline cursor-pointer whitespace-nowrap"
              >
                {isTh ? 'แต่งละเอียดทั้งหมด →' : 'Full Face Studio →'}
              </button>
            </div>

            {/* Eyes quick picker */}
            <div className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">
                {isTh ? 'ดวงตา (แตะเพื่อซูมใบหน้า)' : 'Eyes (Auto Face Zoom)'}
              </span>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {EYE_OPTIONS.map((opt) => {
                  const selected = draftAppearance.eyeStyle === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setFocusTarget('face');
                        setDraftAppearance((d) => ({ ...d, eyeStyle: opt.id }));
                      }}
                      className={`min-h-[40px] px-3 py-1.5 rounded-xl border-2 font-headline text-label-sm shrink-0 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                        selected
                          ? 'border-tertiary bg-purple-container text-on-tertiary-container'
                          : 'border-outline-variant bg-surface-container-low/85 text-on-surface'
                      }`}
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        {opt.icon}
                      </span>
                      <span>{isTh ? opt.labelTh : opt.labelEn}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mouth quick picker */}
            <div className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">
                {isTh ? 'ปากและรอยยิ้ม' : 'Mouth & Smile'}
              </span>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {MOUTH_OPTIONS.map((opt) => {
                  const selected = draftAppearance.mouthStyle === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setFocusTarget('face');
                        setDraftAppearance((d) => ({ ...d, mouthStyle: opt.id }));
                      }}
                      className={`min-h-[40px] px-3 py-1.5 rounded-xl border-2 font-headline text-label-sm shrink-0 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                        selected
                          ? 'border-tertiary bg-purple-container text-on-tertiary-container'
                          : 'border-outline-variant bg-surface-container-low/85 text-on-surface'
                      }`}
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        {opt.icon}
                      </span>
                      <span>{isTh ? opt.labelTh : opt.labelEn}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Skin Tone Swatches */}
            <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
              <span className="font-label text-label-sm text-on-surface-variant">
                {isTh ? 'สีผิว:' : 'Skin Tone:'}
              </span>
              <div className="flex items-center gap-2 flex-wrap">
                {SKIN_TONE_SWATCHES.map((sw) => {
                  const selected = draftAppearance.skinTone === sw.hex;
                  return (
                    <button
                      key={sw.id}
                      type="button"
                      aria-label={isTh ? sw.labelTh : sw.labelEn}
                      onClick={() => setDraftAppearance((d) => ({ ...d, skinTone: sw.hex }))}
                      className={`w-8 h-8 rounded-full border-2 border-white shadow-sm cursor-pointer transition-transform ${
                        selected ? 'ring-3 ring-primary scale-110' : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: sw.hex }}
                    />
                  );
                })}
              </div>
            </div>
          </section>

          {/* 4. Learning Goal & Starting Level */}
          <section className="rounded-3xl glass-panel p-3.5 md:p-gutter-lg flex flex-col gap-3">
            <h2 className="font-title text-title-md md:text-title-lg text-on-surface">
              {copy.learningGoalTitle} & {copy.startingLevelTitle}
            </h2>

            <div className="grid grid-cols-2 gap-2">
              {GOAL_CARDS.map((card) => {
                const selected = goal === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => setGoal(card.id)}
                    className={`text-left p-2.5 md:p-3 rounded-2xl border-2 flex items-center gap-2 transition-colors cursor-pointer ${
                      selected
                        ? 'border-primary bg-primary-container/80'
                        : 'border-outline-variant/80 bg-surface-container-low/80 hover:border-sky-blue'
                    }`}
                  >
                    <span
                      className={`material-symbols-outlined text-title-lg shrink-0 ${
                        selected ? 'text-primary' : card.iconColor
                      }`}
                      aria-hidden="true"
                    >
                      {card.icon}
                    </span>
                    <span className="font-title text-label-sm text-on-surface truncate">
                      {isTh ? card.titleTh : card.titleEn}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-2">
              {LEVELS.map((lvl) => {
                const selected = startingLevel === lvl.id;
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => setStartingLevel(lvl.id)}
                    className={`min-h-[44px] p-2 rounded-2xl border-2 text-center flex flex-col justify-center cursor-pointer ${
                      selected
                        ? 'border-primary bg-primary-container/80'
                        : 'border-outline-variant/80 bg-surface-container-low/80 hover:border-sky-blue'
                    }`}
                  >
                    <span
                      className={`font-accent text-label-lg ${
                        selected ? 'text-primary' : 'text-on-surface'
                      }`}
                    >
                      {lvl.id}
                    </span>
                    <span className="hidden sm:block font-body text-[11px] text-on-surface-variant truncate">
                      {isTh ? lvl.descTh : lvl.descEn}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Comprehensive Accessibility Presets & Custom Toggles */}
            <div className="flex flex-col gap-2 pt-2 border-t border-outline-variant/60">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-title text-label-lg text-on-surface">
                  {isTh
                    ? 'โหมดการเข้าถึงสำหรับบัญชีนี้ (ปรับได้ทุกหน้าจอภายหลัง)'
                    : 'Accessibility Mode for This Profile'}
                </span>
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() => applyDraftPreset('deaf')}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-headline border cursor-pointer ${
                      accessibility.deafFriendlyMode && !accessibility.highContrast
                        ? 'bg-tertiary text-on-tertiary border-tertiary'
                        : 'bg-purple-container/70 text-on-tertiary-container border-tertiary/40'
                    }`}
                  >
                    {isTh ? 'ชุดผู้พิการทางหู' : 'Deaf-Friendly'}
                  </button>
                  <button
                    type="button"
                    onClick={() => applyDraftPreset('vision')}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-headline border cursor-pointer ${
                      accessibility.highContrast && !accessibility.deafFriendlyMode
                        ? 'bg-primary text-on-primary border-primary'
                        : 'bg-sky-container/70 text-on-primary-container border-primary/40'
                    }`}
                  >
                    {isTh ? 'ชุดสายตา/ตาบอดสี' : 'Vision & Color-Safe'}
                  </button>
                  <button
                    type="button"
                    onClick={() => applyDraftPreset('both')}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-headline border cursor-pointer ${
                      accessibility.deafFriendlyMode && accessibility.highContrast
                        ? 'bg-secondary text-on-secondary border-secondary'
                        : 'bg-surface-container text-on-surface border-outline-variant'
                    }`}
                  >
                    {isTh ? 'เปิดครบทั้ง 2 ชุด' : 'Enable Both'}
                  </button>
                  <button
                    type="button"
                    onClick={() => applyDraftPreset('standard')}
                    className="px-2 py-1 rounded-full text-[11px] font-label bg-surface-container text-on-surface-variant border border-outline-variant cursor-pointer"
                  >
                    {isTh ? 'รีเซต' : 'Reset'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-purple-container/60 border border-tertiary/30 cursor-pointer">
                  <span className="font-label text-label-sm text-on-surface">
                    {isTh ? 'ผู้พิการทางหู' : 'Deaf-Friendly'}
                  </span>
                  <input
                    type="checkbox"
                    checked={accessibility.deafFriendlyMode}
                    onChange={() =>
                      setAccessibility((a) => {
                        const next = !a.deafFriendlyMode;
                        return {
                          ...a,
                          deafFriendlyMode: next,
                          visualCaptions: next ? true : a.visualCaptions,
                          visualSoundRadar: next ? true : a.visualSoundRadar,
                        };
                      })
                    }
                    className="w-5 h-5 rounded accent-tertiary"
                  />
                </label>

                <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-surface-container-low/75 border border-outline-variant/70 cursor-pointer">
                  <span className="font-label text-label-sm text-on-surface">
                    {isTh ? 'เรดาร์ภาพ' : 'Sound Radar'}
                  </span>
                  <input
                    type="checkbox"
                    checked={accessibility.visualSoundRadar}
                    onChange={() =>
                      setAccessibility((a) => ({ ...a, visualSoundRadar: !a.visualSoundRadar }))
                    }
                    className="w-5 h-5 rounded accent-primary"
                  />
                </label>

                <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-surface-container-low/75 border border-outline-variant/70 cursor-pointer">
                  <span className="font-label text-label-sm text-on-surface">
                    {isTh ? 'สั่นเตือนมือถือ' : 'Haptic Vibe'}
                  </span>
                  <input
                    type="checkbox"
                    checked={accessibility.hapticFeedback}
                    onChange={() =>
                      setAccessibility((a) => ({ ...a, hapticFeedback: !a.hapticFeedback }))
                    }
                    className="w-5 h-5 rounded accent-primary"
                  />
                </label>

                <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-sky-container/65 border border-primary/30 cursor-pointer">
                  <span className="font-label text-label-sm text-on-surface">
                    {isTh ? 'คอนทราสต์สูง' : 'High Contrast'}
                  </span>
                  <input
                    type="checkbox"
                    checked={accessibility.highContrast}
                    onChange={() =>
                      setAccessibility((a) => ({ ...a, highContrast: !a.highContrast }))
                    }
                    className="w-5 h-5 rounded accent-primary"
                  />
                </label>

                <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-surface-container-low/75 border border-outline-variant/70 cursor-pointer">
                  <span className="font-label text-label-sm text-on-surface">
                    {isTh ? 'อ่านสบาย (0.75x)' : 'Reader Pace'}
                  </span>
                  <input
                    type="checkbox"
                    checked={accessibility.readerPacing}
                    onChange={() =>
                      setAccessibility((a) => ({ ...a, readerPacing: !a.readerPacing }))
                    }
                    className="w-5 h-5 rounded accent-primary"
                  />
                </label>

                <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-surface-container-low/75 border border-outline-variant/70 cursor-pointer">
                  <span className="font-label text-label-sm text-on-surface">
                    {isTh ? 'อักษรใหญ่' : 'Large Text'}
                  </span>
                  <input
                    type="checkbox"
                    checked={accessibility.largeText}
                    onChange={() => setAccessibility((a) => ({ ...a, largeText: !a.largeText }))}
                    className="w-5 h-5 rounded accent-primary"
                  />
                </label>
              </div>

              {/* Color-Vision Safe Palette choice */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface-container-low/75 border border-outline-variant/70 px-3 py-2">
                <span className="font-label text-label-sm text-on-surface-variant">
                  {isTh ? 'โหมดตาบอดสี:' : 'Color Vision:'}
                </span>
                <div className="flex flex-wrap items-center gap-1">
                  {(
                    [
                      { id: 'standard', th: 'ปกติ', en: 'Standard' },
                      { id: 'universal-cb', th: 'สากล', en: 'Universal' },
                      { id: 'deuteranopia', th: 'แดง-เขียว', en: 'Red-Green' },
                      { id: 'tritanopia', th: 'น้ำเงิน-เหลือง', en: 'Blue-Yellow' },
                    ] as { id: ColorVisionMode; th: string; en: string }[]
                  ).map((cv) => (
                    <button
                      key={cv.id}
                      type="button"
                      onClick={() => setAccessibility((a) => ({ ...a, colorVisionMode: cv.id }))}
                      className={`px-2 py-0.5 rounded-lg text-[11px] font-headline border cursor-pointer ${
                        accessibility.colorVisionMode === cv.id
                          ? 'bg-primary text-on-primary border-primary'
                          : 'bg-surface-container text-on-surface border-outline-variant'
                      }`}
                    >
                      {isTh ? cv.th : cv.en}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Primary & Secondary Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 min-h-13 px-5 py-3 rounded-full bg-primary text-on-primary border-b-4 border-on-primary-container/30 shadow-lg hover:brightness-110 active:translate-y-0.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                face_retouching_natural
              </span>
              <span className="font-headline text-label-lg whitespace-nowrap">
                {isTh ? 'ถัดไป: แต่งหน้าตา & ชุด 3D' : 'Next: Detailed Face Studio'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleSaveAndGo('game-hud')}
              className="w-full inline-flex items-center justify-center gap-2 min-h-13 px-5 py-3 rounded-full bg-secondary text-on-secondary border-b-4 border-on-secondary-container/30 shadow-lg hover:brightness-110 active:translate-y-0.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                sports_esports
              </span>
              <span className="font-headline text-label-lg whitespace-nowrap">
                {isTh ? 'สร้างบัญชี & เข้าเมืองเลย' : 'Create & Enter Town'}
              </span>
            </button>
          </div>
        </form>
      </div>
      <AccessibilityModal
        isOpen={a11yModalOpen}
        mode="accessibility"
        onClose={() => setA11yModalOpen(false)}
      />
    </main>
  );
}
