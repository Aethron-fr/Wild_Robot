import { ParticleSystem } from './particles';
import { Player } from './player';
import {
  BiomeId,
  Checkpoint,
  Enemy,
  InputSnapshot,
  LevelData,
  LoreTerminal,
  Pickup,
  Platform,
  Projectile,
  SlashArc,
  UltimateWave,
} from './types';

export class GameRenderer {
  render(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    camX: number,
    camY: number,
    time: number,
    level: LevelData,
    player: Player,
    pickups: Pickup[],
    projectiles: Projectile[],
    slashArcs: SlashArc[],
    ultWaves: UltimateWave[],
    particles: ParticleSystem,
    input: InputSnapshot,
    bossUnlockedPortal: boolean,
    nearestTerminal: LoreTerminal | null
  ): void {
    ctx.save();

    // 1. Sky & Parallax Background
    this.drawParallaxBackground(ctx, viewW, viewH, camX, camY, time, level.biome);

    // 2. Thermal / Updraft Vents
    for (const v of level.vents) {
      this.drawVent(ctx, v.x - camX, v.y - camY, v.w, v.h, time, level.theme.accentColor);
    }

    // 3. Platforms
    for (const p of level.platforms) {
      if (p.x + p.w < camX - 60 || p.x > camX + viewW + 60) continue;
      this.drawPlatform(ctx, p, camX, camY, time, level.biome);
    }

    // 4. Hazards
    for (const h of level.hazards) {
      if (h.x + h.w < camX - 60 || h.x > camX + viewW + 60) continue;
      this.drawHazard(ctx, h.x - camX, h.y - camY, h.w, h.h, h.kind, time, h.isActive ?? true);
    }

    // 5. Checkpoints (Bio-Pods) & Lore Terminals
    for (const cp of level.checkpoints) {
      this.drawCheckpoint(ctx, cp, camX, camY, time);
    }
    for (const lt of level.loreTerminals) {
      this.drawLoreTerminal(ctx, lt, camX, camY, time, nearestTerminal?.id === lt.id);
    }

    // 6. Zone Exit Portal
    this.drawPortal(ctx, level, camX, camY, time, bossUnlockedPortal);

    // 7. Pickups
    for (const pk of pickups) {
      this.drawPickup(ctx, pk, camX, camY, time);
    }

    // 8. Afterimages
    for (const a of particles.afterimages) {
      ctx.save();
      ctx.globalAlpha = a.alpha * 0.55;
      this.drawPlayerBody(ctx, a.x - camX, a.y - camY, player.w, player.h, a.facing, time, a.isDashRun, a.color, true);
      ctx.restore();
    }

    // 9. Enemies & Bosses
    for (const e of level.enemies) {
      if (e.hp <= 0) continue;
      if (e.x + e.w < camX - 120 || e.x > camX + viewW + 120) continue;
      this.drawEnemy(ctx, e, camX, camY, time, player);
    }

    // 10. Player (Verdant - Iron Bloom)
    this.drawPlayer(ctx, player, camX, camY, time);

    // 11. Slash Arcs & Ultimate Waves
    for (const s of slashArcs) {
      this.drawSlashArc(ctx, s, camX, camY);
    }
    for (const u of ultWaves) {
      this.drawUltimateWave(ctx, u, camX, camY);
    }

    // 12. Projectiles
    for (const pr of projectiles) {
      this.drawProjectile(ctx, pr, camX, camY);
    }

    // 13. Particles & Floating Damage Numbers
    particles.render(ctx, camX, camY);

    // 14. Atmospheric Fog & Vignette
    this.drawAtmosphereOverlay(ctx, viewW, viewH, level, player, camX, camY);

    // 15. Aim Reticle (Mouse or Right-Stick)
    this.drawAimReticle(ctx, input.aimWorld.x - camX, input.aimWorld.y - camY, player.rangedChargeTime, time);

    ctx.restore();
  }

  private drawParallaxBackground(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    camX: number,
    _camY: number,
    time: number,
    biome: BiomeId
  ): void {
    // Base Sky Gradient
    const grad = ctx.createLinearGradient(0, 0, 0, viewH);
    if (biome === 'lava') {
      grad.addColorStop(0, '#140504');
      grad.addColorStop(0.55, '#3b1106');
      grad.addColorStop(1, '#7c2d12');
    } else if (biome === 'jungle') {
      grad.addColorStop(0, '#071f1a');
      grad.addColorStop(0.55, '#114232');
      grad.addColorStop(1, '#1e5c3e');
    } else if (biome === 'city') {
      grad.addColorStop(0, '#071728');
      grad.addColorStop(0.55, '#0e3554');
      grad.addColorStop(1, '#1c5373');
    } else {
      grad.addColorStop(0, '#0d050a');
      grad.addColorStop(0.55, '#2b0914');
      grad.addColorStop(1, '#4c0d19');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, viewW, viewH);

    if (biome === 'lava') {
      // Distant volcanic peaks + glowing magma falls
      ctx.fillStyle = '#240b06';
      for (let i = -1; i < 6; i++) {
        const bx = ((i * 360 - camX * 0.15) % (viewW + 400)) - 200;
        ctx.beginPath();
        ctx.moveTo(bx, viewH);
        ctx.lineTo(bx + 180, viewH * 0.34);
        ctx.lineTo(bx + 360, viewH);
        ctx.closePath();
        ctx.fill();
        // Glowing lava fissure on peak
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.45)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(bx + 180, viewH * 0.38);
        ctx.lineTo(bx + 172, viewH * 0.68);
        ctx.lineTo(bx + 185, viewH);
        ctx.stroke();
      }
      // Stalactites on ceiling
      ctx.fillStyle = '#190805';
      for (let i = 0; i < 16; i++) {
        const sx = ((i * 150 - camX * 0.35) % (viewW + 200) + (viewW + 200)) % (viewW + 200) - 100;
        const sh = 65 + (i % 4) * 32;
        ctx.beginPath();
        ctx.moveTo(sx - 28, 0);
        ctx.lineTo(sx, sh);
        ctx.lineTo(sx + 28, 0);
        ctx.closePath();
        ctx.fill();
      }
    } else if (biome === 'jungle') {
      // Sunbeams filtering through canopy
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 5; i++) {
        const rx = ((i * 320 - camX * 0.12) % (viewW + 300) + (viewW + 300)) % (viewW + 300) - 150;
        const beamGrad = ctx.createLinearGradient(rx, 0, rx + 120, viewH);
        beamGrad.addColorStop(0, 'rgba(134, 239, 172, 0.12)');
        beamGrad.addColorStop(1, 'rgba(134, 239, 172, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(rx, 0);
        ctx.lineTo(rx + 85, 0);
        ctx.lineTo(rx + 230, viewH);
        ctx.lineTo(rx + 80, viewH);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Far & mid forest tree trunks (inspired by Image 3)
      const layers = [
        { speed: 0.16, color: '#0d3b2e', width: 28, gap: 130 },
        { speed: 0.34, color: '#071b16', width: 46, gap: 205 },
      ];
      for (const layer of layers) {
        ctx.fillStyle = layer.color;
        const count = Math.ceil(viewW / layer.gap) + 3;
        for (let i = 0; i < count; i++) {
          const tx =
            ((i * layer.gap - camX * layer.speed) % (count * layer.gap) + count * layer.gap) %
              (count * layer.gap) -
            layer.gap;
          ctx.fillRect(tx, 0, layer.width, viewH);
          // Branches
          ctx.lineWidth = 5;
          ctx.strokeStyle = layer.color;
          ctx.beginPath();
          ctx.moveTo(tx + layer.width / 2, viewH * 0.25);
          ctx.lineTo(tx - 35, viewH * 0.18);
          ctx.moveTo(tx + layer.width / 2, viewH * 0.42);
          ctx.lineTo(tx + layer.width + 38, viewH * 0.35);
          ctx.stroke();
        }
      }
    } else if (biome === 'city') {
      // Abandoned Skyscrapers with glowing windows & giant vines (inspired by Image 4)
      const bCount = 12;
      for (let i = 0; i < bCount; i++) {
        const bw = 95 + (i % 3) * 35;
        const bh = 250 + ((i * 73) % 260);
        const bx =
          ((i * 155 - camX * 0.22) % (bCount * 155) + bCount * 155) % (bCount * 155) - 160;
        const by = viewH - bh - 40;
        ctx.fillStyle = i % 2 === 0 ? '#0b1726' : '#0f2136';
        ctx.fillRect(bx, by, bw, bh + 60);

        // Windows
        for (let wy = by + 18; wy < viewH - 70; wy += 22) {
          for (let wx = bx + 12; wx < bx + bw - 16; wx += 18) {
            const hash = Math.sin(wx * 12.9898 + wy * 78.233) * 43758.5453;
            const frac = hash - Math.floor(hash);
            if (frac > 0.48) {
              ctx.fillStyle = frac > 0.85 ? '#fb923c' : '#38bdf8';
              ctx.globalAlpha = 0.45 + 0.25 * Math.sin(time * 1.5 + wx);
              ctx.fillRect(wx, wy, 10, 8);
              ctx.globalAlpha = 1;
            }
          }
        }

        // Giant overgrown vines draped over towers
        ctx.strokeStyle = '#16a34a';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(bx, by + 30);
        ctx.bezierCurveTo(bx + bw * 0.5, by + 95, bx + bw * 0.2, by + 180, bx + bw, by + 230);
        ctx.stroke();
      }
    } else {
      // Advanced Hell's Lab: Cooling towers, cracked walls, bio-pods & crimson conduits (Images 2 & 5)
      for (let i = 0; i < 6; i++) {
        const tx = ((i * 340 - camX * 0.2) % 2040 + 2040) % 2040 - 200;
        if (i % 2 === 0) {
          // Cracked cooling tower silhouette
          ctx.fillStyle = '#1c141d';
          ctx.beginPath();
          ctx.moveTo(tx, viewH);
          ctx.quadraticCurveTo(tx + 25, viewH - 180, tx + 20, viewH - 310);
          ctx.lineTo(tx + 150, viewH - 310);
          ctx.quadraticCurveTo(tx + 145, viewH - 180, tx + 170, viewH);
          ctx.closePath();
          ctx.fill();
        } else {
          // Bio-containment chamber pod in background
          ctx.fillStyle = '#181018';
          ctx.fillRect(tx, viewH * 0.28, 190, viewH * 0.72);
          ctx.strokeStyle = 'rgba(244, 63, 94, 0.35)';
          ctx.lineWidth = 2;
          ctx.strokeRect(tx + 16, viewH * 0.34, 158, 180);
          // Glowing pod circle
          const pulse = 0.5 + 0.5 * Math.sin(time * 2.5 + i);
          ctx.fillStyle = `rgba(244, 63, 94, ${0.15 + pulse * 0.12})`;
          ctx.beginPath();
          ctx.arc(tx + 95, viewH * 0.34 + 90, 46, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Horizontal crimson laser-grid conduits
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.25)';
      ctx.lineWidth = 2;
      for (let y = 110; y < viewH; y += 140) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(viewW, y);
        ctx.stroke();
      }
    }
  }

  private drawPlatform(
    ctx: CanvasRenderingContext2D,
    p: Platform,
    camX: number,
    camY: number,
    time: number,
    biome: BiomeId
  ): void {
    const x = p.x - camX;
    const y = p.y - camY;

    if (p.kind === 'neon_platform') {
      ctx.save();
      ctx.shadowColor = '#f472b6';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#be185d';
      ctx.fillRect(x, y, p.w, p.h);
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(x + 2, y + 2, p.w - 4, 6);
      ctx.restore();
      return;
    }

    if (p.kind === 'moss_circuit') {
      ctx.fillStyle = '#132a1e';
      ctx.fillRect(x, y, p.w, p.h);
      // Circuit squares pattern (Image 3)
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, p.w - 2, Math.min(p.h - 2, 26));
      ctx.fillStyle = '#22c55e';
      for (let mx = x + 8; mx < x + p.w - 18; mx += 36) {
        ctx.fillRect(mx, y, 18, 6);
      }
      return;
    }

    if (p.kind === 'oneway' || p.kind === 'moving') {
      const trim =
        biome === 'lava'
          ? '#fb923c'
          : biome === 'jungle'
          ? '#4ade80'
          : biome === 'city'
          ? '#38bdf8'
          : '#f43f5e';
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x, y, p.w, p.h);
      ctx.fillStyle = trim;
      ctx.fillRect(x, y, p.w, 4);
      if (p.kind === 'moving') {
        const pulse = 0.5 + 0.5 * Math.sin(time * 6);
        ctx.fillStyle = `rgba(255,255,255,${0.3 + pulse * 0.4})`;
        ctx.fillRect(x + p.w / 2 - 14, y + 8, 28, 5);
      }
      return;
    }

    // Solid ground platforms
    const bodyCol =
      biome === 'lava'
        ? '#1f110d'
        : biome === 'city'
        ? '#0f172a'
        : '#181119';
    const topCol =
      biome === 'lava'
        ? '#ea580c'
        : biome === 'city'
        ? '#22d3ee'
        : '#ef4444';

    ctx.fillStyle = bodyCol;
    ctx.fillRect(x, y, p.w, p.h);
    ctx.fillStyle = topCol;
    ctx.fillRect(x, y, p.w, 5);

    // Surface texture details
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 2;
    for (let tx = x + 32; tx < x + p.w - 16; tx += 64) {
      ctx.beginPath();
      ctx.moveTo(tx, y + 6);
      ctx.lineTo(tx, y + Math.min(p.h, 36));
      ctx.stroke();
    }
  }

  private drawHazard(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    kind: string,
    time: number,
    isActive: boolean
  ): void {
    ctx.save();
    if (kind === 'lava') {
      const grad = ctx.createLinearGradient(x, y, x, y + h);
      grad.addColorStop(0, '#fde047');
      grad.addColorStop(0.18, '#f97316');
      grad.addColorStop(0.6, '#dc2626');
      grad.addColorStop(1, '#7f1d1d');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w, h);

      // Animated lava surface waves
      ctx.fillStyle = '#fef08a';
      for (let wx = x; wx < x + w; wx += 28) {
        const wy = y + Math.sin(time * 4 + wx * 0.05) * 3;
        ctx.fillRect(wx, wy, 18, 4);
      }
    } else if (kind === 'thorns') {
      ctx.fillStyle = '#14532d';
      ctx.fillRect(x, y + 12, w, h - 12);
      ctx.fillStyle = '#84cc16';
      for (let sx = x; sx < x + w; sx += 22) {
        ctx.beginPath();
        ctx.moveTo(sx, y + 18);
        ctx.lineTo(sx + 11, y - 4);
        ctx.lineTo(sx + 22, y + 18);
        ctx.closePath();
        ctx.fill();
      }
    } else if (kind === 'electric') {
      ctx.fillStyle = 'rgba(244, 114, 182, 0.16)';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y + 10);
      for (let ex = x; ex <= x + w; ex += 24) {
        ctx.lineTo(ex, y + 10 + Math.sin(time * 18 + ex) * 7);
      }
      ctx.stroke();
    } else if (kind === 'laser_beam') {
      // Emitters
      ctx.fillStyle = '#334155';
      ctx.fillRect(x - 6, y - 8, w + 12, 10);
      ctx.fillRect(x - 6, y + h - 2, w + 12, 10);
      if (isActive) {
        ctx.shadowColor = '#f43f5e';
        ctx.shadowBlur = 16;
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(x + 3, y, w - 6, h);
        ctx.fillStyle = '#ffe4e6';
        ctx.fillRect(x + 7, y, w - 14, h);
      } else {
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.35)';
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(x + w / 2, y);
        ctx.lineTo(x + w / 2, y + h);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawVent(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    time: number,
    accent: string
  ): void {
    ctx.save();
    const grad = ctx.createLinearGradient(x, y + h, x, y);
    grad.addColorStop(0, `${accent}44`);
    grad.addColorStop(1, `${accent}00`);
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);

    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const lx = x + 14 + i * ((w - 28) / 2);
      const offset = ((time * 180 + i * 60) % h);
      ctx.beginPath();
      ctx.moveTo(lx, y + h - offset);
      ctx.lineTo(lx, Math.max(y, y + h - offset - 34));
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawCheckpoint(
    ctx: CanvasRenderingContext2D,
    cp: Checkpoint,
    camX: number,
    camY: number,
    time: number
  ): void {
    const x = cp.x - camX;
    const y = cp.y - camY;
    ctx.save();
    // Bio-Pod Shrine
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x - 18, y + 40, 36, 24);
    const glow = cp.activated ? '#4ade80' : '#38bdf8';
    ctx.shadowColor = glow;
    ctx.shadowBlur = cp.activated ? 18 : 8;
    ctx.strokeStyle = glow;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y + 22, 18, 0, Math.PI * 2);
    ctx.stroke();

    // Inner glowing bloom
    ctx.fillStyle = glow;
    ctx.globalAlpha = 0.65 + 0.3 * Math.sin(time * 4);
    ctx.beginPath();
    ctx.arc(x, y + 22, cp.activated ? 10 : 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawLoreTerminal(
    ctx: CanvasRenderingContext2D,
    lt: LoreTerminal,
    camX: number,
    camY: number,
    time: number,
    highlighted: boolean
  ): void {
    const x = lt.x - camX;
    const y = lt.y - camY;
    ctx.save();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x - 16, y, 32, 58);
    ctx.fillStyle = lt.read ? '#64748b' : '#38bdf8';
    ctx.fillRect(x - 11, y + 8, 22, 16);

    if (highlighted) {
      const bob = Math.sin(time * 5) * 3;
      ctx.fillStyle = '#e0f2fe';
      ctx.font = '700 12px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('[R / B] READ LOG', x, y - 12 + bob);
    }
    ctx.restore();
  }

  private drawPortal(
    ctx: CanvasRenderingContext2D,
    level: LevelData,
    camX: number,
    camY: number,
    time: number,
    unlocked: boolean
  ): void {
    const p = level.portal;
    const x = p.x - camX;
    const y = p.y - camY;
    const cx = x + p.w / 2;
    const cy = y + p.h / 2;

    ctx.save();
    const color = unlocked ? '#4ade80' : '#ef4444';
    ctx.shadowColor = color;
    ctx.shadowBlur = unlocked ? 24 : 10;
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(cx, cy, p.w / 2, p.h / 2, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (unlocked) {
      const swirl = ctx.createRadialGradient(cx, cy, 4, cx, cy, p.w * 0.7);
      swirl.addColorStop(0, '#ecfdf5');
      swirl.addColorStop(0.5, 'rgba(74, 222, 128, 0.65)');
      swirl.addColorStop(1, 'rgba(56, 189, 248, 0.1)');
      ctx.fillStyle = swirl;
      ctx.beginPath();
      ctx.ellipse(cx, cy, p.w / 2 - 4, p.h / 2 - 4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '700 12px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#bbf7d0';
      ctx.fillText(p.label, cx, y - 14 + Math.sin(time * 4) * 3);
    } else {
      ctx.font = '700 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fca5a5';
      ctx.fillText('DEFEAT BOSS TO UNLOCK', cx, y - 12);
    }
    ctx.restore();
  }

  private drawPickup(
    ctx: CanvasRenderingContext2D,
    pk: Pickup,
    camX: number,
    camY: number,
    time: number
  ): void {
    const x = pk.x - camX;
    const y = pk.y - camY + Math.sin(time * 5 + pk.x) * 3;
    ctx.save();
    const col =
      pk.kind === 'heal_orb' ? '#4ade80' : pk.kind === 'energy_orb' ? '#38bdf8' : '#fde047';
    ctx.shadowColor = col;
    ctx.shadowBlur = 12;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x - 2, y - 2, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawPlayer(
    ctx: CanvasRenderingContext2D,
    player: Player,
    camX: number,
    camY: number,
    time: number
  ): void {
    if (player.invulnTimer > 0 && Math.floor(time * 24) % 2 === 0 && player.dashTimer <= 0) {
      // Subtle invuln blink
      ctx.save();
      ctx.globalAlpha = 0.55;
      this.drawPlayerTransformed(ctx, player, camX, camY, time);
      ctx.restore();
      return;
    }
    this.drawPlayerTransformed(ctx, player, camX, camY, time);
  }

  private drawPlayerTransformed(
    ctx: CanvasRenderingContext2D,
    player: Player,
    camX: number,
    camY: number,
    time: number
  ): void {
    const x = player.x - camX;
    const y = player.y - camY;
    ctx.save();

    // Heal Aura
    if (player.healAnimTimer > 0) {
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 3;
      ctx.globalAlpha = player.healAnimTimer;
      ctx.beginPath();
      ctx.arc(x + player.w / 2, y + player.h / 2, 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Dash-Run Speed Aura
    if (player.moveMode === 'dash_run' && Math.abs(player.vx) > 250) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const ly = y + 10 + i * 13;
        ctx.beginPath();
        ctx.moveTo(x + player.w / 2 - player.facing * 12, ly);
        ctx.lineTo(x + player.w / 2 - player.facing * 36, ly);
        ctx.stroke();
      }
    }

    ctx.translate(x + player.w / 2, y + player.h);
    const lean = player.moveMode === 'dash_run' ? player.facing * (Math.abs(player.vx) / 440) * 0.16 : 0;
    ctx.rotate(lean);
    ctx.scale(player.squashX, player.squashY);
    this.drawPlayerBody(
      ctx,
      -player.w / 2,
      -player.h,
      player.w,
      player.h,
      player.facing,
      time,
      player.moveMode === 'dash_run',
      player.hitFlash > 0 ? '#ffffff' : undefined,
      false,
      Math.abs(player.vx) > 20
    );
    ctx.restore();
  }

  private drawPlayerBody(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    facing: 1 | -1,
    time: number,
    isDashRun: boolean,
    tintColor?: string,
    ghostOnly = false,
    isMoving = false
  ): void {
    const cx = x + w / 2;
    const stride = isMoving ? Math.sin(time * (isDashRun ? 18 : 10)) * 6 : 0;

    // Legs
    ctx.fillStyle = tintColor ?? '#115e59';
    ctx.fillRect(cx - 10 + stride, y + h - 13, 8, 13);
    ctx.fillRect(cx + 2 - stride, y + h - 13, 8, 13);

    // Torso (teal cyber-chassis)
    ctx.fillStyle = tintColor ?? '#1e6b5e';
    ctx.beginPath();
    ctx.roundRect(x + 4, y + 16, w - 8, 20, 6);
    ctx.fill();

    // Iron Bloom Vine Stem & Coral-Pink Flowers on back/shoulder (Image 1!)
    if (!ghostOnly) {
      const sway = Math.sin(time * 3.5) * 3;
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - facing * 8, y + 20);
      ctx.quadraticCurveTo(cx - facing * 18, y + 4 + sway, cx - facing * 6, y - 8 + sway);
      ctx.stroke();

      // Coral-Pink Bloom Flower
      const fx = cx - facing * 6;
      const fy = y - 8 + sway;
      ctx.fillStyle = '#fb7185';
      for (let p = 0; p < 5; p++) {
        const ang = (p / 5) * Math.PI * 2 + time * 0.6;
        ctx.beginPath();
        ctx.arc(fx + Math.cos(ang) * 4.5, fy + Math.sin(ang) * 4.5, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(fx, fy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Round Robot Head (Image 1 & 2!)
    ctx.fillStyle = tintColor ?? '#287d6d';
    ctx.beginPath();
    ctx.arc(cx, y + 14, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f3d36';
    ctx.lineWidth = 2;
    ctx.stroke();

    if (!ghostOnly) {
      // Glowing Eyes (one white, one glowing cyan/gold like Image 2!)
      const eyeOffsetX = facing * 4;
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(cx + eyeOffsetX - 4, y + 13, 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.shadowColor = isDashRun ? '#22d3ee' : '#fde047';
      ctx.shadowBlur = 10;
      ctx.fillStyle = isDashRun ? '#38bdf8' : '#fde047';
      ctx.beginPath();
      ctx.arc(cx + eyeOffsetX + 4, y + 13, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawEnemy(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    camX: number,
    camY: number,
    time: number,
    player: Player
  ): void {
    const x = e.x - camX;
    const y = e.y - camY;
    const cx = x + e.w / 2;
    const cy = y + e.h / 2;

    ctx.save();
    if (e.hitFlash > 0) {
      ctx.filter = 'brightness(2.5)';
    }

    // Neon Striker telegraph laser sight
    if (e.kind === 'neon_striker' && e.aiState === 'windup' && e.aimAngle !== undefined) {
      ctx.save();
      ctx.strokeStyle = 'rgba(244, 114, 182, 0.75)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(e.aimAngle) * 520, cy + Math.sin(e.aimAngle) * 520);
      ctx.stroke();
      ctx.restore();
    }

    // Distinct custom visuals per enemy family
    if (e.kind === 'bramble_hopper') {
      // Leafy-eared creature from Image 2!
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.ellipse(cx - e.facing * 4, cy + 4, 13, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.arc(cx + e.facing * 5, cy + 2, 10, 0, Math.PI * 2);
      ctx.fill();
      // Leaf ears
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.ellipse(cx - 5, y - 2, 5, 11, -0.35, 0, Math.PI * 2);
      ctx.ellipse(cx + 6, y - 2, 5, 11, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(cx + e.facing * 8, cy + 1, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'spore_tortoise') {
      // Red-berry shell green turtle from Image 2!
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(cx - e.facing * 3, y + e.h - 6, 17, Math.PI, 0);
      ctx.fill();
      // Leaf crest on shell
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.ellipse(cx - 6, y + 6, 8, 4, -0.4, 0, Math.PI * 2);
      ctx.ellipse(cx + 4, y + 6, 8, 4, 0.4, 0, Math.PI * 2);
      ctx.fill();
      // Green head
      ctx.fillStyle = '#84cc16';
      ctx.beginPath();
      ctx.arc(cx + e.facing * 14, y + e.h - 12, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.fillRect(cx + e.facing * 16, y + e.h - 15, 4, 4);
    } else if (e.kind === 'obsidian_golem' || e.kind === 'boss_pyroclast') {
      const isBoss = e.isBoss;
      ctx.fillStyle = isBoss ? '#431407' : '#291714';
      ctx.beginPath();
      ctx.roundRect(x + 4, y + 10, e.w - 8, e.h - 10, 10);
      ctx.fill();
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = isBoss ? 3 : 2;
      ctx.stroke();
      // Glowing molten core & eyes
      ctx.fillStyle = '#fde047';
      ctx.fillRect(cx - 10 + e.facing * 4, y + 20, 6, 6);
      ctx.fillRect(cx + 4 + e.facing * 4, y + 20, 6, 6);
      if (isBoss) {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(cx, cy + 8, 12 + Math.sin(time * 6) * 2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (e.kind === 'boss_overgrowth') {
      ctx.fillStyle = '#14532d';
      ctx.beginPath();
      ctx.roundRect(x + 6, y + 10, e.w - 12, e.h - 10, 14);
      ctx.fill();
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#bef264';
      ctx.beginPath();
      ctx.arc(cx - 10, y + 28, 5, 0, Math.PI * 2);
      ctx.arc(cx + 10, y + 28, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'riot_enforcer' || e.kind === 'boss_city_warden') {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(x + 4, y + 4, e.w - 8, e.h - 4, 8);
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(cx + e.facing * 4 - 6, y + 14, 14, 5);
      // Energy shield in front of Riot Enforcer
      if (e.shielded) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx + e.facing * 12, cy, e.h * 0.48, -0.7, 0.7, e.facing < 0);
        ctx.stroke();
      }
    } else if (e.kind === 'boss_archon_ix') {
      // Final Boss: Towering Infernal Cyber-Core
      ctx.save();
      ctx.shadowColor = '#f43f5e';
      ctx.shadowBlur = 24;
      ctx.fillStyle = '#1f0810';
      ctx.beginPath();
      ctx.moveTo(cx, y);
      ctx.lineTo(x + e.w, cy);
      ctx.lineTo(cx, y + e.h);
      ctx.lineTo(x, cy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = e.phase === 3 ? '#fde047' : '#f43f5e';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Core eye
      ctx.fillStyle = e.phase === 3 ? '#fde047' : '#fb7185';
      ctx.beginPath();
      ctx.arc(cx, cy, 16 + Math.sin(time * 8) * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      // Magma Crawler, Cinder Drone, Canopy Wasp, Neon Striker, Scrap Hound, Hellfire Bio-Mech, Turret, Overseer
      const colorMap: Record<string, string> = {
        magma_crawler: '#c2410c',
        cinder_drone: '#ea580c',
        canopy_wasp: '#65a30d',
        neon_striker: '#0284c7',
        scrap_hound: '#475569',
        infernal_turret: '#881337',
        hellfire_biomech: '#9f1239',
        abyssal_overseer: '#7f1d1d',
      };
      ctx.fillStyle = colorMap[e.kind] ?? '#64748b';
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 2, e.w - 4, e.h - 4, 8);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(cx + e.facing * 6, cy - 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Small health bar above injured regular enemies
    if (!e.isBoss && e.hp < e.maxHp) {
      const bw = Math.max(32, e.w);
      const bx = cx - bw / 2;
      const by = y - 10;
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.fillRect(bx, by, bw, 5);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(bx + 1, by + 1, (bw - 2) * (e.hp / e.maxHp), 3);
    }

    // Prevent unused warning
    void player;
    ctx.restore();
  }

  private drawSlashArc(ctx: CanvasRenderingContext2D, s: SlashArc, camX: number, camY: number): void {
    const x = s.x - camX;
    const y = s.y - camY;
    const alpha = Math.max(0, s.life / s.maxLife);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha;
    const col = s.isPlunge ? '#fde047' : s.comboStep === 3 ? '#fb7185' : '#4ade80';
    ctx.strokeStyle = col;
    ctx.lineWidth = s.isPlunge ? 10 : 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (s.isPlunge) {
      ctx.arc(x, y, s.radius * (1.2 - alpha * 0.4), Math.PI, 0);
    } else if (s.isAerial) {
      ctx.arc(x, y, s.radius, 0, Math.PI * 1.65);
    } else {
      const start = s.facing === 1 ? -1.0 : Math.PI - 1.0;
      const end = s.facing === 1 ? 1.0 : Math.PI + 1.0;
      ctx.arc(x, y, s.radius, start, end);
    }
    ctx.stroke();
    ctx.restore();
  }

  private drawUltimateWave(
    ctx: CanvasRenderingContext2D,
    u: UltimateWave,
    camX: number,
    camY: number
  ): void {
    const x = u.x - camX;
    const y = u.y - camY;
    const alpha = Math.max(0, u.life / u.maxLife);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha;
    const grad = ctx.createRadialGradient(x, y, u.radius * 0.5, x, y, u.radius);
    grad.addColorStop(0, 'rgba(74, 222, 128, 0.0)');
    grad.addColorStop(0.7, 'rgba(253, 224, 71, 0.45)');
    grad.addColorStop(1, 'rgba(244, 114, 182, 0.85)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, u.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.restore();
  }

  private drawProjectile(ctx: CanvasRenderingContext2D, p: Projectile, camX: number, camY: number): void {
    const x = p.x - camX;
    const y = p.y - camY;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.shadowColor = p.glowColor;
    ctx.shadowBlur = 12;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(x, y, p.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, p.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawAtmosphereOverlay(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    level: LevelData,
    player: Player,
    camX: number,
    camY: number
  ): void {
    // Player subtle bioluminescent light aura
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const px = player.center.x - camX;
    const py = player.center.y - camY;
    const light = ctx.createRadialGradient(px, py, 10, px, py, 190);
    light.addColorStop(0, 'rgba(74, 222, 128, 0.14)');
    light.addColorStop(1, 'rgba(74, 222, 128, 0)');
    ctx.fillStyle = light;
    ctx.fillRect(px - 190, py - 190, 380, 380);
    ctx.restore();

    // Cinematic radial vignette
    const vig = ctx.createRadialGradient(
      viewW / 2,
      viewH / 2,
      Math.min(viewW, viewH) * 0.35,
      viewW / 2,
      viewH / 2,
      Math.max(viewW, viewH) * 0.78
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.48)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, viewW, viewH);
    void level;
  }

  private drawAimReticle(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    chargeTime: number,
    time: number
  ): void {
    ctx.save();
    const ready = chargeTime >= 0.48;
    ctx.strokeStyle = ready ? '#fde047' : '#38bdf8';
    ctx.lineWidth = 2;
    const r = ready ? 13 + Math.sin(time * 16) * 2 : 10;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(sx - r - 4, sy);
    ctx.lineTo(sx - r + 3, sy);
    ctx.moveTo(sx + r - 3, sy);
    ctx.lineTo(sx + r + 4, sy);
    ctx.moveTo(sx, sy - r - 4);
    ctx.lineTo(sx, sy - r + 3);
    ctx.moveTo(sx, sy + r - 3);
    ctx.lineTo(sx, sy + r + 4);
    ctx.stroke();
    ctx.restore();
  }
}
