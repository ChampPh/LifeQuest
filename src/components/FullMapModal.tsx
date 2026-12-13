import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useGame } from '../context/GameContext';
import { LINGUA_QUESTS, TOWN_ZONES, WORLD_PROPS } from '../data/curriculum';
import {
  HARBOR_BAY_START_X,
  RING_ROAD_CENTER_R,
  SPACE_LAUNCH_PAD_POS,
  VOICE_LAUNCH_PAD_POS,
  WORLD_MAP_SIZE,
  ZOMBIE_GATE_POS,
  worldToMapPct,
} from '../data/worldConfig';

interface FullMapModalProps {
  isOpen: boolean;
  playerX: number;
  playerZ: number;
  playerYaw?: number;
  onClose: () => void;
  onFastTravel: (x: number, z: number, label: string) => void;
}

type MapFilter = 'all' | 'zones' | 'games' | 'props';

const SPACE_PAD_MAP = worldToMapPct(SPACE_LAUNCH_PAD_POS.x, SPACE_LAUNCH_PAD_POS.z);
const VOICE_PAD_MAP = worldToMapPct(VOICE_LAUNCH_PAD_POS.x, VOICE_LAUNCH_PAD_POS.z);
const ZOMBIE_GATE_MAP = worldToMapPct(ZOMBIE_GATE_POS.x, ZOMBIE_GATE_POS.z);
const HARBOR_COAST_MAP = worldToMapPct(HARBOR_BAY_START_X, 0);
const PIER_END_MAP = worldToMapPct(51.4, 1.5);
const RAIL_MAP = worldToMapPct(0, -45.5);
const RING_RADIUS_PCT = Number(((RING_ROAD_CENTER_R / WORLD_MAP_SIZE) * 100).toFixed(2));

const MIN_ZOOM = 1;
const MAX_ZOOM = 2.6;

export function FullMapModal({
  isOpen,
  playerX,
  playerZ,
  playerYaw = 0,
  onClose,
  onFastTravel,
}: FullMapModalProps) {
  const { activeProfile, uiLanguage } = useGame();
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [filter, setFilter] = useState<MapFilter>('all');

  const viewportRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    startPanX: 0,
    startPanY: 0,
    moved: false,
  });

  const clampPan = useCallback((nextX: number, nextY: number, z: number) => {
    const el = viewportRef.current;
    if (!el || z <= 1) return { x: 0, y: 0 };
    const maxOffsetX = ((z - 1) * el.clientWidth) / 2;
    const maxOffsetY = ((z - 1) * el.clientHeight) / 2;
    return {
      x: Math.max(-maxOffsetX, Math.min(maxOffsetX, nextX)),
      y: Math.max(-maxOffsetY, Math.min(maxOffsetY, nextY)),
    };
  }, []);

  const applyZoom = useCallback(
    (targetZoom: number) => {
      const clampedZ = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(targetZoom.toFixed(2))));
      setZoom(clampedZ);
      setPan((prev) => clampPan(prev.x, prev.y, clampedZ));
    },
    [clampPan]
  );

  const resetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    if (!isOpen) {
      resetView();
      setFilter('all');
    }
  }, [isOpen, resetView]);

  if (!isOpen) return null;

  const isTh = uiLanguage === 'th';
  const playerMap = worldToMapPct(playerX, playerZ);
  const headingDeg = (-playerYaw * 180) / Math.PI;
  const invPinScale = 1 / Math.sqrt(zoom);

  const showZones = filter === 'all' || filter === 'zones';
  const showGames = filter === 'all' || filter === 'games';
  const showProps = filter === 'all' || filter === 'props';

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.25 : -0.25;
    applyZoom(zoom + delta);
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-dark-navy/45 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="full-map-title"
    >
      <div className="w-full max-w-5xl rounded-3xl glass-panel shadow-2xl p-4 sm:p-5 flex flex-col gap-3.5 max-h-[94vh] overflow-y-auto">
        {/* Top Title + Filter Tabs + Close */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-outline-variant pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-full bg-sky-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-title-lg text-primary" aria-hidden="true">
                map
              </span>
            </div>
            <div className="min-w-0">
              <h2 id="full-map-title" className="font-title text-title-lg text-on-surface truncate">
                {isTh
                  ? 'แผนที่เมือง Lingua Town 2x (9 โซน · สวนน้ำ · ท่าเรือ)'
                  : 'Lingua Town Expanded Map (9 Districts & Harbor)'}
              </h2>
              <p className="font-label text-label-sm text-on-surface-variant truncate">
                {isTh
                  ? 'ซูมและลากสำรวจได้ แตะหมุดเพื่อเดินทางทันที (Fast Travel)'
                  : 'Zoom & pan to explore · Tap any pin to fast-travel immediately'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Layer Filters */}
            <div
              role="group"
              aria-label={isTh ? 'กรองหมุดแผนที่' : 'Map layer filter'}
              className="inline-flex rounded-full bg-surface-container p-1 border border-outline-variant"
            >
              {(
                [
                  { id: 'all', th: 'ทั้งหมด', en: 'All' },
                  { id: 'zones', th: '9 โซน', en: 'Districts' },
                  { id: 'games', th: 'มินิเกม', en: 'Games' },
                  { id: 'props', th: 'คำศัพท์', en: 'Props' },
                ] as { id: MapFilter; th: string; en: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3 py-1 rounded-full font-label text-[11px] whitespace-nowrap cursor-pointer transition-colors ${
                    filter === tab.id
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {isTh ? tab.th : tab.en}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={isTh ? 'ปิดแผนที่' : 'Close map'}
              className="w-10 h-10 rounded-full bg-surface-container hover:bg-surface-container-high flex items-center justify-center shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                close
              </span>
            </button>
          </div>
        </div>

        {/* Interactive Zoomable & Pannable 2x Map Canvas */}
        <div
          ref={viewportRef}
          onWheel={handleWheel}
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest('button')) return;
            dragRef.current = {
              active: true,
              pointerId: e.pointerId,
              startX: e.clientX,
              startY: e.clientY,
              startPanX: pan.x,
              startPanY: pan.y,
              moved: false,
            };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!dragRef.current.active || dragRef.current.pointerId !== e.pointerId) return;
            const dx = e.clientX - dragRef.current.startX;
            const dy = e.clientY - dragRef.current.startY;
            if (Math.hypot(dx, dy) > 4) dragRef.current.moved = true;
            if (zoom > 1) {
              setPan(clampPan(dragRef.current.startPanX + dx, dragRef.current.startPanY + dy, zoom));
            }
          }}
          onPointerUp={(e) => {
            if (dragRef.current.pointerId === e.pointerId) {
              dragRef.current.active = false;
              dragRef.current.pointerId = null;
            }
          }}
          onPointerCancel={() => {
            dragRef.current.active = false;
            dragRef.current.pointerId = null;
          }}
          className={`relative w-full h-[360px] sm:h-[440px] rounded-3xl overflow-hidden border-2 border-white shadow-inner bg-gradient-to-br from-[#BEEBC1] via-[#A9E0AC] to-[#8FD2A0] touch-none ${
            zoom > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
          }`}
        >
          {/* Floating Zoom Toolbar */}
          <div className="absolute top-3 right-3 z-20 flex flex-col gap-1.5 rounded-2xl glass-hud p-1.5 shadow-md">
            <button
              type="button"
              onClick={() => applyZoom(zoom + 0.4)}
              disabled={zoom >= MAX_ZOOM}
              aria-label={isTh ? 'ซูมเข้า' : 'Zoom in'}
              className="w-8 h-8 rounded-xl bg-white/90 hover:bg-primary-container disabled:opacity-40 flex items-center justify-center text-on-surface cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                add
              </span>
            </button>
            <button
              type="button"
              onClick={resetView}
              title={isTh ? 'รีเซ็ตซูม 1:1' : 'Reset zoom 1:1'}
              className="w-8 h-6 rounded-lg bg-primary/10 font-accent text-[10px] text-primary tabular-nums flex items-center justify-center cursor-pointer"
            >
              {zoom.toFixed(1)}x
            </button>
            <button
              type="button"
              onClick={() => applyZoom(zoom - 0.4)}
              disabled={zoom <= MIN_ZOOM}
              aria-label={isTh ? 'ซูมออก' : 'Zoom out'}
              className="w-8 h-8 rounded-xl bg-white/90 hover:bg-primary-container disabled:opacity-40 flex items-center justify-center text-on-surface cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                remove
              </span>
            </button>
          </div>

          {/* Compass Rose Overlay */}
          <div className="absolute top-3 left-3 z-20 px-2.5 py-1 rounded-full glass-hud flex items-center gap-1.5 pointer-events-none">
            <span className="material-symbols-outlined text-[15px] text-primary" aria-hidden="true">
              explore
            </span>
            <span className="font-accent text-[11px] text-on-surface">
              N · {Math.round(WORLD_MAP_SIZE)}×{Math.round(WORLD_MAP_SIZE)}m
            </span>
          </div>

          {/* Transformable Map World Layer */}
          <div
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: 'center center',
            }}
            className="relative w-full h-full transition-transform duration-100 ease-out"
          >
            {/* Illustrated 2x Expanded Geography SVG */}
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              {/* East Ocean Bay & Harbor Coastline */}
              <path
                d={`M ${HARBOR_COAST_MAP.leftPct},0 C ${HARBOR_COAST_MAP.leftPct - 2.6},28 ${HARBOR_COAST_MAP.leftPct + 2.2},66 ${HARBOR_COAST_MAP.leftPct - 1.8},100 L 100,100 L 100,0 Z`}
                fill="#4FAEE8"
              />
              <path
                d={`M ${HARBOR_COAST_MAP.leftPct + 3},0 C ${HARBOR_COAST_MAP.leftPct + 0.5},30 ${HARBOR_COAST_MAP.leftPct + 5},68 ${HARBOR_COAST_MAP.leftPct + 1},100 L 100,100 L 100,0 Z`}
                fill="#3E9AD6"
                opacity="0.65"
              />
              {/* Sandy Beach Shoreline */}
              <path
                d={`M ${HARBOR_COAST_MAP.leftPct},0 C ${HARBOR_COAST_MAP.leftPct - 2.6},28 ${HARBOR_COAST_MAP.leftPct + 2.2},66 ${HARBOR_COAST_MAP.leftPct - 1.8},100`}
                fill="none"
                stroke="#F5DFAA"
                strokeWidth="2.8"
              />

              {/* North Station Railway Track */}
              <line x1="16" y1={RAIL_MAP.topPct - 0.6} x2="80" y2={RAIL_MAP.topPct - 0.6} stroke="#5F6D80" strokeWidth="0.65" />
              <line x1="16" y1={RAIL_MAP.topPct + 0.6} x2="80" y2={RAIL_MAP.topPct + 0.6} stroke="#5F6D80" strokeWidth="0.65" />
              <line x1="16" y1={RAIL_MAP.topPct} x2="80" y2={RAIL_MAP.topPct} stroke="#8F6A4A" strokeWidth="1.5" strokeDasharray="0.9 1.6" />

              {/* Ring Boulevard Loop */}
              <circle
                cx="50"
                cy="50"
                r={RING_RADIUS_PCT}
                fill="none"
                stroke="#5A6678"
                strokeWidth="3.2"
                opacity="0.72"
              />
              <circle
                cx="50"
                cy="50"
                r={RING_RADIUS_PCT}
                fill="none"
                stroke="#FDE6A6"
                strokeWidth="0.55"
                strokeDasharray="2.2 2.4"
                opacity="0.9"
              />

              {/* Radiating Cobblestone Footpaths to All 9 Districts */}
              {TOWN_ZONES.filter((z) => z.id !== 'plaza').map((z) => (
                <line
                  key={`path-${z.id}`}
                  x1="50"
                  y1="50"
                  x2={z.minimapLeftPct}
                  y2={z.minimapTopPct}
                  stroke="#F7E8CD"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                />
              ))}

              {/* Central Welcome Plaza */}
              <circle cx="50" cy="50" r="8.8" fill="#FFF3DC" stroke="#E7CCA6" strokeWidth="1.2" />
              <circle cx="50" cy="50" r="2.7" fill="#68C3F5" stroke="#FFFFFF" strokeWidth="0.7" />

              {/* Waterfront Splash Pool (SE District) */}
              <rect
                x="73.2"
                y="68.5"
                width="10.2"
                height="7.6"
                rx="3.2"
                fill="#5CC4F5"
                stroke="#FFF4DA"
                strokeWidth="0.9"
              />

              {/* Walkable Harbor Pier Boardwalk + Lighthouse Beacon */}
              <rect
                x={HARBOR_COAST_MAP.leftPct - 1.2}
                y={PIER_END_MAP.topPct - 1.9}
                width={PIER_END_MAP.leftPct - HARBOR_COAST_MAP.leftPct + 2.2}
                height="3.8"
                rx="1.1"
                fill="#C48653"
                stroke="#FFF4E0"
                strokeWidth="0.6"
              />
              <circle cx={PIER_END_MAP.leftPct + 1.5} cy={PIER_END_MAP.topPct} r="2.1" fill="#E65D4F" stroke="#FFFFFF" strokeWidth="0.65" />
            </svg>

            {/* 18 Discoverable Vocab Prop Pins */}
            {showProps &&
              WORLD_PROPS.map((prop) => {
                const pos = worldToMapPct(prop.x, prop.z);
                const discovered = activeProfile.discoveredProps.includes(prop.id);
                return (
                  <button
                    key={prop.id}
                    type="button"
                    onClick={() => {
                      onFastTravel(
                        prop.x,
                        prop.z + 1.8,
                        isTh ? `${prop.wordEn} (${prop.wordTh})` : prop.wordEn
                      );
                      onClose();
                    }}
                    title={`${prop.wordEn} · ${prop.wordTh}`}
                    style={{
                      left: `${pos.leftPct}%`,
                      top: `${pos.topPct}%`,
                      transform: `translate(-50%, -50%) scale(${invPinScale})`,
                    }}
                    className={`absolute z-10 px-1.5 py-0.5 rounded-full border shadow-sm transition-transform hover:scale-125 flex items-center gap-1 cursor-pointer ${
                      discovered
                        ? 'bg-mint-container/95 border-secondary text-secondary'
                        : 'bg-white/95 border-sky-blue text-primary'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        discovered ? 'bg-secondary' : 'bg-sky-blue'
                      }`}
                    />
                    {(filter === 'props' || zoom >= 1.5) && (
                      <span className="font-accent text-[9px] font-bold whitespace-nowrap">
                        {prop.wordEn}
                      </span>
                    )}
                  </button>
                );
              })}

            {/* 9 Interactive District Pins */}
            {showZones &&
              TOWN_ZONES.map((zone) => {
                const quest = zone.npcId
                  ? LINGUA_QUESTS.find((q) => q.npcId === zone.npcId)
                  : undefined;
                const questDone = quest ? activeProfile.completedQuests.includes(quest.id) : false;
                const zoneProps = WORLD_PROPS.filter((p) => p.zoneId === zone.id);
                const foundCount = zoneProps.filter((p) =>
                  activeProfile.discoveredProps.includes(p.id)
                ).length;

                return (
                  <button
                    key={zone.id}
                    type="button"
                    onClick={() => {
                      onFastTravel(zone.spawnX, zone.spawnZ, isTh ? zone.nameTh : zone.name);
                      onClose();
                    }}
                    style={{
                      left: `${zone.minimapLeftPct}%`,
                      top: `${zone.minimapTopPct}%`,
                      transform: `translate(-50%, -50%) scale(${invPinScale})`,
                    }}
                    className="absolute z-10 px-2 py-1 rounded-2xl bg-white/95 border-2 border-white shadow-lg hover:border-primary transition-transform flex items-center gap-1.5 cursor-pointer"
                  >
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                        questDone ? 'bg-mint-container text-secondary' : 'bg-sky-container text-primary'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                        {zone.icon}
                      </span>
                    </div>
                    <div className="text-left leading-tight">
                      <span className="font-title text-[11px] text-on-surface block whitespace-nowrap">
                        {isTh ? zone.nameTh : zone.name}
                      </span>
                      <span className="font-accent text-[9px] text-on-surface-variant block whitespace-nowrap">
                        {zone.levelLabel} · {foundCount}/{zoneProps.length}
                        {questDone ? ' ✓' : ''}
                      </span>
                    </div>
                  </button>
                );
              })}

            {/* 3 Mini-Game Fast-Travel Pins */}
            {showGames && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onFastTravel(
                      SPACE_LAUNCH_PAD_POS.x,
                      SPACE_LAUNCH_PAD_POS.z,
                      isTh ? 'ฐานปล่อยจรวดคำศัพท์' : 'Rocket Launch Pad'
                    );
                    onClose();
                  }}
                  style={{
                    left: `${SPACE_PAD_MAP.leftPct}%`,
                    top: `${SPACE_PAD_MAP.topPct}%`,
                    transform: `translate(-50%, -50%) scale(${invPinScale})`,
                  }}
                  className="absolute z-10 px-2 py-1 rounded-2xl bg-slate-900 text-white border-2 border-cyan-300 shadow-lg flex items-center gap-1.5 cursor-pointer"
                >
                  <div className="w-6 h-6 rounded-full bg-cyan-500/25 text-cyan-300 flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                      rocket_launch
                    </span>
                  </div>
                  <div className="text-left leading-tight">
                    <span className="font-title text-[11px] text-white block whitespace-nowrap">
                      {isTh ? 'ฐานปล่อยจรวด' : 'Launch Pad'}
                    </span>
                    <span className="font-accent text-[9px] text-cyan-300 block whitespace-nowrap">
                      Rocket Blaster
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onFastTravel(
                      VOICE_LAUNCH_PAD_POS.x,
                      VOICE_LAUNCH_PAD_POS.z,
                      isTh ? 'แท่นจรวดพลังเสียง' : 'Voice Rocket Pad'
                    );
                    onClose();
                  }}
                  style={{
                    left: `${VOICE_PAD_MAP.leftPct}%`,
                    top: `${VOICE_PAD_MAP.topPct}%`,
                    transform: `translate(-50%, -50%) scale(${invPinScale})`,
                  }}
                  className="absolute z-10 px-2 py-1 rounded-2xl bg-slate-900 text-white border-2 border-emerald-400 shadow-lg flex items-center gap-1.5 cursor-pointer"
                >
                  <div className="w-6 h-6 rounded-full bg-emerald-500/25 text-emerald-300 flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                      graphic_eq
                    </span>
                  </div>
                  <div className="text-left leading-tight">
                    <span className="font-title text-[11px] text-white block whitespace-nowrap">
                      {isTh ? 'จรวดพลังเสียง' : 'Voice Pad'}
                    </span>
                    <span className="font-accent text-[9px] text-emerald-300 block whitespace-nowrap">
                      Voice Rocket
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onFastTravel(
                      ZOMBIE_GATE_POS.x,
                      ZOMBIE_GATE_POS.z,
                      isTh ? 'ด่านต้านซอมบี้คำศัพท์' : 'Zombie Outpost'
                    );
                    onClose();
                  }}
                  style={{
                    left: `${ZOMBIE_GATE_MAP.leftPct}%`,
                    top: `${ZOMBIE_GATE_MAP.topPct}%`,
                    transform: `translate(-50%, -50%) scale(${invPinScale})`,
                  }}
                  className="absolute z-10 px-2 py-1 rounded-2xl bg-slate-900 text-white border-2 border-lime-400 shadow-lg flex items-center gap-1.5 cursor-pointer"
                >
                  <div className="w-6 h-6 rounded-full bg-lime-500/25 text-lime-300 flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                      security
                    </span>
                  </div>
                  <div className="text-left leading-tight">
                    <span className="font-title text-[11px] text-white block whitespace-nowrap">
                      {isTh ? 'ด่านต้านซอมบี้' : 'Zombie Gate'}
                    </span>
                    <span className="font-accent text-[9px] text-lime-300 block whitespace-nowrap">
                      Zombie Defense
                    </span>
                  </div>
                </button>
              </>
            )}

            {/* Live Player Marker + Heading Cone */}
            <div
              style={{
                left: `${playerMap.leftPct}%`,
                top: `${playerMap.topPct}%`,
                transform: `translate(-50%, -50%) scale(${invPinScale})`,
              }}
              className="absolute z-20 pointer-events-none flex flex-col items-center"
            >
              <div className="px-2 py-0.5 rounded-full bg-dark-navy text-surface font-headline text-[10px] shadow-md whitespace-nowrap mb-0.5">
                {isTh ? 'คุณอยู่ที่นี่' : 'You'}
              </div>
              <div
                style={{ transform: `rotate(${headingDeg.toFixed(1)}deg)` }}
                className="flex items-center justify-center"
              >
                <svg width="38" height="38" viewBox="0 0 38 38" aria-hidden="true">
                  <path d="M 19 19 L 8 2 A 20 20 0 0 1 30 2 Z" fill="rgba(14, 99, 152, 0.34)" />
                  <circle cx="19" cy="19" r="6" fill="#0E6398" stroke="#F8C96B" strokeWidth="2.5" />
                  <polygon points="19,8 23,16 15,16" fill="#FFFFFF" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom 9-District Fast-Travel Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
          {TOWN_ZONES.map((zone) => {
            const quest = zone.npcId
              ? LINGUA_QUESTS.find((q) => q.npcId === zone.npcId)
              : undefined;
            const done = quest ? activeProfile.completedQuests.includes(quest.id) : false;
            return (
              <button
                key={`card-${zone.id}`}
                type="button"
                onClick={() => {
                  onFastTravel(zone.spawnX, zone.spawnZ, isTh ? zone.nameTh : zone.name);
                  onClose();
                }}
                className="p-2.5 rounded-2xl glass-card-soft hover:border-primary text-left flex items-center justify-between gap-2 cursor-pointer"
              >
                <div className="min-w-0">
                  <span className="font-title text-[12px] text-on-surface block truncate">
                    {isTh ? zone.nameTh : zone.name}
                  </span>
                  <span className="font-accent text-[10px] text-primary">
                    {zone.levelLabel}
                  </span>
                </div>
                <span
                  className={`material-symbols-outlined text-title-md shrink-0 ${
                    done ? 'text-secondary' : 'text-on-surface-variant'
                  }`}
                  aria-hidden="true"
                >
                  {done ? 'check_circle' : 'near_me'}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
