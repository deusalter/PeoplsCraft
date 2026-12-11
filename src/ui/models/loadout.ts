// Pure playstyle loadout summary view-model for the pack screen: active/partial armor set & set bonus,
// equipped wing tier & flight specs, active Echo companion, and held weapon element + signature Heavy Art.
import { tx } from '../../core/text';
import { bestEchoIn } from '../../data/echoes';
import { type HeavyArtKind, heavyArtForItem, heroWeaponSpecOf } from '../../data/heavyArts';
import { ITEMS, STYLE_INFO, type Style, TIERS, itemName, setBonus } from '../../data/items';
import { type WingSpec, wingOf } from '../../data/mobility';
import { type ElementKind, elementOfWeapon } from '../../data/synergy';
import { HOTBAR, type Inventory, type Slot } from '../../sim/inventory';
import type { PlayerStats } from '../../sim/stats';

export type HeroSetKey = 'skydancer' | 'stormcaller' | 'duelist' | 'crucible';
export const HERO_SETS: ReadonlySet<string> = new Set<HeroSetKey>(['skydancer', 'stormcaller', 'duelist', 'crucible']);

export interface LoadoutSetInfo {
  key: string;
  name: string;
  hero: boolean;
  count: number;
  total: number;
  active: boolean;
  bonus: string;
}

export interface LoadoutWingInfo {
  key: string;
  name: string;
  tier: number;
  time: number;
  hover: boolean;
  horizMul: number;
}

export interface LoadoutEchoInfo {
  key: string;
  name: string;
  tier: number;
  interval: number;
  range: number;
  dmg: number;
  healHp: number;
  armRestore: number;
  resGain: number;
  chainJumps: number;
}

export interface LoadoutWeaponInfo {
  key: string;
  name: string;
  element: ElementKind | null;
  elementName: string;
  art: {
    kind: HeavyArtKind;
    name: string;
    cd: number;
    armCost: number;
    dmgMul: number;
  };
}

export interface LoadoutSummaryModel {
  set: LoadoutSetInfo | null;
  wing: LoadoutWingInfo | null;
  echo: LoadoutEchoInfo | null;
  weapon: LoadoutWeaponInfo | null;
}

/** Compact decimal formatter without trailing zeroes (e.g. 5.5 -> "5.5", 2.0 -> "2"). */
export function fmtLoadoutNum(n: number): string {
  return String(Math.round(n * 100) / 100);
}

/** Localized display name of an armor set key (4 Hero sets, Hide, Hunter, or tier + style). */
export function armorSetName(key: string): string {
  if (HERO_SETS.has(key)) return tx(`ui.core:lo_set.${key}`);
  if (key === 'hide') return tx('ui.core:lo_set.hide');
  if (key === 'hunter') return ITEMS.get('hunter_harness')?.name ?? key;
  const [tk, st] = key.split('_');
  const tier = TIERS.find((t) => t.key === tk);
  const style = STYLE_INFO[st as Style];
  if (tier && style) return `${tier.name} ${style.set}`;
  return key;
}

function resolveSet(inv: Inventory, stats: PlayerStats): LoadoutSetInfo | null {
  const counts = new Map<string, number>();
  for (const s of inv.armor) {
    if (!s) continue;
    const a = ITEMS.get(s.k)?.armor;
    if (a) counts.set(a.set, (counts.get(a.set) ?? 0) + 1);
  }
  const activeKey = stats.sets.find((k) => HERO_SETS.has(k)) ?? stats.sets[0] ?? null;
  if (activeKey) {
    return {
      key: activeKey,
      name: armorSetName(activeKey),
      hero: HERO_SETS.has(activeKey),
      count: Math.max(3, counts.get(activeKey) ?? 3),
      total: 3,
      active: true,
      bonus: setBonus(activeKey)?.text ?? '',
    };
  }
  for (const [k, n] of counts) {
    if (n >= 3) {
      const b = setBonus(k);
      if (b) {
        return { key: k, name: armorSetName(k), hero: HERO_SETS.has(k), count: n, total: 3, active: true, bonus: b.text };
      }
    }
  }
  let bestHero: [string, number] | null = null;
  let bestStd: [string, number] | null = null;
  for (const [k, n] of counts) {
    if (HERO_SETS.has(k)) {
      if (!bestHero || n > bestHero[1]) bestHero = [k, n];
    } else if (n >= 2 && setBonus(k)) {
      if (!bestStd || n > bestStd[1]) bestStd = [k, n];
    }
  }
  const partial = bestHero ?? bestStd;
  if (!partial) return null;
  const [k, n] = partial;
  return {
    key: k,
    name: armorSetName(k),
    hero: HERO_SETS.has(k),
    count: n,
    total: 3,
    active: false,
    bonus: setBonus(k)?.text ?? '',
  };
}

function resolveWing(inv: Inventory, stats: PlayerStats): LoadoutWingInfo | null {
  let w: WingSpec | null = stats.wing;
  if (!w) {
    for (const s of inv.acc) {
      if (!s) continue;
      const spec = wingOf(s.k);
      if (spec && (!w || spec.tier > w.tier)) w = spec;
    }
  }
  if (!w) return null;
  return {
    key: w.key,
    name: ITEMS.get(w.key)?.name ?? w.key,
    tier: w.tier,
    time: w.time,
    hover: w.hover,
    horizMul: w.horizMul,
  };
}

function slotKeys(arr: readonly Slot[], limit = arr.length): string[] {
  const out: string[] = [];
  for (let i = 0; i < Math.min(limit, arr.length); i++) {
    const s = arr[i];
    if (s) out.push(s.k);
  }
  return out;
}

function resolveEcho(inv: Inventory): LoadoutEchoInfo | null {
  const e = bestEchoIn(slotKeys(inv.acc)) ?? bestEchoIn(slotKeys(inv.slots, HOTBAR));
  if (!e) return null;
  return {
    key: e.key,
    name: ITEMS.get(e.key)?.name ?? e.key,
    tier: e.tier,
    interval: e.interval,
    range: e.range,
    dmg: e.dmg,
    healHp: e.healHp ?? 0,
    armRestore: e.armRestore ?? 0,
    resGain: e.resGain ?? 0,
    chainJumps: e.chainJumps ?? 0,
  };
}

function resolveWeapon(inv: Inventory): LoadoutWeaponInfo | null {
  const held = inv.held();
  if (!held) return null;
  const def = ITEMS.get(held.k);
  const hero = heroWeaponSpecOf(held.k);
  const wpn = def?.weapon ?? hero?.weapon;
  if (!wpn) return null;
  const element = elementOfWeapon(held.k);
  const art = heavyArtForItem(held.k, wpn.style);
  return {
    key: held.k,
    name: def ? itemName(held) : held.k,
    element,
    elementName: tx(element ? `ui.core:lo_el.${element}` : 'ui.core:lo_el.plain'),
    art: {
      kind: art.kind,
      name: tx(`ui.core:hart.${art.kind}`),
      cd: art.cd,
      armCost: art.mana,
      dmgMul: art.dmgMul,
    },
  };
}

/** Localized role stat clauses for an active Echo companion (damage, chain jumps, heal, arm, resonance). */
export function echoRoleParts(echo: LoadoutEchoInfo): string[] {
  const parts: string[] = [];
  if (echo.dmg > 0) parts.push(tx('ui.core:lo_echo_dmg', { n: echo.dmg }));
  if (echo.chainJumps > 0) parts.push(tx('ui.core:lo_echo_chain', { n: echo.chainJumps }));
  if (echo.healHp > 0) parts.push(tx('ui.core:lo_echo_heal', { n: echo.healHp }));
  if (echo.armRestore > 0) parts.push(tx('ui.core:lo_echo_arm', { n: echo.armRestore }));
  if (echo.resGain > 0) parts.push(tx('ui.core:lo_echo_res', { n: echo.resGain }));
  return parts;
}

/** Build the pure playstyle loadout summary from live inventory and derived stats. */
export function loadoutModel(inv: Inventory, stats: PlayerStats): LoadoutSummaryModel {
  return {
    set: resolveSet(inv, stats),
    wing: resolveWing(inv, stats),
    echo: resolveEcho(inv),
    weapon: resolveWeapon(inv),
  };
}
