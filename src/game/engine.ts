import { SoundEngine } from './audio';
import { damageEnemy, updateEnemies } from './enemies';
import { InputManager } from './input';
import { buildLevel } from './levels';
import { ParticleSystem } from './particles';
import { Player } from './player';
import { GameRenderer } from './renderer';
import { INTRO_STORY } from './story';
import {
  BiomeId,
  GameSettings,
  InputSnapshot,
  LevelData,
  LoreTerminal,
  Pickup,
  Projectile,
  RunStats,
  SaveProgress,
  ScreenState,
  SlashArc,
  UltimateWave,
} from './types';
import { GameUI } from './ui';

const SETTINGS_KEY = 'iron_bloom_settings_v1';
const SAVE_KEY = 'iron_bloom_save_v1';

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private input: InputManager;
  private audio: SoundEngine;
  private particles = new ParticleSystem();
  private renderer = new GameRenderer();
  private player = new Player();
  private ui: GameUI;

  private settings: GameSettings;
  private save: SaveProgress;
  private screen: ScreenState = 'start_menu';
  private introIndex = 0;

  private level: LevelData;
  private pickups: Pickup[] = [];
  private projectiles: Projectile[] = [];
  private slashArcs: SlashArc[] = [];
  private ultWaves: UltimateWave[] = [];

  private camX = 0;
  private camY = 0;
  private shakeTimer = 0;
  private shakeMagnitude = 0;
  private hitstopTimer = 0;
  private time = 0;
  private lastFrame = 0;
  private fps = 60;
  private fpsAccum = 0;
  private fpsCount = 0;
  private lastInput: InputSnapshot | null = null;

  private stats: RunStats = {
    elapsedTime: 0,
    enemiesDefeated: 0,
    damageDealt: 0,
    healsUsed: 0,
    ultimatesUsed: 0,
    loreFound: 0,
  };

  constructor(canvas: HTMLCanvasElement, uiRoot: HTMLElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not initialize 2D canvas context');
    this.ctx = context;

    this.settings = this.loadSettings();
    this.save = this.loadSave();
    this.audio = new SoundEngine(this.settings);
    this.input = new InputManager(canvas, this.settings);
    this.level = buildLevel('lava');
    this.player.reset(this.level.spawn, true);

    this.ui = new GameUI(uiRoot, {
      onStartNewGame: () => {
        this.audio.unlock();
        this.stats = {
          elapsedTime: 0,
          enemiesDefeated: 0,
          damageDealt: 0,
          healsUsed: 0,
          ultimatesUsed: 0,
          loreFound: 0,
        };
        this.introIndex = 0;
        this.screen = 'intro_story';
        this.ui.invalidateMenu();
      },
      onSelectZone: (biome) => {
        this.audio.unlock();
        this.player.ultCharge = 35;
        this.startZone(biome, true);
      },
      onNextIntro: () => {
        this.audio.unlock();
        if (this.introIndex < INTRO_STORY.length - 1) {
          this.introIndex += 1;
          this.ui.invalidateMenu();
        } else {
          this.player.ultCharge = 35;
          this.startZone('lava', true);
        }
      },
      onSkipIntro: () => {
        this.audio.unlock();
        this.player.ultCharge = 35;
        this.startZone('lava', true);
      },
      onResume: () => {
        this.screen = 'playing';
        this.ui.invalidateMenu();
      },
      onRespawnCheckpoint: () => {
        this.projectiles.length = 0;
        this.slashArcs.length = 0;
        this.ultWaves.length = 0;
        this.player.reset(this.player.spawnPoint, true);
        this.screen = 'playing';
        this.ui.invalidateMenu();
      },
      onRestartZone: () => {
        this.startZone(this.level.biome, true);
      },
      onReturnToMenu: () => {
        this.screen = 'start_menu';
        this.ui.closeLore();
        this.ui.invalidateMenu();
      },
      onCloseLore: () => {
        this.ui.closeLore();
      },
      onUpdateSettings: (next) => {
        this.settings = next;
        this.audio.updateSettings(next);
        this.input.updateSettings(next);
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
        this.ui.invalidateMenu();
      },
    });

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  private loadSettings(): GameSettings {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        return {
          masterVolume: 0.7,
          musicEnabled: true,
          sfxEnabled: true,
          screenShake: true,
          showFps: false,
          runToggleMode: false,
          ...JSON.parse(raw),
        };
      }
    } catch {
      // ignore storage errors
    }
    return {
      masterVolume: 0.7,
      musicEnabled: true,
      sfxEnabled: true,
      screenShake: true,
      showFps: false,
      runToggleMode: false,
    };
  }

  private loadSave(): SaveProgress {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return {
      unlockedBiomes: ['lava'],
      currentBiome: 'lava',
      discoveredLore: [],
      enemiesDefeated: 0,
      bestClearTimeSec: null,
    };
  }

  private persistSave(): void {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.save));
    } catch {
      // ignore
    }
  }

  private resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  start(): void {
    this.lastFrame = performance.now();
    const tick = (now: number) => {
      const rawDt = Math.min(0.05, (now - this.lastFrame) / 1000);
      this.lastFrame = now;
      this.update(rawDt);
      this.render(rawDt);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  private startZone(biome: BiomeId, fullHeal: boolean): void {
    this.level = buildLevel(biome);
    this.pickups.length = 0;
    this.projectiles.length = 0;
    this.slashArcs.length = 0;
    this.ultWaves.length = 0;
    this.particles.clear();
    this.player.reset(this.level.spawn, fullHeal);
    this.camX = Math.max(0, this.player.x - window.innerWidth * 0.35);
    this.camY = Math.max(0, this.player.y - window.innerHeight * 0.55);
    this.screen = 'playing';
    this.audio.setBiomeAmbience(biome, false);
    this.ui.closeLore();
    this.ui.showZoneBanner(biome);
    this.ui.invalidateMenu();

    if (!this.save.unlockedBiomes.includes(biome)) {
      this.save.unlockedBiomes.push(biome);
    }
    this.save.currentBiome = biome;
    this.persistSave();
  }

  private addCameraShake(amt: number): void {
    if (!this.settings.screenShake) return;
    this.shakeMagnitude = Math.max(this.shakeMagnitude, amt);
    this.shakeTimer = Math.max(this.shakeTimer, 0.2);
  }

  private update(dt: number): void {
    this.time += dt;

    // FPS tracking
    this.fpsAccum += dt;
    this.fpsCount += 1;
    if (this.fpsAccum >= 0.4) {
      this.fps = Math.round(this.fpsCount / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsCount = 0;
    }

    const viewW = window.innerWidth;
    const viewH = window.innerHeight;
    const input = this.input.poll(this.camX, this.camY, this.player.center, this.player.facing);
    this.lastInput = input;

    // Ambient menu background animation
    if (this.screen !== 'playing') {
      this.particles.spawnAmbient(this.level.biome, this.camX, this.camY, viewW, viewH, dt);
      this.particles.update(dt);
      this.ui.render(
        dt,
        this.screen,
        this.introIndex,
        this.player,
        this.level,
        input.activeDevice,
        input.gamepadName,
        this.settings,
        this.save,
        this.stats,
        this.fps
      );
      return;
    }

    // Handle Pause / Lore Close
    if (input.pausePressed) {
      if (this.ui.hasLoreOpen()) {
        this.ui.closeLore();
      } else {
        this.screen = 'paused';
        this.ui.invalidateMenu();
      }
      return;
    }

    if (this.ui.hasLoreOpen()) {
      if (input.interactPressed) {
        this.ui.closeLore();
      }
      this.ui.render(
        dt,
        this.screen,
        this.introIndex,
        this.player,
        this.level,
        input.activeDevice,
        input.gamepadName,
        this.settings,
        this.save,
        this.stats,
        this.fps
      );
      return;
    }

    this.ui.updateBanner(dt);
    this.stats.elapsedTime += dt;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    // 1. Update Moving Platforms & Timed Laser Hazards
    for (const p of this.level.platforms) {
      if (p.kind === 'moving' && p.baseX !== undefined && p.baseY !== undefined) {
        const prevX = p.x;
        const prevY = p.y;
        const osc = Math.sin(this.time * (p.moveSpeed ?? 1.5) + (p.phase ?? 0));
        if (p.moveAxis === 'x') p.x = p.baseX + osc * (p.moveRange ?? 100);
        if (p.moveAxis === 'y') p.y = p.baseY + osc * (p.moveRange ?? 100);
        p.dx = p.x - prevX;
        p.dy = p.y - prevY;
      }
    }

    for (const h of this.level.hazards) {
      if (h.kind === 'laser_beam' && h.cycleTime) {
        const t = (this.time + (h.offset ?? 0)) % h.cycleTime;
        h.isActive = t < (h.activeTime ?? h.cycleTime * 0.5);
      } else {
        h.isActive = true;
      }
    }

    // 2. Update Player
    this.player.update(
      dt,
      input,
      this.level.platforms,
      this.level.biome,
      this.particles,
      this.audio,
      this.slashArcs,
      this.projectiles,
      this.ultWaves,
      {
        healUsed: () => {
          this.stats.healsUsed += 1;
        },
        ultUsed: () => {
          this.stats.ultimatesUsed += 1;
          this.hitstopTimer = 0.055;
        },
        cameraShake: (amt) => this.addCameraShake(amt),
      }
    );

    // Thermal / Updraft Vents
    for (const v of this.level.vents) {
      if (
        this.player.x + this.player.w > v.x &&
        this.player.x < v.x + v.w &&
        this.player.y + this.player.h > v.y &&
        this.player.y < v.y + v.h
      ) {
        this.player.vy = Math.min(this.player.vy, v.boostVy * 0.65);
        this.player.vy -= 1800 * dt;
        if (this.player.vy < v.boostVy) this.player.vy = v.boostVy;
        this.player.jumpsLeft = Math.max(this.player.jumpsLeft, 1);
      }
    }

    // 3. Update Enemies
    const activeBoss = this.level.enemies.find((e) => e.isBoss && e.hp > 0 && e.bossTriggered);
    this.audio.setBiomeAmbience(this.level.biome, !!activeBoss);

    updateEnemies(
      dt,
      this.level.enemies,
      this.player,
      this.level.platforms,
      this.projectiles,
      this.particles,
      this.audio,
      (amt) => this.addCameraShake(amt)
    );

    // 4. Resolve SlashArc Hits
    for (let i = this.slashArcs.length - 1; i >= 0; i--) {
      const s = this.slashArcs[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.slashArcs.splice(i, 1);
        continue;
      }
      const dmg = s.isPlunge ? 50 : s.isAerial ? 30 : s.comboStep === 3 ? 42 : 26;
      for (const e of this.level.enemies) {
        if (e.hp <= 0) continue;
        const ecx = e.x + e.w / 2;
        const ecy = e.y + e.h / 2;
        if (Math.hypot(ecx - s.x, ecy - s.y) <= s.radius + Math.max(e.w, e.h) * 0.45) {
          if (e.hitFlash <= 0.02) {
            const killed = damageEnemy(
              e,
              dmg,
              s.facing,
              { x: s.x, y: s.y },
              true,
              this.particles,
              this.audio,
              this.pickups,
              this.player
            );
            this.stats.damageDealt += dmg;
            if (killed) {
              this.stats.enemiesDefeated += 1;
              this.save.enemiesDefeated += 1;
            }
            this.hitstopTimer = s.isPlunge || s.comboStep === 3 ? 0.045 : 0.025;
            this.addCameraShake(s.isPlunge ? 8 : 4);
          }
        }
      }
    }

    // 5. Resolve Ultimate Wave Hits (damages enemies & clears enemy projectiles!)
    for (let i = this.ultWaves.length - 1; i >= 0; i--) {
      const u = this.ultWaves[i];
      u.life -= dt;
      if (u.life <= 0) {
        this.ultWaves.splice(i, 1);
        continue;
      }
      const progress = 1 - u.life / u.maxLife;
      u.radius = 25 + progress * (u.maxRadius - 25);

      for (const e of this.level.enemies) {
        if (e.hp <= 0 || u.hitIds.has(e.id)) continue;
        const ecx = e.x + e.w / 2;
        const ecy = e.y + e.h / 2;
        if (Math.hypot(ecx - u.x, ecy - u.y) <= u.radius + 30) {
          u.hitIds.add(e.id);
          const dmg = 145;
          const killed = damageEnemy(
            e,
            dmg,
            ecx >= u.x ? 1 : -1,
            { x: u.x, y: u.y },
            true,
            this.particles,
            this.audio,
            this.pickups,
            this.player
          );
          this.stats.damageDealt += dmg;
          if (killed) {
            this.stats.enemiesDefeated += 1;
            this.save.enemiesDefeated += 1;
          }
        }
      }

      for (let j = this.projectiles.length - 1; j >= 0; j--) {
        const pr = this.projectiles[j];
        if (pr.owner === 'enemy' && Math.hypot(pr.x - u.x, pr.y - u.y) <= u.radius) {
          this.particles.burst(pr.x, pr.y, 4, '#fde047', 90);
          this.projectiles.splice(j, 1);
        }
      }
    }

    // 6. Update Projectiles
    this.updateProjectiles(dt);

    // 7. Enemy Body Contact & Hazard Damage
    for (const e of this.level.enemies) {
      if (e.hp <= 0) continue;
      if (
        this.player.x < e.x + e.w - 4 &&
        this.player.x + this.player.w > e.x + 4 &&
        this.player.y < e.y + e.h - 4 &&
        this.player.y + this.player.h > e.y + 4
      ) {
        // Plunging onto an enemy damages them & bounces player!
        if (this.player.isPlunging) {
          damageEnemy(
            e,
            48,
            this.player.facing,
            this.player.center,
            true,
            this.particles,
            this.audio,
            this.pickups,
            this.player
          );
          this.player.isPlunging = false;
          this.player.vy = -440;
          this.player.jumpsLeft = 1;
          this.addCameraShake(8);
        } else {
          const knock = this.player.center.x >= e.x + e.w / 2 ? 1 : -1;
          if (this.player.takeDamage(e.damage, knock, this.particles, this.audio)) {
            this.addCameraShake(7);
          }
        }
      }
    }

    for (const h of this.level.hazards) {
      if (!h.isActive) continue;
      if (
        this.player.x + this.player.w > h.x + 4 &&
        this.player.x < h.x + h.w - 4 &&
        this.player.y + this.player.h > h.y + 4 &&
        this.player.y < h.y + h.h - 4
      ) {
        const took = this.player.takeDamage(h.damage, -this.player.facing, this.particles, this.audio);
        if (took) {
          this.addCameraShake(8);
          if (h.kind === 'lava' || h.kind === 'thorns' || h.kind === 'electric') {
            this.player.vy = -540; // bounce out of pit!
          }
        }
      }
    }

    // Fall out of bounds safety
    if (this.player.y > this.level.height + 100) {
      this.player.takeDamage(25, 0, this.particles, this.audio);
      if (this.player.hp > 0) {
        this.player.x = this.player.spawnPoint.x;
        this.player.y = this.player.spawnPoint.y;
        this.player.vx = 0;
        this.player.vy = 0;
      }
    }

    // 8. Pickups
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.life -= dt;
      if (pk.life <= 0) {
        this.pickups.splice(i, 1);
        continue;
      }
      pk.vy = Math.min(600, pk.vy + 900 * dt);
      pk.x += pk.vx * dt;
      pk.y += pk.vy * dt;
      pk.vx *= 0.96;

      for (const p of this.level.platforms) {
        if (pk.x > p.x && pk.x < p.x + p.w && pk.y + 7 > p.y && pk.y - 7 < p.y + p.h && pk.vy > 0) {
          pk.y = p.y - 7;
          pk.vy = -pk.vy * 0.35;
        }
      }

      if (Math.hypot(pk.x - this.player.center.x, pk.y - this.player.center.y) < 34) {
        if (pk.kind === 'heal_orb') {
          if (this.player.healCharges < this.player.maxHealCharges) {
            this.player.healCharges += 1;
          } else {
            this.player.hp = Math.min(this.player.maxHp, this.player.hp + pk.value);
          }
        } else if (pk.kind === 'energy_orb') {
          this.player.energy = Math.min(this.player.maxEnergy, this.player.energy + pk.value);
        } else {
          this.player.ultCharge = Math.min(this.player.maxUltCharge, this.player.ultCharge + pk.value);
        }
        this.audio.playPickup();
        this.pickups.splice(i, 1);
      }
    }

    // 9. Checkpoints & Lore Terminals
    for (const cp of this.level.checkpoints) {
      if (!cp.activated && Math.hypot(cp.x - this.player.center.x, cp.y + 32 - this.player.center.y) < 56) {
        cp.activated = true;
        this.player.spawnPoint = { x: cp.x - 16, y: cp.y };
        this.player.hp = this.player.maxHp;
        this.player.healCharges = this.player.maxHealCharges;
        this.particles.ring(cp.x, cp.y + 24, '#4ade80', 22, 0.45);
        this.particles.addDamageNumber(cp.x, cp.y - 8, 'CHECKPOINT & HEALED', '#4ade80', 1.1);
        this.audio.playHeal();
      }
    }

    let nearestTerminal: LoreTerminal | null = null;
    for (const lt of this.level.loreTerminals) {
      if (Math.hypot(lt.x - this.player.center.x, lt.y + 30 - this.player.center.y) < 62) {
        nearestTerminal = lt;
        if (input.interactPressed) {
          if (!lt.read) {
            lt.read = true;
            this.stats.loreFound += 1;
          }
          this.ui.openLore(lt);
        }
      }
    }

    // 10. Boss & Portal Check
    const bossAlive = this.level.enemies.some((e) => e.isBoss && e.hp > 0);
    const portalUnlocked = !bossAlive;
    const pt = this.level.portal;
    if (
      portalUnlocked &&
      this.player.x + this.player.w > pt.x &&
      this.player.x < pt.x + pt.w &&
      this.player.y + this.player.h > pt.y &&
      this.player.y < pt.y + pt.h
    ) {
      if (pt.targetBiome === 'victory') {
        this.screen = 'victory';
        if (!this.save.bestClearTimeSec || this.stats.elapsedTime < this.save.bestClearTimeSec) {
          this.save.bestClearTimeSec = this.stats.elapsedTime;
        }
        this.persistSave();
        this.ui.invalidateMenu();
      } else {
        this.startZone(pt.targetBiome, true);
      }
      return;
    }

    // 11. Death check
    if (this.player.hp <= 0) {
      this.screen = 'dead';
      this.ui.invalidateMenu();
      return;
    }

    // 12. Camera Smooth Follow + Shake
    const targetCamX = this.player.center.x + this.player.facing * 90 - viewW * 0.45;
    const targetCamY = this.player.center.y - viewH * 0.56;
    this.camX += (targetCamX - this.camX) * Math.min(1, dt * 7);
    this.camY += (targetCamY - this.camY) * Math.min(1, dt * 6);
    this.camX = Math.max(0, Math.min(this.level.width - viewW, this.camX));
    this.camY = Math.max(0, Math.min(this.level.height - viewH, this.camY));

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.shakeTimer <= 0) this.shakeMagnitude = 0;
    }

    this.particles.spawnAmbient(this.level.biome, this.camX, this.camY, viewW, viewH, dt);
    this.particles.update(dt);

    this.ui.render(
      dt,
      this.screen,
      this.introIndex,
      this.player,
      this.level,
      input.activeDevice,
      input.gamepadName,
      this.settings,
      this.save,
      this.stats,
      this.fps
    );

    // Keep nearestTerminal reference available in render
    this._nearestTerminal = nearestTerminal;
  }

  private _nearestTerminal: LoreTerminal | null = null;

  private updateProjectiles(dt: number): void {
    const pc = this.player.center;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      if (pr.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (pr.gravity) {
        pr.vy += pr.gravity * dt;
      }
      if (pr.homing && pr.owner === 'enemy') {
        const ang = Math.atan2(pc.y - pr.y, pc.x - pr.x);
        const speed = Math.hypot(pr.vx, pr.vy);
        pr.vx += (Math.cos(ang) * speed - pr.vx) * Math.min(1, dt * 2.2);
        pr.vy += (Math.sin(ang) * speed - pr.vy) * Math.min(1, dt * 2.2);
      }

      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      // Solid platform hit
      let hitWall = false;
      if (pr.kind !== 'inferno_wave') {
        for (const p of this.level.platforms) {
          if (p.kind === 'oneway' || p.kind === 'neon_platform') continue;
          if (pr.x > p.x && pr.x < p.x + p.w && pr.y > p.y && pr.y < p.y + p.h) {
            hitWall = true;
            break;
          }
        }
      }
      if (hitWall) {
        this.particles.burst(pr.x, pr.y, 5, pr.color, 100, { gravity: 120 });
        this.projectiles.splice(i, 1);
        continue;
      }

      if (pr.owner === 'player') {
        for (const e of this.level.enemies) {
          if (e.hp <= 0 || pr.hitIds.has(e.id)) continue;
          if (
            pr.x + pr.radius > e.x &&
            pr.x - pr.radius < e.x + e.w &&
            pr.y + pr.radius > e.y &&
            pr.y - pr.radius < e.y + e.h
          ) {
            pr.hitIds.add(e.id);
            const killed = damageEnemy(
              e,
              pr.damage,
              pr.vx >= 0 ? 1 : -1,
              { x: pr.x, y: pr.y },
              pr.kind === 'charged_thorn',
              this.particles,
              this.audio,
              this.pickups,
              this.player
            );
            this.stats.damageDealt += pr.damage;
            if (killed) {
              this.stats.enemiesDefeated += 1;
              this.save.enemiesDefeated += 1;
            }
            pr.pierce -= 1;
            if (pr.pierce <= 0) {
              this.projectiles.splice(i, 1);
              break;
            }
          }
        }
      } else {
        // Enemy projectile vs Player
        if (
          pr.x + pr.radius > this.player.x &&
          pr.x - pr.radius < this.player.x + this.player.w &&
          pr.y + pr.radius > this.player.y &&
          pr.y - pr.radius < this.player.y + this.player.h
        ) {
          if (
            this.player.takeDamage(
              pr.damage,
              pr.vx >= 0 ? 1 : -1,
              this.particles,
              this.audio
            )
          ) {
            this.addCameraShake(6);
            this.projectiles.splice(i, 1);
          }
        }
      }
    }
  }

  private render(_dt: number): void {
    const viewW = window.innerWidth;
    const viewH = window.innerHeight;
    const sx =
      this.shakeTimer > 0 ? (Math.random() - 0.5) * 2 * this.shakeMagnitude : 0;
    const sy =
      this.shakeTimer > 0 ? (Math.random() - 0.5) * 2 * this.shakeMagnitude : 0;

    const input = this.lastInput ?? this.input.poll(this.camX, this.camY, this.player.center, this.player.facing);
    const bossAlive = this.level.enemies.some((e) => e.isBoss && e.hp > 0);

    this.renderer.render(
      this.ctx,
      viewW,
      viewH,
      this.camX + sx,
      this.camY + sy,
      this.time,
      this.level,
      this.player,
      this.pickups,
      this.projectiles,
      this.slashArcs,
      this.ultWaves,
      this.particles,
      input,
      !bossAlive,
      this._nearestTerminal
    );
  }
}
