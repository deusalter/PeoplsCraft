// Discoverable Active Skills taught permanently by lootable Skill Scrolls.
// Castable with KeyB and cycleable with KeyN, independent of the held weapon.
// Pure machine-keyed data (player-facing titles & descriptions live in items.ts and text JSONs).

export type ActiveSkillKey =
  | 'root_snare'
  | 'sand_step'
  | 'spore_nova'
  | 'prism_clone'
  | 'tempest_spear'
  | 'astral_well'
  | 'lunar_rift'
  | 'solar_aegis';

export interface ActiveSkillDef {
  readonly key: ActiveSkillKey;
  readonly scrollKey: string;
  readonly cd: number;
  readonly mana: number;
  readonly color: number;
  readonly tier: 1 | 2 | 3 | 4 | 5 | 6;
}

export const ACTIVE_SKILLS: readonly ActiveSkillDef[] = [
  /** Woodland Ruins / Vanahar: 7-block ring of thorny root spires that lift, strike, and loosen nearby foes. */
  { key: 'root_snare', scrollKey: 'scroll_root_snare', cd: 8, mana: 12, color: 0x52e078, tier: 1 },
  /** Desert Vaults / Maruhar: 9-block forward grit tunnel through foes with brief evasion and golden exit shockwave. */
  { key: 'sand_step', scrollKey: 'scroll_sand_step', cd: 6, mana: 10, color: 0xf2c056, tier: 2 },
  /** Hollow Vaults / Guhamat: 8.5-block glowing spore dome that strikes/loosens foes and restores life per foe hit. */
  { key: 'spore_nova', scrollKey: 'scroll_spore_nova', cd: 10, mana: 16, color: 0x38f0d4, tier: 3 },
  /** Islands Vaults / Ratan: leaves a crystalline mirage decoy that shatters after 2.4s into 8 prism blasts. */
  { key: 'prism_clone', scrollKey: 'scroll_prism_clone', cd: 11, mana: 18, color: 0x78e8ff, tier: 4 },
  /** Skyrift / Jimut: sky-to-ground lightning halberd onto aimed point up to 18 blocks, chaining across 5 foes. */
  { key: 'tempest_spear', scrollKey: 'scroll_tempest_spear', cd: 9, mana: 16, color: 0x68c4ff, tier: 4 },
  /** Starfall Meteorites / Deep Vaults: hurls a miniature gravity star that pulls foes for 2.2s before imploding. */
  { key: 'astral_well', scrollKey: 'scroll_astral_well', cd: 13, mana: 22, color: 0x9c7cff, tier: 5 },
  /** Khanda-Candra / Seam Beacons: 8-block blink-step leaving 3 suspended crescent rifts that cleave 0.45s later. */
  { key: 'lunar_rift', scrollKey: 'scroll_lunar_rift', cd: 12, mana: 24, color: 0xe85aff, tier: 6 },
  /** Cairn / Ashen Vaults: molten shield burst + 6s ward that negates and reflects the next hostile blow. */
  { key: 'solar_aegis', scrollKey: 'scroll_solar_aegis', cd: 14, mana: 20, color: 0xffaa38, tier: 5 },
];

const BY_KEY = new Map<string, ActiveSkillDef>(ACTIVE_SKILLS.map((s) => [s.key, s]));
const BY_SCROLL = new Map<string, ActiveSkillDef>(ACTIVE_SKILLS.map((s) => [s.scrollKey, s]));

/** Look up an Active Skill definition by skill key. */
export function activeSkillOf(key: string): ActiveSkillDef | undefined {
  return BY_KEY.get(key);
}

/** Look up an Active Skill definition by its lootable scroll item key. */
export function activeSkillByScroll(scrollKey: string): ActiveSkillDef | undefined {
  return BY_SCROLL.get(scrollKey);
}
