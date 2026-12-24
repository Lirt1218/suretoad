import { getEnemySprites } from './enemySprites';
import { getGoreAssets } from './gore';
import {
  drawClassicBlock,
  drawClassicFireOrb,
  drawClassicItem,
  drawClassicPiranha,
  drawClassicToad,
} from './marioPixelArt';
import { getPlayerSprites, LoadedSprite } from './playerSprites';
import {
  AxeTrigger,
  BiomeId,
  BombableWall,
  BoomerangEntity,
  BossEntity,
  CrystalToggle,
  EnemyEntity,
  FlagpoleConfig,
  GoalPoint,
  Hazard,
  MarioBlock,
  MarioPipe,
  NpcEntity,
  PlayerState,
  PressurePlate,
  PropItem,
  PushBlock,
  PuzzleGate,
  RoomDoor,
  SealShrine,
  ShortcutLever,
  WorldBomb,
} from './types';

function toMarioVariant(biome?: BiomeId): 'overworld' | 'underground' | 'castle' {
  if (biome === 'underground' || biome === 'temple_crypt') return 'underground';
  if (biome === 'castle' || biome === 'volcano') return 'castle';
  return 'overworld';
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function pickPlayerFrame(p: PlayerState): {
  body: LoadedSprite;
  sword: LoadedSprite | null;
  key: string;
} {
  const bank = getPlayerSprites();
  const prog = p.actionDuration > 0 ? Math.max(0, Math.min(0.999, 1 - p.actionTimer / p.actionDuration)) : 0;

  if (p.action === 'dash') {
    const idx = Math.floor(prog * 4) % 2;
    return { body: bank.forward[idx], sword: null, key: `fwd_${idx}` };
  }
  if (p.action === 'walk' || p.action === 'run' || p.action === 'castleWalk') {
    const fps = p.action === 'run' ? 12 : 8.5;
    const idx = Math.floor(p.animTime * fps) % 6;
    return { body: bank.run[idx], sword: bank.sword[idx], key: `run_${idx}` };
  }
  if (p.action === 'jump') return { body: bank.jump1, sword: bank.swordJump1, key: 'jump_1' };
  if (p.action === 'fall') return { body: bank.jump2, sword: bank.swordJump2, key: 'jump_2' };
  if (p.action === 'flagSlide') return { body: bank.forward[0], sword: null, key: 'flag_slide' };
  if (p.action === 'attack1') {
    const idx = Math.min(2, Math.floor(prog * 3));
    return { body: bank.run[idx], sword: bank.sword[idx], key: `atk1_${idx}` };
  }
  if (p.action === 'attack2') {
    const idx = 3 + Math.min(2, Math.floor(prog * 3));
    return { body: bank.run[idx], sword: bank.sword[idx], key: `atk2_${idx}` };
  }
  if (p.action === 'attack3') {
    if (prog < 0.25) return { body: bank.forward[1], sword: bank.sword[2], key: 'atk3_wind' };
    const idx = 3 + Math.min(2, Math.floor(((prog - 0.25) / 0.75) * 3));
    return { body: bank.run[idx], sword: bank.sword[idx], key: `atk3_${idx}` };
  }
  if (p.action === 'wallSlide') return { body: bank.forward[0], sword: null, key: 'wall_slide' };
  if (p.action === 'downSlash') return { body: bank.forward[1], sword: bank.sword[2], key: 'down_dive' };
  if (p.action === 'skillWave') {
    const idx = Math.min(2, Math.floor(prog * 3));
    return { body: bank.forward[1], sword: bank.sword[idx], key: `skw_${idx}` };
  }
  if (p.action === 'skillSlam' || p.action === 'skillSpin') {
    const idx = Math.floor(prog * 12) % 6;
    return { body: bank.run[idx], sword: bank.sword[idx], key: `sksp_${idx}` };
  }
  if (p.action === 'hurt') return { body: bank.run[4], sword: null, key: 'hurt' };

  return { body: bank.stand, sword: bank.swordStand, key: 'stand' };
}

export function drawPlayer(
  ctx: CanvasRenderingContext2D,
  p: PlayerState,
  _bladeColor: string,
  time: number,
  options?: { tint?: string; mono?: boolean; tag?: string; tagColor?: string; hideDeadBody?: boolean; hidden?: boolean }
): void {
  if (options?.hidden) return;
  const bank = getPlayerSprites();
  const flash = p.hurtFlash > 0;
  const powerScale = p.marioPower === 'super' || p.marioPower === 'fire' ? 1.15 : 1.0;
  const drawSize = Math.round(40 * powerScale);
  const halfSize = Math.round(drawSize / 2);

  // Invulnerability blink
  if (p.invulnTimer > 0 && p.action !== 'dash' && p.action !== 'dead' && p.starTimer <= 0 && Math.floor(time * 24) % 2 === 0 && !flash) {
    ctx.globalAlpha = 0.45;
  }

  // Afterimages
  for (const img of p.afterimages) {
    ctx.save();
    ctx.globalAlpha = img.alpha * 0.42;
    ctx.translate(Math.round(img.x), Math.round(img.y));
    ctx.scale(img.facing, 1);
    const baseSprite = img.action === 'dash' ? bank.forward[1] : bank.run[3];
    const sil = bank.getTinted(baseSprite, img.action === 'dash' ? 'af_fwd' : 'af_run', img.color);
    if (sil) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sil, -halfSize, -drawSize + 1, drawSize, drawSize);
    }
    ctx.restore();
  }

  const cx = Math.round(p.x + p.w / 2);
  const by = Math.round(p.y + p.h);

  // Ground shadow
  if (p.onGround && p.action !== 'dead') {
    ctx.save();
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = '#09070e';
    ctx.fillRect(cx - 10, by - 2, 20, 3);
    ctx.restore();
  }

  // Parry buff golden aura (Souls perfect dodge counter!)
  if (p.parryBuffTimer > 0 && p.action !== 'dead') {
    ctx.save();
    ctx.globalAlpha = 0.28 + Math.sin(time * 18) * 0.1;
    ctx.fillStyle = '#ffd966';
    ctx.beginPath();
    ctx.arc(cx, by - 16, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Starman rainbow invincible aura!
  if (p.starTimer > 0 && p.action !== 'dead') {
    const hues = ['#ff5555', '#ffda44', '#44ff88', '#44ccff', '#ff77ee'];
    const c = hues[Math.floor(time * 18) % hues.length];
    ctx.save();
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(cx, by - drawSize * 0.44, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (p.marioPower === 'fire' && p.action !== 'dead') {
    ctx.save();
    ctx.globalAlpha = 0.22 + Math.sin(time * 10) * 0.08;
    ctx.fillStyle = '#ff7b3a';
    ctx.beginPath();
    ctx.arc(cx, by - drawSize * 0.42, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(cx, by);
  ctx.scale(p.facing, 1);

  if (p.action === 'dead') {
    if (options?.hideDeadBody) {
      ctx.restore();
      ctx.globalAlpha = 1;
      return;
    }
    ctx.globalAlpha = 0.85;
    if (bank.stand.ready) {
      ctx.translate(-8, -4);
      ctx.rotate(-Math.PI / 2);
      ctx.drawImage(bank.stand.img, -halfSize, -drawSize + 1, drawSize, drawSize);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    return;
  }

  const { body, sword, key } = pickPlayerFrame(p);

  if (p.action === 'skillSpin') {
    const spinProg = p.actionDuration > 0 ? 1 - p.actionTimer / p.actionDuration : 0;
    const facingFlip = Math.cos(spinProg * Math.PI * 4) >= 0 ? 1 : -1;
    ctx.scale(facingFlip, 1);
  } else if (p.action === 'downSlash') {
    ctx.save();
    ctx.globalAlpha = 0.38;
    ctx.fillStyle = '#5ef2c8';
    ctx.beginPath();
    ctx.moveTo(-12, -32);
    ctx.lineTo(12, -32);
    ctx.lineTo(0, 6);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = '#ffe999';
    ctx.fillRect(-1.5, -34, 3, 28);
    ctx.restore();
    ctx.translate(0, -14);
    ctx.rotate(Math.PI * 0.42);
    ctx.translate(0, 14);
  } else if (p.action === 'wallSlide') {
    ctx.translate(0, -12);
    ctx.rotate(-0.16);
    ctx.translate(0, 12);
  }

  if (body.ready) {
    const starFlash = p.starTimer > 0 && Math.floor(time * 24) % 2 === 0;
    const tintColor = options?.tint;
    if (flash || starFlash) {
      const bodySrc = body.white ? body.white : body.img;
      ctx.drawImage(bodySrc, -halfSize, -drawSize + 1, drawSize, drawSize);
      if (sword && sword.ready) {
        ctx.drawImage(sword.white ? sword.white : sword.img, -halfSize, -drawSize + 1, drawSize, drawSize);
      }
    } else if (options?.mono) {
      // True per-frame monochrome black & white CPU duelist rendering!
      const monoBody = bank.getMonoMask(body, `b_${key}`);
      ctx.drawImage(monoBody ?? body.img, -halfSize, -drawSize + 1, drawSize, drawSize);
      if (sword && sword.ready) {
        const monoSw = bank.getMonoMask(sword, `s_${key}`);
        ctx.drawImage(monoSw ?? sword.img, -halfSize, -drawSize + 1, drawSize, drawSize);
      }
    } else {
      ctx.drawImage(body.img, -halfSize, -drawSize + 1, drawSize, drawSize);
      const lowHpPulse =
        p.hp > 0 &&
        p.hp / Math.max(1, p.maxHp) <= 0.3 &&
        Math.floor(time * 9) % 2 === 0;
      if (lowHpPulse) {
        const redBody = bank.getTinted(body, `p_lowhp_${key}`, '#ff2e3a');
        if (redBody) {
          ctx.save();
          ctx.globalAlpha = 0.6;
          ctx.drawImage(redBody, -halfSize, -drawSize + 1, drawSize, drawSize);
          ctx.restore();
        }
      }
      if (tintColor) {
        const tinted = bank.getTinted(body, `p_tint_${key}`, tintColor);
        if (tinted) {
          ctx.save();
          ctx.globalAlpha = 0.52;
          ctx.drawImage(tinted, -halfSize, -drawSize + 1, drawSize, drawSize);
          ctx.restore();
        }
      }
      if (sword && sword.ready) {
        ctx.drawImage(sword.img, -halfSize, -drawSize + 1, drawSize, drawSize);
        if (lowHpPulse) {
          const redSw = bank.getTinted(sword, `sw_lowhp_${key}`, '#ff2e3a');
          if (redSw) {
            ctx.save();
            ctx.globalAlpha = 0.45;
            ctx.drawImage(redSw, -halfSize, -drawSize + 1, drawSize, drawSize);
            ctx.restore();
          }
        }
        if (tintColor) {
          const swTint = bank.getTinted(sword, `sw_tint_${key}`, tintColor);
          if (swTint) {
            ctx.save();
            ctx.globalAlpha = 0.42;
            ctx.drawImage(swTint, -halfSize, -drawSize + 1, drawSize, drawSize);
            ctx.restore();
          }
        }
      }
    }
  } else {
    px(ctx, -6, -24, 12, 16, options?.tint ?? '#1f7a38');
    px(ctx, -5, -32, 10, 8, '#f0d5b4');
    px(ctx, -5, -8, 10, 8, '#6e4220');
  }

  ctx.restore();
  ctx.globalAlpha = 1;

  // BotW-style circular Stamina Wheel next to player!
  const stamRatio = Math.max(0, Math.min(1, p.stamina / Math.max(1, p.maxStamina)));
  const showWheel =
    p.hp > 0 &&
    (stamRatio < 0.995 || (p.staminaShowTimer ?? 0) > 0);
  if (showWheel) {
    const fadeAlpha =
      stamRatio < 0.995 ? 0.96 : Math.min(0.96, (p.staminaShowTimer ?? 0) / 0.35);
    const wx = cx + (p.facing === 1 ? -19 : 19);
    const wy = by - 25;
    const rad = 7.5;
    const exhausted = Boolean(p.staminaExhausted) || stamRatio < 0.22;
    const ringColor = exhausted
      ? Math.floor(time * 14) % 2 === 0
        ? '#ff4757'
        : '#ff8a80'
      : '#5ce67a';

    ctx.save();
    ctx.globalAlpha = fadeAlpha;
    // Soft dark backing disc
    ctx.fillStyle = 'rgba(10, 14, 18, 0.72)';
    ctx.beginPath();
    ctx.arc(wx, wy, rad + 2.5, 0, Math.PI * 2);
    ctx.fill();
    // Depleted track ring
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(wx, wy, rad, 0, Math.PI * 2);
    ctx.stroke();
    // Active radial stamina arc (starts at top -PI/2, drains clockwise)
    if (stamRatio > 0.01) {
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.arc(
        wx,
        wy,
        rad,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * stamRatio
      );
      ctx.stroke();
    }
    // Crisp inner rim (no center dot)
    ctx.fillStyle = 'rgba(14, 22, 20, 0.85)';
    ctx.beginPath();
    ctx.arc(wx, wy, rad - 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Overhead Versus tag (P1 / P2 / CPU) — drawn crisp at world position
  if (options?.tag) {
    const tagY = by - drawSize + 2;
    ctx.save();
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = 'rgba(0,0,0,0.68)';
    ctx.fillRect(cx - 10, tagY - 9, 20, 9);
    ctx.fillStyle = options.tagColor ?? '#fbbf24';
    ctx.fillText(options.tag, cx, tagY - 1);
    ctx.restore();
  }
}

function drawCustomEnemy(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number,
  biome?: BiomeId
): boolean {
  const cx = Math.round(e.x + e.w / 2);
  const by = Math.round(e.y + e.h);
  const flash = e.hitFlash > 0;
  const variant = toMarioVariant(biome);

  const gore = getGoreAssets();

  if (e.type === 'goomba') {
    const squished = Boolean(e.squishedTimer && e.squishedTimer > 0) || e.aiState === 'dead';
    const frameIdx = Math.floor(e.animTime * 6) % 2;
    const entry = squished ? gore.goombaDead : gore.goombaWalk[frameIdx];
    const invert = biome === 'underground' && !flash;
    if (entry.ready) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      const drawW = 16;
      const drawH = squished ? 10 : 16;
      let src: HTMLImageElement | HTMLCanvasElement = flash && entry.white ? entry.white : entry.img;
      if (invert) {
        const invKey = squished ? 'goomba_dead' : `goomba_walk_${frameIdx}`;
        const invCanvas = gore.getLuminanceInvertedCanvas(invKey, entry.img);
        if (invCanvas) src = invCanvas;
      }
      ctx.drawImage(src, Math.round(cx - drawW / 2), Math.round(by - drawH), drawW, drawH);
      ctx.restore();
      return true;
    }
    // Fallback before image loads
    px(ctx, cx - 8, by - 14, 16, 14, invert ? '#1c6c94' : '#8b4513');
    return true;
  }

  if (e.type === 'koopa' || e.type === 'red_koopa' || e.type === 'paratroopa') {
    // Keep 1-3 (treetop) Koopas in original green color!
    const isRed = (e.type === 'red_koopa' || e.type === 'paratroopa') && biome !== 'treetop';
    const isShell = e.shellState === 'shell' || e.shellState === 'slide';
    const winged = e.type === 'paratroopa' && Boolean(e.winged);
    const frameIdx = Math.floor(e.animTime * 6) % 2;
    const entry = isShell ? gore.koopaDead : gore.koopaWalk[frameIdx];
    if (entry.ready) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(cx, by);
      // koopa_1/2 face RIGHT by default
      ctx.scale(e.facing, 1);
      const drawW = 16;
      const drawH = isShell ? 14 : 18;
      const src = flash && entry.white ? entry.white : entry.img;
      if (isRed && !flash) {
        ctx.filter = 'hue-rotate(-72deg) saturate(1.35)';
      }
      ctx.drawImage(src, -Math.round(drawW / 2), -drawH + 1, drawW, drawH);
      ctx.filter = 'none';
      if (winged) {
        const flap = Math.sin(time * 12) * 3;
        px(ctx, -9, -14 + flap, 6, 4, '#ffffff');
        px(ctx, -8, -13 + flap, 4, 2, '#f8fafc');
      }
      ctx.restore();
      return true;
    }
    px(ctx, cx - 8, by - 16, 16, 16, isRed ? '#dc2626' : '#16a34a');
    return true;
  }

  if (e.type === 'archer') {
    if (gore.ghostBowerBase.ready) {
      const drawSize = 46;
      const half = Math.round(drawSize / 2);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(cx, by);
      // Ghost_bower faces RIGHT by default
      ctx.scale(e.facing, 1);
      const baseSrc = flash && gore.ghostBowerBase.white ? gore.ghostBowerBase.white : gore.ghostBowerBase.img;
      ctx.drawImage(baseSrc, -half, -drawSize + 3, drawSize, drawSize);
      // Charge-up overlays: Ghost_bower_1 -> Ghost_bower_2 -> Ghost_bower_3 (+ projectile attached at end!)
      if (e.aiState === 'telegraph') {
        const prog = Math.max(0, Math.min(1, e.chargeProgress ?? 0));
        if (prog < 0.34 && gore.ghostBowerCharge[0].ready) {
          ctx.drawImage(gore.ghostBowerCharge[0].img, -half, -drawSize + 3, drawSize, drawSize);
        } else if (prog < 0.67 && gore.ghostBowerCharge[1].ready) {
          ctx.drawImage(gore.ghostBowerCharge[1].img, -half, -drawSize + 3, drawSize, drawSize);
        } else {
          if (gore.ghostBowerCharge[2].ready) {
            ctx.drawImage(gore.ghostBowerCharge[2].img, -half, -drawSize + 3, drawSize, drawSize);
          }
          if (prog >= 0.78 && gore.ghostBowerProjectile.ready) {
            ctx.drawImage(gore.ghostBowerProjectile.img, -half, -drawSize + 3, drawSize, drawSize);
          }
        }
      }
      ctx.restore();
      return true;
    }
    return false;
  }

  if (e.type === 'piranha') {
    drawClassicPiranha(ctx, e.x, e.y, time, variant === 'underground' ? 'underground' : 'overworld');
    return true;
  }

  if (e.type === 'dummy') {
    ctx.save();
    ctx.translate(cx, by);
    const sway = flash ? (e.facing === 1 ? -0.22 : 0.22) : Math.sin(time * 1.8) * 0.025;
    ctx.rotate(sway);
    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.fillRect(-10, -2, 20, 3);
    // Wooden stake post & crossbar
    px(ctx, -2, -32, 4, 32, '#4a2e16');
    px(ctx, -1, -31, 2, 30, '#7c4d25');
    px(ctx, -13, -22, 26, 4, '#59361a');
    px(ctx, -12, -21, 24, 2, '#8a5a32');
    // Burlap torso tunic
    px(ctx, -7, -23, 14, 15, flash ? '#ffffff' : '#c99b5b');
    px(ctx, -6, -22, 12, 13, flash ? '#ffffff' : '#dfba7c');
    // Belt & straw tufts
    px(ctx, -7, -12, 14, 2, '#6b3f1e');
    px(ctx, -14, -21, 3, 4, '#e9c46a');
    px(ctx, 11, -21, 3, 4, '#e9c46a');
    px(ctx, -6, -9, 12, 3, '#e9c46a');
    // Burlap sack head with stitched X eyes
    px(ctx, -6, -34, 12, 11, flash ? '#ffffff' : '#c99b5b');
    px(ctx, -5, -33, 10, 9, flash ? '#ffffff' : '#dfba7c');
    if (!flash) {
      px(ctx, -3, -30, 2, 2, '#2d1c10');
      px(ctx, 1, -30, 2, 2, '#2d1c10');
      px(ctx, -3, -26, 6, 1, '#2d1c10');
    }
    // Straw hat
    px(ctx, -9, -35, 18, 2, '#b07b2e');
    px(ctx, -6, -39, 12, 4, '#d9a441');
    px(ctx, -6, -36, 12, 1, '#a83c32');
    ctx.restore();
    // Show Smash knockback % right above dummy!
    if ((e.knockbackPct ?? 0) > 0) {
      ctx.save();
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fef08a';
      ctx.fillText(`${Math.round(e.knockbackPct ?? 0)}%`, cx, by - 42);
      ctx.restore();
    }
    return true;
  }

  if (e.type === 'octorok') {
    const hop = e.hidden ? 6 : Math.abs(Math.sin(time * 4 + e.baseY)) * -1.5;
    ctx.save();
    ctx.translate(cx, by + hop);
    ctx.scale(e.facing, 1);
    if (e.hidden) {
      // Hiding dome peeking from sand
      px(ctx, -7, -6, 14, 6, '#3d1515');
      px(ctx, -6, -5, 12, 4, '#c43e3e');
      px(ctx, -2, -4, 2, 2, '#fff');
      px(ctx, 2, -4, 2, 2, '#fff');
      ctx.restore();
      return true;
    }
    // Red bulbous Octorok body + snout
    px(ctx, -9, -18, 17, 13, '#330e0e');
    px(ctx, -8, -17, 15, 11, flash ? '#fff' : '#d63e3e');
    px(ctx, -6, -15, 9, 5, flash ? '#fff' : '#f07167');
    // Snout
    px(ctx, 7, -14, 5, 5, flash ? '#fff' : '#a82828');
    px(ctx, 11, -13, 2, 3, '#1f0b0b');
    // Eyes
    px(ctx, -1, -14, 3, 4, '#1a0b0b');
    px(ctx, 0, -13, 2, 2, '#fff');
    px(ctx, 4, -14, 3, 4, '#1a0b0b');
    px(ctx, 5, -13, 2, 2, '#fff');
    // Wiggling tentacles
    const w = Math.floor(time * 8) % 2;
    px(ctx, -8, -5 + w, 4, 5, '#b83030');
    px(ctx, -2, -5 - w, 4, 5, '#b83030');
    px(ctx, 4, -5 + w, 4, 5, '#b83030');
    ctx.restore();
    return true;
  }

  if (e.type === 'slime' || e.type === 'mini_slime') {
    const isMini = e.type === 'mini_slime';
    const drawSize = isMini ? 22 : 34;
    // Animate slime_1..5 across jump phase + expressive squash & stretch!
    let frameIdx = 0;
    let sx = 1;
    let sy = 1;
    if (!e.onGround) {
      if (e.vy < -110) {
        frameIdx = 1;
        sx = 0.78;
        sy = 1.28;
      } else if (e.vy < -25) {
        frameIdx = 2;
        sx = 0.88;
        sy = 1.15;
      } else if (e.vy < 45) {
        frameIdx = 3;
        sx = 1.12;
        sy = 0.88;
      } else {
        frameIdx = 4;
        sx = 0.84;
        sy = 1.2;
      }
    } else {
      const breath = Math.sin(e.animTime * 6.5);
      frameIdx = Math.floor(e.animTime * 5) % 5;
      sx = 1 + breath * 0.1;
      sy = 1 - breath * 0.1;
      // Prep crouch right before next hop
      if (e.stateTimer > 0 && e.stateTimer < 0.25) {
        sx = 1.24;
        sy = 0.74;
      }
    }
    const entry = gore.slime[frameIdx];
    if (entry && entry.ready) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(cx, by);
      ctx.scale(e.facing * sx, sy);
      const src = flash && entry.white ? entry.white : entry.img;
      ctx.drawImage(src, -Math.round(drawSize / 2), -drawSize + 2, drawSize, drawSize);
      ctx.restore();
      return true;
    }
    return false;
  }

  if (e.type === 'wizzrobe') {
    const bob = Math.sin(time * 5 + e.baseY) * 3;
    const charging = e.aiState === 'telegraph';
    ctx.save();
    ctx.translate(cx, by + bob);
    ctx.scale(e.facing, 1);
    if (charging) {
      ctx.save();
      ctx.globalAlpha = 0.35 + Math.sin(time * 24) * 0.2;
      ctx.fillStyle = '#c084fc';
      ctx.beginPath();
      ctx.arc(8, -16, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Robe & pointed wizard hood
    px(ctx, -8, -22, 16, 20, '#1e1033');
    px(ctx, -7, -21, 14, 18, flash ? '#fff' : '#5b2e91');
    px(ctx, -5, -28, 10, 8, flash ? '#fff' : '#4a2378');
    px(ctx, -3, -32, 6, 4, '#36185c');
    // Glowing arcane eyes under hood
    px(ctx, 0, -21, 3, 2, '#ffd966');
    px(ctx, 4, -21, 2, 2, '#ffd966');
    // Gold trim & staff
    px(ctx, -7, -5, 14, 2, '#e8b954');
    px(ctx, 8, -24, 2, 22, '#c89d4e');
    px(ctx, 6, -26, 6, 5, charging ? '#fff' : '#d8b4fe');
    ctx.restore();
    return true;
  }

  return false;
}

export function drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyEntity, time: number, biome?: BiomeId): void {
  const isClassic = e.type === 'goomba' || e.type === 'koopa' || e.type === 'red_koopa' || e.type === 'paratroopa' || e.type === 'piranha';
  if (e.aiState === 'dead') {
    ctx.save();
    ctx.globalAlpha = Math.max(0, e.deadTimer / 0.4);
    const drawn = drawCustomEnemy(ctx, e, time, biome);
    if (!drawn) {
      const sprites = getEnemySprites();
      const entry = sprites.enemies[e.type];
      if (entry && entry.ready) {
        const h = e.type === 'frost_golem' ? 46 : e.type === 'sentinel' || e.type === 'archer' ? 40 : 28;
        const w = h * ((entry.img.naturalWidth || 100) / Math.max(1, entry.img.naturalHeight || 100));
        ctx.drawImage(entry.img, e.x + e.w / 2 - w / 2, e.y + e.h - h, w, h);
      }
    }
    ctx.restore();
    return;
  }

  // Try custom pixel-art enemy first (Dungeon & 1:1 Mario enemies)
  if (drawCustomEnemy(ctx, e, time, biome)) {
    if (e.stunTimer && e.stunTimer > 0) {
      const sx = Math.sin(time * 12) * 7;
      px(ctx, e.x + e.w / 2 + sx - 1.5, e.y - 6, 3, 3, '#ffe073');
      px(ctx, e.x + e.w / 2 - sx - 1, e.y - 4, 2, 2, '#80f5ff');
    }
    if (e.hp < e.maxHp && !isClassic) {
      const bw = 24;
      const bx = Math.round(e.x + e.w / 2 - bw / 2);
      px(ctx, bx - 1, e.y - 8, bw + 2, 4, '#100c18');
      px(ctx, bx, e.y - 7, bw, 2, '#3a222a');
      px(ctx, bx, e.y - 7, Math.max(1, (e.hp / e.maxHp) * bw), 2, '#e35548');
    }
    return;
  }

  const sprites = getEnemySprites();
  const entry = sprites.enemies[e.type];
  if (!entry) return;

  const flash = e.hitFlash > 0;
  const isTelegraph = e.aiState === 'telegraph';
  const telFlash = isTelegraph && Math.floor(time * 20) % 2 === 0;
  const cx = e.x + e.w / 2;
  const by = e.y + e.h;

  const targetH =
    e.type === 'frost_golem'
      ? 46
      : e.type === 'sentinel' || e.type === 'archer'
      ? 40
      : e.type === 'charger' || e.type === 'magma_imp'
      ? 30
      : 24;
  const isFlying = e.type === 'wisp' || e.type === 'magma_imp';
  const natW = entry.img.naturalWidth || 100;
  const natH = entry.img.naturalHeight || 100;
  const drawH = targetH;
  const drawW = targetH * (natW / Math.max(1, natH));

  if (!isFlying) {
    ctx.save();
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = '#08060e';
    ctx.fillRect(Math.round(cx - drawW * 0.32), Math.round(by - 2), Math.round(drawW * 0.64), 3);
    ctx.restore();
  }

  ctx.save();
  const bob = isFlying
    ? Math.sin(time * (e.type === 'magma_imp' ? 8.5 : 7) + e.baseY) * 2.4
    : e.aiState === 'patrol' || e.aiState === 'chase'
    ? Math.abs(Math.sin(e.animTime * (e.type === 'charger' ? 10 : e.type === 'frost_golem' ? 5.5 : 8))) * -2
    : Math.sin(time * 3.5 + e.baseY) * -0.6;
  const shakeX = isTelegraph ? Math.sin(time * 48) * 1.1 : e.aiState === 'stunned' ? Math.sin(time * 52) * 1.6 : 0;
  const tilt =
    e.aiState === 'attack'
      ? e.facing * 0.14
      : e.aiState === 'stunned'
      ? -e.facing * 0.16 + Math.sin(time * 24) * 0.06
      : isTelegraph && (e.type === 'charger' || e.type === 'frost_golem')
      ? -e.facing * 0.07
      : 0;
  const flipX = e.facing === entry.naturalFacing ? 1 : -1;

  ctx.translate(cx + shakeX, by + bob);
  ctx.rotate(tilt);
  ctx.scale(flipX, 1);

  if (entry.ready) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const src = flash && entry.white ? entry.white : entry.img;
    ctx.drawImage(src, -drawW / 2, -drawH + 1, drawW, drawH);
  } else {
    px(ctx, -7, -24, 14, 24, '#4c465e');
  }
  ctx.restore();

  if (e.type === 'archer' && isTelegraph) {
    ctx.save();
    ctx.globalAlpha = telFlash ? 0.85 : 0.45;
    ctx.fillStyle = '#6af7ce';
    const ax = cx + e.facing * 14;
    ctx.fillRect(Math.round(e.facing === 1 ? ax : ax - 36), Math.round(e.y + 11), 36, 1.5);
    ctx.restore();
  }

  if (e.aiState === 'stunned' && (e.type === 'charger' || (e.stunTimer && e.stunTimer > 0))) {
    const sx = Math.sin(time * 10) * 8;
    px(ctx, cx + sx - 1.5, by - drawH - 6, 3, 3, '#ffe073');
    px(ctx, cx - sx - 1, by - drawH - 4, 2, 2, '#91f0ff');
  }

  if (e.type === 'sentinel' && e.shielding) {
    const shx = Math.round(cx + e.facing * 12);
    const shy = Math.round(by - drawH * 0.56);
    const shSprite = getGoreAssets().propShield;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (shSprite.ready && shSprite.canvas) {
      ctx.drawImage(shSprite.canvas, shx - 9, shy - 11, 18, 22);
    } else {
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = '#182438';
      ctx.fillRect(shx - 2, shy - 8, 5, 16);
      ctx.fillStyle = '#7ec8ff';
      ctx.fillRect(shx - 1, shy - 7, 3, 14);
    }
    ctx.restore();
  }

  if (e.hp < e.maxHp) {
    const bw = Math.max(22, Math.round(drawW * 0.72));
    const bx = Math.round(cx - bw / 2);
    const barY = Math.round(by - drawH - 7);
    px(ctx, bx - 1, barY - 1, bw + 2, 4, '#100c18');
    px(ctx, bx, barY, bw, 2, '#3a222a');
    px(ctx, bx, barY, Math.max(1, (e.hp / e.maxHp) * bw), 2, '#e35548');
  }

  if (isTelegraph) {
    const ex = Math.round(cx - 1);
    const ey = Math.round(by - drawH - 16);
    px(ctx, ex - 1, ey - 1, 4, 8, '#1a0c10');
    px(ctx, ex, ey, 2, 4, '#ffcf54');
    px(ctx, ex, ey + 5, 2, 1, '#ff594d');
  }
}

export function drawBoss(ctx: CanvasRenderingContext2D, b: BossEntity, time: number): void {
  if (b.dead && !b.fallingIntoLava) return;
  const cx = b.x + b.w / 2;
  const by = b.y + b.h;
  const flash = b.hitFlash > 0;

  // Bowsette replaces Bowser (World 1-4!) — sprite faces LEFT by default!
  if (b.id === 'bowser') {
    const gore = getGoreAssets();
    ctx.save();
    const enraged = b.phase >= 2;
    const breathing = b.pattern === 'bowserFire';
    const bob = b.onGround && !breathing ? Math.abs(Math.sin(b.animTime * 6.5)) * -2 : 0;
    const drawSize = enraged ? 68 : 62;
    const half = Math.round(drawSize / 2);

    if (!b.dead && b.onGround) {
      ctx.save();
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = '#090406';
      ctx.beginPath();
      ctx.ellipse(cx, by - 1, 22, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (enraged && !b.dead) {
      ctx.save();
      ctx.globalAlpha = 0.25 + Math.sin(time * 12) * 0.1;
      ctx.fillStyle = '#ff4d1a';
      ctx.beginPath();
      ctx.arc(cx, by - drawSize * 0.45, drawSize * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.translate(Math.round(cx), Math.round(by + bob));
    // bowsette.png faces LEFT (-1) by default!
    ctx.scale(b.facing === -1 ? 1 : -1, 1);
    if (gore.bowsette.ready) {
      ctx.imageSmoothingEnabled = false;
      const src = flash && gore.bowsette.white ? gore.bowsette.white : gore.bowsette.img;
      ctx.drawImage(src, -half, -drawSize + 3, drawSize, drawSize);
    } else {
      px(ctx, -18, -48, 36, 48, flash ? '#fff' : '#f59e0b');
    }
    ctx.restore();
    return;
  }

  // Custom Puzzle-Boss: 辉瞳巨像·阿摩斯 (Eyegolem!)
  if (b.id === 'eyegolem') {
    ctx.save();
    const hover = Math.sin(time * 3) * 2.5;
    const shakeX = b.pattern === 'stunnedOpen' ? Math.sin(time * 40) * 1.4 : 0;
    ctx.translate(Math.round(cx + shakeX), Math.round(by + hover));

    // Heavy stone armor torso
    px(ctx, -30, -68, 60, 62, '#181a18');
    px(ctx, -28, -66, 56, 58, flash ? '#fff' : '#4a574d');
    px(ctx, -24, -62, 48, 50, flash ? '#fff' : '#637568');
    // Mossy top crest & shoulder pillars
    px(ctx, -34, -74, 68, 10, '#2e593d');
    px(ctx, -30, -76, 60, 5, '#59a66f');
    px(ctx, -38, -56, 12, 34, flash ? '#fff' : '#3d4740');
    px(ctx, 26, -56, 12, 34, flash ? '#fff' : '#3d4740');
    // Gold rune trim
    px(ctx, -26, -12, 52, 4, '#d9aa4e');

    // THE GLOWING EYE WEAKPOINT!
    const open = Boolean(b.eyeExposed) || b.pattern === 'stunnedOpen' || b.pattern === 'eyeCharge';
    if (open) {
      ctx.save();
      ctx.globalAlpha = 0.35 + Math.sin(time * 12) * 0.12;
      ctx.fillStyle = b.pattern === 'stunnedOpen' ? '#ffe066' : '#ff4d6d';
      ctx.beginPath();
      ctx.arc(0, -38, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      px(ctx, -14, -48, 28, 20, '#1f0b12');
      px(ctx, -12, -46, 24, 16, '#fff0f3');
      px(ctx, -6, -44, 12, 12, b.pattern === 'stunnedOpen' ? '#f59e0b' : '#e62e4d');
      px(ctx, -3, -41, 6, 6, '#1a060b');
      px(ctx, -2, -42, 3, 2, '#fff');
    } else {
      // Closed armored stone eyelid (immune/resists normal sword hits!)
      px(ctx, -16, -44, 32, 12, '#222a26');
      px(ctx, -14, -42, 28, 8, '#39453f');
      px(ctx, -12, -39, 24, 2, '#ff758f');
    }
    ctx.restore();
    return;
  }

  // Sprite-backed bosses (including Sovereign 5-Ember boss!)
  const sprites = getEnemySprites();
  const entry = sprites.bosses[b.id];
  if (!entry) return;

  const enraged = b.phase >= 2;
  const targetH = b.id === 'sovereign' ? 98 : b.id === 'ignis' ? 96 : 84;
  const natW = entry.img.naturalWidth || 100;
  const natH = entry.img.naturalHeight || 100;
  const drawH = targetH;
  const drawW = targetH * (natW / Math.max(1, natH));

  if (!b.dead) {
    ctx.save();
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = '#07050c';
    ctx.beginPath();
    ctx.ellipse(cx, by - 1, drawW * 0.34, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();

  if (!b.dead) {
    const auraColor =
      b.phase >= 3 ? '#ff3a28' : enraged ? '#5ee4ff' : '#4cf2b8';
    ctx.save();
    ctx.globalAlpha = 0.18 + Math.sin(time * 6) * 0.06;
    ctx.fillStyle = auraColor;
    ctx.beginPath();
    ctx.arc(cx, by - drawH * 0.48, drawH * 0.56, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const floatY = Math.sin(time * 4) * 3;
  const telegraphShake =
    (b.pattern === 'cleave' || b.pattern === 'dashStrike' || b.pattern === 'pillars' || b.pattern === 'skyBeam') &&
    b.patternStep === 0
      ? Math.sin(time * 42) * 1.6
      : 0;
  const flipX = b.facing === entry.naturalFacing ? 1 : -1;

  ctx.translate(cx + telegraphShake, by + floatY);
  ctx.scale(flipX, 1);
  if (entry.ready) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const src = flash && entry.white ? entry.white : entry.img;
    ctx.drawImage(src, -drawW / 2, -drawH + 2, drawW, drawH);
  }

  // Orbiting 5-biome embers around Sovereign!
  if (b.id === 'sovereign' && !b.dead) {
    const colors = ['#4cf2b8', '#38d9ff', '#ffdf66', '#99ccff', '#ff5e2b'];
    for (let k = 0; k < 5; k++) {
      const a = time * (b.phase >= 3 ? 4.2 : 2.6) + k * ((Math.PI * 2) / 5);
      const ox = Math.cos(a) * 42;
      const oy = -drawH * 0.5 + Math.sin(a) * 16;
      ctx.fillStyle = colors[k];
      ctx.fillRect(Math.round(ox - 3), Math.round(oy - 3), 6, 6);
      ctx.fillStyle = '#fff';
      ctx.fillRect(Math.round(ox - 1), Math.round(oy - 1), 2, 2);
    }
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

export function drawProp(ctx: CanvasRenderingContext2D, prop: PropItem, time: number): void {
  if (prop.broken) return;
  const flash = prop.hitFlash > 0;
  const x = Math.round(prop.x);
  const y = Math.round(prop.y);
  const w = Math.round(prop.w);
  const h = Math.round(prop.h);
  const gore = getGoreAssets();

  if (prop.type === 'crate') {
    if (gore.propCrate.ready && gore.propCrate.canvas) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(flash && gore.propCrate.white ? gore.propCrate.white : gore.propCrate.canvas, x, y, w, h);
      ctx.restore();
      return;
    }
    px(ctx, x, y, w, h, flash ? '#fff' : '#1a120d');
    px(ctx, x + 1, y + 1, w - 2, h - 2, flash ? '#fff' : '#855834');
    px(ctx, x + 2, y + 2, w - 4, 3, flash ? '#fff' : '#a87447');
    px(ctx, x + 1, y + Math.floor(h / 2) - 1, w - 2, 2, flash ? '#fff' : '#57361e');
  } else if (prop.type === 'urn') {
    px(ctx, x + 3, y, w - 6, 3, flash ? '#fff' : '#b86c48');
    px(ctx, x + 4, y + 3, w - 8, 2, flash ? '#fff' : '#7a3f28');
    px(ctx, x + 1, y + 5, w - 2, h - 7, flash ? '#fff' : '#9c5438');
    px(ctx, x + 2, y + 6, 3, h - 10, flash ? '#fff' : '#d48d63');
    px(ctx, x + 1, y + 9, w - 2, 2, flash ? '#fff' : '#e6c28a');
  } else if (prop.type === 'chest') {
    if (gore.propChest.ready && gore.propChest.canvas) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        flash && gore.propChest.white ? gore.propChest.white : gore.propChest.canvas,
        x - 2,
        y - 4,
        w + 4,
        h + 4
      );
      if (Math.sin(time * 5 + prop.id) > 0.65) {
        px(ctx, x + w - 4, y - 5, 2, 2, '#fff5bd');
      }
      ctx.restore();
      return;
    }
    px(ctx, x, y + 2, w, h - 2, flash ? '#fff' : '#181014');
    px(ctx, x + 1, y + 3, w - 2, h - 4, flash ? '#fff' : '#6e3f28');
    px(ctx, x + 1, y + 8, w - 2, 2, '#e6b34c');
    px(ctx, x + Math.floor(w / 2) - 2, y + 7, 4, 4, '#ffd978');
  } else if (prop.type === 'brazier') {
    // Soft warm animated torch halo
    ctx.save();
    ctx.globalAlpha = 0.22 + Math.sin(time * 11 + prop.id) * 0.06;
    ctx.fillStyle = '#ff9933';
    ctx.beginPath();
    ctx.arc(x + w / 2, y + 4, 18 + Math.sin(time * 14 + prop.id) * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (gore.propBrazier.ready && gore.propBrazier.canvas) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      const flicker = Math.sin(time * 16 + prop.id) * 0.04;
      ctx.translate(x + Math.round(w / 2), y + h);
      ctx.scale(1 + flicker * 0.5, 1 + flicker);
      ctx.drawImage(
        flash && gore.propBrazier.white ? gore.propBrazier.white : gore.propBrazier.canvas,
        -13,
        -28,
        26,
        28
      );
      ctx.restore();
      return;
    }
    px(ctx, x + 2, y + 8, w - 4, h - 8, '#1a151c');
    px(ctx, x + 4, y + 10, w - 8, h - 10, '#4f464e');
    px(ctx, x, y + 5, w, 5, '#6b5c58');
    const f = Math.sin(time * 12 + prop.id) * 2;
    px(ctx, x + 3, y - 1 + f * 0.4, w - 6, 6, '#f58231');
    px(ctx, x + 5, y + 1 + f * 0.5, w - 10, 4, '#ffda66');
  }
}

export function drawCheckpoint(ctx: CanvasRenderingContext2D, x: number, y: number, active: boolean, time: number): void {
  const bx = Math.round(x);
  const by = Math.round(y);
  // Coiled Souls-like Bonfire!
  px(ctx, bx - 12, by - 5, 24, 5, '#2b2421');
  px(ctx, bx - 8, by - 8, 16, 4, '#4f4540');
  // Coiled sword planted diagonally
  px(ctx, bx - 2, by - 26, 3, 20, active ? '#ffe28a' : '#858b99');
  px(ctx, bx - 6, by - 20, 11, 2, active ? '#f0a646' : '#585c6b');
  if (active) {
    const f = Math.sin(time * 10) * 2;
    ctx.save();
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = '#ff9c3b';
    ctx.beginPath();
    ctx.arc(bx, by - 14, 24 + f * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    px(ctx, bx - 5, by - 18 + f * 0.5, 10, 10, '#f06c24');
    px(ctx, bx - 3, by - 16 + f * 0.7, 6, 7, '#ffda66');
  }
}

export function drawSealShrine(ctx: CanvasRenderingContext2D, seal: SealShrine, time: number): void {
  const bx = Math.round(seal.x);
  const by = Math.round(seal.y);
  px(ctx, bx - 10, by - 6, 20, 6, '#3b4052');
  ctx.save();
  ctx.translate(bx, by - 22 + Math.sin(time * 4) * 2);
  ctx.rotate(Math.PI / 4);
  px(ctx, -5, -5, 10, 10, seal.lit ? '#2ed18b' : '#4a5a75');
  ctx.restore();
}

export function drawHazard(ctx: CanvasRenderingContext2D, h: Hazard, time = 0): void {
  const x = Math.round(h.x);
  const y = Math.round(h.y);
  const w = Math.round(h.w);
  const bot = Math.round(h.y + h.h);

  if (h.kind === 'lava') {
    // Glowing bubbling molten lava pool
    px(ctx, x, y + 3, w, h.h - 3, '#b81d00');
    px(ctx, x, y + 7, w, Math.max(2, h.h - 7), '#8c1200');
    for (let i = 0; i < w; i += 8) {
      const wave = Math.round(Math.sin(time * 5 + i * 0.25) * 1.5);
      px(ctx, x + i, y + wave, 8, 4, '#f83800');
      px(ctx, x + i + 1, y + wave, 5, 2, '#fcbc3c');
      if ((i / 8) % 3 === Math.floor(time * 4) % 3) {
        px(ctx, x + i + 3, y + wave - 2, 2, 2, '#fff5a0');
      }
    }
    return;
  }

  if (h.kind === 'firebar') {
    const cx = x + w / 2;
    const cy = y + h.h / 2;
    const count = h.orbs ?? 6;
    const angle = h.angle ?? 0;
    const step = (h.radius ?? 46) / Math.max(1, count - 1);
    // Anchor iron block
    px(ctx, cx - 5, cy - 5, 10, 10, '#2a2420');
    px(ctx, cx - 4, cy - 4, 8, 8, '#6e655e');
    for (let i = 0; i < count; i++) {
      const dist = i * step;
      const fx = cx + Math.cos(angle) * dist;
      const fy = cy + Math.sin(angle) * dist;
      drawClassicFireOrb(ctx, fx, fy, 4.2, time + i * 0.1);
    }
    return;
  }

  px(ctx, x, bot - 3, w, 3, '#17141f');
  const count = Math.max(1, Math.floor(w / 6));
  const step = w / count;
  for (let i = 0; i < count; i++) {
    const sx = Math.round(x + i * step + step / 2);
    ctx.fillStyle = '#9aa3b2';
    ctx.beginPath();
    ctx.moveTo(sx - 2.5, bot - 2);
    ctx.lineTo(sx, y);
    ctx.lineTo(sx + 2.5, bot - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e05a65';
    ctx.fillRect(sx, y, 1, 2);
  }
}

// =========================================================================
// NEW PUZZLE DUNGEON & MARIO 1-1 SPRITES
// =========================================================================

export function drawRoomDoor(ctx: CanvasRenderingContext2D, d: RoomDoor, time: number, visible = true): void {
  if (!visible) return;
  const x = Math.round(d.x);
  const y = Math.round(d.y);
  const w = Math.round(d.w);
  const h = Math.round(d.h);
  const isBoss = d.style === 'bossDoor';
  const frameCol = isBoss ? '#e0a938' : d.style === 'secret' ? '#4df0c2' : '#7c6d56';

  // Stone archway
  px(ctx, x - 3, y - 4, w + 6, h + 4, '#1b1815');
  px(ctx, x - 2, y - 3, w + 4, h + 3, frameCol);
  px(ctx, x + 1, y + 2, w - 2, h - 2, d.locked ? '#3d2820' : '#0b0e14');

  if (d.locked) {
    // Glowing golden keyhole
    px(ctx, x + w / 2 - 4, y + h / 2 - 5, 8, 10, isBoss ? '#ffd166' : '#cbd5e1');
    px(ctx, x + w / 2 - 2, y + h / 2 - 2, 4, 5, '#1a120a');
  } else {
    // Mysterious depth portal shimmer
    ctx.save();
    ctx.globalAlpha = 0.28 + Math.sin(time * 4) * 0.12;
    ctx.fillStyle = d.style === 'secret' ? '#3ef0b8' : d.style === 'crypt' ? '#60a5fa' : '#ffd166';
    ctx.fillRect(x + 2, y + 4, w - 4, h - 4);
    ctx.restore();
  }
}

export function drawBombableWall(ctx: CanvasRenderingContext2D, bw: BombableWall, time: number): void {
  if (bw.broken) return;
  const x = Math.round(bw.x);
  const y = Math.round(bw.y);
  const w = Math.round(bw.w);
  const h = Math.round(bw.h);
  px(ctx, x, y, w, h, '#26211c');
  px(ctx, x + 2, y + 2, w - 4, h - 4, '#6b6052');
  // Prominent glowing fracture cracks hinting Bomb!
  ctx.strokeStyle = Math.sin(time * 5) > 0 ? '#ffd166' : '#1f1712';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.5, y + 4);
  ctx.lineTo(x + w * 0.35, y + h * 0.35);
  ctx.lineTo(x + w * 0.62, y + h * 0.58);
  ctx.lineTo(x + w * 0.42, y + h - 4);
  ctx.moveTo(x + w * 0.35, y + h * 0.35);
  ctx.lineTo(x + 8, y + h * 0.52);
  ctx.stroke();
}

export function drawPushBlock(ctx: CanvasRenderingContext2D, pb: PushBlock): void {
  const x = Math.round(pb.x);
  const y = Math.round(pb.y);
  px(ctx, x, y, pb.w, pb.h, '#141a18');
  px(ctx, x + 1, y + 1, pb.w - 2, pb.h - 2, '#5c7c70');
  px(ctx, x + 3, y + 3, pb.w - 6, pb.h - 6, '#3b544b');
  px(ctx, x + pb.w / 2 - 4, y + pb.h / 2 - 4, 8, 8, '#8be0c4');
  px(ctx, x + pb.w / 2 - 2, y + pb.h / 2 - 2, 4, 4, '#1b302a');
}

export function drawPressurePlate(ctx: CanvasRenderingContext2D, pl: PressurePlate): void {
  const x = Math.round(pl.x);
  const y = Math.round(pl.y);
  px(ctx, x, y + (pl.active ? 3 : 0), pl.w, pl.active ? 3 : 6, '#141414');
  px(ctx, x + 2, y + (pl.active ? 4 : 1), pl.w - 4, pl.active ? 2 : 3, pl.active ? '#4ade80' : '#eab308');
}

export function drawPuzzleGate(ctx: CanvasRenderingContext2D, g: PuzzleGate, time: number): void {
  if (g.open) return;
  const x = Math.round(g.x);
  const y = Math.round(g.y);
  const color =
    g.kind === 'crystalRed'
      ? '#f87171'
      : g.kind === 'crystalBlue'
      ? '#60a5fa'
      : g.kind === 'plate'
      ? '#facc15'
      : '#cbd5e1';
  px(ctx, x, y, g.w, g.h, '#17171d');
  for (let py = y + 6; py < y + g.h - 4; py += 14) {
    px(ctx, x + 2, py, g.w - 4, 8, color);
  }
  ctx.save();
  ctx.globalAlpha = 0.22 + Math.sin(time * 5) * 0.1;
  ctx.fillStyle = color;
  ctx.fillRect(x - 2, y, g.w + 4, g.h);
  ctx.restore();
}

export function drawCrystalToggle(ctx: CanvasRenderingContext2D, ct: CrystalToggle, time: number): void {
  const cx = Math.round(ct.x);
  const cy = Math.round(ct.y);
  const isRed = ct.color === 'red';
  const main = isRed ? '#ef4444' : '#3b82f6';
  const hi = isRed ? '#fca5a5' : '#93c5fd';
  px(ctx, cx - 7, cy + 8, 14, 5, '#2b2c36');
  ctx.save();
  ctx.translate(cx, cy + Math.sin(time * 4) * 1.5);
  ctx.rotate(Math.PI / 4);
  px(ctx, -7, -7, 14, 14, '#111');
  px(ctx, -6, -6, 12, 12, ct.hitFlash > 0 ? '#fff' : main);
  px(ctx, -3, -3, 6, 6, hi);
  ctx.restore();
}

export function drawShortcutLever(ctx: CanvasRenderingContext2D, lv: ShortcutLever): void {
  const x = Math.round(lv.x);
  const y = Math.round(lv.y);
  px(ctx, x - 8, y - 4, 16, 4, '#36323d');
  ctx.save();
  ctx.translate(x, y - 4);
  ctx.rotate(lv.pulled ? 0.55 : -0.55);
  px(ctx, -1, -14, 3, 14, '#94a3b8');
  px(ctx, -3, -17, 7, 5, lv.pulled ? '#4ade80' : '#f59e0b');
  ctx.restore();
}

export function drawWorldBomb(ctx: CanvasRenderingContext2D, b: WorldBomb, time: number): void {
  const x = Math.round(b.x);
  const y = Math.round(b.y);
  const blink = b.fuse < 0.7 && Math.floor(time * 20) % 2 === 0;
  px(ctx, x - 6, y - 10, 12, 10, blink ? '#ef4444' : '#1e293b');
  px(ctx, x - 4, y - 11, 8, 12, blink ? '#f87171' : '#334155');
  px(ctx, x - 3, y - 9, 3, 3, '#94a3b8');
  // Sizzling fuse spark
  px(ctx, x, y - 14, 2, 3, '#cbd5e1');
  px(ctx, x + (Math.floor(time * 24) % 2), y - 16, 3, 3, Math.floor(time * 24) % 2 ? '#fef08a' : '#fb923c');
}

export function drawBoomerang(ctx: CanvasRenderingContext2D, bm: BoomerangEntity): void {
  if (!bm.active) return;
  ctx.save();
  ctx.translate(Math.round(bm.x), Math.round(bm.y));
  ctx.rotate(bm.angle);
  ctx.fillStyle = '#0c2119';
  ctx.fillRect(-8, -3, 16, 5);
  ctx.fillRect(-8, -8, 5, 10);
  ctx.fillStyle = '#38d39f';
  ctx.fillRect(-7, -2, 14, 3);
  ctx.fillRect(-7, -7, 3, 8);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(-6, -1, 4, 2);
  ctx.restore();
}

export function drawMarioBlock(
  ctx: CanvasRenderingContext2D,
  mb: MarioBlock,
  time: number,
  biome?: BiomeId
): void {
  if (mb.broken || !mb.revealed) return;
  const x = Math.round(mb.x);
  const y = Math.round(mb.y + mb.bumpOffset);
  const variant = toMarioVariant(biome);
  const kind = mb.kind === 'hidden1up' || mb.kind === 'hiddenCoin' ? 'used' : mb.kind;
  drawClassicBlock(ctx, x, y, kind, time, variant);
}

export function drawMarioPipe(ctx: CanvasRenderingContext2D, pipe: MarioPipe): void {
  const x = Math.round(pipe.x);
  const y = Math.round(pipe.y);
  const w = Math.round(pipe.w);
  const h = Math.round(pipe.h);
  const isTeal = pipe.style === 'teal';
  const outline = isTeal ? '#062626' : '#0a330a';
  const mid = isTeal ? '#009090' : '#00a800';
  const hi = isTeal ? '#64f0e8' : '#80d010';
  const shade = isTeal ? '#005858' : '#006800';

  // Pipe shaft with crisp classic cylinder highlight
  px(ctx, x + 2, y + 12, w - 4, h - 12, outline);
  px(ctx, x + 3, y + 12, w - 6, h - 12, mid);
  px(ctx, x + 5, y + 12, 5, h - 12, hi);
  px(ctx, x + 12, y + 12, 2, h - 12, '#fcfcfc');
  px(ctx, x + w - 9, y + 12, 5, h - 12, shade);
  // Pipe lip
  px(ctx, x - 2, y, w + 4, 13, outline);
  px(ctx, x - 1, y + 1, w + 2, 11, mid);
  px(ctx, x + 1, y + 1, 7, 10, hi);
  px(ctx, x + 10, y + 1, 2, 10, '#fcfcfc');
  px(ctx, x + w - 6, y + 1, 6, 10, shade);

  // Subtle warp label above Warp Zone pipes (e.g., 1-4 / 1-3 / 1-1)
  if (pipe.label && pipe.warpToStage !== undefined) {
    ctx.save();
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fef08a';
    ctx.fillText(pipe.label, x + w / 2, y - 5);
    ctx.restore();
  }
}

export function drawFlagpoleAndCastle(
  ctx: CanvasRenderingContext2D,
  fp: FlagpoleConfig,
  flagProgress: number,
  time: number
): void {
  const fx = Math.round(fp.x);
  // Stone base
  drawClassicBlock(ctx, fx - 8, fp.groundY - 16, 'stair', time, 'overworld');
  // Pole
  px(ctx, fx - 2, fp.topY, 4, fp.groundY - 16 - fp.topY, '#1f4d1f');
  px(ctx, fx - 1, fp.topY, 2, fp.groundY - 16 - fp.topY, '#99f578');
  // Golden finial ball
  px(ctx, fx - 4, fp.topY - 7, 8, 8, '#1a381a');
  px(ctx, fx - 3, fp.topY - 6, 6, 6, '#ffe040');
  px(ctx, fx - 2, fp.topY - 5, 2, 2, '#fff9cc');
  // Flag sliding down from top!
  const flagY = Math.round(fp.topY + 4 + flagProgress * (fp.groundY - 34 - fp.topY));
  px(ctx, fx - 16, flagY, 15, 11, '#185e18');
  px(ctx, fx - 15, flagY + 1, 13, 9, '#38e838');
  px(ctx, fx - 11, flagY + 3, 5, 5, '#fef08a');

  // Classic red-brick Castle!
  const cx = Math.round(fp.castleX);
  const gy = fp.groundY;
  px(ctx, cx, gy - 44, 72, 44, '#1c0e06');
  px(ctx, cx + 2, gy - 42, 68, 42, '#c84c0c');
  for (let row = 0; row < 42; row += 8) {
    px(ctx, cx + 2, gy - 42 + row, 68, 1, '#582008');
  }
  for (let i = 0; i < 72; i += 14) {
    px(ctx, cx + i, gy - 52, 10, 10, '#c84c0c');
    px(ctx, cx + i + 1, gy - 51, 8, 2, '#fca044');
  }
  px(ctx, cx + 18, gy - 72, 36, 28, '#b84208');
  for (let i = 18; i < 54; i += 10) {
    px(ctx, cx + i, gy - 78, 7, 7, '#c84c0c');
  }
  px(ctx, cx + 26, gy - 26, 20, 26, '#0a0808');
  px(ctx, cx + 28, gy - 32, 16, 8, '#0a0808');
  px(ctx, cx + 24, gy - 62, 6, 8, '#140c08');
  px(ctx, cx + 42, gy - 62, 6, 8, '#140c08');
  if (flagProgress > 0.8) {
    const raise = Math.min(1, (flagProgress - 0.8) * 5);
    const py = gy - 78 - Math.round(raise * 20);
    px(ctx, cx + 35, py, 2, 22, '#e2e8f0');
    px(ctx, cx + 37, py + Math.round(Math.sin(time * 8)), 12, 8, '#ef4444');
    px(ctx, cx + 40, py + 2 + Math.round(Math.sin(time * 8)), 4, 4, '#fef08a');
  }
}

export function drawGoalPoint(ctx: CanvasRenderingContext2D, g: GoalPoint, time: number): void {
  const x = Math.round(g.x);
  const y = Math.round(g.y);
  const w = Math.round(g.w);
  const h = Math.round(g.h);
  const cx = x + w / 2;

  if (g.style === 'castleDoor') {
    // Subtle glowing arch over castle door once active
    if (g.active) {
      ctx.save();
      ctx.globalAlpha = 0.25 + Math.sin(time * 5) * 0.1;
      ctx.fillStyle = '#fde047';
      ctx.fillRect(x, y, w, h);
      ctx.restore();
    }
    return;
  }

  // Radiant unified Goal Portal (used for Souls, Dungeon, and Toad Chamber!)
  ctx.save();
  const pulse = Math.sin(time * 4.5) * 0.15;
  if (g.active) {
    ctx.globalAlpha = 0.32 + pulse;
    ctx.fillStyle = g.style === 'toadChamber' ? '#4ade80' : '#f59e0b';
    ctx.beginPath();
    ctx.ellipse(cx, y + h / 2, w * 0.72, h * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Stone pillar arch frame
  px(ctx, x - 4, y - 4, 6, h + 4, '#2a2233');
  px(ctx, x + w - 2, y - 4, 6, h + 4, '#2a2233');
  px(ctx, x - 6, y - 8, w + 12, 8, '#4a3d59');
  px(ctx, x - 4, y - 6, w + 8, 3, g.active ? '#ffd166' : '#6b7280');
  // Portal core
  if (g.active) {
    px(ctx, x + 2, y + 2, w - 4, h - 2, g.style === 'toadChamber' ? '#166534' : '#78350f');
    px(ctx, x + 6, y + 6, w - 12, h - 6, g.style === 'toadChamber' ? '#4ade80' : '#fbbf24');
    px(ctx, x + 10, y + 10, w - 20, h - 10, '#fef9c3');
    // Rising sparkle
    const sy = y + h - ((time * 36) % h);
    px(ctx, cx - 2, sy, 4, 4, '#ffffff');
  } else {
    px(ctx, x + 2, y + 2, w - 4, h - 2, '#14111c');
    px(ctx, cx - 4, y + h / 2 - 4, 8, 8, '#4b5563');
  }
  ctx.restore();
}

export function drawAxeTrigger(ctx: CanvasRenderingContext2D, axe: AxeTrigger, time: number): void {
  if (axe.triggered) return;
  drawClassicItem(ctx, 'axe', axe.x + axe.w / 2, axe.y + axe.h / 2 + Math.sin(time * 5) * 1.5, time);
}

export function drawNpc(ctx: CanvasRenderingContext2D, npc: NpcEntity, time: number): void {
  if (npc.dead) return;
  const bob = npc.kind === 'toad' ? 0 : Math.round(Math.sin(time * 4) * 1);
  if (npc.kind === 'toad') {
    const toadImg = getGoreAssets().toad;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (toadImg.ready) {
      const src = (npc.hitFlash ?? 0) > 0 && toadImg.white ? toadImg.white : toadImg.img;
      ctx.drawImage(src, Math.round(npc.x - 2), Math.round(npc.y + bob), 20, 24);
    } else {
      if ((npc.hitFlash ?? 0) > 0) ctx.filter = 'brightness(3)';
      drawClassicToad(ctx, npc.x, npc.y + bob);
    }
    ctx.restore();
    if (npc.hp !== undefined && npc.maxHp !== undefined && npc.hp < npc.maxHp) {
      const bw = 20;
      const bx = Math.round(npc.x + 8 - bw / 2);
      px(ctx, bx - 1, npc.y - 8, bw + 2, 4, '#100c18');
      px(ctx, bx, npc.y - 7, bw, 2, '#3a222a');
      px(ctx, bx, npc.y - 7, Math.max(1, (npc.hp / npc.maxHp) * bw), 2, '#ef4444');
    }
  } else {
    px(ctx, npc.x, npc.y + bob, 14, 22, '#3b82f6');
    px(ctx, npc.x + 2, npc.y - 6 + bob, 10, 8, '#fde68a');
  }
}
