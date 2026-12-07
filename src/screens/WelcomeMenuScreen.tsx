import { useState } from 'react';
import { AccessibilityModal } from '../components/AccessibilityModal';
import { SafeImage } from '../components/SafeImage';
import { useGame } from '../context/GameContext';
import { STITCH_IMAGES } from '../data/assets';
import { UI_COPY } from '../data/translations';

export function WelcomeMenuScreen() {
  const {
    navigate,
    activeProfile,
    uiLanguage,
    setUiLanguage,
    setEditingProfileId,
  } = useGame();
  const copy = UI_COPY[uiLanguage];
  const [modalMode, setModalMode] = useState<'accessibility' | 'settings' | null>(null);

  const handleStartNew = () => {
    setEditingProfileId(null);
    navigate('create-profile');
  };

  return (
    <main className="relative min-h-screen w-full overflow-hidden flex flex-col justify-between p-gutter-md md:p-gutter-xl">
      {/* Full-screen Stylized 3D Town Background */}
      <div className="absolute inset-0 z-0">
        <SafeImage
          src={STITCH_IMAGES.heroBgDesktop}
          alt="ทิวทัศน์เมือง Lingua Town แบบ 3 มิติ"
          className="hidden md:block w-full h-full object-cover object-center"
          fallbackIcon="location_city"
        />
        <SafeImage
          src={STITCH_IMAGES.heroBgMobile}
          alt="เมือง Lingua Town"
          className="md:hidden w-full h-full object-cover object-center"
          fallbackIcon="location_city"
        />
        <div className="absolute inset-0 bg-gradient-to-b md:bg-gradient-to-r from-surface/90 via-surface/40 to-surface/95 md:from-surface/90 md:via-surface/45 md:to-surface/20" />
      </div>

      {/* Top Utility Bar: Profile Pill, Language Selector, Accessibility Shortcut */}
      <header className="relative z-10 max-w-[1360px] w-full mx-auto flex items-center justify-between gap-2 md:gap-gutter-md pt-1 md:pt-0">
        <button
          type="button"
          onClick={() => navigate('profiles')}
          className="inline-flex items-center gap-2 md:gap-3 px-3 md:px-4 py-1.5 md:py-2 rounded-full bg-surface-container-low/95 border border-outline-variant shadow-sm hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-blue/50 cursor-pointer"
        >
          <SafeImage
            src={activeProfile.avatarUrl}
            alt={`รูปโปรไฟล์ ${activeProfile.nickname}`}
            className="w-8 h-8 md:w-9 md:h-9 rounded-full object-cover border-2 border-sky-blue shrink-0"
            fallbackIcon="person"
          />
          <div className="flex flex-col text-left">
            <span className="hidden md:block font-label text-label-sm text-on-surface-variant">
              {copy.currentPlayer}
            </span>
            <span className="font-title text-label-sm md:text-title-md text-on-surface whitespace-nowrap">
              {activeProfile.nickname} • Lv. {activeProfile.level}
            </span>
          </div>
          <span className="material-symbols-outlined text-title-md md:text-title-lg text-primary" aria-hidden="true">
            swap_horiz
          </span>
        </button>

        <div className="flex items-center gap-1.5 md:gap-gutter-sm">
          {/* Language Selector */}
          <div
            className="inline-flex items-center p-0.5 md:p-1 rounded-full bg-surface-container-low/95 border border-outline-variant shadow-sm"
            role="group"
            aria-label="เลือกภาษาเมนู"
          >
            <button
              type="button"
              onClick={() => setUiLanguage('th')}
              className={`min-h-[36px] md:min-h-[40px] px-3 md:px-4 py-1 rounded-full font-headline text-label-sm md:text-label-lg cursor-pointer ${
                uiLanguage === 'th'
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              ไทย
            </button>
            <button
              type="button"
              onClick={() => setUiLanguage('en')}
              className={`min-h-[36px] md:min-h-[40px] px-3 md:px-4 py-1 rounded-full font-accent text-label-sm md:text-label-lg cursor-pointer ${
                uiLanguage === 'en'
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              EN
            </button>
          </div>

          {/* Accessibility Shortcut */}
          <button
            type="button"
            onClick={() => setModalMode('accessibility')}
            aria-label={copy.accessibility}
            className="inline-flex items-center justify-center gap-2 w-11 h-11 md:w-auto md:min-h-[48px] md:px-4 md:py-2 rounded-full bg-surface-container-low/95 text-on-surface border border-outline-variant shadow-sm hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-blue/50 cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-lg text-tertiary" aria-hidden="true">
              accessibility_new
            </span>
            <span className="hidden md:inline font-headline text-label-lg whitespace-nowrap">
              {copy.accessibility}
            </span>
          </button>

          {/* Settings Button */}
          <button
            type="button"
            onClick={() => setModalMode('settings')}
            aria-label={copy.settings}
            className="inline-flex items-center justify-center w-11 h-11 md:w-12 md:h-12 rounded-full bg-surface-container-low/95 text-on-surface border border-outline-variant shadow-sm hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-blue/50 cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              settings
            </span>
          </button>
        </div>
      </header>

      {/* Main Menu Grid */}
      <section className="relative z-10 max-w-[1360px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-gutter-md lg:gap-gutter-xl items-center my-auto py-3 md:py-gutter-lg">
        {/* Left Column: Game Logo + Navigation Menu */}
        <div className="lg:col-span-6 flex flex-col gap-4 lg:gap-gutter-lg items-center text-center lg:items-start lg:text-left">
          <div className="flex items-center gap-3 md:gap-gutter-md">
            <div className="w-14 h-14 md:w-24 md:h-24 rounded-xl md:rounded-2xl bg-surface-container-low p-1.5 md:p-2 shadow-lg border-2 border-reward-yellow shrink-0">
              <SafeImage
                src={STITCH_IMAGES.logoEmblem}
                alt="โลโก้ LifeQuest English World"
                className="w-full h-full object-cover rounded-md md:rounded-lg"
                fallbackIcon="explore"
              />
            </div>
            <div className="flex flex-col gap-1 items-start text-left">
              <span className="hidden md:inline-block font-accent text-label-sm px-3 py-0.5 rounded-full bg-surface-container-low text-primary uppercase tracking-wider border border-outline-variant">
                {copy.welcomeBadge}
              </span>
              <h1 className="font-display text-headline-lg-mobile md:text-display-lg text-on-surface">
                LifeQuest English World
              </h1>
              <p className="font-title text-label-sm md:text-title-md text-on-primary-container md:text-on-surface bg-surface-container-low px-2.5 md:px-3.5 py-0.5 md:py-1 rounded-full border border-outline-variant">
                {copy.welcomeTagline}
              </p>
            </div>
          </div>

          {/* Mobile Showcase Card */}
          <div className="lg:hidden w-48 rounded-2xl bg-surface-container-low/90 border-2 border-outline-variant shadow-xl p-2">
            <SafeImage
              src={STITCH_IMAGES.explorerFull}
              alt="ตัวละครนักผจญภัย"
              className="w-full h-48 object-cover object-top rounded-xl"
              fallbackIcon="face"
            />
          </div>

          {/* Primary & Secondary Menu Actions */}
          <nav aria-label="เมนูหลัก" className="w-full max-w-md flex flex-col gap-2.5 md:gap-gutter-sm">
            {/* Dominant Primary CTA: Start Adventure */}
            <button
              type="button"
              onClick={handleStartNew}
              className="w-full inline-flex items-center justify-between min-h-14 md:min-h-16 px-5 md:px-7 py-3 md:py-3.5 rounded-full bg-primary text-on-primary border-b-4 border-on-primary-container/30 shadow-xl hover:brightness-110 active:translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-blue/50 transition-transform duration-150 cursor-pointer"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="material-symbols-outlined text-headline-md shrink-0" aria-hidden="true">
                  explore
                </span>
                <span className="flex flex-col text-left min-w-0">
                  <span className="font-headline text-title-md md:text-title-lg">{copy.startAdventure}</span>
                  <span className="hidden md:block font-label text-label-sm text-on-primary">
                    {copy.startAdventureSub}
                  </span>
                </span>
              </span>
              <span className="material-symbols-outlined text-title-lg md:text-headline-md shrink-0" aria-hidden="true">
                play_arrow
              </span>
            </button>

            {/* Continue Game -> Directly enters Lingua Town 3D World */}
            <button
              type="button"
              onClick={() => navigate('game-hud')}
              className="w-full inline-flex items-center justify-between min-h-12 md:min-h-14 px-5 md:px-6 py-2.5 md:py-3 rounded-full bg-secondary text-on-secondary border-b-4 border-on-secondary-container/30 shadow-md hover:brightness-110 active:translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-secondary-mint/50 transition-transform duration-150 cursor-pointer"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="material-symbols-outlined text-title-lg shrink-0" aria-hidden="true">
                  sports_esports
                </span>
                <span className="font-headline text-label-lg">{copy.continueGame}</span>
              </span>
              <span className="font-label text-label-sm px-2.5 py-0.5 rounded-full bg-surface-container-low text-secondary shrink-0">
                {activeProfile.nickname} Lv.{activeProfile.level}
              </span>
            </button>

            {/* Grid of Supporting Menu Buttons */}
            <div className="grid grid-cols-2 gap-2 md:gap-gutter-sm pt-0.5">
              <button
                type="button"
                onClick={() => navigate('profiles')}
                className="inline-flex items-center justify-center gap-1.5 md:gap-2 min-h-12 px-3 md:px-4 py-2.5 md:py-3 rounded-xl md:rounded-full bg-surface-container-low text-on-surface border border-outline-variant md:border-2 shadow-sm hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-blue/50 cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md md:text-title-lg text-primary" aria-hidden="true">
                  group
                </span>
                <span className="font-headline text-label-lg whitespace-nowrap">{copy.selectProfile}</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('character-creator')}
                className="inline-flex items-center justify-center gap-1.5 md:gap-2 min-h-12 px-3 md:px-4 py-2.5 md:py-3 rounded-xl md:rounded-full bg-surface-container-low text-on-surface border border-outline-variant md:border-2 shadow-sm hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-blue/50 cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md md:text-title-lg text-tertiary" aria-hidden="true">
                  school
                </span>
                <span className="font-headline text-label-lg whitespace-nowrap">{copy.learningModes}</span>
              </button>
            </div>
          </nav>
        </div>

        {/* Right Column: Main Character Showcase Card (Desktop) */}
        <div className="hidden lg:flex lg:col-span-6 justify-end">
          <div className="relative w-[420px] rounded-2xl bg-surface-container-low/95 border-2 border-outline-variant shadow-2xl p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-mint-container text-on-secondary-container font-label text-label-sm">
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  location_on
                </span>
                <span>Welcome Plaza</span>
              </span>
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-reward-container text-on-surface font-accent text-label-sm tabular-nums">
                <span className="material-symbols-outlined text-title-md text-warning" aria-hidden="true">
                  monetization_on
                </span>
                <span>{activeProfile.coins} Coins</span>
              </span>
            </div>

            <SafeImage
              src={STITCH_IMAGES.explorerFull}
              alt="ตัวละครหลักพร้อมออกผจญภัยใน Lingua Town"
              className="w-full h-[380px] object-cover object-top rounded-xl border border-outline-variant"
              fallbackIcon="face"
            />

            <div className="flex items-center justify-between gap-3">
              <div className="flex flex-col min-w-0">
                <span className="font-title text-title-md text-on-surface">{copy.freedomTitle}</span>
                <span className="font-body text-body-md text-on-surface-variant">{copy.freedomSub}</span>
              </div>
              <button
                type="button"
                onClick={() => navigate('character-creator')}
                aria-label="ปรับแต่งตัวละคร 3D"
                className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-tertiary-container text-tertiary hover:brightness-95 shrink-0 cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  styler
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Info Strip */}
      <footer className="hidden md:flex relative z-10 max-w-[1360px] w-full mx-auto items-center justify-between text-on-surface-variant">
        <span className="font-label text-label-sm px-3.5 py-1.5 rounded-full bg-surface-container-low/95 border border-outline-variant">
          {copy.localStorageNote}
        </span>
        <button
          type="button"
          onClick={() => navigate('splash')}
          className="font-label text-label-sm px-3.5 py-1.5 rounded-full bg-surface-container-low/95 border border-outline-variant hover:text-primary cursor-pointer"
        >
          {copy.backToSplash}
        </button>
      </footer>

      <AccessibilityModal
        isOpen={modalMode !== null}
        mode={modalMode || 'accessibility'}
        onClose={() => setModalMode(null)}
      />
    </main>
  );
}
