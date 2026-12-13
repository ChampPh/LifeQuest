import { useEffect, useRef, useState } from 'react';
import { useGame } from '../context/GameContext';
import type { ColorVisionMode } from '../types/game';
import { isHapticSupported } from '../utils/haptics';

interface QuickAccessibilityControlProps {
  compact?: boolean;
  darkSurface?: boolean;
  onOpenFullSettings?: () => void;
}

const COLOR_VISION_CHOICES: { id: ColorVisionMode; th: string; en: string }[] = [
  { id: 'standard', th: 'สีปกติ', en: 'Standard' },
  { id: 'universal-cb', th: 'สากล (CB)', en: 'Universal CB' },
  { id: 'deuteranopia', th: 'แดง-เขียว', en: 'Red-Green' },
  { id: 'tritanopia', th: 'น้ำเงิน-เหลือง', en: 'Blue-Yellow' },
];

export function QuickAccessibilityControl({
  compact = false,
  darkSurface = false,
  onOpenFullSettings,
}: QuickAccessibilityControlProps) {
  const { activeProfile, patchActiveAccessibility, emitSoundRadar, uiLanguage, showToast } =
    useGame();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const isTh = uiLanguage === 'th';
  const a11y = activeProfile.accessibility;
  const hapticCapable = isHapticSupported();

  const activeCount = [
    a11y.deafFriendlyMode,
    a11y.visualSoundRadar,
    a11y.highContrast,
    a11y.colorVisionMode !== 'standard',
    a11y.readerPacing,
  ].filter(Boolean).length;

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    return () => window.removeEventListener('mousedown', onPointerDown);
  }, [open]);

  const handleToggleDeaf = () => {
    const next = !a11y.deafFriendlyMode;
    patchActiveAccessibility({
      deafFriendlyMode: next,
      visualCaptions: next ? true : a11y.visualCaptions,
      visualSoundRadar: next ? true : a11y.visualSoundRadar,
    });
    if (next) {
      emitSoundRadar(
        {
          category: 'voice',
          direction: 'center',
          labelTh: 'เปิดโหมดผู้พิการทางการได้ยิน + เรดาร์ภาพแล้ว',
          labelEn: 'Deaf-Friendly & Visual Sound Radar enabled',
        },
        { forceVisual: true }
      );
    }
  };

  return (
    <div ref={wrapRef} className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={isTh ? 'ปุ่มลัดโหมดการเข้าถึง' : 'Quick Accessibility Modes'}
        className={`inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-reward-yellow ${
          compact ? 'min-h-9 px-2.5 py-1 rounded-full text-label-sm' : 'min-h-10 px-3.5 py-1.5 rounded-full text-label-sm'
        } ${
          darkSurface
            ? activeCount > 0
              ? 'bg-tertiary text-on-tertiary border-2 border-reward-yellow font-headline'
              : 'bg-slate-800/90 text-white border border-slate-500 font-headline hover:bg-slate-700'
            : activeCount > 0
            ? 'bg-tertiary text-on-tertiary border-2 border-tertiary shadow-sm font-headline'
            : 'glass-panel text-on-surface font-headline hover:brightness-95'
        }`}
      >
        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
          accessibility_new
        </span>
        <span className={compact ? 'hidden sm:inline' : 'inline'}>
          {isTh ? 'โหมดพิเศษ' : 'A11y'}
        </span>
        {activeCount > 0 && (
          <span className="font-accent text-[11px] font-bold px-1.5 py-0.2 rounded-full bg-black/25 text-white tabular-nums">
            {activeCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={isTh ? 'ตั้งค่าด่วนเพื่อการเข้าถึง' : 'Quick Accessibility Controls'}
          className="absolute right-0 top-full mt-2 w-72 sm:w-80 rounded-2xl bg-surface-container-low text-on-surface border-2 border-outline shadow-2xl p-3.5 z-[80] flex flex-col gap-2.5"
        >
          <div className="flex items-center justify-between gap-2 border-b border-outline-variant pb-2">
            <span className="font-title text-label-lg text-on-surface">
              {isTh ? 'สลับโหมดการเข้าถึงด่วน' : 'Quick Accessibility'}
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={isTh ? 'ปิดเมนู' : 'Close'}
              className="w-7 h-7 rounded-full bg-surface-container flex items-center justify-center text-on-surface cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                close
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleToggleDeaf}
            className={`w-full px-3 py-2 rounded-xl border-2 text-left flex items-center justify-between gap-2 cursor-pointer ${
              a11y.deafFriendlyMode
                ? 'border-tertiary bg-tertiary-container text-on-tertiary-container'
                : 'border-outline-variant bg-surface-container text-on-surface'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
                hearing_disabled
              </span>
              <span className="flex flex-col min-w-0">
                <span className="font-headline text-label-sm truncate">
                  {isTh ? 'ผู้พิการทางการได้ยิน' : 'Deaf-Friendly Mode'}
                </span>
                <span className="font-body text-[11px] opacity-85 truncate">
                  {isTh ? 'ซับไทย + เรดาร์ภาพ + จังหวะคำ' : 'Captions + Radar + Beat'}
                </span>
              </span>
            </span>
            <span className="font-accent text-label-sm font-bold shrink-0">
              {a11y.deafFriendlyMode ? (isTh ? '✓ เปิด' : '✓ ON') : isTh ? 'ปิด' : 'OFF'}
            </span>
          </button>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() =>
                patchActiveAccessibility({ visualSoundRadar: !a11y.visualSoundRadar })
              }
              className={`px-2.5 py-2 rounded-xl border text-left flex items-center justify-between gap-1 cursor-pointer ${
                a11y.visualSoundRadar
                  ? 'border-primary bg-primary-container text-on-primary-container'
                  : 'border-outline-variant bg-surface-container text-on-surface'
              }`}
            >
              <span className="font-headline text-[12px] truncate">
                {isTh ? 'เรดาร์ภาพ' : 'Sound Radar'}
              </span>
              <span className="font-accent text-[11px] font-bold">
                {a11y.visualSoundRadar ? '✓' : '—'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !a11y.hapticFeedback;
                patchActiveAccessibility({ hapticFeedback: next });
                if (next) {
                  emitSoundRadar(
                    {
                      category: 'hit',
                      direction: 'center',
                      labelTh: 'เปิดสั่นเตือนแล้ว',
                      labelEn: 'Haptic feedback on',
                    },
                    { forceVisual: true }
                  );
                }
              }}
              className={`px-2.5 py-2 rounded-xl border text-left flex items-center justify-between gap-1 cursor-pointer ${
                a11y.hapticFeedback
                  ? 'border-secondary bg-secondary-container text-on-secondary-container'
                  : 'border-outline-variant bg-surface-container text-on-surface'
              }`}
            >
              <span className="font-headline text-[12px] truncate">
                {isTh
                  ? hapticCapable
                    ? 'สั่นเตือน'
                    : 'สั่น (มือถือ)'
                  : 'Haptics'}
              </span>
              <span className="font-accent text-[11px] font-bold">
                {a11y.hapticFeedback ? '✓' : '—'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => patchActiveAccessibility({ readerPacing: !a11y.readerPacing })}
              className={`px-2.5 py-2 rounded-xl border text-left flex items-center justify-between gap-1 cursor-pointer ${
                a11y.readerPacing
                  ? 'border-primary bg-primary-container text-on-primary-container'
                  : 'border-outline-variant bg-surface-container text-on-surface'
              }`}
            >
              <span className="font-headline text-[12px] truncate">
                {isTh ? 'อ่านสบาย 0.75x' : 'Reader Pace'}
              </span>
              <span className="font-accent text-[11px] font-bold">
                {a11y.readerPacing ? '✓' : '—'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !a11y.highContrast;
                patchActiveAccessibility({ highContrast: next });
                showToast(
                  next
                    ? isTh
                      ? 'เปิดโหมดคอนทราสต์สูงแล้ว'
                      : 'High Contrast Mode enabled'
                    : isTh
                    ? 'ปิดโหมดคอนทราสต์สูงแล้ว'
                    : 'High Contrast Mode disabled'
                );
              }}
              className={`px-2.5 py-2 rounded-xl border text-left flex items-center justify-between gap-1 cursor-pointer ${
                a11y.highContrast
                  ? 'border-outline bg-dark-navy text-white'
                  : 'border-outline-variant bg-surface-container text-on-surface'
              }`}
            >
              <span className="font-headline text-[12px] truncate">
                {isTh ? 'คอนทราสต์สูง' : 'High Contrast'}
              </span>
              <span className="font-accent text-[11px] font-bold">
                {a11y.highContrast ? '✓' : '—'}
              </span>
            </button>
          </div>

          {/* Color-Vision Safe Palette Picker */}
          <div className="flex flex-col gap-1 pt-0.5">
            <span className="font-label text-[11px] text-on-surface-variant">
              {isTh ? 'ชุดสีสำหรับตาบอดสี (Color-Safe):' : 'Color Vision Palette:'}
            </span>
            <div className="grid grid-cols-2 gap-1">
              {COLOR_VISION_CHOICES.map((opt) => {
                const active = a11y.colorVisionMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => patchActiveAccessibility({ colorVisionMode: opt.id })}
                    className={`px-2 py-1.5 rounded-lg text-[11px] font-headline border cursor-pointer truncate ${
                      active
                        ? 'bg-primary text-on-primary border-primary'
                        : 'bg-surface-container text-on-surface border-outline-variant'
                    }`}
                  >
                    {active ? '✓ ' : ''}
                    {isTh ? opt.th : opt.en}
                  </button>
                );
              })}
            </div>
          </div>

          {onOpenFullSettings && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenFullSettings();
              }}
              className="w-full min-h-9 px-3 py-1.5 rounded-xl bg-surface-container hover:bg-surface-container-high border border-outline-variant font-headline text-label-sm text-primary cursor-pointer"
            >
              {isTh ? 'เปิดหน้าตั้งค่าการเข้าถึงทั้งหมด →' : 'Open Full Accessibility Settings →'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
