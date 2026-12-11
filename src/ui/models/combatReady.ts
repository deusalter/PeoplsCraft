// Pure view-model for the HUD 4-pip Combat Readiness Strip (Parry, Flask, Mount, Echo).
// Zero DOM or Three.js dependencies. Uses strictly named 49-colour kit palette tones and tx(...) lookups.
import { hasText, tx } from '../../core/text';
import { bestEchoIn, echoOf } from '../../data/echoes';
import { ITEMS, item } from '../../data/items';
import { bestMountIn } from '../../data/mounts';
import { HOTBAR, type Inventory, type Slot } from '../../sim/inventory';
import type { Colour } from '../kit/palette';

export type CombatToolKey = 'parry' | 'flask' | 'mount' | 'echo';

export const COMBAT_TOOL_KEYS: readonly CombatToolKey[] = [
  'parry',
  'flask',
  'mount',
  'echo',
] as const;

export type CombatToolState = 'ready' | 'active' | 'cooling' | 'empty' | 'none';

export interface CombatToolPipModel {
  readonly key: CombatToolKey;
  readonly tag: string;
  readonly keyHint: string;
  readonly state: CombatToolState;
  readonly frac: number;
  readonly badge: string;
  readonly accent: Colour;
  readonly label: string;
}

export interface CombatReadyInput {
  readonly parryT?: number;
  readonly parryCd?: number;
  readonly parryMaxCd?: number;
  readonly flaskCharges?: number;
  readonly flaskCd?: number;
  readonly flaskMaxCd?: number;
  readonly mountKey?: string | null;
  readonly mounted?: boolean;
  readonly echoKey?: string | null;
  readonly echoCd?: number;
  readonly echoInterval?: number;
  readonly echoActive?: boolean;
  readonly inv?: Inventory | null;
}

export interface CombatReadyModel {
  readonly pips: readonly CombatToolPipModel[];
  readonly anyEquipped: boolean;
  readonly readyCount: number;
}

type InvWithTrinkets = Inventory & { readonly trinkets?: readonly Slot[] };

function clamp01(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(1, val));
}

function titleWord(token: string): string {
  return token.length > 0 ? token[0].toUpperCase() + token.slice(1) : token;
}

function textOr(key: string, fallback: string): string {
  return hasText(key) ? tx(key) : fallback;
}

function trinketSlotsOf(inv: Inventory | null | undefined): readonly Slot[] {
  if (!inv) return [];
  const maybe = inv as InvWithTrinkets;
  const hasAcc = Array.isArray(inv.acc) && inv.acc.length > 0;
  const hasTrinkets = Array.isArray(maybe.trinkets) && maybe.trinkets.length > 0;
  if (hasAcc && hasTrinkets) return [...inv.acc, ...maybe.trinkets!];
  if (hasTrinkets) return maybe.trinkets!;
  return hasAcc ? inv.acc : [];
}

/** Count all combat flask, potion, salve, and non-food healing item charges across `inv.slots`. */
export function countCombatFlasks(inv: Inventory | null | undefined): number {
  if (!inv?.slots) return 0;
  let total = 0;
  for (const s of inv.slots) {
    if (!s || !(s.n > 0)) continue;
    const k = s.k;
    if (k.startsWith('flask_') || k.startsWith('pot_') || k.startsWith('salve')) {
      total += s.n;
      continue;
    }
    const def = ITEMS.has(k) ? item(k) : undefined;
    if (def && def.heal && !def.food) {
      total += s.n;
    }
  }
  return total;
}

/** Build the pure 4-pip Combat Readiness Strip model in fixed order: parry, flask, mount, echo. */
export function combatReadyModel(input: CombatReadyInput | null | undefined): CombatReadyModel {
  const inv = input?.inv ?? null;

  // 1. Parry pip
  const parryTag = textOr('ui.core:cr_t.parry', 'pry'.toUpperCase());
  const parryLabel = textOr('ui.core:cr_n.parry', titleWord('parry'));
  const parryT = input?.parryT !== undefined && Number.isFinite(input.parryT) ? input.parryT : 0;
  const parryCd = input?.parryCd !== undefined && Number.isFinite(input.parryCd) ? input.parryCd : 0;
  const parryMaxCd =
    input?.parryMaxCd !== undefined && Number.isFinite(input.parryMaxCd) && input.parryMaxCd > 0
      ? input.parryMaxCd
      : 1.2;

  let parryPip: CombatToolPipModel;
  if (parryT > 0) {
    parryPip = {
      key: 'parry',
      tag: parryTag,
      keyHint: 'G',
      state: 'active',
      frac: clamp01(parryT / 0.35),
      badge: textOr('ui.core:cr_s.act', 'act'.toUpperCase()),
      accent: 'ember.hi',
      label: parryLabel,
    };
  } else if (parryCd > 0) {
    parryPip = {
      key: 'parry',
      tag: parryTag,
      keyHint: 'G',
      state: 'cooling',
      frac: clamp01(1 - parryCd / parryMaxCd),
      badge: `${Math.max(1, Math.ceil(parryCd))}s`,
      accent: 'root.4',
      label: parryLabel,
    };
  } else {
    parryPip = {
      key: 'parry',
      tag: parryTag,
      keyHint: 'G',
      state: 'ready',
      frac: 1,
      badge: 'G',
      accent: 'cyan.lt',
      label: parryLabel,
    };
  }

  // 2. Flask pip
  const flaskTag = textOr('ui.core:cr_t.flask', 'flk'.toUpperCase());
  const flaskLabel = textOr('ui.core:cr_n.flask', titleWord('flask'));
  const charges =
    input?.flaskCharges !== undefined && Number.isFinite(input.flaskCharges)
      ? Math.max(0, Math.floor(input.flaskCharges))
      : countCombatFlasks(inv);
  const flaskCd = input?.flaskCd !== undefined && Number.isFinite(input.flaskCd) ? input.flaskCd : 0;
  const flaskMaxCd =
    input?.flaskMaxCd !== undefined && Number.isFinite(input.flaskMaxCd) && input.flaskMaxCd > 0
      ? input.flaskMaxCd
      : 9;

  let flaskPip: CombatToolPipModel;
  if (charges <= 0) {
    flaskPip = {
      key: 'flask',
      tag: flaskTag,
      keyHint: 'Q',
      state: 'empty',
      frac: 0,
      badge: '0',
      accent: 'root.3',
      label: flaskLabel,
    };
  } else if (flaskCd > 0) {
    flaskPip = {
      key: 'flask',
      tag: flaskTag,
      keyHint: 'Q',
      state: 'cooling',
      frac: clamp01(1 - flaskCd / flaskMaxCd),
      badge: `${Math.max(1, Math.ceil(flaskCd))}s`,
      accent: 'blood.lt',
      label: flaskLabel,
    };
  } else {
    flaskPip = {
      key: 'flask',
      tag: flaskTag,
      keyHint: 'Q',
      state: 'ready',
      frac: 1,
      badge: charges > 99 ? '99+' : String(charges),
      accent: 'growth.lt',
      label: flaskLabel,
    };
  }

  // 3. Mount pip
  const mountTag = textOr('ui.core:cr_t.mount', 'mnt'.toUpperCase());
  const mountLabel = textOr('ui.core:cr_n.mount', titleWord('mount'));
  let mountKey: string | null = input?.mountKey ? input.mountKey : null;
  if (!mountKey && inv) {
    const allInvKeys: string[] = [];
    for (const s of trinketSlotsOf(inv)) if (s) allInvKeys.push(s.k);
    for (const s of inv.slots ?? []) if (s) allInvKeys.push(s.k);
    mountKey = bestMountIn(allInvKeys)?.key ?? null;
  }

  let mountPip: CombatToolPipModel;
  if (input?.mounted) {
    mountPip = {
      key: 'mount',
      tag: mountTag,
      keyHint: 'M',
      state: 'active',
      frac: 1,
      badge: textOr('ui.core:cr_s.on', 'on'.toUpperCase()),
      accent: 'ember.lt',
      label: mountLabel,
    };
  } else if (mountKey) {
    mountPip = {
      key: 'mount',
      tag: mountTag,
      keyHint: 'M',
      state: 'ready',
      frac: 1,
      badge: 'M',
      accent: 'arm.lt',
      label: mountLabel,
    };
  } else {
    mountPip = {
      key: 'mount',
      tag: mountTag,
      keyHint: 'M',
      state: 'none',
      frac: 0,
      badge: '-',
      accent: 'root.3',
      label: mountLabel,
    };
  }

  // 4. Echo pip
  const echoTag = textOr('ui.core:cr_t.echo', 'ech'.toUpperCase());
  const echoLabel = textOr('ui.core:cr_n.echo', titleWord('echo'));
  let echoDef = echoOf(input?.echoKey);
  if (!echoDef && inv) {
    const trinketAndHotbarKeys: string[] = [];
    for (const s of trinketSlotsOf(inv)) if (s) trinketAndHotbarKeys.push(s.k);
    const hotbar = (inv.slots ?? []).slice(0, HOTBAR);
    for (const s of hotbar) if (s) trinketAndHotbarKeys.push(s.k);
    echoDef = bestEchoIn(trinketAndHotbarKeys);
  }
  const echoCd = input?.echoCd !== undefined && Number.isFinite(input.echoCd) ? input.echoCd : 0;

  let echoPip: CombatToolPipModel;
  if (!echoDef) {
    echoPip = {
      key: 'echo',
      tag: echoTag,
      keyHint: '',
      state: 'none',
      frac: 0,
      badge: '-',
      accent: 'root.3',
      label: echoLabel,
    };
  } else if (input?.echoActive) {
    echoPip = {
      key: 'echo',
      tag: echoTag,
      keyHint: '',
      state: 'active',
      frac: 1,
      badge: textOr('ui.core:cr_s.hit', 'hit'.toUpperCase()),
      accent: 'violet.lt',
      label: echoLabel,
    };
  } else if (echoCd > 0) {
    const interval =
      input?.echoInterval !== undefined &&
      Number.isFinite(input.echoInterval) &&
      input.echoInterval > 0
        ? input.echoInterval
        : echoDef.interval || 4;
    echoPip = {
      key: 'echo',
      tag: echoTag,
      keyHint: '',
      state: 'cooling',
      frac: clamp01(1 - echoCd / interval),
      badge: `${Math.max(1, Math.ceil(echoCd))}s`,
      accent: 'violet.dk',
      label: echoLabel,
    };
  } else {
    echoPip = {
      key: 'echo',
      tag: echoTag,
      keyHint: '',
      state: 'ready',
      frac: 1,
      badge: `T${echoDef.tier}`,
      accent: 'violet.lt',
      label: echoLabel,
    };
  }

  const pips: readonly CombatToolPipModel[] = [parryPip, flaskPip, mountPip, echoPip];
  const anyEquipped = pips.some((p) => p.state !== 'none' && p.state !== 'empty');
  const readyCount = pips.filter((p) => p.state === 'ready' || p.state === 'active').length;

  return {
    pips,
    anyEquipped,
    readyCount,
  };
}
