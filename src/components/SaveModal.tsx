import { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { ITEM_BY_ID } from '../game/equipment';
import { Language, tx } from '../game/i18n';
import { STAGES } from '../game/levels';
import { createEmptySave, deleteSlot, loadAllSaves, saveSlot } from '../game/storage';
import { SaveSlotData } from '../game/types';

interface SaveModalProps {
  activeSlotId: number;
  lang: Language;
  onLoadSave: (data: SaveSlotData) => void;
  onClose: () => void;
}

export function SaveModal({ activeSlotId, lang, onLoadSave, onClose }: SaveModalProps) {
  const [slots, setSlots] = useState<(SaveSlotData | null)[]>(() => loadAllSaves());

  const handleLoad = (slot: SaveSlotData) => {
    saveSlot(slot);
    onLoadSave(slot);
    onClose();
  };

  const handleNew = (slotId: number) => {
    const fresh = createEmptySave(slotId);
    saveSlot(fresh);
    setSlots(loadAllSaves());
    onLoadSave(fresh);
  };

  const handleDelete = (slotId: number) => {
    deleteSlot(slotId);
    const updated = loadAllSaves();
    setSlots(updated);
    if (slotId === activeSlotId) {
      const replacement = createEmptySave(slotId);
      saveSlot(replacement);
      onLoadSave(replacement);
      setSlots(loadAllSaves());
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
      <div className="game-panel w-full max-w-2xl rounded-sm p-6">
        <div className="flex items-center justify-between pb-4 border-b border-amber-200/15">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-amber-100">
              {tx(lang, '存档管理', 'Save Slots')}
            </h2>
            <p className="text-xs text-amber-100/65 mt-0.5">
              {tx(lang, '进度自动保存至本地浏览器，可切换或新建独立存档', 'Progress auto-saves locally. Switch or start a new save slot anytime.')}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-amber-100/75 hover:text-amber-100 hover:bg-white/10 rounded-sm cursor-pointer"
            aria-label={tx(lang, '关闭', 'Close')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col gap-3 mt-5">
          {[0, 1, 2].map((idx) => {
            const slot = slots[idx];
            const isActive = idx === activeSlotId;
            const weaponName = slot ? ITEM_BY_ID[slot.equipped.weapon]?.name ?? tx(lang, '旅者铁刃', 'Iron Blade') : '';

            return (
              <div
                key={idx}
                className={`p-4 rounded-sm border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  isActive
                    ? 'bg-amber-500/10 border-amber-300/50'
                    : 'bg-[#1a1728]/85 border-amber-200/15'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-display text-base font-bold text-amber-100">
                      {tx(lang, `存档槽 0${idx + 1}`, `Slot 0${idx + 1}`)}
                    </span>
                    {isActive && (
                      <span className="text-[11px] text-amber-300">{tx(lang, '当前使用', 'Active')}</span>
                    )}
                  </div>
                  {slot ? (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-amber-100/72 mt-1.5 font-mono-num">
                      <span>{tx(lang, '已通关', 'Cleared')} {slot.clearedStages.filter((i) => i < STAGES.length).length}/{STAGES.length}</span>
                      <span aria-hidden="true">·</span>
                      <span>{tx(lang, '翠晶', 'Shards')} {slot.coins}</span>
                      <span aria-hidden="true">·</span>
                      <span>{tx(lang, '武器：', 'Weapon: ')}{weaponName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{tx(lang, '讨伐', 'Slain')} {slot.totalDefeated}</span>
                    </div>
                  ) : (
                    <p className="text-xs text-amber-100/45 mt-1.5">{tx(lang, '空存档槽', 'Empty Slot')}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {slot ? (
                    <>
                      <button
                        onClick={() => handleLoad(slot)}
                        className={`${isActive ? 'game-btn-secondary' : 'game-btn-primary'} px-4 py-2 text-xs font-semibold rounded-sm cursor-pointer whitespace-nowrap`}
                      >
                        {isActive ? tx(lang, '已载入', 'Loaded') : tx(lang, '读取存档', 'Load')}
                      </button>
                      <button
                        onClick={() => handleDelete(idx)}
                        className="p-2 text-rose-300/80 hover:text-rose-200 hover:bg-rose-500/15 border border-rose-300/20 rounded-sm cursor-pointer"
                        title={tx(lang, '重置此存档', 'Reset Slot')}
                        aria-label={tx(lang, '重置此存档', 'Reset Slot')}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => handleNew(idx)}
                      className="game-btn-primary px-4 py-2 text-xs font-semibold rounded-sm cursor-pointer whitespace-nowrap"
                    >
                      {tx(lang, '新建存档', 'New Save')}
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
