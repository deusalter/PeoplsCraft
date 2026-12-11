// Pure Character Sheet, Loadout Stats, Active Flasks, Sanctuary Trophy Aura, and Crucible Trial
// Scoreboard view-model for the unified Build/Loadout screen. Zero DOM or Three.js dependencies.
import { hasText, tx } from '../../core/text';
import { echoOf } from '../../data/echoes';
import { heroWeaponSpecOf } from '../../data/heavyArts';
import { ITEMS, type Style, itemName } from '../../data/items';
import {
  MAX_TEMPER_LEVEL,
  type TemperLevel,
  capstoneForStyle,
  temperTierOf,
} from '../../data/mastery';
import { wingOf } from '../../data/mobility';
import type { ElementKind } from '../../data/synergy';
import { TRIAL_TIERS, type TrialGrade, type TrialTierKey } from '../../data/trials';
import { BOSS_TROPHIES, type TrophyAuraStatKey } from '../../data/trophies';
import type { Inventory } from '../../sim/inventory';
import {
  BUFFS,
  type PlayerStats,
  TROPHY_AURA_CAPS,
  type TrophyAuraBonuses,
  computeTrophyAura,
} from '../../sim/stats';
import type { Colour } from '../kit/palette';
import { loadoutModel } from './loadout';
import { FLASK_BUFF_KEYS, FLASK_META, type FlaskBuffKey } from './states';
import { isTrophyUnlocked } from './trophyHall';

export type TrialGradeLetter = 'S' | 'A' | 'B' | 'C' | null;

export interface LoadoutWeaponDetail {
  key: string;
  name: string;
  rarity: number;
  baseDmg: number;
  style: Style;
  element: ElementKind | null;
  elementName: string;
  temperLevel: TemperLevel;
  temperTag: string;
  temperName: string | null;
  temperDmgPct: number;
  temperCritPct: number;
  temperResPct: number;
  capstoneName: string | null;
}

export interface LoadoutArmorDetail {
  setKey: string | null;
  setName: string | null;
  hero: boolean;
  pieces: number;
  total: number;
  active: boolean;
  bonusText: string;
  iconKey: string | null;
  pieceKeys: (string | null)[];
}

export interface LoadoutWingDetail {
  key: string;
  name: string;
  tier: number;
  flightSec: number;
  airSpeedMul: number;
  hover: boolean;
}

export interface LoadoutRelicItem {
  slot: number;
  key: string;
  name: string;
  rarity: number;
  isWing: boolean;
  isEcho: boolean;
}

export interface CoreCombatStats {
  level: number;
  atk: number;
  def: number;
  critPct: number;
  spdPct: number;
  resPct: number;
  maxHp: number;
  maxMana: number;
}

export interface ActiveFlaskEntry {
  key: FlaskBuffKey;
  tag: string;
  name: string;
  accent: Colour;
  active: boolean;
  remainingSec: number;
}

export interface TrophyAuraSummary {
  ownedCount: number;
  inventoryCount: number;
  total: number;
  bonuses: TrophyAuraBonuses;
  cappedLines: string[];
  hasAuras: boolean;
}

export interface TrialTierScoreRow {
  key: TrialTierKey;
  tierIdx: number;
  name: string;
  bossRush: boolean;
  cleared: boolean;
  bestGrade: TrialGrade | null;
  gradeLetter: TrialGradeLetter;
  clears: number;
  timePar: number;
}

export interface TrialScoreboardSummary {
  rows: TrialTierScoreRow[];
  clearedCount: number;
  total: number;
  mythicCount: number;
  totalClears: number;
}

export interface LoadoutStatsModel {
  weapon: LoadoutWeaponDetail | null;
  armor: LoadoutArmorDetail;
  wing: LoadoutWingDetail | null;
  relics: LoadoutRelicItem[];
  stats: CoreCombatStats;
  flasks: ActiveFlaskEntry[];
  activeFlaskCount: number;
  trophyAuras: TrophyAuraSummary;
  trials: TrialScoreboardSummary;
}

const TRIAL_GRADE_ORDER: readonly TrialGrade[] = ['mythic', 'gold', 'silver', 'bronze'];

const AURA_FIELDS: readonly (readonly [
  field: keyof typeof TROPHY_AURA_CAPS,
  stat: TrophyAuraStatKey,
  isPct: boolean,
])[] = [
  ['maxHp', 'max_hp', false],
  ['def', 'armor', false],
  ['crit', 'crit_chance', true],
  ['dmgMul', 'all_damage', true],
  ['meleeMul', 'melee_damage', true],
  ['rangedMul', 'ranged_damage', true],
  ['spellMul', 'spell_damage', true],
  ['moveMul', 'move_speed', true],
  ['glideMul', 'glide_speed', true],
  ['staminaRegenMul', 'stamina_regen', true],
  ['resonanceGain', 'resonance_gain', true],
  ['postureBreakMul', 'posture_break', true],
  ['lifeLeech', 'life_leech', true],
];

function clampTemperLevel(raw: unknown): TemperLevel {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 0;
  const n = Math.trunc(raw);
  if (n <= 0) return 0;
  if (n >= MAX_TEMPER_LEVEL) return MAX_TEMPER_LEVEL;
  return n as TemperLevel;
}

/** Map a Crucible Trial grade to its compact scoreboard rank letter (`S`, `A`, `B`, `C`, or `null`). */
export function trialGradeLetter(grade: TrialGrade | null): TrialGradeLetter {
  switch (grade) {
    case 'mythic': return 'S';
    case 'gold': return 'A';
    case 'silver': return 'B';
    case 'bronze': return 'C';
    default: return null;
  }
}

function buildWeaponDetail(
  inv: Inventory,
  baseWeapon: ReturnType<typeof loadoutModel>['weapon'],
): { detail: LoadoutWeaponDetail | null; dmgMul: number; critBonus: number; resMul: number } {
  const held = inv.held();
  if (!baseWeapon || !held) {
    return { detail: null, dmgMul: 0, critBonus: 0, resMul: 0 };
  }
  const def = ITEMS.get(held.k);
  const hero = heroWeaponSpecOf(held.k);
  const wpn = def?.weapon ?? hero?.weapon;
  if (!wpn) {
    return { detail: null, dmgMul: 0, critBonus: 0, resMul: 0 };
  }

  const temperLevel = clampTemperLevel(held.t);
  const tier = temperLevel > 0 ? temperTierOf(temperLevel) : null;
  const dmgMul = tier?.damageMul ?? 0;
  const critBonus = tier?.critBonus ?? 0;
  const resMul = tier?.resonanceGainMul ?? 0;

  let temperName: string | null = null;
  if (tier) {
    const tmpId = `ui.books:bld_tmp.${tier.key}`;
    temperName = hasText(tmpId) ? tx(tmpId) : tier.name;
  }

  let capstoneName: string | null = null;
  if (temperLevel >= MAX_TEMPER_LEVEL) {
    const cap = capstoneForStyle(wpn.style);
    const capId = `ui.books:bld_cap.${cap.key}`;
    capstoneName = hasText(capId) ? tx(capId) : cap.name;
  }

  return {
    detail: {
      key: baseWeapon.key,
      name: baseWeapon.name,
      rarity: def?.rarity ?? 0,
      baseDmg: wpn.dmg,
      style: wpn.style,
      element: baseWeapon.element,
      elementName: baseWeapon.elementName,
      temperLevel,
      temperTag: `+${temperLevel}`,
      temperName,
      temperDmgPct: Math.round(dmgMul * 100),
      temperCritPct: Math.round(critBonus * 100),
      temperResPct: Math.round(resMul * 100),
      capstoneName,
    },
    dmgMul,
    critBonus,
    resMul,
  };
}

function buildArmorDetail(
  inv: Inventory,
  baseSet: ReturnType<typeof loadoutModel>['set'],
): LoadoutArmorDetail {
  const pieceKeys: (string | null)[] = [
    inv.armor[0]?.k ?? null,
    inv.armor[1]?.k ?? null,
    inv.armor[2]?.k ?? null,
  ];
  const order: readonly number[] = [1, 0, 2];

  let iconKey: string | null = null;
  if (baseSet) {
    for (const idx of order) {
      const k = pieceKeys[idx];
      if (k && ITEMS.get(k)?.armor?.set === baseSet.key) {
        iconKey = k;
        break;
      }
    }
  }
  if (!iconKey) {
    iconKey = pieceKeys[1] ?? pieceKeys[0] ?? pieceKeys[2] ?? null;
  }

  if (baseSet) {
    return {
      setKey: baseSet.key,
      setName: baseSet.name,
      hero: baseSet.hero,
      pieces: Math.min(3, baseSet.count),
      total: 3,
      active: baseSet.active,
      bonusText: baseSet.bonus,
      iconKey,
      pieceKeys,
    };
  }

  const wornCount = (pieceKeys[0] ? 1 : 0) + (pieceKeys[1] ? 1 : 0) + (pieceKeys[2] ? 1 : 0);
  return {
    setKey: null,
    setName: null,
    hero: false,
    pieces: wornCount,
    total: 3,
    active: false,
    bonusText: '',
    iconKey,
    pieceKeys,
  };
}

function buildWingDetail(baseWing: ReturnType<typeof loadoutModel>['wing']): LoadoutWingDetail | null {
  if (!baseWing) return null;
  return {
    key: baseWing.key,
    name: baseWing.name,
    tier: baseWing.tier,
    flightSec: baseWing.time,
    airSpeedMul: baseWing.horizMul,
    hover: baseWing.hover,
  };
}

function buildRelics(inv: Inventory): LoadoutRelicItem[] {
  const out: LoadoutRelicItem[] = [];
  const limit = Math.min(5, inv.acc.length);
  for (let slot = 0; slot < limit; slot++) {
    const s = inv.acc[slot];
    if (!s) continue;
    const def = ITEMS.get(s.k);
    out.push({
      slot,
      key: s.k,
      name: def ? itemName(s) : s.k,
      rarity: def?.rarity ?? 0,
      isWing: wingOf(s.k) !== null,
      isEcho: echoOf(s.k) !== null,
    });
  }
  return out;
}

function buildTrophyAuras(inv: Inventory, flags: ReadonlySet<string>): TrophyAuraSummary {
  const bonuses = computeTrophyAura(inv);
  const carried = new Set<string>(bonuses.ids);
  let ownedCount = 0;
  for (const def of BOSS_TROPHIES) {
    if (carried.has(def.id) || isTrophyUnlocked(def, flags)) ownedCount++;
  }

  const cappedLines: string[] = [];
  for (const [field, stat, isPct] of AURA_FIELDS) {
    const val = Math.min(TROPHY_AURA_CAPS[field], bonuses[field]);
    if (val <= 0) continue;
    const n = isPct ? Math.round(val * 100) : Math.round(val);
    if (n > 0) cappedLines.push(tx(`ui.books:trp_stat.${stat}`, { n }));
  }

  return {
    ownedCount,
    inventoryCount: bonuses.count,
    total: BOSS_TROPHIES.length,
    bonuses,
    cappedLines,
    hasAuras: cappedLines.length > 0,
  };
}

function buildTrialScoreboard(flags: ReadonlySet<string>): TrialScoreboardSummary {
  let clearedCount = 0;
  let mythicCount = 0;
  let totalClears = 0;

  const rows: TrialTierScoreRow[] = TRIAL_TIERS.map((t) => {
    let bestGrade: TrialGrade | null = null;
    let gradesFound = 0;
    for (const g of TRIAL_GRADE_ORDER) {
      if (flags.has('trial_grade:' + t.key + ':' + g)) {
        gradesFound++;
        if (bestGrade === null) bestGrade = g;
      }
    }

    const cleared = bestGrade !== null || flags.has('trial:' + t.key);
    if (cleared && bestGrade === null) bestGrade = 'bronze';

    const clearsPrefix = 'trial_clears:' + t.key + ':';
    let explicitClears = 0;
    for (const f of flags) {
      if (!f.startsWith(clearsPrefix)) continue;
      const parsed = Number.parseInt(f.slice(clearsPrefix.length), 10);
      if (Number.isFinite(parsed) && parsed > explicitClears) explicitClears = parsed;
    }

    const clears = cleared ? Math.max(explicitClears, gradesFound, 1) : 0;
    const tierId = 'trial.tier:' + t.key;
    const name = hasText(tierId) ? tx(tierId) : t.key;

    if (cleared) clearedCount++;
    if (bestGrade === 'mythic') mythicCount++;
    totalClears += clears;

    return {
      key: t.key,
      tierIdx: t.tierIdx,
      name,
      bossRush: t.bossRush,
      cleared,
      bestGrade,
      gradeLetter: trialGradeLetter(bestGrade),
      clears,
      timePar: t.timePar,
    };
  });

  return {
    rows,
    clearedCount,
    total: TRIAL_TIERS.length,
    mythicCount,
    totalClears,
  };
}

/** Build the pure Character Sheet, Loadout Stats, Active Flasks, Trophy Aura, and Trial Scoreboard model. */
export function loadoutStatsModel(
  inv: Inventory,
  stats: PlayerStats,
  flags: ReadonlySet<string>,
): LoadoutStatsModel {
  const base = loadoutModel(inv, stats);
  const { detail: weapon, dmgMul: temperDmgMul, critBonus: temperCrit, resMul: temperRes } = buildWeaponDetail(inv, base.weapon);
  const armor = buildArmorDetail(inv, base.set);
  const wing = buildWingDetail(base.wing);
  const relics = buildRelics(inv);
  const trophyAuras = buildTrophyAuras(inv, flags);
  const trials = buildTrialScoreboard(flags);

  let activeFlaskCount = 0;
  const flasks: ActiveFlaskEntry[] = FLASK_BUFF_KEYS.map((key) => {
    const meta = FLASK_META[key];
    const sec = stats.buffs.get(key) ?? 0;
    const active = sec > 0;
    if (active) activeFlaskCount++;
    return {
      key,
      tag: meta.tag,
      name: BUFFS[key]?.name ?? key,
      accent: meta.accent,
      active,
      remainingSec: active ? Math.ceil(sec) : 0,
    };
  });

  const d = stats.d as Partial<Record<string, number>>;
  const baseDmgBonus = d.dmg ?? 0;
  const atk = weapon
    ? Math.round(weapon.baseDmg * (1 + baseDmgBonus + (d[weapon.style] ?? 0) + temperDmgMul + trophyAuras.bonuses.dmgMul))
    : Math.max(1, Math.round(4 * (1 + baseDmgBonus)));
  const def = Math.round(d.def ?? 0);
  const critPct = Math.round(Math.min(1, Math.max(0, 0.05 + (d.crit ?? 0) + temperCrit + trophyAuras.bonuses.crit)) * 100);
  const spdPct = Math.round((1 + (d.speed ?? 0) + trophyAuras.bonuses.moveMul) * 100);
  const hasResFlask = (stats.buffs.get('flask_resonance') ?? 0) > 0;
  const resPct = Math.round((temperRes + trophyAuras.bonuses.resonanceGain + (hasResFlask ? 0.3 : 0)) * 100);

  return {
    weapon,
    armor,
    wing,
    relics,
    stats: {
      level: stats.level,
      atk,
      def,
      critPct,
      spdPct,
      resPct,
      maxHp: stats.maxHp,
      maxMana: stats.maxMana,
    },
    flasks,
    activeFlaskCount,
    trophyAuras,
    trials,
  };
}
