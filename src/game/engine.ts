import { AudioEngine, MusicTrack } from './audio';
import { unpackRoom } from './elementRegistry';
import { getEnemySprites } from './enemySprites';
import {
  bakeProceduralGibCanvas,
  BloodDrop,
  BloodStain,
  getGoreAssets,
  GibChunk,
  KillSource,
  sliceSpriteIntoGibs,
} from './gore';
import {
  Language,
  loadLanguage,
  localizeArenaName,
  localizeBossName,
  localizeBossTitle,
  localizeRoomName,
  localizeStageName,
  localizeStageSubtitle,
  saveLanguage,
  tx,
} from './i18n';
import { STAGES } from './levels';
import { getPlayerSprites } from './playerSprites';
import { GameRenderer } from './renderer';
import { loadOrCreateActiveSave, loadSettings, saveSettings, saveSlot } from './storage';
import { OnlineClient, OnlineFxPayload, OnlineRole, OnlineServerMessage } from './onlineClient';
import { buildVersusStage, getCrusadeEntry, getVersusOpponentName, VERSUS_CRUSADE_TOTAL } from './versusData';
import {
  AxeTrigger,
  BiomeId,
  BombableWall,
  BoomerangEntity,
  BossConfig,
  BossEntity,
  Checkpoint,
  ComputedStats,
  CrystalToggle,
  EnemyEntity,
  EnemySpawn,
  FixedPickupSpawn,
  FlagpoleConfig,
  FloatingText,
  GameScreen,
  GoalPoint,
  Hazard,
  HudSnapshot,
  LootItem,
  MarioBlock,
  MarioPipe,
  NpcEntity,
  Particle,
  Platform,
  PlayerState,
  PressurePlate,
  Projectile,
  PropItem,
  PushBlock,
  PuzzleGate,
  RoomDefinition,
  RoomDoor,
  RoomRules,
  SaveSlotData,
  SealShrine,
  ShortcutLever,
  SlashEffect,
  StageConfig,
  ToastNotice,
  VersusConfig,
  VersusDifficulty,
  WorldBomb,
} from './types';

const GRAVITY = 690;
const BASE_H = 270;
const FIXED_DT = 1 / 60;

interface RoomRuntimeState {
  id: string;
  name: string;
  rules: RoomRules;
  biome: BiomeId;
  previewImage: string;
  worldWidth: number;
  worldHeight: number;
  platforms: Platform[];
  hazards: Hazard[];
  props: PropItem[];
  enemies: EnemyEntity[];
  bossConfig: BossConfig | null;
  doors: RoomDoor[];
  bombableWalls: BombableWall[];
  pushBlocks: PushBlock[];
  plates: PressurePlate[];
  gates: PuzzleGate[];
  crystalToggles: CrystalToggle[];
  levers: ShortcutLever[];
  marioBlocks: MarioBlock[];
  marioPipes: MarioPipe[];
  checkpoints: Checkpoint[];
  seals: SealShrine[];
  flagpole: FlagpoleConfig | null;
  axes: AxeTrigger[];
  npcs: NpcEntity[];
  goals: GoalPoint[];
  loot: LootItem[];
  collectedPickups: Set<string>;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer = new GameRenderer();
  public audio: AudioEngine;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private onSaveChange: (save: SaveSlotData) => void;

  private rafId: number | null = null;
  private lastTs = 0;
  private accumulator = 0;
  private hudEmitTimer = 0;
  private viewW = 480;
  private viewH = BASE_H;
  private renderScale = 1;

  private screen: GameScreen = 'TITLE_MENU';
  private save: SaveSlotData;
  private stats: ComputedStats;
  private stage: StageConfig = STAGES[0];
  private stageIndex = 0;

  // Room system (unified editor-ready RoomDefinition!)
  private currentRoomId = 'main';
  private roomStates = new Map<string, RoomRuntimeState>();
  private roomFade = 0;
  private pendingRoomSwitch: { roomId?: string; stageIndex?: number; x: number; y: number } | null = null;
  private currentRules: RoomRules = STAGES[0].mainRoom.rules;
  private currentBiome: BiomeId = 'twilight';
  private currentPreviewImage = '';
  private currentZoneName = '';

  // Active room references
  private worldWidth = 5200;
  private worldHeight = 320;
  private platforms: Platform[] = [];
  private hazards: Hazard[] = [];
  private props: PropItem[] = [];
  private enemies: EnemyEntity[] = [];
  private doors: RoomDoor[] = [];
  private bombableWalls: BombableWall[] = [];
  private pushBlocks: PushBlock[] = [];
  private plates: PressurePlate[] = [];
  private gates: PuzzleGate[] = [];
  private crystalToggles: CrystalToggle[] = [];
  private levers: ShortcutLever[] = [];
  private marioBlocks: MarioBlock[] = [];
  private marioPipes: MarioPipe[] = [];
  private flagpole: FlagpoleConfig | null = null;
  private axes: AxeTrigger[] = [];
  private npcs: NpcEntity[] = [];
  private goals: GoalPoint[] = [];
  private loot: LootItem[] = [];
  private collectedPickups = new Set<string>();
  private bridgeCollapseQueue: { plat: Platform; delay: number }[] = [];

  private player!: PlayerState;
  private boss: BossEntity | null = null;
  private checkpoints: Checkpoint[] = [];
  private seals: SealShrine[] = [];
  private projectiles: Projectile[] = [];
  private bombs: WorldBomb[] = [];
  private boomerang: BoomerangEntity = {
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    returning: false,
    timer: 0,
    angle: 0,
    hitIds: new Set(),
  };
  private particles: Particle[] = [];
  private slashes: SlashEffect[] = [];
  private texts: FloatingText[] = [];
  private bloodStains: BloodStain[] = [];
  private bloodDrops: BloodDrop[] = [];
  private gibs: GibChunk[] = [];
  private pendingEnemySpawns: EnemyEntity[] = [];
  private ambientParticles: { x: number; y: number; s: number; spd: number; phase: number }[] = [];

  private nextId = 1;

  // Smooth non-jittering camera with deadzone & look-ahead hysteresis!
  private camX = 0;
  private camY = 0;
  private camFocusX = 0;
  private camLookAhead = 0;
  private camLookDir: -1 | 0 | 1 = 0;
  private camLookHold = 0;

  private shakeMag = 0;
  private shakeX = 0;
  private shakeY = 0;
  private hitstop = 0;
  private time = 0;
  private elapsed = 0;
  private score = 0;
  private comboCount = 0;
  private comboTimer = 0;
  private defeatedCount = 0;
  private bossLocked = false;
  private flagProgress = 0;
  private nearPrompt: string | null = null;
  private notice: ToastNotice | null = null;
  private noticeTimer = 0;
  private checkpointSaved = false;
  private playerDeathTimer = 0;
  private stageClearPending = false;
  private stageClearTimer = 0;
  private stageClearAudioPlayed = false;
  private bridgeClearAudioPending = false;
  private finalClearReturnMenu = false;
  private hidePlayer = false;
  private lang: Language = loadLanguage();
  private starBgmActive = false;

  // Custom editor test, Soul Trial & Versus / 2P / Watch / Online Arena state
  private isCustomTest = false;
  private soulTrial = false;
  private enemyAiCd = new Map<string, number>();
  private enemyInvuln = new Map<string, number>();
  private bossInvulnTimer = 0;
  private bossAiThinkTimer = 0;
  private bossAiReactCd = 0;
  private bossDashTimer = 0;
  private versusConfig: VersusConfig | null = null;
  private versusRound = 1;
  private versusP1Wins = 0;
  private versusP2Wins = 0;
  private crusadeIndex = 0;
  private versusPhase: 'intro' | 'fight' | 'ko' | 'done' = 'fight';
  private versusTimer = 0;
  private versusWinner: 'p1' | 'p2' | null = null;
  private versusBanner: string | null = null;
  private player2: PlayerState | null = null;
  private cpuThinkTimer = 0;
  private cpuDesiredDir: -1 | 0 | 1 = 0;
  private cpuHoldJump = false;
  private cpuWantDrop = false;
  private cpuLastX = 0;
  private cpuStuckTimer = 0;
  // P1 AI state (for CPU vs CPU watch mode!)
  private cpuP1ThinkTimer = 0;
  private cpuP1DesiredDir: -1 | 0 | 1 = 1;
  private cpuP1LastX = 0;
  private cpuP1StuckTimer = 0;
  // Training dummy DPS tracking
  private dummyTotalDmg = 0;
  private dummyLastDmg = 0;
  private dummyDmgWindow: { t: number; dmg: number }[] = [];
  // Online multiplayer client
  private onlineClient: OnlineClient | null = null;
  private onlineUnsub: (() => void) | null = null;
  private onlineRole: OnlineRole = 'p1';
  private onlineSyncTimer = 0;
  private onlineProjSeq = 1;
  private remoteBoomerang: BoomerangEntity | null = null;
  private remoteBoomerangHitCd = 0;
  private draggingDummyId: string | null = null;
  private dragOffsetX = 0;
  private dragOffsetY = 0;

  // Input state
  private keys = new Set<string>();
  private touchMove: -1 | 0 | 1 = 0;
  private touchRun = true;

  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundResize: () => void;
  private boundPointerDown: (e: PointerEvent) => void;
  private boundPointerMove: (e: PointerEvent) => void;
  private boundPointerUp: () => void;

  private computeFixedStats(): ComputedStats {
    const hc = this.save.heartContainers ?? 0;
    return {
      maxHp: 120 + hc * 20,
      atk: 26,
      def: 6,
      crit: 0.14,
      speedMul: 1.0,
      energyRegen: 1.0,
      lifesteal: 0,
      bladeColor: '#3ef0b8',
    };
  }

  constructor(
    canvas: HTMLCanvasElement,
    onHudUpdate: (snap: HudSnapshot) => void,
    onSaveChange: (save: SaveSlotData) => void
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not initialize 2D canvas');
    this.ctx = context;
    this.onHudUpdate = onHudUpdate;
    this.onSaveChange = onSaveChange;

    const settings = loadSettings();
    this.audio = new AudioEngine(settings.muted, settings.volume);
    this.save = loadOrCreateActiveSave();
    this.stats = this.computeFixedStats();

    this.initAmbient();
    this.loadStage(0, false);
    this.audio.setTrack('title');

    this.boundKeyDown = (e) => this.handleKeyDown(e);
    this.boundKeyUp = (e) => this.handleKeyUp(e);
    this.boundResize = () => this.resize();
    this.boundPointerDown = (e) => this.handleCanvasPointerDown(e);
    this.boundPointerMove = (e) => this.handleCanvasPointerMove(e);
    this.boundPointerUp = () => this.handleCanvasPointerUp();
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('resize', this.boundResize);
    this.canvas.addEventListener('pointerdown', this.boundPointerDown);
    window.addEventListener('pointermove', this.boundPointerMove);
    window.addEventListener('pointerup', this.boundPointerUp);
    this.canvas.addEventListener('pointerleave', this.boundPointerUp);
    window.addEventListener('pointerdown', this.handlePointerUnlock, { once: true });
    this.resize();

    this.onSaveChange(this.save);
    this.emitHud();
    this.startLoop();
  }

  private handlePointerUnlock = (): void => {
    this.audio.unlock();
  };

  private initAmbient(): void {
    this.ambientParticles = Array.from({ length: 30 }, (_, i) => ({
      x: Math.random() * 600,
      y: Math.random() * 270,
      s: i % 4 === 0 ? 2 : 1,
      spd: 7 + Math.random() * 14,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  public resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.max(1, Math.round(w * dpr));
    const ph = Math.max(1, Math.round(h * dpr));
    this.canvas.width = pw;
    this.canvas.height = ph;
    this.viewH = BASE_H;
    this.renderScale = ph / this.viewH;
    this.viewW = pw / this.renderScale;
  }

  public getSave(): SaveSlotData {
    return this.save;
  }

  public setLanguage(lang: Language): void {
    this.lang = lang;
    saveLanguage(lang);
    this.emitHud();
  }

  public applySave(newSave: SaveSlotData): void {
    this.save = { ...newSave };
    saveSlot(this.save);
    this.stats = this.computeFixedStats();
    if (this.player) {
      const hpRatio = this.player.hp / Math.max(1, this.player.maxHp);
      this.player.maxHp = this.stats.maxHp;
      this.player.hp = Math.max(1, Math.min(this.player.maxHp, Math.round(this.player.maxHp * hpRatio)));
      this.player.maxFlasks = this.save.maxFlasks ?? 3;
      this.player.potions = Math.min(Math.max(this.player.maxFlasks, 9), this.save.potions);
      this.player.hasBoomerang = Boolean(this.save.hasBoomerang);
      this.player.hasBombs = Boolean(this.save.hasBombs);
      this.player.maxBombs = this.save.maxBombs ?? 10;
      this.player.marioPower = this.save.marioPower ?? 'normal';
    }
    this.onSaveChange(this.save);
    this.emitHud();
  }

  public toggleMute(): boolean {
    this.audio.unlock();
    const next = !this.audio.isMuted();
    this.audio.setMuted(next);
    saveSettings({ muted: next, volume: 0.7 });
    this.emitHud();
    return next;
  }

  public setScreen(screen: GameScreen): void {
    this.screen = screen;
    if (screen === 'TITLE_MENU') {
      const shouldResetToFirst = this.finalClearReturnMenu || this.versusConfig !== null || this.isCustomTest;
      if (this.versusConfig?.mode === 'online') {
        this.disconnectOnline();
      }
      this.versusConfig = null;
      this.isCustomTest = false;
      this.soulTrial = false;
      this.player2 = null;
      this.playerDeathTimer = 0;
      this.stageClearPending = false;
      this.stageClearTimer = 0;
      this.stageClearAudioPlayed = false;
      this.bridgeClearAudioPending = false;
      this.finalClearReturnMenu = false;
      this.hidePlayer = false;
      this.starBgmActive = false;
      this.audio.resumeBgm();
      if (shouldResetToFirst) this.loadStage(0, false);
      this.audio.setTrack('title');
    } else if (screen === 'PLAYING') {
      this.audio.unlock();
      this.audio.resumeBgm();
      if (this.versusConfig) {
        this.audio.setTrack(this.stage.mainRoom.rules.music ?? 'versus');
      } else {
        const useBossTrack = this.bossLocked && this.boss?.id !== 'bowser';
        this.audio.setTrack(useBossTrack ? 'boss' : (this.currentRules.music ?? (this.currentBiome as MusicTrack)));
      }
    }
    this.emitHud();
  }

  public startStage(index: number): void {
    this.audio.unlock();
    this.audio.resumeBgm();
    this.isCustomTest = false;
    this.soulTrial = false;
    this.enemyAiCd.clear();
    this.enemyInvuln.clear();
    this.bossInvulnTimer = 0;
    this.bossAiThinkTimer = 0;
    this.bossAiReactCd = 0;
    this.bossDashTimer = 0;
    this.versusConfig = null;
    this.player2 = null;
    this.stats = this.computeFixedStats();
    this.loadStage(index, true);
    this.screen = 'PLAYING';
    this.audio.setTrack(this.currentRules.music ?? (this.currentBiome as MusicTrack));
    const nm = localizeStageName(this.lang, this.stage.id, this.stage.name);
    this.showNotice(nm, '#f5be58');
    this.emitHud();
  }

  public startSoulTrial(): void {
    this.audio.unlock();
    this.audio.resumeBgm();
    this.isCustomTest = false;
    this.soulTrial = true;
    this.enemyAiCd.clear();
    this.enemyInvuln.clear();
    this.bossInvulnTimer = 0;
    this.bossAiThinkTimer = 0;
    this.bossAiReactCd = 0;
    this.bossDashTimer = 0;
    this.versusConfig = null;
    this.player2 = null;
    this.stats = this.computeFixedStats();
    this.loadStage(0, true);
    this.screen = 'PLAYING';
    this.audio.setTrack(this.currentRules.music ?? (this.currentBiome as MusicTrack));
    const nm = localizeStageName(this.lang, this.stage.id, this.stage.name);
    this.showNotice(`${tx(this.lang, '魂之试炼', 'SOUL TRIAL')} · ${nm}`, '#f87171');
    this.emitHud();
  }

  public startCustomStage(stage: StageConfig): void {
    this.audio.unlock();
    this.audio.resumeBgm();
    this.isCustomTest = true;
    this.soulTrial = false;
    this.enemyAiCd.clear();
    this.enemyInvuln.clear();
    this.bossInvulnTimer = 0;
    this.bossAiThinkTimer = 0;
    this.bossAiReactCd = 0;
    this.bossDashTimer = 0;
    this.versusConfig = null;
    this.player2 = null;
    this.stats = this.computeFixedStats();
    this.loadStageObject(stage, true);
    this.screen = 'PLAYING';
    this.audio.setTrack(this.currentRules.music ?? (this.currentBiome as MusicTrack));
    this.showNotice(`${tx(this.lang, '试玩', 'Playtest')} · ${stage.name}`, '#38bdf8');
    this.emitHud();
  }

  public startVersus(config: VersusConfig): void {
    this.audio.unlock();
    this.audio.resumeBgm();
    this.isCustomTest = false;
    this.soulTrial = false;
    this.enemyAiCd.clear();
    this.enemyInvuln.clear();
    this.bossInvulnTimer = 0;
    this.bossAiThinkTimer = 0;
    this.bossAiReactCd = 0;
    this.bossDashTimer = 0;
    this.crusadeIndex = 0;
    const isCrusadeLike =
      config.mode === 'crusade' || (config.mode === 'smash' && config.smashKind === 'crusade');
    const firstEntry = isCrusadeLike ? getCrusadeEntry(0) : null;
    const nextCfg: VersusConfig = {
      ...config,
      roundsToWin: isCrusadeLike ? 2 : Math.max(1, config.roundsToWin || 3),
      enemyType: firstEntry && firstEntry.kind === 'enemy' ? firstEntry.enemyType : config.enemyType,
      bossId: firstEntry && firstEntry.kind === 'boss' ? firstEntry.bossId : firstEntry ? undefined : config.bossId,
    };
    this.versusConfig = nextCfg;
    this.versusRound = 1;
    this.versusP1Wins = 0;
    this.versusP2Wins = 0;
    this.versusWinner = null;
    this.dummyTotalDmg = 0;
    this.dummyLastDmg = 0;
    this.dummyDmgWindow = [];
    this.startVersusRound();
  }

  public startOnlineMatch(client: OnlineClient, role: OnlineRole, config: VersusConfig): void {
    this.disconnectOnline();
    this.onlineClient = client;
    this.onlineRole = role;
    this.onlineSyncTimer = 0;
    this.onlineUnsub = client.onMessage((msg) => this.handleOnlineMessage(msg));
    this.startVersus({
      ...config,
      mode: 'online',
      onlineIsHost: role === 'p1',
    });
  }

  public disconnectOnline(): void {
    if (this.onlineUnsub) {
      this.onlineUnsub();
      this.onlineUnsub = null;
    }
    if (this.onlineClient) {
      this.onlineClient.leaveRoom();
      this.onlineClient = null;
    }
  }

  private handleOnlineMessage(msg: OnlineServerMessage): void {
    if (!this.versusConfig || this.versusConfig.mode !== 'online') return;
    if (msg.type === 'p:sync' && this.player2) {
      const s = msg.state;
      this.player2.x = s.x;
      this.player2.y = s.y;
      this.player2.vx = s.vx;
      this.player2.vy = s.vy;
      this.player2.facing = s.facing;
      this.player2.action = s.action as PlayerState['action'];
      this.player2.actionTimer = s.actionTimer;
      this.player2.actionDuration = s.actionDuration;
      this.player2.hp = s.hp;
      this.player2.maxHp = s.maxHp;
      this.player2.energy = s.energy;
      this.player2.knockbackPct = s.knockbackPct;
      this.player2.hurtFlash = s.hurtFlash;
      this.player2.invulnTimer = s.invulnTimer;
      if (s.onGround !== undefined) this.player2.onGround = s.onGround;
      if (s.running !== undefined) this.player2.running = s.running;
      if (s.stamina !== undefined) this.player2.stamina = s.stamina;
      if (s.marioPower) this.player2.marioPower = s.marioPower;
      if (s.starTimer !== undefined) this.player2.starTimer = s.starTimer;
      if (s.boomerang && s.boomerang.active) {
        this.remoteBoomerang = {
          active: true,
          x: s.boomerang.x,
          y: s.boomerang.y,
          vx: 0,
          vy: 0,
          returning: false,
          timer: 1,
          angle: s.boomerang.angle,
          hitIds: new Set(),
        };
      } else {
        this.remoteBoomerang = null;
      }
    } else if (msg.type === 'p:hit') {
      // Peer struck us — apply damage locally (authoritative per victim)!
      this.damagePlayer(msg.dmg, msg.knockDir, Boolean(msg.heavy));
    } else if (msg.type === 'p:proj') {
      const pr = msg.proj;
      this.projectiles.push({
        id: this.nextId++,
        netId: pr.netId,
        x: pr.x,
        y: pr.y,
        vx: pr.vx,
        vy: pr.vy,
        r: pr.r,
        damage: pr.damage,
        fromPlayer: false,
        owner: 'p2',
        life: pr.life,
        maxLife: pr.life,
        color: pr.color,
        glow: pr.glow,
        kind: pr.kind,
        hitIds: new Set(),
      });
    } else if (msg.type === 'p:parry') {
      // Opponent parried our projectile — flip it cleanly on our screen too so WE don't keep pushing damage!
      const target = this.projectiles.find((x) => x.netId === msg.netId);
      if (target) {
        target.x = msg.x;
        target.y = msg.y;
        target.vx = msg.vx;
        target.vy = msg.vy;
        target.damage = msg.damage;
        target.fromPlayer = false;
        target.owner = 'p2';
        target.hitIds.clear();
        target.life = Math.max(target.life, 1.8);
        target.maxLife = Math.max(target.maxLife, target.life);
        target.color = msg.color;
        this.spawnBurst(msg.x, msg.y, '#fef08a', 7, 90, 'spark');
        this.spawnText(msg.x, msg.y - 8, tx(this.lang, '弹反!', 'PARRY!'), '#fef08a', 0.95);
        this.audio.sfxSwordBlock();
        this.hitstop = Math.max(this.hitstop, 0.03);
      }
    } else if (msg.type === 'p:proj_kill') {
      const idx = this.projectiles.findIndex((x) => x.netId === msg.netId);
      if (idx >= 0) this.projectiles.splice(idx, 1);
    } else if (msg.type === 'p:fx') {
      this.handleOnlineFx(msg.fx);
    } else if (msg.type === 'p:ko') {
      // Convert global winner role ('p1'|'p2') into local perspective ('p1'=me, 'p2'=opponent)!
      const localWinner: 'p1' | 'p2' = msg.winner === this.onlineRole ? 'p1' : 'p2';
      this.triggerVersusKO(localWinner, false);
    } else if (msg.type === 'room:rematch') {
      this.versusRound = 1;
      this.versusP1Wins = 0;
      this.versusP2Wins = 0;
      this.versusWinner = null;
      this.startVersusRound();
    } else if (msg.type === 'room:peer_left') {
      this.showNotice(tx(this.lang, '对手已离开房间', 'Opponent disconnected'), '#fb7185');
      this.versusPhase = 'done';
      this.versusBanner = tx(this.lang, '对手断开连接', 'Opponent Left');
      this.emitHud();
    }
  }

  private handleOnlineFx(fx: OnlineFxPayload): void {
    if (fx.kind === 'slash') {
      this.slashes.push({
        x: fx.x,
        y: fx.y,
        facing: fx.facing,
        radius: fx.radius,
        kind: fx.slashKind,
        color: fx.color,
        life: fx.life,
        maxLife: fx.life,
      });
      if (fx.slashKind === 'spin') this.audio.sfxSkill();
      else this.audio.sfxSwing(fx.step ?? 0);
    } else if (fx.kind === 'dash') {
      this.audio.sfxDash();
      this.spawnDust(fx.x, fx.y, 6);
    } else if (fx.kind === 'bombSpawn') {
      this.bombs.push({
        id: this.nextId++,
        remoteId: fx.remoteId,
        x: fx.x,
        y: fx.y,
        vx: fx.vx,
        vy: fx.vy,
        fuse: fx.fuse,
        maxFuse: fx.fuse,
        onGround: false,
      });
      this.audio.sfxEquip();
    } else if (fx.kind === 'bombExplode') {
      const idx = this.bombs.findIndex((b) => b.remoteId === fx.remoteId);
      if (idx >= 0) this.bombs.splice(idx, 1);
      this.audio.sfxBombExplode();
      this.shakeMag = Math.max(this.shakeMag, 8);
      this.spawnBurst(fx.x, fx.y, '#fb923c', 18, 130, 'ember');
      this.particles.push({ x: fx.x, y: fx.y, vx: 0, vy: 0, size: 36, color: '#fef08a', life: 0.28, maxLife: 0.28, gravity: 0, kind: 'ring' });
      // Defender-authoritative bomb blast hit check!
      const p1 = this.player;
      if (p1.action !== 'dead' && Math.hypot(p1.x + p1.w / 2 - fx.x, p1.y + p1.h / 2 - fx.y) < 62) {
        this.damagePlayer(38, p1.x + p1.w / 2 >= fx.x ? 1 : -1, true);
      }
    } else if (fx.kind === 'diveSlam') {
      this.shakeMag = Math.max(this.shakeMag, 6.5);
      this.audio.sfxBombExplode();
      this.spawnBurst(fx.x, fx.y - 4, '#60a5fa', 14, 110, 'shard');
      this.particles.push({ x: fx.x, y: fx.y - 4, vx: 0, vy: 0, size: 28, color: '#60a5fa', life: 0.24, maxLife: 0.24, gravity: 0, kind: 'ring' });
    } else if (fx.kind === 'parry') {
      this.spawnBurst(fx.x, fx.y, '#fef08a', 7, 90, 'spark');
      this.spawnText(fx.x, fx.y - 8, tx(this.lang, '弹反!', 'PARRY!'), '#fef08a', 0.95);
      this.audio.sfxSwordBlock();
    } else if (fx.kind === 'burst') {
      this.spawnBurst(fx.x, fx.y, fx.color, fx.count, fx.spd, fx.pKind);
    }
  }

  public rematchVersus(): void {
    if (!this.versusConfig) return;
    if (this.versusConfig.mode === 'online' && this.onlineClient) {
      this.onlineClient.sendRematch();
      return;
    }
    this.startVersus(this.versusConfig);
  }

  private startVersusRound(): void {
    if (!this.versusConfig) return;
    const cfg = this.versusConfig;
    const arenaStage = buildVersusStage(cfg);
    this.stats = this.computeFixedStats();
    this.loadStageObject(arenaStage, true);
    const isSmash =
      cfg.mode === 'smash' ||
      (cfg.mode === 'cpu_vs_cpu' && cfg.watchSubMode === 'smash') ||
      (cfg.mode === 'online' && cfg.onlineSubMode === 'smash');
    const isPvpFighter =
      cfg.mode === 'cpu_fighter' ||
      cfg.mode === 'local_2p' ||
      cfg.mode === 'online' ||
      (cfg.mode === 'smash' && (!cfg.smashKind || cfg.smashKind === 'cpu_fighter')) ||
      (cfg.mode === 'cpu_vs_cpu' && (cfg.watchSubMode === 'duel' || cfg.watchSubMode === 'smash'));
    const groundY = isSmash ? 204 : 232;

    this.player.maxHp = isPvpFighter ? 260 : Math.max(180, this.stats.maxHp);
    this.player.hp = this.player.maxHp;
    this.player.knockbackPct = 0;
    this.player.energy = 25;
    this.player.marioPower = 'normal';
    this.player.potions = isPvpFighter || cfg.mode === 'practice' ? 0 : 2;
    this.player.stamina = this.player.maxStamina;
    this.player.staminaExhausted = false;
    this.player.staminaShowTimer = 0;

    // For online matches, Host spawns left, Guest spawns right so positions match cleanly!
    const isOnlineGuest = cfg.mode === 'online' && this.onlineRole === 'p2';
    this.player.facing = isOnlineGuest ? -1 : 1;
    this.player.x = isOnlineGuest ? (isSmash ? 350 : arenaStage.worldWidth - 98) : isSmash ? 175 : 84;
    this.player.y = groundY - this.player.h;

    if (isPvpFighter) {
      const oppX = isOnlineGuest ? (isSmash ? 175 : 84) : isSmash ? 350 : arenaStage.worldWidth - 98;
      this.player2 = this.createFighterEntity(oppX, groundY - 28, isOnlineGuest ? 1 : -1, 260);
    } else {
      this.player2 = null;
    }

    if (this.boss) {
      this.boss.active = true;
      this.bossLocked = false;
      this.boss.pattern = 'walk';
      this.boss.patternTimer = 0.25;
      this.boss.knockbackPct = 0;
      this.boss.stunTimer = 0;
    }
    this.enemyAiCd.clear();
    this.enemyInvuln.clear();
    this.bossInvulnTimer = 0;
    this.bossAiThinkTimer = 0.15;
    this.bossAiReactCd = 0;
    this.bossDashTimer = 0;

    this.versusPhase = 'intro';
    this.versusTimer = 1.05;
    this.remoteBoomerang = null;
    this.remoteBoomerangHitCd = 0;
    this.onlineSyncTimer = 0.04;
    this.draggingDummyId = null;
    const isDummy =
      (cfg.mode === 'practice' && cfg.practiceKind === 'dummy') ||
      (cfg.mode === 'smash' && cfg.smashKind === 'dummy');
    const isCrusadeLike =
      cfg.mode === 'crusade' || (cfg.mode === 'smash' && cfg.smashKind === 'crusade');

    if (isDummy) {
      this.versusBanner = tx(this.lang, '稻草人练习 · 可鼠标拖拽移动', 'Training Dummy · Drag to Move');
    } else if (isCrusadeLike) {
      const opp = getVersusOpponentName(cfg, this.lang);
      this.versusBanner = tx(
        this.lang,
        `讨伐 ${this.crusadeIndex + 1}/${VERSUS_CRUSADE_TOTAL} · ${opp} · 第 ${this.versusRound} 局`,
        `Gauntlet ${this.crusadeIndex + 1}/${VERSUS_CRUSADE_TOTAL} · ${opp} · R${this.versusRound}`
      );
    } else if (isSmash) {
      this.versusBanner = tx(this.lang, `击飞赛 · 第 ${this.versusRound} 回合`, `Ring-Out · Round ${this.versusRound}`);
    } else if (cfg.mode === 'cpu_vs_cpu') {
      this.versusBanner = tx(this.lang, `斗蛐蛐观战 · 第 ${this.versusRound} 回合`, `CPU Watch · Round ${this.versusRound}`);
    } else if (cfg.mode === 'online') {
      this.versusBanner = tx(
        this.lang,
        `联机对战 (${cfg.onlineRoomCode ?? ''}) · 第 ${this.versusRound} 回合`,
        `Online (${cfg.onlineRoomCode ?? ''}) · Round ${this.versusRound}`
      );
    } else {
      this.versusBanner = tx(this.lang, `第 ${this.versusRound} 回合 · 准备!`, `Round ${this.versusRound} · Ready!`);
    }
    this.cpuThinkTimer = 0;
    this.cpuDesiredDir = -1;
    this.cpuHoldJump = false;
    this.cpuWantDrop = false;
    this.cpuStuckTimer = 0;
    this.cpuP1ThinkTimer = 0;
    this.cpuP1DesiredDir = 1;
    this.cpuP1StuckTimer = 0;
    this.screen = 'PLAYING';
    this.audio.setTrack(arenaStage.mainRoom.rules.music ?? 'versus');
    this.audio.sfxBossRoar();
    this.emitHud();
  }

  private createFighterEntity(x: number, y: number, facing: 1 | -1, maxHp: number): PlayerState {
    return {
      x,
      y,
      vx: 0,
      vy: 0,
      w: 14,
      h: 28,
      facing,
      onGround: false,
      wallDir: 0,
      wallJumpLock: 0,
      coyoteTimer: 0,
      jumpBuffer: 0,
      jumpsLeft: 1,
      hp: maxHp,
      maxHp,
      knockbackPct: 0,
      energy: 25,
      maxEnergy: 100,
      stamina: 100,
      maxStamina: 100,
      staminaRegenDelay: 0,
      parryBuffTimer: 0,
      potions: 0,
      maxFlasks: 0,
      smallKeys: 0,
      hasBossKey: false,
      hasBoomerang: false,
      hasBombs: false,
      bombs: 0,
      maxBombs: 0,
      boomerangCd: 0,
      marioPower: 'normal',
      starTimer: 0,
      action: 'idle',
      actionTimer: 0,
      actionDuration: 0,
      comboStep: 0,
      comboWindow: 0,
      attackQueued: false,
      attackHitIds: new Set(),
      dashCooldown: 0,
      invulnTimer: 0,
      hurtFlash: 0,
      skill1Cd: 0,
      skill2Cd: 0,
      animTime: 0,
      running: true,
      scarf: Array.from({ length: 6 }, (_, i) => ({ x: x + i * 3, y: y + 8 })),
      afterimages: [],
      lastCheckpointX: x,
      lastCheckpointY: y + 28,
      lastCheckpointRoom: 'main',
      stepTimer: 0,
    };
  }

  public restartStage(): void {
    if (this.versusConfig) {
      this.rematchVersus();
    } else if (this.isCustomTest) {
      this.startCustomStage(this.stage);
    } else {
      this.startStage(this.stageIndex);
    }
  }

  public nextStage(): void {
    if (this.isCustomTest) {
      this.startCustomStage(this.stage);
      return;
    }
    if (this.stageIndex + 1 < STAGES.length) {
      this.startStage(this.stageIndex + 1);
    } else {
      this.setScreen('TITLE_MENU');
    }
  }

  public respawnAtCheckpoint(): void {
    this.audio.unlock();
    if (this.currentRoomId !== this.player.lastCheckpointRoom) {
      this.switchRoomImmediate(this.player.lastCheckpointRoom, this.player.lastCheckpointX, this.player.lastCheckpointY - this.player.h - 2);
    } else {
      this.player.x = this.player.lastCheckpointX;
      this.player.y = this.player.lastCheckpointY - this.player.h - 2;
    }
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.hp = this.stats.maxHp;
    this.player.energy = 0;
    this.player.stamina = this.player.maxStamina;
    this.player.action = 'idle';
    this.player.invulnTimer = 1.4;
    this.player.hurtFlash = 0;
    this.playerDeathTimer = 0;
    if (this.currentRules.useStamina) {
      this.player.potions = this.player.maxFlasks;
    } else if (this.player.potions < 1) {
      this.player.potions = 1;
    }
    if (this.boss && this.bossLocked && !this.boss.dead && this.stage.boss) {
      this.boss.hp = this.boss.maxHp;
      this.boss.phase = 1;
      this.boss.active = false;
      this.boss.x = this.stage.boss.x;
      this.boss.y = this.stage.boss.y;
      this.boss.pattern = 'idle';
      this.boss.eyeExposed = false;
      this.boss.fallingIntoLava = false;
      this.bossLocked = false;
      this.audio.setTrack(this.currentBiome as MusicTrack);
    }
    this.projectiles = [];
    this.bombs = [];
    this.bridgeCollapseQueue = [];
    this.snapCameraToPlayer();
    this.screen = 'PLAYING';
    this.emitHud();
  }

  public togglePause(): void {
    if (this.screen === 'PLAYING') {
      this.screen = 'PAUSED';
      this.keys.clear();
      this.audio.pauseBgm();
      this.emitHud();
    } else if (this.screen === 'PAUSED') {
      this.screen = 'PLAYING';
      this.audio.resumeBgm();
      this.emitHud();
    }
  }

  public usePotion(): void {
    if (this.screen !== 'PLAYING' || this.player.action === 'dead') return;
    if (this.player.potions <= 0 || this.player.hp >= this.player.maxHp) return;
    this.player.potions -= 1;
    if (!this.currentRules.useStamina) {
      this.save.potions = this.player.potions;
      saveSlot(this.save);
      this.onSaveChange(this.save);
    }
    const heal = Math.round(this.player.maxHp * (this.currentRules.useStamina ? 0.55 : 0.45));
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
    this.audio.sfxPotion();
    this.spawnText(this.player.x + this.player.w / 2, this.player.y - 6, `+${heal}`, '#6df2a4', 1.15);
    this.spawnBurst(this.player.x + this.player.w / 2, this.player.y + this.player.h / 2, '#6df2a4', 12, 55, 'heal');
    this.emitHud();
  }



  // Virtual / UI Action Triggers
  public setTouchMove(dir: -1 | 0 | 1): void {
    this.touchMove = dir;
  }
  public triggerJump(): void {
    this.audio.unlock();
    if (this.screen !== 'PLAYING' || this.player.action === 'dead') return;
    this.player.jumpBuffer = 0.13;
  }
  public triggerAttack(): void {
    this.audio.unlock();
    if (this.screen !== 'PLAYING' || this.player.action === 'dead') return;
    this.tryAttack();
  }
  public triggerDash(): void {
    this.audio.unlock();
    if (this.screen !== 'PLAYING' || this.player.action === 'dead') return;
    this.tryDash();
  }
  public triggerSkill1(): void {
    this.audio.unlock();
    if (this.screen !== 'PLAYING' || this.player.action === 'dead') return;
    this.trySkillWave();
  }
  public triggerSkill2(): void {
    this.audio.unlock();
    if (this.screen !== 'PLAYING' || this.player.action === 'dead') return;
    this.trySkillSlam();
  }
  public triggerBoomerang(): void {
    this.audio.unlock();
    if (this.screen !== 'PLAYING' || this.player.action === 'dead') return;
    this.tryBoomerang();
  }
  public triggerBomb(): void {
    this.audio.unlock();
    if (this.screen !== 'PLAYING' || this.player.action === 'dead') return;
    this.tryPlaceBomb();
  }
  public triggerInteract(): void {
    this.audio.unlock();
    if (this.screen !== 'PLAYING' || this.player.action === 'dead') return;
    this.tryInteract();
  }

  // =========================================================================
  // STAGE & ROOM LOADING / PERSISTENCE
  // =========================================================================

  private makeLootFromFixed(f: FixedPickupSpawn): LootItem {
    return {
      id: this.nextId++,
      x: f.x,
      y: f.y,
      vx: 0,
      vy: 0,
      kind: f.kind,
      value: f.value,
      equipId: f.equipId,
      life: 9999,
      bobOffset: Math.random() * 6,
      persistentId: f.id,
    };
  }

  private buildRoomRuntime(id: string): RoomRuntimeState {
    const def: RoomDefinition =
      id === 'main' ? this.stage.mainRoom : this.stage.subRooms?.[id] ?? this.stage.mainRoom;
    const u = unpackRoom(def);
    const propOffset = id === 'main' ? 1 : 1000;
    return {
      id: def.id,
      name: def.name,
      rules: { ...def.rules },
      biome: def.rules.biome,
      previewImage: def.rules.previewImage,
      worldWidth: def.width,
      worldHeight: def.height,
      platforms: u.platforms.map((p) => ({ ...p })),
      hazards: u.hazards.map((h) => ({ ...h })),
      props: u.props.map((p, i) => ({ ...p, id: propOffset + i, broken: false, hitFlash: 0 })),
      enemies: u.enemies.map((sp, i) => this.createEnemy(sp, i, def.id)),
      bossConfig: u.boss ? { ...u.boss } : null,
      doors: u.doors.map((d) => ({ ...d })),
      bombableWalls: u.bombableWalls.map((bw) => ({ ...bw })),
      pushBlocks: u.pushBlocks.map((pb) => ({ ...pb, vx: 0, vy: 0, onGround: false })),
      plates: u.plates.map((pl) => ({ ...pl, active: false })),
      gates: u.gates.map((g) => ({ ...g })),
      crystalToggles: u.crystalToggles.map((ct) => ({ ...ct, hitFlash: 0, cooldown: 0 })),
      levers: u.levers.map((lv) => ({ ...lv })),
      marioBlocks: u.marioBlocks.map((mb) => ({ ...mb, bumpOffset: 0, bumpVel: 0, broken: false })),
      marioPipes: u.marioPipes.map((mp) => ({ ...mp })),
      checkpoints: u.checkpoints.map((c, i) => ({
        id: i + 1,
        x: c.x,
        y: c.y,
        activated: false,
        label: c.label,
      })),
      seals: u.seals.map((s, i) => ({ id: i + 1, x: s.x, y: s.y, lit: false, hitFlash: 0 })),
      flagpole: u.flagpole ? { ...u.flagpole } : null,
      axes: u.axes.map((a) => ({ ...a })),
      npcs: u.npcs.map((n) => ({ ...n })),
      goals: u.goals.map((g) => ({ ...g })),
      loot: u.pickups.map((f) => this.makeLootFromFixed(f)),
      collectedPickups: new Set(),
    };
  }

  private saveCurrentRoomState(): void {
    const existing = this.roomStates.get(this.currentRoomId);
    if (!existing) return;
    existing.props = this.props;
    existing.enemies = this.enemies;
    existing.doors = this.doors;
    existing.bombableWalls = this.bombableWalls;
    existing.pushBlocks = this.pushBlocks;
    existing.plates = this.plates;
    existing.gates = this.gates;
    existing.crystalToggles = this.crystalToggles;
    existing.levers = this.levers;
    existing.marioBlocks = this.marioBlocks;
    existing.marioPipes = this.marioPipes;
    existing.checkpoints = this.checkpoints;
    existing.seals = this.seals;
    existing.flagpole = this.flagpole;
    existing.axes = this.axes;
    existing.npcs = this.npcs;
    existing.goals = this.goals;
    existing.loot = this.loot.filter((l) => Boolean(l.persistentId));
    existing.collectedPickups = this.collectedPickups;
  }

  private applyRoomState(rs: RoomRuntimeState): void {
    this.currentRoomId = rs.id;
    this.currentZoneName = rs.name;
    this.currentRules = rs.rules;
    this.currentBiome = rs.biome;
    this.currentPreviewImage = rs.previewImage;
    this.worldWidth = rs.worldWidth;
    this.worldHeight = rs.worldHeight;
    this.platforms = rs.platforms;
    this.hazards = rs.hazards;
    this.props = rs.props;
    this.enemies = rs.enemies;
    this.doors = rs.doors;
    this.bombableWalls = rs.bombableWalls;
    this.pushBlocks = rs.pushBlocks;
    this.plates = rs.plates;
    this.gates = rs.gates;
    this.crystalToggles = rs.crystalToggles;
    this.levers = rs.levers;
    this.marioBlocks = rs.marioBlocks;
    this.marioPipes = rs.marioPipes;
    this.checkpoints = rs.checkpoints;
    this.seals = rs.seals;
    this.flagpole = rs.flagpole;
    this.axes = rs.axes;
    this.npcs = rs.npcs;
    this.goals = rs.goals;
    this.loot = [...rs.loot];
    this.collectedPickups = rs.collectedPickups;
    this.projectiles = [];
    this.bombs = [];
    this.bridgeCollapseQueue = [];
    this.boomerang.active = false;
    this.renderer.preloadStageBackground(rs.biome, rs.previewImage);
  }

  private switchRoomImmediate(targetRoom: string, x: number, y: number): void {
    this.saveCurrentRoomState();
    let rs = this.roomStates.get(targetRoom);
    if (!rs) {
      rs = this.buildRoomRuntime(targetRoom);
      this.roomStates.set(targetRoom, rs);
    }
    this.applyRoomState(rs);
    this.player.x = x;
    this.player.y = y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.snapCameraToPlayer();
    const track: MusicTrack = this.bossLocked ? 'boss' : (this.currentRules.music ?? (this.currentBiome as MusicTrack));
    this.audio.setTrack(track);
    if (targetRoom !== 'main') {
      this.showNotice(rs.name, '#7ed6ff');
    }
    this.emitHud();
  }

  private startRoomTransition(targetRoom: string, x: number, y: number, sfx: 'door' | 'pipe' = 'door'): void {
    if (this.pendingRoomSwitch) return;
    if (sfx === 'pipe') this.audio.sfxPipe();
    else this.audio.sfxDoor();
    this.pendingRoomSwitch = { roomId: targetRoom, x, y };
  }

  private startStageTransition(stageIndex: number, x: number, y: number, sfx: 'door' | 'pipe' = 'pipe'): void {
    if (this.pendingRoomSwitch) return;
    if (sfx === 'pipe') this.audio.sfxPipe();
    else this.audio.sfxDoor();
    this.save.unlockedStage = Math.max(this.save.unlockedStage, stageIndex);
    this.persistToolState();
    this.pendingRoomSwitch = { stageIndex, x, y };
    const nextStage = STAGES[stageIndex];
    const nextNm = nextStage ? localizeStageName(this.lang, nextStage.id, nextStage.name) : tx(this.lang, '下一关', 'Next Stage');
    this.showNotice(tx(this.lang, `前往 ${nextNm}`, `Warping to ${nextNm}`), '#7ed6ff');
  }

  private persistToolState(): void {
    if (this.player) {
      this.save.hasBoomerang = this.player.hasBoomerang;
      this.save.hasBombs = this.player.hasBombs;
      this.save.bombs = this.player.bombs;
      this.save.maxBombs = this.player.maxBombs;
      this.save.maxFlasks = this.player.maxFlasks;
      this.save.marioPower = this.player.marioPower;
    }
    saveSlot(this.save);
    this.onSaveChange(this.save);
  }

  private loadStage(index: number, resetScore: boolean): void {
    this.stageIndex = Math.max(0, Math.min(STAGES.length - 1, index));
    this.loadStageObject(STAGES[this.stageIndex], resetScore);
  }

  private loadStageObject(stageObj: StageConfig, resetScore: boolean): void {
    this.stage = stageObj;
    this.stats = this.computeFixedStats();
    this.roomStates.clear();
    this.pendingRoomSwitch = null;
    this.roomFade = 0;
    this.playerDeathTimer = 0;
    this.stageClearPending = false;
    this.stageClearTimer = 0;
    this.stageClearAudioPlayed = false;
    this.bridgeClearAudioPending = false;
    this.finalClearReturnMenu = false;
    this.hidePlayer = false;
    this.starBgmActive = false;
    this.bloodStains = [];
    this.bloodDrops = [];
    this.gibs = [];
    this.pendingEnemySpawns = [];
    this.remoteBoomerang = null;
    this.draggingDummyId = null;

    const sx = this.stage.spawnX;
    const sy = this.stage.spawnY;
    const savedMaxFlasks = this.save.maxFlasks ?? 3;
    const hasBombs = Boolean(this.save.hasBombs);
    const maxBombs = this.save.maxBombs ?? 10;
    const startRules = this.stage.mainRoom.rules;

    this.player = {
      x: sx,
      y: sy,
      vx: 0,
      vy: 0,
      w: 14,
      h: 28,
      facing: 1,
      onGround: false,
      wallDir: 0,
      wallJumpLock: 0,
      coyoteTimer: 0,
      jumpBuffer: 0,
      jumpsLeft: 1,
      hp: this.stats.maxHp,
      maxHp: this.stats.maxHp,
      knockbackPct: 0,
      energy: 0,
      maxEnergy: 100,
      stamina: 100,
      maxStamina: 100,
      staminaRegenDelay: 0,
      parryBuffTimer: 0,
      potions: startRules.useStamina ? savedMaxFlasks : Math.max(1, this.save.potions),
      maxFlasks: savedMaxFlasks,
      smallKeys: 0,
      hasBossKey: false,
      hasBoomerang: Boolean(this.save.hasBoomerang),
      hasBombs,
      bombs: hasBombs ? Math.max(this.save.bombs ?? 0, 5) : 0,
      maxBombs,
      boomerangCd: 0,
      marioPower: this.save.marioPower ?? 'normal',
      starTimer: 0,
      action: 'idle',
      actionTimer: 0,
      actionDuration: 0,
      comboStep: 0,
      comboWindow: 0,
      attackQueued: false,
      attackHitIds: new Set(),
      dashCooldown: 0,
      invulnTimer: 0,
      hurtFlash: 0,
      skill1Cd: 0,
      skill2Cd: 0,
      animTime: 0,
      running: true,
      scarf: Array.from({ length: 6 }, (_, i) => ({ x: sx - i * 3, y: sy + 8 })),
      afterimages: [],
      lastCheckpointX: sx,
      lastCheckpointY: sy + 28,
      lastCheckpointRoom: 'main',
      stepTimer: 0,
    };

    const mainRs = this.buildRoomRuntime('main');
    this.roomStates.set('main', mainRs);
    this.applyRoomState(mainRs);

    const bc = mainRs.bossConfig ?? this.stage.boss;
    if (bc) {
      this.boss = {
        id: bc.id,
        name: bc.name,
        title: bc.title,
        x: bc.x,
        y: bc.y,
        vx: 0,
        vy: 0,
        w: bc.id === 'eyegolem' ? 58 : bc.id === 'bowser' ? 40 : 40,
        h: bc.id === 'eyegolem' ? 72 : bc.id === 'bowser' ? 56 : 60,
        facing: -1,
        hp: bc.maxHp,
        maxHp: bc.maxHp,
        phase: 1,
        maxPhases: bc.phases,
        arenaMinX: bc.arenaMinX,
        arenaMaxX: bc.arenaMaxX,
        active: false,
        pattern: 'idle',
        patternStep: 0,
        patternTimer: 1.0,
        hitFlash: 0,
        animTime: 0,
        onGround: false,
        hasDealtHit: false,
        dead: false,
        deathTimer: 1.5,
        targetX: bc.x,
        pendingPillars: [],
        eyeExposed: false,
        fallingIntoLava: false,
        knockbackPct: 0,
        stunTimer: 0,
      };
    } else {
      this.boss = null;
    }

    this.particles = [];
    this.slashes = [];
    this.texts = [];
    this.bossLocked = false;
    this.checkpointSaved = false;
    this.flagProgress = 0;
    this.elapsed = 0;
    this.defeatedCount = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    if (resetScore) this.score = 0;

    // Preload all biome zones for smooth cross-zone transitions in Stage 1
    if (this.stage.biomeZones) {
      this.stage.biomeZones.forEach((bz) => this.renderer.preloadStageBackground(bz.biome, bz.previewImage));
    }
    this.snapCameraToPlayer();
  }

  private createEnemy(sp: EnemySpawn, idx: number, roomTag: string): EnemyEntity {
    const isSouls = this.stage.genre === 'souls';
    const baseMap: Record<EnemyEntity['type'], { w: number; h: number; hp: number; atk: number; coins: number; aggro: number; range: number }> = {
      sentinel: { w: 14, h: 28, hp: isSouls ? 195 : 135, atk: isSouls ? 42 : 28, coins: isSouls ? 28 : 14, aggro: 185, range: 34 },
      archer: { w: 14, h: 28, hp: isSouls ? 128 : 92, atk: isSouls ? 30 : 22, coins: isSouls ? 24 : 14, aggro: 270, range: 225 },
      charger: { w: 28, h: 26, hp: isSouls ? 245 : 165, atk: isSouls ? 48 : 34, coins: isSouls ? 36 : 20, aggro: 215, range: 175 },
      wisp: { w: 18, h: 18, hp: isSouls ? 120 : 84, atk: isSouls ? 32 : 24, coins: isSouls ? 20 : 12, aggro: 225, range: 165 },
      frost_golem: { w: 30, h: 40, hp: isSouls ? 540 : 400, atk: isSouls ? 68 : 52, coins: isSouls ? 72 : 42, aggro: 265, range: 195 },
      magma_imp: { w: 20, h: 20, hp: isSouls ? 150 : 102, atk: isSouls ? 38 : 28, coins: isSouls ? 34 : 22, aggro: 275, range: 225 },
      octorok: { w: 20, h: 18, hp: 96, atk: 26, coins: 16, aggro: 240, range: 195 },
      slime: { w: 20, h: 18, hp: 108, atk: 26, coins: 14, aggro: 185, range: 30 },
      mini_slime: { w: 13, h: 12, hp: 56, atk: 20, coins: 8, aggro: 185, range: 24 },
      wizzrobe: { w: 16, h: 28, hp: 145, atk: 34, coins: 24, aggro: 250, range: 215 },
      goomba: { w: 16, h: 16, hp: 46, atk: 28, coins: 10, aggro: 240, range: 20 },
      koopa: { w: 16, h: 16, hp: 68, atk: 30, coins: 15, aggro: 240, range: 20 },
      red_koopa: { w: 16, h: 16, hp: 74, atk: 32, coins: 18, aggro: 240, range: 20 },
      paratroopa: { w: 16, h: 16, hp: 82, atk: 32, coins: 22, aggro: 260, range: 22 },
      piranha: { w: 16, h: 22, hp: 84, atk: 34, coins: 20, aggro: 140, range: 18 },
      dummy: { w: 20, h: 34, hp: 99999, atk: 0, coins: 0, aggro: 0, range: 0 },
    };
    const b = baseMap[sp.type];
    const isKoopaFamily = sp.type === 'koopa' || sp.type === 'red_koopa' || sp.type === 'paratroopa';
    return {
      id: `e_${this.stageIndex}_${roomTag}_${idx}_${this.nextId++}`,
      type: sp.type,
      x: sp.x,
      y: sp.y,
      vx: 0,
      vy: 0,
      w: b.w,
      h: b.h,
      facing: -1,
      hp: b.hp,
      maxHp: b.hp,
      atk: b.atk,
      coins: b.coins,
      patrolMin: sp.patrolMin ?? sp.x - 70,
      patrolMax: sp.patrolMax ?? sp.x + 70,
      aiState: 'patrol',
      stateTimer: 0.45 + Math.random() * 0.4,
      hitFlash: 0,
      animTime: Math.random() * 5,
      onGround: false,
      hasDealtHit: false,
      baseY: sp.y,
      aggroRange: b.aggro,
      attackRange: b.range,
      deadTimer: 0.4,
      shielding: sp.type === 'sentinel',
      shellState: isKoopaFamily ? 'walk' : undefined,
      winged: sp.type === 'paratroopa' ? (sp.winged ?? true) : false,
      piranhaPhase: sp.type === 'piranha' ? Math.random() * Math.PI * 2 : undefined,
      teleportCd: sp.type === 'wizzrobe' ? 2.4 : undefined,
      activated: false,
      knockbackPct: 0,
      originX: sp.x,
      originY: sp.y,
      isDummy: sp.type === 'dummy',
    };
  }

  // =========================================================================
  // INPUT HANDLING
  // =========================================================================

  private handleKeyDown(e: KeyboardEvent): void {
    const k = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(k)) e.preventDefault();
    this.audio.unlock();

    if (k === 'Escape' || k === 'KeyP') {
      if (this.screen === 'PLAYING' || this.screen === 'PAUSED') this.togglePause();
      return;
    }
    if (this.screen !== 'PLAYING' || e.repeat) return;

    this.keys.add(k);
    const isLocal2P = this.versusConfig?.mode === 'local_2p';

    // P2 Controls in Local 2-Player Versus Mode (Arrow keys + right-hand action keys)
    if (isLocal2P && this.player2 && this.versusPhase === 'fight') {
      if (k === 'ArrowUp') {
        this.player2.jumpBuffer = 0.13;
      } else if (k === 'Enter' || k === 'Slash' || k === 'Numpad1') {
        this.tryFighterAttack(this.player2, 'p2', this.keys.has('ArrowDown'));
      } else if (k === 'ShiftRight' || k === 'Period' || k === 'Numpad2') {
        this.tryFighterDash(this.player2, 'p2');
      } else if (k === 'Semicolon' || k === 'Numpad4') {
        this.tryFighterSkillWave(this.player2, 'p2');
      } else if (k === 'Quote' || k === 'Numpad5') {
        this.tryFighterSkillSpin(this.player2, 'p2');
      }
    }

    // Ignore manual player input when watching CPU vs CPU mode!
    if (this.versusConfig?.mode === 'cpu_vs_cpu') return;

    // P1 Controls (ignore Arrow keys & ShiftRight during local_2p so zero key conflicts!)
    if (k === 'KeyE') {
      this.tryInteract();
    } else if (k === 'KeyW' || (!isLocal2P && k === 'ArrowUp')) {
      if (!this.tryInteract()) {
        this.player.jumpBuffer = 0.13;
      }
    } else if (k === 'Space') {
      this.player.jumpBuffer = 0.13;
    } else if (k === 'KeyS' || (!isLocal2P && k === 'ArrowDown')) {
      this.tryEnterPipeDown();
    } else if (k === 'KeyJ' || k === 'KeyZ') {
      this.tryAttack();
    } else if (k === 'KeyK' || k === 'KeyX' || k === 'ShiftLeft' || (!isLocal2P && k === 'ShiftRight')) {
      this.tryDash();
    } else if (k === 'KeyU' || k === 'KeyC') {
      this.trySkillWave();
    } else if (k === 'KeyI' || k === 'KeyV') {
      this.trySkillSlam();
    } else if (k === 'KeyF' || k === 'KeyR') {
      this.tryBoomerang();
    } else if (k === 'KeyG' || k === 'KeyB') {
      this.tryPlaceBomb();
    } else if (k === 'KeyQ' || k === 'KeyH') {
      this.usePotion();
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    const k = e.code;
    this.keys.delete(k);
    const isLocal2P = this.versusConfig?.mode === 'local_2p';
    if (isLocal2P && k === 'ArrowUp' && this.player2 && this.player2.vy < -120) {
      this.player2.vy *= 0.56;
    }
    if ((k === 'KeyW' || (!isLocal2P && k === 'ArrowUp') || k === 'Space') && this.player.vy < -120) {
      this.player.vy *= 0.56;
    }
  }

  // =========================================================================
  // MAIN FIXED-TIMESTEP LOOP
  // =========================================================================

  private startLoop(): void {
    this.lastTs = performance.now();
    const tick = (ts: number) => {
      const rawDt = Math.min(0.05, (ts - this.lastTs) / 1000);
      this.lastTs = ts;
      this.accumulator += rawDt;
      while (this.accumulator >= FIXED_DT) {
        this.update(FIXED_DT);
        this.accumulator -= FIXED_DT;
      }
      this.draw();
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  private update(dt: number): void {
    this.time += dt;
    if (this.noticeTimer > 0) {
      this.noticeTimer -= dt;
      if (this.noticeTimer <= 0) this.notice = null;
    }

    if (this.screen === 'TITLE_MENU') {
      this.camX = 160 + Math.sin(this.time * 0.14) * 140;
      this.camY = 12;
      this.player.animTime += dt;
      return;
    }
    if (this.screen === 'PAUSED') return;

    // Room / Stage transition fade curtain
    if (this.pendingRoomSwitch) {
      this.roomFade = Math.min(1, this.roomFade + dt * 4.5);
      if (this.roomFade >= 1) {
        const sw = this.pendingRoomSwitch;
        this.pendingRoomSwitch = null;
        if (sw.stageIndex !== undefined) {
          this.loadStage(sw.stageIndex, false);
          this.player.x = sw.x;
          this.player.y = sw.y;
          this.snapCameraToPlayer();
          this.audio.setTrack(this.currentRules.music ?? (this.currentBiome as MusicTrack));
          const nextNm = localizeStageName(this.lang, this.stage.id, this.stage.name);
          this.showNotice(this.soulTrial ? `${tx(this.lang, '魂之试炼', 'SOUL TRIAL')} · ${nextNm}` : nextNm, this.soulTrial ? '#f87171' : '#f5be58');
          this.emitHud();
        } else if (sw.roomId) {
          this.switchRoomImmediate(sw.roomId, sw.x, sw.y);
        }
      }
      return;
    } else if (this.roomFade > 0) {
      this.roomFade = Math.max(0, this.roomFade - dt * 4.0);
    }

    if (this.hitstop > 0) {
      this.hitstop -= dt;
      this.updateShake(dt);
      return;
    }

    if (this.screen === 'PLAYING') {
      this.elapsed += dt;
      if (this.versusConfig) {
        this.updateVersusFlow(dt);
        if (this.versusPhase === 'fight') {
          this.updateMovingPlatforms(dt);
          this.updatePlayer(dt);
          if (this.player2) {
            if (this.versusConfig.mode === 'online') {
              // Remote fighter is driven by WebSocket sync packets — tick visuals & dash/attack afterimages!
              this.player2.animTime += dt;
              this.player2.hurtFlash = Math.max(0, this.player2.hurtFlash - dt);
              this.remoteBoomerangHitCd = Math.max(0, this.remoteBoomerangHitCd - dt);
              if (
                this.player2.action === 'dash' ||
                this.player2.action === 'skillSpin' ||
                this.player2.action === 'attack3' ||
                this.player2.action === 'downSlash'
              ) {
                if (Math.random() < 0.65) {
                  this.player2.afterimages.push({
                    x: this.player2.x + this.player2.w / 2,
                    y: this.player2.y + this.player2.h,
                    facing: this.player2.facing,
                    alpha: 0.85,
                    color:
                      this.player2.action === 'dash'
                        ? '#60a5fa'
                        : this.player2.action === 'skillSpin'
                        ? '#38bdf8'
                        : '#93c5fd',
                    action: this.player2.action,
                  });
                }
              }
              for (let i = this.player2.afterimages.length - 1; i >= 0; i--) {
                this.player2.afterimages[i].alpha -= dt * 4.5;
                if (this.player2.afterimages[i].alpha <= 0) this.player2.afterimages.splice(i, 1);
              }
              // Defender-authoritative hit check for opponent's boomerang!
              if (
                this.remoteBoomerang &&
                this.remoteBoomerang.active &&
                this.remoteBoomerangHitCd <= 0 &&
                this.player.action !== 'dead' &&
                Math.hypot(
                  this.player.x + this.player.w / 2 - this.remoteBoomerang.x,
                  this.player.y + this.player.h / 2 - this.remoteBoomerang.y
                ) < 18
              ) {
                this.remoteBoomerangHitCd = 0.55;
                this.damagePlayer(14, this.player.x + this.player.w / 2 >= this.remoteBoomerang.x ? 1 : -1, false);
              }
              this.onlineSyncTimer += dt;
              if (this.onlineSyncTimer >= 0.04 && this.onlineClient) {
                this.onlineSyncTimer = 0;
                const p = this.player;
                this.onlineClient.syncState({
                  x: p.x,
                  y: p.y,
                  vx: p.vx,
                  vy: p.vy,
                  facing: p.facing,
                  action: p.action,
                  actionTimer: p.actionTimer,
                  actionDuration: p.actionDuration,
                  hp: p.hp,
                  maxHp: p.maxHp,
                  energy: p.energy,
                  knockbackPct: p.knockbackPct ?? 0,
                  hurtFlash: p.hurtFlash,
                  invulnTimer: p.invulnTimer,
                  onGround: p.onGround,
                  running: p.running,
                  stamina: p.stamina,
                  marioPower: p.marioPower,
                  starTimer: p.starTimer,
                  boomerang: this.boomerang.active
                    ? { active: true, x: this.boomerang.x, y: this.boomerang.y, angle: this.boomerang.angle }
                    : undefined,
                });
              }
            } else {
              this.updatePlayer2(dt);
            }
          }
          // Passive energy charge in Versus so skills & mindgames shine!
          const isPvpFighter =
            this.versusConfig.mode === 'cpu_fighter' ||
            this.versusConfig.mode === 'local_2p' ||
            this.versusConfig.mode === 'smash' ||
            this.versusConfig.mode === 'cpu_vs_cpu' ||
            this.versusConfig.mode === 'online';
          if (isPvpFighter) {
            this.player.energy = Math.min(this.player.maxEnergy, this.player.energy + dt * 11);
            if (this.player2 && this.versusConfig.mode !== 'online') {
              this.player2.energy = Math.min(this.player2.maxEnergy, this.player2.energy + dt * 11);
            }
          }
          this.updateEnemies(dt);
          this.updateBoss(dt);
          this.updateBoomerang(dt);
          this.updateBombs(dt);
        } else {
          this.player.animTime += dt;
          if (this.player2) this.player2.animTime += dt;
        }
      } else if (this.stageClearPending) {
        this.stageClearTimer -= dt;
        this.player.animTime += dt;
        if (this.stageClearTimer <= 0) {
          const returnMenu = this.finalClearReturnMenu;
          this.stageClearPending = false;
          this.finalClearReturnMenu = false;
          if (returnMenu) {
            this.setScreen('TITLE_MENU');
          } else {
            this.startStage(this.stageIndex + 1);
          }
          return;
        }
      } else if (this.playerDeathTimer > 0) {
        // Keep gore, gibs, blood drops, particles & shake running so player watches their death sequence!
        this.playerDeathTimer -= dt;
        if (this.playerDeathTimer <= 0) {
          this.playerDeathTimer = 0;
          this.screen = 'GAME_OVER';
          this.emitHud();
        }
      } else {
        this.updateBiomeZones();
        this.updateMovingPlatforms(dt);
        this.updateBridgeCollapse(dt);
        this.updateHazards(dt);
        this.updatePlayer(dt);
        this.updatePushBlocksAndPlates(dt);
        this.updateMarioBlocks(dt);
        this.updateBoomerang(dt);
        this.updateBombs(dt);
        this.updateEnemies(dt);
        this.updateBoss(dt);
        this.updateAxesAndNpcs();
        this.updateGoals();
        this.updateCheckpoints();
        this.updateNearPrompt();
      }
    } else {
      this.player.animTime += dt;
      if (this.player2) this.player2.animTime += dt;
    }

    this.updateProps(dt);
    this.updateProjectiles(dt);
    this.updateLoot(dt);
    this.updateGore(dt);
    this.updateParticles(dt);
    this.updateSlashes(dt);
    this.updateTexts(dt);
    this.updateCamera(dt);
    this.updateShake(dt);

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.08) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private updateBiomeZones(): void {
    if (this.currentRoomId !== 'main' || !this.stage.biomeZones) return;
    const zones = this.stage.biomeZones;
    let active = zones[0];
    for (const z of zones) {
      if (this.player.x >= z.startX) active = z;
    }
    if (active.biome !== this.currentBiome) {
      this.currentBiome = active.biome;
      this.currentPreviewImage = active.previewImage;
      this.currentZoneName = active.name;
      this.renderer.preloadStageBackground(active.biome, active.previewImage);
      if (!this.bossLocked) this.audio.setTrack(active.biome as MusicTrack);
      this.showNotice(localizeRoomName(this.lang, active.name), '#ffd978');
    }
  }

  // =========================================================================
  // INTERACTIONS, DOORS, PIPES, LEVERS, TOOLS
  // =========================================================================

  private tryInteract(): boolean {
    const p = this.player;
    const pcx = p.x + p.w / 2;
    const pcy = p.y + p.h / 2;

    // 1. Check Shortcut Levers
    for (const lv of this.levers) {
      if (!lv.pulled && Math.abs(pcx - lv.x) < 26 && Math.abs(p.y + p.h - lv.y) < 32) {
        lv.pulled = true;
        const g = this.gates.find((gt) => gt.id === lv.gateId);
        if (g) g.open = true;
        if (this.stage.genre !== 'mario') this.audio.sfxSecret();
        this.showNotice(tx(this.lang, '捷径铁门已开启！', 'Shortcut gate opened!'), '#4ade80');
        this.spawnBurst(lv.x, lv.y - 12, '#4ade80', 14, 70, 'spark');
        return true;
      }
    }

    // 2. Check Doors (depth secret rooms & boss doors)
    for (const d of this.doors) {
      const hidden = d.requiresWallId
        ? !this.bombableWalls.find((bw) => bw.id === d.requiresWallId)?.broken
        : false;
      if (hidden) continue;
      if (Math.abs(pcx - (d.x + d.w / 2)) < d.w * 0.72 + 10 && Math.abs(pcy - (d.y + d.h / 2)) < d.h * 0.7 + 12) {
        if (d.locked) {
          if (d.requiresKey === 'small') {
            if (p.smallKeys > 0) {
              p.smallKeys -= 1;
              d.locked = false;
              if (this.stage.genre !== 'mario') this.audio.sfxSecret();
              this.showNotice(tx(this.lang, '已用小钥匙解锁！', 'Unlocked with Small Key!'), '#ffd166');
            } else {
              this.showNotice(tx(this.lang, '需要【小钥匙】— 探索底层暗渠！', 'Requires Small Key — explore the lower crypt!'), '#fbbf24');
              return true;
            }
          } else if (d.requiresKey === 'boss') {
            if (p.hasBossKey) {
              d.locked = false;
              if (this.stage.genre !== 'mario') this.audio.sfxSecret();
              this.showNotice(tx(this.lang, '辉瞳圣门已开启！', 'Gale Sanctum Door opened!'), '#ffd166');
            } else {
              this.showNotice(tx(this.lang, '需要大钥匙', 'Requires Boss Key'), '#f87171');
              return true;
            }
          }
        }
        if (d.targetStage !== undefined) {
          this.startStageTransition(d.targetStage, d.targetX, d.targetY, 'door');
        } else if (d.targetRoom === 'boss_enter') {
          p.x = d.targetX;
          p.y = d.targetY;
          this.showNotice(tx(this.lang, '辉瞳祭坛', 'Gale Sanctum'), '#fbbf24');
        } else {
          this.startRoomTransition(d.targetRoom, d.targetX, d.targetY, 'door');
        }
        return true;
      }
    }
    return false;
  }

  private tryEnterPipeDown(): boolean {
    const p = this.player;
    if (!p.onGround) return false;
    const pcx = p.x + p.w / 2;
    for (const pipe of this.marioPipes) {
      const hasWarp = Boolean(pipe.warpToRoom || pipe.warpToStage !== undefined);
      if (hasWarp && pcx > pipe.x - 4 && pcx < pipe.x + pipe.w + 4 && Math.abs(p.y + p.h - pipe.y) < 10) {
        if (pipe.warpToStage !== undefined) {
          this.startStageTransition(pipe.warpToStage, pipe.warpToX ?? 48, pipe.warpToY ?? 180, 'pipe');
        } else if (pipe.warpToRoom) {
          this.startRoomTransition(pipe.warpToRoom, pipe.warpToX ?? 60, pipe.warpToY ?? 80, 'pipe');
        }
        return true;
      }
    }
    return false;
  }

  private updateNearPrompt(): void {
    const p = this.player;
    const pcx = p.x + p.w / 2;
    const pcy = p.y + p.h / 2;
    this.nearPrompt = null;

    for (const lv of this.levers) {
      if (!lv.pulled && Math.abs(pcx - lv.x) < 28 && Math.abs(p.y + p.h - lv.y) < 34) {
        this.nearPrompt = `[E/W] ${tx(this.lang, lv.label ?? '拉动机关', 'Pull Lever')}`;
        return;
      }
    }
    for (const d of this.doors) {
      const hidden = d.requiresWallId
        ? !this.bombableWalls.find((bw) => bw.id === d.requiresWallId)?.broken
        : false;
      if (hidden) continue;
      if (Math.abs(pcx - (d.x + d.w / 2)) < d.w * 0.72 + 12 && Math.abs(pcy - (d.y + d.h / 2)) < d.h * 0.7 + 14) {
        this.nearPrompt = `[W/E] ${localizeRoomName(this.lang, d.label)}`;
        return;
      }
    }
    for (const pipe of this.marioPipes) {
      const hasWarp = Boolean(pipe.warpToRoom || pipe.warpToStage !== undefined);
      if (hasWarp && pcx > pipe.x - 4 && pcx < pipe.x + pipe.w + 4 && Math.abs(p.y + p.h - pipe.y) < 12) {
        this.nearPrompt =
          pipe.warpToStage !== undefined
            ? `[S/↓] ${localizeStageName(this.lang, STAGES[pipe.warpToStage]?.id ?? '', pipe.label ?? STAGES[pipe.warpToStage]?.name ?? 'Warp')}`
            : `[S/↓] ${tx(this.lang, pipe.label ?? '钻入水管', 'Enter Pipe')}`;
        return;
      }
    }
    for (const npc of this.npcs) {
      if (npc.kind === 'toad' || npc.dead) continue;
      if (Math.abs(pcx - npc.x) < 42 && Math.abs(p.y + p.h - npc.y) < 36) {
        this.nearPrompt = npc.message;
        return;
      }
    }
    for (const g of this.goals) {
      if (g.active && Math.abs(pcx - (g.x + g.w / 2)) < 54 && Math.abs(pcy - (g.y + g.h / 2)) < 48) {
        this.nearPrompt = tx(this.lang, g.label ?? '前往过关点', 'Exit Gate');
        return;
      }
    }
  }

  private tryBoomerang(): void {
    const p = this.player;
    if (!p.hasBoomerang || this.boomerang.active || p.boomerangCd > 0) return;
    p.boomerangCd = 0.7;
    this.boomerang = {
      active: true,
      x: p.x + p.w / 2 + p.facing * 8,
      y: p.y + p.h * 0.45,
      vx: p.facing * 280,
      vy: 0,
      returning: false,
      timer: 0.52,
      angle: 0,
      hitIds: new Set(),
    };
    this.audio.sfxBoomerang();
  }

  private tryPlaceBomb(): void {
    const p = this.player;
    if (!p.hasBombs || p.bombs <= 0) return;
    p.bombs -= 1;
    this.save.bombs = p.bombs;
    saveSlot(this.save);
    this.onSaveChange(this.save);
    const bombId = this.nextId++;
    const bx = p.x + p.w / 2 + p.facing * 10;
    const by = p.y + p.h - 4;
    const bvx = p.facing * 45;
    const bvy = -80;
    this.bombs.push({
      id: bombId,
      x: bx,
      y: by,
      vx: bvx,
      vy: bvy,
      fuse: 1.5,
      maxFuse: 1.5,
      onGround: false,
    });
    if (this.versusConfig?.mode === 'online' && this.onlineClient) {
      this.onlineClient.sendFx({
        kind: 'bombSpawn',
        remoteId: bombId,
        x: bx,
        y: by,
        vx: bvx,
        vy: bvy,
        fuse: 1.5,
      });
    }
    this.audio.sfxEquip();
  }

  // =========================================================================
  // COMBAT ACTIONS (WITH STAMINA, AUTO-CHASE, FIREBALL, PARRY)
  // =========================================================================

  private spendStamina(cost: number): boolean {
    if (cost <= 0) return true;
    const p = this.player;
    p.staminaShowTimer = 1.1;
    if (p.staminaExhausted || p.stamina < Math.min(cost, 8)) {
      p.staminaExhausted = true;
      this.spawnText(p.x + p.w / 2, p.y - 8, tx(this.lang, '精力不足', 'Low Stamina'), '#f87171', 0.9);
      return false;
    }
    p.stamina = Math.max(0, p.stamina - cost);
    if (p.stamina <= 0.5) p.staminaExhausted = true;
    p.staminaRegenDelay = 0.45;
    return true;
  }

  private tryAttack(): void {
    const p = this.player;
    if (p.action === 'dead' || p.action === 'hurt' || p.action === 'flagSlide' || p.action === 'castleWalk') return;

    // Fire Flower fireball works in ALL stages once acquired!
    if (p.marioPower === 'fire') {
      const fbCount = this.projectiles.filter((pr) => pr.kind === 'fireball').length;
      if (fbCount < 2) {
        const fbNetId = this.versusConfig?.mode === 'online' ? `${this.onlineRole}_${this.onlineProjSeq++}` : undefined;
        const fbProj: Projectile = {
          id: this.nextId++,
          netId: fbNetId,
          x: p.x + p.w / 2 + p.facing * 10,
          y: p.y + p.h * 0.45,
          vx: p.facing * 240,
          vy: 40,
          r: 4,
          damage: 45,
          fromPlayer: true,
          life: 2.2,
          maxLife: 2.2,
          color: '#f97316',
          glow: '#fef08a',
          kind: 'fireball',
          owner: 'p1',
          hitIds: new Set(),
          bounces: 0,
        };
        this.projectiles.push(fbProj);
        if (this.versusConfig?.mode === 'online' && this.onlineClient && fbNetId) {
          this.onlineClient.sendProj({
            netId: fbNetId,
            x: fbProj.x,
            y: fbProj.y,
            vx: fbProj.vx,
            vy: fbProj.vy,
            r: fbProj.r,
            damage: fbProj.damage,
            life: fbProj.life,
            kind: 'fireball',
            color: fbProj.color,
            glow: fbProj.glow,
          });
        }
        this.audio.sfxFireball();
      }
    }

    const isLocal2P = this.versusConfig?.mode === 'local_2p';
    const downHeld = this.keys.has('KeyS') || (!isLocal2P && this.keys.has('ArrowDown'));
    if (downHeld && !p.onGround && p.action !== 'downSlash' && p.action !== 'dash') {
      // Heavy plunge attack consumes stamina!
      if (!this.spendStamina(24)) return;
      p.action = 'downSlash';
      p.actionDuration = 0.52;
      p.actionTimer = 0.52;
      p.attackHitIds.clear();
      p.vy = Math.max(p.vy, 435);
      p.vx *= 0.25;
      this.audio.sfxDash();
      this.audio.sfxSwing(2);
      return;
    }

    if (p.action === 'attack1' || p.action === 'attack2') {
      p.attackQueued = true;
      return;
    }
    if (p.action === 'attack3' || p.action === 'skillWave' || p.action === 'skillSlam' || p.action === 'skillSpin' || p.action === 'downSlash') {
      return;
    }
    const nextStep = p.comboWindow > 0 && p.comboStep < 2 ? p.comboStep + 1 : 0;
    this.startAttackStep(nextStep);
  }

  private findAutoChaseTarget(): { cx: number; hw: number; dist: number; dir: 1 | -1 } | null {
    const p = this.player;
    const pcx = p.x + p.w / 2;
    const pcy = p.y + p.h / 2;
    let best: { cx: number; hw: number; dist: number; dir: 1 | -1 } | null = null;
    const check = (x: number, y: number, w: number, h: number) => {
      const ecx = x + w / 2;
      const ecy = y + h / 2;
      const dy = Math.abs(ecy - pcy);
      if (dy > Math.max(46, h * 0.65)) return;
      const dx = ecx - pcx;
      const dist = Math.abs(dx);
      const maxRange = dx * p.facing >= 0 ? 132 : 76;
      if (dist > maxRange || dist < 6) return;
      if (!best || dist < best.dist) {
        best = { cx: ecx, hw: w / 2, dist, dir: dx >= 0 ? 1 : -1 };
      }
    };
    for (const e of this.enemies) {
      if (e.aiState !== 'dead' && !e.hidden) check(e.x, e.y, e.w, e.h);
    }
    if (this.boss && !this.boss.dead && this.currentRoomId === 'main') {
      check(this.boss.x, this.boss.y, this.boss.w, this.boss.h);
    }
    if (this.player2 && this.player2.action !== 'dead') {
      check(this.player2.x, this.player2.y, this.player2.w, this.player2.h);
    }
    return best;
  }

  private startAttackStep(step: number): void {
    const p = this.player;
    // ONLY heavy attacks (combo finisher step 2) consume stamina!
    if (step === 2 && !this.spendStamina(26)) return;

    p.comboStep = step;
    p.attackQueued = false;
    p.attackHitIds.clear();
    const durations = [0.23, 0.25, 0.34];
    p.action = step === 0 ? 'attack1' : step === 1 ? 'attack2' : 'attack3';
    p.actionDuration = durations[step];
    p.actionTimer = durations[step];
    p.comboWindow = 0.56;

    const chaseTarget = this.findAutoChaseTarget();
    if (chaseTarget) {
      p.facing = chaseTarget.dir;
      const desiredStop = chaseTarget.hw + p.w / 2 + 12;
      const gap = Math.max(0, chaseTarget.dist - desiredStop);
      if (gap > 3) {
        const chaseSpd = Math.min(340, Math.max(125, gap * 8.4));
        p.vx = chaseTarget.dir * chaseSpd;
        this.spawnDust(p.x + p.w / 2, p.y + p.h, 4);
      } else {
        p.vx = chaseTarget.dir * 32;
      }
    } else {
      p.vx = p.facing * (step === 2 ? 140 : 78);
    }

    this.audio.sfxSwing(step);
    const slashFx = {
      x: p.x + p.w / 2 + p.facing * (step === 2 ? 18 : 13),
      y: p.y + p.h * 0.48,
      facing: p.facing,
      radius: step === 2 ? 32 : step === 1 ? 26 : 23,
      kind: (step === 0 ? 'slash1' : step === 1 ? 'slash2' : 'slash3') as 'slash1' | 'slash2' | 'slash3',
      color: p.parryBuffTimer > 0 ? '#ffd966' : this.stats.bladeColor,
      life: step === 2 ? 0.22 : 0.16,
      maxLife: step === 2 ? 0.22 : 0.16,
    };
    this.slashes.push(slashFx);
    if (this.versusConfig?.mode === 'online' && this.onlineClient) {
      this.onlineClient.sendFx({
        kind: 'slash',
        x: slashFx.x,
        y: slashFx.y,
        facing: slashFx.facing,
        radius: slashFx.radius,
        slashKind: slashFx.kind,
        color: '#60a5fa',
        life: slashFx.life,
        step,
      });
    }
  }

  private tryDash(): void {
    const p = this.player;
    if (p.dashCooldown > 0 || p.action === 'dead' || p.action === 'flagSlide' || p.action === 'castleWalk') return;
    // Roll/Dash now consumes stamina!
    if (!this.spendStamina(22)) return;
    p.action = 'dash';
    p.actionDuration = 0.2;
    p.actionTimer = 0.2;
    p.dashCooldown = 0.65;
    p.invulnTimer = Math.max(p.invulnTimer, 0.28);
    p.vx = p.facing * 320;
    p.vy = 0;
    this.audio.sfxDash();
    this.spawnDust(p.x + p.w / 2, p.y + p.h, 6);
    if (this.versusConfig?.mode === 'online' && this.onlineClient) {
      this.onlineClient.sendFx({ kind: 'dash', x: p.x + p.w / 2, y: p.y + p.h });
    }

    // Souls Perfect Dodge check!
    if (this.currentRules.useStamina) {
      let triggered = false;
      for (const e of this.enemies) {
        if (e.aiState === 'dead') continue;
        if ((e.aiState === 'attack' || e.aiState === 'telegraph') && Math.hypot(e.x - p.x, e.y - p.y) < 58) {
          triggered = true;
          break;
        }
      }
      if (!triggered && this.boss && !this.boss.dead && this.boss.active) {
        if ((this.boss.pattern === 'cleave' || this.boss.pattern === 'dashStrike' || this.boss.pattern === 'jumpSlam') &&
            Math.hypot(this.boss.x - p.x, this.boss.y - p.y) < 88) {
          triggered = true;
        }
      }
      if (!triggered) {
        for (const pr of this.projectiles) {
          if (!pr.fromPlayer && Math.hypot(pr.x - (p.x + p.w / 2), pr.y - (p.y + p.h / 2)) < 42) {
            triggered = true;
            break;
          }
        }
      }
      if (triggered) {
        p.parryBuffTimer = 3.2;
        p.stamina = Math.min(p.maxStamina, p.stamina + 35);
        p.energy = Math.min(p.maxEnergy, p.energy + 20);
        this.hitstop = 0.06;
        this.audio.sfxParry();
        this.spawnText(p.x + p.w / 2, p.y - 10, tx(this.lang, '看破! +60%', 'PARRY! +60%'), '#ffd966', 1.25);
        this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, '#ffd966', 14, 90, 'spark');
      }
    }
  }

  private trySkillWave(): void {
    const p = this.player;
    if (p.action === 'dead' || p.action === 'flagSlide' || p.action === 'castleWalk') return;
    if (!this.spendStamina(32)) return;
    p.action = 'skillWave';
    p.actionDuration = 0.28;
    p.actionTimer = 0.28;
    p.vx = -p.facing * 28;
    this.audio.sfxSkill();
    const isFull = p.hp >= p.maxHp * 0.96;
    const dmg = Math.round(this.stats.atk * (isFull ? 1.85 : 1.5));
    const netId = this.versusConfig?.mode === 'online' ? `${this.onlineRole}_${this.onlineProjSeq++}` : undefined;
    const waveProj: Projectile = {
      id: this.nextId++,
      netId,
      x: p.x + p.w / 2 + p.facing * 14,
      y: p.y + p.h * 0.48,
      vx: p.facing * 275,
      vy: 0,
      r: 13,
      damage: dmg,
      fromPlayer: true,
      life: 1.0,
      maxLife: 1.0,
      color: isFull ? '#5ef2c8' : this.stats.bladeColor,
      glow: '#d9fff3',
      kind: 'wave',
      owner: 'p1',
      hitIds: new Set(),
    };
    this.projectiles.push(waveProj);
    if (this.versusConfig?.mode === 'online' && this.onlineClient && netId) {
      this.onlineClient.sendProj({
        netId,
        x: waveProj.x,
        y: waveProj.y,
        vx: waveProj.vx,
        vy: waveProj.vy,
        r: waveProj.r,
        damage: waveProj.damage,
        life: waveProj.life,
        kind: 'wave',
        color: waveProj.color,
        glow: waveProj.glow,
      });
    }
  }

  private trySkillSlam(): void {
    const p = this.player;
    if (p.action === 'dead' || p.action === 'flagSlide' || p.action === 'castleWalk') return;
    if (!this.spendStamina(44)) return;
    p.action = 'skillSpin';
    p.actionDuration = 0.42;
    p.actionTimer = 0.42;
    p.attackHitIds.clear();
    p.invulnTimer = Math.max(p.invulnTimer, 0.26);
    this.audio.sfxSkill();
    this.slashes.push({
      x: p.x + p.w / 2,
      y: p.y + p.h * 0.5,
      facing: p.facing,
      radius: 44,
      kind: 'spin',
      color: '#3cf0aa',
      life: 0.42,
      maxLife: 0.42,
    });
    if (this.versusConfig?.mode === 'online' && this.onlineClient) {
      this.onlineClient.sendFx({
        kind: 'slash',
        x: p.x + p.w / 2,
        y: p.y + p.h * 0.5,
        facing: p.facing,
        radius: 44,
        slashKind: 'spin',
        color: '#60a5fa',
        life: 0.42,
      });
    }
  }

  // =========================================================================
  // PLAYER UPDATE & PHYSICS
  // =========================================================================

  private updatePlayer(dt: number): void {
    const p = this.player;
    p.animTime += dt;
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.hurtFlash = Math.max(0, p.hurtFlash - dt);
    p.skill1Cd = Math.max(0, p.skill1Cd - dt);
    p.skill2Cd = Math.max(0, p.skill2Cd - dt);
    p.boomerangCd = Math.max(0, p.boomerangCd - dt);
    p.comboWindow = Math.max(0, p.comboWindow - dt);
    p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
    p.wallJumpLock = Math.max(0, p.wallJumpLock - dt);
    p.parryBuffTimer = Math.max(0, p.parryBuffTimer - dt);
    if (p.starTimer > 0) {
      p.starTimer = Math.max(0, p.starTimer - dt);
      if (!this.starBgmActive) {
        this.starBgmActive = true;
        this.audio.setTrack('starman');
      }
    } else if (this.starBgmActive) {
      this.starBgmActive = false;
      this.audio.setTrack(this.bossLocked ? 'boss' : (this.currentRules.music ?? (this.currentBiome as MusicTrack)));
    }

    // BotW Stamina Wheel regen (only heavy attacks consume stamina!)
    if (p.staminaRegenDelay > 0) {
      p.staminaRegenDelay -= dt;
    } else if (p.stamina < p.maxStamina) {
      p.stamina = Math.min(p.maxStamina, p.stamina + dt * 42);
      if (p.staminaExhausted && p.stamina >= p.maxStamina * 0.25) {
        p.staminaExhausted = false;
      }
      if (p.stamina >= p.maxStamina) p.staminaShowTimer = 0.6;
    } else if ((p.staminaShowTimer ?? 0) > 0) {
      p.staminaShowTimer = Math.max(0, (p.staminaShowTimer ?? 0) - dt);
    }

    // Fade afterimages
    for (let i = p.afterimages.length - 1; i >= 0; i--) {
      p.afterimages[i].alpha -= dt * 4.5;
      if (p.afterimages[i].alpha <= 0) p.afterimages.splice(i, 1);
    }

    // Flagpole Ending Sequence (room-scoped so 1-2 exit courtyard works too!)
    if (p.action === 'flagSlide' && this.flagpole) {
      const fp = this.flagpole;
      p.vx = 0;
      p.vy = 110;
      p.y += p.vy * dt;
      this.flagProgress = Math.min(1, (p.y - fp.topY) / Math.max(1, fp.groundY - 28 - fp.topY));
      if (p.y + p.h >= fp.groundY - 16) {
        p.y = fp.groundY - 16 - p.h;
        this.flagProgress = 1;
        p.action = 'castleWalk';
        p.facing = 1;
        // Play Mario Level Complete Theme IMMEDIATELY when the flag hits the bottom!
        if (this.stage.genre === 'mario' && !this.stageClearAudioPlayed) {
          this.stageClearAudioPlayed = true;
          this.audio.playStageClear(false);
        }
      }
      return;
    }
    if (p.action === 'castleWalk' && this.flagpole) {
      const fp = this.flagpole;
      const castleGoal = this.goals.find((g) => g.style === 'castleDoor' && g.active);
      const targetX = castleGoal ? castleGoal.x + castleGoal.w / 2 - p.w / 2 : fp.castleX + 26;
      p.vx = 85;
      p.x += p.vx * dt;
      p.y = fp.groundY - p.h;
      if (p.x >= targetX) {
        p.vx = 0;
        this.hidePlayer = true;
        this.spawnBurst(fp.castleX + 36, fp.groundY - 92, '#fef08a', 20, 120, 'spark');
        this.spawnBurst(fp.castleX + 10, fp.groundY - 102, '#f87171', 16, 110, 'spark');
        this.completeStage();
      }
      return;
    }

    if (p.action === 'dead') {
      p.vx *= 0.85;
      this.applySolidPhysics(p, dt);
      return;
    }

    const isWatch = this.versusConfig?.mode === 'cpu_vs_cpu';
    const isLocal2P = this.versusConfig?.mode === 'local_2p';
    const left = !isWatch && (this.keys.has('KeyA') || (!isLocal2P && this.keys.has('ArrowLeft')) || this.touchMove === -1);
    const right = !isWatch && (this.keys.has('KeyD') || (!isLocal2P && this.keys.has('ArrowRight')) || this.touchMove === 1);
    let moveDir = (right ? 1 : 0) - (left ? 1 : 0);
    if (isWatch && this.versusPhase === 'fight') {
      moveDir = this.updateCpuFighter(p, dt, 'p1').moveDir;
    }
    p.running = !this.keys.has('ControlLeft') && this.touchRun;
    const maxSpeed = (p.running ? 168 : 112) * this.stats.speedMul;

    const lockedAction =
      p.action === 'attack1' ||
      p.action === 'attack2' ||
      p.action === 'attack3' ||
      p.action === 'downSlash' ||
      p.action === 'dash' ||
      p.action === 'skillWave' ||
      p.action === 'skillSlam' ||
      p.action === 'skillSpin' ||
      p.action === 'hurt';

    if (p.action === 'dash' || p.action === 'skillSpin' || p.action === 'attack3' || p.action === 'downSlash') {
      if (Math.random() < 0.6) {
        p.afterimages.push({
          x: p.x + p.w / 2,
          y: p.y + p.h,
          facing: p.facing,
          alpha: 0.85,
          color: p.action === 'dash' ? '#7fd6ff' : p.action === 'skillSpin' ? '#52ffbd' : '#ffae45',
          action: p.action,
        });
      }
    }

    if (lockedAction) {
      p.actionTimer -= dt;
      if (p.action === 'attack1' || p.action === 'attack2' || p.action === 'attack3') {
        const prog = 1 - p.actionTimer / p.actionDuration;
        p.vx *= prog < 0.34 ? 0.88 : 0.76;
        if (prog >= 0.12 && prog <= 0.75) this.checkPlayerMeleeHits();
      } else if (p.action === 'downSlash') {
        if (!p.attackHitIds.has('dive_slam')) {
          p.vy = Math.max(p.vy, 435);
          if (moveDir !== 0 && p.wallJumpLock <= 0) p.vx += (moveDir * maxSpeed * 0.48 - p.vx) * Math.min(1, dt * 6);
          else p.vx *= 0.9;
          this.checkDownSlashHits();
        } else {
          p.vx *= 0.78;
        }
      } else if (p.action === 'skillSpin') {
        if (moveDir !== 0) p.vx += (moveDir * maxSpeed * 0.7 - p.vx) * Math.min(1, dt * 10);
        if (!p.onGround) p.vy = Math.min(p.vy, 30);
        const prog = 1 - p.actionTimer / p.actionDuration;
        if (prog >= 0.1 && !p.attackHitIds.has('spin_1')) {
          p.attackHitIds.add('spin_1');
          this.triggerSpinHit(1);
        } else if (prog >= 0.56 && !p.attackHitIds.has('spin_2')) {
          p.attackHitIds.add('spin_2');
          this.triggerSpinHit(2);
        }
      }
      if (p.actionTimer <= 0) {
        if ((p.action === 'attack1' || p.action === 'attack2') && p.attackQueued) {
          this.startAttackStep(p.comboStep + 1);
        } else {
          p.action = p.onGround ? 'idle' : 'fall';
        }
      }
    } else if (p.wallJumpLock <= 0) {
      // Subtle Super Mario Bros.-style inertia (responsive skid + gentle drift on stop)
      if (moveDir !== 0) {
        p.facing = moveDir as 1 | -1;
        const reversing = p.vx !== 0 && Math.sign(p.vx) !== moveDir;
        const accel = p.onGround ? (reversing ? 12.5 : 9.5) : 5.8;
        p.vx += (moveDir * maxSpeed - p.vx) * Math.min(1, dt * accel);
      } else {
        const drag = p.onGround ? Math.pow(0.018, dt) : Math.pow(0.28, dt);
        p.vx *= drag;
        if (Math.abs(p.vx) < 2) p.vx = 0;
      }
    }

    // Consistent movement across ALL stages (double-jump, wall-jump, coyote time always enabled!)
    if (p.onGround) {
      p.coyoteTimer = 0.11;
      p.jumpsLeft = 1;
    } else {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }

    if (p.jumpBuffer > 0 && (!lockedAction || p.action === 'wallSlide')) {
      if (p.coyoteTimer > 0) {
        p.vy = -288;
        p.onGround = false;
        p.coyoteTimer = 0;
        p.jumpBuffer = 0;
        p.jumpsLeft = 1;
        this.audio.sfxJump(false);
        this.spawnDust(p.x + p.w / 2, p.y + p.h, 5);
      } else if (p.wallDir !== 0) {
        const kickDir = (-p.wallDir) as 1 | -1;
        p.facing = kickDir;
        p.vx = kickDir * 198;
        p.vy = -270;
        p.wallJumpLock = 0.14;
        p.jumpBuffer = 0;
        p.action = 'jump';
        this.audio.sfxJump(true);
      } else if (p.jumpsLeft > 0) {
        p.vy = -260;
        p.jumpsLeft -= 1;
        p.jumpBuffer = 0;
        this.audio.sfxJump(true);
      }
    }

    const wasOnGround = p.onGround;
    const prevVy = p.vy;
    this.applySolidPhysics(p, dt);

    // Check Flagpole grab (in ANY room that has a flagpole element!)
    if (this.flagpole) {
      const fp = this.flagpole;
      if (p.x + p.w >= fp.x - 4 && p.x <= fp.x + 8 && p.y + p.h >= fp.topY && p.y <= fp.groundY) {
        p.action = 'flagSlide';
        p.x = fp.x - p.w;
        const heightRatio = Math.max(0, Math.min(1, (fp.groundY - (p.y + p.h)) / (fp.groundY - fp.topY)));
        const pts = heightRatio > 0.8 ? 5000 : heightRatio > 0.55 ? 2000 : heightRatio > 0.3 ? 800 : 200;
        this.score += pts;
        this.audio.sfxFlagpole();
        this.showNotice(tx(this.lang, `旗杆! +${pts}`, `FLAGPOLE! +${pts}`), '#fef08a');
        return;
      }
    }

    // Diving down-slash impact burst
    if (p.action === 'downSlash' && p.onGround && !p.attackHitIds.has('dive_slam')) {
      p.attackHitIds.add('dive_slam');
      p.actionTimer = 0.12;
      this.triggerDownSlashGroundShockwave();
    } else if (!wasOnGround && p.onGround && prevVy > 150) {
      this.audio.sfxLand();
      this.spawnDust(p.x + p.w / 2, p.y + p.h, 5);
    }

    // Consistent wall slide across ALL stages
    if (!p.onGround && p.wallDir !== 0 && p.vy > 0 && !lockedAction) {
      p.vy = Math.min(p.vy, 72);
      p.action = 'wallSlide';
    } else if (!lockedAction) {
      if (!p.onGround) p.action = p.vy < 0 ? 'jump' : 'fall';
      else if (Math.abs(p.vx) > 20) p.action = p.running ? 'run' : 'walk';
      else p.action = 'idle';
    }

    // Push block horizontal interaction
    for (const pb of this.pushBlocks) {
      if (p.y + p.h > pb.y + 4 && p.y < pb.y + pb.h - 4) {
        if (right && Math.abs(p.x + p.w - pb.x) < 6 && pb.x < pb.maxX) {
          pb.vx = 48;
          p.x = pb.x - p.w;
        } else if (left && Math.abs(p.x - (pb.x + pb.w)) < 6 && pb.x > pb.minX) {
          pb.vx = -48;
          p.x = pb.x + pb.w;
        }
      }
    }

    // Hazards (Spikes, Bubbling Lava, Rotating Fire-Bars!)
    for (const h of this.hazards) {
      if (h.kind === 'firebar') {
        const orbs = h.orbs ?? 5;
        const radius = h.radius ?? 42;
        const angle = h.angle ?? 0;
        const pcx = p.x + p.w / 2;
        const pcy = p.y + p.h / 2;
        for (let i = 0; i < orbs; i++) {
          const d = (i / Math.max(1, orbs - 1)) * radius;
          const ox = h.x + Math.cos(angle) * d;
          const oy = h.y + Math.sin(angle) * d;
          if (Math.hypot(pcx - ox, pcy - oy) < 10) {
            this.damagePlayer(22, pcx < ox ? -1 : 1);
            break;
          }
        }
      } else if (h.kind === 'lava') {
        if (p.x + p.w > h.x + 2 && p.x < h.x + h.w - 2 && p.y + p.h > h.y + 4 && p.y < h.y + h.h) {
          this.damagePlayer(36, 1);
          if (p.hp > 0) {
            p.x = Math.max(40, p.x - 95);
            p.y = Math.min(120, h.y - 90);
            p.vx = 0;
            p.vy = -120;
          }
        }
      } else {
        if (p.x + p.w > h.x + 2 && p.x < h.x + h.w - 2 && p.y + p.h > h.y + 2 && p.y < h.y + h.h) {
          this.damagePlayer(18, p.x < h.x + h.w / 2 ? -1 : 1);
        }
      }
    }

    // Clamp to room bounds & locked boss door (skip side clamps in open Smash ring-out mode!)
    const isSmashArena =
      this.versusConfig?.mode === 'smash' ||
      (this.versusConfig?.mode === 'cpu_vs_cpu' && this.versusConfig?.watchSubMode === 'smash') ||
      (this.versusConfig?.mode === 'online' && this.versusConfig?.onlineSubMode === 'smash');
    if (!isSmashArena) {
      p.x = Math.max(4, Math.min(this.worldWidth - p.w - 4, p.x));
    }
    for (const d of this.doors) {
      if (d.style === 'bossDoor' && d.locked && p.x + p.w > d.x + d.w) {
        p.x = d.x + d.w - p.w;
        p.vx = 0;
      }
    }
    if (this.boss && this.bossLocked && !this.boss.dead && !this.boss.fallingIntoLava) {
      p.x = Math.max(this.boss.arenaMinX, Math.min(this.boss.arenaMaxX - p.w, p.x));
    }

    // Pitfall = INSTANT DEATH (skipped in Smash — blast zone handles KO)
    if (!isSmashArena && p.y > this.worldHeight + 30) {
      p.hp = 0;
      p.action = 'dead';
      p.vx = 0;
      p.vy = 0;
      if (this.versusConfig) {
        this.triggerVersusKO('p2');
      } else {
        this.audio.playPlayerDeath(this.stage.genre === 'mario');
        this.shakeMag = Math.max(this.shakeMag, 8);
        this.playerDeathTimer = 1.65;
        this.emitHud();
      }
    }
  }

  private getSolidRects(includePushBlocks: boolean, includeOneWay = false): { x: number; y: number; w: number; h: number; marioBlock?: MarioBlock; plat?: Platform }[] {
    const solids: { x: number; y: number; w: number; h: number; marioBlock?: MarioBlock; plat?: Platform }[] = [];
    for (const pl of this.platforms) {
      if (pl.collapsed) continue;
      if (pl.kind === 'solid' || includeOneWay) {
        solids.push({ x: pl.x, y: pl.y, w: pl.w, h: pl.h, plat: pl });
      }
    }
    for (const g of this.gates) if (!g.open) solids.push(g);
    for (const bw of this.bombableWalls) if (!bw.broken) solids.push(bw);
    for (const mp of this.marioPipes) solids.push(mp);
    for (const mb of this.marioBlocks) if (!mb.broken && mb.revealed) solids.push({ x: mb.x, y: mb.y, w: mb.w, h: mb.h, marioBlock: mb });
    if (includePushBlocks) {
      for (const pb of this.pushBlocks) solids.push(pb);
    }
    return solids;
  }

  private hasGroundAhead(x: number, y: number): boolean {
    for (const pl of this.platforms) {
      if (pl.collapsed) continue;
      if (x >= pl.x && x <= pl.x + pl.w && y >= pl.y - 2 && y <= pl.y + 12) return true;
    }
    for (const mb of this.marioBlocks) {
      if (!mb.broken && mb.revealed && x >= mb.x && x <= mb.x + mb.w && y >= mb.y - 2 && y <= mb.y + 12) return true;
    }
    for (const mp of this.marioPipes) {
      if (x >= mp.x && x <= mp.x + mp.w && y >= mp.y - 2 && y <= mp.y + 12) return true;
    }
    return false;
  }

  private updateMovingPlatforms(_dt: number): void {
    for (const pl of this.platforms) {
      if (pl.kind !== 'moving' || pl.collapsed) continue;
      const ox = pl.originX ?? pl.x;
      const oy = pl.originY ?? pl.y;
      const range = pl.moveRange ?? 48;
      const speed = pl.moveSpeed ?? 1.4;
      const phase = pl.movePhase ?? 0;
      const offset = Math.sin(this.time * speed + phase) * range;
      const nextX = pl.moveAxis === 'y' ? ox : ox + offset;
      const nextY = pl.moveAxis === 'y' ? oy + offset : oy;
      pl.dx = nextX - pl.x;
      pl.dy = nextY - pl.y;
      pl.x = nextX;
      pl.y = nextY;
    }
  }

  private updateBridgeCollapse(dt: number): void {
    for (let i = this.bridgeCollapseQueue.length - 1; i >= 0; i--) {
      const item = this.bridgeCollapseQueue[i];
      item.delay -= dt;
      if (item.delay <= 0) {
        item.plat.collapsed = true;
        this.audio.sfxBreak();
        this.spawnBurst(item.plat.x + item.plat.w / 2, item.plat.y + item.plat.h / 2, '#f97316', 5, 65, 'shard');
        this.bridgeCollapseQueue.splice(i, 1);
      }
    }
    // Play Mario Castle Complete Theme IMMEDIATELY when the bridge finishes collapsing!
    if (this.bridgeClearAudioPending && this.bridgeCollapseQueue.length === 0) {
      this.bridgeClearAudioPending = false;
      if (this.stage.genre === 'mario' && !this.stageClearAudioPlayed) {
        this.stageClearAudioPlayed = true;
        this.audio.playStageClear(true);
      }
    }
  }

  private updateHazards(dt: number): void {
    for (const h of this.hazards) {
      if (h.kind === 'firebar') {
        h.angle = (h.angle ?? 0) + (h.speed ?? 2.0) * dt;
      }
    }
  }

  private updateAxesAndNpcs(): void {
    const p = this.player;
    const pcx = p.x + p.w / 2;
    const pcy = p.y + p.h / 2;

    // Axe triggers (1-4 collapsing bridge + Bowser lava drop + open exit gate + activate goal!)
    for (const axe of this.axes) {
      if (axe.triggered) continue;
      if (p.x + p.w > axe.x - 2 && p.x < axe.x + axe.w + 2 && p.y + p.h > axe.y - 2 && p.y < axe.y + axe.h + 2) {
        axe.triggered = true;
        if (this.stage.genre !== 'mario') this.audio.sfxSecret();
        this.shakeMag = Math.max(this.shakeMag, 10);
        this.spawnBurst(axe.x + axe.w / 2, axe.y + axe.h / 2, '#fef08a', 18, 120, 'spark');

        // Queue collapsing bridge segments from right to left (under Bowser!)
        if (axe.bridgePrefix) {
          const segs = this.platforms
            .filter((pl) => pl.id && pl.id.startsWith(axe.bridgePrefix!) && !pl.collapsed)
            .sort((a, b) => b.x - a.x);
          segs.forEach((seg, idx) => {
            this.bridgeCollapseQueue.push({ plat: seg, delay: idx * 0.09 });
          });
          if (segs.length > 0) {
            this.bridgeClearAudioPending = true;
          } else if (this.stage.genre === 'mario' && !this.stageClearAudioPlayed) {
            this.stageClearAudioPlayed = true;
            this.audio.playStageClear(true);
          }
        } else if (this.stage.genre === 'mario' && !this.stageClearAudioPlayed) {
          this.stageClearAudioPlayed = true;
          this.audio.playStageClear(true);
        }

        // Drop Fake Bowser into lava!
        if (this.boss && !this.boss.dead) {
          this.boss.hp = 0;
          this.boss.dead = true;
          this.boss.fallingIntoLava = true;
          this.boss.vx = 0;
          this.boss.vy = 20;
          this.bossLocked = false;
          this.score += 5000;
          this.audio.sfxBossRoar();
        }

        // Open exit gate & activate final goal!
        if (axe.gateId) {
          const gate = this.gates.find((g) => g.id === axe.gateId);
          if (gate) gate.open = true;
        }
        if (axe.goalId) {
          const goal = this.goals.find((g) => g.id === axe.goalId);
          if (goal) goal.active = true;
        }
        for (const g of this.goals) {
          if (g.requiresAxe) g.active = true;
        }
        this.showNotice(tx(this.lang, '吊桥已斩断！前往侍从室过关', 'Bridge severed! Proceed to the throne room!'), '#fef08a');
      }
    }

    // Toad / Sage NPC dialogue greeting & hitFlash decay (Toad text is painted straight on the castle wall!)
    for (const npc of this.npcs) {
      if (npc.dead) continue;
      if (npc.hitFlash && npc.hitFlash > 0) npc.hitFlash = Math.max(0, npc.hitFlash - 1 / 60);
      if (!npc.greeted && Math.abs(pcx - npc.x) < 52 && Math.abs(pcy - (npc.y - 12)) < 48) {
        npc.greeted = true;
        if (this.stage.genre !== 'mario') this.audio.sfxSecret();
        if (npc.kind !== 'toad') {
          this.showNotice(npc.message, '#fef08a');
        }
      }
    }
  }

  private updateGoals(): void {
    if (this.stageClearPending) return;
    const p = this.player;
    if (p.action === 'dead' || p.action === 'flagSlide') return;
    // Allow castleWalk to finish naturally at its goal point, and hide player upon touching goal door!
    for (const g of this.goals) {
      if (!g.active) continue;
      if (p.x + p.w > g.x + 2 && p.x < g.x + g.w - 2 && p.y + p.h > g.y + 2 && p.y < g.y + g.h + 4) {
        this.hidePlayer = true;
        if (p.action === 'castleWalk') {
          this.spawnBurst(g.x + g.w / 2, g.y - 40, '#fef08a', 20, 120, 'spark');
        }
        this.completeStage();
        return;
      }
    }
  }

  private applySolidPhysics(
    ent: { x: number; y: number; vx: number; vy: number; w: number; h: number; onGround: boolean; wallDir?: -1 | 0 | 1; action?: string },
    dt: number
  ): void {
    const isPlayer = ent === this.player;
    // Zero vertical drop during dash!
    if (ent.action === 'dash') {
      ent.vy = 0;
    } else {
      ent.vy = Math.min(540, ent.vy + GRAVITY * dt);
    }

    const solids = this.getSolidRects(isPlayer, false);

    // Horizontal move & wall collision
    ent.x += ent.vx * dt;
    if ('wallDir' in ent) ent.wallDir = 0;
    for (const s of solids) {
      if (ent.x + ent.w > s.x && ent.x < s.x + s.w && ent.y + ent.h > s.y + 7 && ent.y < s.y + s.h - 4) {
        if (ent.vx > 0) {
          ent.x = s.x - ent.w;
          if ('wallDir' in ent) ent.wallDir = 1;
        } else if (ent.vx < 0) {
          ent.x = s.x + s.w;
          if ('wallDir' in ent) ent.wallDir = -1;
        }
        ent.vx = 0;
      }
    }

    // Vertical move
    const prevBottom = ent.y + ent.h;
    const prevTop = ent.y;
    ent.y += ent.vy * dt;
    ent.onGround = false;

    for (const s of solids) {
      if (ent.x + ent.w > s.x + 1 && ent.x < s.x + s.w - 1) {
        if (ent.vy >= 0 && prevBottom <= s.y + 10 && ent.y + ent.h >= s.y) {
          ent.y = s.y - ent.h;
          ent.vy = 0;
          ent.onGround = true;
        } else if (ent.vy < 0 && prevTop >= s.y + s.h - 10 && ent.y <= s.y + s.h) {
          ent.y = s.y + s.h;
          ent.vy = 0;
          // Player headbutt on Mario Block!
          if (isPlayer && s.marioBlock) {
            this.hitMarioBlockFromBelow(s.marioBlock);
          }
        }
      }
    }

    // Also allow bumping INVISIBLE hidden 1-UP / coin blocks from below!
    if (isPlayer && ent.vy < 0) {
      for (const mb of this.marioBlocks) {
        if (!mb.revealed && !mb.broken && ent.x + ent.w > mb.x + 2 && ent.x < mb.x + mb.w - 2) {
          if (prevTop >= mb.y + mb.h - 4 && ent.y <= mb.y + mb.h) {
            mb.revealed = true;
            ent.y = mb.y + mb.h;
            ent.vy = 0;
            this.hitMarioBlockFromBelow(mb);
          }
        }
      }
    }

    // One-way platforms, bridges, treetops & moving lifts (with rider carry!)
    if (ent.vy >= 0) {
      for (const pl of this.platforms) {
        if (pl.kind === 'solid' || pl.collapsed) continue;
        if (ent.x + ent.w > pl.x + 1 && ent.x < pl.x + pl.w - 1) {
          if (prevBottom <= pl.y + 10 && ent.y + ent.h >= pl.y) {
            ent.y = pl.y - ent.h;
            ent.vy = 0;
            ent.onGround = true;
            if (pl.kind === 'moving') {
              ent.x += pl.dx ?? 0;
              ent.y += pl.dy ?? 0;
            }
          }
        }
      }
    }
  }

  // =========================================================================
  // MARIO 1-1 BLOCK HEADBUTTING
  // =========================================================================

  private hitMarioBlockFromBelow(mb: MarioBlock): void {
    if (mb.kind === 'used' || mb.kind === 'stair') {
      this.audio.sfxBump();
      return;
    }
    mb.bumpVel = -105;

    // Bounce any enemy standing right on top of this block!
    for (const e of this.enemies) {
      if (e.aiState !== 'dead' && e.x + e.w > mb.x && e.x < mb.x + mb.w && Math.abs(e.y + e.h - mb.y) < 10) {
        this.damageEnemy(e, 999, e.x < mb.x + mb.w / 2 ? -1 : 1, true, 0);
      }
    }

    if (mb.contents) {
      this.spawnMarioBlockContent(mb);
      mb.hitsLeft -= 1;
      if (mb.hitsLeft <= 0) {
        mb.kind = 'used';
      }
    } else if (mb.kind === 'brick') {
      if (this.player.marioPower === 'super' || this.player.marioPower === 'fire') {
        mb.broken = true;
        this.score += 50;
        this.audio.sfxBreak();
        this.spawnBurst(mb.x + 8, mb.y + 8, '#c84c0c', 10, 120, 'shard');
      } else {
        this.audio.sfxBump();
      }
    }
  }

  private spawnMarioBlockContent(mb: MarioBlock): void {
    const cx = mb.x + mb.w / 2;
    // Soul Trial drastically reduces powerup spawns from ? blocks (gives coin burst instead)
    if (
      this.soulTrial &&
      mb.contents !== 'coin' &&
      mb.contents !== 'coin10' &&
      Math.random() > 0.35
    ) {
      this.audio.sfxCoin();
      this.save.coins += 5;
      this.score += 100;
      this.onSaveChange(this.save);
      this.spawnText(cx, mb.y - 8, '+100', '#fef08a', 0.95);
      this.spawnBurst(cx, mb.y - 4, '#ffd166', 6, 85, 'spark');
      return;
    }
    if (mb.contents === 'coin' || mb.contents === 'coin10') {
      this.audio.sfxCoin();
      this.save.coins += 10;
      this.score += 200;
      this.onSaveChange(this.save);
      this.spawnText(cx, mb.y - 8, '+200', '#fef08a', 0.95);
      this.spawnBurst(cx, mb.y - 4, '#ffd166', 6, 85, 'spark');
    } else if (mb.contents === 'mushroom' || mb.contents === 'fireflower') {
      const kind = mb.contents === 'fireflower' && this.player.marioPower !== 'normal' ? 'fireflower' : 'mushroom';
      this.audio.sfxPowerup();
      this.loot.push({
        id: this.nextId++,
        x: cx,
        y: mb.y,
        vx: kind === 'mushroom' ? 54 : 0,
        vy: 0,
        w: 14,
        h: 14,
        kind,
        value: 1000,
        life: 60,
        bobOffset: 0,
        emergeTimer: 0.28,
        emergeTargetY: mb.y - 8,
      });
    } else if (mb.contents === 'star') {
      this.audio.sfxPowerup();
      this.loot.push({
        id: this.nextId++,
        x: cx,
        y: mb.y,
        vx: 78,
        vy: -150,
        w: 14,
        h: 14,
        kind: 'star',
        value: 1000,
        life: 60,
        bobOffset: 0,
        emergeTimer: 0.25,
        emergeTargetY: mb.y - 10,
      });
    } else if (mb.contents === 'oneup') {
      this.audio.sfx1Up();
      this.loot.push({
        id: this.nextId++,
        x: cx,
        y: mb.y,
        vx: 54,
        vy: 0,
        w: 14,
        h: 14,
        kind: 'oneup',
        value: 1,
        life: 60,
        bobOffset: 0,
        emergeTimer: 0.28,
        emergeTargetY: mb.y - 8,
      });
      this.showNotice(tx(this.lang, '隐藏 1-UP!', 'HIDDEN 1-UP!'), '#4ade80');
    }
  }

  private updateMarioBlocks(dt: number): void {
    for (const mb of this.marioBlocks) {
      if (mb.bumpOffset !== 0 || mb.bumpVel !== 0) {
        mb.bumpOffset += mb.bumpVel * dt;
        mb.bumpVel += 950 * dt;
        if (mb.bumpOffset >= 0) {
          mb.bumpOffset = 0;
          mb.bumpVel = 0;
        }
      }
    }
  }

  // =========================================================================
  // PUSH BLOCKS & PRESSURE PLATES
  // =========================================================================

  private updatePushBlocksAndPlates(dt: number): void {
    for (const pb of this.pushBlocks) {
      pb.vy = Math.min(400, pb.vy + GRAVITY * dt);
      pb.x = Math.max(pb.minX, Math.min(pb.maxX, pb.x + pb.vx * dt));
      pb.vx *= 0.65;
      if (Math.abs(pb.vx) < 2) pb.vx = 0;
      const prevBot = pb.y + pb.h;
      pb.y += pb.vy * dt;
      for (const pl of this.platforms) {
        if (pb.x + pb.w > pl.x && pb.x < pl.x + pl.w && prevBot <= pl.y + 8 && pb.y + pb.h >= pl.y) {
          pb.y = pl.y - pb.h;
          pb.vy = 0;
        }
      }
    }

    for (const plate of this.plates) {
      const pressed = this.pushBlocks.some(
        (pb) => pb.x + pb.w > plate.x + 2 && pb.x < plate.x + plate.w - 2 && Math.abs(pb.y + pb.h - (plate.y + plate.h)) < 10
      );
      if (pressed && !plate.active) {
        plate.active = true;
        const g = this.gates.find((gt) => gt.id === plate.gateId);
        if (g) g.open = true;
        if (this.stage.genre !== 'mario') this.audio.sfxSecret();
        this.showNotice(tx(this.lang, '机关开启！石门已降下', 'Plate triggered! Gate opened!'), '#4ade80');
      } else if (!pressed && plate.active) {
        plate.active = false;
      }
    }

    for (const ct of this.crystalToggles) {
      ct.hitFlash = Math.max(0, ct.hitFlash - dt);
      ct.cooldown = Math.max(0, ct.cooldown - dt);
    }
  }

  private flipCrystalToggle(ct: CrystalToggle): void {
    if (ct.cooldown > 0) return;
    ct.cooldown = 0.45;
    ct.hitFlash = 0.2;
    ct.color = ct.color === 'red' ? 'blue' : 'red';
    for (const g of this.gates) {
      if (g.kind === 'crystalRed') g.open = ct.color === 'red';
      if (g.kind === 'crystalBlue') g.open = ct.color === 'blue';
    }
    if (this.stage.genre !== 'mario') this.audio.sfxSecret();
    this.spawnBurst(ct.x, ct.y, ct.color === 'red' ? '#f87171' : '#60a5fa', 12, 85, 'spark');
    this.showNotice(
      ct.color === 'red' ? tx(this.lang, '红晶路障开启！', 'Red crystal gates open!') : tx(this.lang, '蓝晶路障开启！', 'Blue crystal gates open!'),
      ct.color === 'red' ? '#f87171' : '#60a5fa'
    );
  }

  // =========================================================================
  // BOOMERANG & BOMBS (DUNGEON TOOLS)
  // =========================================================================

  private updateBoomerang(dt: number): void {
    const bm = this.boomerang;
    if (!bm.active) return;
    bm.angle += dt * 18;
    if (!bm.returning) {
      bm.timer -= dt;
      bm.x += bm.vx * dt;
      bm.y += bm.vy * dt;
      if (bm.timer <= 0) bm.returning = true;
    } else {
      const tx = this.player.x + this.player.w / 2;
      const ty = this.player.y + this.player.h * 0.45;
      const dx = tx - bm.x;
      const dy = ty - bm.y;
      const d = Math.hypot(dx, dy);
      if (d < 16) {
        bm.active = false;
        return;
      }
      bm.x += (dx / d) * 290 * dt;
      bm.y += (dy / d) * 290 * dt;
    }

    // Grab loot from afar!
    for (const l of this.loot) {
      if (Math.hypot(l.x - bm.x, l.y - bm.y) < 18) {
        l.x = bm.x;
        l.y = bm.y;
      }
    }

    // Flip distant crystal toggles across pits!
    for (const ct of this.crystalToggles) {
      if (Math.hypot(ct.x - bm.x, ct.y - bm.y) < 20) {
        this.flipCrystalToggle(ct);
        bm.returning = true;
      }
    }

    // Stun enemies & strip shields!
    for (const e of this.enemies) {
      if (e.aiState === 'dead' || e.hidden || bm.hitIds.has(e.id)) continue;
      if (Math.hypot(e.x + e.w / 2 - bm.x, e.y + e.h / 2 - bm.y) < 20) {
        bm.hitIds.add(e.id);
        e.stunTimer = 2.4;
        e.aiState = 'stunned';
        e.stateTimer = 2.4;
        e.shielding = false;
        this.damageEnemy(e, 14, bm.vx >= 0 ? 1 : -1, false, 0, 'projectile');
        this.spawnText(e.x + e.w / 2, e.y - 10, tx(this.lang, '眩晕!', 'STUN!'), '#38d39f', 1.0);
        bm.returning = true;
      }
    }
    for (const npc of this.npcs) {
      const nid = `npc_${npc.id}`;
      if (npc.kind === 'toad' && !npc.dead && !bm.hitIds.has(nid) && Math.hypot(npc.x + 8 - bm.x, npc.y + 10 - bm.y) < 20) {
        bm.hitIds.add(nid);
        this.damageNpc(npc, 14, bm.vx >= 0 ? 1 : -1, 'projectile');
        bm.returning = true;
      }
    }

    // Hit opponent fighter in local/CPU Versus (online hits are defender-authoritative via remoteBoomerang!)
    if (
      this.player2 &&
      this.player2.action !== 'dead' &&
      this.versusConfig?.mode !== 'online' &&
      !bm.hitIds.has('p2') &&
      Math.hypot(this.player2.x + this.player2.w / 2 - bm.x, this.player2.y + this.player2.h / 2 - bm.y) < 18
    ) {
      bm.hitIds.add('p2');
      bm.returning = true;
      this.damageFighter(this.player2, 'p2', 16, bm.vx >= 0 ? 1 : -1, false);
    }

    // Stun Eyegolem Boss eye!
    if (this.boss && !this.boss.dead && this.currentRoomId === 'main') {
      const b = this.boss;
      if (Math.hypot(b.x + b.w / 2 - bm.x, b.y + b.h / 2 - bm.y) < 32 && !bm.hitIds.has('boss')) {
        bm.hitIds.add('boss');
        bm.returning = true;
        if (b.id === 'eyegolem') {
          this.stunEyegolemBoss(b);
        }
      }
    }
  }

  private updateBombs(dt: number): void {
    const solids = this.getSolidRects(false, true);
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      b.fuse -= dt;
      b.vy = Math.min(360, b.vy + GRAVITY * dt);
      b.x += b.vx * dt;
      b.vx *= 0.92;
      const prevY = b.y;
      b.y += b.vy * dt;
      for (const s of solids) {
        if (b.x > s.x && b.x < s.x + s.w && prevY <= s.y + 8 && b.y >= s.y) {
          b.y = s.y;
          b.vy = 0;
          b.vx *= 0.6;
        }
      }
      if (b.remoteId !== undefined) {
        // Remote visual bomb — owner sends bombExplode when it detonates (safety cleanup if stale)
        if (b.fuse <= -1.2) this.bombs.splice(i, 1);
      } else if (b.fuse <= 0) {
        this.detonateBomb(b.x, b.y - 4, b.id);
        this.bombs.splice(i, 1);
      }
    }
  }

  private detonateBomb(x: number, y: number, bombId?: number): void {
    this.audio.sfxBombExplode();
    this.shakeMag = Math.max(this.shakeMag, 8);
    this.spawnBurst(x, y, '#fb923c', 18, 130, 'ember');
    this.particles.push({ x, y, vx: 0, vy: 0, size: 36, color: '#fef08a', life: 0.28, maxLife: 0.28, gravity: 0, kind: 'ring' });
    if (this.versusConfig?.mode === 'online' && this.onlineClient && bombId !== undefined) {
      this.onlineClient.sendFx({ kind: 'bombExplode', remoteId: bombId, x, y });
    }

    // Blast cracked bombable walls!
    for (const bw of this.bombableWalls) {
      if (!bw.broken && Math.hypot(bw.x + bw.w / 2 - x, bw.y + bw.h / 2 - y) < 62) {
        bw.broken = true;
        if (this.stage.genre !== 'mario') this.audio.sfxSecret();
        this.spawnBurst(bw.x + bw.w / 2, bw.y + bw.h / 2, '#94a3b8', 18, 140, 'shard');
        this.showNotice(tx(this.lang, '隐藏密室已炸开！按 W/E 进入', 'Secret vault cracked! Press W/E to enter'), '#3ef0b8');
      }
    }

    // Bombs carried over into Mario stages can shatter bricks too!
    for (const mb of this.marioBlocks) {
      if (!mb.broken && mb.revealed && mb.kind === 'brick' && !mb.contents && Math.hypot(mb.x + mb.w / 2 - x, mb.y + mb.h / 2 - y) < 42) {
        mb.broken = true;
        this.score += 50;
        this.spawnBurst(mb.x + 8, mb.y + 8, '#c84c0c', 8, 110, 'shard');
      }
    }

    // Break props & damage enemies
    for (const prop of this.props) {
      if (!prop.broken && Math.hypot(prop.x + prop.w / 2 - x, prop.y + prop.h / 2 - y) < 58) {
        this.damageProp(prop, 99);
      }
    }
    for (const e of this.enemies) {
      if (e.aiState !== 'dead' && !e.hidden && Math.hypot(e.x + e.w / 2 - x, e.y + e.h / 2 - y) < 62) {
        e.shielding = false;
        this.damageEnemy(e, 90, e.x >= x ? 1 : -1, true, 0, 'bomb');
      }
    }
    for (const npc of this.npcs) {
      if (npc.kind === 'toad' && !npc.dead && Math.hypot(npc.x + 8 - x, npc.y + 10 - y) < 62) {
        this.damageNpc(npc, 90, npc.x >= x ? 1 : -1, 'bomb');
      }
    }
    if (this.boss && !this.boss.dead && this.currentRoomId === 'main' && Math.hypot(this.boss.x + this.boss.w / 2 - x, this.boss.y + this.boss.h / 2 - y) < 76) {
      if (this.boss.id === 'eyegolem') this.stunEyegolemBoss(this.boss);
      this.damageBoss(110, true, 0, 'bomb');
    }
    // Bombs ALSO hurt the player & P2 if standing inside the blast radius!
    const p1 = this.player;
    if (p1.action !== 'dead' && Math.hypot(p1.x + p1.w / 2 - x, p1.y + p1.h / 2 - y) < 62) {
      this.damagePlayer(38, p1.x + p1.w / 2 >= x ? 1 : -1);
    }
    if (
      this.versusConfig?.mode !== 'online' &&
      this.player2 &&
      this.player2.action !== 'dead' &&
      Math.hypot(this.player2.x + this.player2.w / 2 - x, this.player2.y + this.player2.h / 2 - y) < 62
    ) {
      this.damageFighter(this.player2, 'p2', 38, this.player2.x + this.player2.w / 2 >= x ? 1 : -1, true);
    }
  }

  private stunEyegolemBoss(b: BossEntity): void {
    b.pattern = 'stunnedOpen';
    b.patternTimer = 3.8;
    b.eyeExposed = true;
    b.hitFlash = 0.2;
    this.audio.sfxPuzzleSolved();
    this.spawnText(b.x + b.w / 2, b.y - 12, tx(this.lang, '破防!', 'STUNNED!'), '#fef08a', 1.25);
  }

  // =========================================================================
  // HIT DETECTION & DAMAGE
  // =========================================================================

  private deflectProjectilesInRect(hx: number, hy: number, hw: number, hh: number): boolean {
    let deflected = false;
    for (const pr of this.projectiles) {
      if (pr.kind === 'pillar' || pr.kind === 'beam') continue;
      const owner = pr.owner ?? (pr.fromPlayer ? 'p1' : 'enemy');
      if (owner === 'p1') continue;
      if (pr.x + pr.r > hx && pr.x - pr.r < hx + hw && pr.y + pr.r > hy && pr.y - pr.r < hy + hh) {
        const boost = 1.25;
        pr.vx = (Math.abs(pr.vx) < 20 ? this.player.facing * 180 : -pr.vx) * boost;
        pr.vy = -pr.vy * 0.4;
        pr.fromPlayer = true;
        pr.owner = 'p1';
        pr.hitIds.clear();
        pr.life = Math.max(pr.life, 1.8);
        pr.maxLife = Math.max(pr.maxLife, pr.life);
        pr.damage = Math.max(pr.damage, Math.round(this.stats.atk * 1.15));
        this.spawnBurst(pr.x, pr.y, '#fef08a', 7, 90, 'spark');
        this.spawnText(pr.x, pr.y - 8, tx(this.lang, '弹反!', 'PARRY!'), '#fef08a', 0.95);
        this.audio.sfxSwordBlock();
        this.hitstop = Math.max(this.hitstop, 0.03);
        if (this.versusConfig?.mode === 'online' && this.onlineClient && pr.netId) {
          this.onlineClient.sendParry(pr.netId, pr.x, pr.y, pr.vx, pr.vy, pr.damage, '#fef08a');
        }
        deflected = true;
      }
    }
    return deflected;
  }

  private checkPlayerMeleeHits(): void {
    const p = this.player;
    const isFinisher = p.action === 'attack3';
    const parryMul = p.parryBuffTimer > 0 ? 1.6 : 1.0;
    const dmg = Math.round(this.stats.atk * (isFinisher ? 1.45 : p.action === 'attack2' ? 1.1 : 1.0) * parryMul);
    const reach = isFinisher ? 44 : 36;
    const hx = p.facing === 1 ? p.x + p.w - 4 : p.x - reach + 4;
    const hy = p.y - 4;
    const hw = reach;
    const hh = p.h + 10;

    let hitSomething = this.deflectProjectilesInRect(hx, hy, hw, hh);
    const bonusEn = Math.round(this.stats.energyRegen * 2);

    // Hit crystal toggles
    for (const ct of this.crystalToggles) {
      if (ct.x > hx - 8 && ct.x < hx + hw + 8 && ct.y > hy - 8 && ct.y < hy + hh + 8) {
        this.flipCrystalToggle(ct);
      }
    }

    // Interact with Mario bricks & ? question blocks with sword!
    for (const mb of this.marioBlocks) {
      if (!mb.broken && mb.revealed && (mb.kind === 'brick' || mb.kind === 'question') && !p.attackHitIds.has(mb.id)) {
        if (mb.x + mb.w > hx && mb.x < hx + hw && mb.y + mb.h > hy && mb.y < hy + hh) {
          p.attackHitIds.add(mb.id);
          this.hitMarioBlockFromBelow(mb);
        }
      }
    }

    for (const prop of this.props) {
      const pid = `prop_${prop.id}`;
      if (!prop.broken && !p.attackHitIds.has(pid) && prop.x + prop.w > hx && prop.x < hx + hw && prop.y + prop.h > hy && prop.y < hy + hh) {
        p.attackHitIds.add(pid);
        this.damageProp(prop, dmg);
      }
    }

    for (const e of this.enemies) {
      if (e.aiState === 'dead' || e.hidden || p.attackHitIds.has(e.id)) continue;
      if (e.x + e.w > hx && e.x < hx + hw && e.y + e.h > hy && e.y < hy + hh) {
        p.attackHitIds.add(e.id);
        this.damageEnemy(e, dmg, p.facing, isFinisher, (isFinisher ? 22 : 14) + bonusEn, 'melee');
        hitSomething = true;
      }
    }

    // Toad is attackable & killable!
    for (const npc of this.npcs) {
      const nid = `npc_${npc.id}`;
      if (npc.kind === 'toad' && !npc.dead && !p.attackHitIds.has(nid)) {
        if (npc.x + 16 > hx && npc.x < hx + hw && npc.y + 22 > hy && npc.y - 4 < hy + hh) {
          p.attackHitIds.add(nid);
          this.damageNpc(npc, dmg, p.facing, 'melee');
          hitSomething = true;
        }
      }
    }

    if (this.boss && !this.boss.dead && this.currentRoomId === 'main' && !p.attackHitIds.has('boss')) {
      const b = this.boss;
      if (b.x + b.w > hx && b.x < hx + hw && b.y + b.h > hy && b.y < hy + hh) {
        p.attackHitIds.add('boss');
        this.damageBoss(dmg, isFinisher, (isFinisher ? 20 : 12) + bonusEn, 'melee');
        hitSomething = true;
      }
    }

    if (this.player2 && this.player2.action !== 'dead' && !p.attackHitIds.has('p2')) {
      const f = this.player2;
      if (f.x + f.w > hx && f.x < hx + hw && f.y + f.h > hy && f.y < hy + hh) {
        p.attackHitIds.add('p2');
        const pvpDmg = Math.round(22 * (isFinisher ? 1.45 : p.action === 'attack2' ? 1.15 : 1.0));
        p.energy = Math.min(p.maxEnergy, p.energy + (isFinisher ? 20 : 13));
        this.damageFighter(f, 'p2', pvpDmg, p.facing, isFinisher);
        hitSomething = true;
      }
    }

    if (hitSomething && p.parryBuffTimer > 0) {
      p.parryBuffTimer = 0;
    }
  }

  private checkDownSlashHits(): void {
    const p = this.player;
    const dmg = Math.round(this.stats.atk * 1.35 * (p.parryBuffTimer > 0 ? 1.6 : 1));
    const hx = p.x - 10;
    const hy = p.y + 4;
    const hw = p.w + 20;
    const hh = p.h + 18;
    const en = 12 + Math.round(this.stats.energyRegen * 2);

    this.deflectProjectilesInRect(hx, hy, hw, hh);
    // Down-slash shatters Mario bricks & hits ? blocks!
    for (const mb of this.marioBlocks) {
      if (!mb.broken && mb.revealed && (mb.kind === 'brick' || mb.kind === 'question') && !p.attackHitIds.has(mb.id)) {
        if (mb.x + mb.w > hx && mb.x < hx + hw && mb.y + mb.h > hy && mb.y < hy + hh) {
          p.attackHitIds.add(mb.id);
          if (mb.kind === 'brick' && !mb.contents) {
            mb.broken = true;
            this.score += 50;
            this.audio.sfxBreak();
            this.spawnBurst(mb.x + 8, mb.y + 8, '#c84c0c', 10, 120, 'shard');
          } else {
            this.hitMarioBlockFromBelow(mb);
          }
        }
      }
    }
    for (const e of this.enemies) {
      if (e.aiState === 'dead' || e.hidden || p.attackHitIds.has(e.id)) continue;
      if (e.x + e.w > hx && e.x < hx + hw && e.y + e.h > hy && e.y < hy + hh) {
        p.attackHitIds.add(e.id);
        e.shielding = false;
        this.damageEnemy(e, dmg, e.x >= p.x ? 1 : -1, true, en, 'downSlash');
      }
    }
    for (const npc of this.npcs) {
      const nid = `npc_dive_${npc.id}`;
      if (npc.kind === 'toad' && !npc.dead && !p.attackHitIds.has(nid)) {
        if (npc.x + 16 > hx && npc.x < hx + hw && npc.y + 22 > hy && npc.y - 4 < hy + hh) {
          p.attackHitIds.add(nid);
          this.damageNpc(npc, dmg, npc.x >= p.x ? 1 : -1, 'downSlash');
        }
      }
    }
    if (this.boss && !this.boss.dead && this.currentRoomId === 'main' && !p.attackHitIds.has('boss_dive')) {
      const b = this.boss;
      if (b.x + b.w > hx && b.x < hx + hw && b.y + b.h > hy && b.y < hy + hh) {
        p.attackHitIds.add('boss_dive');
        if (b.id === 'eyegolem' && b.eyeExposed) this.stunEyegolemBoss(b);
        this.damageBoss(dmg, true, en, 'downSlash');
      }
    }
    if (this.player2 && this.player2.action !== 'dead' && !p.attackHitIds.has('p2_dive')) {
      const f = this.player2;
      if (f.x + f.w > hx && f.x < hx + hw && f.y + f.h > hy && f.y < hy + hh) {
        p.attackHitIds.add('p2_dive');
        p.energy = Math.min(p.maxEnergy, p.energy + 14);
        this.damageFighter(f, 'p2', 30, f.x >= p.x ? 1 : -1, true);
      }
    }
  }

  private triggerDownSlashGroundShockwave(): void {
    const p = this.player;
    const cx = p.x + p.w / 2;
    const by = p.y + p.h;
    this.shakeMag = Math.max(this.shakeMag, 6.5);
    this.hitstop = 0.04;
    this.audio.sfxBombExplode();
    this.spawnBurst(cx, by - 4, '#5ef2c8', 14, 110, 'shard');
    this.particles.push({ x: cx, y: by - 4, vx: 0, vy: 0, size: 28, color: '#6af7d0', life: 0.24, maxLife: 0.24, gravity: 0, kind: 'ring' });
    if (this.versusConfig?.mode === 'online' && this.onlineClient) {
      this.onlineClient.sendFx({ kind: 'diveSlam', x: cx, y: by });
    }

    const dmg = Math.round(this.stats.atk * 1.15);
    const en = 10 + Math.round(this.stats.energyRegen * 1.5);
    // Down-slash landing shockwave also cracks adjacent bricks!
    for (const mb of this.marioBlocks) {
      if (!mb.broken && mb.revealed && mb.kind === 'brick' && !mb.contents) {
        if (Math.abs(mb.x + mb.w / 2 - cx) < 28 && Math.abs(mb.y - by) < 16) {
          mb.broken = true;
          this.score += 50;
          this.audio.sfxBreak();
          this.spawnBurst(mb.x + 8, mb.y + 8, '#c84c0c', 9, 110, 'shard');
        }
      }
    }
    for (const e of this.enemies) {
      if (e.aiState !== 'dead' && !e.hidden && Math.abs(e.x + e.w / 2 - cx) < 62 && Math.abs(e.y + e.h - by) < 38) {
        this.damageEnemy(e, dmg, e.x >= cx ? 1 : -1, true, en, 'downSlash');
      }
    }
    for (const npc of this.npcs) {
      if (npc.kind === 'toad' && !npc.dead && Math.abs(npc.x + 8 - cx) < 62 && Math.abs(npc.y + 20 - by) < 38) {
        this.damageNpc(npc, dmg, npc.x >= cx ? 1 : -1, 'downSlash');
      }
    }
    if (this.boss && !this.boss.dead && this.currentRoomId === 'main' && Math.abs(this.boss.x + this.boss.w / 2 - cx) < 76) {
      this.damageBoss(dmg, true, en, 'downSlash');
    }
    if (this.player2 && this.player2.action !== 'dead' && Math.abs(this.player2.x + this.player2.w / 2 - cx) < 62 && Math.abs(this.player2.y + this.player2.h - by) < 38) {
      this.damageFighter(this.player2, 'p2', 24, this.player2.x >= cx ? 1 : -1, true);
    }

    // Twin left/right shockwave waves!
    for (const dir of [-1, 1] as const) {
      const wNetId = this.versusConfig?.mode === 'online' ? `${this.onlineRole}_${this.onlineProjSeq++}` : undefined;
      const wave: Projectile = {
        id: this.nextId++,
        netId: wNetId,
        x: cx + dir * 10,
        y: by - 10,
        vx: dir * 215,
        vy: 0,
        r: 9,
        damage: Math.round(this.stats.atk * 0.72),
        fromPlayer: true,
        owner: 'p1',
        life: 0.48,
        maxLife: 0.48,
        color: '#5ef2c8',
        glow: '#d9fff3',
        kind: 'wave',
        hitIds: new Set(),
      };
      this.projectiles.push(wave);
      if (this.versusConfig?.mode === 'online' && this.onlineClient && wNetId) {
        this.onlineClient.sendProj({
          netId: wNetId,
          x: wave.x,
          y: wave.y,
          vx: wave.vx,
          vy: wave.vy,
          r: wave.r,
          damage: wave.damage,
          life: wave.life,
          kind: 'wave',
          color: wave.color,
          glow: wave.glow,
        });
      }
    }
  }

  private triggerSpinHit(_wave: number): void {
    const p = this.player;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    const dmg = Math.round(this.stats.atk * 1.05);
    this.deflectProjectilesInRect(cx - 60, cy - 60, 120, 120);
    for (const e of this.enemies) {
      if (e.aiState !== 'dead' && !e.hidden && Math.hypot(e.x + e.w / 2 - cx, e.y + e.h / 2 - cy) < 62) {
        e.shielding = false;
        this.damageEnemy(e, dmg, e.x >= cx ? 1 : -1, true, 0, 'skill');
      }
    }
    for (const npc of this.npcs) {
      if (npc.kind === 'toad' && !npc.dead && Math.hypot(npc.x + 8 - cx, npc.y + 10 - cy) < 62) {
        this.damageNpc(npc, dmg, npc.x >= cx ? 1 : -1, 'skill');
      }
    }
    if (this.boss && !this.boss.dead && this.currentRoomId === 'main' && Math.hypot(this.boss.x + this.boss.w / 2 - cx, this.boss.y + this.boss.h / 2 - cy) < 74) {
      this.damageBoss(dmg, true, 0, 'skill');
    }
    if (this.player2 && this.player2.action !== 'dead' && Math.hypot(this.player2.x + this.player2.w / 2 - cx, this.player2.y + this.player2.h / 2 - cy) < 62) {
      this.damageFighter(this.player2, 'p2', 28, this.player2.x >= cx ? 1 : -1, true);
    }
  }

  private damageProp(prop: PropItem, dmg: number): void {
    prop.hp -= dmg;
    prop.hitFlash = 0.12;
    this.audio.sfxBreak();
    if (prop.hp <= 0) {
      prop.broken = true;
      this.spawnBurst(prop.x + prop.w / 2, prop.y + prop.h / 2, prop.type === 'chest' ? '#ffd166' : '#c08552', 8, 85, 'shard');
      this.spawnCoins(prop.x + prop.w / 2, prop.y + prop.h / 2, Math.max(1, Math.floor(prop.coins / 8)), 8);
      const urnDropChance = this.soulTrial ? 0.14 : 0.45;
      if (prop.type === 'urn' && Math.random() < urnDropChance) {
        this.loot.push({ id: this.nextId++, x: prop.x + prop.w / 2, y: prop.y, vx: 0, vy: -95, kind: this.player.hasBombs && Math.random() < 0.5 ? 'bomb' : 'heart', value: 25, life: 18, bobOffset: 0 });
      }
      if (prop.dropItem === 'heart_container') {
        this.loot.push({ id: this.nextId++, x: prop.x + prop.w / 2, y: prop.y - 4, vx: 0, vy: -110, kind: 'heartContainer', value: 1, life: 99, bobOffset: 0 });
      } else if (prop.dropItem) {
        this.loot.push({ id: this.nextId++, x: prop.x + prop.w / 2, y: prop.y - 4, vx: 0, vy: -110, kind: 'equip', value: 0, equipId: prop.dropItem, life: 99, bobOffset: 0 });
      }
    }
  }

  private damageNpc(npc: NpcEntity, baseDmg: number, dir: 1 | -1, source: KillSource): void {
    if (npc.dead) return;
    if (npc.maxHp === undefined) {
      npc.maxHp = 45;
      npc.hp = 45;
    }
    const dmg = Math.max(1, Math.round(baseDmg));
    npc.hp = (npc.hp ?? 45) - dmg;
    npc.hitFlash = 0.14;
    this.audio.sfxHit(false);
    this.spawnText(npc.x + 8, npc.y - 8, `${dmg}`, '#f8fafc', 0.95);
    this.spawnBurst(npc.x + 8, npc.y + 10, '#f87171', 5, 70, 'spark');
    if (npc.hp <= 0) {
      npc.hp = 0;
      npc.dead = true;
      const gore = getGoreAssets();
      const srcImg = gore.toad.ready ? gore.toad.img : bakeProceduralGibCanvas('toad');
      this.spawnDeathGore(srcImg, 20, 24, npc.x + 8, npc.y + 12, npc.y + 24, '#ef4444', dir, source, false);
      this.audio.sfxKill();
      this.audio.sfxBloodSplatter();
      this.spawnCoins(npc.x + 8, npc.y + 10, 3, 10);
      this.showNotice(tx(this.lang, '你击杀了奇诺比奥！', 'You killed Toad!'), '#f87171');
    }
  }

  private damageEnemy(
    e: EnemyEntity,
    baseDmg: number,
    dir: 1 | -1,
    heavy: boolean,
    energyGain = 0,
    source: KillSource = 'melee'
  ): void {
    if (e.aiState === 'dead' || e.hidden) return;
    if (!e.isDummy && (this.enemyInvuln.get(e.id) ?? 0) > 0) {
      this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, '#93c5fd', 4, 55, 'spark');
      this.spawnText(e.x + e.w / 2, e.y - 8, tx(this.lang, '闪避!', 'DODGE!'), '#93c5fd', 0.85);
      return;
    }
    // Scarecrow Dummy: never dies, tracks total damage / DPS & Smash knockback %!
    if (e.isDummy) {
      const isCrit = Math.random() < this.stats.crit;
      const dmg = Math.max(1, Math.round(baseDmg * (isCrit ? 1.55 : 1)));
      e.hitFlash = 0.16;
      e.animTime += 0.25;
      this.dummyTotalDmg += dmg;
      this.dummyLastDmg = dmg;
      this.dummyDmgWindow.push({ t: this.time, dmg });
      if (energyGain > 0) this.player.energy = Math.min(this.player.maxEnergy, this.player.energy + energyGain);
      this.comboCount += 1;
      this.comboTimer = 2.8;
      this.audio.sfxHit(isCrit || heavy);
      this.hitstop = heavy ? 0.035 : 0.018;
      if (this.versusConfig?.mode === 'smash') {
        const add = Math.max(6, Math.round(dmg * 1.1));
        e.knockbackPct = (e.knockbackPct ?? 0) + add;
        const mul = 1 + e.knockbackPct / 55;
        e.vx = dir * Math.min(540, 140 * mul * (heavy ? 1.2 : 1.0));
        e.vy = -Math.min(340, 110 * Math.sqrt(mul) * (heavy ? 1.15 : 1.0));
        e.onGround = false;
        this.spawnText(e.x + e.w / 2, e.y - 8, `+${add}%`, '#fb923c', heavy ? 1.22 : 1.02);
      } else {
        e.vx = dir * (heavy ? 36 : 16);
        this.spawnText(e.x + e.w / 2, e.y - 8, isCrit ? `${dmg}!` : `${dmg}`, isCrit ? '#ffd166' : '#fef08a', isCrit ? 1.2 : 1.0);
      }
      this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, '#f59e0b', 6, 75, 'spark');
      return;
    }

    // Sentinel frontal shield block!
    if (e.type === 'sentinel' && e.shielding && dir !== e.facing && !heavy) {
      e.vx = dir * 32;
      this.audio.sfxSwordBlock();
      this.spawnText(e.x + e.w / 2, e.y - 8, tx(this.lang, '格挡!', 'BLOCKED!'), '#7ec8ff', 0.92);
      return;
    }
    const isCrit = Math.random() < this.stats.crit;
    const dmg = Math.max(1, Math.round(baseDmg * (isCrit ? 1.55 : 1)));
    // Smash Mode against non-dummy enemies: escalate knockback % & true diagonal launch!
    if (this.isSmashRules()) {
      const add = Math.max(6, Math.round(dmg * 1.1));
      e.knockbackPct = (e.knockbackPct ?? 0) + add;
      const mul = 1 + e.knockbackPct / 52;
      const launchDir: 1 | -1 = dir;
      e.hitFlash = 0.14;
      e.vx = launchDir * Math.min(580, 175 * mul * (heavy ? 1.25 : 1.0));
      e.vy = -Math.min(310, 108 * Math.sqrt(mul) * (heavy ? 1.12 : 1.0));
      e.y -= 2;
      e.onGround = false;
      e.aiState = 'stunned';
      e.stateTimer = Math.min(0.68, 0.28 + mul * 0.08);
      if (energyGain > 0) this.player.energy = Math.min(this.player.maxEnergy, this.player.energy + energyGain);
      this.comboCount += 1;
      this.comboTimer = 2.8;
      this.audio.sfxHit(isCrit || mul > 1.8);
      this.hitstop = Math.min(0.07, 0.025 + mul * 0.01);
      this.spawnText(e.x + e.w / 2, e.y - 8, `+${add}%`, '#fb923c', heavy ? 1.25 : 1.05);
      this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, '#fb923c', 7, 90, 'spark');
      return;
    }

    e.hp -= dmg;
    e.hitFlash = 0.14;
    e.hasDealtHit = false;
    const golemPoise = e.type === 'frost_golem';
    e.vx = dir * (heavy ? (golemPoise ? 55 : 120) : golemPoise ? 20 : 68);
    if (e.aiState !== 'stunned' || e.stateTimer < 0.45) {
      e.aiState = 'stunned';
      e.stateTimer = heavy ? (golemPoise ? 0.26 : 0.44) : golemPoise ? 0.12 : 0.34;
    }
    if (energyGain > 0) this.player.energy = Math.min(this.player.maxEnergy, this.player.energy + energyGain);
    this.comboCount += 1;
    this.comboTimer = 2.8;
    this.audio.sfxHit(isCrit);
    this.hitstop = heavy ? 0.04 : 0.02;
    this.spawnText(e.x + e.w / 2, e.y - 6, isCrit ? `${dmg}!` : `${dmg}`, isCrit ? '#ffd166' : '#f8fafc', isCrit ? 1.2 : 1);
    this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, isCrit ? '#ffd166' : '#ff8c66', 6, 85, 'spark');

    if (e.hp <= 0) {
      // Fix slime split bug: split ONCE into exactly 2 mini_slimes with unique IDs, deferred outside loop!
      if (e.type === 'slime' && !e.splitDone) {
        e.splitDone = true;
        const m1 = this.createEnemy(
          { type: 'mini_slime', x: e.x - 10, y: e.y - 4, patrolMin: e.patrolMin, patrolMax: e.patrolMax },
          this.nextId++,
          'split'
        );
        const m2 = this.createEnemy(
          { type: 'mini_slime', x: e.x + 12, y: e.y - 4, patrolMin: e.patrolMin, patrolMax: e.patrolMax },
          this.nextId++,
          'split'
        );
        m1.vx = -65;
        m1.vy = -125;
        m2.vx = 65;
        m2.vy = -125;
        this.pendingEnemySpawns.push(m1, m2);
      }

      // Gibs & Blood Splatter!
      const isBigEnemy = e.type === 'frost_golem' || e.type === 'charger';
      const isMarioSmall = e.type === 'goomba' || e.type === 'koopa' || e.type === 'red_koopa' || e.type === 'paratroopa';
      const srcImg = this.resolveEnemyGibSource(e);
      const drawW = isMarioSmall
        ? 16
        : e.type === 'frost_golem'
        ? 42
        : e.type === 'archer'
        ? 38
        : e.type === 'slime'
        ? 32
        : e.type === 'mini_slime'
        ? 20
        : 24;
      const drawH = isMarioSmall
        ? e.shellState === 'shell' || e.shellState === 'slide'
          ? 14
          : 16
        : e.type === 'frost_golem'
        ? 44
        : e.type === 'archer'
        ? 42
        : e.type === 'slime'
        ? 30
        : e.type === 'mini_slime'
        ? 18
        : 24;
      const fallbackColor = e.type === 'slime' || e.type === 'mini_slime' ? '#3b82f6' : '#dc2626';
      this.spawnDeathGore(
        srcImg,
        drawW,
        drawH,
        e.x + e.w / 2,
        e.y + e.h / 2,
        e.y + e.h,
        fallbackColor,
        dir,
        source,
        isBigEnemy
      );

      this.audio.sfxKill();
      this.audio.sfxBloodSplatter();
      e.aiState = 'dead';
      // Remove slimes & gibbed enemies cleanly right away (tiny brief timer only for squished goomba)
      e.deadTimer = e.type === 'goomba' && e.squishedTimer && e.squishedTimer > 0 ? 0.35 : 0.01;
      this.defeatedCount += 1;
      this.score += e.coins * 12;
      this.save.totalDefeated += 1;
      this.spawnCoins(e.x + e.w / 2, e.y + e.h / 2, Math.max(1, Math.min(4, Math.floor(e.coins / 8))), 8);
      const bombDropChance = this.soulTrial ? 0.10 : 0.35;
      if (this.player.hasBombs && Math.random() < bombDropChance) {
        this.loot.push({ id: this.nextId++, x: e.x + e.w / 2, y: e.y, vx: 0, vy: -80, kind: 'bomb', value: 2, life: 16, bobOffset: 0 });
      }
    }
  }

  private resolveEnemyGibSource(e: EnemyEntity): HTMLImageElement | HTMLCanvasElement | null {
    const gore = getGoreAssets();
    if (e.type === 'slime' || e.type === 'mini_slime') return gore.slime[0].ready ? gore.slime[0].img : null;
    if (e.type === 'goomba') {
      if (!gore.goombaWalk[0].ready) return null;
      if (this.currentBiome === 'underground') {
        return gore.getLuminanceInvertedCanvas('goomba_walk_0', gore.goombaWalk[0].img);
      }
      return gore.goombaWalk[0].img;
    }
    if (e.type === 'koopa' || e.type === 'red_koopa' || e.type === 'paratroopa') return gore.koopaWalk[0].ready ? gore.koopaWalk[0].img : null;
    if (e.type === 'archer') return gore.ghostBowerBase.ready ? gore.ghostBowerBase.img : null;
    if (e.type === 'octorok' || e.type === 'wizzrobe' || e.type === 'piranha') return bakeProceduralGibCanvas(e.type);
    const entry = getEnemySprites().enemies[e.type];
    return entry && entry.ready ? entry.img : null;
  }

  private findFloorBelow(x: number, y: number): number {
    let bestY = y;
    let found = false;
    for (const s of this.getSolidRects(false, true)) {
      if (x >= s.x - 10 && x <= s.x + s.w + 10 && s.y >= y - 16) {
        if (!found || s.y < bestY) {
          bestY = s.y;
          found = true;
        }
      }
    }
    return found ? bestY : y;
  }

  private spawnDeathGore(
    source: HTMLImageElement | HTMLCanvasElement | null,
    drawW: number,
    drawH: number,
    cx: number,
    cy: number,
    feetY: number,
    fallbackColor: string,
    dir: 1 | -1,
    killSource: KillSource,
    isBig: boolean
  ): void {
    // 1. Slice enemy sprite into 2–4 chunks (gibs)
    const chunks = sliceSpriteIntoGibs(source, drawW, drawH, cx, cy, fallbackColor, this.currentRoomId, isBig, dir);
    this.gibs.push(...chunks);
    // Cap gibs for steady 60fps
    if (this.gibs.length > 90) this.gibs.splice(0, this.gibs.length - 90);

    // 2. Floor blood stain on DOWN-SLASH kill -> blood_floor_big!
    if (killSource === 'downSlash') {
      const fy = this.findFloorBelow(cx, feetY);
      this.bloodStains.push({
        kind: 'floor',
        big: true,
        variant: 0,
        x: cx,
        y: fy,
        w: isBig ? 84 : 64,
        h: isBig ? 84 : 64,
        age: 0,
        maxAge: 75,
        flipX: Math.random() < 0.5,
        roomId: this.currentRoomId,
      });
    }

    // 3. Wall blood stain on SKILL kill -> blood_wall_big; otherwise random chance for blood_wall_1..3
    if (killSource === 'skill') {
      this.bloodStains.push({
        kind: 'wall',
        big: true,
        variant: 0,
        x: cx + (Math.random() - 0.5) * 10,
        y: cy,
        w: isBig ? 88 : 68,
        h: isBig ? 88 : 68,
        age: 0,
        maxAge: 85,
        flipX: Math.random() < 0.5,
        roomId: this.currentRoomId,
      });
    } else if (Math.random() < (isBig ? 0.85 : 0.48)) {
      this.bloodStains.push({
        kind: 'wall',
        big: false,
        variant: Math.floor(Math.random() * 3) as 0 | 1 | 2,
        x: cx + (Math.random() - 0.5) * 14,
        y: cy - 4 + (Math.random() - 0.5) * 10,
        w: isBig ? 64 : 46 + Math.floor(Math.random() * 14),
        h: isBig ? 64 : 46 + Math.floor(Math.random() * 14),
        age: 0,
        maxAge: 80,
        flipX: Math.random() < 0.5,
        roomId: this.currentRoomId,
      });
    }

    // 4. Spawn falling blood drops (high chance of blood_drop_big for bosses & large enemies!)
    const dropCount = isBig ? 5 + Math.floor(Math.random() * 4) : 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < dropCount; i++) {
      if (!isBig && Math.random() > 0.72) continue;
      const useBig = isBig ? Math.random() < 0.72 : Math.random() < 0.1;
      const kind: BloodDrop['kind'] = useBig ? 'big' : Math.random() < 0.5 ? 'small' : 'normal';
      this.bloodDrops.push({
        kind,
        x: cx + (Math.random() - 0.5) * 16,
        y: cy + (Math.random() - 0.5) * 12,
        vx: dir * (18 + Math.random() * 55) + (Math.random() - 0.5) * 65,
        vy: -(55 + Math.random() * 100),
        size: kind === 'big' ? 30 : kind === 'normal' ? 20 : 14,
        roomId: this.currentRoomId,
        life: 6,
      });
    }
    if (this.bloodStains.length > 110) this.bloodStains.splice(0, this.bloodStains.length - 110);
  }

  private updateGore(dt: number): void {
    const solids = this.getSolidRects(false, true);

    // Age blood stains (gradually darken over time!)
    for (let i = this.bloodStains.length - 1; i >= 0; i--) {
      const st = this.bloodStains[i];
      st.age += dt;
      if (st.age >= st.maxAge) this.bloodStains.splice(i, 1);
    }

    // Update falling blood drops -> spawn blood_floor* when hitting floor
    for (let i = this.bloodDrops.length - 1; i >= 0; i--) {
      const d = this.bloodDrops[i];
      d.life -= dt;
      d.vy += GRAVITY * 0.9 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      let hitFloor = false;
      for (const s of solids) {
        if (d.x >= s.x && d.x <= s.x + s.w && d.y >= s.y && d.y <= s.y + 14 && d.vy > 0) {
          this.bloodStains.push({
            kind: 'floor',
            big: d.kind === 'big' && Math.random() < 0.45,
            variant: Math.floor(Math.random() * 3) as 0 | 1 | 2,
            x: d.x,
            y: s.y,
            w: d.kind === 'big' ? 64 : 44 + Math.floor(Math.random() * 16),
            h: 64,
            age: 0,
            maxAge: 75,
            flipX: Math.random() < 0.5,
            roomId: d.roomId,
          });
          hitFloor = true;
          break;
        }
      }
      if (hitFloor || d.life <= 0 || d.y > 420) {
        this.bloodDrops.splice(i, 1);
      }
    }

    // Update gib chunks with realistic toppling physics & player-push (never blocks player movement!)
    const movers: PlayerState[] = this.player2 ? [this.player, this.player2] : [this.player];
    for (let i = this.gibs.length - 1; i >= 0; i--) {
      const g = this.gibs[i];
      g.life -= dt;
      if (g.life <= 0) {
        this.gibs.splice(i, 1);
        continue;
      }

      // Compute natural flat resting angle so tall/narrow corpses always topple flat onto their side!
      if (g.restAngle === undefined) {
        const isTall = g.h > g.w * 1.05;
        g.restAngle = isTall ? (Math.sin(g.rot) >= 0 ? Math.PI / 2 : -Math.PI / 2) : 0;
        g.halfThick = isTall ? g.w * 0.4 : g.h * 0.36;
      }
      const restAngle = g.restAngle;
      const halfThick = g.halfThick ?? Math.min(g.w, g.h) * 0.36;

      // Player & P2 passing by gently kick/nudge landed corpses without ever being blocked
      if (g.landed) {
        for (const mv of movers) {
          if (mv.action === 'dead' || Math.abs(mv.vx) < 18) continue;
          const mcx = mv.x + mv.w / 2;
          const mfoot = mv.y + mv.h;
          if (Math.abs(mcx - g.x) < mv.w * 0.5 + g.w * 0.35 && Math.abs(mfoot - (g.y + halfThick)) < 14) {
            g.landed = false;
            g.vx = mv.vx * (0.62 + Math.random() * 0.25);
            g.vy = -Math.min(78, Math.abs(mv.vx) * 0.32 + 24);
            g.vrot = Math.sign(mv.vx) * (3.2 + Math.random() * 2.5);
            break;
          }
        }
      }

      if (g.landed) {
        // Settle cleanly toward flat rest angle
        const diff = Math.atan2(Math.sin(restAngle - g.rot), Math.cos(restAngle - g.rot));
        g.rot += diff * Math.min(1, dt * 10);
        continue;
      }

      g.vy += GRAVITY * 0.95 * dt;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.rot += g.vrot * dt;

      // Effective vertical radius accounts for current tilt angle
      const cosR = Math.abs(Math.cos(g.rot));
      const sinR = Math.abs(Math.sin(g.rot));
      const effHalfH = (g.w * sinR + g.h * cosR) * 0.36;

      for (const s of solids) {
        if (g.x >= s.x && g.x <= s.x + s.w && g.y + effHalfH >= s.y && g.y - effHalfH <= s.y + 14 && g.vy > 0) {
          g.y = s.y - effHalfH;
          if (!g.bloodDropped && Math.random() < (g.isBig ? 0.8 : 0.45)) {
            g.bloodDropped = true;
            this.bloodStains.push({
              kind: 'floor',
              big: false,
              variant: Math.floor(Math.random() * 3) as 0 | 1 | 2,
              x: g.x,
              y: s.y,
              w: g.isBig ? 64 : 48,
              h: 64,
              age: 0,
              maxAge: 75,
              flipX: Math.random() < 0.5,
              roomId: g.roomId,
            });
          }
          if (!g.bounced) {
            g.bounced = true;
            g.vy = -g.vy * 0.32;
            g.vx *= 0.58;
            // Torque toward nearest flat side on impact
            const diff = Math.atan2(Math.sin(restAngle - g.rot), Math.cos(restAngle - g.rot));
            g.vrot = g.vrot * 0.35 + diff * 6;
          } else {
            g.vy = 0;
            g.vx *= 0.72;
            const diff = Math.atan2(Math.sin(restAngle - g.rot), Math.cos(restAngle - g.rot));
            g.rot += diff * Math.min(1, dt * 14);
            g.vrot = 0;
            if (Math.abs(g.vx) < 8) {
              g.vx = 0;
              g.landed = true;
            }
          }
          break;
        }
      }
    }
    if (this.bloodStains.length > 110) this.bloodStains.splice(0, this.bloodStains.length - 110);
  }

  private damageBoss(baseDmg: number, heavy: boolean, energyGain = 0, source: KillSource = 'melee'): void {
    const b = this.boss;
    if (!b || b.dead) return;
    if (this.bossInvulnTimer > 0) {
      this.spawnBurst(b.x + b.w / 2, b.y + b.h / 2, '#93c5fd', 5, 65, 'spark');
      this.spawnText(b.x + b.w / 2, b.y - 10, tx(this.lang, '闪避!', 'DODGE!'), '#93c5fd', 0.9);
      return;
    }
    // Eyegolem Stone Armor check!
    let armorMul = 1.0;
    if (b.id === 'eyegolem') {
      if (b.pattern === 'stunnedOpen') {
        armorMul = 1.9;
      } else if (b.eyeExposed && heavy) {
        this.stunEyegolemBoss(b);
        armorMul = 1.3;
      } else {
        armorMul = 0.22;
        this.audio.sfxSwordBlock();
        this.spawnText(b.x + b.w / 2, b.y - 8, tx(this.lang, '石甲!', 'ARMORED!'), '#93c5fd', 0.85);
      }
    }
    const isCrit = Math.random() < this.stats.crit;
    const dmg = Math.max(1, Math.round(baseDmg * armorMul * (isCrit ? 1.45 : 1)));
    // Smash Ring-Out mode: Bosses are heavyweights that build knockback % and slide/launch cleanly without tunneling!
    if (this.isSmashRules()) {
      const add = Math.max(4, Math.round(dmg * (b.id === 'eyegolem' ? 0.50 : 0.60)));
      b.knockbackPct = (b.knockbackPct ?? 0) + add;
      const mul = 1 + b.knockbackPct / 118;
      const dir: 1 | -1 = b.x + b.w / 2 >= this.player.x + this.player.w / 2 ? 1 : -1;
      b.vx = dir * Math.min(460, 118 * mul * (heavy ? 1.24 : 1.0));
      b.vy = -Math.min(240, 78 * Math.sqrt(mul) * (heavy ? 1.14 : 1.0));
      b.onGround = false;
      b.stunTimer = Math.min(0.46, 0.20 + mul * 0.05);
      b.hitFlash = 0.14;
      if (energyGain > 0) this.player.energy = Math.min(this.player.maxEnergy, this.player.energy + energyGain);
      this.comboCount += 1;
      this.comboTimer = 2.8;
      this.hitstop = Math.min(0.075, 0.025 + mul * 0.01);
      this.shakeMag = Math.max(this.shakeMag, Math.min(10, 4 + mul * 1.6));
      this.audio.sfxHit(isCrit || heavy || mul > 1.8);
      this.spawnText(b.x + b.w / 2, b.y - 10, `+${add}%`, '#fb923c', heavy ? 1.3 : 1.1);
      this.spawnBurst(b.x + b.w / 2, b.y + b.h / 2, '#fb923c', 9, 95, 'spark');
      return;
    }

    b.hp -= dmg;
    b.hitFlash = 0.1;
    if (energyGain > 0) this.player.energy = Math.min(this.player.maxEnergy, this.player.energy + energyGain);
    this.comboCount += 1;
    this.comboTimer = 2.8;
    this.audio.sfxHit(isCrit || armorMul > 1.2);
    this.spawnText(b.x + b.w / 2, b.y - 10, `${dmg}`, armorMul > 1.2 ? '#fef08a' : '#f8fafc', armorMul > 1.2 ? 1.25 : 1.0);

    // Phase transitions
    const hpRatio = b.hp / b.maxHp;
    const bossNm = localizeBossName(this.lang, b.id, b.name);
    if (b.maxPhases >= 3 && b.phase === 1 && hpRatio <= 0.66) {
      b.phase = 2;
      b.pattern = 'phaseTransition';
      b.patternTimer = 1.1;
      this.audio.sfxBossRoar();
      this.showNotice(tx(this.lang, `${bossNm} · 阶段 2`, `${bossNm} · PHASE 2`), '#66e3ff');
    } else if (b.maxPhases >= 3 && b.phase === 2 && hpRatio <= 0.33) {
      b.phase = 3;
      b.pattern = 'phaseTransition';
      b.patternTimer = 1.1;
      this.audio.sfxBossRoar();
      this.showNotice(tx(this.lang, `${bossNm} · 阶段 3`, `${bossNm} · PHASE 3`), '#ff6b4a');
    } else if (b.maxPhases === 2 && b.phase === 1 && hpRatio <= 0.5) {
      b.phase = 2;
      this.audio.sfxBossRoar();
      this.showNotice(tx(this.lang, `${bossNm} · 狂暴`, `${bossNm} · ENRAGED`), '#ffaa44');
    }

    if (b.hp <= 0) {
      b.hp = 0;
      b.dead = true;
      b.deathTimer = 1.4;
      this.score += 1500;
      this.audio.sfxBossRoar();
      this.audio.sfxKill();
      this.audio.sfxBloodSplatter();
      this.shakeMag = 11;
      this.spawnBurst(b.x + b.w / 2, b.y + b.h / 2, '#ffd166', 28, 150, 'spark');
      const gore = getGoreAssets();
      const bossImg = b.id === 'bowser' ? (gore.bowsette.ready ? gore.bowsette.img : null) : getEnemySprites().bosses[b.id]?.img ?? null;
      this.spawnDeathGore(
        bossImg,
        b.w + 14,
        b.h + 14,
        b.x + b.w / 2,
        b.y + b.h / 2,
        b.y + b.h,
        '#dc2626',
        this.player.facing,
        source,
        true
      );
    }
  }

  private damagePlayer(rawDmg: number, knockDir: 1 | -1, heavy = false): void {
    const p = this.player;
    if (p.invulnTimer > 0 || p.starTimer > 0 || p.action === 'dead') return;
    if (this.versusConfig && this.versusPhase !== 'fight') return;

    // Super/Fire shrink protection across ALL stages (skip in Versus for fair duels)!
    if (!this.versusConfig && (p.marioPower === 'super' || p.marioPower === 'fire')) {
      p.marioPower = 'normal';
      this.save.marioPower = 'normal';
      saveSlot(this.save);
      this.onSaveChange(this.save);
      p.invulnTimer = 1.5;
      p.hurtFlash = 0.2;
      this.audio.sfxHurt();
      this.showNotice(tx(this.lang, '受到撞击，恢复常规形态！', 'Hit! Reverted to normal form!'), '#fbbf24');
      return;
    }

    // Scale enemy/boss damage sharply in Soul Trial & Versus Hard/Normal (do NOT double-scale PvP fighters).
    const isPvpFighterMode =
      this.versusConfig?.mode === 'online' ||
      this.versusConfig?.mode === 'local_2p' ||
      this.versusConfig?.mode === 'cpu_fighter' ||
      (this.versusConfig?.mode === 'smash' && (!this.versusConfig.smashKind || this.versusConfig.smashKind === 'cpu_fighter')) ||
      (this.versusConfig?.mode === 'cpu_vs_cpu' &&
        (this.versusConfig.watchSubMode === 'duel' || this.versusConfig.watchSubMode === 'smash'));
    const hpDmgMul = isPvpFighterMode ? 1.0 : this.getEnemyDamageMul(false);
    const smashDmgMul = isPvpFighterMode ? 1.0 : this.getEnemyDamageMul(true);

    // Smash Mode: convert damage into escalating knockback % instead of HP loss!
    const isSmashMode =
      this.versusConfig?.mode === 'smash' ||
      (this.versusConfig?.mode === 'cpu_vs_cpu' && this.versusConfig?.watchSubMode === 'smash') ||
      (this.versusConfig?.mode === 'online' && this.versusConfig?.onlineSubMode === 'smash');
    if (isSmashMode) {
      const add = Math.max(6, Math.round(rawDmg * smashDmgMul * 1.15));
      p.knockbackPct = (p.knockbackPct ?? 0) + add;
      const mul = 1 + (p.knockbackPct ?? 0) / 55;
      p.invulnTimer = 0.24;
      p.hurtFlash = 0.16;
      p.action = 'hurt';
      p.actionTimer = Math.min(0.45, 0.16 + mul * 0.06);
      p.vx = knockDir * Math.min(540, 145 * mul * (heavy ? 1.2 : 1.0));
      p.vy = -Math.min(340, 115 * Math.sqrt(mul) * (heavy ? 1.15 : 1.0));
      this.shakeMag = Math.max(this.shakeMag, Math.min(11, 4 + mul * 2));
      this.hitstop = Math.min(0.08, 0.025 + mul * 0.01);
      this.audio.sfxHit(heavy || mul > 1.8);
      this.spawnText(p.x + p.w / 2, p.y - 6, `+${add}%`, '#fb923c', heavy ? 1.25 : 1.15);
      return;
    }

    const scaledRaw = Math.round(rawDmg * hpDmgMul);
    const dmg = this.versusConfig
      ? Math.max(6, scaledRaw)
      : Math.max(4, scaledRaw - Math.round(this.stats.def * 0.45));
    p.hp -= dmg;
    p.invulnTimer = this.versusConfig ? 0.45 : 0.9;
    p.hurtFlash = 0.16;
    p.action = 'hurt';
    p.actionTimer = 0.18;
    p.vx = knockDir * (this.versusConfig ? 135 : 110);
    p.vy = -125;
    this.shakeMag = Math.max(this.shakeMag, 6);
    this.audio.sfxHurt();
    this.spawnText(p.x + p.w / 2, p.y - 6, `-${dmg}`, '#f87171', 1.1);

    if (p.hp <= 0) {
      p.hp = 0;
      p.action = 'dead';
      if (this.versusConfig) {
        this.triggerVersusKO('p2');
      } else {
        const pBank = getPlayerSprites();
        const deathSprite = pBank.stand.ready ? pBank.stand.img : null;
        this.spawnDeathGore(
          deathSprite,
          36,
          36,
          p.x + p.w / 2,
          p.y + p.h / 2,
          p.y + p.h,
          '#dc2626',
          knockDir,
          'melee',
          true
        );
        this.audio.sfxBloodSplatter();
        this.audio.playPlayerDeath(this.stage.genre === 'mario');
        this.shakeMag = Math.max(this.shakeMag, 10);
        this.playerDeathTimer = 2.6;
        this.emitHud();
      }
    }
  }

  // =========================================================================
  // =========================================================================
  // ENEMY AI (SOULS, DUNGEON, MARIO + REACTIVE VERSUS/SOUL TRIAL AI!)
  // =========================================================================

  private getActiveEnemyAiDifficulty(): VersusDifficulty | null {
    if (this.soulTrial) return 'inferno';
    if (
      this.versusConfig &&
      this.versusConfig.mode !== 'online' &&
      this.versusConfig.mode !== 'local_2p'
    ) {
      return this.versusConfig.difficulty;
    }
    return null;
  }

  private getEnemyDamageMul(forSmash: boolean): number {
    if (this.soulTrial) return forSmash ? 1.32 : 1.95;
    const diff = this.getActiveEnemyAiDifficulty();
    if (diff === 'inferno') return forSmash ? 1.32 : 1.72;
    if (diff === 'hard') return forSmash ? 1.14 : 1.28;
    return 1.0;
  }

  private isSafeGroundAhead(x: number, w: number, footY: number, dir: 1 | -1, lookDist = 10): boolean {
    const leadX = dir === 1 ? x + w + lookDist : x - lookDist;
    return this.hasGroundAhead(leadX, footY + 4);
  }

  /** Smart sword-fighter-like reactive AI shared by enemies in Versus & Soul Trial */
  private tryReactiveEnemyAI(
    e: EnemyEntity,
    dx: number,
    dy: number,
    dist: number,
    dt: number,
    diff: VersusDifficulty,
    canDeflect: boolean,
    isAerial: boolean
  ): boolean {
    if (e.isDummy || e.hidden || e.aiState === 'dead' || e.aiState === 'stunned') return false;

    const p = this.player;
    const absDx = Math.abs(dx);
    const dirToP: 1 | -1 = dx >= 0 ? 1 : -1;
    const dodgeChance = diff === 'inferno' ? 0.86 : diff === 'hard' ? 0.56 : 0.16;
    const deflectChance = diff === 'inferno' ? 0.80 : diff === 'hard' ? 0.48 : 0.12;
    const cdReset = diff === 'inferno' ? 0.34 : diff === 'hard' ? 0.62 : 1.32;
    const dashSpd = diff === 'inferno' ? 258 : diff === 'hard' ? 215 : 162;
    const smashRules = this.isSmashRules();

    // 0. Urgent Smash offstage recovery: jump + dash back toward stage center before dying!
    if (smashRules && !isAerial && (e.x < 112 || e.x + e.w > 428 || (!e.onGround && e.y > 192))) {
      const toCenter: 1 | -1 = e.x + e.w / 2 < 270 ? 1 : -1;
      e.facing = toCenter;
      e.vx = toCenter * Math.max(165, dashSpd * 0.78);
      if (e.vy > -40 && (e.y + e.h > 194 || e.onGround)) {
        e.vy = -275;
        this.audio.sfxDash();
        this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, '#93c5fd', 5, 55, 'spark');
      }
      return true;
    }

    const prevCd = this.enemyAiCd.get(e.id) ?? 0;
    const cd = Math.max(0, prevCd - dt);
    this.enemyAiCd.set(e.id, cd);
    if (cd > 0) return false;

    const invulnDur = diff === 'inferno' ? 0.20 : diff === 'hard' ? 0.14 : 0.08;
    const pickSafeDash = (wishDir: 1 | -1, speed: number, hopVy: number): boolean => {
      if (isAerial || !e.onGround) {
        e.vx = wishDir * speed;
        e.vy = hopVy * 0.5;
        return true;
      }
      if (this.isSafeGroundAhead(e.x, e.w, e.y + e.h, wishDir, 18)) {
        e.vx = wishDir * speed;
        e.vy = hopVy;
        return true;
      }
      const altDir = (-wishDir) as 1 | -1;
      if (this.isSafeGroundAhead(e.x, e.w, e.y + e.h, altDir, 18)) {
        e.vx = altDir * speed * 0.9;
        e.vy = Math.min(hopVy, -175);
        return true;
      }
      // Edge cornered: vertical hop dodge in place so we never dash off a cliff!
      e.vx = 0;
      e.vy = -215;
      return true;
    };

    // 1. Incoming player projectile reaction: PARRY back or i-frame dash-dodge!
    for (const pr of this.projectiles) {
      if (!pr.fromPlayer && pr.owner !== 'p1') continue;
      if (Math.abs(pr.y - (e.y + e.h / 2)) > 30) continue;
      const incoming = (pr.vx > 0 && pr.x < e.x + e.w / 2) || (pr.vx < 0 && pr.x > e.x + e.w / 2);
      const pd = Math.abs(pr.x - (e.x + e.w / 2));
      if (!incoming || pd > 74) continue;
      e.facing = pr.x < e.x + e.w / 2 ? -1 : 1;
      if (canDeflect && Math.random() < deflectChance) {
        pr.vx = -pr.vx * 1.18;
        pr.vy = (p.y + p.h / 2 - pr.y) * 1.5;
        pr.fromPlayer = false;
        pr.owner = 'enemy';
        pr.damage = Math.max(14, Math.round(e.atk * 1.0));
        pr.hitIds.clear();
        pr.life = Math.max(1.4, pr.life);
        this.audio.sfxSwordBlock();
        this.spawnBurst(pr.x, pr.y, '#fef08a', 9, 90, 'spark');
        this.spawnText(pr.x, pr.y - 8, tx(this.lang, '弹反!', 'PARRY!'), '#fef08a', 0.95);
        this.enemyAiCd.set(e.id, cdReset);
        return true;
      }
      if (Math.random() < dodgeChance) {
        pickSafeDash(dirToP, dashSpd * 0.85, -205);
        this.enemyInvuln.set(e.id, invulnDur);
        this.audio.sfxDash();
        this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, '#93c5fd', 7, 70, 'spark');
        this.enemyAiCd.set(e.id, cdReset);
        return true;
      }
      break;
    }

    // 2. Input-read player melee / skill swing: i-frame dash-through crossup or safe backstep evade!
    const pAttacking =
      p.action === 'attack1' ||
      p.action === 'attack2' ||
      p.action === 'attack3' ||
      p.action === 'downSlash' ||
      p.action === 'skillSpin' ||
      p.action === 'skillWave';
    if (pAttacking && dist < 84 && Math.abs(dy) < 48 && Math.random() < dodgeChance) {
      if (e.type === 'sentinel' && Math.random() < 0.35) {
        e.shielding = true;
        e.facing = dirToP;
        e.vx = this.isSafeGroundAhead(e.x, e.w, e.y + e.h, (-dirToP) as 1 | -1, 10) ? -dirToP * 44 : 0;
      } else if (absDx < 48) {
        // Cross-up dash straight through behind the player with i-frames!
        e.facing = dirToP;
        pickSafeDash(dirToP, dashSpd, isAerial ? -90 : -110);
        this.enemyInvuln.set(e.id, invulnDur);
      } else {
        pickSafeDash((-dirToP) as 1 | -1, dashSpd * 0.92, isAerial ? -95 : -175);
        this.enemyInvuln.set(e.id, invulnDur);
      }
      this.audio.sfxDash();
      this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, '#fca5a5', 7, 70, 'spark');
      this.enemyAiCd.set(e.id, cdReset * 0.85);
      return true;
    }

    // 3. Aggressive whiff-punish & gap-close lunge on player recovery or mid-range opening!
    const pRecovering = p.action === 'attack3' || p.action === 'skillWave' || p.action === 'hurt';
    if (
      (pRecovering || (diff === 'inferno' && absDx > 64 && absDx < 145)) &&
      dist < 145 &&
      !isAerial &&
      e.type !== 'archer' &&
      e.type !== 'octorok'
    ) {
      e.facing = dirToP;
      if (e.onGround && this.isSafeGroundAhead(e.x, e.w, e.y + e.h, dirToP, 16)) {
        e.vx = dirToP * dashSpd * (pRecovering ? 0.9 : 0.72);
        if (dy < -24) e.vy = -215;
        this.audio.sfxDash();
        this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, '#fde68a', 5, 55, 'spark');
      }
      if (e.aiState === 'recover' || e.aiState === 'patrol') {
        e.aiState = 'chase';
        e.stateTimer = Math.min(e.stateTimer, 0.05);
      }
      this.enemyAiCd.set(e.id, cdReset * (pRecovering ? 0.95 : 1.35));
      return true;
    }

    return false;
  }

  private updateEnemies(dt: number): void {
    const p = this.player;
    const activeAiDiff = this.getActiveEnemyAiDifficulty();
    const aiSpdMul = activeAiDiff === 'inferno' ? 1.62 : activeAiDiff === 'hard' ? 1.30 : 1.0;
    const aiCdMul = activeAiDiff === 'inferno' ? 0.38 : activeAiDiff === 'hard' ? 0.66 : 1.0;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.animTime += dt;
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.stunTimer && e.stunTimer > 0) e.stunTimer = Math.max(0, e.stunTimer - dt);
      const prevInv = this.enemyInvuln.get(e.id) ?? 0;
      if (prevInv > 0) {
        const nextInv = prevInv - dt;
        if (nextInv <= 0) this.enemyInvuln.delete(e.id);
        else this.enemyInvuln.set(e.id, nextInv);
      }

      if (e.aiState === 'dead') {
        e.deadTimer -= dt;
        // CRITICAL FIX: actually remove dead enemies so slimes/corpses never linger!
        if (e.deadTimer <= 0) {
          this.enemies.splice(i, 1);
        }
        continue;
      }

      // Lazy activation: freeze off-screen enemies until they enter the viewport once!
      if (!e.activated && !this.versusConfig) {
        const inView = e.x + e.w >= this.camX - 16 && e.x <= this.camX + this.viewW + 16;
        if (!inView) continue;
        e.activated = true;
      }

      // Squished Goomba
      if (e.squishedTimer && e.squishedTimer > 0) {
        e.squishedTimer -= dt;
        if (e.squishedTimer <= 0) {
          e.aiState = 'dead';
          e.deadTimer = 0.1;
        }
        continue;
      }

      // Scarecrow Training Dummy (draggable with mouse; respawns at origin in Smash if knocked out!)
      if (e.isDummy) {
        if (e.id === this.draggingDummyId) {
          e.vx = 0;
          e.vy = 0;
          continue;
        }
        this.applySolidPhysics(e, dt);
        e.vx *= e.onGround ? 0.8 : (this.isSmashRules() ? 0.985 : 0.95);
        if (this.isSmashRules() && (e.x < -40 || e.x > this.worldWidth + 40 || e.y > this.worldHeight + 48 || e.y < -90)) {
          e.x = e.originX ?? 330;
          e.y = e.originY ?? 169;
          e.vx = 0;
          e.vy = 0;
          e.knockbackPct = 0;
          this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, '#fef08a', 14, 95, 'spark');
          this.spawnText(e.x + e.w / 2, e.y - 10, tx(this.lang, '重生!', 'RESPAWN!'), '#fef08a', 1.0);
        }
        continue;
      }

      const smashRules = this.isSmashRules();
      // Smash Ring-Out: check 4-sided blast zone for ALL enemies reliably (never splice early!)
      if (smashRules && (e.x < -40 || e.x > this.worldWidth + 40 || e.y > this.worldHeight + 48 || e.y < -90)) {
        e.aiState = 'dead';
        e.deadTimer = 0;
        continue;
      }

      // Smash Ring-Out: preserve full diagonal/horizontal knockback while keeping solid platform collision!
      if (smashRules && e.aiState === 'stunned' && e.stateTimer > 0) {
        e.stateTimer -= dt;
        const isFlyType = e.type === 'wisp' || e.type === 'magma_imp' || e.type === 'wizzrobe' || (e.type === 'paratroopa' && e.winged);
        if (isFlyType) {
          e.vy = Math.min(540, e.vy + GRAVITY * dt);
          e.vx *= 0.992;
          e.x += e.vx * dt;
          e.y += e.vy * dt;
        } else {
          e.vx *= e.onGround ? 0.89 : 0.992;
          this.applySolidPhysics(e, dt);
        }
        if (e.x < -40 || e.x > this.worldWidth + 40 || e.y > this.worldHeight + 48 || e.y < -90) {
          e.aiState = 'dead';
          e.deadTimer = 0;
          continue;
        }
        if (e.stateTimer <= 0) {
          e.aiState = 'chase';
          e.stateTimer = 0.18;
        }
        continue;
      }

      // Piranha Plant (rises & ducks inside pipe unless player is standing right on/near the pipe!)
      if (e.type === 'piranha') {
        const distPipeX = Math.abs(p.x + p.w / 2 - (e.x + e.w / 2));
        const nearPipe = distPipeX < 28 && Math.abs(p.y + p.h - e.baseY) < 42;
        e.piranhaPhase = (e.piranhaPhase ?? 0) + dt * 1.65;
        const cycle = Math.sin(e.piranhaPhase);
        const targetOffset = nearPipe && cycle < 0 ? 22 : cycle > 0.2 ? 0 : cycle < -0.2 ? 22 : (1 - (cycle + 0.2) / 0.4) * 22;
        e.y += (e.baseY + targetOffset - e.y) * Math.min(1, dt * 6);
        e.hidden = e.y > e.baseY + 18;
        if (!e.hidden && Math.abs(p.x + p.w / 2 - (e.x + e.w / 2)) < 14 && Math.abs(p.y + p.h / 2 - (e.y + e.h / 2)) < 18) {
          if (p.starTimer > 0) this.damageEnemy(e, 999, p.facing, true, 0);
          else this.damagePlayer(e.atk, p.x < e.x ? -1 : 1);
        }
        continue;
      }

      // Mario Goomba, Green Koopa, Red Koopa & Red Paratroopa logic!
      if (e.type === 'goomba' || e.type === 'koopa' || e.type === 'red_koopa' || e.type === 'paratroopa') {
        const isKoopa = e.type !== 'goomba';
        if (e.type === 'paratroopa' && e.winged) {
          e.y = e.baseY + Math.sin(e.animTime * 2.4) * 32;
          e.x += e.facing * 18 * dt;
          if (e.x <= e.patrolMin) e.facing = 1;
          if (e.x + e.w >= e.patrolMax) e.facing = -1;
        } else {
          const isMarioReactive = Boolean(activeAiDiff) && !(isKoopa && (e.shellState === 'shell' || e.shellState === 'slide'));
          if (isMarioReactive && activeAiDiff) {
            const mdx = p.x + p.w / 2 - (e.x + e.w / 2);
            const mdy = p.y + p.h / 2 - (e.y + e.h / 2);
            const mdist = Math.hypot(mdx, mdy);
            const reacted = this.tryReactiveEnemyAI(e, mdx, mdy, mdist, dt, activeAiDiff, false, false);
            if (!reacted) {
              const chaseSpd = 46 * aiSpdMul;
              if (Math.abs(mdx) > 10) e.facing = mdx >= 0 ? 1 : -1;
              e.vx = e.facing * chaseSpd;
              if (mdy < -28 && Math.abs(mdx) < 95 && e.onGround && Math.random() < (activeAiDiff === 'inferno' ? 0.08 : 0.03)) {
                e.vy = -215;
              }
            }
          } else {
            const speed = isKoopa && e.shellState === 'slide' ? 215 : isKoopa && e.shellState === 'shell' ? 0 : 44;
            e.vx = e.facing * speed;
          }

          // Prevent walking off cliffs: Koopas always turn at ledges; AI-driven Goombas/Koopas in Soul Trial & Versus avoid falling too!
          if ((isKoopa && e.shellState === 'walk' || isMarioReactive) && e.onGround && e.vx !== 0) {
            const moveDir: 1 | -1 = e.vx > 0 ? 1 : -1;
            if (!this.isSafeGroundAhead(e.x, e.w, e.y + e.h, moveDir, 8)) {
              if (isMarioReactive) {
                e.vx = 0;
              } else {
                e.facing = (-moveDir) as 1 | -1;
                e.vx = e.facing * 44;
              }
            }
          }

          const speed = isKoopa && e.shellState === 'slide' ? 215 : isKoopa && e.shellState === 'shell' ? 0 : (isMarioReactive ? 46 * aiSpdMul : 44);
          const prevVx = e.vx;
          this.applySolidPhysics(e, dt);
          if (prevVx !== 0 && e.vx === 0) {
            e.facing = (-e.facing) as 1 | -1;
            if (isKoopa && e.shellState === 'slide') {
              this.audio.sfxBump();
            }
          }

          // Reverse direction when colliding with another Goomba / Koopa / idle shell!
          if (!(isKoopa && e.shellState === 'slide') && speed > 0) {
            for (const other of this.enemies) {
              if (other.id === e.id || other.aiState === 'dead' || (other.squishedTimer ?? 0) > 0) continue;
              const isOtherMario =
                other.type === 'goomba' ||
                other.type === 'koopa' ||
                other.type === 'red_koopa' ||
                other.type === 'paratroopa';
              if (!isOtherMario || (other.type === 'paratroopa' && other.winged) || other.shellState === 'slide') continue;
              if (
                e.x + e.w > other.x &&
                e.x < other.x + other.w &&
                e.y + e.h > other.y + 2 &&
                e.y < other.y + other.h - 2
              ) {
                const overlapRight = e.x + e.w / 2 < other.x + other.w / 2;
                e.facing = overlapRight ? -1 : 1;
                other.facing = overlapRight ? 1 : -1;
                e.x += e.facing * 2;
                other.x += other.facing * 2;
                break;
              }
            }
          }

          // Mark dead when falling off cliffs (never splice silently in Smash mode!)
          if (e.y > this.worldHeight + 48) {
            if (smashRules) {
              e.aiState = 'dead';
              e.deadTimer = 0;
            } else {
              this.enemies.splice(i, 1);
            }
            continue;
          }
        }

        // Sliding shell bowls through other enemies!
        if (isKoopa && e.shellState === 'slide') {
          for (const other of this.enemies) {
            if (other.id !== e.id && other.aiState !== 'dead' && Math.hypot(other.x - e.x, other.y - e.y) < 18) {
              this.damageEnemy(other, 999, e.facing, true, 0);
            }
          }
        }

        // Player contact: Stomp / De-wing / Star KO / Kick shell / Hurt!
        if (Math.abs(p.x + p.w / 2 - (e.x + e.w / 2)) < (p.w + e.w) * 0.48 && Math.abs(p.y + p.h / 2 - (e.y + e.h / 2)) < (p.h + e.h) * 0.48) {
          if (p.starTimer > 0) {
            this.damageEnemy(e, 999, p.facing, true, 0);
            continue;
          }
          const isStomp = p.vy > 10 && p.y + p.h < e.y + e.h * 0.65;
          if (isStomp) {
            p.vy = -215;
            this.audio.sfxStomp();
            this.score += 100;
            this.spawnText(e.x + e.w / 2, e.y - 6, '+100', '#fef08a', 0.95);
            if (e.type === 'goomba') {
              e.squishedTimer = 0.45;
              this.defeatedCount += 1;
              // Stomping a Goomba also splatters ground blood!
              const fy = this.findFloorBelow(e.x + e.w / 2, e.y + e.h);
              this.bloodStains.push({
                kind: 'floor',
                big: true,
                variant: 0,
                x: e.x + e.w / 2,
                y: fy,
                w: 56,
                h: 56,
                age: 0,
                maxAge: 75,
                flipX: Math.random() < 0.5,
                roomId: this.currentRoomId,
              });
              for (let d = 0; d < 3; d++) {
                this.bloodDrops.push({
                  kind: d === 0 ? 'normal' : 'small',
                  x: e.x + e.w / 2 + (Math.random() - 0.5) * 10,
                  y: e.y + e.h - 4,
                  vx: (Math.random() - 0.5) * 85,
                  vy: -(55 + Math.random() * 65),
                  size: d === 0 ? 18 : 12,
                  roomId: this.currentRoomId,
                  life: 4,
                });
              }
              this.audio.sfxKill();
              this.audio.sfxBloodSplatter();
            } else if (e.type === 'paratroopa' && e.winged) {
              e.winged = false;
              e.vy = 0;
              e.shellState = 'walk';
            } else {
              if (e.shellState === 'walk') {
                e.shellState = 'shell';
                const newH = 14;
                e.y += e.h - newH;
                e.h = newH;
              } else {
                e.shellState = e.shellState === 'slide' ? 'shell' : 'slide';
                e.facing = p.x < e.x ? 1 : -1;
              }
            }
          } else if (isKoopa && e.shellState === 'shell') {
            e.shellState = 'slide';
            e.facing = p.x < e.x ? 1 : -1;
            e.x += e.facing * 12;
            this.audio.sfxShellKick();
          } else {
            this.damagePlayer(e.atk, p.x < e.x ? -1 : 1);
          }
        }
        continue;
      }

      const dx = p.x + p.w / 2 - (e.x + e.w / 2);
      const dy = p.y + p.h / 2 - (e.y + e.h / 2);
      const dist = Math.hypot(dx, dy);

      if (e.aiState === 'stunned') {
        e.stateTimer -= dt;
        e.vx *= e.onGround ? 0.85 : 0.94;
        if (e.stateTimer <= 0) {
          e.aiState = 'chase';
          e.stateTimer = 0.4;
        }
        if (e.type !== 'wisp' && e.type !== 'magma_imp' && e.type !== 'wizzrobe') this.applySolidPhysics(e, dt);
        continue;
      }

      // Reactive Sword-Fighter AI for non-Mario enemies in Versus & Soul Trial!
      if (activeAiDiff) {
        const canDeflect =
          e.type === 'sentinel' ||
          e.type === 'archer' ||
          e.type === 'frost_golem' ||
          e.type === 'charger' ||
          e.type === 'wizzrobe' ||
          e.type === 'magma_imp';
        const isAerial = e.type === 'wisp' || e.type === 'magma_imp' || e.type === 'wizzrobe';
        if (this.tryReactiveEnemyAI(e, dx, dy, dist, dt, activeAiDiff, canDeflect, isAerial)) {
          if (!isAerial) {
            if (e.onGround && e.vx !== 0 && !this.isSafeGroundAhead(e.x, e.w, e.y + e.h, e.vx > 0 ? 1 : -1, 10)) {
              e.vx = 0;
            }
            this.applySolidPhysics(e, dt);
          } else {
            e.x += e.vx * dt;
            e.y += e.vy * dt;
          }
          continue;
        }
      }

      // Octorok pops up & spits rocks, hides when player is super close!
      if (e.type === 'octorok') {
        e.hidden = dist < 44;
        e.facing = dx >= 0 ? 1 : -1;
        e.stateTimer -= dt;
        if (!e.hidden && dist < e.aggroRange && e.stateTimer <= 0) {
          e.stateTimer = 2.1 * aiCdMul;
          this.projectiles.push({
            id: this.nextId++,
            x: e.x + e.w / 2 + e.facing * 10,
            y: e.y + 8,
            vx: e.facing * 145,
            vy: 0,
            r: 4,
            damage: e.atk,
            fromPlayer: false,
            life: 2.0,
            maxLife: 2.0,
            color: '#94a3b8',
            glow: '#cbd5e1',
            kind: 'rock',
            hitIds: new Set(),
          });
        }
        this.applySolidPhysics(e, dt);
        continue;
      }

      // Wizzrobe teleports & casts arcane beam!
      if (e.type === 'wizzrobe') {
        e.facing = dx >= 0 ? 1 : -1;
        e.teleportCd = (e.teleportCd ?? 2.4) - dt;
        e.stateTimer -= dt;
        if (e.teleportCd <= 0 && dist < 240) {
          e.teleportCd = 3.2;
          e.x = e.patrolMin + Math.random() * Math.max(40, e.patrolMax - e.patrolMin);
          this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, '#c084fc', 8, 55, 'spark');
        }
        if (e.aiState !== 'telegraph' && dist < e.aggroRange && e.stateTimer <= 0) {
          e.aiState = 'telegraph';
          e.stateTimer = 0.65;
        } else if (e.aiState === 'telegraph' && e.stateTimer <= 0) {
          e.aiState = 'recover';
          e.stateTimer = 1.6;
          this.projectiles.push({
            id: this.nextId++,
            x: e.x + e.w / 2 + e.facing * 8,
            y: e.y + 12,
            vx: e.facing * 155,
            vy: 0,
            r: 6,
            damage: e.atk,
            fromPlayer: false,
            life: 2.0,
            maxLife: 2.0,
            color: '#c084fc',
            glow: '#e9d5ff',
            kind: 'orb',
            hitIds: new Set(),
          });
        }
        continue;
      }

      // Bouncing Slime
      if (e.type === 'slime' || e.type === 'mini_slime') {
        e.stateTimer -= dt;
        if (e.onGround && e.stateTimer <= 0) {
          e.facing = (dist < e.aggroRange || activeAiDiff) ? (dx >= 0 ? 1 : -1) : e.facing;
          e.vy = e.type === 'mini_slime' ? -150 : -180;
          e.vx = e.facing * 62 * aiSpdMul;
          e.stateTimer = 1.1 * aiCdMul;
        }
        this.applySolidPhysics(e, dt);
        if (dist < 18) this.damagePlayer(e.atk, p.x < e.x ? -1 : 1);
        continue;
      }

      // Flying wisps / magma imps — aggressive dive/dash attacks!
      if (e.type === 'wisp' || e.type === 'magma_imp') {
        e.facing = dx >= 0 ? 1 : -1;
        e.stateTimer -= dt;
        if (e.aiState === 'attack') {
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          if (dist < 18 && !e.hasDealtHit) {
            e.hasDealtHit = true;
            this.damagePlayer(e.atk, dx >= 0 ? 1 : -1);
          }
          if (e.stateTimer <= 0) {
            e.aiState = 'recover';
            e.stateTimer = 0.75;
            e.vx *= 0.2;
            e.vy *= 0.2;
          }
          continue;
        }
        if (e.aiState === 'telegraph') {
          e.y -= 18 * dt;
          if (e.stateTimer <= 0) {
            e.aiState = 'attack';
            e.hasDealtHit = false;
            e.stateTimer = 0.44;
            const a = Math.atan2(dy, dx);
            const dashSpd = e.type === 'magma_imp' ? 235 : 210;
            e.vx = Math.cos(a) * dashSpd;
            e.vy = Math.sin(a) * dashSpd;
            this.audio.sfxDash();
          }
          continue;
        }
        if (dist < e.aggroRange && e.stateTimer <= 0) {
          if (Math.random() < 0.65) {
            e.aiState = 'telegraph';
            e.stateTimer = 0.34;
            this.audio.sfxTelegraph();
          } else {
            e.stateTimer = 1.65;
            const a = Math.atan2(dy, dx);
            this.projectiles.push({
              id: this.nextId++,
              x: e.x + e.w / 2,
              y: e.y + e.h / 2,
              vx: Math.cos(a) * (e.type === 'magma_imp' ? 165 : 145),
              vy: Math.sin(a) * (e.type === 'magma_imp' ? 165 : 145),
              r: 5,
              damage: e.atk,
              fromPlayer: false,
              life: 2.2,
              maxLife: 2.2,
              color: e.type === 'magma_imp' ? '#ff6b2b' : '#58f5d4',
              glow: '#fff',
              kind: 'orb',
              hitIds: new Set(),
            });
          }
        }
        if (dist < e.aggroRange) {
          e.x += Math.cos(Math.atan2(dy - 24, dx)) * 42 * dt;
          e.y += Math.sin(Math.atan2(dy - 24, dx)) * 28 * dt;
        }
        continue;
      }

      // Standard Souls/Dungeon ground enemies (sentinel, archer, charger, frost_golem)
      e.stateTimer -= dt;
      if (e.aiState === 'patrol') {
        e.vx = e.facing * 28;
        if (e.x <= e.patrolMin) e.facing = 1;
        if (e.x + e.w >= e.patrolMax) e.facing = -1;
        if (dist < e.aggroRange && Math.abs(dy) < 90) e.aiState = 'chase';
      } else if (e.aiState === 'chase') {
        e.facing = dx >= 0 ? 1 : -1;
        const spd = (e.type === 'frost_golem' ? 56 : e.type === 'archer' ? 24 : 58) * aiSpdMul;
        if (Math.abs(dx) > e.attackRange * 0.8) e.vx = e.facing * spd;
        else {
          e.vx = 0;
          e.aiState = 'telegraph';
          const baseTel = e.type === 'archer'
            ? (this.stage.genre === 'souls' ? 0.34 : 0.30)
            : e.type === 'frost_golem'
            ? 0.42
            : (this.stage.genre === 'souls' ? 0.46 : 0.40);
          e.stateTimer = baseTel * aiCdMul;
          this.audio.sfxTelegraph();
        }
      } else if (e.aiState === 'telegraph') {
        e.vx *= 0.8;
        if (e.type === 'archer') {
          const totalTel = this.stage.genre === 'souls' ? 0.34 : 0.30;
          e.chargeProgress = Math.max(0, Math.min(1, 1 - e.stateTimer / totalTel));
        }
        if (e.stateTimer <= 0) {
          e.aiState = 'attack';
          e.hasDealtHit = false;
          e.chargeProgress = 0;
          if (e.type === 'archer') {
            e.stateTimer = 0.22;
            // Align arrow spawn Y exactly with Ghost_bower_3 bow height!
            const arrowY = e.y + e.h - 43 + (22 / 64) * 46;
            const angles = [-0.14, 0, 0.14];
            for (const ang of angles) {
              this.projectiles.push({
                id: this.nextId++,
                x: e.x + e.w / 2 + e.facing * 16,
                y: arrowY,
                vx: Math.cos(ang) * 235 * e.facing,
                vy: Math.sin(ang) * 235,
                r: 5,
                damage: e.atk,
                fromPlayer: false,
                life: 2.4,
                maxLife: 2.4,
                color: '#6af7ce',
                glow: '#d9fff3',
                kind: 'arrow',
                hitIds: new Set(),
              });
            }
          } else if (e.type === 'frost_golem') {
            // Heavily buffed Frost Golem slam: twin sliding frost shockwaves + airborne ice shard fan!
            e.stateTimer = 0.38;
            e.vx = e.facing * 92;
            this.shakeMag = Math.max(this.shakeMag, 8.5);
            this.audio.sfxBombExplode();
            this.spawnBurst(e.x + e.w / 2, e.y + e.h - 2, '#67e8f9', 16, 120, 'shard');
            for (const sDir of [-1, 1] as const) {
              this.projectiles.push({
                id: this.nextId++,
                x: e.x + e.w / 2 + sDir * 14,
                y: e.y + e.h - 10,
                vx: sDir * 188,
                vy: 0,
                r: 8,
                damage: Math.round(e.atk * 0.72),
                fromPlayer: false,
                life: 1.9,
                maxLife: 1.9,
                color: '#38bdf8',
                glow: '#e0f2fe',
                kind: 'wave',
                hitIds: new Set(),
              });
            }
            for (const ang of [-0.32, 0, 0.32]) {
              this.projectiles.push({
                id: this.nextId++,
                x: e.x + e.w / 2 + e.facing * 12,
                y: e.y + 12,
                vx: Math.cos(ang) * 195 * e.facing,
                vy: Math.sin(ang) * 195,
                r: 5,
                damage: Math.round(e.atk * 0.62),
                fromPlayer: false,
                life: 2.0,
                maxLife: 2.0,
                color: '#7dd3fc',
                glow: '#ffffff',
                kind: 'orb',
                hitIds: new Set(),
              });
            }
          } else if (e.type === 'charger') {
            e.stateTimer = 0.48;
            e.vx = e.facing * 215;
          } else {
            e.stateTimer = 0.28;
            e.vx = e.facing * 105;
          }
        }
      } else if (e.aiState === 'attack') {
        if (e.type !== 'archer' && !e.hasDealtHit && dist < (e.type === 'frost_golem' ? 46 : 28)) {
          e.hasDealtHit = true;
          this.damagePlayer(e.atk, e.facing);
        }
        if (e.stateTimer <= 0) {
          e.aiState = 'recover';
          e.stateTimer = (e.type === 'frost_golem' ? 0.55 : e.type === 'archer' ? 1.05 : 0.85) * aiCdMul;
        }
      } else if (e.aiState === 'recover') {
        e.vx *= 0.85;
        if (e.stateTimer <= 0) e.aiState = 'chase';
      }

      if (activeAiDiff && e.onGround && e.vx !== 0) {
        const moveDir: 1 | -1 = e.vx > 0 ? 1 : -1;
        if (!this.isSafeGroundAhead(e.x, e.w, e.y + e.h, moveDir, 10)) {
          e.vx = 0;
        }
      }
      this.applySolidPhysics(e, dt);
    }

    // Flush deferred enemy spawns (slime splits!) cleanly outside loop
    if (this.pendingEnemySpawns.length > 0) {
      this.enemies.push(...this.pendingEnemySpawns);
      this.pendingEnemySpawns = [];
    }
  }

  // =========================================================================
  // BOSS AI (SOVEREIGN 5-EMBER SOULS BOSS & EYEGOLEM PUZZLE BOSS)
  // =========================================================================

  private guardBossLedge(b: BossEntity, smashRules: boolean): void {
    if (!smashRules || !b.onGround || b.vx === 0) return;
    const moveDir: 1 | -1 = b.vx > 0 ? 1 : -1;
    if (!this.isSafeGroundAhead(b.x, b.w, b.y + b.h, moveDir, 14)) {
      b.vx = 0;
    }
  }

  /** Sword-fighter-like reactive AI for Bosses in Versus & Soul Trial (parry, i-frame dash-dodge, edge recovery, dynamic decisions). */
  private tryBossReactiveAI(
    b: BossEntity,
    dx: number,
    dy: number,
    dist: number,
    dt: number,
    diff: VersusDifficulty
  ): boolean {
    if (b.pattern === 'stunnedOpen' || b.pattern === 'phaseTransition') return false;
    const p = this.player;
    const dirToP: 1 | -1 = dx >= 0 ? 1 : -1;
    const smashRules = this.isSmashRules();

    // 0. Urgent offstage recovery in Smash mode so Bosses fight back onto the platform!
    const bcx = b.x + b.w / 2;
    if (smashRules && (bcx < 118 || bcx > 422 || (!b.onGround && b.y + b.h > 208))) {
      const toCenter: 1 | -1 = bcx < 270 ? 1 : -1;
      b.facing = toCenter;
      b.vx = toCenter * 185;
      if (b.vy > -35) {
        b.vy = -295;
        this.bossInvulnTimer = Math.max(this.bossInvulnTimer, 0.14);
        this.audio.sfxDash();
        this.spawnBurst(bcx, b.y + b.h / 2, '#93c5fd', 8, 80, 'spark');
      }
      return true;
    }

    this.bossAiReactCd = Math.max(0, this.bossAiReactCd - dt);
    if (this.bossAiReactCd > 0) return false;

    const dodgeChance = diff === 'inferno' ? 0.84 : diff === 'hard' ? 0.54 : 0.16;
    const parryChance = diff === 'inferno' ? 0.78 : diff === 'hard' ? 0.46 : 0.14;
    const reactCd = diff === 'inferno' ? 0.34 : diff === 'hard' ? 0.65 : 1.3;
    const dashSpd = diff === 'inferno' ? 285 : diff === 'hard' ? 235 : 185;
    const invulnDur = diff === 'inferno' ? 0.24 : diff === 'hard' ? 0.16 : 0.10;

    const safeBossDash = (wishDir: 1 | -1, speed: number, hopVy = 0): void => {
      if (smashRules && b.onGround && !this.isSafeGroundAhead(b.x, b.w, b.y + b.h, wishDir, 22)) {
        const altDir = (-wishDir) as 1 | -1;
        if (this.isSafeGroundAhead(b.x, b.w, b.y + b.h, altDir, 22)) {
          b.vx = altDir * speed * 0.9;
          b.vy = Math.min(hopVy, -190);
        } else {
          b.vx = 0;
          b.vy = -245;
        }
      } else {
        b.vx = wishDir * speed;
        if (hopVy !== 0 && b.onGround) b.vy = hopVy;
      }
      this.bossDashTimer = 0.20;
      this.bossInvulnTimer = Math.max(this.bossInvulnTimer, invulnDur);
      this.audio.sfxDash();
      this.spawnBurst(b.x + b.w / 2, b.y + b.h / 2, '#93c5fd', 9, 85, 'spark');
    };

    // 1. Incoming player projectiles: PARRY back or i-frame dash-dodge!
    for (const pr of this.projectiles) {
      if (!pr.fromPlayer && pr.owner !== 'p1') continue;
      if (Math.abs(pr.y - (b.y + b.h / 2)) > 48) continue;
      const incoming = (pr.vx > 0 && pr.x < bcx) || (pr.vx < 0 && pr.x > bcx);
      if (!incoming || Math.abs(pr.x - bcx) > 88) continue;
      b.facing = pr.x < bcx ? -1 : 1;
      if (b.id !== 'eyegolem' && Math.random() < parryChance) {
        pr.vx = -pr.vx * 1.25;
        pr.vy = (p.y + p.h / 2 - pr.y) * 1.4;
        pr.fromPlayer = false;
        pr.owner = 'enemy';
        pr.damage = Math.max(28, Math.round(pr.damage * 1.1));
        pr.hitIds.clear();
        pr.life = Math.max(1.8, pr.life);
        this.audio.sfxSwordBlock();
        this.spawnBurst(pr.x, pr.y, '#fef08a', 12, 100, 'spark');
        this.spawnText(pr.x, pr.y - 10, tx(this.lang, '弹反!', 'PARRY!'), '#fef08a', 1.05);
        this.bossAiReactCd = reactCd;
        return true;
      }
      if (Math.random() < dodgeChance) {
        safeBossDash(dirToP, dashSpd * 0.9, -210);
        this.bossAiReactCd = reactCd;
        return true;
      }
      break;
    }

    // 2. Input-read player melee / skill attacks: crossup dash through or jump-back evade with i-frames!
    const pAttacking =
      p.action === 'attack1' ||
      p.action === 'attack2' ||
      p.action === 'attack3' ||
      p.action === 'downSlash' ||
      p.action === 'skillSpin' ||
      p.action === 'skillWave';
    if (
      b.pattern === 'walk' &&
      pAttacking &&
      dist < 92 &&
      Math.abs(dy) < 62 &&
      Math.random() < dodgeChance
    ) {
      if (Math.abs(dx) < 54) {
        b.facing = dirToP;
        safeBossDash(dirToP, dashSpd, -125);
      } else {
        safeBossDash((-dirToP) as 1 | -1, dashSpd * 0.92, -195);
      }
      this.bossAiReactCd = reactCd * 0.9;
      this.bossAiThinkTimer = 0.08;
      return true;
    }

    return false;
  }

  private updateBoss(dt: number): void {
    const b = this.boss;
    if (!b || this.currentRoomId !== 'main') return;
    b.animTime += dt;
    b.hitFlash = Math.max(0, b.hitFlash - dt);
    this.bossInvulnTimer = Math.max(0, this.bossInvulnTimer - dt);
    this.bossDashTimer = Math.max(0, this.bossDashTimer - dt);

    if (b.dead) {
      if (b.fallingIntoLava) {
        b.vy += GRAVITY * dt;
        b.y += b.vy * dt;
        return;
      }
      if (b.deathTimer > 0) {
        b.deathTimer -= dt;
        if (b.deathTimer <= 0) {
          this.bossLocked = false;
          // Unified Goal unlock: open bossExit gates & activate requiresBossDead goals!
          for (const g of this.gates) {
            if (g.kind === 'bossExit') g.open = true;
          }
          for (const goal of this.goals) {
            if (goal.requiresBossDead || goal.requiresAxe) goal.active = true;
          }
          if (this.stage.genre !== 'mario') this.audio.sfxSecret();
          this.audio.setTrack(this.currentRules.music ?? (this.currentBiome as MusicTrack));
          this.showNotice(tx(this.lang, '首领已倒下！出口已开启，前往右侧过关点', 'Boss defeated! Exit gate opened!'), '#fef08a');
        }
      }
      return;
    }

    const p = this.player;
    if (!b.active) {
      if (p.x >= b.arenaMinX - 20) {
        b.active = true;
        this.bossLocked = b.id !== 'bowser';
        b.pattern = 'walk';
        b.patternTimer = 0.45;
        this.bossAiThinkTimer = 0.15;
        this.audio.sfxBossRoar();
        if (b.id !== 'bowser') {
          this.audio.setTrack('boss');
        }
        this.showNotice(`${localizeBossName(this.lang, b.id, b.name)} — ${localizeBossTitle(this.lang, b.id, b.title)}`, '#ffaa44');
      }
      return;
    }

    const smashRules = this.isSmashRules();
    // CRITICAL FIX: Always run applySolidPhysics during Smash stun so Bosses NEVER tunnel through the solid floor into the abyss!
    if (smashRules && (b.stunTimer ?? 0) > 0) {
      b.stunTimer = Math.max(0, (b.stunTimer ?? 0) - dt);
      b.vx *= b.onGround ? 0.89 : 0.992;
      this.applySolidPhysics(b, dt);
      return;
    }

    const bossAiDiff = this.getActiveEnemyAiDifficulty();
    const aiDriven = Boolean(bossAiDiff);
    const bossCadence = bossAiDiff === 'inferno' ? 1.85 : bossAiDiff === 'hard' ? 1.38 : 1.0;
    const dx = p.x + p.w / 2 - (b.x + b.w / 2);
    const dy = p.y + p.h / 2 - (b.y + b.h / 2);
    const dist = Math.hypot(dx, dy);

    // Run sword-fighter reactive parry / dash-dodge / Smash recovery before pattern logic!
    if (bossAiDiff && this.tryBossReactiveAI(b, dx, dy, dist, dt, bossAiDiff)) {
      this.guardBossLedge(b, smashRules);
      this.applySolidPhysics(b, dt);
      if (!smashRules) {
        b.x = Math.max(b.arenaMinX, Math.min(b.arenaMaxX - b.w, b.x));
      }
      return;
    }

    b.patternTimer -= dt * bossCadence;
    if (aiDriven && b.pattern === 'walk') {
      this.bossAiThinkTimer -= dt;
    }

    const nextThinkDelay = (): number =>
      bossAiDiff === 'inferno'
        ? 0.14 + Math.random() * 0.10
        : bossAiDiff === 'hard'
        ? 0.28 + Math.random() * 0.16
        : 0.56 + Math.random() * 0.26;

    // Buffed Bowsette Boss (World 1-4, Soul Trial & Versus!)
    if (b.id === 'bowser') {
      const enraged = b.phase >= 2 || bossAiDiff === 'inferno';
      b.facing = dx >= 0 ? 1 : -1;
      if (b.pattern === 'walk') {
        if (this.bossDashTimer > 0) {
          b.vx *= 0.94;
        } else if (aiDriven) {
          const chaseSpd = bossAiDiff === 'inferno' ? 128 : bossAiDiff === 'hard' ? 92 : 64;
          b.vx = Math.abs(dx) > 46 ? b.facing * chaseSpd : b.facing * chaseSpd * 0.25;
        } else {
          const patrolSpd = enraged ? 56 : 40;
          b.vx = Math.sin(b.animTime * (enraged ? 2.1 : 1.5)) * patrolSpd + Math.sign(dx) * (enraged ? 18 : 10);
        }
        const shouldAct = aiDriven ? this.bossAiThinkTimer <= 0 : b.patternTimer <= 0;
        if (shouldAct) {
          this.bossAiThinkTimer = nextThinkDelay();
          const wantAntiAir = aiDriven && dy < -32 && Math.abs(dx) < 120;
          const wantFire = aiDriven ? (!wantAntiAir && Math.random() < (Math.abs(dx) > 95 ? 0.68 : 0.45)) : Math.random() < 0.62;
          if (wantFire) {
            b.pattern = 'bowserFire';
            b.patternStep = 0;
            b.patternTimer = enraged ? 0.26 : 0.40;
            this.audio.sfxTelegraph();
          } else {
            b.pattern = 'bowserHop';
            b.patternStep = 0;
            b.vy = wantAntiAir ? -325 : enraged ? -295 : -255;
            b.vx = b.facing * (aiDriven ? (bossAiDiff === 'inferno' ? 168 : 122) : enraged ? 96 : 68);
            b.patternTimer = 1.05;
            this.audio.sfxJump(false);
          }
        }
      } else if (b.pattern === 'bowserFire') {
        b.vx *= 0.8;
        if (b.patternTimer <= 0) {
          const mouthX = b.x + (b.facing === 1 ? b.w + 4 : -4);
          const mouthY = b.y + 20;
          const speed = enraged ? 205 : 165;
          const angles = enraged ? [-0.28, -0.14, 0, 0.14, 0.28] : [-0.16, 0, 0.16];
          for (const ang of angles) {
            this.projectiles.push({
              id: this.nextId++,
              x: mouthX,
              y: mouthY,
              vx: Math.cos(ang) * speed * b.facing,
              vy: Math.sin(ang) * speed,
              r: 7,
              damage: enraged ? 48 : 38,
              fromPlayer: false,
              life: 2.9,
              maxLife: 2.9,
              color: '#f97316',
              glow: '#fef08a',
              kind: 'bowserFlame',
              hitIds: new Set(),
            });
          }
          this.audio.sfxFireball();
          b.pattern = 'walk';
          b.patternTimer = enraged ? 0.65 : 1.35;
          this.bossAiThinkTimer = nextThinkDelay() * 1.15;
        }
      } else if (b.pattern === 'bowserHop') {
        const airTrack = aiDriven ? (bossAiDiff === 'inferno' ? 155 : 112) : enraged ? 78 : 54;
        b.vx = b.facing * airTrack;
        if (b.onGround && b.patternTimer <= 0.72) {
          this.shakeMag = Math.max(this.shakeMag, enraged ? 7.5 : 5);
          this.audio.sfxBombExplode();
          this.spawnBurst(b.x + b.w / 2, b.y + b.h - 2, '#f97316', 12, 95, 'spark');
          for (const dir of [-1, 1] as const) {
            this.projectiles.push({
              id: this.nextId++,
              x: b.x + b.w / 2 + dir * 14,
              y: b.y + b.h - 10,
              vx: dir * (enraged ? 195 : 150),
              vy: 0,
              r: 6,
              damage: enraged ? 46 : 36,
              fromPlayer: false,
              life: 1.5,
              maxLife: 1.5,
              color: '#ff6b2b',
              glow: '#fef08a',
              kind: 'bowserFlame',
              hitIds: new Set(),
            });
          }
          b.pattern = 'walk';
          b.patternTimer = enraged ? 0.55 : 1.15;
          this.bossAiThinkTimer = nextThinkDelay();
        }
      }
      this.guardBossLedge(b, smashRules);
      this.applySolidPhysics(b, dt);
      if (!smashRules) {
        b.x = Math.max(b.arenaMinX, Math.min(b.arenaMaxX - b.w, b.x));
      }
      if (Math.abs(dx) < (p.w + b.w) * 0.44 && Math.abs(dy) < (p.h + b.h) * 0.44) {
        this.damagePlayer(enraged ? 56 : 44, p.x < b.x ? -1 : 1);
      }
      return;
    }

    if (b.pattern === 'phaseTransition') {
      b.vx = 0;
      if (b.patternTimer <= 0) {
        b.pattern = 'walk';
        b.patternTimer = 0.65;
        this.bossAiThinkTimer = 0.15;
      }
      return;
    }

    if (b.id === 'eyegolem') {
      if (b.pattern === 'stunnedOpen') {
        b.eyeExposed = true;
        if (b.patternTimer <= 0) {
          b.pattern = 'walk';
          b.patternTimer = 0.9;
          this.bossAiThinkTimer = 0.25;
          b.eyeExposed = false;
        }
        return;
      }
      if (b.pattern === 'walk') {
        b.facing = dx >= 0 ? 1 : -1;
        if (this.bossDashTimer > 0) {
          b.vx *= 0.94;
        } else {
          const walkSpd = bossAiDiff === 'inferno' ? 105 : bossAiDiff === 'hard' ? 76 : 48;
          b.vx = Math.abs(dx) > 72 ? b.facing * walkSpd : b.facing * walkSpd * 0.3;
        }
        const shouldAct = aiDriven ? this.bossAiThinkTimer <= 0 : b.patternTimer <= 0;
        if (shouldAct) {
          b.pattern = 'eyeCharge';
          b.eyeExposed = true;
          b.patternTimer = bossAiDiff === 'inferno' ? 0.72 : bossAiDiff === 'hard' ? 0.92 : 1.15;
          this.audio.sfxTelegraph();
        }
      } else if (b.pattern === 'eyeCharge') {
        b.vx = 0;
        if (b.patternTimer <= 0) {
          const a = Math.atan2(p.y + p.h / 2 - (b.y + 32), dx);
          const offs = bossAiDiff === 'inferno' ? [-0.30, -0.15, 0, 0.15, 0.30] : [-0.18, 0, 0.18];
          const orbSpd = bossAiDiff === 'inferno' ? 215 : 175;
          for (const off of offs) {
            this.projectiles.push({
              id: this.nextId++,
              x: b.x + b.w / 2,
              y: b.y + 32,
              vx: Math.cos(a + off) * orbSpd,
              vy: Math.sin(a + off) * orbSpd,
              r: 6,
              damage: bossAiDiff === 'inferno' ? 42 : 36,
              fromPlayer: false,
              life: 2.2,
              maxLife: 2.2,
              color: '#ff4d6d',
              glow: '#ffd6e0',
              kind: 'orb',
              hitIds: new Set(),
            });
          }
          b.eyeExposed = false;
          b.pattern = 'walk';
          b.patternTimer = bossAiDiff === 'inferno' ? 0.9 : 1.85;
          this.bossAiThinkTimer = nextThinkDelay() * 1.3;
        }
      }
      this.guardBossLedge(b, smashRules);
      this.applySolidPhysics(b, dt);
      if (!smashRules) {
        b.x = Math.max(b.arenaMinX, Math.min(b.arenaMaxX - b.w, b.x));
      }
      if (Math.abs(dx) < (p.w + b.w) * 0.42 && Math.abs(dy) < (p.h + b.h) * 0.42) {
        this.damagePlayer(38, p.x < b.x ? -1 : 1);
      }
      return;
    }

    // Consolidated Souls Boss: Sovereign (AI sword-fighter driven in Versus & Soul Trial!)
    if (b.pattern === 'walk') {
      b.facing = dx >= 0 ? 1 : -1;
      if (this.bossDashTimer > 0) {
        b.vx *= 0.94;
      } else {
        const baseSpd = b.phase === 1 ? 58 : b.phase === 2 ? 70 : 84;
        const spd = bossAiDiff === 'inferno' ? baseSpd + 64 : bossAiDiff === 'hard' ? baseSpd + 32 : baseSpd;
        b.vx = Math.abs(dx) > 48 ? b.facing * spd : 0;
      }
      // Anti-air pursuit leap if player camps high platforms
      if (aiDriven && dy < -38 && b.onGround && Math.random() < (bossAiDiff === 'inferno' ? 0.08 : 0.03)) {
        b.vy = -305;
        b.vx = b.facing * 135;
        this.audio.sfxJump(false);
      }
      const shouldAct = aiDriven ? this.bossAiThinkTimer <= 0 : b.patternTimer <= 0;
      if (shouldAct) {
        this.bossAiThinkTimer = nextThinkDelay();
        b.patternStep = 0;
        b.hasDealtHit = false;
        if (Math.abs(dx) < 74 && Math.random() < 0.62) {
          b.pattern = 'cleave';
          b.patternTimer = bossAiDiff === 'inferno' ? 0.34 : 0.52;
        } else if (Math.abs(dx) >= 74 && Math.random() < 0.62) {
          b.pattern = 'dashStrike';
          b.patternTimer = bossAiDiff === 'inferno' ? 0.32 : 0.52;
        } else {
          b.pattern = 'pillars';
          b.patternTimer = bossAiDiff === 'inferno' ? 0.32 : 0.50;
        }
        this.audio.sfxTelegraph();
      }
    } else if (b.pattern === 'cleave') {
      if (b.patternStep === 0 && b.patternTimer <= 0) {
        b.patternStep = 1;
        b.patternTimer = 0.28;
        b.vx = b.facing * (bossAiDiff === 'inferno' ? 185 : 135);
        this.slashes.push({ x: b.x + b.w / 2 + b.facing * 26, y: b.y + 34, facing: b.facing, radius: 44, kind: 'slash3', color: '#ff7a29', life: 0.28, maxLife: 0.28 });
        if (Math.abs(dx) < 72 && Math.abs(p.y - b.y) < 58) this.damagePlayer(48, b.facing);
      } else if (b.patternStep === 1 && b.patternTimer <= 0) {
        b.pattern = 'walk';
        b.patternTimer = b.phase >= 3 ? 1.15 : 1.6;
        this.bossAiThinkTimer = nextThinkDelay();
      }
    } else if (b.pattern === 'dashStrike') {
      if (b.patternStep === 0 && b.patternTimer <= 0) {
        b.patternStep = 1;
        b.patternTimer = 0.42;
        b.vx = b.facing * (bossAiDiff === 'inferno' ? 315 : 255);
        this.bossInvulnTimer = Math.max(this.bossInvulnTimer, 0.14);
      } else if (b.patternStep === 1) {
        if (!b.hasDealtHit && Math.abs(dx) < 42 && Math.abs(p.y - b.y) < 52) {
          b.hasDealtHit = true;
          this.damagePlayer(52, b.facing);
        }
        if (b.patternTimer <= 0) {
          b.vx = 0;
          b.pattern = 'walk';
          b.patternTimer = b.phase >= 3 ? 1.2 : 1.7;
          this.bossAiThinkTimer = nextThinkDelay();
        }
      }
    } else if (b.pattern === 'pillars') {
      b.vx = 0;
      if (b.patternStep === 0 && b.patternTimer <= 0) {
        b.patternStep = 1;
        b.patternTimer = bossAiDiff === 'inferno' ? 0.58 : 0.95;
        const pxCenter = p.x + p.w / 2;
        const offsets = bossAiDiff === 'inferno' || b.phase >= 3 ? [-86, -42, 0, 42, 86] : [-62, 0, 62];
        for (const off of offsets) {
          const px = Math.max(b.arenaMinX + 20, Math.min(b.arenaMaxX - 20, pxCenter + off));
          this.projectiles.push({
            id: this.nextId++,
            x: px,
            y: smashRules ? 204 : 230,
            vx: 0,
            vy: 0,
            r: 14,
            damage: 44,
            fromPlayer: false,
            life: 0.35,
            maxLife: 0.35,
            color: b.phase === 2 ? '#66e3ff' : '#ff6b3a',
            glow: '#fff',
            kind: 'pillar',
            hitIds: new Set(),
            w: 26,
            h: 170,
            warningTime: bossAiDiff === 'inferno' ? 0.44 : 0.62,
          });
        }
      } else if (b.patternStep === 1 && b.patternTimer <= 0) {
        b.pattern = 'walk';
        b.patternTimer = 1.65;
        this.bossAiThinkTimer = nextThinkDelay();
      }
    }

    this.guardBossLedge(b, smashRules);
    this.applySolidPhysics(b, dt);
    if (!smashRules) {
      b.x = Math.max(b.arenaMinX, Math.min(b.arenaMaxX - b.w, b.x));
    }
  }

  // =========================================================================
  // CHECKPOINTS, PROPS, PROJECTILES, LOOT, PARTICLES
  // =========================================================================

  private updateCheckpoints(): void {
    if (this.currentRoomId !== 'main') return;
    const p = this.player;
    for (const cp of this.checkpoints) {
      if (!cp.activated && Math.abs(p.x + p.w / 2 - cp.x) < 26 && Math.abs(p.y + p.h - cp.y) < 36) {
        cp.activated = true;
        this.checkpointSaved = true;
        p.lastCheckpointX = cp.x - p.w / 2;
        p.lastCheckpointY = cp.y;
        p.lastCheckpointRoom = 'main';
        if (this.stage.genre === 'souls') {
          p.hp = p.maxHp;
          p.potions = p.maxFlasks;
          this.showNotice(tx(this.lang, `${cp.label ?? '篝火'}已点燃`, 'Bonfire Lit · HP & Flasks Restored'), '#ffaa44');
        } else {
          this.showNotice(tx(this.lang, cp.label ?? '已激活存档点', 'Checkpoint Reached'), '#ffd166');
        }
        this.audio.sfxCheckpoint();
        this.spawnBurst(cp.x, cp.y - 18, '#ffbe55', 14, 70, 'ember');
      }
    }
  }

  private updateProps(dt: number): void {
    for (const prop of this.props) prop.hitFlash = Math.max(0, prop.hitFlash - dt);
  }

  private updateProjectiles(dt: number): void {
    const p = this.player;
    const snapshot = [...this.projectiles];
    for (const pr of snapshot) {
      if (!pr) continue;
      if (pr.kind === 'pillar' || pr.kind === 'beam') {
        if ((pr.warningTime ?? 0) > 0) {
          pr.warningTime = (pr.warningTime ?? 0) - dt;
          continue;
        }
        pr.life -= dt;
        const w = pr.w ?? 26;
        if (!pr.hitIds.has('p') && Math.abs(p.x + p.w / 2 - pr.x) < w * 0.55 && p.y + p.h > pr.y - (pr.h ?? 170)) {
          pr.hitIds.add('p');
          this.damagePlayer(pr.damage, p.x < pr.x ? -1 : 1);
        }
        if (pr.life <= 0) this.removeProjectile(pr.id);
        continue;
      }

      pr.life -= dt;
      if (pr.kind === 'fireball') {
        pr.vy += GRAVITY * 0.85 * dt;
        pr.x += pr.vx * dt;
        pr.y += pr.vy * dt;
        for (const s of this.getSolidRects(false, true)) {
          if (pr.x > s.x && pr.x < s.x + s.w && pr.y + pr.r >= s.y && pr.y - pr.r <= s.y + s.h) {
            if (pr.vy > 0 && pr.y < s.y + 8) {
              pr.y = s.y - pr.r;
              pr.vy = -195;
              pr.bounces = (pr.bounces ?? 0) + 1;
            } else {
              pr.life = 0;
            }
          }
        }
      } else {
        pr.x += pr.vx * dt;
        pr.y += pr.vy * dt;
      }

      const owner = pr.owner ?? (pr.fromPlayer ? 'p1' : 'enemy');
      if (owner === 'p1') {
        // Crystal toggle hit by player wave
        for (const ct of this.crystalToggles) {
          if (Math.hypot(ct.x - pr.x, ct.y - pr.y) < pr.r + 12) this.flipCrystalToggle(ct);
        }
        for (const e of this.enemies) {
          if (e.aiState !== 'dead' && !e.hidden && !pr.hitIds.has(e.id) && Math.hypot(e.x + e.w / 2 - pr.x, e.y + e.h / 2 - pr.y) < pr.r + 12) {
            pr.hitIds.add(e.id);
            this.damageEnemy(e, pr.damage, pr.vx >= 0 ? 1 : -1, false, 0, pr.kind === 'wave' ? 'skill' : 'projectile');
            if (pr.kind === 'fireball') pr.life = 0;
          }
        }
        for (const npc of this.npcs) {
          const nid = `npc_${npc.id}`;
          if (npc.kind === 'toad' && !npc.dead && !pr.hitIds.has(nid) && Math.hypot(npc.x + 8 - pr.x, npc.y + 10 - pr.y) < pr.r + 12) {
            pr.hitIds.add(nid);
            this.damageNpc(npc, pr.damage, pr.vx >= 0 ? 1 : -1, pr.kind === 'wave' ? 'skill' : 'projectile');
            if (pr.kind === 'fireball') pr.life = 0;
          }
        }
        if (this.boss && !this.boss.dead && this.currentRoomId === 'main' && !pr.hitIds.has('boss')) {
          if (Math.hypot(this.boss.x + this.boss.w / 2 - pr.x, this.boss.y + this.boss.h / 2 - pr.y) < pr.r + 24) {
            pr.hitIds.add('boss');
            this.damageBoss(pr.damage, false, 0, pr.kind === 'wave' ? 'skill' : 'projectile');
          }
        }
        if (
          this.versusConfig?.mode !== 'online' &&
          this.player2 &&
          this.player2.action !== 'dead' &&
          !pr.hitIds.has('p2')
        ) {
          if (Math.hypot(this.player2.x + this.player2.w / 2 - pr.x, this.player2.y + this.player2.h / 2 - pr.y) < pr.r + 13) {
            pr.hitIds.add('p2');
            this.damageFighter(this.player2, 'p2', Math.min(40, pr.damage), pr.vx >= 0 ? 1 : -1, pr.kind === 'wave');
            if (pr.kind === 'fireball') pr.life = 0;
          }
        }
      } else if (owner === 'p2') {
        if (!pr.hitIds.has('p1') && Math.hypot(p.x + p.w / 2 - pr.x, p.y + p.h / 2 - pr.y) < pr.r + 13) {
          pr.hitIds.add('p1');
          this.damagePlayer(pr.damage, pr.vx >= 0 ? 1 : -1, pr.kind === 'wave');
          if (this.versusConfig?.mode === 'online' && this.onlineClient && pr.netId) {
            this.onlineClient.sendProjKill(pr.netId);
          }
          pr.life = 0;
        }
      } else {
        if (Math.hypot(p.x + p.w / 2 - pr.x, p.y + p.h / 2 - pr.y) < pr.r + 9) {
          this.damagePlayer(pr.damage, pr.vx >= 0 ? 1 : -1);
          pr.life = 0;
        }
      }

      if (pr.life <= 0) this.removeProjectile(pr.id);
    }
  }

  private removeProjectile(id: number): void {
    const idx = this.projectiles.findIndex((x) => x.id === id);
    if (idx >= 0) this.projectiles.splice(idx, 1);
  }

  private updateLoot(dt: number): void {
    const p = this.player;
    const isMovingItem = (k: LootItem['kind']) => k === 'mushroom' || k === 'oneup' || k === 'star';
    const hw = 7;
    const hh = 7;

    for (let i = this.loot.length - 1; i >= 0; i--) {
      const l = this.loot[i];

      // 1. Classic NES pop-out emerge animation from ? / hidden blocks!
      if (l.emergeTimer && l.emergeTimer > 0) {
        l.emergeTimer -= dt;
        if (l.emergeTargetY !== undefined) {
          l.y -= (16 / 0.28) * dt;
          if (l.y <= l.emergeTargetY || l.emergeTimer <= 0) {
            l.y = l.emergeTargetY;
            l.emergeTimer = 0;
            l.emergeTargetY = undefined;
          }
        }
      } else if (!l.persistentId) {
        // 2. Full solid physics for Mushroom / 1-UP / Star / Fire Flower / dropped loot!
        l.life -= dt;
        const solidWalls = this.getSolidRects(false, false);
        const allFloors = this.getSolidRects(false, true);

        // Horizontal movement with wall bounce off bricks, pipes, gates, and solid blocks!
        if (l.kind === 'fireflower') {
          l.vx = 0;
        }
        l.x += l.vx * dt;
        for (const s of solidWalls) {
          if (l.x + hw > s.x && l.x - hw < s.x + s.w && l.y + hh > s.y + 3 && l.y - hh < s.y + s.h - 3) {
            if (l.vx > 0) l.x = s.x - hw;
            else if (l.vx < 0) l.x = s.x + s.w + hw;
            if (isMovingItem(l.kind)) {
              l.vx = -l.vx;
            } else {
              l.vx = 0;
            }
          }
        }

        // Vertical gravity & landing on bricks, pipes, gates, solid, bridges, treetops & moving lifts!
        const prevBot = l.y + hh;
        l.vy = Math.min(340, l.vy + GRAVITY * 0.65 * dt);
        l.y += l.vy * dt;
        for (const s of allFloors) {
          if (l.x + hw > s.x + 1 && l.x - hw < s.x + s.w - 1) {
            if (l.vy >= 0 && prevBot <= s.y + 10 && l.y + hh >= s.y) {
              l.y = s.y - hh;
              l.vy = l.kind === 'star' ? -175 : 0;
              if (s.plat && s.plat.kind === 'moving') {
                l.x += s.plat.dx ?? 0;
                l.y += s.plat.dy ?? 0;
              }
              if (!isMovingItem(l.kind)) {
                l.vx *= 0.6;
              }
            } else if (l.vy < 0 && (!s.plat || s.plat.kind === 'solid') && l.y - hh <= s.y + s.h && prevBot > s.y + s.h) {
              l.y = s.y + s.h + hh;
              l.vy = 0;
            }
          }
        }
      }

      const d = Math.hypot(p.x + p.w / 2 - l.x, p.y + p.h / 2 - l.y);
      if (d < 20) {
        if (l.persistentId) this.collectedPickups.add(l.persistentId);
        if (l.kind === 'coin') {
          this.save.coins += l.value;
          this.score += l.value * 5;
          this.audio.sfxCoin();
        } else if (l.kind === 'heart') {
          p.hp = Math.min(p.maxHp, p.hp + 25);
          this.audio.sfxSmallItemGet();
        } else if (l.kind === 'heartContainer') {
          this.save.heartContainers = (this.save.heartContainers ?? 0) + 1;
          this.stats = this.computeFixedStats();
          p.maxHp = this.stats.maxHp;
          p.hp = p.maxHp;
          this.audio.sfxCollectItem();
          this.showNotice(tx(this.lang, '获得心之容器！最大生命永久提升', 'Heart Container! Max HP permanently increased!'), '#fb7185');
        } else if (l.kind === 'smallKey') {
          p.smallKeys += 1;
          this.audio.sfxSmallItemGet();
          this.showNotice(tx(this.lang, '获得【小钥匙】！可开启东侧钟室', 'Small Key obtained! Unlocks the East Clockroom'), '#ffd166');
        } else if (l.kind === 'bossKey') {
          p.hasBossKey = true;
          this.audio.sfxCollectItem();
          this.showNotice(tx(this.lang, '获得【大钥匙】！可开启辉瞳圣门', 'Boss Key obtained! Unlocks the Sanctum Door'), '#f59e0b');
        } else if (l.kind === 'boomerang') {
          p.hasBoomerang = true;
          this.save.hasBoomerang = true;
          this.audio.sfxCollectItem();
          this.showNotice(tx(this.lang, '获得永久道具【回旋镖】！按 F 在所有关卡投掷', 'Boomerang acquired! Press F in any stage'), '#38d39f');
        } else if (l.kind === 'bombBag') {
          p.hasBombs = true;
          p.maxBombs = Math.max(p.maxBombs, 10);
          p.bombs = Math.min(p.maxBombs, p.bombs + Math.max(6, l.value));
          this.save.hasBombs = true;
          this.save.maxBombs = p.maxBombs;
          this.save.bombs = p.bombs;
          this.audio.sfxCollectItem();
          this.showNotice(tx(this.lang, '获得永久道具【炸弹袋】！按 G 在所有关卡放置炸弹', 'Bomb Bag acquired! Press G in any stage'), '#93c5fd');
        } else if (l.kind === 'bomb') {
          p.bombs = Math.min(p.maxBombs, p.bombs + l.value);
          this.save.bombs = p.bombs;
          this.audio.sfxSmallItemGet();
          this.spawnText(l.x, l.y - 6, `+${l.value}`, '#93c5fd', 0.95);
        } else if (l.kind === 'mushroom') {
          p.marioPower = p.marioPower === 'fire' ? 'fire' : 'super';
          this.save.marioPower = p.marioPower;
          p.hp = Math.min(p.maxHp, p.hp + 30);
          this.score += 1000;
          this.audio.sfxPowerup();
          this.showNotice(tx(this.lang, '超级形态！可顶碎砖块并抵御一次撞击', 'Super Form! Break bricks & absorb one hit'), '#fb923c');
        } else if (l.kind === 'fireflower') {
          p.marioPower = 'fire';
          this.save.marioPower = 'fire';
          this.score += 1000;
          this.audio.sfxPowerup();
          this.showNotice(tx(this.lang, '烈焰花力量！按 J 发射弹跳火球（跨关保留）', 'Fire Flower! Press J for bouncing fireballs'), '#facc15');
        } else if (l.kind === 'star') {
          p.starTimer = 8.0;
          this.score += 1000;
          this.audio.sfxPowerup();
          this.showNotice(tx(this.lang, '无敌星激活！8 秒虹光冲撞无敌', 'Star Power! 8s invincibility'), '#fef08a');
        } else if (l.kind === 'oneup') {
          p.potions += 1;
          this.save.potions = p.potions;
          this.audio.sfx1Up();
          this.showNotice(tx(this.lang, '1-UP！额外药剂 +1', '1-UP! Extra Flask +1'), '#4ade80');
        } else if (l.kind === 'equip') {
          this.save.coins += 60;
          this.audio.sfxCollectItem();
        }
        saveSlot(this.save);
        this.onSaveChange(this.save);
        this.loot.splice(i, 1);
      } else if (l.life <= 0) {
        this.loot.splice(i, 1);
      }
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += pt.gravity * dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
  }

  private updateSlashes(dt: number): void {
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }
  }

  private updateTexts(dt: number): void {
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const ft = this.texts[i];
      ft.life -= dt;
      ft.y += ft.vy * dt;
      ft.vy *= 0.92;
      if (ft.life <= 0) this.texts.splice(i, 1);
    }
  }

  // =========================================================================
  // FIXED CAMERA: DEADZONE + HYSTERESIS LOOK-AHEAD + SMOOTH EXPONENTIAL DAMP
  // =========================================================================

  private snapCameraToPlayer(): void {
    this.camFocusX = this.player.x + this.player.w / 2;
    this.camLookAhead = 0;
    this.camLookDir = 0;
    this.camLookHold = 0;
    this.camX = Math.max(0, Math.min(Math.max(0, this.worldWidth - this.viewW), this.camFocusX - this.viewW / 2));
    this.camY = 10;
  }

  private updateCamera(dt: number): void {
    // Keep Versus arena comfortably framed so both fighters stay clearly visible!
    if (this.versusConfig) {
      const targetX = Math.max(0, (this.worldWidth - this.viewW) / 2);
      const targetY = 0;
      this.camX += (targetX - this.camX) * (1 - Math.exp(-8 * dt));
      this.camY += (targetY - this.camY) * (1 - Math.exp(-8 * dt));
      return;
    }
    const p = this.player;
    const pcx = p.x + p.w / 2;

    // 1. Horizontal deadzone (±26px) so rapid left/right wiggles DO NOT move the camera!
    const deadzone = 26;
    if (pcx > this.camFocusX + deadzone) this.camFocusX = pcx - deadzone;
    else if (pcx < this.camFocusX - deadzone) this.camFocusX = pcx + deadzone;

    // 2. Hysteresis look-ahead: only shifts after running consistently in one direction > 0.36s!
    const moveDir: -1 | 0 | 1 = p.vx > 45 ? 1 : p.vx < -45 ? -1 : 0;
    if (moveDir !== 0 && moveDir === this.camLookDir) {
      this.camLookHold = Math.min(1, this.camLookHold + dt);
    } else if (moveDir !== 0) {
      this.camLookDir = moveDir;
      this.camLookHold = 0;
    } else {
      this.camLookHold = Math.max(0, this.camLookHold - dt * 1.4);
    }
    const desiredLook = this.camLookHold > 0.36 ? this.camLookDir * 28 : 0;
    this.camLookAhead += (desiredLook - this.camLookAhead) * (1 - Math.exp(-2.4 * dt));

    let targetX = this.camFocusX + this.camLookAhead - this.viewW / 2;
    let targetY = this.stage.genre === 'mario' ? 0 : Math.max(-12, Math.min(28, p.y - this.viewH * 0.58));

    if (this.boss && this.bossLocked && !this.boss.dead && this.currentRoomId === 'main') {
      const mid = (this.boss.arenaMinX + this.boss.arenaMaxX) / 2;
      targetX = Math.max(this.boss.arenaMinX - 16, Math.min(this.boss.arenaMaxX + 16 - this.viewW, mid - this.viewW / 2));
      targetY = 10;
    }

    targetX = Math.max(0, Math.min(Math.max(0, this.worldWidth - this.viewW), targetX));
    this.camX += (targetX - this.camX) * (1 - Math.exp(-5.4 * dt));
    this.camY += (targetY - this.camY) * (1 - Math.exp(-4.2 * dt));
  }

  private updateShake(dt: number): void {
    if (this.shakeMag > 0.2) {
      this.shakeX = (Math.random() - 0.5) * 2 * this.shakeMag;
      this.shakeY = (Math.random() - 0.5) * 2 * this.shakeMag;
      this.shakeMag *= Math.pow(0.002, dt);
    } else {
      this.shakeMag = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }
  }

  private completeStage(): void {
    if (this.versusConfig || this.stageClearPending) return;
    if (this.isCustomTest) {
      this.audio.sfxVictory();
      this.screen = 'STAGE_CLEAR';
      this.emitHud();
      return;
    }
    const reward = 100 + this.stageIndex * 60;
    this.save.coins += reward;
    // Ember Citadel clear reward: permanently upgrade Ember Flask capacity!
    if (this.stage.id === 'stage-souls') {
      this.save.maxFlasks = Math.max(this.save.maxFlasks ?? 3, 4);
      this.player.maxFlasks = this.save.maxFlasks;
    }
    this.save.hasBoomerang = this.player.hasBoomerang;
    this.save.hasBombs = this.player.hasBombs;
    this.save.bombs = this.player.bombs;
    this.save.maxBombs = this.player.maxBombs;
    this.save.marioPower = this.player.marioPower;

    if (!this.save.clearedStages.includes(this.stageIndex)) {
      this.save.clearedStages = [...this.save.clearedStages, this.stageIndex];
    }
    const prevTime = this.save.bestTimes[this.stageIndex];
    if (!prevTime || this.elapsed < prevTime) this.save.bestTimes[this.stageIndex] = this.elapsed;
    const prevScore = this.save.bestScores[this.stageIndex] ?? 0;
    if (this.score > prevScore) this.save.bestScores[this.stageIndex] = this.score;

    const isLastStage = this.stageIndex + 1 >= STAGES.length;
    const isMarioStage = this.stage.genre === 'mario';
    const isCastle = this.stage.id === 'stage-mario-1-4' || this.stage.id === 'mario_1_4';

    this.stageClearPending = true;
    this.finalClearReturnMenu = isLastStage;

    if (isLastStage) {
      this.save.unlockedStage = STAGES.length - 1;
      saveSlot(this.save);
      this.onSaveChange(this.save);
      this.showNotice(tx(this.lang, '全部关卡通关！即将返回主菜单', 'All stages cleared! Returning to menu'), '#fef08a');
    } else {
      this.save.unlockedStage = Math.max(this.save.unlockedStage, this.stageIndex + 1);
      saveSlot(this.save);
      this.onSaveChange(this.save);
      const nextNm = localizeStageName(this.lang, STAGES[this.stageIndex + 1].id, STAGES[this.stageIndex + 1].name);
      this.showNotice(tx(this.lang, `过关！即将进入：${nextNm}`, `Stage Clear! Next: ${nextNm}`), '#fef08a');
    }

    if (!isMarioStage) {
      // NEVER play Mario clear BGM outside Mario stages!
      this.stageClearTimer = 2.6;
      this.audio.sfxVictory();
    } else if (this.stageClearAudioPlayed) {
      // Flag bottom or bridge collapse already triggered the Mario fanfare!
      this.stageClearTimer = 1.25;
    } else {
      this.stageClearAudioPlayed = true;
      this.stageClearTimer = 9.0;
      this.audio.playStageClear(isCastle, () => {
        if (!this.stageClearPending) return;
        this.stageClearTimer = 0.01;
      });
    }
    this.emitHud();
  }

  // =========================================================================
  // VERSUS MODE: ROUND FLOW, P2 / SMART INPUT-READING CPU AI, SMASH & CRUSADE
  // =========================================================================

  private deflectProjectilesForFighter(f: PlayerState, ownerTag: 'p1' | 'p2', hx: number, hy: number, hw: number, hh: number): boolean {
    let deflected = false;
    for (const pr of this.projectiles) {
      if (pr.kind === 'pillar' || pr.kind === 'beam') continue;
      const owner = pr.owner ?? (pr.fromPlayer ? 'p1' : 'enemy');
      if (owner === ownerTag) continue;
      if (pr.x + pr.r > hx && pr.x - pr.r < hx + hw && pr.y + pr.r > hy && pr.y - pr.r < hy + hh) {
        const boost = 1.25;
        pr.vx = (Math.abs(pr.vx) < 20 ? f.facing * 190 : -pr.vx) * boost;
        pr.vy = -pr.vy * 0.4;
        pr.fromPlayer = ownerTag === 'p1';
        pr.owner = ownerTag;
        pr.hitIds.clear();
        pr.life = Math.max(pr.life, 1.8);
        pr.maxLife = Math.max(pr.maxLife, pr.life);
        pr.damage = Math.max(pr.damage, 28);
        this.spawnBurst(pr.x, pr.y, '#fef08a', 7, 90, 'spark');
        this.spawnText(pr.x, pr.y - 8, tx(this.lang, '弹反!', 'PARRY!'), '#fef08a', 0.95);
        this.audio.sfxSwordBlock();
        this.hitstop = Math.max(this.hitstop, 0.03);
        deflected = true;
      }
    }
    return deflected;
  }

  private isSmashRules(): boolean {
    const cfg = this.versusConfig;
    if (!cfg) return false;
    return (
      cfg.mode === 'smash' ||
      (cfg.mode === 'cpu_vs_cpu' && cfg.watchSubMode === 'smash') ||
      (cfg.mode === 'online' && cfg.onlineSubMode === 'smash')
    );
  }

  private updateVersusFlow(dt: number): void {
    const cfg = this.versusConfig;
    if (!cfg) return;

    if (this.versusPhase === 'intro') {
      this.versusTimer -= dt;
      if (this.versusTimer <= 0) {
        this.versusPhase = 'fight';
        this.versusBanner = tx(this.lang, '开战!', 'FIGHT!');
        this.versusTimer = 0.55;
      }
      return;
    }

    if (this.versusPhase === 'fight') {
      if (this.versusTimer > 0) {
        this.versusTimer -= dt;
        if (this.versusTimer <= 0) this.versusBanner = null;
      }
      // Smash mode blast-zone ring-out checks!
      const isSmashCrusade = cfg.mode === 'smash' && cfg.smashKind === 'crusade';
      const isSmashRules = this.isSmashRules();
      if (isSmashRules) {
        const p1 = this.player;
        const p2 = this.player2;
        if (p1.x < -40 || p1.x > this.worldWidth + 40 || p1.y > this.worldHeight + 48 || p1.y < -90) {
          this.triggerVersusKO('p2');
          return;
        }
        if (p2 && (p2.x < -40 || p2.x > this.worldWidth + 40 || p2.y > this.worldHeight + 48 || p2.y < -90)) {
          this.triggerVersusKO('p1');
          return;
        }
        // Knock out Bosses past the 4-sided blast zone in Smash mode!
        if ((cfg.smashKind === 'boss' || (isSmashCrusade && Boolean(cfg.bossId))) && this.boss) {
          const b = this.boss;
          if (b.dead || b.x < -40 || b.x > this.worldWidth + 40 || b.y > this.worldHeight + 48 || b.y < -90) {
            b.dead = true;
            this.triggerVersusKO('p1');
            return;
          }
        }
        // Knock out non-dummy enemies in Smash mode!
        if (cfg.smashKind === 'enemy' || (isSmashCrusade && !cfg.bossId)) {
          const allOut =
            this.enemies.length > 0 &&
            this.enemies.every(
              (e) =>
                e.isDummy ||
                e.aiState === 'dead' ||
                e.x < -40 ||
                e.x > this.worldWidth + 40 ||
                e.y > this.worldHeight + 48 ||
                e.y < -90
            );
          if (allOut) {
            this.triggerVersusKO('p1');
            return;
          }
        }
      }
      // Victory checks for Practice / Crusade / CPU Watch enemy & boss modes
      const isDummyPractice =
        (cfg.mode === 'practice' && cfg.practiceKind === 'dummy') ||
        (cfg.mode === 'smash' && cfg.smashKind === 'dummy');
      if (!isDummyPractice) {
        if (cfg.mode === 'practice') {
          if (cfg.practiceKind === 'boss') {
            if (this.boss && this.boss.dead) this.triggerVersusKO('p1');
          } else {
            const alive = this.enemies.some((e) => e.aiState !== 'dead');
            if (!alive) this.triggerVersusKO('p1');
          }
        } else if (cfg.mode === 'crusade') {
          if (cfg.bossId) {
            if (this.boss && this.boss.dead) this.triggerVersusKO('p1');
          } else {
            const alive = this.enemies.some((e) => e.aiState !== 'dead');
            if (!alive) this.triggerVersusKO('p1');
          }
        } else if (cfg.mode === 'cpu_vs_cpu') {
          if (cfg.watchSubMode === 'boss' && this.boss && this.boss.dead) this.triggerVersusKO('p1');
          else if (cfg.watchSubMode === 'enemy' && !this.enemies.some((e) => e.aiState !== 'dead')) this.triggerVersusKO('p1');
        }
      }
      return;
    }

    if (this.versusPhase === 'ko') {
      this.versusTimer -= dt;
      if (this.versusTimer <= 0) {
        // Crusade sequential BO3 gauntlet (both classic & Smash Ring-Out!) through all 15 enemies + 3 bosses!
        if (cfg.mode === 'crusade' || (cfg.mode === 'smash' && cfg.smashKind === 'crusade')) {
          if (this.versusP2Wins >= cfg.roundsToWin) {
            this.versusPhase = 'done';
            this.versusWinner = 'p2';
            this.versusBanner = null;
            this.screen = 'VERSUS_RESULT';
            this.audio.sfxVictory();
            this.emitHud();
            return;
          }
          if (this.versusP1Wins >= cfg.roundsToWin) {
            if (this.crusadeIndex + 1 < VERSUS_CRUSADE_TOTAL) {
              this.crusadeIndex += 1;
              const nextEntry = getCrusadeEntry(this.crusadeIndex);
              if (nextEntry.kind === 'enemy') {
                cfg.enemyType = nextEntry.enemyType;
                cfg.bossId = undefined;
              } else {
                cfg.enemyType = undefined;
                cfg.bossId = nextEntry.bossId;
              }
              this.versusP1Wins = 0;
              this.versusP2Wins = 0;
              this.versusRound = 1;
              this.startVersusRound();
              return;
            }
            this.versusPhase = 'done';
            this.versusWinner = 'p1';
            this.versusBanner = null;
            this.screen = 'VERSUS_RESULT';
            this.audio.sfxVictory();
            this.emitHud();
            return;
          }
          this.versusRound += 1;
          this.startVersusRound();
          return;
        }

        if (this.versusP1Wins >= cfg.roundsToWin || this.versusP2Wins >= cfg.roundsToWin) {
          this.versusPhase = 'done';
          this.versusWinner = this.versusP1Wins >= cfg.roundsToWin ? 'p1' : 'p2';
          this.versusBanner = null;
          this.screen = 'VERSUS_RESULT';
          this.audio.sfxVictory();
          this.emitHud();
        } else {
          this.versusRound += 1;
          this.startVersusRound();
        }
      }
    }
  }

  private triggerVersusKO(winner: 'p1' | 'p2', notifyPeer = true): void {
    if (this.versusPhase === 'ko' || this.versusPhase === 'done') return;
    this.versusPhase = 'ko';
    this.versusTimer = 1.65;
    const isLocal2P = this.versusConfig?.mode === 'local_2p';
    const isWatch = this.versusConfig?.mode === 'cpu_vs_cpu';
    const isOnline = this.versusConfig?.mode === 'online';
    const isSmash = this.versusConfig?.mode === 'smash' || (isWatch && this.versusConfig?.watchSubMode === 'smash') || (isOnline && this.versusConfig?.onlineSubMode === 'smash');
    const tag = isSmash ? tx(this.lang, '击飞出界!', 'RING OUT!') : 'K.O.!';
    this.versusBanner =
      winner === 'p1'
        ? `${tag} ${isWatch ? 'CPU1' : tx(this.lang, '玩家1', 'P1')} ${tx(this.lang, '胜!', 'WINS!')}`
        : `${tag} ${isWatch ? 'CPU2' : isLocal2P ? tx(this.lang, '玩家2', 'P2') : isOnline ? tx(this.lang, '对手', 'PEER') : tx(this.lang, '对手', 'OPP')} ${tx(this.lang, '胜!', 'WINS!')}`;
    if (winner === 'p1') this.versusP1Wins += 1;
    else this.versusP2Wins += 1;

    if (notifyPeer && isOnline && this.onlineClient) {
      // Translate local winner ('p1' = me, 'p2' = peer) to canonical OnlineRole ('p1' | 'p2')
      const globalWinner: OnlineRole =
        this.onlineRole === 'p1' ? winner : winner === 'p1' ? 'p2' : 'p1';
      this.onlineClient.sendKO(globalWinner);
    }

    // Spawn death gore & splatter for the defeated fighter (with monochrome mask for CPU)!
    const pBank = getPlayerSprites();
    if (winner === 'p2') {
      const src = pBank.stand.ready ? pBank.stand.img : null;
      this.spawnDeathGore(src, 36, 36, this.player.x + this.player.w / 2, this.player.y + this.player.h / 2, this.player.y + this.player.h, '#dc2626', -1, 'melee', true);
      this.player.action = 'dead';
    } else if (this.player2) {
      const isMono = this.versusConfig?.mode !== 'local_2p' && !isOnline;
      const src = pBank.stand.ready ? (isMono ? pBank.getMonoMask(pBank.stand, 'stand') : pBank.stand.img) : null;
      this.spawnDeathGore(src, 36, 36, this.player2.x + this.player2.w / 2, this.player2.y + this.player2.h / 2, this.player2.y + this.player2.h, '#dc2626', 1, 'melee', true);
      this.player2.action = 'dead';
    }
    this.audio.sfxKill();
    this.audio.sfxBloodSplatter();
    this.hitstop = 0.08;
    this.shakeMag = 10;
    this.audio.sfxBossRoar();
    this.emitHud();
  }

  private damageFighter(f: PlayerState, id: 'p2', dmg: number, knockDir: 1 | -1, heavy: boolean): void {
    if (f.invulnTimer > 0 || f.action === 'dead' || this.versusPhase !== 'fight') return;

    // Online mode: relay hit to peer so victim stays authoritative for its own HP/knockback!
    if (this.versusConfig?.mode === 'online' && this.onlineClient) {
      this.onlineClient.sendHit(dmg, knockDir, heavy);
      f.hurtFlash = 0.14;
      this.hitstop = heavy ? 0.04 : 0.02;
      this.audio.sfxHit(heavy);
      this.spawnBurst(f.x + f.w / 2, f.y + f.h / 2, '#60a5fa', heavy ? 10 : 6, 95, 'spark');
      return;
    }

    // Smash Mode: convert damage to escalating knockback % instead of HP loss!
    if (this.versusConfig?.mode === 'smash' || (this.versusConfig?.mode === 'cpu_vs_cpu' && this.versusConfig?.watchSubMode === 'smash')) {
      const add = Math.max(6, Math.round(dmg * 1.15));
      f.knockbackPct = (f.knockbackPct ?? 0) + add;
      const mul = 1 + (f.knockbackPct ?? 0) / 55;
      f.invulnTimer = 0.24;
      f.hurtFlash = 0.16;
      f.action = 'hurt';
      f.actionTimer = Math.min(0.45, 0.16 + mul * 0.06);
      f.vx = knockDir * Math.min(540, 145 * mul * (heavy ? 1.2 : 1.0));
      f.vy = -Math.min(340, 115 * Math.sqrt(mul) * (heavy ? 1.15 : 1.0));
      this.hitstop = Math.min(0.08, 0.025 + mul * 0.01);
      this.shakeMag = Math.max(this.shakeMag, Math.min(11, 4 + mul * 2));
      this.audio.sfxHit(heavy || mul > 1.8);
      this.spawnText(f.x + f.w / 2, f.y - 6, `+${add}%`, '#60a5fa', heavy ? 1.25 : 1.05);
      this.spawnBurst(f.x + f.w / 2, f.y + f.h / 2, '#60a5fa', heavy ? 10 : 6, 95, 'spark');
      return;
    }

    f.hp -= dmg;
    f.invulnTimer = 0.36;
    f.hurtFlash = 0.14;
    f.action = 'hurt';
    f.actionTimer = heavy ? 0.22 : 0.15;
    f.vx = knockDir * (heavy ? 185 : 115);
    f.vy = heavy ? -160 : -95;
    this.hitstop = heavy ? 0.045 : 0.025;
    this.shakeMag = Math.max(this.shakeMag, heavy ? 7 : 4);
    this.audio.sfxHit(heavy);
    this.spawnText(f.x + f.w / 2, f.y - 6, `-${dmg}`, '#60a5fa', heavy ? 1.2 : 1.0);
    this.spawnBurst(f.x + f.w / 2, f.y + f.h / 2, '#60a5fa', heavy ? 10 : 6, 95, 'spark');

    if (f.hp <= 0) {
      f.hp = 0;
      f.action = 'dead';
      if (id === 'p2') this.triggerVersusKO('p1');
    }
  }

  private spendFighterStamina(f: PlayerState, cost: number): boolean {
    if (cost <= 0) return true;
    f.staminaShowTimer = 1.1;
    if (f.staminaExhausted || f.stamina < Math.min(cost, 8)) {
      f.staminaExhausted = true;
      return false;
    }
    f.stamina = Math.max(0, f.stamina - cost);
    if (f.stamina <= 0.5) f.staminaExhausted = true;
    f.staminaRegenDelay = 0.45;
    return true;
  }

  private tryFighterDash(f: PlayerState, who: 'p2'): void {
    if (f.dashCooldown > 0 || f.action === 'dead') return;
    if (!this.spendFighterStamina(f, 22)) return;
    f.action = 'dash';
    f.actionDuration = 0.2;
    f.actionTimer = 0.2;
    const diff = this.versusConfig?.mode === 'cpu_vs_cpu' ? (this.versusConfig.cpuP2Difficulty ?? this.versusConfig.difficulty) : this.versusConfig?.difficulty;
    const isInferno = diff === 'inferno' && this.versusConfig?.mode !== 'local_2p';
    f.dashCooldown = isInferno ? 0.44 : 0.62;
    f.invulnTimer = Math.max(f.invulnTimer, 0.28);
    f.vx = f.facing * 320;
    f.vy = 0;
    this.audio.sfxDash();
    this.spawnDust(f.x + f.w / 2, f.y + f.h, 5);
    void who;
  }

  private tryFighterAttack(f: PlayerState, who: 'p2', downHeld: boolean): void {
    if (f.action === 'dead' || f.action === 'hurt') return;
    if (downHeld && !f.onGround && f.action !== 'downSlash' && f.action !== 'dash') {
      f.action = 'downSlash';
      f.actionDuration = 0.52;
      f.actionTimer = 0.52;
      f.attackHitIds.clear();
      f.vy = Math.max(f.vy, 430);
      f.vx *= 0.25;
      this.audio.sfxDash();
      this.audio.sfxSwing(2);
      return;
    }
    if (f.action === 'attack1' || f.action === 'attack2') {
      f.attackQueued = true;
      return;
    }
    if (f.action === 'attack3' || f.action === 'skillWave' || f.action === 'skillSpin' || f.action === 'downSlash') {
      return;
    }
    const nextStep = f.comboWindow > 0 && f.comboStep < 2 ? f.comboStep + 1 : 0;
    this.startFighterAttackStep(f, nextStep);
    void who;
  }

  private startFighterAttackStep(f: PlayerState, step: number): void {
    f.comboStep = step;
    f.attackQueued = false;
    f.attackHitIds.clear();
    const durations = [0.22, 0.24, 0.32];
    f.action = step === 0 ? 'attack1' : step === 1 ? 'attack2' : 'attack3';
    f.actionDuration = durations[step];
    f.actionTimer = durations[step];
    f.comboWindow = 0.56;

    // Auto-chase toward P1 just like player controls!
    const p1 = this.player;
    const dx = p1.x + p1.w / 2 - (f.x + f.w / 2);
    const dy = Math.abs(p1.y - f.y);
    if (dy < 46 && Math.abs(dx) < 120 && Math.abs(dx) > 8) {
      f.facing = dx >= 0 ? 1 : -1;
      const gap = Math.max(0, Math.abs(dx) - 24);
      f.vx = f.facing * Math.min(315, Math.max(98, gap * 8.0));
    } else {
      f.vx = f.facing * (step === 2 ? 135 : 75);
    }

    this.audio.sfxSwing(step);
    this.slashes.push({
      x: f.x + f.w / 2 + f.facing * (step === 2 ? 18 : 13),
      y: f.y + f.h * 0.48,
      facing: f.facing,
      radius: step === 2 ? 32 : step === 1 ? 26 : 23,
      kind: step === 0 ? 'slash1' : step === 1 ? 'slash2' : 'slash3',
      color: this.versusConfig?.mode === 'local_2p' ? '#60a5fa' : '#f8fafc',
      life: step === 2 ? 0.22 : 0.16,
      maxLife: step === 2 ? 0.22 : 0.16,
    });
  }

  private tryFighterSkillWave(f: PlayerState, who: 'p2'): void {
    if (f.action === 'dead') return;
    if (!this.spendFighterStamina(f, 32)) return;
    f.action = 'skillWave';
    f.actionDuration = 0.24;
    f.actionTimer = 0.24;
    f.vx = -f.facing * 26;
    this.audio.sfxSkill();
    const diff = this.versusConfig?.mode === 'cpu_vs_cpu' ? (this.versusConfig.cpuP2Difficulty ?? this.versusConfig.difficulty) : this.versusConfig?.difficulty;
    const diffMul = this.versusConfig?.mode !== 'local_2p' && diff === 'inferno' ? 1.25 : diff === 'hard' ? 1.1 : 1.0;
    this.projectiles.push({
      id: this.nextId++,
      x: f.x + f.w / 2 + f.facing * 14,
      y: f.y + f.h * 0.48,
      vx: f.facing * 275,
      vy: 0,
      r: 12,
      damage: Math.round(28 * diffMul),
      fromPlayer: false,
      owner: who,
      life: 1.0,
      maxLife: 1.0,
      color: this.versusConfig?.mode === 'local_2p' ? '#60a5fa' : '#f8fafc',
      glow: '#dbeafe',
      kind: 'wave',
      hitIds: new Set(),
    });
  }

  private tryFighterSkillSpin(f: PlayerState, who: 'p2'): void {
    if (f.action === 'dead') return;
    if (!this.spendFighterStamina(f, 44)) return;
    f.action = 'skillSpin';
    f.actionDuration = 0.42;
    f.actionTimer = 0.42;
    f.attackHitIds.clear();
    f.invulnTimer = Math.max(f.invulnTimer, 0.26);
    this.audio.sfxSkill();
    this.slashes.push({
      x: f.x + f.w / 2,
      y: f.y + f.h * 0.5,
      facing: f.facing,
      radius: 44,
      kind: 'spin',
      color: this.versusConfig?.mode === 'local_2p' ? '#60a5fa' : '#f8fafc',
      life: 0.42,
      maxLife: 0.42,
    });
    void who;
  }

  /** Input-reading CPU Fighter AI (Easy=normal, Normal=hard, Hard=inferno restored to full peak strength!) */
  private updateCpuFighter(f: PlayerState, dt: number, who: 'p1' | 'p2' = 'p2'): { moveDir: -1 | 0 | 1 } {
    const isP1 = who === 'p1';
    const isSmash =
      this.versusConfig?.mode === 'smash' ||
      (this.versusConfig?.mode === 'cpu_vs_cpu' && this.versusConfig?.watchSubMode === 'smash');
    const diff =
      this.versusConfig?.mode === 'cpu_vs_cpu'
        ? (isP1
            ? (this.versusConfig.cpuP1Difficulty ?? this.versusConfig.difficulty)
            : (this.versusConfig.cpuP2Difficulty ?? this.versusConfig.difficulty))
        : (this.versusConfig?.difficulty ?? 'normal');
    // Tiered AI tuning:
    // - normal ("简单"/Easy): keep current gentle Smash/low difficulty
    // - hard ("普通"/Normal): solid mid-tier between Easy and Hard
    // - inferno ("困难"/Hard): restored peak Inferno input-reading AI!
    const isInfernoTier = diff === 'inferno';
    const nerfSmash = isSmash && this.versusConfig?.mode !== 'cpu_vs_cpu' && !isInfernoTier;
    const reactionCadence = nerfSmash
      ? (diff === 'hard' ? 0.19 : 0.36)
      : (diff === 'inferno' ? 0.045 : diff === 'hard' ? 0.13 : 0.30);
    const deflectChance = nerfSmash
      ? (diff === 'hard' ? 0.36 : 0.07)
      : (diff === 'inferno' ? 0.94 : diff === 'hard' ? 0.56 : 0.12);
    const dodgeChance = nerfSmash
      ? (diff === 'hard' ? 0.32 : 0.06)
      : (diff === 'inferno' ? 0.94 : diff === 'hard' ? 0.56 : 0.12);
    const skillChance = nerfSmash
      ? (diff === 'hard' ? 0.36 : 0.12)
      : (diff === 'inferno' ? 0.90 : diff === 'hard' ? 0.55 : 0.18);
    const diveChance = nerfSmash
      ? (diff === 'hard' ? 0.32 : 0.08)
      : (diff === 'inferno' ? 0.82 : diff === 'hard' ? 0.48 : 0.14);

    // Resolve target entity (P1 targets P2 / Boss / Enemy in watch mode; P2 targets P1)
    let tgtX = this.player.x + this.player.w / 2;
    let tgtY = this.player.y + this.player.h / 2;
    let tgtAction: string = this.player.action;
    if (isP1) {
      if (this.player2 && this.player2.action !== 'dead') {
        tgtX = this.player2.x + this.player2.w / 2;
        tgtY = this.player2.y + this.player2.h / 2;
        tgtAction = this.player2.action;
      } else if (this.boss && !this.boss.dead) {
        tgtX = this.boss.x + this.boss.w / 2;
        tgtY = this.boss.y + this.boss.h / 2;
        tgtAction = this.boss.pattern;
      } else {
        const alive = this.enemies.find((e) => e.aiState !== 'dead');
        if (alive) {
          tgtX = alive.x + alive.w / 2;
          tgtY = alive.y + alive.h / 2;
          tgtAction = alive.aiState;
        }
      }
    }

    const dx = tgtX - (f.x + f.w / 2);
    const dy = tgtY - (f.y + f.h / 2);
    const absDx = Math.abs(dx);
    const dirToTgt: 1 | -1 = dx >= 0 ? 1 : -1;

    const doDash = () => {
      if (isP1) this.tryDash();
      else this.tryFighterDash(f, 'p2');
    };
    const doAttack = (downHeld: boolean) => {
      if (isP1) {
        if (downHeld && !f.onGround) {
          this.keys.add('KeyS');
          this.tryAttack();
          this.keys.delete('KeyS');
        } else {
          this.tryAttack();
        }
      } else {
        this.tryFighterAttack(f, 'p2', downHeld);
      }
    };
    const doWave = () => {
      if (isP1) this.trySkillWave();
      else this.tryFighterSkillWave(f, 'p2');
    };
    const doSpin = () => {
      if (isP1) this.trySkillSlam();
      else this.tryFighterSkillSpin(f, 'p2');
    };

    const getDesired = (): -1 | 0 | 1 => (isP1 ? this.cpuP1DesiredDir : this.cpuDesiredDir);
    const setDesired = (v: -1 | 0 | 1) => {
      if (isP1) this.cpuP1DesiredDir = v;
      else this.cpuDesiredDir = v;
    };

    // 0. Smash Offstage Recovery Priority (weaker in Smash vs human so ring-outs feel rewarding!)
    const recoveryMargin = nerfSmash ? 72 : 92;
    if (isSmash && (f.x < recoveryMargin || f.x > this.worldWidth - recoveryMargin || f.y > 206)) {
      const backDir: 1 | -1 = f.x < this.worldWidth / 2 ? 1 : -1;
      f.facing = backDir;
      setDesired(backDir);
      if (f.y > (nerfSmash ? 202 : 192) && f.jumpsLeft > 0) f.jumpBuffer = 0.14;
      if (!nerfSmash && Math.abs(f.x - this.worldWidth / 2) > 165 && f.dashCooldown <= 0) {
        doDash();
      }
      return { moveDir: backDir };
    }

    // Anti-stuck detection
    const lastX = isP1 ? this.cpuP1LastX : this.cpuLastX;
    let stuckTimer = isP1 ? this.cpuP1StuckTimer : this.cpuStuckTimer;
    if (Math.abs(f.x - lastX) < 1.2 && f.onGround) {
      stuckTimer += dt;
      if (stuckTimer > 0.4) {
        f.jumpBuffer = 0.13;
        stuckTimer = 0;
      }
    } else {
      stuckTimer = 0;
    }
    if (isP1) {
      this.cpuP1StuckTimer = stuckTimer;
      this.cpuP1LastX = f.x;
    } else {
      this.cpuStuckTimer = stuckTimer;
      this.cpuLastX = f.x;
    }

    // 1. Reactive projectile DEFLECT with sword attack (or dash/jump dodge)!
    for (const pr of this.projectiles) {
      const hostile = isP1 ? (pr.owner !== 'p1' && !pr.fromPlayer) : pr.owner === 'p1';
      if (hostile && Math.abs(pr.y - (f.y + f.h / 2)) < 28) {
        const incoming = (pr.vx > 0 && pr.x < f.x) || (pr.vx < 0 && pr.x > f.x);
        const dist = Math.abs(pr.x - (f.x + f.w / 2));
        if (incoming && dist < 56) {
          f.facing = pr.x < f.x + f.w / 2 ? -1 : 1;
          if (Math.random() < deflectChance) {
            doAttack(false);
            return { moveDir: getDesired() };
          }
          if (f.dashCooldown <= 0 && Math.random() < dodgeChance) {
            doDash();
          } else if (f.onGround) {
            f.jumpBuffer = 0.13;
          }
          break;
        }
      }
    }

    // 2. Input-reading think tick
    let thinkTimer = isP1 ? this.cpuP1ThinkTimer : this.cpuThinkTimer;
    thinkTimer -= dt;
    if (thinkTimer <= 0) {
      thinkTimer = reactionCadence + Math.random() * 0.06;
      if (!isP1) {
        this.cpuHoldJump = false;
        this.cpuWantDrop = false;
      }

      const tgtAttacking =
        tgtAction === 'attack1' ||
        tgtAction === 'attack2' ||
        tgtAction === 'attack3' ||
        tgtAction === 'skillSpin' ||
        tgtAction === 'downSlash' ||
        tgtAction === 'telegraph';
      const tgtRecovery =
        tgtAction === 'attack3' ||
        tgtAction === 'skillWave' ||
        tgtAction === 'hurt' ||
        tgtAction === 'recover';

      // Input-read melee swing: dash through behind & immediately punish OR jump-dive punish!
      if (tgtAttacking && absDx < 66 && Math.abs(dy) < 42) {
        if (f.dashCooldown <= 0 && Math.random() < dodgeChance) {
          f.facing = absDx < 42 ? dirToTgt : ((-dirToTgt) as 1 | -1);
          doDash();
          setDesired(dirToTgt);
          if (isP1) this.cpuP1ThinkTimer = thinkTimer;
          else this.cpuThinkTimer = thinkTimer;
          return { moveDir: getDesired() };
        }
        if (f.onGround && Math.random() < (nerfSmash ? 0.28 : 0.65)) {
          f.jumpBuffer = 0.13;
        }
      }

      // Whiff punish!
      if (tgtRecovery && absDx < 62 && Math.abs(dy) < 36) {
        f.facing = dirToTgt;
        doAttack(false);
        setDesired(dirToTgt);
        if (isP1) this.cpuP1ThinkTimer = thinkTimer;
        else this.cpuThinkTimer = thinkTimer;
        return { moveDir: getDesired() };
      }

      // Wall recovery: kick away from arena walls
      if (!isSmash && !f.onGround && f.wallDir !== 0 && f.y < 200) {
        f.jumpBuffer = 0.13;
        setDesired((-f.wallDir) as 1 | -1);
        if (isP1) this.cpuP1ThinkTimer = thinkTimer;
        else this.cpuThinkTimer = thinkTimer;
        return { moveDir: getDesired() };
      }

      // Aerial down-slash dive when positioned above target!
      if (!f.onGround && dy > 22 && absDx < 52 && Math.random() < diveChance) {
        doAttack(true);
      }

      // Close range mix-ups: Spin slash or 3-hit combo!
      if (absDx < 48 && Math.abs(dy) < 36) {
        f.facing = dirToTgt;
        if (!f.staminaExhausted && f.stamina >= 44 && Math.random() < skillChance * 0.78) {
          doSpin();
        } else {
          doAttack(false);
        }
        setDesired(absDx > 24 ? dirToTgt : 0);
      } else if (absDx > 72 && absDx < 300 && Math.abs(dy) < 38 && !f.staminaExhausted && f.stamina >= 32 && Math.random() < skillChance) {
        // Mid/long range sword wave pressure
        f.facing = dirToTgt;
        doWave();
        setDesired(dirToTgt);
      } else {
        // Approach / platform pursuit
        setDesired(dirToTgt);
        if (dy < -32 && (f.onGround || f.jumpsLeft > 0) && Math.random() < 0.78) {
          f.jumpBuffer = 0.13;
          if (!isP1) this.cpuHoldJump = true;
        } else if (absDx < 100 && absDx > 52 && Math.random() < (nerfSmash ? 0.14 : 0.34) && f.dashCooldown <= 0) {
          f.facing = dirToTgt;
          doDash();
        }
      }
    }
    if (isP1) this.cpuP1ThinkTimer = thinkTimer;
    else this.cpuThinkTimer = thinkTimer;

    return { moveDir: getDesired() };
  }

  private updatePlayer2(dt: number): void {
    const f = this.player2;
    if (!f) return;
    f.animTime += dt;
    f.dashCooldown = Math.max(0, f.dashCooldown - dt);
    f.invulnTimer = Math.max(0, f.invulnTimer - dt);
    f.hurtFlash = Math.max(0, f.hurtFlash - dt);
    f.skill1Cd = Math.max(0, f.skill1Cd - dt);
    f.skill2Cd = Math.max(0, f.skill2Cd - dt);
    f.comboWindow = Math.max(0, f.comboWindow - dt);
    f.jumpBuffer = Math.max(0, f.jumpBuffer - dt);
    f.wallJumpLock = Math.max(0, f.wallJumpLock - dt);

    // P2 / CPU Stamina wheel regen (matches P1!)
    if (f.staminaRegenDelay > 0) {
      f.staminaRegenDelay -= dt;
    } else if (f.stamina < f.maxStamina) {
      f.stamina = Math.min(f.maxStamina, f.stamina + dt * 42);
      if (f.staminaExhausted && f.stamina >= f.maxStamina * 0.25) {
        f.staminaExhausted = false;
      }
      if (f.stamina >= f.maxStamina) f.staminaShowTimer = 0.6;
    } else if ((f.staminaShowTimer ?? 0) > 0) {
      f.staminaShowTimer = Math.max(0, (f.staminaShowTimer ?? 0) - dt);
    }

    for (let i = f.afterimages.length - 1; i >= 0; i--) {
      f.afterimages[i].alpha -= dt * 4.5;
      if (f.afterimages[i].alpha <= 0) f.afterimages.splice(i, 1);
    }

    if (f.action === 'dead') {
      f.vx *= 0.85;
      this.applySolidPhysics(f, dt);
      return;
    }

    let moveDir = 0;
    if (this.versusConfig?.mode === 'local_2p') {
      const left = this.keys.has('ArrowLeft');
      const right = this.keys.has('ArrowRight');
      moveDir = (right ? 1 : 0) - (left ? 1 : 0);
    } else {
      moveDir = this.updateCpuFighter(f, dt).moveDir;
    }
    void this.cpuHoldJump;
    void this.cpuWantDrop;

    const p2Diff =
      this.versusConfig?.mode === 'cpu_vs_cpu'
        ? (this.versusConfig.cpuP2Difficulty ?? this.versusConfig.difficulty)
        : this.versusConfig?.difficulty;
    const maxSpeed = this.versusConfig?.mode !== 'local_2p' && p2Diff === 'inferno' ? 186 : 168;
    const lockedAction =
      f.action === 'attack1' ||
      f.action === 'attack2' ||
      f.action === 'attack3' ||
      f.action === 'downSlash' ||
      f.action === 'dash' ||
      f.action === 'skillWave' ||
      f.action === 'skillSpin' ||
      f.action === 'hurt';

    if (f.action === 'dash' || f.action === 'skillSpin' || f.action === 'attack3' || f.action === 'downSlash') {
      if (Math.random() < 0.55) {
        f.afterimages.push({
          x: f.x + f.w / 2,
          y: f.y + f.h,
          facing: f.facing,
          alpha: 0.85,
          color: this.versusConfig?.mode === 'local_2p' ? '#60a5fa' : '#f8fafc',
          action: f.action,
        });
      }
    }

    const p1 = this.player;
    const diffAtkMul = this.versusConfig?.mode !== 'local_2p' ? (p2Diff === 'inferno' ? 1.22 : p2Diff === 'hard' ? 1.08 : 0.88) : 1.0;

    if (lockedAction) {
      f.actionTimer -= dt;
      if (f.action === 'attack1' || f.action === 'attack2' || f.action === 'attack3') {
        const prog = 1 - f.actionTimer / f.actionDuration;
        f.vx *= prog < 0.34 ? 0.88 : 0.76;
        if (prog >= 0.1 && prog <= 0.78) {
          const isFin = f.action === 'attack3';
          const reach = isFin ? 44 : 36;
          const hx = f.facing === 1 ? f.x + f.w - 4 : f.x - reach + 4;
          this.deflectProjectilesForFighter(f, 'p2', hx, f.y - 4, reach, f.h + 10);
          if (!f.attackHitIds.has('p1')) {
            if (p1.x + p1.w > hx && p1.x < hx + reach && p1.y + p1.h > f.y - 4 && p1.y < f.y + f.h + 8) {
              f.attackHitIds.add('p1');
              f.energy = Math.min(f.maxEnergy, f.energy + (isFin ? 20 : 13));
              this.damagePlayer(Math.round(22 * (isFin ? 1.45 : 1.0) * diffAtkMul), f.facing);
            }
          }
        }
      } else if (f.action === 'downSlash') {
        if (!f.attackHitIds.has('dive_slam')) {
          f.vy = Math.max(f.vy, 430);
          if (moveDir !== 0 && f.wallJumpLock <= 0) f.vx += (moveDir * maxSpeed * 0.48 - f.vx) * Math.min(1, dt * 6);
          else f.vx *= 0.9;
          this.deflectProjectilesForFighter(f, 'p2', f.x - 10, f.y + 4, f.w + 20, f.h + 18);
          if (!f.attackHitIds.has('p1_dive') && Math.abs(p1.x + p1.w / 2 - (f.x + f.w / 2)) < 26 && Math.abs(p1.y + p1.h / 2 - (f.y + f.h / 2)) < 32) {
            f.attackHitIds.add('p1_dive');
            f.energy = Math.min(f.maxEnergy, f.energy + 14);
            this.damagePlayer(Math.round(28 * diffAtkMul), p1.x >= f.x ? 1 : -1);
          }
        } else {
          f.vx *= 0.78;
        }
      } else if (f.action === 'skillSpin') {
        if (moveDir !== 0) f.vx += (moveDir * maxSpeed * 0.7 - f.vx) * Math.min(1, dt * 10);
        if (!f.onGround) f.vy = Math.min(f.vy, 30);
        const prog = 1 - f.actionTimer / f.actionDuration;
        this.deflectProjectilesForFighter(f, 'p2', f.x - 52, f.y - 42, f.w + 104, f.h + 84);
        if ((prog >= 0.1 && !f.attackHitIds.has('s1')) || (prog >= 0.56 && !f.attackHitIds.has('s2'))) {
          f.attackHitIds.add(prog < 0.5 ? 's1' : 's2');
          if (Math.hypot(p1.x + p1.w / 2 - (f.x + f.w / 2), p1.y + p1.h / 2 - (f.y + f.h / 2)) < 62) {
            this.damagePlayer(Math.round(26 * diffAtkMul), p1.x >= f.x ? 1 : -1);
          }
        }
      }
      if (f.actionTimer <= 0) {
        if ((f.action === 'attack1' || f.action === 'attack2') && f.attackQueued) {
          this.startFighterAttackStep(f, f.comboStep + 1);
        } else {
          f.action = f.onGround ? 'idle' : 'fall';
        }
      }
    } else if (f.wallJumpLock <= 0) {
      if (moveDir !== 0) {
        f.facing = moveDir as 1 | -1;
        f.vx += (moveDir * maxSpeed - f.vx) * Math.min(1, dt * 16);
      } else {
        f.vx *= f.onGround ? 0.74 : 0.92;
        if (Math.abs(f.vx) < 2) f.vx = 0;
      }
    }

    if (f.onGround) {
      f.coyoteTimer = 0.11;
      f.jumpsLeft = 1;
    } else {
      f.coyoteTimer = Math.max(0, f.coyoteTimer - dt);
    }

    if (f.jumpBuffer > 0 && (!lockedAction || f.action === 'wallSlide')) {
      if (f.coyoteTimer > 0) {
        f.vy = -288;
        f.onGround = false;
        f.coyoteTimer = 0;
        f.jumpBuffer = 0;
        f.jumpsLeft = 1;
        this.audio.sfxJump(false);
      } else if (f.wallDir !== 0) {
        const kickDir = (-f.wallDir) as 1 | -1;
        f.facing = kickDir;
        f.vx = kickDir * 198;
        f.vy = -270;
        f.wallJumpLock = 0.14;
        f.jumpBuffer = 0;
        f.action = 'jump';
        this.audio.sfxJump(true);
      } else if (f.jumpsLeft > 0) {
        f.vy = -260;
        f.jumpsLeft -= 1;
        f.jumpBuffer = 0;
        this.audio.sfxJump(true);
      }
    }

    this.applySolidPhysics(f, dt);

    if (f.action === 'downSlash' && f.onGround && !f.attackHitIds.has('dive_slam')) {
      f.attackHitIds.add('dive_slam');
      f.actionTimer = 0.12;
      const cx = f.x + f.w / 2;
      const by = f.y + f.h;
      this.shakeMag = Math.max(this.shakeMag, 5.5);
      this.audio.sfxBombExplode();
      this.spawnBurst(cx, by - 4, this.versusConfig?.mode === 'local_2p' ? '#60a5fa' : '#f8fafc', 12, 100, 'shard');
      for (const dir of [-1, 1] as const) {
        this.projectiles.push({
          id: this.nextId++,
          x: cx + dir * 10,
          y: by - 10,
          vx: dir * 210,
          vy: 0,
          r: 8,
          damage: Math.round(18 * diffAtkMul),
          fromPlayer: false,
          owner: 'p2',
          life: 0.44,
          maxLife: 0.44,
          color: this.versusConfig?.mode === 'local_2p' ? '#60a5fa' : '#f8fafc',
          glow: '#dbeafe',
          kind: 'wave',
          hitIds: new Set(),
        });
      }
    }

    if (!f.onGround && f.wallDir !== 0 && f.vy > 0 && !lockedAction) {
      f.vy = Math.min(f.vy, 72);
      f.action = 'wallSlide';
    } else if (!lockedAction) {
      if (!f.onGround) f.action = f.vy < 0 ? 'jump' : 'fall';
      else if (Math.abs(f.vx) > 20) f.action = 'run';
      else f.action = 'idle';
    }
  }

  // =========================================================================
  // HELPERS
  // =========================================================================

  private spawnCoins(x: number, y: number, count: number, val: number): void {
    for (let i = 0; i < count; i++) {
      this.loot.push({
        id: this.nextId++,
        x,
        y,
        vx: (Math.random() - 0.5) * 90,
        vy: -110 - Math.random() * 60,
        kind: 'coin',
        value: val,
        life: 16,
        bobOffset: Math.random() * 6,
      });
    }
  }

  private spawnDust(x: number, y: number, count: number): void {
    this.spawnBurst(x, y, '#d6cfc2', count, 48, 'dust');
  }

  private spawnBurst(x: number, y: number, color: string, count: number, spd: number, kind: Particle['kind']): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = spd * (0.4 + Math.random() * 0.7);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 25,
        size: 2.5 + Math.random() * 2,
        color,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.55,
        gravity: kind === 'heal' ? -20 : 180,
        kind,
      });
    }
  }

  private spawnText(x: number, y: number, text: string, color: string, scale = 1): void {
    this.texts.push({ x, y, vy: -36, text, color, life: 0.85, maxLife: 0.85, scale });
  }

  private showNotice(text: string, accent: string): void {
    this.notice = { id: this.nextId++, text, accent };
    this.noticeTimer = 3.2;
  }

  private draw(): void {
    this.renderer.render(
      this.ctx,
      this.viewW,
      this.viewH,
      {
        stage: this.stage,
        currentRoomId: this.currentRoomId,
        currentBiome: this.currentBiome,
        currentPreviewImage: this.currentPreviewImage,
        worldWidth: this.worldWidth,
        platforms: this.platforms,
        hazards: this.hazards,
        doors: this.doors,
        bombableWalls: this.bombableWalls,
        pushBlocks: this.pushBlocks,
        plates: this.plates,
        gates: this.gates,
        crystalToggles: this.crystalToggles,
        levers: this.levers,
        marioBlocks: this.marioBlocks,
        marioPipes: this.marioPipes,
        flagpole: this.flagpole,
        axes: this.axes,
        npcs: this.npcs,
        goals: this.goals,
        bombs: this.bombs,
        boomerang: this.boomerang,
        remoteBoomerang: this.remoteBoomerang,
        flagProgress: this.flagProgress,
        roomFade: this.roomFade,
        player: this.player,
        enemies: this.enemies,
        boss: this.boss,
        props: this.props,
        checkpoints: this.checkpoints,
        seals: this.seals,
        projectiles: this.projectiles,
        loot: this.loot,
        particles: this.particles,
        slashes: this.slashes,
        texts: this.texts,
        camX: this.camX,
        camY: this.camY,
        shakeX: this.shakeX,
        shakeY: this.shakeY,
        time: this.time,
        bladeColor: this.stats.bladeColor,
        bossLocked: this.bossLocked,
        bossGateOpen: true,
        ambientParticles: this.ambientParticles,
        player2: this.player2,
        p1Tag: this.versusConfig
          ? (this.versusConfig.mode === 'cpu_vs_cpu' ? 'CPU1' : this.versusConfig.mode === 'online' ? tx(this.lang, '你', 'YOU') : 'P1')
          : undefined,
        p2Tag: this.versusConfig
          ? (this.versusConfig.mode === 'local_2p' ? 'P2' : this.versusConfig.mode === 'cpu_vs_cpu' ? 'CPU2' : this.versusConfig.mode === 'online' ? tx(this.lang, '对手', 'PEER') : 'CPU')
          : undefined,
        p2TagColor: this.versusConfig && (this.versusConfig.mode === 'cpu_fighter' || this.versusConfig.mode === 'cpu_vs_cpu' || this.versusConfig.mode === 'smash') ? '#ef4444' : '#60a5fa',
        p2Tint: '#3b82f6',
        p2Mono: Boolean(this.versusConfig && this.versusConfig.mode !== 'local_2p' && this.versusConfig.mode !== 'online'),
        hidePlayer: this.hidePlayer,
        isSmash: this.versusConfig?.mode === 'smash' || (this.versusConfig?.mode === 'cpu_vs_cpu' && this.versusConfig?.watchSubMode === 'smash') || (this.versusConfig?.mode === 'online' && this.versusConfig?.onlineSubMode === 'smash'),
        bloodStains: this.bloodStains,
        bloodDrops: this.bloodDrops,
        gibs: this.gibs,
        hideDeadBody: true,
      },
      this.renderScale
    );
  }

  private emitHud(): void {
    const p = this.player;
    const mainEnemiesCount = this.stage.mainRoom.elements.filter((el) => el.kind === 'enemy').length;
    let versusSnap = null;
    if (this.versusConfig) {
      const cfg = this.versusConfig;
      let p2Hp = 0;
      let p2MaxHp = 1;
      let p2Energy = 0;
      let p2KnockbackPct = 0;
      const isDummy =
        (cfg.mode === 'practice' && cfg.practiceKind === 'dummy') ||
        (cfg.mode === 'smash' && cfg.smashKind === 'dummy');
      const isSmash =
        cfg.mode === 'smash' ||
        (cfg.mode === 'cpu_vs_cpu' && cfg.watchSubMode === 'smash') ||
        (cfg.mode === 'online' && cfg.onlineSubMode === 'smash');
      if (this.player2) {
        p2Hp = Math.max(0, Math.round(this.player2.hp));
        p2MaxHp = this.player2.maxHp;
        p2Energy = Math.round(this.player2.energy);
        p2KnockbackPct = Math.round(this.player2.knockbackPct ?? 0);
      } else if (
        this.boss &&
        ((cfg.mode === 'practice' && cfg.practiceKind === 'boss') ||
          (cfg.mode === 'smash' && (cfg.smashKind === 'boss' || (cfg.smashKind === 'crusade' && Boolean(cfg.bossId)))) ||
          (cfg.mode === 'crusade' && Boolean(cfg.bossId)) ||
          (cfg.mode === 'cpu_vs_cpu' && cfg.watchSubMode === 'boss'))
      ) {
        p2Hp = Math.max(0, Math.round(this.boss.hp));
        p2MaxHp = this.boss.maxHp;
        p2KnockbackPct = Math.round(this.boss.knockbackPct ?? 0);
      } else if (cfg.mode === 'practice' || cfg.mode === 'crusade' || cfg.mode === 'smash' || cfg.mode === 'cpu_vs_cpu') {
        p2Hp = this.enemies.reduce((s, e) => s + Math.max(0, Math.round(e.hp)), 0);
        p2MaxHp = Math.max(1, this.enemies.reduce((s, e) => s + e.maxHp, 0));
        if (this.enemies[0]) p2KnockbackPct = Math.round(this.enemies[0].knockbackPct ?? 0);
      }
      // Trim 3s rolling DPS window for dummy
      const cutoff = this.time - 3.0;
      while (this.dummyDmgWindow.length > 0 && this.dummyDmgWindow[0].t < cutoff) {
        this.dummyDmgWindow.shift();
      }
      const winSum = this.dummyDmgWindow.reduce((s, x) => s + x.dmg, 0);
      const dummyDps = Math.round(winSum / 3.0);

      versusSnap = {
        mode: cfg.mode,
        difficulty: cfg.difficulty,
        arenaName: localizeArenaName(this.lang, cfg.arenaId, this.stage.mainRoom.name),
        round: this.versusRound,
        roundsToWin: cfg.roundsToWin,
        p1Wins: this.versusP1Wins,
        p2Wins: this.versusP2Wins,
        opponentName: getVersusOpponentName(cfg, this.lang),
        p2Hp,
        p2MaxHp,
        p2Energy,
        p2MaxEnergy: 100,
        p2KnockbackPct,
        isSmash,
        isDummy,
        isWatch: cfg.mode === 'cpu_vs_cpu',
        isOnline: cfg.mode === 'online',
        onlineRoomCode: cfg.onlineRoomCode,
        dummyTotalDmg: this.dummyTotalDmg,
        dummyLastDmg: this.dummyLastDmg,
        dummyDps,
        crusadeIndex: (cfg.mode === 'crusade' || (cfg.mode === 'smash' && cfg.smashKind === 'crusade')) ? this.crusadeIndex + 1 : undefined,
        crusadeTotal: (cfg.mode === 'crusade' || (cfg.mode === 'smash' && cfg.smashKind === 'crusade')) ? VERSUS_CRUSADE_TOTAL : undefined,
        banner: this.versusBanner,
        winner: this.versusWinner,
      };
    }

    this.onHudUpdate({
      screen: this.screen,
      stageIndex: this.stageIndex,
      totalStages: STAGES.length,
      stageName: localizeStageName(this.lang, this.stage.id, this.stage.name),
      stageSubtitle: localizeStageSubtitle(this.lang, this.stage.id, this.stage.subtitle),
      genre: this.stage.genre,
      roomName: localizeRoomName(this.lang, this.currentZoneName),
      allowDoubleJump: true,
      allowWallJump: true,
      isCustomTest: this.isCustomTest,
      versus: versusSnap,
      hp: Math.round(p.hp),
      maxHp: p.maxHp,
      knockbackPct: Math.round(p.knockbackPct ?? 0),
      energy: Math.round(p.energy),
      maxEnergy: p.maxEnergy,
      stamina: Math.round(p.stamina),
      maxStamina: p.maxStamina,
      parryBuff: p.parryBuffTimer > 0,
      potions: p.potions,
      maxFlasks: p.maxFlasks,
      smallKeys: p.smallKeys,
      hasBossKey: p.hasBossKey,
      hasBoomerang: p.hasBoomerang,
      hasBombs: p.hasBombs,
      bombs: p.bombs,
      maxBombs: p.maxBombs,
      boomerangReady: !this.boomerang.active && p.boomerangCd <= 0,
      marioPower: p.marioPower,
      starTimer: p.starTimer,
      nearPrompt: this.nearPrompt,
      coins: this.save.coins,
      score: this.score,
      comboCount: this.comboCount,
      comboTimer: this.comboTimer,
      elapsed: this.elapsed,
      progress: Math.max(0, Math.min(1, p.x / Math.max(1, this.worldWidth - 200))),
      defeatedCount: this.defeatedCount,
      totalEnemies: mainEnemiesCount,
      sealsLit: 0,
      totalSeals: 0,
      heartContainers: this.save.heartContainers ?? 0,
      skill1Cd: p.skill1Cd,
      skill1MaxCd: 6.5,
      skill2Cd: p.skill2Cd,
      skill2MaxCd: 10.0,
      dashCd: p.dashCooldown,
      boss:
        this.boss && this.boss.active && !this.boss.dead
          ? {
              name: localizeBossName(this.lang, this.boss.id, this.boss.name),
              title: localizeBossTitle(this.lang, this.boss.id, this.boss.title),
              hp: Math.round(this.boss.hp),
              maxHp: this.boss.maxHp,
              phase: this.boss.phase,
              maxPhases: this.boss.maxPhases,
              eyeExposed: this.boss.eyeExposed,
            }
          : null,
      muted: this.audio.isMuted(),
      notice: this.notice,
      checkpointSaved: this.checkpointSaved,
      stats: this.stats,
      soulTrial: this.soulTrial,
    });
  }

  private screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / Math.max(1, rect.width);
    const scaleY = this.canvas.height / Math.max(1, rect.height);
    const vx = ((clientX - rect.left) * scaleX) / Math.max(0.001, this.renderScale);
    const vy = ((clientY - rect.top) * scaleY) / Math.max(0.001, this.renderScale);
    return {
      x: vx + this.camX - this.shakeX,
      y: vy + this.camY - this.shakeY,
    };
  }

  private handleCanvasPointerDown(e: PointerEvent): void {
    if (this.screen !== 'PLAYING') return;
    const pt = this.screenToWorld(e.clientX, e.clientY);
    for (const en of this.enemies) {
      if (!en.isDummy || en.aiState === 'dead') continue;
      if (pt.x >= en.x - 10 && pt.x <= en.x + en.w + 10 && pt.y >= en.y - 10 && pt.y <= en.y + en.h + 10) {
        this.draggingDummyId = en.id;
        this.dragOffsetX = pt.x - en.x;
        this.dragOffsetY = pt.y - en.y;
        en.vx = 0;
        en.vy = 0;
        this.canvas.style.cursor = 'grabbing';
        e.preventDefault();
        return;
      }
    }
  }

  private handleCanvasPointerMove(e: PointerEvent): void {
    if (this.screen !== 'PLAYING') return;
    const pt = this.screenToWorld(e.clientX, e.clientY);
    if (this.draggingDummyId) {
      const en = this.enemies.find((x) => x.id === this.draggingDummyId);
      if (en) {
        en.x = Math.max(0, Math.min(this.worldWidth - en.w, pt.x - this.dragOffsetX));
        en.y = Math.max(0, Math.min(this.worldHeight - en.h, pt.y - this.dragOffsetY));
        en.vx = 0;
        en.vy = 0;
        en.onGround = false;
        this.canvas.style.cursor = 'grabbing';
      }
      return;
    }
    const overDummy = this.enemies.some(
      (en) => en.isDummy && en.aiState !== 'dead' && pt.x >= en.x - 10 && pt.x <= en.x + en.w + 10 && pt.y >= en.y - 10 && pt.y <= en.y + en.h + 10
    );
    this.canvas.style.cursor = overDummy ? 'grab' : '';
  }

  private handleCanvasPointerUp(): void {
    if (!this.draggingDummyId) return;
    const en = this.enemies.find((x) => x.id === this.draggingDummyId);
    if (en) {
      en.originX = en.x;
      en.originY = en.y;
    }
    this.draggingDummyId = null;
    this.canvas.style.cursor = '';
  }

  public destroy(): void {
    this.disconnectOnline();
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('resize', this.boundResize);
    this.canvas.removeEventListener('pointerdown', this.boundPointerDown);
    window.removeEventListener('pointermove', this.boundPointerMove);
    window.removeEventListener('pointerup', this.boundPointerUp);
    this.canvas.removeEventListener('pointerleave', this.boundPointerUp);
    this.audio.destroy();
  }
}
