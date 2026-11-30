// Plan A.3 `fire_ring`, *Who is there* and *What they do about a peopl*: the people the host keeps at a fire, who go for
// nobody until a player strikes one of them or sets a thing that draws inside their light, drive that player out past
// 30 strides and go back, drive the same player out again before the next dawn, speak once to a player who comes near,
// answer fuel dropped in the ring, and are back after the next dawn when killed; and the Angār over the fire at night.
import assert from 'node:assert/strict';
import test from 'node:test';
import { GEN, SEA } from '../../src/core/constants';
import { B } from '../../src/data/blocks';
import { placeCell } from '../../src/sim/actions';
import type { ChunkSource } from '../../src/sim/chunksource';
import type { Fx, Sink } from '../../src/sim/fx';
import type { Mob } from '../../src/sim/mobs';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';
import { locate } from '../../src/world/gen/structures';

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
function rig(clock = 0.3): { sim: Sim; said: [string, number][]; fire: [number, number, number] } {
  const said: [string, number][] = [], store = new Flat();
  const sink: Sink = { emit(_to, ev: Fx) { if (ev[0] === 'sy') said.push([ev[2], ev[1]]); }, send() {}, broadcast() {} };
  const world: WorldRecord = {
    format: 2, id: 'w', name: 'Test', seed: SEED, seedText: String(SEED), created: 0, played: 0, gen: GEN, owner: null, palettes: [], names: {},
    state: { clock, tick: 0, rnd: 1, flags: [], quest: 0, events: { a: null, k: 0, g: 0, l: -10 }, homes: [], worldSpawn: [0, 0], gates: [], summons: [], owed: {} },
  };
  const sim = new Sim(world, { cheats: true, maxPlayers: 8, solo: false, manual: true }, { sink, chunks: NO_SOURCE, edits: new EditMaps(new MemStorage(), []), store: () => store, log() {}, requestSave() {} });
  for (const r of sim.realms) { r.mobs.hostileCap = 0; r.mobs.passiveCap = 0; }
  const sp = sim.climate.spawn, o = locate('fire_ring', sp[0], sp[1], SEED, sim.climate, GEN)!;
  return { sim, said, fire: [o[0], SEA, o[2]] };
}
function stand(sim: Sim, id: string, x: number, z: number): void {
  const p = sim.players.get(id) ?? sim.join(id, id, null, false);
  p.loading = false; p.arriving = -1; p.clientReady = true; p.body.teleport(x, SEA, z);
}
/** Steps of the simulation, the players kept from going away. */
function run(sim: Sim, n: number, pos?: Map<string, [number, number]>): void {
  for (let i = 0; i < n; i++) {
    for (const p of sim.players.values()) { p.lastMoveTick = sim.tick; p.stalled = false; const q = pos?.get(p.id); if (q) p.body.teleport(q[0], SEA, q[1]); }
    sim.step();
  }
}
const people = (sim: Sim): Mob[] => sim.realms[0].mobs.list.filter((m) => m.active && m.camp);

test('the people of a fire are there while a player is near, go for nobody, and drive out who strikes one', () => {
  const { sim, said, fire: [fx, , fz] } = rig();
  const at = new Map<string, [number, number]>([['a', [fx + 20, fz]]]);
  stand(sim, 'a', fx + 20, fz);
  run(sim, 120, at);
  const l = people(sim);
  assert.ok(l.length >= 4 && l.length <= 6, `${l.length} people`);
  assert.equal(l.filter((m) => m.def.key === 'ashen_hexer').length, 1, 'one of them a hexer');
  assert.ok(l.every((m) => m.def.key === 'ashen_raider' || m.def.key === 'ashen_hexer'));
  // a player who walks in among them is met with one line, and nobody goes for them
  at.set('a', [fx + 5, fz]);
  run(sim, 60 * 20, at);
  assert.deepEqual(said.map((s) => s[0]), ['fire.say:before'], 'one line on coming near');
  assert.ok(people(sim).every((m) => m.tp === null), 'nobody goes for a player who does nothing');
  assert.equal(sim.players.get('a')!.hurtTick, -1e9, 'and nobody strikes them');
  assert.ok(people(sim).every((m) => Math.hypot(m.x - fx, m.z - fz) <= 32), 'they keep to the sand round the fire');
  // a blow turns every one of them on that player, and they let go once the player is 30 strides out
  const p = sim.players.get('a')!, one = people(sim)[0];
  sim.realms[0].mobs.hurt(one, 1, 0, 0, 0, false, p);
  run(sim, 30, at);
  assert.ok(said.some((s) => s[0] === 'fire.say:struck'), 'one says why');
  assert.ok(people(sim).every((m) => m.tp === p), 'every one of them is after the player');
  stand(sim, 'b', fx + 6, fz + 2);
  at.set('b', [fx + 6, fz + 2]);
  run(sim, 30, at);
  assert.ok(people(sim).every((m) => m.tp !== sim.players.get('b')), 'and none goes for another player who did nothing');
  at.set('a', [fx + 34, fz]);
  run(sim, 120, at);
  assert.ok(people(sim).every((m) => m.tp === null), 'out past 30 strides they let go');
  // back within 16 before the next dawn, driven out again
  at.set('a', [fx + 12, fz]);
  run(sim, 90, at);
  assert.ok(people(sim).every((m) => m.tp === p), 'driven out again before the dawn');
});

test('a thing that draws set inside the light turns them; fuel dropped in the ring is answered; the killed come back at dawn', () => {
  const { sim, said, fire: [fx, , fz] } = rig();
  const at = new Map<string, [number, number]>([['a', [fx + 7, fz]]]);
  stand(sim, 'a', fx + 7, fz);
  run(sim, 120, at);
  const p = sim.players.get('a')!;
  // a block that does not draw turns nobody; a chest does
  sim.realms[0].store.setBlock(fx + 8, SEA, fz, B.stone);
  p.inv.add({ k: 'cobble', n: 1 }); p.inv.sel = p.inv.slots.findIndex((s) => s?.k === 'cobble');
  placeCell(sim, p, fx + 8, SEA + 1, fz, B.cobble);
  run(sim, 30, at);
  assert.ok(people(sim).every((m) => m.tp === null), 'rubble set inside the light turns nobody');
  p.inv.add({ k: 'chest', n: 1 }); p.inv.sel = p.inv.slots.findIndex((s) => s?.k === 'chest');
  assert.equal(placeCell(sim, p, fx + 8, SEA + 2, fz, B.chest), true);
  run(sim, 30, at);
  assert.ok(people(sim).every((m) => m.tp === p), 'a chest set inside the light turns them all');
  at.set('a', [fx + 40, fz]);
  run(sim, 120, at);
  // fuel dropped inside the ring is answered, and nothing else follows
  p.body.teleport(fx + 10, SEA, fz);
  sim.fires.dropped(p, 'cobble');
  assert.ok(!said.some((s) => s[0] === 'fire.say:fuel'), 'rubble is not fuel');
  sim.fires.dropped(p, 'oak_log');
  assert.ok(said.some((s) => s[0] === 'fire.say:fuel'), 'wood dropped in the ring is answered');
  // the killed are gone until the next dawn
  const before = people(sim).length, dead = people(sim)[0];
  sim.realms[0].mobs.hurt(dead, 1e6, 0, 0, 0, false, p);
  at.set('a', [fx + 40, fz]);
  run(sim, 180, at);
  assert.equal(people(sim).length, before - 1, 'one fewer until the dawn');
  sim.shared.clock = Math.floor(sim.shared.clock) + 0.8; run(sim, 120, at);
  sim.shared.clock = Math.floor(sim.shared.clock) + 1.3; run(sim, 180, at);
  assert.equal(people(sim).length, before, 'back after the dawn');
  at.set('a', [fx + 12, fz]);
  run(sim, 90, at);
  assert.ok(people(sim).every((m) => m.tp === null), 'and the drive is over with the night');
});

test('at night one Angār comes up out on the sand and hangs over the fire', () => {
  const { sim, fire: [fx, , fz] } = rig(0.8);
  assert.ok(sim.isNight());
  const at = new Map<string, [number, number]>([['a', [fx + 60, fz]]]);
  stand(sim, 'a', fx + 60, fz);
  run(sim, 120, at);
  const w = sim.realms[0].mobs.list.filter((m) => m.active && m.hang);
  assert.equal(w.length, 1, 'one Angār');
  assert.equal(w[0].def.key, 'cinder_wisp');
  run(sim, 60 * 20, at);
  if (w[0].active) assert.ok(Math.hypot(w[0].x - fx - 0.5, w[0].z - fz - 0.5) < 3 && w[0].tp === null, 'it hangs over the fire');
  run(sim, 60 * 10, at);
  assert.equal(sim.realms[0].mobs.list.filter((m) => m.active && m.hang).length <= 1, true, 'and only one comes up that night');
});
