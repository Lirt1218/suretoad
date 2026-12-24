import { Globe, Home, Play, RotateCcw, Save, Wrench } from 'lucide-react';
import { Language, tx } from '../game/i18n';

interface PauseModalProps {
  stageName: string;
  lang: Language;
  onToggleLang: () => void;
  onResume: () => void;
  onRestart: () => void;
  onOpenSaves: () => void;
  onMainMenu: () => void;
  onReturnEditor?: () => void;
}

export function PauseModal({
  stageName,
  lang,
  onToggleLang,
  onResume,
  onRestart,
  onOpenSaves,
  onMainMenu,
  onReturnEditor,
}: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/68 backdrop-blur-xs">
      <div className="game-panel w-full max-w-sm rounded-sm p-6 text-center">
        <p className="text-xs text-amber-200/70 tracking-widest">{stageName}</p>
        <h2 className="font-display text-2xl font-bold text-amber-100 mt-1 mb-6">
          {tx(lang, '游戏暂停', 'PAUSED')}
        </h2>

        <div className="flex flex-col gap-2.5">
          <button
            onClick={onResume}
            className="game-btn-primary w-full flex items-center justify-center gap-2 py-3 px-4 rounded-sm text-sm font-semibold cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{tx(lang, '继续冒险', 'Resume')}</span>
          </button>
          <button
            onClick={onRestart}
            className="game-btn-secondary w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-sm text-sm font-medium cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4 text-amber-200" />
            <span>{tx(lang, '重新开始本关', 'Restart Stage')}</span>
          </button>
          <button
            onClick={onOpenSaves}
            className="game-btn-secondary w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-sm text-sm font-medium cursor-pointer whitespace-nowrap"
          >
            <Save className="w-4 h-4 text-amber-200" />
            <span>{tx(lang, '存档管理', 'Save Slots')}</span>
          </button>
          <button
            onClick={onToggleLang}
            className="game-btn-secondary w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-sm text-sm font-medium cursor-pointer whitespace-nowrap"
          >
            <Globe className="w-4 h-4 text-amber-300" />
            <span>{lang === 'zh' ? 'Language: English' : '语言：简体中文'}</span>
          </button>
          {onReturnEditor && (
            <button
              onClick={onReturnEditor}
              className="game-btn-secondary w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-sm text-sm font-bold text-sky-200 border-sky-400/40 cursor-pointer whitespace-nowrap"
            >
              <Wrench className="w-4 h-4 text-sky-300" />
              <span>{tx(lang, '返回关卡编辑器', 'Back to Editor')}</span>
            </button>
          )}
          <button
            onClick={onMainMenu}
            className="game-btn-secondary w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-sm text-sm font-medium cursor-pointer whitespace-nowrap"
          >
            <Home className="w-4 h-4 text-amber-100/75" />
            <span>{tx(lang, '返回主菜单', 'Main Menu')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
