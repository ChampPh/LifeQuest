import { useGame } from '../context/GameContext';
import type { GraphicsQualityId, UiScaleId } from '../types/game';

interface AccessibilityModalProps {
  isOpen: boolean;
  mode: 'accessibility' | 'settings';
  onClose: () => void;
}

const UI_SCALE_CHOICES: { id: UiScaleId; th: string; en: string }[] = [
  { id: 'compact', th: 'เล็ก', en: 'Small' },
  { id: 'normal', th: 'กลาง', en: 'Medium' },
  { id: 'large', th: 'ใหญ่', en: 'Large' },
];

const QUALITY_CHOICES: { id: GraphicsQualityId; th: string; en: string }[] = [
  { id: 'auto', th: 'Auto FPS', en: 'Auto FPS' },
  { id: 'high', th: 'สูง (PBR)', en: 'High' },
  { id: 'medium', th: 'กลาง', en: 'Med' },
  { id: 'low', th: 'ประหยัด', en: 'Low' },
];

export function AccessibilityModal({ isOpen, mode, onClose }: AccessibilityModalProps) {
  const {
    activeProfile,
    updateActiveAccessibility,
    updateUiScale,
    updateGraphicsQuality,
    uiLanguage,
    setUiLanguage,
    showToast,
  } = useGame();

  if (!isOpen) return null;

  const a11y = activeProfile.accessibility;
  const isTh = uiLanguage === 'th';

  const toggle = (key: keyof typeof a11y) => {
    if (key === 'deafFriendlyMode') {
      const nextDeaf = !a11y.deafFriendlyMode;
      updateActiveAccessibility({
        ...a11y,
        deafFriendlyMode: nextDeaf,
        visualCaptions: nextDeaf ? true : a11y.visualCaptions,
      });
      return;
    }
    updateActiveAccessibility({
      ...a11y,
      [key]: !a11y[key],
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-dark-navy/45 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="a11y-modal-title"
    >
      <div className="w-full max-w-md rounded-3xl glass-panel shadow-2xl p-5 flex flex-col gap-3.5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-3 border-b border-outline-variant pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-tertiary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-title-md text-tertiary" aria-hidden="true">
                {mode === 'accessibility' ? 'accessibility_new' : 'settings'}
              </span>
            </div>
            <div>
              <h2 id="a11y-modal-title" className="font-title text-title-md text-on-surface">
                {mode === 'accessibility'
                  ? isTh
                    ? 'การเข้าถึง & ผู้พิการทางหู'
                    : 'Accessibility & Deaf-Friendly'
                  : isTh
                  ? 'ตั้งค่าเกม & ขนาดหน้าจอ'
                  : 'Game & UI Scale Settings'}
              </h2>
              <p className="font-label text-label-sm text-on-surface-variant">
                {activeProfile.nickname} · {activeProfile.characterName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isTh ? 'ปิดหน้าต่าง' : 'Close'}
            className="w-9 h-9 rounded-full bg-surface-container hover:bg-surface-container-high flex items-center justify-center text-on-surface cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        {/* UI Scale Switcher (Small / Medium / Large) */}
        <div className="p-3 rounded-2xl bg-sky-container/70 border border-outline-variant flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="font-title text-label-lg text-on-surface block">
              {isTh ? 'ขนาดปุ่มและเมนู (UI Scale)' : 'Interface Size (UI Scale)'}
            </span>
            <span className="font-body text-label-sm text-on-surface-variant">
              {isTh ? 'ปรับเล็ก-กลาง-ใหญ่ได้ตามความถนัด' : 'Switch compact, medium, or large UI'}
            </span>
          </div>
          <div className="inline-flex p-0.5 rounded-full bg-white/90 border border-outline-variant shrink-0">
            {UI_SCALE_CHOICES.map((opt) => {
              const active = activeProfile.uiScale === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateUiScale(opt.id)}
                  className={`px-2.5 py-1 rounded-full text-label-sm font-headline cursor-pointer transition-colors ${
                    active ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant'
                  }`}
                >
                  {isTh ? opt.th : opt.en}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3D Graphics Quality Switcher (Auto / High PBR+Bloom / Medium / Low) */}
        <div className="p-3 rounded-2xl bg-surface-container border border-outline-variant flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-title text-label-lg text-on-surface">
              {isTh ? 'คุณภาพกราฟิก 3 มิติ (3D Quality)' : '3D Graphics Quality'}
            </span>
            <span className="font-body text-[11px] text-on-surface-variant">
              {isTh ? 'รองรับมือถือ & คอมพิวเตอร์' : 'Desktop & Mobile FPS'}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1 p-0.5 rounded-xl bg-white/90 border border-outline-variant">
            {QUALITY_CHOICES.map((opt) => {
              const active = activeProfile.graphicsQuality === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateGraphicsQuality(opt.id)}
                  className={`px-2 py-1 rounded-lg text-label-sm font-headline cursor-pointer transition-colors ${
                    active ? 'bg-secondary text-on-secondary shadow-sm' : 'text-on-surface-variant'
                  }`}
                >
                  {isTh ? opt.th : opt.en}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          {/* Deaf-Friendly Visual Mode */}
          <label className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-purple-container/65 border border-tertiary/30 cursor-pointer">
            <span className="flex flex-col min-w-0">
              <span className="font-title text-title-md text-on-surface">
                {isTh ? 'โหมดผู้พิการทางการได้ยิน (Deaf-Friendly)' : 'Deaf-Friendly Visual Mode'}
              </span>
              <span className="font-body text-label-sm text-on-surface-variant">
                {isTh
                  ? 'แสดงคำแปลไทย แถบจังหวะภาพ และข้าม/แปลงข้อฟัง-พูดอัตโนมัติ'
                  : 'Full Thai meanings, visual sound-waves, and auto-adapt audio steps'}
              </span>
            </span>
            <input
              type="checkbox"
              checked={a11y.deafFriendlyMode}
              onChange={() => toggle('deafFriendlyMode')}
              className="w-6 h-6 rounded accent-tertiary shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-surface-container cursor-pointer">
            <span className="flex flex-col min-w-0">
              <span className="font-title text-label-lg text-on-surface">
                {isTh ? 'คำบรรยายภาพและแถบคำศัพท์' : 'Visual Captions'}
              </span>
              <span className="font-body text-label-sm text-on-surface-variant">
                {isTh ? 'แสดงข้อความภาษาอังกฤษพร้อมคำแปลทุกจุด' : 'Show captions across lessons & town'}
              </span>
            </span>
            <input
              type="checkbox"
              checked={a11y.visualCaptions}
              onChange={() => toggle('visualCaptions')}
              className="w-5 h-5 rounded accent-primary shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-surface-container cursor-pointer">
            <span className="flex flex-col min-w-0">
              <span className="font-title text-label-lg text-on-surface">
                {isTh ? 'ตัวอักษรขนาดใหญ่พิเศษ' : 'Extra Large Text'}
              </span>
              <span className="font-body text-label-sm text-on-surface-variant">
                {isTh ? 'ขยายข้อความบทสนทนาให้อ่านง่ายขึ้น' : 'Enlarge dialogue & study typography'}
              </span>
            </span>
            <input
              type="checkbox"
              checked={a11y.largeText}
              onChange={() => toggle('largeText')}
              className="w-5 h-5 rounded accent-primary shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-surface-container cursor-pointer">
            <span className="flex flex-col min-w-0">
              <span className="font-title text-label-lg text-on-surface">
                {isTh ? 'ลดการเคลื่อนไหว (Reduced Motion)' : 'Reduced Motion'}
              </span>
              <span className="font-body text-label-sm text-on-surface-variant">
                {isTh ? 'ลดแอนิเมชันเพื่อความสบายตา' : 'Minimize animations for eye comfort'}
              </span>
            </span>
            <input
              type="checkbox"
              checked={a11y.reducedMotion}
              onChange={() => toggle('reducedMotion')}
              className="w-5 h-5 rounded accent-primary shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-surface-container cursor-pointer">
            <span className="flex flex-col min-w-0">
              <span className="font-title text-label-lg text-on-surface">
                {isTh ? 'เสียงอ่านคำศัพท์ภาษาอังกฤษ (TTS)' : 'English Speech Audio'}
              </span>
              <span className="font-body text-label-sm text-on-surface-variant">
                {isTh ? 'ปิดได้หากใช้งานโดยไม่เปิดเสียง' : 'Optional English pronunciation audio'}
              </span>
            </span>
            <input
              type="checkbox"
              checked={a11y.soundEnabled}
              onChange={() => toggle('soundEnabled')}
              className="w-5 h-5 rounded accent-primary shrink-0"
            />
          </label>

          <div className="p-3 rounded-2xl bg-surface-container flex items-center justify-between gap-3">
            <span className="font-title text-label-lg text-on-surface">
              {isTh ? 'ภาษาของเมนู' : 'Menu Language'}
            </span>
            <div className="inline-flex p-0.5 rounded-full bg-surface-container-low border border-outline-variant">
              <button
                type="button"
                onClick={() => setUiLanguage('th')}
                className={`px-3 py-1 rounded-full text-label-sm font-headline cursor-pointer ${
                  uiLanguage === 'th' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
                }`}
              >
                ไทย
              </button>
              <button
                type="button"
                onClick={() => setUiLanguage('en')}
                className={`px-3 py-1 rounded-full text-label-sm font-accent cursor-pointer ${
                  uiLanguage === 'en' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
                }`}
              >
                EN
              </button>
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={() => {
              showToast(isTh ? 'บันทึกการตั้งค่าเรียบร้อยแล้ว' : 'Settings saved');
              onClose();
            }}
            className="min-h-10 px-6 py-2 rounded-full bg-primary text-on-primary font-headline text-label-lg hover:brightness-110 cursor-pointer"
          >
            {isTh ? 'บันทึกและปิด' : 'Done'}
          </button>
        </div>
      </div>
    </div>
  );
}
