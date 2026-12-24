import {
  AxeTrigger,
  BombableWall,
  BossConfig,
  Checkpoint,
  CrystalToggle,
  EnemySpawn,
  FixedPickupSpawn,
  FlagpoleConfig,
  GoalPoint,
  Hazard,
  LevelElement,
  MarioBlock,
  MarioPipe,
  NpcEntity,
  Platform,
  PressurePlate,
  PropItem,
  PushBlock,
  PuzzleGate,
  RoomDefinition,
  RoomDoor,
  ShortcutLever,
} from './types';

export interface ElementCatalogEntry {
  kind: LevelElement['kind'];
  label: string;
  category: 'terrain' | 'hazard' | 'enemy' | 'puzzle' | 'item' | 'goal';
  defaultW: number;
  defaultH: number;
  description: string;
}

/**
 * Unified element catalog ready for a future visual Level Editor palette.
 */
export const ELEMENT_CATALOG: Record<LevelElement['kind'], ElementCatalogEntry> = {
  platform: { kind: 'platform', label: '平台 / 移动台 / 树冠', category: 'terrain', defaultW: 64, defaultH: 16, description: '实体、单向、桥梁、树冠或移动平台' },
  block: { kind: 'block', label: '方砖 / 问号砖', category: 'terrain', defaultW: 16, defaultH: 16, description: '可顶碎砖块、问号砖、隐藏砖、阶梯砖' },
  pipe: { kind: 'pipe', label: '水管 / 传送管', category: 'terrain', defaultW: 32, defaultH: 48, description: '可钻入密室或跨关传送的经典水管' },
  wall: { kind: 'wall', label: '裂纹炸墙', category: 'puzzle', defaultW: 24, defaultH: 64, description: '可用炸弹炸开的暗门墙壁' },
  hazard: { kind: 'hazard', label: '地刺 / 熔岩 / 火棒', category: 'hazard', defaultW: 48, defaultH: 12, description: '尖刺陷阱、沸腾熔岩或旋转火球棒' },
  enemy: { kind: 'enemy', label: '敌人', category: 'enemy', defaultW: 24, defaultH: 24, description: '魂系、神庙或像素 1-1~1-4 敌人' },
  boss: { kind: 'boss', label: '首领 Boss', category: 'enemy', defaultW: 48, defaultH: 56, description: '阶段式首领或城堡库巴' },
  prop: { kind: 'prop', label: '木箱 / 宝箱 / 火盆', category: 'item', defaultW: 20, defaultH: 20, description: '可破坏物件与奖励宝箱' },
  door: { kind: 'door', label: '房门 / 传送门', category: 'puzzle', defaultW: 28, defaultH: 46, description: '通往纵深密室或跨关卡的门扉' },
  pushBlock: { kind: 'pushBlock', label: '推箱石块', category: 'puzzle', defaultW: 24, defaultH: 24, description: '可推动至压板的解谜石块' },
  plate: { kind: 'plate', label: '重力压板', category: 'puzzle', defaultW: 28, defaultH: 6, description: '触发关联闸门开启' },
  gate: { kind: 'gate', label: '机关闸门', category: 'puzzle', defaultW: 16, defaultH: 68, description: '由压板、水晶、拉杆或首领控制' },
  crystalToggle: { kind: 'crystalToggle', label: '红蓝水晶开关', category: 'puzzle', defaultW: 16, defaultH: 24, description: '击打切换红蓝机关门' },
  lever: { kind: 'lever', label: '捷径拉杆', category: 'puzzle', defaultW: 16, defaultH: 24, description: '拉动永久开启捷径门' },
  checkpoint: { kind: 'checkpoint', label: '篝火 / 存档点', category: 'goal', defaultW: 20, defaultH: 28, description: '回复生命、补瓶并记录复活点' },
  seal: { kind: 'seal', label: '古迹封印', category: 'puzzle', defaultW: 18, defaultH: 30, description: '可点亮的仪式碑石' },
  pickup: { kind: 'pickup', label: '固定道具 / 秘宝', category: 'item', defaultW: 16, defaultH: 16, description: '回旋镖、炸弹袋、钥匙、心之容器等' },
  flagpole: { kind: 'flagpole', label: '终点旗杆', category: 'goal', defaultW: 12, defaultH: 160, description: '滑下后自动走向城堡过关点' },
  axe: { kind: 'axe', label: '断桥战斧', category: 'goal', defaultW: 16, defaultH: 16, description: '砍断吊桥使库巴坠落并开启过关点' },
  npc: { kind: 'npc', label: 'NPC 侍从', category: 'goal', defaultW: 16, defaultH: 24, description: '过关前对话角色（如蘑菇侍从）' },
  goal: { kind: 'goal', label: '统一过关点', category: 'goal', defaultW: 32, defaultH: 48, description: '到达激活的过关点即可完成本关' },
};

export interface UnpackedRoom {
  platforms: Platform[];
  hazards: Hazard[];
  enemies: EnemySpawn[];
  boss: BossConfig | null;
  props: Omit<PropItem, 'id' | 'broken' | 'hitFlash'>[];
  marioBlocks: Omit<MarioBlock, 'bumpOffset' | 'bumpVel' | 'broken'>[];
  marioPipes: MarioPipe[];
  doors: RoomDoor[];
  bombableWalls: BombableWall[];
  pushBlocks: Omit<PushBlock, 'vx' | 'vy' | 'onGround'>[];
  plates: Omit<PressurePlate, 'active'>[];
  gates: PuzzleGate[];
  crystalToggles: Omit<CrystalToggle, 'hitFlash' | 'cooldown'>[];
  levers: ShortcutLever[];
  checkpoints: { x: number; y: number; label?: string }[];
  seals: { x: number; y: number }[];
  pickups: FixedPickupSpawn[];
  flagpole: FlagpoleConfig | null;
  axes: AxeTrigger[];
  npcs: NpcEntity[];
  goals: GoalPoint[];
}

/**
 * Unpacks a unified editor-friendly RoomDefinition into typed runtime arrays.
 */
export function unpackRoom(room: RoomDefinition): UnpackedRoom {
  const out: UnpackedRoom = {
    platforms: [],
    hazards: [],
    enemies: [],
    boss: null,
    props: [],
    marioBlocks: [],
    marioPipes: [],
    doors: [],
    bombableWalls: [],
    pushBlocks: [],
    plates: [],
    gates: [],
    crystalToggles: [],
    levers: [],
    checkpoints: [],
    seals: [],
    pickups: [],
    flagpole: null,
    axes: [],
    npcs: [],
    goals: [],
  };

  for (const el of room.elements) {
    switch (el.kind) {
      case 'platform':
        out.platforms.push({
          id: el.id,
          x: el.x,
          y: el.y,
          w: el.w,
          h: el.h,
          kind: el.platformKind,
          style: el.style,
          originX: el.x,
          originY: el.y,
          moveAxis: el.moveAxis,
          moveRange: el.moveRange,
          moveSpeed: el.moveSpeed,
          movePhase: el.movePhase ?? 0,
          dx: 0,
          dy: 0,
          collapsed: false,
          collapseTimer: 0,
        });
        break;
      case 'hazard':
        out.hazards.push({
          id: el.id,
          x: el.x,
          y: el.y,
          w: el.w,
          h: el.h,
          kind: el.hazardKind,
          radius: el.radius,
          orbs: el.orbs,
          speed: el.speed,
          angle: el.angle ?? 0,
        });
        break;
      case 'enemy':
        out.enemies.push({
          type: el.enemyType,
          x: el.x,
          y: el.y,
          patrolMin: el.patrolMin,
          patrolMax: el.patrolMax,
          winged: el.winged,
        });
        break;
      case 'boss':
        out.boss = { ...el.boss };
        break;
      case 'prop':
        out.props.push({
          x: el.x,
          y: el.y,
          w: el.w,
          h: el.h,
          type: el.propType,
          hp: el.hp,
          maxHp: el.hp,
          coins: el.coins,
          dropItem: el.dropItem,
        });
        break;
      case 'block':
        out.marioBlocks.push({
          id: el.id,
          x: el.x,
          y: el.y,
          w: el.w,
          h: el.h,
          kind: el.blockKind,
          contents: el.contents,
          hitsLeft: el.hitsLeft ?? 1,
          revealed: el.revealed ?? true,
        });
        break;
      case 'pipe':
        out.marioPipes.push({
          id: el.id,
          x: el.x,
          y: el.y,
          w: el.w,
          h: el.h,
          style: el.style,
          warpToRoom: el.warpToRoom,
          warpToStage: el.warpToStage,
          warpToX: el.warpToX,
          warpToY: el.warpToY,
          isExit: el.isExit,
          hasPiranha: el.hasPiranha,
          label: el.label,
        });
        break;
      case 'door':
        out.doors.push({
          id: el.id,
          x: el.x,
          y: el.y,
          w: el.w,
          h: el.h,
          targetRoom: el.targetRoom,
          targetStage: el.targetStage,
          targetX: el.targetX,
          targetY: el.targetY,
          label: el.label,
          style: el.style,
          requiresKey: el.requiresKey,
          requiresWallId: el.requiresWallId,
          locked: el.locked,
        });
        break;
      case 'wall':
        out.bombableWalls.push({
          id: el.id,
          x: el.x,
          y: el.y,
          w: el.w,
          h: el.h,
          broken: false,
          revealsDoorId: el.revealsDoorId,
        });
        break;
      case 'pushBlock':
        out.pushBlocks.push({
          id: el.id,
          x: el.x,
          y: el.y,
          w: el.w,
          h: el.h,
          minX: el.minX,
          maxX: el.maxX,
        });
        break;
      case 'plate':
        out.plates.push({
          id: el.id,
          x: el.x,
          y: el.y,
          w: el.w,
          h: el.h,
          gateId: el.gateId,
        });
        break;
      case 'gate':
        out.gates.push({
          id: el.id,
          x: el.x,
          y: el.y,
          w: el.w,
          h: el.h,
          kind: el.gateKind,
          open: el.open ?? false,
        });
        break;
      case 'crystalToggle':
        out.crystalToggles.push({
          id: el.id,
          x: el.x,
          y: el.y,
          color: el.color,
        });
        break;
      case 'lever':
        out.levers.push({
          id: el.id,
          x: el.x,
          y: el.y,
          pulled: false,
          gateId: el.gateId,
          label: el.label,
        });
        break;
      case 'checkpoint':
        out.checkpoints.push({ x: el.x, y: el.y, label: el.label });
        break;
      case 'seal':
        out.seals.push({ x: el.x, y: el.y });
        break;
      case 'pickup':
        out.pickups.push({
          id: el.id,
          x: el.x,
          y: el.y,
          kind: el.pickupKind,
          value: el.value,
          equipId: el.equipId,
        });
        break;
      case 'flagpole':
        out.flagpole = {
          x: el.x,
          groundY: el.groundY,
          topY: el.topY,
          castleX: el.castleX,
        };
        break;
      case 'axe':
        out.axes.push({
          id: el.id,
          x: el.x,
          y: el.y,
          w: el.w,
          h: el.h,
          triggered: false,
          bridgePrefix: el.bridgePrefix,
          gateId: el.gateId,
          goalId: el.goalId,
        });
        break;
      case 'npc':
        out.npcs.push({
          id: el.id,
          kind: el.npcKind,
          x: el.x,
          y: el.y,
          message: el.message,
          greeted: false,
        });
        break;
      case 'goal':
        out.goals.push({
          id: el.id,
          x: el.x,
          y: el.y,
          w: el.w,
          h: el.h,
          style: el.style,
          label: el.label,
          active: el.active ?? (!el.requiresBossDead && !el.requiresAxe),
          requiresBossDead: el.requiresBossDead,
          requiresAxe: el.requiresAxe,
        });
        break;
    }
  }

  return out;
}

export function serializeRoom(room: RoomDefinition): string {
  return JSON.stringify(room, null, 2);
}

export function validateRoom(room: RoomDefinition): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!room.id) errors.push('房间缺少 id');
  if (room.width < 160 || room.height < 160) errors.push('房间尺寸过小');
  const seen = new Set<string>();
  for (const el of room.elements) {
    if (!el.id) errors.push(`存在未命名 id 的 ${el.kind} 元素`);
    else if (seen.has(el.id)) errors.push(`重复的元素 id: ${el.id}`);
    else seen.add(el.id);
  }
  return { ok: errors.length === 0, errors };
}
