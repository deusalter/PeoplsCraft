// Living Town Progression, Hearth Aura, Daily Waystone Charges, and Repeatable Bounty Board.
// 100% deterministic & lint-sim clean (seeded sim.rnd only, sim.tick/clock only, zero client imports).
import { tx } from '../core/text';
import { AWAKENING_ACTS } from '../data/awakening';
import { BOUNTIES, type BountyDef, type BountyRegion, bountyOf } from '../data/bounties';
import { ITEMS, type Item, item } from '../data/items';
import type { BountyWire, TownWire } from '../net/protocol';
import { getAwakeningState } from './awakening';
import { type SimPlayer, active, gainXp } from './player';
import type { BountyEntry } from './rpgstate';
import type { Sim } from './sim';

export interface TownRankDef {
  readonly rank: 1 | 2 | 3 | 4 | 5;
  readonly key: 'outpost' | 'hamlet' | 'settlement' | 'stronghold' | 'citadel';
  readonly minScore: number;
  readonly minHoused: number;
  readonly minBosses: number;
  readonly regen: number;
  readonly stamina: number;
  readonly manaRegen: number;
  readonly craft: number;
  readonly freeCharges: number;
}

/** Horizontal/3D radius in blocks around any housed townsperson's home where Hearth Aura applies. */
export const TOWN_AURA_R = 44;
/** Maximum simultaneous bounty slots displayed on the Living Town Bounty Board. */
export const BOUNTY_BOARD_MAX = 6;
/** Maximum accepted/ready bounties held in-flight at once. */
export const BOUNTY_ACTIVE_MAX = 3;
const MAIL_CAP = 36;

export const TOWN_RANKS: readonly TownRankDef[] = [
  { rank: 1, key: 'outpost',    minScore: 0,  minHoused: 0, minBosses: 0, regen: 0.4, stamina: 0.10, manaRegen: 0.4, craft: 0.05, freeCharges: 0 },
  { rank: 2, key: 'hamlet',     minScore: 4,  minHoused: 2, minBosses: 1, regen: 0.8, stamina: 0.20, manaRegen: 0.8, craft: 0.12, freeCharges: 1 },
  { rank: 3, key: 'settlement', minScore: 9,  minHoused: 4, minBosses: 3, regen: 1.3, stamina: 0.30, manaRegen: 1.2, craft: 0.20, freeCharges: 2 },
  { rank: 4, key: 'stronghold', minScore: 15, minHoused: 6, minBosses: 5, regen: 1.9, stamina: 0.40, manaRegen: 1.6, craft: 0.30, freeCharges: 3 },
  { rank: 5, key: 'citadel',    minScore: 22, minHoused: 7, minBosses: 8, regen: 2.6, stamina: 0.50, manaRegen: 2.0, craft: 0.42, freeCharges: 5 },
] as const;

const LAST_SENT = new WeakMap<SimPlayer, string>();

function housedCount(sim: Sim): number {
  let n = 0;
  for (const h of sim.shared.homes) if (h.npc) n++;
  return n;
}

/** Count defeated story bosses (`boss:1..8`) plus conquered endgame domain bosses (`domain:*`). */
export function countDefeatedBosses(flags: ReadonlySet<string>): number {
  let n = 0;
  for (let i = 1; i <= 8; i++) if (flags.has('boss:' + i)) n++;
  for (const f of flags) if (f.startsWith('domain:')) n++;
  return n;
}

/** Count completed Awakening Acts (0..4) across all players in memory, with a world-flag fallback. */
export function countClearedActs(sim: Sim): number {
  const done = new Set<string>();
  for (const p of sim.players.values()) {
    for (const k of getAwakeningState(p).completed) done.add(k);
  }
  let cleared = 0;
  for (const act of AWAKENING_ACTS) {
    if (act.milestoneKeys.every((k) => done.has(k))) cleared++;
  }
  if (cleared === 0) {
    if (sim.flags.has('boss:1') && sim.flags.has('boss:2')) cleared = 1;
    if (cleared === 1 && sim.flags.has('boss:3') && sim.flags.has('boss:4')) cleared = 2;
    if (cleared === 2 && sim.flags.has('boss:5') && sim.flags.has('boss:6')) cleared = 3;
    if (
      cleared === 3 &&
      sim.flags.has('boss:7') &&
      sim.flags.has('boss:8') &&
      sim.flags.has('domain:moonsword') &&
      sim.flags.has('domain:tempest') &&
      sim.flags.has('domain:solar')
    ) {
      cleared = 4;
    }
  }
  return Math.min(4, Math.max(0, cleared));
}

/** Deterministically compute Living Town Rank (1..5) and prosperity score. */
export function computeTownRank(
  housed: number,
  bosses: number,
  acts: number,
): { rank: 1 | 2 | 3 | 4 | 5; def: TownRankDef; score: number } {
  const h = Math.max(0, Math.floor(housed));
  const b = Math.max(0, Math.floor(bosses));
  const a = Math.max(0, Math.min(4, Math.floor(acts)));
  const score = h * 2 + b + a * 2;
  let def = TOWN_RANKS[0];
  for (const r of TOWN_RANKS) {
    if (score >= r.minScore && h >= r.minHoused && b >= r.minBosses) def = r;
  }
  return { rank: def.rank, def, score };
}

function currentTownState(sim: Sim): {
  housed: number;
  bosses: number;
  acts: number;
  rank: 1 | 2 | 3 | 4 | 5;
  def: TownRankDef;
  score: number;
} {
  const housed = housedCount(sim);
  const bosses = countDefeatedBosses(sim.flags);
  const acts = countClearedActs(sim);
  const { rank, def, score } = computeTownRank(housed, bosses, acts);
  return { housed, bosses, acts, rank, def, score };
}

/** Return the primary Living Town Hub coordinate (first occupied resident home), or null if no townsfolk are housed. */
export function townHubOf(sim: Sim): [number, number, number] | null {
  for (const h of sim.shared.homes) {
    if (h.npc) return [h.x, h.y, h.z];
  }
  return null;
}

function syncChargeDay(sim: Sim): boolean {
  const day = Math.floor(sim.shared.clock);
  if (sim.shared.townChargeDay !== day) {
    sim.shared.townChargeDay = day;
    sim.shared.townFreeCharges = {};
    return true;
  }
  return false;
}

/** Daily free Waystone fast-travel charges remaining for `p` at the current Living Town Rank. */
export function freeChargesLeft(sim: Sim, p: SimPlayer): number {
  const day = Math.floor(sim.shared.clock);
  const { def } = currentTownState(sim);
  if (sim.shared.townChargeDay !== day || !sim.shared.townFreeCharges) return def.freeCharges;
  const stored = sim.shared.townFreeCharges[p.id];
  return stored === undefined ? def.freeCharges : Math.max(0, Math.min(def.freeCharges, stored));
}

/**
 * Consume one Waystone fast-travel charge for `p`: spends a daily free Town charge first
 * (resetting each dawn), falling back to consuming 1 `waystone_charge` from `p.inv`.
 */
export function consumeWaystoneCharge(sim: Sim, p: SimPlayer): boolean {
  syncChargeDay(sim);
  const left = freeChargesLeft(sim, p);
  if (left > 0) {
    const map = (sim.shared.townFreeCharges ??= {});
    map[p.id] = left - 1;
    sim.rpgRev++;
    sendTownSync(sim, p);
    return true;
  }
  if (p.inv.remove('waystone_charge', 1)) {
    p.invDirty = true;
    return true;
  }
  return false;
}

function regionUnlocked(sim: Sim, region: BountyRegion, rank: number): boolean {
  if (region === 'overworld' || region === 'sand') return true;
  if (region === 'hollow') return sim.flags.has('dim:1') || sim.flags.has('boss:3') || rank >= 3;
  if (region === 'islands') return sim.flags.has('dim:2') || sim.flags.has('boss:5') || rank >= 4;
  return true;
}

function eligibleBounties(sim: Sim, rank: number): BountyDef[] {
  return BOUNTIES.filter((b) => b.minRank <= rank && regionUnlocked(sim, b.region, rank));
}

/**
 * Populate or refresh up to 6 offered/active bounties matching Town Rank and unlocked regions.
 * Preserves accepted (`state === 1`) and ready (`state === 2`) bounties across day rollovers.
 */
export function ensureBountyBoard(sim: Sim, forceRefresh = false, avoidId?: string): boolean {
  const { rank } = currentTownState(sim);
  const day = Math.floor(sim.shared.clock);
  const pool = eligibleBounties(sim, rank);
  const prev = sim.shared.bounties ?? [];
  const rolledDay = sim.shared.bountyDay !== day;

  const prevOffered = new Set<string>();
  const kept: BountyEntry[] = [];
  let changed = !sim.shared.bounties;

  for (const e of prev) {
    if (!bountyOf(e.id)) { changed = true; continue; }
    if (e.state === 1 || e.state === 2) {
      kept.push(e);
      continue;
    }
    if (e.state === 3) { changed = true; continue; }
    if (rolledDay || forceRefresh) {
      prevOffered.add(e.id);
      changed = true;
      continue;
    }
    kept.push(e);
  }

  if (rolledDay) {
    sim.shared.bountyDay = day;
    changed = true;
  }

  const targetCount = Math.min(BOUNTY_BOARD_MAX, pool.length);
  const used = new Set(kept.map((e) => e.id));

  while (kept.length < targetCount) {
    const fresh = pool.filter((b) => !used.has(b.id) && !prevOffered.has(b.id) && b.id !== avoidId);
    const fallback = fresh.length ? fresh : pool.filter((b) => !used.has(b.id) && b.id !== avoidId);
    const candidates = fallback.length ? fallback : pool.filter((b) => !used.has(b.id));
    if (!candidates.length) break;
    const pick = candidates[Math.floor(sim.rnd() * candidates.length)];
    kept.push({ id: pick.id, state: 0, prog: 0, day });
    used.add(pick.id);
    changed = true;
  }

  if (changed) {
    sim.shared.bounties = kept;
    sim.rpgRev++;
  }
  return changed;
}

function insideTownAura(sim: Sim, p: SimPlayer): boolean {
  if (p.dim !== 0 || !active(p) || p.stats.dead) return false;
  const b = p.body;
  for (const h of sim.shared.homes) {
    if (!h.npc) continue;
    if (Math.hypot(b.x - h.x, b.y - h.y, b.z - h.z) <= TOWN_AURA_R) return true;
  }
  return false;
}

/**
 * Evaluate Town Rank, update `town:rank.2..5` flags, apply/clear Hearth Aura on Overworld players
 * near housed townsfolk, maintain the Bounty Board, and sync changed `town` state to clients.
 */
export function tickTownProgression(sim: Sim): void {
  const st = currentTownState(sim);
  const prevRank = sim.shared.townRank ?? 1;

  if (syncChargeDay(sim)) sim.rpgRev++;

  if (st.rank !== prevRank) {
    if (st.rank > prevRank) {
      const prevDef = TOWN_RANKS[Math.max(0, Math.min(TOWN_RANKS.length - 1, prevRank - 1))];
      const bonus = Math.max(0, st.def.freeCharges - prevDef.freeCharges);
      if (bonus > 0 && sim.shared.townFreeCharges) {
        for (const id in sim.shared.townFreeCharges) {
          sim.shared.townFreeCharges[id] = Math.min(st.def.freeCharges, sim.shared.townFreeCharges[id] + bonus);
        }
      }
      sim.sink.emit({ all: true }, ['t', tx('toast:town_rank_up', { rank: st.rank }), '#ffe27a']);
      sim.sink.emit({ all: true }, ['s', 'quest', 0.9, 1.08]);
    }
    sim.shared.townRank = st.rank;
    sim.rpgRev++;
  }

  for (let r = 2; r <= 5; r++) {
    const flag = 'town:rank.' + r;
    if (r <= st.rank) sim.addFlag(flag);
    else sim.delFlag(flag);
  }

  for (const p of sim.players.values()) {
    if (p.parked) continue;
    const near = st.housed > 0 && insideTownAura(sim, p);
    const cur = p.stats.townAura;
    if (near) {
      const changed = cur.rank !== st.def.rank || cur.regen !== st.def.regen || cur.stamina !== st.def.stamina || cur.craft !== st.def.craft;
      p.stats.townAura = { rank: st.def.rank, regen: st.def.regen, stamina: st.def.stamina, craft: st.def.craft };
      const hadBuff = p.stats.buffs.has('town_aura');
      p.stats.buffs.set('town_aura', 6);
      if (changed || !hadBuff) {
        p.stats.recompute(p.inv);
        p.statsDirty = true;
      }
    } else if (cur.rank !== 0 || p.stats.buffs.has('town_aura')) {
      p.stats.townAura = { rank: 0, regen: 0, stamina: 0, craft: 0 };
      p.stats.buffs.delete('town_aura');
      p.stats.recompute(p.inv);
      p.statsDirty = true;
    }
  }

  ensureBountyBoard(sim);

  for (const q of sim.players.values()) {
    if (!q.online || q.parked) continue;
    const wire = townWireFor(sim, q);
    const key = JSON.stringify(wire);
    if (LAST_SENT.get(q) !== key) {
      LAST_SENT.set(q, key);
      sim.sink.send(q.slot, { t: 'town', ...wire });
    }
  }
}

function matchesTarget(def: BountyDef, key: string): boolean {
  return def.target === key || (def.targets ? def.targets.includes(key) : false);
}

function advanceBounties(sim: Sim, kind: BountyDef['kind'], key: string): boolean {
  const list = sim.shared.bounties;
  if (!list || !list.length) return false;
  let progressed = false;
  let becameReady = false;
  for (const e of list) {
    if (e.state !== 1) continue;
    const def = bountyOf(e.id);
    if (!def || def.kind !== kind || !matchesTarget(def, key)) continue;
    if (e.prog >= def.need) continue;
    e.prog = Math.min(def.need, e.prog + 1);
    progressed = true;
    if (e.prog >= def.need) {
      e.state = 2;
      becameReady = true;
    }
  }
  if (!progressed) return false;
  if (becameReady) {
    sim.sink.emit({ all: true }, ['t', tx('toast:bounty_ready'), '#ffe27a']);
    sim.sink.emit({ all: true }, ['s', 'quest', 0.85, 1.12]);
  }
  sim.rpgRev++;
  sendTownSync(sim);
  return true;
}

/** Advance accepted kill bounties matching `mobKey` in dimension `dim`. */
export function recordBountyKill(sim: Sim, mobKey: string, _dim: number): boolean {
  return advanceBounties(sim, 'kill', mobKey);
}

/** Advance accepted landmark bounties matching `landmarkKind`. */
export function recordBountyLandmark(sim: Sim, landmarkKind: string): boolean {
  return advanceBounties(sim, 'landmark', landmarkKind);
}

/** Advance accepted store bounties matching `storeKind`. */
export function recordBountyStore(sim: Sim, storeKind: string): boolean {
  return advanceBounties(sim, 'store', storeKind);
}

function deliverItem(sim: Sim, p: SimPlayer, it: Item): void {
  if (it.n <= 0 || !ITEMS.has(it.k)) return;
  const left = p.inv.add(it);
  const got = it.n - left;
  if (got > 0) sim.sink.emit({ p: p.slot }, ['u', it.k, got, p.inv.count(it.k)]);
  if (left <= 0) return;
  const st = item(it.k).stack;
  let rem = left;
  if (!it.m) {
    for (const s of p.mail) {
      if (s.k === it.k && !s.m && s.n < st && rem > 0) {
        const take = Math.min(rem, st - s.n);
        s.n += take;
        rem -= take;
      }
    }
  }
  while (rem > 0 && p.mail.length < MAIL_CAP) {
    const take = Math.min(rem, st);
    p.mail.push(it.m ? { k: it.k, n: take, m: it.m } : { k: it.k, n: take });
    rem -= take;
  }
}

/** Handle client Bounty Board actions: `'accept'`, `'claim'`, and `'refresh'`. */
export function bountyMsg(sim: Sim, p: SimPlayer, m: { act: 'accept' | 'claim' | 'refresh'; id?: string }): boolean {
  ensureBountyBoard(sim);
  const list = (sim.shared.bounties ??= []);

  if (m.act === 'accept') {
    if (!m.id) return false;
    const entry = list.find((e) => e.id === m.id && e.state === 0);
    if (!entry) return false;
    const inFlight = list.filter((e) => e.state === 1 || e.state === 2).length;
    if (inFlight >= BOUNTY_ACTIVE_MAX) {
      sim.sink.emit({ p: p.slot }, ['t', tx('toast:bounty_full'), '#ff9a8a']);
      sim.sink.emit({ p: p.slot }, ['s', 'error', 0.5, 1]);
      return false;
    }
    entry.state = 1;
    entry.prog = 0;
    sim.rpgRev++;
    sim.sink.emit({ p: p.slot }, ['t', tx('toast:bounty_accepted'), '#8fe6c8']);
    sim.sink.emit({ p: p.slot }, ['s', 'click', 0.8, 1.1]);
    sendTownSync(sim);
    return true;
  }

  if (m.act === 'claim') {
    if (!m.id) return false;
    const idx = list.findIndex((e) => e.id === m.id && e.state === 2);
    if (idx < 0) return false;
    const def = bountyOf(list[idx].id);
    if (!def) return false;

    if (def.reward.coins > 0) {
      p.inv.coins += def.reward.coins;
      p.inv.touch();
    }
    if (def.reward.xp > 0) {
      gainXp(sim, p, def.reward.xp);
    }
    if (def.reward.items?.length) {
      for (const [k, n] of def.reward.items) deliverItem(sim, p, { k, n });
      p.inv.touch();
    }
    p.invDirty = true;
    p.statsDirty = true;
    p.unsaved = true;
    sim.deps.requestSave();

    // Remove claimed slot and immediately replenish with a fresh repeatable bounty
    list.splice(idx, 1);
    ensureBountyBoard(sim, false, def.id);
    sim.rpgRev++;
    sim.sink.emit({ p: p.slot }, ['t', tx('toast:bounty_claimed', { coins: def.reward.coins, xp: def.reward.xp }), '#ffe27a']);
    sim.sink.emit({ p: p.slot }, ['s', 'coin', 0.9, 1.05]);
    sendTownSync(sim);
    return true;
  }

  if (m.act === 'refresh') {
    ensureBountyBoard(sim, true);
    sim.rpgRev++;
    sim.sink.emit({ p: p.slot }, ['t', tx('toast:bounty_refreshed'), '#9ad0ff']);
    sim.sink.emit({ p: p.slot }, ['s', 'click', 0.8, 1]);
    sendTownSync(sim);
    return true;
  }

  return false;
}

/** Build the `TownWire` snapshot for `sim` (and optionally personalized for `p`). */
export function townWireFor(sim: Sim, p?: SimPlayer): TownWire {
  const st = currentTownState(sim);
  const list = sim.shared.bounties ?? [];
  const bounties: BountyWire[] = [];
  for (const b of list) {
    const d = bountyOf(b.id);
    if (!d) continue;
    bounties.push([b.id, b.state, b.prog, d.need]);
  }
  return {
    rank: st.rank,
    score: st.score,
    housed: st.housed,
    bosses: st.bosses,
    acts: st.acts,
    aura: p ? p.stats.townAura.rank : 0,
    freeCharges: p ? freeChargesLeft(sim, p) : st.def.freeCharges,
    hub: townHubOf(sim),
    bounties,
  };
}

/** Send `{ t: 'town', ... }` to one player `p`, or to every online player when `p` is omitted. */
export function sendTownSync(sim: Sim, p?: SimPlayer): void {
  if (p) {
    if (!p.online || p.parked) return;
    const wire = townWireFor(sim, p);
    LAST_SENT.set(p, JSON.stringify(wire));
    sim.sink.send(p.slot, { t: 'town', ...wire });
    return;
  }
  for (const q of sim.players.values()) {
    if (!q.online || q.parked) continue;
    const wire = townWireFor(sim, q);
    LAST_SENT.set(q, JSON.stringify(wire));
    sim.sink.send(q.slot, { t: 'town', ...wire });
  }
}
