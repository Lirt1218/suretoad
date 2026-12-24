import { MusicTrack } from './audio';

export type GameScreen =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'STAGE_CLEAR'
  | 'GAME_OVER'
  | 'VICTORY'
  | 'VERSUS_RESULT';

export type VersusModeKind =
  | 'cpu_fighter'
  | 'local_2p'
  | 'smash'
  | 'practice'
  | 'crusade'
  | 'cpu_vs_cpu'
  | 'online';
export type VersusDifficulty = 'normal' | 'hard' | 'inferno';

export interface VersusConfig {
  mode: VersusModeKind;
  arenaId: string;
  difficulty: VersusDifficulty;
  roundsToWin: number;
  enemyType?: EnemyType;
  bossId?: BossConfig['id'];
  practiceKind?: 'enemy' | 'boss' | 'dummy';
  smashKind?: 'cpu_fighter' | 'enemy' | 'boss' | 'crusade' | 'dummy';
  watchSubMode?: 'duel' | 'smash' | 'enemy' | 'boss';
  onlineRoomCode?: string;
  onlineIsHost?: boolean;
  onlineSubMode?: 'duel' | 'smash';
  cpuP1Difficulty?: VersusDifficulty;
  cpuP2Difficulty?: VersusDifficulty;
}

export interface VersusHudSnapshot {
  mode: VersusModeKind;
  difficulty: VersusDifficulty;
  arenaName: string;
  round: number;
  roundsToWin: number;
  p1Wins: number;
  p2Wins: number;
  opponentName: string;
  p2Hp: number;
  p2MaxHp: number;
  p2Energy: number;
  p2MaxEnergy: number;
  banner: string | null;
  winner: 'p1' | 'p2' | null;
  isSmash?: boolean;
  isDummy?: boolean;
  isWatch?: boolean;
  isOnline?: boolean;
  onlineRoomCode?: string;
  p1KnockbackPct?: number;
  p2KnockbackPct?: number;
  crusadeIndex?: number;
  crusadeTotal?: number;
  dummyTotalDmg?: number;
  dummyLastDmg?: number;
  dummyDps?: number;
}

export type StageGenre = 'souls' | 'dungeon' | 'mario';

export type BiomeId =
  | 'twilight'
  | 'cavern'
  | 'sanctum'
  | 'frost'
  | 'volcano'
  | 'temple'
  | 'temple_crypt'
  | 'meadow'
  | 'underground'
  | 'treetop'
  | 'castle';

export interface BiomeZone {
  startX: number;
  biome: BiomeId;
  name: string;
  previewImage: string;
}

export interface RoomRules {
  allowDoubleJump: boolean;
  allowWallJump: boolean;
  allowDash: boolean;
  useStamina: boolean;
  biome: BiomeId;
  bgTint: string;
  previewImage: string;
  music?: MusicTrack;
  hasCeiling?: boolean;
}

export type EquipSlot = 'weapon' | 'armor' | 'relic';

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface EquipmentItem {
  id: string;
  name: string;
  slot: EquipSlot;
  rarity: Rarity;
  cost: number;
  desc: string;
  atk?: number;
  def?: number;
  maxHp?: number;
  crit?: number;
  speed?: number;
  energyRegen?: number;
  lifesteal?: number;
  bladeColor?: string;
}

export interface ComputedStats {
  maxHp: number;
  atk: number;
  def: number;
  crit: number;
  speedMul: number;
  energyRegen: number;
  lifesteal: number;
  bladeColor: string;
}

export interface SaveSlotData {
  slotId: number;
  updatedAt: number;
  unlockedStage: number; // 0-indexed highest unlocked (0..5)
  clearedStages: number[];
  coins: number;
  ownedItems: string[];
  equipped: {
    weapon: string;
    armor: string;
    relic: string;
  };
  bestTimes: Record<number, number>;
  bestScores: Record<number, number>;
  totalDefeated: number;
  potions: number;
  maxFlasks?: number;
  heartContainers?: number;
  // Cross-stage persistent tool & power-up unlocks
  hasBoomerang?: boolean;
  hasBombs?: boolean;
  bombs?: number;
  maxBombs?: number;
  marioPower?: 'normal' | 'super' | 'fire';
}

export interface Hazard {
  id?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'spike' | 'lava' | 'firebar';
  // Firebar fields
  radius?: number;
  orbs?: number;
  angle?: number;
  speed?: number; // rad/s
}

export interface SealShrine {
  id: number;
  x: number;
  y: number;
  lit: boolean;
  hitFlash: number;
}

export interface Platform {
  id?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'solid' | 'oneway' | 'bridge' | 'treetop' | 'moving';
  style?: 'stone' | 'wood' | 'redCap' | 'greenCap' | 'tanCap' | 'castleBridge' | 'lift';
  // Moving platform runtime fields
  originX?: number;
  originY?: number;
  moveAxis?: 'x' | 'y';
  moveRange?: number;
  moveSpeed?: number;
  movePhase?: number;
  dx?: number;
  dy?: number;
  collapsed?: boolean;
  collapseTimer?: number;
}

export interface PropItem {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  type: 'crate' | 'urn' | 'chest' | 'brazier';
  hp: number;
  maxHp: number;
  broken: boolean;
  hitFlash: number;
  dropItem?: string;
  coins: number;
}

export interface EnemySpawn {
  type: EnemyType;
  x: number;
  y: number;
  patrolMin?: number;
  patrolMax?: number;
  winged?: boolean;
}

export interface BossConfig {
  id: 'barg' | 'vespe' | 'solens' | 'verlun' | 'ignis' | 'sovereign' | 'eyegolem' | 'bowser';
  name: string;
  title: string;
  maxHp: number;
  x: number;
  y: number;
  arenaMinX: number;
  arenaMaxX: number;
  phases: number;
}

export interface Checkpoint {
  id: number;
  x: number;
  y: number;
  activated: boolean;
  label?: string;
}

export interface RoomDoor {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  targetRoom: string;
  targetStage?: number;
  targetX: number;
  targetY: number;
  label: string;
  style: 'arch' | 'crypt' | 'bossDoor' | 'secret';
  requiresKey?: 'small' | 'boss';
  requiresWallId?: string;
  locked?: boolean;
}

export interface BombableWall {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  broken: boolean;
  revealsDoorId?: string;
}

export interface PushBlock {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  minX: number;
  maxX: number;
  onGround: boolean;
}

export interface PressurePlate {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  active: boolean;
  gateId: string;
}

export interface PuzzleGate {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  open: boolean;
  kind: 'plate' | 'crystalRed' | 'crystalBlue' | 'shortcut' | 'bossLock' | 'bossExit';
}

export interface CrystalToggle {
  id: string;
  x: number;
  y: number;
  color: 'red' | 'blue';
  hitFlash: number;
  cooldown: number;
}

export interface ShortcutLever {
  id: string;
  x: number;
  y: number;
  pulled: boolean;
  gateId: string;
  label?: string;
}

export interface MarioBlock {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'brick' | 'question' | 'hidden1up' | 'hiddenCoin' | 'stair' | 'used' | 'castleBrick';
  contents?: 'coin' | 'coin10' | 'mushroom' | 'star' | 'oneup' | 'fireflower';
  hitsLeft: number;
  bumpOffset: number;
  bumpVel: number;
  broken: boolean;
  revealed: boolean;
}

export interface MarioPipe {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  style?: 'green' | 'teal';
  warpToRoom?: string;
  warpToStage?: number;
  warpToX?: number;
  warpToY?: number;
  isExit?: boolean;
  hasPiranha?: boolean;
  label?: string;
}

export interface FlagpoleConfig {
  x: number;
  groundY: number;
  topY: number;
  castleX: number;
}

export interface GoalPoint {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  style: 'portal' | 'castleDoor' | 'toadChamber' | 'exitPipe';
  label?: string;
  active: boolean;
  requiresBossDead?: boolean;
  requiresAxe?: boolean;
}

export interface AxeTrigger {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  triggered: boolean;
  bridgePrefix?: string;
  gateId?: string;
  goalId?: string;
}

export interface NpcEntity {
  id: string;
  kind: 'toad' | 'sage';
  x: number;
  y: number;
  message: string;
  greeted?: boolean;
  hp?: number;
  maxHp?: number;
  hitFlash?: number;
  dead?: boolean;
}

export interface FixedPickupSpawn {
  id: string;
  x: number;
  y: number;
  kind: LootItem['kind'];
  value: number;
  equipId?: string;
}

// ============================================================================
// UNIFIED LEVEL-EDITOR-READY ELEMENT SCHEMA
// ============================================================================

export type LevelElement =
  | { id: string; kind: 'platform'; x: number; y: number; w: number; h: number; platformKind: Platform['kind']; style?: Platform['style']; moveAxis?: 'x' | 'y'; moveRange?: number; moveSpeed?: number; movePhase?: number }
  | { id: string; kind: 'hazard'; x: number; y: number; w: number; h: number; hazardKind: Hazard['kind']; radius?: number; orbs?: number; speed?: number; angle?: number }
  | { id: string; kind: 'enemy'; x: number; y: number; enemyType: EnemyType; patrolMin?: number; patrolMax?: number; winged?: boolean }
  | { id: string; kind: 'boss'; x: number; y: number; boss: BossConfig }
  | { id: string; kind: 'prop'; x: number; y: number; w: number; h: number; propType: PropItem['type']; hp: number; coins: number; dropItem?: string }
  | { id: string; kind: 'block'; x: number; y: number; w: number; h: number; blockKind: MarioBlock['kind']; contents?: MarioBlock['contents']; hitsLeft?: number; revealed?: boolean }
  | { id: string; kind: 'pipe'; x: number; y: number; w: number; h: number; style?: 'green' | 'teal'; warpToRoom?: string; warpToStage?: number; warpToX?: number; warpToY?: number; isExit?: boolean; hasPiranha?: boolean; label?: string }
  | { id: string; kind: 'door'; x: number; y: number; w: number; h: number; targetRoom: string; targetStage?: number; targetX: number; targetY: number; label: string; style: RoomDoor['style']; requiresKey?: 'small' | 'boss'; requiresWallId?: string; locked?: boolean }
  | { id: string; kind: 'wall'; x: number; y: number; w: number; h: number; revealsDoorId?: string }
  | { id: string; kind: 'pushBlock'; x: number; y: number; w: number; h: number; minX: number; maxX: number }
  | { id: string; kind: 'plate'; x: number; y: number; w: number; h: number; gateId: string }
  | { id: string; kind: 'gate'; x: number; y: number; w: number; h: number; gateKind: PuzzleGate['kind']; open?: boolean }
  | { id: string; kind: 'crystalToggle'; x: number; y: number; color: 'red' | 'blue' }
  | { id: string; kind: 'lever'; x: number; y: number; gateId: string; label?: string }
  | { id: string; kind: 'checkpoint'; x: number; y: number; label?: string }
  | { id: string; kind: 'seal'; x: number; y: number }
  | { id: string; kind: 'pickup'; x: number; y: number; pickupKind: LootItem['kind']; value: number; equipId?: string }
  | { id: string; kind: 'flagpole'; x: number; y: number; groundY: number; topY: number; castleX: number }
  | { id: string; kind: 'axe'; x: number; y: number; w: number; h: number; bridgePrefix?: string; gateId?: string; goalId?: string }
  | { id: string; kind: 'npc'; x: number; y: number; npcKind: NpcEntity['kind']; message: string }
  | { id: string; kind: 'goal'; x: number; y: number; w: number; h: number; style: GoalPoint['style']; label?: string; active?: boolean; requiresBossDead?: boolean; requiresAxe?: boolean };

export interface RoomDefinition {
  id: string;
  name: string;
  width: number;
  height: number;
  rules: RoomRules;
  elements: LevelElement[];
}

export interface StageConfig {
  index: number;
  id: string;
  name: string;
  subtitle: string;
  genre: StageGenre;
  biome: BiomeId;
  biomeZones?: BiomeZone[];
  previewImage: string;
  worldWidth: number;
  worldHeight: number;
  spawnX: number;
  spawnY: number;
  bgTint: string;
  boss: BossConfig | null;
  mainRoom: RoomDefinition;
  subRooms?: Record<string, RoomDefinition>;
}

export type PlayerAction =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'fall'
  | 'wallSlide'
  | 'attack1'
  | 'attack2'
  | 'attack3'
  | 'downSlash'
  | 'dash'
  | 'skillWave'
  | 'skillSlam'
  | 'skillSpin'
  | 'hurt'
  | 'dead'
  | 'flagSlide'
  | 'castleWalk';

export interface ScarfNode {
  x: number;
  y: number;
}

export interface Afterimage {
  x: number;
  y: number;
  facing: 1 | -1;
  alpha: number;
  color: string;
  action: PlayerAction;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  facing: 1 | -1;
  onGround: boolean;
  wallDir: -1 | 0 | 1;
  wallJumpLock: number;
  coyoteTimer: number;
  jumpBuffer: number;
  jumpsLeft: number;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  stamina: number;
  maxStamina: number;
  staminaRegenDelay: number;
  parryBuffTimer: number;
  potions: number;
  maxFlasks: number;
  smallKeys: number;
  hasBossKey: boolean;
  hasBoomerang: boolean;
  hasBombs: boolean;
  bombs: number;
  maxBombs: number;
  boomerangCd: number;
  marioPower: 'normal' | 'super' | 'fire';
  starTimer: number;
  action: PlayerAction;
  actionTimer: number;
  actionDuration: number;
  comboStep: number;
  comboWindow: number;
  attackQueued: boolean;
  attackHitIds: Set<string>;
  dashCooldown: number;
  invulnTimer: number;
  hurtFlash: number;
  skill1Cd: number;
  skill2Cd: number;
  animTime: number;
  running: boolean;
  scarf: ScarfNode[];
  afterimages: Afterimage[];
  lastCheckpointX: number;
  lastCheckpointY: number;
  lastCheckpointRoom: string;
  stepTimer: number;
  knockbackPct?: number;
  staminaShowTimer?: number;
  staminaExhausted?: boolean;
}

export type EnemyType =
  | 'sentinel'
  | 'archer'
  | 'charger'
  | 'wisp'
  | 'frost_golem'
  | 'magma_imp'
  | 'octorok'
  | 'slime'
  | 'mini_slime'
  | 'wizzrobe'
  | 'goomba'
  | 'koopa'
  | 'red_koopa'
  | 'paratroopa'
  | 'piranha'
  | 'dummy';

export type EnemyAIState =
  | 'patrol'
  | 'chase'
  | 'telegraph'
  | 'attack'
  | 'recover'
  | 'stunned'
  | 'dead';

export interface EnemyEntity {
  id: string;
  type: EnemyType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  atk: number;
  coins: number;
  patrolMin: number;
  patrolMax: number;
  aiState: EnemyAIState;
  stateTimer: number;
  hitFlash: number;
  animTime: number;
  onGround: boolean;
  hasDealtHit: boolean;
  baseY: number;
  aggroRange: number;
  attackRange: number;
  deadTimer: number;
  shielding?: boolean;
  shellState?: 'walk' | 'shell' | 'slide';
  winged?: boolean;
  squishedTimer?: number;
  hidden?: boolean;
  teleportCd?: number;
  stunTimer?: number;
  piranhaPhase?: number;
  splitDone?: boolean;
  chargeProgress?: number;
  activated?: boolean;
  knockbackPct?: number;
  originX?: number;
  originY?: number;
  isDummy?: boolean;
}

export type BossAttackPattern =
  | 'idle'
  | 'walk'
  | 'cleave'
  | 'jumpSlam'
  | 'dashStrike'
  | 'pillars'
  | 'volley'
  | 'burrow'
  | 'nova'
  | 'skyBeam'
  | 'phaseTransition'
  | 'eyeCharge'
  | 'stunnedOpen'
  | 'bowserFire'
  | 'bowserHop';

export interface BossEntity {
  id: BossConfig['id'];
  name: string;
  title: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  phase: number;
  maxPhases: number;
  arenaMinX: number;
  arenaMaxX: number;
  active: boolean;
  pattern: BossAttackPattern;
  patternStep: number;
  patternTimer: number;
  hitFlash: number;
  animTime: number;
  onGround: boolean;
  hasDealtHit: boolean;
  dead: boolean;
  deathTimer: number;
  targetX: number;
  pendingPillars: number[];
  eyeExposed?: boolean;
  fallingIntoLava?: boolean;
  knockbackPct?: number;
  stunTimer?: number;
}

export interface WorldBomb {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fuse: number;
  maxFuse: number;
  onGround: boolean;
  remoteId?: number;
}

export interface BoomerangEntity {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  returning: boolean;
  timer: number;
  angle: number;
  hitIds: Set<string>;
}

export interface Projectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  damage: number;
  fromPlayer: boolean;
  life: number;
  maxLife: number;
  color: string;
  glow: string;
  kind: 'wave' | 'arrow' | 'spore' | 'orb' | 'pillar' | 'beam' | 'ember' | 'rock' | 'fireball' | 'arcane' | 'bowserFlame';
  hitIds: Set<string>;
  owner?: 'p1' | 'p2' | 'enemy';
  w?: number;
  h?: number;
  warningTime?: number;
  active?: boolean;
  bounces?: number;
  netId?: string;
}

export interface LootItem {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w?: number;
  h?: number;
  kind:
    | 'coin'
    | 'potion'
    | 'energy'
    | 'equip'
    | 'heart'
    | 'heartContainer'
    | 'smallKey'
    | 'bossKey'
    | 'bomb'
    | 'bombBag'
    | 'boomerang'
    | 'mushroom'
    | 'fireflower'
    | 'star'
    | 'oneup';
  value: number;
  equipId?: string;
  life: number;
  bobOffset: number;
  persistentId?: string;
  emergeTimer?: number;
  emergeTargetY?: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
  kind: 'spark' | 'dust' | 'ember' | 'shard' | 'ring' | 'spore' | 'heal';
  rot?: number;
  vrot?: number;
}

export interface SlashEffect {
  x: number;
  y: number;
  facing: 1 | -1;
  radius: number;
  kind: 'slash1' | 'slash2' | 'slash3' | 'whirl' | 'downSlash' | 'spin';
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface ToastNotice {
  id: number;
  text: string;
  accent: string;
}

export interface HudSnapshot {
  screen: GameScreen;
  stageIndex: number;
  totalStages: number;
  stageName: string;
  stageSubtitle: string;
  genre: StageGenre;
  roomName: string;
  allowDoubleJump: boolean;
  allowWallJump: boolean;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  stamina: number;
  maxStamina: number;
  parryBuff: boolean;
  potions: number;
  maxFlasks: number;
  smallKeys: number;
  hasBossKey: boolean;
  hasBoomerang: boolean;
  hasBombs: boolean;
  bombs: number;
  maxBombs: number;
  boomerangReady: boolean;
  marioPower: 'normal' | 'super' | 'fire';
  starTimer: number;
  nearPrompt: string | null;
  coins: number;
  score: number;
  comboCount: number;
  comboTimer: number;
  elapsed: number;
  progress: number;
  defeatedCount: number;
  totalEnemies: number;
  sealsLit: number;
  totalSeals: number;
  heartContainers: number;
  skill1Cd: number;
  skill1MaxCd: number;
  skill2Cd: number;
  skill2MaxCd: number;
  dashCd: number;
  boss: {
    name: string;
    title: string;
    hp: number;
    maxHp: number;
    phase: number;
    maxPhases: number;
    eyeExposed?: boolean;
  } | null;
  muted: boolean;
  notice: ToastNotice | null;
  checkpointSaved: boolean;
  stats: ComputedStats;
  isCustomTest?: boolean;
  soulTrial?: boolean;
  knockbackPct?: number;
  versus: VersusHudSnapshot | null;
}
