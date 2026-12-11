// Pure view-model for live gear comparison deltas (weapons, armor, wings, relics, and tempering previews).
// Zero DOM or Three.js dependencies. Uses strictly named 49-colour kit palette tones and tx(...) lookups.
import { hasText, tx } from '../../core/text';
import { type Item, type ItemDef, MOD_BY_KEY, type Stats, item, itemName } from '../../data/items';
import { MAX_TEMPER_LEVEL, temperTierOf } from '../../data/mastery';
import { wingOf } from '../../data/mobility';
import type { Inventory, Slot } from '../../sim/inventory';
import { getTemperLevel } from '../../sim/mastery';
import type { Colour } from '../kit/palette';

export type GearDeltaSign = 'up' | 'down' | 'same';
export type GearVerdict = 'upgrade' | 'sidegrade' | 'downgrade' | 'equipped' | 'new';
export type GearCompareKind = 'weapon' | 'armor' | 'wing' | 'relic' | 'temper';

export interface GearDeltaRow {
  readonly key: string;
  readonly label: string;
  readonly cur: number;
  readonly next: number;
  readonly delta: number;
  readonly sign: GearDeltaSign;
  readonly formatted: string;
  readonly tone: Colour;
}

export interface GearCompareModel {
  readonly kind: GearCompareKind;
  readonly candidateName: string;
  readonly equippedName: string | null;
  readonly verdict: GearVerdict;
  readonly verdictLabel: string;
  readonly verdictTone: Colour;
  readonly deltas: readonly GearDeltaRow[];
  readonly summaryChip: string;
}

export interface GearCompareOptions {
  readonly sameSlot?: boolean;
  readonly light?: boolean;
  /** Override equipped reference item for direct comparisons. */
  readonly against?: Slot;
}

type DeltaUnit = 'int' | 'pct' | 'sec';

const VERDICT_FALLBACK: Readonly<Record<GearVerdict, string>> = {
  upgrade: 'upgrade',
  sidegrade: 'sidegrade',
  downgrade: 'downgrade',
  equipped: 'equipped',
  new: 'new',
};

const STAT_FALLBACK: Readonly<Record<string, string>> = {
  atk: 'atk',
  dps: 'dps',
  def: 'def',
  crit: 'crit',
  spd: 'spd',
  hp: 'hp',
  mana: 'mana',
  flight: 'fly',
  res: 'res',
  dmg: 'dmg',
};

function safeItemDef(key: string): ItemDef | null {
  try {
    return item(key);
  } catch {
    return null;
  }
}

function verdictText(v: GearVerdict): string {
  const id = 'ui.core:cmp_v.' + v;
  return hasText(id) ? tx(id) : VERDICT_FALLBACK[v].toUpperCase();
}

function statText(key: string): string {
  const id = 'ui.core:cmp_s.' + key;
  return hasText(id) ? tx(id) : (STAT_FALLBACK[key] ?? key).toUpperCase();
}

function deltaTone(sign: GearDeltaSign, light: boolean): Colour {
  if (sign === 'up') return light ? 'growth.dk' : 'growth.lt';
  if (sign === 'down') return light ? 'blood.dk' : 'blood.lt';
  return light ? 'ink.faded' : 'root.4';
}

function verdictToneOf(verdict: GearVerdict, light: boolean): Colour {
  switch (verdict) {
    case 'upgrade': return light ? 'growth.dk' : 'growth.lt';
    case 'downgrade': return light ? 'blood.dk' : 'blood.lt';
    case 'sidegrade': return light ? 'ember.dk' : 'ember.lt';
    case 'equipped': return light ? 'arm.dk' : 'arm.lt';
    case 'new': return light ? 'cyan.dk' : 'cyan.lt';
  }
}

function sameGear(a: Item, b: Item): boolean {
  return a.k === b.k && (a.m ?? undefined) === (b.m ?? undefined) && getTemperLevel(a) === getTemperLevel(b);
}

function roundTenth(n: number): number {
  return Math.round(n * 10) / 10;
}

function makeDeltaRow(
  key: string,
  cur: number,
  next: number,
  unit: DeltaUnit,
  light: boolean,
  invert = false,
): GearDeltaRow {
  const cVal = unit === 'sec' ? roundTenth(cur) : Math.round(cur);
  const nVal = unit === 'sec' ? roundTenth(next) : Math.round(next);
  const delta = unit === 'sec' ? roundTenth(nVal - cVal) : nVal - cVal;

  let sign: GearDeltaSign = 'same';
  if (delta > 0) sign = invert ? 'down' : 'up';
  else if (delta < 0) sign = invert ? 'up' : 'down';

  let formatted = '=';
  if (delta !== 0) {
    const prefix = delta > 0 ? '+' : '-';
    if (unit === 'sec') {
      formatted = `${prefix}${Math.abs(delta).toFixed(1)}s`;
    } else if (unit === 'pct') {
      formatted = `${prefix}${Math.abs(delta)}%`;
    } else {
      formatted = `${prefix}${Math.abs(delta)}`;
    }
  }

  return {
    key,
    label: statText(key),
    cur: cVal,
    next: nVal,
    delta,
    sign,
    formatted,
    tone: deltaTone(sign, light),
  };
}

function statWeight(kind: GearCompareKind, key: string): number {
  if (key === 'atk' || key === 'dps' || key === 'flight') return 2;
  if (key === 'def' && kind === 'armor') return 2;
  return 1;
}

function computeVerdict(
  kind: GearCompareKind,
  deltas: readonly GearDeltaRow[],
  equipped: Slot,
  isSame: boolean,
): GearVerdict {
  if (isSame) return 'equipped';
  if (!equipped) return 'new';

  let ups = 0;
  let downs = 0;
  let weighted = 0;
  for (const row of deltas) {
    if (row.sign === 'up') {
      ups++;
      weighted += statWeight(kind, row.key);
    } else if (row.sign === 'down') {
      downs++;
      weighted -= statWeight(kind, row.key);
    }
  }

  if (ups > 0 && downs === 0) return 'upgrade';
  if (downs > 0 && ups === 0) return 'downgrade';
  if (ups === 0 && downs === 0) return 'sidegrade';
  if (weighted > 0) return 'upgrade';
  if (weighted < 0) return 'downgrade';
  return 'sidegrade';
}

function buildSummaryChip(verdict: GearVerdict, verdictLabel: string, deltas: readonly GearDeltaRow[]): string {
  if (verdict === 'equipped') return verdictLabel;
  const nonZero = deltas.filter((r) => r.delta !== 0);
  const picks = (nonZero.length > 0 ? nonZero : deltas).slice(0, 2);
  if (picks.length === 0) return verdictLabel;
  return picks.map((r) => `${r.label} ${r.formatted}`).join(', ');
}

interface WeaponMetrics {
  readonly atk: number;
  readonly dps: number;
  readonly crit: number;
  readonly res: number;
  readonly mana: number;
}

function weaponMetricsOf(it: Item, temperOverride?: number): WeaponMetrics | null {
  const def = safeItemDef(it.k);
  if (!def || !def.weapon || def.tool) return null;
  const wpn = def.weapon;
  const lvl = temperOverride !== undefined ? temperOverride : getTemperLevel(it);
  const tier = temperTierOf(lvl);
  const temperDamageMul = tier?.damageMul ?? 0;
  const temperCritBonus = tier?.critBonus ?? 0;
  const temperResGain = tier?.resonanceGainMul ?? 0;
  const modStats: Stats | undefined = it.m ? MOD_BY_KEY.get(it.m)?.stats : undefined;
  const itemStats: Stats | undefined = def.stats;

  const modDmgPct =
    (modStats?.dmg ?? 0) +
    (modStats?.[wpn.style] ?? 0) +
    (itemStats?.dmg ?? 0) +
    (itemStats?.[wpn.style] ?? 0);
  const modAtkSpeed = (modStats?.atkSpeed ?? 0) + (itemStats?.atkSpeed ?? 0);
  const modCrit = (modStats?.crit ?? 0) + (itemStats?.crit ?? 0);

  const atk = Math.round(wpn.dmg * (1 + temperDamageMul + modDmgPct));
  const dps = Math.round(atk * wpn.rate * (1 + modAtkSpeed));
  const crit = Math.round((temperCritBonus + modCrit) * 100);
  const res = Math.round(temperResGain * 100);
  const mana = wpn.mana ?? 0;
  return { atk, dps, crit, res, mana };
}

interface StatMetrics {
  readonly def: number;
  readonly hp: number;
  readonly crit: number;
  readonly spd: number;
  readonly dmg: number;
  readonly mana: number;
}

function styleBonus(s: Stats | undefined): number {
  if (!s) return 0;
  return (s.melee ?? 0) + (s.ranged ?? 0) + (s.magic ?? 0) + (s.summon ?? 0);
}

function statMetricsOf(it: Item | null): StatMetrics {
  if (!it) return { def: 0, hp: 0, crit: 0, spd: 0, dmg: 0, mana: 0 };
  const def = safeItemDef(it.k);
  const base = def?.stats;
  const mod = it.m ? MOD_BY_KEY.get(it.m)?.stats : undefined;
  const speedRaw = (base?.speed ?? 0) + (mod?.speed ?? 0);
  const atkSpeedRaw = (base?.atkSpeed ?? 0) + (mod?.atkSpeed ?? 0);
  return {
    def: (base?.def ?? 0) + (mod?.def ?? 0),
    hp: (base?.hp ?? 0) + (mod?.hp ?? 0),
    crit: Math.round(((base?.crit ?? 0) + (mod?.crit ?? 0)) * 100),
    spd: Math.round((speedRaw !== 0 ? speedRaw : atkSpeedRaw) * 100),
    dmg: Math.round(((base?.dmg ?? 0) + (mod?.dmg ?? 0) + styleBonus(base) + styleBonus(mod)) * 100),
    mana: (base?.mana ?? 0) + (mod?.mana ?? 0),
  };
}

function findEquippedWeapon(inv: Inventory | null | undefined): Slot {
  if (!inv) return null;
  const held = inv.held();
  if (held) {
    const hd = safeItemDef(held.k);
    if (hd && hd.weapon && !hd.tool) return held;
  }
  const lim = Math.min(9, inv.slots.length);
  for (let i = 0; i < lim; i++) {
    const s = inv.slots[i];
    if (!s) continue;
    const sd = safeItemDef(s.k);
    if (sd && sd.weapon && !sd.tool) return s;
  }
  return null;
}

function findEquippedWing(inv: Inventory | null | undefined): Slot {
  if (!inv) return null;
  let best: Slot = null;
  let bestTier = -1;
  for (const s of inv.acc) {
    if (!s) continue;
    const w = wingOf(s.k);
    if (w && w.tier > bestTier) {
      best = s;
      bestTier = w.tier;
    }
  }
  return best;
}

function compareWeapon(candidate: Item, inv: Inventory | null | undefined, opts?: GearCompareOptions): GearCompareModel | null {
  const next = weaponMetricsOf(candidate);
  if (!next) return null;
  const light = !!opts?.light;
  const equipped = opts?.against !== undefined ? opts.against : findEquippedWeapon(inv);
  const isSame = !!opts?.sameSlot || (equipped !== null && sameGear(candidate, equipped));
  const cur = isSame ? next : (equipped ? weaponMetricsOf(equipped) : null);

  const deltas: GearDeltaRow[] = [];
  if (!cur) {
    deltas.push(makeDeltaRow('atk', 0, next.atk, 'int', light));
    deltas.push(makeDeltaRow('dps', 0, next.dps, 'int', light));
    if (next.crit > 0) deltas.push(makeDeltaRow('crit', 0, next.crit, 'pct', light));
    if (next.res > 0) deltas.push(makeDeltaRow('res', 0, next.res, 'pct', light));
  } else {
    deltas.push(makeDeltaRow('atk', cur.atk, next.atk, 'int', light));
    deltas.push(makeDeltaRow('dps', cur.dps, next.dps, 'int', light));
    if (cur.crit !== 0 || next.crit !== 0) deltas.push(makeDeltaRow('crit', cur.crit, next.crit, 'pct', light));
    if (cur.res !== 0 || next.res !== 0) deltas.push(makeDeltaRow('res', cur.res, next.res, 'pct', light));
    if (cur.mana !== 0 || next.mana !== 0) deltas.push(makeDeltaRow('mana', cur.mana, next.mana, 'int', light, true));
  }

  const verdict = computeVerdict('weapon', deltas, equipped, isSame);
  const verdictLabel = verdictText(verdict);
  return {
    kind: 'weapon',
    candidateName: itemName(candidate),
    equippedName: equipped ? itemName(equipped) : null,
    verdict,
    verdictLabel,
    verdictTone: verdictToneOf(verdict, light),
    deltas,
    summaryChip: buildSummaryChip(verdict, verdictLabel, deltas),
  };
}

function compareArmor(candidate: Item, def: ItemDef, inv: Inventory | null | undefined, opts?: GearCompareOptions): GearCompareModel {
  const light = !!opts?.light;
  const slotIdx = def.armor!.slot;
  const equipped = opts?.against !== undefined ? opts.against : (inv?.armor[slotIdx] ?? null);
  const isSame = !!opts?.sameSlot || (equipped !== null && sameGear(candidate, equipped));
  const next = statMetricsOf(candidate);
  const cur = isSame ? next : statMetricsOf(equipped);

  const deltas: GearDeltaRow[] = [];
  deltas.push(makeDeltaRow('def', cur.def, next.def, 'int', light));
  if (cur.hp !== 0 || next.hp !== 0) deltas.push(makeDeltaRow('hp', cur.hp, next.hp, 'int', light));
  if (cur.crit !== 0 || next.crit !== 0) deltas.push(makeDeltaRow('crit', cur.crit, next.crit, 'pct', light));
  if (cur.spd !== 0 || next.spd !== 0) deltas.push(makeDeltaRow('spd', cur.spd, next.spd, 'pct', light));
  if (cur.dmg !== 0 || next.dmg !== 0) deltas.push(makeDeltaRow('dmg', cur.dmg, next.dmg, 'pct', light));
  if (cur.mana !== 0 || next.mana !== 0) deltas.push(makeDeltaRow('mana', cur.mana, next.mana, 'int', light));

  const verdict = computeVerdict('armor', deltas, equipped, isSame);
  const verdictLabel = verdictText(verdict);
  return {
    kind: 'armor',
    candidateName: itemName(candidate),
    equippedName: equipped ? itemName(equipped) : null,
    verdict,
    verdictLabel,
    verdictTone: verdictToneOf(verdict, light),
    deltas,
    summaryChip: buildSummaryChip(verdict, verdictLabel, deltas),
  };
}

function compareWing(candidate: Item, inv: Inventory | null | undefined, opts?: GearCompareOptions): GearCompareModel | null {
  const nextWing = wingOf(candidate.k);
  if (!nextWing) return null;
  const light = !!opts?.light;
  const equipped = opts?.against !== undefined ? opts.against : findEquippedWing(inv);
  const isSame = !!opts?.sameSlot || (equipped !== null && sameGear(candidate, equipped));
  const curWing = isSame ? nextWing : (equipped ? wingOf(equipped.k) : null);

  const nextStats = statMetricsOf(candidate);
  const curStats = isSame ? nextStats : statMetricsOf(equipped);

  const curFlight = curWing ? curWing.time : 0;
  const nextFlight = nextWing.time;
  const curAirSpd = curWing ? Math.round((curWing.horizMul - 1) * 100) : 0;
  const nextAirSpd = Math.round((nextWing.horizMul - 1) * 100);

  const deltas: GearDeltaRow[] = [
    makeDeltaRow('flight', curFlight, nextFlight, 'sec', light),
    makeDeltaRow('spd', curAirSpd, nextAirSpd, 'pct', light),
  ];
  if (curStats.def !== 0 || nextStats.def !== 0) deltas.push(makeDeltaRow('def', curStats.def, nextStats.def, 'int', light));
  if (curStats.crit !== 0 || nextStats.crit !== 0) deltas.push(makeDeltaRow('crit', curStats.crit, nextStats.crit, 'pct', light));
  if (curStats.hp !== 0 || nextStats.hp !== 0) deltas.push(makeDeltaRow('hp', curStats.hp, nextStats.hp, 'int', light));

  const verdict = computeVerdict('wing', deltas, equipped, isSame);
  const verdictLabel = verdictText(verdict);
  return {
    kind: 'wing',
    candidateName: itemName(candidate),
    equippedName: equipped ? itemName(equipped) : null,
    verdict,
    verdictLabel,
    verdictTone: verdictToneOf(verdict, light),
    deltas,
    summaryChip: buildSummaryChip(verdict, verdictLabel, deltas),
  };
}

function compareRelic(candidate: Item, inv: Inventory | null | undefined, opts?: GearCompareOptions): GearCompareModel {
  const light = !!opts?.light;
  let equipped: Slot = null;
  let forcedEquipped = false;

  if (opts?.against !== undefined) {
    equipped = opts.against;
  } else if (inv) {
    const match = inv.acc.find((s) => s !== null && s.k === candidate.k) ?? null;
    if (match) {
      equipped = match;
      forcedEquipped = sameGear(candidate, match) || !candidate.m && !match.m;
    } else if (inv.acc.length > 0 && inv.acc.every((s) => s !== null)) {
      for (let i = inv.acc.length - 1; i >= 0; i--) {
        const s = inv.acc[i];
        if (s && !wingOf(s.k)) {
          equipped = s;
          break;
        }
      }
    }
  }

  const isSame = !!opts?.sameSlot || forcedEquipped || (equipped !== null && sameGear(candidate, equipped));
  const next = statMetricsOf(candidate);
  const cur = isSame ? next : statMetricsOf(equipped);

  const deltas: GearDeltaRow[] = [];
  if (cur.dmg !== 0 || next.dmg !== 0) deltas.push(makeDeltaRow('dmg', cur.dmg, next.dmg, 'pct', light));
  if (cur.def !== 0 || next.def !== 0) deltas.push(makeDeltaRow('def', cur.def, next.def, 'int', light));
  if (cur.crit !== 0 || next.crit !== 0) deltas.push(makeDeltaRow('crit', cur.crit, next.crit, 'pct', light));
  if (cur.spd !== 0 || next.spd !== 0) deltas.push(makeDeltaRow('spd', cur.spd, next.spd, 'pct', light));
  if (cur.hp !== 0 || next.hp !== 0) deltas.push(makeDeltaRow('hp', cur.hp, next.hp, 'int', light));
  if (cur.mana !== 0 || next.mana !== 0) deltas.push(makeDeltaRow('mana', cur.mana, next.mana, 'int', light));

  const verdict = computeVerdict('relic', deltas, equipped, isSame);
  const verdictLabel = verdictText(verdict);
  return {
    kind: 'relic',
    candidateName: itemName(candidate),
    equippedName: equipped ? itemName(equipped) : null,
    verdict,
    verdictLabel,
    verdictTone: verdictToneOf(verdict, light),
    deltas,
    summaryChip: buildSummaryChip(verdict, verdictLabel, deltas),
  };
}

/** Build a live comparison model for a candidate weapon, armor piece, wing, or relic against equipped gear. */
export function gearCompareModel(
  candidate: Item | null | undefined,
  inv: Inventory | null | undefined,
  opts?: GearCompareOptions,
): GearCompareModel | null {
  if (!candidate) return null;
  const def = safeItemDef(candidate.k);
  if (!def) return null;
  if (def.weapon && !def.tool) return compareWeapon(candidate, inv, opts);
  if (def.armor) return compareArmor(candidate, def, inv, opts);
  if (wingOf(candidate.k)) return compareWing(candidate, inv, opts);
  if (def.acc) return compareRelic(candidate, inv, opts);
  return null;
}

/** Build a tempering preview comparison model for upgrading a weapon by +1 tier (or max-level status at +5). */
export function temperCompareModel(
  weapon: Item | null | undefined,
  light = false,
): GearCompareModel | null {
  if (!weapon) return null;
  const def = safeItemDef(weapon.k);
  if (!def || !def.weapon || def.tool) return null;

  const level = getTemperLevel(weapon);
  const nextLevel = Math.min(MAX_TEMPER_LEVEL, level + 1);
  const cur = weaponMetricsOf(weapon, level);
  const next = weaponMetricsOf(weapon, nextLevel);
  if (!cur || !next) return null;

  const equippedName = itemName(weapon);
  if (level >= MAX_TEMPER_LEVEL) {
    const deltas: GearDeltaRow[] = [
      makeDeltaRow('atk', cur.atk, cur.atk, 'int', light),
      makeDeltaRow('crit', cur.crit, cur.crit, 'pct', light),
      makeDeltaRow('res', cur.res, cur.res, 'pct', light),
    ];
    const verdict: GearVerdict = 'equipped';
    const verdictLabel = verdictText(verdict);
    return {
      kind: 'temper',
      candidateName: equippedName,
      equippedName,
      verdict,
      verdictLabel,
      verdictTone: verdictToneOf(verdict, light),
      deltas,
      summaryChip: buildSummaryChip(verdict, verdictLabel, deltas),
    };
  }

  const nextItem: Item = { ...weapon, t: nextLevel };
  const deltas: GearDeltaRow[] = [
    makeDeltaRow('atk', cur.atk, next.atk, 'int', light),
    makeDeltaRow('dps', cur.dps, next.dps, 'int', light),
    makeDeltaRow('crit', cur.crit, next.crit, 'pct', light),
    makeDeltaRow('res', cur.res, next.res, 'pct', light),
  ];
  const verdict: GearVerdict = 'upgrade';
  const verdictLabel = verdictText(verdict);
  return {
    kind: 'temper',
    candidateName: itemName(nextItem),
    equippedName,
    verdict,
    verdictLabel,
    verdictTone: verdictToneOf(verdict, light),
    deltas,
    summaryChip: buildSummaryChip(verdict, verdictLabel, deltas),
  };
}
