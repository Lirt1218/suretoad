import { ArrowRight, Flame, Home, RotateCcw, Swords, Trophy, Wrench } from 'lucide-react';
import { Language, tx } from '../game/i18n';
import { formatTime } from '../game/storage';
import { HudSnapshot } from '../game/types';

interface ResultModalProps {
  hud: HudSnapshot;
  lang: Language;
  onNextStage: () => void;
  onRestart: () => void;
  onRespawnCheckpoint: () => void;
  onMainMenu: () => void;
  onRematchVersus?: () => void;
  onChangeOpponent?: () => void;
  onReturnEditor?: () => void;
}

export function ResultModal({
  hud,
  lang,
  onNextStage,
  onRestart,
  onRespawnCheckpoint,
  onMainMenu,
  onRematchVersus,
  onChangeOpponent,
  onReturnEditor,
}: ResultModalProps) {
  const isClear = hud.screen === 'STAGE_CLEAR';
  const isVictory = hud.screen === 'VICTORY';
  const isGameOver = hud.screen === 'GAME_OVER';
  const isVersus = hud.screen === 'VERSUS_RESULT' && hud.versus;
  const reward = isClear || isVictory ? 100 + hud.stageIndex * 60 : 0;

  if (isVersus && hud.versus) {
    const vs = hud.versus;
    const p1Win = vs.winner === 'p1';
    const title = p1Win
      ? tx(lang, '玩家 1 胜利！', 'PLAYER 1 WINS!')
      : vs.mode === 'local_2p'
      ? tx(lang, '玩家 2 胜利！', 'PLAYER 2 WINS!')
      : tx(lang, `${vs.opponentName} 胜出！`, `${vs.opponentName} WINS!`);

    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
        <div className="game-panel w-full max-w-md rounded-sm p-7 text-center">
          <Swords className={`w-10 h-10 mx-auto mb-3 ${p1Win ? 'text-amber-300' : 'text-sky-300'}`} />
          <p className="text-xs tracking-[0.2em] text-amber-200/75">{vs.arenaName}</p>
          <h2 className={`font-display text-3xl font-bold mt-1.5 ${p1Win ? 'text-amber-100' : 'text-sky-200'}`}>
            {title}
          </h2>
          <div className="flex items-center justify-center gap-6 my-6 py-4 border-y border-amber-200/15 font-mono-num">
            <div>
              <div className="text-[11px] text-amber-200/70">{tx(lang, '玩家 1', 'Player 1')}</div>
              <div className="text-3xl font-bold text-amber-300 mt-1">{vs.p1Wins}</div>
            </div>
            <div className="text-xl font-bold text-slate-500">:</div>
            <div>
              <div className="text-[11px] text-sky-200/70">{vs.opponentName}</div>
              <div className="text-3xl font-bold text-sky-300 mt-1">{vs.p2Wins}</div>
            </div>
          </div>
          <div className="flex flex-col gap-2.5">
            {onRematchVersus && (
              <button
                onClick={onRematchVersus}
                className="game-btn-primary w-full flex items-center justify-center gap-2 py-3 px-4 rounded-sm text-sm font-semibold cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{tx(lang, '再来一局', 'Rematch')}</span>
              </button>
            )}
            {onChangeOpponent && (
              <button
                onClick={onChangeOpponent}
                className="game-btn-secondary w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-sm text-sm font-medium cursor-pointer"
              >
                <Swords className="w-4 h-4 text-amber-300" />
                <span>{tx(lang, '更换对手 / 场地', 'Change Opponent / Arena')}</span>
              </button>
            )}
            <button
              onClick={onMainMenu}
              className="game-btn-secondary w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-sm text-sm font-medium cursor-pointer"
            >
              <Home className="w-4 h-4 text-amber-100/75" />
              <span>{tx(lang, '返回主菜单', 'Main Menu')}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
      <div className="game-panel w-full max-w-md rounded-sm p-7 text-center">
        {(isClear || isVictory) && (
          <Trophy className="w-10 h-10 text-amber-300 mx-auto mb-3" />
        )}
        <p className="text-xs tracking-[0.2em] text-amber-200/75">
          {hud.stageName}
        </p>
        <h2
          className={`font-display text-3xl font-bold mt-1.5 ${
            isGameOver ? 'text-rose-300' : 'text-amber-100'
          }`}
        >
          {isVictory
            ? tx(lang, '全章制霸', 'CAMPAIGN CLEARED')
            : isClear
            ? tx(lang, '关卡通过', 'STAGE CLEAR')
            : tx(lang, '已阵亡', 'YOU DIED')}
        </h2>
        {(isClear || isVictory) && !hud.isCustomTest && (
          <p className="text-xs font-mono-num text-emerald-300 mt-2">
            +{reward} {tx(lang, '翠晶', 'Shards')}
          </p>
        )}

        <div className="grid grid-cols-3 gap-3 my-6 py-4 border-y border-amber-200/15">
          <div>
            <div className="text-[11px] text-amber-100/55">{tx(lang, '用时', 'Time')}</div>
            <div className="font-mono-num text-base font-bold text-amber-100 mt-0.5">
              {formatTime(hud.elapsed)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-amber-100/55">{tx(lang, '评分', 'Score')}</div>
            <div className="font-mono-num text-base font-bold text-amber-300 mt-0.5">
              {hud.score}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-amber-100/55">{hud.genre === 'mario' ? tx(lang, '金币', 'Coins') : tx(lang, '讨伐', 'Slain')}</div>
            <div className="font-mono-num text-base font-bold text-emerald-300 mt-0.5">
              {hud.genre === 'mario' ? hud.coins : `${hud.defeatedCount}/${hud.totalEnemies}`}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          {hud.isCustomTest && onReturnEditor && (
            <button
              onClick={onReturnEditor}
              className="game-btn-primary w-full flex items-center justify-center gap-2 py-3 px-4 rounded-sm text-sm font-semibold cursor-pointer whitespace-nowrap"
            >
              <Wrench className="w-4 h-4" />
              <span>{tx(lang, '返回关卡编辑器', 'Back to Editor')}</span>
            </button>
          )}

          {!hud.isCustomTest && isClear && (
            <button
              onClick={onNextStage}
              className="game-btn-primary w-full flex items-center justify-center gap-2 py-3 px-4 rounded-sm text-sm font-semibold cursor-pointer whitespace-nowrap"
            >
              <span>{tx(lang, '前往下一关卡', 'Next Stage')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}

          {!hud.isCustomTest && isGameOver && hud.checkpointSaved && (
            <button
              onClick={onRespawnCheckpoint}
              className="game-btn-primary w-full flex items-center justify-center gap-2 py-3 px-4 rounded-sm text-sm font-semibold cursor-pointer whitespace-nowrap"
            >
              <Flame className="w-4 h-4" />
              <span>{tx(lang, '从存档篝火复活', 'Respawn at Bonfire')}</span>
            </button>
          )}

          {(isVictory || isGameOver || hud.isCustomTest) && (
            <button
              onClick={onRestart}
              className={`${!hud.isCustomTest && (isVictory || !hud.checkpointSaved) ? 'game-btn-primary' : 'game-btn-secondary'} w-full flex items-center justify-center gap-2 py-3 px-4 rounded-sm text-sm font-semibold cursor-pointer whitespace-nowrap`}
            >
              <RotateCcw className="w-4 h-4" />
              <span>{tx(lang, '重新挑战本关', 'Retry Stage')}</span>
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
