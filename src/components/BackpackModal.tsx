import { useGame } from '../context/GameContext';
import { LINGUA_QUESTS } from '../data/curriculum';

interface BackpackModalProps {
  isOpen: boolean;
  onClose: () => void;
  onFastTravel: (x: number, z: number, label: string) => void;
}

export function BackpackModal({ isOpen, onClose, onFastTravel }: BackpackModalProps) {
  const { activeProfile, uiLanguage } = useGame();
  if (!isOpen) return null;

  const isTh = uiLanguage === 'th';

  const speakWord = (word: string) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(word);
      u.lang = 'en-US';
      window.speechSynthesis.speak(u);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-dark-navy/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="backpack-title"
    >
      <div className="w-full max-w-lg rounded-2xl bg-surface-container-low border-2 border-outline-variant shadow-2xl p-5 md:p-6 flex flex-col gap-4 max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-outline-variant pb-3">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-headline-md text-warning" aria-hidden="true">
              backpack
            </span>
            <h2 id="backpack-title" className="font-title text-title-lg text-on-surface">
              {isTh ? 'กระเป๋าไอเทมและสมุดคำศัพท์' : 'Explorer Backpack & Wordbook'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดกระเป๋า"
            className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        {/* Fast Travel Map */}
        <div className="flex flex-col gap-2">
          <span className="font-headline text-label-lg text-on-surface">
            {isTh ? 'แผนที่เดินทางด่วน (Fast Travel)' : 'Lingua Town Map (Fast Travel)'}
          </span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                onFastTravel(0, 3.6, 'Welcome Plaza');
                onClose();
              }}
              className="p-3 rounded-xl bg-surface-container border border-outline-variant hover:border-primary text-left flex items-center gap-2 cursor-pointer"
            >
              <span className="material-symbols-outlined text-primary" aria-hidden="true">
                location_on
              </span>
              <span className="font-label text-label-sm">Welcome Plaza</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onFastTravel(-6.2, -4.0, 'Word Academy');
                onClose();
              }}
              className="p-3 rounded-xl bg-surface-container border border-outline-variant hover:border-primary text-left flex items-center gap-2 cursor-pointer"
            >
              <span className="material-symbols-outlined text-secondary" aria-hidden="true">
                school
              </span>
              <span className="font-label text-label-sm">Word Academy (Emma)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onFastTravel(6.6, -3.5, 'Cozy Café');
                onClose();
              }}
              className="p-3 rounded-xl bg-surface-container border border-outline-variant hover:border-primary text-left flex items-center gap-2 cursor-pointer"
            >
              <span className="material-symbols-outlined text-tertiary" aria-hidden="true">
                local_cafe
              </span>
              <span className="font-label text-label-sm">Cozy Café (Leo)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onFastTravel(5.8, 5.2, 'Sunny Park');
                onClose();
              }}
              className="p-3 rounded-xl bg-surface-container border border-outline-variant hover:border-primary text-left flex items-center gap-2 cursor-pointer"
            >
              <span className="material-symbols-outlined text-secondary" aria-hidden="true">
                park
              </span>
              <span className="font-label text-label-sm">Sunny Park (Maya)</span>
            </button>
          </div>
        </div>

        {/* Learned Vocabulary Notebook */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-headline text-label-lg text-on-surface">
              {isTh ? 'สมุดคำศัพท์ของฉัน' : 'My Vocabulary Notebook'}
            </span>
            <span className="font-accent text-label-sm text-primary tabular-nums">
              {activeProfile.learnedWords.length} {isTh ? 'คำ/วลี' : 'phrases'}
            </span>
          </div>
          {activeProfile.learnedWords.length === 0 ? (
            <p className="p-3 rounded-xl bg-surface-container font-body text-body-md text-on-surface-variant">
              {isTh
                ? 'คุยกับชาวเมืองเพื่อเก็บคำศัพท์ภาษาอังกฤษเข้าสมุด!'
                : 'Talk to NPCs around Lingua Town to collect English words!'}
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {activeProfile.learnedWords.map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => speakWord(w)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary-container text-on-primary-container font-accent text-label-sm hover:brightness-95 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-sm" aria-hidden="true">
                    volume_up
                  </span>
                  <span>{w}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Quest Progress */}
        <div className="flex flex-col gap-2">
          <span className="font-headline text-label-lg text-on-surface">
            {isTh ? 'บันทึกภารกิจ' : 'Quest Log'}
          </span>
          {LINGUA_QUESTS.map((q) => {
            const done = activeProfile.completedQuests.includes(q.id);
            return (
              <div
                key={q.id}
                className="p-3 rounded-xl bg-surface-container flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <span className="font-title text-label-sm text-on-surface block truncate">
                    {isTh ? q.titleTh : q.titleEn}
                  </span>
                  <span className="font-body text-label-sm text-on-surface-variant">
                    {q.locationName}
                  </span>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full font-accent text-label-sm shrink-0 ${
                    done
                      ? 'bg-secondary-container text-on-secondary-container'
                      : 'bg-reward-container text-warning'
                  }`}
                >
                  {done ? (isTh ? 'สำเร็จ' : 'Done') : `+${q.rewardExp} EXP`}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
