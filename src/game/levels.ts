import twilightImg from '../assets/images/stage_twilight_ruins_1797983837425.jpg';
import cavernImg from '../assets/images/stage_gloomspore_cavern_1797983838000.jpg';
import sanctumImg from '../assets/images/stage_cinderbell_sanctum_1797983838080.jpg';
import frostImg from '../assets/images/stage_frost_peak_1798025408081.jpg';
import volcanoImg from '../assets/images/stage_volcano_abyss_1798025408177.jpg';
import soulsImg from '../assets/images/stage_souls_pilgrimage_1798031406916.jpg';
import templeImg from '../assets/images/stage_temple_ruins_1798031407365.jpg';
import meadowImg from '../assets/images/stage_sunny_meadow_1798031407089.jpg';
import marioUgImg from '../assets/images/stage_mario_underground_1798033209339.jpg';
import marioTreeImg from '../assets/images/stage_mario_treetop_1798033210099.jpg';
import marioCastleImg from '../assets/images/stage_mario_castle_1798033210264.jpg';
import {
  BossConfig,
  EnemyType,
  LevelElement,
  LootItem,
  MarioBlock,
  Platform,
  PropItem,
  RoomDefinition,
  RoomDoor,
  StageConfig,
} from './types';

export const STAGE_PREVIEW_IMAGES = {
  twilight: twilightImg,
  cavern: cavernImg,
  sanctum: sanctumImg,
  frost: frostImg,
  volcano: volcanoImg,
  souls: soulsImg,
  temple: templeImg,
  meadow: meadowImg,
  underground: marioUgImg,
  treetop: marioTreeImg,
  castle: marioCastleImg,
};

// Classic 16px tile grid constants for World 1-1..1-4
const T = 16;
const GY = 232; // Ground surface Y (leaves 38px ground floor in 270px viewport)

// Compact builder helpers for crisp LevelElement authoring (matches ElementRegistry)
let autoId = 1;
const uid = (prefix: string) => `${prefix}_${autoId++}`;

const plat = (
  x: number,
  y: number,
  w: number,
  h: number,
  platformKind: Platform['kind'] = 'solid',
  style?: Platform['style'],
  id?: string
): LevelElement => ({
  id: id ?? uid('pl'),
  kind: 'platform',
  x,
  y,
  w,
  h,
  platformKind,
  style,
});

const movingPlat = (
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  moveAxis: 'x' | 'y',
  moveRange: number,
  moveSpeed: number,
  movePhase = 0
): LevelElement => ({
  id,
  kind: 'platform',
  x,
  y,
  w,
  h,
  platformKind: 'moving',
  style: 'lift',
  moveAxis,
  moveRange,
  moveSpeed,
  movePhase,
});

const spike = (x: number, y: number, w: number, h = 8): LevelElement => ({
  id: uid('sp'),
  kind: 'hazard',
  x,
  y,
  w,
  h,
  hazardKind: 'spike',
});

const lava = (x: number, y: number, w: number, h = 42): LevelElement => ({
  id: uid('lv'),
  kind: 'hazard',
  x,
  y,
  w,
  h,
  hazardKind: 'lava',
});

const firebar = (
  id: string,
  cx: number,
  cy: number,
  radius = 48,
  orbs = 6,
  speed = 2.0,
  angle = 0
): LevelElement => ({
  id,
  kind: 'hazard',
  x: cx - 5,
  y: cy - 5,
  w: 10,
  h: 10,
  hazardKind: 'firebar',
  radius,
  orbs,
  speed,
  angle,
});

const enemy = (
  enemyType: EnemyType,
  x: number,
  y: number,
  patrolMin?: number,
  patrolMax?: number,
  winged?: boolean
): LevelElement => ({
  id: uid('en'),
  kind: 'enemy',
  x,
  y,
  enemyType,
  patrolMin,
  patrolMax,
  winged,
});

const prop = (
  x: number,
  y: number,
  w: number,
  h: number,
  propType: PropItem['type'],
  hp: number,
  coins: number,
  dropItem?: string
): LevelElement => ({
  id: uid('pr'),
  kind: 'prop',
  x,
  y,
  w,
  h,
  propType,
  hp,
  coins,
  dropItem,
});

const block = (
  id: string,
  tx: number,
  heightFromGroundTiles: number,
  blockKind: MarioBlock['kind'],
  contents?: MarioBlock['contents'],
  hitsLeft = 1,
  revealed = true
): LevelElement => ({
  id,
  kind: 'block',
  x: tx * T,
  y: GY - heightFromGroundTiles * T,
  w: T,
  h: T,
  blockKind,
  contents,
  hitsLeft,
  revealed,
});

const stairBlocks = (
  prefix: string,
  startTx: number,
  steps: number,
  dir: 'up' | 'down',
  maxHeight = steps
): LevelElement[] => {
  const out: LevelElement[] = [];
  for (let i = 0; i < steps; i++) {
    const tx = startTx + i;
    const h = dir === 'up' ? i + 1 : maxHeight - i;
    for (let r = 1; r <= h; r++) {
      out.push(block(`${prefix}_${i}_${r}`, tx, r, 'stair', undefined, 0, true));
    }
  }
  return out;
};

const brickRow = (
  prefix: string,
  startTx: number,
  count: number,
  heightTiles: number,
  kind: MarioBlock['kind'] = 'brick'
): LevelElement[] => {
  const out: LevelElement[] = [];
  for (let i = 0; i < count; i++) {
    out.push(block(`${prefix}_${i}`, startTx + i, heightTiles, kind, undefined, 1, true));
  }
  return out;
};

const coinArc = (prefix: string, startTx: number, baseH: number, count: number, peakBoost = 0): LevelElement[] => {
  const out: LevelElement[] = [];
  for (let i = 0; i < count; i++) {
    const t = count > 1 ? i / (count - 1) : 0.5;
    const arc = Math.sin(t * Math.PI) * peakBoost;
    out.push({
      id: `${prefix}_${i}`,
      kind: 'pickup',
      x: (startTx + i) * T + 8,
      y: GY - (baseH + arc) * T,
      pickupKind: 'coin',
      value: 1,
    });
  }
  return out;
};

const pipe = (
  id: string,
  tx: number,
  heightTiles: number,
  opts?: {
    style?: 'green' | 'teal';
    warpToRoom?: string;
    warpToStage?: number;
    warpToX?: number;
    warpToY?: number;
    isExit?: boolean;
    hasPiranha?: boolean;
    label?: string;
  }
): LevelElement => ({
  id,
  kind: 'pipe',
  x: tx * T,
  y: GY - heightTiles * T,
  w: 32,
  h: heightTiles * T,
  style: opts?.style ?? 'green',
  warpToRoom: opts?.warpToRoom,
  warpToStage: opts?.warpToStage,
  warpToX: opts?.warpToX,
  warpToY: opts?.warpToY,
  isExit: opts?.isExit,
  hasPiranha: opts?.hasPiranha,
  label: opts?.label,
});

const door = (
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  targetRoom: string,
  targetX: number,
  targetY: number,
  label: string,
  style: RoomDoor['style'],
  opts?: { requiresKey?: 'small' | 'boss'; requiresWallId?: string; locked?: boolean; targetStage?: number }
): LevelElement => ({
  id,
  kind: 'door',
  x,
  y,
  w,
  h,
  targetRoom,
  targetStage: opts?.targetStage,
  targetX,
  targetY,
  label,
  style,
  requiresKey: opts?.requiresKey,
  requiresWallId: opts?.requiresWallId,
  locked: opts?.locked,
});

const pickup = (
  id: string,
  x: number,
  y: number,
  pickupKind: LootItem['kind'],
  value = 1,
  equipId?: string
): LevelElement => ({
  id,
  kind: 'pickup',
  x,
  y,
  pickupKind,
  value,
  equipId,
});

const checkpoint = (x: number, y: number, label?: string): LevelElement => ({
  id: uid('cp'),
  kind: 'checkpoint',
  x,
  y,
  label,
});

const bossEl = (boss: BossConfig): LevelElement => ({
  id: `boss_${boss.id}`,
  kind: 'boss',
  x: boss.x,
  y: boss.y,
  boss,
});

// ============================================================================
// BUILD ALL 6 LINEAR STAGES (UNIFIED ROOM DEFINITION SCHEMA)
// ============================================================================

const soulsBoss: BossConfig = {
  id: 'sovereign',
  name: '五烬守誓者·伊格尼',
  title: '森/窟/钟/霜/熔 终焉残魂',
  maxHp: 1350,
  x: 4960,
  y: 162,
  arenaMinX: 4510,
  arenaMaxX: 5160,
  phases: 3,
};

const soulsMainRoom: RoomDefinition = {
  id: 'main',
  name: '烬火遗途',
  width: 5360,
  height: 350,
  rules: {
    allowDoubleJump: true,
    allowWallJump: true,
    allowDash: true,
    useStamina: true,
    biome: 'twilight',
    bgTint: '#171528',
    previewImage: STAGE_PREVIEW_IMAGES.souls,
    music: 'twilight',
  },
  elements: [
    // Zone 1: 迷雾残垣
    plat(0, 230, 680, 130, 'solid'),
    plat(250, 176, 120, 12, 'oneway'),
    plat(460, 146, 130, 12, 'oneway'),
    plat(680, 230, 110, 10, 'bridge'),
    plat(790, 230, 290, 130, 'solid'),

    // Zone 2: 荧窟地窖
    plat(1080, 230, 620, 130, 'solid'),
    plat(1180, 174, 120, 12, 'oneway'),
    plat(1360, 136, 160, 12, 'oneway'),
    plat(1760, 214, 120, 146, 'solid'),
    plat(1935, 230, 145, 130, 'solid'),

    // Zone 3: 曜钟回廊
    plat(2080, 230, 720, 130, 'solid'),
    plat(2170, 172, 110, 12, 'oneway'),
    plat(2340, 132, 160, 12, 'oneway'),
    plat(2560, 172, 110, 12, 'oneway'),
    plat(2800, 206, 120, 10, 'bridge'),
    plat(2920, 230, 160, 130, 'solid'),

    // Zone 4: 凛霜栈桥
    plat(3080, 230, 540, 130, 'solid'),
    plat(3260, 172, 140, 12, 'oneway'),
    plat(3675, 204, 150, 10, 'bridge'),
    plat(3825, 230, 255, 130, 'solid'),

    // Zone 5: 熔核祭坛 + Exit Goal Alcove (5160..5360)
    plat(4080, 230, 400, 130, 'solid'),
    plat(4180, 170, 110, 12, 'oneway'),
    plat(4480, 230, 880, 130, 'solid'),
    plat(4590, 168, 110, 10, 'oneway'),
    plat(4960, 168, 110, 10, 'oneway'),

    spike(1420, 222, 54),
    spike(2420, 222, 60),
    spike(3440, 222, 54),

    // Shortcut gate & lever
    { id: 'souls_shortcut', kind: 'gate', x: 1010, y: 110, w: 12, h: 120, gateKind: 'shortcut', open: false },
    { id: 'souls_lever', kind: 'lever', x: 965, y: 230, gateId: 'souls_shortcut', label: '拉杆开启捷径铁门' },

    // Boss Exit Gate & Unified Goal Portal!
    { id: 'souls_boss_exit', kind: 'gate', x: 5168, y: 110, w: 16, h: 120, gateKind: 'bossExit', open: false },
    {
      id: 'souls_goal',
      kind: 'goal',
      x: 5255,
      y: 178,
      w: 36,
      h: 52,
      style: 'portal',
      label: '踏入烬火传送门',
      requiresBossDead: true,
    },

    door('souls_crypt_door', 2405, 94, 28, 38, 'souls_crypt', 80, 196, '潜入钟庭暗室', 'crypt'),

    prop(140, 214, 14, 16, 'urn', 12, 12),
    prop(158, 214, 14, 16, 'urn', 12, 12),
    prop(515, 130, 22, 16, 'chest', 20, 45, 'heart_container'),
    prop(1115, 208, 16, 22, 'brazier', 20, 0),
    prop(1650, 214, 14, 16, 'urn', 12, 14),
    prop(2130, 208, 16, 22, 'brazier', 20, 0),
    prop(3130, 208, 16, 22, 'brazier', 20, 0),
    prop(3320, 156, 22, 16, 'chest', 24, 70, 'heart_container'),
    prop(4130, 208, 16, 22, 'brazier', 20, 0),
    prop(4430, 214, 14, 16, 'urn', 12, 18),
    prop(4530, 208, 16, 22, 'brazier', 24, 0),
    prop(5130, 208, 16, 22, 'brazier', 24, 0),

    enemy('sentinel', 390, 200, 260, 560),
    enemy('archer', 530, 116, 470, 580),
    enemy('sentinel', 890, 200, 810, 950),
    enemy('charger', 1320, 202, 1180, 1410),
    enemy('wisp', 1460, 100, 1320, 1620),
    enemy('sentinel', 1815, 184, 1765, 1875),
    enemy('sentinel', 2270, 200, 2160, 2390),
    enemy('archer', 2610, 142, 2565, 2665),
    enemy('charger', 2660, 202, 2500, 2780),
    enemy('frost_golem', 3320, 192, 3160, 3420),
    enemy('wisp', 3740, 128, 3630, 3840),
    enemy('frost_golem', 3940, 192, 3840, 4050),
    enemy('magma_imp', 4230, 116, 4120, 4380),

    checkpoint(210, 230, '篝火·残垣'),
    checkpoint(1110, 230, '篝火·荧窟'),
    checkpoint(2120, 230, '篝火·钟庭'),
    checkpoint(3120, 230, '篝火·霜桥'),
    checkpoint(4410, 230, '篝火·烬门'),

    bossEl(soulsBoss),
  ],
};

const soulsCryptRoom: RoomDefinition = {
  id: 'souls_crypt',
  name: '钟庭隐藏暗室',
  width: 640,
  height: 270,
  rules: {
    allowDoubleJump: true,
    allowWallJump: true,
    allowDash: true,
    useStamina: true,
    biome: 'temple_crypt',
    bgTint: '#0e0f1d',
    previewImage: STAGE_PREVIEW_IMAGES.sanctum,
    music: 'temple_crypt',
  },
  elements: [
    plat(0, 230, 640, 60, 'solid'),
    plat(0, 0, 20, 270, 'solid'),
    plat(620, 0, 20, 270, 'solid'),
    plat(220, 174, 120, 12, 'oneway'),
    plat(420, 144, 140, 12, 'oneway'),
    spike(260, 222, 56),
    prop(160, 208, 16, 22, 'brazier', 20, 0),
    prop(478, 128, 22, 16, 'chest', 24, 80, 'heart_container'),
    prop(540, 214, 14, 16, 'urn', 12, 20),
    prop(560, 214, 14, 16, 'urn', 12, 20),
    enemy('sentinel', 380, 200, 330, 520),
    door('crypt_back', 64, 192, 28, 38, 'main', 2405, 96, '返回曜钟回廊', 'arch'),
  ],
};

// ============================================================================
// STAGE 1: 风蚀神庙 (Adventure Puzzle Dungeon + Permanent Boomerang & Bomb Bag!)
// ============================================================================
const dungeonBoss: BossConfig = {
  id: 'eyegolem',
  name: '辉瞳巨像·阿摩斯',
  title: '用回旋镖或炸弹击破辉瞳核心！',
  maxHp: 900,
  x: 3140,
  y: 160,
  arenaMinX: 2660,
  arenaMaxX: 3360,
  phases: 2,
};

const dungeonMainRoom: RoomDefinition = {
  id: 'main',
  name: '风蚀神庙',
  width: 3560,
  height: 350,
  rules: {
    allowDoubleJump: true,
    allowWallJump: true,
    allowDash: true,
    useStamina: false,
    biome: 'temple',
    bgTint: '#14261f',
    previewImage: STAGE_PREVIEW_IMAGES.temple,
    music: 'temple',
  },
  elements: [
    plat(0, 230, 780, 130, 'solid'),
    plat(180, 176, 100, 12, 'oneway'),
    plat(520, 170, 120, 12, 'oneway'),
    plat(780, 230, 110, 130, 'solid'),
    plat(930, 204, 110, 10, 'bridge'),
    plat(1080, 230, 160, 130, 'solid'),
    plat(1240, 230, 920, 130, 'solid'),
    plat(1340, 174, 140, 12, 'oneway'),
    plat(1550, 134, 180, 12, 'oneway'),
    plat(1800, 174, 140, 12, 'oneway'),
    plat(2160, 230, 480, 130, 'solid'),
    plat(2260, 174, 120, 12, 'oneway'),
    plat(2640, 230, 920, 130, 'solid'), // Boss Arena + Exit Goal Alcove
    plat(2770, 168, 110, 10, 'oneway'),
    plat(3140, 168, 110, 10, 'oneway'),

    spike(1470, 222, 48),
    spike(1960, 222, 48),

    // Cracked wall hiding Secret Vault door!
    { id: 'courtyard_crack', kind: 'wall', x: 380, y: 182, w: 44, h: 48, revealsDoorId: 'door_secret_vault' },
    { id: 'main_block_1', kind: 'pushBlock', x: 560, y: 206, w: 24, h: 24, minX: 480, maxX: 730 },
    { id: 'main_plate_1', kind: 'plate', x: 680, y: 224, w: 30, h: 6, gateId: 'gate_courtyard' },

    { id: 'gate_courtyard', kind: 'gate', x: 744, y: 110, w: 12, h: 120, gateKind: 'plate', open: false },
    { id: 'gate_crystal_1', kind: 'gate', x: 1150, y: 110, w: 12, h: 120, gateKind: 'crystalBlue', open: false },
    { id: 'gate_crystal_2', kind: 'gate', x: 2440, y: 110, w: 12, h: 120, gateKind: 'crystalRed', open: false },
    { id: 'dungeon_boss_exit', kind: 'gate', x: 3368, y: 110, w: 16, h: 120, gateKind: 'bossExit', open: false },

    { id: 'ct_main_1', kind: 'crystalToggle', x: 1015, y: 158, color: 'red' },
    { id: 'ct_main_2', kind: 'crystalToggle', x: 2320, y: 132, color: 'blue' },

    {
      id: 'dungeon_goal',
      kind: 'goal',
      x: 3455,
      y: 178,
      w: 36,
      h: 52,
      style: 'portal',
      label: '踏入神庙光门',
      requiresBossDead: true,
    },

    door('door_secret_vault', 388, 192, 28, 38, 'secret_vault', 60, 196, '进入裂墙密室', 'secret', { requiresWallId: 'courtyard_crack' }),
    door('door_lower_crypt', 1396, 192, 28, 38, 'lower_crypt', 60, 196, '潜入底层暗渠', 'crypt'),
    door('door_east_clock', 1626, 96, 28, 38, 'east_clockroom', 60, 196, '开启东侧钟室（需小钥匙）', 'arch', { requiresKey: 'small', locked: true }),
    door('door_boss_sanctum', 2560, 184, 36, 46, 'boss_enter', 2680, 196, '辉瞳圣门（需大钥匙）', 'bossDoor', { requiresKey: 'boss', locked: true }),

    // Permanent cross-stage tool unlocks right in the courtyard!
    pickup('d_unlock_boomerang', 165, 206, 'boomerang', 1),
    pickup('d_unlock_bombbag', 235, 152, 'bombBag', 10),
    pickup('d_bomb_1', 300, 212, 'bomb', 3),
    pickup('d_bomb_2', 1500, 212, 'bomb', 3),
    pickup('d_bomb_3', 2680, 212, 'bomb', 3),

    prop(120, 214, 14, 16, 'urn', 10, 8),
    prop(138, 214, 14, 16, 'urn', 10, 8),
    prop(220, 160, 14, 16, 'urn', 10, 10),
    prop(560, 154, 14, 16, 'urn', 10, 12),
    prop(1275, 208, 16, 22, 'brazier', 20, 0),
    prop(1850, 158, 14, 16, 'urn', 10, 12),
    prop(2100, 214, 14, 16, 'urn', 10, 12),
    prop(2120, 214, 14, 16, 'urn', 10, 12),
    prop(2690, 208, 16, 22, 'brazier', 20, 0),
    prop(3320, 208, 16, 22, 'brazier', 20, 0),

    enemy('slime', 260, 208, 180, 360),
    enemy('octorok', 540, 206, 460, 650),
    enemy('octorok', 1120, 206, 1090, 1140),
    enemy('slime', 1320, 208, 1260, 1450),
    enemy('sentinel', 1620, 200, 1540, 1760),
    enemy('wizzrobe', 1850, 126, 1740, 1990),
    enemy('octorok', 2050, 206, 1990, 2140),
    enemy('sentinel', 2280, 200, 2180, 2420),

    checkpoint(1255, 230, '神庙中庭石灯'),
    checkpoint(2515, 230, '圣门前哨'),

    bossEl(dungeonBoss),
  ],
};

// ============================================================================
// STAGE 2: 晴空菌野 1-1 (Faithful World 1-1 Overworld + Underground Coin Bonus)
// ============================================================================
const mario11Main: RoomDefinition = {
  id: 'main',
  name: '晴空菌野 1-1',
  width: 216 * T,
  height: 270,
  rules: {
    allowDoubleJump: true,
    allowWallJump: true,
    allowDash: true,
    useStamina: false,
    biome: 'meadow',
    bgTint: '#5c94fc',
    previewImage: STAGE_PREVIEW_IMAGES.meadow,
    music: 'meadow',
  },
  elements: [
    // Ground with 3 iconic pits (69-70, 86-88, 153-154)
    plat(0, GY, 69 * T, 48, 'solid'),
    plat(71 * T, GY, 15 * T, 48, 'solid'),
    plat(89 * T, GY, 64 * T, 48, 'solid'),
    plat(155 * T, GY, 61 * T, 48, 'solid'),

    // Iconic opening blocks
    block('m11_q1', 16, 4, 'question', 'coin'),
    block('m11_b1', 20, 4, 'brick'),
    block('m11_q_mush', 21, 4, 'question', 'mushroom'),
    block('m11_b2', 22, 4, 'brick'),
    block('m11_q_hi', 22, 8, 'question', 'coin'),
    block('m11_q3', 23, 4, 'question', 'coin'),
    block('m11_b3', 24, 4, 'brick'),

    // 4 Iconic Green Pipes (4th tall pipe enters 19-coin underground bonus room!)
    pipe('p1', 28, 2),
    pipe('p2', 38, 3),
    pipe('p3', 46, 4),
    pipe('p4_secret', 57, 4, { warpToRoom: 'mario_bonus', warpToX: 36, warpToY: 50, label: '秘密水管' }),

    // Hidden 1-UP block at tile 64!
    block('m11_hidden_1up', 64, 5, 'hidden1up', 'oneup', 1, false),

    // Mid-stage brick/question ledge & sky row
    block('m11_b4', 77, 4, 'brick'),
    block('m11_q_mush2', 78, 4, 'question', 'fireflower'),
    block('m11_b5', 79, 4, 'brick'),
    ...brickRow('m11_sky', 80, 8, 8),

    // 10-coin brick & Star brick
    ...brickRow('m11_hi2', 91, 3, 8),
    block('m11_q_top', 94, 8, 'question', 'coin'),
    block('m11_10coin', 94, 4, 'brick', 'coin10', 10),
    block('m11_star_b', 100, 4, 'brick'),
    block('m11_star', 101, 4, 'brick', 'star'),

    // Trio pyramid ? blocks
    block('m11_tri_1', 106, 4, 'question', 'coin'),
    block('m11_tri_2', 109, 4, 'question', 'coin'),
    block('m11_tri_top', 109, 8, 'question', 'mushroom'),
    block('m11_tri_3', 112, 4, 'question', 'coin'),
    block('m11_b6', 118, 4, 'brick'),
    ...brickRow('m11_hi3', 121, 3, 8),
    block('m11_hi4_0', 128, 8, 'brick'),
    block('m11_hi4_1', 129, 8, 'question', 'coin'),
    block('m11_hi4_2', 130, 8, 'question', 'coin'),
    block('m11_hi4_3', 131, 8, 'brick'),
    block('m11_low4_0', 129, 4, 'brick'),
    block('m11_low4_1', 130, 4, 'brick'),

    // Classic twin staircases over gap + return pipes
    ...stairBlocks('st1', 134, 4, 'up'),
    ...stairBlocks('st2', 140, 4, 'down'),
    ...stairBlocks('st3', 148, 4, 'up'),
    ...stairBlocks('st4', 155, 4, 'down'),
    pipe('p5_exit', 163, 2, { isExit: true }),
    block('m11_end_b1', 168, 4, 'brick'),
    block('m11_end_b2', 169, 4, 'brick'),
    block('m11_end_q', 170, 4, 'question', 'coin'),
    block('m11_end_b3', 171, 4, 'brick'),
    pipe('p6', 179, 2),

    // Final 8-step Grand Staircase -> Flagpole -> Castle Goal!
    ...stairBlocks('st_final', 181, 8, 'up'),
    { id: 'm11_flag', kind: 'flagpole', x: 198 * T, y: 0, groundY: GY, topY: 70, castleX: 202 * T },
    { id: 'm11_goal', kind: 'goal', x: 202 * T + 26, y: GY - 32, w: 20, h: 32, style: 'castleDoor', active: true, label: '抵达城堡大门' },

    // Iconic Goombas & Green Koopa!
    enemy('goomba', 22 * T, GY - 16, 10 * T, 27 * T),
    enemy('goomba', 40 * T, GY - 16, 39 * T, 45 * T),
    enemy('goomba', 51 * T, GY - 16, 48 * T, 56 * T),
    enemy('goomba', 53 * T, GY - 16, 48 * T, 56 * T),
    enemy('goomba', 80 * T, GY - 8 * T - 16, 80 * T, 87 * T),
    enemy('goomba', 82 * T, GY - 8 * T - 16, 80 * T, 87 * T),
    enemy('goomba', 97 * T, GY - 16, 92 * T, 105 * T),
    enemy('goomba', 99 * T, GY - 16, 92 * T, 105 * T),
    enemy('koopa', 107 * T, GY - 24, 101 * T, 118 * T),
    enemy('goomba', 124 * T, GY - 16, 118 * T, 133 * T),
    enemy('goomba', 126 * T, GY - 16, 118 * T, 133 * T),
    enemy('goomba', 174 * T, GY - 16, 166 * T, 178 * T),
    enemy('goomba', 176 * T, GY - 16, 166 * T, 178 * T),
  ],
};

// ============================================================================
// STAGE 3: 地底管道 1-2 (Faithful World 1-2: Intro, Ceiling, Lifts, Bonus, Warp Zone!)
// ============================================================================
const mario12Main: RoomDefinition = {
  id: 'main',
  name: '地底管道 1-2',
  width: 224 * T,
  height: 270,
  rules: {
    allowDoubleJump: true,
    allowWallJump: true,
    allowDash: true,
    useStamina: false,
    biome: 'underground',
    bgTint: '#040814',
    previewImage: STAGE_PREVIEW_IMAGES.underground,
    music: 'underground',
    hasCeiling: true,
  },
  elements: [
    // Brick ceiling running across cavern (with gap at elevator section to climb ON TOP for Warp Zone!)
    ...brickRow('c12_a', 0, 148, 13, 'brick'),
    // Ceiling above the Warp Zone chamber (172..224) stays open sky feel inside cavern

    // Underground floors with pits
    plat(0, GY, 80 * T, 48, 'solid'),
    plat(83 * T, GY, 37 * T, 48, 'solid'),
    plat(123 * T, GY, 16 * T, 48, 'solid'),
    plat(144 * T, GY, 12 * T, 48, 'solid'), // Exit pipe ledge
    plat(162 * T, GY, 62 * T, 48, 'solid'), // Secret Warp Zone platform!

    // Opening ? block column (Mushroom / Fire Flower + 4 coins!)
    block('m12_q_mush', 10, 4, 'question', 'mushroom'),
    block('m12_q1', 11, 4, 'question', 'coin'),
    block('m12_q2', 12, 4, 'question', 'coin'),
    block('m12_q3', 13, 4, 'question', 'coin'),
    block('m12_q4', 14, 4, 'question', 'coin'),

    // Stepped brick stairs & coin alcove
    ...stairBlocks('m12_st1', 19, 4, 'up'),
    ...stairBlocks('m12_st2', 25, 3, 'down'),
    ...brickRow('m12_br1', 30, 5, 4),
    block('m12_10coin', 32, 4, 'brick', 'coin10', 10),
    ...coinArc('m12_c1', 30, 6, 5, 0),

    // Breakable brick maze + Starman brick!
    ...brickRow('m12_maze_low', 42, 4, 4),
    ...brickRow('m12_maze_hi', 44, 5, 8),
    block('m12_star', 47, 4, 'brick', 'star'),
    ...brickRow('m12_wall1', 53, 2, 4),
    block('m12_hidden_1up', 62, 5, 'hidden1up', 'oneup', 1, false),

    // Pipes with Piranha Plants + Enterable Secret Coin Bonus Pipe!
    pipe('p12_1', 68, 3, { style: 'teal', hasPiranha: true }),
    pipe('p12_bonus', 74, 4, { style: 'teal', warpToRoom: 'mario_1_2_bonus', warpToX: 36, warpToY: 50, label: '金币密室' }),
    pipe('p12_2', 88, 3, { style: 'teal', hasPiranha: true }),
    pipe('p12_3', 98, 4, { style: 'teal', hasPiranha: true }),

    // Coin pit & high brick bridge
    ...brickRow('m12_hi_br', 106, 6, 6),
    ...coinArc('m12_c2', 106, 8, 6, 1.5),
    pipe('p12_4', 114, 3, { style: 'teal', hasPiranha: true }),

    // Vertical Moving Elevator Shaft (tiles 124..143)!
    movingPlat('lift_12_a', 127 * T, 160, 44, 10, 'y', 58, 1.5, 0),
    movingPlat('lift_12_b', 135 * T, 120, 44, 10, 'y', 58, 1.5, Math.PI),

    // Climbable upper ledge at tile 146 to reach ceiling Warp Zone!
    ...brickRow('m12_ceil_path', 146, 16, 12),

    // Normal Exit Pipe -> Surface courtyard with Flagpole & Castle!
    pipe('p12_exit', 150, 3, { style: 'teal', warpToRoom: 'mario_1_2_exit', warpToX: 56, warpToY: 180, label: '出口水管' }),

    // SECRET WARP ZONE CHAMBER (accessible by riding elevator up onto ceiling!)
    pipe('warp_1_4', 176, 3, { style: 'green', warpToStage: 3, warpToX: 48, warpToY: 132, label: '1-4' }),
    pipe('warp_1_3', 188, 3, { style: 'green', warpToStage: 2, warpToX: 48, warpToY: 180, label: '1-3' }),
    pipe('warp_1_1', 200, 3, { style: 'green', warpToStage: 0, warpToX: 48, warpToY: 180, label: '1-1' }),

    // Classic Underground Enemies (blue Goombas, Koopas, Piranha Plants!)
    enemy('goomba', 16 * T, GY - 16, 10 * T, 19 * T),
    enemy('goomba', 18 * T, GY - 16, 10 * T, 19 * T),
    enemy('koopa', 36 * T, GY - 24, 30 * T, 41 * T),
    enemy('goomba', 56 * T, GY - 16, 54 * T, 67 * T),
    enemy('goomba', 59 * T, GY - 16, 54 * T, 67 * T),
    enemy('koopa', 84 * T, GY - 24, 83 * T, 96 * T),
    enemy('goomba', 108 * T, GY - 16, 102 * T, 113 * T),
    enemy('piranha', 68 * T + 8, GY - 3 * T - 24),
    enemy('piranha', 88 * T + 8, GY - 3 * T - 24),
    enemy('piranha', 98 * T + 8, GY - 4 * T - 24),
    enemy('piranha', 114 * T + 8, GY - 3 * T - 24),
  ],
};

// ============================================================================
// STAGE 4: 树冠跃径 1-3 (Faithful World 1-3 Athletic Treetops + Red Koopas & Paratroopas)
// ============================================================================
const mario13Main: RoomDefinition = {
  id: 'main',
  name: '树冠跃径 1-3',
  width: 174 * T,
  height: 270,
  rules: {
    allowDoubleJump: true,
    allowWallJump: true,
    allowDash: true,
    useStamina: false,
    biome: 'treetop',
    bgTint: '#5c94fc',
    previewImage: STAGE_PREVIEW_IMAGES.treetop,
    music: 'treetop',
  },
  elements: [
    // Starting ground island
    plat(0, GY, 16 * T, 48, 'solid'),

    // Iconic Mushroom-Cap Treetop Island Platforms!
    plat(19 * T, GY - 2 * T, 8 * T, 16, 'treetop', 'redCap'),
    plat(28 * T, GY - 5 * T, 7 * T, 16, 'treetop', 'greenCap'),
    plat(37 * T, GY - 3 * T, 9 * T, 16, 'treetop', 'tanCap'),
    plat(49 * T, GY - 6 * T, 6 * T, 16, 'treetop', 'redCap'),

    // Horizontal Moving Lift bridging first sky chasm!
    movingPlat('lift_13_1', 59 * T, GY - 3 * T, 44, 10, 'x', 54, 1.35, 0),

    plat(69 * T, GY - 2 * T, 10 * T, 16, 'treetop', 'greenCap'),
    plat(77 * T, GY - 6 * T, 8 * T, 16, 'treetop', 'redCap'),

    // The ONLY iconic ? Block in World 1-3 (Mushroom / Fire Flower)!
    block('m13_only_q', 62, 5, 'question', 'mushroom'),

    plat(88 * T, GY - 4 * T, 8 * T, 16, 'treetop', 'tanCap'),
    // Second horizontal lift + bouncing Red Paratroopas!
    movingPlat('lift_13_2', 100 * T, GY - 5 * T, 44, 10, 'x', 60, 1.5, Math.PI / 2),
    plat(111 * T, GY - 3 * T, 9 * T, 16, 'treetop', 'redCap'),
    plat(123 * T, GY - 6 * T, 7 * T, 16, 'treetop', 'greenCap'),
    plat(133 * T, GY - 3 * T, 8 * T, 16, 'treetop', 'tanCap'),

    // Final landing ground + Staircase + Flagpole + Castle Goal!
    plat(144 * T, GY, 30 * T, 48, 'solid'),
    ...stairBlocks('st13', 146, 6, 'up'),
    { id: 'm13_flag', kind: 'flagpole', x: 158 * T, y: 0, groundY: GY, topY: 70, castleX: 162 * T },
    { id: 'm13_goal', kind: 'goal', x: 162 * T + 26, y: GY - 32, w: 20, h: 32, style: 'castleDoor', active: true, label: '抵达城堡大门' },

    // Guiding Coin Arcs!
    ...coinArc('c13_a', 20, 4, 6, 1.8),
    ...coinArc('c13_b', 38, 5, 6, 1.4),
    ...coinArc('c13_c', 70, 4, 6, 1.8),
    ...coinArc('c13_d', 112, 5, 6, 1.6),

    // Goombas, Edge-Turning Red Koopas, & Bouncing Red Paratroopas!
    enemy('goomba', 22 * T, GY - 2 * T - 16, 19 * T, 26 * T),
    enemy('red_koopa', 41 * T, GY - 3 * T - 24, 37 * T, 45 * T),
    enemy('paratroopa', 60 * T, GY - 7 * T, 58 * T, 64 * T, true),
    enemy('goomba', 73 * T, GY - 2 * T - 16, 69 * T, 78 * T),
    enemy('red_koopa', 80 * T, GY - 6 * T - 24, 77 * T, 84 * T),
    enemy('paratroopa', 97 * T, GY - 7 * T, 95 * T, 102 * T, true),
    enemy('red_koopa', 115 * T, GY - 3 * T - 24, 111 * T, 119 * T),
    enemy('paratroopa', 129 * T, GY - 7 * T, 127 * T, 134 * T, true),
    enemy('goomba', 136 * T, GY - 3 * T - 16, 133 * T, 140 * T),
  ],
};

// ============================================================================
// STAGE 5: 熔岩城堡 1-4 (Faithful World 1-4: Lava, Fire-Bars, Bridge, Bowser, Axe, Toad!)
// ============================================================================
const bowserBoss: BossConfig = {
  id: 'bowser',
  name: '酷霸姬·熔焰女王',
  title: '闪避三连炎弹与震地跃击，或斩断战斧！',
  maxHp: 980,
  x: 132 * T,
  y: GY - 104,
  arenaMinX: 118 * T,
  arenaMaxX: 141 * T,
  phases: 2,
};

// Build collapsing stone bridge segments (bridge_0..bridge_7)
const castleBridgeSegments: LevelElement[] = Array.from({ length: 12 }, (_, i) =>
  plat((124 + i * 1.5) * T, GY - 48, 24, 12, 'solid', 'castleBridge', `bowser_bridge_${i}`)
);

const mario14Main: RoomDefinition = {
  id: 'main',
  name: '熔岩城堡 1-4',
  width: 174 * T,
  height: 270,
  rules: {
    allowDoubleJump: true,
    allowWallJump: true,
    allowDash: true,
    useStamina: false,
    biome: 'castle',
    bgTint: '#0c080a',
    previewImage: STAGE_PREVIEW_IMAGES.castle,
    music: 'castle',
    hasCeiling: true,
  },
  elements: [
    // Castle ceiling bricks
    ...brickRow('c14_ceil', 0, 174, 14, 'castleBrick'),

    // Elevated starting stone deck & descending stairs over lava pit
    plat(0, GY - 64, 10 * T, 112, 'solid'),
    plat(10 * T, GY - 48, 6 * T, 96, 'solid'),
    plat(16 * T, GY - 32, 8 * T, 80, 'solid'),

    // Continuous bubbling lava sea beneath gaps
    lava(24 * T, GY + 4, 10 * T, 42),
    plat(34 * T, GY - 32, 16 * T, 80, 'solid'), // First Fire-Bar island!
    lava(50 * T, GY + 4, 8 * T, 42),

    // Corridor 1: Low ceiling Fire-Bars
    plat(58 * T, GY - 16, 26 * T, 64, 'solid'),
    lava(84 * T, GY + 4, 6 * T, 42),

    // Corridor 2: Floor & Ceiling Fire-Bars
    plat(90 * T, GY - 32, 22 * T, 80, 'solid'),
    lava(112 * T, GY + 4, 6 * T, 42),

    // Pre-bridge hidden coin blocks chamber
    plat(118 * T, GY - 48, 6 * T, 96, 'solid'),
    block('m14_hid_1', 102, 7, 'hiddenCoin', 'coin', 1, false),
    block('m14_hid_2', 105, 7, 'hiddenCoin', 'coin', 1, false),
    block('m14_hid_3', 108, 7, 'hiddenCoin', 'oneup', 1, false),

    // ? Power-Up block right above first Fire-Bar island
    block('m14_q_pow', 41, 7, 'question', 'fireflower'),

    // Rotating Fire-Bars!
    firebar('fb_1', 42 * T, GY - 32 - 16, 46, 6, 1.9, 0),
    firebar('fb_2', 66 * T, GY - 16 - 52, 42, 5, -2.1, 1.2),
    firebar('fb_3', 76 * T, GY - 16 - 14, 42, 5, 2.2, 2.5),
    firebar('fb_4', 96 * T, GY - 32 - 16, 46, 6, -2.2, 0.5),
    firebar('fb_5', 106 * T, GY - 32 - 64, 44, 5, 2.0, 1.8),

    // Lava pit directly under Bowser's collapsing bridge
    lava(124 * T, GY + 4, 22 * T, 42),
    ...castleBridgeSegments,
    // Moving lift hovering above Bowser's bridge!
    movingPlat('lift_14_boss', 127 * T, GY - 122, 48, 10, 'x', 72, 1.2, 0),

    // Axe Pedestal & Toad Rescue Chamber!
    plat(142 * T, GY - 48, 32 * T, 96, 'solid'),
    { id: 'bowser_axe', kind: 'axe', x: 143 * T, y: GY - 68, w: 18, h: 18, bridgePrefix: 'bowser_bridge_', gateId: 'castle_exit_gate', goalId: 'mario_final_goal' },
    { id: 'castle_exit_gate', kind: 'gate', x: 148 * T, y: GY - 128, w: 16, h: 80, gateKind: 'bossExit', open: false },

    // Toad & Unified Final Goal!
    {
      id: 'toad_retainer',
      kind: 'npc',
      x: 158 * T,
      y: GY - 72,
      npcKind: 'toad',
      message: '谢谢你！但公主在另一座城堡里！',
    },
    {
      id: 'mario_final_goal',
      kind: 'goal',
      x: 166 * T,
      y: GY - 100,
      w: 36,
      h: 52,
      style: 'toadChamber',
      label: '通关终章！',
      requiresAxe: true,
    },

    bossEl(bowserBoss),
  ],
};

// ============================================================================
// EXPORT UNIFIED STAGES ARRAY (6 LINEAR STAGES)
// ============================================================================

export const STAGES: StageConfig[] = [
  {
    index: 0,
    id: 'stage-mario-1-1',
    name: '晴空菌野 1-1',
    subtitle: '世界 1-1 · 经典顶砖吃菇、地下 19 金币密室、冲顶旗杆',
    genre: 'mario',
    biome: 'meadow',
    previewImage: STAGE_PREVIEW_IMAGES.meadow,
    worldWidth: mario11Main.width,
    worldHeight: 270,
    spawnX: 48,
    spawnY: GY - 34,
    bgTint: '#5c94fc',
    boss: null,
    mainRoom: mario11Main,
    subRooms: {
      mario_bonus: {
        id: 'mario_bonus',
        name: '地下金币密室',
        width: 420,
        height: 270,
        rules: { allowDoubleJump: true, allowWallJump: true, allowDash: true, useStamina: false, biome: 'underground', bgTint: '#040814', previewImage: STAGE_PREVIEW_IMAGES.underground, music: 'underground' },
        elements: [
          plat(0, GY, 420, 48, 'solid'),
          plat(0, 0, 20, 270, 'solid'),
          plat(400, 0, 20, 270, 'solid'),
          plat(96, 158, 160, 16, 'solid'),
          ...coinArc('mb_r1', 6, 6.2, 7, 0),
          ...coinArc('mb_r2', 6, 3.6, 7, 0),
          ...coinArc('mb_r3', 7, 1.4, 5, 0),
          pipe('bonus_exit', 21, 3, { style: 'teal', warpToRoom: 'main', warpToX: 163 * T + 8, warpToY: GY - 68, isExit: true, label: '返回地面' }),
        ],
      },
    },
  },
  {
    index: 1,
    id: 'stage-mario-1-2',
    name: '地底管道 1-2',
    subtitle: '世界 1-2 · 食人花管道、升降电梯与顶棚跳关密室（1-4/1-3/1-1）',
    genre: 'mario',
    biome: 'underground',
    previewImage: STAGE_PREVIEW_IMAGES.underground,
    worldWidth: mario12Main.width,
    worldHeight: 270,
    spawnX: 40,
    spawnY: GY - 34,
    bgTint: '#040814',
    boss: null,
    mainRoom: mario12Main,
    subRooms: {
      mario_1_2_bonus: {
        id: 'mario_1_2_bonus',
        name: '1-2 地下金币宝库',
        width: 460,
        height: 270,
        rules: { allowDoubleJump: true, allowWallJump: true, allowDash: true, useStamina: false, biome: 'underground', bgTint: '#040814', previewImage: STAGE_PREVIEW_IMAGES.underground, music: 'underground' },
        elements: [
          plat(0, GY, 460, 48, 'solid'),
          plat(0, 0, 20, 270, 'solid'),
          plat(440, 0, 20, 270, 'solid'),
          block('m12b_10c', 12, 4, 'brick', 'coin10', 10),
          ...coinArc('m12b_r1', 5, 6.2, 9, 0),
          ...coinArc('m12b_r2', 5, 3.6, 9, 0),
          ...coinArc('m12b_r3', 6, 1.4, 7, 0),
          pipe('m12b_exit', 23, 3, { style: 'teal', warpToRoom: 'main', warpToX: 74 * T + 8, warpToY: GY - 102, isExit: true, label: '返回地底' }),
        ],
      },
      mario_1_2_exit: {
        id: 'mario_1_2_exit',
        name: '1-2 地面出口',
        width: 580,
        height: 270,
        rules: { allowDoubleJump: true, allowWallJump: true, allowDash: true, useStamina: false, biome: 'meadow', bgTint: '#5c94fc', previewImage: STAGE_PREVIEW_IMAGES.meadow, music: 'meadow' },
        elements: [
          plat(0, GY, 580, 48, 'solid'),
          pipe('m12e_in', 3, 2, { isExit: true }),
          ...stairBlocks('m12e_st', 8, 6, 'up'),
          { id: 'm12_flag', kind: 'flagpole', x: 20 * T, y: 0, groundY: GY, topY: 70, castleX: 25 * T },
          { id: 'm12_goal', kind: 'goal', x: 25 * T + 26, y: GY - 32, w: 20, h: 32, style: 'castleDoor', active: true, label: '抵达城堡大门' },
        ],
      },
    },
  },
  {
    index: 2,
    id: 'stage-mario-1-3',
    name: '树冠跃径 1-3',
    subtitle: '世界 1-3 · 高空菇冠树台、巡边红龟与飞翼红龟跳跃考验',
    genre: 'mario',
    biome: 'treetop',
    previewImage: STAGE_PREVIEW_IMAGES.treetop,
    worldWidth: mario13Main.width,
    worldHeight: 270,
    spawnX: 48,
    spawnY: GY - 34,
    bgTint: '#5c94fc',
    boss: null,
    mainRoom: mario13Main,
  },
  {
    index: 3,
    id: 'stage-mario-1-4',
    name: '熔岩城堡 1-4',
    subtitle: '世界 1-4 · 旋转火棒、熔岩吊桥、酷霸姬与战斧营救',
    genre: 'mario',
    biome: 'castle',
    previewImage: STAGE_PREVIEW_IMAGES.castle,
    worldWidth: mario14Main.width,
    worldHeight: 270,
    spawnX: 48,
    spawnY: GY - 98,
    bgTint: '#0c080a',
    boss: bowserBoss,
    mainRoom: mario14Main,
  },
  {
    index: 4,
    id: 'stage-souls',
    name: '烬火遗途',
    subtitle: '五境合一 · 魂系试炼（精力控招、看破闪避、篝火回瓶）',
    genre: 'souls',
    biome: 'twilight',
    biomeZones: [
      { startX: 0, biome: 'twilight', name: '迷雾残垣', previewImage: STAGE_PREVIEW_IMAGES.twilight },
      { startX: 1080, biome: 'cavern', name: '荧窟地窖', previewImage: STAGE_PREVIEW_IMAGES.cavern },
      { startX: 2080, biome: 'sanctum', name: '曜钟回廊', previewImage: STAGE_PREVIEW_IMAGES.sanctum },
      { startX: 3080, biome: 'frost', name: '凛霜栈桥', previewImage: STAGE_PREVIEW_IMAGES.frost },
      { startX: 4080, biome: 'volcano', name: '熔核祭坛', previewImage: STAGE_PREVIEW_IMAGES.volcano },
    ],
    previewImage: STAGE_PREVIEW_IMAGES.souls,
    worldWidth: soulsMainRoom.width,
    worldHeight: soulsMainRoom.height,
    spawnX: 80,
    spawnY: 196,
    bgTint: '#171528',
    boss: soulsBoss,
    mainRoom: soulsMainRoom,
    subRooms: { souls_crypt: soulsCryptRoom },
  },
  {
    index: 5,
    id: 'stage-dungeon',
    name: '风蚀神庙',
    subtitle: '解谜地城 · 获取永久回旋镖与炸弹袋，探索 3 间纵深密室',
    genre: 'dungeon',
    biome: 'temple',
    previewImage: STAGE_PREVIEW_IMAGES.temple,
    worldWidth: dungeonMainRoom.width,
    worldHeight: dungeonMainRoom.height,
    spawnX: 64,
    spawnY: 196,
    bgTint: '#14261f',
    boss: dungeonBoss,
    mainRoom: dungeonMainRoom,
    subRooms: {
      secret_vault: {
        id: 'secret_vault',
        name: '隐藏裂墙密室',
        width: 560,
        height: 270,
        rules: { allowDoubleJump: true, allowWallJump: true, allowDash: true, useStamina: false, biome: 'temple_crypt', bgTint: '#0e0f1d', previewImage: STAGE_PREVIEW_IMAGES.temple, music: 'temple_crypt' },
        elements: [
          plat(0, 230, 560, 60, 'solid'),
          plat(0, 0, 20, 270, 'solid'),
          plat(540, 0, 20, 270, 'solid'),
          plat(240, 172, 120, 12, 'oneway'),
          prop(180, 208, 16, 22, 'brazier', 20, 0),
          prop(290, 156, 22, 16, 'chest', 20, 80, 'heart_container'),
          prop(430, 214, 22, 16, 'chest', 20, 120, 'heart_container'),
          prop(370, 214, 14, 16, 'urn', 10, 20),
          prop(390, 214, 14, 16, 'urn', 10, 20),
          pickup('sv_bomb', 220, 212, 'bomb', 4),
          door('sv_back', 48, 192, 28, 38, 'main', 388, 196, '返回神庙前庭', 'arch'),
        ],
      },
      lower_crypt: {
        id: 'lower_crypt',
        name: '底层暗渠 · 寻钥密道',
        width: 820,
        height: 270,
        rules: { allowDoubleJump: true, allowWallJump: true, allowDash: true, useStamina: false, biome: 'temple_crypt', bgTint: '#0e0f1d', previewImage: STAGE_PREVIEW_IMAGES.cavern, music: 'temple_crypt' },
        elements: [
          plat(0, 230, 820, 60, 'solid'),
          plat(0, 0, 20, 270, 'solid'),
          plat(800, 0, 20, 270, 'solid'),
          plat(240, 174, 110, 12, 'oneway'),
          plat(460, 152, 120, 12, 'oneway'),
          spike(370, 222, 60),
          prop(160, 214, 14, 16, 'urn', 10, 15),
          prop(180, 214, 14, 16, 'urn', 10, 15),
          prop(640, 208, 16, 22, 'brazier', 20, 0),
          prop(740, 214, 14, 16, 'urn', 10, 20),
          pickup('lc_small_key', 700, 206, 'smallKey', 1),
          pickup('lc_bomb', 520, 132, 'bomb', 3),
          enemy('slime', 290, 208, 180, 350),
          enemy('octorok', 520, 206, 460, 610),
          enemy('wizzrobe', 650, 130, 560, 760),
          door('lc_back', 48, 192, 28, 38, 'main', 1396, 196, '返回神庙主殿', 'arch'),
        ],
      },
      east_clockroom: {
        id: 'east_clockroom',
        name: '东侧钟室 · 大钥匙圣匣',
        width: 780,
        height: 270,
        rules: { allowDoubleJump: true, allowWallJump: true, allowDash: true, useStamina: false, biome: 'temple', bgTint: '#14261f', previewImage: STAGE_PREVIEW_IMAGES.temple, music: 'temple' },
        elements: [
          plat(0, 230, 780, 60, 'solid'),
          plat(0, 0, 20, 270, 'solid'),
          plat(760, 0, 20, 270, 'solid'),
          plat(220, 170, 110, 12, 'oneway'),
          plat(460, 158, 180, 12, 'oneway'),
          { id: 'ec_block', kind: 'pushBlock', x: 200, y: 206, w: 24, h: 24, minX: 140, maxX: 430 },
          { id: 'ec_plate', kind: 'plate', x: 375, y: 224, w: 30, h: 6, gateId: 'ec_gate' },
          { id: 'ec_gate', kind: 'gate', x: 520, y: 110, w: 12, h: 120, gateKind: 'plate', open: false },
          prop(140, 208, 16, 22, 'brazier', 20, 0),
          prop(690, 208, 16, 22, 'brazier', 20, 0),
          prop(600, 142, 22, 16, 'chest', 20, 90, 'heart_container'),
          pickup('ec_boss_key', 630, 206, 'bossKey', 1),
          pickup('ec_bomb', 270, 150, 'bomb', 3),
          enemy('sentinel', 460, 200, 400, 510),
          enemy('wizzrobe', 580, 110, 530, 680),
          door('ec_back', 48, 192, 28, 38, 'main', 1626, 98, '返回神庙高廊', 'arch'),
        ],
      },
    },
  },
];
