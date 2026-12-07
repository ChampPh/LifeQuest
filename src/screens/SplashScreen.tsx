import { useEffect, useState } from 'react';
import { SafeImage } from '../components/SafeImage';
import { useGame } from '../context/GameContext';
import { STITCH_IMAGES } from '../data/assets';
import { UI_COPY } from '../data/translations';

export function SplashScreen() {
  const { navigate, uiLanguage, activeProfile } = useGame();
  const copy = UI_COPY[uiLanguage];
  const [progress, setProgress] = useState(84);

  useEffect(() => {
    const t1 = window.setTimeout(() => setProgress(94), 350);
    const t2 = window.setTimeout(() => setProgress(100), 800);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  return (
    <main className="relative min-h-screen w-full overflow-hidden flex flex-col justify-between p-gutter-md md:p-gutter-xl">
      {/* Cozy 3D Lingua Town Environmental Background */}
      <div className="absolute inset-0 z-0">
        <SafeImage
          src={STITCH_IMAGES.heroBgDesktop}
          alt="เมือง Lingua Town ในแสงแดดยามเช้าอันอบอุ่น"
          className="hidden md:block w-full h-full object-cover object-center"
          fallbackIcon="wb_sunny"
        />
        <SafeImage
          src={STITCH_IMAGES.heroBgMobile}
          alt="เมือง Lingua Town ในแสงแดดยามเช้า"
          className="md:hidden w-full h-full object-cover object-center"
          fallbackIcon="wb_sunny"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-surface/85 via-surface/30 to-dark-navy/85 md:from-surface/75 md:via-surface/25 md:to-dark-navy/75" />
      </div>

      {/* Top Environmental Status Bar */}
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-2 max-w-[1360px] w-full mx-auto pt-1 md:pt-0">
        <div className="inline-flex items-center gap-2 px-3 md:px-4 py-1.5 md:py-2 rounded-full bg-surface-container-low/95 border border-outline-variant shadow-sm">
          <span className="material-symbols-outlined text-title-md md:text-title-lg text-secondary" aria-hidden="true">
            wb_sunny
          </span>
          <span className="font-label text-label-sm text-on-surface whitespace-nowrap">
            {copy.splashLocation}
          </span>
        </div>
        <div className="inline-flex items-center gap-2 px-3 md:px-4 py-1.5 md:py-2 rounded-full bg-surface-container-low/95 border border-outline-variant shadow-sm">
          <span className="material-symbols-outlined text-title-md md:text-title-lg text-primary" aria-hidden="true">
            closed_caption
          </span>
          <span className="font-label text-label-sm text-on-surface whitespace-nowrap">
            {copy.splashCaptionsReady}
          </span>
        </div>
      </header>

      {/* Center Showcase: Emblem, Title & Main Explorer Character */}
      <section className="relative z-10 max-w-[1200px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-gutter-md lg:gap-gutter-lg items-center my-auto py-gutter-md lg:py-gutter-lg">
        <div className="lg:col-span-7 flex flex-col items-center text-center lg:items-start lg:text-left gap-3 md:gap-gutter-md">
          <div className="flex items-center gap-gutter-md">
            <div className="w-16 h-16 md:w-20 md:h-20 rounded-xl bg-surface-container-low/95 p-1.5 md:p-2 shadow-lg border-2 border-reward-yellow overflow-hidden shrink-0">
              <SafeImage
                src={STITCH_IMAGES.logoEmblem}
                alt="ตราประจำเกม LifeQuest English World"
                className="w-full h-full object-cover rounded-md"
                fallbackIcon="explore"
              />
            </div>
            <div className="hidden md:inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-reward-container border border-reward-yellow">
              <span className="material-symbols-outlined text-title-md text-warning" aria-hidden="true">
                explore
              </span>
              <span className="font-accent text-label-sm text-on-surface">3D ENGLISH ADVENTURE</span>
            </div>
          </div>

          <h1 className="font-display text-display-lg-mobile md:text-display-lg text-on-surface drop-shadow-sm">
            LifeQuest English World
          </h1>

          <p className="font-headline text-body-md md:text-headline-md text-on-primary-container bg-surface-container-low/90 px-4 md:px-5 py-1.5 md:py-2.5 rounded-full md:rounded-xl border border-outline-variant shadow-sm">
            {copy.splashSubtitle} • <span className="font-accent text-primary">Explore. Learn. Grow.</span>
          </p>

          {/* Friendly Learning Tip Card (Desktop view in left col) */}
          <article className="hidden lg:flex max-w-xl rounded-xl bg-surface-container-low border border-outline-variant shadow-lg p-gutter-lg items-start gap-gutter-md text-left">
            <div className="w-11 h-11 rounded-full bg-secondary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-title-lg text-secondary" aria-hidden="true">
                lightbulb
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-secondary">{copy.splashTipLabel}</span>
              <p className="font-body text-body-lg text-on-surface">{copy.splashTipText}</p>
            </div>
          </article>
        </div>

        {/* Main Explorer Character Showcase */}
        <div className="lg:col-span-5 flex flex-col items-center justify-center">
          <div className="relative w-52 md:w-80 rounded-2xl bg-surface-container-low/90 border-2 border-outline-variant shadow-xl p-2 md:p-gutter-md flex flex-col items-center gap-gutter-sm">
            <SafeImage
              src={STITCH_IMAGES.explorerFull}
              alt="ตัวละครนักผจญภัยหลักของ LifeQuest English World"
              className="w-full h-56 md:h-80 object-cover object-top rounded-xl"
              fallbackIcon="face"
            />
            <div className="w-full hidden md:flex items-center justify-between px-2">
              <span className="font-title text-title-md text-on-surface">
                {activeProfile.characterName || 'SkyExplorer'}
              </span>
              <span className="font-label text-label-sm px-3 py-1 rounded-full bg-primary-container text-on-primary-container">
                {copy.splashReadyBadge}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Loading Bar & Quick Enter Action */}
      <footer className="relative z-10 max-w-[1200px] w-full mx-auto flex flex-col gap-gutter-sm lg:flex-row lg:items-center lg:justify-between lg:gap-gutter-lg lg:rounded-2xl lg:bg-surface-container-low/95 lg:border lg:border-outline-variant lg:shadow-xl lg:p-gutter-lg pb-2 lg:pb-gutter-lg">
        {/* Mobile Tip Card */}
        <div className="lg:hidden rounded-xl bg-surface-container-low/95 border border-outline-variant p-3.5 shadow-lg flex items-start gap-2.5">
          <span className="material-symbols-outlined text-title-lg text-secondary shrink-0" aria-hidden="true">
            lightbulb
          </span>
          <p className="font-body text-body-md text-on-surface">{copy.splashTipText}</p>
        </div>

        <div className="flex-1 rounded-xl lg:rounded-none bg-surface-container-low/95 lg:bg-transparent border lg:border-0 border-outline-variant p-3.5 lg:p-0 shadow-lg lg:shadow-none flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="material-symbols-outlined text-title-lg text-primary shrink-0" aria-hidden="true">
                auto_awesome
              </span>
              <span className="font-title text-label-sm md:text-title-md text-on-surface truncate">
                {progress >= 100 ? copy.splashDoneStatus : copy.splashLoadingStatus}
              </span>
            </div>
            <span className="font-accent text-label-sm md:text-accent-stat text-primary tabular-nums shrink-0">
              {progress}%
            </span>
          </div>
          <div className="w-full h-3 md:h-3.5 rounded-full bg-surface-container border border-outline-variant overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-blue via-secondary-mint to-reward-yellow transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('welcome')}
          className="w-full lg:w-auto inline-flex items-center justify-center gap-2 min-h-[52px] lg:min-h-[48px] px-7 py-3 rounded-full bg-primary text-on-primary border-b-4 border-on-primary-container/30 shadow-md hover:brightness-110 active:translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-blue/50 transition-transform duration-150 shrink-0 cursor-pointer"
        >
          <span className="font-headline text-label-lg">{copy.enterMainMenu}</span>
          <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
            arrow_forward
          </span>
        </button>
      </footer>
    </main>
  );
}
