import { useGame } from '../context/GameContext';

interface AccessibilityModalProps {
  isOpen: boolean;
  mode: 'accessibility' | 'settings';
  onClose: () => void;
}

export function AccessibilityModal({ isOpen, mode, onClose }: AccessibilityModalProps) {
  const { activeProfile, updateActiveAccessibility, uiLanguage, setUiLanguage, showToast } = useGame();

  if (!isOpen) return null;

  const a11y = activeProfile.accessibility;
  const isTh = uiLanguage === 'th';

  const toggle = (key: keyof typeof a11y) => {
    updateActiveAccessibility({
      ...a11y,
      [key]: !a11y[key],
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-dark-navy/55 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="a11y-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-surface-container-low border-2 border-outline-variant shadow-2xl p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3 border-b border-outline-variant pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-full bg-tertiary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-title-lg text-tertiary" aria-hidden="true">
                {mode === 'accessibility' ? 'accessibility_new' : 'settings'}
              </span>
            </div>
            <div>
              <h2 id="a11y-modal-title" className="font-title text-title-lg text-on-surface">
                {mode === 'accessibility'
                  ? isTh
                    ? 'ตั้งค่าการเข้าถึง (Accessibility)'
                    : 'Accessibility Options'
                  : isTh
                  ? 'ตั้งค่าเกม (Game Settings)'
                  : 'Game Settings'}
              </h2>
              <p className="font-label text-label-sm text-on-surface-variant">
                {activeProfile.nickname} • {activeProfile.characterName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isTh ? 'ปิดหน้าต่าง' : 'Close'}
            className="w-10 h-10 rounded-full bg-surface-container hover:bg-surface-container-high flex items-center justify-center text-on-surface"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <div className="flex flex-col gap-2.5">
          <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-surface-container cursor-pointer">
            <span className="flex flex-col min-w-0">
              <span className="font-title text-title-md text-on-surface">
                {isTh ? 'โหมดแจ้งเตือนด้วยภาพและคำบรรยาย' : 'Visual Captions & Sound-Off Mode'}
              </span>
              <span className="font-body text-body-md text-on-surface-variant">
                {isTh ? 'เล่นได้ครบทุกภารกิจโดยไม่ต้องเปิดเสียง' : 'Play every quest comfortably without audio'}
              </span>
            </span>
            <input
              type="checkbox"
              checked={a11y.visualCaptions}
              onChange={() => toggle('visualCaptions')}
              className="w-6 h-6 rounded text-primary focus:ring-sky-blue shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-surface-container cursor-pointer">
            <span className="flex flex-col min-w-0">
              <span className="font-title text-title-md text-on-surface">
                {isTh ? 'ตัวอักษรขนาดใหญ่พิเศษ' : 'Extra Large Text'}
              </span>
              <span className="font-body text-body-md text-on-surface-variant">
                {isTh ? 'ขยายข้อความบทสนทนาและคำอธิบาย' : 'Enlarge dialogue and guide typography'}
              </span>
            </span>
            <input
              type="checkbox"
              checked={a11y.largeText}
              onChange={() => toggle('largeText')}
              className="w-6 h-6 rounded text-primary focus:ring-sky-blue shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-surface-container cursor-pointer">
            <span className="flex flex-col min-w-0">
              <span className="font-title text-title-md text-on-surface">
                {isTh ? 'ลดการเคลื่อนไหว (Reduced Motion)' : 'Reduced Motion'}
              </span>
              <span className="font-body text-body-md text-on-surface-variant">
                {isTh ? 'ลดเอฟเฟกต์แอนิเมชันเพื่อความสบายตา' : 'Minimize motion transitions for eye comfort'}
              </span>
            </span>
            <input
              type="checkbox"
              checked={a11y.reducedMotion}
              onChange={() => toggle('reducedMotion')}
              className="w-6 h-6 rounded text-primary focus:ring-sky-blue shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-surface-container cursor-pointer">
            <span className="flex flex-col min-w-0">
              <span className="font-title text-title-md text-on-surface">
                {isTh ? 'เสียงอ่านคำศัพท์ภาษาอังกฤษ (TTS)' : 'English Speech Pronunciation'}
              </span>
              <span className="font-body text-body-md text-on-surface-variant">
                {isTh ? 'ออกเสียงคำศัพท์อัตโนมัติในบทเรียน' : 'Read English vocabulary aloud in lessons'}
              </span>
            </span>
            <input
              type="checkbox"
              checked={a11y.soundEnabled}
              onChange={() => toggle('soundEnabled')}
              className="w-6 h-6 rounded text-primary focus:ring-sky-blue shrink-0"
            />
          </label>

          {mode === 'settings' && (
            <div className="p-3.5 rounded-xl bg-surface-container flex items-center justify-between gap-3">
              <span className="font-title text-title-md text-on-surface">
                {isTh ? 'ภาษาของเมนู' : 'Menu Language'}
              </span>
              <div className="inline-flex p-1 rounded-full bg-surface-container-low border border-outline-variant">
                <button
                  type="button"
                  onClick={() => setUiLanguage('th')}
                  className={`px-3 py-1 rounded-full text-label-sm font-headline ${
                    uiLanguage === 'th' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
                  }`}
                >
                  ไทย
                </button>
                <button
                  type="button"
                  onClick={() => setUiLanguage('en')}
                  className={`px-3 py-1 rounded-full text-label-sm font-accent ${
                    uiLanguage === 'en' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
                  }`}
                >
                  EN
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={() => {
              showToast(isTh ? 'บันทึกการตั้งค่าเรียบร้อยแล้ว' : 'Settings saved');
              onClose();
            }}
            className="min-h-[44px] px-6 py-2 rounded-full bg-primary text-on-primary font-headline text-label-lg hover:brightness-110"
          >
            {isTh ? 'บันทึกและปิด' : 'Done'}
          </button>
        </div>
      </div>
    </div>
  );
}
