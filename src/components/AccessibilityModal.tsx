import { useGame } from '../context/GameContext';
import type { ColorVisionMode, GraphicsQualityId, UiScaleId } from '../types/game';
import { isHapticSupported } from '../utils/haptics';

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

const COLOR_VISION_OPTIONS: { id: ColorVisionMode; th: string; en: string }[] = [
  { id: 'standard', th: 'ปกติ', en: 'Standard' },
  { id: 'universal-cb', th: 'สากล (Okabe-Ito)', en: 'Universal CB' },
  { id: 'deuteranopia', th: 'ตาบอดแดง-เขียว', en: 'Red-Green' },
  { id: 'tritanopia', th: 'ตาบอดน้ำเงิน-เหลือง', en: 'Blue-Yellow' },
];

export function AccessibilityModal({ isOpen, mode, onClose }: AccessibilityModalProps) {
  const {
    activeProfile,
    updateActiveAccessibility,
    patchActiveAccessibility,
    emitSoundRadar,
    updateUiScale,
    updateGraphicsQuality,
    uiLanguage,
    setUiLanguage,
    showToast,
  } = useGame();

  if (!isOpen) return null;

  const a11y = activeProfile.accessibility;
  const isTh = uiLanguage === 'th';
  const hapticCapable = isHapticSupported();

  const toggleBool = (
    key:
      | 'deafFriendlyMode'
      | 'visualSoundRadar'
      | 'hapticFeedback'
      | 'readerPacing'
      | 'highContrast'
      | 'visualCaptions'
      | 'largeText'
      | 'reducedMotion'
      | 'soundEnabled'
  ) => {
    if (key === 'deafFriendlyMode') {
      const nextDeaf = !a11y.deafFriendlyMode;
      updateActiveAccessibility({
        ...a11y,
        deafFriendlyMode: nextDeaf,
        visualCaptions: nextDeaf ? true : a11y.visualCaptions,
        visualSoundRadar: nextDeaf ? true : a11y.visualSoundRadar,
      });
      return;
    }
    patchActiveAccessibility({ [key]: !a11y[key] });
  };

  const handleTestRadar = () => {
    emitSoundRadar(
      {
        category: 'boss',
        direction: 'left',
        labelTh: 'ทดสอบเรดาร์เสียง: บอสเข้าใกล้ทางซ้าย!',
        labelEn: 'Radar Test: Boss approaching on the left!',
        subText: isTh
          ? 'แสงเตือนขอบซ้าย + แรงสั่นมือถือทำงานพร้อมกัน'
          : 'Left edge flash + mobile vibration triggered',
      },
      { forceVisual: true }
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-dark-navy/45 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="a11y-modal-title"
    >
      <div className="w-full max-w-lg rounded-3xl glass-panel shadow-2xl p-5 flex flex-col gap-3.5 max-h-[90vh] overflow-y-auto">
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
                    ? 'การเข้าถึง: ผู้พิการทางหู สายตา & ตาบอดสี'
                    : 'Accessibility: Deaf, Low-Vision & Color-Safe'
                  : isTh
                  ? 'ตั้งค่าเกม & การเข้าถึง'
                  : 'Game & Accessibility Settings'}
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

        {/* Hearing-Impaired Section */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="font-title text-label-lg text-tertiary">
              {isTh ? '1. โหมดผู้พิการทางการได้ยิน (Deaf & Hard-of-Hearing)' : '1. Hearing-Impaired Support'}
            </span>
            <button
              type="button"
              onClick={handleTestRadar}
              className="min-h-8 px-3 py-1 rounded-full bg-tertiary text-on-tertiary font-headline text-[11px] hover:brightness-110 cursor-pointer whitespace-nowrap"
            >
              {isTh ? 'ทดสอบเรดาร์ & สั่น' : 'Test Radar & Haptics'}
            </button>
          </div>

          <label className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-purple-container/65 border border-tertiary/30 cursor-pointer">
            <span className="flex flex-col min-w-0">
              <span className="font-title text-title-md text-on-surface">
                {isTh ? 'โหมดผู้พิการทางการได้ยิน (Deaf-Friendly)' : 'Deaf-Friendly Visual Mode'}
              </span>
              <span className="font-body text-label-sm text-on-surface-variant">
                {isTh
                  ? 'เปิดคำแปลไทย จังหวะภาพ เรดาร์แจ้งเสียง และแปลงด่านพูดอัตโนมัติ'
                  : 'Full Thai meanings, visual beats, sound radar & tap alternatives'}
              </span>
            </span>
            <input
              type="checkbox"
              checked={a11y.deafFriendlyMode}
              onChange={() => toggleBool('deafFriendlyMode')}
              className="w-6 h-6 rounded accent-tertiary shrink-0"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-surface-container border border-outline-variant cursor-pointer">
              <span className="flex flex-col min-w-0">
                <span className="font-title text-label-lg text-on-surface">
                  {isTh ? 'เรดาร์ภาพแจ้งเตือนเสียง' : 'Visual Sound Radar'}
                </span>
                <span className="font-body text-[11px] text-on-surface-variant">
                  {isTh ? 'แสงขอบจอ + ป้ายทิศซ้าย/ขวา' : 'Edge flash + directional alerts'}
                </span>
              </span>
              <input
                type="checkbox"
                checked={a11y.visualSoundRadar}
                onChange={() => toggleBool('visualSoundRadar')}
                className="w-5 h-5 rounded accent-primary shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-surface-container border border-outline-variant cursor-pointer">
              <span className="flex flex-col min-w-0">
                <span className="font-title text-label-lg text-on-surface">
                  {isTh ? 'สั่นเตือนบนมือถือ' : 'Haptic Vibration'}
                </span>
                <span className="font-body text-[11px] text-on-surface-variant">
                  {hapticCapable
                    ? isTh
                      ? 'รองรับการสั่นบนอุปกรณ์นี้'
                      : 'Supported on this device'
                    : isTh
                    ? 'สั่นเมื่อเปิดบนมือถือที่รองรับ'
                    : 'Active on mobile hardware'}
                </span>
              </span>
              <input
                type="checkbox"
                checked={a11y.hapticFeedback}
                onChange={() => toggleBool('hapticFeedback')}
                className="w-5 h-5 rounded accent-primary shrink-0"
              />
            </label>
          </div>

          <label className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-surface-container border border-outline-variant cursor-pointer">
            <span className="flex flex-col min-w-0">
              <span className="font-title text-label-lg text-on-surface">
                {isTh ? 'โหมดอ่านสบายในมินิเกม (Reader Pacing)' : 'Mini-Game Reader Pacing'}
              </span>
              <span className="font-body text-label-sm text-on-surface-variant">
                {isTh
                  ? 'ชะลอความเร็วซอมบี้/จรวดลง 25% เพื่ออ่านคำแปลและซับได้ทัน'
                  : 'Slows zombie/rocket pace by 25% for comfortable visual reading'}
              </span>
            </span>
            <input
              type="checkbox"
              checked={a11y.readerPacing}
              onChange={() => toggleBool('readerPacing')}
              className="w-5 h-5 rounded accent-primary shrink-0"
            />
          </label>
        </div>

        {/* Low-Vision & Colorblind-Safe Section */}
        <div className="flex flex-col gap-2 pt-1 border-t border-outline-variant">
          <span className="font-title text-label-lg text-primary px-1">
            {isTh ? '2. สายตาเลือนรางและตาบอดสี (Low-Vision & Color-Safe)' : '2. Low-Vision & Color Vision'}
          </span>

          <label className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-sky-container/70 border border-outline-variant cursor-pointer">
            <span className="flex flex-col min-w-0">
              <span className="font-title text-label-lg text-on-surface">
                {isTh ? 'คอนทราสต์สูง (High Contrast)' : 'High Contrast Mode'}
              </span>
              <span className="font-body text-label-sm text-on-surface-variant">
                {isTh
                  ? 'พื้นทึบอ่านง่าย ขอบหนาชัดเจน และกรอบโฟกัสสำหรับคีย์บอร์ด'
                  : 'Solid crisp panels, bold borders & strong keyboard focus rings'}
              </span>
            </span>
            <input
              type="checkbox"
              checked={a11y.highContrast}
              onChange={() => toggleBool('highContrast')}
              className="w-5 h-5 rounded accent-primary shrink-0"
            />
          </label>

          <div className="p-3 rounded-2xl bg-surface-container border border-outline-variant flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-title text-label-lg text-on-surface">
                {isTh ? 'ชุดสีสำหรับตาบอดสี (Color-Safe Palette)' : 'Color-Vision Palette'}
              </span>
              <div className="flex items-center gap-2 text-[11px] font-accent font-bold">
                <span className="text-secondary">✓ {isTh ? 'ผ่าน' : 'OK'}</span>
                <span className="text-error">▲ {isTh ? 'เตือน' : 'Alert'}</span>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-0.5 rounded-xl bg-surface-container-low border border-outline-variant">
              {COLOR_VISION_OPTIONS.map((opt) => {
                const active = a11y.colorVisionMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => patchActiveAccessibility({ colorVisionMode: opt.id })}
                    className={`px-2 py-1.5 rounded-lg text-[11px] font-headline cursor-pointer transition-colors ${
                      active ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant'
                    }`}
                  >
                    {isTh ? opt.th : opt.en}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* UI Scale Switcher (Small / Medium / Large) */}
        <div className="p-3 rounded-2xl bg-surface-container border border-outline-variant flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="font-title text-label-lg text-on-surface block">
              {isTh ? 'ขนาดปุ่มและเมนู (UI Scale)' : 'Interface Size (UI Scale)'}
            </span>
            <span className="font-body text-label-sm text-on-surface-variant">
              {isTh ? 'ปรับเล็ก-กลาง-ใหญ่ได้ตามความถนัด' : 'Switch compact, medium, or large UI'}
            </span>
          </div>
          <div className="inline-flex p-0.5 rounded-full bg-surface-container-low border border-outline-variant shrink-0">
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

        {/* 3D Graphics Quality Switcher */}
        <div className="p-3 rounded-2xl bg-surface-container border border-outline-variant flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-title text-label-lg text-on-surface">
              {isTh ? 'คุณภาพกราฟิก 3 มิติ (3D Quality)' : '3D Graphics Quality'}
            </span>
            <span className="font-body text-[11px] text-on-surface-variant">
              {isTh ? 'รองรับมือถือ & คอมพิวเตอร์' : 'Desktop & Mobile FPS'}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1 p-0.5 rounded-xl bg-surface-container-low border border-outline-variant">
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
              onChange={() => toggleBool('visualCaptions')}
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
              onChange={() => toggleBool('largeText')}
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
              onChange={() => toggleBool('reducedMotion')}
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
              onChange={() => toggleBool('soundEnabled')}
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
