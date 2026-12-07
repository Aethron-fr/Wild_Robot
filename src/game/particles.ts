import { BiomeId } from './types';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  glow: boolean;
  shape: 'circle' | 'spark' | 'leaf' | 'ring';
  rotation: number;
  vRot: number;
}

export interface DamageNumber {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface Afterimage {
  x: number;
  y: number;
  facing: 1 | -1;
  alpha: number;
  color: string;
  isDashRun: boolean;
}

export class ParticleSystem {
  particles: Particle[] = [];
  damageNumbers: DamageNumber[] = [];
  afterimages: Afterimage[] = [];
  private ambientTimer = 0;

  clear(): void {
    this.particles.length = 0;
    this.damageNumbers.length = 0;
    this.afterimages.length = 0;
  }

  emit(opts: Partial<Particle> & { x: number; y: number }): void {
    if (this.particles.length > 700) {
      this.particles.shift();
    }
    this.particles.push({
      x: opts.x,
      y: opts.y,
      vx: opts.vx ?? 0,
      vy: opts.vy ?? 0,
      size: opts.size ?? 3,
      color: opts.color ?? '#ffffff',
      alpha: opts.alpha ?? 1,
      life: opts.life ?? 0.5,
      maxLife: opts.maxLife ?? opts.life ?? 0.5,
      gravity: opts.gravity ?? 0,
      glow: opts.glow ?? false,
      shape: opts.shape ?? 'circle',
      rotation: opts.rotation ?? Math.random() * Math.PI * 2,
      vRot: opts.vRot ?? (Math.random() - 0.5) * 6,
    });
  }

  burst(
    x: number,
    y: number,
    count: number,
    color: string,
    speed = 180,
    opts?: { gravity?: number; size?: number; glow?: boolean; shape?: Particle['shape']; life?: number }
  ): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.7) * speed;
      const life = (opts?.life ?? 0.45) * (0.7 + Math.random() * 0.6);
      this.emit({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: (opts?.size ?? 3.5) * (0.7 + Math.random() * 0.6),
        color,
        life,
        maxLife: life,
        gravity: opts?.gravity ?? 260,
        glow: opts?.glow ?? true,
        shape: opts?.shape ?? 'circle',
      });
    }
  }

  ring(x: number, y: number, color: string, size = 18, life = 0.35): void {
    this.emit({
      x,
      y,
      size,
      color,
      life,
      maxLife: life,
      glow: true,
      shape: 'ring',
    });
  }

  addDamageNumber(x: number, y: number, amount: number | string, color = '#ffffff', scale = 1): void {
    this.damageNumbers.push({
      x: x + (Math.random() - 0.5) * 18,
      y,
      vy: -58,
      text: typeof amount === 'number' ? Math.round(amount).toString() : amount,
      color,
      life: 0.75,
      maxLife: 0.75,
      scale,
    });
  }

  addAfterimage(x: number, y: number, facing: 1 | -1, color: string, isDashRun = false): void {
    this.afterimages.push({
      x,
      y,
      facing,
      alpha: 0.52,
      color,
      isDashRun,
    });
  }

  spawnAmbient(biome: BiomeId, camX: number, camY: number, viewW: number, viewH: number, dt: number): void {
    this.ambientTimer += dt;
    const interval = biome === 'city' ? 0.025 : 0.06;
    while (this.ambientTimer >= interval) {
      this.ambientTimer -= interval;
      const x = camX + Math.random() * (viewW + 160) - 80;
      const y = camY + Math.random() * (viewH + 80) - 40;

      if (biome === 'lava') {
        this.emit({
          x,
          y: camY + viewH + 10,
          vx: (Math.random() - 0.5) * 35,
          vy: -(45 + Math.random() * 80),
          size: 1.8 + Math.random() * 2.8,
          color: Math.random() > 0.3 ? '#fb923c' : '#fde047',
          life: 2.2 + Math.random() * 1.4,
          gravity: -12,
          glow: true,
          shape: 'spark',
        });
      } else if (biome === 'jungle') {
        const isLeaf = Math.random() > 0.65;
        this.emit({
          x,
          y: isLeaf ? camY - 10 : y,
          vx: (Math.random() - 0.5) * (isLeaf ? 35 : 18),
          vy: isLeaf ? 28 + Math.random() * 25 : (Math.random() - 0.5) * 16,
          size: isLeaf ? 4.5 : 2.3,
          color: isLeaf ? '#4ade80' : '#bef264',
          life: 2.6 + Math.random() * 1.8,
          gravity: 0,
          glow: !isLeaf,
          shape: isLeaf ? 'leaf' : 'circle',
        });
      } else if (biome === 'city') {
        // Neon cyber-rain
        this.emit({
          x,
          y: camY - 15,
          vx: -45,
          vy: 420 + Math.random() * 140,
          size: 2.2,
          color: Math.random() > 0.25 ? '#38bdf8' : '#f472b6',
          life: 1.1,
          gravity: 0,
          glow: false,
          shape: 'spark',
        });
      } else {
        // Hell's Lab crimson plasma embers
        this.emit({
          x,
          y,
          vx: (Math.random() - 0.5) * 40,
          vy: -(25 + Math.random() * 55),
          size: 2 + Math.random() * 2.5,
          color: Math.random() > 0.4 ? '#ef4444' : '#f43f5e',
          life: 1.8 + Math.random() * 1.2,
          gravity: -8,
          glow: true,
          shape: 'spark',
        });
      }
    }
  }

  update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.vRot * dt;
      p.alpha = Math.max(0, p.life / p.maxLife);
    }

    for (let i = this.damageNumbers.length - 1; i >= 0; i--) {
      const d = this.damageNumbers[i];
      d.life -= dt;
      if (d.life <= 0) {
        this.damageNumbers.splice(i, 1);
        continue;
      }
      d.y += d.vy * dt;
      d.vy *= 0.94;
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      const a = this.afterimages[i];
      a.alpha -= dt * 2.6;
      if (a.alpha <= 0) {
        this.afterimages.splice(i, 1);
      }
    }
  }

  render(ctx: CanvasRenderingContext2D, camX: number, camY: number): void {
    for (const p of this.particles) {
      const sx = p.x - camX;
      const sy = p.y - camY;
      ctx.save();
      ctx.globalAlpha = p.alpha;
      if (p.glow) {
        ctx.globalCompositeOperation = 'lighter';
      }

      if (p.shape === 'ring') {
        const progress = 1 - p.life / p.maxLife;
        const r = p.size + progress * p.size * 3.5;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1, 3.5 * (1 - progress));
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.shape === 'leaf') {
        ctx.translate(sx, sy);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 1.3, p.size * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'spark') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size * 0.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - p.vx * 0.025, sy - p.vy * 0.025);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(sx, sy, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Floating Damage Numbers
    for (const d of this.damageNumbers) {
      const alpha = Math.min(1, (d.life / d.maxLife) * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${Math.round(15 * d.scale)}px "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillText(d.text, d.x - camX + 1.5, d.y - camY + 1.5);
      ctx.fillStyle = d.color;
      ctx.fillText(d.text, d.x - camX, d.y - camY);
      ctx.restore();
    }
  }
}
