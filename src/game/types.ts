export type BiomeId = 'lava' | 'jungle' | 'city' | 'hell_lab';

export type ScreenState =
  | 'start_menu'
  | 'intro_story'
  | 'playing'
  | 'paused'
  | 'dead'
  | 'victory';

export type InputDevice = 'keyboard_mouse' | 'gamepad';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type PlatformKind =
  | 'solid'
  | 'oneway'
  | 'moving'
  | 'moss_circuit'
  | 'neon_platform'
  | 'lab_grate'
  | 'obsidian';

export interface Platform extends Rect {
  kind: PlatformKind;
  // Optional moving platform motion
  moveAxis?: 'x' | 'y';
  moveRange?: number;
  moveSpeed?: number;
  phase?: number;
  baseX?: number;
  baseY?: number;
  dx?: number;
  dy?: number;
}

export type HazardKind = 'lava' | 'thorns' | 'electric' | 'laser_beam';

export interface Hazard extends Rect {
  kind: HazardKind;
  damage: number;
  // For timed laser_beam in Hell's Lab
  cycleTime?: number;
  activeTime?: number;
  offset?: number;
  isActive?: boolean;
}

export interface ThermalVent extends Rect {
  boostVy: number;
}

export interface Checkpoint {
  id: string;
  x: number;
  y: number;
  activated: boolean;
  label: string;
}

export interface LoreTerminal {
  id: string;
  x: number;
  y: number;
  title: string;
  speaker: string;
  text: string;
  read: boolean;
}

export interface Pickup {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: 'heal_orb' | 'energy_orb' | 'ult_crystal';
  value: number;
  life: number;
}

export type EnemyKind =
  // Lava Caverns
  | 'magma_crawler'
  | 'cinder_drone'
  | 'obsidian_golem'
  | 'boss_pyroclast'
  // Verdant Jungle
  | 'bramble_hopper'
  | 'spore_tortoise'
  | 'canopy_wasp'
  | 'boss_overgrowth'
  // Abandoned City
  | 'riot_enforcer'
  | 'neon_striker'
  | 'scrap_hound'
  | 'boss_city_warden'
  // Advanced Hell's Lab
  | 'infernal_turret'
  | 'hellfire_biomech'
  | 'abyssal_overseer'
  | 'boss_archon_ix';

export interface Enemy {
  id: string;
  kind: EnemyKind;
  name: string;
  isBoss: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  damage: number;
  facing: 1 | -1;
  onGround: boolean;
  patrolMinX: number;
  patrolMaxX: number;
  homeX: number;
  homeY: number;
  aiState: 'idle' | 'patrol' | 'chase' | 'windup' | 'attack' | 'recover' | 'special';
  stateTimer: number;
  attackCooldown: number;
  hitFlash: number;
  stunTimer: number;
  phase: number; // Boss phase 1, 2, 3
  animTime: number;
  shielded?: boolean;
  aimAngle?: number;
  bossTriggered?: boolean;
}

export interface Projectile {
  id: string;
  owner: 'player' | 'enemy';
  kind:
    | 'solar_thorn'
    | 'charged_thorn'
    | 'magma_glob'
    | 'cinder_bolt'
    | 'thorn_dart'
    | 'spore_cloud'
    | 'acid_drop'
    | 'plasma_bolt'
    | 'sniper_beam'
    | 'missile'
    | 'hell_orb'
    | 'inferno_wave';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  maxLife: number;
  pierce: number;
  hitIds: Set<string>;
  color: string;
  glowColor: string;
  gravity?: number;
  homing?: boolean;
  trail?: Vec2[];
}

export interface SlashArc {
  x: number;
  y: number;
  angle: number;
  radius: number;
  life: number;
  maxLife: number;
  comboStep: number;
  isAerial: boolean;
  isPlunge: boolean;
  facing: 1 | -1;
}

export interface UltimateWave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  hitIds: Set<string>;
}

export interface BiomeTheme {
  id: BiomeId;
  name: string;
  subtitle: string;
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  ambientLight: string;
  accentColor: string;
  groundColor: string;
  groundTrim: string;
  hazardColor: string;
}

export interface ZonePortal {
  x: number;
  y: number;
  w: number;
  h: number;
  targetBiome: BiomeId | 'victory';
  label: string;
  lockedByBoss: boolean;
}

export interface LevelData {
  biome: BiomeId;
  width: number;
  height: number;
  spawn: Vec2;
  theme: BiomeTheme;
  platforms: Platform[];
  hazards: Hazard[];
  vents: ThermalVent[];
  checkpoints: Checkpoint[];
  loreTerminals: LoreTerminal[];
  enemies: Enemy[];
  portal: ZonePortal;
  bossTriggerX: number;
  bossIntroQuote: string;
}

export interface InputSnapshot {
  moveX: number; // -1..1 analog or digital
  moveY: number; // -1..1
  walkHeld: boolean; // shift/dash-run toggle or hold
  dashRunActive: boolean;
  jumpPressed: boolean;
  jumpHeld: boolean;
  evadeDashPressed: boolean;
  meleePressed: boolean;
  rangedPressed: boolean;
  rangedHeld: boolean;
  ultimatePressed: boolean;
  healPressed: boolean;
  healHeld: boolean;
  interactPressed: boolean;
  pausePressed: boolean;
  aimWorld: Vec2;
  aimDir: Vec2;
  usingMouseAim: boolean;
  activeDevice: InputDevice;
  gamepadConnected: boolean;
  gamepadName: string;
}

export interface GameSettings {
  masterVolume: number;
  musicEnabled: boolean;
  sfxEnabled: boolean;
  screenShake: boolean;
  showFps: boolean;
  runToggleMode: boolean; // false = hold Shift/LB to Dash Run, true = press to toggle Walk/Dash Run
}

export interface SaveProgress {
  unlockedBiomes: BiomeId[];
  currentBiome: BiomeId;
  discoveredLore: string[];
  enemiesDefeated: number;
  bestClearTimeSec: number | null;
}

export interface RunStats {
  elapsedTime: number;
  enemiesDefeated: number;
  damageDealt: number;
  healsUsed: number;
  ultimatesUsed: number;
  loreFound: number;
}
