// docs/rpg/DESIGN.md 6.4: at sand notch 4, by day, two of a fire's people walk with a player: they follow, strike a
// feeder near the player, break a nest, stop short of a gate, and go home at dusk or when the player puts out a small
// feeder; refused by night, with a small feeder out, with a staff in hand, and a second time that day, after a restart too.
import assert from 'node:assert/strict';
import test from 'node:test';
import { GEN, SEA } from '../../src/core/constants';
import { B } from '../../src/data/blocks';
import type { ChunkSource } from '../../src/sim/chunksource';
import type { Fx, Sink } from '../../src/sim/fx';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import type { SimPlayer } from '../../src/sim/player';
import { standingCheat, walkMsg } from '../../src/sim/standing';
import type { Mob } from '../../src/sim/mobs';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';
import { locate } from '../../src/world/gen/structures';
import { txLines } from '../../src/core/text';
import { peopleLine } from '../../src/client/peopletext';
import { fireAt, fireShop } from '../../src/ui/models/standing';
import { Inventory } from '../../src/sim/inventory';
import { rpgEmpty } from '../../src/net/protocol';
import type { RpgMirror } from '../../src/client/rpg';

const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };
class Flat implements RealmStore {
  onChange: RealmStore['onChange'] = null;
  cells = new Map<string, number>();
  getBlock(x: number, y: number, z: number): number { return this.cells.get(`${x},${y},${z}`) ?? (y < SEA ? B.stone : 0); }
  ready(): boolean { return true; }
  topY(): number { return SEA - 1; }
  biomeAt(): number { return 0; }
  setBlock(x: number, y: number, z: number, id: number): boolean { this.cells.set(`${x},${y},${z}`, id); return true; }
  getEnt(): BlockEnt | null { return null; }
  setEnt(x: number, y: number, z: number, kind: string, data: unknown): BlockEnt { return { x, y, z, kind, data }; }
  removeEnt(): void {}
  sky(): number { return 15; }
  block(): number { return 0; }
  chunkEnts(): BlockEnt[] | null { return null; }
  areaReady(): boolean { return true; }
  touch(): void {}
}
const SEED = 42;
function rig(clock = 0.3, flags: string[] = [], homes: { x: number; y: number; z: number; npc: string | null }[] = []): { sim: Sim; sent: unknown[]; toasts: string[]; fire: [number, number, number] } {
  const sent: unknown[] = [], toasts: string[] = [], store = new Flat();
  const sink: Sink = { emit(_to, ev: Fx) { if (ev[0] === 't') toasts.push(ev[1] as string); }, send() {}, broadcast(m) { sent.push(m); } };
  const world: WorldRecord = {
    format: 2, id: 'w', name: 'Test', seed: SEED, seedText: String(SEED), created: 0, played: 0, gen: GEN, owner: null, palettes: [], names: {},
    state: { clock, tick: 0, rnd: 1, flags, quest: 0, events: { a: null, k: 0, g: 0, l: -10 }, homes, worldSpawn: [0, 0], gates: [], summons: [], owed: {} },
  };
  const sim = new Sim(world, { cheats: true, maxPlayers: 8, solo: false, manual: true }, { sink, chunks: NO_SOURCE, edits: new EditMaps(new MemStorage(), []), store: () => store, log() {}, requestSave() {} });
  for (const r of sim.realms) { r.mobs.hostileCap = 0; r.mobs.passiveCap = 0; }
  const sp = sim.climate.spawn, o = locate('fire_ring', sp[0], sp[1], SEED, sim.climate, GEN)!;
  return { sim, sent, toasts, fire: [o[0], o[1] + 1, o[2]] };
}
function stand(sim: Sim, id: string, x: number, z: number): SimPlayer {
  const p = sim.players.get(id) ?? sim.join(id, id, null, false);
  p.loading = false; p.arriving = -1; p.clientReady = true; p.body.teleport(x, SEA, z);
  return p;
}
function run(sim: Sim, n: number): void {
  for (let i = 0; i < n; i++) { for (const p of sim.players.values()) { p.lastMoveTick = sim.tick; p.stalled = false; } sim.step(); }
}

function walkRig(clock = 0.1): { sim: Sim; a: SimPlayer; fx: number; fy: number; fz: number; body: Mob; said: string[] } {
  const { sim, fire: [fx, fy, fz] } = rig(clock);
  const said: string[] = [];
  const emit = sim.sink.emit.bind(sim.sink);
  sim.sink.emit = (to, ev) => { if (ev[0] === 'sy') said.push(ev[2] as string); emit(to, ev); };
  standingCheat(sim, ['standing', 's', '800']);
  const a = stand(sim, 'a', fx + 6, fz);
  a.body.teleport(fx + 6, fy, fz);
  run(sim, 61);
  const body = sim.realms[0].mobs.list.find((m) => m.active && m.camp && m.def.key === 'ashen_raider')!;
  a.body.teleport(body.x + 2, body.y, body.z);
  return { sim, a, fx, fy, fz, body, said };
}
const walkers = (sim: Sim): Mob[] => { const c = sim.realms[0].mobs.list.find((m) => m.active && m.camp)?.camp; return c?.walk ? c.walk.ids.map((id) => sim.realms[0].mobs.byId(id)!).filter(Boolean) : []; };
function follow(sim: Sim, a: SimPlayer, to: [number, number], secs: number): void {
  for (let i = 0; i < secs * 60; i++) { a.lastMoveTick = sim.tick; a.stalled = false; a.body.teleport(to[0], a.body.y, to[1]); sim.step(); }
}

test('at sand notch 4 by day two of a fire\'s people walk with the player, strike a feeder near them, and break a nest', () => {
  const { sim, a, fx, fy, fz, body, said } = walkRig();
  assert.equal(walkMsg(sim, a, { t: 'walk', id: body.id }), true);
  assert.equal(walkers(sim).length, 2, 'two bodies');
  assert.ok(said.includes('fire.say:walk'));
  // the player walks 20 strides off; they follow at 3 to 6
  const to: [number, number] = [fx + 28, fz];
  follow(sim, a, to, 12);
  for (const m of walkers(sim)) assert.ok(Math.hypot(m.x - to[0], m.z - to[1]) < 8, `a walker ${Math.hypot(m.x - to[0], m.z - to[1]).toFixed(1)} from the player`);
  // a thornling near the player is struck
  const t = sim.realms[0].mobs.spawn('thornling', to[0] + 4, fy, to[1] + 1)!;
  const hp = t.hp;
  follow(sim, a, to, 6);
  assert.ok(!t.active || t.hp < hp, 'the thornling struck');
  // a nest within 8 is broken in about 4 s
  sim.realms[0].setBlock(Math.floor(to[0]) + 5, Math.floor(fy), Math.floor(to[1]), B.brood_nest);
  follow(sim, a, to, 9);
  assert.equal(sim.realms[0].getBlock(Math.floor(to[0]) + 5, Math.floor(fy), Math.floor(to[1])), 0, 'the nest broken');
  assert.equal(sim.shared.standing!.s, 805, 'and the sand people count it');
  // at dusk they go home
  sim.shared.clock = Math.floor(sim.shared.clock) + 0.499;
  follow(sim, a, to, 2);
  assert.equal(walkers(sim).length, 0, 'gone home at dusk');
  assert.ok(said.includes('fire.say:walk_home'));
});

test('they stop short of a gate, and go home when the player puts out a small feeder', () => {
  const { sim, a, fx, fy, fz, body } = walkRig();
  assert.equal(walkMsg(sim, a, { t: 'walk', id: body.id }), true);
  const gx = Math.floor(fx) + 16, gz = Math.floor(fz);
  sim.shared.gates.push({ kind: 1, dim: 0, x: gx, y: Math.floor(fy), z: gz, alongX: false });
  // the player walks through the frame and stands beyond it; the walkers never come within 2.5 strides of it
  let least = Infinity;
  for (let i = 0; i < 12 * 60; i++) {
    a.lastMoveTick = sim.tick; a.body.teleport(gx + (i < 360 ? -6 + i / 30 : 6), a.body.y, gz + 0.5); sim.step();
    for (const m of walkers(sim)) least = Math.min(least, Math.hypot(m.x - gx - 0.5, m.z - gz - 0.5));
  }
  assert.ok(least >= 2.5, `a walker came ${least.toFixed(1)} from the gate`);
  assert.equal(walkers(sim).length, 2, 'still walking with the player');
  const w = sim.realms[0].mobs.spawn('m_wisp', a.body.x, a.body.y + 1, a.body.z)!;
  w.owner = a.id;
  follow(sim, a, [gx + 6, gz + 0.5], 2);
  assert.equal(walkers(sim).length, 0, 'gone home');
});

test('refused by night, with a small feeder out, with a staff held, and a second time that day, also after a restart', () => {
  const night = walkRig(0.6);
  assert.equal(walkMsg(night.sim, night.a, { t: 'walk', id: night.body.id }), false, 'by night');
  const { sim, a, body, said } = walkRig();
  const w = sim.realms[0].mobs.spawn('m_wisp', a.body.x, a.body.y + 1, a.body.z)!;
  w.owner = a.id;
  assert.equal(walkMsg(sim, a, { t: 'walk', id: body.id }), false, 'a small feeder out');
  assert.ok(said.includes('fire.say:walk_refused'));
  sim.realms[0].mobs.remove(w);
  a.inv.slots[a.inv.sel] = { k: 'iron_staff', n: 1 };
  assert.equal(walkMsg(sim, a, { t: 'walk', id: body.id }), false, 'a staff held');
  a.inv.slots[a.inv.sel] = null;
  const low = walkRig(); standingCheat(low.sim, ['standing', 's', '500']);
  assert.equal(walkMsg(low.sim, low.a, { t: 'walk', id: low.body.id }), false, 'below notch 4');
  a.body.teleport(body.x + 2, body.y, body.z);
  assert.equal(walkMsg(sim, a, { t: 'walk', id: body.id }), true);
  body.camp!.walk = null;
  a.body.teleport(body.x + 2, body.y, body.z);
  assert.equal(walkMsg(sim, a, { t: 'walk', id: body.id }), false, 'a second time that day');
  // a restart: the walk of the day is in the save
  const saved = sim.exportShared();
  assert.deepEqual(Object.values(saved.fireWalk ?? {}).map((r) => r.a), [0]);
  const again = walkRig();
  again.sim.shared.fireWalk = JSON.parse(JSON.stringify(saved.fireWalk));
  again.a.body.teleport(again.body.x + 2, again.body.y, again.body.z);
  assert.equal(walkMsg(again.sim, again.a, { t: 'walk', id: again.body.id }), false, 'after a restart');
});

test('a refusal names its own cause, over the head and in the window, and the window counts only the player\'s own feeder', () => {
  const [feederLine, staffLine] = txLines('fire.say:walk_refused');
  const { sim, a, body } = walkRig();
  const lines: string[] = [];
  const emit = sim.sink.emit.bind(sim.sink);
  sim.sink.emit = (to, ev) => { if (ev[0] === 'sy') lines.push(peopleLine(ev[2] as string, ev[3] as number)!); emit(to, ev); };
  a.inv.slots[a.inv.sel] = { k: 'iron_staff', n: 1 };
  for (let i = 0; i < 12; i++) assert.equal(walkMsg(sim, a, { t: 'walk', id: body.id }), false);
  assert.deepEqual([...new Set(lines)], [staffLine], 'a staff in hand: only the staff line');
  lines.length = 0;
  a.inv.slots[a.inv.sel] = null;
  const w = sim.realms[0].mobs.spawn('m_wisp', a.body.x, a.body.y + 1, a.body.z)!;
  w.owner = a.id;
  for (let i = 0; i < 12; i++) assert.equal(walkMsg(sim, a, { t: 'walk', id: body.id }), false);
  assert.deepEqual([...new Set(lines)], [feederLine], 'a small feeder out: only the feeder line');
  const m = rpgEmpty() as unknown as RpgMirror, inv = new Inventory(), flags = new Set(['notch:s.2', 'notch:s.4']);
  const raider = { active: true, id: 7, x: 1, z: 0, def: { key: 'ashen_raider', ai: 'mob' } };
  const crewFeeder = { active: true, id: 8, x: 0.5, z: 0.5, def: { key: 'm_wisp', ai: 'minion' } };
  const staffShop = fireShop(m, inv, flags, 'fire', fireAt(0.25, 0, 0, 'iron_staff', false, [raider]))!;
  assert.equal(staffShop.why, staffLine, 'the window names the staff');
  assert.equal(staffShop.walk, false);
  const crewShop = fireShop(m, inv, flags, 'fire', fireAt(0.25, 0, 0, null, false, [raider, crewFeeder]))!;
  assert.equal(crewShop.why, null, 'a crewmate\'s small feeder beside the player refuses nothing');
  assert.equal(crewShop.walk, true);
  const ownShop = fireShop(m, inv, flags, 'fire', fireAt(0.25, 0, 0, 'iron_staff', true, [raider]))!;
  assert.equal(ownShop.why, feederLine, 'the player\'s own feeder out: the feeder line, the host\'s first test');
});
