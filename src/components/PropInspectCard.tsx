import { EasyListenBar } from './EasyListenBar';
import { useGame } from '../context/GameContext';
import type { WorldPropDefinition } from '../types/game';

interface PropInspectCardProps {
  prop: WorldPropDefinition | null;
  wasNewDiscovery: boolean;
  onClose: () => void;
}

export function PropInspectCard({ prop, wasNewDiscovery, onClose }: PropInspectCardProps) {
  const { uiLanguage } = useGame();
  if (!prop) return null;
  const isTh = uiLanguage === 'th';

  return (
    <div
      className="fixed inset-0 z-40 bg-dark-navy/45 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="prop-inspect-title"
    >
      <div className="w-full max-w-md rounded-3xl glass-panel border-2 border-secondary-mint/80 p-5 flex flex-col gap-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="font-label text-label-sm text-secondary">
              {isTh ? 'สำรวจคำศัพท์รอบเมือง' : 'Lingua Town Object Discovery'}
            </span>
            <h3 id="prop-inspect-title" className="font-title text-headline-md text-on-surface mt-0.5">
              {prop.wordEn} · {prop.wordTh}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isTh ? 'ปิดการ์ดคำศัพท์' : 'Close vocabulary card'}
            className="w-10 h-10 rounded-full bg-surface-container hover:bg-surface-container-high flex items-center justify-center shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <EasyListenBar
          text={prop.wordEn}
          meaningTh={prop.wordTh}
          phonetic={prop.phonetic}
          karaokeTh={prop.karaokeTh}
          labelTh="ฟังคำศัพท์"
          labelEn="Hear Word"
        />

        <div className="rounded-xl bg-surface-container p-3.5 flex flex-col gap-1.5">
          <span className="font-headline text-label-sm text-primary">
            {isTh ? 'ตัวอย่างประโยคใช้งาน:' : 'Example Sentence:'}
          </span>
          <EasyListenBar
            text={prop.exampleEn}
            meaningTh={prop.exampleTh}
            toneTag={isTh ? 'ตัวอย่างจริง' : 'In Context'}
            labelTh="ฟังประโยค"
            labelEn="Hear Sentence"
            compact
          />
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <span className="font-accent text-label-sm text-warning tabular-nums">
            {wasNewDiscovery
              ? isTh
                ? `ค้นพบใหม่! +${prop.rewardExp} EXP · +${prop.rewardCoins} Coins`
                : `New Discovery! +${prop.rewardExp} EXP · +${prop.rewardCoins} Coins`
              : isTh
              ? 'บันทึกเข้าสมุดคำศัพท์และ Flashcard แล้ว'
              : 'Saved in Wordbook & Flashcards'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 px-5 py-2 rounded-full bg-secondary text-on-secondary font-headline text-label-lg cursor-pointer"
          >
            {isTh ? 'สำรวจต่อ' : 'Keep Exploring'}
          </button>
        </div>
      </div>
    </div>
  );
}
