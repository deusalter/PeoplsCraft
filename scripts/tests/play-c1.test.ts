// The needed changes of step 4 (docs/world/play/plan.md C.1), one test for each row, with the row's own numbers. Driven on
// one Sim with no network, over a made ground: a flat top at `top` with a cave room under it, every column of a biome the
// test chooses.
import assert from 'node:assert/strict';
import test from 'node:test';
import { DAY_LENGTH, GEN, SEA } from '../../src/core/constants';
import { BIOME } from '../../src/data/biomes';
import { B } from '../../src/data/blocks';
import { mob } from '../../src/data/mobs';
import { facelessFaults, validateData } from '../../src/dev/validate';
import { type ChunkSource, InlineSource } from '../../src/sim/chunksource';
import { DARK_MOON_DAY, STEP, moonPhase } from '../../src/sim/clock';
import type { Fx, Scope, Sink } from '../../src/sim/fx';
import type { Mob } from '../../src/sim/mobs';
import type { SimPlayer } from '../../src/sim/player';
import type { Realm, RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import { SAND_KIND } from '../../src/sim/spawn';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { Climate } from '../../src/world/gen/climate';
import { STRUCTS, structAt } from '../../src/world/gen/structures';
import { genChunk } from '../../src/sim/genjob';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';

const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };
/** Stone up to `top - 1` under a full sky, with a dark room from CAVE to CAVE + 4 under every column. */
const CAVE = 40;
class Ground implements RealmStore {
  onChange: RealmStore['onChange'] = null;
  cells = new Map<string, number>();
  ents = new Map<string, BlockEnt>();
  constructor(public top: number, public bio: (x: number, z: number) => number) {}
  getBlock(x: number, y: number, z: number): number {
    const c = this.cells.get(`${x},${y},${z}`);
    if (c !== undefined) return c;
    return y === 0 ? B.bedrock : y > 0 && y < this.top && !(y >= CAVE && y < CAVE + 5) ? B.stone : 0;
  }
  ready(): boolean { return true; }
  topY(): number { return this.top - 1; }
  biomeAt(x: number, z: number): number { return this.bio(x, z); }
  setBlock(x: number, y: number, z: number, id: number): boolean { this.cells.set(`${x},${y},${z}`, id); return true; }
  getEnt(x: number, y: number, z: number): BlockEnt | null { return this.ents.get(`${x},${y},${z}`) ?? null; }
  setEnt(x: number, y: number, z: number, kind: string, data: unknown): BlockEnt { const e = { x, y, z, kind, data }; this.ents.set(`${x},${y},${z}`, e); return e; }
  removeEnt(x: number, y: number, z: number): void { this.ents.delete(`${x},${y},${z}`); }
  sky(_x: number, y: number): number { return y >= this.top ? 15 : 0; }
  block(): number { return 0; }
  chunkEnts(cx: number, cz: number): BlockEnt[] | null { const l = [...this.ents.values()].filter((e) => e.x >> 4 === cx && e.z >> 4 === cz); return l.length ? l : null; }
  areaReady(): boolean { return true; }
  touch(): void {}
}
interface Rig { sim: Sim; realm: Realm; store: Ground; ev: [Scope, Fx][] }
function rig(o: { clock?: number; flags?: string[]; top?: number; bio?: (x: number, z: number) => number; seed?: number; real?: boolean } = {}): Rig {
  const store = new Ground(o.top ?? SEA + 10, o.bio ?? (() => BIOME.desert)), ev: [Scope, Fx][] = [];
  const world: WorldRecord = {
    format: 2, id: 'w', name: 'Test', seed: o.seed ?? 7, seedText: String(o.seed ?? 7), created: 0, played: 0, owner: null, palettes: [], names: {},
    state: { clock: o.clock ?? 0.2, tick: 0, rnd: 12345, flags: o.flags ?? [], quest: 0, events: { a: null, k: 0, g: 0, l: -10 }, homes: [], worldSpawn: [0, 0], gates: [], summons: [], owed: {} },
  };
  const sink: Sink = { emit: (to, e) => { ev.push([to, e]); }, send: () => {}, broadcast: () => {} };
  const sim = new Sim(world, { cheats: true, maxPlayers: 8, solo: false, manual: true }, o.real
    ? { sink, chunks: new InlineSource(o.seed ?? 7, () => performance.now(), GEN), edits: new EditMaps(new MemStorage(), []), log: () => {}, requestSave: () => {} }
    : { sink, chunks: NO_SOURCE, edits: new EditMaps(new MemStorage(), []), store: () => store, log: () => {}, requestSave: () => {} });
  return { sim, realm: sim.realms[0], store, ev };
}
/** A player in play standing at (x, y, z). */
function play(r: Rig, id: string, x: number, y: number, z: number): SimPlayer {
  const p = r.sim.join(id, id.toUpperCase(), null, false);
  p.loading = false; p.arriving = -1; p.clientReady = true;
  p.body.teleport(x, y, z); p.body.onGround = true; p.safe = [x, y, z];
  return p;
}
interface Seen { key: string; x: number; y: number; z: number; event: boolean }
interface Watch { seen: Seen[]; flush(): void }
/** Every creature that comes up from here on, as it comes up. Each is taken out again at the next tick of the creatures or
 *  the next `flush`, so that no cap fills; an event creature is marked just after it comes up, and the mark is read then. */
function watch(r: Rig): Watch {
  const mobs = r.realm.mobs, spawn = mobs.spawn.bind(mobs), seen: Seen[] = [], gone: [Mob, Seen][] = [];
  const flush = (): void => { for (const [m, s] of gone.splice(0)) { s.event = m.event; if (m.active) mobs.remove(m); } };
  mobs.spawn = (key, x, y, z) => { const m = spawn(key, x, y, z); if (m) { const s = { key, x, y, z, event: false }; seen.push(s); gone.push([m, s]); } return m; };
  const tick = mobs.tick.bind(mobs);
  mobs.tick = (dt) => { flush(); tick(dt); };
  return { seen, flush };
}
const hostile = (key: string): boolean => mob(key).hostile;
/** A raid started round the player, its waves stepped until `n` creatures have come up in them. */
function raid(r: Rig, w: Watch, n: number): Seen[] {
  r.realm.mobs.hostileCap = 0;
  r.sim.events.start('raid');
  const from = w.seen.length;
  for (let i = 0; i < 400000 && w.seen.length - from < n; i++) { r.sim.events.tick(STEP); w.flush(); }
  const l = w.seen.slice(from);
  assert.ok(l.length >= n, `${l.length} wave spawns`);
  assert.ok(l.every((q) => q.event), 'every one of them a wave creature');
  return l.slice(0, n);
}
/** `n` steps of the overworld's creatures and blocks, the events and the clock, with every player pinned where it stands. */
function run(r: Rig, n: number, pin = true): void {
  const at = new Map([...r.sim.players.values()].map((p) => [p, [p.body.x, p.body.y, p.body.z] as const]));
  for (let i = 0; i < n; i++) {
    r.sim.tick++;
    r.realm.tick(STEP);
    r.sim.events.tick(STEP);
    if (pin) for (const [p, [x, y, z]] of at) { p.body.x = x; p.body.y = y; p.body.z = z; p.body.onGround = true; }
  }
}

// ---- row 1 ----

test('row 1: the moon is dark on the night of moon, day % 8 === 7, and whole on the fourth night from it', () => {
  assert.equal(DARK_MOON_DAY, 7);
  const want = [0.25, 0.5, 0.75, -1, -0.75, -0.5, -0.25, 0];
  for (let d = 0; d < 8; d++) for (const t of [0.1, 0.6, 0.97]) assert.equal(moonPhase(d + 8 + t), want[d], `day ${d}`);
  assert.equal(moonPhase(7.7), 0, 'the dark face on day 7');
  assert.equal(moonPhase(3.7), -1, 'the whole face on day 3');
  // the event starts on the same night
  const r = rig({ clock: 7.4, flags: ['boss:3'], bio: () => BIOME.plains });
  play(r, 'a', 0.5, r.store.top, 0.5);
  r.realm.mobs.hostileCap = 0;
  while (!r.sim.shared.events.a && r.sim.shared.clock < 7.6) { r.sim.events.tick(STEP); r.sim.shared.clock += STEP / DAY_LENGTH; }
  assert.equal(r.sim.shared.events.a, 'moon');
  assert.equal(Math.floor(r.sim.shared.clock) % 8, 7);
  assert.equal(moonPhase(r.sim.shared.clock), 0);
});

// ---- row 2 ----

const NIGHT = 0.7, DAY = 0.2;
test('row 2, natural spawns: on desert at night only cinder_wisp comes up at or above SEA; the caves under it are as they were; boss:2 opens the sand', () => {
  for (const boss2 of [false, true]) {
    const r = rig({ clock: NIGHT, flags: boss2 ? ['boss:1', 'boss:2'] : ['boss:1'] }), w = watch(r);
    play(r, 'a', 0.5, r.store.top, 0.5);
    run(r, 2000);
    const up = w.seen.filter((q) => hostile(q.key) && q.y >= SEA);
    assert.ok(up.length > 0, `${up.length} hostile creatures came up on the sand`);
    const kinds = new Set(up.map((q) => q.key));
    if (!boss2) assert.deepEqual([...kinds], [SAND_KIND], 'nothing but cinder_wisp');
    else assert.ok(kinds.has('gloomshade'), `with boss:2, gloomshade comes up on the sand (${[...kinds].join(', ')})`);
  }
  // a player at the floor of the cave under the same desert
  const r = rig({ clock: NIGHT, flags: ['boss:1'] }), w = watch(r);
  play(r, 'a', 0.5, CAVE, 0.5);
  run(r, 2000);
  const low = w.seen.filter((q) => hostile(q.key) && q.y < SEA);
  assert.ok(low.some((q) => q.key === 'stonegnawer'), `stonegnawer still comes up in the cave (${[...new Set(low.map((q) => q.key))].join(', ')})`);
  assert.ok(w.seen.filter((q) => hostile(q.key) && q.y >= SEA).every((q) => q.key === SAND_KIND), 'and nothing but cinder_wisp over it');
});

/** For the first seed from 1 that has one: a ruin whose nest stands on a column of desert, and the nest's cell. */
function desertNest(): { seed: number; nest: [number, number, number] } {
  const t = STRUCTS.find((q) => q.key === 'ruin')!;
  for (let seed = 1; seed < 60; seed++) {
    const cl = new Climate(seed);
    for (let rz = -3; rz <= 3; rz++) for (let rx = -3; rx <= 3; rx++) {
      const o = structAt(t, rx, rz, seed, cl, GEN);
      if (!o || cl.biomeAt(o[0] + 2, o[2] + 2) !== BIOME.desert) continue;
      const e = genChunk(seed, 0, (o[0] + 2) >> 4, (o[2] + 2) >> 4, GEN).ents.find((q) => q.kind === 'nest' && q.x === o[0] + 2 && q.z === o[2] + 2);
      if (e) return { seed, nest: [e.x, e.y, e.z] };
    }
  }
  throw new Error('no ruin with a nest on desert in 59 seeds');
}
test('row 2, nests: the nest of a ruin on desert breeds nothing by day or by night until boss:2, and then it breeds', async () => {
  const { seed, nest } = desertNest();
  assert.ok(nest[1] >= SEA, `the nest stands at ${nest[1]}, on the ground`);
  for (const boss2 of [false, true]) {
    const r = rig({ seed, real: true, clock: DAY, flags: boss2 ? ['boss:1', 'boss:2'] : ['boss:1'] });
    const x = nest[0] - 8 + 0.5, z = nest[2] + 0.5, p = play(r, 'a', x, nest[1] + 20, z);
    // the edits of a chunk are read from storage, which answers in a promise
    for (let i = 0; i < 2000 && !r.realm.store.areaReady(x, z, 3); i++) { r.sim.prepare(); await new Promise((ok) => setImmediate(ok)); }
    assert.ok(r.realm.store.areaReady(x, z, 3), 'the ground round the ruin is loaded');
    assert.equal(r.realm.getBlock(nest[0], nest[1], nest[2]), B.brood_nest);
    let y = r.realm.topY(Math.floor(x), Math.floor(z));
    while (y > 1 && r.realm.getBlock(Math.floor(x), y, Math.floor(z)) === 0) y--;
    p.body.teleport(x, y + 1, z);
    // only what the nest breeds: the caps keep every natural spawn out
    r.realm.mobs.hostileCap = 0; r.realm.mobs.passiveCap = 0;
    const w = watch(r);
    run(r, 2000);
    r.sim.shared.clock = NIGHT;
    run(r, 2000);
    const near = w.seen.filter((q) => q.key === 'gloomshade' && Math.hypot(q.x - nest[0], q.z - nest[2]) <= 32);
    if (!boss2) assert.equal(near.length, 0, 'no gloomshade within 32 strides of the nest');
    else assert.ok(near.length > 0, 'with boss:2 the nest breeds gloomshade');
  }
});

test('row 2, raids: with boss:1 and not boss:2 no wave creature comes up on desert, and some come up on the country beside it', () => {
  const bio = (x: number): number => (x < 0 ? BIOME.desert : BIOME.plains);
  for (const boss2 of [false, true]) {
    const r = rig({ clock: NIGHT, flags: boss2 ? ['boss:1', 'boss:2'] : ['boss:1'], bio }), w = watch(r);
    play(r, 'a', -10.5, r.store.top, 0.5);
    const l = raid(r, w, 300), sand = l.filter((q) => bio(Math.floor(q.x)) === BIOME.desert);
    if (!boss2) { assert.equal(sand.length, 0, 'none on desert'); assert.ok(l.length - sand.length > 0, 'some on the plains'); }
    else assert.ok(sand.length > 0, `with boss:2 some come up on desert (${sand.length})`);
  }
});

// ---- row 3 ----

test('row 3: sand-country fighters join a raid on boss:2, not on the count of kills', () => {
  for (const boss2 of [false, true]) {
    const r = rig({ clock: NIGHT, flags: boss2 ? ['boss:1', 'boss:2', 'boss:3'] : ['boss:1', 'boss:3'], bio: () => BIOME.plains }), w = watch(r);
    play(r, 'a', 0.5, r.store.top, 0.5);
    const n = raid(r, w, 300).filter((q) => q.key === 'ashen_raider').length;
    if (!boss2) assert.equal(n, 0, 'no ashen_raider before boss:2');
    else assert.ok(n > 0, `with boss:2, ${n} ashen_raider`);
  }
});

// ---- row 6 ----

test('row 6: the sand-country fighters are drawn as people: nothing on them glows, and none stands over 2', () => {
  for (const k of ['ashen_raider', 'ashen_hexer', 'siege_brute']) {
    const d = mob(k);
    assert.ok(d.parts.every((q) => !(q.e && q.e > 0)), `${k}: no box glows`);
    assert.ok(!d.glow, `${k}: not drawn as a glowing kind`);
    assert.ok(d.h <= 2, `${k}: ${d.h} tall`);
  }
  const b = mob('siege_brute');
  assert.equal(b.h, 1.95); assert.equal(b.hw, 0.4);
  assert.ok(Math.abs(Math.max(...b.parts.map((q) => q.p[1] + (q.o?.[1] ?? 0) + q.s[1] / 2)) - 1.95) < 0.2, 'its boxes stand 1.95 high');
});

// ---- row 7 ----

test('row 7: no upright feeder has a face or hands, and the data check says so', () => {
  assert.deepEqual(facelessFaults(), []);
  assert.ok(!validateData().some((l) => l.startsWith('faceless')));
  // the check finds what was taken off: a fist on Vanahar's forearm, and eyes on a small kind's head
  const c = mob('b_colossus'), fore = c.parts.findIndex((q) => q.n === 'fore');
  c.parts.splice(fore + 1, 0, { s: [1.65, 1.3, 1.65], p: [0, 0, 0], o: [0, -1.95, 0], c: 0x53524a, par: 'fore' });
  const g = mob('gloomshade'), head = g.parts.find((q) => q.a === 'head' && !q.o)!;
  g.parts.push({ s: [0.09, 0.09, 0.04], p: head.p, o: [0.1, 0.04, head.s[0] / 2], c: 0xc8a0ff, e: 1, a: 'head' });
  try {
    const f = facelessFaults();
    assert.ok(f.some((l) => l.includes('b_colossus') && l.includes('forearm')), f.join('; '));
    assert.ok(f.some((l) => l.includes('gloomshade') && l.includes('front of the head')), f.join('; '));
  } finally { c.parts.splice(fore + 1, 1); g.parts.pop(); }
});
