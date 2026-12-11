// Crucible Trial & Boss Rush Gauntlet data: 4 escalating wave tiers, 4-round Boss Rush,
// 4 toggleable risk/reward modifiers, deterministic clear grading, and guaranteed reward tables.
// Pure machine-keyed data (all player-facing prose lives in docs/world/play/text/system.json).
import { type Item, rollModifier } from './items';

export type TrialTierKey = 'meadow' | 'hollow' | 'rift' | 'mythic' | 'bossrush';
export type TrialModKey = 'glass_cannon' | 'resonance_surge' | 'gale_born' | 'no_mercy';
export type TrialGrade = 'bronze' | 'silver' | 'gold' | 'mythic';

export interface TrialWaveDef {
  readonly mobs: readonly string[];
  readonly eliteExtra?: string;
  readonly galeExtra?: string;
  readonly boss?: boolean;
}

export interface TrialTierDef {
  readonly key: TrialTierKey;
  readonly tierIdx: 0 | 1 | 2 | 3 | 4;
  readonly bossRush: boolean;
  readonly colorHex: number;
  readonly accentHex: string;
  readonly arenaRadius: number;
  readonly timePar: number;
  readonly baseCoins: number;
  readonly baseXp: number;
  readonly hpScale: number;
  readonly dmgScale: number;
  readonly elderHpScale: number;
  readonly waves: readonly TrialWaveDef[];
  readonly scrolls: readonly string[];
  readonly materials: readonly (readonly [item: string, min: number, max: number])[];
  readonly rares: readonly string[];
}

export interface TrialModDef {
  readonly key: TrialModKey;
  readonly bit: number;
  readonly colorHex: number;
  readonly scoreBonus: number;
  readonly lootBonus: number;
}

export interface TrialGradeResult {
  readonly grade: TrialGrade;
  readonly score: number;
  readonly speedScore: number;
  readonly deathPenalty: number;
  readonly modScore: number;
}

export interface TrialRewardRoll {
  readonly items: Item[];
  readonly coins: number;
  readonly xp: number;
}

export const TRIAL_GRADE_COLORS: Readonly<Record<TrialGrade, string>> = {
  bronze: '#d89b62',
  silver: '#cfd9e8',
  gold: '#ffd864',
  mythic: '#ff70e8',
};

export const TRIAL_TEXT_KEYS = [
  'banner:trial.start',
  'banner.sub:trial.start',
  'banner:trial.wave',
  'banner.sub:trial.wave',
  'banner:trial.clear',
  'banner.sub:trial.clear',
  'banner:trial.fail',
  'banner.sub:trial.fail',
  'toast:trial_busy',
  'toast:trial_stopped',
  'toast:trial_mod_on',
  'toast:trial_mod_off',
  'toast:trial_reward',
  'trial.tier:meadow',
  'trial.tier:hollow',
  'trial.tier:rift',
  'trial.tier:mythic',
  'trial.tier:bossrush',
  'trial.grade:bronze',
  'trial.grade:silver',
  'trial.grade:gold',
  'trial.grade:mythic',
  'trial.mod:glass_cannon',
  'trial.mod:resonance_surge',
  'trial.mod:gale_born',
  'trial.mod:no_mercy',
] as const;

export const TRIAL_MODS: readonly TrialModDef[] = [
  { key: 'glass_cannon', bit: 1 << 0, colorHex: 0xff5a6a, scoreBonus: 35, lootBonus: 1 },
  { key: 'resonance_surge', bit: 1 << 1, colorHex: 0x58e4ff, scoreBonus: 30, lootBonus: 1 },
  { key: 'gale_born', bit: 1 << 2, colorHex: 0x7effc8, scoreBonus: 30, lootBonus: 1 },
  { key: 'no_mercy', bit: 1 << 3, colorHex: 0xffa838, scoreBonus: 55, lootBonus: 2 },
];

export const TRIAL_TIERS: readonly TrialTierDef[] = [
  {
    key: 'meadow',
    tierIdx: 0,
    bossRush: false,
    colorHex: 0x5ee88a,
    accentHex: '#5ee88a',
    arenaRadius: 16,
    timePar: 95,
    baseCoins: 90,
    baseXp: 200,
    hpScale: 1.0,
    dmgScale: 1.0,
    elderHpScale: 0.36,
    waves: [
      { mobs: ['ashen_raider', 'thornling', 'gelcap', 'ashen_raider', 'cinder_wisp'], eliteExtra: 'ashen_hexer', galeExtra: 'crag_bat' },
      { mobs: ['bog_lurker', 'frost_stalker', 'rustbound', 'ashen_hexer', 'siege_brute'], eliteExtra: 'rustbound', galeExtra: 'cinder_wisp' },
      { mobs: ['elder_shade', 'ashen_raider', 'ashen_hexer', 'frost_stalker'], eliteExtra: 'siege_brute', galeExtra: 'crag_bat' },
    ],
    scrolls: [
      'scroll_root_snare',
      'scroll_gale_vault',
      'scroll_stone_bulwark',
      'scroll_ember_brand',
      'scroll_briar_whip',
      'scroll_frost_ring',
      'scroll_glacial_lance',
      'scroll_aurora_shroud',
      'scroll_sand_step',
    ],
    materials: [
      ['lumenite', 3, 5],
      ['mana_crystal', 4, 7],
      ['cinder_bar', 2, 4],
      ['pot_crystal', 1, 2],
    ],
    rares: [
      'woodland_cleaver',
      'thorn_fangs',
      'thorn_lash',
      'ashen_katana',
      'sand_chakram',
      'bounding_boots',
      'gale_emblem',
      'briar_bracer',
      'reach_gauntlet',
      'dune_wings',
      'grit_sash',
      'wisp_lantern_echo',
    ],
  },
  {
    key: 'hollow',
    tierIdx: 1,
    bossRush: false,
    colorHex: 0xc86aff,
    accentHex: '#c86aff',
    arenaRadius: 18,
    timePar: 120,
    baseCoins: 190,
    baseXp: 440,
    hpScale: 1.0,
    dmgScale: 1.0,
    elderHpScale: 0.58,
    waves: [
      { mobs: ['sporeling', 'sporeling', 'umbral_moth', 'mycelid_knight', 'umbral_moth'], eliteExtra: 'mycelid_knight', galeExtra: 'umbral_moth' },
      { mobs: ['glowmaw', 'mycelid_knight', 'umbral_moth', 'sporeling', 'glowmaw'], eliteExtra: 'glowmaw', galeExtra: 'umbral_moth' },
      { mobs: ['mycelid_knight', 'glowmaw', 'umbral_moth', 'mycelid_knight', 'glowmaw', 'sporeling'], eliteExtra: 'mycelid_knight', galeExtra: 'umbral_moth' },
      { mobs: ['elder_knight', 'mycelid_knight', 'umbral_moth', 'glowmaw'], eliteExtra: 'glowmaw', galeExtra: 'umbral_moth' },
    ],
    scrolls: [
      'scroll_spore_nova',
      'scroll_quicksand_sink',
      'scroll_tidal_surge',
      'scroll_bog_miasma',
      'scroll_iron_meteor',
      'scroll_volcanic_spire',
      'scroll_thunder_step',
      'scroll_gravity_well',
      'scroll_shadow_swap',
      'scroll_gloom_chains',
      'scroll_moth_swarm',
    ],
    materials: [
      ['umbrite_bar', 4, 7],
      ['noctrium_bar', 3, 6],
      ['lumenite', 4, 7],
      ['mana_crystal', 5, 9],
      ['pot_crystal', 1, 3],
    ],
    rares: [
      'seam_breaker',
      'hollow_scythe',
      'spore_grimoire',
      'spore_well_staff',
      'ember_flail',
      'void_harpoon',
      'sporeveil_wings',
      'soul_reliquary',
      'duelists_sigil',
      'vampire_fang',
      'spore_sprite_echo',
      'ash_hound_whistle',
    ],
  },
  {
    key: 'rift',
    tierIdx: 2,
    bossRush: false,
    colorHex: 0x58e4ff,
    accentHex: '#58e4ff',
    arenaRadius: 20,
    timePar: 140,
    baseCoins: 360,
    baseXp: 850,
    hpScale: 1.0,
    dmgScale: 1.0,
    elderHpScale: 0.78,
    waves: [
      { mobs: ['rift_ray', 'shardling', 'aether_wisp', 'rift_ray', 'aether_wisp'], eliteExtra: 'shardling', galeExtra: 'rift_ray' },
      { mobs: ['shardling', 'aether_wisp', 'rift_ray', 'shardling', 'moonspawn'], eliteExtra: 'moonspawn', galeExtra: 'lunar_howler' },
      { mobs: ['moonspawn', 'lunar_howler', 'shardling', 'aether_wisp', 'moonspawn', 'rift_ray'], eliteExtra: 'shardling', galeExtra: 'lunar_howler' },
      { mobs: ['elder_shard', 'elder_ray', 'aether_wisp', 'rift_ray'], eliteExtra: 'moonspawn', galeExtra: 'lunar_howler' },
    ],
    scrolls: [
      'scroll_prism_clone',
      'scroll_tempest_spear',
      'scroll_crimson_blossom',
      'scroll_jade_tempest',
      'scroll_mirror_aegis',
      'scroll_prism_beam',
      'scroll_sky_breaker',
      'scroll_astral_well',
    ],
    materials: [
      ['aether_bar', 5, 8],
      ['prism_bar', 4, 7],
      ['star_shard', 3, 5],
      ['seam_essence', 3, 5],
    ],
    rares: [
      'tempest_arc_focus',
      'gale_greatbow',
      'prism_crossbow',
      'prism_raillance',
      'starfall_blade',
      'comet_bow',
      'astral_codex',
      'stormplume_wings',
      'skyrunner_treads',
      'prism_tether',
      'storm_owl_echo',
      'cloud_strider_bridle',
      'skydancer_0',
      'skydancer_1',
      'skydancer_2',
    ],
  },
  {
    key: 'mythic',
    tierIdx: 3,
    bossRush: false,
    colorHex: 0xffc448,
    accentHex: '#ffc448',
    arenaRadius: 22,
    timePar: 165,
    baseCoins: 640,
    baseXp: 1600,
    hpScale: 1.15,
    dmgScale: 1.12,
    elderHpScale: 1.0,
    waves: [
      { mobs: ['mycelid_knight', 'glowmaw', 'shardling', 'aether_wisp', 'rift_ray', 'moonspawn'], eliteExtra: 'moonspawn', galeExtra: 'lunar_howler' },
      { mobs: ['moonspawn', 'lunar_howler', 'shardling', 'moonspawn', 'lunar_howler', 'aether_wisp'], eliteExtra: 'shardling', galeExtra: 'rift_ray' },
      { mobs: ['elder_knight', 'elder_stalker', 'moonspawn', 'aether_wisp'], eliteExtra: 'moonspawn', galeExtra: 'lunar_howler' },
      { mobs: ['elder_shard', 'elder_ray', 'lunar_howler', 'moonspawn'], eliteExtra: 'shardling', galeExtra: 'rift_ray' },
      { mobs: ['elder_thorn', 'elder_shard', 'elder_knight', 'moonspawn', 'lunar_howler'], eliteExtra: 'moonspawn', galeExtra: 'lunar_howler' },
    ],
    scrolls: [
      'scroll_astral_well',
      'scroll_solar_aegis',
      'scroll_prism_beam',
      'scroll_sky_breaker',
      'scroll_solar_pillar',
      'scroll_void_rift_cut',
      'scroll_lunar_rift',
      'scroll_star_chorus',
      'scroll_eclipse_domain',
      'scroll_comet_barrage',
      'scroll_abyssal_crown',
    ],
    materials: [
      ['eclipse_bar', 5, 9],
      ['prism_bar', 5, 9],
      ['seam_essence', 5, 8],
      ['star_shard', 4, 7],
      ['moon_sliver', 5, 9],
    ],
    rares: [
      'veil_odachi',
      'seam_reaper',
      'eclipse_fangs',
      'prism_lash',
      'lunar_longbow',
      'halo_scepter',
      'seeker_harp',
      'splitter_glaive',
      'prismglass_wings',
      'eclipse_veil',
      'prism_blink',
      'berserk_heart',
      'blink_shard',
      'prism_seraph_echo',
      'duelist_0',
      'duelist_1',
      'duelist_2',
      'stormcaller_0',
      'stormcaller_1',
      'stormcaller_2',
    ],
  },
  {
    key: 'bossrush',
    tierIdx: 4,
    bossRush: true,
    colorHex: 0xff5a6a,
    accentHex: '#ff5a6a',
    arenaRadius: 24,
    timePar: 240,
    baseCoins: 980,
    baseXp: 2500,
    hpScale: 1.0,
    dmgScale: 1.0,
    elderHpScale: 1.0,
    waves: [
      { mobs: ['b_colossus'], boss: true, eliteExtra: 'ashen_raider', galeExtra: 'cinder_wisp' },
      { mobs: ['b_maw'], boss: true, eliteExtra: 'ashen_hexer', galeExtra: 'crag_bat' },
      { mobs: ['b_warden'], boss: true, eliteExtra: 'gloomshade', galeExtra: 'umbral_moth' },
      { mobs: ['b_sporemother'], boss: true, eliteExtra: 'mycelid_knight', galeExtra: 'umbral_moth' },
    ],
    scrolls: [
      'scroll_solar_aegis',
      'scroll_lunar_rift',
      'scroll_star_chorus',
      'scroll_eclipse_domain',
      'scroll_solar_pillar',
      'scroll_void_rift_cut',
      'scroll_comet_barrage',
      'scroll_abyssal_crown',
    ],
    materials: [
      ['seam_essence', 6, 10],
      ['eclipse_bar', 6, 10],
      ['prism_bar', 6, 10],
      ['star_shard', 5, 8],
      ['moon_sliver', 6, 10],
      ['lumenite', 6, 10],
    ],
    rares: [
      'solstice_halberd',
      'solstice_lance',
      'tempest_halberd',
      'prism_star_focus',
      'eclipse_cleaver',
      'world_breaker',
      'sky_weaver_bow',
      'nova_conduit',
      'sovereign_lash',
      'solar_cairn_wings',
      'astral_hoverboard',
      'cleft_moon_echo',
      'crucible_0',
      'crucible_1',
      'crucible_2',
    ],
  },
];

const TIER_BY_KEY = new Map<string, TrialTierDef>(TRIAL_TIERS.map((t) => [t.key, t]));
const MOD_BY_KEY = new Map<string, TrialModDef>(TRIAL_MODS.map((m) => [m.key, m]));

/** Look up a trial tier definition by key. */
export function trialTierOf(key: string): TrialTierDef | undefined {
  return TIER_BY_KEY.get(key);
}

/** Look up a trial modifier definition by key. */
export function trialModOf(key: string): TrialModDef | undefined {
  return MOD_BY_KEY.get(key);
}

/** Pack an array of modifier keys into a bitmask (`0..15`). */
export function trialModMask(mods: readonly TrialModKey[]): number {
  let mask = 0;
  for (const key of mods) {
    const def = MOD_BY_KEY.get(key);
    if (def) mask |= def.bit;
  }
  return mask;
}

/** Unpack a modifier bitmask into ordered modifier keys. */
export function trialModsFromMask(mask: number): TrialModKey[] {
  const out: TrialModKey[] = [];
  for (const def of TRIAL_MODS) {
    if ((mask & def.bit) !== 0) out.push(def.key);
  }
  return out;
}

/** Compute deterministic trial score breakdown and clear grade. */
export function computeTrialScore(
  elapsed: number,
  timePar: number,
  deaths: number,
  modCount: number,
  mods?: readonly TrialModKey[],
): TrialGradeResult {
  const par = Math.max(1, timePar);
  const ratio = Math.max(0, elapsed) / par;
  let speedScore: number;
  if (ratio <= 0.8) speedScore = 100;
  else if (ratio <= 1.0) speedScore = Math.round(100 - ((ratio - 0.8) / 0.2) * 5);
  else if (ratio <= 2.0) speedScore = Math.round(95 - (ratio - 1.0) * 60);
  else speedScore = Math.max(0, Math.round(35 - (ratio - 2.0) * 35));

  const deathPenalty = Math.max(0, Math.floor(deaths)) * 30;
  let modScore = 0;
  if (mods && mods.length > 0) {
    const seen = new Set<TrialModKey>();
    for (const key of mods) {
      if (seen.has(key)) continue;
      seen.add(key);
      const def = MOD_BY_KEY.get(key);
      if (def) modScore += def.scoreBonus;
    }
  } else {
    const clamped = Math.max(0, Math.min(TRIAL_MODS.length, Math.floor(modCount)));
    const fallbackTable = [0, 35, 65, 95, 150];
    modScore = fallbackTable[clamped] ?? 0;
  }

  const score = Math.max(0, speedScore - deathPenalty + modScore);
  const grade: TrialGrade = score >= 135 ? 'mythic' : score >= 95 ? 'gold' : score >= 60 ? 'silver' : 'bronze';
  return { grade, score, speedScore, deathPenalty, modScore };
}

/** Deterministic clear grade (`bronze | silver | gold | mythic`) from elapsed time, par, deaths, and active modifiers. */
export function computeTrialGrade(
  elapsed: number,
  timePar: number,
  deaths: number,
  modCount: number,
  mods?: readonly TrialModKey[],
): TrialGrade {
  return computeTrialScore(elapsed, timePar, deaths, modCount, mods).grade;
}

function pickDistinct<T>(pool: readonly T[], count: number, rnd: () => number): T[] {
  if (pool.length === 0 || count <= 0) return [];
  const copy = pool.slice();
  const n = Math.min(count, copy.length);
  const out: T[] = [];
  for (let i = 0; i < n; i++) {
    const idx = Math.floor(rnd() * copy.length);
    out.push(copy[idx]);
    copy.splice(idx, 1);
  }
  return out;
}

/** Deterministically roll guaranteed Skill Scrolls, Mastery Materials, Rare Chase Loot, Coins, and XP. */
export function rollTrialRewards(
  tierKey: TrialTierKey,
  grade: TrialGrade,
  modCount: number,
  rnd: () => number,
): TrialRewardRoll {
  const tier = TIER_BY_KEY.get(tierKey) ?? TRIAL_TIERS[0];
  const clampedMods = Math.max(0, Math.min(TRIAL_MODS.length, Math.floor(modCount)));
  const items: Item[] = [];

  // 1. Guaranteed Skill Scrolls: 1 on Bronze/Silver, 2 on Gold, 3 on Mythic
  const scrollCount = grade === 'mythic' ? 3 : grade === 'gold' ? 2 : 1;
  for (const scrollKey of pickDistinct(tier.scrolls, scrollCount, rnd)) {
    items.push({ k: scrollKey, n: 1 });
  }

  // 2. Guaranteed Mastery Materials scaled by tier, grade, and active modifiers
  const gradeMatMul = grade === 'mythic' ? 2.1 : grade === 'gold' ? 1.6 : grade === 'silver' ? 1.25 : 1.0;
  const modMatMul = 1 + clampedMods * 0.25;
  const matPicks = grade === 'mythic' ? tier.materials.length : grade === 'gold' ? Math.min(tier.materials.length, 3) : Math.min(tier.materials.length, 2);
  for (const [k, minN, maxN] of pickDistinct(tier.materials, matPicks, rnd)) {
    const base = minN + Math.floor(rnd() * (maxN - minN + 1));
    const n = Math.max(1, Math.round(base * gradeMatMul * modMatMul));
    items.push({ k, n });
  }

  // 3. Rare Chase Loot (weapons, accessories, wings, armor) with rolled item modifiers
  const modChance = grade === 'mythic' ? 0.95 : grade === 'gold' ? 0.8 : grade === 'silver' ? 0.6 : 0.45;
  let rareCount = 0;
  if (tier.bossRush) {
    rareCount = grade === 'mythic' ? (clampedMods >= 2 ? 3 : 2) : grade === 'gold' ? 2 : 1;
  } else if (grade === 'mythic') {
    rareCount = clampedMods >= 3 ? 3 : 2;
  } else if (grade === 'gold') {
    rareCount = clampedMods >= 2 ? 2 : 1;
  } else if (grade === 'silver') {
    rareCount = clampedMods >= 1 || rnd() < 0.65 ? 1 : 0;
  } else {
    rareCount = clampedMods >= 1 && rnd() < 0.45 ? 1 : 0;
  }

  for (const rareKey of pickDistinct(tier.rares, rareCount, rnd)) {
    const m = rollModifier(rareKey, rnd, modChance);
    items.push(m ? { k: rareKey, n: 1, m } : { k: rareKey, n: 1 });
  }

  // 4. Coins & XP scaled cleanly by tier, grade, and modifier count
  const gradeRewardMul = grade === 'mythic' ? 2.4 : grade === 'gold' ? 1.8 : grade === 'silver' ? 1.35 : 1.0;
  const modRewardMul = 1 + clampedMods * 0.25;
  const coins = Math.round(tier.baseCoins * gradeRewardMul * modRewardMul);
  const xp = Math.round(tier.baseXp * gradeRewardMul * modRewardMul);

  return { items, coins, xp };
}
