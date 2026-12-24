import { Language, tx } from '../game/i18n';
import { StageGenre } from '../game/types';

interface TouchControlsProps {
  lang: Language;
  genre: StageGenre;
  nearPrompt: boolean;
  hasBoomerang: boolean;
  hasBombs: boolean;
  onMove: (dir: -1 | 0 | 1) => void;
  onJump: () => void;
  onAttack: () => void;
  onDash: () => void;
  onSkill1: () => void;
  onSkill2: () => void;
  onPotion: () => void;
  onBoomerang: () => void;
  onBomb: () => void;
  onInteract: () => void;
}

export function TouchControls({
  lang,
  genre,
  nearPrompt,
  hasBoomerang,
  hasBombs,
  onMove,
  onJump,
  onAttack,
  onDash,
  onSkill1,
  onSkill2,
  onPotion,
  onBoomerang,
  onBomb,
  onInteract,
}: TouchControlsProps) {
  const isMario = genre === 'mario';

  return (
    <div className="sm:hidden pointer-events-none fixed inset-x-0 bottom-0 p-3 flex items-end justify-between z-20">
      {/* D-pad */}
      <div className="pointer-events-auto flex items-center gap-2">
        <button
          onTouchStart={() => onMove(-1)}
          onTouchEnd={() => onMove(0)}
          onMouseDown={() => onMove(-1)}
          onMouseUp={() => onMove(0)}
          className="w-12 h-12 rounded-sm bg-[#151221]/75 border border-amber-200/30 text-amber-100 text-lg font-bold active:bg-amber-400/30"
          aria-label={tx(lang, '向左移动', 'Move left')}
        >
          ←
        </button>
        <button
          onTouchStart={() => onMove(1)}
          onTouchEnd={() => onMove(0)}
          onMouseDown={() => onMove(1)}
          onMouseUp={() => onMove(0)}
          className="w-12 h-12 rounded-sm bg-[#151221]/75 border border-amber-200/30 text-amber-100 text-lg font-bold active:bg-amber-400/30"
          aria-label={tx(lang, '向右移动', 'Move right')}
        >
          →
        </button>
        {nearPrompt && (
          <button
            onClick={onInteract}
            className="h-12 px-3 rounded-sm bg-amber-500/80 border border-amber-200 text-[#1a1008] text-xs font-bold active:brightness-110"
          >
            {tx(lang, '互动', 'Use')}
          </button>
        )}
      </div>

      {/* Action Buttons */}
      {isMario ? (
        <div className="pointer-events-auto flex items-center gap-1.5">
          {hasBoomerang && (
            <button
              onClick={onBoomerang}
              className="w-11 h-11 rounded-sm bg-[#142029]/82 border border-sky-300/35 text-sky-200 text-[10px] font-semibold active:bg-sky-400/30"
            >
              {tx(lang, '回旋镖', 'Rang')}
            </button>
          )}
          {hasBombs && (
            <button
              onClick={onBomb}
              className="w-11 h-11 rounded-sm bg-[#291b14]/82 border border-orange-300/35 text-orange-200 text-[11px] font-semibold active:bg-orange-400/30"
            >
              {tx(lang, '炸弹', 'Bomb')}
            </button>
          )}
          <button
            onClick={onAttack}
            className="w-12 h-12 rounded-sm bg-orange-500/75 border border-orange-200 text-[#1a1008] text-xs font-bold active:brightness-110"
          >
            {tx(lang, '攻击', 'Hit')}
          </button>
          <button
            onClick={onJump}
            className="w-14 h-14 rounded-sm bg-amber-500/85 border border-amber-200 text-[#1a1008] text-sm font-bold active:brightness-110"
          >
            {tx(lang, '跳跃', 'Jump')}
          </button>
        </div>
      ) : (
        <div className="pointer-events-auto grid grid-cols-3 gap-1.5">
          {hasBoomerang ? (
            <button
              onClick={onBoomerang}
              className="w-11 h-11 rounded-sm bg-[#142029]/82 border border-sky-300/35 text-sky-200 text-[11px] font-semibold active:bg-sky-400/30"
            >
              {tx(lang, '回旋镖', 'Rang')}
            </button>
          ) : (
            <button
              onClick={onSkill1}
              className="w-11 h-11 rounded-sm bg-[#162320]/82 border border-emerald-300/35 text-emerald-200 text-xs font-semibold active:bg-emerald-400/30"
            >
              {tx(lang, '剑气', 'Wave')}
            </button>
          )}
          {hasBombs ? (
            <button
              onClick={onBomb}
              className="w-11 h-11 rounded-sm bg-[#291b14]/82 border border-orange-300/35 text-orange-200 text-xs font-semibold active:bg-orange-400/30"
            >
              {tx(lang, '炸弹', 'Bomb')}
            </button>
          ) : (
            <button
              onClick={onSkill2}
              className="w-11 h-11 rounded-sm bg-[#211c14]/82 border border-amber-300/35 text-amber-200 text-xs font-semibold active:bg-amber-400/30"
            >
              {tx(lang, '回旋', 'Spin')}
            </button>
          )}
          <button
            onClick={onPotion}
            className="w-11 h-11 rounded-sm bg-[#16211e]/80 border border-emerald-300/35 text-emerald-200 text-xs font-semibold active:bg-emerald-400/30"
          >
            {tx(lang, '药剂', 'Heal')}
          </button>
          <button
            onClick={onDash}
            className="w-11 h-11 rounded-sm bg-[#141a26]/80 border border-sky-300/35 text-sky-200 text-xs font-semibold active:bg-sky-400/30"
          >
            {tx(lang, '闪避', 'Dash')}
          </button>
          <button
            onClick={onJump}
            className="w-11 h-11 rounded-sm bg-[#151221]/85 border border-amber-200/40 text-amber-100 text-xs font-semibold active:bg-amber-400/30"
          >
            {tx(lang, '跳跃', 'Jump')}
          </button>
          <button
            onClick={onAttack}
            className="w-11 h-11 rounded-sm bg-amber-500/80 border border-amber-200 text-[#1a1008] text-xs font-bold active:brightness-110"
          >
            {tx(lang, '斩击', 'Slash')}
          </button>
        </div>
      )}
    </div>
  );
}
