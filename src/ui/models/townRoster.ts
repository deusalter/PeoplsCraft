// Pure view-model for the Living Town Roster & Prosperity Inspector (all 8 Townsfolk).
// Zero DOM or Three.js dependencies. All display copy resolves through tx(...) with token fallbacks.
import type { RpgMirror } from '../../client/rpg';
import { type Slots, hasText, tx } from '../../core/text';
import { OPEN, TOLD } from '../../data/asks';
import { ITEMS, item } from '../../data/items';
import { NPCS, type NpcDef } from '../../data/npcs';
import { H_NOTCH, PRICE, S_NOTCH, hNotch } from '../../data/standing';
import { TOWN_RANKS, computeTownRank, countDefeatedBosses } from '../../sim/townProgression';

export type TownRosterGroup = 'all' | 'housed' | 'seeking';
export const TOWN_ROSTER_GROUPS: readonly TownRosterGroup[] = ['all', 'housed', 'seeking'] as const;

export type ComfortTier = 0 | 1 | 2 | 3;

export interface TownStockPreview {
  readonly itemKey: string;
  readonly name: string;
  readonly price: number;
  readonly currency: string;
  readonly unlocked: boolean;
  readonly gateTag: string | null;
}

export interface TownsfolkRosterEntry {
  readonly key: string;
  readonly name: string;
  readonly specialty: string;
  readonly housed: boolean;
  readonly eligible: boolean;
  readonly statusKind: 'housed' | 'ready' | 'locked';
  readonly statusLabel: string;
  readonly comfortTier: ComfortTier;
  readonly comfortLabel: string;
  readonly bedTierLabel: string;
  readonly standingPeople: 'h' | 's';
  readonly standingNotch: number;
  readonly standingMax: number;
  readonly standingText: string;
  readonly perkLine: string;
  readonly arrivalHint: string;
  readonly stockUnlocked: number;
  readonly stockTotal: number;
  readonly stockPreview: readonly TownStockPreview[];
  readonly activeAskCount: number;
}

export interface TownNextRankInfo {
  readonly rank: 2 | 3 | 4 | 5;
  readonly name: string;
  readonly minScore: number;
  readonly minHoused: number;
  readonly minBosses: number;
  readonly requirementText: string;
}

export interface TownRosterInput {
  readonly flags: ReadonlySet<string>;
  readonly rpg?: {
    readonly town?: RpgMirror['town'] | null;
    readonly asks?: RpgMirror['asks'];
    readonly standing?: RpgMirror['standing'];
  } | null;
  readonly coins?: number;
  readonly housedKeys?: ReadonlySet<string> | null;
  readonly activeGroup?: TownRosterGroup;
}

export interface TownRosterModel {
  readonly activeGroup: TownRosterGroup;
  readonly rank: 1 | 2 | 3 | 4 | 5;
  readonly rankName: string;
  readonly score: number;
  readonly prosperityFrac: number;
  readonly housedCount: number;
  readonly totalFolk: number;
  readonly bossesDefeated: number;
  readonly actsCleared: number;
  readonly freeCharges: number;
  readonly auraActive: boolean;
  readonly auraSummary: string;
  readonly activeBounties: number;
  readonly readyBounties: number;
  readonly nextRank: TownNextRankInfo | null;
  readonly counts: { readonly all: number; readonly housed: number; readonly seeking: number };
  readonly all: readonly TownsfolkRosterEntry[];
  readonly entries: readonly TownsfolkRosterEntry[];
}

function textOr(key: string, fallback: string, slots?: Slots): string {
  return hasText(key) ? tx(key, slots) : fallback;
}

function nonNegInt(raw: number | undefined, fallback = 0): number {
  if (raw === undefined || !Number.isFinite(raw)) return fallback;
  return Math.max(0, Math.floor(raw));
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

function clampRank(raw: number): 1 | 2 | 3 | 4 | 5 {
  const n = Number.isFinite(raw) ? Math.floor(raw) : 1;
  if (n <= 1) return 1;
  if (n === 2) return 2;
  if (n === 3) return 3;
  if (n === 4) return 4;
  return 5;
}

function sNotch(flags: ReadonlySet<string>): number {
  let n = 0;
  for (let i = 1; i <= S_NOTCH.length; i++) if (flags.has('notch:s.' + i)) n = i;
  return n;
}

function countActFlags(flags: ReadonlySet<string>): number {
  let cleared = 0;
  if (flags.has('boss:1') && flags.has('boss:2')) cleared = 1;
  if (cleared === 1 && flags.has('boss:3') && flags.has('boss:4')) cleared = 2;
  if (cleared === 2 && flags.has('boss:5') && flags.has('boss:6')) cleared = 3;
  if (
    cleared === 3 &&
    flags.has('boss:7') &&
    flags.has('boss:8') &&
    flags.has('domain:moonsword') &&
    flags.has('domain:tempest') &&
    flags.has('domain:solar')
  ) {
    cleared = 4;
  }
  return cleared;
}

function evalGatePart(
  part: string,
  flags: ReadonlySet<string>,
  rank: number,
  houseNotch: number,
  sandNotch: number,
): boolean {
  if (part.startsWith('town:rank.')) {
    const req = Number(part.slice('town:rank.'.length));
    return (Number.isFinite(req) && rank >= req) || flags.has(part);
  }
  if (part.startsWith('notch:h.')) {
    const req = Number(part.slice('notch:h.'.length));
    return (Number.isFinite(req) && houseNotch >= req) || flags.has(part);
  }
  if (part.startsWith('notch:s.')) {
    const req = Number(part.slice('notch:s.'.length));
    return (Number.isFinite(req) && sandNotch >= req) || flags.has(part);
  }
  return flags.has(part);
}

function evalGate(
  gateFlag: string | undefined,
  flags: ReadonlySet<string>,
  rank: number,
  houseNotch: number,
  sandNotch: number,
): boolean {
  if (!gateFlag) return true;
  const parts = gateFlag.split('+');
  for (const part of parts) {
    if (part && !evalGatePart(part, flags, rank, houseNotch, sandNotch)) return false;
  }
  return true;
}

function formatGatePart(part: string): string {
  if (part.startsWith('town:rank.')) return 'R' + part.slice('town:rank.'.length);
  if (part.startsWith('notch:h.')) return 'H' + part.slice('notch:h.'.length);
  if (part.startsWith('notch:s.')) return 'S' + part.slice('notch:s.'.length);
  if (part.startsWith('boss:')) return 'B' + part.slice('boss:'.length);
  if (part.startsWith('dim:')) return 'D' + part.slice('dim:'.length);
  return part;
}

function formatGateTag(gateFlag: string | undefined): string | null {
  if (!gateFlag) return null;
  const parts = gateFlag.split('+').filter((p) => p.length > 0);
  if (!parts.length) return null;
  return parts.map(formatGatePart).join('+');
}

function gatePriority(gateFlag: string | undefined): number {
  if (!gateFlag) return 0;
  if (gateFlag.includes('town:rank.')) return 2;
  return 1;
}

interface EvaluatedGood {
  readonly preview: TownStockPreview;
  readonly gateScore: number;
  readonly rarity: number;
  readonly order: number;
}

function evaluateNpcStock(
  npc: NpcDef,
  flags: ReadonlySet<string>,
  rank: number,
  houseNotch: number,
  sandNotch: number,
): { stockUnlocked: number; stockTotal: number; stockPreview: readonly TownStockPreview[] } {
  const byItem = new Map<string, EvaluatedGood>();
  npc.goods.forEach((g, idx) => {
    const [itemKey, price, rawCurrency, gateFlag] = g;
    const currency = rawCurrency ?? 'coins';
    const unlocked = evalGate(gateFlag, flags, rank, houseNotch, sandNotch);
    const def = ITEMS.has(itemKey) ? item(itemKey) : null;
    const candidate: EvaluatedGood = {
      preview: {
        itemKey,
        name: def ? def.name : itemKey,
        price,
        currency,
        unlocked,
        gateTag: formatGateTag(gateFlag),
      },
      gateScore: gatePriority(gateFlag),
      rarity: def ? def.rarity : 0,
      order: idx,
    };
    const prev = byItem.get(itemKey);
    if (!prev) {
      byItem.set(itemKey, candidate);
      return;
    }
    const preferNew =
      (candidate.preview.unlocked && !prev.preview.unlocked) ||
      (candidate.preview.unlocked === prev.preview.unlocked && candidate.preview.price < prev.preview.price);
    if (preferNew) {
      byItem.set(itemKey, candidate);
    }
  });

  const unique = [...byItem.values()];
  let stockUnlocked = 0;
  for (const g of unique) if (g.preview.unlocked) stockUnlocked++;

  unique.sort((a, b) => {
    if (a.preview.unlocked !== b.preview.unlocked) return a.preview.unlocked ? -1 : 1;
    if (a.gateScore !== b.gateScore) return b.gateScore - a.gateScore;
    if (a.rarity !== b.rarity) return b.rarity - a.rarity;
    if (a.preview.price !== b.preview.price) return b.preview.price - a.preview.price;
    return a.order - b.order;
  });

  return {
    stockUnlocked,
    stockTotal: unique.length,
    stockPreview: unique.slice(0, 4).map((g) => g.preview),
  };
}

function isNpcEligible(
  npc: NpcDef,
  housed: boolean,
  flags: ReadonlySet<string>,
  coins: number,
  housedCount: number,
): boolean {
  if (housed) return true;
  if (npc.need.flag && !flags.has(npc.need.flag)) return false;
  if (npc.need.coins !== undefined && coins < npc.need.coins) return false;
  if (npc.need.npcs !== undefined && housedCount < npc.need.npcs) return false;
  return true;
}

/** Build the pure Living Town Roster & Prosperity Inspector model. */
export function townRosterModel(input: TownRosterInput): TownRosterModel {
  const flags = input.flags;
  const rpg = input.rpg ?? null;
  const town = rpg?.town ?? null;
  const coins = nonNegInt(input.coins, 0);
  const activeGroup: TownRosterGroup =
    input.activeGroup && TOWN_ROSTER_GROUPS.includes(input.activeGroup) ? input.activeGroup : 'all';

  const hasExplicitHoused =
    (input.housedKeys != null && input.housedKeys.size > 0) ||
    NPCS.some((n) => flags.has('npc:' + n.key) || flags.has('housed:' + n.key));
  const fallbackTownHoused = Math.min(NPCS.length, nonNegInt(town?.housed, 0));

  const housedFlags: boolean[] = NPCS.map((npc, idx) => {
    const explicit =
      Boolean(input.housedKeys?.has(npc.key)) ||
      flags.has('npc:' + npc.key) ||
      flags.has('housed:' + npc.key);
    return explicit || (!hasExplicitHoused && idx < fallbackTownHoused);
  });

  let explicitHousedCount = 0;
  for (const h of housedFlags) if (h) explicitHousedCount++;

  const housedCount = Math.min(
    NPCS.length,
    town ? Math.max(nonNegInt(town.housed, 0), explicitHousedCount) : explicitHousedCount,
  );

  const flagBosses = countDefeatedBosses(flags);
  const flagActs = countActFlags(flags);
  const computed = computeTownRank(housedCount, flagBosses, flagActs);

  const rank: 1 | 2 | 3 | 4 | 5 = town ? clampRank(town.rank) : computed.rank;
  const curDef = TOWN_RANKS[rank - 1];
  const score = town ? nonNegInt(town.score, computed.score) : computed.score;
  const bossesDefeated = town ? nonNegInt(town.bosses, flagBosses) : flagBosses;
  const actsCleared = town ? Math.min(4, nonNegInt(town.acts, flagActs)) : flagActs;
  const freeCharges = town ? nonNegInt(town.freeCharges, curDef.freeCharges) : curDef.freeCharges;
  const auraActive = town ? town.aura > 0 : false;

  const rankName = textOr('ui.books:town_rank.' + rank, curDef.key);
  const auraSummary = auraActive
    ? textOr('ui.books:twn_aura_on', `R${rank} (${freeCharges})`, {
        r: String(rank),
        c: String(freeCharges),
      })
    : textOr('ui.books:twn_aura_off', 'twn_aura_off');

  let activeBounties = 0;
  let readyBounties = 0;
  for (const b of town?.bounties ?? []) {
    if (b[1] === 1) activeBounties++;
    else if (b[1] === 2) readyBounties++;
  }

  const nextDef = TOWN_RANKS.find((r) => r.rank === rank + 1);
  const nextRank: TownNextRankInfo | null = nextDef
    ? (() => {
        const nextName = textOr('ui.books:town_rank.' + nextDef.rank, nextDef.key);
        return {
          rank: nextDef.rank as 2 | 3 | 4 | 5,
          name: nextName,
          minScore: nextDef.minScore,
          minHoused: nextDef.minHoused,
          minBosses: nextDef.minBosses,
          requirementText: textOr(
            'ui.books:twn_next',
            `${nextName} ${nextDef.minHoused}/${nextDef.minBosses}`,
            {
              name: nextName,
              h: String(nextDef.minHoused),
              b: String(nextDef.minBosses),
            },
          ),
        };
      })()
    : null;

  const prosperityFrac = !nextDef
    ? 1
    : clamp01((score - curDef.minScore) / Math.max(1, nextDef.minScore - curDef.minScore));

  const houseNotch = hNotch(flags);
  const sandNotch = sNotch(flags);

  const askCountByKey = new Map<string, number>();
  for (const w of rpg?.asks ?? []) {
    if (w[2] !== OPEN && w[2] !== TOLD) continue;
    const asker = NPCS[w[0]];
    if (!asker) continue;
    askCountByKey.set(asker.key, (askCountByKey.get(asker.key) ?? 0) + 1);
  }

  const all: TownsfolkRosterEntry[] = NPCS.map((npc, idx) => {
    const housed = housedFlags[idx];
    const eligible = isNpcEligible(npc, housed, flags, coins, housedCount);
    const statusKind: 'housed' | 'ready' | 'locked' = housed ? 'housed' : eligible ? 'ready' : 'locked';
    const statusLabel = textOr('ui.books:twn_st.' + statusKind, statusKind);

    const standingPeople: 'h' | 's' = npc.key === 'deserter' ? 's' : 'h';
    const standingNotch = standingPeople === 's' ? sandNotch : houseNotch;
    const standingMax = standingPeople === 's' ? S_NOTCH.length : H_NOTCH.length;
    const standingText = `N${standingNotch}/${standingMax}`;

    let comfortTier: ComfortTier = 0;
    if (housed) {
      if (rank >= 4 || standingNotch >= 3) comfortTier = 3;
      else if (rank >= 2 || standingNotch >= 1) comfortTier = 2;
      else comfortTier = 1;
    }
    const comfortLabel = textOr('ui.books:twn_cmf.' + comfortTier, 'twn_cmf.' + comfortTier);
    const bedTierLabel = textOr('ui.books:twn_bed.' + comfortTier, 'twn_bed.' + comfortTier);

    let perkLine: string;
    if (standingPeople === 'h') {
      if (standingNotch === 0) {
        perkLine = textOr('ui.books:twn_perk_h0', 'twn_perk_h0');
      } else {
        const pi = Math.max(0, Math.min(PRICE.buy.length - 1, standingNotch));
        const buyPct = Math.round((1 - PRICE.buy[pi]) * 100);
        const sellPct = Math.round((PRICE.sell[pi] - 1) * 100);
        perkLine = textOr('ui.books:twn_perk_h', `${buyPct}/${sellPct}`, {
          buy: String(buyPct),
          sell: String(sellPct),
        });
      }
    } else {
      perkLine = textOr('ui.books:twn_perk_s', `N${standingNotch}`, { n: String(standingNotch) });
    }

    const arrivalHint = housed
      ? hasText('folk.meet:' + npc.key)
        ? tx('folk.meet:' + npc.key)
        : (npc.lines[0] ?? npc.why)
      : npc.why;

    const { stockUnlocked, stockTotal, stockPreview } = evaluateNpcStock(
      npc,
      flags,
      rank,
      houseNotch,
      sandNotch,
    );

    return {
      key: npc.key,
      name: npc.name,
      specialty: textOr('ui.books:twn_spec.' + npc.key, npc.key),
      housed,
      eligible,
      statusKind,
      statusLabel,
      comfortTier,
      comfortLabel,
      bedTierLabel,
      standingPeople,
      standingNotch,
      standingMax,
      standingText,
      perkLine,
      arrivalHint,
      stockUnlocked,
      stockTotal,
      stockPreview,
      activeAskCount: askCountByKey.get(npc.key) ?? 0,
    };
  });

  const entries =
    activeGroup === 'all'
      ? all
      : activeGroup === 'housed'
        ? all.filter((e) => e.housed)
        : all.filter((e) => !e.housed);

  return {
    activeGroup,
    rank,
    rankName,
    score,
    prosperityFrac,
    housedCount,
    totalFolk: NPCS.length,
    bossesDefeated,
    actsCleared,
    freeCharges,
    auraActive,
    auraSummary,
    activeBounties,
    readyBounties,
    nextRank,
    counts: {
      all: all.length,
      housed: explicitHousedCount,
      seeking: all.length - explicitHousedCount,
    },
    all,
    entries,
  };
}
