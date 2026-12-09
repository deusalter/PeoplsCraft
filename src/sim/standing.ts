// Standing with each people (docs/rpg/DESIGN.md 6): the hub listeners, the fire's trade and the walkers. One pair of
// numbers for the crew, kept in `shared.standing`; the notches are flags.
import { B, BLOCKS } from '../data/blocks';
import { GREAT_REMAINS } from '../data/harm';
import { item } from '../data/items';
import { SUBJECT } from '../data/codex';
import {
  BURN_COINS, FORGES, FUEL_DAY_MAX, SHUNNED, FUEL_PER_TOKEN, H_NOTCH, MAX, MIN, MOVE, NIGHT_TOKENS, PRICE, S_NOTCH, type StandingKey,
  WALK, WALK_REFUSED, hNotch, notchOf,
} from '../data/standing';
import { tx } from '../core/text';
import { DARK_MOON_DAY } from './clock';
import type { C2SOf } from '../net/protocol';
import { regionsNear, structAt, structRow } from '../world/gen/structures';
import type { Camp } from './fires';
import { INV_SIZE } from './inventory';
import type { InvOp, OpCtx, OpResult, OpState } from './invops';
import { active, type SimPlayer } from './player';
import type { Sim } from './sim';
import type { Mob } from './mobs';
import { perCreature } from './percreature';
import type { Realm } from './realm';

type St = { h: number; s: number; hc: number };
type People = 'h' | 's';
const NOTCHES: Record<People, readonly number[]> = { h: H_NOTCH, s: S_NOTCH };
const PEOPLE: Record<People, string> = { h: 'people:householders', s: 'people:sand' };
const FORGE_IDS = new Set(FORGES.map((k) => B[k]).filter((id) => id !== undefined));
const GREAT = new Set<string>(GREAT_REMAINS);
const SHUN_IDS = new Set(SHUNNED.map((k) => B[k]).filter((id) => id !== undefined));
/** Strides from a fire within which dropped fuel is taken in, and within which its light is 7 or more (a light of 15
 *  falling one a block). */
const FUEL_R = 16, WARM = 8;

/** The flag of notch `i` of a people. */
const nf = (k: People, i: number): string => 'notch:' + k + '.' + i;
const clamp = (v: number): number => Math.max(MIN, Math.min(MAX, v));
const day = (sim: Sim): number => Math.floor(sim.shared.clock);
const housed = (sim: Sim): { x: number; y: number; z: number; npc: string | null }[] => sim.shared.homes.filter((h) => h.npc && h.npc !== 'deserter');
const bedKey = (x: number, y: number, z: number): number => ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) | 0;

/** What the job last saw, per sim: the clock, and whether `standing` must be sent. */
const seen = new WeakMap<Sim, { clock: number; dirty: boolean }>();
const job = (sim: Sim): { clock: number; dirty: boolean } => { let j = seen.get(sim); if (!j) seen.set(sim, (j = { clock: sim.shared.clock, dirty: false })); return j; };

/** Worlds whose history gave 0 and 0 at load: their standing starts from nothing at the first move, whatever has happened
 *  since (a householder housed by that move is counted by the move, not again by a seed). */
const quiet = new WeakSet<Sim>();
/** The crew's standing, seeded from the world's history the first time a world saved before step 5 is loaded (6.2). */
function st(sim: Sim, write = true): St {
  let s = sim.shared.standing;
  if (!s && write && quiet.has(sim)) s = sim.shared.standing = { h: 0, s: 0, hc: 0 };
  if (!s) {
    let bosses = 0;
    for (const f of sim.flags) if (f.startsWith('boss:')) bosses++;
    const n = housed(sim).length;
    s = { h: clamp(80 * bosses + 40 * n), s: Math.max(MIN, -20 * n - 60 * (sim.flags.has('boss:2') ? 1 : 0)), hc: 0 };
    // a world whose history gives nothing is written with standing at its first move, not at its load
    if (s.h || s.s) { sim.shared.standing = s; setNotches(sim, s, false); } else quiet.add(sim);
  }
  return s;
}

/** Set and delete the notch flags the points give, telling everyone of each change when `say`. */
function setNotches(sim: Sim, s: St, say: boolean): void {
  for (const k of ['h', 's'] as const) {
    const th = NOTCHES[k];
    let had = 0;
    for (let i = 1; i <= th.length; i++) if (sim.flags.has(nf(k, i))) had = i;
    const now = notchOf(s[k], th, had);
    if (now === had) continue;
    for (let i = 1; i <= th.length; i++) {
      const f = nf(k, i);
      if (i <= now && !sim.flags.has(f)) { sim.addFlag(f); if (say) toast(sim, k, i, true); }
      else if (i > now && sim.flags.has(f)) { sim.delFlag(f); if (say) toast(sim, k, i, false); }
    }
  }
}
function toast(sim: Sim, k: People, n: number, up: boolean): void {
  // the people's name opens the line, and the sand-country people's is written in small letters
  const name = SUBJECT.get(PEOPLE[k])?.name ?? '', people = name.charAt(0).toUpperCase() + name.slice(1);
  sim.sink.emit({ all: true }, ['t', tx(up ? 'toast:notch_up' : 'toast:notch_down', { people, opens: tx('standing.' + nf(k, n)) }), up ? '#b8f070' : '#ff9a8a']);
}

/** Move standing by `dh` and `ds` points: clamped, notches tested, `standing` sent within the second. */
export function shift(sim: Sim, dh: number, ds: number): void {
  if (!dh && !ds) return;
  const s = st(sim), h = s.h, v = s.s;
  s.h = clamp(s.h + dh); s.s = clamp(s.s + ds);
  if (s.h === h && s.s === v) return;
  sim.rpgRev++; job(sim).dirty = true;
  setNotches(sim, s, true);
}
/** One event of `MOVE`, `n` times its step (6.3). */
export function move(sim: Sim, key: StandingKey, n = 1): void {
  const m = MOVE[key];
  shift(sim, (m.h ?? 0) * n, (m.s ?? 0) * n);
}
/** An ask met (`ask`, 5.2): its own points with each people. Called by src/sim/asks.ts. */
export function askMove(sim: Sim, h: number, s: number): void { shift(sim, h, s); }

/** Called once by the sim: hub listeners. */
export function initStanding(sim: Sim): void {
  st(sim, false);
  const hub = sim.hub;
  hub.on('buy', (_p: SimPlayer, coins: number) => {
    const s = st(sim), c = s.hc + coins;
    s.hc = c % 20; sim.rpgRev++;
    move(sim, 'buy', Math.floor(c / 20));
  });
  hub.on('firstKill', () => move(sim, 'firstKill'));
  hub.on('housed', () => move(sim, 'housed'));
  hub.on('eventEnd', (kind: string, won: boolean) => {
    if (kind === 'raid' && won) move(sim, 'raidWon');
    if (kind === 'ashen') move(sim, won ? 'marchBroken' : 'marchLost');
  });
  // the Deserter is no householder (6.3 `housed`)
  hub.on('bedLost', (npc: string) => { if (npc !== 'deserter') move(sim, 'bedBroken'); });
  hub.on('broke', (_p: SimPlayer | null, id: number, _x: number, _y: number, _z: number, got?: readonly string[]) => {
    if (id === B.brood_nest) move(sim, 'nestBroken');
    // a forge that drops whole, taken up with a pick, has given nothing up
    else if (FORGE_IDS.has(id) && !got?.includes(BLOCKS[id].key)) move(sim, 'forgeDown');
  });
  // the kit comes back with every shutting, so each kind of gate counts once for the crew
  hub.on('gateShut', (_p: SimPlayer, kind: number) => {
    const f = 'shut:gate' + kind;
    if (sim.flags.has(f)) return;
    sim.addFlag(f);
    move(sim, 'gateShut');
  });
  hub.on('bait', (_p: SimPlayer, n: number) => { if (n === 2) { sim.shared.altar2At = day(sim); sim.rpgRev++; move(sim, 'altar2Bait'); } });
  hub.on('burnedKill', () => move(sim, 'burnedKill'));
  hub.on('fireStruck', (_p: SimPlayer, camp: Camp) => {
    const m = (sim.shared.fireStruck ??= {}), d = day(sim);
    if (m[camp.key] === d) return;
    m[camp.key] = d; sim.rpgRev++;
    move(sim, 'fireStruck');
  });
  hub.on('walkerSeen', () => move(sim, 'walkerSeen'));
  hub.on('unsupplied', (n: number) => move(sim, 'unsupplied', n));
  hub.on('dropped', (p: SimPlayer, it: { k: string; n: number }) => fuelDropped(sim, p, it));
  for (const k of ['stoneHeld', 'stoneDark', 'spentLeft', 'sitterLost'] as const) hub.on(k, (n?: number) => move(sim, k, typeof n === 'number' ? n : 1));
}

/** The fire ring whose fire lies nearest (x, z) within `r`: its key `rx,rz` and the cell of its fire. */
export function fireNear(sim: Sim, x: number, z: number, r: number): { key: string; x: number; y: number; z: number } | null {
  const t = structRow('fire_ring');
  if (!t) return null;
  let best: { key: string; x: number; y: number; z: number } | null = null, bd = r;
  regionsNear(t, x, z, r, (rx, rz) => {
    const o = structAt(t, rx, rz, sim.seed, sim.climate, sim.gen);
    if (!o) return false;
    const d = Math.hypot(o[0] + 0.5 - x, o[2] + 0.5 - z);
    if (d <= bd) { bd = d; best = { key: rx + ',' + rz, x: o[0], y: o[1] + 1, z: o[2] }; }
    return false;
  });
  return best;
}
/** The cell of the fire of a fire ring by its key. */
function fireOf(sim: Sim, key: string): { x: number; y: number; z: number } | null {
  const t = structRow('fire_ring'), [rx, rz] = key.split(',').map(Number);
  const o = t ? structAt(t, rx, rz, sim.seed, sim.climate, sim.gen) : null;
  return o ? { x: o[0], y: o[1] + 1, z: o[2] } : null;
}
/** The fire's light reaches 7 at the player (6.6). */
const warm = (p: SimPlayer, f: { x: number; y: number; z: number }): boolean =>
  Math.abs(Math.floor(p.body.x) - f.x) + Math.abs(Math.floor(p.body.y) - f.y) + Math.abs(Math.floor(p.body.z) - f.z) <= WARM;

/** Today's fuel record of the crew, a fresh one on a new day. */
function fuelDay(sim: Sim): { day: number; n: number; s: number; dealt: boolean } {
  const d = day(sim);
  let f = sim.shared.fireFuel;
  if (!f || f.day !== d) f = sim.shared.fireFuel = { day: d, n: 0, s: 0, dealt: false };
  return f;
}
/** Fuel dropped within 16 strides of a fire is taken in at once (6.2): a point for every 4 items, at most 20 a day for
 *  the crew, and the day's first fuel is a dealing at a fire. */
function fuelDropped(sim: Sim, p: SimPlayer, it: { k: string; n: number }): void {
  if (p.dim !== 0 || !item(it.k).fuel) return;
  const f0 = fireNear(sim, p.body.x, p.body.z, FUEL_R);
  if (!f0) return;
  // the stack just thrown, or the one it folded into
  const drops = sim.realms[0].drops.list;
  let n = 0;
  for (const d of drops) if (d.active && d.it.k === it.k && d.age < 1 && Math.hypot(d.x - p.body.x, d.z - p.body.z) < 3) { n += d.it.n; d.age = 1e9; }
  if (!n) return;
  sim.hub.emit('fueled', p, n);
  const f = fuelDay(sim);
  if (!f.dealt) { f.dealt = true; move(sim, 'fireDeal'); }
  f.n += n;
  const pts = Math.min(Math.floor(f.n / 4), FUEL_DAY_MAX - f.s);
  f.n %= 4; sim.rpgRev++;
  if (pts > 0) { f.s += pts; move(sim, 'fuel', pts); }
}

/** A townsperson's price as the householders' notch makes it (`PRICE`, 6.3), host and client alike: `buy` for what a
 *  player buys in `currency`, `sell` for what a player sells. */
export function notchPrice(price: number, currency: string, flags: ReadonlySet<string>, way: 'buy' | 'sell'): number {
  if (currency !== 'coins') return price;
  const m = PRICE[way][hNotch(flags)];
  return m === 1 ? price : Math.max(1, way === 'buy' ? Math.round(price * m) : Math.floor(price * m));
}
/** The multiplier of the dawn chance of a march (6.2: x0.4 at sand notch 1). */
export function marchMul(sim: Sim): number { return sim.flags.has('notch:s.1') ? 0.4 : 1; }

/** `use` on a `great_fire` with an empty hand (`useBlock` case `burn`, 6.6): 20 coins of lees burned at the fire. */
export function burnLees(sim: Sim, p: SimPlayer, _x: number, _y: number, _z: number): boolean {
  if (p.inv.coins < BURN_COINS) return false;
  p.inv.coins -= BURN_COINS; p.inv.touch(); p.invDirty = true;
  move(sim, 'leesBurned');
  return true;
}

/** Fuel items in the pack. */
function fuelCount(s: OpState): number {
  let n = 0;
  for (let i = 0; i < INV_SIZE; i++) { const it = s.inv.slots[i]; if (it && item(it.k).fuel) n += it.n; }
  return n;
}
const no = (msg?: string): OpResult => ({ ok: false, snd: 'error', msg });
/** The op `give` with `a` 8 (fuel for tokens) or 9 (a night inside a fire's light) (6.6). */
export function fireOp(s: OpState, op: Extract<InvOp, { o: 'give' }>, ctx: OpCtx): OpResult {
  if (s.window?.mode !== 'shop' || s.window.npc !== 'fire' || s.window.covered || !ctx.flags.has('notch:s.2')) return no();
  const inv = s.inv;
  if (op.a === 8) {
    if (fuelCount(s) < FUEL_PER_TOKEN || inv.room('ash_token') < 1) return no();
    let left = FUEL_PER_TOKEN;
    for (let i = 0; i < INV_SIZE && left > 0; i++) {
      const it = inv.slots[i];
      if (!it || !item(it.k).fuel) continue;
      const take = Math.min(left, it.n); it.n -= take; left -= take;
      if (it.n === 0) inv.slots[i] = null;
    }
    inv.add({ k: 'ash_token', n: 1 }); inv.touch();
    return { ok: true, snd: 'buy' };
  }
  if (ctx.night === false || !inv.remove('ash_token', NIGHT_TOKENS)) return no();
  return { ok: true, snd: 'buy' };
}

/** After a successful `give` with `a` 8 or 9 (6.6): a dealing at a fire, answered by the one whose window it is; for 9,
 *  `p.fireNight` set to the fire of the open window and `fed` given. */
export function fireNight(sim: Sim, p: SimPlayer, a = 9): void {
  move(sim, 'fireDeal');
  const m = p.window?.mob !== undefined ? sim.realms[0].mobs.byId(p.window.mob) : null;
  if (m?.camp) sayAt(sim, m, a === 9 ? 'night_token' : 'fuel_taken');
  if (a !== 9) return;
  if (m?.camp) p.fireNight = m.camp.key;
  p.stats.buffs.set('fed', 120); p.stats.recompute(p.inv);
}
/** `talk` to one of a fire's people: true when the fire's window may open for this player (notch 2, 6.6). */
export function fireTalk(sim: Sim, p: SimPlayer, m: Mob): boolean { return !!m.camp && sim.flags.has('notch:s.2') && !m.camp.foe(p); }
/** The altar kinds of the living ground whose stones a fire's people tell of (`fire.tell:altar<n>`). */
const TELL = [1, 2, 3, 5, 7, 8];
/** Sand notch 5 (6.2): as its window opens, one of a fire's people tells of a kind of stone, each once for the crew in
 *  turn and then any of them. */
export function fireTell(sim: Sim, m: Mob): void {
  if (!sim.flags.has('notch:s.5')) return;
  const n = TELL.find((k) => !sim.flags.has('told:fire.altar' + k)) ?? TELL[Math.floor(sim.rnd() * TELL.length)];
  sim.addFlag('told:fire.altar' + n);
  sim.sink.emit({ dim: 0, x: m.x, y: m.y, z: m.z, r: 40 }, ['sy', m.id, 'fire.tell:altar' + n, 0]);
}
/** The player took a night inside this fire's light (`SimPlayer.fireNight`): its people do not strike them tonight. */
export function fireGuest(camp: Camp, p: SimPlayer): boolean { return p.fireNight === camp.key; }

/** Once a second (offset 25): send `standing` when it changed, the moves of dusk, the night, first light and dawn. */
export function standingTick(sim: Sim): void {
  const j = job(sim), was = j.clock, now = sim.shared.clock;
  j.clock = now;
  const crossed = (at: number): boolean => now > was && Math.floor(now - at) > Math.floor(was - at);
  if (crossed(0.5)) dusk(sim);
  if (sim.isNight()) overrun(sim);
  homeTick(sim);
  if (crossed(0.98)) firstLight(sim);
  if (crossed(0)) dawn(sim);
  if (j.dirty) {
    j.dirty = false;
    const s = st(sim);
    sim.sink.broadcast({ t: 'standing', h: s.h, s: s.s });
  }
}
/** Tonight's record, a fresh one for a new night. */
function night(sim: Sim): NonNullable<Sim['shared']['night']> {
  const d = day(sim);
  let n = sim.shared.night;
  if (!n || n.day !== d) n = sim.shared.night = { day: d, uns: false, overrun: [] };
  return n;
}
function dusk(sim: Sim): void {
  // great remains in chests within 16 strides of an occupied guest bed
  const realm = sim.realms[0], counted = new Set<string>();
  let n = 0;
  for (const h of housed(sim)) {
    if (!realm.ready(h.x, h.z)) continue;
    for (let y = h.y - 8; y <= h.y + 8; y++) for (let z = h.z - 16; z <= h.z + 16; z++) for (let x = h.x - 16; x <= h.x + 16; x++) {
      if (realm.getBlock(x, y, z) !== B.chest) continue;
      const k = x + ',' + y + ',' + z;
      if (counted.has(k)) continue;
      const e = realm.getEnt(x, y, z), s = e?.data.s as ({ k: string } | null)[] | null | undefined;
      if (s && s.some((it) => it && GREAT.has(it.k))) { counted.add(k); n++; }
    }
  }
  if (n) move(sim, 'remainsByWall', n);
  // the dark night's dusk after the burrower, with no bait at its stones in the 8 days before
  const d = day(sim), at = sim.shared.altar2At;
  if (d % 8 === DARK_MOON_DAY && sim.flags.has('boss:2') && (at === undefined || d - at > 8)) move(sim, 'altar2Left');
}
/** A feeder (not of the air) within 2 strides of an occupied guest bed at night: once per bed per night. */
function overrun(sim: Sim): void {
  const beds = housed(sim);
  if (!beds.length) return;
  const n = night(sim), mobs = sim.realms[0].mobs.list;
  for (const h of beds) {
    const k = bedKey(h.x, h.y, h.z);
    if (n.overrun.includes(k)) continue;
    for (const m of mobs) {
      if (!m.active || !m.def.hostile || m.camp || m.def.ai === 'flyer' || m.def.ai === 'minion') continue;
      if (Math.abs(m.x - h.x - 0.5) <= 2.5 && Math.abs(m.z - h.z - 0.5) <= 2.5 && Math.abs(m.y - h.y) <= 2.5) {
        n.overrun.push(k); sim.rpgRev++;
        move(sim, 'overrun');
        break;
      }
    }
  }
}
function firstLight(sim: Sim): void {
  for (const p of sim.players.values()) {
    if (!p.fireNight) continue;
    const f = fireOf(sim, p.fireNight);
    if (f && active(p) && p.dim === 0 && warm(p, f)) { p.stats.buffs.set('dawn', 180); p.stats.recompute(p.inv); }
    p.fireNight = undefined;
  }
}
function dawn(sim: Sim): void {
  const n = sim.shared.night, beds = housed(sim);
  if (!n || n.day !== day(sim) - 1 || n.uns) { if (!n && beds.length) move(sim, 'dawnHeld', beds.length); return; }
  const held = beds.filter((h) => !n.overrun.includes(bedKey(h.x, h.y, h.z))).length;
  if (held) move(sim, 'dawnHeld', held);
}

/** The cheat `standing h|s <n>` (6.11, 5.10, 11.10): a people's standing set to `n`, its notches with it. Its reply. */
export function standingCheat(sim: Sim, a: readonly string[]): string {
  const k = a[1], v = Number(a[2]);
  if ((k !== 'h' && k !== 's') || !Number.isFinite(v)) return 'standing h|s <n>';
  const s = st(sim);
  shift(sim, k === 'h' ? v - s.h : 0, k === 's' ? v - s.s : 0);
  return `standing h ${s.h} s ${s.s}`;
}

// ---- the walkers of sand notch 4 (6.4)

/** Whether a small feeder of the player's own is out in the player's realm, wherever it is. */
export function feederOut(sim: Sim, p: SimPlayer): boolean {
  return sim.realms[p.dim].mobs.list.some((m) => m.active && m.owner === p.id);
}
/** Why a player may not walk with a fire's people now, or null. */
export function walkRefusal(sim: Sim, p: SimPlayer): 'feeder' | 'staff' | null {
  if (feederOut(sim, p)) return 'feeder';
  const h = p.inv.held();
  if (h && item(h.k).weapon?.style === 'magic') return 'staff';
  return null;
}
const byDay = (sim: Sim): boolean => { const t = sim.shared.clock % 1; return t >= 0.02 && t < 0.5; };

/** C2S `walk` (6.4). */
export function walkMsg(sim: Sim, p: SimPlayer, m: C2SOf<'walk'>): boolean {
  if (!active(p) || p.dim !== 0 || !sim.flags.has('notch:s.4') || !byDay(sim)) return false;
  const realm = sim.realms[0], body = realm.mobs.byId(m.id), camp = body?.camp;
  if (!body || !camp || !body.active || Math.hypot(body.x - p.body.x, body.z - p.body.z) > WALK.ask || camp.walk || camp.foe(p)) return false;
  const fw = (sim.shared.fireWalk ??= {}), d = day(sim);
  if (fw[camp.key]?.[p.id] === d) return false;
  const why = walkRefusal(sim, p);
  if (why) { sayAt(sim, body, 'walk_refused', WALK_REFUSED[why]); return false; }
  // the one asked and the nearest of its fire's other fighters
  const near = (q: Mob): number => Math.hypot(q.x - body.x, q.z - body.z);
  const two = [body, ...realm.mobs.list.filter((q) => q !== body && q.active && q.camp === camp && q.def.key === 'ashen_raider').sort((a, b) => near(a) - near(b))].slice(0, 2);
  if (two.length < 2) return false;
  (fw[camp.key] ??= {})[p.id] = d; sim.rpgRev++;
  camp.walk = { with: p.id, ids: two.map((q) => q.id) };
  sayAt(sim, body, 'walk');
  return true;
}
/** A fire body says a line of `fire.say:<kind>`: line `n`, or one by chance. */
function sayAt(sim: Sim, m: Mob, kind: string, n?: number): void {
  sim.sink.emit({ dim: 0, x: m.x, y: m.y, z: m.z, r: 40 }, ['sy', m.id, 'fire.say:' + kind, n ?? Math.floor(sim.rnd() * 8)]);
}
/** Where each walker is bound this second, and the nest it is breaking (by its cell) with the seconds spent. */
const walkGoal = perCreature(new WeakMap<Mob, { tx: number; tz: number; nest: string | null; t: number; foe: number; cd: number; held: number; best: number }>());

/** Walkers on their way back to the fire after a walk, with the seconds held and the nearest they have come. */
const homing = perCreature(new Map<Mob, { held: number; best: number }>());
/** The walk ends: the bodies go back to their fire, each to a place within `WALK.home` of it. */
function walkEnd(sim: Sim, camp: Camp, say: boolean): void {
  const w = camp.walk;
  if (!w) return;
  camp.walk = null;
  const realm = sim.realms[0];
  for (const id of w.ids) {
    const m = realm.mobs.byId(id);
    if (!m) continue;
    walkGoal.delete(m);
    const a = (m.id * 2.39996) % (Math.PI * 2);
    m.tx = camp.x + 0.5 + Math.cos(a) * WALK.home; m.tz = camp.z + 0.5 + Math.sin(a) * WALK.home; m.state = 99; m.timer = 20;
    homing.set(m, { held: 0, best: Infinity });
    if (say) { sayAt(sim, m, 'walk_home'); say = false; }
  }
}
/** Once a second: a walker going home that is held `WALK.stuck` seconds without drawing nearer is set down at its place. */
function homeTick(sim: Sim): void {
  const realm = sim.realms[0];
  for (const [m, h] of homing) {
    const c = m.camp;
    if (!m.active || !c || c.walk) { homing.delete(m); continue; }
    const d = Math.hypot(m.x - m.tx, m.z - m.tz);
    if (d < 2 || m.timer <= 0) { homing.delete(m); continue; }
    if (d > h.best - 1) h.held++;
    else { h.held = 0; h.best = d; }
    if (h.held >= WALK.stuck) {
      m.x = m.tx; m.z = m.tz; m.y = realm.topY(Math.floor(m.tx), Math.floor(m.tz)) + 1.5; m.vx = 0; m.vz = 0; m.vy = 0;
      homing.delete(m);
    }
  }
}
/** One step of a fire's bodies walking with a player (`Camp.walk`), once a second. */
export function walkTick(sim: Sim, camp: Camp, _dt: number): void {
  const w = camp.walk!, realm = sim.realms[0], p = sim.players.get(w.with);
  const live = w.ids.map((id) => realm.mobs.byId(id)).filter((m): m is Mob => !!m && m.active && m.camp === camp);
  if (!live.length) { camp.walk = null; return; }
  const t = sim.shared.clock % 1;
  if (!p || !p.online || p.dim !== 0 || p.parked || p.sleeping || t >= 0.5 || t < 0.02 || walkRefusal(sim, p) ||
      Math.hypot(p.body.x - live[0].x, p.body.z - live[0].z) > WALK.leash) { walkEnd(sim, camp, true); return; }
  // a player still loading after a step is waited for where the walkers stand; one stalled is followed where it stands
  if (p.loading) return;
  w.ids = live.map((m) => m.id);
  // the nearest hostile feeder within 12 strides of the player, and a nest within 8
  let foe: Mob | null = null, fd: number = WALK.strike;
  for (const m of realm.mobs.list) {
    if (!m.active || !m.def.hostile || m.camp || m.owner) continue;
    const d = Math.hypot(m.x - p.body.x, m.z - p.body.z);
    if (d < fd) { fd = d; foe = m; }
  }
  const nest = foe ? null : nestNear(realm, p.body.x, p.body.y, p.body.z);
  live.forEach((m, i) => {
    const g = walkGoal.get(m) ?? { tx: p.body.x, tz: p.body.z, nest: null, t: 0, foe: 0, cd: 0, held: 0, best: Infinity };
    walkGoal.set(m, g);
    g.foe = foe ? foe.id : 0;
    if (nest && i === 0) {
      const k = nest.join(',');
      if (g.nest !== k) { g.nest = k; g.t = 0; }
      g.tx = nest[0] + 0.5; g.tz = nest[2] + 0.5;
      if (Math.hypot(m.x - g.tx, m.z - g.tz) < 2.5 && ++g.t >= WALK.nestT) {
        realm.setBlock(nest[0], nest[1], nest[2], 0);
        sim.hub.emit('broke', null, B.brood_nest, nest[0], nest[1], nest[2]);
        g.nest = null; g.t = 0;
      }
      return;
    }
    g.nest = null; g.t = 0;
    // a little behind the player, one to each side (forward is -sin(yaw), -cos(yaw))
    const a = p.body.yaw + (i ? 0.7 : -0.7), r = (WALK.near + WALK.far) / 2;
    g.tx = p.body.x + Math.sin(a) * r; g.tz = p.body.z + Math.cos(a) * r;
    // they stop short of a gate and at the door of a room with a forge, a bench or a guest bed
    if (barred(sim, realm, g.tx, m.y, g.tz)) { g.tx = m.x; g.tz = m.z; }
    else {
      // one more than `catchUp` strides off, or `stuck` seconds beyond `far` without drawing nearer (a step it cannot climb,
      // a dune's face), is set down at its place
      const d = Math.hypot(m.x - g.tx, m.z - g.tz);
      if (d > WALK.far && d > g.best - 1) g.held++;
      else { g.held = 0; g.best = d; }
      if (d < g.best) g.best = d;
      if (d > WALK.catchUp || g.held >= WALK.stuck) {
        m.x = g.tx; m.z = g.tz; m.y = realm.topY(Math.floor(g.tx), Math.floor(g.tz)) + 1.5; m.vx = 0; m.vz = 0; m.vy = 0;
        g.held = 0; g.best = Infinity;
      }
    }
  });
}
/** A gate frame within `WALK.gate` of (x, z), or a forge of remains, a bench or a guest bed within `WALK.door`. */
function barred(sim: Sim, realm: Realm, x: number, y: number, z: number): boolean {
  for (const q of sim.shared.gates) if (q.dim === 0 && Math.hypot(q.x + 0.5 - x, q.z + 0.5 - z) < WALK.gate + 1.5) return true;
  const bx = Math.floor(x), by = Math.floor(y), bz = Math.floor(z), d = WALK.door;
  for (let dy = -2; dy <= 3; dy++) for (let dz = -d; dz <= d; dz++) for (let dx = -d; dx <= d; dx++) if (SHUN_IDS.has(realm.getBlock(bx + dx, by + dy, bz + dz))) return true;
  return false;
}
function nestNear(realm: Realm, x: number, y: number, z: number): [number, number, number] | null {
  const bx = Math.floor(x), by = Math.floor(y), bz = Math.floor(z);
  let best: [number, number, number] | null = null, bd: number = WALK.nest + 0.01;
  for (let dy = -4; dy <= 4; dy++) for (let dz = -WALK.nest; dz <= WALK.nest; dz++) for (let dx = -WALK.nest; dx <= WALK.nest; dx++) {
    if (realm.getBlock(bx + dx, by + dy, bz + dz) !== B.brood_nest) continue;
    const d = Math.hypot(dx, dz);
    if (d < bd) { bd = d; best = [bx + dx, by + dy, bz + dz]; }
  }
  return best;
}
/** One step of a body walking with a player: where it goes, striking the feeder it was given when near enough. */
export function walkStep(realm: Realm, m: Mob, dt: number): [number, number] | null {
  const g = walkGoal.get(m);
  if (!g) return null;
  g.cd -= dt;
  const t = g.foe ? realm.mobs.byId(g.foe) : null;
  if (t && t.active) {
    const dx = t.x - m.x, dz = t.z - m.z, d = Math.hypot(dx, dz);
    if (d < t.hw + m.def.hw + 0.9) {
      if (g.cd <= 0) { g.cd = 1; m.atk = 0.2; realm.mobs.hurt(t, WALK.dmg, dx, dz, 3, false, null, m); }
      return [0, 0];
    }
    return [dx / d, dz / d];
  }
  const dx = g.tx - m.x, dz = g.tz - m.z, d = Math.hypot(dx, dz);
  if (d < 0.6) return [0, 0];
  const ux = dx / d, uz = dz / d;
  for (const q of realm.sim.shared.gates) if (q.dim === 0 && Math.hypot(q.x + 0.5 - m.x - ux, q.z + 0.5 - m.z - uz) < WALK.gate) return [0, 0];
  return [ux, uz];
}
