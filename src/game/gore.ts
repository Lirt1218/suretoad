// Asset bank for uploaded enemy/boss/coin/gore sprites, generated pixel props,
// luminance-preserving inversion, and irregular/diagonal gib slicing.
import brazierUrl from '../assets/images/pixel_brazier_torch_1798108262067.jpg';
import shieldUrl from '../assets/images/pixel_knight_shield_1798108260476.jpg';
import crateUrl from '../assets/images/pixel_wooden_crate_1798108262057.jpg';
import chestUrl from '../assets/images/pixel_treasure_chest_1798108262229.jpg';

export interface LoadedImg {
  img: HTMLImageElement;
  white: HTMLCanvasElement | null;
  ready: boolean;
}

export interface LoadedPropCanvas {
  canvas: HTMLCanvasElement | null;
  white: HTMLCanvasElement | null;
  ready: boolean;
}

function makeLoaded(src: string): LoadedImg {
  const entry: LoadedImg = {
    img: new Image(),
    white: null,
    ready: false,
  };
  entry.img.onload = () => {
    entry.ready = true;
    if (typeof document !== 'undefined' && entry.img.naturalWidth > 0) {
      const c = document.createElement('canvas');
      c.width = entry.img.naturalWidth;
      c.height = entry.img.naturalHeight;
      const g = c.getContext('2d');
      if (g) {
        g.imageSmoothingEnabled = false;
        g.drawImage(entry.img, 0, 0);
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = '#ffffff';
        g.fillRect(0, 0, c.width, c.height);
        entry.white = c;
      }
    }
  };
  entry.img.src = src;
  return entry;
}

/**
 * Loads a JPEG generated on flat pure magenta (#FF00FF), removes the magenta
 * chroma-key background cleanly (plus faint edge spill), crops tight to the
 * non-transparent bounding box, and bakes a crisp downscaled pixel canvas.
 */
function makeChromaProp(src: string, maxDim = 48): LoadedPropCanvas {
  const entry: LoadedPropCanvas = {
    canvas: null,
    white: null,
    ready: false,
  };
  if (typeof document === 'undefined') return entry;
  const img = new Image();
  img.onload = () => {
    const sw = img.naturalWidth;
    const sh = img.naturalHeight;
    if (!sw || !sh) return;
    const work = document.createElement('canvas');
    work.width = sw;
    work.height = sh;
    const wg = work.getContext('2d');
    if (!wg) return;
    wg.drawImage(img, 0, 0);
    const id = wg.getImageData(0, 0, sw, sh);
    const d = id.data;
    let minX = sw;
    let minY = sh;
    let maxX = 0;
    let maxY = 0;
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        const i = (y * sw + x) * 4;
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];
        // Aggressive chroma check for magenta JPEG background + soft edge despill
        const magentaScore = Math.min(r, b) - g;
        if (magentaScore > 85 && r > 120 && b > 120) {
          d[i + 3] = 0;
        } else if (magentaScore > 38 && r > 100 && b > 100) {
          // Kill pink fringe on dark outlines
          const avg = Math.round(Math.min(r, b) * 0.25 + g * 0.75);
          d[i] = avg;
          d[i + 2] = avg;
          d[i + 3] = magentaScore > 62 ? 0 : 255;
        } else {
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
    }
    wg.putImageData(id, 0, 0);
    if (maxX <= minX || maxY <= minY) return;
    const cw = maxX - minX + 1;
    const ch = maxY - minY + 1;
    const scale = Math.min(1, maxDim / Math.max(cw, ch));
    const dw = Math.max(12, Math.round(cw * scale));
    const dh = Math.max(12, Math.round(ch * scale));

    const out = document.createElement('canvas');
    out.width = dw;
    out.height = dh;
    const og = out.getContext('2d');
    if (!og) return;
    og.imageSmoothingEnabled = false;
    og.drawImage(work, minX, minY, cw, ch, 0, 0, dw, dh);

    const wCanvas = document.createElement('canvas');
    wCanvas.width = dw;
    wCanvas.height = dh;
    const wf = wCanvas.getContext('2d');
    if (wf) {
      wf.imageSmoothingEnabled = false;
      wf.drawImage(out, 0, 0);
      wf.globalCompositeOperation = 'source-in';
      wf.fillStyle = '#ffffff';
      wf.fillRect(0, 0, dw, dh);
      entry.white = wCanvas;
    }

    entry.canvas = out;
    entry.ready = true;
  };
  img.src = src;
  return entry;
}

export const UPLOADED_PATHS = {
  slime: [
    '/assets/aistudio/slime_1_566dfcf8.png',
    '/assets/aistudio/slime_2_566dfcf8.png',
    '/assets/aistudio/slime_3_566dfcf8.png',
    '/assets/aistudio/slime_4_566dfcf8.png',
    '/assets/aistudio/slime_5_566dfcf8.png',
  ],
  goombaWalk: [
    '/assets/aistudio/goomba_1_164648af.png',
    '/assets/aistudio/goomba_2_52da9df4.png',
  ],
  goombaDead: '/assets/aistudio/goomba_dead_8e92a82a.png',
  koopaWalk: [
    '/assets/aistudio/koopa_1_6037d333.png',
    '/assets/aistudio/koopa_2_bc484ff4.png',
  ],
  koopaDead: '/assets/aistudio/koopa_dead_c13e1e6e.png',
  ghostBowerBase: '/assets/aistudio/Ghost_bower_6ef2c667.png',
  ghostBowerCharge: [
    '/assets/aistudio/Ghost_bower_1_95f2e696.png',
    '/assets/aistudio/Ghost_bower_2_2dd7dda5.png',
    '/assets/aistudio/Ghost_bower_3_50e76eca.png',
  ],
  ghostBowerProjectile: '/assets/aistudio/Ghost_bower_projectile_2c7e3d4f.png',
  coinSheet: '/assets/aistudio/_____spritesheet_ebe37065.png',
  bowsette: '/assets/aistudio/bowsette_ddf57f5b.png',
  bowsetteFlame: '/assets/aistudio/bowsette_flame_9345979f.png',
  bloodDrop: '/assets/aistudio/blood_drop_2f27f8bf.png',
  bloodDropSmall: '/assets/aistudio/blood_drop_small_5065016e.png',
  bloodDropBig: '/assets/aistudio/blood_drop_big_2f9495b3.png',
  bloodFloor: [
    '/assets/aistudio/blood_floor_1_52f8c958.png',
    '/assets/aistudio/blood_floor_2_a9b996fe.png',
    '/assets/aistudio/blood_floor_3_703bfaed.png',
  ],
  bloodFloorBig: '/assets/aistudio/blood_floor_big_cc8ee5d1.png',
  bloodWall: [
    '/assets/aistudio/blood_wall_1_20ba61cc.png',
    '/assets/aistudio/blood_wall_2_d4c5c9a5.png',
    '/assets/aistudio/blood_wall_3_7cf3365b.png',
  ],
  bloodWallBig: '/assets/aistudio/blood_wall_big_3474f77e.png',
  toad: '/assets/aistudio/toad_304d1567.png',
} as const;

export class GoreAssetBank {
  public slime: LoadedImg[];
  public goombaWalk: LoadedImg[];
  public goombaDead: LoadedImg;
  public koopaWalk: LoadedImg[];
  public koopaDead: LoadedImg;
  public ghostBowerBase: LoadedImg;
  public ghostBowerCharge: LoadedImg[];
  public ghostBowerProjectile: LoadedImg;
  public coinSheet: LoadedImg;
  public bowsette: LoadedImg;
  public bowsetteFlame: LoadedImg;
  public bloodDrop: LoadedImg;
  public bloodDropSmall: LoadedImg;
  public bloodDropBig: LoadedImg;
  public bloodFloor: LoadedImg[];
  public bloodFloorBig: LoadedImg;
  public bloodWall: LoadedImg[];
  public bloodWallBig: LoadedImg;
  public toad: LoadedImg;

  // Upgraded generated pixel-art props (chroma-keyed!)
  public propBrazier: LoadedPropCanvas;
  public propShield: LoadedPropCanvas;
  public propCrate: LoadedPropCanvas;
  public propChest: LoadedPropCanvas;

  private darkenedCache = new Map<string, HTMLCanvasElement>();
  private lumInvertCache = new Map<string, HTMLCanvasElement>();

  constructor() {
    this.slime = UPLOADED_PATHS.slime.map(makeLoaded);
    this.goombaWalk = UPLOADED_PATHS.goombaWalk.map(makeLoaded);
    this.goombaDead = makeLoaded(UPLOADED_PATHS.goombaDead);
    this.koopaWalk = UPLOADED_PATHS.koopaWalk.map(makeLoaded);
    this.koopaDead = makeLoaded(UPLOADED_PATHS.koopaDead);
    this.ghostBowerBase = makeLoaded(UPLOADED_PATHS.ghostBowerBase);
    this.ghostBowerCharge = UPLOADED_PATHS.ghostBowerCharge.map(makeLoaded);
    this.ghostBowerProjectile = makeLoaded(UPLOADED_PATHS.ghostBowerProjectile);
    this.coinSheet = makeLoaded(UPLOADED_PATHS.coinSheet);
    this.bowsette = makeLoaded(UPLOADED_PATHS.bowsette);
    this.bowsetteFlame = makeLoaded(UPLOADED_PATHS.bowsetteFlame);
    this.bloodDrop = makeLoaded(UPLOADED_PATHS.bloodDrop);
    this.bloodDropSmall = makeLoaded(UPLOADED_PATHS.bloodDropSmall);
    this.bloodDropBig = makeLoaded(UPLOADED_PATHS.bloodDropBig);
    this.bloodFloor = UPLOADED_PATHS.bloodFloor.map(makeLoaded);
    this.bloodFloorBig = makeLoaded(UPLOADED_PATHS.bloodFloorBig);
    this.bloodWall = UPLOADED_PATHS.bloodWall.map(makeLoaded);
    this.bloodWallBig = makeLoaded(UPLOADED_PATHS.bloodWallBig);
    this.toad = makeLoaded(UPLOADED_PATHS.toad);

    this.propBrazier = makeChromaProp(brazierUrl, 48);
    this.propShield = makeChromaProp(shieldUrl, 40);
    this.propCrate = makeChromaProp(crateUrl, 36);
    this.propChest = makeChromaProp(chestUrl, 44);
  }

  /**
   * Returns a cached darkened silhouette version of a blood stain sprite so blood
   * gradually darkens into deep dried crimson over time using crisp alpha blending.
   */
  public getDarkMask(key: string, img: HTMLImageElement): HTMLCanvasElement | null {
    const cached = this.darkenedCache.get(key);
    if (cached) return cached;
    if (typeof document === 'undefined' || !img.naturalWidth) return null;
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const g = c.getContext('2d');
    if (!g) return null;
    g.imageSmoothingEnabled = false;
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#180205';
    g.fillRect(0, 0, c.width, c.height);
    this.darkenedCache.set(key, c);
    return c;
  }

  /**
   * Inverts RGB color hue (complementary color) while PRESERVING each pixel's exact
   * HSL lightness! Dark outlines remain dark and highlights remain bright—giving
   * Underground Goombas an authentic cool blue/teal color inversion without white outlines.
   */
  public getLuminanceInvertedCanvas(key: string, img: HTMLImageElement): HTMLCanvasElement | null {
    const cached = this.lumInvertCache.get(key);
    if (cached) return cached;
    if (typeof document === 'undefined' || !img.naturalWidth) return null;
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (!g) return null;
    g.imageSmoothingEnabled = false;
    g.drawImage(img, 0, 0);
    const id = g.getImageData(0, 0, w, h);
    const d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      const r = d[i] / 255;
      const gr = d[i + 1] / 255;
      const b = d[i + 2] / 255;
      const max = Math.max(r, gr, b);
      const min = Math.min(r, gr, b);
      const l = (max + min) / 2;
      if (max !== min) {
        const delta = max - min;
        const s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
        let hue = 0;
        if (max === r) hue = ((gr - b) / delta + (gr < b ? 6 : 0)) / 6;
        else if (max === gr) hue = ((b - r) / delta + 2) / 6;
        else hue = ((r - gr) / delta + 4) / 6;
        // Rotate hue 180 deg (exact RGB complementary color while keeping original L & S!)
        const invHue = (hue + 0.5) % 1;
        const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
        const p = 2 * l - q;
        const hue2rgb = (t: number) => {
          let tt = t;
          if (tt < 0) tt += 1;
          if (tt > 1) tt -= 1;
          if (tt < 1 / 6) return p + (q - p) * 6 * tt;
          if (tt < 1 / 2) return q;
          if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
          return p;
        };
        d[i] = Math.round(hue2rgb(invHue + 1 / 3) * 255);
        d[i + 1] = Math.round(hue2rgb(invHue) * 255);
        d[i + 2] = Math.round(hue2rgb(invHue - 1 / 3) * 255);
      }
    }
    g.putImageData(id, 0, 0);
    this.lumInvertCache.set(key, c);
    return c;
  }
}

let bankSingleton: GoreAssetBank | null = null;
export function getGoreAssets(): GoreAssetBank {
  if (!bankSingleton) bankSingleton = new GoreAssetBank();
  return bankSingleton;
}

// ============================================================================
// RUNTIME GORE ENTITIES
// ============================================================================

export type KillSource = 'melee' | 'downSlash' | 'skill' | 'projectile' | 'bomb' | 'stomp' | 'other';

export interface GibChunk {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  w: number;
  h: number;
  canvas: HTMLCanvasElement | null;
  color: string;
  bounced: boolean;
  landed: boolean;
  bloodDropped: boolean;
  restAngle?: number;
  halfThick?: number;
  life: number;
  maxLife: number;
  roomId: string;
  isBig: boolean;
  flipX: boolean;
}

export interface BloodStain {
  kind: 'floor' | 'wall';
  big: boolean;
  variant: 0 | 1 | 2;
  x: number;
  y: number; // for 'floor', y is the FLOOR SURFACE Y; drawn bottom sits at y + 32!
  w: number;
  h: number;
  age: number;
  maxAge: number;
  flipX: boolean;
  roomId: string;
}

export interface BloodDrop {
  kind: 'normal' | 'small' | 'big';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  roomId: string;
  life: number;
}

type PolyPt = [number, number]; // normalized [0..1, 0..1]

function buildIrregularPolygons(count: number): PolyPt[][] {
  const j = () => (Math.random() - 0.5) * 0.14;
  if (count === 2) {
    // Diagonal slash split with a jagged mid-point!
    const flip = Math.random() < 0.5;
    const a = 0.2 + Math.random() * 0.2;
    const b = 0.6 + Math.random() * 0.2;
    const mx = 0.5 + j();
    const my = 0.5 + j();
    if (flip) {
      return [
        [[0, 0], [1, 0], [1, a], [mx, my], [0, b]],
        [[0, b], [mx, my], [1, a], [1, 1], [0, 1]],
      ];
    }
    return [
      [[0, 0], [a, 0], [mx, my], [b, 1], [0, 1]],
      [[a, 0], [1, 0], [1, 1], [b, 1], [mx, my]],
    ];
  }
  if (count === 3) {
    // Irregular Y-split from jagged interior center!
    const cx = 0.5 + j();
    const cy = 0.48 + j();
    const t = 0.25 + Math.random() * 0.5;
    const r = 0.52 + Math.random() * 0.3;
    const l = 0.52 + Math.random() * 0.3;
    return [
      [[0, 0], [t, 0], [cx, cy], [0, l]],
      [[t, 0], [1, 0], [1, r], [cx, cy]],
      [[0, l], [cx, cy], [1, r], [1, 1], [0, 1]],
    ];
  }
  // 4 irregular diagonal shards meeting at a jittered center!
  const cx = 0.5 + j();
  const cy = 0.5 + j();
  const top = 0.35 + Math.random() * 0.3;
  const bot = 0.35 + Math.random() * 0.3;
  const left = 0.35 + Math.random() * 0.3;
  const right = 0.35 + Math.random() * 0.3;
  return [
    [[0, 0], [top, 0], [cx, cy], [0, left]],
    [[top, 0], [1, 0], [1, right], [cx, cy]],
    [[cx, cy], [1, right], [1, 1], [bot, 1]],
    [[0, left], [cx, cy], [bot, 1], [0, 1]],
  ];
}

/**
 * Slices a source image/canvas into 2–4 irregular DIAGONAL polygon chunks (gibs)
 * matching the true visual dimensions of the enemy sprite!
 */
export function sliceSpriteIntoGibs(
  source: HTMLImageElement | HTMLCanvasElement | null,
  drawW: number,
  drawH: number,
  cx: number,
  cy: number,
  fallbackColor: string,
  roomId: string,
  isBig: boolean,
  dir: 1 | -1
): GibChunk[] {
  const count = 2 + Math.floor(Math.random() * 3); // 2, 3, or 4 chunks
  const polys = buildIrregularPolygons(count);
  const chunks: GibChunk[] = [];

  const srcW = source instanceof HTMLImageElement ? source.naturalWidth : source?.width ?? 0;
  const srcH = source instanceof HTMLImageElement ? source.naturalHeight : source?.height ?? 0;

  for (const poly of polys) {
    let minU = 1;
    let minV = 1;
    let maxU = 0;
    let maxV = 0;
    for (const [u, v] of poly) {
      if (u < minU) minU = u;
      if (v < minV) minV = v;
      if (u > maxU) maxU = u;
      if (v > maxV) maxV = v;
    }
    const uw = Math.max(0.1, maxU - minU);
    const vh = Math.max(0.1, maxV - minV);
    const cw = Math.max(4, Math.round(drawW * uw));
    const ch = Math.max(4, Math.round(drawH * vh));

    let pieceCanvas: HTMLCanvasElement | null = null;
    if (source && srcW > 0 && srcH > 0 && typeof document !== 'undefined') {
      const pw = Math.max(2, Math.round(srcW * uw));
      const ph = Math.max(2, Math.round(srcH * vh));
      pieceCanvas = document.createElement('canvas');
      pieceCanvas.width = pw;
      pieceCanvas.height = ph;
      const g = pieceCanvas.getContext('2d');
      if (g) {
        g.imageSmoothingEnabled = false;
        g.beginPath();
        poly.forEach(([u, v], idx) => {
          const px = ((u - minU) / uw) * pw;
          const py = ((v - minV) / vh) * ph;
          if (idx === 0) g.moveTo(px, py);
          else g.lineTo(px, py);
        });
        g.closePath();
        g.clip();
        g.drawImage(
          source,
          Math.floor(srcW * minU),
          Math.floor(srcH * minV),
          Math.max(1, Math.round(srcW * uw)),
          Math.max(1, Math.round(srcH * vh)),
          0,
          0,
          pw,
          ph
        );
      }
    }

    const offsetX = (minU + uw / 2 - 0.5) * drawW;
    const offsetY = (minV + vh / 2 - 0.5) * drawH;
    const spread = isBig ? 150 : 105;
    chunks.push({
      x: cx + offsetX,
      y: cy + offsetY,
      vx: dir * (35 + Math.random() * 80) + (Math.random() - 0.5) * spread,
      vy: -(98 + Math.random() * (isBig ? 140 : 95)),
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 16,
      w: cw,
      h: ch,
      canvas: pieceCanvas,
      color: fallbackColor,
      bounced: false,
      landed: false,
      bloodDropped: false,
      life: 16 + Math.random() * 8,
      maxLife: 24,
      roomId,
      isBig,
      flipX: dir < 0,
    });
  }
  return chunks;
}

/**
 * Draw a floor blood stain so its BOTTOM edge sits 32px BELOW `stain.y` (the floor surface).
 * Gradually darkens as `stain.age` increases.
 */
export function drawBloodStain(ctx: CanvasRenderingContext2D, stain: BloodStain): void {
  const bank = getGoreAssets();
  const entry =
    stain.kind === 'floor'
      ? stain.big
        ? bank.bloodFloorBig
        : bank.bloodFloor[stain.variant]
      : stain.big
      ? bank.bloodWallBig
      : bank.bloodWall[stain.variant];
  if (!entry || !entry.ready) return;

  const key = `${stain.kind}_${stain.big ? 'big' : stain.variant}`;
  // Darken gradually over ~28 seconds from bright fresh crimson -> deep dried blood
  const darken = Math.min(0.76, (stain.age / 28) * 0.76);
  const fadeOut = stain.age > stain.maxAge - 8 ? Math.max(0, (stain.maxAge - stain.age) / 8) : 1;
  if (fadeOut <= 0.01) return;

  const drawW = stain.w;
  const drawH = stain.h;
  // CRITICAL USER REQUIREMENT: blood_floor bottom edge is 32px BELOW floor Y!
  const drawY = stain.kind === 'floor' ? stain.y - drawH + 32 : stain.y - drawH / 2;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = fadeOut * (stain.kind === 'wall' ? 0.92 : 0.98);
  ctx.translate(Math.round(stain.x), Math.round(drawY + drawH / 2));
  if (stain.flipX) ctx.scale(-1, 1);
  ctx.drawImage(entry.img, -Math.round(drawW / 2), -Math.round(drawH / 2), drawW, drawH);

  if (darken > 0.02) {
    const mask = bank.getDarkMask(key, entry.img);
    if (mask) {
      ctx.globalAlpha = darken * fadeOut * (stain.kind === 'wall' ? 0.92 : 0.98);
      ctx.drawImage(mask, -Math.round(drawW / 2), -Math.round(drawH / 2), drawW, drawH);
    }
  }
  ctx.restore();
}

export function drawBloodDrop(ctx: CanvasRenderingContext2D, drop: BloodDrop): void {
  const bank = getGoreAssets();
  const entry =
    drop.kind === 'big'
      ? bank.bloodDropBig
      : drop.kind === 'small'
      ? bank.bloodDropSmall
      : bank.bloodDrop;
  if (!entry || !entry.ready) {
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(Math.round(drop.x - 2), Math.round(drop.y - 2), 4, 4);
    return;
  }
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  const s = drop.size;
  ctx.translate(Math.round(drop.x), Math.round(drop.y));
  const ang = Math.atan2(drop.vy, drop.vx) - Math.PI / 2;
  ctx.rotate(Math.max(-0.55, Math.min(0.55, ang * 0.35)));
  ctx.drawImage(entry.img, -Math.round(s / 2), -Math.round(s / 2), s, s);
  ctx.restore();
}

export function drawGibChunk(ctx: CanvasRenderingContext2D, gib: GibChunk): void {
  const fade = gib.life < 2 ? Math.max(0, gib.life / 2) : 1;
  if (fade <= 0.01) return;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = fade;
  ctx.translate(Math.round(gib.x), Math.round(gib.y));
  ctx.rotate(gib.rot);
  if (gib.flipX) ctx.scale(-1, 1);
  if (gib.canvas) {
    ctx.drawImage(gib.canvas, -Math.round(gib.w / 2), -Math.round(gib.h / 2), gib.w, gib.h);
  } else {
    ctx.fillStyle = gib.color;
    ctx.fillRect(-Math.round(gib.w / 2), -Math.round(gib.h / 2), gib.w, gib.h);
  }
  ctx.restore();
}

/**
 * Generates a fallback pixel-art offscreen canvas for procedural enemies (e.g. Toad, Octorok, Wizzrobe)
 * so they can also be sliced into 2–4 irregular chunks on death.
 */
export function bakeProceduralGibCanvas(kind: 'toad' | 'octorok' | 'wizzrobe' | 'piranha'): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 24;
  c.height = 24;
  const g = c.getContext('2d');
  if (!g) return null;
  g.imageSmoothingEnabled = false;
  if (kind === 'toad') {
    g.fillStyle = '#ffffff';
    g.fillRect(4, 2, 16, 10);
    g.fillStyle = '#ef4444';
    g.fillRect(6, 4, 4, 4);
    g.fillRect(14, 4, 4, 4);
    g.fillStyle = '#f5d0b5';
    g.fillRect(7, 12, 10, 6);
    g.fillStyle = '#3b82f6';
    g.fillRect(6, 17, 12, 6);
  } else if (kind === 'octorok') {
    g.fillStyle = '#d63e3e';
    g.fillRect(4, 4, 16, 14);
    g.fillStyle = '#f07167';
    g.fillRect(6, 6, 10, 6);
    g.fillStyle = '#b83030';
    g.fillRect(4, 18, 4, 5);
    g.fillRect(10, 18, 4, 5);
    g.fillRect(16, 18, 4, 5);
  } else if (kind === 'wizzrobe') {
    g.fillStyle = '#5b2e91';
    g.fillRect(6, 2, 12, 20);
    g.fillStyle = '#ffd966';
    g.fillRect(9, 8, 3, 2);
    g.fillRect(13, 8, 3, 2);
    g.fillStyle = '#e8b954';
    g.fillRect(6, 18, 12, 3);
  } else {
    g.fillStyle = '#dc2626';
    g.fillRect(4, 2, 16, 12);
    g.fillStyle = '#fef2f2';
    g.fillRect(6, 4, 4, 4);
    g.fillRect(14, 6, 4, 3);
    g.fillStyle = '#16a34a';
    g.fillRect(8, 14, 8, 10);
  }
  return c;
}
