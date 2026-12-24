import { Check, Lock, Play, X } from 'lucide-react';
import {
  Language,
  localizeBossName,
  localizeStageName,
  localizeStageSubtitle,
  tx,
} from '../game/i18n';
import { STAGES } from '../game/levels';
import { formatTime } from '../game/storage';
import { SaveSlotData } from '../game/types';

interface LevelSelectModalProps {
  save: SaveSlotData;
  lang: Language;
  onSelectStage: (index: number) => void;
  onClose: () => void;
}

export function LevelSelectModal({ save, lang, onSelectStage, onClose }: LevelSelectModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/72 backdrop-blur-xs">
      <div className="game-panel w-full max-w-4xl rounded-sm p-6 max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between pb-4 border-b border-amber-200/15">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-amber-100">
              {tx(lang, '关卡选择', 'Stage Select')}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-amber-100/75 hover:text-amber-100 hover:bg-white/10 rounded-sm cursor-pointer transition-colors"
            aria-label={tx(lang, '关闭', 'Close')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-5 overflow-y-auto game-scroll pr-1">
          {STAGES.map((st) => {
            const allCleared = save.clearedStages.filter((i) => i < STAGES.length).length >= STAGES.length;
            const unlocked = allCleared || st.index <= save.unlockedStage;
            const cleared = save.clearedStages.includes(st.index);
            const bestTime = save.bestTimes[st.index];
            const bestScore = save.bestScores[st.index];
            const name = localizeStageName(lang, st.id, st.name);
            const subtitle = localizeStageSubtitle(lang, st.id, st.subtitle);

            return (
              <div
                key={st.id}
                className={`flex flex-col border rounded-sm overflow-hidden transition-colors ${
                  unlocked
                    ? 'border-amber-200/25 bg-[#1b1829]/90 hover:border-amber-300/60'
                    : 'border-white/10 bg-[#13111d]/75 opacity-65'
                }`}
              >
                <div className="relative aspect-video w-full bg-gradient-to-br from-[#2a223d] via-[#1c1a2e] to-[#472d28] overflow-hidden">
                  <img
                    src={st.previewImage}
                    alt={name}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-cover ${unlocked ? '' : 'grayscale opacity-50'}`}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#14111f] via-transparent to-transparent" />
                  <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between text-xs">
                    <span className="font-mono-num text-amber-200/90">
                      0{st.index + 1} · {st.genre === 'souls' ? tx(lang, '魂系试炼', 'Souls') : st.genre === 'dungeon' ? tx(lang, '解谜地城', 'Dungeon') : tx(lang, '经典致敬', 'Classic')}
                    </span>
                    {cleared ? (
                      <span className="flex items-center gap-1 text-emerald-300 font-medium">
                        <Check className="w-3.5 h-3.5" />
                        {tx(lang, '已通关', 'Cleared')}
                      </span>
                    ) : !unlocked ? (
                      <span className="flex items-center gap-1 text-amber-100/70">
                        <Lock className="w-3.5 h-3.5" />
                        {tx(lang, '未解锁', 'Locked')}
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="p-4 flex flex-col flex-1 justify-between gap-4">
                  <div>
                    <h3 className="font-display text-lg font-bold text-amber-50">{name}</h3>
                    <p className="text-xs text-amber-100/70 mt-1">{subtitle}</p>
                    <p className="text-xs text-amber-200/80 mt-2">
                      {st.boss
                        ? tx(
                            lang,
                            `首领：${localizeBossName(lang, st.boss.id, st.boss.name)}（${st.boss.phases} 阶段）`,
                            `Boss: ${localizeBossName(lang, st.boss.id, st.boss.name)} (${st.boss.phases} Phases)`
                          )
                        : tx(lang, '通关目标：冲顶旗杆并抵达城堡', 'Goal: Reach the flagpole & castle')}
                    </p>
                    {(bestTime || bestScore) && (
                      <p className="text-[11px] font-mono-num text-amber-100/60 mt-2">
                        {tx(lang, '最佳', 'Best')} {bestTime ? formatTime(bestTime) : '--:--'} · {bestScore ?? 0} {tx(lang, '分', 'pts')}
                      </p>
                    )}
                  </div>

                  <button
                    disabled={!unlocked}
                    onClick={() => onSelectStage(st.index)}
                    className={`w-full flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-sm text-xs font-semibold whitespace-nowrap ${
                      unlocked
                        ? 'game-btn-primary cursor-pointer'
                        : 'bg-white/5 text-white/35 border border-white/10 cursor-not-allowed'
                    }`}
                  >
                    {unlocked ? <Play className="w-3.5 h-3.5 fill-current" /> : <Lock className="w-3.5 h-3.5" />}
                    <span>
                      {unlocked
                        ? cleared
                          ? tx(lang, '再次挑战', 'Replay')
                          : tx(lang, '进入关卡', 'Enter Stage')
                        : tx(lang, '需通关前一幕', 'Clear Previous')}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
