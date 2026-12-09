import { useState } from 'react';
import { useGame } from '../context/GameContext';
import { SHOP_ITEMS } from '../data/assets';
import type {
  AccessoryId,
  AvatarPoseId,
  OutfitStyleId,
  ShopCategory,
  ShopItemDefinition,
} from '../types/game';

interface ShopModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ShopModal({ isOpen, onClose }: ShopModalProps) {
  const { activeProfile, purchaseShopItem, equipAppearancePatch, uiLanguage, showToast } =
    useGame();
  const [filter, setFilter] = useState<'all' | ShopCategory>('all');

  if (!isOpen) return null;
  const isTh = uiLanguage === 'th';

  const visibleItems =
    filter === 'all' ? SHOP_ITEMS : SHOP_ITEMS.filter((item) => item.category === filter);

  const isEquipped = (item: ShopItemDefinition): boolean => {
    if (item.category === 'outfit') {
      return activeProfile.appearance.outfitStyle === (item.itemKey as OutfitStyleId);
    }
    if (item.category === 'accessory') {
      return activeProfile.appearance.accessory === (item.itemKey as AccessoryId);
    }
    return activeProfile.appearance.pose === (item.itemKey as AvatarPoseId);
  };

  const handleEquip = (item: ShopItemDefinition) => {
    if (item.category === 'outfit') {
      equipAppearancePatch({
        outfitStyle: item.itemKey as OutfitStyleId,
        ...(item.accentColor ? { outfitColor: item.accentColor } : {}),
      });
    } else if (item.category === 'accessory') {
      equipAppearancePatch({ accessory: item.itemKey as AccessoryId });
    } else {
      equipAppearancePatch({ pose: item.itemKey as AvatarPoseId });
    }
    showToast(
      isTh ? `สวมใส่ "${item.nameTh}" เรียบร้อย!` : `Equipped "${item.nameEn}"!`
    );
  };

  const handleBuy = (item: ShopItemDefinition) => {
    const res = purchaseShopItem(item);
    showToast(res.message);
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-dark-navy/45 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shop-modal-title"
    >
      <div className="w-full max-w-2xl rounded-3xl glass-panel border-2 border-reward-yellow/80 p-5 md:p-6 flex flex-col gap-4 max-h-[88vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-outline-variant pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="material-symbols-outlined text-headline-md text-warning"
              aria-hidden="true"
            >
              storefront
            </span>
            <div className="min-w-0">
              <h2 id="shop-modal-title" className="font-title text-title-lg text-on-surface truncate">
                {isTh ? 'ร้านค้าแฟชั่น Lingua Boutique' : 'Lingua Boutique Coin Shop'}
              </h2>
              <p className="font-body text-label-sm text-on-surface-variant">
                {isTh
                  ? 'นำเหรียญจากการทำภารกิจและสำรวจเมืองมาแลกชุดและท่าทางใหม่'
                  : 'Spend Coins earned from quests and props on new 3D gear & poses'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-reward-container text-warning font-accent text-title-md tabular-nums">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                monetization_on
              </span>
              <span>{activeProfile.coins}</span>
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label={isTh ? 'ปิดร้านค้า' : 'Close shop'}
              className="w-10 h-10 rounded-full bg-surface-container hover:bg-surface-container-high flex items-center justify-center cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                close
              </span>
            </button>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-surface-container border border-outline-variant">
          {(
            [
              { id: 'all', th: 'ทั้งหมด', en: 'All Items' },
              { id: 'outfit', th: 'ชุดแต่งตัว', en: 'Outfits' },
              { id: 'accessory', th: 'เครื่องประดับ', en: 'Accessories' },
              { id: 'pose', th: 'ท่าทาง 3D', en: '3D Poses' },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`flex-1 min-h-9 px-3 py-1.5 rounded-lg font-headline text-label-sm whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {isTh ? tab.th : tab.en}
              </button>
            );
          })}
        </div>

        {/* Item Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {visibleItems.map((item) => {
            const owned = activeProfile.unlockedItems.includes(item.id);
            const equipped = isEquipped(item);
            const canAfford = activeProfile.coins >= item.price;

            return (
              <div
                key={item.id}
                className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                  equipped
                    ? 'border-secondary bg-mint-container/35'
                    : 'border-outline-variant bg-surface-container'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-xl bg-surface-container-low border border-outline-variant flex items-center justify-center shrink-0">
                    <span
                      className="material-symbols-outlined text-headline-md text-primary"
                      aria-hidden="true"
                    >
                      {item.icon}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-title text-title-md text-on-surface truncate">
                        {isTh ? item.nameTh : item.nameEn}
                      </h3>
                    </div>
                    <p className="font-body text-label-sm text-on-surface-variant mt-0.5">
                      {isTh ? item.descTh : item.descEn}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-outline-variant/60">
                  <span className="font-accent text-label-sm text-warning tabular-nums">
                    {owned
                      ? equipped
                        ? isTh
                          ? 'กำลังสวมใส่'
                          : 'Equipped'
                        : isTh
                        ? 'ปลดล็อกแล้ว'
                        : 'Owned'
                      : `${item.price} Coins`}
                  </span>

                  {owned ? (
                    <button
                      type="button"
                      disabled={equipped}
                      onClick={() => handleEquip(item)}
                      className={`min-h-9 px-4 py-1.5 rounded-full font-headline text-label-sm whitespace-nowrap cursor-pointer ${
                        equipped
                          ? 'bg-secondary-container text-on-secondary-container cursor-default'
                          : 'bg-secondary text-on-secondary hover:brightness-110'
                      }`}
                    >
                      {equipped
                        ? isTh
                          ? 'สวมใส่อยู่'
                          : 'Equipped'
                        : isTh
                        ? 'สวมใส่เลย'
                        : 'Equip Now'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleBuy(item)}
                      className={`min-h-9 px-4 py-1.5 rounded-full font-headline text-label-sm whitespace-nowrap cursor-pointer ${
                        canAfford
                          ? 'bg-primary text-on-primary hover:brightness-110'
                          : 'bg-surface-container-high text-on-surface-variant hover:bg-coral-container'
                      }`}
                    >
                      {canAfford
                        ? isTh
                          ? `ซื้อ (${item.price})`
                          : `Buy (${item.price})`
                        : isTh
                        ? `เหรียญไม่พอ (${item.price})`
                        : `Need ${item.price}`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
