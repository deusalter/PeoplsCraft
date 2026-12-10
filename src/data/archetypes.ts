// Pure signature weapon archetype specs: melee cleave/waves, boomerangs, fan volleys, wall ricochets,
// gravity vortex staves, chain-lightning focuses, and summoner command whips.
// Shared cleanly by sim (actions, projectiles, mobs) and client (combat, VFX).

export interface WeaponArchetype {
  readonly key: string;
  /** Melee AoE cleave around the struck target. */
  readonly cleaveR?: number;
  readonly cleaveMul?: number;
  readonly cleaveMax?: number;
  /** Melee strike also launches projectile wave(s) along the swing direction. */
  readonly wave?: {
    readonly proj: string;
    readonly count: number;
    readonly spread: number;
    readonly dmgMul: number;
    readonly speed: number;
    readonly loose?: number;
    readonly pierce?: boolean;
  };
  /** Ranged or magic multi-shot fan spread. */
  readonly fan?: { readonly count: number; readonly spread: number; readonly dmgMul: number };
  /** Solid-surface wall/floor/ceiling ricochet count + damage bonus per bounce. */
  readonly bounces?: number;
  readonly bounceMul?: number;
  /** Explosive shockwave vortex triggered on EVERY bounce (`ember_flail`). */
  readonly bounceBoom?: { readonly r: number; readonly dmgMul: number; readonly color: number; readonly burn?: number };
  /** Returning boomerang outward flight seconds before snapping back to shooter. */
  readonly boomerang?: number;
  /** True 3D homing steering strength (rad/s) toward nearest hostile (`seeker_harp`). */
  readonly homing?: number;
  /** Radial shrapnel burst spawned whenever the projectile hits an enemy (`splitter_glaive`). */
  readonly split?: { readonly proj: string; readonly count: number; readonly dmgMul: number; readonly speed: number };
  /** Yanks non-boss hit enemies straight toward the shooter (`void_harpoon`). */
  readonly yank?: { readonly speed: number; readonly loose?: number };
  /** Activates an orbiting 3D blade halo around the caster for `sec` seconds (`halo_scepter`). */
  readonly halo?: { readonly sec: number; readonly dmgMul: number; readonly color: number };
  /** Gravity-well vortex pull and AoE burst on detonation. */
  readonly vortex?: { readonly r: number; readonly pull: number; readonly dmgMul: number; readonly loose?: number; readonly color: number };
  /** Chain-lightning jumps on impact to nearby unhit hostiles. */
  readonly chain?: { readonly jumps: number; readonly r: number; readonly dmgMul: number };
  /** Summoner command whip: marks target so owner's minions focus it for bonus damage (optional siphon heal). */
  readonly mark?: { readonly sec: number; readonly bonus: number; readonly color: number; readonly heal?: number };
}

export const ARCHETYPE_LIST: readonly WeaponArchetype[] = [
  // ---- Melee Archetypes & Relic Fusions ----
  {
    key: 'woodland_cleaver',
    cleaveR: 3.8, cleaveMul: 0.65, cleaveMax: 3,
    wave: { proj: 'rootspike', count: 3, spread: 0.28, dmgMul: 0.35, speed: 24 },
  },
  {
    key: 'seam_breaker',
    cleaveR: 4.5, cleaveMul: 0.78, cleaveMax: 4,
    wave: { proj: 'wardenorb', count: 1, spread: 0, dmgMul: 0.65, speed: 24, loose: 6, pierce: true },
  },
  {
    key: 'solstice_halberd',
    cleaveR: 5.2, cleaveMul: 0.85, cleaveMax: 5,
    wave: { proj: 'cairnstar', count: 2, spread: 0.22, dmgMul: 0.55, speed: 30, loose: 5, pierce: true },
  },
  // ---- Returning Boomerang ----
  {
    key: 'sand_chakram',
    boomerang: 0.55,
  },
  // ---- Ranged Archetypes & Relic Fusions ----
  {
    key: 'gale_greatbow',
    fan: { count: 5, spread: 0.34, dmgMul: 0.55 },
  },
  {
    key: 'prism_crossbow',
    bounces: 3, bounceMul: 0.2,
  },
  {
    key: 'lunar_longbow',
    fan: { count: 3, spread: 0.2, dmgMul: 0.72 },
  },
  // ---- Crystal-Work / Magic Archetypes & Relic Fusions ----
  {
    key: 'spore_well_staff',
    vortex: { r: 6.5, pull: 9.5, dmgMul: 0.6, loose: 5, color: 0x4ae6b8 },
  },
  {
    key: 'tempest_arc_focus',
    chain: { jumps: 3, r: 8.5, dmgMul: 0.7 },
  },
  {
    key: 'prism_star_focus',
    fan: { count: 3, spread: 0.24, dmgMul: 0.65 },
    bounces: 1, bounceMul: 0.25,
  },
  // ---- Summoner Command Whips ----
  {
    key: 'thorn_lash',
    cleaveR: 2.6, cleaveMul: 0.45, cleaveMax: 2,
    mark: { sec: 6, bonus: 0.35, color: 0x6ae05a },
  },
  {
    key: 'prism_lash',
    cleaveR: 3.4, cleaveMul: 0.55, cleaveMax: 3,
    wave: { proj: 'prismray', count: 1, spread: 0, dmgMul: 0.45, speed: 36 },
    mark: { sec: 7, bonus: 0.55, color: 0xf6a0f0 },
  },
  // ---- Faction Masterwork Weapons (Householders vs. Sand-Country) ----
  {
    key: 'ward_aegis_blade',
    cleaveR: 4.2, cleaveMul: 0.72, cleaveMax: 4,
    wave: { proj: 'wardenorb', count: 1, spread: 0, dmgMul: 0.55, speed: 24, loose: 5, pierce: true },
  },
  {
    key: 'ash_cinder_bow',
    fan: { count: 3, spread: 0.24, dmgMul: 0.65 },
    vortex: { r: 4.2, pull: 3.5, dmgMul: 0.45, color: 0xff7a2a },
  },
  // ---- Grand Endgame Apex Fusions (Era IV Multi-Biome Legendaries) ----
  {
    key: 'world_breaker',
    cleaveR: 5.8, cleaveMul: 0.9, cleaveMax: 5,
    wave: { proj: 'cairnstar', count: 3, spread: 0.32, dmgMul: 0.55, speed: 32, loose: 6, pierce: true },
  },
  {
    key: 'sky_weaver_bow',
    fan: { count: 5, spread: 0.32, dmgMul: 0.58 },
    bounces: 2, bounceMul: 0.2,
  },
  {
    key: 'nova_conduit',
    vortex: { r: 7.0, pull: 10.5, dmgMul: 0.6, loose: 6, color: 0xffd27a },
    chain: { jumps: 4, r: 9.0, dmgMul: 0.65 },
  },
  {
    key: 'sovereign_lash',
    cleaveR: 4.2, cleaveMul: 0.65, cleaveMax: 4,
    wave: { proj: 'cairnstar', count: 2, spread: 0.2, dmgMul: 0.48, speed: 34, pierce: true },
    mark: { sec: 8, bonus: 0.75, color: 0xffd27a, heal: 4 },
  },
  // ---- Mythic Vault & Hardmode Chase Weapons (Phase 11) ----
  {
    key: 'halo_scepter',
    halo: { sec: 8, dmgMul: 0.85, color: 0x6ce8ff },
  },
  {
    key: 'seeker_harp',
    fan: { count: 3, spread: 0.36, dmgMul: 0.65 },
    homing: 14,
  },
  {
    key: 'splitter_glaive',
    boomerang: 0.62,
    split: { proj: 'prismray', count: 4, dmgMul: 0.45, speed: 32 },
  },
  {
    key: 'ember_flail',
    bounces: 2, bounceMul: 0.25,
    bounceBoom: { r: 4.6, dmgMul: 0.65, color: 0xff7a2a, burn: 10 },
  },
  {
    key: 'void_harpoon',
    yank: { speed: 16, loose: 5 },
  },
  {
    key: 'eclipse_cleaver',
    cleaveR: 5.4, cleaveMul: 0.78, cleaveMax: 6,
    wave: { proj: 'moonblade', count: 3, spread: 0.28, dmgMul: 0.62, speed: 26, loose: 5, pierce: true },
  },
  {
    key: 'starfall_blade',
    cleaveR: 4.2, cleaveMul: 0.65, cleaveMax: 4,
    wave: { proj: 'aetherbolt', count: 2, spread: 0.18, dmgMul: 0.58, speed: 34, pierce: true },
  },
  {
    key: 'comet_bow',
    fan: { count: 3, spread: 0.24, dmgMul: 0.62 },
    homing: 12,
  },
];

const BY_KEY = new Map<string, WeaponArchetype>(ARCHETYPE_LIST.map((a) => [a.key, a]));

export const archetypeOf = (key: string | undefined): WeaponArchetype | null => (key ? BY_KEY.get(key) ?? null : null);
