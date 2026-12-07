import { useState } from 'react';
import { CharacterStudioCanvas } from '../components/CharacterStudioCanvas';
import { useGame } from '../context/GameContext';
import {
  ACCESSORY_OPTIONS,
  BODY_OPTIONS,
  COLOR_PALETTE_SWATCHES,
  DEFAULT_APPEARANCE,
  FACE_OPTIONS,
  HAIR_OPTIONS,
  OUTFIT_OPTIONS,
  POSE_OPTIONS,
  SHOE_OPTIONS,
  SKIN_TONE_SWATCHES,
} from '../data/assets';
import { UI_COPY } from '../data/translations';
import type { CharacterAppearance } from '../types/game';

type CategoryKey =
  | 'hair'
  | 'body'
  | 'face'
  | 'skin'
  | 'outfits'
  | 'shoes'
  | 'accessories'
  | 'animations';

type SubTabKey = 'style' | 'length' | 'color';

const CATEGORIES: {
  id: CategoryKey;
  icon: string;
  labelTh: string;
  labelEn: string;
  shortTh: string;
  panelTitleTh: string;
  panelTitleEn: string;
}[] = [
  {
    id: 'hair',
    icon: 'face_retouching_natural',
    labelTh: 'ทรงผม (Hair)',
    labelEn: 'Hair',
    shortTh: 'ทรงผม',
    panelTitleTh: 'ปรับแต่งทรงผม (Hair)',
    panelTitleEn: 'Customize Hair',
  },
  {
    id: 'body',
    icon: 'accessibility',
    labelTh: 'รูปร่าง (Body)',
    labelEn: 'Body',
    shortTh: 'รูปร่าง',
    panelTitleTh: 'ปรับแต่งรูปร่าง (Body)',
    panelTitleEn: 'Customize Body',
  },
  {
    id: 'face',
    icon: 'sentiment_satisfied',
    labelTh: 'ใบหน้า (Face)',
    labelEn: 'Face',
    shortTh: 'ใบหน้า',
    panelTitleTh: 'ปรับแต่งใบหน้า (Face)',
    panelTitleEn: 'Customize Face',
  },
  {
    id: 'skin',
    icon: 'palette',
    labelTh: 'สีผิว (Skin)',
    labelEn: 'Skin',
    shortTh: 'สีผิว',
    panelTitleTh: 'เลือกโทนสีผิว (Skin)',
    panelTitleEn: 'Select Skin Tone',
  },
  {
    id: 'outfits',
    icon: 'checkroom',
    labelTh: 'ชุด (Outfits)',
    labelEn: 'Outfits',
    shortTh: 'ชุด',
    panelTitleTh: 'เลือกชุดผจญภัย (Outfits)',
    panelTitleEn: 'Explorer Outfits',
  },
  {
    id: 'shoes',
    icon: 'steps',
    labelTh: 'รองเท้า (Shoes)',
    labelEn: 'Shoes',
    shortTh: 'รองเท้า',
    panelTitleTh: 'เลือกรองเท้า (Shoes)',
    panelTitleEn: 'Select Shoes',
  },
  {
    id: 'accessories',
    icon: 'eyeglasses',
    labelTh: 'เครื่องประดับ',
    labelEn: 'Accessories',
    shortTh: 'เครื่องประดับ',
    panelTitleTh: 'เครื่องประดับ (Accessories)',
    panelTitleEn: 'Accessories',
  },
  {
    id: 'animations',
    icon: 'directions_run',
    labelTh: 'ท่าทาง (Poses)',
    labelEn: 'Poses',
    shortTh: 'ท่าทาง',
    panelTitleTh: 'ท่าทางและอารมณ์ (Animations)',
    panelTitleEn: 'Poses & Animations',
  },
];

export function CharacterCreatorScreen() {
  const {
    activeProfile,
    updateActiveAppearance,
    navigate,
    uiLanguage,
    savePreset,
    showToast,
  } = useGame();

  const copy = UI_COPY[uiLanguage];
  const isTh = uiLanguage === 'th';

  const [draft, setDraft] = useState<CharacterAppearance>(activeProfile.appearance);
  const [activeCategory, setActiveCategory] = useState<CategoryKey>('hair');
  const [subTab, setSubTab] = useState<SubTabKey>('style');
  const [angleDeg, setAngleDeg] = useState(0);
  const [zoomPct, setZoomPct] = useState(100);

  const activeCatObj = CATEGORIES.find((c) => c.id === activeCategory) || CATEGORIES[0];

  const handleRotate = (delta: number) => {
    setAngleDeg((prev) => prev + delta);
  };

  const displayAngle = ((angleDeg % 360) + 360) % 360;

  const handleRandomize = () => {
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    setDraft({
      hairStyle: pick(HAIR_OPTIONS).id,
      hairColor: pick(COLOR_PALETTE_SWATCHES).hex,
      hairLength: 40 + Math.floor(Math.random() * 60),
      bodyType: pick(BODY_OPTIONS).id,
      height: 90 + Math.floor(Math.random() * 25),
      faceExpression: pick(FACE_OPTIONS).id,
      skinTone: pick(SKIN_TONE_SWATCHES).hex,
      outfitStyle: pick(OUTFIT_OPTIONS).id,
      outfitColor: pick(COLOR_PALETTE_SWATCHES).hex,
      shoeStyle: pick(SHOE_OPTIONS).id,
      accessory: pick(ACCESSORY_OPTIONS).id,
      pose: pick(POSE_OPTIONS).id,
    });
    setAngleDeg((prev) => prev + 45);
  };

  const handleReset = () => {
    setDraft({ ...DEFAULT_APPEARANCE });
    setAngleDeg(0);
    setZoomPct(100);
    showToast(isTh ? 'รีเซ็ตตัวละครเป็นค่าเริ่มต้นแล้ว' : 'Reset character to default');
  };

  const handleSavePreset = () => {
    savePreset(`${activeProfile.characterName} Look`, draft);
    showToast(isTh ? 'บันทึกพรีเซ็ตตัวละครแล้ว' : 'Character preset saved');
  };

  const handleConfirm = () => {
    updateActiveAppearance(draft);
    navigate('game-hud');
  };

  // Render the 2x2 option cards for the active category
  const renderOptionCards = () => {
    if (activeCategory === 'hair') {
      return HAIR_OPTIONS.map((opt) => {
        const selected = draft.hairStyle === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => setDraft((d) => ({ ...d, hairStyle: opt.id }))}
            className={`p-3 rounded-xl border-2 flex flex-col items-center gap-1.5 text-center cursor-pointer ${
              selected
                ? 'border-tertiary bg-purple-container/60'
                : 'border-outline-variant bg-surface-container hover:border-sky-blue'
            }`}
          >
            <span
              className={`material-symbols-outlined text-headline-md ${
                selected ? 'text-tertiary' : 'text-on-surface-variant'
              }`}
              aria-hidden="true"
            >
              {opt.icon}
            </span>
            <span className="font-headline text-label-sm md:text-label-lg text-on-surface">
              {isTh ? opt.labelTh : opt.labelEn}
            </span>
          </button>
        );
      });
    }

    if (activeCategory === 'body') {
      return BODY_OPTIONS.map((opt) => {
        const selected = draft.bodyType === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => setDraft((d) => ({ ...d, bodyType: opt.id }))}
            className={`p-3 rounded-xl border-2 flex flex-col items-center gap-1.5 text-center cursor-pointer ${
              selected
                ? 'border-tertiary bg-purple-container/60'
                : 'border-outline-variant bg-surface-container hover:border-sky-blue'
            }`}
          >
            <span
              className={`material-symbols-outlined text-headline-md ${
                selected ? 'text-tertiary' : 'text-on-surface-variant'
              }`}
              aria-hidden="true"
            >
              {opt.icon}
            </span>
            <span className="font-headline text-label-sm md:text-label-lg text-on-surface">
              {isTh ? opt.labelTh : opt.labelEn}
            </span>
          </button>
        );
      });
    }

    if (activeCategory === 'face') {
      return FACE_OPTIONS.map((opt) => {
        const selected = draft.faceExpression === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => setDraft((d) => ({ ...d, faceExpression: opt.id }))}
            className={`p-3 rounded-xl border-2 flex flex-col items-center gap-1.5 text-center cursor-pointer ${
              selected
                ? 'border-tertiary bg-purple-container/60'
                : 'border-outline-variant bg-surface-container hover:border-sky-blue'
            }`}
          >
            <span
              className={`material-symbols-outlined text-headline-md ${
                selected ? 'text-tertiary' : 'text-on-surface-variant'
              }`}
              aria-hidden="true"
            >
              {opt.icon}
            </span>
            <span className="font-headline text-label-sm md:text-label-lg text-on-surface">
              {isTh ? opt.labelTh : opt.labelEn}
            </span>
          </button>
        );
      });
    }

    if (activeCategory === 'skin') {
      return SKIN_TONE_SWATCHES.slice(0, 4).map((sw) => {
        const selected = draft.skinTone === sw.hex;
        return (
          <button
            key={sw.id}
            type="button"
            onClick={() => setDraft((d) => ({ ...d, skinTone: sw.hex }))}
            className={`p-3 rounded-xl border-2 flex flex-col items-center gap-1.5 text-center cursor-pointer ${
              selected
                ? 'border-tertiary bg-purple-container/60'
                : 'border-outline-variant bg-surface-container hover:border-sky-blue'
            }`}
          >
            <span
              className="w-8 h-8 rounded-full border-2 border-surface-container-low shadow-sm"
              style={{ backgroundColor: sw.hex }}
            />
            <span className="font-headline text-label-sm md:text-label-lg text-on-surface">
              {isTh ? sw.labelTh : sw.labelEn}
            </span>
          </button>
        );
      });
    }

    if (activeCategory === 'outfits') {
      return OUTFIT_OPTIONS.map((opt) => {
        const selected = draft.outfitStyle === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => setDraft((d) => ({ ...d, outfitStyle: opt.id }))}
            className={`p-3 rounded-xl border-2 flex flex-col items-center gap-1.5 text-center cursor-pointer ${
              selected
                ? 'border-tertiary bg-purple-container/60'
                : 'border-outline-variant bg-surface-container hover:border-sky-blue'
            }`}
          >
            <span
              className={`material-symbols-outlined text-headline-md ${
                selected ? 'text-tertiary' : 'text-on-surface-variant'
              }`}
              aria-hidden="true"
            >
              {opt.icon}
            </span>
            <span className="font-headline text-label-sm md:text-label-lg text-on-surface">
              {isTh ? opt.labelTh : opt.labelEn}
            </span>
          </button>
        );
      });
    }

    if (activeCategory === 'shoes') {
      return SHOE_OPTIONS.map((opt) => {
        const selected = draft.shoeStyle === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => setDraft((d) => ({ ...d, shoeStyle: opt.id }))}
            className={`p-3 rounded-xl border-2 flex flex-col items-center gap-1.5 text-center cursor-pointer ${
              selected
                ? 'border-tertiary bg-purple-container/60'
                : 'border-outline-variant bg-surface-container hover:border-sky-blue'
            }`}
          >
            <span
              className={`material-symbols-outlined text-headline-md ${
                selected ? 'text-tertiary' : 'text-on-surface-variant'
              }`}
              aria-hidden="true"
            >
              {opt.icon}
            </span>
            <span className="font-headline text-label-sm md:text-label-lg text-on-surface">
              {isTh ? opt.labelTh : opt.labelEn}
            </span>
          </button>
        );
      });
    }

    if (activeCategory === 'accessories') {
      return ACCESSORY_OPTIONS.map((opt) => {
        const selected = draft.accessory === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => setDraft((d) => ({ ...d, accessory: opt.id }))}
            className={`p-3 rounded-xl border-2 flex flex-col items-center gap-1.5 text-center cursor-pointer ${
              selected
                ? 'border-tertiary bg-purple-container/60'
                : 'border-outline-variant bg-surface-container hover:border-sky-blue'
            }`}
          >
            <span
              className={`material-symbols-outlined text-headline-md ${
                selected ? 'text-tertiary' : 'text-on-surface-variant'
              }`}
              aria-hidden="true"
            >
              {opt.icon}
            </span>
            <span className="font-headline text-label-sm md:text-label-lg text-on-surface">
              {isTh ? opt.labelTh : opt.labelEn}
            </span>
          </button>
        );
      });
    }

    return POSE_OPTIONS.map((opt) => {
      const selected = draft.pose === opt.id;
      return (
        <button
          key={opt.id}
          type="button"
          onClick={() => setDraft((d) => ({ ...d, pose: opt.id }))}
          className={`p-3 rounded-xl border-2 flex flex-col items-center gap-1.5 text-center cursor-pointer ${
            selected
              ? 'border-tertiary bg-purple-container/60'
              : 'border-outline-variant bg-surface-container hover:border-sky-blue'
          }`}
        >
          <span
            className={`material-symbols-outlined text-headline-md ${
              selected ? 'text-tertiary' : 'text-on-surface-variant'
            }`}
            aria-hidden="true"
          >
            {opt.icon}
          </span>
          <span className="font-headline text-label-sm md:text-label-lg text-on-surface">
            {isTh ? opt.labelTh : opt.labelEn}
          </span>
        </button>
      );
    });
  };

  const activeColorTarget = activeCategory === 'outfits' ? 'outfitColor' : activeCategory === 'skin' ? 'skinTone' : 'hairColor';
  const swatchList = activeCategory === 'skin' ? SKIN_TONE_SWATCHES : COLOR_PALETTE_SWATCHES;

  return (
    <main className="min-h-screen w-full max-w-[1440px] mx-auto md:p-gutter-lg flex flex-col justify-between gap-3 md:gap-gutter-md">
      {/* Top Studio Header */}
      <header className="p-gutter-md md:p-0 md:px-2 flex items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-3 md:gap-gutter-md">
          <button
            type="button"
            onClick={() => navigate('profiles')}
            aria-label="ย้อนกลับ"
            className="inline-flex items-center justify-center gap-2 w-11 h-11 md:w-auto md:min-h-[44px] md:px-4 md:py-2 rounded-full bg-surface-container-low text-on-surface border border-outline-variant md:border-2 shadow-sm hover:bg-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-lg md:text-title-md" aria-hidden="true">
              arrow_back
            </span>
            <span className="hidden md:inline font-headline text-label-lg">
              {isTh ? 'ย้อนกลับ' : 'Back'}
            </span>
          </button>
          <div className="text-left">
            <h1 className="font-headline text-title-lg md:text-headline-md text-on-surface">
              {copy.studioTitle}
            </h1>
            <p className="font-label text-label-sm text-on-surface-variant">
              {isTh ? 'โปรไฟล์:' : 'Profile:'} {activeProfile.nickname} • {activeProfile.characterName}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={handleRandomize}
            aria-label={copy.randomize}
            className="md:hidden w-11 h-11 rounded-full bg-surface-container-low border border-outline-variant inline-flex items-center justify-center text-tertiary cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              casino
            </span>
          </button>
          <span className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-purple-container text-on-tertiary-container font-label text-label-sm">
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              3d_rotation
            </span>
            <span>{copy.studioBadge}</span>
          </span>
        </div>
      </header>

      {/* Flagship 3-Column Character Creator Studio */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-3 md:gap-gutter-lg items-stretch flex-1">
        {/* Left Column: 8 Customization Categories (Desktop) */}
        <nav
          aria-label="หมวดหมู่ปรับแต่งตัวละคร"
          className="hidden lg:flex lg:col-span-2 rounded-2xl bg-surface-container-low border border-outline-variant shadow-md p-gutter-sm flex-col gap-1.5"
        >
          {CATEGORIES.map((cat) => {
            const isSelected = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`flex items-center gap-2.5 min-h-12 px-3.5 py-2 rounded-xl font-headline text-label-lg text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-tertiary text-on-tertiary'
                    : 'text-on-surface hover:bg-surface-container'
                }`}
              >
                <span
                  className={`material-symbols-outlined text-title-lg ${
                    isSelected ? 'text-on-tertiary' : 'text-primary'
                  }`}
                  aria-hidden="true"
                >
                  {cat.icon}
                </span>
                <span>{isTh ? cat.labelTh : cat.labelEn}</span>
              </button>
            );
          })}
        </nav>

        {/* Center Column: Large Full-Body 3D Avatar Stage */}
        <div className="mx-gutter-md lg:mx-0 lg:col-span-6 relative rounded-2xl bg-gradient-to-b from-sky-container via-surface to-reward-container/50 border border-outline-variant md:border-2 shadow-md md:shadow-lg p-3 md:p-gutter-lg flex flex-col items-center justify-between overflow-hidden">
          {/* Top Stage Controls: Studio Light & Zoom */}
          <div className="w-full flex items-center justify-between z-10">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container-low border border-outline-variant shadow-sm">
              <span className="material-symbols-outlined text-title-md text-secondary" aria-hidden="true">
                wb_sunny
              </span>
              <span className="font-label text-label-sm text-on-surface">
                {copy.naturalStudioLight}
              </span>
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-full bg-surface-container-low border border-outline-variant shadow-sm">
              <button
                type="button"
                onClick={() => setZoomPct((z) => Math.max(80, z - 10))}
                aria-label="ซูมออก"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  zoom_out
                </span>
              </button>
              <span className="font-accent text-label-sm px-2 tabular-nums">{zoomPct}%</span>
              <button
                type="button"
                onClick={() => setZoomPct((z) => Math.min(130, z + 10))}
                aria-label="ซูมเข้า"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  zoom_in
                </span>
              </button>
            </div>
          </div>

          {/* Interactive 3D Character Viewport */}
          <div className="w-full flex flex-col items-center justify-center my-auto">
            <CharacterStudioCanvas
              appearance={draft}
              turntableAngleDeg={angleDeg}
              zoomPercent={zoomPct}
              reducedMotion={activeProfile.accessibility.reducedMotion}
            />

            {/* 360° Turntable Ring Visual */}
            <div className="mt-1 flex items-center gap-3 px-4 py-1.5 rounded-full bg-surface-container-low border border-outline-variant shadow-sm">
              <button
                type="button"
                onClick={() => handleRotate(-45)}
                aria-label="หมุนซ้าย"
                className="w-8 h-8 rounded-full hover:bg-surface-container flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md text-primary" aria-hidden="true">
                  rotate_left
                </span>
              </button>
              <div className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-title-md text-tertiary" aria-hidden="true">
                  360
                </span>
                <span className="font-accent text-label-sm text-on-surface tabular-nums">
                  {displayAngle}° {displayAngle === 0 ? (isTh ? 'มุมด้านหน้า' : 'Front') : isTh ? 'มุมหมุนรอบตัว' : 'Turn'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleRotate(45)}
                aria-label="หมุนขวา"
                className="w-8 h-8 rounded-full hover:bg-surface-container flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md text-primary" aria-hidden="true">
                  rotate_right
                </span>
              </button>
            </div>
          </div>

          {/* Quick Emotion / Idle Bar */}
          <div className="w-full flex items-center justify-center gap-2 z-10 flex-wrap pt-2">
            {POSE_OPTIONS.map((p) => {
              const active = draft.pose === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, pose: p.id }))}
                  className={`px-3.5 py-1.5 rounded-full text-label-sm font-label border cursor-pointer transition-colors ${
                    active
                      ? 'bg-primary text-on-primary border-primary'
                      : 'bg-surface-container-low border-outline-variant hover:bg-primary-container text-on-surface'
                  }`}
                >
                  {isTh ? p.labelTh : p.labelEn}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Column (Desktop) / Bottom Drawer (Mobile): Detailed Customization Panel */}
        <aside className="lg:col-span-4 rounded-t-2xl lg:rounded-2xl bg-surface-container-low border-t lg:border border-outline-variant shadow-xl lg:shadow-md p-gutter-md md:p-gutter-lg flex flex-col gap-3 md:gap-gutter-md">
          {/* Mobile Horizontal Category Selector */}
          <div className="flex lg:hidden items-center gap-1.5 overflow-x-auto pb-1">
            {CATEGORIES.map((cat) => {
              const isSelected = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-full font-headline text-label-sm shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-tertiary text-on-tertiary'
                      : 'bg-surface-container text-on-surface'
                  }`}
                >
                  {isTh ? cat.shortTh : cat.labelEn}
                </button>
              );
            })}
          </div>

          <div className="hidden md:flex items-center justify-between border-b border-outline-variant pb-3">
            <h2 className="font-title text-title-lg text-on-surface">
              {isTh ? activeCatObj.panelTitleTh : activeCatObj.panelTitleEn}
            </h2>
            <span className="font-label text-label-sm px-2.5 py-1 rounded-full bg-surface-container text-on-surface-variant">
              {isTh ? 'ปลดล็อกทั้งหมดแล้ว' : 'All Unlocked'}
            </span>
          </div>

          {/* Sub-tabs (Desktop) */}
          <div
            role="tablist"
            aria-label="ตัวเลือกย่อย"
            className="hidden md:inline-flex p-1 rounded-full bg-surface-container border border-outline-variant gap-1"
          >
            {(
              [
                { id: 'style', th: 'สไตล์ (Style)', en: 'Style' },
                { id: 'length', th: 'ความยาว (Length)', en: 'Size' },
                { id: 'color', th: 'สี (Color)', en: 'Color' },
              ] as const
            ).map((t) => {
              const active = subTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSubTab(t.id)}
                  className={`flex-1 min-h-10 px-3 py-1 rounded-full font-headline text-label-sm cursor-pointer ${
                    active ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
                  }`}
                >
                  {isTh ? t.th : t.en}
                </button>
              );
            })}
          </div>

          {/* 2x2 Option Grid */}
          {(subTab === 'style' || activeCategory !== 'hair') && (
            <div className="grid grid-cols-2 gap-2 md:gap-gutter-sm">{renderOptionCards()}</div>
          )}

          {/* Color Selector Swatches */}
          <div className="flex flex-col gap-2">
            <span className="font-headline text-label-sm md:text-label-lg text-on-surface">
              {activeCategory === 'skin'
                ? isTh
                  ? 'โทนสีผิว (Skin Tone)'
                  : 'Skin Tone Palette'
                : activeCategory === 'outfits'
                ? isTh
                  ? 'สีชุดผจญภัย (Outfit Color)'
                  : 'Outfit Color'
                : isTh
                ? 'สีผมและสีชุด (Color Palette)'
                : 'Hair & Accent Color'}
            </span>
            <div className="flex items-center gap-2.5 flex-wrap">
              {swatchList.map((sw) => {
                const selected = draft[activeColorTarget] === sw.hex;
                return (
                  <button
                    key={sw.id}
                    type="button"
                    aria-label={isTh ? sw.labelTh : sw.labelEn}
                    onClick={() =>
                      setDraft((d) => ({ ...d, [activeColorTarget]: sw.hex }))
                    }
                    className={`w-8 h-8 md:w-10 md:h-10 rounded-full border-2 border-surface-container-low cursor-pointer transition-transform ${
                      selected ? 'ring-4 ring-primary/35 scale-105' : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: sw.hex }}
                  />
                );
              })}
            </div>
          </div>

          {/* Hair Length / Height Sliders */}
          <div className="flex flex-col gap-3 pt-2 border-t border-outline-variant">
            <label className="flex flex-col gap-1">
              <div className="flex justify-between">
                <span className="font-label text-label-sm text-on-surface">
                  {isTh ? 'ความยาวผม (Hair Length)' : 'Hair Length'}
                </span>
                <span className="font-accent text-label-sm text-primary tabular-nums">
                  {draft.hairLength}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={draft.hairLength}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, hairLength: Number(e.target.value) }))
                }
                className="w-full accent-primary cursor-pointer"
              />
            </label>
            <label className="flex flex-col gap-1">
              <div className="flex justify-between">
                <span className="font-label text-label-sm text-on-surface">
                  {isTh ? 'ส่วนสูงตัวละคร (Height)' : 'Character Height'}
                </span>
                <span className="font-accent text-label-sm text-primary tabular-nums">
                  {draft.height}%
                </span>
              </div>
              <input
                type="range"
                min={80}
                max={120}
                value={draft.height}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, height: Number(e.target.value) }))
                }
                className="w-full accent-primary cursor-pointer"
              />
            </label>
          </div>

          {/* Mobile Confirm CTA inside drawer */}
          <button
            type="button"
            onClick={handleConfirm}
            className="lg:hidden w-full min-h-12 rounded-full bg-secondary text-on-secondary border-b-4 border-on-secondary-container/30 shadow-md inline-flex items-center justify-center gap-2 font-headline text-label-lg cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              check_circle
            </span>
            <span>{isTh ? 'ยืนยันตัวละคร' : 'Confirm Character'}</span>
          </button>
        </aside>
      </section>

      {/* Bottom Action Toolbar (Desktop) */}
      <footer className="hidden lg:flex rounded-2xl bg-surface-container-low border border-outline-variant shadow-md px-gutter-lg py-3.5 items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={handleRandomize}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-full bg-surface-container text-on-surface border border-outline-variant hover:bg-surface-container-high font-headline text-label-lg cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md text-tertiary" aria-hidden="true">
              casino
            </span>
            <span>{copy.randomize}</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-full bg-transparent text-primary hover:bg-primary-container font-headline text-label-lg cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              restart_alt
            </span>
            <span>{copy.reset}</span>
          </button>
          <button
            type="button"
            onClick={handleSavePreset}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-full bg-surface-container text-on-surface border border-outline-variant hover:bg-surface-container-high font-headline text-label-lg cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md text-secondary" aria-hidden="true">
              bookmark_add
            </span>
            <span>{copy.savePreset}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleConfirm}
          className="inline-flex items-center justify-center gap-2.5 min-h-12 px-7 py-3 rounded-full bg-secondary text-on-secondary border-b-4 border-on-secondary-container/30 shadow-md hover:brightness-110 active:translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-secondary-mint/50 cursor-pointer"
        >
          <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
            check_circle
          </span>
          <span className="font-headline text-label-lg">{copy.confirmEnterTown}</span>
        </button>
      </footer>
    </main>
  );
}
