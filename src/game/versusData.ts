import { Language, localizeBossName, localizeEnemyName } from './i18n';
import { STAGE_PREVIEW_IMAGES } from './levels';
import { BiomeId, BossConfig, EnemyType, LevelElement, StageConfig, VersusConfig } from './types';

export interface VersusArenaOption {
  id: string;
  name: string;
  biome: BiomeId;
  bgTint: string;
  previewImage: string;
  music: StageConfig['mainRoom']['rules']['music'];
  platformStyle?: 'castleBridge' | 'greenCap' | 'lift' | 'redCap' | 'stone' | 'tanCap' | 'wood';
}

export const VERSUS_ARENAS: VersusArenaOption[] = [
  {
    id: 'arena_sanctum',
    name: '曜钟斗场',
    biome: 'sanctum',
    bgTint: '#15101b',
    previewImage: STAGE_PREVIEW_IMAGES.sanctum,
    music: 'versus',
    platformStyle: 'stone',
  },
  {
    id: 'arena_temple',
    name: '风蚀神台',
    biome: 'temple',
    bgTint: '#14261f',
    previewImage: STAGE_PREVIEW_IMAGES.temple,
    music: 'versus',
    platformStyle: 'stone',
  },
  {
    id: 'arena_meadow',
    name: '晴空菌原',
    biome: 'meadow',
    bgTint: '#5c94fc',
    previewImage: STAGE_PREVIEW_IMAGES.meadow,
    music: 'versus',
    platformStyle: 'wood',
  },
  {
    id: 'arena_underground',
    name: '地底砖窟',
    biome: 'underground',
    bgTint: '#040814',
    previewImage: STAGE_PREVIEW_IMAGES.underground,
    music: 'underground',
    platformStyle: 'stone',
  },
  {
    id: 'arena_treetop',
    name: '云海树冠',
    biome: 'treetop',
    bgTint: '#5c94fc',
    previewImage: STAGE_PREVIEW_IMAGES.treetop,
    music: 'treetop',
    platformStyle: 'greenCap',
  },
  {
    id: 'arena_castle',
    name: '熔核王座',
    biome: 'castle',
    bgTint: '#090608',
    previewImage: STAGE_PREVIEW_IMAGES.castle,
    music: 'castle',
    platformStyle: 'castleBridge',
  },
];

export interface VersusEnemyOption {
  type: EnemyType;
  name: string;
  tag: string;
  hp: number;
}

export const VERSUS_ENEMY_LIST: VersusEnemyOption[] = [
  { type: 'goomba', name: '褐冠蘑菇怪', tag: '经典', hp: 90 },
  { type: 'koopa', name: '绿甲龟兵', tag: '甲壳', hp: 130 },
  { type: 'red_koopa', name: '赤甲龟兵', tag: '巡猎', hp: 140 },
  { type: 'paratroopa', name: '羽翼飞龟', tag: '空战', hp: 145 },
  { type: 'piranha', name: '食人花妖', tag: '毒口', hp: 145 },
  { type: 'slime', name: '翡翠胶怪', tag: '分裂', hp: 155 },
  { type: 'mini_slime', name: '小胶怪', tag: '敏捷', hp: 80 },
  { type: 'octorok', name: '沙窟章炮', tag: '伏击', hp: 125 },
  { type: 'wizzrobe', name: '秘法游师', tag: '瞬移', hp: 175 },
  { type: 'sentinel', name: '烬卫骑士', tag: '盾卫', hp: 205 },
  { type: 'archer', name: '灰烬弓手', tag: '三连', hp: 140 },
  { type: 'charger', name: '铁棘狂猪', tag: '冲锋', hp: 195 },
  { type: 'wisp', name: '幽烛怨灵', tag: '俯冲', hp: 140 },
  { type: 'frost_golem', name: '凛霜巨像', tag: '首领级', hp: 520 },
  { type: 'magma_imp', name: '熔火小鬼', tag: '突袭', hp: 155 },
];

export const ENEMY_SPAWN_HEIGHT: Record<EnemyType, number> = {
  goomba: 16,
  koopa: 16,
  red_koopa: 16,
  paratroopa: 16,
  piranha: 22,
  slime: 18,
  mini_slime: 12,
  octorok: 18,
  wizzrobe: 28,
  sentinel: 28,
  archer: 28,
  charger: 26,
  wisp: 18,
  frost_golem: 40,
  magma_imp: 20,
  dummy: 34,
};

export interface VersusBossOption {
  id: BossConfig['id'];
  name: string;
  title: string;
  baseHp: number;
  phases: number;
}

export const VERSUS_BOSS_LIST: VersusBossOption[] = [
  { id: 'sovereign', name: '五烬守誓者·伊格尼', title: '灰烬之主', baseHp: 960, phases: 3 },
  { id: 'eyegolem', name: '辉瞳巨像·阿摩斯', title: '神庙守望者', baseHp: 780, phases: 2 },
  { id: 'bowser', name: '酷霸姬·熔焰女王', title: '赤焰大魔王', baseHp: 1120, phases: 2 },
];

export const VERSUS_CRUSADE_TOTAL = VERSUS_ENEMY_LIST.length + VERSUS_BOSS_LIST.length;

export function getCrusadeEntry(index: number): { kind: 'enemy'; enemyType: EnemyType } | { kind: 'boss'; bossId: BossConfig['id'] } {
  if (index < VERSUS_ENEMY_LIST.length) {
    return { kind: 'enemy', enemyType: VERSUS_ENEMY_LIST[index].type };
  }
  const bossIdx = Math.min(VERSUS_BOSS_LIST.length - 1, Math.max(0, index - VERSUS_ENEMY_LIST.length));
  return { kind: 'boss', bossId: VERSUS_BOSS_LIST[bossIdx].id };
}

export function formatVersusDifficulty(diff: VersusConfig['difficulty'], lang: Language = 'zh'): string {
  if (lang === 'en') {
    return diff === 'inferno' ? 'Hard' : diff === 'hard' ? 'Normal' : 'Easy';
  }
  return diff === 'inferno' ? '困难' : diff === 'hard' ? '普通' : '简单';
}

export function getVersusOpponentName(config: VersusConfig, lang: Language = 'zh'): string {
  const diffLabel = formatVersusDifficulty(config.difficulty, lang);

  if (config.mode === 'online') {
    return lang === 'en' ? `Online Rival` : `在线对手`;
  }
  if (config.mode === 'local_2p') return lang === 'en' ? 'Player 2 (P2)' : '玩家 2 (P2)';
  if (config.mode === 'cpu_vs_cpu') {
    if (config.watchSubMode === 'boss') {
      const b = VERSUS_BOSS_LIST.find((x) => x.id === config.bossId) ?? VERSUS_BOSS_LIST[0];
      return localizeBossName(lang, b.id, b.name);
    }
    if (config.watchSubMode === 'enemy') {
      const e = VERSUS_ENEMY_LIST.find((x) => x.type === config.enemyType) ?? VERSUS_ENEMY_LIST[0];
      return localizeEnemyName(lang, e.type, e.name);
    }
    const p2Diff = formatVersusDifficulty(config.cpuP2Difficulty ?? config.difficulty, lang);
    return lang === 'en' ? `CPU 2 · ${p2Diff}` : `CPU2·${p2Diff}`;
  }
  if (config.mode === 'practice' && config.practiceKind === 'dummy') {
    return lang === 'en' ? 'Scarecrow Dummy' : '练习稻草人';
  }
  if (config.mode === 'crusade') {
    if (config.bossId) {
      const b = VERSUS_BOSS_LIST.find((x) => x.id === config.bossId) ?? VERSUS_BOSS_LIST[0];
      return localizeBossName(lang, b.id, b.name);
    }
    const e = VERSUS_ENEMY_LIST.find((x) => x.type === config.enemyType) ?? VERSUS_ENEMY_LIST[0];
    return localizeEnemyName(lang, e.type, e.name);
  }
  if (config.mode === 'smash') {
    if (config.smashKind === 'dummy') return lang === 'en' ? 'Ring-Out Dummy' : '击飞稻草人';
    if (config.smashKind === 'boss' || (config.smashKind === 'crusade' && config.bossId)) {
      const b = VERSUS_BOSS_LIST.find((x) => x.id === config.bossId) ?? VERSUS_BOSS_LIST[0];
      return localizeBossName(lang, b.id, b.name);
    }
    if (config.smashKind === 'enemy' || config.smashKind === 'crusade') {
      const e = VERSUS_ENEMY_LIST.find((x) => x.type === config.enemyType) ?? VERSUS_ENEMY_LIST[0];
      return localizeEnemyName(lang, e.type, e.name);
    }
    return lang === 'en' ? `CPU Duelist · ${diffLabel}` : `人机剑士·${diffLabel}`;
  }
  if (config.mode === 'cpu_fighter') {
    return lang === 'en' ? `CPU Duelist · ${diffLabel}` : `人机剑士·${diffLabel}`;
  }
  if (config.mode === 'practice' && config.practiceKind === 'boss') {
    const b = VERSUS_BOSS_LIST.find((x) => x.id === config.bossId) ?? VERSUS_BOSS_LIST[0];
    return localizeBossName(lang, b.id, b.name);
  }
  const e = VERSUS_ENEMY_LIST.find((x) => x.type === config.enemyType) ?? VERSUS_ENEMY_LIST[0];
  return localizeEnemyName(lang, e.type, e.name);
}

export function buildVersusStage(config: VersusConfig): StageConfig {
  const arena = VERSUS_ARENAS.find((a) => a.id === config.arenaId) ?? VERSUS_ARENAS[0];
  const isSmash =
    config.mode === 'smash' ||
    (config.mode === 'cpu_vs_cpu' && config.watchSubMode === 'smash') ||
    (config.mode === 'online' && config.onlineSubMode === 'smash');
  const W = 540;
  const H = 270;
  const GY = isSmash ? 204 : 232;
  const pStyle = arena.platformStyle ?? 'stone';
  const diffMult = config.difficulty === 'inferno' ? 1.45 : config.difficulty === 'hard' ? 1.2 : 1.0;

  const elements: LevelElement[] = isSmash
    ? [
        // Floating Smash-style open ring-out stage — NO side walls so fighters can be launched off!
        { id: 'vs_smash_main', kind: 'platform', x: 95, y: GY, w: 350, h: 18, platformKind: 'solid', style: pStyle },
        { id: 'vs_plat_l', kind: 'platform', x: 120, y: 152, w: 86, h: 10, platformKind: 'oneway', style: pStyle },
        { id: 'vs_plat_r', kind: 'platform', x: 334, y: 152, w: 86, h: 10, platformKind: 'oneway', style: pStyle },
        { id: 'vs_plat_top', kind: 'platform', x: Math.round(W / 2 - 48), y: 104, w: 96, h: 10, platformKind: 'oneway', style: pStyle },
      ]
    : [
        // Solid floor & tall side walls so fighters can wall-jump and bounce!
        { id: 'vs_floor', kind: 'platform', x: 0, y: GY, w: W, h: 48, platformKind: 'solid', style: pStyle },
        { id: 'vs_wall_l', kind: 'platform', x: 0, y: 0, w: 16, h: H, platformKind: 'solid', style: pStyle },
        { id: 'vs_wall_r', kind: 'platform', x: W - 16, y: 0, w: 16, h: H, platformKind: 'solid', style: pStyle },
        // Symmetric tactical battleground platforms
        { id: 'vs_plat_l', kind: 'platform', x: 76, y: 176, w: 104, h: 12, platformKind: 'oneway', style: pStyle },
        { id: 'vs_plat_r', kind: 'platform', x: W - 180, y: 176, w: 104, h: 12, platformKind: 'oneway', style: pStyle },
        { id: 'vs_plat_top', kind: 'platform', x: Math.round(W / 2 - 58), y: 122, w: 116, h: 12, platformKind: 'oneway', style: pStyle },
        // Wall-jump pillars near edges for vertical aerial outplays
        { id: 'vs_pillar_l', kind: 'platform', x: 16, y: 112, w: 18, h: 120, platformKind: 'solid', style: pStyle },
        { id: 'vs_pillar_r', kind: 'platform', x: W - 34, y: 112, w: 18, h: 120, platformKind: 'solid', style: pStyle },
      ];

  let bossCfg: BossConfig | null = null;
  const wantDummy =
    (config.mode === 'practice' && config.practiceKind === 'dummy') ||
    (config.mode === 'smash' && config.smashKind === 'dummy');
  const wantBoss =
    ((config.mode === 'practice' && config.practiceKind === 'boss') ||
      (config.mode === 'smash' && (config.smashKind === 'boss' || config.smashKind === 'crusade')) ||
      config.mode === 'crusade' ||
      (config.mode === 'cpu_vs_cpu' && config.watchSubMode === 'boss')) &&
    Boolean(config.bossId);
  const wantEnemy =
    !wantBoss &&
    ((config.mode === 'practice' && config.practiceKind === 'enemy') ||
      config.mode === 'crusade' ||
      (config.mode === 'smash' && (config.smashKind === 'enemy' || config.smashKind === 'crusade')) ||
      (config.mode === 'cpu_vs_cpu' && config.watchSubMode === 'enemy'));

  if (wantDummy) {
    const dh = ENEMY_SPAWN_HEIGHT.dummy;
    elements.push({
      id: 'vs_dummy_1',
      kind: 'enemy',
      x: isSmash ? 330 : W - 150,
      y: GY - dh - 1,
      enemyType: 'dummy',
      patrolMin: 40,
      patrolMax: W - 40,
    });
  } else if (wantEnemy && config.enemyType) {
    const isFly = config.enemyType === 'wisp' || config.enemyType === 'paratroopa' || config.enemyType === 'magma_imp';
    const spawnH = ENEMY_SPAWN_HEIGHT[config.enemyType] ?? 32;
    elements.push({
      id: 'vs_enemy_1',
      kind: 'enemy',
      x: isSmash ? 340 : W - 140,
      // Spawn cleanly ABOVE the floor using true entity height (fixes Frost Golem floor-clip teleport bug!)
      y: isFly ? 144 : GY - spawnH - 2,
      enemyType: config.enemyType,
      patrolMin: isSmash ? 102 : 40,
      patrolMax: isSmash ? 438 : W - 40,
      winged: config.enemyType === 'paratroopa',
    });
  } else if (wantBoss && config.bossId) {
    const info = VERSUS_BOSS_LIST.find((b) => b.id === config.bossId) ?? VERSUS_BOSS_LIST[0];
    const bossH = info.id === 'eyegolem' ? 72 : info.id === 'bowser' ? 56 : 64;
    const bc: BossConfig = {
      id: info.id,
      name: info.name,
      title: info.title,
      x: isSmash ? 320 : W - 145,
      y: GY - bossH - 2,
      maxHp: Math.round(info.baseHp * diffMult),
      arenaMinX: isSmash ? 98 : 38,
      arenaMaxX: isSmash ? 442 : W - 38,
      phases: info.phases,
    };
    bossCfg = bc;
    elements.push({
      id: 'vs_boss_1',
      kind: 'boss',
      x: bc.x,
      y: bc.y,
      boss: bc,
    });
  }

  const rules = {
    allowDoubleJump: true,
    allowWallJump: true,
    allowDash: true,
    useStamina: false,
    biome: arena.biome,
    bgTint: arena.bgTint,
    previewImage: arena.previewImage,
    music: arena.music ?? 'versus',
  };

  return {
    index: 99,
    id: `versus_${arena.id}`,
    name: `对战 · ${arena.name}`,
    subtitle: getVersusOpponentName(config),
    genre: arena.biome === 'meadow' || arena.biome === 'underground' || arena.biome === 'treetop' || arena.biome === 'castle' ? 'mario' : 'souls',
    biome: arena.biome,
    previewImage: arena.previewImage,
    worldWidth: W,
    worldHeight: H,
    spawnX: isSmash ? 158 : 98,
    spawnY: GY - 32,
    bgTint: arena.bgTint,
    boss: bossCfg,
    mainRoom: {
      id: 'main',
      name: arena.name,
      width: W,
      height: H,
      rules,
      elements,
    },
  };
}
