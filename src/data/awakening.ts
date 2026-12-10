// 4-Act Awakening Progression & Guide catalog: 20 curated milestones across 4 Acts (5 per Act).
// Pure machine-keyed data with zero runtime dependencies and zero raw UI prose strings
// (player-facing titles & hints live in text JSONs; JSDoc comments describe each milestone).

export type AwakeningActId = 1 | 2 | 3 | 4;

export type AwakeningMilestoneKey =
  // Act I — The Living Ground & First Arts (Survival -> Hunter)
  | 'act1_hearth'
  | 'act1_first_scroll'
  | 'act1_hero_weapon'
  | 'act1_vanahar'
  | 'act1_maruhar'
  // Act II — The Turn & Hollow Mastery (Hunter -> Duelist)
  | 'act2_the_turn'
  | 'act2_hollow_gate'
  | 'act2_echo_bond'
  | 'act2_skill_arsenal'
  | 'act2_guhamat'
  // Act III — Skyrift Sovereignty & Synergy (Duelist -> Sky-Sovereign)
  | 'act3_islands'
  | 'act3_playstyle_armor'
  | 'act3_synergy_master'
  | 'act3_jimut_ratan'
  | 'act3_starfall'
  // Act IV — The Seam & Bespoke Domain Sovereigns (Endgame Legend)
  | 'act4_kuranga_nihan'
  | 'act4_grand_arsenal'
  | 'act4_cleft_moon'
  | 'act4_tempest_eye'
  | 'act4_solar_crucible';

export interface AwakeningStatBonus {
  /** Permanent bonus to maximum HP. */
  readonly hp?: number;
  /** Permanent additive bonus to all-weapon damage multiplier (e.g. 0.05 = +5%). */
  readonly dmg?: number;
  /** Permanent additive bonus to Weapon Resonance Ultimate charge rate (e.g. 0.15 = +15%). */
  readonly resRate?: number;
  /** Permanent additive bonus to Concerto Swap charge rate (e.g. 0.15 = +15%). */
  readonly concertoRate?: number;
  /** Permanent additive bonus to critical strike chance (e.g. 0.1 = +10%). */
  readonly crit?: number;
  /** Permanent additive bonus to attack speed (e.g. 0.1 = +10%). */
  readonly atkSpeed?: number;
}

export interface AwakeningReward {
  readonly xp: number;
  readonly coins: number;
  readonly items?: readonly (readonly [string, number])[];
  readonly statBonus?: AwakeningStatBonus;
}

export interface AwakeningMilestoneData {
  readonly key: AwakeningMilestoneKey;
  readonly act: AwakeningActId;
  /** 1-based global progression order (1..20). */
  readonly order: number;
  /** Celebration particle & HUD accent color. */
  readonly color: number;
  readonly reward: AwakeningReward;
}

export interface AwakeningActDef {
  readonly act: AwakeningActId;
  readonly key: 'act1' | 'act2' | 'act3' | 'act4';
  readonly color: number;
  readonly milestoneKeys: readonly AwakeningMilestoneKey[];
}

/**
 * The 20 curated Awakening Milestones across 4 Acts (5 per Act), uniting
 * Living Ground -> The Turn (boss:3) -> The Hollow -> The Islands -> The Seam & 3 Bespoke Domain Sovereigns.
 */
export const AWAKENING_MILESTONES: readonly AwakeningMilestoneData[] = [
  // ---- Act I: The Living Ground & First Arts (Survival -> Hunter) ----
  /** 1. First Hearth / First Blood: craft or place a workbench/hearth, or defeat your first foe. Grants Leaf Glider. */
  {
    key: 'act1_hearth',
    act: 1,
    order: 1,
    color: 0x7ce878,
    reward: { xp: 40, coins: 0, items: [['leaf_glider', 1]] },
  },
  /** 2. First Scroll: learn your first Discoverable Active Skill Scroll (`learned.length >= 1`). */
  {
    key: 'act1_first_scroll',
    act: 1,
    order: 2,
    color: 0x6ce8ff,
    reward: { xp: 60, coins: 40 },
  },
  /** 3. First Hero Arm: craft or obtain any sculpted 3D hero weapon (`thorn_fangs`, `ashen_katana`, etc.). Grants Gale-Vault Scroll if not yet learned. */
  {
    key: 'act1_hero_weapon',
    act: 1,
    order: 3,
    color: 0xffb85c,
    reward: { xp: 80, coins: 0, items: [['scroll_gale_vault', 1]] },
  },
  /** 4. Canopy Breaker: slay Vanahar (`boss:1`). Permanent +10 max HP. */
  {
    key: 'act1_vanahar',
    act: 1,
    order: 4,
    color: 0x52e078,
    reward: { xp: 120, coins: 0, statBonus: { hp: 10 } },
  },
  /** 5. Dune Breaker: slay Maruhar (`boss:2`) and brace for the Ashen Marches. Grants Cinder Hound Whistle. */
  {
    key: 'act1_maruhar',
    act: 1,
    order: 5,
    color: 0xf2a648,
    reward: { xp: 180, coins: 0, items: [['ash_hound_whistle', 1]] },
  },

  // ---- Act II: The Turn & Hollow Mastery (Hunter -> Duelist) ----
  /** 6. The Turn: break the seal by slaying Kankal (`boss:3`). Permanent +5% all-weapon damage. */
  {
    key: 'act2_the_turn',
    act: 2,
    order: 6,
    color: 0xff6e3a,
    reward: { xp: 250, coins: 0, statBonus: { dmg: 0.05 } },
  },
  /** 7. Into The Hollow: step through the gate into The Hollow (`dim:1`). Grants 4x Sky-Cable Zipline Posts. */
  {
    key: 'act2_hollow_gate',
    act: 2,
    order: 7,
    color: 0x4ae6b8,
    reward: { xp: 180, coins: 0, items: [['zipline_post', 4]] },
  },
  /** 8. Echo Bond: equip or hold your first Living 3D Echo Companion. */
  {
    key: 'act2_echo_bond',
    act: 2,
    order: 8,
    color: 0xffd27a,
    reward: { xp: 160, coins: 90 },
  },
  /** 9. Growing Arsenal: learn 5+ distinct Active Skills (`learned.length >= 5`). Permanent +15% Concerto charge rate. */
  {
    key: 'act2_skill_arsenal',
    act: 2,
    order: 9,
    color: 0x8ef0ff,
    reward: { xp: 220, coins: 0, statBonus: { concertoRate: 0.15 } },
  },
  /** 10. Hollow Canopy Sovereign: slay Guhamat (`boss:4`). Permanent +15 max HP. */
  {
    key: 'act2_guhamat',
    act: 2,
    order: 10,
    color: 0x38f0d4,
    reward: { xp: 300, coins: 0, statBonus: { hp: 15 } },
  },

  // ---- Act III: Skyrift Sovereignty & Synergy (Duelist -> Sky-Sovereign) ----
  /** 11. Above the Clouds: enter The Islands (`dim:2`). Grants Sky-Strider Bridle. */
  {
    key: 'act3_islands',
    act: 3,
    order: 11,
    color: 0x78e8ff,
    reward: { xp: 260, coins: 0, items: [['cloud_strider_bridle', 1]] },
  },
  /** 12. Playstyle Regalia: wear a full 3-piece Sculpted Playstyle Hero Armor set (`skydancer`, `stormcaller`, `duelist`, or `crucible`). Permanent +15% Resonance charge rate. */
  {
    key: 'act3_playstyle_armor',
    act: 3,
    order: 12,
    color: 0xc07bff,
    reward: { xp: 300, coins: 0, statBonus: { resRate: 0.15 } },
  },
  /** 13. Synergy Virtuoso: trigger 3+ Cross-Weapon Elemental Reactions or Quick-Swap Intro Strikes. */
  {
    key: 'act3_synergy_master',
    act: 3,
    order: 13,
    color: 0xf6a0f0,
    reward: { xp: 280, coins: 150 },
  },
  /** 14. Twin Skybreakers: slay Jimut (`boss:5`) and Ratan (`boss:6`). Permanent +8% all-weapon damage. */
  {
    key: 'act3_jimut_ratan',
    act: 3,
    order: 14,
    color: 0x68c4ff,
    reward: { xp: 400, coins: 0, statBonus: { dmg: 0.08 } },
  },
  /** 15. Witness of Starfall: collect a fallen `star_shard` or survive a Starfall Meteorite crash. Grants Sundered Skiff hoverboard. */
  {
    key: 'act3_starfall',
    act: 3,
    order: 15,
    color: 0xd07aff,
    reward: { xp: 320, coins: 0, items: [['astral_hoverboard', 1]] },
  },

  // ---- Act IV: The Seam & Bespoke Domain Sovereigns (Endgame Legend) ----
  /** 16. The Last Two: slay Kuranga (`boss:7`) and Nihan (`boss:8`). Permanent +25 max HP. */
  {
    key: 'act4_kuranga_nihan',
    act: 4,
    order: 16,
    color: 0xff5ce0,
    reward: { xp: 600, coins: 0, statBonus: { hp: 25 } },
  },
  /** 17. Grand Arsenal: learn 12+ distinct Active Skills (`learned.length >= 12`). Permanent +10% all-weapon damage. */
  {
    key: 'act4_grand_arsenal',
    act: 4,
    order: 17,
    color: 0xffe26a,
    reward: { xp: 500, coins: 0, statBonus: { dmg: 0.1 } },
  },
  /** 18. Sundered Moon: defeat Khanda-Candra inside the Sundered Moon Domain (`domain:moonsword`). Permanent +10% crit & +10% Resonance charge rate. */
  {
    key: 'act4_cleft_moon',
    act: 4,
    order: 18,
    color: 0xe85aff,
    reward: { xp: 800, coins: 0, statBonus: { crit: 0.1, resRate: 0.1 } },
  },
  /** 19. Eye of the Tempest: defeat Vajra-Jimut inside the Tempest Eye Domain (`domain:tempest`). Permanent +10% attack speed. */
  {
    key: 'act4_tempest_eye',
    act: 4,
    order: 19,
    color: 0x6ce8ff,
    reward: { xp: 900, coins: 0, statBonus: { atkSpeed: 0.1 } },
  },
  /** 20. Solar Crucible: defeat Surya-Kund inside the Solar Crucible Domain (`domain:solar`). Permanent +40 max HP & +12% all-weapon damage. */
  {
    key: 'act4_solar_crucible',
    act: 4,
    order: 20,
    color: 0xffaa38,
    reward: { xp: 1200, coins: 0, statBonus: { hp: 40, dmg: 0.12 } },
  },
];

/** The 4 Acts of the Awakening Progression spine, each containing 5 milestones. */
export const AWAKENING_ACTS: readonly AwakeningActDef[] = [
  /** Act I: The Living Ground & First Arts (Survival -> Hunter). */
  {
    act: 1,
    key: 'act1',
    color: 0x7ce878,
    milestoneKeys: ['act1_hearth', 'act1_first_scroll', 'act1_hero_weapon', 'act1_vanahar', 'act1_maruhar'],
  },
  /** Act II: The Turn & Hollow Mastery (Hunter -> Duelist). */
  {
    act: 2,
    key: 'act2',
    color: 0x4ae6b8,
    milestoneKeys: ['act2_the_turn', 'act2_hollow_gate', 'act2_echo_bond', 'act2_skill_arsenal', 'act2_guhamat'],
  },
  /** Act III: Skyrift Sovereignty & Synergy (Duelist -> Sky-Sovereign). */
  {
    act: 3,
    key: 'act3',
    color: 0x78e8ff,
    milestoneKeys: ['act3_islands', 'act3_playstyle_armor', 'act3_synergy_master', 'act3_jimut_ratan', 'act3_starfall'],
  },
  /** Act IV: The Seam & Bespoke Domain Sovereigns (Endgame Legend). */
  {
    act: 4,
    key: 'act4',
    color: 0xffaa38,
    milestoneKeys: ['act4_kuranga_nihan', 'act4_grand_arsenal', 'act4_cleft_moon', 'act4_tempest_eye', 'act4_solar_crucible'],
  },
];

const BY_KEY = new Map<string, AwakeningMilestoneData>(AWAKENING_MILESTONES.map((m) => [m.key, m]));
const BY_ACT = new Map<AwakeningActId, AwakeningActDef>(AWAKENING_ACTS.map((a) => [a.act, a]));
const MILESTONES_BY_ACT = new Map<AwakeningActId, readonly AwakeningMilestoneData[]>(
  AWAKENING_ACTS.map((a) => [a.act, AWAKENING_MILESTONES.filter((m) => m.act === a.act)]),
);

/** Look up an Awakening milestone definition by machine key. */
export function awakeningMilestoneOf(key: string): AwakeningMilestoneData | undefined {
  return BY_KEY.get(key);
}

/** Look up an Awakening Act definition by act number (`1..4`). */
export function awakeningActOf(act: AwakeningActId): AwakeningActDef {
  return BY_ACT.get(act) ?? AWAKENING_ACTS[0];
}

/** Return the 5 Awakening milestones belonging to `act` in progression order. */
export function milestonesInAct(act: AwakeningActId): readonly AwakeningMilestoneData[] {
  return MILESTONES_BY_ACT.get(act) ?? [];
}
