import { STAGE_PREVIEW_IMAGES } from './levels';
import { LevelElement, RoomDefinition, StageConfig, StageGenre } from './types';

export interface CustomLevelRecord {
  id: string;
  name: string;
  subtitle: string;
  genre: StageGenre;
  spawnX: number;
  spawnY: number;
  updatedAt: number;
  room: RoomDefinition;
}

const STORAGE_KEY = 'emberblade_custom_levels_v1';

export function loadCustomLevels(): CustomLevelRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((r): r is CustomLevelRecord => Boolean(r && r.id && r.room && Array.isArray(r.room.elements)));
  } catch {
    return [];
  }
}

export function saveCustomLevels(levels: CustomLevelRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(levels));
  } catch {
    // ignore storage quota errors gracefully
  }
}

export function upsertCustomLevel(rec: CustomLevelRecord): CustomLevelRecord[] {
  const list = loadCustomLevels();
  const idx = list.findIndex((x) => x.id === rec.id);
  const next: CustomLevelRecord = { ...rec, updatedAt: Date.now() };
  if (idx >= 0) {
    list[idx] = next;
  } else {
    list.unshift(next);
  }
  saveCustomLevels(list);
  return list;
}

export function deleteCustomLevel(id: string): CustomLevelRecord[] {
  const list = loadCustomLevels().filter((x) => x.id !== id);
  saveCustomLevels(list);
  return list;
}

export function createBlankCustomLevel(name = '新建关卡'): CustomLevelRecord {
  const id = `custom_${Date.now().toString(36)}`;
  const elements: LevelElement[] = [
    { id: 'pl_ground_1', kind: 'platform', x: 0, y: 232, w: 960, h: 48, platformKind: 'solid', style: 'stone' },
    { id: 'pl_wall_l', kind: 'platform', x: -16, y: 0, w: 16, h: 280, platformKind: 'solid', style: 'stone' },
    { id: 'pl_step_1', kind: 'platform', x: 180, y: 182, w: 96, h: 14, platformKind: 'oneway', style: 'stone' },
    { id: 'pl_step_2', kind: 'platform', x: 340, y: 142, w: 112, h: 14, platformKind: 'oneway', style: 'stone' },
    { id: 'en_1', kind: 'enemy', x: 260, y: 204, enemyType: 'sentinel', patrolMin: 180, patrolMax: 340 },
    { id: 'en_2', kind: 'enemy', x: 520, y: 208, enemyType: 'goomba', patrolMin: 420, patrolMax: 620 },
    { id: 'blk_1', kind: 'block', x: 212, y: 132, w: 16, h: 16, blockKind: 'question', contents: 'mushroom' },
    { id: 'blk_2', kind: 'block', x: 228, y: 132, w: 16, h: 16, blockKind: 'brick', contents: 'coin' },
    { id: 'cp_1', kind: 'checkpoint', x: 460, y: 204, label: '中场篝火' },
    { id: 'goal_1', kind: 'goal', x: 880, y: 184, w: 32, h: 48, style: 'portal', label: '终点', active: true },
  ];

  return {
    id,
    name,
    subtitle: '自制关卡',
    genre: 'souls',
    spawnX: 48,
    spawnY: 196,
    updatedAt: Date.now(),
    room: {
      id: 'main',
      name,
      width: 960,
      height: 270,
      rules: {
        allowDoubleJump: true,
        allowWallJump: true,
        allowDash: true,
        useStamina: false,
        biome: 'twilight',
        bgTint: '#0e111d',
        previewImage: STAGE_PREVIEW_IMAGES.twilight,
        music: 'twilight',
      },
      elements,
    },
  };
}

export function cloneStageToCustomLevel(stage: StageConfig): CustomLevelRecord {
  const id = `custom_${stage.id}_${Date.now().toString(36).slice(-4)}`;
  const clonedElements: LevelElement[] = JSON.parse(JSON.stringify(stage.mainRoom.elements));
  const room: RoomDefinition = {
    id: 'main',
    name: `${stage.name} (副本)`,
    width: stage.mainRoom.width,
    height: stage.mainRoom.height,
    rules: {
      ...stage.mainRoom.rules,
      allowDoubleJump: true,
      allowWallJump: true,
      allowDash: true,
    },
    elements: clonedElements,
  };

  return {
    id,
    name: `${stage.name} · 改`,
    subtitle: stage.subtitle,
    genre: stage.genre,
    spawnX: stage.spawnX,
    spawnY: stage.spawnY,
    updatedAt: Date.now(),
    room,
  };
}

export function customLevelToStage(rec: CustomLevelRecord): StageConfig {
  const r = rec.room;
  const rules = {
    ...r.rules,
    allowDoubleJump: true,
    allowWallJump: true,
    allowDash: true,
  };
  const bossEl = r.elements.find((el) => el.kind === 'boss');
  const clonedElements: LevelElement[] = JSON.parse(JSON.stringify(r.elements));
  return {
    index: 100,
    id: rec.id,
    name: rec.name || r.name,
    subtitle: rec.subtitle || '玩家自制关卡',
    genre: rec.genre ?? 'souls',
    biome: rules.biome,
    previewImage: rules.previewImage || STAGE_PREVIEW_IMAGES.twilight,
    worldWidth: Math.max(320, r.width),
    worldHeight: Math.max(240, r.height),
    spawnX: rec.spawnX,
    spawnY: rec.spawnY,
    bgTint: rules.bgTint,
    boss: bossEl && bossEl.kind === 'boss' ? { ...bossEl.boss } : null,
    mainRoom: {
      ...r,
      id: 'main',
      name: rec.name || r.name,
      width: Math.max(320, r.width),
      height: Math.max(240, r.height),
      rules,
      elements: clonedElements,
    },
  };
}
