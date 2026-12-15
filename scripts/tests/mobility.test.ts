// Unit tests for Active Mobility Artifacts: 6 Wing Tiers (flight + slow-fall glide + hover + anti-cheat),
// Active Dash (burst + cooldown + i-frame dodge + anti-cheat), and Grappling Hook (latch + reel + slingshot).
import test from 'node:test';
import assert from 'node:assert/strict';
import { B } from '../../src/data/blocks';
import { item } from '../../src/data/items';
import { DASH_LIST, GRAPPLE_LIST, WING_LIST, dashOf, grappleOf, wingOf } from '../../src/data/mobility';
import { RECIPES } from '../../src/data/recipes';
import { MV_DASH, MV_GLIDE, MV_GROUND, MV_HOOK, MV_PARRY } from '../../src/net/protocol';
import { encodeMove } from '../../src/net/snapshot';
import { type InputState, PlayerBody } from '../../src/sim/body';
import { STEP } from '../../src/sim/clock';
import { handleMove } from '../../src/sim/movement';
import { hurtPlayer } from '../../src/sim/player';
import type { ChunkSource } from '../../src/sim/chunksource';
import type { Fx, Sink } from '../../src/sim/fx';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { sendTp } from '../../src/sim/travel';
import { type BlockEnt, EditMaps, type VoxelRead } from '../../src/sim/voxels';

function flatWorld(floorY = 10, wallX?: number): VoxelRead {
  return {
    ready: () => true,
    topY: () => floorY,
    biomeAt: () => 0,
    getBlock: (x, y) => {
      if (y <= floorY) return B.stone;
      if (wallX !== undefined && x === wallX && y <= floorY + 25) return B.stone;
      return 0;
    },
  };
}

const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };
function flatStore(floorY = 10): RealmStore {
  return {
    onChange: null,
    getBlock: (_x, y) => (y >= 0 && y <= floorY ? B.stone : 0),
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
const worldRecord = (): WorldRecord => ({
  format: 2, id: 'w', name: 'Test', seed: 7, seedText: '7', created: 0, played: 0, owner: 'local', palettes: [], names: {},
  state: { clock: 0.2, tick: 1000, rnd: 12345, flags: [], quest: 0, events: { a: null, k: 0, g: 0, l: -10 }, homes: [], worldSpawn: [0, 0], gates: [], summons: [], owed: {} },
});

function makeInput(held: Set<string>, hits: Set<string> = new Set()): InputState {
  return {
    down: (c) => held.has(c),
    hit: (c) => { if (hits.has(c)) { hits.delete(c); return true; } return false; },
  };
}

test('all 6 wing tiers, 3 dash sashes, and 2 grapple hooks exist as craftable accessories', () => {
  assert.equal(WING_LIST.length, 6);
  assert.equal(DASH_LIST.length, 3);
  assert.equal(GRAPPLE_LIST.length, 2);
  for (const w of WING_LIST) {
    assert.ok(item(w.key).acc, `${w.key} must be an accessory`);
    assert.ok(RECIPES.some((r) => r.out === w.key), `${w.key} must have a recipe`);
  }
  for (const d of DASH_LIST) {
    assert.ok(item(d.key).acc, `${d.key} must be an accessory`);
    assert.ok(RECIPES.some((r) => r.out === d.key), `${d.key} must have a recipe`);
  }
  for (const g of GRAPPLE_LIST) {
    assert.ok(item(g.key).acc, `${g.key} must be an accessory`);
    assert.ok(RECIPES.some((r) => r.out === g.key), `${g.key} must have a recipe`);
  }
  // Flight time scales strictly upward across the 6 wing tiers
  for (let i = 1; i < WING_LIST.length; i++) {
    assert.ok(WING_LIST[i].time > WING_LIST[i - 1].time, `tier ${i + 1} wing should fly longer than tier ${i}`);
  }
});

test('wings provide powered midair flight, automatic slow-fall glide when fuel runs out, and recharge on landing', () => {
  const w = flatWorld(10);
  const b = new PlayerBody();
  b.wing = wingOf('stormplume_wings');
  b.teleport(0.5, 11, 0.5);
  const held = new Set<string>(), hits = new Set<string>();
  const inp = makeInput(held, hits);

  // Settle on ground to fill wing fuel
  b.tick(STEP, inp, w, 0);
  assert.equal(b.onGround, true);
  assert.equal(b.wingFuel, b.wing!.time);

  // Jump and hold Space to climb on wings
  held.add('Space'); hits.add('Space');
  let maxY = b.y, sawFlap = false, sawGlide = false;
  for (let i = 1; i <= 280; i++) {
    b.tick(STEP, inp, w, i * STEP);
    if (b.y > maxY) maxY = b.y;
    if (b.gliding === 2) sawFlap = true;
    if (b.gliding === 1) sawGlide = true;
  }
  assert.ok(sawFlap, 'should enter active wing flapping');
  assert.ok(maxY > 25, `stormplume wings should climb high (reached y=${maxY.toFixed(1)})`);
  assert.ok(sawGlide, 'should switch to slow-fall glide after fuel depletes');
  assert.ok(b.vy >= b.wing!.glideVy - 0.5, `glide should clamp descent speed (vy=${b.vy.toFixed(2)})`);

  // Release Space to land and verify fuel recharges cleanly
  held.clear();
  for (let i = 0; i < 300 && !b.onGround; i++) b.tick(STEP, inp, w, 5 + i * STEP);
  assert.equal(b.onGround, true);
  assert.equal(b.wingFuel, b.wing!.time);
});

test('the keys of the body: V parries and C dashes; G is the interface\'s and reaches neither', () => {
  const w = flatWorld(10);
  const body = (hit: string): PlayerBody => {
    const b = new PlayerBody();
    b.dash = dashOf('grit_sash');
    b.teleport(0.5, 11, 0.5);
    b.tick(STEP, makeInput(new Set<string>(['KeyW']), new Set<string>([hit])), w, 0);
    return b;
  };
  assert.deepEqual([body('KeyV').parried, body('KeyV').dashed], [true, false], 'V parries and does not dash');
  assert.deepEqual([body('KeyC').parried, body('KeyC').dashed], [false, true], 'C dashes and does not parry');
  assert.deepEqual([body('KeyG').parried, body('KeyG').dashed], [false, false], 'G opens the Guide: the body does nothing with it');
});

test('active dash bursts forward on KeyC with cooldown and server anti-cheat grants i-frames', () => {
  const w = flatWorld(10);
  const b = new PlayerBody();
  b.dash = dashOf('grit_sash');
  b.teleport(0.5, 11, 0.5);
  const held = new Set<string>(['KeyW']), hits = new Set<string>(['KeyC']);
  const inp = makeInput(held, hits);

  b.tick(STEP, inp, w, 0);
  assert.equal(b.dashed, true);
  assert.ok(b.dashT > 0 && b.dashCd > 0);
  const speed = Math.hypot(b.vx, b.vz);
  assert.ok(speed >= b.dash!.speed * 0.95, `dash should burst at dash.speed (got ${speed.toFixed(1)})`);

  // Second dash immediately during cooldown is refused
  hits.add('KeyC');
  b.tick(STEP, inp, w, STEP);
  assert.equal(b.dashed, false);
});

test('grappling hook latches solid terrain, reels player in, and slingshot-launches on Space', () => {
  const w = flatWorld(10, 14);
  const b = new PlayerBody();
  b.grapple = grappleOf('root_tether');
  b.wing = wingOf('leaf_glider');
  b.teleport(2.5, 11, 0.5);
  // Look toward +X (yaw = -PI/2) and slightly up
  b.yaw = -Math.PI / 2; b.pitch = 0.25;
  const held = new Set<string>(), hits = new Set<string>(['KeyF']);
  const inp = makeInput(held, hits);

  b.tick(STEP, inp, w, 0);
  assert.equal(b.hooked, true);
  assert.ok(b.hook !== null, 'grapple should latch onto wall at x=14');
  const startX = b.x;
  for (let i = 1; i <= 15; i++) b.tick(STEP, inp, w, i * STEP);
  assert.ok(b.x > startX + 3, `grapple should reel player toward anchor (moved from ${startX} to ${b.x.toFixed(1)})`);

  // Press Space for slingshot release
  hits.add('Space');
  b.tick(STEP, inp, w, 0.3);
  assert.equal(b.hook, null);
  assert.equal(b.hookReleased, true);
  assert.ok(b.vy >= 9, `slingshot release should launch player upward (vy=${b.vy.toFixed(1)})`);
});

test('server movement anti-cheat allows equipped wing climb & dash i-frames but rejects unequipped spoofing', () => {
  const store = flatStore(10);
  const sink: Sink = { emit: (_to, _e: Fx) => {}, send: () => {}, broadcast: () => {} };
  const sim = new Sim(worldRecord(), { cheats: true, maxPlayers: 8, solo: false, manual: true }, { sink, chunks: NO_SOURCE, edits: new EditMaps(new MemStorage(), []), store: () => store, log: () => {}, requestSave: () => {} });
  const p = sim.join('a', 'Tester', null, false);
  p.loading = false; p.clientReady = true; p.arriving = -1; p.grounded = true;
  p.body.teleport(0.5, 11, 0.5);
  sendTp(sim, p, false);
  p.speedBudget = 4;

  // Without wings: spoofing MV_GLIDE to climb 12 blocks fails 'rise'
  sim.tick += 10;
  const fakeClimb = encodeMove({ seq: 1, tp: p.tp, x: 0.5, y: 23, z: 0.5, vx: 0, vy: 8, vz: 0, yaw: 0, pitch: 0, flags: MV_GLIDE });
  assert.equal(handleMove(sim, p, fakeClimb), 'rise');

  // Equip Stormplume Wings + Grit Sash and recompute
  p.inv.acc[0] = { k: 'stormplume_wings', n: 1 };
  p.inv.acc[1] = { k: 'grit_sash', n: 1 };
  p.stats.recompute(p.inv);
  p.wingFuel = p.stats.wing!.time;

  // Legitimate wing climb over 30 ticks (0.5s) is accepted!
  let y = 11;
  for (let i = 1; i <= 10; i++) {
    sim.tick += 3;
    y += 0.4; // 8 blocks/s climb (under stormplume maxVy 9.8)
    const mv = encodeMove({ seq: i + 1, tp: p.tp, x: 0.5, y, z: 0.5, vx: 0, vy: 8, vz: 0, yaw: 0, pitch: 0, flags: MV_GLIDE });
    assert.equal(handleMove(sim, p, mv), 'ok');
  }

  // Legitimate dash burst is accepted and grants server i-frames that dodge an incoming hit!
  sim.tick += 3;
  const dashMv = encodeMove({ seq: 20, tp: p.tp, x: 2.2, y, z: 0.5, vx: 17, vy: 0, vz: 0, yaw: 0, pitch: 0, flags: MV_DASH | MV_GROUND });
  assert.equal(handleMove(sim, p, dashMv), 'ok');
  const dmgDuringDash = hurtPlayer(sim, p, 30, 5, 0.5, 'TestMob', null, 6, 'edge');
  assert.equal(dmgDuringDash, 0, 'active dash i-frames should dodge incoming melee damage');

  // Legitimate grapple pull with root_tether equipped is accepted!
  p.inv.acc[2] = { k: 'root_tether', n: 1 };
  p.stats.recompute(p.inv);
  sim.tick += 3;
  const hookMv = encodeMove({ seq: 21, tp: p.tp, x: 3.1, y: y + 0.8, z: 0.5, vx: 18, vy: 10, vz: 0, yaw: 0, pitch: 0, flags: MV_HOOK });
  assert.equal(handleMove(sim, p, hookMv), 'ok');
});

test('innate ledge-mantle vaults 1..2 block ledges and sprint power-slide bursts low along the ground', () => {
  // Ledge at z = -1 of height 2 blocks above floor y = 10 (y = 11, 12 solid, y = 13+ open)
  const ledgeW: VoxelRead = {
    ready: () => true, topY: () => 10, biomeAt: () => 0,
    getBlock: (_x, y, z) => (y <= 10 || (z <= -1 && y <= 12) ? B.stone : 0),
  };
  const b = new PlayerBody();
  b.teleport(0.5, 11.4, -0.5);
  b.yaw = 0; // looking along -Z toward ledge
  b.onGround = false; b.vy = 1.0; b.hitH = true;
  const held = new Set<string>(['KeyW', 'Space']), hits = new Set<string>();
  const inp = makeInput(held, hits);
  b.tick(STEP, inp, ledgeW, 0.1);
  assert.equal(b.mantled, true, 'pushing airborne into a 2-block lip with Space must mantle');
  assert.ok(b.vy >= 7.0, `mantle must boost upward (vy=${b.vy.toFixed(1)})`);

  // Sprint power-slide: sprint on flat floor then tap Shift
  const flat = flatWorld(10);
  const s = new PlayerBody();
  s.teleport(0.5, 11, 0.5);
  s.yaw = 0;
  const sh = new Set<string>(['KeyW', 'KeyR']), st = new Set<string>();
  const sinp = makeInput(sh, st);
  for (let i = 0; i < 30; i++) s.tick(STEP, sinp, flat, i * STEP);
  assert.equal(s.sprinting, true);
  st.add('ShiftLeft'); sh.add('ShiftLeft');
  s.tick(STEP, sinp, flat, 0.6);
  assert.equal(s.slid, true, 'tapping Shift while sprinting must initiate power-slide');
  assert.ok(s.slideT > 0.3 && Math.hypot(s.vx, s.vz) > 6.0, 'power-slide preserves burst momentum');
});

test('Prism-Blink spawns crystal decoy that pulls hostile aggro and Timed Melee Parry reflects 150% counter-damage', () => {
  const store = flatStore(10);
  const sink: Sink = { emit: (_to, _e: Fx) => {}, send: () => {}, broadcast: () => {} };
  const sim = new Sim(worldRecord(), { cheats: true, maxPlayers: 8, solo: false, manual: true }, { sink, chunks: NO_SOURCE, edits: new EditMaps(new MemStorage(), []), store: () => store, log: () => {}, requestSave: () => {} });
  const p = sim.join('a', 'Tester', null, false);
  p.loading = false; p.clientReady = true; p.arriving = -1; p.grounded = true;
  p.body.teleport(0.5, 11, 0.5);
  sendTp(sim, p, false);
  p.inv.acc[0] = { k: 'prism_blink', n: 1 };
  p.inv.slots[0] = { k: 'iron_sword', n: 1 };
  p.inv.sel = 0; p.stats.recompute(p.inv);
  p.stats.mana = 10;

  const realm = sim.realms[0];
  const foe = realm.mobs.spawn('stonegnawer', 4.5, 11, 0.5)!;
  foe.hp = foe.maxHp = 200;

  // Dash with Prism-Blink -> spawns a 2.2s decoy and pulls foe.tm onto it
  sim.tick += 6;
  assert.equal(handleMove(sim, p, encodeMove({ seq: 1, tp: p.tp, x: 2.5, y: 11, z: 0.5, vx: 22, vy: 0, vz: 0, yaw: 0, pitch: 0, flags: MV_DASH | MV_GROUND })), 'ok');
  assert.ok(foe.tm && foe.tm.decoyT > 0, 'Prism-Blink must spawn crystal decoy and pull nearby hostile aggro');

  // Timed Melee Parry (MV_PARRY) negates incoming hit, reflects 150% counter-damage to attacker, and restores Arm
  sim.tick += 30; // past dash i-frames
  assert.equal(handleMove(sim, p, encodeMove({ seq: 2, tp: p.tp, x: 2.5, y: 11, z: 0.5, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, flags: MV_PARRY | MV_GROUND })), 'ok');
  const manaBefore = p.stats.mana, foeHpBefore = foe.hp;
  const took = hurtPlayer(sim, p, 40, foe.x, foe.z, foe.def.name, foe, 6, 'edge');
  assert.equal(took, 0, 'timed parry must negate incoming blow');
  assert.ok(foe.hp < foeHpBefore - 30, 'perfect parry must reflect heavy counter-damage onto attacker');
  assert.ok(p.stats.mana > manaBefore, 'perfect parry must restore Arm');
});
