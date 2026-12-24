import {
  BloodDrop,
  BloodStain,
  drawBloodDrop,
  drawBloodStain,
  drawGibChunk,
  getGoreAssets,
  GibChunk,
} from './gore';
import { drawClassicFireOrb, drawClassicItem } from './marioPixelArt';
import {
  drawAxeTrigger,
  drawBombableWall,
  drawBoomerang,
  drawBoss,
  drawCheckpoint,
  drawCrystalToggle,
  drawEnemy,
  drawFlagpoleAndCastle,
  drawGoalPoint,
  drawHazard,
  drawMarioBlock,
  drawMarioPipe,
  drawNpc,
  drawPlayer,
  drawPressurePlate,
  drawProp,
  drawPushBlock,
  drawPuzzleGate,
  drawRoomDoor,
  drawSealShrine,
  drawShortcutLever,
  drawWorldBomb,
} from './sprites';
import {
  AxeTrigger,
  BiomeId,
  BombableWall,
  BoomerangEntity,
  BossEntity,
  Checkpoint,
  CrystalToggle,
  EnemyEntity,
  FlagpoleConfig,
  FloatingText,
  GoalPoint,
  Hazard,
  LootItem,
  MarioBlock,
  MarioPipe,
  NpcEntity,
  Particle,
  Platform,
  PlayerState,
  PressurePlate,
  Projectile,
  PropItem,
  PushBlock,
  PuzzleGate,
  RoomDoor,
  SealShrine,
  ShortcutLever,
  SlashEffect,
  StageConfig,
  WorldBomb,
} from './types';

export interface RenderState {
  stage: StageConfig;
  currentRoomId: string;
  currentBiome: BiomeId;
  currentPreviewImage: string;
  worldWidth: number;
  platforms: Platform[];
  hazards: Hazard[];
  doors: RoomDoor[];
  bombableWalls: BombableWall[];
  pushBlocks: PushBlock[];
  plates: PressurePlate[];
  gates: PuzzleGate[];
  crystalToggles: CrystalToggle[];
  levers: ShortcutLever[];
  marioBlocks: MarioBlock[];
  marioPipes: MarioPipe[];
  flagpole: FlagpoleConfig | null;
  axes: AxeTrigger[];
  npcs: NpcEntity[];
  goals: GoalPoint[];
  bombs: WorldBomb[];
  boomerang: BoomerangEntity;
  remoteBoomerang?: BoomerangEntity | null;
  flagProgress: number;
  roomFade: number;
  player: PlayerState;
  enemies: EnemyEntity[];
  boss: BossEntity | null;
  props: PropItem[];
  checkpoints: Checkpoint[];
  seals: SealShrine[];
  projectiles: Projectile[];
  loot: LootItem[];
  particles: Particle[];
  slashes: SlashEffect[];
  texts: FloatingText[];
  camX: number;
  camY: number;
  shakeX: number;
  shakeY: number;
  time: number;
  bladeColor: string;
  bossLocked: boolean;
  bossGateOpen: boolean;
  ambientParticles: { x: number; y: number; s: number; spd: number; phase: number }[];
  player2?: PlayerState | null;
  p1Tag?: string;
  p2Tag?: string;
  p2Tint?: string;
  p2Mono?: boolean;
  p2TagColor?: string;
  isSmash?: boolean;
  bloodStains?: BloodStain[];
  bloodDrops?: BloodDrop[];
  gibs?: GibChunk[];
  hideDeadBody?: boolean;
  hidePlayer?: boolean;
}

export class GameRenderer {
  private bgCache: Partial<Record<BiomeId, HTMLImageElement>> = {};
  private bgLoaded: Partial<Record<BiomeId, boolean>> = {};

  public preloadStageBackground(biome: BiomeId, url: string): void {
    if (!url || this.bgCache[biome]) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      this.bgLoaded[biome] = true;
    };
    img.src = url;
    this.bgCache[biome] = img;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    vw: number,
    vh: number,
    s: RenderState,
    renderScale = 1
  ): void {
    ctx.setTransform(renderScale, 0, 0, renderScale, 0, 0);
    ctx.imageSmoothingEnabled = false;
    this.preloadStageBackground(s.currentBiome, s.currentPreviewImage);

    // 1. Sky + Parallax Vista
    this.drawSkyAndParallax(ctx, vw, vh, s.currentBiome, s.camX, s.time);

    // 2. Ambient particles
    if (s.currentBiome !== 'meadow' && s.currentBiome !== 'underground' && s.currentBiome !== 'treetop') {
      this.drawAmbient(ctx, vw, vh, s.currentBiome, s.camX, s.time, s.ambientParticles);
    }

    // 3. World Space
    ctx.save();
    const ox = -s.camX + s.shakeX;
    const oy = -s.camY + s.shakeY;
    ctx.translate(ox, oy);

    // Wall Blood Stains (behind platforms/characters, gradually darkening)
    if (s.bloodStains) {
      for (const st of s.bloodStains) {
        if (st.kind !== 'wall' || st.roomId !== s.currentRoomId) continue;
        if (st.x + st.w < s.camX - 40 || st.x - st.w > s.camX + vw + 40) continue;
        drawBloodStain(ctx, st);
      }
    }

    // Platforms
    for (const p of s.platforms) {
      if (p.x + p.w < s.camX - 40 || p.x > s.camX + vw + 40) continue;
      this.drawPlatform(ctx, p, s.currentBiome, s.time);
    }

    // Hazards
    for (const h of s.hazards) {
      if (h.kind !== 'firebar' && (h.x + h.w < s.camX - 30 || h.x > s.camX + vw + 30)) continue;
      drawHazard(ctx, h, s.time);
    }

    // Pressure Plates (on floor)
    for (const pl of s.plates) {
      drawPressurePlate(ctx, pl);
    }

    // Doors (behind player & entities!)
    for (const d of s.doors) {
      const hidden = d.requiresWallId
        ? !s.bombableWalls.find((bw) => bw.id === d.requiresWallId)?.broken
        : false;
      drawRoomDoor(ctx, d, s.time, !hidden);
    }

    // Bombable cracked walls (cover hidden doors)
    for (const bw of s.bombableWalls) {
      drawBombableWall(ctx, bw, s.time);
    }

    // Puzzle & Shortcut Gates
    for (const g of s.gates) {
      drawPuzzleGate(ctx, g, s.time);
    }

    // Crystal Toggles & Shortcut Levers
    for (const ct of s.crystalToggles) {
      drawCrystalToggle(ctx, ct, s.time);
    }
    for (const lv of s.levers) {
      drawShortcutLever(ctx, lv);
    }

    // Pushable blocks
    for (const pb of s.pushBlocks) {
      drawPushBlock(ctx, pb);
    }

    // Mario Blocks & Flagpole / Castle / Goals / Axes / NPCs
    for (const mb of s.marioBlocks) {
      if (mb.x + mb.w < s.camX - 32 || mb.x > s.camX + vw + 32) continue;
      drawMarioBlock(ctx, mb, s.time, s.currentBiome);
    }

    // Floor Blood Stains (drawn AFTER Mario blocks so brick-top blood is never occluded, bottom edge hangs 32px below surface!)
    if (s.bloodStains) {
      for (const st of s.bloodStains) {
        if (st.kind !== 'floor' || st.roomId !== s.currentRoomId) continue;
        if (st.x + st.w < s.camX - 40 || st.x - st.w > s.camX + vw + 40) continue;
        drawBloodStain(ctx, st);
      }
    }

    if (s.flagpole) {
      drawFlagpoleAndCastle(ctx, s.flagpole, s.flagProgress, s.time);
    }
    for (const g of s.goals) {
      drawGoalPoint(ctx, g, s.time);
    }
    for (const axe of s.axes) {
      drawAxeTrigger(ctx, axe, s.time);
    }
    // Toad classic white Mario pixel message painted straight onto the dark background wall!
    for (const npc of s.npcs) {
      if (npc.kind === 'toad' && !npc.dead) {
        this.drawToadWallText(ctx, npc);
      }
    }
    for (const npc of s.npcs) {
      drawNpc(ctx, npc, s.time);
    }

    // Checkpoints (main room)
    if (s.currentRoomId === 'main') {
      for (const cp of s.checkpoints) {
        drawCheckpoint(ctx, cp.x, cp.y, cp.activated, s.time);
      }
    }

    // Boss arena barriers
    if (s.boss && s.bossLocked && !s.boss.dead && s.currentRoomId === 'main') {
      this.drawArenaBarrier(ctx, s.boss.arenaMinX - 8, 90, 8, 150, s.currentBiome, s.time);
      this.drawArenaBarrier(ctx, s.boss.arenaMaxX, 90, 8, 150, s.currentBiome, s.time);
    }

    // Seals
    for (const seal of s.seals) {
      drawSealShrine(ctx, seal, s.time);
    }

    // Props
    for (const prop of s.props) {
      if (prop.x + prop.w < s.camX - 24 || prop.x > s.camX + vw + 24) continue;
      drawProp(ctx, prop, s.time);
    }

    // Piranha Plants drawn BEFORE Mario pipes so they emerge cleanly from inside without clipping through!
    for (const e of s.enemies) {
      if (e.type !== 'piranha') continue;
      if (e.x + e.w < s.camX - 40 || e.x > s.camX + vw + 40) continue;
      drawEnemy(ctx, e, s.time, s.currentBiome);
    }

    // Mario Pipes (drawn over Piranha stems and slightly over floor edge)
    for (const pipe of s.marioPipes) {
      drawMarioPipe(ctx, pipe);
    }

    // Loot pickups
    for (const item of s.loot) {
      this.drawLoot(ctx, item, s.time);
    }

    // Enemies (excluding Piranha Plants already rendered behind pipes)
    for (const e of s.enemies) {
      if (e.type === 'piranha') continue;
      if (e.x + e.w < s.camX - 40 || e.x > s.camX + vw + 40) continue;
      drawEnemy(ctx, e, s.time, s.currentBiome);
    }

    // Boss (skip dead bosses so no lingering ghost image remains!)
    if (s.boss && (!s.boss.dead || s.boss.fallingIntoLava) && s.currentRoomId === 'main' && s.boss.x + s.boss.w > s.camX - 80 && s.boss.x < s.camX + vw + 80) {
      drawBoss(ctx, s.boss, s.time);
    }

    // Player 1
    drawPlayer(
      ctx,
      s.player,
      s.bladeColor,
      s.time,
      {
        tag: s.p1Tag,
        tagColor: s.p1Tag ? '#fbbf24' : undefined,
        hideDeadBody: s.hideDeadBody,
        hidden: s.hidePlayer,
      }
    );

    // Player 2 / Smart CPU Fighter (Versus Mode)
    if (s.player2) {
      drawPlayer(ctx, s.player2, s.p2Tint ?? '#d4d4d4', s.time, {
        mono: s.p2Mono,
        tint: s.p2Mono ? undefined : (s.p2Tint ?? '#3b82f6'),
        tag: s.p2Tag ?? 'P2',
        tagColor: s.p2TagColor ?? '#ef4444',
        hideDeadBody: s.hideDeadBody,
      });
    }

    // Bombs & Boomerang
    for (const bm of s.bombs) drawWorldBomb(ctx, bm, s.time);
    drawBoomerang(ctx, s.boomerang);
    if (s.remoteBoomerang) drawBoomerang(ctx, s.remoteBoomerang);

    // Slash arcs
    for (const sl of s.slashes) this.drawSlash(ctx, sl);

    // Projectiles
    for (const proj of s.projectiles) this.drawProjectile(ctx, proj, s.time);

    // Gib chunks (sliced enemy sprite pieces)
    if (s.gibs) {
      for (const gib of s.gibs) {
        if (gib.roomId !== s.currentRoomId) continue;
        drawGibChunk(ctx, gib);
      }
    }

    // Falling blood droplets
    if (s.bloodDrops) {
      for (const drop of s.bloodDrops) {
        if (drop.roomId !== s.currentRoomId) continue;
        drawBloodDrop(ctx, drop);
      }
    }

    // Particles
    for (const pt of s.particles) this.drawParticle(ctx, pt);

    // Crisp native-DPI floating text
    ctx.restore();
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const ft of s.texts) {
      this.drawFloatingText(ctx, ft, ox, oy, renderScale);
    }

    // Subtle blast-zone warning rim in Smash Ring-Out mode
    const cw = ctx.canvas.width;
    const ch = ctx.canvas.height;
    if (s.isSmash) {
      ctx.save();
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
      ctx.lineWidth = Math.max(4, Math.round(4 * renderScale));
      ctx.setLineDash([Math.round(12 * renderScale), Math.round(8 * renderScale)]);
      ctx.strokeRect(2, 2, cw - 4, ch - 4);
      ctx.restore();
    }

    // Subtle vignette (skip on cheerful sunny meadow for authentic look!)
    if (s.currentBiome !== 'meadow' && s.currentBiome !== 'treetop') {
      const vig = ctx.createRadialGradient(cw / 2, ch / 2, ch * 0.36, cw / 2, ch / 2, Math.max(cw, ch) * 0.72);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(8,6,14,0.42)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, cw, ch);
    }

    // Smooth depth-room transition curtain!
    if (s.roomFade > 0.01) {
      ctx.fillStyle = `rgba(8, 7, 14, ${Math.min(1, s.roomFade)})`;
      ctx.fillRect(0, 0, cw, ch);
    }
    ctx.restore();
  }

  private drawSkyAndParallax(
    ctx: CanvasRenderingContext2D,
    vw: number,
    vh: number,
    biome: BiomeId,
    camX: number,
    time: number
  ): void {
    // Classic bright Super Mario Bros. World 1-1 sky!
    if (biome === 'meadow') {
      ctx.fillStyle = '#5c94fc';
      ctx.fillRect(0, 0, vw, vh);
      // Scrolling fluffy clouds
      const cl = -((camX * 0.22) % 240);
      for (let x = cl - 240; x < vw + 240; x += 240) {
        const cx = Math.round(x);
        // Single cloud
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx + 30, 42, 32, 12);
        ctx.fillRect(cx + 36, 36, 20, 8);
        // Double cloud
        ctx.fillRect(cx + 140, 26, 48, 12);
        ctx.fillRect(cx + 148, 20, 32, 8);
        ctx.fillStyle = '#a0d8ff';
        ctx.fillRect(cx + 30, 52, 32, 2);
        ctx.fillRect(cx + 140, 36, 48, 2);
      }
      // Classic green rolling hills with eyes & bushes!
      const hl = -((camX * 0.42) % 260);
      for (let x = hl - 260; x < vw + 260; x += 260) {
        const hx = Math.round(x);
        // Tall hill
        ctx.fillStyle = '#0c7a0c';
        ctx.beginPath();
        ctx.moveTo(hx + 10, 232);
        ctx.quadraticCurveTo(hx + 62, 128, hx + 114, 232);
        ctx.fill();
        ctx.fillStyle = '#18a818';
        ctx.beginPath();
        ctx.moveTo(hx + 18, 232);
        ctx.quadraticCurveTo(hx + 62, 140, hx + 106, 232);
        ctx.fill();
        // Cute hillside eyes
        ctx.fillStyle = '#0a2b0a';
        ctx.fillRect(hx + 56, 198, 3, 6);
        ctx.fillRect(hx + 64, 198, 3, 6);
        // Bush
        ctx.fillStyle = '#20c820';
        ctx.fillRect(hx + 170, 218, 44, 14);
        ctx.fillRect(hx + 178, 210, 28, 10);
        ctx.fillStyle = '#80ff40';
        ctx.fillRect(hx + 182, 212, 10, 4);
      }
      return;
    }

    // Classic blue-brick underground bonus room / 1-2!
    if (biome === 'underground') {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, vw, vh);
      ctx.fillStyle = '#0c1c36';
      for (let y = 0; y < vh; y += 16) {
        for (let x = -((camX * 0.08) % 32); x < vw; x += 32) {
          ctx.fillRect(Math.round(x + (Math.floor(y / 16) % 2) * 16), y, 30, 14);
        }
      }
      return;
    }

    // Classic bright sky athletic treetops for World 1-3!
    if (biome === 'treetop') {
      const sky = ctx.createLinearGradient(0, 0, 0, vh);
      sky.addColorStop(0, '#5c94fc');
      sky.addColorStop(1, '#9cd0ff');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, vw, vh);
      const cl = -((camX * 0.16) % 200);
      for (let x = cl - 200; x < vw + 200; x += 200) {
        const cx = Math.round(x);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx + 22, 34, 34, 12);
        ctx.fillRect(cx + 28, 28, 22, 8);
        ctx.fillRect(cx + 128, 56, 48, 12);
        ctx.fillRect(cx + 136, 50, 32, 8);
        ctx.fillStyle = '#b6dcff';
        ctx.fillRect(cx + 22, 44, 34, 2);
        ctx.fillRect(cx + 128, 66, 48, 2);
      }
      return;
    }

    // Classic dark stone brick fortress for World 1-4!
    if (biome === 'castle') {
      ctx.fillStyle = '#080608';
      ctx.fillRect(0, 0, vw, vh);
      const bxOff = -((camX * 0.12) % 32);
      for (let y = 0; y < vh; y += 16) {
        for (let x = bxOff - 32; x < vw + 32; x += 32) {
          const rx = Math.round(x + (Math.floor(y / 16) % 2) * 16);
          ctx.fillStyle = '#18141a';
          ctx.fillRect(rx, y, 30, 14);
        }
      }
      // Subtle ember glow rising from lava pit below
      const lavaGlow = ctx.createLinearGradient(0, vh - 80, 0, vh);
      lavaGlow.addColorStop(0, 'rgba(216,40,0,0)');
      lavaGlow.addColorStop(1, 'rgba(216,40,0,0.34)');
      ctx.fillStyle = lavaGlow;
      ctx.fillRect(0, vh - 80, vw, 80);
      return;
    }

    const grad = ctx.createLinearGradient(0, 0, 0, vh);
    if (biome === 'twilight') {
      grad.addColorStop(0, '#161730');
      grad.addColorStop(0.55, '#3b2e54');
      grad.addColorStop(1, '#a96249');
    } else if (biome === 'cavern') {
      grad.addColorStop(0, '#07171a');
      grad.addColorStop(0.55, '#103436');
      grad.addColorStop(1, '#185452');
    } else if (biome === 'frost') {
      grad.addColorStop(0, '#0d1b33');
      grad.addColorStop(0.5, '#1b3b64');
      grad.addColorStop(1, '#5fa3c7');
    } else if (biome === 'volcano') {
      grad.addColorStop(0, '#14080a');
      grad.addColorStop(0.55, '#421412');
      grad.addColorStop(1, '#a83619');
    } else if (biome === 'temple') {
      grad.addColorStop(0, '#1b3026');
      grad.addColorStop(0.55, '#2b4f3d');
      grad.addColorStop(1, '#7a8a52');
    } else if (biome === 'temple_crypt') {
      grad.addColorStop(0, '#0c0d18');
      grad.addColorStop(0.55, '#1b1d30');
      grad.addColorStop(1, '#2b2540');
    } else {
      grad.addColorStop(0, '#140c0e');
      grad.addColorStop(0.5, '#36211c');
      grad.addColorStop(1, '#854e2a');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, vw, vh);

    // Layer 0 generated image vista
    const img = this.bgCache[biome];
    if (img && this.bgLoaded[biome] && img.naturalWidth > 0) {
      const tileH = vh;
      const tileW = Math.round((img.naturalWidth / img.naturalHeight) * tileH);
      const scroll = ((camX * 0.08) % (tileW * 2) + tileW * 2) % (tileW * 2);
      const startTile = Math.floor(-scroll / tileW) - 1;
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.globalAlpha = biome === 'temple' ? 0.65 : 0.72;
      for (let t = startTile; t * tileW - scroll < vw + tileW; t++) {
        const dx = Math.round(t * tileW - scroll);
        const mirrored = Math.abs(t) % 2 === 1;
        ctx.save();
        if (mirrored) {
          ctx.translate(dx + tileW, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(img, 0, 0, tileW, tileH);
        } else {
          ctx.drawImage(img, dx, 0, tileW, tileH);
        }
        ctx.restore();
      }
      ctx.restore();

      ctx.fillStyle =
        biome === 'temple'
          ? 'rgba(12, 26, 20, 0.36)'
          : biome === 'temple_crypt'
          ? 'rgba(10, 12, 26, 0.54)'
          : 'rgba(18, 16, 36, 0.38)';
      ctx.fillRect(0, 0, vw, vh);
    }

    // Distant pillars for Temple & Crypt
    if (biome === 'temple' || biome === 'temple_crypt') {
      const l1 = -((camX * 0.2) % 180);
      for (let x = l1 - 180; x < vw + 180; x += 180) {
        const rx = Math.round(x);
        ctx.fillStyle = biome === 'temple' ? 'rgba(24, 42, 34, 0.5)' : 'rgba(20, 22, 38, 0.6)';
        ctx.fillRect(rx + 28, 0, 26, vh);
        // Emerald crystal wall sconce
        ctx.fillStyle = biome === 'temple' ? '#38f0b0' : '#a78bfa';
        ctx.fillRect(rx + 38, 108 + Math.sin(time * 3 + rx) * 0.5, 6, 12);
      }
    }
  }

  private drawAmbient(
    ctx: CanvasRenderingContext2D,
    vw: number,
    vh: number,
    biome: BiomeId,
    camX: number,
    time: number,
    pts: { x: number; y: number; s: number; spd: number; phase: number }[]
  ): void {
    const color =
      biome === 'twilight'
        ? '#ffb559'
        : biome === 'cavern'
        ? '#6af7d0'
        : biome === 'frost'
        ? '#d9f4ff'
        : biome === 'volcano' || biome === 'castle'
        ? '#ff7e2e'
        : biome === 'temple'
        ? '#8fffe0'
        : '#c4b5fd';
    const falling = biome === 'frost';
    ctx.fillStyle = color;
    for (const pt of pts) {
      const px = ((pt.x - camX * 0.45 + Math.sin(time * 0.8 + pt.phase) * 20) % vw + vw) % vw;
      const py = ((pt.y + (falling ? time * pt.spd * 1.1 : -time * pt.spd)) % vh + vh) % vh;
      ctx.globalAlpha = 0.42 + Math.sin(time * 2.5 + pt.phase) * 0.22;
      ctx.fillRect(Math.round(px), Math.round(py), pt.s, pt.s);
    }
    ctx.globalAlpha = 1;
  }

  private drawPlatform(ctx: CanvasRenderingContext2D, p: Platform, biome: BiomeId, time: number): void {
    const x = Math.round(p.x);
    const y = Math.round(p.y);
    const w = Math.round(p.w);
    const h = Math.round(p.h);

    if (p.collapsed) return;

    // Moving Lift Platform (World 1-2 / 1-3 / 1-4)
    if (p.kind === 'moving' || p.style === 'lift') {
      ctx.fillStyle = '#18100a';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#d86820';
      ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
      ctx.fillStyle = '#fcbc3c';
      ctx.fillRect(x + 2, y + 2, w - 4, 2);
      // Pulley rails / rivets
      for (let i = 4; i < w - 4; i += 8) {
        ctx.fillStyle = '#5c2808';
        ctx.fillRect(x + i, y + Math.floor(h / 2), 2, 2);
      }
      return;
    }

    // Castle Collapsing Bridge (World 1-4!)
    if (p.style === 'castleBridge') {
      ctx.fillStyle = '#201818';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#a89f96';
      ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
      ctx.fillStyle = '#ded6cc';
      ctx.fillRect(x + 1, y + 1, w - 2, 2);
      ctx.fillStyle = '#594e46';
      for (let i = 4; i < w; i += 8) ctx.fillRect(x + i, y + 4, 2, h - 5);
      return;
    }

    // Classic Athletic Treetop Mushroom Platform (World 1-3!)
    if (p.kind === 'treetop') {
      // Tree trunk extending downward
      const trunkW = Math.min(20, Math.max(12, Math.round(w * 0.28)));
      const tx = Math.round(x + w / 2 - trunkW / 2);
      ctx.fillStyle = '#381e0a';
      ctx.fillRect(tx, y + h, trunkW, 240);
      ctx.fillStyle = '#a86428';
      ctx.fillRect(tx + 2, y + h, trunkW - 4, 240);
      ctx.fillStyle = '#d89850';
      ctx.fillRect(tx + 4, y + h, 3, 240);

      // Mushroom cap deck
      const capColor = p.style === 'redCap' ? '#d82800' : p.style === 'greenCap' ? '#00a800' : '#d87810';
      const capHi = p.style === 'redCap' ? '#f87858' : p.style === 'greenCap' ? '#80d010' : '#fcbc3c';
      ctx.fillStyle = '#1a0c04';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = capColor;
      ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
      ctx.fillStyle = capHi;
      ctx.fillRect(x + 2, y + 1, w - 4, 3);
      // White/cream cap spots
      ctx.fillStyle = '#fcfcfc';
      for (let i = 8; i < w - 10; i += 18) {
        ctx.fillRect(x + i, y + 5, 5, 4);
      }
      return;
    }

    if (biome === 'castle' && p.kind === 'solid') {
      ctx.fillStyle = '#141216';
      ctx.fillRect(x, y, w, h);
      for (let row = 0; row * 16 < h; row++) {
        for (let col = 0; col * 16 < w; col++) {
          const bx = x + col * 16;
          const by = y + row * 16;
          ctx.fillStyle = '#6c6870';
          ctx.fillRect(bx + 1, by + 1, 14, 14);
          ctx.fillStyle = '#a8a4ad';
          ctx.fillRect(bx + 2, by + 2, 12, 2);
          ctx.fillStyle = '#38343c';
          ctx.fillRect(bx + 2, by + 12, 12, 2);
        }
      }
      return;
    }

    if ((biome === 'meadow' || biome === 'treetop') && p.kind === 'solid') {
      // Classic terracotta ground blocks!
      ctx.fillStyle = '#241006';
      ctx.fillRect(x, y, w, h);
      for (let row = 0; row * 16 < h; row++) {
        for (let col = 0; col * 16 < w; col++) {
          const bx = x + col * 16;
          const by = y + row * 16;
          ctx.fillStyle = '#c84c0c';
          ctx.fillRect(bx + 1, by + 1, 14, 14);
          ctx.fillStyle = '#fca044';
          ctx.fillRect(bx + 2, by + 2, 12, 2);
          ctx.fillStyle = '#8a2e04';
          ctx.fillRect(bx + 2, by + 12, 12, 2);
        }
      }
      return;
    }

    if (biome === 'underground' && p.kind === 'solid') {
      ctx.fillStyle = '#071426';
      ctx.fillRect(x, y, w, h);
      for (let row = 0; row * 16 < h; row++) {
        for (let col = 0; col * 16 < w; col++) {
          const bx = x + col * 16;
          const by = y + row * 16;
          ctx.fillStyle = '#18648a';
          ctx.fillRect(bx + 1, by + 1, 14, 14);
          ctx.fillStyle = '#56b4d3';
          ctx.fillRect(bx + 2, by + 2, 12, 2);
        }
      }
      return;
    }

    const palettes: Record<Exclude<BiomeId, 'meadow' | 'underground' | 'treetop' | 'castle'>, { top: string; topHi: string; stone: string; stoneDark: string; trim: string; wood: string; woodHi: string }> = {
      twilight: { top: '#5a7852', topHi: '#85a66a', stone: '#3c394d', stoneDark: '#262333', trim: '#635f78', wood: '#6e4930', woodHi: '#996a47' },
      cavern: { top: '#2b7d72', topHi: '#5ae0bd', stone: '#1d363b', stoneDark: '#102124', trim: '#395d63', wood: '#4d3d36', woodHi: '#786054' },
      sanctum: { top: '#c7964e', topHi: '#f5d48c', stone: '#3b2c2a', stoneDark: '#211716', trim: '#695148', wood: '#6b442a', woodHi: '#a36c41' },
      frost: { top: '#569ec2', topHi: '#d4f3ff', stone: '#2f3f5c', stoneDark: '#1b263b', trim: '#4b6587', wood: '#576f8f', woodHi: '#9cc8e8' },
      volcano: { top: '#a83c20', topHi: '#ff9040', stone: '#2e2224', stoneDark: '#171012', trim: '#4f302c', wood: '#4f281f', woodHi: '#8a3d29' },
      temple: { top: '#3c9973', topHi: '#8fffe0', stone: '#5e5a47', stoneDark: '#363428', trim: '#78735b', wood: '#6b4b30', woodHi: '#9c714a' },
      temple_crypt: { top: '#4b5563', topHi: '#94a3b8', stone: '#1f2336', stoneDark: '#111321', trim: '#333952', wood: '#47362b', woodHi: '#6b5344' },
    };
    const pal = palettes[biome as Exclude<BiomeId, 'meadow' | 'underground' | 'treetop' | 'castle'>] ?? palettes.twilight;

    if (p.kind === 'bridge') {
      ctx.fillStyle = '#140f17';
      ctx.fillRect(x, y, w, h);
      for (let i = 2; i < w - 2; i += 10) {
        ctx.fillStyle = pal.wood;
        ctx.fillRect(x + i, y + 1, 8, h - 3);
        ctx.fillStyle = pal.woodHi;
        ctx.fillRect(x + i, y + 1, 8, 2);
      }
      ctx.strokeStyle = 'rgba(186,152,108,0.5)';
      ctx.beginPath();
      ctx.moveTo(x + 3, y - 6);
      ctx.quadraticCurveTo(x + w / 2, y - 1 + Math.sin(time * 2) * 0.5, x + w - 4, y - 6);
      ctx.stroke();
      return;
    }

    if (p.kind === 'oneway') {
      ctx.fillStyle = '#120f1a';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = pal.stone;
      ctx.fillRect(x + 1, y + 2, w - 2, h - 3);
      ctx.fillStyle = pal.top;
      ctx.fillRect(x, y, w, 4);
      ctx.fillStyle = pal.topHi;
      ctx.fillRect(x + 1, y, w - 2, 1);
      return;
    }

    ctx.fillStyle = '#100d17';
    ctx.fillRect(x - 1, y, w + 2, h);
    ctx.fillStyle = pal.stoneDark;
    ctx.fillRect(x, y + 6, w, h - 6);
    for (let row = 0; row * 12 < h - 8; row++) {
      const ry = y + 8 + row * 12;
      const offset = (row % 2) * 10;
      for (let col = -1; col * 20 < w + 20; col++) {
        const bx = x + col * 20 + offset;
        const bw = Math.min(x + w, bx + 18) - Math.max(x, bx);
        if (bw <= 2) continue;
        ctx.fillStyle = (row + col) % 3 === 0 ? pal.trim : pal.stone;
        ctx.fillRect(Math.max(x, bx), ry, bw, 10);
      }
    }
    ctx.fillStyle = pal.top;
    ctx.fillRect(x, y, w, 6);
    ctx.fillStyle = pal.topHi;
    ctx.fillRect(x, y, w, 2);
  }

  private drawArenaBarrier(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    biome: BiomeId,
    time: number
  ): void {
    const color = biome === 'temple' ? '#38f0b0' : '#ff8c42';
    ctx.save();
    ctx.globalAlpha = 0.55 + Math.sin(time * 8) * 0.2;
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
    ctx.restore();
  }

  private drawLoot(ctx: CanvasRenderingContext2D, item: LootItem, time: number): void {
    const bob = Math.sin(time * 5 + item.bobOffset) * 2.2;
    const x = Math.round(item.x);
    const y = Math.round(item.y + bob);

    if (item.kind === 'coin') {
      const sheet = getGoreAssets().coinSheet;
      if (sheet.ready && sheet.img.naturalWidth >= 192) {
        const frameCount = 6;
        const fw = Math.floor(sheet.img.naturalWidth / frameCount);
        const fh = sheet.img.naturalHeight;
        const frame = Math.floor(time * 10 + item.bobOffset * 2) % frameCount;
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(sheet.img, frame * fw, 0, fw, fh, Math.round(item.x - 9), Math.round(item.y - 9 + bob * 0.4), 18, 18);
        ctx.restore();
      } else {
        drawClassicItem(ctx, 'coin', item.x, item.y + bob * 0.5, time);
      }
    } else if (item.kind === 'boomerang') {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(time * 4) * 0.35);
      ctx.fillStyle = '#0c2119';
      ctx.fillRect(-8, -3, 16, 5);
      ctx.fillRect(-8, -8, 5, 10);
      ctx.fillStyle = '#38d39f';
      ctx.fillRect(-7, -2, 14, 3);
      ctx.fillRect(-7, -7, 3, 8);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-6, -1, 4, 2);
      ctx.restore();
    } else if (item.kind === 'bombBag') {
      ctx.fillStyle = '#1e1b2e';
      ctx.fillRect(x - 7, y - 6, 14, 13);
      ctx.fillStyle = '#3b82f6';
      ctx.fillRect(x - 6, y - 5, 12, 11);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(x - 3, y - 8, 6, 3);
      ctx.fillRect(x - 2, y - 1, 4, 4);
    } else if (item.kind === 'heart') {
      ctx.fillStyle = '#f53b57';
      ctx.fillRect(x - 4, y - 5, 3, 3);
      ctx.fillRect(x + 1, y - 5, 3, 3);
      ctx.fillRect(x - 4, y - 3, 8, 3);
      ctx.fillRect(x - 2, y, 4, 2);
    } else if (item.kind === 'heartContainer') {
      ctx.fillStyle = '#ffcf54';
      ctx.fillRect(x - 6, y - 8, 12, 9);
      ctx.fillStyle = '#ff385c';
      ctx.fillRect(x - 4, y - 6, 8, 5);
    } else if (item.kind === 'smallKey') {
      ctx.fillStyle = '#1f1608';
      ctx.fillRect(x - 5, y - 7, 10, 12);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(x - 4, y - 6, 8, 5);
      ctx.fillRect(x - 1, y - 1, 3, 6);
      ctx.fillRect(x + 2, y + 2, 3, 2);
      ctx.fillStyle = '#1f1608';
      ctx.fillRect(x - 2, y - 4, 4, 2);
    } else if (item.kind === 'bossKey') {
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(x, y - 2, 12 + Math.sin(time * 6) * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(x - 6, y - 9, 12, 8);
      ctx.fillRect(x - 2, y - 1, 4, 8);
      ctx.fillRect(x + 2, y + 3, 4, 3);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(x - 4, y - 7, 8, 4);
    } else if (item.kind === 'bomb') {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x - 4, y - 5, 8, 8);
      ctx.fillStyle = '#60a5fa';
      ctx.fillRect(x - 2, y - 4, 3, 3);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x, y - 7, 2, 2);
    } else if (item.kind === 'mushroom') {
      drawClassicItem(ctx, 'mushroom', item.x, item.y, time);
    } else if (item.kind === 'oneup') {
      drawClassicItem(ctx, 'oneup', item.x, item.y, time);
    } else if (item.kind === 'fireflower') {
      drawClassicItem(ctx, 'fireflower', item.x, item.y, time);
    } else if (item.kind === 'star') {
      drawClassicItem(ctx, 'star', item.x, item.y, time);
    } else if (item.kind === 'potion') {
      ctx.fillStyle = '#e64255';
      ctx.fillRect(x - 3, y - 4, 6, 7);
      ctx.fillStyle = '#d9d2c5';
      ctx.fillRect(x - 2, y - 6, 4, 2);
    } else {
      ctx.fillStyle = '#f5be4c';
      ctx.fillRect(x - 4, y - 6, 8, 8);
      ctx.fillStyle = '#fff';
      ctx.fillRect(x - 2, y - 4, 4, 4);
    }
  }

  private drawSlash(ctx: CanvasRenderingContext2D, sl: SlashEffect): void {
    const t = sl.life / sl.maxLife;
    ctx.save();
    ctx.translate(Math.round(sl.x), Math.round(sl.y));
    ctx.scale(sl.facing, 1);
    ctx.globalAlpha = Math.min(1, t * 1.4);
    ctx.strokeStyle = sl.color;
    ctx.lineWidth = (sl.kind === 'slash3' ? 9 : 6) * t + 1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (sl.kind === 'spin' || sl.kind === 'whirl') {
      ctx.arc(0, 0, sl.radius, 0, Math.PI * 1.85);
    } else if (sl.kind === 'downSlash') {
      ctx.arc(0, -6, sl.radius, 0.35, Math.PI - 0.35);
    } else {
      ctx.arc(0, 0, sl.radius, -1.2, 1.05);
    }
    ctx.stroke();
    ctx.restore();
  }

  private drawToadWallText(ctx: CanvasRenderingContext2D, npc: NpcEntity): void {
    const cx = Math.round(npc.x + 8);
    ctx.save();
    ctx.font = 'bold 8px "Press Start 2P", "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = '#fcfcfc';
    ctx.fillText('THANK YOU!', cx, Math.round(npc.y - 52));
    ctx.fillText('BUT OUR PRINCESS IS IN', cx, Math.round(npc.y - 34));
    ctx.fillText('ANOTHER CASTLE!', cx, Math.round(npc.y - 22));
    ctx.restore();
  }

  private drawProjectile(ctx: CanvasRenderingContext2D, p: Projectile, time: number): void {
    if (p.kind === 'bowserFlame') {
      const flameImg = getGoreAssets().bowsetteFlame;
      if (flameImg.ready) {
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.translate(Math.round(p.x), Math.round(p.y));
        const ang = Math.atan2(p.vy, p.vx);
        // True 16-bit PNG bbox is (16,18)-(26,40) (11x23 vertical tongue; bright core at bottom, tip at top).
        // Rotate along travel angle so core leads forward and flame tail trails behind!
        ctx.rotate(ang);
        const pulse = 1 + Math.sin(time * 24 + p.id) * 0.12;
        ctx.scale(pulse, pulse);
        ctx.rotate(-Math.PI / 2);
        ctx.drawImage(flameImg.img, 16, 18, 11, 23, -7, -14, 14, 28);
        ctx.restore();
        return;
      }
      drawClassicFireOrb(ctx, p.x, p.y, 6, time);
      ctx.fillStyle = '#fcbc3c';
      ctx.fillRect(Math.round(p.x - (p.vx > 0 ? 12 : -4)), Math.round(p.y - 3), 8, 6);
      return;
    }
    if (p.kind === 'arrow') {
      const arrowImg = getGoreAssets().ghostBowerProjectile;
      if (arrowImg.ready) {
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.translate(Math.round(p.x), Math.round(p.y));
        if (p.vx < 0) ctx.scale(-1, 1);
        // True 16-bit PNG bbox is (39,16)-(63,28) (25x13 arrow facing right)!
        ctx.drawImage(arrowImg.img, 39, 16, 25, 13, -14, -7, 28, 14);
        ctx.restore();
        return;
      }
    }
    if (p.kind === 'fireball') {
      drawClassicFireOrb(ctx, p.x, p.y, 4.2, time);
      return;
    }
    if (p.kind === 'pillar' || p.kind === 'beam') {
      const w = p.w ?? 26;
      const h = p.h ?? 180;
      if ((p.warningTime ?? 0) > 0) {
        ctx.save();
        ctx.globalAlpha = 0.25 + Math.sin(time * 28) * 0.2;
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x - w / 2), Math.round(p.y - h), w, h);
        ctx.globalAlpha = 0.85;
        ctx.fillRect(Math.round(p.x - w / 2 - 2), Math.round(p.y - 4), w + 4, 4);
        ctx.restore();
      } else {
        ctx.save();
        ctx.globalAlpha = Math.min(1, p.life / 0.15);
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x - w / 2), Math.round(p.y - h), w, h);
        ctx.fillStyle = '#fffbe8';
        ctx.fillRect(Math.round(p.x - w / 4), Math.round(p.y - h), Math.round(w / 2), h);
        ctx.restore();
      }
      return;
    }
    if (p.kind === 'rock') {
      ctx.fillStyle = '#475569';
      ctx.fillRect(Math.round(p.x - 4), Math.round(p.y - 4), 8, 8);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(Math.round(p.x - 2), Math.round(p.y - 3), 3, 2);
      return;
    }
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = p.glow;
    ctx.beginPath();
    ctx.arc(Math.round(p.x), Math.round(p.y), p.r + 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(Math.round(p.x), Math.round(p.y), p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(Math.round(p.x - 1), Math.round(p.y - 1), 2, 2);
    ctx.restore();
  }

  private drawParticle(ctx: CanvasRenderingContext2D, pt: Particle): void {
    const t = Math.max(0, pt.life / pt.maxLife);
    ctx.save();
    ctx.globalAlpha = t;
    if (pt.kind === 'ring') {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 2 * t + 0.5;
      ctx.beginPath();
      ctx.arc(Math.round(pt.x), Math.round(pt.y), pt.size * (1.8 - t * 1.1), 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = pt.color;
      const sz = Math.max(1, Math.round(pt.size * (0.4 + t * 0.7)));
      ctx.fillRect(Math.round(pt.x - sz / 2), Math.round(pt.y - sz / 2), sz, sz);
    }
    ctx.restore();
  }

  private drawFloatingText(
    ctx: CanvasRenderingContext2D,
    ft: FloatingText,
    ox: number,
    oy: number,
    renderScale: number
  ): void {
    const t = Math.max(0, ft.life / ft.maxLife);
    const sx = (ft.x + ox) * renderScale;
    const sy = (ft.y + oy) * renderScale;
    const fontSize = Math.max(12, Math.round(9 * ft.scale * renderScale));
    ctx.save();
    ctx.globalAlpha = Math.min(1, t * 1.6);
    ctx.font = `700 ${fontSize}px "Inter", "JetBrains Mono", "Noto Sans SC", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(2.5, renderScale * 1.05);
    ctx.strokeStyle = 'rgba(14, 10, 20, 0.92)';
    ctx.strokeText(ft.text, sx, sy);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, sx, sy);
    ctx.restore();
  }
}
