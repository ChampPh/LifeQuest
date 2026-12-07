import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackpackModal } from '../components/BackpackModal';
import { LinguaTownCanvas, type PlayerWorldState, type WorldControlsApi } from '../components/LinguaTownCanvas';
import { QuestModal } from '../components/QuestModal';
import { SafeImage } from '../components/SafeImage';
import { useGame } from '../context/GameContext';
import { LINGUA_QUESTS } from '../data/curriculum';
import { UI_COPY } from '../data/translations';
import type { NpcId, QuestDefinition } from '../types/game';

export function LinguaTownHudScreen() {
  const { activeProfile, navigate, uiLanguage } = useGame();
  const copy = UI_COPY[uiLanguage];
  const isTh = uiLanguage === 'th';

  const controlsApiRef = useRef<WorldControlsApi | null>(null);
  const [worldState, setWorldState] = useState<PlayerWorldState>({
    x: 0,
    z: 3.6,
    zoneName: 'Welcome Plaza',
    nearestNpc: null,
    statusAction: 'idle',
  });
  const [customStatusMsg, setCustomStatusMsg] = useState<string | null>(null);
  const [activeQuest, setActiveQuest] = useState<QuestDefinition | null>(null);
  const [backpackOpen, setBackpackOpen] = useState(false);
  const [sprinting, setSprinting] = useState(false);

  // Mobile Virtual Joystick tracking
  const joystickRef = useRef<HTMLDivElement>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const draggingRef = useRef(false);

  // Find current primary quest (first incomplete or chapter 1)
  const primaryQuest =
    LINGUA_QUESTS.find((q) => !activeProfile.completedQuests.includes(q.id)) || LINGUA_QUESTS[0];

  const promptNpcId: NpcId = worldState.nearestNpc || primaryQuest.npcId;
  const promptQuest =
    LINGUA_QUESTS.find((q) => q.npcId === promptNpcId) || LINGUA_QUESTS[0];

  const handleOpenNpc = useCallback((npcId: NpcId) => {
    const found = LINGUA_QUESTS.find((q) => q.npcId === npcId) || LINGUA_QUESTS[0];
    setActiveQuest(found);
  }, []);

  // ESC shortcut to pause/exit or close modals
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeQuest) setActiveQuest(null);
        else if (backpackOpen) setBackpackOpen(false);
        else navigate('welcome');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeQuest, backpackOpen, navigate]);

  const handleWorldUpdate = useCallback((next: PlayerWorldState) => {
    setWorldState(next);
  }, []);

  const updateJoystickFromPointer = (clientX: number, clientY: number) => {
    const el = joystickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.34;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobOffset({ x: dx, y: dy });
    controlsApiRef.current?.setVirtualInput(dx / maxR, dy / maxR);
  };

  const releaseJoystick = () => {
    draggingRef.current = false;
    setKnobOffset({ x: 0, y: 0 });
    controlsApiRef.current?.setVirtualInput(0, 0);
  };

  const expPct = Math.min(
    100,
    Math.round((activeProfile.exp / Math.max(1, activeProfile.expToNext)) * 100)
  );

  // Convert world coordinates [-16..16] into mini-map percentages [10%..90%]
  const mapLeftPct = Math.min(88, Math.max(10, ((worldState.x + 16) / 32) * 100));
  const mapTopPct = Math.min(84, Math.max(14, ((worldState.z + 16) / 32) * 100));

  const statusText =
    customStatusMsg ||
    (worldState.statusAction === 'jump'
      ? isTh
        ? 'กระโดด! (Space)'
        : 'Jumping! (Space)'
      : worldState.statusAction === 'run'
      ? isTh
        ? `กำลังวิ่งสำรวจ ${worldState.zoneName} (Shift)`
        : `Running in ${worldState.zoneName} (Shift)`
      : worldState.statusAction === 'walk'
      ? isTh
        ? `กำลังเดินสำรวจ ${worldState.zoneName} (WASD)`
        : `Walking in ${worldState.zoneName} (WASD)`
      : isTh
      ? `กำลังยืนอยู่กลาง ${worldState.zoneName} • ลองกดปุ่มควบคุมด้านล่างได้!`
      : `Standing in ${worldState.zoneName} • Use WASD or controls below!`);

  const triggerBriefWalk = () => {
    setCustomStatusMsg(isTh ? 'เดินสำรวจเมือง (WASD)' : 'Explore Town (WASD)');
    controlsApiRef.current?.setVirtualInput(0, -1);
    window.setTimeout(() => {
      controlsApiRef.current?.setVirtualInput(0, 0);
      setCustomStatusMsg(null);
    }, 550);
  };

  return (
    <main className="relative min-h-screen w-full overflow-hidden flex flex-col justify-between p-gutter-md md:p-gutter-lg select-none">
      {/* Real Playable 3D Lingua Town World */}
      <LinguaTownCanvas
        appearance={activeProfile.appearance}
        reducedMotion={activeProfile.accessibility.reducedMotion}
        onWorldUpdate={handleWorldUpdate}
        onInteractNpc={handleOpenNpc}
        controlsApiRef={controlsApiRef}
      />

      {/* Top HUD Row: Player Status + Active Quest | Mini-Map + Global Shortcuts */}
      <header className="relative z-10 max-w-[1380px] w-full mx-auto flex flex-col md:flex-row md:items-start justify-between gap-2 md:gap-gutter-md pointer-events-none">
        {/* Left HUD Stack: Player Card + Personal Quest Tracker */}
        <div className="flex flex-col gap-2 md:gap-gutter-sm w-full md:max-w-sm pointer-events-auto">
          {/* Mobile Compact Player Pill + Pause */}
          <div className="flex md:hidden items-center justify-between gap-2">
            <div className="flex-1 rounded-full bg-surface-container-low border border-outline-variant shadow-md p-1.5 pr-3 flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => navigate('character-creator')}
                aria-label="ปรับแต่งตัวละคร"
                className="shrink-0 cursor-pointer"
              >
                <SafeImage
                  src={activeProfile.avatarUrl}
                  alt={activeProfile.nickname}
                  className="w-10 h-10 rounded-full object-cover border-2 border-sky-blue"
                  fallbackIcon="person"
                />
              </button>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-title text-label-sm text-on-surface truncate">
                    {activeProfile.characterName} • Lv.{activeProfile.level}
                  </span>
                  <span className="font-accent text-label-sm text-warning tabular-nums shrink-0">
                    {activeProfile.coins}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-surface-container overflow-hidden mt-0.5">
                  <div
                    className="h-full rounded-full bg-secondary-mint transition-all duration-300"
                    style={{ width: `${Math.max(8, expPct)}%` }}
                  />
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('welcome')}
              aria-label="พักเกม"
              className="w-11 h-11 rounded-full bg-surface-container-low border border-outline-variant shadow-md inline-flex items-center justify-center shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                pause
              </span>
            </button>
          </div>

          {/* Desktop Player Portrait, Level, EXP, Coins */}
          <div className="hidden md:flex rounded-2xl bg-surface-container-low border-2 border-outline-variant shadow-lg p-3 items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('character-creator')}
              aria-label="ปรับแต่งตัวละคร"
              className="relative shrink-0 cursor-pointer"
            >
              <SafeImage
                src={activeProfile.avatarUrl}
                alt={`รูปโปรไฟล์ ${activeProfile.nickname}`}
                className="w-14 h-14 rounded-full object-cover border-2 border-sky-blue"
                fallbackIcon="person"
              />
              <span className="absolute -bottom-1 -right-1 px-2 py-0.5 rounded-full bg-primary text-on-primary font-accent text-label-sm border border-surface-container-low tabular-nums">
                Lv.{activeProfile.level}
              </span>
            </button>

            <div className="flex-1 min-w-0 flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-title text-title-md text-on-surface truncate">
                  {activeProfile.characterName}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-reward-container text-on-surface font-accent text-label-sm tabular-nums shrink-0">
                  <span className="material-symbols-outlined text-title-md text-warning" aria-hidden="true">
                    monetization_on
                  </span>
                  <span>{activeProfile.coins}</span>
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-surface-container overflow-hidden border border-outline-variant">
                <div
                  className="h-full rounded-full bg-secondary-mint transition-all duration-300"
                  style={{ width: `${Math.max(8, expPct)}%` }}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="font-accent text-label-sm text-primary tabular-nums">
                  {activeProfile.exp} / {activeProfile.expToNext} EXP
                </span>
                <span className="font-label text-label-sm text-secondary">{copy.hudRelaxedNote}</span>
              </div>
            </div>
          </div>

          {/* Personal Quest Tracker (Responsive) */}
          <aside
            aria-label="ภารกิจประจำตัว"
            className="rounded-xl md:rounded-2xl bg-surface-container-low border md:border-2 border-story-purple/40 shadow-md md:shadow-lg px-3 py-2 md:p-3.5 flex md:flex-col items-center md:items-stretch justify-between gap-2"
          >
            <div className="flex items-center justify-between gap-2 min-w-0">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-container text-on-tertiary-container font-headline text-label-sm">
                <span className="material-symbols-outlined text-title-md text-tertiary" aria-hidden="true">
                  auto_stories
                </span>
                <span className="hidden md:inline">
                  {isTh ? `ภารกิจประจำตัว • บทที่ ${primaryQuest.chapter}` : `Quest • Chapter ${primaryQuest.chapter}`}
                </span>
              </span>
              <span className="hidden md:inline font-accent text-label-sm text-primary tabular-nums">
                +{primaryQuest.rewardExp} EXP
              </span>
              <div className="md:hidden min-w-0">
                <span className="font-headline text-label-sm text-on-surface block truncate">
                  {isTh ? primaryQuest.titleTh : primaryQuest.titleEn}
                </span>
                <span className="font-body text-label-sm text-on-surface-variant block truncate">
                  {isTh ? primaryQuest.objectiveTh : primaryQuest.objectiveEn}
                </span>
              </div>
            </div>

            <span className="md:hidden font-accent text-label-sm px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container shrink-0">
              +{primaryQuest.rewardExp} EXP
            </span>

            <h2 className="hidden md:block font-title text-title-md text-on-surface">
              {isTh ? primaryQuest.titleTh : primaryQuest.titleEn}
            </h2>
            <div className="hidden md:flex items-center gap-2 text-on-surface-variant">
              <span className="material-symbols-outlined text-title-md text-secondary" aria-hidden="true">
                radio_button_checked
              </span>
              <span className="font-body text-body-md text-on-surface">
                {isTh ? primaryQuest.objectiveTh : primaryQuest.objectiveEn}
              </span>
            </div>
          </aside>
        </div>

        {/* Right HUD Stack (Desktop): Mini-Map + Menu Shortcuts */}
        <div className="hidden md:flex items-start gap-gutter-sm pointer-events-auto">
          {/* Stylized Lingua Town Mini-Map */}
          <div className="w-56 rounded-2xl bg-surface-container-low border-2 border-outline-variant shadow-lg p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-headline text-label-sm text-on-surface">
                {copy.townMapTitle}
              </span>
              <span className="font-label text-label-sm text-primary truncate">
                {worldState.zoneName}
              </span>
            </div>
            <div className="relative h-24 rounded-xl bg-sky-container border border-outline-variant overflow-hidden p-2">
              <button
                type="button"
                onClick={() => controlsApiRef.current?.teleportTo(-6.2, -4.0)}
                className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-surface-container-low text-label-sm font-label text-on-surface shadow-sm hover:bg-primary-container cursor-pointer"
              >
                Academy !
              </button>
              <button
                type="button"
                onClick={() => controlsApiRef.current?.teleportTo(6.6, -3.5)}
                className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-surface-container-low text-label-sm font-label text-on-surface shadow-sm hover:bg-primary-container cursor-pointer"
              >
                Café
              </button>
              <button
                type="button"
                onClick={() => controlsApiRef.current?.teleportTo(5.8, 5.2)}
                className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-mint-container text-on-secondary-container text-label-sm font-label shadow-sm hover:brightness-95 cursor-pointer"
              >
                Park
              </button>
              {/* Live Player Position Dot */}
              <span
                className="absolute w-3.5 h-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary ring-4 ring-reward-yellow transition-all duration-150"
                style={{ left: `${mapLeftPct}%`, top: `${mapTopPct}%` }}
                title="ตำแหน่งของคุณ"
              />
            </div>
          </div>

          {/* Global Controls: Profile, Pause */}
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => navigate('profiles')}
              aria-label="สลับโปรไฟล์"
              className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-surface-container-low text-on-surface border border-outline-variant shadow-md hover:bg-surface-container-high cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-lg text-primary" aria-hidden="true">
                group
              </span>
            </button>
            <button
              type="button"
              onClick={() => navigate('welcome')}
              aria-label="พักเกม (ESC)"
              className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-surface-container-low text-on-surface border border-outline-variant shadow-md hover:bg-surface-container-high cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                pause
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Center Floating NPC Interaction Prompt + Live Movement Feedback */}
      <section className="relative z-10 max-w-[1200px] w-full mx-auto flex flex-col items-center justify-center gap-3 md:gap-gutter-md my-auto pointer-events-none">
        {/* Movement / Jump Status Badge */}
        <div className="hidden md:inline-flex pointer-events-auto items-center gap-2 px-4 py-1.5 rounded-full bg-dark-navy/90 text-surface shadow-md">
          <span className="material-symbols-outlined text-title-md text-reward-yellow" aria-hidden="true">
            directions_walk
          </span>
          <span className="font-label text-label-sm">{statusText}</span>
        </div>

        {/* Floating NPC Interaction Prompt */}
        <div className="pointer-events-auto flex flex-col items-center gap-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-reward-yellow text-dark-navy font-accent text-label-sm shadow-md">
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              priority_high
            </span>
            <span>
              {promptQuest.npcName} ({isTh ? promptQuest.npcRoleTh : promptQuest.npcRoleEn})
            </span>
          </div>

          <button
            type="button"
            onClick={() => handleOpenNpc(promptNpcId)}
            className="inline-flex items-center gap-2.5 min-h-12 px-5 py-2.5 rounded-full bg-surface-container-low text-on-surface border-2 border-primary shadow-xl hover:bg-primary-container focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-blue/50 cursor-pointer"
          >
            <span className="hidden md:inline px-2.5 py-0.5 rounded-md bg-primary text-on-primary font-accent text-label-lg">
              E
            </span>
            <span className="md:hidden material-symbols-outlined text-title-lg text-primary" aria-hidden="true">
              chat
            </span>
            <span className="font-headline text-label-lg">
              {isTh
                ? `พูดคุยกับ ${promptQuest.npcName} (เริ่มภารกิจ!)`
                : `Talk to ${promptQuest.npcName} (Start Quest!)`}
            </span>
          </button>
        </div>
      </section>

      {/* Bottom HUD Row: Desktop Controls & Dock | Mobile Virtual Joystick & Action Buttons */}
      <footer className="relative z-10 max-w-[1380px] w-full mx-auto">
        {/* Desktop Footer */}
        <div className="hidden md:flex flex-wrap items-end justify-between gap-gutter-md">
          {/* Keyboard & Movement Simulation Strip */}
          <div className="rounded-2xl bg-surface-container-low border border-outline-variant shadow-lg px-4 py-3 flex items-center gap-3">
            <button
              type="button"
              onClick={triggerBriefWalk}
              className="inline-flex items-center gap-1.5 min-h-10 px-3 py-1.5 rounded-lg bg-surface-container hover:bg-primary-container font-label text-label-sm text-on-surface cursor-pointer"
            >
              <span className="px-2 py-0.5 rounded bg-dark-navy text-surface font-accent">WASD</span>
              <span>{isTh ? 'เดิน' : 'Walk'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const next = !sprinting;
                setSprinting(next);
                controlsApiRef.current?.setSprint(next);
                setCustomStatusMsg(
                  next
                    ? isTh
                      ? 'โหมดวิ่งเร็วเปิดอยู่! (Shift)'
                      : 'Sprint active! (Shift)'
                    : null
                );
              }}
              className={`inline-flex items-center gap-1.5 min-h-10 px-3 py-1.5 rounded-lg font-label text-label-sm cursor-pointer ${
                sprinting
                  ? 'bg-primary-container text-on-primary-container'
                  : 'bg-surface-container hover:bg-primary-container text-on-surface'
              }`}
            >
              <span className="px-2 py-0.5 rounded bg-dark-navy text-surface font-accent">Shift</span>
              <span>{isTh ? 'วิ่ง' : 'Run'}</span>
            </button>
            <button
              type="button"
              onClick={() => controlsApiRef.current?.triggerJump()}
              className="inline-flex items-center gap-1.5 min-h-10 px-3 py-1.5 rounded-lg bg-surface-container hover:bg-primary-container font-label text-label-sm text-on-surface cursor-pointer"
            >
              <span className="px-2 py-0.5 rounded bg-dark-navy text-surface font-accent">Space</span>
              <span>{isTh ? 'กระโดด' : 'Jump'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleOpenNpc(promptNpcId)}
              className="inline-flex items-center gap-1.5 min-h-10 px-3 py-1.5 rounded-lg bg-primary-container text-on-primary-container font-label text-label-sm cursor-pointer"
            >
              <span className="px-2 py-0.5 rounded bg-primary text-on-primary font-accent">E</span>
              <span>{isTh ? 'คุยกับ NPC' : 'Talk'}</span>
            </button>
          </div>

          {/* Quick Feature Dock: Wardrobe, Backpack, Learning Hub */}
          <nav aria-label="เมนูลัดในเกม" className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => navigate('character-creator')}
              className="inline-flex items-center gap-2 min-h-12 px-4 py-2.5 rounded-full bg-surface-container-low text-on-surface border-2 border-outline-variant shadow-md hover:bg-surface-container-high cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-lg text-tertiary" aria-hidden="true">
                checkroom
              </span>
              <span className="font-headline text-label-lg">{copy.wardrobe}</span>
            </button>

            <button
              type="button"
              onClick={() => setBackpackOpen(true)}
              className="inline-flex items-center gap-2 min-h-12 px-4 py-2.5 rounded-full bg-surface-container-low text-on-surface border-2 border-outline-variant shadow-md hover:bg-surface-container-high cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-lg text-warning" aria-hidden="true">
                backpack
              </span>
              <span className="font-headline text-label-lg">{copy.backpack}</span>
            </button>

            <button
              type="button"
              onClick={() => handleOpenNpc(promptNpcId)}
              className="inline-flex items-center gap-2 min-h-12 px-5 py-2.5 rounded-full bg-secondary text-on-secondary border-b-4 border-on-secondary-container/30 shadow-lg hover:brightness-110 cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                school
              </span>
              <span className="font-headline text-label-lg">{copy.learningHub}</span>
            </button>
          </nav>
        </div>

        {/* Mobile Touch Controls: Virtual Joystick + Action Buttons */}
        <div className="flex md:hidden items-end justify-between gap-2 pb-1">
          {/* Interactive Virtual Joystick */}
          <div
            ref={joystickRef}
            aria-label="จอยสติ๊กเดิน"
            onPointerDown={(e) => {
              draggingRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              updateJoystickFromPointer(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (draggingRef.current) {
                updateJoystickFromPointer(e.clientX, e.clientY);
              }
            }}
            onPointerUp={releaseJoystick}
            onPointerCancel={releaseJoystick}
            className="w-28 h-28 rounded-full bg-surface-container-low/90 border-2 border-outline-variant shadow-lg flex items-center justify-center relative touch-none"
          >
            <span className="material-symbols-outlined text-title-md text-on-surface-variant absolute top-1.5 pointer-events-none" aria-hidden="true">
              keyboard_arrow_up
            </span>
            <span className="material-symbols-outlined text-title-md text-on-surface-variant absolute bottom-1.5 pointer-events-none" aria-hidden="true">
              keyboard_arrow_down
            </span>
            <span className="material-symbols-outlined text-title-md text-on-surface-variant absolute left-1.5 pointer-events-none" aria-hidden="true">
              keyboard_arrow_left
            </span>
            <span className="material-symbols-outlined text-title-md text-on-surface-variant absolute right-1.5 pointer-events-none" aria-hidden="true">
              keyboard_arrow_right
            </span>
            <div
              className="w-12 h-12 rounded-full bg-primary text-on-primary shadow-md flex items-center justify-center pointer-events-none transition-transform duration-75"
              style={{ transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)` }}
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                open_with
              </span>
            </div>
          </div>

          {/* Quick Dock + Run / Jump Buttons */}
          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('character-creator')}
                aria-label="ตู้เสื้อผ้า"
                className="w-11 h-11 rounded-full bg-surface-container-low border border-outline-variant shadow-md inline-flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-lg text-tertiary" aria-hidden="true">
                  checkroom
                </span>
              </button>
              <button
                type="button"
                onClick={() => setBackpackOpen(true)}
                aria-label="กระเป๋า"
                className="w-11 h-11 rounded-full bg-surface-container-low border border-outline-variant shadow-md inline-flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-lg text-warning" aria-hidden="true">
                  backpack
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleOpenNpc(promptNpcId)}
                className="min-h-11 px-4 rounded-full bg-secondary text-on-secondary shadow-md inline-flex items-center gap-1.5 font-headline text-label-sm cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  school
                </span>
                <span>{isTh ? 'เรียน' : 'Learn'}</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = !sprinting;
                  setSprinting(next);
                  controlsApiRef.current?.setSprint(next);
                }}
                className={`w-14 h-14 rounded-full border-2 shadow-lg flex flex-col items-center justify-center cursor-pointer ${
                  sprinting
                    ? 'bg-primary-container border-primary text-primary'
                    : 'bg-surface-container-low text-on-surface border-outline-variant'
                }`}
              >
                <span className="material-symbols-outlined text-title-lg text-primary" aria-hidden="true">
                  directions_run
                </span>
                <span className="font-label text-label-sm">{isTh ? 'วิ่ง' : 'Run'}</span>
              </button>
              <button
                type="button"
                onClick={() => controlsApiRef.current?.triggerJump()}
                className="w-16 h-16 rounded-full bg-primary text-on-primary border-b-4 border-on-primary-container/30 shadow-xl flex flex-col items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                  arrow_upward
                </span>
                <span className="font-headline text-label-sm">{isTh ? 'กระโดด' : 'Jump'}</span>
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* Interactive Quest / English Lesson Modal */}
      <QuestModal
        key={activeQuest?.id || 'closed'}
        quest={activeQuest}
        onClose={() => setActiveQuest(null)}
      />

      {/* Explorer Backpack & Fast Travel Modal */}
      <BackpackModal
        isOpen={backpackOpen}
        onClose={() => setBackpackOpen(false)}
        onFastTravel={(x, z, label) => {
          controlsApiRef.current?.teleportTo(x, z);
          setCustomStatusMsg(
            isTh ? `เดินทางมาถึง ${label} แล้ว!` : `Arrived at ${label}!`
          );
          window.setTimeout(() => setCustomStatusMsg(null), 2200);
        }}
      />
    </main>
  );
}
