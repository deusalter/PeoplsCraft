// Pure deterministic simulation helpers for Weapon Tempering & Star-Forged Mastery (+1..+5 Awakened).
// 100% lint-sim clean: zero DOM, Three.js, unseeded randomness, wall-clock time, timers, or console calls.
import { ITEMS, type Item, type Style } from '../data/items';
import {
  AWAKENED_CAPSTONES,
  type CapstoneKey,
  type CapstonePerkDef,
  MAX_TEMPER_LEVEL,
  TEMPER_TIERS,
  type TemperLevel,
  type TemperTierDef,
  type TemperTierKey,
  type TemperTierLevel,
  capstoneForStyle,
  temperTierOf,
} from '../data/mastery';
import type { Inventory, Slot } from './inventory';

export {
  AWAKENED_CAPSTONES,
  type CapstoneKey,
  type CapstonePerkDef,
  MAX_TEMPER_LEVEL,
  TEMPER_TIERS,
  type TemperLevel,
  type TemperTierDef,
  type TemperTierKey,
  type TemperTierLevel,
  capstoneForStyle,
  temperTierOf,
};

export type TemperFailReason =
  | 'invalid_slot'
  | 'empty_slot'
  | 'not_weapon'
  | 'max_level'
  | 'insufficient_materials';

export interface MissingMaterial {
  readonly itemKey: string;
  readonly need: number;
  readonly have: number;
}

export interface TemperCheck {
  readonly ok: boolean;
  readonly reason?: TemperFailReason;
  readonly currentLevel: TemperLevel;
  readonly nextTier: TemperTierDef | null;
  readonly missing: readonly MissingMaterial[];
}

export interface MasteryBonuses {
  readonly level: TemperLevel;
  readonly tierKey: TemperTierKey | null;
  readonly tierName: string | null;
  readonly color: number;
  /** Additive weapon damage multiplier (0 at +0, 0.08..0.48 at +1..+5). */
  readonly damageMul: number;
  /** Additive Weapon Resonance charge gain multiplier (0 at +0, 0.06..0.35 at +1..+5). */
  readonly resonanceGainMul: number;
  /** Additive critical strike chance bonus (0 at +0, 0.02..0.12 at +1..+5). */
  readonly critBonus: number;
  /** Weapon combat style if stack is a temperable weapon, else null. */
  readonly style: Style | null;
  /** Style-matched Awakened Capstone Perk unlocked at +5 Star-Forged, else null. */
  readonly capstone: CapstonePerkDef | null;
}

export interface TemperResult {
  readonly ok: boolean;
  readonly reason?: TemperFailReason;
  readonly level: TemperLevel;
  readonly tier: TemperTierDef | null;
  readonly bonuses: MasteryBonuses;
  readonly missing?: readonly MissingMaterial[];
}

const ZERO_BONUSES: MasteryBonuses = {
  level: 0,
  tierKey: null,
  tierName: null,
  color: 0,
  damageMul: 0,
  resonanceGainMul: 0,
  critBonus: 0,
  style: null,
  capstone: null,
};

/** Clamp any numeric input into a valid `TemperLevel` (`0..5`). */
function clampTemperLevel(raw: unknown): TemperLevel {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 0;
  const n = Math.trunc(raw);
  if (n <= 0) return 0;
  if (n >= MAX_TEMPER_LEVEL) return MAX_TEMPER_LEVEL;
  return n as TemperLevel;
}

/** True when `stack` holds a combat weapon eligible for tempering (excludes tools, armor, trinkets, blocks, materials). */
export function isTemperableWeapon(stack: Slot | Item | null | undefined): stack is Item {
  if (!stack || typeof stack.k !== 'string') return false;
  const def = ITEMS.get(stack.k);
  return !!def && !!def.weapon && !def.tool;
}

/** Read the clamped tempering level (`0..5`) stored in an item stack's metadata (`stack.t`). */
export function getTemperLevel(stack: Slot | Item | null | undefined): TemperLevel {
  if (!stack) return 0;
  return clampTemperLevel(stack.t);
}

/** Return the next tempering tier definition for `stack`, or `null` if non-weapon or already at `+5 Star-Forged`. */
export function nextTemperTierOf(stack: Slot | Item | null | undefined): TemperTierDef | null {
  if (!isTemperableWeapon(stack)) return null;
  const cur = getTemperLevel(stack);
  if (cur >= MAX_TEMPER_LEVEL) return null;
  return temperTierOf(cur + 1);
}

/** Aggregate cost entries per item key so duplicate entries in a tier cost table are counted cleanly. */
function aggregateCosts(tier: TemperTierDef): [string, number][] {
  const totals = new Map<string, number>();
  for (const [key, count] of tier.costs) {
    if (count > 0) totals.set(key, (totals.get(key) ?? 0) + count);
  }
  return [...totals.entries()];
}

/** Detailed deterministic check for whether `stack` can be tempered using materials currently in `inv`. */
export function checkTemper(inv: Inventory, stack: Slot | Item | null | undefined): TemperCheck {
  if (!stack) {
    return { ok: false, reason: 'empty_slot', currentLevel: 0, nextTier: null, missing: [] };
  }
  if (!isTemperableWeapon(stack)) {
    return { ok: false, reason: 'not_weapon', currentLevel: 0, nextTier: null, missing: [] };
  }
  const currentLevel = getTemperLevel(stack);
  if (currentLevel >= MAX_TEMPER_LEVEL) {
    return { ok: false, reason: 'max_level', currentLevel, nextTier: null, missing: [] };
  }
  const nextTier = temperTierOf(currentLevel + 1)!;
  const missing: MissingMaterial[] = [];
  for (const [itemKey, need] of aggregateCosts(nextTier)) {
    const have = inv.count(itemKey);
    if (have < need) missing.push({ itemKey, need, have });
  }
  if (missing.length > 0) {
    return { ok: false, reason: 'insufficient_materials', currentLevel, nextTier, missing };
  }
  return { ok: true, currentLevel, nextTier, missing: [] };
}

/** True iff `stack` is a temperable weapon below `+5` and `inv` holds every required tempering material. */
export function canTemper(inv: Inventory, stack: Slot | Item | null | undefined): boolean {
  return checkTemper(inv, stack).ok;
}

/**
 * Compute deterministic mastery bonuses for a weapon stack at its current temper level (`0..5`).
 * Non-weapon stacks and untempered weapons receive zero bonuses; `+5 Star-Forged` unlocks the style capstone.
 */
export function masteryBonusesOf(stack: Slot | Item | null | undefined): MasteryBonuses {
  if (!isTemperableWeapon(stack)) return ZERO_BONUSES;
  const style = ITEMS.get(stack.k)!.weapon!.style;
  const level = getTemperLevel(stack);
  const tier = temperTierOf(level);
  if (!tier) {
    return { ...ZERO_BONUSES, style };
  }
  return {
    level: tier.level,
    tierKey: tier.key,
    tierName: tier.name,
    color: tier.color,
    damageMul: tier.damageMul,
    resonanceGainMul: tier.resonanceGainMul,
    critBonus: tier.critBonus,
    style,
    capstone: tier.unlocksCapstone ? capstoneForStyle(style) : null,
  };
}

/**
 * Temper the weapon in `inv.slots[slotIndex]` by +1 tier, atomically consuming its required materials.
 * Never mutates inventory or consumes materials when validation fails.
 */
export function temperItem(inv: Inventory, slotIndex: number): TemperResult {
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= inv.slots.length) {
    return { ok: false, reason: 'invalid_slot', level: 0, tier: null, bonuses: ZERO_BONUSES };
  }
  const stack = inv.slots[slotIndex];
  const check = checkTemper(inv, stack);
  if (!check.ok || !stack || !check.nextTier) {
    return {
      ok: false,
      reason: check.reason,
      level: check.currentLevel,
      tier: null,
      bonuses: masteryBonusesOf(stack),
      ...(check.missing.length > 0 ? { missing: check.missing } : {}),
    };
  }

  const tier = check.nextTier;
  const costs = aggregateCosts(tier);
  // Pre-verify every cost before mutating anything so consumption is atomic.
  for (const [itemKey, need] of costs) {
    if (inv.count(itemKey) < need) {
      return {
        ok: false,
        reason: 'insufficient_materials',
        level: check.currentLevel,
        tier: null,
        bonuses: masteryBonusesOf(stack),
        missing: [{ itemKey, need, have: inv.count(itemKey) }],
      };
    }
  }
  for (const [itemKey, need] of costs) {
    inv.remove(itemKey, need);
  }

  stack.t = tier.level;
  inv.touch();

  return {
    ok: true,
    level: tier.level,
    tier,
    bonuses: masteryBonusesOf(stack),
  };
}

/** Format a concise human-readable summary of mastery stats for a temper level (`0..5`) and optional weapon style. */
export function describeMasteryStats(level: number, style?: Style): string {
  const clamped = clampTemperLevel(level);
  const tier = temperTierOf(clamped);
  if (!tier) return 'Untempered (+0)';
  const dmgPct = Math.round(tier.damageMul * 100);
  const resPct = Math.round(tier.resonanceGainMul * 100);
  const critPct = Math.round(tier.critBonus * 100);
  const base = `${tier.label}: +${dmgPct}% Damage, +${resPct}% Resonance Gain, +${critPct}% Crit`;
  if (!tier.unlocksCapstone) return base;
  if (style) {
    const cap = capstoneForStyle(style);
    return `${base} | Capstone: ${cap.name}`;
  }
  return `${base} | Awakened Capstone`;
}
