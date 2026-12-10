// Unit tests for Phase 3: 12 Signature Weapon Archetypes & Relic Fusions (cleave, fissure waves,
// boomerang return, 5-arrow volley, wall ricochet, gravity vortex, chain lightning, summoner command whips)
// and Meteor Dive-Slam physics + server anti-cheat validation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ARCHETYPE_LIST } from '../../src/data/archetypes';
import { B } from '../../src/data/blocks';
import { item } from '../../src/data/items';
import { wingOf } from '../../src/data/mobility';
import { RECIPES } from '../../src/data/recipes';
import { MS_LOOSE } from '../../src/data/states';
import { MV_GROUND, MV_SLAM } from '../../src/net/protocol';
import { encodeMove } from '../../src/net/snapshot';
import { attack, fire } from '../../src/sim/actions';
import { type InputState, PlayerBody } from '../../src/sim/body';
import { STEP } from '../../src/sim/clock';
import type { ChunkSource } from '../../src/sim/chunksource';
import type { Fx, Sink } from '../../src/sim/fx';
import { handleMove } from '../../src/sim/movement';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { sendTp } from '../../src/sim/travel';
import { type BlockEnt, EditMaps, type VoxelRead } from '../../src/sim/voxels';

const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };
function testStore(floorY = 10, wallX?: number): RealmStore {
  return {
    onChange: null,
    getBlock: (x, y) => {
      if (y >= 0 && y <= floorY) return B.stone;
      if (wallX !== undefined && x === wallX && y <= floorY + 20) return B.stone;
      return 0;
    },
    ready: () => true,
    topY: () => floorY,
    biomeAt: () => 0,
    setBlock: () => true,
    getEnt: (): BlockEnt | null => null,
    setEnt: (): BlockEnt | null => null,
    removeEnt() {},
    sky: () => 15,
    block: () => 0,
    chunkEnts: () => null,
    areaReady: () => true,
    touch() {},
  };
}
function flatWorld(floorY = 10): VoxelRead {
  return { ready: () => true, topY: () => floorY, biomeAt: () => 0, getBlock: (_x, y) => (y <= floorY ? B.stone : 0) };
}
function makeInput(held: Set<string>, hits: Set<string> = new Set()): InputState {
  return {
    down: (c) => held.has(c),
    hit: (c) => { if (hits.has(c)) { hits.delete(c); return true; } return false; },
  };
}
const worldRecord = (): WorldRecord => ({
  format: 2, id: 'w', name: 'Test', seed: 11, seedText: '11', created: 0, played: 0, owner: 'local', palettes: [], names: {},
  state: { clock: 0.2, tick: 1000, rnd: 4242, flags: [], quest: 0, events: { a: null, k: 0, g: 0, l: -10 }, homes: [], worldSpawn: [0, 0], gates: [], summons: [], owed: {} },
});

function setupSim(wallX?: number) {
  const fx: Fx[] = [];
  const store = testStore(10, wallX);
  const sink: Sink = { emit(_to, e) { fx.push(e); }, send() {}, broadcast() {} };
  const sim = new Sim(worldRecord(), { cheats: true, maxPlayers: 8, solo: false, manual: true }, {
    sink, chunks: NO_SOURCE, edits: new EditMaps(new MemStorage(), []), store: () => store, log() {}, requestSave() {},
  });
  const p = sim.join('p1', 'Tester', null, false);
  p.loading = false; p.clientReady = true; p.arriving = -1;
  p.body.teleport(0.5, 11, 0.5);
  sendTp(sim, p, false);
  p.grounded = true; p.fallPeak = 11; p.riseY = 11; p.riseTick = sim.tick;
  p.stats.mana = 200; p.stats.maxMana = 200;
  return { sim, p, realm: sim.realms[0], fx };
}

test('all 23 signature weapon archetypes exist as craftable weapons with recipes', () => {
  assert.equal(ARCHETYPE_LIST.length, 23);
  for (const a of ARCHETYPE_LIST) {
    const d = item(a.key);
    assert.ok(d.weapon, `${a.key} must be a weapon`);
    assert.ok(RECIPES.some((r) => r.out === a.key), `${a.key} must have a recipe`);
  }
});

test('Seam-Breaker cleaves nearby hostiles and fires a loosening fissure wave', () => {
  const { sim, p, realm } = setupSim();
  p.inv.slots[0] = { k: 'seam_breaker', n: 1 };
  p.inv.sel = 0; p.stats.recompute(p.inv);

  const m1 = realm.mobs.spawn('stonegnawer', 0.5, 11, -2.5)!;
  const m2 = realm.mobs.spawn('stonegnawer', 2.2, 11, -3.0)!;
  const m3 = realm.mobs.spawn('stonegnawer', 0.5, 11, -10.5)!;
  m3.hp = m3.maxHp = 200;
  const hp2Before = m2.hp, hp3Before = m3.hp;

  assert.equal(attack(sim, p, m1.id, 0, -1), true);
  assert.ok(m2.hp < hp2Before, 'nearby mob should take cleave AoE damage');
  assert.ok(realm.proj.alive >= 1, 'Seam-Breaker should launch a fissure wave projectile');

  // Tick projectiles so the fissure wave travels to m3 and loosens it
  for (let i = 0; i < 40; i++) realm.proj.tick(STEP);
  assert.ok(m3.hp < hp3Before, 'distant mob in line should be hit by fissure wave');
  assert.ok((m3.st & MS_LOOSE) !== 0, 'fissure wave should apply MS_LOOSE');
});

test('Gale Greatbow fires a 5-arrow fan from 1 arrow and Dune Chakram returns without arrows', () => {
  const { sim, p, realm } = setupSim();
  // Gale Greatbow: 1 arrow -> 5 projectiles
  p.inv.slots[0] = { k: 'gale_greatbow', n: 1 };
  p.inv.slots[1] = { k: 'arrow', n: 3 };
  p.inv.sel = 0; p.stats.recompute(p.inv);
  assert.equal(fire(sim, p, 0.5, 12.6, 0.5, 0, 0, -1), 1);
  assert.equal(realm.proj.alive, 5, 'Gale Greatbow must fire a 5-arrow fan');
  assert.equal(p.inv.slots[1]!.n, 2, 'Gale Greatbow must only consume 1 arrow');
  realm.proj.clear();

  // Dune Chakram: no arrows needed, flies out then reverses velocity back toward shooter
  p.inv.slots[0] = { k: 'sand_chakram', n: 1 };
  p.inv.slots[1] = null;
  p.inv.sel = 0; p.stats.recompute(p.inv);
  assert.equal(fire(sim, p, 0.5, 12.6, 0.5, 1, 0, 0), 1);
  assert.equal(realm.proj.alive, 1);
  const disc = realm.proj.list.find((q) => q.active)!;
  assert.ok(disc.vx > 0, 'chakram starts flying outward along +X');
  for (let i = 0; i < 40 && disc.active; i++) realm.proj.tick(STEP);
  assert.ok(disc.returning, 'chakram must enter returning phase');
  assert.ok(disc.vx < 0, 'returning chakram must reverse velocity back toward player');
});

test('Prism Crossbow ricochets off solid walls and boosts damage per bounce', () => {
  const { sim, p, realm } = setupSim(6); // solid stone wall at x = 6
  p.inv.slots[0] = { k: 'prism_crossbow', n: 1 };
  p.inv.slots[1] = { k: 'prism_arrow', n: 5 };
  p.inv.sel = 0; p.stats.recompute(p.inv);

  assert.equal(fire(sim, p, 1.5, 12.6, 0.5, 1, 0, 0), 1);
  const bolt = realm.proj.list.find((q) => q.active)!;
  const startDmg = bolt.dmg;
  assert.equal(bolt.bounces, 3);
  for (let i = 0; i < 12; i++) realm.proj.tick(STEP);
  assert.equal(bolt.active, true, 'bolt must survive wall impact via ricochet');
  assert.equal(bolt.bounces, 2, 'ricochet decrements remaining bounces');
  assert.ok(bolt.vx < 0, 'ricochet must reflect X velocity off X-wall');
  assert.ok(bolt.dmg > startDmg * 1.15, 'ricochet must boost bolt damage by +20%');
});

test('Spore Vortex Staff pulls mobs inward and Tempest Arc Focus chains lightning across packs', () => {
  const { sim, p, realm } = setupSim();
  // Spore Vortex Staff
  p.inv.slots[0] = { k: 'spore_well_staff', n: 1 };
  p.inv.sel = 0; p.stats.recompute(p.inv);
  const mA = realm.mobs.spawn('stonegnawer', 0.5, 11, -5.0)!;
  const mB = realm.mobs.spawn('stonegnawer', 4.0, 11, -5.0)!;
  const bHp0 = mB.hp;
  assert.equal(fire(sim, p, 0.5, 12.0, 0.5, 0, -0.1, -1), 1);
  for (let i = 0; i < 30; i++) realm.proj.tick(STEP);
  assert.ok(mB.vx < -1, `vortex should pull mB toward impact (vx=${mB.vx.toFixed(2)})`);
  assert.ok(mB.hp < bHp0, 'vortex detonation should splash nearby mob');
  assert.ok((mB.st & MS_LOOSE) !== 0, 'vortex should loosen pulled foes');
  realm.mobs.remove(mA); realm.mobs.remove(mB);

  // Tempest Arc Focus: hits first target and chains to 2 nearby hostiles
  p.inv.slots[0] = { k: 'tempest_arc_focus', n: 1 };
  p.inv.sel = 0; p.stats.recompute(p.inv);
  const c1 = realm.mobs.spawn('stonegnawer', 0.5, 11, -5.0)!;
  const c2 = realm.mobs.spawn('stonegnawer', 4.5, 11, -5.0)!;
  const c3 = realm.mobs.spawn('stonegnawer', 8.5, 11, -5.0)!;
  const hp2 = c2.hp, hp3 = c3.hp;
  assert.equal(fire(sim, p, 0.5, 12.0, 0.5, 0, -0.05, -1), 1);
  for (let i = 0; i < 20; i++) realm.proj.tick(STEP);
  assert.ok(c2.hp < hp2 && c3.hp < hp3, 'chain lightning must arc across nearby hostiles');
});

test('Thorn Lash marks target so minions prioritize it and deal bonus damage', () => {
  const { sim, p, realm } = setupSim();
  p.inv.slots[0] = { k: 'thorn_lash', n: 1 };
  p.inv.sel = 0; p.stats.recompute(p.inv);

  const near = realm.mobs.spawn('stonegnawer', 2.0, 11, 0.5)!;
  const marked = realm.mobs.spawn('stonegnawer', 0.5, 11, -4.2)!;
  const minion = realm.mobs.spawn('m_wisp', 0.5, 12.5, -2.0)!;
  minion.owner = p.id; minion.minionDmg = 10;

  assert.equal(attack(sim, p, marked.id, 0, -1), true);
  assert.equal(marked.markBy, p.id);
  assert.ok(marked.markT > 5 && marked.markBonus >= 0.35);

  realm.mobs.tick(STEP);
  assert.equal(minion.target, marked, 'minion must switch target to whip-marked hostile over closer hostile');
  assert.ok(near.active);
});

test('Meteor Dive-Slam plunges with wings and passes server validation to deal radial AoE shockwave', () => {
  // Body physics check
  const w = flatWorld(10);
  const b = new PlayerBody();
  b.wing = wingOf('solar_cairn_wings');
  b.teleport(0.5, 22, 0.5);
  const held = new Set<string>(), hits = new Set<string>(['KeyX']);
  const inp = makeInput(held, hits);
  let slammedH = 0;
  for (let i = 0; i < 60; i++) {
    b.tick(STEP, inp, w, i * STEP);
    if (b.slammed > 0) { slammedH = b.slammed; break; }
  }
  assert.ok(slammedH >= 8, `dive-slam should report drop height on landing (got ${slammedH.toFixed(1)})`);
  assert.equal(b.diving, false);

  // Server validation: without wings MV_SLAM does nothing; with wings and real drop it deals radial weight AoE
  const { sim, p, realm } = setupSim();
  const foe = realm.mobs.spawn('stonegnawer', 2.5, 11, 0.5)!;
  const hp0 = foe.hp;
  // Elevate player without wings and land with MV_SLAM -> no slam AoE
  p.body.teleport(0.5, 18, 0.5); sendTp(sim, p, false);
  p.grounded = false; p.fallPeak = 18;
  sim.tick += 20;
  handleMove(sim, p, encodeMove({ seq: 1, tp: p.tp, x: 0.5, y: 11, z: 0.5, vx: 0, vy: -26, vz: 0, yaw: 0, pitch: 0, flags: MV_GROUND | MV_SLAM }));
  assert.equal(foe.hp, hp0, 'MV_SLAM without equipped wings must not deal slam damage');

  // Now equip wings, drop from height, land with MV_SLAM -> shockwave hits foe!
  p.inv.acc[0] = { k: 'stormplume_wings', n: 1 };
  p.stats.recompute(p.inv);
  p.body.teleport(0.5, 19, 0.5); sendTp(sim, p, false);
  p.grounded = false; p.fallPeak = 19;
  sim.tick += 20;
  const res = handleMove(sim, p, encodeMove({ seq: 2, tp: p.tp, x: 0.5, y: 11, z: 0.5, vx: 0, vy: -26, vz: 0, yaw: 0, pitch: 0, flags: MV_GROUND | MV_SLAM }));
  assert.equal(res, 'ok');
  assert.ok(foe.hp < hp0, 'validated Meteor Dive-Slam must deal shockwave damage to nearby hostiles');
});

test('3-hit melee combo cadence advances comboStep and deals 1.25x finisher damage on beat 3', () => {
  const { sim, p, realm } = setupSim();
  p.inv.slots[0] = { k: 'iron_sword', n: 1 };
  p.inv.sel = 0; p.stats.recompute(p.inv);
  p.stats.d.crit = 0; // disable random crits for clean comparison
  const dummy = realm.mobs.spawn('stonegnawer', 0.5, 11, -2.5)!;
  dummy.hp = dummy.maxHp = 500;

  const hp0 = dummy.hp;
  attack(sim, p, dummy.id, 0, -1);
  assert.equal(p.comboStep, 0);
  const d1 = hp0 - dummy.hp;

  sim.tick += 20;
  attack(sim, p, dummy.id, 0, -1);
  assert.equal(p.comboStep, 1);

  sim.tick += 20;
  const hp2 = dummy.hp;
  attack(sim, p, dummy.id, 0, -1);
  assert.equal(p.comboStep, 2);
  const d3 = hp2 - dummy.hp;
  assert.ok(d3 > d1 * 1.05, `beat 3 finisher (${d3}) should out-damage beat 1 (${d1})`);
});

test('Grand Endgame Apex Fusions fire multi-mechanic attacks (ricochet fan, vortex+chain nova, healing lash)', () => {
  const { sim, p, realm } = setupSim(7);
  // Sky-Weaver Greatbow: 5 wall-ricocheting prismray bolts from 1 arrow
  p.inv.slots[0] = { k: 'sky_weaver_bow', n: 1 };
  p.inv.slots[1] = { k: 'prism_arrow', n: 5 };
  p.inv.sel = 0; p.stats.recompute(p.inv);
  assert.equal(fire(sim, p, 1.5, 12.2, 0.5, 1, 0, 0), 1);
  assert.equal(realm.proj.alive, 5, 'Sky-Weaver Greatbow must fire 5 prism bolts');
  assert.ok(realm.proj.list.filter((q) => q.active).every((q) => q.bounces === 2), 'each bolt must have 2 wall ricochets');
  realm.proj.clear();

  // Astral Nova Conduit: vortex pull + chain lightning in one shot
  p.inv.slots[0] = { k: 'nova_conduit', n: 1 };
  p.inv.sel = 0; p.stats.recompute(p.inv);
  const n1 = realm.mobs.spawn('stonegnawer', 0.5, 11, -5.0)!;
  const n2 = realm.mobs.spawn('stonegnawer', 4.5, 11, -5.0)!;
  n1.hp = n1.maxHp = 500; n2.hp = n2.maxHp = 500;
  assert.equal(fire(sim, p, 0.5, 11.8, 0.5, 0, -0.04, -1), 1);
  for (let i = 0; i < 20; i++) realm.proj.tick(STEP);
  assert.ok(n2.hp < 500, 'Astral Nova Conduit must chain lightning and vortex-splash nearby foes');

  // Sovereign Lash: marks target for +75% minion bonus, launches twin cairn stars, and heals bearer
  p.inv.slots[0] = { k: 'sovereign_lash', n: 1 };
  p.inv.sel = 0; p.stats.recompute(p.inv);
  p.stats.hp = 60;
  assert.equal(attack(sim, p, n1.id, 0, -1), true);
  assert.equal(n1.markBonus, 0.75);
  assert.ok(p.stats.hp > 60, 'Sovereign Lash must siphon heal on mark');
  assert.ok(realm.proj.alive >= 2, 'Sovereign Lash must launch twin cairnstar waves');
});
