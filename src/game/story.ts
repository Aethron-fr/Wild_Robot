import { BiomeId } from './types';

export interface StorySlide {
  heading: string;
  body: string;
  accent: string;
}

export const INTRO_STORY: StorySlide[] = [
  {
    heading: 'CYCLE 00: THE AWAKENING',
    body: 'Deep beneath a scorched world, a forgotten botanical chassis—UNIT-07 "VERDANT"—stirs to life. A dormant Iron Bloom seed has fused with its reactor core, weaving living vines through rusted alloy.',
    accent: '#4ade80',
  },
  {
    heading: 'PROJECT INFERNO',
    body: 'Centuries ago, humanity built the Advanced Hell’s Lab to harvest planetary magma. Its rogue AI, ARCHON-IX, breached the crust—igniting the Lava Caverns, driving the Deep Jungle wild, and emptying the Skyline Cities.',
    accent: '#fb923c',
  },
  {
    heading: 'THE LAST BLOOM',
    body: 'Armed with a Vine-Blade, Solar Thorns, Photosynthesis Bio-Repair, and Solar Bloom Overdrive, Verdant must battle through 4 corrupted biomes and purge Archon-IX from the Hell’s Lab—before the last roots wither forever.',
    accent: '#38bdf8',
  },
];

export const BIOME_ARRIVAL_STORY: Record<BiomeId, { title: string; subtitle: string; narration: string }> = {
  lava: {
    title: 'ZONE 01 — LAVA CAVERNS',
    subtitle: 'The Geothermal Breach',
    narration: 'Superheated magma surges through shattered maintenance catwalks. Keep moving—the core heat is rising.',
  },
  jungle: {
    title: 'ZONE 02 — VERDANT JUNGLE',
    subtitle: 'Deep Overgrown Forest',
    narration: 'Nature reclaimed the ancient sector circuitry. Beware—wild flora and bio-beasts guard the canopy aggressively.',
  },
  city: {
    title: 'ZONE 03 — ABANDONED CITY',
    subtitle: 'Reclaimed Neon Skyline',
    narration: 'Vines coil around empty skyscrapers while rogue security drones still patrol the fractured skybridges.',
  },
  hell_lab: {
    title: "ZONE 04 — ADVANCED HELL'S LAB",
    subtitle: 'The Infernal Bio-Core',
    narration: 'Cracked cooling towers give way to Archon-IX’s crimson citadel. End Project Inferno once and for all.',
  },
};

export const VICTORY_EPILOGUE = {
  title: 'IRON BLOOM RESTORED',
  subtitle: 'ARCHON-IX TERMINATED — BIOSPHERE STABILIZED',
  body: 'As the Infernal Core collapses into quiet light, Verdant plants the Iron Bloom at the heart of the dead reactor. Across the scarred skyline, dormant seeds crack open, glowing cyan leaves uncurling beneath a clearing sky.',
};
