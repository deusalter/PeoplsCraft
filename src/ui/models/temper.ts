// Pure Weapon Tempering (+1..+5 Star-Forged Mastery) view-model for the bench window.
import { ITEMS, item, itemName, type Style } from '../../data/items';
import {
  type CapstonePerkDef,
  MAX_TEMPER_LEVEL,
  type TemperCostEntry,
  type TemperLevel,
  type TemperTierKey,
  capstoneForStyle,
  temperTierOf,
} from '../../data/mastery';
import type { Inventory } from '../../sim/inventory';
import {
  type TemperFailReason,
  checkTemper,
  getTemperLevel,
  isTemperableWeapon,
} from '../../sim/mastery';
import type { Colour } from '../kit/palette';

export interface TemperCostRow {
  readonly itemKey: string;
  readonly itemName: string;
  readonly need: number;
  readonly have: number;
  readonly ok: boolean;
}

export interface TemperWeaponRow {
  readonly slot: number;
  readonly key: string;
  readonly name: string;
  readonly style: Style;
  readonly mod?: string;
  readonly level: TemperLevel;
  readonly tierKey: TemperTierKey | null;
  readonly tierName: string;
  readonly tierLabel: string;
  readonly nextLevel: TemperLevel | null;
  readonly nextTierKey: TemperTierKey | null;
  readonly nextTierName: string;
  readonly nextTierLabel: string;
  readonly isMax: boolean;
  readonly canTemper: boolean;
  readonly reason?: TemperFailReason;
  readonly curDamagePct: number;
  readonly nextDamagePct: number;
  readonly deltaDamagePct: number;
  readonly curCritPct: number;
  readonly nextCritPct: number;
  readonly deltaCritPct: number;
  readonly curResPct: number;
  readonly nextResPct: number;
  readonly deltaResPct: number;
  readonly costs: readonly TemperCostRow[];
  readonly capstone: CapstonePerkDef;
  readonly capstoneUnlocked: boolean;
}

export interface TemperModel {
  readonly weapons: readonly TemperWeaponRow[];
  readonly selected: TemperWeaponRow | null;
  readonly selectedSlot: number | null;
}

const LIGHT_TONES: readonly Colour[] = ['ink.faded', 'stone.dk', 'ember.dk', 'cyan.dk', 'violet.dk', 'gilt.dk'];
const DARK_TONES: readonly Colour[] = ['root.4', 'salt', 'ember.lt', 'cyan.lt', 'violet.lt', 'ember.hi'];

function clampLevel(level: number): number {
  if (!Number.isFinite(level)) return 0;
  return Math.max(0, Math.min(MAX_TEMPER_LEVEL, Math.trunc(level)));
}

/** Material costs for upgrading FROM `level` to `level + 1`, or empty when at max / out of range. */
export function temperCost(level: number): readonly TemperCostEntry[] {
  return temperTierOf(level + 1)?.costs ?? [];
}

/** Total weapon damage multiplier at `level` (`1.0` at +0, `1.08..1.48` at +1..+5). */
export function temperDamageMult(level: number): number {
  return 1 + (temperTierOf(level)?.damageMul ?? 0);
}

/** Additive critical strike chance bonus at `level` (`0` at +0, `0.02..0.12` at +1..+5). */
export function temperCritBonus(level: number): number {
  return temperTierOf(level)?.critBonus ?? 0;
}

/** Kit palette tone for temper tier `level` (0..5): light-face by default, or dark-plate/badge tone when `dark` is true. */
export function temperTierColour(level: number, dark = false): Colour {
  const i = clampLevel(level);
  return dark ? DARK_TONES[i] : LIGHT_TONES[i];
}

/** Dark-plate / badge kit palette tone for temper tier `level` (0..5). */
export function temperTierDarkColour(level: number): Colour {
  return DARK_TONES[clampLevel(level)];
}

/** Build the deterministic Weapon Tempering view-model across hotbar (0..8) and pack (9..35). */
export function temperModel(inv: Inventory, selectedSlot?: number): TemperModel {
  const weapons: TemperWeaponRow[] = [];

  for (let slot = 0; slot < inv.slots.length; slot++) {
    const stack = inv.slots[slot];
    if (!isTemperableWeapon(stack)) continue;
    const def = ITEMS.get(stack.k);
    if (!def?.weapon) continue;

    const style = def.weapon.style;
    const level = getTemperLevel(stack);
    const curTier = temperTierOf(level);
    const nextTier = level < MAX_TEMPER_LEVEL ? temperTierOf(level + 1) : null;
    const check = checkTemper(inv, stack);

    const curDamagePct = Math.round((curTier?.damageMul ?? 0) * 100);
    const nextDamagePct = Math.round((nextTier?.damageMul ?? curTier?.damageMul ?? 0) * 100);
    const curCritPct = Math.round((curTier?.critBonus ?? 0) * 100);
    const nextCritPct = Math.round((nextTier?.critBonus ?? curTier?.critBonus ?? 0) * 100);
    const curResPct = Math.round((curTier?.resonanceGainMul ?? 0) * 100);
    const nextResPct = Math.round((nextTier?.resonanceGainMul ?? curTier?.resonanceGainMul ?? 0) * 100);

    const costs: TemperCostRow[] = [];
    if (nextTier) {
      const agg = new Map<string, number>();
      for (const [k, n] of nextTier.costs) {
        if (n > 0) agg.set(k, (agg.get(k) ?? 0) + n);
      }
      for (const [itemKey, need] of agg.entries()) {
        const have = inv.count(itemKey);
        costs.push({
          itemKey,
          itemName: item(itemKey).name,
          need,
          have,
          ok: have >= need,
        });
      }
    }

    const isMax = level >= MAX_TEMPER_LEVEL;
    const capstone = capstoneForStyle(style);

    weapons.push({
      slot,
      key: stack.k,
      name: itemName(stack),
      style,
      ...(stack.m ? { mod: stack.m } : {}),
      level,
      tierKey: curTier?.key ?? null,
      tierName: curTier?.name ?? '',
      tierLabel: curTier?.label ?? '+0',
      nextLevel: nextTier ? nextTier.level : null,
      nextTierKey: nextTier?.key ?? null,
      nextTierName: nextTier?.name ?? '',
      nextTierLabel: nextTier?.label ?? '',
      isMax,
      canTemper: check.ok,
      ...(check.reason ? { reason: check.reason } : {}),
      curDamagePct,
      nextDamagePct,
      deltaDamagePct: nextDamagePct - curDamagePct,
      curCritPct,
      nextCritPct,
      deltaCritPct: nextCritPct - curCritPct,
      curResPct,
      nextResPct,
      deltaResPct: nextResPct - curResPct,
      costs,
      capstone,
      capstoneUnlocked: isMax,
    });
  }

  let selected: TemperWeaponRow | null = null;
  if (selectedSlot !== undefined) {
    selected = weapons.find((w) => w.slot === selectedSlot) ?? null;
  }
  if (!selected) {
    selected = weapons.find((w) => w.slot === inv.sel) ?? weapons[0] ?? null;
  }

  return {
    weapons,
    selected,
    selectedSlot: selected ? selected.slot : null,
  };
}
