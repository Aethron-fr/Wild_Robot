import { SoundEngine } from './audio';
import { ParticleSystem } from './particles';
import { Player } from './player';
import { Enemy, EnemyKind, Pickup, Platform, Projectile } from './types';

let enemyIdCounter = 1;

export function createEnemy(
  kind: EnemyKind,
  x: number,
  y: number,
  patrolMinX: number,
  patrolMaxX: number
): Enemy {
  const specs: Record<
    EnemyKind,
    { name: string; w: number; h: number; hp: number; damage: number; isBoss: boolean; shielded?: boolean }
  > = {
    // Lava
    magma_crawler: { name: 'Magma Crawler', w: 40, h: 28, hp: 55, damage: 16, isBoss: false },
    cinder_drone: { name: 'Cinder Drone', w: 34, h: 32, hp: 45, damage: 14, isBoss: false },
    obsidian_golem: { name: 'Obsidian Golem', w: 48, h: 56, hp: 105, damage: 24, isBoss: false },
    boss_pyroclast: { name: 'PYROCLAST CORE WARDEN', w: 74, h: 86, hp: 520, damage: 24, isBoss: true },
    // Jungle
    bramble_hopper: { name: 'Bramble Hopper', w: 34, h: 34, hp: 52, damage: 16, isBoss: false },
    spore_tortoise: { name: 'Spore Tortoise', w: 44, h: 34, hp: 90, damage: 20, isBoss: false },
    canopy_wasp: { name: 'Canopy Wasp', w: 36, h: 30, hp: 48, damage: 15, isBoss: false },
    boss_overgrowth: { name: 'OVERGROWTH SENTINEL', w: 72, h: 82, hp: 620, damage: 25, isBoss: true },
    // City
    riot_enforcer: { name: 'Riot Enforcer', w: 38, h: 52, hp: 95, damage: 18, isBoss: false, shielded: true },
    neon_striker: { name: 'Neon Striker', w: 36, h: 32, hp: 58, damage: 22, isBoss: false },
    scrap_hound: { name: 'Scrap Hound', w: 46, h: 30, hp: 68, damage: 20, isBoss: false },
    boss_city_warden: { name: 'APEX CITY WARDEN', w: 78, h: 78, hp: 720, damage: 26, isBoss: true },
    // Hell's Lab
    infernal_turret: { name: 'Infernal Turret', w: 38, h: 42, hp: 85, damage: 20, isBoss: false },
    hellfire_biomech: { name: 'Hellfire Bio-Mech', w: 44, h: 56, hp: 125, damage: 26, isBoss: false },
    abyssal_overseer: { name: 'Abyssal Overseer', w: 44, h: 54, hp: 110, damage: 24, isBoss: false },
    boss_archon_ix: { name: "ARCHON-IX: HELL'S CORE", w: 88, h: 98, hp: 980, damage: 28, isBoss: true },
  };

  const s = specs[kind];
  return {
    id: `e_${enemyIdCounter++}`,
    kind,
    name: s.name,
    isBoss: s.isBoss,
    x,
    y,
    w: s.w,
    h: s.h,
    vx: 0,
    vy: 0,
    hp: s.hp,
    maxHp: s.hp,
    damage: s.damage,
    facing: -1,
    onGround: false,
    patrolMinX,
    patrolMaxX,
    homeX: x,
    homeY: y,
    aiState: 'patrol',
    stateTimer: 0.5 + Math.random() * 0.5,
    attackCooldown: 0.8 + Math.random() * 0.6,
    hitFlash: 0,
    stunTimer: 0,
    phase: 1,
    animTime: Math.random() * 10,
    shielded: s.shielded,
    bossTriggered: false,
  };
}

function isFlyingKind(kind: EnemyKind): boolean {
  return (
    kind === 'cinder_drone' ||
    kind === 'canopy_wasp' ||
    kind === 'neon_striker' ||
    kind === 'abyssal_overseer' ||
    kind === 'boss_city_warden' ||
    kind === 'boss_archon_ix'
  );
}

function spawnEnemyProj(
  projectiles: Projectile[],
  kind: Projectile['kind'],
  x: number,
  y: number,
  vx: number,
  vy: number,
  damage: number,
  opts?: { radius?: number; color?: string; glowColor?: string; gravity?: number; homing?: boolean; life?: number }
): void {
  const life = opts?.life ?? 2.6;
  projectiles.push({
    id: `ep_${Math.random().toString(36).slice(2)}`,
    owner: 'enemy',
    kind,
    x,
    y,
    vx,
    vy,
    radius: opts?.radius ?? 7,
    damage,
    life,
    maxLife: life,
    pierce: 1,
    hitIds: new Set(),
    color: opts?.color ?? '#fb923c',
    glowColor: opts?.glowColor ?? '#ef4444',
    gravity: opts?.gravity,
    homing: opts?.homing,
    trail: [],
  });
}

export function damageEnemy(
  enemy: Enemy,
  amount: number,
  knockX: number,
  fromPos: { x: number; y: number },
  isMeleeOrUlt: boolean,
  particles: ParticleSystem,
  audio: SoundEngine,
  pickups: Pickup[],
  player: Player
): boolean {
  if (enemy.hp <= 0) return false;

  // Riot Enforcer frontal shield check against non-charged ranged shots
  let finalDamage = amount;
  if (enemy.shielded && !isMeleeOrUlt) {
    const hittingFront = (fromPos.x - (enemy.x + enemy.w / 2)) * enemy.facing > 0;
    if (hittingFront) {
      finalDamage = Math.round(amount * 0.4);
      particles.burst(enemy.x + enemy.w / 2 + enemy.facing * 18, enemy.y + enemy.h / 2, 6, '#38bdf8', 120);
    }
  }

  enemy.hp = Math.max(0, enemy.hp - finalDamage);
  enemy.hitFlash = 0.14;
  if (!enemy.isBoss && enemy.kind !== 'infernal_turret') {
    enemy.vx += knockX * 140;
    if (enemy.onGround) enemy.vy = -120;
    enemy.stunTimer = Math.max(enemy.stunTimer, 0.12);
  }

  player.ultCharge = Math.min(player.maxUltCharge, player.ultCharge + (enemy.isBoss ? 5 : 8));
  player.energy = Math.min(player.maxEnergy, player.energy + 6);

  const cx = enemy.x + enemy.w / 2;
  const cy = enemy.y + enemy.h / 2;
  particles.burst(cx, cy, enemy.isBoss ? 10 : 7, '#fde047', 160);
  particles.addDamageNumber(cx, enemy.y - 6, finalDamage, finalDamage >= 45 ? '#fde047' : '#ffffff', finalDamage >= 45 ? 1.2 : 1);
  audio.playHit(finalDamage >= 40);

  if (enemy.hp <= 0) {
    particles.burst(cx, cy, enemy.isBoss ? 65 : 22, enemy.isBoss ? '#fde047' : '#fb923c', enemy.isBoss ? 360 : 210);
    particles.ring(cx, cy, enemy.isBoss ? '#fde047' : '#f87171', enemy.isBoss ? 35 : 16, enemy.isBoss ? 0.55 : 0.3);
    audio.playEnemyDeath(enemy.isBoss);

    // Drop loot orbs
    const dropCount = enemy.isBoss ? 8 : 2;
    for (let i = 0; i < dropCount; i++) {
      const r = Math.random();
      const kind: Pickup['kind'] =
        r < 0.42 ? 'heal_orb' : r < 0.78 ? 'energy_orb' : 'ult_crystal';
      pickups.push({
        id: `pk_${Math.random().toString(36).slice(2)}`,
        x: cx,
        y: cy,
        vx: (Math.random() - 0.5) * 200,
        vy: -180 - Math.random() * 140,
        kind,
        value: kind === 'heal_orb' ? 20 : 25,
        life: 18,
      });
    }
    return true;
  }
  return false;
}

export function updateEnemies(
  dt: number,
  enemies: Enemy[],
  player: Player,
  platforms: Platform[],
  projectiles: Projectile[],
  particles: ParticleSystem,
  audio: SoundEngine,
  cameraShake: (amt: number) => void
): void {
  const pc = player.center;

  for (const e of enemies) {
    if (e.hp <= 0) continue;

    e.animTime += dt;
    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
    if (e.attackCooldown > 0) e.attackCooldown = Math.max(0, e.attackCooldown - dt);
    if (e.stunTimer > 0) {
      e.stunTimer = Math.max(0, e.stunTimer - dt);
      moveEnemyPhysics(e, dt, platforms);
      continue;
    }

    const ecx = e.x + e.w / 2;
    const ecy = e.y + e.h / 2;
    const dx = pc.x - ecx;
    const dy = pc.y - ecy;
    const dist = Math.hypot(dx, dy);
    const aggroRange = e.isBoss ? 920 : 480;

    if (e.isBoss) {
      if (!e.bossTriggered && Math.abs(dx) < 620) {
        e.bossTriggered = true;
        audio.playBossRoar();
      }
      if (!e.bossTriggered) continue;
    }

    if (e.kind === 'infernal_turret') {
      // Stationary turret
      e.facing = dx >= 0 ? 1 : -1;
      e.aimAngle = Math.atan2(dy, dx);
      if (dist < 560 && e.attackCooldown <= 0) {
        e.attackCooldown = 1.65;
        for (let i = -1; i <= 1; i++) {
          const ang = e.aimAngle + i * 0.16;
          spawnEnemyProj(projectiles, 'hell_orb', ecx, ecy, Math.cos(ang) * 340, Math.sin(ang) * 340, e.damage, {
            color: '#f43f5e',
            glowColor: '#ef4444',
          });
        }
      }
      continue;
    }

    // Update boss phase
    if (e.isBoss) {
      const hpRatio = e.hp / e.maxHp;
      if (e.kind === 'boss_archon_ix') {
        e.phase = hpRatio < 0.32 ? 3 : hpRatio < 0.65 ? 2 : 1;
      } else {
        e.phase = hpRatio < 0.55 ? 2 : 1;
      }
    }

    if (e.isBoss) {
      updateBossAI(e, dt, dx, dy, dist, ecx, ecy, projectiles, particles, audio, cameraShake);
    } else if (dist > aggroRange && e.aiState === 'patrol') {
      // Standard patrol
      const patrolSpeed = e.kind === 'scrap_hound' ? 115 : 70;
      e.vx = e.facing * patrolSpeed;
      if (e.x <= e.patrolMinX) e.facing = 1;
      if (e.x + e.w >= e.patrolMaxX) e.facing = -1;
      if (isFlyingKind(e.kind)) {
        e.vy = Math.sin(e.animTime * 2.5) * 35;
      }
    } else {
      updateStandardEnemyAI(e, dt, dx, dy, dist, ecx, ecy, pc.x, pc.y, projectiles, particles, cameraShake);
    }

    moveEnemyPhysics(e, dt, platforms);
  }
}

function updateStandardEnemyAI(
  e: Enemy,
  dt: number,
  dx: number,
  dy: number,
  dist: number,
  ecx: number,
  ecy: number,
  pcX: number,
  pcY: number,
  projectiles: Projectile[],
  _particles: ParticleSystem,
  cameraShake: (amt: number) => void
): void {
  const dirToPlayer = dx >= 0 ? 1 : -1;
  e.stateTimer -= dt;

  switch (e.kind) {
    case 'magma_crawler': {
      e.facing = dirToPlayer;
      if (e.aiState === 'windup') {
        e.vx *= 0.8;
        if (e.stateTimer <= 0) {
          e.aiState = 'attack';
          e.stateTimer = 0.5;
          e.vx = e.facing * 320;
          // Lob an arcing magma glob
          spawnEnemyProj(projectiles, 'magma_glob', ecx, ecy - 8, e.facing * 260, -340, e.damage, {
            gravity: 650,
            color: '#fb923c',
            glowColor: '#fde047',
            radius: 8,
          });
        }
      } else if (e.aiState === 'attack') {
        if (e.stateTimer <= 0) {
          e.aiState = 'chase';
          e.attackCooldown = 1.6;
        }
      } else {
        e.vx = e.facing * 120;
        if (dist < 330 && e.attackCooldown <= 0) {
          e.aiState = 'windup';
          e.stateTimer = 0.4;
        }
      }
      break;
    }

    case 'cinder_drone': {
      e.facing = dirToPlayer;
      const hoverY = e.homeY - 70 + Math.sin(e.animTime * 3) * 20;
      const targetX = ecx + (dist > 220 ? dirToPlayer * 140 : -dirToPlayer * 80);
      e.vx += ((targetX - ecx) * 1.8 - e.vx) * Math.min(1, dt * 3);
      e.vy += ((hoverY - ecy) * 3 - e.vy) * Math.min(1, dt * 4);
      if (dist < 440 && e.attackCooldown <= 0) {
        e.attackCooldown = 1.75;
        const ang = Math.atan2(dy, dx);
        for (const spread of [-0.1, 0.1]) {
          spawnEnemyProj(
            projectiles,
            'cinder_bolt',
            ecx,
            ecy,
            Math.cos(ang + spread) * 320,
            Math.sin(ang + spread) * 320,
            e.damage,
            { color: '#fde047', glowColor: '#fb923c' }
          );
        }
      }
      break;
    }

    case 'obsidian_golem': {
      e.facing = dirToPlayer;
      if (e.aiState === 'windup') {
        e.vx = 0;
        if (e.stateTimer <= 0) {
          e.aiState = 'recover';
          e.stateTimer = 0.7;
          e.attackCooldown = 2.1;
          cameraShake(5);
          _particles.burst(ecx, e.y + e.h, 14, '#fb923c', 220);
          for (const d of [-1, 1] as const) {
            spawnEnemyProj(projectiles, 'inferno_wave', ecx + d * 20, e.y + e.h - 14, d * 290, 0, e.damage, {
              radius: 11,
              color: '#f97316',
              glowColor: '#ef4444',
              life: 1.2,
            });
          }
        }
      } else if (e.aiState === 'recover') {
        e.vx = 0;
        if (e.stateTimer <= 0) e.aiState = 'chase';
      } else {
        e.vx = dist > 65 ? e.facing * 85 : 0;
        if (dist < 260 && e.onGround && e.attackCooldown <= 0) {
          e.aiState = 'windup';
          e.stateTimer = 0.55;
        }
      }
      break;
    }

    case 'bramble_hopper': {
      e.facing = dirToPlayer;
      if (e.onGround && e.attackCooldown <= 0 && dist < 390) {
        e.vy = -450;
        e.vx = e.facing * 240;
        e.attackCooldown = 1.45;
        const ang = Math.atan2(dy, dx);
        spawnEnemyProj(projectiles, 'thorn_dart', ecx, ecy, Math.cos(ang) * 350, Math.sin(ang) * 350, e.damage, {
          color: '#84cc16',
          glowColor: '#4ade80',
        });
      } else if (e.onGround) {
        e.vx = e.facing * 90;
      }
      break;
    }

    case 'spore_tortoise': {
      if (e.aiState === 'windup') {
        e.vx = 0;
        if (e.stateTimer <= 0) {
          e.aiState = 'attack';
          e.stateTimer = 0.85;
          e.vx = dirToPlayer * 350;
          // Spore cloud burst
          for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2 + 0.4;
            spawnEnemyProj(projectiles, 'spore_cloud', ecx, ecy, Math.cos(a) * 140, Math.sin(a) * 140 - 40, e.damage * 0.75, {
              radius: 12,
              color: '#a3e635',
              glowColor: '#4ade80',
              life: 1.4,
            });
          }
        }
      } else if (e.aiState === 'attack') {
        if (e.stateTimer <= 0) {
          e.aiState = 'chase';
          e.attackCooldown = 1.9;
        }
      } else {
        e.facing = dirToPlayer;
        e.vx = e.facing * 75;
        if (dist < 260 && e.attackCooldown <= 0) {
          e.aiState = 'windup';
          e.stateTimer = 0.45;
        }
      }
      break;
    }

    case 'canopy_wasp': {
      e.facing = dirToPlayer;
      const targetX = pcX + Math.sin(e.animTime * 2) * 90;
      const targetY = pcY - 145 + Math.cos(e.animTime * 3) * 20;
      e.vx += ((targetX - ecx) * 2.2 - e.vx) * Math.min(1, dt * 3.5);
      e.vy += ((targetY - ecy) * 2.5 - e.vy) * Math.min(1, dt * 3.5);
      if (Math.abs(dx) < 120 && e.attackCooldown <= 0) {
        e.attackCooldown = 1.35;
        spawnEnemyProj(projectiles, 'acid_drop', ecx, ecy + 14, dx * 0.4, 80, e.damage, {
          gravity: 480,
          color: '#bef264',
          glowColor: '#65a30d',
          radius: 7,
        });
      }
      break;
    }

    case 'riot_enforcer': {
      e.facing = dirToPlayer;
      e.vx = dist > 190 ? e.facing * 105 : dist < 110 ? -e.facing * 80 : 0;
      if (dist < 440 && e.attackCooldown <= 0) {
        e.attackCooldown = 1.75;
        const ang = Math.atan2(dy, dx);
        for (let i = 0; i < 2; i++) {
          const spd = 380 + i * 70;
          spawnEnemyProj(projectiles, 'plasma_bolt', ecx + e.facing * 16, ecy - 4, Math.cos(ang) * spd, Math.sin(ang) * spd, e.damage, {
            color: '#38bdf8',
            glowColor: '#0ea5e9',
          });
        }
      }
      break;
    }

    case 'neon_striker': {
      e.facing = dirToPlayer;
      if (e.aiState === 'windup') {
        e.vx *= 0.85;
        e.vy *= 0.85;
        if (e.stateTimer <= 0) {
          e.aiState = 'chase';
          e.attackCooldown = 2.1;
          const ang = e.aimAngle ?? Math.atan2(dy, dx);
          spawnEnemyProj(projectiles, 'sniper_beam', ecx, ecy, Math.cos(ang) * 690, Math.sin(ang) * 690, e.damage, {
            radius: 6,
            color: '#f472b6',
            glowColor: '#ec4899',
            life: 1.2,
          });
        }
      } else {
        const hoverY = pcY - 120;
        e.vx += (((pcX - dirToPlayer * 210) - ecx) * 2 - e.vx) * Math.min(1, dt * 3);
        e.vy += ((hoverY - ecy) * 2.2 - e.vy) * Math.min(1, dt * 3);
        if (dist < 480 && e.attackCooldown <= 0) {
          e.aiState = 'windup';
          e.stateTimer = 0.65;
          e.aimAngle = Math.atan2(dy, dx);
        }
      }
      break;
    }

    case 'scrap_hound': {
      e.facing = dirToPlayer;
      if (e.aiState === 'windup') {
        e.vx *= 0.8;
        if (e.stateTimer <= 0) {
          e.aiState = 'attack';
          e.stateTimer = 0.55;
          e.vx = e.facing * 430;
          if (e.onGround) e.vy = -310;
        }
      } else if (e.aiState === 'attack') {
        if (e.stateTimer <= 0) {
          e.aiState = 'chase';
          e.attackCooldown = 1.25;
        }
      } else {
        e.vx = e.facing * 185;
        if (dist < 250 && e.onGround && e.attackCooldown <= 0) {
          e.aiState = 'windup';
          e.stateTimer = 0.3;
        }
      }
      break;
    }

    case 'hellfire_biomech': {
      e.facing = dirToPlayer;
      if (e.aiState === 'windup') {
        e.vx = 0;
        if (e.stateTimer <= 0) {
          e.aiState = 'attack';
          e.stateTimer = 0.45;
          e.vx = e.facing * 420;
          const ang = Math.atan2(dy, dx);
          for (const spread of [-0.22, 0, 0.22]) {
            spawnEnemyProj(projectiles, 'hell_orb', ecx, ecy - 6, Math.cos(ang + spread) * 350, Math.sin(ang + spread) * 350, e.damage * 0.8, {
              color: '#f43f5e',
              glowColor: '#ef4444',
            });
          }
        }
      } else if (e.aiState === 'attack') {
        if (e.stateTimer <= 0) {
          e.aiState = 'chase';
          e.attackCooldown = 1.4;
        }
      } else {
        e.vx = e.facing * 155;
        if (dist < 340 && e.attackCooldown <= 0) {
          e.aiState = 'windup';
          e.stateTimer = 0.35;
        }
      }
      break;
    }

    case 'abyssal_overseer': {
      e.facing = dirToPlayer;
      e.vy = Math.sin(e.animTime * 3.5) * 40;
      e.vx = (dist > 250 ? dirToPlayer * 110 : -dirToPlayer * 75);
      if (dist < 460 && e.attackCooldown <= 0) {
        e.attackCooldown = 1.9;
        // Blink / teleport burst + homing missile
        _particles.burst(ecx, ecy, 12, '#f43f5e', 160);
        spawnEnemyProj(projectiles, 'missile', ecx, ecy - 10, dirToPlayer * 220, -140, e.damage, {
          homing: true,
          color: '#fb7185',
          glowColor: '#ef4444',
          radius: 8,
          life: 2.8,
        });
      }
      break;
    }
  }
}

function updateBossAI(
  e: Enemy,
  dt: number,
  dx: number,
  dy: number,
  _dist: number,
  ecx: number,
  ecy: number,
  projectiles: Projectile[],
  particles: ParticleSystem,
  audio: SoundEngine,
  cameraShake: (amt: number) => void
): void {
  const dirToPlayer = dx >= 0 ? 1 : -1;
  e.facing = dirToPlayer;
  e.stateTimer -= dt;

  if (e.kind === 'boss_pyroclast') {
    if (e.aiState === 'windup') {
      e.vx *= 0.85;
      if (e.stateTimer <= 0) {
        e.aiState = 'attack';
        e.stateTimer = 0.65;
        const pattern = Math.random();
        if (pattern < 0.45) {
          // Slam + dual inferno waves
          e.vy = -340;
          e.vx = dirToPlayer * 320;
          cameraShake(8);
          for (const d of [-1, 1] as const) {
            spawnEnemyProj(projectiles, 'inferno_wave', ecx + d * 24, e.y + e.h - 14, d * (280 + e.phase * 60), 0, e.damage, {
              radius: 13,
              color: '#fb923c',
              glowColor: '#ef4444',
              life: 1.5,
            });
          }
        } else {
          // Magma eruption barrage
          const count = e.phase === 2 ? 5 : 3;
          for (let i = 0; i < count; i++) {
            const vx = (i - (count - 1) / 2) * 145 + dirToPlayer * 120;
            spawnEnemyProj(projectiles, 'magma_glob', ecx, ecy - 15, vx, -440 - Math.random() * 80, e.damage * 0.85, {
              gravity: 700,
              radius: 9,
              color: '#fde047',
              glowColor: '#f97316',
            });
          }
        }
      }
    } else if (e.aiState === 'attack') {
      if (e.stateTimer <= 0) {
        e.aiState = 'chase';
        e.attackCooldown = e.phase === 2 ? 0.95 : 1.35;
      }
    } else {
      e.vx = dirToPlayer * (120 + e.phase * 25);
      if (e.attackCooldown <= 0) {
        e.aiState = 'windup';
        e.stateTimer = 0.42;
      }
    }
  } else if (e.kind === 'boss_overgrowth') {
    if (e.aiState === 'windup') {
      e.vx *= 0.8;
      if (e.stateTimer <= 0) {
        e.aiState = 'attack';
        e.stateTimer = 0.7;
        const roll = Math.random();
        if (roll < 0.45 && e.onGround) {
          // Giant vine leap slam
          e.vy = -560;
          e.vx = dirToPlayer * 360;
          for (let i = -2; i <= 2; i++) {
            spawnEnemyProj(projectiles, 'thorn_dart', ecx, ecy, dirToPlayer * 300 + i * 70, -140 + Math.abs(i) * 40, e.damage * 0.75, {
              color: '#4ade80',
              glowColor: '#84cc16',
            });
          }
        } else {
          // Radial spore + thorn bloom
          const count = e.phase === 2 ? 8 : 6;
          for (let i = 0; i < count; i++) {
            const ang = (i / count) * Math.PI * 2;
            spawnEnemyProj(projectiles, 'spore_cloud', ecx, ecy, Math.cos(ang) * 210, Math.sin(ang) * 210, e.damage * 0.8, {
              radius: 11,
              color: '#a3e635',
              glowColor: '#22c55e',
              life: 1.8,
            });
          }
        }
      }
    } else if (e.aiState === 'attack') {
      if (e.stateTimer <= 0) {
        e.aiState = 'chase';
        e.attackCooldown = e.phase === 2 ? 0.9 : 1.3;
      }
    } else {
      e.vx = dirToPlayer * 145;
      if (e.attackCooldown <= 0) {
        e.aiState = 'windup';
        e.stateTimer = 0.4;
      }
    }
  } else if (e.kind === 'boss_city_warden') {
    // Hovering gunship boss
    const hoverX = e.homeX + Math.sin(e.animTime * 1.1) * 220;
    const hoverY = e.homeY - 120 + Math.cos(e.animTime * 2) * 32;
    e.vx += ((hoverX - ecx) * 2.2 - e.vx) * Math.min(1, dt * 3);
    e.vy += ((hoverY - ecy) * 2.5 - e.vy) * Math.min(1, dt * 3);

    if (e.attackCooldown <= 0) {
      e.attackCooldown = e.phase === 2 ? 1.05 : 1.45;
      const roll = Math.random();
      if (roll < 0.5) {
        const ang = Math.atan2(dy, dx);
        for (const off of [-0.18, 0, 0.18]) {
          spawnEnemyProj(projectiles, 'plasma_bolt', ecx, ecy + 10, Math.cos(ang + off) * 420, Math.sin(ang + off) * 420, e.damage * 0.8, {
            color: '#38bdf8',
            glowColor: '#f472b6',
          });
        }
      } else {
        // Homing missiles
        for (const side of [-1, 1]) {
          spawnEnemyProj(projectiles, 'missile', ecx + side * 26, ecy - 10, side * 160, -180, e.damage, {
            homing: true,
            radius: 9,
            color: '#f472b6',
            glowColor: '#38bdf8',
            life: 3.0,
          });
        }
      }
    }
  } else if (e.kind === 'boss_archon_ix') {
    // FINAL BOSS: ARCHON-IX
    const targetY = e.phase >= 2 ? e.homeY - 140 + Math.sin(e.animTime * 2.2) * 45 : e.homeY - 75 + Math.sin(e.animTime * 2.2) * 25;
    const targetX = e.homeX + Math.cos(e.animTime * (0.9 + e.phase * 0.25)) * 250;
    e.vx += ((targetX - ecx) * 2.4 - e.vx) * Math.min(1, dt * 3.5);
    e.vy += ((targetY - ecy) * 2.6 - e.vy) * Math.min(1, dt * 3.5);

    if (e.attackCooldown <= 0) {
      e.attackCooldown = e.phase === 3 ? 0.82 : e.phase === 2 ? 1.05 : 1.35;
      const roll = Math.random();
      if (roll < 0.38) {
        // Radial Hell Orb spiral
        const bolts = 6 + e.phase * 2;
        for (let i = 0; i < bolts; i++) {
          const ang = (i / bolts) * Math.PI * 2 + e.animTime;
          spawnEnemyProj(projectiles, 'hell_orb', ecx, ecy, Math.cos(ang) * 320, Math.sin(ang) * 320, e.damage * 0.78, {
            color: '#f43f5e',
            glowColor: '#fde047',
            radius: 8,
          });
        }
      } else if (roll < 0.72) {
        // Precision aimed sniper + spread
        const ang = Math.atan2(dy, dx);
        spawnEnemyProj(projectiles, 'sniper_beam', ecx, ecy, Math.cos(ang) * 650, Math.sin(ang) * 650, e.damage, {
          color: '#fde047',
          glowColor: '#ef4444',
          radius: 7,
          life: 1.4,
        });
        for (const s of [-0.24, 0.24]) {
          spawnEnemyProj(projectiles, 'hell_orb', ecx, ecy, Math.cos(ang + s) * 360, Math.sin(ang + s) * 360, e.damage * 0.8, {
            color: '#fb7185',
            glowColor: '#ef4444',
          });
        }
      } else {
        // Homing missiles + teleport flash
        particles.ring(ecx, ecy, '#ef4444', 30, 0.35);
        audio.playBossRoar();
        for (const s of [-1, 1]) {
          spawnEnemyProj(projectiles, 'missile', ecx + s * 32, ecy - 18, s * 190, -210, e.damage * 0.9, {
            homing: true,
            radius: 9,
            color: '#ef4444',
            glowColor: '#fde047',
            life: 3.1,
          });
        }
      }
    }
  }
}

function moveEnemyPhysics(e: Enemy, dt: number, platforms: Platform[]): void {
  const flying = isFlyingKind(e.kind);
  if (!flying) {
    e.vy = Math.min(900, e.vy + 1400 * dt);
  }

  e.x += e.vx * dt;
  for (const p of platforms) {
    if (p.kind === 'oneway' || p.kind === 'neon_platform') continue;
    if (e.x < p.x + p.w && e.x + e.w > p.x && e.y < p.y + p.h && e.y + e.h > p.y) {
      if (e.vx > 0) {
        e.x = p.x - e.w;
        e.vx = 0;
        e.facing = -1;
      } else if (e.vx < 0) {
        e.x = p.x + p.w;
        e.vx = 0;
        e.facing = 1;
      }
    }
  }

  const prevBottom = e.y + e.h;
  e.y += e.vy * dt;
  e.onGround = false;
  if (!flying) {
    for (const p of platforms) {
      if (p.kind === 'oneway' || p.kind === 'neon_platform') {
        if (
          e.vy >= 0 &&
          prevBottom <= p.y + 10 &&
          e.x + e.w > p.x &&
          e.x < p.x + p.w &&
          e.y + e.h >= p.y &&
          e.y + e.h <= p.y + p.h + 12
        ) {
          e.y = p.y - e.h;
          e.vy = 0;
          e.onGround = true;
        }
        continue;
      }
      if (e.x < p.x + p.w && e.x + e.w > p.x && e.y < p.y + p.h && e.y + e.h > p.y) {
        if (e.vy > 0) {
          e.y = p.y - e.h;
          e.vy = 0;
          e.onGround = true;
        } else if (e.vy < 0) {
          e.y = p.y + p.h;
          e.vy = 0;
        }
      }
    }
  }
}
