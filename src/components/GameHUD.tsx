import { Bomb, Flame, FlaskConical, Gem, Heart, Key, Pause, RotateCw, Sparkles, Volume2, VolumeX, Wrench } from 'lucide-react';
import { Language, tx } from '../game/i18n';
import { formatTime } from '../game/storage';
import { HudSnapshot } from '../game/types';

interface GameHUDProps {
  hud: HudSnapshot;
  lang: Language;
  onPause: () => void;
  onToggleMute: () => void;
  onUsePotion: () => void;
  onSkill1: () => void;
  onSkill2: () => void;
  onDash: () => void;
  onBoomerang: () => void;
  onBomb: () => void;
  onInteract: () => void;
  onReturnEditor?: () => void;
}

export function GameHUD({
  hud,
  lang,
  onPause,
  onToggleMute,
  onUsePotion,
  onSkill1,
  onSkill2,
  onDash,
  onBoomerang,
  onBomb,
  onInteract,
  onReturnEditor,
}: GameHUDProps) {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const enPct = Math.max(0, Math.min(100, (hud.energy / Math.max(1, hud.maxEnergy)) * 100));
  const bossPct = hud.boss ? Math.max(0, Math.min(100, (hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100)) : 0;

  const isSouls = hud.genre === 'souls';
  const isDungeon = hud.genre === 'dungeon';
  const isMario = hud.genre === 'mario';

  const powerLabel =
    hud.marioPower === 'fire'
      ? tx(lang, '烈焰花', 'Fire Flower')
      : hud.marioPower === 'super'
      ? tx(lang, '超级形态', 'Super')
      : tx(lang, '常规形态', 'Normal');

  const showRoomName = hud.roomName && hud.roomName !== hud.stageName;

  const vs = hud.versus;
  const vsP2Pct = vs ? Math.max(0, Math.min(100, (vs.p2Hp / Math.max(1, vs.p2MaxHp)) * 100)) : 0;
  const vsP2EnPct = vs ? Math.max(0, Math.min(100, (vs.p2Energy / Math.max(1, vs.p2MaxEnergy)) * 100)) : 0;

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-4 sm:p-5">
      {/* Versus Top VS Header */}
      {vs ? (
        <div className="flex flex-col gap-2">
          <div className="flex items-start justify-between gap-3">
            {/* P1 Side */}
            <div className="flex-1 max-w-sm">
              <div className="mb-1 flex items-center justify-between text-xs font-bold text-amber-200 drop-shadow">
                <span className="flex items-center gap-2">
                  <span>{tx(lang, '玩家 1 (P1)', 'Player 1 (P1)')}</span>
                  <span className="flex gap-1">
                    {Array.from({ length: vs.roundsToWin }).map((_, i) => (
                      <span key={i} className={`h-2.5 w-2.5 rounded-full border border-amber-300 ${i < vs.p1Wins ? 'bg-amber-400' : 'bg-black/50'}`} />
                    ))}
                  </span>
                </span>
                {vs.isSmash ? (
                  <span className="font-mono-num text-lg font-black text-orange-300">{hud.knockbackPct ?? 0}%</span>
                ) : (
                  <span className="font-mono-num">{hud.hp}/{hud.maxHp}</span>
                )}
              </div>
              {!vs.isSmash && (
                <div className="h-4 w-full overflow-hidden rounded-xs border border-amber-300/45 bg-black/75">
                  <div className="h-full bg-gradient-to-r from-rose-600 via-amber-500 to-amber-300 transition-[width] duration-100" style={{ width: `${hpPct}%` }} />
                </div>
              )}
              <div className="mt-1 h-2 w-4/5 overflow-hidden rounded-xs border border-sky-200/25 bg-black/70">
                <div className="h-full bg-sky-400 transition-[width] duration-100" style={{ width: `${enPct}%` }} />
              </div>
            </div>

            {/* Center Round Info + Quick Controls */}
            <div className="flex flex-col items-center gap-1.5 px-2">
              <div className="rounded border border-amber-300/35 bg-black/70 px-3 py-1 text-center text-xs font-bold text-amber-200 whitespace-nowrap">
                {vs.isOnline && vs.onlineRoomCode
                  ? tx(lang, `联机房 ${vs.onlineRoomCode} · 第 ${vs.round} 局`, `Room ${vs.onlineRoomCode} · R${vs.round}`)
                  : vs.isDummy
                  ? tx(lang, `稻草人练习 · 总伤 ${vs.dummyTotalDmg ?? 0} · DPS ${vs.dummyDps ?? 0}`, `Dummy · Total ${vs.dummyTotalDmg ?? 0} · DPS ${vs.dummyDps ?? 0}`)
                  : vs.isWatch
                  ? tx(lang, `斗蛐蛐观战 · 第 ${vs.round} 局`, `CPU Watch · R${vs.round}`)
                  : vs.crusadeIndex && vs.crusadeTotal
                  ? tx(lang, `${vs.isSmash ? '击飞讨伐' : '讨伐'} ${vs.crusadeIndex}/${vs.crusadeTotal} · 第 ${vs.round} 局`, `${vs.isSmash ? 'Ring-Out' : 'Gauntlet'} ${vs.crusadeIndex}/${vs.crusadeTotal} · R${vs.round}`)
                  : vs.isSmash
                  ? tx(lang, `击飞赛 R${vs.round} · ${vs.arenaName}`, `Ring-Out R${vs.round} · ${vs.arenaName}`)
                  : tx(lang, `第 ${vs.round} 回合 · ${vs.arenaName}`, `Round ${vs.round} · ${vs.arenaName}`)}
              </div>
              <div className="pointer-events-auto flex items-center gap-1.5">
                <button
                  onClick={onToggleMute}
                  className="rounded-sm border border-amber-200/25 bg-[#151221]/85 p-1.5 text-amber-100 hover:border-amber-300/60 cursor-pointer"
                  aria-label={tx(lang, '静音', 'Mute')}
                >
                  {hud.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                </button>
                <button
                  onClick={onPause}
                  className="rounded-sm border border-amber-200/25 bg-[#151221]/85 px-2.5 py-1 text-[11px] font-medium text-amber-100 hover:border-amber-300/60 cursor-pointer"
                >
                  {tx(lang, '暂停', 'Pause')}
                </button>
              </div>
            </div>

            {/* P2 / CPU Side */}
            <div className="flex-1 max-w-sm">
              <div className="mb-1 flex items-center justify-between text-xs font-bold text-sky-200 drop-shadow">
                {vs.isSmash ? (
                  <span className="font-mono-num text-lg font-black text-sky-300">{vs.p2KnockbackPct ?? 0}%</span>
                ) : (
                  <span className="font-mono-num">{vs.p2Hp}/{vs.p2MaxHp}</span>
                )}
                <span className="flex items-center gap-2">
                  <span className="flex gap-1">
                    {Array.from({ length: vs.roundsToWin }).map((_, i) => (
                      <span key={i} className={`h-2.5 w-2.5 rounded-full border border-sky-300 ${i < vs.p2Wins ? 'bg-sky-400' : 'bg-black/50'}`} />
                    ))}
                  </span>
                  <span className="truncate">{vs.opponentName}</span>
                </span>
              </div>
              {!vs.isSmash && (
                <div className="h-4 w-full overflow-hidden rounded-xs border border-sky-300/45 bg-black/75">
                  <div className="ml-auto h-full bg-gradient-to-l from-indigo-600 via-sky-500 to-cyan-300 transition-[width] duration-100" style={{ width: `${vsP2Pct}%` }} />
                </div>
              )}
              {(vs.mode === 'cpu_fighter' || vs.mode === 'local_2p' || vs.isSmash) && (
                <div className="mt-1 ml-auto h-2 w-4/5 overflow-hidden rounded-xs border border-sky-200/25 bg-black/70">
                  <div className="ml-auto h-full bg-cyan-400 transition-[width] duration-100" style={{ width: `${vsP2EnPct}%` }} />
                </div>
              )}
            </div>
          </div>

          {vs.banner && (
            <div className="pointer-events-none fixed left-1/2 top-20 -translate-x-1/2 z-20 rounded-sm border border-amber-300/60 bg-[#120e1a]/90 px-6 py-2 text-lg sm:text-2xl font-display font-bold tracking-wider text-amber-200 shadow-2xl whitespace-nowrap">
              {vs.banner}
            </div>
          )}
        </div>
      ) : (
      /* Top Bar */
      <div className="flex items-start justify-between gap-4">
        {/* Left: Player Vital Gauges */}
        <div className="flex flex-col gap-1.5 min-w-[205px] sm:min-w-[252px]">
          <div className="flex items-center justify-between gap-3 text-xs text-amber-100/95">
            <div className="flex items-baseline gap-1.5 min-w-0">
              <span className="font-display tracking-wide font-semibold whitespace-nowrap drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
                {hud.stageName}
              </span>
              {hud.soulTrial && (
                <span className="text-[11px] font-bold text-rose-400 tracking-wider whitespace-nowrap drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
                  · {tx(lang, '魂之试炼', 'SOUL TRIAL')}
                </span>
              )}
              {showRoomName && (
                <span className="text-[11px] text-amber-200/80 whitespace-nowrap truncate drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">
                  · {hud.roomName}
                </span>
              )}
            </div>
            <span className="font-mono-num text-[11px] text-amber-100/80 whitespace-nowrap drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">
              {formatTime(hud.elapsed)} · {hud.score}
            </span>
          </div>

          {/* HP Bar */}
          <div className="relative h-3.5 w-full bg-[#120e1a]/90 border border-amber-200/30 rounded-xs overflow-hidden shadow">
            <div
              className="h-full bg-gradient-to-r from-[#b82d38] via-[#d9444a] to-[#f07167] transition-[width] duration-150"
              style={{ width: `${hpPct}%` }}
            />
            <span className="absolute inset-0 flex items-center justify-between px-2 text-[10px] font-mono-num font-bold text-white drop-shadow">
              <span>{tx(lang, '生命', 'HP')}</span>
              <span>
                {hud.hp}/{hud.maxHp}
              </span>
            </span>
          </div>

          {/* Stamina is now a BotW-style circular wheel rendered beside the player on canvas! */}

          {/* Energy Bar (Souls & Dungeon) */}
          {!isMario && (
            <div className="relative h-2 w-4/5 bg-[#120e1a]/90 border border-sky-200/25 rounded-xs overflow-hidden shadow">
              <div
                className="h-full bg-gradient-to-r from-[#2e6aa8] via-[#4aa3e0] to-[#7ed6ff] transition-[width] duration-100"
                style={{ width: `${enPct}%` }}
              />
              <span className="absolute inset-0 flex items-center justify-end pr-1.5 text-[8px] font-mono-num text-white/95 drop-shadow">
                {hud.energy}
              </span>
            </div>
          )}

          {/* Unboxed Metadata Row */}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-amber-50 pt-0.5 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
            <span className="flex items-center gap-1 font-mono-num font-semibold text-emerald-300 whitespace-nowrap" title={isMario ? '金币' : '翠晶'}>
              <Gem className="w-3.5 h-3.5" />
              {hud.coins}
            </span>

            {isSouls && hud.parryBuff && (
              <>
                <span className="text-amber-100/50" aria-hidden="true">·</span>
                <span className="flex items-center gap-1 text-[11px] font-semibold text-amber-300 whitespace-nowrap">
                  <Sparkles className="w-3 h-3" />
                  {tx(lang, '看破增伤', 'Parry Boost')}
                </span>
              </>
            )}

            {isDungeon && (
              <>
                <span className="text-amber-100/50" aria-hidden="true">·</span>
                <span className="flex items-center gap-1 font-mono-num text-[11px] text-amber-200 whitespace-nowrap" title={tx(lang, '小钥匙', 'Small Key')}>
                  <Key className="w-3 h-3" />
                  {hud.smallKeys}
                </span>
                {hud.hasBossKey && (
                  <>
                    <span className="text-amber-100/50" aria-hidden="true">·</span>
                    <span className="flex items-center gap-1 text-[11px] font-semibold text-amber-300 whitespace-nowrap">
                      <Key className="w-3 h-3 fill-amber-300" />
                      {tx(lang, '大钥匙', 'Boss Key')}
                    </span>
                  </>
                )}
              </>
            )}

            {(isMario || hud.marioPower !== 'normal' || hud.starTimer > 0) && (
              <>
                <span className="text-amber-100/50" aria-hidden="true">·</span>
                <span className="flex items-center gap-1 text-[11px] font-semibold text-amber-200 whitespace-nowrap">
                  {hud.marioPower === 'fire' && <Flame className="w-3 h-3 text-orange-300" />}
                  {powerLabel}
                </span>
                {hud.starTimer > 0 && (
                  <>
                    <span className="text-amber-100/50" aria-hidden="true">·</span>
                    <span className="font-mono-num text-[11px] font-bold text-yellow-300 whitespace-nowrap">
                      {tx(lang, '无敌', 'Star')} {hud.starTimer.toFixed(1)}s
                    </span>
                  </>
                )}
              </>
            )}

            {hud.totalSeals > 0 && (
              <>
                <span className="text-amber-100/50" aria-hidden="true">·</span>
                <span
                  className={`font-mono-num text-[11px] font-semibold whitespace-nowrap ${
                    hud.sealsLit >= hud.totalSeals ? 'text-emerald-300' : 'text-sky-300'
                  }`}
                >
                  {tx(lang, '封印', 'Seals')} {hud.sealsLit}/{hud.totalSeals}
                </span>
              </>
            )}

            {!isMario && (
              <>
                <span className="text-amber-100/50" aria-hidden="true">·</span>
                <span className="font-mono-num text-[11px] text-amber-100/90 whitespace-nowrap">
                  {tx(lang, '讨伐', 'Slain')} {hud.defeatedCount}/{hud.totalEnemies}
                </span>
              </>
            )}

            {hud.heartContainers > 0 && (
              <>
                <span className="text-amber-100/50" aria-hidden="true">·</span>
                <span className="flex items-center gap-0.5 font-mono-num text-[11px] text-rose-300 whitespace-nowrap" title="心之容器">
                  <Heart className="w-3 h-3 fill-rose-400 text-rose-300" />
                  +{hud.heartContainers}
                </span>
              </>
            )}

            <span className="text-amber-100/50" aria-hidden="true">·</span>
            <span className="font-mono-num text-[11px] text-amber-100/90 whitespace-nowrap">
              {Math.round(hud.progress * 100)}%
            </span>
          </div>
        </div>

        {/* Center: Dynamic Stage/Boss Notice */}
        <div className="hidden md:flex flex-col items-center gap-2 flex-1 max-w-md pt-1">
          {hud.boss && (
            <div className="w-full px-3 py-2 bg-[#120d1a]/88 border border-amber-300/35 rounded-sm shadow-lg">
              <div className="flex items-baseline justify-between gap-2 mb-1">
                <span className="font-display text-sm font-bold text-amber-200 tracking-wide whitespace-nowrap">
                  {hud.boss.name}
                </span>
                <span className="text-[11px] text-amber-100/80 whitespace-nowrap">
                  {hud.boss.eyeExposed
                    ? tx(lang, '眼核暴露 · 可重击', 'Eye Exposed')
                    : tx(lang, `第 ${hud.boss.phase}/${hud.boss.maxPhases} 阶段`, `Phase ${hud.boss.phase}/${hud.boss.maxPhases}`)}
                </span>
              </div>
              <div className="relative h-3 w-full bg-[#241620] border border-amber-200/20 rounded-xs overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#8f1f2d] via-[#d95032] to-[#ffaa45] transition-[width] duration-150"
                  style={{ width: `${bossPct}%` }}
                />
                <span className="absolute inset-0 flex items-center justify-center text-[9px] font-mono-num font-bold text-white drop-shadow">
                  {hud.boss.hp} / {hud.boss.maxHp}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Right: Quick Action Controls */}
        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          {hud.isCustomTest && onReturnEditor && (
            <button
              onClick={onReturnEditor}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-sky-200 bg-[#0d1f30]/90 border border-sky-400/50 rounded-sm hover:bg-[#16314c] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>{tx(lang, '返回编辑器', 'Editor')}</span>
            </button>
          )}
          <button
            onClick={onToggleMute}
            className="p-2 text-amber-100 bg-[#151221]/85 border border-amber-200/25 rounded-sm hover:border-amber-300/60 hover:bg-[#231e36] transition-colors cursor-pointer"
            aria-label={hud.muted ? tx(lang, '开启声音', 'Unmute') : tx(lang, '静音', 'Mute')}
            title={hud.muted ? tx(lang, '开启声音', 'Unmute') : tx(lang, '静音', 'Mute')}
          >
            {hud.muted ? <VolumeX className="w-4 h-4 text-amber-100/60" /> : <Volume2 className="w-4 h-4 text-amber-200" />}
          </button>
          <button
            onClick={onPause}
            className="flex items-center gap-1 px-3 py-2 text-xs font-medium text-amber-100 bg-[#151221]/85 border border-amber-200/25 rounded-sm hover:border-amber-300/60 hover:bg-[#231e36] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title={tx(lang, '暂停 (Esc)', 'Pause (Esc)')}
          >
            <Pause className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{tx(lang, '暂停', 'Pause')}</span>
          </button>
        </div>
      </div>
      )}

      {/* Unified Top-Center Notice (same position & font on desktop and mobile) */}
      {!vs && hud.notice && (
        <div
          className="pointer-events-none fixed left-1/2 top-20 -translate-x-1/2 z-20 px-4 py-1.5 text-xs sm:text-sm font-display font-semibold tracking-wide bg-[#120e1a]/90 border border-amber-200/35 rounded-sm shadow-lg whitespace-nowrap max-w-[90vw] truncate"
          style={{ color: hud.notice.accent }}
        >
          {hud.notice.text}
        </div>
      )}

      {/* Mobile Boss Bar */}
      {hud.boss && (
        <div className="md:hidden w-full max-w-sm mx-auto px-3 py-1.5 bg-[#120d1a]/88 border border-amber-300/35 rounded-sm shadow-lg mt-2">
          <div className="flex items-baseline justify-between gap-2 mb-1">
            <span className="font-display text-xs font-bold text-amber-200 truncate">{hud.boss.name}</span>
            <span className="text-[10px] text-amber-100/80 whitespace-nowrap">
              {hud.boss.eyeExposed
                ? tx(lang, '眼核暴露', 'Eye Exposed')
                : tx(lang, `${hud.boss.phase}/${hud.boss.maxPhases} 阶段`, `P${hud.boss.phase}/${hud.boss.maxPhases}`)}
            </span>
          </div>
          <div className="h-2.5 w-full bg-[#241620] rounded-xs overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#8f1f2d] via-[#d95032] to-[#ffaa45] transition-[width] duration-150"
              style={{ width: `${bossPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Right Combo Display */}
      {hud.comboCount >= 2 && (
        <div className="self-end my-auto pr-2 text-right">
          <div className="font-mono-num text-3xl sm:text-4xl font-bold text-amber-300 drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] leading-none">
            {hud.comboCount}
          </div>
          <div className="text-xs font-display tracking-widest text-amber-100/90 mt-1">{tx(lang, '连击', 'COMBO')}</div>
        </div>
      )}

      {/* Bottom Area: Contextual Prompt + Desktop Action Bar */}
      <div className="flex flex-col items-center gap-2 pb-1">
        {hud.nearPrompt && (
          <button
            onClick={onInteract}
            className="pointer-events-auto px-4 py-1.5 bg-[#14101f]/90 border border-amber-300/60 text-amber-200 text-xs font-display font-semibold tracking-wide rounded-sm shadow-lg hover:bg-[#241d36] transition-colors cursor-pointer"
          >
            {hud.nearPrompt}
          </button>
        )}

        {!isMario ? (
          <div className="hidden sm:flex items-end justify-center gap-2">
            <button
              onClick={onDash}
              className="pointer-events-auto relative px-3 py-2 bg-[#14111f]/84 border border-amber-200/25 rounded-sm text-left min-w-[78px] hover:border-sky-300/60 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between text-[10px] text-amber-100/60 font-mono-num">
                <span>K · 22</span>
                <span>{hud.dashCd > 0 ? hud.dashCd.toFixed(1) : tx(lang, '就绪', 'RDY')}</span>
              </div>
              <div className={`text-xs font-medium mt-0.5 whitespace-nowrap ${hud.stamina >= 22 && hud.dashCd <= 0 ? 'text-amber-50' : 'text-amber-100/45'}`}>
                {isSouls ? tx(lang, '翻滚', 'Roll') : tx(lang, '闪避', 'Dash')}
              </div>
              {hud.dashCd > 0 && (
                <div className="absolute bottom-0 left-0 h-0.5 bg-sky-400" style={{ width: `${(hud.dashCd / 0.65) * 100}%` }} />
              )}
            </button>

            <button
              onClick={onSkill1}
              className="pointer-events-auto relative px-3 py-2 bg-[#14111f]/84 border border-amber-200/25 rounded-sm text-left min-w-[94px] hover:border-emerald-300/70 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between text-[10px] text-amber-100/60 font-mono-num">
                <span>U · 32</span>
                <span>{hud.stamina >= 32 ? tx(lang, '体力', 'STM') : tx(lang, '不足', 'LOW')}</span>
              </div>
              <div className={`text-xs font-medium mt-0.5 whitespace-nowrap ${hud.stamina >= 32 ? 'text-emerald-300' : 'text-amber-100/45'}`}>
                {tx(lang, '圣剑剑气', 'Blade Wave')}
              </div>
            </button>

            <button
              onClick={onSkill2}
              className="pointer-events-auto relative px-3 py-2 bg-[#14111f]/84 border border-amber-200/25 rounded-sm text-left min-w-[94px] hover:border-amber-300/70 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between text-[10px] text-amber-100/60 font-mono-num">
                <span>I · 44</span>
                <span>{hud.stamina >= 44 ? tx(lang, '体力', 'STM') : tx(lang, '不足', 'LOW')}</span>
              </div>
              <div className={`text-xs font-medium mt-0.5 whitespace-nowrap ${hud.stamina >= 44 ? 'text-amber-300' : 'text-amber-100/45'}`}>
                {tx(lang, '回旋圣斩', 'Spin Slash')}
              </div>
            </button>

            {hud.hasBoomerang && (
              <button
                onClick={onBoomerang}
                className="pointer-events-auto relative px-3 py-2 bg-[#14111f]/84 border border-amber-200/25 rounded-sm text-left min-w-[82px] hover:border-sky-300/70 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between text-[10px] text-amber-100/60 font-mono-num">
                  <span>F</span>
                  <span>{hud.boomerangReady ? tx(lang, '就绪', 'RDY') : tx(lang, '飞行', 'FLY')}</span>
                </div>
                <div className={`flex items-center gap-1 text-xs font-medium mt-0.5 whitespace-nowrap ${hud.boomerangReady ? 'text-sky-200' : 'text-amber-100/45'}`}>
                  <RotateCw className="w-3 h-3" />
                  <span>{tx(lang, '回旋镖', 'Boomerang')}</span>
                </div>
              </button>
            )}

            {hud.hasBombs && (
              <button
                onClick={onBomb}
                className="pointer-events-auto relative px-3 py-2 bg-[#14111f]/84 border border-amber-200/25 rounded-sm text-left min-w-[78px] hover:border-orange-300/70 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between text-[10px] text-amber-100/60 font-mono-num">
                  <span>G</span>
                  <span className="text-orange-300 font-bold">×{hud.bombs}</span>
                </div>
                <div className={`flex items-center gap-1 text-xs font-medium mt-0.5 whitespace-nowrap ${hud.bombs > 0 ? 'text-orange-200' : 'text-amber-100/45'}`}>
                  <Bomb className="w-3 h-3" />
                  <span>{tx(lang, '炸弹', 'Bomb')}</span>
                </div>
              </button>
            )}

            <button
              onClick={onUsePotion}
              className="pointer-events-auto relative px-3 py-2 bg-[#14111f]/84 border border-amber-200/25 rounded-sm text-left min-w-[84px] hover:border-emerald-300/60 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between text-[10px] text-amber-100/60 font-mono-num">
                <span>Q</span>
                <span className="text-emerald-300 font-bold">
                  ×{hud.potions}
                  {isSouls ? `/${hud.maxFlasks}` : ''}
                </span>
              </div>
              <div className={`flex items-center gap-1 text-xs font-medium mt-0.5 whitespace-nowrap ${hud.potions > 0 ? 'text-emerald-200' : 'text-amber-100/40'}`}>
                <FlaskConical className="w-3 h-3" />
                <span>{isSouls ? tx(lang, '烬露瓶', 'Flask') : tx(lang, '药剂', 'Potion')}</span>
              </div>
            </button>
          </div>
        ) : (
          <div className="hidden sm:flex items-center gap-2">
            {(hud.hasBoomerang || hud.hasBombs) && (
              <div className="flex items-center gap-2.5 px-3 py-1 bg-[#14111f]/75 border border-amber-200/20 rounded-sm text-[11px] font-mono-num text-amber-100/90">
                {hud.hasBoomerang && (
                  <button onClick={onBoomerang} className="pointer-events-auto text-sky-300 font-semibold cursor-pointer hover:underline">
                    F {tx(lang, '回旋镖', 'Boomerang')}
                  </button>
                )}
                {hud.hasBombs && (
                  <button onClick={onBomb} className="pointer-events-auto text-orange-300 font-semibold cursor-pointer hover:underline">
                    G ×{hud.bombs}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
