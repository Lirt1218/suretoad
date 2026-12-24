import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bot,
  Copy,
  Crown,
  Eye,
  Globe,
  RefreshCw,
  Skull,
  Swords,
  Target,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  ARENA_EN,
  ENEMY_EN,
  Language,
  localizeBossName,
  localizeBossTitle,
  tx,
} from '../game/i18n';
import { OnlineClient, OnlineRole, OnlineRoomInfo, OnlineSubMode } from '../game/onlineClient';
import { BossConfig, EnemyType, VersusConfig, VersusDifficulty, VersusModeKind } from '../game/types';
import { VERSUS_ARENAS, VERSUS_BOSS_LIST, VERSUS_ENEMY_LIST } from '../game/versusData';

interface VersusSelectModalProps {
  lang: Language;
  onClose: () => void;
  onStart: (cfg: VersusConfig) => void;
  onStartOnline: (client: OnlineClient, role: OnlineRole, cfg: VersusConfig) => void;
}

const MODES: { id: VersusModeKind; label: string; enLabel: string; desc: string; enDesc: string; icon: React.ReactNode }[] = [
  { id: 'cpu_fighter', label: '人机剑士', enLabel: 'CPU Duelist', desc: '1v1 AI', enDesc: '1v1 AI', icon: <Bot className="h-4 w-4" /> },
  { id: 'local_2p', label: '二人同屏', enLabel: 'Local 2P', desc: 'P2 方向键', enDesc: 'Arrow keys', icon: <Users className="h-4 w-4" /> },
  { id: 'smash', label: '击飞乱斗', enLabel: 'Ring-Out', desc: '百分比击飞', enDesc: 'Knockback KO', icon: <Zap className="h-4 w-4" /> },
  { id: 'practice', label: '练习模式', enLabel: 'Practice', desc: '敌人/首领/靶', enDesc: 'Foe / Boss / Dummy', icon: <Skull className="h-4 w-4" /> },
  { id: 'crusade', label: '讨伐模式', enLabel: 'Gauntlet', desc: '18 场连战', enDesc: '18-stage run', icon: <Trophy className="h-4 w-4" /> },
  { id: 'cpu_vs_cpu', label: '对战斗蛐蛐', enLabel: 'CPU vs CPU', desc: 'AI 观战', enDesc: 'AI watch', icon: <Eye className="h-4 w-4" /> },
  { id: 'online', label: '在线联机', enLabel: 'Online PvP', desc: '联机房间', enDesc: 'Live rooms', icon: <Globe className="h-4 w-4" /> },
];

const DIFFS: { id: VersusDifficulty; label: string; enLabel: string; color: string }[] = [
  { id: 'normal', label: '简单', enLabel: 'Easy', color: 'text-emerald-300 border-emerald-400/40 bg-emerald-500/15' },
  { id: 'hard', label: '普通', enLabel: 'Normal', color: 'text-amber-300 border-amber-400/50 bg-amber-500/15' },
  { id: 'inferno', label: '困难', enLabel: 'Hard', color: 'text-rose-300 border-rose-400/50 bg-rose-500/15' },
];

type UnifiedSelection =
  | { kind: 'dummy' }
  | { kind: 'enemy'; type: EnemyType }
  | { kind: 'boss'; id: BossConfig['id'] };

export const VersusSelectModal: React.FC<VersusSelectModalProps> = ({
  lang,
  onClose,
  onStart,
  onStartOnline,
}) => {
  const [mode, setMode] = useState<VersusModeKind>('cpu_fighter');
  const [arenaId, setArenaId] = useState(VERSUS_ARENAS[0].id);
  const [difficulty, setDifficulty] = useState<VersusDifficulty>('hard');
  const [roundsToWin, setRoundsToWin] = useState<number>(3);

  // Unified Practice opponent (Dummy + all enemies + all bosses in ONE list!)
  const [practicePick, setPracticePick] = useState<UnifiedSelection>({ kind: 'dummy' });

  // Smash Ring-Out sub-mode (CPU duelist / unified enemy-boss-dummy / gauntlet)
  const [smashKind, setSmashKind] = useState<'cpu_fighter' | 'enemy' | 'boss' | 'crusade' | 'dummy'>('cpu_fighter');
  const [smashEnemy, setSmashEnemy] = useState<EnemyType>('sentinel');
  const [smashBoss, setSmashBoss] = useState<BossConfig['id']>('sovereign');

  // CPU vs CPU Watch mode sub-mode & independent AI difficulties
  const [watchSubMode, setWatchSubMode] = useState<'duel' | 'smash' | 'enemy' | 'boss'>('duel');
  const [watchEnemy, setWatchEnemy] = useState<EnemyType>('frost_golem');
  const [watchBoss, setWatchBoss] = useState<BossConfig['id']>('sovereign');
  const [cpuP1Diff, setCpuP1Diff] = useState<VersusDifficulty>('hard');
  const [cpuP2Diff, setCpuP2Diff] = useState<VersusDifficulty>('inferno');

  // Online Multiplayer Lobby state
  const [onlineSubMode, setOnlineSubMode] = useState<OnlineSubMode>('duel');
  const [joinCode, setJoinCode] = useState('');
  const [openRooms, setOpenRooms] = useState<OnlineRoomInfo[]>([]);
  const [onlineStatus, setOnlineStatus] = useState<'idle' | 'connecting' | 'waiting' | 'error'>('idle');
  const [onlineMsg, setOnlineMsg] = useState('');
  const [createdCode, setCreatedCode] = useState<string | null>(null);
  const clientRef = useRef<OnlineClient | null>(null);
  const launchedOnlineRef = useRef(false);

  const cleanupClient = useCallback(() => {
    if (launchedOnlineRef.current) return;
    if (clientRef.current) {
      clientRef.current.disconnect();
      clientRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => cleanupClient();
  }, [cleanupClient]);

  const fetchRooms = useCallback(async () => {
    try {
      const res = await fetch('/api/rooms');
      if (!res.ok) return;
      const data = (await res.json()) as { rooms?: OnlineRoomInfo[] };
      setOpenRooms(Array.isArray(data.rooms) ? data.rooms : []);
    } catch {
      // ignore offline fetch errors
    }
  }, []);

  useEffect(() => {
    if (mode !== 'online') return;
    void fetchRooms();
    const t = window.setInterval(() => {
      if (onlineStatus === 'idle' || onlineStatus === 'error') void fetchRooms();
    }, 3500);
    return () => window.clearInterval(t);
  }, [mode, onlineStatus, fetchRooms]);

  const ensureClient = useCallback(async (): Promise<OnlineClient> => {
    if (clientRef.current && clientRef.current.connected) return clientRef.current;
    const client = new OnlineClient();
    clientRef.current = client;
    client.onMessage((msg) => {
      if (msg.type === 'room:created') {
        setCreatedCode(msg.code);
        setOnlineStatus('waiting');
        setOnlineMsg(tx(lang, `房间已创建，等待对手加入…`, `Room created, waiting for opponent…`));
      } else if (msg.type === 'room:joined') {
        setCreatedCode(msg.code);
        setOnlineStatus('waiting');
        setOnlineMsg(tx(lang, `已加入房间 ${msg.code}，即将开战…`, `Joined ${msg.code}, starting…`));
      } else if (msg.type === 'room:ready') {
        const role: OnlineRole = client.role ?? 'p2';
        launchedOnlineRef.current = true;
        onStartOnline(client, role, {
          mode: 'online',
          arenaId: msg.arenaId,
          difficulty: 'normal',
          roundsToWin: msg.roundsToWin,
          onlineRoomCode: msg.code,
          onlineIsHost: role === 'p1',
          onlineSubMode: msg.subMode,
        });
      } else if (msg.type === 'room:error') {
        setOnlineStatus('error');
        setOnlineMsg(msg.message);
      } else if (msg.type === 'room:peer_left') {
        setOnlineStatus('waiting');
        setOnlineMsg(tx(lang, '对手已离开，继续等待新对手…', 'Opponent left, waiting…'));
      }
    });
    await client.connect();
    return client;
  }, [lang, onStartOnline]);

  const handleCreateRoom = async () => {
    setOnlineStatus('connecting');
    setOnlineMsg(tx(lang, '正在连接服务器…', 'Connecting…'));
    try {
      const client = await ensureClient();
      client.createRoom(onlineSubMode, arenaId, roundsToWin);
    } catch {
      setOnlineStatus('error');
      setOnlineMsg(tx(lang, '无法连接联机服务器，请稍后再试。', 'Failed to connect to game server.'));
    }
  };

  const handleJoinRoom = async (codeOverride?: string) => {
    const code = (codeOverride ?? joinCode).trim().toUpperCase();
    if (code.length < 4) {
      setOnlineStatus('error');
      setOnlineMsg(tx(lang, '请输入 4 位房间号', 'Enter a 4-character room code'));
      return;
    }
    setOnlineStatus('connecting');
    setOnlineMsg(tx(lang, `正在加入 ${code}…`, `Joining ${code}…`));
    try {
      const client = await ensureClient();
      client.joinRoom(code);
    } catch {
      setOnlineStatus('error');
      setOnlineMsg(tx(lang, '无法连接联机服务器，请稍后再试。', 'Failed to connect to game server.'));
    }
  };

  const handleCancelWait = () => {
    if (clientRef.current) {
      clientRef.current.leaveRoom();
      clientRef.current.disconnect();
      clientRef.current = null;
    }
    setCreatedCode(null);
    setOnlineStatus('idle');
    setOnlineMsg('');
    void fetchRooms();
  };

  const handleLaunch = () => {
    if (mode === 'online') {
      void handleCreateRoom();
      return;
    }
    if (mode === 'practice') {
      onStart({
        mode: 'practice',
        arenaId,
        difficulty,
        roundsToWin,
        practiceKind: practicePick.kind,
        enemyType: practicePick.kind === 'enemy' ? practicePick.type : undefined,
        bossId: practicePick.kind === 'boss' ? practicePick.id : undefined,
      });
      return;
    }
    if (mode === 'smash') {
      onStart({
        mode: 'smash',
        arenaId,
        difficulty,
        roundsToWin: smashKind === 'crusade' ? 2 : roundsToWin,
        smashKind,
        enemyType:
          smashKind === 'enemy'
            ? smashEnemy
            : smashKind === 'crusade'
            ? VERSUS_ENEMY_LIST[0].type
            : undefined,
        bossId: smashKind === 'boss' ? smashBoss : undefined,
      });
      return;
    }
    if (mode === 'cpu_vs_cpu') {
      onStart({
        mode: 'cpu_vs_cpu',
        arenaId,
        difficulty: cpuP2Diff,
        cpuP1Difficulty: cpuP1Diff,
        cpuP2Difficulty: cpuP2Diff,
        roundsToWin,
        watchSubMode,
        enemyType: watchSubMode === 'enemy' ? watchEnemy : undefined,
        bossId: watchSubMode === 'boss' ? watchBoss : undefined,
      });
      return;
    }
    onStart({
      mode,
      arenaId,
      difficulty,
      roundsToWin: mode === 'crusade' ? 2 : roundsToWin,
      enemyType: mode === 'crusade' ? VERSUS_ENEMY_LIST[0].type : undefined,
    });
  };

  const renderUnifiedGrid = (
    selected: UnifiedSelection,
    onPick: (sel: UnifiedSelection) => void
  ) => (
    <div className="grid max-h-52 grid-cols-3 gap-2 overflow-y-auto pr-1">
      {/* Training Scarecrow Dummy */}
      <button
        onClick={() => onPick({ kind: 'dummy' })}
        className={`rounded-md border px-2.5 py-2 text-left transition cursor-pointer ${
          selected.kind === 'dummy'
            ? 'border-amber-400/80 bg-amber-500/20 text-amber-100'
            : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25'
        }`}
      >
        <div className="flex items-center gap-1 truncate text-xs font-bold">
          <Target className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          {tx(lang, '训练稻草人', 'Scarecrow')}
        </div>
        <div className="text-[10px] text-amber-300/80">
          {tx(lang, '不死 · 测伤/DPS', 'Infinite · DPS')}
        </div>
      </button>

      {/* Bosses (merged into unified list!) */}
      {VERSUS_BOSS_LIST.map((b) => {
        const active = selected.kind === 'boss' && selected.id === b.id;
        return (
          <button
            key={`boss-${b.id}`}
            onClick={() => onPick({ kind: 'boss', id: b.id })}
            className={`rounded-md border px-2.5 py-2 text-left transition cursor-pointer ${
              active
                ? 'border-rose-400/80 bg-rose-500/20 text-rose-100'
                : 'border-rose-400/25 bg-rose-500/10 text-rose-200 hover:border-rose-300/50'
            }`}
          >
            <div className="flex items-center gap-1 truncate text-xs font-bold">
              <Crown className="h-3.5 w-3.5 shrink-0 text-rose-400" />
              {localizeBossName(lang, b.id, b.name)}
            </div>
            <div className="text-[10px] text-rose-300/80">
              {tx(lang, `首领 · HP ${b.baseHp}`, `Boss · HP ${b.baseHp}`)}
            </div>
          </button>
        );
      })}

      {/* All Enemies */}
      {VERSUS_ENEMY_LIST.map((en) => {
        const enLoc = ENEMY_EN[en.type];
        const active = selected.kind === 'enemy' && selected.type === en.type;
        return (
          <button
            key={`en-${en.type}`}
            onClick={() => onPick({ kind: 'enemy', type: en.type })}
            className={`rounded-md border px-2.5 py-2 text-left transition cursor-pointer ${
              active
                ? 'border-amber-400/70 bg-amber-500/15 text-amber-100'
                : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25'
            }`}
          >
            <div className="truncate text-xs font-bold">
              {lang === 'en' && enLoc ? enLoc.name : en.name}
            </div>
            <div className="text-[10px] text-slate-400">
              {lang === 'en' && enLoc ? enLoc.tag : en.tag} · HP {en.hp}
            </div>
          </button>
        );
      })}
    </div>
  );

  const currentSmashSelection: UnifiedSelection =
    smashKind === 'dummy'
      ? { kind: 'dummy' }
      : smashKind === 'boss'
      ? { kind: 'boss', id: smashBoss }
      : { kind: 'enemy', type: smashEnemy };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-amber-300/30 bg-[#10131e]/95 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Swords className="h-5 w-5 text-amber-400" />
            <h2 className="text-lg font-display font-bold tracking-wide text-amber-100">
              {tx(lang, '对战竞技场', 'Versus Arena')}
            </h2>
          </div>
          <button
            onClick={() => {
              cleanupClient();
              onClose();
            }}
            className="rounded-md p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label={tx(lang, '关闭', 'Close')}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 gap-5 overflow-y-auto p-6 md:grid-cols-12">
          {/* Left column: Mode + Opponent */}
          <div className="space-y-4 md:col-span-7">
            <div>
              <div className="mb-2 text-xs font-semibold tracking-wider text-slate-400">
                {tx(lang, '对战模式', 'Mode')}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {MODES.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => {
                      if (onlineStatus === 'waiting') handleCancelWait();
                      setMode(m.id);
                    }}
                    className={`flex items-start gap-2 rounded-lg border p-2.5 text-left transition cursor-pointer ${
                      mode === m.id
                        ? 'border-amber-400/70 bg-amber-500/15 text-amber-100'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25 hover:bg-white/10'
                    }`}
                  >
                    <span className="mt-0.5 text-amber-400 shrink-0">{m.icon}</span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{tx(lang, m.label, m.enLabel)}</div>
                      <div className="text-[10px] text-slate-400 truncate">{tx(lang, m.desc, m.enDesc)}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Unified Practice Mode */}
            {mode === 'practice' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
                  <span>{tx(lang, '选择对手', 'Opponent')}</span>
                  {practicePick.kind === 'boss' && (
                    <span className="text-[10px] text-rose-300">
                      {localizeBossTitle(
                        lang,
                        practicePick.id,
                        VERSUS_BOSS_LIST.find((x) => x.id === practicePick.id)?.title ?? ''
                      )}
                    </span>
                  )}
                </div>
                {renderUnifiedGrid(practicePick, setPracticePick)}
              </div>
            )}

            {/* Upgraded Smash / Ring-Out Mode */}
            {mode === 'smash' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'cpu_fighter' as const, label: tx(lang, '击飞人机', 'vs CPU') },
                    { id: 'enemy' as const, label: tx(lang, '选敌/首领/稻草人', 'Pick Foe / Dummy') },
                    { id: 'crusade' as const, label: tx(lang, '击飞讨伐 (18)', 'Ring-Out Gauntlet (18)') },
                  ].map((tab) => {
                    const isActive =
                      tab.id === 'enemy'
                        ? smashKind === 'enemy' || smashKind === 'boss' || smashKind === 'dummy'
                        : smashKind === tab.id;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => setSmashKind(tab.id === 'enemy' ? 'dummy' : tab.id)}
                        className={`rounded-md border px-3 py-1.5 text-xs font-bold cursor-pointer ${
                          isActive
                            ? 'border-orange-400/80 bg-orange-500/20 text-orange-100'
                            : 'border-white/10 bg-white/5 text-slate-400 hover:border-white/25'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
                {(smashKind === 'enemy' || smashKind === 'boss' || smashKind === 'dummy') &&
                  renderUnifiedGrid(currentSmashSelection, (sel) => {
                    if (sel.kind === 'dummy') setSmashKind('dummy');
                    else if (sel.kind === 'boss') {
                      setSmashKind('boss');
                      setSmashBoss(sel.id);
                    } else {
                      setSmashKind('enemy');
                      setSmashEnemy(sel.type);
                    }
                  })}
              </div>
            )}

            {/* CPU vs CPU Watch Mode (斗蛐蛐) */}
            {mode === 'cpu_vs_cpu' && (
              <div className="space-y-3">
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { id: 'duel' as const, label: tx(lang, '剑士决斗', 'Duel') },
                    { id: 'smash' as const, label: tx(lang, '击飞乱斗', 'Ring-Out') },
                    { id: 'enemy' as const, label: tx(lang, '挑战怪物', 'vs Enemy') },
                    { id: 'boss' as const, label: tx(lang, '挑战首领', 'vs Boss') },
                  ].map((s) => (
                    <button
                      key={s.id}
                      onClick={() => setWatchSubMode(s.id)}
                      className={`rounded-md border py-1.5 text-xs font-bold cursor-pointer ${
                        watchSubMode === s.id
                          ? 'border-amber-400/80 bg-amber-500/20 text-amber-100'
                          : 'border-white/10 bg-white/5 text-slate-400 hover:border-white/25'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                {watchSubMode === 'enemy' && (
                  <div className="grid max-h-40 grid-cols-3 gap-1.5 overflow-y-auto pr-1">
                    {VERSUS_ENEMY_LIST.map((en) => {
                      const enLoc = ENEMY_EN[en.type];
                      return (
                        <button
                          key={en.type}
                          onClick={() => setWatchEnemy(en.type)}
                          className={`rounded border px-2 py-1.5 text-left text-xs font-bold cursor-pointer ${
                            watchEnemy === en.type
                              ? 'border-amber-400/80 bg-amber-500/20 text-amber-100'
                              : 'border-white/10 bg-white/5 text-slate-300'
                          }`}
                        >
                          {lang === 'en' && enLoc ? enLoc.name : en.name}
                        </button>
                      );
                    })}
                  </div>
                )}
                {watchSubMode === 'boss' && (
                  <div className="grid grid-cols-3 gap-2">
                    {VERSUS_BOSS_LIST.map((b) => (
                      <button
                        key={b.id}
                        onClick={() => setWatchBoss(b.id)}
                        className={`rounded border px-2.5 py-2 text-left text-xs font-bold cursor-pointer ${
                          watchBoss === b.id
                            ? 'border-rose-400/80 bg-rose-500/20 text-rose-100'
                            : 'border-white/10 bg-white/5 text-slate-300'
                        }`}
                      >
                        {localizeBossName(lang, b.id, b.name)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Online Multiplayer Lobby */}
            {mode === 'online' && (
              <div className="space-y-3 rounded-lg border border-emerald-400/25 bg-emerald-950/25 p-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                    <Globe className="h-3.5 w-3.5" />
                    {tx(lang, '实时在线联机房间', 'Live WebSocket Rooms')}
                  </div>
                  <button
                    onClick={() => void fetchRooms()}
                    className="flex items-center gap-1 rounded border border-white/15 px-2 py-0.5 text-[11px] text-slate-300 hover:bg-white/10 cursor-pointer"
                  >
                    <RefreshCw className="h-3 w-3" /> {tx(lang, '刷新', 'Refresh')}
                  </button>
                </div>

                {onlineStatus === 'waiting' && createdCode ? (
                  <div className="space-y-2 rounded-lg border border-amber-400/40 bg-black/40 p-4 text-center">
                    <div className="text-xs text-slate-300">{onlineMsg}</div>
                    <div className="flex items-center justify-center gap-2">
                      <span className="font-mono text-2xl font-black tracking-[0.25em] text-amber-300">
                        {createdCode}
                      </span>
                      <button
                        onClick={() => void navigator.clipboard?.writeText(createdCode)}
                        className="rounded border border-white/15 p-1.5 text-slate-300 hover:bg-white/10 cursor-pointer"
                        title={tx(lang, '复制房间号', 'Copy code')}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <button
                      onClick={handleCancelWait}
                      className="rounded border border-rose-400/40 px-3 py-1 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 cursor-pointer"
                    >
                      {tx(lang, '取消等待', 'Cancel')}
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      {(['duel', 'smash'] as const).map((sm) => (
                        <button
                          key={sm}
                          onClick={() => setOnlineSubMode(sm)}
                          className={`rounded-md border py-1.5 text-xs font-bold cursor-pointer ${
                            onlineSubMode === sm
                              ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-100'
                              : 'border-white/10 bg-white/5 text-slate-400'
                          }`}
                        >
                          {sm === 'duel' ? tx(lang, '标准决斗', 'Duel') : tx(lang, '击飞乱斗', 'Ring-Out')}
                        </button>
                      ))}
                    </div>

                    <div className="flex gap-2">
                      <input
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value.toUpperCase().slice(0, 6))}
                        placeholder={tx(lang, '输入 4 位房间号', 'Room code (4 chars)')}
                        className="flex-1 rounded-md border border-white/15 bg-black/40 px-3 py-1.5 font-mono text-xs text-white placeholder-slate-500 outline-none focus:border-emerald-400"
                      />
                      <button
                        onClick={() => void handleJoinRoom()}
                        disabled={onlineStatus === 'connecting'}
                        className="rounded-md border border-emerald-400/50 bg-emerald-500/20 px-4 py-1.5 text-xs font-bold text-emerald-100 hover:bg-emerald-500/30 disabled:opacity-50 cursor-pointer"
                      >
                        {tx(lang, '加入房间', 'Join')}
                      </button>
                    </div>

                    {onlineMsg && (
                      <div className={`text-[11px] ${onlineStatus === 'error' ? 'text-rose-300' : 'text-emerald-200'}`}>
                        {onlineMsg}
                      </div>
                    )}

                    {/* Open Rooms List */}
                    <div className="space-y-1">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        {tx(lang, '当前等待中的房间', 'Open Rooms')} ({openRooms.length})
                      </div>
                      {openRooms.length === 0 ? (
                        <div className="rounded border border-white/5 bg-black/25 px-3 py-2 text-[11px] text-slate-500">
                          {tx(lang, '暂无房间，点击右下角“创建房间”立即开房！', 'No open rooms yet — click Create Room!')}
                        </div>
                      ) : (
                        <div className="max-h-28 space-y-1 overflow-y-auto pr-1">
                          {openRooms.map((rm) => (
                            <button
                              key={rm.code}
                              onClick={() => void handleJoinRoom(rm.code)}
                              className="flex w-full items-center justify-between rounded border border-white/10 bg-white/5 px-3 py-1.5 text-xs hover:border-emerald-400/60 hover:bg-emerald-500/15 cursor-pointer"
                            >
                              <span className="font-mono font-bold text-amber-300">{rm.code}</span>
                              <span className="text-slate-300">
                                {rm.subMode === 'smash' ? tx(lang, '击飞', 'Ring-Out') : tx(lang, '决斗', 'Duel')} · BO{rm.roundsToWin * 2 - 1}
                              </span>
                              <span className="text-emerald-300">{tx(lang, '点击加入', 'Join')}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Key Controls Reference */}
            <div className="grid grid-cols-2 gap-2.5 rounded-lg border border-white/10 bg-black/30 p-3 text-[11px] font-mono-num text-slate-300">
              <div>
                <div className="mb-1 font-bold text-amber-300">P1</div>
                <div>A/D · W/Space · J/Z</div>
                <div>S+J · K · U · I</div>
              </div>
              <div className={mode === 'local_2p' ? 'opacity-100' : 'opacity-45'}>
                <div className="mb-1 font-bold text-sky-300">P2</div>
                <div>←/→ · ↑ · Enter//</div>
                <div>↓+Atk · RShift · ; · '</div>
              </div>
            </div>
          </div>

          {/* Right column: Arena + Difficulty + Rounds */}
          <div className="space-y-4 md:col-span-5">
            <div>
              <div className="mb-2 text-xs font-semibold tracking-wider text-slate-400">
                {tx(lang, '选择场地', 'Arena')}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {VERSUS_ARENAS.map((a) => {
                  const arenaName = lang === 'en' ? (ARENA_EN[a.id] ?? a.name) : a.name;
                  return (
                    <button
                      key={a.id}
                      onClick={() => setArenaId(a.id)}
                      className={`group relative overflow-hidden rounded-lg border text-left transition cursor-pointer ${
                        arenaId === a.id ? 'border-amber-400 ring-1 ring-amber-400/50' : 'border-white/15 opacity-80 hover:opacity-100'
                      }`}
                    >
                      <img src={a.previewImage} alt={arenaName} className="h-16 w-full object-cover" />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                      <div className="absolute bottom-1.5 left-2 text-xs font-bold text-white drop-shadow">{arenaName}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {mode === 'cpu_vs_cpu' && (
              <div className="space-y-3">
                <div>
                  <div className="mb-1.5 text-xs font-semibold tracking-wider text-amber-300/90">
                    {tx(lang, 'CPU 1 难度', 'CPU 1 Difficulty')}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {DIFFS.map((df) => (
                      <button
                        key={`p1-${df.id}`}
                        onClick={() => setCpuP1Diff(df.id)}
                        className={`rounded-md border py-2 text-xs font-bold transition cursor-pointer ${
                          cpuP1Diff === df.id ? df.color : 'border-white/10 bg-white/5 text-slate-400 hover:border-white/25'
                        }`}
                      >
                        {tx(lang, df.label, df.enLabel)}
                      </button>
                    ))}
                  </div>
                </div>
                {(watchSubMode === 'duel' || watchSubMode === 'smash') && (
                  <div>
                    <div className="mb-1.5 text-xs font-semibold tracking-wider text-sky-300/90">
                      {tx(lang, 'CPU 2 难度', 'CPU 2 Difficulty')}
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {DIFFS.map((df) => (
                        <button
                          key={`p2-${df.id}`}
                          onClick={() => setCpuP2Diff(df.id)}
                          className={`rounded-md border py-2 text-xs font-bold transition cursor-pointer ${
                            cpuP2Diff === df.id ? df.color : 'border-white/10 bg-white/5 text-slate-400 hover:border-white/25'
                          }`}
                        >
                          {tx(lang, df.label, df.enLabel)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {mode !== 'local_2p' && mode !== 'online' && mode !== 'cpu_vs_cpu' && (
              <div>
                <div className="mb-2 text-xs font-semibold tracking-wider text-slate-400">
                  {tx(lang, '对手强度', 'Difficulty')}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {DIFFS.map((df) => (
                    <button
                      key={df.id}
                      onClick={() => setDifficulty(df.id)}
                      className={`rounded-md border py-2 text-xs font-bold transition cursor-pointer ${
                        difficulty === df.id ? df.color : 'border-white/10 bg-white/5 text-slate-400 hover:border-white/25'
                      }`}
                    >
                      {tx(lang, df.label, df.enLabel)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {mode !== 'crusade' && !(mode === 'smash' && smashKind === 'crusade') && (
              <div>
                <div className="mb-2 text-xs font-semibold tracking-wider text-slate-400">
                  {tx(lang, '赛制', 'Format')}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { v: 1, label: 'BO1', enLabel: 'BO1' },
                    { v: 2, label: 'BO3', enLabel: 'BO3' },
                    { v: 3, label: '五局三胜', enLabel: 'BO5' },
                  ].map((r) => (
                    <button
                      key={r.v}
                      onClick={() => setRoundsToWin(r.v)}
                      className={`rounded-md border py-2 text-xs font-bold transition cursor-pointer ${
                        roundsToWin === r.v
                          ? 'border-amber-400/70 bg-amber-500/15 text-amber-200'
                          : 'border-white/10 bg-white/5 text-slate-400 hover:border-white/25'
                      }`}
                    >
                      {tx(lang, r.label, r.enLabel)}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 border-t border-white/10 bg-black/25 px-6 py-3.5">
          <button
            onClick={() => {
              cleanupClient();
              onClose();
            }}
            className="rounded-lg border border-white/15 px-4 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/10 cursor-pointer"
          >
            {tx(lang, '返回', 'Back')}
          </button>
          {!(mode === 'online' && onlineStatus === 'waiting') && (
            <button
              onClick={handleLaunch}
              disabled={mode === 'online' && onlineStatus === 'connecting'}
              className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 px-6 py-2 text-sm font-bold text-slate-950 shadow-lg transition hover:brightness-110 active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              {mode === 'online' ? <Globe className="h-4 w-4" /> : <Swords className="h-4 w-4" />}
              {mode === 'online'
                ? tx(lang, '创建房间', 'Create Room')
                : mode === 'cpu_vs_cpu'
                ? tx(lang, '开始观战', 'Watch Match')
                : tx(lang, '开始对决', 'Start Match')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
