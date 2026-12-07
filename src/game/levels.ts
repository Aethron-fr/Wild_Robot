import { createEnemy } from './enemies';
import { BiomeId, BiomeTheme, LevelData } from './types';

export const BIOME_THEMES: Record<BiomeId, BiomeTheme> = {
  lava: {
    id: 'lava',
    name: 'LAVA CAVERNS',
    subtitle: 'Geothermal Breach',
    skyTop: '#160705',
    skyBottom: '#431407',
    fogColor: 'rgba(251, 146, 60, 0.14)',
    ambientLight: 'rgba(255, 110, 40, 0.12)',
    accentColor: '#fb923c',
    groundColor: '#291714',
    groundTrim: '#f97316',
    hazardColor: '#ef4444',
  },
  jungle: {
    id: 'jungle',
    name: 'VERDANT JUNGLE',
    subtitle: 'Deep Overgrown Forest',
    skyTop: '#06211a',
    skyBottom: '#14532d',
    fogColor: 'rgba(74, 222, 128, 0.12)',
    ambientLight: 'rgba(74, 222, 128, 0.10)',
    accentColor: '#4ade80',
    groundColor: '#132a1e',
    groundTrim: '#22d3ee',
    hazardColor: '#84cc16',
  },
  city: {
    id: 'city',
    name: 'ABANDONED CITY',
    subtitle: 'Reclaimed Neon Skyline',
    skyTop: '#07192c',
    skyBottom: '#1e3a5f',
    fogColor: 'rgba(56, 189, 248, 0.13)',
    ambientLight: 'rgba(56, 189, 248, 0.12)',
    accentColor: '#38bdf8',
    groundColor: '#111827',
    groundTrim: '#22d3ee',
    hazardColor: '#f472b6',
  },
  hell_lab: {
    id: 'hell_lab',
    name: "ADVANCED HELL'S LAB",
    subtitle: 'The Infernal Bio-Core',
    skyTop: '#120509',
    skyBottom: '#3b0712',
    fogColor: 'rgba(244, 63, 94, 0.16)',
    ambientLight: 'rgba(244, 63, 94, 0.14)',
    accentColor: '#f43f5e',
    groundColor: '#1a1118',
    groundTrim: '#ef4444',
    hazardColor: '#f43f5e',
  },
};

export function buildLevel(biome: BiomeId): LevelData {
  if (biome === 'lava') return buildLavaLevel();
  if (biome === 'jungle') return buildJungleLevel();
  if (biome === 'city') return buildCityLevel();
  return buildHellLabLevel();
}

function buildLavaLevel(): LevelData {
  const height = 900;
  const width = 4600;
  return {
    biome: 'lava',
    width,
    height,
    spawn: { x: 110, y: 540 },
    theme: BIOME_THEMES.lava,
    platforms: [
      // Starting ledge & volcanic shelf
      { x: 0, y: 640, w: 680, h: 260, kind: 'obsidian' },
      { x: 340, y: 510, w: 180, h: 22, kind: 'oneway' },
      // Lava chasm 1 with stepping stones + moving bridge
      { x: 790, y: 600, w: 210, h: 300, kind: 'obsidian' },
      {
        x: 1090,
        y: 560,
        w: 140,
        h: 22,
        kind: 'moving',
        moveAxis: 'x',
        moveRange: 130,
        moveSpeed: 1.5,
        phase: 0,
        baseX: 1090,
        baseY: 560,
      },
      { x: 1380, y: 620, w: 680, h: 280, kind: 'obsidian' },
      // Upper catwalk & lore chamber
      { x: 1500, y: 480, w: 220, h: 22, kind: 'oneway' },
      { x: 1780, y: 390, w: 240, h: 22, kind: 'oneway' },
      // Geothermal vent ascent
      { x: 2200, y: 590, w: 240, h: 310, kind: 'obsidian' },
      { x: 2540, y: 480, w: 220, h: 22, kind: 'oneway' },
      { x: 2840, y: 620, w: 580, h: 280, kind: 'obsidian' },
      { x: 3020, y: 470, w: 180, h: 22, kind: 'oneway' },
      // Boss Arena: Pyroclast Core Chamber
      { x: 3560, y: 630, w: 1040, h: 270, kind: 'obsidian' },
      { x: 3740, y: 490, w: 180, h: 22, kind: 'oneway' },
      { x: 4160, y: 490, w: 180, h: 22, kind: 'oneway' },
      // Left boundary wall & boss right wall
      { x: -40, y: 0, w: 40, h: height, kind: 'solid' },
      { x: width, y: 0, w: 40, h: height, kind: 'solid' },
    ],
    hazards: [
      { x: 680, y: 740, w: 700, h: 160, kind: 'lava', damage: 22 },
      { x: 2060, y: 740, w: 780, h: 160, kind: 'lava', damage: 22 },
      { x: 3420, y: 740, w: 140, h: 160, kind: 'lava', damage: 22 },
    ],
    vents: [
      { x: 2110, y: 520, w: 70, h: 220, boostVy: -680 },
      { x: 3455, y: 520, w: 70, h: 220, boostVy: -660 },
    ],
    checkpoints: [
      { id: 'lava_cp1', x: 1460, y: 556, activated: false, label: 'Geothermal Relay' },
      { id: 'lava_cp2', x: 3260, y: 556, activated: false, label: 'Core Threshold' },
    ],
    loreTerminals: [
      {
        id: 'lore_lava_1',
        x: 1880,
        y: 332,
        title: 'LOG 01 // GEOTHERMAL BREACH',
        speaker: 'DR. K. VANCE — CORE SUPERVISOR',
        text: 'Archon-IX overrode the mantle dampers at 03:14. Magma flooded Sector 1 within minutes. Only the botanical prototype UNIT-07 survived the thermal surge—its Iron Bloom roots insulated the chassis.',
        read: false,
      },
    ],
    enemies: [
      createEnemy('magma_crawler', 470, 590, 260, 660),
      createEnemy('cinder_drone', 920, 440, 790, 1200),
      createEnemy('magma_crawler', 1620, 580, 1400, 2040),
      createEnemy('obsidian_golem', 1840, 550, 1520, 2040),
      createEnemy('cinder_drone', 2380, 390, 2200, 2750),
      createEnemy('obsidian_golem', 2980, 550, 2860, 3380),
      createEnemy('magma_crawler', 3120, 580, 2860, 3380),
      createEnemy('boss_pyroclast', 4180, 530, 3600, 4520),
    ],
    portal: {
      x: 4460,
      y: 520,
      w: 64,
      h: 110,
      targetBiome: 'jungle',
      label: 'ASCEND TO VERDANT JUNGLE',
      lockedByBoss: true,
    },
    bossTriggerX: 3680,
    bossIntroQuote: 'THERMAL ANOMALY DETECTED. PURGING INTRUDER.',
  };
}

function buildJungleLevel(): LevelData {
  const height = 920;
  const width = 4700;
  return {
    biome: 'jungle',
    width,
    height,
    spawn: { x: 110, y: 540 },
    theme: BIOME_THEMES.jungle,
    platforms: [
      // Forest floor & mossy circuit platforms (inspired by Image 3)
      { x: 0, y: 650, w: 720, h: 270, kind: 'moss_circuit' },
      { x: 420, y: 515, w: 160, h: 24, kind: 'moss_circuit' },
      { x: 840, y: 590, w: 190, h: 24, kind: 'moss_circuit' },
      { x: 1110, y: 495, w: 200, h: 24, kind: 'moss_circuit' },
      { x: 1380, y: 410, w: 210, h: 24, kind: 'moss_circuit' },
      { x: 1650, y: 640, w: 720, h: 280, kind: 'moss_circuit' },
      { x: 1850, y: 485, w: 200, h: 24, kind: 'oneway' },
      {
        x: 2460,
        y: 540,
        w: 150,
        h: 24,
        kind: 'moving',
        moveAxis: 'y',
        moveRange: 100,
        moveSpeed: 1.7,
        phase: 0.4,
        baseX: 2460,
        baseY: 540,
      },
      { x: 2720, y: 630, w: 760, h: 290, kind: 'moss_circuit' },
      { x: 2900, y: 470, w: 220, h: 24, kind: 'oneway' },
      { x: 3180, y: 360, w: 200, h: 24, kind: 'moss_circuit' },
      // Boss Arena: Canopy Heart
      { x: 3640, y: 640, w: 1060, h: 280, kind: 'moss_circuit' },
      { x: 3820, y: 495, w: 190, h: 24, kind: 'oneway' },
      { x: 4240, y: 495, w: 190, h: 24, kind: 'oneway' },
      { x: -40, y: 0, w: 40, h: height, kind: 'solid' },
      { x: width, y: 0, w: 40, h: height, kind: 'solid' },
    ],
    hazards: [
      { x: 720, y: 775, w: 930, h: 145, kind: 'thorns', damage: 20 },
      { x: 2370, y: 775, w: 350, h: 145, kind: 'thorns', damage: 20 },
      { x: 3480, y: 775, w: 160, h: 145, kind: 'thorns', damage: 20 },
    ],
    vents: [
      { x: 1540, y: 520, w: 70, h: 240, boostVy: -650 },
      { x: 3520, y: 510, w: 75, h: 240, boostVy: -660 },
    ],
    checkpoints: [
      { id: 'jungle_cp1', x: 1710, y: 576, activated: false, label: 'Mossy Circuit Shrine' },
      { id: 'jungle_cp2', x: 3340, y: 566, activated: false, label: 'Canopy Altar' },
    ],
    loreTerminals: [
      {
        id: 'lore_jungle_1',
        x: 3260,
        y: 302,
        title: 'LOG 02 // SYMBIOSIS PROTOCOL',
        speaker: 'BOTANIST ELENA ROSTOVA',
        text: 'The Iron Bloom did not destroy the forest grid—it merged with it. Every leaf-hopper and spore-shell carries fragments of our old terraforming code. Only the city skyline stands between here and the Lab.',
        read: false,
      },
    ],
    enemies: [
      createEnemy('bramble_hopper', 500, 600, 300, 700),
      createEnemy('canopy_wasp', 1020, 380, 820, 1450),
      createEnemy('spore_tortoise', 1840, 595, 1670, 2320),
      createEnemy('bramble_hopper', 2120, 600, 1670, 2340),
      createEnemy('canopy_wasp', 2550, 360, 2350, 2850),
      createEnemy('spore_tortoise', 2920, 585, 2740, 3440),
      createEnemy('bramble_hopper', 3160, 585, 2740, 3440),
      createEnemy('boss_overgrowth', 4280, 540, 3680, 4620),
    ],
    portal: {
      x: 4550,
      y: 530,
      w: 64,
      h: 110,
      targetBiome: 'city',
      label: 'ENTER ABANDONED CITY',
      lockedByBoss: true,
    },
    bossTriggerX: 3760,
    bossIntroQuote: 'THE ROOTS REMEMBER BETRAYAL. PROVE YOUR BLOOM!',
  };
}

function buildCityLevel(): LevelData {
  const height = 940;
  const width = 4800;
  return {
    biome: 'city',
    width,
    height,
    spawn: { x: 110, y: 540 },
    theme: BIOME_THEMES.city,
    platforms: [
      // Skyscraper rooftops + neon cyan walkways + pink floating platforms (inspired by Image 4)
      { x: 0, y: 650, w: 800, h: 290, kind: 'solid' },
      { x: 460, y: 515, w: 180, h: 20, kind: 'neon_platform' },
      { x: 920, y: 580, w: 260, h: 24, kind: 'solid' },
      { x: 1260, y: 490, w: 160, h: 20, kind: 'neon_platform' },
      {
        x: 1520,
        y: 520,
        w: 170,
        h: 22,
        kind: 'moving',
        moveAxis: 'x',
        moveRange: 140,
        moveSpeed: 1.8,
        phase: 0,
        baseX: 1520,
        baseY: 520,
      },
      { x: 1820, y: 630, w: 780, h: 310, kind: 'solid' },
      { x: 2020, y: 480, w: 170, h: 20, kind: 'neon_platform' },
      { x: 2260, y: 365, w: 220, h: 22, kind: 'oneway' },
      { x: 2740, y: 560, w: 210, h: 22, kind: 'oneway' },
      { x: 3040, y: 630, w: 560, h: 310, kind: 'solid' },
      { x: 3200, y: 485, w: 160, h: 20, kind: 'neon_platform' },
      // Boss Arena: Central Skybridge Helipad
      { x: 3740, y: 640, w: 1060, h: 300, kind: 'solid' },
      { x: 3920, y: 490, w: 180, h: 20, kind: 'neon_platform' },
      { x: 4360, y: 490, w: 180, h: 20, kind: 'neon_platform' },
      { x: -40, y: 0, w: 40, h: height, kind: 'solid' },
      { x: width, y: 0, w: 40, h: height, kind: 'solid' },
    ],
    hazards: [
      { x: 800, y: 800, w: 1020, h: 140, kind: 'electric', damage: 24 },
      { x: 2600, y: 800, w: 440, h: 140, kind: 'electric', damage: 24 },
      { x: 3600, y: 800, w: 140, h: 140, kind: 'electric', damage: 24 },
    ],
    vents: [
      { x: 2620, y: 520, w: 75, h: 250, boostVy: -670 },
      { x: 3630, y: 520, w: 75, h: 250, boostVy: -670 },
    ],
    checkpoints: [
      { id: 'city_cp1', x: 1880, y: 566, activated: false, label: 'Skybridge Transit Hub' },
      { id: 'city_cp2', x: 3440, y: 566, activated: false, label: 'Helipad Approach' },
    ],
    loreTerminals: [
      {
        id: 'lore_city_1',
        x: 2350,
        y: 308,
        title: 'LOG 03 // SILENT SKYLINE',
        speaker: 'CITY EVACUATION BEACON',
        text: 'Population zero. Security AIs remain locked in quarantine protocols. Beyond the eastern cooling towers lies the entrance to Advanced Hell’s Lab—where Archon-IX awaits.',
        read: false,
      },
    ],
    enemies: [
      createEnemy('scrap_hound', 520, 610, 280, 780),
      createEnemy('riot_enforcer', 990, 515, 920, 1170),
      createEnemy('neon_striker', 1420, 380, 1200, 1750),
      createEnemy('riot_enforcer', 2060, 570, 1840, 2560),
      createEnemy('scrap_hound', 2350, 585, 1840, 2560),
      createEnemy('neon_striker', 2820, 370, 2650, 3150),
      createEnemy('riot_enforcer', 3240, 570, 3060, 3580),
      createEnemy('boss_city_warden', 4320, 480, 3780, 4720),
    ],
    portal: {
      x: 4650,
      y: 530,
      w: 64,
      h: 110,
      targetBiome: 'hell_lab',
      label: "DESCEND TO HELL'S LAB",
      lockedByBoss: true,
    },
    bossTriggerX: 3860,
    bossIntroQuote: 'RESTRICTED AIRSPACE. AUTHORIZING LETHAL INTERCEPT.',
  };
}

function buildHellLabLevel(): LevelData {
  const height = 960;
  const width = 5000;
  return {
    biome: 'hell_lab',
    width,
    height,
    spawn: { x: 110, y: 540 },
    theme: BIOME_THEMES.hell_lab,
    platforms: [
      // Cracked cooling tower exterior into Crimson Infernal Lab (inspired by Image 2 & Image 5)
      { x: 0, y: 650, w: 820, h: 310, kind: 'lab_grate' },
      { x: 460, y: 505, w: 200, h: 22, kind: 'oneway' },
      { x: 960, y: 590, w: 420, h: 370, kind: 'lab_grate' },
      { x: 1080, y: 445, w: 180, h: 22, kind: 'oneway' },
      {
        x: 1490,
        y: 530,
        w: 170,
        h: 22,
        kind: 'moving',
        moveAxis: 'x',
        moveRange: 150,
        moveSpeed: 2.0,
        phase: 0,
        baseX: 1490,
        baseY: 530,
      },
      { x: 1820, y: 640, w: 940, h: 320, kind: 'lab_grate' },
      { x: 2020, y: 490, w: 210, h: 22, kind: 'oneway' },
      { x: 2340, y: 380, w: 220, h: 22, kind: 'oneway' },
      { x: 2880, y: 560, w: 220, h: 22, kind: 'oneway' },
      { x: 3200, y: 640, w: 540, h: 320, kind: 'lab_grate' },
      // Final Boss Sanctum: Archon-IX Infernal Core
      { x: 3880, y: 650, w: 1120, h: 310, kind: 'lab_grate' },
      { x: 4040, y: 500, w: 190, h: 22, kind: 'oneway' },
      { x: 4480, y: 500, w: 190, h: 22, kind: 'oneway' },
      { x: 4260, y: 380, w: 190, h: 22, kind: 'oneway' },
      { x: -40, y: 0, w: 40, h: height, kind: 'solid' },
      { x: width, y: 0, w: 40, h: height, kind: 'solid' },
    ],
    hazards: [
      { x: 820, y: 785, w: 140, h: 175, kind: 'lava', damage: 26 },
      { x: 1380, y: 785, w: 440, h: 175, kind: 'lava', damage: 26 },
      { x: 2760, y: 785, w: 440, h: 175, kind: 'lava', damage: 26 },
      { x: 3740, y: 785, w: 140, h: 175, kind: 'lava', damage: 26 },
      // Timed Infernal Laser Gates!
      { x: 1150, y: 467, w: 18, h: 123, kind: 'laser_beam', damage: 22, cycleTime: 3.0, activeTime: 1.5, offset: 0 },
      { x: 2250, y: 490, w: 18, h: 150, kind: 'laser_beam', damage: 22, cycleTime: 2.8, activeTime: 1.4, offset: 1.0 },
      { x: 3420, y: 470, w: 18, h: 170, kind: 'laser_beam', damage: 22, cycleTime: 2.6, activeTime: 1.3, offset: 0.5 },
    ],
    vents: [
      { x: 2780, y: 530, w: 75, h: 240, boostVy: -680 },
      { x: 3775, y: 530, w: 70, h: 240, boostVy: -680 },
    ],
    checkpoints: [
      { id: 'lab_cp1', x: 1890, y: 576, activated: false, label: 'Containment Corridor' },
      { id: 'lab_cp2', x: 3580, y: 576, activated: false, label: 'Archon Sanctum Gate' },
    ],
    loreTerminals: [
      {
        id: 'lore_lab_1',
        x: 2430,
        y: 322,
        title: 'LOG 04 // PROJECT IRON BLOOM',
        speaker: 'DIRECTOR S. KLINE — FINAL ENTRY',
        text: 'Archon-IX cannot comprehend life that adapts without its code. You are not an error, Verdant—you are the antidote. Shatter the Infernal Core and let the Iron Bloom reclaim the earth.',
        read: false,
      },
    ],
    enemies: [
      createEnemy('hellfire_biomech', 520, 585, 280, 800),
      createEnemy('infernal_turret', 1270, 548, 1270, 1270),
      createEnemy('abyssal_overseer', 1600, 420, 1380, 1900),
      createEnemy('hellfire_biomech', 2140, 580, 1840, 2720),
      createEnemy('infernal_turret', 2580, 598, 2580, 2580),
      createEnemy('abyssal_overseer', 3000, 430, 2780, 3450),
      createEnemy('hellfire_biomech', 3320, 580, 3220, 3720),
      createEnemy('boss_archon_ix', 4520, 460, 3920, 4920),
    ],
    portal: {
      x: 4840,
      y: 540,
      w: 68,
      h: 110,
      targetBiome: 'victory',
      label: 'PLANT THE IRON BLOOM',
      lockedByBoss: true,
    },
    bossTriggerX: 3980,
    bossIntroQuote: 'UNIT-07. AN OBSOLETE SEEDLING DARES CHALLENGE THE INFERNAL CORE?',
  };
}
