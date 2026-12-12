import { useGame } from '../context/GameContext';
import { LINGUA_QUESTS, TOWN_ZONES, WORLD_PROPS } from '../data/curriculum';

interface FullMapModalProps {
  isOpen: boolean;
  playerX: number;
  playerZ: number;
  onClose: () => void;
  onFastTravel: (x: number, z: number, label: string) => void;
}

export function FullMapModal({
  isOpen,
  playerX,
  playerZ,
  onClose,
  onFastTravel,
}: FullMapModalProps) {
  const { activeProfile, uiLanguage } = useGame();
  if (!isOpen) return null;

  const isTh = uiLanguage === 'th';
  const playerLeftPct = Math.min(92, Math.max(8, ((playerX + 28) / 56) * 100));
  const playerTopPct = Math.min(92, Math.max(8, ((playerZ + 28) / 56) * 100));

  return (
    <div
      className="fixed inset-0 z-40 bg-dark-navy/45 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="full-map-title"
    >
      <div className="w-full max-w-4xl rounded-3xl glass-panel shadow-2xl p-4 sm:p-5 md:p-6 flex flex-col gap-4 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-2 border-b border-outline-variant pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-full bg-sky-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-title-lg text-primary" aria-hidden="true">
                map
              </span>
            </div>
            <div className="min-w-0">
              <h2 id="full-map-title" className="font-title text-title-lg text-on-surface truncate">
                {isTh ? 'แผนที่เมือง Lingua Town (7 โซน + ลำธารสายน้ำ)' : 'Lingua Town Illustrated Map (7 Zones)'}
              </h2>
              <p className="font-label text-label-sm text-on-surface-variant">
                {isTh
                  ? 'แตะที่โซนใดก็ได้เพื่อเดินทางไปทันที (Fast Travel) และดูสถานะภารกิจ'
                  : 'Tap any district landmark to fast-travel there immediately'}
              </p>
            </div>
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

        {/* Illustrated Interactive Map Canvas */}
        <div className="relative w-full h-[330px] sm:h-[400px] rounded-3xl overflow-hidden border-2 border-white shadow-inner bg-gradient-to-br from-[#B8E8B8] via-[#A4DEA8] to-[#8FD2A2]">
          {/* Illustrated Winding River, Footpaths, Bridges & Garden Patches */}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            {/* Central plaza circle */}
            <circle cx="50" cy="52" r="14" fill="#FFF3DC" stroke="#E7CCA6" strokeWidth="1.4" />
            <circle cx="50" cy="52" r="4" fill="#68C3F5" stroke="#FFFFFF" strokeWidth="0.9" />

            {/* Footpaths connecting Welcome Plaza to 6 outer districts + East Riverside Bridge */}
            <line x1="50" y1="52" x2="24" y2="28" stroke="#F6E6CB" strokeWidth="3.2" strokeLinecap="round" />
            <line x1="50" y1="52" x2="50" y2="14" stroke="#F6E6CB" strokeWidth="3.2" strokeLinecap="round" />
            <line x1="50" y1="52" x2="76" y2="28" stroke="#F6E6CB" strokeWidth="3.2" strokeLinecap="round" />
            <line x1="50" y1="52" x2="14" y2="56" stroke="#F6E6CB" strokeWidth="3.2" strokeLinecap="round" />
            <line x1="50" y1="52" x2="26" y2="82" stroke="#F6E6CB" strokeWidth="3.2" strokeLinecap="round" />
            <line x1="50" y1="52" x2="76" y2="78" stroke="#F6E6CB" strokeWidth="3.2" strokeLinecap="round" />
            <line x1="63" y1="51" x2="86" y2="51" stroke="#F6E6CB" strokeWidth="2.6" strokeLinecap="round" />

            {/* Winding Sparkling River (matches 3D east corridor) */}
            <path
              d="M 91,7 Q 87,30 78,51 T 72,94"
              fill="none"
              stroke="#5EC1F2"
              strokeWidth="6.2"
              strokeLinecap="round"
            />
            <path
              d="M 91,7 Q 87,30 78,51 T 72,94"
              fill="none"
              stroke="#BCEBFF"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeDasharray="3 4"
            />

            {/* Wooden Arch Bridges over the river */}
            <rect x="73" y="48.5" width="10" height="4.8" rx="1.2" fill="#C68958" stroke="#FFF4E0" strokeWidth="0.7" />
            <rect x="76" y="83" width="9" height="4.4" rx="1.2" transform="rotate(-18 80 85)" fill="#C68958" stroke="#FFF4E0" strokeWidth="0.7" />

            {/* Decorative flower beds */}
            <circle cx="38" cy="36" r="2.2" fill="#F09B9D" opacity="0.85" />
            <circle cx="62" cy="24" r="2.0" fill="#F8C96B" opacity="0.9" />
            <circle cx="36" cy="70" r="2.3" fill="#BA9CE8" opacity="0.85" />
            <circle cx="88" cy="51" r="3.0" fill="#F09B9D" opacity="0.9" />
            <circle cx="85" cy="56" r="2.2" fill="#F8C96B" opacity="0.9" />
          </svg>

          {/* 7 Interactive District Pins */}
          {TOWN_ZONES.map((zone) => {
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
                style={{ left: `${zone.minimapLeftPct}%`, top: `${zone.minimapTopPct}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-2xl bg-white/95 border-2 border-white shadow-lg hover:scale-105 hover:border-primary transition-transform flex items-center gap-1.5 cursor-pointer"
              >
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                    questDone ? 'bg-mint-container text-secondary' : 'bg-sky-container text-primary'
                  }`}
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    {zone.icon}
                  </span>
                </div>
                <div className="text-left leading-tight">
                  <span className="font-title text-[12px] text-on-surface block whitespace-nowrap">
                    {isTh ? zone.nameTh : zone.name}
                  </span>
                  <span className="font-accent text-[10px] text-on-surface-variant block whitespace-nowrap">
                    {zone.levelLabel} · {foundCount}/{zoneProps.length}
                    {questDone ? ' ✓' : ''}
                  </span>
                </div>
              </button>
            );
          })}

          {/* Space Launch Pad Fast-Travel Pin */}
          <button
            type="button"
            onClick={() => {
              onFastTravel(11.6, -16.8, isTh ? 'ฐานปล่อยจรวดคำศัพท์' : 'Rocket Launch Pad');
              onClose();
            }}
            style={{ left: '73.5%', top: '16.5%' }}
            className="absolute -translate-x-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-2xl bg-slate-900 text-white border-2 border-cyan-300 shadow-lg hover:scale-105 transition-transform flex items-center gap-1.5 cursor-pointer"
          >
            <div className="w-7 h-7 rounded-full bg-cyan-500/25 text-cyan-300 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                rocket_launch
              </span>
            </div>
            <div className="text-left leading-tight">
              <span className="font-title text-[12px] text-white block whitespace-nowrap">
                {isTh ? 'ฐานปล่อยจรวด' : 'Launch Pad'}
              </span>
              <span className="font-accent text-[10px] text-cyan-300 block whitespace-nowrap">
                {isTh ? 'เกมพิมพ์อวกาศ' : 'Rocket Blaster'}
              </span>
            </div>
          </button>

          {/* Acoustic Voice Rocket Launch Pad Fast-Travel Pin */}
          <button
            type="button"
            onClick={() => {
              onFastTravel(-12.6, -16.5, isTh ? 'แท่นจรวดพลังเสียง' : 'Voice Rocket Pad');
              onClose();
            }}
            style={{ left: '24.6%', top: '17.0%' }}
            className="absolute -translate-x-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-2xl bg-slate-900 text-white border-2 border-emerald-400 shadow-lg hover:scale-105 transition-transform flex items-center gap-1.5 cursor-pointer"
          >
            <div className="w-7 h-7 rounded-full bg-emerald-500/25 text-emerald-300 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                graphic_eq
              </span>
            </div>
            <div className="text-left leading-tight">
              <span className="font-title text-[12px] text-white block whitespace-nowrap">
                {isTh ? 'แท่นจรวดพลังเสียง' : 'Voice Pad'}
              </span>
              <span className="font-accent text-[10px] text-emerald-300 block whitespace-nowrap">
                {isTh ? 'เกมพูดผ่านด่าน' : 'Voice Rocket'}
              </span>
            </div>
          </button>

          {/* Zombie Defense Outpost Fast-Travel Pin */}
          <button
            type="button"
            onClick={() => {
              onFastTravel(0, 18.8, isTh ? 'ด่านต้านซอมบี้คำศัพท์' : 'Zombie Outpost');
              onClose();
            }}
            style={{ left: '50.0%', top: '89.0%' }}
            className="absolute -translate-x-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-2xl bg-slate-900 text-white border-2 border-lime-400 shadow-lg hover:scale-105 transition-transform flex items-center gap-1.5 cursor-pointer"
          >
            <div className="w-7 h-7 rounded-full bg-lime-500/25 text-lime-300 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                security
              </span>
            </div>
            <div className="text-left leading-tight">
              <span className="font-title text-[12px] text-white block whitespace-nowrap">
                {isTh ? 'ด่านต้านซอมบี้' : 'Zombie Gate'}
              </span>
              <span className="font-accent text-[10px] text-lime-300 block whitespace-nowrap">
                {isTh ? 'พิมพ์/พูดกำจัดซอมบี้' : 'Zombie Defense'}
              </span>
            </div>
          </button>

          {/* Live Player Marker */}
          <div
            style={{ left: `${playerLeftPct}%`, top: `${playerTopPct}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none flex flex-col items-center"
          >
            <div className="px-2 py-0.5 rounded-full bg-dark-navy text-surface font-headline text-[10px] shadow-md whitespace-nowrap mb-0.5">
              {isTh ? 'คุณอยู่ที่นี่' : 'You'}
            </div>
            <div className="w-4 h-4 rounded-full bg-primary ring-4 ring-reward-yellow shadow-md" />
          </div>
        </div>

        {/* Bottom District Quick Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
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
                  <span className="font-title text-label-sm text-on-surface block truncate">
                    {isTh ? zone.nameTh : zone.name}
                  </span>
                  <span className="font-accent text-[11px] text-primary">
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
