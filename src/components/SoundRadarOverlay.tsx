import { useGame } from '../context/GameContext';
import type { SoundRadarCategory, SoundRadarCue } from '../types/game';

const CATEGORY_META: Record<
  SoundRadarCategory,
  {
    icon: string;
    symbol: string;
    bgClass: string;
    borderClass: string;
    edgeClass: string;
  }
> = {
  danger: {
    icon: 'warning',
    symbol: '▲',
    bgClass: 'bg-error text-on-error',
    borderClass: 'border-white/80',
    edgeClass: 'from-error/70 via-error/25 to-transparent',
  },
  boss: {
    icon: 'skull',
    symbol: '♛',
    bgClass: 'bg-tertiary text-on-tertiary',
    borderClass: 'border-reward-yellow',
    edgeClass: 'from-tertiary/70 via-tertiary/25 to-transparent',
  },
  powerup: {
    icon: 'bolt',
    symbol: '★',
    bgClass: 'bg-warning text-on-warning',
    borderClass: 'border-reward-yellow',
    edgeClass: 'from-reward-yellow/60 via-reward-yellow/20 to-transparent',
  },
  hit: {
    icon: 'check_circle',
    symbol: '✓',
    bgClass: 'bg-secondary text-on-secondary',
    borderClass: 'border-white/80',
    edgeClass: 'from-secondary/50 via-transparent to-transparent',
  },
  voice: {
    icon: 'graphic_eq',
    symbol: '◈',
    bgClass: 'bg-primary text-on-primary',
    borderClass: 'border-sky-container',
    edgeClass: 'from-primary/55 via-transparent to-transparent',
  },
  reward: {
    icon: 'workspace_premium',
    symbol: '✦',
    bgClass: 'bg-primary text-on-primary',
    borderClass: 'border-reward-yellow',
    edgeClass: 'from-primary/55 via-transparent to-transparent',
  },
};

function directionArrow(dir: SoundRadarCue['direction'], isTh: boolean): string {
  if (dir === 'left') return isTh ? '◀ ซ้าย' : '◀ LEFT';
  if (dir === 'right') return isTh ? 'ขวา ▶' : 'RIGHT ▶';
  return '▲';
}

export function SoundRadarOverlay() {
  const { radarCues, activeProfile, uiLanguage } = useGame();
  const isTh = uiLanguage === 'th';
  const a11y = activeProfile.accessibility;

  if ((!a11y.visualSoundRadar && !a11y.deafFriendlyMode) || radarCues.length === 0) {
    return null;
  }

  const latest = radarCues[radarCues.length - 1];
  const latestMeta = CATEGORY_META[latest.category];
  const showEdgeFlash =
    latest.category === 'danger' || latest.category === 'boss' || latest.category === 'powerup';

  return (
    <>
      {/* Directional Screen-Edge Visual Flash for urgent cues */}
      {showEdgeFlash && (
        <div
          aria-hidden="true"
          key={`edge-${latest.id}`}
          className={`fixed inset-0 z-[74] pointer-events-none ${
            a11y.reducedMotion ? 'opacity-70' : 'radar-edge-flash'
          }`}
        >
          {latest.direction === 'left' && (
            <div className={`absolute inset-y-0 left-0 w-10 sm:w-16 bg-gradient-to-r ${latestMeta.edgeClass}`} />
          )}
          {latest.direction === 'right' && (
            <div className={`absolute inset-y-0 right-0 w-10 sm:w-16 bg-gradient-to-l ${latestMeta.edgeClass}`} />
          )}
          {latest.direction === 'center' && (
            <div className={`absolute inset-x-0 top-0 h-10 sm:h-14 bg-gradient-to-b ${latestMeta.edgeClass}`} />
          )}
        </div>
      )}

      {/* Compact Non-Intrusive Top Radar Ticker */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed top-14 sm:top-4 left-1/2 -translate-x-1/2 z-[75] pointer-events-none flex flex-col items-center gap-1.5 w-[92vw] max-w-md"
      >
        {radarCues.map((cue) => {
          const meta = CATEGORY_META[cue.category];
          return (
            <div
              key={cue.id}
              className={`w-full rounded-2xl border-2 px-3.5 py-2 shadow-xl flex items-center justify-between gap-2.5 ${meta.bgClass} ${meta.borderClass}`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-accent text-title-md shrink-0" aria-hidden="true">
                  {meta.symbol}
                </span>
                <span className="material-symbols-outlined text-title-lg shrink-0" aria-hidden="true">
                  {meta.icon}
                </span>
                <div className="flex flex-col min-w-0">
                  <span className="font-headline text-label-sm sm:text-label-lg leading-tight truncate">
                    {isTh ? cue.labelTh : cue.labelEn}
                  </span>
                  {cue.subText && (
                    <span className="font-body text-[11px] opacity-95 truncate">
                      {cue.subText}
                    </span>
                  )}
                </div>
              </div>

              <span className="font-accent text-[11px] font-bold px-2 py-0.5 rounded-lg bg-black/25 text-white whitespace-nowrap shrink-0">
                {directionArrow(cue.direction, isTh)}
              </span>
            </div>
          );
        })}
      </div>
    </>
  );
}
