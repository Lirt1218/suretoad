export type Language = 'zh' | 'en';

const LANG_KEY = 'super_crossover_bus_lang_v2';

export function loadLanguage(): Language {
  try {
    const raw = localStorage.getItem(LANG_KEY);
    if (raw === 'en' || raw === 'zh') return raw;
  } catch {
    // ignore storage errors
  }
  return 'en';
}

export function saveLanguage(lang: Language): void {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // ignore storage errors
  }
}

export function tx(lang: Language, zh: string, en: string): string {
  return lang === 'en' ? en : zh;
}

const STAGE_EN: Record<string, { name: string; subtitle: string }> = {
  'stage-mario-1-1': { name: 'Meadow Run 1-1', subtitle: 'World 1-1 · Question Blocks, Secret Pipe & Flagpole' },
  'stage-mario-1-2': { name: 'Deep Cavern 1-2', subtitle: 'World 1-2 · Piranha Pipes, Lifts & Warp Zone' },
  'stage-mario-1-3': { name: 'Sky Treetops 1-3', subtitle: 'World 1-3 · Mushroom Caps & Winged Koopas' },
  'stage-mario-1-4': { name: 'Magma Keep 1-4', subtitle: 'World 1-4 · Fire-Bars, Bowsette & Final Axe' },
  'stage-souls': { name: 'Ember Citadel', subtitle: 'Five Biomes in One · Stamina, Parry & Bonfires' },
  'stage-dungeon': { name: 'Windspire Temple', subtitle: 'Puzzle Dungeon · Boomerang, Bombs & Secret Crypts' },
  souls_citadel: { name: 'Ember Citadel', subtitle: 'Five Biomes in One · Stamina, Parry & Bonfires' },
  wind_temple: { name: 'Windspire Temple', subtitle: 'Puzzle Dungeon · Boomerang, Bombs & Secret Crypts' },
  mario_1_1: { name: 'Meadow Run 1-1', subtitle: 'World 1-1 · Question Blocks, Secret Pipe & Flagpole' },
  mario_1_2: { name: 'Deep Cavern 1-2', subtitle: 'World 1-2 · Piranha Pipes, Lifts & Warp Zone' },
  mario_1_3: { name: 'Sky Treetops 1-3', subtitle: 'World 1-3 · Mushroom Caps & Winged Koopas' },
  mario_1_4: { name: 'Magma Keep 1-4', subtitle: 'World 1-4 · Fire-Bars, Bowsette & Final Axe' },
};

const ROOM_EN: Record<string, string> = {
  '晴空菌野 1-1': 'Meadow Run 1-1',
  '地底管道 1-2': 'Deep Cavern 1-2',
  '树冠跃径 1-3': 'Sky Treetops 1-3',
  '熔岩城堡 1-4': 'Magma Keep 1-4',
  '地下金币密室': 'Coin Bonus Room',
  '1-2 地下金币宝库': '1-2 Coin Vault',
  '1-2 地面出口': '1-2 Surface Exit',
  '烬火遗途': 'Ember Citadel',
  '迷雾残垣': 'Mist Ruins',
  '荧窟地窖': 'Glowspore Vault',
  '曜钟回廊': 'Bell Cloister',
  '凛霜栈桥': 'Frost Trestle',
  '熔核祭坛': 'Magma Altar',
  '钟庭隐藏暗室': 'Bell Hidden Crypt',
  '风蚀神庙': 'Windspire Temple',
  '隐藏裂墙密室': 'Cracked Wall Vault',
  '底层暗渠 · 寻钥密道': 'Lower Crypt · Key Path',
  '东侧钟室 · 大钥匙圣匣': 'East Clockroom · Boss Key',
  '曜钟斗场': 'Sunbell Arena',
  '风蚀神台': 'Windspire Dais',
  '晴空菌原': 'Sunny Meadow',
  '地底砖窟': 'Brick Cavern',
  '云海树冠': 'Cloud Treetops',
  '熔核王座': 'Magma Throne',
};

export function localizeStageName(lang: Language, id: string, zhName: string): string {
  if (lang === 'zh') return zhName;
  if (id.startsWith('versus_')) return zhName.replace('对战 · ', 'Versus · ');
  return STAGE_EN[id]?.name ?? ROOM_EN[zhName] ?? zhName;
}

export function localizeStageSubtitle(lang: Language, id: string, zhSub: string): string {
  if (lang === 'zh') return zhSub;
  return STAGE_EN[id]?.subtitle ?? zhSub;
}

export function localizeRoomName(lang: Language, zhName: string): string {
  if (lang === 'zh') return zhName;
  return ROOM_EN[zhName] ?? ARENA_EN[zhName] ?? zhName;
}

const BOSS_EN: Record<string, { name: string; title: string }> = {
  sovereign: { name: 'Ignis, Five-Ember Oathkeeper', title: 'Residual Soul of Five Realms' },
  eyegolem: { name: 'Amos, Gale Eye Colossus', title: 'Strike the Eye with Boomerang or Bombs!' },
  bowser: { name: 'Bowsette, Magma Queen', title: 'Dodge Triple Flames or Sever the Axe!' },
  barg: { name: 'Barg, Ruin Warden', title: 'First Oathbreaker' },
  vespe: { name: 'Vespe, Spore Queen', title: 'Hollow Matriarch' },
  solens: { name: 'Solens, Frost Bell', title: 'Rime Arbiter' },
  verlun: { name: 'Verlun, Ashfang', title: 'Crag Stalker' },
  ignis: { name: 'Ignis, Core Tyrant', title: 'Furnace Sovereign' },
};

export function localizeBossName(lang: Language, id: string, fallback: string): string {
  if (lang === 'zh') return id === 'bowser' ? '酷霸姬·熔焰女王' : fallback;
  return BOSS_EN[id]?.name ?? fallback;
}

export function localizeBossTitle(lang: Language, id: string, fallback: string): string {
  if (lang === 'zh') return id === 'bowser' ? '闪避三连炎弹与震地跃击，或斩断战斧！' : fallback;
  return BOSS_EN[id]?.title ?? fallback;
}

export const ENEMY_EN: Record<string, { name: string; tag: string }> = {
  sentinel: { name: 'Ashen Sentinel', tag: 'Shield' },
  archer: { name: 'Ghost Bower', tag: 'Triple' },
  charger: { name: 'Iron Tusk', tag: 'Charge' },
  wisp: { name: 'Hollow Wisp', tag: 'Dive' },
  frost_golem: { name: 'Frost Golem', tag: 'Heavy' },
  magma_imp: { name: 'Magma Imp', tag: 'Dash' },
  octorok: { name: 'Sand Octorok', tag: 'Ambush' },
  slime: { name: 'Azure Slime', tag: 'Split' },
  mini_slime: { name: 'Mini Slime', tag: 'Agile' },
  wizzrobe: { name: 'Arcane Mage', tag: 'Blink' },
  goomba: { name: 'Goomba', tag: 'Classic' },
  koopa: { name: 'Green Koopa', tag: 'Shell' },
  red_koopa: { name: 'Red Koopa', tag: 'Patrol' },
  paratroopa: { name: 'Paratroopa', tag: 'Winged' },
  piranha: { name: 'Piranha Plant', tag: 'Pipe' },
  dummy: { name: 'Scarecrow', tag: 'Dummy' },
};

export const ARENA_EN: Record<string, string> = {
  arena_sanctum: 'Sunbell Arena',
  arena_temple: 'Windspire Dais',
  arena_meadow: 'Sunny Meadow',
  arena_underground: 'Brick Cavern',
  arena_treetop: 'Cloud Treetops',
  arena_castle: 'Magma Throne',
};

export function localizeArenaName(lang: Language, id: string, zhName: string): string {
  if (lang === 'zh') return zhName;
  return ARENA_EN[id] ?? ROOM_EN[zhName] ?? zhName;
}

export function localizeEnemyName(lang: Language, type: string, zhName: string): string {
  if (lang === 'zh') return zhName;
  return ENEMY_EN[type]?.name ?? zhName;
}
