/**
 * 1:1 Pixel-Accurate Classic Platformer Sprite Matrices (NES-faithful palettes & animation frames).
 * All matrices are baked once into offscreen HTMLCanvasElements and drawn with imageSmoothingEnabled = false.
 */

type Palette = Record<string, string>;

const cache = new Map<string, HTMLCanvasElement>();

function bake(key: string, rows: string[], palette: Palette): HTMLCanvasElement {
  const cached = cache.get(key);
  if (cached) return cached;
  const h = rows.length;
  const w = rows[0]?.length ?? 1;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (g) {
    g.imageSmoothingEnabled = false;
    for (let y = 0; y < h; y++) {
      const row = rows[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        const col = palette[ch];
        if (col) {
          g.fillStyle = col;
          g.fillRect(x, y, 1, 1);
        }
      }
    }
  }
  cache.set(key, c);
  return c;
}

// ============================================================================
// GOOMBA (16×16 classic mushroom walker — 2 walk frames + squished 16×8)
// ============================================================================
const GOOMBA_PAL_OVER: Palette = { B: '#c84c0c', K: '#000000', S: '#fc9838' };
const GOOMBA_PAL_UG: Palette = { B: '#0070ec', K: '#000000', S: '#bcbcbc' };
const GOOMBA_PAL_CASTLE: Palette = { B: '#7c7c7c', K: '#000000', S: '#dcdcdc' };

const GOOMBA_F0 = [
  '......BBBB......',
  '.....BBBBBB.....',
  '....BBBBBBBB....',
  '...BBBBBBBBBB...',
  '..BKKBBBBBBKKB..',
  '.BBBKBBBBBBKBBB.',
  '.BBBSKBBBBKSBBB.',
  'BBBBSKBBBBKSBBBB',
  'BBBBKBBBBBBKBBBB',
  'BBBBBBBBBBBBBBBB',
  '.BBBBSSSSSSBBBB.',
  '..BBBSSSSSSBBB..',
  '....SSSSSSSS....',
  '..KKKKSSSSKKKK..',
  '.KKKKKK..KKKKKK.',
  '..KKKK....KKKK..',
];

const GOOMBA_F1 = [
  '......BBBB......',
  '.....BBBBBB.....',
  '....BBBBBBBB....',
  '...BBBBBBBBBB...',
  '..BKKBBBBBBKKB..',
  '.BBBKBBBBBBKBBB.',
  '.BBBSKBBBBKSBBB.',
  'BBBBSKBBBBKSBBBB',
  'BBBBKBBBBBBKBBBB',
  'BBBBBBBBBBBBBBBB',
  '.BBBBSSSSSSBBBB.',
  '..BBBSSSSSSBBB..',
  '....SSSSSSSS....',
  '...KKKKSSKKKK...',
  '..KKKK....KKKK..',
  '.KKKK......KKKK.',
];

const GOOMBA_SQUISH = [
  '....BBBBBBBB....',
  '..BBBBBBBBBBBB..',
  '.BBKKBBBBBBKKBB.',
  'BBBSKKBBBBKKSBBB',
  'BBBBBBBBBBBBBBBB',
  '.BBBSSSSSSSSBBB.',
  '..KKKKKKKKKKKK..',
  '...KKK....KKK...',
];

// ============================================================================
// KOOPA TROOPA (16×24 green & red — 2 walk frames, 16×16 shell, 2 slide)
// ============================================================================
const KOOPA_PAL_GREEN: Palette = { G: '#00a800', S: '#fcfcb0', K: '#000000', W: '#ffffff', L: '#80d010' };
const KOOPA_PAL_RED: Palette = { G: '#d82800', S: '#fc9838', K: '#000000', W: '#ffffff', L: '#f87858' };

const KOOPA_WALK_0 = [
  '..........KKK...',
  '.........KSSSK..',
  '........KSSKWK..',
  '........KSSKKK..',
  '........KSSSSK..',
  '.......KSSSSSK..',
  '........KKSSSK..',
  '.........KKSSK..',
  '....KKKKK.KSSK..',
  '...KGGGGGKKSSK..',
  '..KGLGGGGLKSSK..',
  '.KGGGLGGLGGKSK..',
  '.KGLGGGGGLGKSK..',
  'KGGGLGGLGGGKSK..',
  'KGGGGGGGGGGKSSK.',
  'KSSKKSSKKSSKSK..',
  'KSSSSSSSSSSKK...',
  '.KSSSK.KSSSK....',
  '.KSSK...KSSK....',
  '.KSSK...KSSSK...',
  'KSSSK...KSSSSK..',
  'KSSSSK..KKKKKK..',
  'KKKKKK..........',
  '................',
];

const KOOPA_WALK_1 = [
  '..........KKK...',
  '.........KSSSK..',
  '........KSSKWK..',
  '........KSSKKK..',
  '........KSSSSK..',
  '.......KSSSSSK..',
  '........KKSSSK..',
  '.........KKSSK..',
  '....KKKKK.KSSK..',
  '...KGGGGGKKSSK..',
  '..KGLGGGGLKSSK..',
  '.KGGGLGGLGGKSK..',
  '.KGLGGGGGLGKSK..',
  'KGGGLGGLGGGKSK..',
  'KGGGGGGGGGGKSSK.',
  'KSSKKSSKKSSKSK..',
  '.KSSSSSSSSSKK...',
  '...KSSSKKSSK....',
  '..KSSK..KSSK....',
  '..KSSK..KSSSK...',
  '..KSSSK.KSSSSK..',
  '..KKKKK.KKKKKK..',
  '................',
  '................',
];

const KOOPA_SHELL_0 = [
  '................',
  '................',
  '....KKKKKKKK....',
  '..KKGGGGGGGGKK..',
  '.KGLGGGGLGGGLGK.',
  '.KGGGLGGGGGLGGK.',
  'KGLGGGGLLGGGGLGK',
  'KGGGGGLGGLGGGGGK',
  'KGGGLGGGGGGGLGGK',
  'KGGGGGGGGGGGGGGK',
  'KWWWWWWWWWWWWWWK',
  'KSSKKKKSSKKKKSSK',
  '.KSSSSKSSKSSSSK.',
  '..KKKKKKKKKKKK..',
  '................',
  '................',
];

const KOOPA_SHELL_1 = [
  '................',
  '................',
  '....KKKKKKKK....',
  '..KKGGGGGGGGKK..',
  '.KGGGLGGGGGLGGK.',
  '.KGLGGGGLGGGLGK.',
  'KGGGGLGGGGGLGGGK',
  'KGLGGGGLLGGGGLGK',
  'KGGGGGLGGLGGGGGK',
  'KGGGGGGGGGGGGGGK',
  'KWWWWWWWWWWWWWWK',
  'KSSKKKKSSKKKKSSK',
  '.KSSSSKSSKSSSSK.',
  '..KKKKKKKKKKKK..',
  '................',
  '................',
];

// Wing overlay for Red Koopa Paratroopa (10×10)
const WING_PAL: Palette = { W: '#ffffff', K: '#000000', S: '#d0d0d0' };
const WING_UP = [
  '.KKKK..',
  'KWWWWK.',
  'KWSWWWK',
  'KWSWWWK',
  '.KWWWK.',
  '..KKK..',
];
const WING_DOWN = [
  '..KKK..',
  '.KWWWK.',
  'KWSWWWK',
  'KWSWWWK',
  'KWWWWK.',
  '.KKKK..',
];

// ============================================================================
// PIRANHA PLANT (16×24 — 2 chomp frames, overworld red/green & underground teal)
// ============================================================================
const PIRANHA_PAL_OVER: Palette = { R: '#d82800', W: '#ffffff', G: '#00a800', L: '#80d010', K: '#000000' };
const PIRANHA_PAL_UG: Palette = { R: '#008888', W: '#bcbcbc', G: '#008888', L: '#58d8d8', K: '#000000' };

const PIRANHA_OPEN = [
  '.WW...WWWW...WW.',
  'WWR..WWRRWW..RWW',
  'WRRKWWRWWRRWKRRW',
  'RRRWWRRRRRRWWRRR',
  'RRWWRRWRRWRRWWRR',
  'RRKWRRRRRRRRWKRR',
  'RRKRRRRRRRRRRKRR',
  '.RKWRRWRRWRRWKR.',
  '.RRKRRRRRRRRKRR.',
  '..RKRRRRRRRRKR..',
  '...KKRRRRRRKK...',
  '....KKGGGGKK....',
  'KK...KGLGGK...KK',
  'KGK..KGLGGK..KGK',
  'KGLK.KGLGGK.KLGK',
  'KGGLKKGLGGKKLGGK',
  '.KGGGLGLGGLGGGK.',
  '..KKGGGLGGGGKK..',
  '....KKGLGGKK....',
  '.....KGLGGK.....',
  '.....KGLGGK.....',
  '.....KGLGGK.....',
  '.....KGLGGK.....',
  '.....KKKKKK.....',
];

const PIRANHA_CLOSED = [
  '................',
  '.....WWWWWW.....',
  '...WWRRRRRRWW...',
  '..WRRKWWRWWKRRW.',
  '.WRRWWRRRRWRRWR.',
  '.RRWWRRWRRWRRWR.',
  '.RRRRRRRRRRRRRR.',
  '.RRRRWWRRWRRRRR.',
  '.RRWWRRRRRRWWRR.',
  '..RRRRRRRRRRRR..',
  '...KKRRRRRRKK...',
  '....KKGGGGKK....',
  '.....KGLGGK.....',
  '.KK..KGLGGK..KK.',
  'KGLK.KGLGGK.KLGK',
  'KGGLKKGLGGKKLGGK',
  '.KGGGLGLGGLGGGK.',
  '..KKGGGLGGGGKK..',
  '....KKGLGGKK....',
  '.....KGLGGK.....',
  '.....KGLGGK.....',
  '.....KGLGGK.....',
  '.....KGLGGK.....',
  '.....KKKKKK.....',
];

// ============================================================================
// FAKE BOWSER (32×32 classic NES silhouette — walk & fire-breath frames)
// ============================================================================
const BOWSER_PAL: Palette = {
  G: '#00a800', // dark green shell/skin
  L: '#80d010', // bright green highlight
  S: '#fc9838', // belly/face yellow-tan
  W: '#fcfcfc', // horns/spikes/teeth
  R: '#d82800', // crest/eyes
  K: '#000000',
};

const BOWSER_WALK_0 = [
  '............KK...WW.............',
  '...........KWWK.KWWK............',
  '..........KWWWWKKWWK............',
  '.........KGGWWGGGGWWK...........',
  '........KGGGGGGGGGGRRK..........',
  '.......KGGWGGGGGGGGGRRK.........',
  '......KGGGGGGGGLLGGGRK..........',
  '.....KGGGRKGGGGLLGKK............',
  '....KGGSSSKGGGGGGGGKK...........',
  '...KGGSSSSSKGGGGGGWWWK..........',
  '..KGGSSSSSWKGGGGGGWWWK..........',
  '..KGSSSSSSSKGGGGGWWWWKK.........',
  '..KGGSSSSWWGGGGGGGGGGWWK........',
  '...KKKKKKKKGGGGGGGGGGWWK........',
  '....KSSSSSSGGGGGGGGGGGGKK.......',
  '.....KSSSSSSGGGGGGLLGGGWWK......',
  '......KKSSSSGGGGGLGGGLLGWK......',
  '...KKKKKKSSSGGGGGGGGGGGGWK......',
  '..KWWWWKSSSKGGGGGGGGGGGGWWK.....',
  '..KKKKKKSSSKGGGLLGGGGGGGKWWK....',
  '.......KSSSKGGGGGGGGGGGGK..K....',
  '......KSSSSSKGGGGGGGGGGK........',
  '......KSSSSSKGGGGGGGGGK.........',
  '......KGGSSSKGGGGGGGGGK.........',
  '.....KGGGGGGKKGGGGGGGKK.........',
  '....KGGGGGGK..KGGGGGGK..........',
  '...KGGGGGGK...KGGGGGGK..........',
  '...KGGKGGGK...KGGKGGGK..........',
  '..KWWKWWKWWK.KWWKWWKWWK.........',
  '..KKKKKKKKKK.KKKKKKKKKK.........',
  '................................',
  '................................',
];

const BOWSER_FIRE_0 = [
  '............KK...WW.............',
  '...........KWWK.KWWK............',
  '..........KWWWWKKWWK............',
  '.........KGGWWGGGGWWK...........',
  '........KGGGGGGGGGGRRK..........',
  '.......KGGWGGGGGGGGGRRK.........',
  '......KGGGGGGGGLLGGGRK..........',
  '.....KGGGRKGGGGLLGKK............',
  '....KGGSSSKGGGGGGGGKK...........',
  '...KGGSSSSSKGGGGGGWWWK..........',
  '.KKGSSSSSSWKGGGGGGWWWK..........',
  'KSSKRRRRRRRKGGGGGWWWWKK.........',
  '.KKKRRSSRRRKGGGGGWWWWWWK........',
  '...KRRRRRRRKGGGGGGGGGWWK........',
  '....KWWWWWKKGGGGGGGGGGGKK.......',
  '.....KSSSSSSGGGGGGLLGGGWWK......',
  '......KKSSSSGGGGGLGGGLLGWK......',
  '...KKKKKKSSSGGGGGGGGGGGGWK......',
  '..KWWWWKSSSKGGGGGGGGGGGGWWK.....',
  '..KKKKKKSSSKGGGLLGGGGGGGKWWK....',
  '.......KSSSKGGGGGGGGGGGGK..K....',
  '......KSSSSSKGGGGGGGGGGK........',
  '......KSSSSSKGGGGGGGGGK.........',
  '......KGGSSSKGGGGGGGGGK.........',
  '.....KGGGGGGKKGGGGGGGKK.........',
  '....KGGGGGGK..KGGGGGGK..........',
  '...KGGGGGGK...KGGGGGGK..........',
  '...KGGKGGGK...KGGKGGGK..........',
  '..KWWKWWKWWK.KWWKWWKWWK.........',
  '..KKKKKKKKKK.KKKKKKKKKK.........',
  '................................',
  '................................',
];

// ============================================================================
// TOAD / MUSHROOM RETAINER (16×24 classic white cap + red spots + blue vest)
// ============================================================================
const TOAD_PAL: Palette = { W: '#fcfcfc', R: '#d82800', S: '#fc9838', B: '#2038ec', K: '#000000' };
const TOAD_SPRITE = [
  '.....KKKKKK.....',
  '...KKWWWWWWKK...',
  '..KWWWRRRRWWWK..',
  '.KWWWRRRRRRWWWK.',
  '.KWWWWRRRRWWWWK.',
  'KRWWWWWWWWWWWWRK',
  'KRRWWWWWWWWWWWRK',
  'KRRWWWWWWWWWWWRK',
  'KRWWWWWWWWWWWWRK',
  '.KWWWWWWWWWWWWK.',
  '..KKSSSSSSSSKK..',
  '...KSKSSSSKSK...',
  '...KSKSSSSKSK...',
  '...KSSSSSSSSK...',
  '....KKKKKKKK....',
  '...KBBWWWWBBK...',
  '..KBBBWBBWBBBK..',
  '..KSBWWWWWWBSK..',
  '..KSSWWWWWWSSK..',
  '...KWWWWWWWWK...',
  '...KBBW..WBBK...',
  '..KRRRK..KRRRK..',
  '..KKKKK..KKKKK..',
  '................',
];

// ============================================================================
// CLASSIC 16×16 BLOCKS (Question, Brick, Stair, Used)
// ============================================================================
const QBLOCK_PAL_0: Palette = { Y: '#fc9838', D: '#c84c0c', W: '#fcfcfc', K: '#000000' };
const QBLOCK_PAL_1: Palette = { Y: '#fcbc3c', D: '#d87810', W: '#fcfcfc', K: '#000000' };
const QBLOCK_PAL_2: Palette = { Y: '#a04000', D: '#6c2400', W: '#fcfcfc', K: '#000000' };

const QBLOCK_ROWS = [
  '.YYYYYYYYYYYYYY.',
  'YKKKKKKKKKKKKKKD',
  'YKYYYYYYYYYYYYKD',
  'YKYKYYYYYYYYKYKD',
  'YKYYYWWWWWWYYYKD',
  'YKYYWWKKKKWWYYKD',
  'YKYYWWKYYKWWYYKD',
  'YKYYYYYYYWWKYYKD',
  'YKYYYYYYWWKYYYKD',
  'YKYYYYYYWWKYYYKD',
  'YKYYYYYYKKYYYYKD',
  'YKYYYYYYWWKYYYKD',
  'YKYYYYYYKKYYYYKD',
  'YKYKYYYYYYYYKYKD',
  'YKDDDDDDDDDDDDKD',
  '.DDDDDDDDDDDDDD.',
];

const BRICK_PAL_OVER: Palette = { B: '#c84c0c', H: '#fc9838', M: '#000000' };
const BRICK_PAL_UG: Palette = { B: '#0070ec', H: '#58b8fc', M: '#000000' };
const BRICK_PAL_CASTLE: Palette = { B: '#7c7c7c', H: '#bcbcbc', M: '#000000' };

const BRICK_ROWS = [
  'HHHHHHHHHHHHHHHH',
  'BBBBBBBBBBBBBBBM',
  'BBBBBBBBBBBBBBBM',
  'MMMMMMMBBBBBBBBM',
  'HHHHHHHMMHHHHHHM',
  'BBBBBBBMMBBBBBBM',
  'BBBBBBBMMBBBBBBM',
  'MMMMMMMMMMMMMMMM',
  'HHHHHHHHHHHHHHHH',
  'BBBMBBBBBBBBBBBB',
  'BBBMBBBBBBBBBBBB',
  'BBBMBBBBBBBBMMBB',
  'HHHMMHHHHHHHMMHH',
  'BBBMMBBBBBBBMMBB',
  'BBBMMBBBBBBBMMBB',
  'MMMMMMMMMMMMMMMM',
];

const STAIR_ROWS = [
  'HHHHHHHHHHHHHHHM',
  'HBBBBBBBBBBBBBMM',
  'HBHHHHHHHHHHHMMM',
  'HBHBBBBBBBBBMMBM',
  'HBHBBBBBBBBBMMBM',
  'HBHBHHHHHHHMMBBM',
  'HBHBHBBBBBMMBBBM',
  'HBHBHBBBBBMMBBBM',
  'HBHBHBBBBMMBBBBM',
  'HBHBHBBBBMMBBBBM',
  'HBHBHBBBMMBBBBBM',
  'HBHBHBBBMMBBBBBM',
  'HBHBHHHHMMBBBBBM',
  'HBHMMMMMMBBBBBBM',
  'HBMMMMMMMMMMMMMM',
  'MMMMMMMMMMMMMMMM',
];

const USED_PAL_OVER: Palette = { B: '#944810', H: '#c87028', K: '#000000' };
const USED_PAL_UG: Palette = { B: '#105088', H: '#3888b8', K: '#000000' };
const USED_ROWS = [
  '.KKKKKKKKKKKKKK.',
  'KHHHHHHHHHHHHHHK',
  'KHBBBBBBBBBBBBHK',
  'KHBKBBBBBBBBKBHK',
  'KHBBBBBBBBBBBBHK',
  'KHBBBBBBBBBBBBHK',
  'KHBBBBBBBBBBBBHK',
  'KHBBBBBBBBBBBBHK',
  'KHBBBBBBBBBBBBHK',
  'KHBBBBBBBBBBBBHK',
  'KHBBBBBBBBBBBBHK',
  'KHBBBBBBBBBBBBHK',
  'KHBKBBBBBBBBKBHK',
  'KHBBBBBBBBBBBBHK',
  'KBBBBBBBBBBBBBBK',
  '.KKKKKKKKKKKKKK.',
];

// ============================================================================
// CLASSIC 16×16 ITEMS (Mushroom, 1-UP, Fire Flower, Star, Coin, Axe)
// ============================================================================
const MUSH_PAL_SUPER: Palette = { R: '#d82800', W: '#fcfcfc', S: '#fc9838', K: '#000000' };
const MUSH_PAL_1UP: Palette = { R: '#00a800', W: '#fcfcfc', S: '#fc9838', K: '#000000' };
const MUSH_ROWS = [
  '.....KKKKKK.....',
  '...KKRRRRRRKK...',
  '..KRRRWWRRRRRK..',
  '.KRRRWWWWRRRRRK.',
  '.KRRRWWWWRRWWWK.',
  'KRRRRRWWRRWWWWWK',
  'KWRRRRRRRRWWWWWK',
  'KWWRRRRRRRWWWWWK',
  'KWWWRRRRRRRWWWRK',
  'KRRRRRRRRRRRRRRK',
  '.KKKKKKKKKKKKKK.',
  '..KKSSSSSSSSKK..',
  '..KSSSKSSKSSSK..',
  '..KSSSKSSKSSSK..',
  '...KSSSSSSSSK...',
  '....KKKKKKKK....',
];

const FLOWER_ROWS = [
  '....KKKKKKKK....',
  '..KKRRRRRRRRKK..',
  '.KRRYYYYYYYYRRK.',
  'KRRYYWWWWWWYYRRK',
  'KRRYWWKWWKWWYRRK',
  'KRRYWWKWWKWWYRRK',
  'KRRYYWWWWWWYYRRK',
  '.KRRYYYYYYYYRRK.',
  '..KKRRRRRRRRKK..',
  '....KKGGGGKK....',
  '.KK..KGGGGK..KK.',
  'KGGK.KGGGGK.KGGK',
  'KGGLKKGGGGKKLGGK',
  '.KGGGLGGGGGLGGK.',
  '..KKGGGGGGGGKK..',
  '....KKKKKKKK....',
];

const STAR_ROWS = [
  '.......KK.......',
  '......KYYK......',
  '......KYYK......',
  '.....KYYYYK.....',
  '.KKKKYYYYYYKKKK.',
  'KYYYYYYYYYYYYYYK',
  '.KYYYYKYYKYYYYK.',
  '..KYYYKYYKYYYK..',
  '...KYYYYYYYYK...',
  '..KYYYYYYYYYYK..',
  '..KYYYYYYYYYYK..',
  '.KYYYYK..KYYYYK.',
  '.KYYYK....KYYYK.',
  'KYYKK......KKYYK',
  'KKK..........KKK',
  '................',
];

const COIN_PAL: Palette = { Y: '#fcbc3c', H: '#fcfcfc', D: '#c84c0c', K: '#000000' };
const COIN_F0 = [
  '.....KKKKKK.....',
  '...KKYYYYYYKK...',
  '..KYYHHYYYYYYK..',
  '.KYYHYYDDYYYYYK.',
  '.KYYHYYDDYYYYYK.',
  '.KYYHYYDDYYYYYK.',
  '.KYYHYYDDYYYYYK.',
  '.KYYHYYDDYYYYYK.',
  '.KYYHYYDDYYYYYK.',
  '.KYYHYYDDYYYYYK.',
  '.KYYHYYDDYYYYYK.',
  '.KYYYDDYYYYYYYK.',
  '..KYYYYYYYYYYK..',
  '...KKYYYYYYKK...',
  '.....KKKKKK.....',
  '................',
];

const AXE_ROWS = [
  '.....KKKKKK.....',
  '....KWWWWWWK....',
  '..KKWYYYYYYWKK..',
  '.KWWYYYYYYYYWWK.',
  'KWWYYKYYYYKYYWWK',
  'KWWYYKYYYYKYYWWK',
  '.KWWYYYYYYYYWWK.',
  '..KKWYYYYYYWKK..',
  '....KKYYYYKK....',
  '......KDDK......',
  '......KDDK......',
  '......KDDK......',
  '......KDDK......',
  '......KDDK......',
  '.....KDDDDK.....',
  '.....KKKKKK.....',
];

// ============================================================================
// PUBLIC DRAW API (Crisp integer pixel art — zero blur!)
// ============================================================================

export function drawClassicGoomba(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  animTime: number,
  squished: boolean,
  variant: 'overworld' | 'underground' | 'castle' = 'overworld'
): void {
  const pal = variant === 'underground' ? GOOMBA_PAL_UG : variant === 'castle' ? GOOMBA_PAL_CASTLE : GOOMBA_PAL_OVER;
  const frame = Math.floor(animTime * 6) % 2;
  const key = squished ? `goomba_sq_${variant}` : `goomba_${frame}_${variant}`;
  const sprite = bake(key, squished ? GOOMBA_SQUISH : frame === 0 ? GOOMBA_F0 : GOOMBA_F1, pal);
  ctx.imageSmoothingEnabled = false;
  if (squished) {
    ctx.drawImage(sprite, Math.round(x), Math.round(y + 8), 16, 8);
  } else {
    ctx.drawImage(sprite, Math.round(x), Math.round(y), 16, 16);
  }
}

export function drawClassicKoopa(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: 1 | -1,
  animTime: number,
  shellState: 'walk' | 'shell' | 'slide',
  isRed = false,
  winged = false
): void {
  const pal = isRed ? KOOPA_PAL_RED : KOOPA_PAL_GREEN;
  const colorKey = isRed ? 'red' : 'green';
  ctx.imageSmoothingEnabled = false;
  ctx.save();
  if (shellState === 'walk') {
    const f = Math.floor(animTime * 6) % 2;
    const sprite = bake(`koopa_w_${colorKey}_${f}`, f === 0 ? KOOPA_WALK_0 : KOOPA_WALK_1, pal);
    if (facing < 0) {
      ctx.translate(Math.round(x + 16), Math.round(y));
      ctx.scale(-1, 1);
      ctx.drawImage(sprite, 0, 0, 16, 24);
      if (winged) {
        const wf = Math.floor(animTime * 9) % 2;
        const wing = bake(`wing_${wf}`, wf === 0 ? WING_UP : WING_DOWN, WING_PAL);
        ctx.drawImage(wing, 1, 5 + (wf === 0 ? -2 : 2), 7, 6);
      }
    } else {
      ctx.drawImage(sprite, Math.round(x), Math.round(y), 16, 24);
      if (winged) {
        const wf = Math.floor(animTime * 9) % 2;
        const wing = bake(`wing_${wf}`, wf === 0 ? WING_UP : WING_DOWN, WING_PAL);
        ctx.drawImage(wing, Math.round(x + 1), Math.round(y + 5 + (wf === 0 ? -2 : 2)), 7, 6);
      }
    }
  } else {
    const sf = shellState === 'slide' ? Math.floor(animTime * 14) % 2 : 0;
    const sprite = bake(`koopa_s_${colorKey}_${sf}`, sf === 0 ? KOOPA_SHELL_0 : KOOPA_SHELL_1, pal);
    ctx.drawImage(sprite, Math.round(x), Math.round(y + 8), 16, 16);
  }
  ctx.restore();
}

export function drawClassicPiranha(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  animTime: number,
  variant: 'overworld' | 'underground' = 'overworld'
): void {
  const f = Math.floor(animTime * 5) % 2;
  const pal = variant === 'underground' ? PIRANHA_PAL_UG : PIRANHA_PAL_OVER;
  const sprite = bake(`piranha_${variant}_${f}`, f === 0 ? PIRANHA_OPEN : PIRANHA_CLOSED, pal);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sprite, Math.round(x), Math.round(y), 16, 24);
}

export function drawClassicBowser(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: 1 | -1,
  breathing: boolean,
  hitFlash: number
): void {
  const sprite = bake(breathing ? 'bowser_fire' : 'bowser_walk', breathing ? BOWSER_FIRE_0 : BOWSER_WALK_0, BOWSER_PAL);
  ctx.imageSmoothingEnabled = false;
  ctx.save();
  // Sprite naturally faces left; flip if facing right
  if (facing > 0) {
    ctx.translate(Math.round(x + 32), Math.round(y));
    ctx.scale(-1, 1);
    ctx.drawImage(sprite, 0, 0, 32, 32);
  } else {
    ctx.drawImage(sprite, Math.round(x), Math.round(y), 32, 32);
  }
  if (hitFlash > 0) {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillRect(facing > 0 ? 0 : Math.round(x), facing > 0 ? 0 : Math.round(y), 32, 32);
  }
  ctx.restore();
}

export function drawClassicToad(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number
): void {
  const sprite = bake('toad', TOAD_SPRITE, TOAD_PAL);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sprite, Math.round(x), Math.round(y), 16, 24);
}

export function drawClassicBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: 'brick' | 'question' | 'stair' | 'used' | 'castleBrick',
  time: number,
  variant: 'overworld' | 'underground' | 'castle' = 'overworld'
): void {
  ctx.imageSmoothingEnabled = false;
  let sprite: HTMLCanvasElement;
  if (kind === 'question') {
    const f = Math.floor(time * 5) % 4;
    const idx = f === 3 ? 1 : f;
    const pal = idx === 0 ? QBLOCK_PAL_0 : idx === 1 ? QBLOCK_PAL_1 : QBLOCK_PAL_2;
    sprite = bake(`qblock_${idx}`, QBLOCK_ROWS, pal);
  } else if (kind === 'used') {
    sprite = bake(`used_${variant}`, USED_ROWS, variant === 'underground' ? USED_PAL_UG : USED_PAL_OVER);
  } else if (kind === 'stair') {
    const pal = variant === 'underground' ? BRICK_PAL_UG : variant === 'castle' ? BRICK_PAL_CASTLE : BRICK_PAL_OVER;
    sprite = bake(`stair_${variant}`, STAIR_ROWS, pal);
  } else {
    const pal = kind === 'castleBrick' || variant === 'castle' ? BRICK_PAL_CASTLE : variant === 'underground' ? BRICK_PAL_UG : BRICK_PAL_OVER;
    sprite = bake(`brick_${kind}_${variant}`, BRICK_ROWS, pal);
  }
  ctx.drawImage(sprite, Math.round(x), Math.round(y), 16, 16);
}

export function drawClassicItem(
  ctx: CanvasRenderingContext2D,
  kind: 'mushroom' | 'oneup' | 'fireflower' | 'star' | 'coin' | 'axe',
  x: number,
  y: number,
  time: number
): void {
  ctx.imageSmoothingEnabled = false;
  let sprite: HTMLCanvasElement;
  if (kind === 'mushroom') {
    sprite = bake('item_mush', MUSH_ROWS, MUSH_PAL_SUPER);
  } else if (kind === 'oneup') {
    sprite = bake('item_1up', MUSH_ROWS, MUSH_PAL_1UP);
  } else if (kind === 'fireflower') {
    const f = Math.floor(time * 10) % 3;
    const pal: Palette = {
      R: f === 0 ? '#d82800' : f === 1 ? '#fc9838' : '#fcfcfc',
      Y: f === 0 ? '#fcbc3c' : '#d82800',
      W: '#fcfcfc',
      G: '#00a800',
      L: '#80d010',
      K: '#000000',
    };
    sprite = bake(`item_flower_${f}`, FLOWER_ROWS, pal);
  } else if (kind === 'star') {
    const f = Math.floor(time * 12) % 3;
    const pal: Palette = {
      Y: f === 0 ? '#fcbc3c' : f === 1 ? '#fc9838' : '#fcfcfc',
      K: f === 2 ? '#d82800' : '#000000',
    };
    sprite = bake(`item_star_${f}`, STAR_ROWS, pal);
  } else if (kind === 'axe') {
    const f = Math.floor(time * 6) % 2;
    const pal: Palette = {
      Y: f === 0 ? '#fcbc3c' : '#fc9838',
      W: '#fcfcfc',
      D: '#944810',
      K: '#000000',
    };
    sprite = bake(`item_axe_${f}`, AXE_ROWS, pal);
  } else {
    sprite = bake('item_coin', COIN_F0, COIN_PAL);
  }
  ctx.drawImage(sprite, Math.round(x - 8), Math.round(y - 8), 16, 16);
}

export function drawClassicFireOrb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  time: number
): void {
  const pulse = Math.floor(time * 16) % 2;
  ctx.fillStyle = pulse === 0 ? '#d82800' : '#f83800';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pulse === 0 ? '#fcbc3c' : '#fcfc00';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(Math.round(x - 1), Math.round(y - 1), 2, 2);
}
