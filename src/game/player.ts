import { SoundEngine } from './audio';
import { ParticleSystem } from './particles';
import {
  BiomeId,
  InputSnapshot,
  Platform,
  Projectile,
  SlashArc,
  UltimateWave,
  Vec2,
} from './types';

export class Player {
  x = 120;
  y = 300;
  w = 34;
  h = 46;
  vx = 0;
  vy = 0;
  facing: 1 | -1 = 1;

  hp = 120;
  maxHp = 120;
  energy = 100;
  maxEnergy = 100;
  healCharges = 3;
  maxHealCharges = 3;
  ultCharge = 35; // Starts partially charged
  maxUltCharge = 100;

  onGround = false;
  onWall: -1 | 0 | 1 = 0;
  jumpsLeft = 2;
  coyoteTimer = 0;
  jumpBufferTimer = 0;

  moveMode: 'walk' | 'dash_run' = 'walk';
  dashTimer = 0;
  dashCooldown = 0;
  dashDir: 1 | -1 = 1;
  afterimageTimer = 0;
  footstepTimer = 0;

  invulnTimer = 0;
  hitFlash = 0;

  // Combat timers
  meleeCooldown = 0;
  comboStep = 0;
  comboResetTimer = 0;
  isPlunging = false;

  rangedCooldown = 0;
  rangedChargeTime = 0;
  wasRangedHeld = false;

  healCooldown = 0;
  healAnimTimer = 0;
  ultAnimTimer = 0;

  animTime = 0;
  squashX = 1;
  squashY = 1;

  spawnPoint: Vec2 = { x: 120, y: 300 };

  reset(spawn: Vec2, fullHeal = true): void {
    this.x = spawn.x;
    this.y = spawn.y;
    this.spawnPoint = { ...spawn };
    this.vx = 0;
    this.vy = 0;
    this.onGround = false;
    this.onWall = 0;
    this.jumpsLeft = 2;
    this.isPlunging = false;
    this.dashTimer = 0;
    this.invulnTimer = 0.6;
    if (fullHeal) {
      this.hp = this.maxHp;
      this.energy = this.maxEnergy;
      this.healCharges = this.maxHealCharges;
    }
  }

  get center(): Vec2 {
    return { x: this.x + this.w / 2, y: this.y + this.h / 2 };
  }

  takeDamage(amount: number, knockDirX: number, particles: ParticleSystem, audio: SoundEngine): boolean {
    if (this.invulnTimer > 0 || this.dashTimer > 0) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.invulnTimer = 0.85;
    this.hitFlash = 0.22;
    this.vx = knockDirX * 260;
    this.vy = -240;
    this.isPlunging = false;
    this.ultCharge = Math.min(this.maxUltCharge, this.ultCharge + 10);
    particles.burst(this.center.x, this.center.y, 16, '#f87171', 240);
    particles.addDamageNumber(this.center.x, this.y - 10, `-${Math.round(amount)}`, '#f87171', 1.15);
    audio.playPlayerHurt();
    return true;
  }

  update(
    dt: number,
    input: InputSnapshot,
    platforms: Platform[],
    biome: BiomeId,
    particles: ParticleSystem,
    audio: SoundEngine,
    slashArcs: SlashArc[],
    projectiles: Projectile[],
    ultWaves: UltimateWave[],
    onStats: { healUsed: () => void; ultUsed: () => void; cameraShake: (amt: number) => void }
  ): void {
    this.animTime += dt;
    this.squashX += (1 - this.squashX) * Math.min(1, dt * 14);
    this.squashY += (1 - this.squashY) * Math.min(1, dt * 14);

    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.meleeCooldown > 0) this.meleeCooldown = Math.max(0, this.meleeCooldown - dt);
    if (this.rangedCooldown > 0) this.rangedCooldown = Math.max(0, this.rangedCooldown - dt);
    if (this.healCooldown > 0) this.healCooldown = Math.max(0, this.healCooldown - dt);
    if (this.healAnimTimer > 0) this.healAnimTimer = Math.max(0, this.healAnimTimer - dt);
    if (this.ultAnimTimer > 0) this.ultAnimTimer = Math.max(0, this.ultAnimTimer - dt);

    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) this.comboStep = 0;
    }

    // Passive Bio-Energy regeneration
    this.energy = Math.min(this.maxEnergy, this.energy + dt * 11);

    // Shift between Normal Walk and Dash Run
    this.moveMode = input.dashRunActive ? 'dash_run' : 'walk';

    // Coyote & Jump Buffer
    if (this.onGround) {
      this.coyoteTimer = 0.11;
      this.jumpsLeft = 2;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (input.jumpPressed) {
      this.jumpBufferTimer = 0.12;
    } else {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    // Facing direction (unless mid-dash)
    if (this.dashTimer <= 0 && Math.abs(input.moveX) > 0.12) {
      this.facing = input.moveX > 0 ? 1 : -1;
    }

    // Burst Evade Dash
    if (input.evadeDashPressed && this.dashCooldown <= 0 && this.dashTimer <= 0) {
      this.dashTimer = 0.17;
      this.dashCooldown = 0.42;
      this.dashDir = Math.abs(input.moveX) > 0.15 ? (input.moveX > 0 ? 1 : -1) : this.facing;
      this.facing = this.dashDir;
      this.vy = 0;
      this.isPlunging = false;
      this.squashX = 1.32;
      this.squashY = 0.74;
      particles.burst(this.center.x, this.center.y, 12, '#38bdf8', 180, { gravity: 0, shape: 'spark' });
      audio.playDash();
    }

    // Horizontal Movement
    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.vx = this.dashDir * 780;
      this.vy = 0;
      this.afterimageTimer -= dt;
      if (this.afterimageTimer <= 0) {
        this.afterimageTimer = 0.032;
        particles.addAfterimage(this.x, this.y, this.facing, '#38bdf8', true);
      }
    } else if (this.isPlunging) {
      this.vx *= 0.85;
      this.vy = 920;
      this.afterimageTimer -= dt;
      if (this.afterimageTimer <= 0) {
        this.afterimageTimer = 0.035;
        particles.addAfterimage(this.x, this.y, this.facing, '#4ade80', true);
      }
    } else {
      const targetSpeed = this.moveMode === 'dash_run' ? 435 : 235;
      const desiredVx = Math.abs(input.moveX) > 0.12 ? input.moveX * targetSpeed : 0;
      const accel = this.onGround ? (this.moveMode === 'dash_run' ? 2800 : 2200) : 1650;
      if (this.vx < desiredVx) {
        this.vx = Math.min(desiredVx, this.vx + accel * dt);
      } else if (this.vx > desiredVx) {
        this.vx = Math.max(desiredVx, this.vx - accel * dt);
      }

      // Dash-run trail particles & footsteps
      if (this.onGround && Math.abs(this.vx) > 60) {
        this.footstepTimer -= dt * (this.moveMode === 'dash_run' ? 1.85 : 1.0);
        if (this.footstepTimer <= 0) {
          this.footstepTimer = 0.28;
          audio.playFootstep(biome);
          particles.emit({
            x: this.center.x - this.facing * 8,
            y: this.y + this.h - 2,
            vx: -this.vx * 0.2,
            vy: -25 - Math.random() * 25,
            size: this.moveMode === 'dash_run' ? 3.5 : 2.2,
            color: this.moveMode === 'dash_run' ? '#38bdf8' : '#94a3b8',
            life: 0.3,
            gravity: 40,
            glow: this.moveMode === 'dash_run',
          });
        }
        if (this.moveMode === 'dash_run') {
          this.afterimageTimer -= dt;
          if (this.afterimageTimer <= 0) {
            this.afterimageTimer = 0.085;
            particles.addAfterimage(this.x, this.y, this.facing, '#22d3ee', false);
          }
        }
      }

      // Gravity & Wall Slide
      const gravity = 1480;
      this.vy += gravity * dt;
      if (this.onWall !== 0 && !this.onGround && this.vy > 140 && Math.sign(input.moveX) === this.onWall) {
        this.vy = 140; // Smooth wall slide
        if (Math.random() < 0.35) {
          particles.emit({
            x: this.onWall === 1 ? this.x + this.w : this.x,
            y: this.y + this.h * 0.6,
            vx: -this.onWall * 25,
            vy: -20,
            size: 2.5,
            color: '#4ade80',
            life: 0.25,
            gravity: 0,
            glow: true,
          });
        }
      }
      if (this.vy > 980) this.vy = 980;
    }

    // Jump Execution (Ground/Coyote, Wall Jump, or Double Jump)
    if (this.jumpBufferTimer > 0) {
      if (this.coyoteTimer > 0) {
        const boost = this.moveMode === 'dash_run' ? -595 : -555;
        this.vy = boost;
        this.onGround = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.jumpsLeft = 1;
        this.squashX = 0.78;
        this.squashY = 1.26;
        particles.burst(this.center.x, this.y + this.h, 8, '#a7f3d0', 110, { gravity: 120 });
        audio.playJump(false);
      } else if (this.onWall !== 0 && !this.onGround) {
        this.vy = -545;
        this.vx = -this.onWall * 380;
        this.facing = (-this.onWall) as 1 | -1;
        this.jumpBufferTimer = 0;
        this.jumpsLeft = 1;
        this.squashX = 0.78;
        this.squashY = 1.24;
        particles.burst(this.onWall === 1 ? this.x + this.w : this.x, this.center.y, 10, '#4ade80', 150);
        audio.playJump(true);
      } else if (this.jumpsLeft > 0) {
        this.vy = -525;
        this.jumpsLeft -= 1;
        this.jumpBufferTimer = 0;
        this.isPlunging = false;
        this.squashX = 0.8;
        this.squashY = 1.22;
        particles.ring(this.center.x, this.y + this.h, '#4ade80', 10, 0.26);
        particles.burst(this.center.x, this.y + this.h, 10, '#4ade80', 140, { shape: 'leaf', gravity: 80 });
        audio.playJump(true);
      }
    }

    // Variable jump height cut
    if (!input.jumpHeld && this.vy < -220 && !this.isPlunging) {
      this.vy *= 0.88;
    }

    // Move & Collide with Platforms
    const wasOnGround = this.onGround;
    const wasPlunging = this.isPlunging;
    this.moveAndCollide(dt, platforms);

    if (!wasOnGround && this.onGround) {
      this.squashX = 1.24;
      this.squashY = 0.78;
      if (wasPlunging) {
        this.isPlunging = false;
        onStats.cameraShake(10);
        particles.ring(this.center.x, this.y + this.h, '#4ade80', 22, 0.34);
        particles.burst(this.center.x, this.y + this.h, 22, '#86efac', 260, { gravity: 320, shape: 'leaf' });
        audio.playMelee(2, true);
        // Spawn plunge shockwave slash arc for ground enemy hit detection
        slashArcs.push({
          x: this.center.x,
          y: this.y + this.h - 10,
          angle: 0,
          radius: 95,
          life: 0.22,
          maxLife: 0.22,
          comboStep: 3,
          isAerial: true,
          isPlunge: true,
          facing: this.facing,
        });
      } else {
        particles.burst(this.center.x, this.y + this.h, 5, '#cbd5e1', 70, { gravity: 150 });
      }
    }

    // ===== COMBAT ACTIONS =====

    // 1. Low-Range Melee + Jump Attacks
    if (input.meleePressed && this.meleeCooldown <= 0 && this.dashTimer <= 0) {
      if (!this.onGround && input.moveY > 0.45 && !this.isPlunging) {
        // METEOR VINE PLUNGE (Jump Down-Attack)
        this.isPlunging = true;
        this.meleeCooldown = 0.3;
        this.vy = 920;
        audio.playDash();
      } else if (!this.onGround) {
        // AERIAL CRESCENT SLASH (Jump Attack)
        this.meleeCooldown = 0.28;
        this.vy = Math.min(this.vy, -120); // brief hang-time boost!
        slashArcs.push({
          x: this.center.x + this.facing * 18,
          y: this.center.y,
          angle: 0,
          radius: 74,
          life: 0.2,
          maxLife: 0.2,
          comboStep: 1,
          isAerial: true,
          isPlunge: false,
          facing: this.facing,
        });
        particles.burst(this.center.x + this.facing * 26, this.center.y, 10, '#4ade80', 170, { shape: 'leaf' });
        audio.playMelee(1, false);
      } else {
        // GROUND 3-HIT VINE-BLADE COMBO
        this.comboStep = (this.comboStep % 3) + 1;
        this.comboResetTimer = 0.72;
        this.meleeCooldown = this.comboStep === 3 ? 0.34 : 0.2;
        this.vx += this.facing * (this.comboStep === 3 ? 190 : 110);
        const radius = this.comboStep === 3 ? 86 : 66;
        slashArcs.push({
          x: this.center.x + this.facing * 26,
          y: this.center.y - 2,
          angle: 0,
          radius,
          life: 0.18,
          maxLife: 0.18,
          comboStep: this.comboStep,
          isAerial: false,
          isPlunge: false,
          facing: this.facing,
        });
        particles.burst(
          this.center.x + this.facing * 38,
          this.center.y,
          this.comboStep === 3 ? 16 : 8,
          this.comboStep === 3 ? '#fb7185' : '#4ade80',
          190,
          { shape: 'leaf' }
        );
        audio.playMelee(this.comboStep, false);
      }
    }

    // 2. High-Range Solar Thorn Attack (Tap = rapid shot, Hold = charged piercing shot)
    if (input.rangedHeld) {
      this.rangedChargeTime += dt;
      if (this.rangedChargeTime > 0.25 && Math.random() < 0.45) {
        const ready = this.rangedChargeTime >= 0.48;
        particles.emit({
          x: this.center.x + input.aimDir.x * 22 + (Math.random() - 0.5) * 18,
          y: this.center.y + input.aimDir.y * 22 + (Math.random() - 0.5) * 18,
          vx: -input.aimDir.x * 40,
          vy: -input.aimDir.y * 40,
          size: ready ? 3.5 : 2.2,
          color: ready ? '#fde047' : '#38bdf8',
          life: 0.2,
          glow: true,
        });
      }
      if (input.rangedPressed && this.rangedCooldown <= 0 && this.energy >= 8) {
        this.fireRanged(input.aimDir, false, projectiles, particles, audio);
      }
    } else if (this.wasRangedHeld && this.rangedChargeTime >= 0.48 && this.energy >= 24) {
      this.fireRanged(input.aimDir, true, projectiles, particles, audio);
    }
    if (!input.rangedHeld) {
      this.rangedChargeTime = 0;
    }
    this.wasRangedHeld = input.rangedHeld;

    // 3. Heal (Photosynthesis Bio-Repair)
    if (input.healPressed && this.healCooldown <= 0 && this.hp < this.maxHp) {
      const canUseCharge = this.healCharges > 0;
      const canUseEnergy = this.energy >= 42;
      if (canUseCharge || canUseEnergy) {
        if (canUseCharge) {
          this.healCharges -= 1;
        } else {
          this.energy -= 42;
        }
        const healAmt = 45;
        this.hp = Math.min(this.maxHp, this.hp + healAmt);
        this.healCooldown = 0.6;
        this.healAnimTimer = 0.55;
        particles.ring(this.center.x, this.center.y, '#4ade80', 20, 0.4);
        particles.burst(this.center.x, this.center.y, 24, '#86efac', 150, {
          gravity: -90,
          shape: 'leaf',
        });
        particles.addDamageNumber(this.center.x, this.y - 12, `+${healAmt} HP`, '#4ade80', 1.2);
        audio.playHeal();
        onStats.healUsed();
      }
    }

    // 4. Ultimate Attack (SOLAR BLOOM OVERDRIVE)
    if (input.ultimatePressed && this.ultCharge >= this.maxUltCharge) {
      this.ultCharge = 0;
      this.ultAnimTimer = 0.75;
      this.invulnTimer = Math.max(this.invulnTimer, 0.9);
      this.hp = Math.min(this.maxHp, this.hp + 25);

      ultWaves.push({
        x: this.center.x,
        y: this.center.y,
        radius: 25,
        maxRadius: 430,
        life: 0.55,
        maxLife: 0.55,
        hitIds: new Set<string>(),
      });

      particles.ring(this.center.x, this.center.y, '#fde047', 35, 0.5);
      particles.ring(this.center.x, this.center.y, '#f472b6', 25, 0.65);
      particles.burst(this.center.x, this.center.y, 55, '#fde047', 420, { gravity: 40, size: 5 });
      particles.burst(this.center.x, this.center.y, 35, '#fb7185', 340, { gravity: 80, shape: 'leaf', size: 5.5 });
      particles.addDamageNumber(this.center.x, this.y - 26, 'SOLAR BLOOM OVERDRIVE!', '#fde047', 1.35);
      audio.playUltimate();
      onStats.cameraShake(16);
      onStats.ultUsed();
    }
  }

  private fireRanged(
    aimDir: Vec2,
    charged: boolean,
    projectiles: Projectile[],
    particles: ParticleSystem,
    audio: SoundEngine
  ): void {
    const dirLen = Math.hypot(aimDir.x, aimDir.y) || 1;
    const dx = aimDir.x / dirLen;
    const dy = aimDir.y / dirLen;
    this.facing = dx >= 0 ? 1 : -1;

    if (charged) {
      this.energy = Math.max(0, this.energy - 24);
      this.rangedCooldown = 0.35;
      const speed = 980;
      projectiles.push({
        id: `p_${Math.random().toString(36).slice(2)}`,
        owner: 'player',
        kind: 'charged_thorn',
        x: this.center.x + dx * 22,
        y: this.center.y + dy * 22,
        vx: dx * speed,
        vy: dy * speed,
        radius: 11,
        damage: 54,
        life: 1.4,
        maxLife: 1.4,
        pierce: 3,
        hitIds: new Set(),
        color: '#fde047',
        glowColor: '#4ade80',
        trail: [],
      });
      particles.burst(this.center.x + dx * 22, this.center.y + dy * 22, 12, '#fde047', 160, { gravity: 0 });
      audio.playRanged(true);
    } else {
      this.energy = Math.max(0, this.energy - 8);
      this.rangedCooldown = 0.19;
      const speed = 780;
      projectiles.push({
        id: `p_${Math.random().toString(36).slice(2)}`,
        owner: 'player',
        kind: 'solar_thorn',
        x: this.center.x + dx * 20,
        y: this.center.y + dy * 20,
        vx: dx * speed,
        vy: dy * speed,
        radius: 6,
        damage: 22,
        life: 1.15,
        maxLife: 1.15,
        pierce: 1,
        hitIds: new Set(),
        color: '#38bdf8',
        glowColor: '#4ade80',
        trail: [],
      });
      particles.burst(this.center.x + dx * 20, this.center.y + dy * 20, 5, '#38bdf8', 110, { gravity: 0 });
      audio.playRanged(false);
    }
  }

  private moveAndCollide(dt: number, platforms: Platform[]): void {
    // Carry with moving platform if standing on one
    this.onGround = false;
    this.onWall = 0;

    // Horizontal step
    this.x += this.vx * dt;
    for (const p of platforms) {
      if (p.kind === 'oneway' || p.kind === 'neon_platform') continue;
      if (this.overlaps(p)) {
        if (this.vx > 0) {
          this.x = p.x - this.w;
          this.vx = 0;
          this.onWall = 1;
        } else if (this.vx < 0) {
          this.x = p.x + p.w;
          this.vx = 0;
          this.onWall = -1;
        }
      }
    }

    // Vertical step
    const prevBottom = this.y + this.h;
    this.y += this.vy * dt;
    for (const p of platforms) {
      if (p.kind === 'oneway' || p.kind === 'neon_platform') {
        // One-way platform only collides when falling from above
        if (
          this.vy >= 0 &&
          prevBottom <= p.y + 10 &&
          this.x + this.w > p.x + 2 &&
          this.x < p.x + p.w - 2 &&
          this.y + this.h >= p.y &&
          this.y + this.h <= p.y + p.h + 14
        ) {
          this.y = p.y - this.h;
          this.vy = 0;
          this.onGround = true;
          if (p.dx) this.x += p.dx;
        }
        continue;
      }

      if (this.overlaps(p)) {
        if (this.vy > 0) {
          this.y = p.y - this.h;
          this.vy = 0;
          this.onGround = true;
          if (p.dx) this.x += p.dx;
        } else if (this.vy < 0) {
          this.y = p.y + p.h;
          this.vy = 0;
        }
      }
    }
  }

  private overlaps(p: Platform): boolean {
    return (
      this.x < p.x + p.w &&
      this.x + this.w > p.x &&
      this.y < p.y + p.h &&
      this.y + this.h > p.y
    );
  }
}
