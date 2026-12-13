import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityModal } from '../components/AccessibilityModal';
import { BackpackModal, type BackpackTab } from '../components/BackpackModal';
import { FullMapModal } from '../components/FullMapModal';
import {
  LinguaTownCanvas,
  type PlayerWorldState,
  type WorldControlsApi,
} from '../components/LinguaTownCanvas';
import { PropInspectCard } from '../components/PropInspectCard';
import { QuickAccessibilityControl } from '../components/QuickAccessibilityControl';
import { QuestModal } from '../components/QuestModal';
import { RocketWordBlasterModal } from '../components/RocketWordBlasterModal';
import { SafeImage } from '../components/SafeImage';
import { ShopModal } from '../components/ShopModal';
import { StudyHistoryModal, type StudyHistoryTab } from '../components/StudyHistoryModal';
import { VoiceRocketModal } from '../components/VoiceRocketModal';
import { ZombieDefenseModal } from '../components/ZombieDefenseModal';
import { useGame } from '../context/GameContext';
import { LINGUA_QUESTS, TOWN_ZONES, WORLD_PROPS } from '../data/curriculum';
import { UI_COPY } from '../data/translations';
import {
  HARBOR_BAY_START_X,
  RING_ROAD_CENTER_R,
  SPACE_LAUNCH_PAD_POS,
  VOICE_LAUNCH_PAD_POS,
  WORLD_MAP_SIZE,
  ZOMBIE_GATE_POS,
  worldToMapPct,
} from '../data/worldConfig';
import type {
  GraphicsQualityId,
  NpcId,
  QuestDefinition,
  TimeOfDayId,
  UiScaleId,
  WeatherModeId,
  WorldPropDefinition,
} from '../types/game';
import { isSrsDue } from '../utils/srsEngine';

const SPACE_PAD_MAP = worldToMapPct(SPACE_LAUNCH_PAD_POS.x, SPACE_LAUNCH_PAD_POS.z);
const VOICE_PAD_MAP = worldToMapPct(VOICE_LAUNCH_PAD_POS.x, VOICE_LAUNCH_PAD_POS.z);
const ZOMBIE_GATE_MAP = worldToMapPct(ZOMBIE_GATE_POS.x, ZOMBIE_GATE_POS.z);
const HARBOR_COAST_MAP = worldToMapPct(HARBOR_BAY_START_X, 0);
const RING_RADIUS_PCT = Number(((RING_ROAD_CENTER_R / WORLD_MAP_SIZE) * 100).toFixed(1));

export function LinguaTownHudScreen() {
  const {
    activeProfile,
    navigate,
    uiLanguage,
    discoverWorldProp,
    updateWorldAtmosphere,
    updateActiveAccessibility,
    updateUiScale,
    updateGraphicsQuality,
    setEditingProfileId,
    cloudUser,
    cloudSyncStatus,
    showToast,
  } = useGame();
  const copy = UI_COPY[uiLanguage];
  const isTh = uiLanguage === 'th';

  const controlsApiRef = useRef<WorldControlsApi | null>(null);
  const [worldState, setWorldState] = useState<PlayerWorldState>({
    x: 0,
    z: 4.2,
    yaw: 0,
    zoneName: 'Welcome Plaza',
    zoneNameTh: 'จัตุรัสกลางเมือง',
    nearestNpc: null,
    nearestProp: null,
    nearLaunchPad: false,
    nearVoicePad: false,
    nearZombieGate: false,
    statusAction: 'idle',
    effectiveDayPhase: 'morning',
    activeQualityTier: 'high',
    currentFps: 60,
  });
  const [customStatusMsg, setCustomStatusMsg] = useState<string | null>(null);
  const [activeQuest, setActiveQuest] = useState<QuestDefinition | null>(null);
  const [inspectedProp, setInspectedProp] = useState<{
    prop: WorldPropDefinition;
    wasNew: boolean;
  } | null>(null);
  const [backpackOpen, setBackpackOpen] = useState(false);
  const [backpackTab, setBackpackTab] = useState<BackpackTab>('atlas');
  const [fullMapOpen, setFullMapOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [rocketOpen, setRocketOpen] = useState(false);
  const [voiceRocketOpen, setVoiceRocketOpen] = useState(false);
  const [zombieOpen, setZombieOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyTab, setHistoryTab] = useState<StudyHistoryTab>('overview');
  const [pauseOpen, setPauseOpen] = useState(false);
  const [settingsMode, setSettingsMode] = useState<'accessibility' | 'settings' | null>(null);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const [sprinting, setSprinting] = useState(false);
  const [autoSprinting, setAutoSprinting] = useState(false);

  // Silky Analog Virtual Joystick tracking
  const joystickRef = useRef<HTMLDivElement>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const draggingRef = useRef(false);
  const joyPointerIdRef = useRef<number | null>(null);

  const primaryQuest =
    LINGUA_QUESTS.find((q) => !activeProfile.completedQuests.includes(q.id)) || LINGUA_QUESTS[0];

  const promptNpcId: NpcId = worldState.nearestNpc || primaryQuest.npcId;
  const promptQuest =
    LINGUA_QUESTS.find((q) => q.npcId === promptNpcId) || LINGUA_QUESTS[0];

  const handleOpenNpc = useCallback((npcId: NpcId) => {
    const found = LINGUA_QUESTS.find((q) => q.npcId === npcId) || LINGUA_QUESTS[0];
    setInspectedProp(null);
    setPauseOpen(false);
    setActiveQuest(found);
  }, []);

  const handleOpenRocket = useCallback(() => {
    setActiveQuest(null);
    setInspectedProp(null);
    setPauseOpen(false);
    setFullMapOpen(false);
    setBackpackOpen(false);
    setHistoryOpen(false);
    setVoiceRocketOpen(false);
    setZombieOpen(false);
    setRocketOpen(true);
  }, []);

  const handleOpenVoiceRocket = useCallback(() => {
    setActiveQuest(null);
    setInspectedProp(null);
    setPauseOpen(false);
    setFullMapOpen(false);
    setBackpackOpen(false);
    setHistoryOpen(false);
    setRocketOpen(false);
    setZombieOpen(false);
    setVoiceRocketOpen(true);
  }, []);

  const handleOpenZombie = useCallback(() => {
    setActiveQuest(null);
    setInspectedProp(null);
    setPauseOpen(false);
    setFullMapOpen(false);
    setBackpackOpen(false);
    setHistoryOpen(false);
    setRocketOpen(false);
    setVoiceRocketOpen(false);
    setZombieOpen(true);
  }, []);

  const handleInspectProp = useCallback(
    (prop: WorldPropDefinition) => {
      const wasNew = discoverWorldProp(
        prop.id,
        prop.wordEn,
        prop.rewardExp,
        prop.rewardCoins
      );
      setActiveQuest(null);
      setPauseOpen(false);
      setInspectedProp({ prop, wasNew });
      if (wasNew) {
        showToast(
          isTh
            ? `ค้นพบคำศัพท์ "${prop.wordEn}" (+${prop.rewardExp} EXP · +${prop.rewardCoins} Coins)`
            : `Discovered "${prop.wordEn}"! (+${prop.rewardExp} EXP · +${prop.rewardCoins} Coins)`
        );
      }
    },
    [discoverWorldProp, isTh, showToast]
  );

  // ESC & M (Map) keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (rocketOpen || voiceRocketOpen || zombieOpen) return;
        if (settingsMode) setSettingsMode(null);
        else if (historyOpen) setHistoryOpen(false);
        else if (activeQuest) setActiveQuest(null);
        else if (inspectedProp) setInspectedProp(null);
        else if (fullMapOpen) setFullMapOpen(false);
        else if (shopOpen) setShopOpen(false);
        else if (backpackOpen) setBackpackOpen(false);
        else setPauseOpen((p) => !p);
        return;
      }

      if (
        (e.key === 'm' || e.key === 'M') &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey
      ) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (
          rocketOpen ||
          voiceRocketOpen ||
          zombieOpen ||
          activeQuest ||
          inspectedProp ||
          shopOpen ||
          backpackOpen ||
          historyOpen ||
          settingsMode ||
          pauseOpen
        ) {
          return;
        }
        e.preventDefault();
        setFullMapOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    rocketOpen,
    voiceRocketOpen,
    zombieOpen,
    historyOpen,
    settingsMode,
    activeQuest,
    inspectedProp,
    fullMapOpen,
    shopOpen,
    backpackOpen,
    pauseOpen,
  ]);

  const handleWorldUpdate = useCallback((next: PlayerWorldState) => {
    setWorldState(next);
  }, []);

  const updateJoystickFromPointer = (clientX: number, clientY: number) => {
    const el = joystickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobOffset({ x: dx, y: dy });

    const ratio = dist / maxR;
    if (ratio < 0.12) {
      controlsApiRef.current?.setVirtualInput(0, 0);
      setAutoSprinting(false);
      controlsApiRef.current?.setSprint(sprinting);
      return;
    }

    const scaled = (Math.min(1, ratio) - 0.12) / 0.88;
    const nx = (dx / Math.max(1, dist)) * scaled;
    const ny = (dy / Math.max(1, dist)) * scaled;
    controlsApiRef.current?.setVirtualInput(nx, ny);

    const outerSprint = ratio >= 0.82;
    setAutoSprinting(outerSprint);
    controlsApiRef.current?.setSprint(sprinting || outerSprint);
  };

  const releaseJoystick = () => {
    draggingRef.current = false;
    joyPointerIdRef.current = null;
    setKnobOffset({ x: 0, y: 0 });
    setAutoSprinting(false);
    controlsApiRef.current?.setVirtualInput(0, 0);
    controlsApiRef.current?.setSprint(sprinting);
  };

  const dueSrsCount = activeProfile.learnedWords.filter((w) =>
    isSrsDue(activeProfile.srsProgress[w])
  ).length;

  const expPct = Math.min(
    100,
    Math.round((activeProfile.exp / Math.max(1, activeProfile.expToNext)) * 100)
  );

  const playerMapPos = worldToMapPct(worldState.x, worldState.z);
  const headingDeg = (-worldState.yaw * 180) / Math.PI;

  const statusText =
    customStatusMsg ||
    (worldState.statusAction === 'jump'
      ? isTh
        ? 'กระโดด! (Space)'
        : 'Jumping! (Space)'
      : worldState.statusAction === 'run'
      ? isTh
        ? `กำลังวิ่งสำรวจ ${worldState.zoneNameTh}`
        : `Running in ${worldState.zoneName}`
      : worldState.statusAction === 'walk'
      ? isTh
        ? `กำลังเดินสำรวจ ${worldState.zoneNameTh}`
        : `Walking in ${worldState.zoneName}`
      : isTh
      ? `${worldState.zoneNameTh} · ลากฉากเพื่อหมุนมุมกล้อง · กด M เปิดแผนที่ใหญ่`
      : `${worldState.zoneName} · Drag scene to look around · Press M for map`);

  const triggerBriefWalk = () => {
    setCustomStatusMsg(isTh ? 'เดินสำรวจเมือง (WASD)' : 'Explore Town (WASD)');
    controlsApiRef.current?.setVirtualInput(0, -1);
    window.setTimeout(() => {
      controlsApiRef.current?.setVirtualInput(0, 0);
      setCustomStatusMsg(null);
    }, 550);
  };

  const cycleTimeOfDay = () => {
    const order: TimeOfDayId[] = ['morning', 'sunset', 'night', 'auto'];
    const curIdx = order.indexOf(activeProfile.worldAtmosphere.timeOfDay);
    const next = order[(curIdx + 1) % order.length];
    updateWorldAtmosphere({ timeOfDay: next });
  };

  const cycleWeather = () => {
    const order: WeatherModeId[] = ['clear', 'rain', 'fireflies'];
    const curIdx = order.indexOf(activeProfile.worldAtmosphere.weather);
    const next = order[(curIdx + 1) % order.length];
    updateWorldAtmosphere({ weather: next });
  };

  const timeLabel = () => {
    const t = activeProfile.worldAtmosphere.timeOfDay;
    if (t === 'sunset') return isTh ? 'ยามเย็น' : 'Sunset';
    if (t === 'night') return isTh ? 'กลางคืน' : 'Night';
    if (t === 'auto') return isTh ? 'อัตโนมัติ' : 'Auto Sky';
    return isTh ? 'ยามเช้า' : 'Morning';
  };

  const weatherLabel = () => {
    const w = activeProfile.worldAtmosphere.weather;
    if (w === 'rain') return isTh ? 'ฝนปรอย' : 'Light Rain';
    if (w === 'fireflies') return isTh ? 'หิ่งห้อย' : 'Fireflies';
    return isTh ? 'ฟ้าใส' : 'Clear';
  };

  const handleTriggerPrimaryContext = () => {
    if (!worldState.nearestNpc && worldState.nearZombieGate) {
      handleOpenZombie();
    } else if (!worldState.nearestNpc && worldState.nearVoicePad) {
      handleOpenVoiceRocket();
    } else if (!worldState.nearestNpc && worldState.nearLaunchPad) {
      handleOpenRocket();
    } else if (worldState.nearestProp && !worldState.nearestNpc) {
      handleInspectProp(worldState.nearestProp);
    } else {
      handleOpenNpc(promptNpcId);
    }
  };

  const fastTravelWithToast = useCallback(
    (x: number, z: number, label: string) => {
      controlsApiRef.current?.teleportTo(x, z);
      setCustomStatusMsg(
        isTh ? `เดินทางมาถึง ${label} แล้ว!` : `Arrived at ${label}!`
      );
      window.setTimeout(() => setCustomStatusMsg(null), 2200);
    },
    [isTh]
  );

  return (
    <main className="relative h-[100dvh] w-full overflow-hidden flex flex-col justify-between p-2.5 sm:p-4 md:p-5 select-none">
      {/* Real Playable Expanded 3D Lingua Town World */}
      <LinguaTownCanvas
        appearance={activeProfile.appearance}
        reducedMotion={activeProfile.accessibility.reducedMotion}
        atmosphere={activeProfile.worldAtmosphere}
        graphicsQuality={activeProfile.graphicsQuality}
        discoveredProps={activeProfile.discoveredProps}
        paused={rocketOpen || voiceRocketOpen || zombieOpen}
        onWorldUpdate={handleWorldUpdate}
        onInteractNpc={handleOpenNpc}
        onInspectProp={handleInspectProp}
        onLaunchRocket={handleOpenRocket}
        onLaunchVoiceRocket={handleOpenVoiceRocket}
        onLaunchZombieDefense={handleOpenZombie}
        controlsApiRef={controlsApiRef}
      />

      {/* Top Airy Modern HUD Header */}
      <header className="relative z-10 max-w-[1400px] w-full mx-auto flex flex-col md:flex-row md:items-start justify-between gap-1.5 md:gap-4 pointer-events-none">
        {/* Left HUD Stack */}
        <div className="flex flex-col gap-2 w-full md:max-w-[304px] pointer-events-auto hud-scale-box">
          {/* Mobile Compact Single-Row Top Bar (<= 15% height) */}
          <div className="flex md:hidden items-center justify-between gap-1.5">
            <div className="flex-1 rounded-full glass-hud p-1 pr-2.5 flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                onClick={() => navigate('character-creator')}
                aria-label={isTh ? 'แต่งตัวละคร' : 'Customize Avatar'}
                className="shrink-0 cursor-pointer"
              >
                <SafeImage
                  src={activeProfile.avatarUrl}
                  alt={activeProfile.nickname}
                  className="w-7 h-7 rounded-full object-cover border-2 border-sky-blue"
                  fallbackIcon="person"
                />
              </button>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-title text-[11px] text-on-surface truncate">
                    {activeProfile.characterName} · Lv.{activeProfile.level}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShopOpen(true)}
                    className="inline-flex items-center gap-0.5 font-accent text-[11px] text-warning tabular-nums shrink-0 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                      monetization_on
                    </span>
                    {activeProfile.coins}
                  </button>
                </div>
                <div className="w-full h-1.5 rounded-full bg-sky-container/80 overflow-hidden mt-0.5">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-secondary-mint to-sky-blue transition-all duration-300"
                    style={{ width: `${Math.max(8, expPct)}%` }}
                  />
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setFullMapOpen(true)}
              aria-label={isTh ? 'เปิดแผนที่เมืองใหญ่' : 'Open Full Town Map'}
              className="w-8 h-8 rounded-full glass-hud inline-flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition-transform"
            >
              <span className="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">
                map
              </span>
            </button>

            <button
              type="button"
              onClick={cycleTimeOfDay}
              aria-label={isTh ? 'สลับเวลากลางวันกลางคืน' : 'Cycle time of day'}
              className="w-8 h-8 rounded-full glass-hud inline-flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition-transform"
            >
              <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                {worldState.effectiveDayPhase === 'night'
                  ? 'dark_mode'
                  : worldState.effectiveDayPhase === 'sunset'
                  ? 'wb_twilight'
                  : 'wb_sunny'}
              </span>
            </button>

            <QuickAccessibilityControl
              compact
              onOpenFullSettings={() => setSettingsMode('accessibility')}
            />

            <button
              type="button"
              onClick={() => setPauseOpen(true)}
              aria-label={isTh ? 'เมนูเกม' : 'Game Menu'}
              className="w-8 h-8 rounded-full glass-hud inline-flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition-transform"
            >
              <span className="material-symbols-outlined text-[18px] text-on-surface" aria-hidden="true">
                menu
              </span>
            </button>
          </div>

          {/* Mobile Ultra-Slim Zone + Quest Strip */}
          <div className="flex md:hidden items-center justify-between gap-2 px-2.5 py-1 rounded-full glass-hud">
            <button
              type="button"
              onClick={() => setFullMapOpen(true)}
              className="inline-flex items-center gap-1 font-label text-[11px] text-primary truncate cursor-pointer"
            >
              <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                location_on
              </span>
              {isTh ? worldState.zoneNameTh : worldState.zoneName}
            </button>
            <button
              type="button"
              onClick={() => handleOpenNpc(primaryQuest.npcId)}
              className="font-headline text-[11px] text-tertiary truncate cursor-pointer"
            >
              {isTh
                ? `บท ${primaryQuest.chapter}: ${primaryQuest.titleTh}`
                : `Ch.${primaryQuest.chapter}: ${primaryQuest.titleEn}`}
            </button>
          </div>

          {/* Desktop Sleek Explorer Strip */}
          <div className="hidden md:flex rounded-3xl glass-hud p-2.5 items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('character-creator')}
              aria-label={isTh ? 'ปรับแต่งตัวละคร' : 'Customize Avatar'}
              className="relative shrink-0 cursor-pointer group"
            >
              <SafeImage
                src={activeProfile.avatarUrl}
                alt={`รูปโปรไฟล์ ${activeProfile.nickname}`}
                className="w-11 h-11 rounded-full object-cover border-2 border-white shadow-sm group-hover:scale-105 transition-transform"
                fallbackIcon="person"
              />
              <span className="absolute -bottom-1 -right-1 px-1.5 py-0.2 rounded-full bg-primary text-on-primary font-accent text-[10px] border border-white tabular-nums">
                Lv.{activeProfile.level}
              </span>
            </button>

            <div className="flex-1 min-w-0 flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-title text-title-sm text-on-surface truncate">
                  {activeProfile.characterName}
                </span>
                <button
                  type="button"
                  onClick={() => setShopOpen(true)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-reward-container text-on-surface font-accent text-[11px] tabular-nums shrink-0 hover:brightness-95 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[14px] text-warning" aria-hidden="true">
                    monetization_on
                  </span>
                  <span>{activeProfile.coins}</span>
                </button>
              </div>
              <div className="w-full h-1.5 rounded-full bg-sky-container/90 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-secondary-mint to-sky-blue transition-all duration-300"
                  style={{ width: `${Math.max(8, expPct)}%` }}
                />
              </div>
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-accent text-primary tabular-nums">
                  {activeProfile.exp}/{activeProfile.expToNext} EXP
                </span>
                <span className="font-label text-secondary tabular-nums whitespace-nowrap">
                  {activeProfile.streakDays}d · {activeProfile.discoveredProps.length}/{WORLD_PROPS.length} {isTh ? 'ศัพท์' : 'props'}
                </span>
              </div>
            </div>
          </div>

          {/* Desktop Airy Quest Card (clickable to jump straight into dialogue) */}
          <button
            type="button"
            onClick={() => handleOpenNpc(primaryQuest.npcId)}
            aria-label={isTh ? 'เปิดภารกิจปัจจุบัน' : 'Open active quest'}
            className="hidden md:flex rounded-2xl glass-hud px-3 py-2 flex-col gap-0.5 text-left border-l-4 border-l-secondary hover:brightness-105 transition-all cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2 w-full">
              <span className="font-headline text-[11px] text-secondary truncate">
                {isTh
                  ? `ภารกิจบทที่ ${primaryQuest.chapter} · ${primaryQuest.cefrLevel}`
                  : `Quest Ch.${primaryQuest.chapter} · ${primaryQuest.cefrLevel}`}
              </span>
              <span className="font-accent text-[10px] text-primary tabular-nums shrink-0">
                +{primaryQuest.rewardExp} EXP
              </span>
            </div>
            <span className="font-title text-[13px] text-on-surface leading-snug truncate w-full">
              {isTh ? primaryQuest.titleTh : primaryQuest.titleEn}
            </span>
            <span className="font-body text-[11px] text-on-surface-variant line-clamp-1">
              {isTh ? primaryQuest.objectiveTh : primaryQuest.objectiveEn}
            </span>
          </button>
        </div>

        {/* Right HUD Stack (Desktop): Live Directional Radar Minimap + Quick Controls */}
        <div className="hidden md:flex items-start gap-2.5 pointer-events-auto hud-scale-box-right">
          <div className="w-52 rounded-3xl glass-hud p-2.5 flex flex-col items-center gap-2">
            {/* Location Header & Big Map Trigger */}
            <div className="w-full flex items-center justify-between gap-1.5 px-0.5">
              <div className="flex items-center gap-1 min-w-0">
                <span className="material-symbols-outlined text-[15px] text-primary shrink-0" aria-hidden="true">
                  explore
                </span>
                <span className="font-headline text-[11px] text-on-surface truncate">
                  {isTh ? worldState.zoneNameTh : worldState.zoneName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setFullMapOpen(true)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary text-on-primary font-label text-[10px] hover:brightness-110 shrink-0 cursor-pointer whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[12px]" aria-hidden="true">
                  open_in_full
                </span>
                {isTh ? 'แผนที่ (M)' : 'Map (M)'}
              </button>
            </div>

            {/* Live Circular Directional Radar Minimap */}
            <div className="relative w-36 h-36 rounded-full border-2 border-white shadow-inner overflow-hidden bg-gradient-to-br from-[#BFEBC2] via-[#A9E0AC] to-[#90D49E]">
              {/* Compass North Badge */}
              <span
                aria-hidden="true"
                className="absolute top-1 left-1/2 -translate-x-1/2 z-20 px-1.5 rounded-full bg-dark-navy/75 text-white font-accent text-[8px] leading-tight pointer-events-none"
              >
                N
              </span>

              {/* Geographic Radar Layer (2x Scale Town Geometry) */}
              <svg
                viewBox="0 0 100 100"
                className="absolute inset-0 w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                {/* East Ocean Bay & Harbor Coastline */}
                <path
                  d={`M ${HARBOR_COAST_MAP.leftPct},0 C ${HARBOR_COAST_MAP.leftPct - 3},30 ${HARBOR_COAST_MAP.leftPct + 2},65 ${HARBOR_COAST_MAP.leftPct - 2},100 L 100,100 L 100,0 Z`}
                  fill="#4FAEE8"
                  opacity="0.88"
                />
                {/* Sandy Beach Trim */}
                <path
                  d={`M ${HARBOR_COAST_MAP.leftPct},0 C ${HARBOR_COAST_MAP.leftPct - 3},30 ${HARBOR_COAST_MAP.leftPct + 2},65 ${HARBOR_COAST_MAP.leftPct - 2},100`}
                  fill="none"
                  stroke="#F4DDA6"
                  strokeWidth="2.4"
                />
                {/* Harbor Pier Jetty */}
                <rect
                  x={HARBOR_COAST_MAP.leftPct - 1}
                  y="49.5"
                  width="11"
                  height="3.2"
                  rx="1"
                  fill="#C48653"
                />
                {/* Waterfront Splash Pool */}
                <circle cx="78.2" cy="72.2" r="4.5" fill="#5CC4F5" stroke="#FFF4D8" strokeWidth="1" />
                {/* Ring Boulevard */}
                <circle
                  cx="50"
                  cy="50"
                  r={RING_RADIUS_PCT}
                  fill="none"
                  stroke="#5B6779"
                  strokeWidth="2.8"
                  opacity="0.65"
                />
                <circle
                  cx="50"
                  cy="50"
                  r={RING_RADIUS_PCT}
                  fill="none"
                  stroke="#F9E8BA"
                  strokeWidth="0.6"
                  strokeDasharray="2 2.5"
                  opacity="0.8"
                />
                {/* Central Plaza */}
                <circle cx="50" cy="50" r="8.5" fill="#F8EBD4" stroke="#E4C99E" strokeWidth="1" />
                <circle cx="50" cy="50" r="2.2" fill="#5EC1F2" />
              </svg>

              {/* Clickable 9 District Nodes (clean dots with gold quest halo) */}
              {TOWN_ZONES.map((z) => {
                const quest = z.npcId
                  ? LINGUA_QUESTS.find((q) => q.npcId === z.npcId)
                  : undefined;
                const hasActiveQuest =
                  quest && !activeProfile.completedQuests.includes(quest.id);
                return (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() =>
                      fastTravelWithToast(z.spawnX, z.spawnZ, isTh ? z.nameTh : z.name)
                    }
                    title={`${isTh ? z.nameTh : z.name} (${z.levelLabel})`}
                    style={{ left: `${z.minimapLeftPct}%`, top: `${z.minimapTopPct}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full flex items-center justify-center shadow-sm hover:scale-125 transition-transform cursor-pointer ${
                      hasActiveQuest
                        ? 'bg-reward-yellow text-dark-navy ring-2 ring-white'
                        : 'bg-white/95 text-primary border border-primary/40'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[10px]" aria-hidden="true">
                      {z.icon}
                    </span>
                  </button>
                );
              })}

              {/* 3 Arcade Mini-Game Pins */}
              <button
                type="button"
                onClick={() =>
                  fastTravelWithToast(
                    SPACE_LAUNCH_PAD_POS.x,
                    SPACE_LAUNCH_PAD_POS.z,
                    isTh ? 'ฐานปล่อยจรวด' : 'Rocket Pad'
                  )
                }
                title={isTh ? 'วาร์ปไปฐานจรวดคำศัพท์' : 'Warp to Rocket Pad'}
                style={{ left: `${SPACE_PAD_MAP.leftPct}%`, top: `${SPACE_PAD_MAP.topPct}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-slate-900 text-cyan-300 border border-cyan-300 flex items-center justify-center hover:scale-125 transition-transform cursor-pointer"
              >
                <span className="material-symbols-outlined text-[9px]" aria-hidden="true">
                  rocket_launch
                </span>
              </button>
              <button
                type="button"
                onClick={() =>
                  fastTravelWithToast(
                    VOICE_LAUNCH_PAD_POS.x,
                    VOICE_LAUNCH_PAD_POS.z,
                    isTh ? 'แท่นจรวดพลังเสียง' : 'Voice Pad'
                  )
                }
                title={isTh ? 'วาร์ปไปแท่นจรวดพลังเสียง' : 'Warp to Voice Pad'}
                style={{ left: `${VOICE_PAD_MAP.leftPct}%`, top: `${VOICE_PAD_MAP.topPct}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-slate-900 text-emerald-300 border border-emerald-300 flex items-center justify-center hover:scale-125 transition-transform cursor-pointer"
              >
                <span className="material-symbols-outlined text-[9px]" aria-hidden="true">
                  graphic_eq
                </span>
              </button>
              <button
                type="button"
                onClick={() =>
                  fastTravelWithToast(
                    ZOMBIE_GATE_POS.x,
                    ZOMBIE_GATE_POS.z,
                    isTh ? 'ด่านต้านซอมบี้' : 'Zombie Gate'
                  )
                }
                title={isTh ? 'วาร์ปไปด่านต้านซอมบี้' : 'Warp to Zombie Gate'}
                style={{ left: `${ZOMBIE_GATE_MAP.leftPct}%`, top: `${ZOMBIE_GATE_MAP.topPct}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-slate-900 text-lime-300 border border-lime-300 flex items-center justify-center hover:scale-125 transition-transform cursor-pointer"
              >
                <span className="material-symbols-outlined text-[9px]" aria-hidden="true">
                  security
                </span>
              </button>

              {/* Live Player Marker + Rotating FOV Heading Cone */}
              <div
                style={{
                  left: `${playerMapPos.leftPct}%`,
                  top: `${playerMapPos.topPct}%`,
                  transform: `translate(-50%, -50%) rotate(${headingDeg.toFixed(1)}deg)`,
                }}
                className="absolute z-10 pointer-events-none flex items-center justify-center"
                title={isTh ? 'ตำแหน่งและมุมมองของคุณ' : 'Your position & heading'}
              >
                <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
                  <path d="M 17 17 L 7 2 A 18 18 0 0 1 27 2 Z" fill="rgba(14, 99, 152, 0.32)" />
                  <polygon points="17,10 21.5,20 17,18 12.5,20" fill="#0E6398" stroke="#FFFFFF" strokeWidth="1.4" />
                </svg>
              </div>
            </div>

            {/* Day/Night & Weather Quick Switchers */}
            <div className="w-full flex items-center justify-between gap-1 pt-0.5">
              <button
                type="button"
                onClick={cycleTimeOfDay}
                className="flex-1 min-h-7 px-1.5 py-0.5 rounded-xl bg-white/80 hover:bg-primary-container font-label text-[10px] text-on-surface inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <span className="material-symbols-outlined text-[14px] text-warning" aria-hidden="true">
                  {worldState.effectiveDayPhase === 'night'
                    ? 'dark_mode'
                    : worldState.effectiveDayPhase === 'sunset'
                    ? 'wb_twilight'
                    : 'wb_sunny'}
                </span>
                <span>{timeLabel()}</span>
              </button>
              <button
                type="button"
                onClick={cycleWeather}
                className="flex-1 min-h-7 px-1.5 py-0.5 rounded-xl bg-white/80 hover:bg-primary-container font-label text-[10px] text-on-surface inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <span className="material-symbols-outlined text-[14px] text-sky-blue" aria-hidden="true">
                  {activeProfile.worldAtmosphere.weather === 'rain'
                    ? 'rainy'
                    : activeProfile.worldAtmosphere.weather === 'fireflies'
                    ? 'flare'
                    : 'cloud_off'}
                </span>
                <span>{weatherLabel()}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1.5">
            <QuickAccessibilityControl
              compact
              onOpenFullSettings={() => setSettingsMode('accessibility')}
            />
            <button
              type="button"
              onClick={() => navigate('profiles')}
              aria-label={isTh ? 'สลับโปรไฟล์' : 'Switch Profile'}
              className="inline-flex items-center justify-center w-9 h-9 rounded-full glass-hud text-on-surface hover:brightness-105 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[19px] text-primary" aria-hidden="true">
                group
              </span>
            </button>
            <button
              type="button"
              onClick={() => setPauseOpen(true)}
              aria-label={isTh ? 'เมนูเกม (ESC)' : 'Game Menu (ESC)'}
              className="inline-flex items-center justify-center w-9 h-9 rounded-full glass-hud text-on-surface hover:brightness-105 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[19px]" aria-hidden="true">
                menu
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Center-Bottom Desktop Context Prompt (keeps 3D viewport open) */}
      <section className="hidden md:flex relative z-10 max-w-[1200px] w-full mx-auto flex-col items-center justify-end gap-2 mt-auto mb-2.5 pointer-events-none">
        <div className="inline-flex pointer-events-auto items-center gap-2 px-3.5 py-1 rounded-full glass-hud-dark text-surface">
          <span className="material-symbols-outlined text-[16px] text-reward-yellow" aria-hidden="true">
            directions_walk
          </span>
          <span className="font-label text-[11px]">{statusText}</span>
        </div>

        {!worldState.nearestNpc && worldState.nearZombieGate ? (
          <button
            type="button"
            onClick={handleOpenZombie}
            className="pointer-events-auto inline-flex items-center gap-2.5 min-h-11 px-5 py-2 rounded-full bg-slate-900 text-white border-2 border-lime-400 shadow-xl hover:brightness-110 cursor-pointer"
          >
            <span className="px-2 py-0.5 rounded-md bg-lime-400 text-slate-950 font-accent text-label-sm">
              E
            </span>
            <span className="material-symbols-outlined text-title-md text-lime-300" aria-hidden="true">
              security
            </span>
            <span className="font-headline text-label-md">
              {isTh
                ? 'เข้าด่านป้อมต้านซอมบี้คำศัพท์ (Zombie Defense)'
                : 'Enter Zombie Word Defense'}
            </span>
          </button>
        ) : !worldState.nearestNpc && worldState.nearVoicePad ? (
          <button
            type="button"
            onClick={handleOpenVoiceRocket}
            className="pointer-events-auto inline-flex items-center gap-2.5 min-h-11 px-5 py-2 rounded-full bg-slate-900 text-white border-2 border-emerald-400 shadow-xl hover:brightness-110 cursor-pointer"
          >
            <span className="px-2 py-0.5 rounded-md bg-emerald-400 text-slate-950 font-accent text-label-sm">
              E
            </span>
            <span className="material-symbols-outlined text-title-md text-emerald-300" aria-hidden="true">
              graphic_eq
            </span>
            <span className="font-headline text-label-md">
              {isTh
                ? 'ขึ้นแท่นจรวดพลังเสียง (Voice Rocket)'
                : 'Launch Voice Rocket Starfighter'}
            </span>
          </button>
        ) : !worldState.nearestNpc && worldState.nearLaunchPad ? (
          <button
            type="button"
            onClick={handleOpenRocket}
            className="pointer-events-auto inline-flex items-center gap-2.5 min-h-11 px-5 py-2 rounded-full bg-slate-900 text-white border-2 border-cyan-400 shadow-xl hover:brightness-110 cursor-pointer"
          >
            <span className="px-2 py-0.5 rounded-md bg-cyan-400 text-slate-950 font-accent text-label-sm">
              E
            </span>
            <span className="material-symbols-outlined text-title-md text-cyan-300" aria-hidden="true">
              rocket_launch
            </span>
            <span className="font-headline text-label-md">
              {isTh
                ? 'ขึ้นฐานปล่อยจรวดคำศัพท์ (Rocket Blaster)'
                : 'Launch Rocket Word Blaster'}
            </span>
          </button>
        ) : !worldState.nearestNpc && worldState.nearestProp ? (
          <button
            type="button"
            onClick={() => handleInspectProp(worldState.nearestProp!)}
            className="pointer-events-auto inline-flex items-center gap-2.5 min-h-11 px-5 py-2 rounded-full glass-hud text-on-surface border-2 border-secondary-mint shadow-xl hover:brightness-105 cursor-pointer"
          >
            <span className="px-2 py-0.5 rounded-md bg-secondary text-on-secondary font-accent text-label-sm">
              E
            </span>
            <span className="material-symbols-outlined text-title-md text-secondary" aria-hidden="true">
              search
            </span>
            <span className="font-headline text-label-md">
              {isTh
                ? `สำรวจคำศัพท์: ${worldState.nearestProp.wordEn} (${worldState.nearestProp.wordTh})`
                : `Inspect: ${worldState.nearestProp.wordEn}`}
            </span>
          </button>
        ) : worldState.nearestNpc ? (
          <button
            type="button"
            onClick={() => handleOpenNpc(promptNpcId)}
            className="pointer-events-auto inline-flex items-center gap-2.5 min-h-11 px-5 py-2 rounded-full glass-hud text-on-surface border-2 border-primary shadow-xl hover:brightness-105 cursor-pointer"
          >
            <span className="px-2 py-0.5 rounded-md bg-primary text-on-primary font-accent text-label-sm">
              E
            </span>
            <span className="font-headline text-label-md">
              {isTh
                ? `พูดคุยกับ ${promptQuest.npcName} (${promptQuest.cefrLevel})`
                : `Talk to ${promptQuest.npcName} (${promptQuest.cefrLevel})`}
            </span>
          </button>
        ) : null}
      </section>

      {/* Bottom HUD Row */}
      <footer className="relative z-10 max-w-[1400px] w-full mx-auto mt-auto md:mt-0">
        {/* Desktop Streamlined Floating Dock */}
        <div className="hidden md:flex flex-wrap items-center justify-between gap-2">
          {/* Sleek Keyboard Controls Strip */}
          <div className="rounded-full glass-hud px-2.5 py-1 flex items-center gap-1">
            <button
              type="button"
              onClick={triggerBriefWalk}
              className="inline-flex items-center gap-1 min-h-7 px-2 py-0.5 rounded-full hover:bg-primary-container/70 font-label text-[11px] text-on-surface whitespace-nowrap cursor-pointer"
            >
              <span className="px-1.5 py-0.2 rounded bg-dark-navy text-surface font-accent text-[10px]">WASD</span>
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
              className={`inline-flex items-center gap-1 min-h-7 px-2 py-0.5 rounded-full font-label text-[11px] whitespace-nowrap cursor-pointer ${
                sprinting
                  ? 'bg-primary text-on-primary'
                  : 'hover:bg-primary-container/70 text-on-surface'
              }`}
            >
              <span className="px-1.5 py-0.2 rounded bg-dark-navy text-surface font-accent text-[10px]">Shift</span>
              <span>{isTh ? 'วิ่ง' : 'Run'}</span>
            </button>
            <button
              type="button"
              onClick={() => controlsApiRef.current?.triggerJump()}
              className="inline-flex items-center gap-1 min-h-7 px-2 py-0.5 rounded-full hover:bg-primary-container/70 font-label text-[11px] text-on-surface whitespace-nowrap cursor-pointer"
            >
              <span className="px-1.5 py-0.2 rounded bg-dark-navy text-surface font-accent text-[10px]">Space</span>
              <span>{isTh ? 'กระโดด' : 'Jump'}</span>
            </button>
            <button
              type="button"
              onClick={handleTriggerPrimaryContext}
              className="inline-flex items-center gap-1 min-h-7 px-2 py-0.5 rounded-full hover:bg-primary-container/70 font-label text-[11px] text-on-surface whitespace-nowrap cursor-pointer"
            >
              <span className="px-1.5 py-0.2 rounded bg-primary text-on-primary font-accent text-[10px]">E</span>
              <span>{isTh ? 'สำรวจ' : 'Use'}</span>
            </button>
            <button
              type="button"
              onClick={() => setFullMapOpen(true)}
              className="inline-flex items-center gap-1 min-h-7 px-2 py-0.5 rounded-full hover:bg-primary-container/70 font-label text-[11px] text-on-surface whitespace-nowrap cursor-pointer"
            >
              <span className="px-1.5 py-0.2 rounded bg-secondary text-on-secondary font-accent text-[10px]">M</span>
              <span>{isTh ? 'แผนที่' : 'Map'}</span>
            </button>
          </div>

          {/* Unified Action Dock */}
          <nav aria-label="เมนูลัดในเกม" className="flex flex-wrap items-center gap-2">
            {/* Compact Utility Dock */}
            <div className="rounded-full glass-hud px-1.5 py-1 flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => navigate('character-creator')}
                className="inline-flex items-center gap-1 min-h-8 px-2.5 rounded-full hover:bg-white/80 text-on-surface whitespace-nowrap cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px] text-tertiary" aria-hidden="true">
                  checkroom
                </span>
                <span className="font-label text-[11px]">{copy.wardrobe}</span>
              </button>
              <button
                type="button"
                onClick={() => setShopOpen(true)}
                className="inline-flex items-center gap-1 min-h-8 px-2.5 rounded-full hover:bg-reward-container text-on-surface whitespace-nowrap cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px] text-warning" aria-hidden="true">
                  storefront
                </span>
                <span className="font-label text-[11px]">{copy.shop}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setBackpackTab('travel');
                  setBackpackOpen(true);
                }}
                className="inline-flex items-center gap-1 min-h-8 px-2.5 rounded-full hover:bg-white/80 text-on-surface whitespace-nowrap cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px] text-warning" aria-hidden="true">
                  backpack
                </span>
                <span className="font-label text-[11px]">{copy.backpack}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setBackpackTab('flashcards');
                  setBackpackOpen(true);
                }}
                className="inline-flex items-center gap-1 min-h-8 px-2.5 rounded-full hover:bg-white/80 text-on-surface whitespace-nowrap cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px] text-secondary" aria-hidden="true">
                  style
                </span>
                <span className="font-label text-[11px] tabular-nums">
                  {isTh ? `SRS (${dueSrsCount})` : `SRS (${dueSrsCount})`}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setHistoryTab('overview');
                  setHistoryOpen(true);
                }}
                className="inline-flex items-center gap-1 min-h-8 px-2.5 rounded-full hover:bg-white/80 text-on-surface whitespace-nowrap cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">
                  {cloudUser ? 'cloud_done' : 'insights'}
                </span>
                <span className="font-label text-[11px]">
                  {isTh ? 'ประวัติ' : 'History'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setBackpackTab('atlas');
                  setBackpackOpen(true);
                }}
                className="inline-flex items-center gap-1 min-h-8 px-3 rounded-full bg-primary text-on-primary hover:brightness-110 whitespace-nowrap cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  menu_book
                </span>
                <span className="font-headline text-[11px]">
                  {isTh ? 'คลังคำ 400+' : '400+ Words'}
                </span>
              </button>
            </div>

            {/* Featured Mini-Games & Learning Hub */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleOpenRocket}
                className="inline-flex items-center gap-1.5 min-h-10 px-3.5 rounded-full bg-slate-900 text-white border border-cyan-400/80 shadow-md hover:brightness-110 whitespace-nowrap cursor-pointer"
              >
                <span className="material-symbols-outlined text-[17px] text-cyan-300" aria-hidden="true">
                  rocket_launch
                </span>
                <span className="font-headline text-[12px]">
                  {isTh ? 'จรวดคำศัพท์' : 'Rocket'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleOpenVoiceRocket}
                className="inline-flex items-center gap-1.5 min-h-10 px-3.5 rounded-full bg-slate-900 text-white border border-emerald-400/80 shadow-md hover:brightness-110 whitespace-nowrap cursor-pointer"
              >
                <span className="material-symbols-outlined text-[17px] text-emerald-300" aria-hidden="true">
                  graphic_eq
                </span>
                <span className="font-headline text-[12px]">
                  {isTh ? 'จรวดเสียง' : 'Voice'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleOpenZombie}
                className="inline-flex items-center gap-1.5 min-h-10 px-3.5 rounded-full bg-slate-900 text-white border border-lime-400/80 shadow-md hover:brightness-110 whitespace-nowrap cursor-pointer"
              >
                <span className="material-symbols-outlined text-[17px] text-lime-300" aria-hidden="true">
                  security
                </span>
                <span className="font-headline text-[12px]">
                  {isTh ? 'ซอมบี้คำศัพท์' : 'Zombie'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleOpenNpc(promptNpcId)}
                className="inline-flex items-center gap-1.5 min-h-10 px-4 rounded-full bg-secondary text-on-secondary shadow-md hover:brightness-110 whitespace-nowrap cursor-pointer"
              >
                <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                  school
                </span>
                <span className="font-headline text-[12px]">{copy.learningHub}</span>
              </button>
            </div>
          </nav>
        </div>

        {/* Mobile One-Handed Touch Controls */}
        <div className="flex md:hidden items-end justify-between gap-2 pb-1">
          {/* Left-Thumb Silky Analog Joystick with Outer-Ring Auto-Sprint */}
          <div className="flex flex-col items-center gap-1">
            <div
              ref={joystickRef}
              aria-label="จอยสติ๊กเดิน"
              onPointerDown={(e) => {
                if (joyPointerIdRef.current !== null) return;
                joyPointerIdRef.current = e.pointerId;
                draggingRef.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                updateJoystickFromPointer(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (draggingRef.current && joyPointerIdRef.current === e.pointerId) {
                  updateJoystickFromPointer(e.clientX, e.clientY);
                }
              }}
              onPointerUp={(e) => {
                if (joyPointerIdRef.current === e.pointerId) releaseJoystick();
              }}
              onPointerCancel={(e) => {
                if (joyPointerIdRef.current === e.pointerId) releaseJoystick();
              }}
              className={`w-28 h-28 rounded-full glass-hud flex items-center justify-center relative touch-none transition-shadow ${
                autoSprinting ? 'ring-4 ring-reward-yellow/80' : ''
              }`}
            >
              {/* Outer Auto-Sprint Guide Ring */}
              <div
                className={`absolute inset-2.5 rounded-full border border-dashed pointer-events-none ${
                  autoSprinting ? 'border-warning' : 'border-sky-blue/40'
                }`}
              />
              <div
                className={`w-12 h-12 rounded-full text-on-primary shadow-lg flex items-center justify-center pointer-events-none transition-transform duration-75 ${
                  autoSprinting || sprinting
                    ? 'bg-gradient-to-br from-reward-yellow to-accent-coral text-dark-navy scale-105'
                    : 'bg-gradient-to-br from-sky-blue to-primary'
                }`}
                style={{ transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)` }}
              >
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  {autoSprinting || sprinting ? 'directions_run' : 'open_with'}
                </span>
              </div>
            </div>
            <span className="font-label text-[10px] px-2 py-0.5 rounded-full glass-hud-dark text-surface">
              {autoSprinting || sprinting
                ? isTh
                  ? 'กำลังวิ่ง!'
                  : 'Sprinting!'
                : isTh
                ? 'ดันสุดขอบเพื่อวิ่ง'
                : 'Push edge to run'}
            </span>
          </div>

          {/* Right-Thumb One-Handed Action Cluster + Collapsible Quick Tools */}
          <div className="flex flex-col items-end gap-2">
            {mobileToolsOpen && (
              <div className="flex flex-wrap items-center justify-end gap-1.5 p-2 rounded-3xl glass-hud max-w-[235px]">
                <button
                  type="button"
                  onClick={() => {
                    setMobileToolsOpen(false);
                    setFullMapOpen(true);
                  }}
                  aria-label={isTh ? 'แผนที่เมืองใหญ่' : 'Big Map'}
                  className="w-9 h-9 rounded-full bg-secondary/15 flex items-center justify-center cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">
                    map
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileToolsOpen(false);
                    setBackpackTab('atlas');
                    setBackpackOpen(true);
                  }}
                  aria-label={isTh ? 'คลังคำศัพท์ 400+ คำ' : '400+ Word Atlas'}
                  className="w-9 h-9 rounded-full bg-primary/15 flex items-center justify-center cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                    menu_book
                  </span>
                </button>
                <button
                  type="button"
                  onClick={cycleWeather}
                  aria-label={isTh ? 'เปลี่ยนสภาพอากาศ' : 'Weather'}
                  className="w-9 h-9 rounded-full bg-white/85 flex items-center justify-center cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px] text-sky-blue" aria-hidden="true">
                    {activeProfile.worldAtmosphere.weather === 'rain'
                      ? 'rainy'
                      : activeProfile.worldAtmosphere.weather === 'fireflies'
                      ? 'flare'
                      : 'cloud_off'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileToolsOpen(false);
                    navigate('character-creator');
                  }}
                  aria-label={isTh ? 'แต่งตัวละคร' : 'Wardrobe'}
                  className="w-9 h-9 rounded-full bg-white/85 flex items-center justify-center cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px] text-tertiary" aria-hidden="true">
                    checkroom
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileToolsOpen(false);
                    setShopOpen(true);
                  }}
                  aria-label={isTh ? 'ร้านค้าเหรียญ' : 'Coin Shop'}
                  className="w-9 h-9 rounded-full bg-reward-container flex items-center justify-center cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px] text-warning" aria-hidden="true">
                    storefront
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileToolsOpen(false);
                    setBackpackTab('flashcards');
                    setBackpackOpen(true);
                  }}
                  aria-label={isTh ? 'ทบทวนคำศัพท์ SRS' : 'SRS Review Deck'}
                  className="w-9 h-9 rounded-full bg-secondary/15 flex items-center justify-center cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">
                    style
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileToolsOpen(false);
                    setHistoryOpen(true);
                  }}
                  aria-label={isTh ? 'ประวัติเรียนและซิงค์' : 'Study History & Sync'}
                  className="w-9 h-9 rounded-full bg-white/85 flex items-center justify-center cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                    insights
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileToolsOpen(false);
                    handleOpenRocket();
                  }}
                  aria-label={isTh ? 'จรวดยิงคำศัพท์' : 'Rocket Word Blaster'}
                  className="w-9 h-9 rounded-full bg-slate-900 text-cyan-300 border border-cyan-400 flex items-center justify-center cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    rocket_launch
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileToolsOpen(false);
                    handleOpenVoiceRocket();
                  }}
                  aria-label={isTh ? 'จรวดพลังเสียง' : 'Voice Rocket'}
                  className="w-9 h-9 rounded-full bg-slate-900 text-emerald-300 border border-emerald-400 flex items-center justify-center cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    graphic_eq
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileToolsOpen(false);
                    handleOpenZombie();
                  }}
                  aria-label={isTh ? 'ซอมบี้คำศัพท์' : 'Zombie Defense'}
                  className="w-9 h-9 rounded-full bg-slate-900 text-lime-300 border border-lime-400 flex items-center justify-center cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    security
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileToolsOpen(false);
                    setBackpackTab('travel');
                    setBackpackOpen(true);
                  }}
                  aria-label={isTh ? 'กระเป๋าและวาร์ป' : 'Backpack & Warp'}
                  className="w-9 h-9 rounded-full bg-white/85 flex items-center justify-center cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px] text-warning" aria-hidden="true">
                    backpack
                  </span>
                </button>
              </div>
            )}

            {/* Contextual Primary Action Button */}
            <button
              type="button"
              onClick={handleTriggerPrimaryContext}
              className={`min-h-11 px-4 py-2 rounded-full shadow-xl inline-flex items-center gap-2 font-headline text-label-sm cursor-pointer active:scale-95 transition-transform ${
                !worldState.nearestNpc && worldState.nearZombieGate
                  ? 'bg-slate-900 text-white border-2 border-lime-400'
                  : !worldState.nearestNpc && worldState.nearVoicePad
                  ? 'bg-slate-900 text-white border-2 border-emerald-400'
                  : !worldState.nearestNpc && worldState.nearLaunchPad
                  ? 'bg-slate-900 text-white border-2 border-cyan-400'
                  : worldState.nearestProp && !worldState.nearestNpc
                  ? 'bg-secondary text-on-secondary'
                  : 'glass-hud text-on-surface border-2 border-primary'
              }`}
            >
              <span
                className={`material-symbols-outlined text-title-md ${
                  !worldState.nearestNpc && worldState.nearZombieGate
                    ? 'text-lime-300'
                    : !worldState.nearestNpc && worldState.nearVoicePad
                    ? 'text-emerald-300'
                    : !worldState.nearestNpc && worldState.nearLaunchPad
                    ? 'text-cyan-300'
                    : worldState.nearestProp && !worldState.nearestNpc
                    ? ''
                    : 'text-primary'
                }`}
                aria-hidden="true"
              >
                {!worldState.nearestNpc && worldState.nearZombieGate
                  ? 'security'
                  : !worldState.nearestNpc && worldState.nearVoicePad
                  ? 'graphic_eq'
                  : !worldState.nearestNpc && worldState.nearLaunchPad
                  ? 'rocket_launch'
                  : worldState.nearestProp && !worldState.nearestNpc
                  ? 'search'
                  : 'chat'}
              </span>
              <span className="max-w-[165px] truncate">
                {!worldState.nearestNpc && worldState.nearZombieGate
                  ? isTh
                    ? 'ซอมบี้คำศัพท์'
                    : 'Zombie Gate'
                  : !worldState.nearestNpc && worldState.nearVoicePad
                  ? isTh
                    ? 'จรวดพลังเสียง'
                    : 'Voice Rocket'
                  : !worldState.nearestNpc && worldState.nearLaunchPad
                  ? isTh
                    ? 'ปล่อยจรวดคำศัพท์'
                    : 'Launch Rocket'
                  : worldState.nearestProp && !worldState.nearestNpc
                  ? isTh
                    ? `สำรวจ ${worldState.nearestProp.wordEn}`
                    : `Inspect ${worldState.nearestProp.wordEn}`
                  : isTh
                  ? `คุย ${promptQuest.npcName}`
                  : `Talk ${promptQuest.npcName}`}
              </span>
            </button>

            {/* Bottom Thumb Cluster */}
            <div className="flex items-end gap-2">
              <button
                type="button"
                onClick={() => setMobileToolsOpen((o) => !o)}
                aria-label={isTh ? 'เครื่องมือและแผนที่' : 'Tools & Map'}
                className={`w-12 h-12 rounded-full glass-hud flex items-center justify-center cursor-pointer active:scale-95 transition-transform ${
                  mobileToolsOpen ? 'ring-2 ring-primary text-primary' : 'text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  {mobileToolsOpen ? 'close' : 'apps'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = !sprinting;
                  setSprinting(next);
                  controlsApiRef.current?.setSprint(next);
                }}
                aria-label={isTh ? 'ล็อกวิ่งเร็ว' : 'Toggle Sprint'}
                className={`w-12 h-12 rounded-full flex items-center justify-center cursor-pointer active:scale-95 transition-transform ${
                  sprinting
                    ? 'bg-primary text-on-primary shadow-lg'
                    : 'glass-hud text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  directions_run
                </span>
              </button>

              <button
                type="button"
                onClick={() => controlsApiRef.current?.triggerJump()}
                className="w-16 h-16 rounded-full bg-gradient-to-b from-sky-blue to-primary text-on-primary border-b-4 border-on-primary-container/30 shadow-xl flex flex-col items-center justify-center cursor-pointer active:scale-95 transition-transform"
              >
                <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                  arrow_upward
                </span>
                <span className="font-headline text-[11px]">{isTh ? 'กระโดด' : 'Jump'}</span>
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* Glass Pause / Account Switcher Overlay */}
      {pauseOpen && (
        <div
          className="fixed inset-0 z-40 bg-dark-navy/45 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pause-menu-title"
        >
          <div className="w-full max-w-sm rounded-3xl glass-panel shadow-2xl p-6 flex flex-col gap-3 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-outline-variant/60 pb-3">
              <div>
                <h2 id="pause-menu-title" className="font-title text-title-lg text-on-surface">
                  {isTh ? 'เมนูเมือง Lingua Town' : 'Lingua Town Menu'}
                </h2>
                <p className="font-label text-label-sm text-on-surface-variant">
                  {activeProfile.nickname} · Lv.{activeProfile.level}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPauseOpen(false)}
                aria-label={isTh ? 'ปิดเมนู' : 'Close menu'}
                className="w-10 h-10 rounded-full bg-white/80 hover:bg-white flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setPauseOpen(false)}
              className="w-full min-h-11 px-5 rounded-full bg-primary text-on-primary font-headline text-label-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                play_arrow
              </span>
              {isTh ? 'สำรวจเมืองต่อ' : 'Resume Town'}
            </button>

            {/* Quick UI Scale Switcher & Accessibility */}
            <div className="rounded-2xl glass-card-soft p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-headline text-label-sm text-on-surface">
                  {isTh ? 'ขนาด UX / UI หน้าจอ' : 'HUD & UI Size'}
                </span>
                <div className="inline-flex rounded-full bg-white/80 p-0.5 border border-outline-variant/60">
                  {([
                    { id: 'compact', labelTh: 'เล็ก', labelEn: 'S' },
                    { id: 'normal', labelTh: 'กลาง', labelEn: 'M' },
                    { id: 'large', labelTh: 'ใหญ่', labelEn: 'L' },
                  ] as { id: UiScaleId; labelTh: string; labelEn: string }[]).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateUiScale(opt.id)}
                      className={`px-2.5 py-0.5 rounded-full font-label text-[11px] cursor-pointer ${
                        activeProfile.uiScale === opt.id
                          ? 'bg-primary text-on-primary'
                          : 'text-on-surface-variant'
                      }`}
                    >
                      {isTh ? opt.labelTh : opt.labelEn}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1 border-t border-outline-variant/40">
                <span className="font-headline text-label-sm text-on-surface">
                  {isTh ? 'กราฟิก 3D' : '3D Quality'}
                  <span className="ml-1.5 font-accent text-[10px] text-primary tabular-nums">
                    ({worldState.currentFps} FPS · {worldState.activeQualityTier.toUpperCase()})
                  </span>
                </span>
                <div className="inline-flex rounded-full bg-white/80 p-0.5 border border-outline-variant/60">
                  {([
                    { id: 'auto', labelTh: 'Auto', labelEn: 'Auto' },
                    { id: 'high', labelTh: 'สูง', labelEn: 'High' },
                    { id: 'medium', labelTh: 'กลาง', labelEn: 'Med' },
                    { id: 'low', labelTh: 'ต่ำ', labelEn: 'Low' },
                  ] as { id: GraphicsQualityId; labelTh: string; labelEn: string }[]).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateGraphicsQuality(opt.id)}
                      className={`px-2 py-0.5 rounded-full font-label text-[11px] cursor-pointer ${
                        activeProfile.graphicsQuality === opt.id
                          ? 'bg-secondary text-on-secondary'
                          : 'text-on-surface-variant'
                      }`}
                    >
                      {isTh ? opt.labelTh : opt.labelEn}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  const nextDeaf = !activeProfile.accessibility.deafFriendlyMode;
                  updateActiveAccessibility({
                    ...activeProfile.accessibility,
                    deafFriendlyMode: nextDeaf,
                    visualCaptions: nextDeaf ? true : activeProfile.accessibility.visualCaptions,
                    visualSoundRadar: nextDeaf ? true : activeProfile.accessibility.visualSoundRadar,
                  });
                }}
                className={`w-full min-h-9 px-3 py-1.5 rounded-xl flex items-center justify-between gap-2 text-left cursor-pointer ${
                  activeProfile.accessibility.deafFriendlyMode
                    ? 'bg-secondary-container text-on-secondary-container border border-secondary/40'
                    : 'bg-surface-container-low text-on-surface'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 font-label text-[12px]">
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    hearing_disabled
                  </span>
                  {isTh ? 'โหมดผู้พิการทางการได้ยิน + เรดาร์ภาพ' : 'Deaf-Friendly + Visual Radar'}
                </span>
                <span className="font-accent text-[11px]">
                  {activeProfile.accessibility.deafFriendlyMode
                    ? isTh
                      ? '✓ เปิด'
                      : '✓ ON'
                    : isTh
                    ? 'ปิด'
                    : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  updateActiveAccessibility({
                    ...activeProfile.accessibility,
                    highContrast: !activeProfile.accessibility.highContrast,
                  })
                }
                className={`w-full min-h-9 px-3 py-1.5 rounded-xl flex items-center justify-between gap-2 text-left cursor-pointer ${
                  activeProfile.accessibility.highContrast
                    ? 'bg-dark-navy text-white border border-reward-yellow'
                    : 'bg-surface-container-low text-on-surface'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 font-label text-[12px]">
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    contrast
                  </span>
                  {isTh ? 'โหมดคอนทราสต์สูง (สายตาเลือนราง)' : 'High Contrast (Low-Vision)'}
                </span>
                <span className="font-accent text-[11px]">
                  {activeProfile.accessibility.highContrast
                    ? isTh
                      ? '✓ เปิด'
                      : '✓ ON'
                    : isTh
                    ? 'ปิด'
                    : 'OFF'}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleOpenRocket}
                className="min-h-10 px-3 rounded-2xl bg-slate-900 text-white border border-cyan-400/50 font-headline text-label-sm flex items-center justify-center gap-1.5 hover:brightness-110 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px] text-cyan-300" aria-hidden="true">
                  rocket_launch
                </span>
                {isTh ? 'จรวดคำศัพท์' : 'Rocket Blaster'}
              </button>
              <button
                type="button"
                onClick={handleOpenVoiceRocket}
                className="min-h-10 px-3 rounded-2xl bg-slate-900 text-white border border-emerald-400/50 font-headline text-label-sm flex items-center justify-center gap-1.5 hover:brightness-110 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px] text-emerald-300" aria-hidden="true">
                  graphic_eq
                </span>
                {isTh ? 'จรวดพลังเสียง' : 'Voice Rocket'}
              </button>
              <button
                type="button"
                onClick={handleOpenZombie}
                className="min-h-10 px-3 rounded-2xl bg-slate-900 text-white border border-lime-400/50 font-headline text-label-sm flex items-center justify-center gap-1.5 hover:brightness-110 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px] text-lime-300" aria-hidden="true">
                  security
                </span>
                {isTh ? 'ซอมบี้คำศัพท์' : 'Zombie Defense'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPauseOpen(false);
                  setHistoryTab('overview');
                  setHistoryOpen(true);
                }}
                className="min-h-10 px-3 rounded-2xl glass-card-soft font-headline text-label-sm text-primary flex items-center justify-center gap-1.5 hover:brightness-105 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  insights
                </span>
                {isTh ? 'ประวัติ & ซิงค์' : 'History & Sync'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPauseOpen(false);
                  setFullMapOpen(true);
                }}
                className="min-h-10 px-3 rounded-2xl glass-card-soft font-headline text-label-sm text-secondary flex items-center justify-center gap-1.5 hover:brightness-105 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  map
                </span>
                {isTh ? 'แผนที่เมืองใหญ่' : 'Full Map'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPauseOpen(false);
                  setBackpackTab('atlas');
                  setBackpackOpen(true);
                }}
                className="min-h-10 px-3 rounded-2xl glass-card-soft font-headline text-label-sm text-primary flex items-center justify-center gap-1.5 hover:brightness-105 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  menu_book
                </span>
                {isTh ? 'คลังคำ 400+' : '400+ Words'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setPauseOpen(false);
                navigate('character-creator');
              }}
              className="w-full min-h-10 px-4 rounded-2xl glass-card-soft font-headline text-label-sm text-on-surface flex items-center gap-3 hover:brightness-105 cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md text-tertiary" aria-hidden="true">
                face_retouching_natural
              </span>
              {isTh ? 'แต่งหน้า & ชุด 3 มิติ' : '3D Face & Outfit Studio'}
            </button>

            <button
              type="button"
              onClick={() => {
                setPauseOpen(false);
                setEditingProfileId(null);
                navigate('create-profile');
              }}
              className="w-full min-h-10 px-4 rounded-2xl glass-card-soft font-headline text-label-sm text-on-surface flex items-center gap-3 hover:brightness-105 cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md text-secondary" aria-hidden="true">
                person_add
              </span>
              {isTh ? 'สร้างบัญชีผู้เล่นใหม่' : 'Create New Account'}
            </button>

            <button
              type="button"
              onClick={() => {
                setPauseOpen(false);
                setHistoryTab('sync');
                setHistoryOpen(true);
              }}
              className="w-full min-h-10 px-4 rounded-2xl glass-card-soft font-headline text-label-sm text-on-surface flex items-center justify-between gap-2 hover:brightness-105 cursor-pointer"
            >
              <span className="inline-flex items-center gap-3 min-w-0">
                <span className="material-symbols-outlined text-title-md text-primary shrink-0" aria-hidden="true">
                  {cloudUser ? 'cloud_done' : 'cloud_upload'}
                </span>
                <span className="truncate">
                  {cloudUser
                    ? `${cloudUser.displayName || cloudUser.email}`
                    : isTh
                    ? 'เข้าสู่ระบบ Google (ซิงค์คลาวด์)'
                    : 'Google Cloud Sign-In'}
                </span>
              </span>
              <span className="font-accent text-[11px] text-primary shrink-0">
                {cloudUser
                  ? cloudSyncStatus === 'syncing'
                    ? isTh
                      ? 'กำลังซิงค์'
                      : 'Syncing'
                    : isTh
                    ? 'ซิงค์แล้ว'
                    : 'Synced'
                  : isTh
                  ? 'เชื่อมต่อ'
                  : 'Connect'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPauseOpen(false);
                navigate('profiles');
              }}
              className="w-full min-h-10 px-4 rounded-2xl glass-card-soft font-headline text-label-sm text-on-surface flex items-center gap-3 hover:brightness-105 cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md text-primary" aria-hidden="true">
                group
              </span>
              {isTh ? 'สลับบัญชีที่บันทึกไว้' : 'Switch Saved Account'}
            </button>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setPauseOpen(false);
                  setSettingsMode('settings');
                }}
                className="min-h-10 px-3 rounded-xl glass-card-soft font-label text-label-sm text-on-surface flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  settings
                </span>
                {isTh ? 'ตั้งค่าเกม' : 'Settings'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPauseOpen(false);
                  controlsApiRef.current?.resetCameraYaw?.();
                  showToast(isTh ? 'รีเซ็ตมุมกล้องแล้ว' : 'Camera reset');
                }}
                className="min-h-10 px-3 rounded-xl glass-card-soft font-label text-label-sm text-on-surface flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md text-primary" aria-hidden="true">
                  center_focus_strong
                </span>
                {isTh ? 'รีเซ็ตมุมกล้อง' : 'Reset Cam'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Multi-Mode English Quest Modal */}
      <QuestModal
        key={activeQuest?.id || 'closed'}
        quest={activeQuest}
        onSelectQuest={(nextQ) => setActiveQuest(nextQ)}
        onClose={() => setActiveQuest(null)}
      />

      {/* Interactive 3D Prop Vocabulary Discovery Card */}
      <PropInspectCard
        prop={inspectedProp?.prop || null}
        wasNewDiscovery={Boolean(inspectedProp?.wasNew)}
        onClose={() => setInspectedProp(null)}
      />

      {/* Coin Shop (Lingua Boutique) */}
      <ShopModal isOpen={shopOpen} onClose={() => setShopOpen(false)} />

      {/* Large Interactive Zoomable 9-District Lingua Town Map */}
      <FullMapModal
        isOpen={fullMapOpen}
        playerX={worldState.x}
        playerZ={worldState.z}
        playerYaw={worldState.yaw}
        onClose={() => setFullMapOpen(false)}
        onFastTravel={fastTravelWithToast}
      />

      {/* Explorer Backpack, 400+ Word Atlas, Fast Travel & Flashcards */}
      <BackpackModal
        isOpen={backpackOpen}
        initialTab={backpackTab}
        onClose={() => setBackpackOpen(false)}
        onFastTravel={fastTravelWithToast}
      />

      {/* Game & Accessibility Settings Modal */}
      <AccessibilityModal
        isOpen={settingsMode !== null}
        mode={settingsMode || 'settings'}
        onClose={() => setSettingsMode(null)}
      />

      {/* Study History, Weak Words & Cross-Device Sync Modal */}
      <StudyHistoryModal
        isOpen={historyOpen}
        initialTab={historyTab}
        onClose={() => setHistoryOpen(false)}
        onOpenFlashcards={() => {
          setBackpackTab('flashcards');
          setBackpackOpen(true);
        }}
        onOpenRocket={handleOpenRocket}
        onOpenVoiceRocket={handleOpenVoiceRocket}
        onOpenZombie={handleOpenZombie}
      />

      {/* 3D Arcade Mini-Game: Rocket Word Blaster */}
      <RocketWordBlasterModal
        isOpen={rocketOpen}
        onClose={() => setRocketOpen(false)}
      />

      {/* 3D Voice Mini-Game: Voice Rocket Starfighter */}
      <VoiceRocketModal
        isOpen={voiceRocketOpen}
        onClose={() => setVoiceRocketOpen(false)}
      />

      {/* 3D Survival Mini-Game: Zombie Word Defense */}
      <ZombieDefenseModal
        isOpen={zombieOpen}
        onClose={() => setZombieOpen(false)}
      />
    </main>
  );
}
