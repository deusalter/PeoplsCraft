// Pure view-models and state store for Build Archetype Loadout Presets (4 slots:
// Vanguard, Skirmisher, Arcanist, Nightstalker) and Live Combat Telemetry (rolling 10s DPS,
// peak hit, parry/stagger counters, and normalized 4-channel damage share breakdown).
// Zero DOM or Three.js dependencies. All display copy resolves via tx(...) with token fallbacks.
import { type Slots, hasText, joined, tx } from '../../core/text';
import { bestEchoIn, echoOf } from '../../data/echoes';
import { heroWeaponSpecOf } from '../../data/heavyArts';
import { ITEMS, MOD_BY_KEY, itemName, setBonus } from '../../data/items';
import { MAX_TEMPER_LEVEL } from '../../data/mastery';
import { type WingSpec, wingOf } from '../../data/mobility';
import { HOTBAR, type Inventory, type Slot } from '../../sim/inventory';
import type { PlayerStats } from '../../sim/stats';
import type { Colour } from '../kit/palette';
import { armorSetName } from './loadout';

export type BuildArchetypeId = 'vanguard' | 'skirmisher' | 'arcanist' | 'nightstalker';

export const BUILD_ARCHETYPE_IDS: readonly BuildArchetypeId[] = [
  'vanguard',
  'skirmisher',
  'arcanist',
  'nightstalker',
] as const;

export interface BuildPresetSnapshot {
  readonly weaponKey: string | null;
  readonly weaponName: string;
  readonly weaponTemper: number;
  readonly offhandKey: string | null;
  readonly offhandName: string;
  readonly armorSetName: string;
  readonly armorPieces: number;
  readonly wingKey: string | null;
  readonly wingName: string;
  readonly wingTier: number;
  readonly echoKey: string | null;
  readonly echoName: string;
  readonly relicCount: number;
  readonly relicSummary: string;
}

export interface BuildPresetSlotModel {
  readonly id: BuildArchetypeId;
  readonly name: string;
  readonly roleTag: string;
  readonly accent: Colour;
  readonly saved: boolean;
  readonly active: boolean;
  readonly gearPower: number;
  readonly synergyBadge: string;
  readonly summaryLine: string;
  readonly detailLine: string;
  readonly snapshot: BuildPresetSnapshot | null;
}

export interface BuildPresetsInput {
  readonly inv?: Inventory | null;
  readonly stats?: PlayerStats | null;
  readonly slots?: Partial<Record<BuildArchetypeId, BuildPresetSnapshot | null>>;
  readonly activeSlotId?: BuildArchetypeId | null;
  readonly onSaveSlot?: (id: BuildArchetypeId) => void;
  readonly onEquipSlot?: (id: BuildArchetypeId) => void;
  readonly onClearSlot?: (id: BuildArchetypeId) => void;
}

export interface BuildPresetsModel {
  readonly slots: readonly BuildPresetSlotModel[];
  readonly activeSlotId: BuildArchetypeId | null;
  readonly savedCount: number;
  readonly liveSnapshot: BuildPresetSnapshot;
  readonly liveGearPower: number;
  readonly onSaveSlot: (id: BuildArchetypeId) => void;
  readonly onEquipSlot: (id: BuildArchetypeId) => void;
  readonly onClearSlot: (id: BuildArchetypeId) => void;
}

export interface BuildPresetsStoreState {
  readonly slots: Readonly<Record<BuildArchetypeId, BuildPresetSnapshot | null>>;
  readonly activeSlotId: BuildArchetypeId | null;
}

export type DamageChannel = 'physical' | 'ember' | 'storm' | 'frost_rift';

export const DAMAGE_CHANNELS: readonly DamageChannel[] = [
  'physical',
  'ember',
  'storm',
  'frost_rift',
] as const;

export interface CombatTelemetryHit {
  readonly timeSec: number;
  readonly amount: number;
  readonly channel: DamageChannel;
}

export interface CombatTelemetryEvent {
  readonly kind: 'hit' | 'parry' | 'stagger';
  readonly timeSec: number;
  readonly amount?: number;
  readonly channel?: DamageChannel;
  readonly weaponKey?: string;
  readonly masteryLabel?: string;
}

export interface CombatTelemetryState {
  readonly events: readonly CombatTelemetryHit[];
  readonly peakHit: number;
  readonly totalDamage: number;
  readonly parries: number;
  readonly staggerBreaks: number;
  readonly channelTotals: Readonly<Record<DamageChannel, number>>;
  readonly activeWeaponKey: string | null;
  readonly activeMasteryLabel: string;
  readonly lastTimeSec: number;
}

export interface DamageShareBarModel {
  readonly channel: DamageChannel;
  readonly label: string;
  readonly shortLabel: string;
  readonly damage: number;
  readonly pct: number;
  readonly accent: Colour;
}

export interface CombatTelemetryModel {
  readonly peakHit: number;
  readonly rollingDps: number;
  readonly totalDamage: number;
  readonly parries: number;
  readonly staggerBreaks: number;
  readonly activeMastery: string;
  readonly shares: readonly DamageShareBarModel[];
  readonly hasData: boolean;
}

interface ArchetypeSpec {
  readonly id: BuildArchetypeId;
  readonly roleToken: string;
  readonly accent: Colour;
}

interface ChannelSpec {
  readonly channel: DamageChannel;
  readonly shortToken: string;
  readonly accent: Colour;
}

const ARCHETYPE_SPECS: readonly ArchetypeSpec[] = [
  { id: 'vanguard', roleToken: 'bulwark', accent: 'ember.dk' },
  { id: 'skirmisher', roleToken: 'agility', accent: 'cyan.dk' },
  { id: 'arcanist', roleToken: 'arcane', accent: 'violet.dk' },
  { id: 'nightstalker', roleToken: 'assassin', accent: 'blood.dk' },
] as const;

const CHANNEL_SPECS: readonly ChannelSpec[] = [
  { channel: 'physical', shortToken: 'phys', accent: 'ember.lt' },
  { channel: 'ember', shortToken: 'embr', accent: 'blood.lt' },
  { channel: 'storm', shortToken: 'strm', accent: 'cyan.lt' },
  { channel: 'frost_rift', shortToken: 'rift', accent: 'violet.lt' },
] as const;

const OFFHAND_TOKENS: readonly string[] = [
  'shield',
  'buckler',
  'aegis',
  'tome',
  'grimoire',
  'folio',
  'offhand',
] as const;

const TELEMETRY_RETAIN_SEC = 30;
const TELEMETRY_ROLLING_SEC = 10;
const TELEMETRY_MAX_EVENTS = 256;

function capWord(token: string): string {
  return token.length > 0 ? token[0].toUpperCase() + token.slice(1) : token;
}

function titleWords(token: string): string {
  return token.split('_').map(capWord).join(' ');
}

function textOr(key: string, fallback: string, slots?: Slots): string {
  return hasText(key) ? tx(key, slots) : fallback;
}

function isArchetypeId(val: unknown): val is BuildArchetypeId {
  return (
    val === 'vanguard' ||
    val === 'skirmisher' ||
    val === 'arcanist' ||
    val === 'nightstalker'
  );
}

function isDamageChannel(val: unknown): val is DamageChannel {
  return val === 'physical' || val === 'ember' || val === 'storm' || val === 'frost_rift';
}

function clampTemper(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 0;
  return Math.max(0, Math.min(MAX_TEMPER_LEVEL, Math.trunc(raw)));
}

function safeKeyName(key: string): string {
  return ITEMS.get(key)?.name ?? titleWords(key);
}

function safeSlotName(slot: Slot): string {
  if (!slot) return '';
  if (ITEMS.has(slot.k)) {
    const cleanSlot =
      slot.m && !MOD_BY_KEY.has(slot.m) ? { ...slot, m: undefined } : slot;
    return itemName(cleanSlot);
  }
  const base = titleWords(slot.k);
  const t = clampTemper(slot.t);
  return t > 0 ? `${base} +${t}` : base;
}

function slotKeys(arr: readonly Slot[] | undefined, limit?: number): string[] {
  if (!arr) return [];
  const cap = limit !== undefined ? Math.min(limit, arr.length) : arr.length;
  const out: string[] = [];
  for (let i = 0; i < cap; i++) {
    const s = arr[i];
    if (s) out.push(s.k);
  }
  return out;
}

function weaponScoreOf(slot: NonNullable<Slot>): number {
  const def = ITEMS.get(slot.k);
  const hero = heroWeaponSpecOf(slot.k);
  const wpn = def?.weapon ?? hero?.weapon;
  if (!wpn) return -1;
  const temper = clampTemper(slot.t);
  return (def?.rarity ?? 0) * 40 + wpn.dmg + temper * 20;
}

function isPureWeapon(slot: Slot): slot is NonNullable<Slot> {
  if (!slot) return false;
  const def = ITEMS.get(slot.k);
  if (def?.tool) return false;
  return !!(def?.weapon || heroWeaponSpecOf(slot.k));
}

function isAnyWeapon(slot: Slot): slot is NonNullable<Slot> {
  if (!slot) return false;
  const def = ITEMS.get(slot.k);
  return !!(def?.weapon || heroWeaponSpecOf(slot.k));
}

function resolveLiveWeapon(inv: Inventory): { slot: NonNullable<Slot> | null; hotbarIdx: number } {
  const sel = typeof inv.sel === 'number' && Number.isFinite(inv.sel) ? inv.sel : 0;
  const held =
    typeof inv.held === 'function' ? inv.held() : (inv.slots?.[sel] ?? null);

  if (isPureWeapon(held)) {
    return { slot: held, hotbarIdx: sel };
  }

  const slots = inv.slots ?? [];
  const limit = Math.min(HOTBAR, slots.length);
  let bestPure: NonNullable<Slot> | null = null;
  let bestPureIdx = -1;
  let bestPureScore = -1;

  for (let i = 0; i < limit; i++) {
    const s = slots[i];
    if (!isPureWeapon(s)) continue;
    const score = weaponScoreOf(s);
    if (score > bestPureScore) {
      bestPure = s;
      bestPureIdx = i;
      bestPureScore = score;
    }
  }
  if (bestPure) return { slot: bestPure, hotbarIdx: bestPureIdx };

  if (isAnyWeapon(held)) {
    return { slot: held, hotbarIdx: sel };
  }

  let bestAny: NonNullable<Slot> | null = null;
  let bestAnyIdx = -1;
  let bestAnyScore = -1;
  for (let i = 0; i < limit; i++) {
    const s = slots[i];
    if (!isAnyWeapon(s)) continue;
    const score = weaponScoreOf(s);
    if (score > bestAnyScore) {
      bestAny = s;
      bestAnyIdx = i;
      bestAnyScore = score;
    }
  }
  return { slot: bestAny, hotbarIdx: bestAnyIdx };
}

function isOffhandCandidate(slot: Slot, allowFocus: boolean): slot is NonNullable<Slot> {
  if (!slot) return false;
  const key = slot.k.toLowerCase();
  if (key === 'astral_hoverboard') return false;
  if (wingOf(slot.k) !== null || echoOf(slot.k) !== null) return false;

  const def = ITEMS.get(slot.k);
  if (def?.tags?.includes('trophy') || def?.use === 'skill_scroll') return false;

  const iconType = def?.icon?.t;
  if (iconType === 'shield' || iconType === 'grimoire') return true;
  if (allowFocus && iconType === 'focus') return true;

  for (const token of OFFHAND_TOKENS) {
    if (key.includes(token)) return true;
  }
  return false;
}

function resolveLiveOffhand(
  inv: Inventory,
  weaponHotbarIdx: number,
  weaponKey: string | null,
): NonNullable<Slot> | null {
  let best: NonNullable<Slot> | null = null;
  let bestScore = -1;

  const consider = (s: NonNullable<Slot>, bonus: number): void => {
    const def = ITEMS.get(s.k);
    const score = (def?.rarity ?? 0) * 10 + bonus;
    if (score > bestScore) {
      best = s;
      bestScore = score;
    }
  };

  for (const s of inv.acc ?? []) {
    if (!isOffhandCandidate(s, false)) continue;
    consider(s, 2);
  }

  const slots = inv.slots ?? [];
  const limit = Math.min(HOTBAR, slots.length);
  for (let i = 0; i < limit; i++) {
    if (i === weaponHotbarIdx) continue;
    const s = slots[i];
    if (!s || s.k === weaponKey) continue;
    if (!isOffhandCandidate(s, true)) continue;
    consider(s, 1);
  }

  return best;
}

function resolveArmorSummary(
  inv: Inventory,
  stats?: PlayerStats | null,
): { armorSetName: string; armorPieces: number } {
  const worn: NonNullable<Slot>[] = [];
  const counts = new Map<string, number>();

  for (const s of inv.armor ?? []) {
    if (!s) continue;
    worn.push(s);
    const a = ITEMS.get(s.k)?.armor;
    if (a?.set) {
      counts.set(a.set, (counts.get(a.set) ?? 0) + 1);
    }
  }

  const activeSetKey = stats?.sets?.[0] ?? null;
  if (activeSetKey) {
    const display = armorSetName(activeSetKey) || titleWords(activeSetKey);
    const pieces = Math.min(3, Math.max(3, counts.get(activeSetKey) ?? 3));
    return { armorSetName: display, armorPieces: pieces };
  }

  if (worn.length === 0) {
    return {
      armorSetName: textOr('ui.books:bp_no_armor', capWord('unarmored')),
      armorPieces: 0,
    };
  }

  let bestKey: string | null = null;
  let bestCount = 0;
  let bestHasBonus = false;
  for (const [k, n] of counts) {
    const hasBonus = setBonus(k) !== null;
    if (n > bestCount || (n === bestCount && hasBonus && !bestHasBonus)) {
      bestKey = k;
      bestCount = n;
      bestHasBonus = hasBonus;
    }
  }

  if (bestKey && bestCount >= 2) {
    return {
      armorSetName: armorSetName(bestKey) || titleWords(bestKey),
      armorPieces: Math.min(3, bestCount),
    };
  }

  if (worn.length === 1) {
    const label =
      bestKey && bestHasBonus
        ? armorSetName(bestKey) || titleWords(bestKey)
        : safeSlotName(worn[0]);
    return { armorSetName: label, armorPieces: 1 };
  }

  return {
    armorSetName: textOr('ui.books:bp_mixed_armor', titleWords('mixed_armor')),
    armorPieces: Math.min(2, worn.length),
  };
}

function resolveLiveWing(inv: Inventory, stats?: PlayerStats | null): WingSpec | null {
  let w: WingSpec | null = stats?.wing ?? null;
  for (const s of inv.acc ?? []) {
    if (!s) continue;
    const spec = wingOf(s.k);
    if (spec && (!w || spec.tier > w.tier)) w = spec;
  }
  return w;
}

/** Capture a pure, immutable snapshot of the player's currently equipped loadout. */
export function snapshotLiveLoadout(
  inv?: Inventory | null,
  stats?: PlayerStats | null,
): BuildPresetSnapshot {
  const noneLabel = textOr('ui.books:bp_none', capWord('none'));
  if (!inv) {
    return {
      weaponKey: null,
      weaponName: noneLabel,
      weaponTemper: 0,
      offhandKey: null,
      offhandName: noneLabel,
      armorSetName: textOr('ui.books:bp_no_armor', capWord('unarmored')),
      armorPieces: 0,
      wingKey: null,
      wingName: noneLabel,
      wingTier: 0,
      echoKey: null,
      echoName: noneLabel,
      relicCount: 0,
      relicSummary: textOr('ui.books:bp_no_relics', noneLabel),
    };
  }

  const { slot: weaponSlot, hotbarIdx } = resolveLiveWeapon(inv);
  const weaponKey = weaponSlot ? weaponSlot.k : null;
  const weaponName = weaponSlot ? safeSlotName(weaponSlot) : noneLabel;
  const weaponTemper = weaponSlot ? clampTemper(weaponSlot.t) : 0;

  const offhandSlot = resolveLiveOffhand(inv, hotbarIdx, weaponKey);
  const offhandKey = offhandSlot ? offhandSlot.k : null;
  const offhandName = offhandSlot ? safeSlotName(offhandSlot) : noneLabel;

  const { armorSetName: resolvedArmorName, armorPieces } = resolveArmorSummary(inv, stats);

  const wing = resolveLiveWing(inv, stats);
  const wingKey = wing ? wing.key : null;
  const wingName = wing ? safeKeyName(wing.key) : noneLabel;
  const wingTier = wing ? wing.tier : 0;

  const echo =
    bestEchoIn(slotKeys(inv.acc)) ?? bestEchoIn(slotKeys(inv.slots, HOTBAR));
  const echoKey = echo ? echo.key : null;
  const echoName = echo ? safeKeyName(echo.key) : noneLabel;

  const accSlots = (inv.acc ?? []).filter((s): s is NonNullable<Slot> => !!s);
  const relicCount = accSlots.length;
  let relicSummary = textOr('ui.books:bp_no_relics', noneLabel);
  if (relicCount > 0) {
    const primaryRelics = accSlots.filter(
      (s) => wingOf(s.k) === null && echoOf(s.k) === null,
    );
    const ordered = primaryRelics.length > 0 ? primaryRelics : accSlots;
    const shown = ordered.slice(0, 2).map((s) => safeSlotName(s));
    const head = joined(...shown);
    const extra = relicCount - shown.length;
    relicSummary = extra > 0 ? `${head} +${extra}` : head;
  }

  return {
    weaponKey,
    weaponName,
    weaponTemper,
    offhandKey,
    offhandName,
    armorSetName: resolvedArmorName,
    armorPieces,
    wingKey,
    wingName,
    wingTier,
    echoKey,
    echoName,
    relicCount,
    relicSummary,
  };
}

/** Deterministic 0..999 Gear Power score derived purely from a build preset snapshot. */
export function computeGearPower(snap: BuildPresetSnapshot | null): number {
  if (!snap) return 0;

  let score = 0;

  if (snap.weaponKey) {
    const def = ITEMS.get(snap.weaponKey);
    const hero = heroWeaponSpecOf(snap.weaponKey);
    const wpn = def?.weapon ?? hero?.weapon;
    if (def || wpn) {
      const rarity = Math.max(0, def?.rarity ?? 0);
      const dmg = Math.max(0, wpn?.dmg ?? 0);
      score += 30 + rarity * 26 + Math.min(140, Math.round(dmg * 1.1));
    } else {
      score += 35;
    }
  }

  const temper = clampTemper(snap.weaponTemper);
  score += temper * 24;

  if (snap.offhandKey) {
    score += 45;
  }

  const armorPieces = Number.isFinite(snap.armorPieces)
    ? Math.max(0, Math.min(3, Math.trunc(snap.armorPieces)))
    : 0;
  score += armorPieces * 32;
  if (armorPieces >= 3) {
    score += 40;
  }

  const wingTier = Number.isFinite(snap.wingTier)
    ? Math.max(0, Math.trunc(snap.wingTier))
    : 0;
  score += wingTier * 28;

  const echoTier = echoOf(snap.echoKey)?.tier ?? 0;
  score += echoTier * 25;

  const relicCount = Number.isFinite(snap.relicCount)
    ? Math.max(0, Math.trunc(snap.relicCount))
    : 0;
  score += relicCount * 18;

  return Math.max(0, Math.min(999, Math.round(score)));
}

function resolveSynergyBadge(snap: BuildPresetSnapshot | null): string {
  if (!snap) {
    return textOr('ui.books:bp_badge_empty', capWord('empty'));
  }
  if (snap.armorPieces >= 3) {
    return textOr('ui.books:bp_badge_set', `${snap.armorPieces}/3 ${capWord('set')}`, {
      n: snap.armorPieces,
    });
  }
  const temper = clampTemper(snap.weaponTemper);
  if (temper >= MAX_TEMPER_LEVEL) {
    return textOr('ui.books:bp_badge_max', `+${temper} ${capWord('max')}`, { n: temper });
  }
  if (snap.wingTier > 0) {
    return textOr('ui.books:bp_badge_wing', `${capWord('wing')} T${snap.wingTier}`, {
      t: snap.wingTier,
    });
  }
  const echoTier = echoOf(snap.echoKey)?.tier ?? 0;
  if (echoTier > 0) {
    return textOr('ui.books:bp_badge_echo', `${capWord('echo')} T${echoTier}`, {
      t: echoTier,
    });
  }
  if (temper > 0) {
    return textOr('ui.books:bp_badge_temper', `+${temper}`, { n: temper });
  }
  if (snap.relicCount > 0) {
    return textOr('ui.books:bp_badge_relics', `${snap.relicCount} ${capWord('relics')}`, {
      n: snap.relicCount,
    });
  }
  return textOr('ui.books:bp_badge_ready', capWord('ready'));
}

function buildSummaryLine(snap: BuildPresetSnapshot | null): string {
  if (!snap) {
    return textOr('ui.books:bp_slot_empty', titleWords('empty_preset'));
  }
  const temper = clampTemper(snap.weaponTemper);
  const temperTag = `+${temper}`;
  const weaponPart = snap.weaponKey
    ? temper > 0 && !snap.weaponName.includes(temperTag)
      ? `${snap.weaponName} ${temperTag}`
      : snap.weaponName
    : '';
  const armorPart =
    snap.armorPieces > 0 ? `${snap.armorSetName} ${snap.armorPieces}/3` : '';
  const combined = joined(weaponPart, armorPart);
  if (combined) return combined;
  if (snap.wingKey) return `${snap.wingName} T${snap.wingTier}`;
  if (snap.echoKey) return snap.echoName;
  if (snap.relicCount > 0) return snap.relicSummary;
  return textOr('ui.books:bp_slot_saved', capWord('saved'));
}

function buildDetailLine(snap: BuildPresetSnapshot | null): string {
  if (!snap) {
    return textOr('ui.books:bp_save_hint', titleWords('save_current_gear'));
  }
  const offhandPart = snap.offhandKey ? snap.offhandName : '';
  const wingPart = snap.wingKey ? `${snap.wingName} T${snap.wingTier}` : '';
  const echoPart = snap.echoKey ? snap.echoName : '';
  const relicPart =
    snap.relicCount > 0
      ? textOr('ui.books:bp_relic_count', `${snap.relicCount} ${capWord('relics')}`, {
          n: snap.relicCount,
        })
      : '';
  const combined = joined(offhandPart, wingPart, echoPart, relicPart);
  return combined || textOr('ui.books:bp_no_extras', capWord('base'));
}

// ---- Pure Module Stores ----

let presetSlots: Record<BuildArchetypeId, BuildPresetSnapshot | null> = {
  vanguard: null,
  skirmisher: null,
  arcanist: null,
  nightstalker: null,
};
let presetActiveSlotId: BuildArchetypeId | null = null;
let telemetryState: CombatTelemetryState = createCombatTelemetryState();
let buildPresetsRev = 0;

/** Snapshot of the current module-level Build Presets store state. */
export function getBuildPresetsState(): BuildPresetsStoreState {
  return {
    slots: { ...presetSlots },
    activeSlotId: presetActiveSlotId,
  };
}

/** Save a loadout snapshot into one of the 4 archetype preset slots. */
export function saveBuildPresetSlot(
  id: BuildArchetypeId,
  snapshot: BuildPresetSnapshot,
): void {
  if (!isArchetypeId(id)) return;
  presetSlots = {
    ...presetSlots,
    [id]: { ...snapshot },
  };
  buildPresetsRev++;
}

/** Mark a saved archetype preset slot as the active loadout. */
export function equipBuildPresetSlot(id: BuildArchetypeId): boolean {
  if (!isArchetypeId(id)) return false;
  if (presetSlots[id] === null) return false;
  if (presetActiveSlotId !== id) {
    presetActiveSlotId = id;
    buildPresetsRev++;
  }
  return true;
}

/** Clear a saved archetype preset slot (and deactivate it if it was active). */
export function clearBuildPresetSlot(id: BuildArchetypeId): void {
  if (!isArchetypeId(id)) return;
  if (presetSlots[id] === null && presetActiveSlotId !== id) return;
  presetSlots = {
    ...presetSlots,
    [id]: null,
  };
  if (presetActiveSlotId === id) {
    presetActiveSlotId = null;
  }
  buildPresetsRev++;
}

/** Reset all 4 archetype preset slots and active selection to empty defaults. */
export function resetBuildPresetsState(): void {
  const changed =
    presetActiveSlotId !== null ||
    BUILD_ARCHETYPE_IDS.some((id) => presetSlots[id] !== null);
  presetSlots = {
    vanguard: null,
    skirmisher: null,
    arcanist: null,
    nightstalker: null,
  };
  presetActiveSlotId = null;
  if (changed) buildPresetsRev++;
}

/** Current module-level Combat Telemetry state. */
export function getCombatTelemetryState(): CombatTelemetryState {
  return telemetryState;
}

/** Record a combat telemetry event into the module-level telemetry store. */
export function pushCombatTelemetry(ev: CombatTelemetryEvent): CombatTelemetryState {
  const next = recordCombatTelemetry(telemetryState, ev);
  if (next !== telemetryState) {
    telemetryState = next;
    buildPresetsRev++;
  }
  return telemetryState;
}

/** Reset the module-level Combat Telemetry store back to zeroed initial state. */
export function resetCombatTelemetryState(): void {
  const s = telemetryState;
  const changed =
    s.events.length > 0 ||
    s.peakHit > 0 ||
    s.totalDamage > 0 ||
    s.parries > 0 ||
    s.staggerBreaks > 0 ||
    s.activeWeaponKey !== null ||
    s.activeMasteryLabel !== '' ||
    s.lastTimeSec !== 0;
  telemetryState = createCombatTelemetryState();
  if (changed) buildPresetsRev++;
}

/** Monotonic revision counter bumped whenever preset or telemetry store state changes. */
export function getBuildPresetsRev(): number {
  return buildPresetsRev;
}

/** Build the pure 4-archetype Loadout Presets view-model from live inventory and saved slots. */
export function buildPresetsModel(input?: BuildPresetsInput): BuildPresetsModel {
  const store = getBuildPresetsState();
  const useStoreSlots = input?.slots === undefined;
  const sourceSlots = useStoreSlots ? store.slots : input.slots;

  const rawActive =
    input?.activeSlotId !== undefined
      ? input.activeSlotId
      : useStoreSlots
        ? store.activeSlotId
        : null;
  const activeSlotId: BuildArchetypeId | null = isArchetypeId(rawActive) ? rawActive : null;

  const liveSnapshot = snapshotLiveLoadout(input?.inv, input?.stats);
  const liveGearPower = computeGearPower(liveSnapshot);

  let savedCount = 0;
  const slots: BuildPresetSlotModel[] = ARCHETYPE_SPECS.map((spec) => {
    const snap = sourceSlots?.[spec.id] ?? null;
    const saved = snap !== null;
    if (saved) savedCount++;
    const active = saved && activeSlotId === spec.id;
    const gearPower = computeGearPower(snap);

    return {
      id: spec.id,
      name: textOr('ui.books:bp_arch.' + spec.id, capWord(spec.id)),
      roleTag: textOr('ui.books:bp_role.' + spec.id, capWord(spec.roleToken)),
      accent: spec.accent,
      saved,
      active,
      gearPower,
      synergyBadge: resolveSynergyBadge(snap),
      summaryLine: buildSummaryLine(snap),
      detailLine: buildDetailLine(snap),
      snapshot: snap,
    };
  });

  const effectiveActive: BuildArchetypeId | null =
    activeSlotId !== null && (sourceSlots?.[activeSlotId] ?? null) !== null
      ? activeSlotId
      : null;

  const onSaveSlot =
    input?.onSaveSlot ??
    ((id: BuildArchetypeId) => {
      saveBuildPresetSlot(id, liveSnapshot);
    });

  const onEquipSlot =
    input?.onEquipSlot ??
    ((id: BuildArchetypeId) => {
      equipBuildPresetSlot(id);
    });

  const onClearSlot =
    input?.onClearSlot ??
    ((id: BuildArchetypeId) => {
      clearBuildPresetSlot(id);
    });

  return {
    slots,
    activeSlotId: effectiveActive,
    savedCount,
    liveSnapshot,
    liveGearPower,
    onSaveSlot,
    onEquipSlot,
    onClearSlot,
  };
}

// ---- Combat Telemetry Reducer & View-Model ----

/** Create a fresh, zeroed Combat Telemetry state. */
export function createCombatTelemetryState(): CombatTelemetryState {
  return {
    events: [],
    peakHit: 0,
    totalDamage: 0,
    parries: 0,
    staggerBreaks: 0,
    channelTotals: {
      physical: 0,
      ember: 0,
      storm: 0,
      frost_rift: 0,
    },
    activeWeaponKey: null,
    activeMasteryLabel: '',
    lastTimeSec: 0,
  };
}

function trimTelemetryEvents(
  events: readonly CombatTelemetryHit[],
  refTimeSec: number,
): readonly CombatTelemetryHit[] {
  const cutoff = refTimeSec - TELEMETRY_RETAIN_SEC;
  const kept: CombatTelemetryHit[] = [];
  for (const e of events) {
    if (e.timeSec >= cutoff) kept.push(e);
  }
  if (kept.length > TELEMETRY_MAX_EVENTS) {
    return kept.slice(kept.length - TELEMETRY_MAX_EVENTS);
  }
  return kept;
}

/** Pure immutable reducer recording a hit, parry, or stagger break into combat telemetry state. */
export function recordCombatTelemetry(
  state: CombatTelemetryState,
  event: CombatTelemetryEvent,
): CombatTelemetryState {
  const timeSec =
    typeof event.timeSec === 'number' && Number.isFinite(event.timeSec) && event.timeSec >= 0
      ? event.timeSec
      : 0;
  const nextLastTime = Math.max(state.lastTimeSec, timeSec);
  const nextWeaponKey =
    event.weaponKey !== undefined && event.weaponKey.length > 0
      ? event.weaponKey
      : state.activeWeaponKey;
  const nextMasteryLabel =
    event.masteryLabel !== undefined ? event.masteryLabel : state.activeMasteryLabel;

  if (event.kind === 'hit') {
    const amount = event.amount;
    if (typeof amount !== 'number' || !Number.isFinite(amount) || !(amount > 0)) {
      return state;
    }
    const channel: DamageChannel = isDamageChannel(event.channel)
      ? event.channel
      : 'physical';
    const nextHit: CombatTelemetryHit = { timeSec, amount, channel };
    const nextEvents = trimTelemetryEvents([...state.events, nextHit], nextLastTime);

    return {
      events: nextEvents,
      peakHit: Math.max(state.peakHit, amount),
      totalDamage: state.totalDamage + amount,
      parries: state.parries,
      staggerBreaks: state.staggerBreaks,
      channelTotals: {
        ...state.channelTotals,
        [channel]: state.channelTotals[channel] + amount,
      },
      activeWeaponKey: nextWeaponKey,
      activeMasteryLabel: nextMasteryLabel,
      lastTimeSec: nextLastTime,
    };
  }

  if (event.kind === 'parry') {
    return {
      events: state.events,
      peakHit: state.peakHit,
      totalDamage: state.totalDamage,
      parries: state.parries + 1,
      staggerBreaks: state.staggerBreaks,
      channelTotals: state.channelTotals,
      activeWeaponKey: nextWeaponKey,
      activeMasteryLabel: nextMasteryLabel,
      lastTimeSec: nextLastTime,
    };
  }

  if (event.kind === 'stagger') {
    return {
      events: state.events,
      peakHit: state.peakHit,
      totalDamage: state.totalDamage,
      parries: state.parries,
      staggerBreaks: state.staggerBreaks + 1,
      channelTotals: state.channelTotals,
      activeWeaponKey: nextWeaponKey,
      activeMasteryLabel: nextMasteryLabel,
      lastTimeSec: nextLastTime,
    };
  }

  return state;
}

function normalizeSharePercentages(
  rawTotals: readonly number[],
  totalDamage: number,
): readonly number[] {
  if (!(totalDamage > 0)) {
    return [0, 0, 0, 0];
  }

  let channelSum = 0;
  for (const v of rawTotals) channelSum += v;
  if (!(channelSum > 0)) {
    return [100, 0, 0, 0];
  }

  const exact = rawTotals.map((d) => (d / channelSum) * 100);
  const floors = exact.map((v) => Math.floor(v));
  let remainder = 100 - (floors[0] + floors[1] + floors[2] + floors[3]);

  const order = [0, 1, 2, 3].sort((a, b) => {
    const diff = exact[b] - floors[b] - (exact[a] - floors[a]);
    if (Math.abs(diff) > 1e-12) return diff;
    return a - b;
  });

  const pcts = [...floors];
  for (let i = 0; i < remainder && i < order.length; i++) {
    pcts[order[i]] += 1;
  }
  return pcts;
}

/** Build the pure Combat Telemetry view-model with rolling 10s DPS and 4 normalized damage shares. */
export function combatTelemetryModel(
  state: CombatTelemetryState | null | undefined,
  nowSec?: number,
): CombatTelemetryModel {
  const s = state ?? createCombatTelemetryState();
  const refNow =
    nowSec !== undefined && Number.isFinite(nowSec) ? nowSec : (state?.lastTimeSec ?? 0);

  let rollingSum = 0;
  for (const e of s.events) {
    if (e.timeSec >= refNow - TELEMETRY_ROLLING_SEC && e.timeSec <= refNow + 0.001) {
      rollingSum += e.amount;
    }
  }
  const rollingDps = Math.round((rollingSum / TELEMETRY_ROLLING_SEC) * 10) / 10;

  const rawTotals = CHANNEL_SPECS.map((spec) => Math.max(0, s.channelTotals[spec.channel] ?? 0));
  const pcts = normalizeSharePercentages(rawTotals, s.totalDamage);

  const shares: DamageShareBarModel[] = CHANNEL_SPECS.map((spec, idx) => ({
    channel: spec.channel,
    label: textOr('ui.books:bp_ch.' + spec.channel, titleWords(spec.channel)),
    shortLabel: textOr('ui.books:bp_ch_s.' + spec.channel, capWord(spec.shortToken)),
    damage: rawTotals[idx],
    pct: pcts[idx],
    accent: spec.accent,
  }));

  const activeMastery =
    s.activeMasteryLabel ||
    (s.activeWeaponKey
      ? safeKeyName(s.activeWeaponKey)
      : textOr('ui.books:bp_no_mastery', titleWords('no_mastery')));

  const hasData = s.totalDamage > 0 || s.parries > 0 || s.staggerBreaks > 0;

  return {
    peakHit: s.peakHit,
    rollingDps,
    totalDamage: s.totalDamage,
    parries: s.parries,
    staggerBreaks: s.staggerBreaks,
    activeMastery,
    shares,
    hasData,
  };
}
