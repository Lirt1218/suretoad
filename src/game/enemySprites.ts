import { BossEntity, EnemyEntity } from './types';

export interface LoadedEnemySprite {
  img: HTMLImageElement;
  white: HTMLCanvasElement | null;
  ready: boolean;
  naturalFacing: 1 | -1;
}

const ENEMY_ASSET_MAP: Partial<Record<EnemyEntity['type'], { src: string; facing: 1 | -1 }>> = {
  sentinel: { src: '/assets/sprites/sentinel.png', facing: 1 },
  archer: { src: '/assets/sprites/archer.png', facing: 1 },
  charger: { src: '/assets/sprites/charger.png', facing: 1 },
  wisp: { src: '/assets/sprites/wisp.png', facing: 1 },
  frost_golem: { src: '/assets/sprites/frost_golem.png', facing: 1 },
  magma_imp: { src: '/assets/sprites/magma_imp.png', facing: 1 },
};

const BOSS_ASSET_MAP: Partial<Record<BossEntity['id'], { src: string; facing: 1 | -1 }>> = {
  barg: { src: '/assets/sprites/boss_barg.png', facing: 1 },
  vespe: { src: '/assets/sprites/boss_vespe.png', facing: -1 },
  solens: { src: '/assets/sprites/boss_solens.png', facing: -1 },
  verlun: { src: '/assets/sprites/boss_verlun.png', facing: 1 },
  ignis: { src: '/assets/sprites/boss_ignis.png', facing: 1 },
  sovereign: { src: '/assets/sprites/boss_ignis.png', facing: 1 },
};

class EnemySpriteBank {
  public enemies: Partial<Record<EnemyEntity['type'], LoadedEnemySprite>> = {};
  public bosses: Partial<Record<BossEntity['id'], LoadedEnemySprite>> = {};

  constructor() {
    (Object.keys(ENEMY_ASSET_MAP) as EnemyEntity['type'][]).forEach((key) => {
      const cfg = ENEMY_ASSET_MAP[key];
      if (cfg) this.enemies[key] = this.load(cfg.src, cfg.facing);
    });
    (Object.keys(BOSS_ASSET_MAP) as BossEntity['id'][]).forEach((key) => {
      const cfg = BOSS_ASSET_MAP[key];
      if (cfg) this.bosses[key] = this.load(cfg.src, cfg.facing);
    });
  }

  private load(src: string, naturalFacing: 1 | -1): LoadedEnemySprite {
    const entry: LoadedEnemySprite = {
      img: new Image(),
      white: null,
      ready: false,
      naturalFacing,
    };
    entry.img.onload = () => {
      entry.ready = true;
      entry.white = this.bakeWhiteSilhouette(entry.img);
    };
    entry.img.src = src;
    return entry;
  }

  private bakeWhiteSilhouette(img: HTMLImageElement): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const g = c.getContext('2d');
    if (!g) return null;
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, c.width, c.height);
    return c;
  }
}

let instance: EnemySpriteBank | null = null;

export function getEnemySprites(): EnemySpriteBank {
  if (!instance) {
    instance = new EnemySpriteBank();
  }
  return instance;
}
