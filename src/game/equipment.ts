import { ComputedStats, EquipmentItem, Rarity, SaveSlotData } from './types';

export const EQUIPMENT_CATALOG: EquipmentItem[] = [
  // Weapons (subtle classic action-adventure homage)
  {
    id: 'w_iron_blade',
    name: '森境短剑',
    slot: 'weapon',
    rarity: 'common',
    cost: 0,
    atk: 15,
    crit: 0.08,
    bladeColor: '#e6edf5',
    desc: '林中遗迹传下的初代佩剑，轻巧灵动。',
  },
  {
    id: 'w_ember_sabre',
    name: '白银阔剑',
    slot: 'weapon',
    rarity: 'rare',
    cost: 160,
    atk: 25,
    crit: 0.14,
    energyRegen: 1.0,
    bladeColor: '#8ad4ff',
    desc: '锻造于古道熔炉的银锋长剑，能有效击破重甲。',
  },
  {
    id: 'w_jade_fang',
    name: '翡翠旋刃',
    slot: 'weapon',
    rarity: 'epic',
    cost: 340,
    atk: 35,
    crit: 0.21,
    speed: 0.07,
    lifesteal: 3,
    bladeColor: '#56e8b2',
    desc: '嵌有碧玉灵髓的利刃，三段终结斩可汲取生机。',
  },
  {
    id: 'w_solar_edge',
    name: '驱魔圣剑',
    slot: 'weapon',
    rarity: 'legendary',
    cost: 580,
    atk: 48,
    crit: 0.28,
    energyRegen: 2.5,
    lifesteal: 5,
    bladeColor: '#78e3ff',
    desc: '神殿深处沉睡的湛蓝圣锋，剑芒辉耀可退暗影。',
  },

  // Armors (classic color-coded tunics homage)
  {
    id: 'a_travel_cloak',
    name: '森境绿衫',
    slot: 'armor',
    rarity: 'common',
    cost: 0,
    maxHp: 110,
    def: 2,
    desc: '轻盈结实的翠绿旅人长衫，行动敏捷。',
  },
  {
    id: 'a_bronze_brigandine',
    name: '赤铜山甲',
    slot: 'armor',
    rarity: 'rare',
    cost: 150,
    maxHp: 150,
    def: 6,
    desc: '岩地工匠打造的耐热甲胄，大幅削减重击伤害。',
  },
  {
    id: 'a_moss_plate',
    name: '蔚蓝鳞铠',
    slot: 'armor',
    rarity: 'epic',
    cost: 310,
    maxHp: 195,
    def: 10,
    speed: 0.05,
    energyRegen: 1.4,
    desc: '水脉族裔编织的轻盈鳞甲，兼顾防护与身法。',
  },
  {
    id: 'a_cinder_aegis',
    name: '曜金勇袍',
    slot: 'armor',
    rarity: 'legendary',
    cost: 540,
    maxHp: 250,
    def: 15,
    speed: 0.06,
    desc: '圣殿试炼加冕的流金战衣，坚不可摧。',
  },

  // Relics (three-virtue triangle homage)
  {
    id: 'r_brass_compass',
    name: '古迹罗盘',
    slot: 'relic',
    rarity: 'common',
    cost: 0,
    speed: 0.03,
    energyRegen: 0.8,
    desc: '微弱共鸣的黄铜古物，指引隐秘宝箱与封印。',
  },
  {
    id: 'r_ember_signet',
    name: '赤炎力徽',
    slot: 'relic',
    rarity: 'rare',
    cost: 140,
    atk: 8,
    crit: 0.09,
    energyRegen: 1.4,
    desc: '镌刻三角火纹的护符，激发斩击爆发力。',
  },
  {
    id: 'r_spore_heart',
    name: '苍露智晶',
    slot: 'relic',
    rarity: 'epic',
    cost: 290,
    maxHp: 40,
    lifesteal: 4,
    energyRegen: 2.0,
    desc: '澄澈如泪的幽蓝晶核，令技力生生不息。',
  },
  {
    id: 'r_bell_crest',
    name: '勇气圣徽',
    slot: 'relic',
    rarity: 'legendary',
    cost: 500,
    atk: 14,
    def: 5,
    crit: 0.12,
    energyRegen: 3.0,
    speed: 0.08,
    desc: '光辉三角的至高庇佑，全面强化试炼者潜能。',
  },
];

export const ITEM_BY_ID: Record<string, EquipmentItem> = Object.fromEntries(
  EQUIPMENT_CATALOG.map((item) => [item.id, item])
);

export const RARITY_LABEL: Record<Rarity, string> = {
  common: '凡品',
  rare: '精良',
  epic: '史诗',
  legendary: '传说',
};

export const RARITY_COLOR: Record<Rarity, string> = {
  common: '#c8c4d4',
  rare: '#6ab4ff',
  epic: '#c388ff',
  legendary: '#f5be58',
};

export const SLOT_LABEL = {
  weapon: '武器',
  armor: '衣甲',
  relic: '圣遗',
};

export function computePlayerStats(save: SaveSlotData): ComputedStats {
  const w = ITEM_BY_ID[save.equipped.weapon] ?? ITEM_BY_ID.w_iron_blade;
  const a = ITEM_BY_ID[save.equipped.armor] ?? ITEM_BY_ID.a_travel_cloak;
  const r = ITEM_BY_ID[save.equipped.relic] ?? ITEM_BY_ID.r_brass_compass;

  const items = [w, a, r];
  const bonusHearts = (save.heartContainers ?? 0) * 20;
  const maxHp = (items.reduce((s, it) => s + (it.maxHp ?? 0), 0) || 110) + bonusHearts;
  const atk = items.reduce((s, it) => s + (it.atk ?? 0), 0) || 15;
  const def = items.reduce((s, it) => s + (it.def ?? 0), 0);
  const crit = Math.min(0.65, items.reduce((s, it) => s + (it.crit ?? 0), 0));
  const speedMul = 1 + items.reduce((s, it) => s + (it.speed ?? 0), 0);
  const energyRegen = items.reduce((s, it) => s + (it.energyRegen ?? 0), 0);
  const lifesteal = items.reduce((s, it) => s + (it.lifesteal ?? 0), 0);

  return {
    maxHp,
    atk,
    def,
    crit,
    speedMul,
    energyRegen,
    lifesteal,
    bladeColor: w.bladeColor ?? '#e6edf5',
  };
}
