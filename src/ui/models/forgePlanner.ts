// Pure view-models and state store for the Forge & Tempering Planner (+0 to +5 preview
// across weapon, head, chest, and legs slots with live catalyst counts and milestone callouts)
// and Mastery Synergy Pairings (5 weapon classes mapped to curated offhand, relic, and echo gear).
// Zero DOM or Three.js dependencies. All display copy resolves via tx(...) with token fallbacks.
import { type Slots, hasText, tx } from '../../core/text';
import { heroWeaponSpecOf } from '../../data/heavyArts';
import { ITEMS, MOD_BY_KEY, type Style, itemName } from '../../data/items';
import {
  MAX_TEMPER_LEVEL,
  TEMPER_TIERS,
  capstoneForStyle,
  temperTierOf,
} from '../../data/mastery';
import { HOTBAR, type Inventory, type Slot } from '../../sim/inventory';
import type { PlayerStats } from '../../sim/stats';
import type { Colour } from '../kit/palette';

export const FORGE_PLANNER_SLOTS = ['weapon', 'head', 'chest', 'legs'] as const;
export type ForgePlannerSlotId = (typeof FORGE_PLANNER_SLOTS)[number];

export const FORGE_TEMPER_RANKS = [0, 1, 2, 3, 4, 5] as const;
export type ForgeTemperRank = (typeof FORGE_TEMPER_RANKS)[number];

export const WEAPON_SYNERGY_CLASSES = [
  'greatsword',
  'halberd',
  'staff',
  'bow',
  'blade',
] as const;
export type WeaponSynergyClass = (typeof WEAPON_SYNERGY_CLASSES)[number];

export type SynergyPairRole = 'offhand' | 'relic' | 'echo';
export type ForgeStatKey = 'atk' | 'def' | 'crit' | 'res';
export type ForgeCatalystMode = 'base' | 'upgrade' | 'reached';

export interface ForgeSlotOptionModel {
  readonly id: ForgePlannerSlotId;
  readonly label: string;
  readonly shortLabel: string;
  readonly itemKey: string;
  readonly itemName: string;
  readonly equipped: boolean;
  readonly isWeapon: boolean;
  readonly currentRank: ForgeTemperRank;
  readonly baseAtk: number;
  readonly baseDef: number;
  readonly baseCritPct: number;
  readonly style: Style;
  readonly accent: Colour;
  readonly selected: boolean;
}

export interface ForgeStatDeltaBar {
  readonly key: ForgeStatKey;
  readonly label: string;
  readonly currentValue: number;
  readonly targetValue: number;
  readonly deltaValue: number;
  readonly currentText: string;
  readonly targetText: string;
  readonly deltaText: string;
  readonly currentFrac: number;
  readonly targetFrac: number;
  readonly accent: Colour;
}

export interface ForgeCatalystRow {
  readonly itemKey: string;
  readonly name: string;
  readonly required: number;
  readonly owned: number;
  readonly met: boolean;
  readonly countText: string;
}

export interface ForgePlannerInput {
  readonly inv?: Inventory | null;
  readonly stats?: PlayerStats | null;
  readonly selectedSlot?: ForgePlannerSlotId;
  readonly targetRank?: number;
  readonly catalogKey?: string | null;
  readonly onSelectSlot?: (slot: ForgePlannerSlotId) => void;
  readonly onSelectRank?: (rank: ForgeTemperRank) => void;
}

export interface ForgePlannerModel {
  readonly selectedSlot: ForgePlannerSlotId;
  readonly activeSlot: ForgeSlotOptionModel;
  readonly slots: readonly ForgeSlotOptionModel[];
  readonly currentRank: ForgeTemperRank;
  readonly targetRank: ForgeTemperRank;
  readonly rankLabel: string;
  readonly curAtk: number;
  readonly targetAtk: number;
  readonly deltaAtk: number;
  readonly curDef: number;
  readonly targetDef: number;
  readonly deltaDef: number;
  readonly curCritPct: number;
  readonly targetCritPct: number;
  readonly deltaCritPct: number;
  readonly curResPct: number;
  readonly targetResPct: number;
  readonly deltaResPct: number;
  readonly statBars: readonly ForgeStatDeltaBar[];
  readonly catalysts: readonly ForgeCatalystRow[];
  readonly catalystMode: ForgeCatalystMode;
  readonly allCatalystsMet: boolean;
  readonly resonanceUnlocked: boolean;
  readonly ascendedUnlocked: boolean;
  readonly capstoneName: string;
  readonly milestoneCallout: string;
  readonly onSelectSlot: (slot: ForgePlannerSlotId) => void;
  readonly onSelectRank: (rank: ForgeTemperRank) => void;
}

export interface ForgePlannerStoreState {
  readonly selectedSlot: ForgePlannerSlotId;
  readonly targetRank: ForgeTemperRank;
}

export interface MasterySynergyInput {
  readonly inv?: Inventory | null;
  readonly weaponKey?: string | null;
  readonly weaponClass?: WeaponSynergyClass;
}

export interface MasterySynergyCard {
  readonly id: string;
  readonly role: SynergyPairRole;
  readonly roleLabel: string;
  readonly itemKey: string;
  readonly itemName: string;
  readonly reason: string;
  readonly owned: boolean;
  readonly statusLabel: string;
  readonly accent: Colour;
}

export interface MasterySynergyModel {
  readonly weaponClass: WeaponSynergyClass;
  readonly weaponClassLabel: string;
  readonly weaponKey: string | null;
  readonly weaponName: string;
  readonly capstoneName: string;
  readonly ownedCount: number;
  readonly totalCount: number;
  readonly tallyText: string;
  readonly synergySummary: string;
  readonly pairings: readonly MasterySynergyCard[];
}

interface SlotSpec {
  readonly id: ForgePlannerSlotId;
  readonly shortToken: string;
  readonly fallbackKey: string;
  readonly armorIdx: 0 | 1 | 2 | null;
  readonly accent: Colour;
}

interface SynergyPairingSpec {
  readonly role: SynergyPairRole;
  readonly itemKey: string;
  readonly reasonKey: string;
}

interface LooseInventoryLike {
  readonly slots?: readonly Slot[];
  readonly hotbar?: readonly Slot[];
  readonly bag?: readonly Slot[];
  readonly acc?: readonly Slot[];
  readonly trinkets?: readonly Slot[];
  readonly armor?: readonly Slot[];
  readonly sel?: number;
  readonly held?: () => Slot;
  readonly count?: (want: string) => number;
}

const DEFAULT_SLOT: ForgePlannerSlotId = 'weapon';
const DEFAULT_TARGET_RANK: ForgeTemperRank = 3;

const ARMOR_DEF_MUL: readonly number[] = [0, 0.1, 0.2, 0.32, 0.45, 0.6] as const;
const ARMOR_CRIT_BONUS_PCT: readonly number[] = [0, 1, 2, 3, 4, 6] as const;
const ARMOR_RES_PCT: readonly number[] = [0, 5, 10, 16, 22, 30] as const;

const SLOT_SPECS: readonly SlotSpec[] = [
  {
    id: 'weapon',
    shortToken: 'wpn',
    fallbackKey: 'eclipse_cleaver',
    armorIdx: null,
    accent: 'ember.lt',
  },
  {
    id: 'head',
    shortToken: 'hlm',
    fallbackKey: 'iron_melee_0',
    armorIdx: 0,
    accent: 'cyan.lt',
  },
  {
    id: 'chest',
    shortToken: 'chs',
    fallbackKey: 'iron_melee_1',
    armorIdx: 1,
    accent: 'arm.lt',
  },
  {
    id: 'legs',
    shortToken: 'leg',
    fallbackKey: 'iron_melee_2',
    armorIdx: 2,
    accent: 'growth.lt',
  },
] as const;

const ROLE_ACCENTS: Readonly<Record<SynergyPairRole, Colour>> = {
  offhand: 'cyan.lt',
  relic: 'ember.lt',
  echo: 'violet.lt',
};

const SYNERGY_PAIRINGS: Readonly<Record<WeaponSynergyClass, readonly SynergyPairingSpec[]>> = {
  greatsword: [
    { role: 'offhand', itemKey: 'wardens_aegis', reasonKey: 'gs_offhand' },
    { role: 'relic', itemKey: 'blood_chalice', reasonKey: 'gs_relic' },
    { role: 'echo', itemKey: 'cleft_moon_echo', reasonKey: 'gs_echo' },
  ],
  halberd: [
    { role: 'offhand', itemKey: 'sun_sigil', reasonKey: 'hb_offhand' },
    { role: 'relic', itemKey: 'storm_capacitor', reasonKey: 'hb_relic' },
    { role: 'echo', itemKey: 'storm_owl_echo', reasonKey: 'hb_echo' },
  ],
  staff: [
    { role: 'offhand', itemKey: 'prism_core', reasonKey: 'st_offhand' },
    { role: 'relic', itemKey: 'frost_lens', reasonKey: 'st_relic' },
    { role: 'echo', itemKey: 'prism_seraph_echo', reasonKey: 'st_echo' },
  ],
  bow: [
    { role: 'offhand', itemKey: 'marksman_lens', reasonKey: 'bw_offhand' },
    { role: 'relic', itemKey: 'wind_band', reasonKey: 'bw_relic' },
    { role: 'echo', itemKey: 'storm_owl_echo', reasonKey: 'bw_echo' },
  ],
  blade: [
    { role: 'offhand', itemKey: 'briar_bracer', reasonKey: 'bl_offhand' },
    { role: 'relic', itemKey: 'eclipse_shard', reasonKey: 'bl_relic' },
    { role: 'echo', itemKey: 'cleft_moon_echo', reasonKey: 'bl_echo' },
  ],
};

const GREATSWORD_RE = /greatsword|cleaver|world_breaker|seam_breaker|maul|odachi/;
const HALBERD_RE = /halberd|lance|pike|spear|scythe|reaper|glaive|harpoon/;
const STAFF_RE = /staff|focus|conduit|scepter|grimoire|codex|totem|lash|orb|refractor|harp/;
const BOW_RE = /bow|crossbow|raillance|chakram/;

function capWord(token: string): string {
  return token.length > 0 ? token[0].toUpperCase() + token.slice(1) : token;
}

function titleWords(token: string): string {
  return token.split('_').map(capWord).join(' ');
}

function textOr(key: string, fallback: string, slots?: Slots): string {
  return hasText(key) ? tx(key, slots) : fallback;
}

function isForgePlannerSlotId(val: unknown): val is ForgePlannerSlotId {
  return val === 'weapon' || val === 'head' || val === 'chest' || val === 'legs';
}

function isWeaponSynergyClass(val: unknown): val is WeaponSynergyClass {
  return (
    val === 'greatsword' ||
    val === 'halberd' ||
    val === 'staff' ||
    val === 'bow' ||
    val === 'blade'
  );
}

function clampRank(raw: unknown): ForgeTemperRank {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 0;
  const n = Math.trunc(raw);
  if (n <= 0) return 0;
  if (n >= MAX_TEMPER_LEVEL) return MAX_TEMPER_LEVEL;
  return n as ForgeTemperRank;
}

function clamp01(val: number): number {
  if (!Number.isFinite(val)) return 0;
  if (val <= 0) return 0;
  if (val >= 1) return 1;
  return val;
}

function formatSignedInt(val: number): string {
  if (val > 0) return `+${val}`;
  if (val < 0) return `${val}`;
  return '0';
}

function formatSignedPct(val: number): string {
  if (val > 0) return `+${val}%`;
  if (val < 0) return `${val}%`;
  return '0%';
}

function safeKeyName(key: string): string {
  return ITEMS.get(key)?.name ?? titleWords(key);
}

function safeItemDisplayName(key: string, mod?: string): string {
  if (ITEMS.has(key)) {
    const validMod = mod && MOD_BY_KEY.has(mod) ? mod : undefined;
    return itemName(validMod ? { k: key, n: 1, m: validMod } : { k: key, n: 1 });
  }
  return titleWords(key);
}

function asLooseInv(inv: Inventory | null | undefined): LooseInventoryLike | null {
  if (!inv || typeof inv !== 'object') return null;
  return inv as unknown as LooseInventoryLike;
}

function collectPackSlots(inv: Inventory | null | undefined): NonNullable<Slot>[] {
  const loose = asLooseInv(inv);
  if (!loose) return [];
  const out: NonNullable<Slot>[] = [];
  if (Array.isArray(loose.slots)) {
    const hotbarCap = Math.min(HOTBAR, loose.slots.length);
    for (let i = 0; i < hotbarCap; i++) {
      const s = loose.slots[i];
      if (s) out.push(s);
    }
    for (let i = hotbarCap; i < loose.slots.length; i++) {
      const s = loose.slots[i];
      if (s) out.push(s);
    }
  }
  if (Array.isArray(loose.hotbar)) {
    for (const s of loose.hotbar) if (s) out.push(s);
  }
  if (Array.isArray(loose.bag)) {
    for (const s of loose.bag) if (s) out.push(s);
  }
  return out;
}

function collectAllOwnedSlots(inv: Inventory | null | undefined): NonNullable<Slot>[] {
  const loose = asLooseInv(inv);
  if (!loose) return [];
  const out = collectPackSlots(inv);
  if (Array.isArray(loose.acc)) {
    for (const s of loose.acc) if (s) out.push(s);
  }
  if (Array.isArray(loose.trinkets)) {
    for (const s of loose.trinkets) if (s) out.push(s);
  }
  if (Array.isArray(loose.armor)) {
    for (const s of loose.armor) if (s) out.push(s);
  }
  return out;
}

function readHeldSlot(inv: Inventory | null | undefined): Slot {
  const loose = asLooseInv(inv);
  if (!loose) return null;
  if (typeof loose.held === 'function') return loose.held();
  const sel = typeof loose.sel === 'number' && Number.isFinite(loose.sel) ? loose.sel : 0;
  if (Array.isArray(loose.slots)) return loose.slots[sel] ?? null;
  if (Array.isArray(loose.hotbar)) return loose.hotbar[sel] ?? null;
  return null;
}

function countOwnedItem(inv: Inventory | null | undefined, itemKey: string): number {
  const loose = asLooseInv(inv);
  if (!loose) return 0;
  if (typeof loose.count === 'function') {
    const n = loose.count(itemKey);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  }
  let total = 0;
  for (const s of collectPackSlots(inv)) {
    if (s.k === itemKey && s.n > 0) total += s.n;
  }
  return total;
}

function hasItemAnywhere(inv: Inventory | null | undefined, itemKey: string): boolean {
  if (!inv || !itemKey) return false;
  const held = readHeldSlot(inv);
  if (held && held.k === itemKey && held.n > 0) return true;
  for (const s of collectAllOwnedSlots(inv)) {
    if (s.k === itemKey && s.n > 0) return true;
  }
  return false;
}

function findBestMatchingPackSlot(
  inv: Inventory | null | undefined,
  itemKey: string,
): NonNullable<Slot> | null {
  if (!inv || !itemKey) return null;
  const held = readHeldSlot(inv);
  let best: NonNullable<Slot> | null = held && held.k === itemKey ? held : null;
  let bestRank = best ? clampRank(best.t) : -1;
  for (const s of collectPackSlots(inv)) {
    if (s.k !== itemKey) continue;
    const r = clampRank(s.t);
    if (r > bestRank) {
      best = s;
      bestRank = r;
    }
  }
  return best;
}

function isPureWeapon(slot: Slot): slot is NonNullable<Slot> {
  if (!slot) return false;
  const def = ITEMS.get(slot.k);
  if (def?.tool) return false;
  return !!(def?.weapon || heroWeaponSpecOf(slot.k));
}

function weaponScoreOf(slot: NonNullable<Slot>): number {
  const def = ITEMS.get(slot.k);
  const hero = heroWeaponSpecOf(slot.k);
  const wpn = def?.weapon ?? hero?.weapon;
  if (!wpn) return -1;
  const temper = clampRank(slot.t);
  return (def?.rarity ?? 0) * 40 + wpn.dmg + temper * 20;
}

function resolveBestWeaponSlot(inv: Inventory | null | undefined): NonNullable<Slot> | null {
  if (!inv) return null;
  const held = readHeldSlot(inv);
  if (isPureWeapon(held)) return held;

  let best: NonNullable<Slot> | null = null;
  let bestScore = -1;
  for (const s of collectPackSlots(inv)) {
    if (!isPureWeapon(s)) continue;
    const score = weaponScoreOf(s);
    if (score > bestScore) {
      best = s;
      bestScore = score;
    }
  }
  return best;
}

function resolveArmorStyle(itemKey: string): Style {
  const def = ITEMS.get(itemKey);
  const set = def?.armor?.set ?? '';
  if (def?.stats?.magic || set.endsWith('_magic') || set === 'stormcaller') return 'magic';
  if (def?.stats?.ranged || set.endsWith('_ranged') || set === 'skydancer') return 'ranged';
  if (def?.stats?.summon || set.endsWith('_summon')) return 'summon';
  return 'melee';
}

function armorDefAtRank(baseDef: number, rank: ForgeTemperRank): number {
  if (rank === 0) return baseDef;
  if (baseDef <= 0) return 0;
  return Math.max(baseDef + rank, Math.round(baseDef * (1 + ARMOR_DEF_MUL[rank])));
}

function heldTemperCritBonus(inv: Inventory | null | undefined): number {
  const held = readHeldSlot(inv);
  if (!isPureWeapon(held)) return 0;
  const rank = clampRank(held.t);
  return temperTierOf(rank)?.critBonus ?? 0;
}

function buildSlotOption(
  spec: SlotSpec,
  inv: Inventory | null | undefined,
  stats: PlayerStats | null | undefined,
  selectedSlot: ForgePlannerSlotId,
  catalogKey: string | null | undefined,
): ForgeSlotOptionModel {
  const isSelected = spec.id === selectedSlot;
  const isWeapon = spec.id === 'weapon';
  const overrideKey =
    isSelected && typeof catalogKey === 'string' && catalogKey.trim().length > 0
      ? catalogKey.trim()
      : null;

  let itemKey = spec.fallbackKey;
  let equipped = false;
  let liveSlot: NonNullable<Slot> | null = null;

  if (isWeapon) {
    if (overrideKey) {
      itemKey = overrideKey;
      liveSlot = findBestMatchingPackSlot(inv, overrideKey);
      equipped = liveSlot !== null || hasItemAnywhere(inv, overrideKey);
    } else {
      const found = resolveBestWeaponSlot(inv);
      if (found) {
        itemKey = found.k;
        liveSlot = found;
        equipped = true;
      }
    }
  } else {
    const loose = asLooseInv(inv);
    const worn =
      spec.armorIdx !== null && Array.isArray(loose?.armor)
        ? (loose.armor[spec.armorIdx] ?? null)
        : null;
    if (overrideKey) {
      itemKey = overrideKey;
      if (worn && worn.k === overrideKey) {
        liveSlot = worn;
        equipped = true;
      }
    } else if (worn) {
      itemKey = worn.k;
      liveSlot = worn;
      equipped = true;
    }
  }

  const def = ITEMS.get(itemKey);
  const hero = heroWeaponSpecOf(itemKey);
  const wpn = def?.weapon ?? hero?.weapon;
  const modStats = liveSlot?.m ? MOD_BY_KEY.get(liveSlot.m)?.stats : undefined;
  const currentRank: ForgeTemperRank = equipped && liveSlot ? clampRank(liveSlot.t) : 0;

  let baseAtk = 0;
  let baseDef = 0;
  let baseCritPct = 0;
  let style: Style = 'melee';

  if (isWeapon) {
    baseAtk = Math.max(0, Math.round(wpn?.dmg ?? 0));
    baseDef = Math.max(0, Math.round((def?.stats?.def ?? 0) + (modStats?.def ?? 0)));
    style = wpn?.style ?? 'melee';
    const rawStatsCrit = stats?.d?.crit;
    if (typeof rawStatsCrit === 'number' && Number.isFinite(rawStatsCrit)) {
      const untempered = Math.max(0, rawStatsCrit - heldTemperCritBonus(inv));
      baseCritPct = Math.round(untempered * 100);
    } else {
      const itemCrit = (def?.stats?.crit ?? 0) + (modStats?.crit ?? 0);
      baseCritPct = Math.max(0, Math.round((0.04 + itemCrit) * 100));
    }
  } else {
    baseAtk = 0;
    baseDef = Math.max(0, Math.round((def?.stats?.def ?? 0) + (modStats?.def ?? 0)));
    const itemCrit = (def?.stats?.crit ?? 0) + (modStats?.crit ?? 0);
    baseCritPct = Math.max(0, Math.round(itemCrit * 100));
    style = resolveArmorStyle(itemKey);
  }

  return {
    id: spec.id,
    label: textOr('ui.books:fp_slot.' + spec.id, capWord(spec.id)),
    shortLabel: textOr('ui.books:fp_slot_s.' + spec.id, spec.shortToken.toUpperCase()),
    itemKey,
    itemName: safeItemDisplayName(itemKey, liveSlot?.m),
    equipped,
    isWeapon,
    currentRank,
    baseAtk,
    baseDef,
    baseCritPct,
    style,
    accent: spec.accent,
    selected: isSelected,
  };
}

function buildCatalystRows(
  inv: Inventory | null | undefined,
  currentRank: ForgeTemperRank,
  targetRank: ForgeTemperRank,
): { readonly catalysts: readonly ForgeCatalystRow[]; readonly catalystMode: ForgeCatalystMode } {
  if (targetRank === 0) {
    return { catalysts: [], catalystMode: 'base' };
  }

  const totals = new Map<string, number>();
  let catalystMode: ForgeCatalystMode;

  if (targetRank > currentRank) {
    catalystMode = 'upgrade';
    for (let lv = currentRank + 1; lv <= targetRank; lv++) {
      const tier = TEMPER_TIERS[lv - 1];
      if (!tier) continue;
      for (const [key, count] of tier.costs) {
        if (count > 0) totals.set(key, (totals.get(key) ?? 0) + count);
      }
    }
  } else {
    catalystMode = 'reached';
    const tier = TEMPER_TIERS[targetRank - 1];
    if (tier) {
      for (const [key, count] of tier.costs) {
        if (count > 0) totals.set(key, (totals.get(key) ?? 0) + count);
      }
    }
  }

  const catalysts: ForgeCatalystRow[] = [];
  for (const [itemKey, required] of totals.entries()) {
    const owned = countOwnedItem(inv, itemKey);
    catalysts.push({
      itemKey,
      name: safeKeyName(itemKey),
      required,
      owned,
      met: owned >= required,
      countText: `${owned}/${required}`,
    });
  }

  return { catalysts, catalystMode };
}

function resolveRankLabel(rank: ForgeTemperRank): string {
  const key = 'ui.books:fp_rk.' + rank;
  if (hasText(key)) return tx(key);
  if (rank === 0) return `+0 ${capWord('base')}`;
  return temperTierOf(rank)?.label ?? `+${rank}`;
}

function styleForSynergyClass(cls: WeaponSynergyClass, weaponStyle?: Style): Style {
  if (cls === 'staff') return weaponStyle === 'summon' ? 'summon' : 'magic';
  if (cls === 'bow') return 'ranged';
  return 'melee';
}

// ---- Pure Module Store ----

let storeSelectedSlot: ForgePlannerSlotId = DEFAULT_SLOT;
let storeTargetRank: ForgeTemperRank = DEFAULT_TARGET_RANK;
let forgePlannerRev = 0;

/** Snapshot of the current module-level Forge Planner store state. */
export function getForgePlannerState(): ForgePlannerStoreState {
  return {
    selectedSlot: storeSelectedSlot,
    targetRank: storeTargetRank,
  };
}

/** Select the active equipment slot (`weapon`, `head`, `chest`, `legs`) in the Forge Planner store. */
export function setForgePlannerSlot(slot: ForgePlannerSlotId): void {
  if (!isForgePlannerSlotId(slot) || storeSelectedSlot === slot) return;
  storeSelectedSlot = slot;
  forgePlannerRev++;
}

/** Set the target temper preview rank (`0..5`, clamped) in the Forge Planner store. */
export function setForgePlannerRank(rank: number): void {
  if (typeof rank !== 'number' || !Number.isFinite(rank)) return;
  const clamped = clampRank(rank);
  if (storeTargetRank === clamped) return;
  storeTargetRank = clamped;
  forgePlannerRev++;
}

/** Reset the Forge Planner store back to its defaults (`weapon`, target rank `+3`). */
export function resetForgePlannerState(): void {
  const changed =
    storeSelectedSlot !== DEFAULT_SLOT || storeTargetRank !== DEFAULT_TARGET_RANK;
  storeSelectedSlot = DEFAULT_SLOT;
  storeTargetRank = DEFAULT_TARGET_RANK;
  if (changed) forgePlannerRev++;
}

/** Monotonic revision counter bumped whenever Forge Planner store state changes. */
export function getForgePlannerRev(): number {
  return forgePlannerRev;
}

// ---- Pure View-Model Builders ----

/** Classify any weapon key and optional combat style into one of the 5 Mastery Synergy classes. */
export function classifyWeaponClass(
  weaponKey: string | null | undefined,
  style?: Style,
): WeaponSynergyClass {
  const k = typeof weaponKey === 'string' ? weaponKey.trim().toLowerCase() : '';
  const resolvedStyle =
    style ?? ITEMS.get(k)?.weapon?.style ?? heroWeaponSpecOf(k)?.weapon.style;

  if (k) {
    if (GREATSWORD_RE.test(k)) return 'greatsword';
    if (k.includes('raillance')) return 'bow';
    if (HALBERD_RE.test(k)) return 'halberd';
    if (STAFF_RE.test(k)) return 'staff';
    if (BOW_RE.test(k)) return 'bow';
  }

  if (resolvedStyle === 'magic' || resolvedStyle === 'summon') return 'staff';
  if (resolvedStyle === 'ranged') return 'bow';
  return 'blade';
}

/** Build the pure Forge & Tempering Planner view-model (+0 to +5 preview, stat deltas, catalysts, milestones). */
export function forgePlannerModel(input: ForgePlannerInput = {}): ForgePlannerModel {
  const selectedSlot: ForgePlannerSlotId = isForgePlannerSlotId(input.selectedSlot)
    ? input.selectedSlot
    : storeSelectedSlot;

  const targetRank: ForgeTemperRank =
    typeof input.targetRank === 'number' && Number.isFinite(input.targetRank)
      ? clampRank(input.targetRank)
      : storeTargetRank;

  const slots: readonly ForgeSlotOptionModel[] = SLOT_SPECS.map((spec) =>
    buildSlotOption(spec, input.inv, input.stats, selectedSlot, input.catalogKey),
  );
  const activeSlot = slots.find((s) => s.id === selectedSlot) ?? slots[0];
  const currentRank = activeSlot.currentRank;

  let curAtk = 0;
  let targetAtk = 0;
  let deltaAtk = 0;
  let curDef = 0;
  let targetDef = 0;
  let deltaDef = 0;
  let curCritPct = 0;
  let targetCritPct = 0;
  let deltaCritPct = 0;
  let curResPct = 0;
  let targetResPct = 0;
  let deltaResPct = 0;

  let maxPrimaryAt5 = 1;
  let maxCritAt5 = 1;
  let maxResAt5 = 1;

  if (activeSlot.isWeapon) {
    const curTier = temperTierOf(currentRank);
    const tgtTier = temperTierOf(targetRank);
    const maxTier = temperTierOf(MAX_TEMPER_LEVEL);

    const curDmgMul = curTier?.damageMul ?? 0;
    const tgtDmgMul = tgtTier?.damageMul ?? 0;
    const curCritBonus = curTier?.critBonus ?? 0;
    const tgtCritBonus = tgtTier?.critBonus ?? 0;
    const curResMul = curTier?.resonanceGainMul ?? 0;
    const tgtResMul = tgtTier?.resonanceGainMul ?? 0;

    curAtk = Math.round(activeSlot.baseAtk * (1 + curDmgMul));
    targetAtk = Math.round(activeSlot.baseAtk * (1 + tgtDmgMul));
    deltaAtk = targetAtk - curAtk;

    curDef = activeSlot.baseDef;
    targetDef = activeSlot.baseDef;
    deltaDef = 0;

    curCritPct = Math.round(activeSlot.baseCritPct + curCritBonus * 100);
    targetCritPct = Math.round(activeSlot.baseCritPct + tgtCritBonus * 100);
    deltaCritPct = targetCritPct - curCritPct;

    curResPct = Math.round(curResMul * 100);
    targetResPct = Math.round(tgtResMul * 100);
    deltaResPct = targetResPct - curResPct;

    maxPrimaryAt5 = Math.round(activeSlot.baseAtk * (1 + (maxTier?.damageMul ?? 0.48)));
    maxCritAt5 = Math.round(activeSlot.baseCritPct + (maxTier?.critBonus ?? 0.12) * 100);
    maxResAt5 = Math.round((maxTier?.resonanceGainMul ?? 0.35) * 100);
  } else {
    curAtk = 0;
    targetAtk = 0;
    deltaAtk = 0;

    curDef = armorDefAtRank(activeSlot.baseDef, currentRank);
    targetDef = armorDefAtRank(activeSlot.baseDef, targetRank);
    deltaDef = targetDef - curDef;

    curCritPct = Math.round(activeSlot.baseCritPct + ARMOR_CRIT_BONUS_PCT[currentRank]);
    targetCritPct = Math.round(activeSlot.baseCritPct + ARMOR_CRIT_BONUS_PCT[targetRank]);
    deltaCritPct = targetCritPct - curCritPct;

    curResPct = ARMOR_RES_PCT[currentRank];
    targetResPct = ARMOR_RES_PCT[targetRank];
    deltaResPct = targetResPct - curResPct;

    maxPrimaryAt5 = armorDefAtRank(activeSlot.baseDef, MAX_TEMPER_LEVEL);
    maxCritAt5 = Math.round(activeSlot.baseCritPct + ARMOR_CRIT_BONUS_PCT[MAX_TEMPER_LEVEL]);
    maxResAt5 = ARMOR_RES_PCT[MAX_TEMPER_LEVEL];
  }

  const primaryCur = activeSlot.isWeapon ? curAtk : curDef;
  const primaryTgt = activeSlot.isWeapon ? targetAtk : targetDef;
  const primaryDelta = activeSlot.isWeapon ? deltaAtk : deltaDef;
  const primaryDenom = Math.max(1, maxPrimaryAt5, primaryCur, primaryTgt);
  const critDenom = Math.max(1, maxCritAt5, curCritPct, targetCritPct);
  const resDenom = Math.max(1, maxResAt5, curResPct, targetResPct);

  const statBars: readonly ForgeStatDeltaBar[] = [
    {
      key: activeSlot.isWeapon ? 'atk' : 'def',
      label: activeSlot.isWeapon
        ? textOr('ui.books:fp_stat_atk', 'atk'.toUpperCase())
        : textOr('ui.books:fp_stat_def', 'def'.toUpperCase()),
      currentValue: primaryCur,
      targetValue: primaryTgt,
      deltaValue: primaryDelta,
      currentText: String(primaryCur),
      targetText: String(primaryTgt),
      deltaText: formatSignedInt(primaryDelta),
      currentFrac: primaryCur > 0 ? clamp01(primaryCur / primaryDenom) : 0,
      targetFrac: primaryTgt > 0 ? clamp01(primaryTgt / primaryDenom) : 0,
      accent: activeSlot.isWeapon ? 'ember.lt' : 'cyan.lt',
    },
    {
      key: 'crit',
      label: textOr('ui.books:fp_stat_crit', capWord('crit')),
      currentValue: curCritPct,
      targetValue: targetCritPct,
      deltaValue: deltaCritPct,
      currentText: `${curCritPct}%`,
      targetText: `${targetCritPct}%`,
      deltaText: formatSignedPct(deltaCritPct),
      currentFrac: curCritPct > 0 ? clamp01(curCritPct / critDenom) : 0,
      targetFrac: targetCritPct > 0 ? clamp01(targetCritPct / critDenom) : 0,
      accent: 'rose.lt',
    },
    {
      key: 'res',
      label: textOr('ui.books:fp_stat_res', capWord('resonance')),
      currentValue: curResPct,
      targetValue: targetResPct,
      deltaValue: deltaResPct,
      currentText: `${curResPct}%`,
      targetText: `${targetResPct}%`,
      deltaText: formatSignedPct(deltaResPct),
      currentFrac: curResPct > 0 ? clamp01(curResPct / resDenom) : 0,
      targetFrac: targetResPct > 0 ? clamp01(targetResPct / resDenom) : 0,
      accent: 'violet.lt',
    },
  ];

  const { catalysts, catalystMode } = buildCatalystRows(input.inv, currentRank, targetRank);
  const allCatalystsMet = catalysts.every((c) => c.met);

  const resonanceUnlocked = targetRank >= 3;
  const ascendedUnlocked = targetRank >= 5;
  const capstoneName = capstoneForStyle(activeSlot.style).name;
  const rankLabel = resolveRankLabel(targetRank);
  const milestoneCallout = ascendedUnlocked
    ? textOr('ui.books:fp_ms_asc', capstoneName, { perk: capstoneName })
    : resonanceUnlocked
      ? textOr('ui.books:fp_ms_res', titleWords('resonance_unlocked'))
      : textOr('ui.books:fp_ms_lock', titleWords('resonance_tier_3'));

  const onSelectSlot =
    input.onSelectSlot ??
    ((slot: ForgePlannerSlotId) => {
      setForgePlannerSlot(slot);
    });

  const onSelectRank =
    input.onSelectRank ??
    ((rank: ForgeTemperRank) => {
      setForgePlannerRank(rank);
    });

  return {
    selectedSlot,
    activeSlot,
    slots,
    currentRank,
    targetRank,
    rankLabel,
    curAtk,
    targetAtk,
    deltaAtk,
    curDef,
    targetDef,
    deltaDef,
    curCritPct,
    targetCritPct,
    deltaCritPct,
    curResPct,
    targetResPct,
    deltaResPct,
    statBars,
    catalysts,
    catalystMode,
    allCatalystsMet,
    resonanceUnlocked,
    ascendedUnlocked,
    capstoneName,
    milestoneCallout,
    onSelectSlot,
    onSelectRank,
  };
}

/** Build the pure Mastery Synergy Pairings view-model for the active or specified weapon class. */
export function masterySynergyModel(input: MasterySynergyInput = {}): MasterySynergyModel {
  const explicitKey =
    typeof input.weaponKey === 'string' && input.weaponKey.trim().length > 0
      ? input.weaponKey.trim()
      : null;

  let weaponKey: string | null = explicitKey;
  let liveSlot: NonNullable<Slot> | null = null;

  if (!weaponKey && input.inv) {
    liveSlot = resolveBestWeaponSlot(input.inv);
    if (liveSlot) weaponKey = liveSlot.k;
  }

  const weaponName = weaponKey
    ? safeItemDisplayName(weaponKey, liveSlot?.m)
    : hasText('ui.books:fp_unarmed')
      ? tx('ui.books:fp_unarmed')
      : textOr('ui.books:bp_no_mastery', capWord('unarmed'));

  const weaponStyle = weaponKey
    ? (ITEMS.get(weaponKey)?.weapon?.style ?? heroWeaponSpecOf(weaponKey)?.weapon.style)
    : undefined;

  const weaponClass: WeaponSynergyClass = isWeaponSynergyClass(input.weaponClass)
    ? input.weaponClass
    : classifyWeaponClass(weaponKey, weaponStyle);

  const effectiveStyle = styleForSynergyClass(weaponClass, weaponStyle);
  const capstoneName = capstoneForStyle(effectiveStyle).name;

  const ownedLabel = textOr('ui.books:fp_owned', capWord('owned'));
  const targetLabel = textOr('ui.books:fp_target', capWord('target'));

  const specs = SYNERGY_PAIRINGS[weaponClass];
  let ownedCount = 0;

  const pairings: readonly MasterySynergyCard[] = specs.map((spec) => {
    const owned = hasItemAnywhere(input.inv, spec.itemKey);
    if (owned) ownedCount++;
    return {
      id: spec.reasonKey,
      role: spec.role,
      roleLabel: textOr('ui.books:fp_role.' + spec.role, capWord(spec.role)),
      itemKey: spec.itemKey,
      itemName: safeKeyName(spec.itemKey),
      reason: textOr('ui.books:fp_syn_r.' + spec.reasonKey, titleWords(spec.reasonKey)),
      owned,
      statusLabel: owned ? ownedLabel : targetLabel,
      accent: ROLE_ACCENTS[spec.role],
    };
  });

  const totalCount = pairings.length;
  const tallyText = textOr('ui.books:fp_syn_tally', `${ownedCount}/${totalCount}`, {
    have: ownedCount,
    total: totalCount,
  });

  return {
    weaponClass,
    weaponClassLabel: textOr('ui.books:fp_cls.' + weaponClass, capWord(weaponClass)),
    weaponKey,
    weaponName,
    capstoneName,
    ownedCount,
    totalCount,
    tallyText,
    synergySummary: textOr('ui.books:fp_syn_sum.' + weaponClass, titleWords(weaponClass)),
    pairings,
  };
}
