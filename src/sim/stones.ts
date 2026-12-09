// Holding a great stone (docs/rpg/DESIGN.md 11): sitters, charges, the night at a held stone, first light, growth and the
// dusk pack.
import { tx } from '../core/text';
import { B, BLOCKS, T_LIQUID, T_SOLID } from '../data/blocks';
import { BIOMES } from '../data/biomes';
import { creatureHarm } from '../data/harm';
import { GREAT_REMAINS } from '../data/harm';
import type { Item } from '../data/items';
import { MOB_LIST } from '../data/mobs';
import { NPCS } from '../data/npcs';
import { ASK_FROM, CHARGE, DRAW_KILLS, EVENING, GROW_MAX, GROW_QUIET, HAND, HOLDABLE, PAY, PENDING_MAX, PRESS_R, REACH, ROAD_EVERY, ROAD_NEAR, SIT_FAR, SIT_SLACK, SITTER, SITTER_GONE_DAYS, SITTER_NEAR } from '../data/stones';
import type { C2SOf, HeldWire, StoneWire } from '../net/protocol';
import { hash01 } from '../core/noise';
import { STRUCTS, locate } from '../world/gen/structures';
import { DARK_MOON_DAY } from './clock';
import { toMail } from './loot';
import type { Mob } from './mobs';
import { active, gainXp, type SimPlayer } from './player';
import type { Realm } from './realm';
import type { Held, Sit } from './rpgstate';
import { standSpot } from './rules';
import type { Sim } from './sim';
import { onReuse, perCreature } from './percreature';
import { eventOn, night, turnDusk } from './turn';

const DAY_S = 1200, NIGHT_FROM = 0.52, FIRST_LIGHT = 0.98;
const day = (sim: Sim): number => Math.floor(sim.shared.clock);
const hour = (sim: Sim): number => sim.shared.clock % 1;
const tell = (sim: Sim, p: SimPlayer, text: string, color = '#d8c8a0'): void => sim.sink.emit({ p: p.slot }, ['t', text, color]);
const npcDef = (key: string): (typeof NPCS)[number] | undefined => NPCS.find((n) => n.key === key);
const stoneName = (n: number): string => BLOCKS[B['altar' + n]].name;

/** Tonight's sitters and held stones, read without making a record (an old day's are none). */
function sits(sim: Sim): Sit[] { const n = sim.shared.night; return n && n.day === day(sim) ? n.sit ?? [] : []; }
function helds(sim: Sim): Held[] { const n = sim.shared.night; return n && n.day === day(sim) ? n.held ?? [] : []; }
const at = (h: { x: number; y: number; z: number }, x: number, y: number, z: number): boolean => h.x === x && h.y === y && h.z === z;

/** The altar cell of a killing floor whose origin is `o` (its sight point; the eighth's stone sat lower before step 4). */
function altarCell(n: number, o: [number, number, number], sim: Sim): [number, number, number] {
  const t = STRUCTS.find((s) => s.key === 'arena' + n)!, p = t.sight?.point?.(o, sim.climate, sim.seed, sim.gen) ?? [o[0], o[1] + 2, o[2]];
  return n === 8 && sim.gen < 2 ? [o[0], o[1] + 3, o[2]] : [p[0], p[1], p[2]];
}
/** The nearest altar of kind `n` to (x, z), cached on a grid of 64 strides. */
const altarMemo = new WeakMap<Sim, Map<string, [number, number, number] | null>>();
export function altarNear(sim: Sim, n: number, x: number, z: number): [number, number, number] | null {
  let m = altarMemo.get(sim);
  if (!m) altarMemo.set(sim, (m = new Map()));
  const k = `${n},${Math.floor(x / 64)},${Math.floor(z / 64)}`;
  if (m.has(k)) return m.get(k)!;
  if (m.size > 4096) m.clear();
  const o = locate('arena' + n, Math.floor(x / 64) * 64 + 32, Math.floor(z / 64) * 64 + 32, sim.seed, sim.climate, sim.gen);
  const c = o ? altarCell(n, o, sim) : null;
  m.set(k, c);
  return c;
}

// ---- the sit ask (11.2 The sitter, 11.5) ----

/** C2S `sit` (11.5): by day, with notch 4, at the open shop of a housed townsperson, for an altar the seed has there. */
export function sitMsg(sim: Sim, p: SimPlayer, m: C2SOf<'sit'>): boolean {
  const t = hour(sim), d = NPCS[m.npc], w = p.window;
  if (!d || d.key === 'deserter' || t < ASK_FROM || t >= EVENING || !sim.flags.has('notch:h.4') || !sim.flags.has('boss:' + m.n) || !(HOLDABLE as readonly number[]).includes(m.n)) return false;
  if (!w || w.mode !== 'shop' || w.npc !== d.key || p.dim !== 0) return false;
  const home = sim.shared.homes.find((h) => h.npc === d.key);
  if (!home || sits(sim).some((s) => s.npc === d.key)) return false;
  const o = locate('arena' + m.n, m.x, m.z, sim.seed, sim.climate, sim.gen);
  if (!o || Math.hypot(o[0] - m.x, o[2] - m.z) > SIT_SLACK || Math.hypot(o[0] - home.x, o[2] - home.z) > SIT_FAR) return false;
  const [x, y, z] = altarCell(m.n, o, sim);
  if (sits(sim).some((s) => at(s, x, y, z))) return false;
  const n = night(sim);
  (n.sit ??= []).push({ npc: d.key, n: m.n, x, y, z });
  sim.rpgRev++;
  tell(sim, p, tx('folk.sit:' + d.key + '.asked'));
  return true;
}
/** A townsperson named in tonight's sitters, from the evening to first light: `NpcSim` leaves their body alone. */
export function sitting(sim: Sim, npc: string): boolean { const t = hour(sim); return t >= EVENING && t < FIRST_LIGHT && sits(sim).some((s) => s.npc === npc); }
/** A townsperson of trade `npc` was lost at a stone within 8 days (flag `gone:<key>.<day>`, 11.2): none moves in. */
export function mourned(sim: Sim, npc: string): boolean {
  const d = day(sim), pre = 'gone:' + npc + '.';
  for (const f of sim.flags) if (f.startsWith(pre) && d - +f.slice(pre.length) < SITTER_GONE_DAYS) return true;
  return false;
}

// ---- the sitters' bodies ----

const bodies = new WeakMap<Sim, Map<string, Mob>>();
function bodyMap(sim: Sim): Map<string, Mob> { let m = bodies.get(sim); if (!m) bodies.set(sim, (m = new Map())); return m; }
/** The body of a sitter seated tonight, or null while the stone's chunk is not ready. */
export function sitterBody(sim: Sim, npc: string): Mob | null { const m = bodyMap(sim).get(npc); return m && m.active ? m : null; }
/** Seat every sitter whose stone's chunk is ready; take away the body of one whose chunk is not. */
function seat(sim: Sim): void {
  const realm = sim.realms[0], mobs = realm.mobs, map = bodyMap(sim);
  for (const s of sits(sim)) {
    const d = npcDef(s.npc);
    if (!d) continue;
    let b = map.get(s.npc) ?? null;
    if (b && !b.active) { map.delete(s.npc); b = null; }
    if (!realm.ready(s.x, s.z)) { if (b) { mobs.remove(b); map.delete(s.npc); } continue; }
    const spot = standSpot(realm, s.x, s.y, s.z);
    if (!b) {
      // the body at home is taken away: the townsperson is at the stone now
      for (const m of mobs.list) if (m.active && m.def.key === d.mob) mobs.remove(m);
      b = mobs.spawn(d.mob, spot[0], spot[1], spot[2]);
      if (!b) continue;
      b.hp = b.maxHp = SITTER.life;
      map.set(s.npc, b);
    }
    // seated: it stays at its place beside the stone
    b.home = [Math.floor(spot[0]), Math.floor(spot[1]), Math.floor(spot[2])];
    b.tx = spot[0]; b.tz = spot[2]; b.timer = 99;
  }
}
/** A sitter goes home: the body at the stone is taken away and the townsperson is no longer named tonight. */
function goHome(sim: Sim, npc: string): void {
  const b = bodyMap(sim).get(npc);
  if (b) { sim.realms[0].mobs.remove(b); bodyMap(sim).delete(npc); }
  const n = sim.shared.night;
  if (n?.sit) { n.sit = n.sit.filter((s) => s.npc !== npc); sim.rpgRev++; }
}
/** The wards of homes as the spawn rule and the turned rule read them: a sitter's own hearth is not held tonight. */
function homesHeld(sim: Sim): void {
  const out = new Set<string>();
  for (const s of sits(sim)) if (sitting(sim, s.npc)) out.add(s.npc);
  sim.realms[0].mobs.safeZones = sim.shared.homes.filter((h) => h.npc && !out.has(h.npc)).map((h) => [h.x, h.y, h.z]);
}

// ---- the charge (11.2 The charge) ----

/** The least charge a stone of kind `n` takes now. */
export const least = (sim: Sim, n: number): number => Math.min(8, n + growthOf(sim, n));
/** `use` on an altar with great remains or a Sealed Jar in the evening, or an empty hand on a spent one; true when it
 *  was dealt with here. */
export function altarUse(sim: Sim, p: SimPlayer, n: number, x: number, y: number, z: number): boolean {
  if (p.dim !== 0) return false;
  const it = p.inv.held(), spent = sim.shared.spent ?? [];
  if (!it) {
    const i = spent.findIndex((s) => at(s, x, y, z));
    // in the evening a seated sitter waits for the charge
    if (i < 0) { if (hour(sim) >= EVENING && hour(sim) < 0.5 && sits(sim).some((q) => at(q, x, y, z))) tell(sim, p, tx('stone.ui:charge')); return false; }
    const left = p.inv.add({ k: 'spent_charge', n: 1 });
    if (left) return true;
    spent.splice(i, 1); p.inv.touch(); sim.rpgRev++;
    sim.sink.emit({ p: p.slot }, ['s', 'pickup', 1, 1]);
    return true;
  }
  const k = CHARGE[it.k];
  if (spent.some((s) => at(s, x, y, z)) && !(hour(sim) >= EVENING && hour(sim) < 0.5)) tell(sim, p, tx('stone.ui:spent'));
  if (k === undefined || !(HOLDABLE as readonly number[]).includes(n) || !sim.flags.has('boss:' + n)) return false;
  const t = hour(sim);
  if (t < EVENING || t >= 0.5) return false;
  const s = sits(sim).find((q) => at(q, x, y, z));
  if (!s || !sitterBody(sim, s.npc)) { tell(sim, p, tx('stone.ui:no_sitter'), '#ff9a8a'); return true; }
  if (k < least(sim, n)) { tell(sim, p, tx('stone.ui:too_weak'), '#ff9a8a'); return true; }
  const nt = night(sim), held = (nt.held ??= []), h = held.find((q) => at(q, x, y, z));
  if (h && k <= h.k) { tell(sim, p, tx('stone.ui:already_held'), '#ff9a8a'); return true; }
  p.inv.consumeHeld(); p.inv.touch();
  if (h) {
    h.k = k;
    for (const q of sim.realms[0].players) if (active(q) && Math.hypot(q.body.x - x, q.body.z - z) <= REACH[n]) tell(sim, q, tx('stone.ui:held'));
  } else {
    const b0 = 360 * hash01(n, 301, day(sim), sim.seed);
    held.push({ n, x, y, z, k, H: HAND.start, npc: s.npc, roads: [0, 1, 2, 3].map((i) => (b0 + 90 * i) % 360), pending: [0, 0, 0, 0], start: sim.tick, kills: {} });
    sim.codex.open('ground:held', 'seen');
    tell(sim, p, tx('stone.ui:held'));
  }
  sim.rpgRev++;
  sendHeld(sim);
  return true;
}
/** Bait refused at a held altar (11.2). */
export function baitRefused(realm: Realm, x: number, y: number, z: number): boolean { current = realm.sim; return realm.dim === 0 && helds(realm.sim).some((h) => at(h, x, y, z)); }

// ---- what a held stone turns (11.2 The night) ----

/** Tonight's held great stones as wards for the turned rule (2.4): centre, reach and charge. */
export function heldWards(realm: Realm): { x: number; z: number; r: number; c: number }[] {
  if (realm.dim !== 0) return [];
  return helds(realm.sim).map((h) => ({ x: h.x + 0.5, z: h.z + 0.5, r: REACH[h.n], c: h.k }));
}
/** The charge of the held ward covering (x, z) tonight, 0 for none: a held great stone (2.4). */
export function turnedBy(realm: Realm, x: number, z: number): number {
  if (realm.dim !== 0) return 0;
  let k = 0;
  for (const h of helds(realm.sim)) if (h.k > k && Math.hypot(h.x + 0.5 - x, h.z + 0.5 - z) <= REACH[h.n]) k = h.k;
  return k;
}
/** A feeder the charge of a held stone does not turn, near enough to it to go for the hand. */
const unturned = (m: Mob, h: Held): boolean => { const c = creatureHarm(m.def.key); return c.host > h.k || !!c.air; };
/** The sitter's body a feeder goes for in place of its player, when it is nearer (11.2 What the charge does not turn), or
 *  null. Asked on each target pass of `aim`; the answer is kept in `Mob.ts`. */
export function sitterTarget(realm: Realm, m: Mob): Mob | null {
  if (realm.dim !== 0 || m.def.boss || m.def.elder || m.def.ai === 'npc' || m.def.ai === 'minion') return null;
  const sim = realm.sim, l = helds(sim);
  if (!l.length || !sim.isNight()) return null;
  for (const h of l) {
    const r = REACH[h.n], dc = Math.hypot(m.x - h.x - 0.5, m.z - h.z - 0.5);
    if (dc > r + PRESS_R || !unturned(m, h)) continue;
    const s = sitterBody(sim, h.npc);
    if (!s) continue;
    const ds = Math.hypot(s.x - m.x, s.z - m.z), p = m.tp;
    if (p && Math.hypot(p.body.x - m.x, p.body.z - m.z) < ds) return null;
    return s;
  }
  return null;
}
/** A feeder's touch reached the sitter's body `t` (townsfolk take no blow through `MobSim.hurt`, so the sitter's harm is here). */
export function sitterTouched(realm: Realm, m: Mob, t: Mob): void {
  const sim = realm.sim, s = sits(sim).find((q) => sitterBody(sim, q.npc) === t);
  if (!s) return;
  const dmg = Math.max(1, Math.round(m.def.dmg * m.dmgMul - SITTER.armour * 0.5));
  t.hp -= dmg; t.hurt = 0.22;
  realm.floater(t.x, t.y + t.h + 0.2, t.z, String(dmg), '#ff9a8a', false);
  realm.sound('hit', 0.7, 1, t.x, t.y, t.z);
  if (t.hp <= 0) sitterKilled(sim, s);
}
/** A sitter killed (11.2): gone, the bed empty, none of the trade for 8 days, householders -150. */
function sitterKilled(sim: Sim, s: Sit): void {
  const realm = sim.realms[0], b = sitterBody(sim, s.npc), d = npcDef(s.npc)!;
  if (b) { b.active = false; sim.sink.emit({ dim: 0 }, ['md', b.id, 1]); bodyMap(sim).delete(s.npc); }
  const n = sim.shared.night!;
  n.sit = (n.sit ?? []).filter((q) => q.npc !== s.npc);
  n.held = (n.held ?? []).filter((h) => h.npc !== s.npc);
  const home = sim.shared.homes.find((h) => h.npc === s.npc);
  if (home) { home.npc = null; if (realm.getBlock(home.x, home.y, home.z) === B.guest_bed_held) realm.setBlock(home.x, home.y, home.z, B.guest_bed, true); }
  sim.delFlag('npc:' + s.npc);
  sim.addFlag('gone:' + s.npc + '.' + day(sim));
  sim.hub.emit('sitterLost');
  sim.sink.emit({ all: true }, ['t', tx('toast:sitter_lost', { name: d.name }), '#ff9a8a']);
  sim.rpgRev++;
  homesHeld(sim);
  sendHeld(sim);
}

// ---- the dusk tick (11.2 After boss:8) ----

/** The dusk tick, before anything else is judged (11.2, 7.2): sitters with no charge go home, the charge window shuts,
 *  stones left spent are judged, the draw is counted and the night judged supplied or not, a dark night grows the kinds
 *  left unhunted. The answer: 0 when no pack comes, else the size of the dusk pack's goal (1, or 1.5 after a spent stone
 *  was left). Once a dusk, whoever asks first. */
export function duskPack(sim: Sim): number {
  const n = night(sim);
  if (n.dusk) return 0;
  n.dusk = true; sim.rpgRev++;
  const held = n.held ?? [];
  for (const s of [...(n.sit ?? [])]) if (!held.some((h) => h.npc === s.npc)) goHome(sim, s.npc);
  let left = 0;
  const d = day(sim);
  if (sim.shared.spent) sim.shared.spent = sim.shared.spent.filter((s) => {
    if (s.day >= d || held.some((h) => at(h, s.x, s.y, s.z))) return true;
    left++; sim.hub.emit('spentLeft');
    return false;
  });
  for (const h of held) for (const q of within(sim.realms[0], h.x + 0.5, h.z + 0.5, REACH[h.n] + PRESS_R)) tell(sim, q, tx('folk.sit:' + h.npc + '.dusk'));
  turnDusk(sim);
  if (d % 8 === DARK_MOON_DAY) growth(sim);
  if (!sim.flags.has('boss:8') || held.length) return 0;
  sim.sink.emit({ dim: 0 }, ['n', tx('banner:dusk_pack'), '', '#ff9a8a']);
  return left ? 1.5 : 1;
}

// ---- growth (11.2 Grown animals) ----

export const growthOf = (sim: Sim, n: number): number => sim.shared.stones?.[n]?.g ?? 0;
/** The sim whose growth `grown(n)` reads: `setN` asks by kind alone, and one sim steps at a time. */
let current: Sim | null = null;
/** Growth `g` of great feeder `n` (11.2). */
export function grown(n: number): number { return current ? growthOf(current, n) : 0; }
/** At the dusk of the dark night: each killed kind not killed in the 8 days before grows a step. */
function growth(sim: Sim): void {
  const st = (sim.shared.stones ??= {}), d = day(sim);
  let rose = false;
  for (let n = 1; n <= 8; n++) {
    if (!sim.flags.has('boss:' + n)) continue;
    const s = st[n];
    // a world saved before growth was kept starts counting from this dark night
    if (!s) { st[n] = { g: 0, held: 0, killed: d }; continue; }
    if (d - s.killed < 8 || s.g >= GROW_MAX) continue;
    s.g++; rose = true;
  }
  sim.rpgRev++;
  if (rose) sim.codex.open('ground:grown', 'seen');
  sendStones(sim);
}
/** Growth's spawn weight near the altars of kind `host` and lower (11.2): `1 - 0.2 g` within the reach of a grown kind's
 *  altar, for that kind's host and every host of lower rank. */
export function quietMul(realm: Realm, x: number, z: number, host: number): number {
  const sim = realm.sim, st = sim.shared.stones;
  if (realm.dim !== 0 || !st || host < 1) return 1;
  let mul = 1;
  for (const n of HOLDABLE) {
    const g = st[n]?.g ?? 0;
    if (!g || host > n) continue;
    const a = altarNear(sim, n, x, z);
    if (a && Math.hypot(a[0] + 0.5 - x, a[2] + 0.5 - z) <= REACH[n]) mul *= 1 - GROW_QUIET * g;
  }
  return mul;
}
/** The growth a kill of one of the eight was made at, kept for its experience after the kill sets it to 0. */
const killedAt = perCreature(new WeakMap<Mob, number>());
/** The experience multiplier of a kill of one of the eight grown `g` steps (11.2: x(1 + 0.25 g)), 1 for any other. */
export function grownXp(m: Mob): number {
  const b = m.def.boss;
  if (!b) return 1;
  const g = killedAt.get(m) ?? grown(b.n);
  return 1 + 0.25 * g;
}
/** A second kill of one of the eight: its great remains are rolled once and dealt among the strikers in order of harm
 *  (11.2), and its growth goes back to 0. True when they were dealt here. */
export function dealGreat(realm: Realm, m: Mob): boolean {
  const sim = realm.sim, b = m.def.boss;
  if (!b) return false;
  current = sim;
  const st = sim.shared.stones?.[b.n];
  killedAt.set(m, st?.g ?? 0);
  if (st && st.g) { st.g = 0; sim.rpgRev++; sendStones(sim); }
  const row = m.def.drops.find((r) => GREAT_REMAINS.includes(r[0]));
  const ids = [...m.hitBy.entries()].filter(([, v]) => v > 0).sort((a, c) => c[1] - a[1]).map(([id]) => id);
  if (!row || !ids.length) return false;
  const [k, chance, lo, hi] = row, rnd = sim.rnd;
  if (rnd() > chance) return true;
  const count = lo + Math.floor(rnd() * (hi - lo + 1)), got = new Map<string, number>();
  for (let i = 0; i < count; i++) { const id = ids[i % ids.length]; got.set(id, (got.get(id) ?? 0) + 1); }
  for (const [id, n] of got) {
    const it: Item = { k, n }, q = sim.players.get(id);
    if (!q) { const o = (sim.shared.owed[id] ??= { xp: 0, coins: 0, items: [] }); o.items.push(it); continue; }
    const left = q.inv.add(it);
    if (left) toMail(q, { k, n: left });
    q.inv.touch();
  }
  return true;
}

// ---- the night at a held stone (11.2 The night, First light) ----

/** What a held stone keeps in memory: its draw (creature to the road it came up). */
interface HeldRun { draw: Map<Mob, number> }
const runs = new WeakMap<Held, HeldRun>();
/** A record with no run is a fresh one or one loaded after a restart; creatures are not saved, so the draw bodies it still
 *  counts (`out`) go back to their roads' counts, to come up again when players come (11.4). */
function runOf(h: Held): HeldRun {
  let r = runs.get(h);
  if (r) return r;
  runs.set(h, (r = { draw: new Map() }));
  if (h.out) { for (let i = 0; i < 4; i++) h.pending[i] = Math.min(PENDING_MAX, h.pending[i] + (h.out[i] ?? 0)); h.out = undefined; }
  return r;
}
const roadAt = (h: Held, i: number, out = 0): [number, number] => {
  const a = (h.roads[i] * Math.PI) / 180, r = REACH[h.n] + out;
  return [h.x + 0.5 + Math.sin(a) * r, h.z + 0.5 + Math.cos(a) * r];
};
/** The kinds of a road's pack: the night spawn table of the country at the road point, hostile and on the surface, with
 *  growth's weights and the deep kind's rules on the dark night. */
function packKinds(realm: Realm, x: number, z: number): [string, number][] {
  const sim = realm.sim, bio = BIOMES[realm.biomeAt(Math.floor(x), Math.floor(z))]?.key, l: [string, number][] = [];
  for (const d of MOB_LIST) {
    if (!d.hostile || !d.spawn || d.boss || d.elder) continue;
    for (const s of d.spawn) {
      if (s.dim !== 0 || s.where !== 'surface' || s.time === 'day' || s.gate) continue;
      if (s.biomes && (!bio || !s.biomes.includes(bio))) continue;
      if (s.flag && !sim.flags.has(s.flag)) continue;
      if (s.event && !(s.event === 'moon' ? day(sim) % 8 === DARK_MOON_DAY && sim.flags.has('boss:3') : eventOn(sim, s.event))) continue;
      const w = s.weight * quietMul(realm, x, z, creatureHarm(d.key).host);
      if (w > 0) l.push([d.key, w]);
    }
  }
  return l;
}
/** `count` feeders of a road's pack come up as bodies 2 to 6 strides outside the edge at road `i`; how many left the count. */
function raise(realm: Realm, h: Held, i: number, count: number): number {
  const sim = realm.sim, rnd = sim.rnd, run = runOf(h), [rx, rz] = roadAt(h, i), kinds = packKinds(realm, rx, rz), diff = sim.difficulty();
  const total = kinds.reduce((a, k) => a + k[1], 0);
  if (!total) return 0;
  let made = 0;
  for (let j = 0; j < count; j++) {
    let pick = rnd() * total, key = kinds[0][0];
    for (const [k, w] of kinds) { pick -= w; if (pick <= 0) { key = k; break; } }
    const out = 2 + rnd() * 4, side = (rnd() - 0.5) * 6, a = (h.roads[i] * Math.PI) / 180, r = REACH[h.n] + out;
    const x = Math.floor(h.x + 0.5 + Math.sin(a) * r + Math.cos(a) * side), z = Math.floor(h.z + 0.5 + Math.cos(a) * r - Math.sin(a) * side);
    if (!realm.ready(x, z)) continue;
    let y = realm.topY(x, z);
    while (y > 1 && !T_SOLID[realm.getBlock(x, y, z)]) y--;
    // nothing comes up on open water, as nothing spawns there: that one leaves the count, or a road over the sea would
    // press on the hand all night with nothing any crew could put down
    if (y < 2 || T_LIQUID[realm.getBlock(x, y + 1, z)]) { made++; continue; }
    const m = realm.mobs.spawn(key, x + 0.5, y + 1.05, z + 0.5);
    if (!m) continue;
    m.dmgMul = 1 + diff * 0.12; m.hp = m.maxHp = Math.round(m.def.hp * (1 + diff * 0.15));
    run.draw.set(m, i); (h.out ??= [0, 0, 0, 0])[i]++; made++;
  }
  return made;
}
/** Draw body `m` of `h` is gone: it leaves the count out, and a kill goes to the striker who did it the most harm. */
function drawGone(sim: Sim, h: Held, run: HeldRun, m: Mob): void {
  const i = run.draw.get(m)!;
  run.draw.delete(m);
  if (h.out) h.out[i] = Math.max(0, h.out[i] - 1);
  if (m.hp > 0) return;
  let best = '', bd = 0;
  for (const [id, v] of m.hitBy) if (v > bd) { bd = v; best = id; }
  if (best) { h.kills[best] = (h.kills[best] ?? 0) + 1; sim.rpgRev++; }
}
// a draw body's object can be handed to a new creature before the next second looks at it
onReuse((sim, m) => {
  for (const h of sim.shared.night?.held ?? []) { const run = runs.get(h); if (run?.draw.has(m)) drawGone(sim, h, run, m); }
});
/** What the hand loses in one second of the night at a stone of kind `n`, with `press` pressing and `near` creatures at the
 *  sitter (11.2 The hand). */
export const handDrop = (n: number, press: number, near: number): number => HAND.base + HAND.perN * n + HAND.perPress * press + HAND.perNear * near;
/** Players of the living ground within `r` of (x, z). */
const within = (realm: Realm, x: number, z: number, r: number): SimPlayer[] => realm.players.filter((q) => active(q) && !q.stats.dead && Math.hypot(q.body.x - x, q.body.z - z) <= r);
/** One second of a held stone's night: roads, packs, pending, pressing and the hand. False when it went dark. */
function heldSecond(sim: Sim, h: Held): boolean {
  const realm = sim.realms[0], run = runOf(h), R = REACH[h.n], cx = h.x + 0.5, cz = h.z + 0.5;
  for (const [m] of run.draw) if (!m.active) drawGone(sim, h, run, m);
  const t = hour(sim);
  if (t < NIGHT_FROM || t >= FIRST_LIGHT) return true;
  const here = within(realm, cx, cz, R), p = Math.max(1, here.length), roads = Math.min(4, 1 + p), size = 1 + Math.floor((p - 1) / 2);
  const idx = Math.floor(((t - NIGHT_FROM) * DAY_S) / ROAD_EVERY);
  const due = idx > (h.pack ?? -1);
  if (due) h.pack = idx;
  for (let i = 0; i < 4; i++) {
    const [rx, rz] = roadAt(h, i), near = realm.ready(Math.floor(rx), Math.floor(rz)) && within(realm, rx, rz, ROAD_NEAR).length > 0;
    let n = h.pending[i] + (due && i < roads ? size : 0);
    if (near && n > 0) n -= raise(realm, h, i, n);
    h.pending[i] = Math.min(PENDING_MAX, n);
  }
  const ready = realm.ready(h.x, h.z), body = sitterBody(sim, h.npc);
  let press = h.pending.reduce((a, b) => a + b, 0), c = 0;
  if (ready) for (const m of realm.mobs.list) {
    if (!m.active || !m.def.hostile || m.boss || m.camp || m.def.ai === 'npc' || m.def.ai === 'minion') continue;
    const d = Math.hypot(m.x - cx, m.z - cz);
    if (d > R && d <= R + PRESS_R) press++;
    if (body && Math.hypot(m.x - body.x, m.y - body.y, m.z - body.z) <= SITTER_NEAR) c++;
  }
  h.H -= handDrop(h.n, press, c);
  sim.rpgRev++;
  if (h.H > 0) return true;
  h.H = 0;
  // the stone goes dark: the sitter stands and walks home, and nothing at the edge is turned any more
  for (const q of within(realm, cx, cz, R + PRESS_R)) {
    sim.sink.emit({ p: q.slot }, ['n', tx('banner:stone_dark'), tx('stone.ui:dark'), '#c8d0e8']);
    tell(sim, q, tx('folk.sit:' + h.npc + '.dark'));
  }
  sim.hub.emit('stoneDark');
  return false;
}
/** First light of a held night: pay, standing, the spent charge, the sitter home. */
function firstLight(sim: Sim, h: Held): void {
  const realm = sim.realms[0], R = REACH[h.n], xp = PAY.base + PAY.perN * h.n, d = day(sim), paid = new Set<string>();
  for (const q of within(realm, h.x + 0.5, h.z + 0.5, R)) paid.add(q.id);
  for (const [id, k] of Object.entries(h.kills)) if (k >= DRAW_KILLS) paid.add(id);
  for (const id of paid) {
    const q = sim.players.get(id);
    if (!q) { (sim.shared.owed[id] ??= { xp: 0, coins: 0, items: [] }).xp += xp; continue; }
    gainXp(sim, q, xp);
    if (q.online) tell(sim, q, tx('toast:night_paid', { n: xp }), '#c8f58a');
  }
  for (const q of within(realm, h.x + 0.5, h.z + 0.5, R)) { sim.sink.emit({ p: q.slot }, ['n', tx('banner:held_dawn'), '', '#ffe9a8']); tell(sim, q, tx('folk.sit:' + h.npc + '.held')); }
  sim.hub.emit('stoneHeld');
  (sim.shared.spent ??= []).push({ n: h.n, x: h.x, y: h.y, z: h.z, day: d });
  const st = (sim.shared.stones ??= {});
  st[h.n] = { g: st[h.n]?.g ?? 0, held: d, killed: st[h.n]?.killed ?? 0 };
}

// ---- the stones job, once a second (offset 40) ----

const clocks = new WeakMap<Sim, number>();
/** Once a second (offset 40): the evening seating, the night at each held stone, first light, and what travels. */
export function stonesTick(sim: Sim): void {
  current = sim;
  // the first run after a load comes up to a second after the clock it loaded, so it looks back two: a world saved in
  // the last second of a held night still has its first light
  const now = sim.shared.clock, seen = clocks.has(sim), was = clocks.get(sim) ?? now - 2 / DAY_S, t = hour(sim);
  clocks.set(sim, now);
  const crossed = (a: number): boolean => now > was && Math.floor(now - a) > Math.floor(was - a);
  // a dusk the event job did not judge (nobody on the living ground, or one of the eight up): judged here, with no pack,
  // and only once the event job has had its step past 0.50, so a pack it owes is never swallowed here
  const n = sim.shared.night, past = seen && Math.floor(was) === day(sim) && was % 1 >= 0.5;
  if (t >= 0.5 && t < FIRST_LIGHT && past && !(n && n.day === day(sim) && n.dusk) && sim.players.size) duskPack(sim);
  if (t >= EVENING && t < FIRST_LIGHT) seat(sim);
  for (const h of [...helds(sim)]) {
    if (heldSecond(sim, h)) continue;
    const nt = sim.shared.night!;
    nt.held = nt.held!.filter((q) => q !== h);
    goHome(sim, h.npc);
  }
  if (crossed(FIRST_LIGHT)) {
    const nt = sim.shared.night;
    if (nt && (nt.day === day(sim) || nt.day === Math.floor(was))) {
      for (const h of nt.held ?? []) firstLight(sim, h);
      for (const s of [...(nt.sit ?? [])]) goHome(sim, s.npc);
      nt.held = [];
      sim.rpgRev++;
    }
  }
  homesHeld(sim);
  sendHeld(sim);
  sendStones(sim);
}

// ---- what travels (11.5) ----

/** Tonight's held stones as they travel (11.5). */
export function heldWire(sim: Sim): HeldWire[] {
  return helds(sim).map((h) => [h.n, h.x, h.z, h.k, Math.round(h.H * 10) / 10, NPCS.findIndex((q) => q.key === h.npc), Math.round(h.roads[0]), h.pending[0], h.pending[1], h.pending[2], h.pending[3]]);
}
const heldSent = new WeakMap<Sim, string>(), stonesSent = new WeakMap<Sim, string>();
/** `held` to everyone, once a second while any stone is held and once when the last is let go. */
function sendHeld(sim: Sim): void {
  const l = heldWire(sim), k = JSON.stringify(l);
  if (!l.length && heldSent.get(sim) === k) return;
  heldSent.set(sim, k);
  sim.sink.broadcast({ t: 'held', l });
}
const stonesWireOf = (sim: Sim): StoneWire[] => Object.entries(sim.shared.stones ?? {}).map(([n, v]) => [+n, v.g]);
/** `stones` to everyone when a kind's growth changed. */
function sendStones(sim: Sim): void {
  const l = stonesWireOf(sim), k = JSON.stringify(l.filter((q) => q[1]));
  if (stonesSent.get(sim) === k) return;
  const first = !stonesSent.has(sim);
  stonesSent.set(sim, k);
  if (!first) sim.sink.broadcast({ t: 'stones', l });
}
/** The stone kinds, for the cheats and the scenarios: each holdable kind's name and least charge. */
export const stoneKinds = (sim: Sim): { n: number; name: string; least: number }[] => HOLDABLE.map((n) => ({ n, name: stoneName(n), least: least(sim, n) }));
