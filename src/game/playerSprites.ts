const ASSET_PATHS = {
  stand: '/assets/aistudio/stand_2173c416.png',
  swordStand: '/assets/aistudio/sword_stand_4bdf9f8d.png',
  jump1: '/assets/aistudio/jump_1_33550284.png',
  jump2: '/assets/aistudio/jump_2_3db91f7e.png',
  swordJump1: '/assets/aistudio/sword_jump_1_09268e00.png',
  swordJump2: '/assets/aistudio/sword_jump_2_f1264b63.png',
  forward: [
    '/assets/aistudio/forward-1_2e479c57.png',
    '/assets/aistudio/forward-2_35ec5142.png',
  ],
  run: [
    '/assets/aistudio/run-1_4beada8d.png',
    '/assets/aistudio/run-2_aa7fe637.png',
    '/assets/aistudio/run-3_87b7753e.png',
    '/assets/aistudio/run-4_3a173240.png',
    '/assets/aistudio/run-5_935e05bb.png',
    '/assets/aistudio/run-6_d1247d90.png',
  ],
  sword: [
    '/assets/aistudio/sword-1_1ca2bfaa.png',
    '/assets/aistudio/sword-2_eb25d3e4.png',
    '/assets/aistudio/sword-3_76e0dca2.png',
    '/assets/aistudio/sword-4_d9245065.png',
    '/assets/aistudio/sword-5_70012679.png',
    '/assets/aistudio/sword-6_5cb4a4e6.png',
  ],
} as const;

export interface LoadedSprite {
  img: HTMLImageElement;
  white: HTMLCanvasElement | null;
  ready: boolean;
}

class PlayerSpriteBank {
  public stand: LoadedSprite;
  public swordStand: LoadedSprite;
  public jump1: LoadedSprite;
  public jump2: LoadedSprite;
  public swordJump1: LoadedSprite;
  public swordJump2: LoadedSprite;
  public forward: LoadedSprite[];
  public run: LoadedSprite[];
  public sword: LoadedSprite[];
  private tintCache = new Map<string, HTMLCanvasElement>();

  constructor() {
    this.stand = this.load(ASSET_PATHS.stand);
    this.swordStand = this.load(ASSET_PATHS.swordStand);
    this.jump1 = this.load(ASSET_PATHS.jump1);
    this.jump2 = this.load(ASSET_PATHS.jump2);
    this.swordJump1 = this.load(ASSET_PATHS.swordJump1);
    this.swordJump2 = this.load(ASSET_PATHS.swordJump2);
    this.forward = ASSET_PATHS.forward.map((p) => this.load(p));
    this.run = ASSET_PATHS.run.map((p) => this.load(p));
    this.sword = ASSET_PATHS.sword.map((p) => this.load(p));
  }

  private load(src: string): LoadedSprite {
    const entry: LoadedSprite = {
      img: new Image(),
      white: null,
      ready: false,
    };
    entry.img.onload = () => {
      entry.ready = true;
      entry.white = this.bakeSilhouette(entry.img, '#ffffff');
    };
    entry.img.src = src;
    return entry;
  }

  private bakeSilhouette(img: HTMLImageElement, color: string): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = img.naturalWidth || 64;
    c.height = img.naturalHeight || 64;
    const g = c.getContext('2d');
    if (!g) return null;
    g.imageSmoothingEnabled = false;
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    return c;
  }

  public getTinted(sprite: LoadedSprite, key: string, color: string): HTMLCanvasElement | null {
    if (!sprite.ready) return null;
    const cacheKey = `${key}_${color}`;
    const cached = this.tintCache.get(cacheKey);
    if (cached) return cached;
    const baked = this.bakeSilhouette(sprite.img, color);
    if (baked) this.tintCache.set(cacheKey, baked);
    return baked;
  }

  public getMonoMask(sprite: LoadedSprite, key: string): HTMLCanvasElement | null {
    if (!sprite.ready || typeof document === 'undefined') return null;
    const cacheKey = `mono_${key}`;
    const cached = this.tintCache.get(cacheKey);
    if (cached) return cached;
    const c = document.createElement('canvas');
    c.width = sprite.img.naturalWidth || 64;
    c.height = sprite.img.naturalHeight || 64;
    const g = c.getContext('2d');
    if (!g) return null;
    g.imageSmoothingEnabled = false;
    g.drawImage(sprite.img, 0, 0);
    const id = g.getImageData(0, 0, c.width, c.height);
    const d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      // High-contrast monochrome black & white conversion
      const l = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
      const v = Math.min(255, Math.max(0, Math.round((l - 128) * 1.18 + 128)));
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
    }
    g.putImageData(id, 0, 0);
    this.tintCache.set(cacheKey, c);
    return c;
  }

  public isReady(): boolean {
    return this.stand.ready;
  }
}

let bankInstance: PlayerSpriteBank | null = null;

export function getPlayerSprites(): PlayerSpriteBank {
  if (!bankInstance) {
    bankInstance = new PlayerSpriteBank();
  }
  return bankInstance;
}
