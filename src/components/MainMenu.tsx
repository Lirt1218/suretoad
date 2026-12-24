import { Flame, Gem, Globe, Map, Play, Save, Swords, Volume2, VolumeX, Wrench } from 'lucide-react';
import { Language, tx } from '../game/i18n';
import { STAGES } from '../game/levels';
import { SaveSlotData } from '../game/types';

interface MainMenuProps {
  save: SaveSlotData;
  muted: boolean;
  lang: Language;
  onToggleLang: () => void;
  onStart: () => void;
  onStartSoulTrial: () => void;
  onOpenLevels: () => void;
  onOpenSaves: () => void;
  onOpenVersus: () => void;
  onOpenEditor: () => void;
  onToggleMute: () => void;
}

const MARIO_COLORS = ['#fbd000', '#e52521', '#43b047', '#049cd8'];

function MarioWord({ word, offset = 0 }: { word: string; offset?: number }) {
  return (
    <span className="inline-block whitespace-nowrap">
      {word.split('').map((ch, i) => (
        <span
          key={i}
          className="mario-letter"
          style={{ color: MARIO_COLORS[(i + offset) % MARIO_COLORS.length] }}
        >
          {ch}
        </span>
      ))}
    </span>
  );
}

export function MainMenu({
  save,
  muted,
  lang,
  onToggleLang,
  onStart,
  onStartSoulTrial,
  onOpenLevels,
  onOpenSaves,
  onOpenVersus,
  onOpenEditor,
  onToggleMute,
}: MainMenuProps) {
  const totalStages = STAGES.length;
  const clearedCount = save.clearedStages.filter((i) => i < totalStages).length;
  const hasProgress = clearedCount > 0 || save.unlockedStage > 0;

  return (
    <div className="absolute inset-0 flex flex-col justify-between p-6 sm:p-10 bg-gradient-to-b from-[#100d1c]/55 via-[#100d1c]/28 to-[#0c0a14]/78">
      {/* Top quiet utility bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 text-xs font-mono-num text-amber-100/85">
          <span className="flex items-center gap-1.5 text-emerald-300 font-semibold whitespace-nowrap">
            <Gem className="w-3.5 h-3.5" />
            {save.coins}
          </span>
          <span aria-hidden="true" className="text-amber-100/35">·</span>
          <span className="whitespace-nowrap">{tx(lang, `槽位 ${save.slotId + 1}`, `Slot ${save.slotId + 1}`)}</span>
          <span aria-hidden="true" className="text-amber-100/35">·</span>
          <span className="whitespace-nowrap">{clearedCount}/{totalStages}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onToggleLang}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-100/90 game-btn-secondary rounded-sm cursor-pointer whitespace-nowrap"
          >
            <Globe className="w-3.5 h-3.5 text-amber-300" />
            <span>{lang === 'zh' ? 'EN' : '中文'}</span>
          </button>
          <button
            onClick={onToggleMute}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-100/90 game-btn-secondary rounded-sm cursor-pointer whitespace-nowrap"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            <span>{muted ? tx(lang, '静音', 'Muted') : tx(lang, '声音', 'Sound')}</span>
          </button>
        </div>
      </div>

      {/* Center focal anchor: Super Mario-style title plaque & actions */}
      <div className="flex flex-col items-center text-center max-w-3xl mx-auto my-auto">
        <div className="mario-title-plaque rounded-md px-6 py-5 sm:px-10 sm:py-6 mb-9">
          <span className="mario-title-bolt absolute top-2 left-2" />
          <span className="mario-title-bolt absolute top-2 right-2" />
          <span className="mario-title-bolt absolute bottom-2 left-2" />
          <span className="mario-title-bolt absolute bottom-2 right-2" />
          <h1 className="mario-title-text text-xl sm:text-3xl md:text-4xl font-bold select-none">
            <div className="mb-2 sm:mb-2.5">
              <MarioWord word="SUPER" offset={0} />
            </div>
            <div className="mb-2 sm:mb-2.5">
              <MarioWord word="CROSSOVER" offset={2} />
            </div>
            <div>
              <MarioWord word="BUS." offset={1} />
            </div>
          </h1>
        </div>

        <div className="flex flex-col items-center gap-2.5 w-full max-w-xs">
          <button
            onClick={onStart}
            className="game-btn-primary w-full flex items-center justify-center gap-2 py-3.5 px-6 rounded-sm text-sm sm:text-base font-display font-bold tracking-wider cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{hasProgress ? tx(lang, '继续游戏', 'Continue') : tx(lang, '开始游戏', 'Start Game')}</span>
          </button>

          <button
            onClick={onStartSoulTrial}
            className="game-btn-crimson w-full flex items-center justify-center gap-2 py-3 px-6 rounded-sm text-sm sm:text-base font-display font-bold tracking-wider cursor-pointer whitespace-nowrap"
          >
            <Flame className="w-4 h-4 fill-current" />
            <span>{tx(lang, '魂之试炼', 'Soul Trial')}</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5 w-full pt-1">
            <button
              onClick={onOpenVersus}
              className="game-btn-secondary flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-sm text-xs font-bold text-amber-200 border-amber-400/35 hover:border-amber-300/70 cursor-pointer whitespace-nowrap"
            >
              <Swords className="w-3.5 h-3.5 text-amber-400" />
              <span>{tx(lang, '对战模式', 'Versus')}</span>
            </button>
            <button
              onClick={onOpenEditor}
              className="game-btn-secondary flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-sm text-xs font-bold text-sky-200 border-sky-400/35 hover:border-sky-300/70 cursor-pointer whitespace-nowrap"
            >
              <Wrench className="w-3.5 h-3.5 text-sky-300" />
              <span>{tx(lang, '关卡编辑器', 'Editor')}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 w-full">
            <button
              onClick={onOpenLevels}
              className="game-btn-secondary flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-sm text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Map className="w-3.5 h-3.5 text-amber-300" />
              <span>{tx(lang, '关卡', 'Stages')}</span>
            </button>
            <button
              onClick={onOpenSaves}
              className="game-btn-secondary flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-sm text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5 text-amber-300" />
              <span>{tx(lang, '存档', 'Saves')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom ultra-compact key legend */}
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] font-mono-num text-amber-100/70">
        <span>A/D</span>
        <span aria-hidden="true" className="text-amber-100/30">·</span>
        <span>Space {tx(lang, '跳', 'Jump')}</span>
        <span aria-hidden="true" className="text-amber-100/30">·</span>
        <span>J {tx(lang, '攻', 'Atk')}</span>
        <span aria-hidden="true" className="text-amber-100/30">·</span>
        <span>K {tx(lang, '闪', 'Roll')}</span>
        <span aria-hidden="true" className="text-amber-100/30">·</span>
        <span>U/I {tx(lang, '技', 'Skill')}</span>
        <span aria-hidden="true" className="text-amber-100/30">·</span>
        <span>F/G {tx(lang, '道具', 'Tool')}</span>
        <span aria-hidden="true" className="text-amber-100/30">·</span>
        <span>W/E {tx(lang, '门', 'Door')}</span>
      </div>
    </div>
  );
}
