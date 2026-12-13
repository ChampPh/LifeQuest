import { useState } from 'react';
import { CharacterStudioCanvas } from '../components/CharacterStudioCanvas';
import { QuickAccessibilityControl } from '../components/QuickAccessibilityControl';
import { ShopModal } from '../components/ShopModal';
import { useGame } from '../context/GameContext';
import {
  ACCESSORY_OPTIONS,
  BODY_OPTIONS,
  CHEEK_OPTIONS,
  COLOR_PALETTE_SWATCHES,
  DEFAULT_APPEARANCE,
  EYE_COLOR_SWATCHES,
  EYE_OPTIONS,
  EYEBROW_OPTIONS,
  GENDER_IDENTITY_OPTIONS,
  HAIR_OPTIONS,
  MOUTH_OPTIONS,
  OUTFIT_OPTIONS,
  POSE_OPTIONS,
  PRONOUN_OPTIONS,
  SHOE_OPTIONS,
  SKIN_TONE_SWATCHES,
} from '../data/assets';
import { UI_COPY } from '../data/translations';
import type { CharacterAppearance } from '../types/game';

type CategoryKey =
  | 'identity'
  | 'eyes'
  | 'eyebrows'
  | 'mouth'
  | 'cheeks'
  | 'hair'
  | 'skin'
  | 'body'
  | 'outfits'
  | 'accessories'
  | 'shoes'
  | 'animations';

const FACE_FOCUS_CATEGORIES: CategoryKey[] = [
  'eyes',
  'eyebrows',
  'mouth',
  'cheeks',
  'hair',
  'skin',
];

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
    id: 'identity',
    icon: 'diversity_1',
    labelTh: 'เพศ & LGBTQ+',
    labelEn: 'Identity',
    shortTh: 'เพศ/LGBTQ+',
    panelTitleTh: 'เพศและสไตล์ตัวตน (Male / Female / LGBTQ+)',
    panelTitleEn: 'Gender Identity & Pronouns',
  },
  {
    id: 'eyes',
    icon: 'visibility',
    labelTh: 'ดวงตา & สีตา',
    labelEn: 'Eyes',
    shortTh: 'ดวงตา',
    panelTitleTh: 'แต่งดวงตาและสีตา (Eyes & Iris)',
    panelTitleEn: 'Customize Eyes & Color',
  },
  {
    id: 'eyebrows',
    icon: 'gesture',
    labelTh: 'คิ้ว (Brows)',
    labelEn: 'Eyebrows',
    shortTh: 'คิ้ว',
    panelTitleTh: 'เลือกทรงคิ้ว (Eyebrows)',
    panelTitleEn: 'Customize Eyebrows',
  },
  {
    id: 'mouth',
    icon: 'sentiment_very_satisfied',
    labelTh: 'ปาก & รอยยิ้ม',
    labelEn: 'Mouth',
    shortTh: 'ปาก',
    panelTitleTh: 'แต่งรูปปากและอารมณ์ (Mouth)',
    panelTitleEn: 'Customize Mouth & Smile',
  },
  {
    id: 'cheeks',
    icon: 'favorite',
    labelTh: 'แก้ม & ขนตา',
    labelEn: 'Cheeks',
    shortTh: 'แก้ม/ขนตา',
    panelTitleTh: 'แก้ม กระ และขนตา (Cheeks & Lashes)',
    panelTitleEn: 'Blush, Freckles & Lashes',
  },
  {
    id: 'hair',
    icon: 'face_retouching_natural',
    labelTh: 'ทรงผม (Hair)',
    labelEn: 'Hair',
    shortTh: 'ทรงผม',
    panelTitleTh: 'ทรงผม ความยาว และสีผม (Hair)',
    panelTitleEn: 'Hairstyle, Length & Color',
  },
  {
    id: 'skin',
    icon: 'palette',
    labelTh: 'สีผิว (Skin)',
    labelEn: 'Skin',
    shortTh: 'สีผิว',
    panelTitleTh: 'เลือกโทนสีผิว (Skin Tone)',
    panelTitleEn: 'Select Skin Tone',
  },
  {
    id: 'body',
    icon: 'accessibility',
    labelTh: 'รูปร่าง & ส่วนสูง',
    labelEn: 'Body',
    shortTh: 'รูปร่าง',
    panelTitleTh: 'ปรับแต่งรูปร่างและส่วนสูง',
    panelTitleEn: 'Body Proportions & Height',
  },
  {
    id: 'outfits',
    icon: 'checkroom',
    labelTh: 'ชุด & Pride',
    labelEn: 'Outfits',
    shortTh: 'ชุด',
    panelTitleTh: 'เลือกชุดผจญภัยและสีชุด',
    panelTitleEn: 'Explorer & Pride Outfits',
  },
  {
    id: 'accessories',
    icon: 'eyeglasses',
    labelTh: 'เครื่องประดับ',
    labelEn: 'Accessories',
    shortTh: 'เครื่องประดับ',
    panelTitleTh: 'แว่น หมวก ผ้าพันคอ Pride และกระเป๋า',
    panelTitleEn: 'Accessories & Pride Gear',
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
    id: 'animations',
    icon: 'directions_run',
    labelTh: 'ท่าทาง (Poses)',
    labelEn: 'Poses',
    shortTh: 'ท่าทาง',
    panelTitleTh: 'ท่าทางและอารมณ์ (Poses)',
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
  const [activeCategory, setActiveCategory] = useState<CategoryKey>('eyes');
  const [focusTarget, setFocusTarget] = useState<'full' | 'face'>('face');
  const [angleDeg, setAngleDeg] = useState(0);
  const [zoomPct, setZoomPct] = useState(105);
  const [shopOpen, setShopOpen] = useState(false);

  const activeCatObj = CATEGORIES.find((c) => c.id === activeCategory) || CATEGORIES[0];
  const displayAngle = ((angleDeg % 360) + 360) % 360;

  const isUnlocked = (shopId?: string) =>
    !shopId || activeProfile.unlockedItems.includes(shopId);

  const handleSelectCategory = (catId: CategoryKey) => {
    setActiveCategory(catId);
    setFocusTarget(FACE_FOCUS_CATEGORIES.includes(catId) ? 'face' : 'full');
  };

  const handleRandomize = () => {
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const unlockedOutfits = OUTFIT_OPTIONS.filter((o) => isUnlocked(o.shopId));
    const unlockedAccessories = ACCESSORY_OPTIONS.filter((a) => isUnlocked(a.shopId));
    const unlockedPoses = POSE_OPTIONS.filter((p) => isUnlocked(p.shopId));
    const randomGender = pick(GENDER_IDENTITY_OPTIONS);

    setDraft({
      genderIdentity: randomGender.id,
      pronouns: randomGender.defaultPronoun,
      hairStyle: pick(HAIR_OPTIONS).id,
      hairColor: pick(COLOR_PALETTE_SWATCHES).hex,
      hairLength: 35 + Math.floor(Math.random() * 65),
      bodyType: pick(BODY_OPTIONS).id,
      height: 90 + Math.floor(Math.random() * 25),
      faceExpression: 'smile',
      eyeStyle: pick(EYE_OPTIONS).id,
      eyeColor: pick(EYE_COLOR_SWATCHES).hex,
      eyebrowStyle: pick(EYEBROW_OPTIONS).id,
      mouthStyle: pick(MOUTH_OPTIONS).id,
      cheekStyle: pick(CHEEK_OPTIONS).id,
      eyelashes: Math.random() > 0.4,
      skinTone: pick(SKIN_TONE_SWATCHES).hex,
      outfitStyle: pick(unlockedOutfits).id,
      outfitColor: pick(COLOR_PALETTE_SWATCHES).hex,
      shoeStyle: pick(SHOE_OPTIONS).id,
      accessory: pick(unlockedAccessories).id,
      pose: pick(unlockedPoses).id,
    });
    setAngleDeg((prev) => prev + 45);
  };

  const handleReset = () => {
    setDraft({ ...DEFAULT_APPEARANCE });
    setAngleDeg(0);
    setZoomPct(105);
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

  const renderCategoryContent = () => {
    if (activeCategory === 'identity') {
      return (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {GENDER_IDENTITY_OPTIONS.map((opt) => {
              const selected = draft.genderIdentity === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    setDraft((d) => ({
                      ...d,
                      ...opt.presetPatch,
                      genderIdentity: opt.id,
                      pronouns: opt.defaultPronoun,
                    }))
                  }
                  className={`p-3 rounded-2xl border-2 flex flex-col items-center text-center gap-1 cursor-pointer ${
                    selected
                      ? 'border-tertiary bg-purple-container/75'
                      : 'border-outline-variant bg-surface-container-low/80 hover:border-sky-blue'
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
                  <span className="font-headline text-label-sm text-on-surface">
                    {isTh ? opt.labelTh : opt.labelEn}
                  </span>
                  <span className="font-body text-[11px] text-on-surface-variant">
                    {isTh ? opt.subTh : opt.subEn}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-1.5 pt-1">
            <span className="font-headline text-label-sm text-on-surface">
              {isTh ? 'สรรพนาม (Pronouns)' : 'Pronouns'}
            </span>
            <div className="grid grid-cols-2 gap-2">
              {PRONOUN_OPTIONS.map((p) => {
                const active = draft.pronouns === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setDraft((d) => ({ ...d, pronouns: p.id }))}
                    className={`min-h-10 px-3 py-1.5 rounded-xl border-2 font-label text-label-sm cursor-pointer ${
                      active
                        ? 'border-primary bg-primary-container text-on-primary-container'
                        : 'border-outline-variant bg-surface-container-low/80 text-on-surface'
                    }`}
                  >
                    {isTh ? p.labelTh : p.labelEn}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      );
    }

    if (activeCategory === 'eyes') {
      return (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2">
            {EYE_OPTIONS.map((opt) => {
              const selected = draft.eyeStyle === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, eyeStyle: opt.id }))}
                  className={`p-2.5 md:p-3 rounded-2xl border-2 flex flex-col items-center gap-1 text-center cursor-pointer ${
                    selected
                      ? 'border-tertiary bg-purple-container/75'
                      : 'border-outline-variant bg-surface-container-low/80 hover:border-sky-blue'
                  }`}
                >
                  <span
                    className={`material-symbols-outlined text-title-lg ${
                      selected ? 'text-tertiary' : 'text-on-surface-variant'
                    }`}
                    aria-hidden="true"
                  >
                    {opt.icon}
                  </span>
                  <span className="font-headline text-label-sm text-on-surface">
                    {isTh ? opt.labelTh : opt.labelEn}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-2 pt-1">
            <span className="font-headline text-label-sm text-on-surface">
              {isTh ? 'สีดวงตา (Eye Color)' : 'Eye Color'}
            </span>
            <div className="flex items-center gap-2.5 flex-wrap">
              {EYE_COLOR_SWATCHES.map((sw) => {
                const selected = draft.eyeColor === sw.hex;
                return (
                  <button
                    key={sw.id}
                    type="button"
                    aria-label={isTh ? sw.labelTh : sw.labelEn}
                    onClick={() => setDraft((d) => ({ ...d, eyeColor: sw.hex }))}
                    className={`w-9 h-9 rounded-full border-2 border-white shadow-sm cursor-pointer transition-transform ${
                      selected ? 'ring-4 ring-tertiary/40 scale-110' : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: sw.hex }}
                  />
                );
              })}
            </div>
          </div>
        </div>
      );
    }

    if (activeCategory === 'eyebrows') {
      return (
        <div className="grid grid-cols-2 gap-2">
          {EYEBROW_OPTIONS.map((opt) => {
            const selected = draft.eyebrowStyle === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDraft((d) => ({ ...d, eyebrowStyle: opt.id }))}
                className={`p-3 rounded-2xl border-2 flex flex-col items-center gap-1 text-center cursor-pointer ${
                  selected
                    ? 'border-tertiary bg-purple-container/75'
                    : 'border-outline-variant bg-surface-container-low/80 hover:border-sky-blue'
                }`}
              >
                <span
                  className={`material-symbols-outlined text-title-lg ${
                    selected ? 'text-tertiary' : 'text-on-surface-variant'
                  }`}
                  aria-hidden="true"
                >
                  {opt.icon}
                </span>
                <span className="font-headline text-label-sm text-on-surface">
                  {isTh ? opt.labelTh : opt.labelEn}
                </span>
              </button>
            );
          })}
        </div>
      );
    }

    if (activeCategory === 'mouth') {
      return (
        <div className="grid grid-cols-2 gap-2">
          {MOUTH_OPTIONS.map((opt) => {
            const selected = draft.mouthStyle === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDraft((d) => ({ ...d, mouthStyle: opt.id }))}
                className={`p-3 rounded-2xl border-2 flex flex-col items-center gap-1 text-center cursor-pointer ${
                  selected
                    ? 'border-tertiary bg-purple-container/75'
                    : 'border-outline-variant bg-surface-container-low/80 hover:border-sky-blue'
                }`}
              >
                <span
                  className={`material-symbols-outlined text-title-lg ${
                    selected ? 'text-tertiary' : 'text-on-surface-variant'
                  }`}
                  aria-hidden="true"
                >
                  {opt.icon}
                </span>
                <span className="font-headline text-label-sm text-on-surface">
                  {isTh ? opt.labelTh : opt.labelEn}
                </span>
              </button>
            );
          })}
        </div>
      );
    }

    if (activeCategory === 'cheeks') {
      return (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-3 gap-2">
            {CHEEK_OPTIONS.map((opt) => {
              const selected = draft.cheekStyle === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, cheekStyle: opt.id }))}
                  className={`p-2.5 rounded-2xl border-2 flex flex-col items-center gap-1 text-center cursor-pointer ${
                    selected
                      ? 'border-tertiary bg-purple-container/75'
                      : 'border-outline-variant bg-surface-container-low/80 hover:border-sky-blue'
                  }`}
                >
                  <span
                    className={`material-symbols-outlined text-title-lg ${
                      selected ? 'text-tertiary' : 'text-on-surface-variant'
                    }`}
                    aria-hidden="true"
                  >
                    {opt.icon}
                  </span>
                  <span className="font-headline text-label-sm text-on-surface">
                    {isTh ? opt.labelTh : opt.labelEn}
                  </span>
                </button>
              );
            })}
          </div>

          <label className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-surface-container-low/85 border border-outline-variant cursor-pointer">
            <div className="flex flex-col">
              <span className="font-headline text-label-lg text-on-surface">
                {isTh ? 'ขนตางอนสวย (Eyelashes)' : 'Stylized Eyelashes'}
              </span>
              <span className="font-body text-label-sm text-on-surface-variant">
                {isTh ? 'เพิ่มขนตาหางตาให้ดวงตาดูเด่นขึ้น' : 'Add soft outer eyelash accents'}
              </span>
            </div>
            <input
              type="checkbox"
              checked={draft.eyelashes}
              onChange={() => setDraft((d) => ({ ...d, eyelashes: !d.eyelashes }))}
              className="w-6 h-6 accent-tertiary rounded cursor-pointer"
            />
          </label>
        </div>
      );
    }

    if (activeCategory === 'hair') {
      return (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {HAIR_OPTIONS.map((opt) => {
              const selected = draft.hairStyle === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, hairStyle: opt.id }))}
                  className={`p-2.5 rounded-2xl border-2 flex flex-col items-center gap-1 text-center cursor-pointer ${
                    selected
                      ? 'border-tertiary bg-purple-container/75'
                      : 'border-outline-variant bg-surface-container-low/80 hover:border-sky-blue'
                  }`}
                >
                  <span
                    className={`material-symbols-outlined text-title-lg ${
                      selected ? 'text-tertiary' : 'text-on-surface-variant'
                    }`}
                    aria-hidden="true"
                  >
                    {opt.icon}
                  </span>
                  <span className="font-headline text-label-sm text-on-surface">
                    {isTh ? opt.labelTh : opt.labelEn}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="font-headline text-label-sm text-on-surface">
              {isTh ? 'สีผม (Hair Color)' : 'Hair Color'}
            </span>
            <div className="flex items-center gap-2 flex-wrap">
              {COLOR_PALETTE_SWATCHES.map((sw) => {
                const selected = draft.hairColor === sw.hex;
                return (
                  <button
                    key={sw.id}
                    type="button"
                    aria-label={isTh ? sw.labelTh : sw.labelEn}
                    onClick={() => setDraft((d) => ({ ...d, hairColor: sw.hex }))}
                    className={`w-9 h-9 rounded-full border-2 border-white shadow-sm cursor-pointer transition-transform ${
                      selected ? 'ring-4 ring-primary/40 scale-110' : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: sw.hex }}
                  />
                );
              })}
            </div>
          </div>

          <label className="flex flex-col gap-1 pt-1">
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
              onChange={(e) => setDraft((d) => ({ ...d, hairLength: Number(e.target.value) }))}
              className="w-full accent-primary cursor-pointer"
            />
          </label>
        </div>
      );
    }

    if (activeCategory === 'skin') {
      return (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {SKIN_TONE_SWATCHES.map((sw) => {
            const selected = draft.skinTone === sw.hex;
            return (
              <button
                key={sw.id}
                type="button"
                onClick={() => setDraft((d) => ({ ...d, skinTone: sw.hex }))}
                className={`p-3 rounded-2xl border-2 flex flex-col items-center gap-1.5 text-center cursor-pointer ${
                  selected
                    ? 'border-tertiary bg-purple-container/75'
                    : 'border-outline-variant bg-surface-container-low/80 hover:border-sky-blue'
                }`}
              >
                <span
                  className="w-9 h-9 rounded-full border-2 border-white shadow-sm"
                  style={{ backgroundColor: sw.hex }}
                />
                <span className="font-headline text-label-sm text-on-surface">
                  {isTh ? sw.labelTh : sw.labelEn}
                </span>
              </button>
            );
          })}
        </div>
      );
    }

    if (activeCategory === 'body') {
      return (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2">
            {BODY_OPTIONS.map((opt) => {
              const selected = draft.bodyType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, bodyType: opt.id }))}
                  className={`p-3 rounded-2xl border-2 flex flex-col items-center gap-1 text-center cursor-pointer ${
                    selected
                      ? 'border-tertiary bg-purple-container/75'
                      : 'border-outline-variant bg-surface-container-low/80 hover:border-sky-blue'
                  }`}
                >
                  <span
                    className={`material-symbols-outlined text-title-lg ${
                      selected ? 'text-tertiary' : 'text-on-surface-variant'
                    }`}
                    aria-hidden="true"
                  >
                    {opt.icon}
                  </span>
                  <span className="font-headline text-label-sm text-on-surface">
                    {isTh ? opt.labelTh : opt.labelEn}
                  </span>
                </button>
              );
            })}
          </div>

          <label className="flex flex-col gap-1 pt-1">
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
              onChange={(e) => setDraft((d) => ({ ...d, height: Number(e.target.value) }))}
              className="w-full accent-primary cursor-pointer"
            />
          </label>
        </div>
      );
    }

    if (activeCategory === 'outfits') {
      return (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {OUTFIT_OPTIONS.map((opt) => {
              const selected = draft.outfitStyle === opt.id;
              const unlocked = isUnlocked(opt.shopId);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    if (!unlocked) {
                      setShopOpen(true);
                      return;
                    }
                    setDraft((d) => ({ ...d, outfitStyle: opt.id }));
                  }}
                  className={`p-2.5 rounded-2xl border-2 flex flex-col items-center gap-1 text-center cursor-pointer ${
                    selected
                      ? 'border-tertiary bg-purple-container/75'
                      : !unlocked
                      ? 'border-outline-variant/60 bg-surface-container/60 opacity-85 hover:border-reward-yellow'
                      : 'border-outline-variant bg-surface-container-low/80 hover:border-sky-blue'
                  }`}
                >
                  <span
                    className={`material-symbols-outlined text-title-lg ${
                      selected
                        ? 'text-tertiary'
                        : !unlocked
                        ? 'text-warning'
                        : 'text-on-surface-variant'
                    }`}
                    aria-hidden="true"
                  >
                    {unlocked ? opt.icon : 'lock'}
                  </span>
                  <span className="font-headline text-label-sm text-on-surface">
                    {isTh ? opt.labelTh : opt.labelEn}
                  </span>
                  {!unlocked && (
                    <span className="font-label text-[11px] text-warning">
                      {isTh ? 'เปิดร้านค้า' : 'Coin Shop'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="font-headline text-label-sm text-on-surface">
              {isTh ? 'สีชุดผจญภัย (Outfit Color)' : 'Outfit Color'}
            </span>
            <div className="flex items-center gap-2 flex-wrap">
              {COLOR_PALETTE_SWATCHES.map((sw) => {
                const selected = draft.outfitColor === sw.hex;
                return (
                  <button
                    key={sw.id}
                    type="button"
                    aria-label={isTh ? sw.labelTh : sw.labelEn}
                    onClick={() => setDraft((d) => ({ ...d, outfitColor: sw.hex }))}
                    className={`w-9 h-9 rounded-full border-2 border-white shadow-sm cursor-pointer transition-transform ${
                      selected ? 'ring-4 ring-primary/40 scale-110' : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: sw.hex }}
                  />
                );
              })}
            </div>
          </div>
        </div>
      );
    }

    if (activeCategory === 'accessories') {
      return (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {ACCESSORY_OPTIONS.map((opt) => {
            const selected = draft.accessory === opt.id;
            const unlocked = isUnlocked(opt.shopId);
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  if (!unlocked) {
                    setShopOpen(true);
                    return;
                  }
                  const faceGear = ['glasses', 'sunglasses', 'headphones', 'beret', 'cap', 'earrings', 'crown'];
                  setFocusTarget(faceGear.includes(opt.id) ? 'face' : 'full');
                  setDraft((d) => ({ ...d, accessory: opt.id }));
                }}
                className={`p-2.5 rounded-2xl border-2 flex flex-col items-center gap-1 text-center cursor-pointer ${
                  selected
                    ? 'border-tertiary bg-purple-container/75'
                    : !unlocked
                    ? 'border-outline-variant/60 bg-surface-container/60 opacity-85 hover:border-reward-yellow'
                    : 'border-outline-variant bg-surface-container-low/80 hover:border-sky-blue'
                }`}
              >
                <span
                  className={`material-symbols-outlined text-title-lg ${
                    selected ? 'text-tertiary' : !unlocked ? 'text-warning' : 'text-on-surface-variant'
                  }`}
                  aria-hidden="true"
                >
                  {unlocked ? opt.icon : 'lock'}
                </span>
                <span className="font-headline text-label-sm text-on-surface">
                  {isTh ? opt.labelTh : opt.labelEn}
                </span>
                {!unlocked && (
                  <span className="font-label text-[11px] text-warning">
                    {isTh ? 'เปิดร้านค้า' : 'Coin Shop'}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      );
    }

    if (activeCategory === 'shoes') {
      return (
        <div className="grid grid-cols-2 gap-2">
          {SHOE_OPTIONS.map((opt) => {
            const selected = draft.shoeStyle === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDraft((d) => ({ ...d, shoeStyle: opt.id }))}
                className={`p-3 rounded-2xl border-2 flex flex-col items-center gap-1 text-center cursor-pointer ${
                  selected
                    ? 'border-tertiary bg-purple-container/75'
                    : 'border-outline-variant bg-surface-container-low/80 hover:border-sky-blue'
                }`}
              >
                <span
                  className={`material-symbols-outlined text-title-lg ${
                    selected ? 'text-tertiary' : 'text-on-surface-variant'
                  }`}
                  aria-hidden="true"
                >
                  {opt.icon}
                </span>
                <span className="font-headline text-label-sm text-on-surface">
                  {isTh ? opt.labelTh : opt.labelEn}
                </span>
              </button>
            );
          })}
        </div>
      );
    }

    return (
      <div className="grid grid-cols-2 gap-2">
        {POSE_OPTIONS.map((opt) => {
          const selected = draft.pose === opt.id;
          const unlocked = isUnlocked(opt.shopId);
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                if (!unlocked) {
                  setShopOpen(true);
                  return;
                }
                setDraft((d) => ({ ...d, pose: opt.id }));
              }}
              className={`p-3 rounded-2xl border-2 flex flex-col items-center gap-1 text-center cursor-pointer ${
                selected
                  ? 'border-tertiary bg-purple-container/75'
                  : !unlocked
                  ? 'border-outline-variant/60 bg-surface-container/60 opacity-85 hover:border-reward-yellow'
                  : 'border-outline-variant bg-surface-container-low/80 hover:border-sky-blue'
              }`}
            >
              <span
                className={`material-symbols-outlined text-title-lg ${
                  selected ? 'text-tertiary' : !unlocked ? 'text-warning' : 'text-on-surface-variant'
                }`}
                aria-hidden="true"
              >
                {unlocked ? opt.icon : 'lock'}
              </span>
              <span className="font-headline text-label-sm text-on-surface">
                {isTh ? opt.labelTh : opt.labelEn}
              </span>
              {!unlocked && (
                <span className="font-label text-[11px] text-warning">
                  {isTh ? 'เปิดร้านค้า' : 'Coin Shop'}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <main className="studio-mesh-bg h-[100dvh] w-full flex flex-col overflow-hidden">
      {/* Top Studio Glass Header */}
      <header className="shrink-0 w-full max-w-[1440px] mx-auto px-3 md:px-gutter-xl pt-2.5 pb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => navigate('create-profile')}
            aria-label={isTh ? 'ย้อนกลับ' : 'Back'}
            className="w-10 h-10 md:w-auto md:min-h-[42px] md:px-4 rounded-full glass-panel flex items-center justify-center gap-1.5 text-on-surface hover:brightness-95 cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              arrow_back
            </span>
            <span className="hidden md:inline font-headline text-label-sm">
              {isTh ? 'บัญชี' : 'Account'}
            </span>
          </button>
          <div className="min-w-0">
            <h1 className="font-headline text-title-md md:text-headline-md text-on-surface truncate">
              {copy.studioTitle}
            </h1>
            <p className="font-label text-[11px] md:text-label-sm text-on-surface-variant truncate">
              {activeProfile.nickname} · {activeProfile.characterName} ({draft.pronouns.toUpperCase()})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 md:gap-2 shrink-0">
          <QuickAccessibilityControl compact />
          <button
            type="button"
            onClick={handleRandomize}
            aria-label={copy.randomize}
            className="min-h-10 px-3 rounded-full glass-panel inline-flex items-center gap-1.5 text-tertiary font-headline text-label-sm hover:brightness-95 cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              casino
            </span>
            <span className="hidden sm:inline">{isTh ? 'สุ่มลุค' : 'Random'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShopOpen(true)}
            className="min-h-10 px-3 rounded-full bg-reward-container border border-reward-yellow inline-flex items-center gap-1.5 text-on-surface font-accent text-label-sm shadow-sm hover:brightness-95 cursor-pointer tabular-nums"
          >
            <span className="material-symbols-outlined text-title-md text-warning" aria-hidden="true">
              storefront
            </span>
            <span>{activeProfile.coins}c</span>
          </button>
        </div>
      </header>

      {/* Main Studio Area: Pinned Live 3D Stage + Scrollable Customization Deck */}
      <section className="flex-1 min-h-0 w-full max-w-[1440px] mx-auto px-3 md:px-gutter-xl pb-2 md:pb-gutter-md flex flex-col lg:grid lg:grid-cols-12 gap-2.5 md:gap-gutter-md overflow-hidden">
        {/* Desktop Left Category Sidebar */}
        <nav
          aria-label="หมวดหมู่ปรับแต่งตัวละคร"
          className="hidden lg:flex lg:col-span-2 rounded-3xl glass-panel p-2 flex-col gap-1 overflow-y-auto"
        >
          {CATEGORIES.map((cat) => {
            const isSelected = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleSelectCategory(cat.id)}
                className={`flex items-center gap-2.5 min-h-11 px-3 py-2 rounded-2xl font-headline text-label-sm text-left transition-colors cursor-pointer shrink-0 ${
                  isSelected
                    ? 'bg-tertiary text-on-tertiary shadow-sm'
                    : 'text-on-surface hover:bg-surface-container-low/80'
                }`}
              >
                <span
                  className={`material-symbols-outlined text-title-md ${
                    isSelected ? 'text-on-tertiary' : 'text-primary'
                  }`}
                  aria-hidden="true"
                >
                  {cat.icon}
                </span>
                <span className="truncate">{isTh ? cat.labelTh : cat.labelEn}</span>
              </button>
            );
          })}
        </nav>

        {/* Pinned Live 3D Character Viewport (Top 36dvh on Mobile, Full Height Center 5 cols on Desktop) */}
        <div className="shrink-0 h-[36dvh] min-h-[215px] lg:h-full lg:col-span-5 rounded-3xl glass-panel p-2.5 md:p-gutter-md flex flex-col justify-between relative overflow-hidden">
          <div className="w-full flex items-center justify-between gap-2 z-10">
            <div className="inline-flex items-center gap-1 p-1 rounded-full glass-card-soft">
              <button
                type="button"
                onClick={() => setFocusTarget('face')}
                className={`min-h-[34px] px-3 rounded-full font-headline text-label-sm cursor-pointer whitespace-nowrap ${
                  focusTarget === 'face' ? 'bg-tertiary text-on-tertiary shadow-sm' : 'text-on-surface'
                }`}
              >
                {isTh ? 'ซูมใบหน้า' : 'Face Zoom'}
              </button>
              <button
                type="button"
                onClick={() => setFocusTarget('full')}
                className={`min-h-[34px] px-3 rounded-full font-headline text-label-sm cursor-pointer whitespace-nowrap ${
                  focusTarget === 'full' ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface'
                }`}
              >
                {isTh ? 'เต็มตัว' : 'Full Body'}
              </button>
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-full glass-card-soft">
              <button
                type="button"
                onClick={() => {
                  setFocusTarget('full');
                  setZoomPct((z) => Math.max(80, z - 10));
                }}
                aria-label="ซูมออก"
                className="w-8 h-8 rounded-full hover:bg-surface-container-low flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  zoom_out
                </span>
              </button>
              <span className="font-accent text-label-sm px-1.5 tabular-nums">
                {focusTarget === 'face' ? (isTh ? 'หน้า' : 'Face') : `${zoomPct}%`}
              </span>
              <button
                type="button"
                onClick={() => {
                  setFocusTarget('full');
                  setZoomPct((z) => Math.min(130, z + 10));
                }}
                aria-label="ซูมเข้า"
                className="w-8 h-8 rounded-full hover:bg-surface-container-low flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  zoom_in
                </span>
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 flex items-center justify-center">
            <CharacterStudioCanvas
              appearance={draft}
              turntableAngleDeg={angleDeg}
              zoomPercent={zoomPct}
              focusTarget={focusTarget}
              reducedMotion={activeProfile.accessibility.reducedMotion}
              className="h-full min-h-[150px]"
            />
          </div>

          <div className="flex items-center justify-between gap-2 z-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full glass-card-soft">
              <button
                type="button"
                onClick={() => setAngleDeg((p) => p - 45)}
                aria-label="หมุนซ้าย"
                className="w-7 h-7 rounded-full hover:bg-surface-container-low flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md text-primary" aria-hidden="true">
                  rotate_left
                </span>
              </button>
              <span className="font-accent text-label-sm text-on-surface tabular-nums">
                {displayAngle}°
              </span>
              <button
                type="button"
                onClick={() => setAngleDeg((p) => p + 45)}
                aria-label="หมุนขวา"
                className="w-7 h-7 rounded-full hover:bg-surface-container-low flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md text-primary" aria-hidden="true">
                  rotate_right
                </span>
              </button>
            </div>

            <div className="hidden sm:flex items-center gap-1.5 overflow-x-auto">
              {POSE_OPTIONS.filter((p) => isUnlocked(p.shopId)).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, pose: p.id }))}
                  className={`px-2.5 py-1 rounded-full font-label text-label-sm border cursor-pointer whitespace-nowrap ${
                    draft.pose === p.id
                      ? 'bg-primary text-on-primary border-primary'
                      : 'glass-card-soft text-on-surface hover:bg-surface-container-low'
                  }`}
                >
                  {isTh ? p.labelTh.split(' ')[0] : p.labelEn}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right / Bottom Scrollable Glass Customization Panel */}
        <aside className="flex-1 min-h-0 lg:col-span-5 rounded-3xl glass-panel p-3 md:p-gutter-md flex flex-col gap-2.5 overflow-hidden">
          {/* Mobile Horizontal Category Strip (Always pinned at top of drawer) */}
          <div className="flex lg:hidden items-center gap-1.5 overflow-x-auto pb-1 shrink-0">
            {CATEGORIES.map((cat) => {
              const isSelected = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleSelectCategory(cat.id)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-full font-headline text-label-sm shrink-0 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? 'bg-tertiary text-on-tertiary shadow-sm'
                      : 'bg-surface-container-low/85 text-on-surface border border-outline-variant/60'
                  }`}
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    {cat.icon}
                  </span>
                  <span>{isTh ? cat.shortTh : cat.labelEn}</span>
                </button>
              );
            })}
          </div>

          <div className="hidden md:flex items-center justify-between border-b border-outline-variant/60 pb-2 shrink-0">
            <h2 className="font-title text-title-md md:text-title-lg text-on-surface">
              {isTh ? activeCatObj.panelTitleTh : activeCatObj.panelTitleEn}
            </h2>
          </div>

          {/* Scrollable Option Grid */}
          <div className="flex-1 min-h-0 overflow-y-auto pr-1">{renderCategoryContent()}</div>

          {/* Bottom Confirm & Tools Bar (Inside Drawer for both Mobile & Desktop) */}
          <div className="shrink-0 pt-2 border-t border-outline-variant/60 flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              aria-label={copy.reset}
              className="w-11 h-11 rounded-full glass-card-soft text-primary flex items-center justify-center hover:bg-surface-container-low cursor-pointer shrink-0"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                restart_alt
              </span>
            </button>
            <button
              type="button"
              onClick={handleSavePreset}
              aria-label={copy.savePreset}
              className="hidden sm:inline-flex items-center justify-center w-11 h-11 rounded-full glass-card-soft text-secondary hover:bg-surface-container-low cursor-pointer shrink-0"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                bookmark_add
              </span>
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="flex-1 min-h-12 px-5 py-2.5 rounded-full bg-secondary text-on-secondary border-b-4 border-on-secondary-container/30 shadow-lg hover:brightness-110 active:translate-y-0.5 inline-flex items-center justify-center gap-2 font-headline text-label-lg cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                check_circle
              </span>
              <span className="truncate">
                {isTh ? 'ยืนยัน & เข้าสู่ Lingua Town' : 'Save & Enter Lingua Town'}
              </span>
            </button>
          </div>
        </aside>
      </section>

      <ShopModal isOpen={shopOpen} onClose={() => setShopOpen(false)} />
    </main>
  );
}
