// Pure view-models and reactive module store for the Weapon Infusion Atelier (4 elemental blade
// infusions with catalyst readiness and active binding) and the Echo Resonance & Combo Guide
// (4 Echo Summons with unlock tracking, attunement, and deterministic 4x4 elemental combo matrix).
// Zero DOM or Three.js dependencies. All display copy resolves via tx(...) with token fallbacks.
import { type Slots, hasText, tx } from '../../core/text';
import type { Colour } from '../kit/palette';

export const INFUSION_IDS = [
  'ember_edge',
  'frost_rime',
  'storm_arc',
  'void_eclipse',
] as const;
export type InfusionId = (typeof INFUSION_IDS)[number];

export const ECHO_SUMMON_IDS = [
  'solar_flare_echo',
  'frost_valkyrie_echo',
  'tempest_drake_echo',
  'nightlord_reaper_echo',
] as const;
export type EchoSummonId = (typeof ECHO_SUMMON_IDS)[number];

export const COMBO_REACTION_IDS = [
  'thermal_shatter',
  'eclipse_overload',
  'solar_tempest',
  'abyssal_melt',
  'glacial_arc',
  'void_freeze',
  'solar_flare',
  'permafrost',
  'thunder_chain',
  'eclipse_rend',
] as const;
export type ComboReactionId = (typeof COMBO_REACTION_IDS)[number];

export interface ElementalComboModel {
  readonly id: ComboReactionId;
  readonly name: string;
  readonly headerText: string;
  readonly effectText: string;
  readonly pairTag: string;
  readonly accent: Colour;
}

export interface WeaponInfusionEntryModel {
  readonly id: InfusionId;
  readonly name: string;
  readonly procSummary: string;
  readonly bossMatchup: string;
  readonly catalystKey: string;
  readonly catalystHave: number;
  readonly catalystNeed: number;
  readonly catalystCountText: string;
  readonly elementTag: string;
  readonly ready: boolean;
  readonly statusLabel: string;
  readonly bound: boolean;
  readonly bindLabel: string;
  readonly accent: Colour;
}

export interface WeaponInfusionInput {
  readonly inv?: { readonly count: (key: string) => number } | null;
  readonly flags?: ReadonlySet<string> | null;
  readonly activeInfusionId?: InfusionId;
  readonly onBindInfusion?: (id: InfusionId) => void;
}

export interface WeaponInfusionModel {
  readonly infusions: readonly WeaponInfusionEntryModel[];
  readonly readyCount: number;
  readonly totalCount: number;
  readonly tallyText: string;
  readonly activeInfusionId: InfusionId;
  readonly onBindInfusion: (id: InfusionId) => void;
}

export interface EchoSummonEntryModel {
  readonly id: EchoSummonId;
  readonly name: string;
  readonly signatureSkill: string;
  readonly cooldownSec: number;
  readonly cooldownText: string;
  readonly poiseBreak: number;
  readonly poiseText: string;
  readonly elementTag: string;
  readonly unlocked: boolean;
  readonly attuned: boolean;
  readonly attuneLabel: string;
  readonly accent: Colour;
}

export interface EchoResonanceInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly inv?: { readonly count: (key: string) => number } | null;
  readonly activeInfusionId?: InfusionId;
  readonly selectedEchoId?: EchoSummonId;
  readonly unlockedEchoIds?: readonly string[] | ReadonlySet<string> | null;
  readonly onAttuneEcho?: (id: EchoSummonId) => void;
}

export interface EchoResonanceModel {
  readonly echoes: readonly EchoSummonEntryModel[];
  readonly unlockedCount: number;
  readonly totalCount: number;
  readonly tallyText: string;
  readonly activeInfusionId: InfusionId;
  readonly selectedEchoId: EchoSummonId;
  readonly combo: ElementalComboModel;
  readonly onAttuneEcho: (id: EchoSummonId) => void;
}

export interface InfusionEchoStoreState {
  readonly activeInfusionId: InfusionId;
  readonly selectedEchoId: EchoSummonId;
}

type ElementToken = 'ember' | 'frost' | 'storm' | 'void';

interface InfusionSpec {
  readonly id: InfusionId;
  readonly accent: Colour;
  readonly catalystKey: string;
  readonly catalystNeed: number;
  readonly elementToken: ElementToken;
  readonly procToken: string;
  readonly matchupToken: string;
}

interface EchoSummonSpec {
  readonly id: EchoSummonId;
  readonly accent: Colour;
  readonly cooldownSec: number;
  readonly poiseBreak: number;
  readonly elementToken: ElementToken;
  readonly skillToken: string;
  readonly defaultUnlocked?: boolean;
  readonly unlockFlags: readonly string[];
  readonly unlockInvKeys: readonly string[];
}

interface ComboEntry {
  readonly id: ComboReactionId;
  readonly accent: Colour;
}

const INFUSION_SPECS: readonly InfusionSpec[] = [
  {
    id: 'ember_edge',
    accent: 'ember.dk',
    catalystKey: 'ember_dust',
    catalystNeed: 2,
    elementToken: 'ember',
    procToken: 'burn_proc',
    matchupToken: 'frost_foes',
  },
  {
    id: 'frost_rime',
    accent: 'cyan.dk',
    catalystKey: 'mana_crystal',
    catalystNeed: 2,
    elementToken: 'frost',
    procToken: 'chill_proc',
    matchupToken: 'ember_foes',
  },
  {
    id: 'storm_arc',
    accent: 'arm.dk',
    catalystKey: 'lumenite',
    catalystNeed: 2,
    elementToken: 'storm',
    procToken: 'shock_proc',
    matchupToken: 'void_foes',
  },
  {
    id: 'void_eclipse',
    accent: 'violet.dk',
    catalystKey: 'seam_essence',
    catalystNeed: 2,
    elementToken: 'void',
    procToken: 'rift_proc',
    matchupToken: 'storm_foes',
  },
] as const;

const ECHO_SUMMON_SPECS: readonly EchoSummonSpec[] = [
  {
    id: 'solar_flare_echo',
    accent: 'ember.dk',
    cooldownSec: 16,
    poiseBreak: 72,
    elementToken: 'ember',
    skillToken: 'solar_burst',
    defaultUnlocked: true,
    unlockFlags: ['echo:solar_flare_echo', 'boss:2', 'dim:1'],
    unlockInvKeys: ['wisp_lantern_echo', 'prism_seraph_echo'],
  },
  {
    id: 'frost_valkyrie_echo',
    accent: 'cyan.dk',
    cooldownSec: 18,
    poiseBreak: 84,
    elementToken: 'frost',
    skillToken: 'rime_lance',
    unlockFlags: ['echo:frost_valkyrie_echo', 'domain_boss:domain_frost', 'boss:4', 'dim:1'],
    unlockInvKeys: ['spore_sprite_echo'],
  },
  {
    id: 'tempest_drake_echo',
    accent: 'arm.dk',
    cooldownSec: 20,
    poiseBreak: 90,
    elementToken: 'storm',
    skillToken: 'gale_breath',
    unlockFlags: ['echo:tempest_drake_echo', 'domain_boss:domain_tempest', 'boss:5', 'dim:2'],
    unlockInvKeys: ['storm_owl_echo'],
  },
  {
    id: 'nightlord_reaper_echo',
    accent: 'rose.dk',
    cooldownSec: 24,
    poiseBreak: 110,
    elementToken: 'void',
    skillToken: 'eclipse_scythe',
    unlockFlags: ['echo:nightlord_reaper_echo', 'domain_boss:domain_void', 'boss:8'],
    unlockInvKeys: ['cleft_moon_echo'],
  },
] as const;

const INFUSION_ELEMENT: Readonly<Record<InfusionId, ElementToken>> = {
  ember_edge: 'ember',
  frost_rime: 'frost',
  storm_arc: 'storm',
  void_eclipse: 'void',
};

const ECHO_ELEMENT: Readonly<Record<EchoSummonId, ElementToken>> = {
  solar_flare_echo: 'ember',
  frost_valkyrie_echo: 'frost',
  tempest_drake_echo: 'storm',
  nightlord_reaper_echo: 'void',
};

const COMBO_MATRIX: Readonly<Record<InfusionId, Readonly<Record<EchoSummonId, ComboEntry>>>> = {
  ember_edge: {
    solar_flare_echo: { id: 'solar_flare', accent: 'ember.dk' },
    frost_valkyrie_echo: { id: 'thermal_shatter', accent: 'ember.dk' },
    tempest_drake_echo: { id: 'solar_tempest', accent: 'ember.dk' },
    nightlord_reaper_echo: { id: 'abyssal_melt', accent: 'rose.dk' },
  },
  frost_rime: {
    solar_flare_echo: { id: 'thermal_shatter', accent: 'ember.dk' },
    frost_valkyrie_echo: { id: 'permafrost', accent: 'cyan.dk' },
    tempest_drake_echo: { id: 'glacial_arc', accent: 'cyan.dk' },
    nightlord_reaper_echo: { id: 'void_freeze', accent: 'violet.dk' },
  },
  storm_arc: {
    solar_flare_echo: { id: 'solar_tempest', accent: 'ember.dk' },
    frost_valkyrie_echo: { id: 'glacial_arc', accent: 'cyan.dk' },
    tempest_drake_echo: { id: 'thunder_chain', accent: 'arm.dk' },
    nightlord_reaper_echo: { id: 'eclipse_overload', accent: 'violet.dk' },
  },
  void_eclipse: {
    solar_flare_echo: { id: 'abyssal_melt', accent: 'rose.dk' },
    frost_valkyrie_echo: { id: 'void_freeze', accent: 'violet.dk' },
    tempest_drake_echo: { id: 'eclipse_overload', accent: 'violet.dk' },
    nightlord_reaper_echo: { id: 'eclipse_rend', accent: 'rose.dk' },
  },
};

const EMPTY_FLAGS: ReadonlySet<string> = new Set();

function capWord(token: string): string {
  return token.length > 0 ? token[0].toUpperCase() + token.slice(1) : token;
}

function titleWords(token: string): string {
  return token.split('_').map(capWord).join(' ');
}

function elementTagOf(token: ElementToken): string {
  return token.toUpperCase();
}

function textOr(key: string, fallback: string, slots?: Slots): string {
  return hasText(key) ? tx(key, slots) : fallback;
}

function nonNegTrunc(raw: number): number {
  return Number.isFinite(raw) ? Math.max(0, Math.trunc(raw)) : 0;
}

function hasAnyFlag(flags: ReadonlySet<string>, list: readonly string[]): boolean {
  for (const f of list) {
    if (flags.has(f)) return true;
  }
  return false;
}

/** Normalize canonical and alias weapon infusion IDs into an `InfusionId` (or `null`). */
export function normalizeInfusionId(raw: string | null | undefined): InfusionId | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  switch (trimmed) {
    case 'ember_edge':
    case 'ember':
    case 'fire':
    case 'cinder':
      return 'ember_edge';
    case 'frost_rime':
    case 'frost':
    case 'ice':
    case 'rime':
      return 'frost_rime';
    case 'storm_arc':
    case 'storm':
    case 'lightning':
    case 'gale':
    case 'arc':
      return 'storm_arc';
    case 'void_eclipse':
    case 'void':
    case 'eclipse':
    case 'rift':
    case 'night':
      return 'void_eclipse';
    default:
      return null;
  }
}

/** Normalize canonical and alias Echo Summon IDs into an `EchoSummonId` (or `null`). */
export function normalizeEchoSummonId(raw: string | null | undefined): EchoSummonId | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  switch (trimmed) {
    case 'solar_flare_echo':
    case 'solar_flare':
    case 'solar':
    case 'seraph':
    case 'dawn':
    case 'dawn_seraph':
      return 'solar_flare_echo';
    case 'frost_valkyrie_echo':
    case 'frost_valkyrie':
    case 'frost':
    case 'valkyrie':
    case 'glacial':
      return 'frost_valkyrie_echo';
    case 'tempest_drake_echo':
    case 'tempest_drake':
    case 'tempest':
    case 'drake':
    case 'storm_drake':
      return 'tempest_drake_echo';
    case 'nightlord_reaper_echo':
    case 'nightlord_reaper':
    case 'nightlord':
    case 'reaper':
    case 'eclipse_reaper':
      return 'nightlord_reaper_echo';
    default:
      return null;
  }
}

function stripInfusionPrefix(raw: string): string {
  const trimmed = raw.trim().toLowerCase();
  return trimmed.startsWith('infusion:') ? trimmed.slice(9) : trimmed;
}

function stripEchoPrefix(raw: string): string {
  const trimmed = raw.trim().toLowerCase();
  return trimmed.startsWith('echo:') ? trimmed.slice(5) : trimmed;
}

function collectFlagInfusions(flags: ReadonlySet<string>): {
  readonly all: boolean;
  readonly ids: ReadonlySet<InfusionId>;
} {
  let all = false;
  const ids = new Set<InfusionId>();
  for (const f of flags) {
    if (!f.startsWith('infusion:')) continue;
    const rest = stripInfusionPrefix(f);
    if (rest === 'all') {
      all = true;
      continue;
    }
    const id = normalizeInfusionId(rest);
    if (id) ids.add(id);
  }
  return { all, ids };
}

function collectExplicitEchoes(
  rawIds: EchoResonanceInput['unlockedEchoIds'],
  flags: ReadonlySet<string>,
): { readonly all: boolean; readonly ids: ReadonlySet<EchoSummonId> } {
  let all = false;
  const ids = new Set<EchoSummonId>();
  if (rawIds) {
    for (const raw of rawIds) {
      const rest = stripEchoPrefix(raw);
      if (rest === 'all') {
        all = true;
        continue;
      }
      const id = normalizeEchoSummonId(rest);
      if (id) ids.add(id);
    }
  }
  for (const f of flags) {
    if (!f.startsWith('echo:')) continue;
    const rest = stripEchoPrefix(f);
    if (rest === 'all') {
      all = true;
      continue;
    }
    const id = normalizeEchoSummonId(rest);
    if (id) ids.add(id);
  }
  return { all, ids };
}

function isEchoUnlocked(
  spec: EchoSummonSpec,
  flags: ReadonlySet<string>,
  inv: EchoResonanceInput['inv'],
  explicit: { readonly all: boolean; readonly ids: ReadonlySet<EchoSummonId> },
): boolean {
  if (spec.defaultUnlocked) return true;
  if (explicit.all || explicit.ids.has(spec.id)) return true;
  if (hasAnyFlag(flags, spec.unlockFlags)) return true;
  if (inv) {
    if (nonNegTrunc(inv.count(spec.id)) > 0) return true;
    for (const key of spec.unlockInvKeys) {
      if (nonNegTrunc(inv.count(key)) > 0) return true;
    }
  }
  return false;
}

// ---- Pure Reactive Module Store ----

const DEFAULT_INFUSION_ID: InfusionId = 'ember_edge';
const DEFAULT_ECHO_ID: EchoSummonId = 'solar_flare_echo';

let storeActiveInfusionId: InfusionId = DEFAULT_INFUSION_ID;
let storeSelectedEchoId: EchoSummonId = DEFAULT_ECHO_ID;
let infusionEchoRev = 0;

/** Snapshot of the current module-level Weapon Infusion & Echo Resonance store state. */
export function getInfusionEchoState(): InfusionEchoStoreState {
  return {
    activeInfusionId: storeActiveInfusionId,
    selectedEchoId: storeSelectedEchoId,
  };
}

/** Bind an active weapon infusion in the module store. */
export function bindWeaponInfusion(id: InfusionId): void {
  const normalized = normalizeInfusionId(id);
  if (!normalized || storeActiveInfusionId === normalized) return;
  storeActiveInfusionId = normalized;
  infusionEchoRev++;
}

/** Attune a selected Echo Summon in the module store. */
export function attuneEchoSummon(id: EchoSummonId): void {
  const normalized = normalizeEchoSummonId(id);
  if (!normalized || storeSelectedEchoId === normalized) return;
  storeSelectedEchoId = normalized;
  infusionEchoRev++;
}

/** Reset the Weapon Infusion & Echo Resonance module store back to initial defaults. */
export function resetInfusionEchoState(): void {
  const changed =
    storeActiveInfusionId !== DEFAULT_INFUSION_ID ||
    storeSelectedEchoId !== DEFAULT_ECHO_ID;
  storeActiveInfusionId = DEFAULT_INFUSION_ID;
  storeSelectedEchoId = DEFAULT_ECHO_ID;
  if (changed) infusionEchoRev++;
}

/** Monotonic revision counter bumped whenever Infusion or Echo store state changes. */
export function getInfusionEchoRev(): number {
  return infusionEchoRev;
}

// ---- Deterministic 4x4 Elemental Combo Matrix ----

/** Compute the deterministic elemental combo reaction for an (infusion, echo) pair. */
export function computeElementalCombo(
  infusion: InfusionId,
  echo: EchoSummonId,
): ElementalComboModel {
  const normInfusion = normalizeInfusionId(infusion) ?? DEFAULT_INFUSION_ID;
  const normEcho = normalizeEchoSummonId(echo) ?? DEFAULT_ECHO_ID;
  const entry = COMBO_MATRIX[normInfusion][normEcho];
  const name = textOr('ui.books:gr_rx_n.' + entry.id, titleWords(entry.id));
  const headerText = textOr('ui.books:gr_combo_head', name, { name });
  const effectText = textOr('ui.books:gr_rx_e.' + entry.id, titleWords(entry.id));
  const pairTag = `${elementTagOf(INFUSION_ELEMENT[normInfusion])} + ${elementTagOf(ECHO_ELEMENT[normEcho])}`;
  return {
    id: entry.id,
    name,
    headerText,
    effectText,
    pairTag,
    accent: entry.accent,
  };
}

// ---- Pure View-Model Builders ----

/** Build the pure 4-infusion Weapon Infusion Atelier view-model. */
export function weaponInfusionModel(input: WeaponInfusionInput = {}): WeaponInfusionModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const flagInfusions = collectFlagInfusions(flags);

  const activeInfusionId: InfusionId =
    input.activeInfusionId !== undefined
      ? (normalizeInfusionId(input.activeInfusionId) ?? storeActiveInfusionId)
      : storeActiveInfusionId;

  const readyWord = textOr('ui.books:gr_ready', capWord('ready'));
  const needWord = textOr('ui.books:gr_need', capWord('need'));
  const boundWord = textOr('ui.books:gr_bound', capWord('bound'));
  const bindWord = textOr('ui.books:gr_bind', capWord('bind'));

  let readyCount = 0;
  const infusions: readonly WeaponInfusionEntryModel[] = INFUSION_SPECS.map((spec) => {
    const catalystHave = input.inv ? nonNegTrunc(input.inv.count(spec.catalystKey)) : 0;
    const flagUnlocked = flagInfusions.all || flagInfusions.ids.has(spec.id);
    const ready = flagUnlocked || catalystHave >= spec.catalystNeed;
    if (ready) readyCount++;
    const bound = spec.id === activeInfusionId;

    return {
      id: spec.id,
      name: textOr('ui.books:gr_in_n.' + spec.id, titleWords(spec.id)),
      procSummary: textOr('ui.books:gr_in_p.' + spec.id, titleWords(spec.procToken)),
      bossMatchup: textOr('ui.books:gr_in_m.' + spec.id, titleWords(spec.matchupToken)),
      catalystKey: spec.catalystKey,
      catalystHave,
      catalystNeed: spec.catalystNeed,
      catalystCountText: `${catalystHave}/${spec.catalystNeed}`,
      elementTag: elementTagOf(spec.elementToken),
      ready,
      statusLabel: ready ? readyWord : needWord,
      bound,
      bindLabel: bound ? boundWord : bindWord,
      accent: spec.accent,
    };
  });

  const totalCount = INFUSION_SPECS.length;
  const tallyText = textOr('ui.books:gr_bound_tally', `${readyCount}/${totalCount}`, {
    n: readyCount,
  });

  const onBindInfusion =
    input.onBindInfusion ??
    ((id: InfusionId) => {
      bindWeaponInfusion(id);
    });

  return {
    infusions,
    readyCount,
    totalCount,
    tallyText,
    activeInfusionId,
    onBindInfusion,
  };
}

/** Build the pure 4-echo Echo Resonance & Live Combo Guide view-model. */
export function echoResonanceModel(input: EchoResonanceInput = {}): EchoResonanceModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const explicitEchoes = collectExplicitEchoes(input.unlockedEchoIds, flags);

  const activeInfusionId: InfusionId =
    input.activeInfusionId !== undefined
      ? (normalizeInfusionId(input.activeInfusionId) ?? storeActiveInfusionId)
      : storeActiveInfusionId;

  const selectedEchoId: EchoSummonId =
    input.selectedEchoId !== undefined
      ? (normalizeEchoSummonId(input.selectedEchoId) ?? storeSelectedEchoId)
      : storeSelectedEchoId;

  const attunedWord = textOr('ui.books:gr_attuned', capWord('attuned'));
  const attuneWord = textOr('ui.books:gr_attune', capWord('attune'));
  const poiseWord = capWord('poise');

  let unlockedCount = 0;
  const echoes: readonly EchoSummonEntryModel[] = ECHO_SUMMON_SPECS.map((spec) => {
    const unlocked = isEchoUnlocked(spec, flags, input.inv, explicitEchoes);
    if (unlocked) unlockedCount++;
    const attuned = spec.id === selectedEchoId;

    return {
      id: spec.id,
      name: textOr('ui.books:gr_ec_n.' + spec.id, titleWords(spec.id)),
      signatureSkill: textOr('ui.books:gr_ec_s.' + spec.id, titleWords(spec.skillToken)),
      cooldownSec: spec.cooldownSec,
      cooldownText: textOr('ui.books:gr_cd', `${spec.cooldownSec}s`, { s: spec.cooldownSec }),
      poiseBreak: spec.poiseBreak,
      poiseText: textOr('ui.books:gr_poise', `${spec.poiseBreak} ${poiseWord}`, {
        n: spec.poiseBreak,
      }),
      elementTag: elementTagOf(spec.elementToken),
      unlocked,
      attuned,
      attuneLabel: attuned ? attunedWord : attuneWord,
      accent: spec.accent,
    };
  });

  const totalCount = ECHO_SUMMON_SPECS.length;
  const tallyText = textOr('ui.books:gr_echo_tally', `${unlockedCount}/${totalCount}`, {
    n: unlockedCount,
  });

  const combo = computeElementalCombo(activeInfusionId, selectedEchoId);

  const onAttuneEcho =
    input.onAttuneEcho ??
    ((id: EchoSummonId) => {
      attuneEchoSummon(id);
    });

  return {
    echoes,
    unlockedCount,
    totalCount,
    tallyText,
    activeInfusionId,
    selectedEchoId,
    combo,
    onAttuneEcho,
  };
}
