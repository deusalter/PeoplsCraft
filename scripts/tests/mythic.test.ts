// Unit tests for Phases 11–13: Mythic Deep-Vault & Hardmode Chase Relics (Rift-Step Blink,
// Starlight Orbital Halo, Tempest Seeker 3D Homing, Shatter-Moon Cluster-Split, Cinder-Chain Bounce-Boom,
// Abyssal Harpoon Yank, Blood-Thorn Lifesteal, Frenzy Low-HP Overdrive, Hardmode Drops, & Flowing Capes).
import test from 'node:test';
import assert from 'node:assert/strict';
import { B } from '../../src/data/blocks';
import { item } from '../../src/data/items';
import { RECIPES } from '../../src/data/recipes';
import { MS_BURN, MS_LOOSE } from '../../src/data/states';
import { attack, fire } from '../../src/sim/actions';
import { haloTick, useBlink } from '../../src/sim/arena';
import { STEP } from '../../src/sim/clock';
import type { ChunkSource } from '../../src/sim/chunksource';
import type { Fx, Sink } from '../../src/sim/fx';
import { onMobKilled } from '../../src/sim/loot';
import type { RealmStore } from '../../src/sim/realm';
import { Sim, playerInfo } from '../../src/sim/sim';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { sendTp } from '../../src/sim/travel';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';

const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };
function testStore(floorY = 10, wallX?: number): RealmStore {
  return {
    onChange: null,
    getBlock: (x, y) => (y >= 0 && y <= floorY ? B.stone : wallX !== undefined && x === wallX && y <= floorY + 20 ? B.stone : 0),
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
  format: 2, id: 'w', name: 'Test', seed: 31, seedText: '31', created: 0, played: 0, owner: 'local', palettes: [], names: {},
  state: { clock: 0.2, tick: 1000, rnd: 7777, flags: [], quest: 0, events: { a: null, k: 0, g: 0, l: -10 }, homes: [], worldSpawn: [0, 0], gates: [], summons: [], owed: {} },
});

function setupSim(wallX?: number) {
  const fx: Fx[] = [];
  const store = testStore(10, wallX);
  const sink: Sink = { emit(_to, e) { fx.push(e); }, send() {}, broadcast() {} };
  const sim = new Sim(worldRecord(), { cheats: true, maxPlayers: 8, solo: false, manual: true }, {
    sink, chunks: NO_SOURCE, edits: new EditMaps(new MemStorage(), []), store: () => store, log() {}, requestSave() {},
  });
  const p = sim.join('p1', 'Delver', null, false);
  p.loading = false; p.clientReady = true; p.arriving = -1;
  p.body.teleport(0.5, 11, 0.5);
  sendTp(sim, p, false);
  p.grounded = true; p.fallPeak = 11; p.riseY = 11; p.riseTick = sim.tick;
  p.stats.mana = 200; p.stats.maxMana = 200;
  return { sim, p, realm: sim.realms[0], fx };
}

test('all 10 mythic vault & hardmode items exist and are craftable', () => {
  for (const k of ['seam_essence', 'seam_elixir', 'blink_shard', 'halo_scepter', 'seeker_harp', 'splitter_glaive', 'ember_flail', 'void_harpoon', 'vampire_fang', 'berserk_heart']) {
    assert.ok(item(k), `${k} exists`);
    if (k !== 'seam_essence') assert.ok(RECIPES.some((r) => r.out === k), `${k} has a recipe`);
  }
});

test('Rift-Step Prism teleports along crosshair ray with cooldown & i-frames, and Starlight Halo shreds nearby hostiles', () => {
  const { sim, p, realm } = setupSim();
  p.body.yaw = 0; p.body.pitch = 0; // looking along -Z
  assert.equal(useBlink(sim, p), true);
  assert.ok(p.body.z < -15, `blink should carry player ~22 blocks along -Z (z=${p.body.z.toFixed(1)})`);
  assert.ok(p.dashIframeTick > sim.tick, 'blink must grant brief post-blink i-frames');
  assert.equal(useBlink(sim, p), false, 'blink must enforce cooldown');

  // Starlight Halo Scepter activates 8s orbiting blade halo that shreds hostiles within 3.6 blocks
  p.body.teleport(0.5, 11, 0.5);
  p.inv.slots[0] = { k: 'halo_scepter', n: 1 };
  p.inv.sel = 0; p.stats.recompute(p.inv);
  assert.equal(fire(sim, p, 0.5, 12.2, 0.5, 0, 0, -1), 1);
  assert.ok(p.haloT >= 7.5, 'casting halo_scepter must activate 8s orbital halo');
  const foe = realm.mobs.spawn('stonegnawer', 2.5, 11, 0.5)!;
  foe.hp = foe.maxHp = 200;
  haloTick(sim, 0.4);
  assert.ok(foe.hp < 200, 'orbital halo blades must shred nearby hostiles');
});

test('Tempest Seeker Harp homes midair, Shatter-Moon Glaive cluster-splits, Cinder-Chain bounces & explodes, and Abyssal Harpoon yanks foes', () => {
  const { sim, p, realm } = setupSim(6);
  // 1. Tempest Seeker Harp true 3D homing
  p.inv.slots[0] = { k: 'seeker_harp', n: 1 }; p.inv.sel = 0; p.stats.recompute(p.inv);
  const offTarget = realm.mobs.spawn('stonegnawer', 4.5, 12, -5.0)!;
  offTarget.hp = offTarget.maxHp = 300;
  assert.equal(fire(sim, p, 0.5, 12.2, 0.5, 0, 0, -1), 1);
  assert.equal(realm.proj.alive, 3);
  const bolt = realm.proj.list.find((q) => q.active)!;
  for (let i = 0; i < 6; i++) realm.proj.tick(STEP);
  assert.ok(bolt.vx > 2, `homing bolt must curve toward +X target (vx=${bolt.vx.toFixed(1)})`);
  realm.proj.clear(); realm.mobs.remove(offTarget);

  // 2. Shatter-Moon Glaive splits into 4 prismray shrapnel bolts on hit
  p.inv.slots[0] = { k: 'splitter_glaive', n: 1 }; p.inv.sel = 0; p.stats.recompute(p.inv);
  const target = realm.mobs.spawn('stonegnawer', 0.5, 11, -3.5)!;
  target.hp = target.maxHp = 400;
  assert.equal(fire(sim, p, 0.5, 11.6, 0.5, 0, 0, -1), 1);
  for (let i = 0; i < 10; i++) realm.proj.tick(STEP);
  assert.ok(realm.proj.alive >= 4, `splitter_glaive hit must burst 4 shrapnel bolts (alive=${realm.proj.alive})`);
  realm.proj.clear(); realm.mobs.remove(target);

  // 3. Cinder-Chain Meteor bounces off wall at x = 6 and detonates fiery burn explosion
  p.inv.slots[0] = { k: 'ember_flail', n: 1 }; p.inv.sel = 0; p.stats.recompute(p.inv);
  const byWall = realm.mobs.spawn('thornling', 4.5, 11, 2.0)!;
  byWall.hp = byWall.maxHp = 300;
  assert.equal(fire(sim, p, 1.5, 12.0, 0.5, 1, 0, 0), 1);
  for (let i = 0; i < 20; i++) realm.proj.tick(STEP);
  assert.ok(byWall.hp < 300 && (byWall.st & MS_BURN) !== 0, 'ember_flail bounce must explode and burn nearby foes');
  realm.proj.clear(); realm.mobs.remove(byWall);

  // 4. Abyssal Harpoon yanks non-boss enemies toward shooter and loosens them
  p.inv.slots[0] = { k: 'void_harpoon', n: 1 }; p.inv.sel = 0; p.stats.recompute(p.inv);
  const far = realm.mobs.spawn('stonegnawer', 0.5, 11, -8.0)!;
  far.hp = far.maxHp = 300;
  assert.equal(fire(sim, p, 0.5, 11.6, 0.5, 0, 0, -1), 1);
  for (let i = 0; i < 14; i++) realm.proj.tick(STEP);
  assert.ok(far.vz > 5, `void_harpoon must yank foe toward +Z player (vz=${far.vz.toFixed(1)})`);
  assert.ok((far.st & MS_LOOSE) !== 0, 'void_harpoon must loosen struck stone foes');
});

test('Blood-Thorn Ring lifesteals on hit, Frenzy Heart-Stone overdrives under 50% HP, Hardmode drops Seam Essence, and Capes broadcast', () => {
  const { sim, p, realm } = setupSim();
  p.inv.slots[0] = { k: 'iron_sword', n: 1 }; p.inv.sel = 0;
  p.inv.acc[0] = { k: 'vampire_fang', n: 1 };
  p.inv.acc[1] = { k: 'berserk_heart', n: 1 };
  p.inv.acc[2] = { k: 'prism_blink', n: 1 };
  p.stats.recompute(p.inv);
  assert.equal(playerInfo(p).cape, 'prism_blink', 'PlayerInfo must broadcast equipped 3D cape');

  const baseDmg = p.stats.d.dmg;
  p.stats.hp = Math.floor(p.stats.maxHp * 0.4);
  p.stats.tick(0.1, p.inv, false);
  assert.ok(p.stats.d.dmg >= baseDmg + 0.29, 'Frenzy Heart-Stone must grant +30% dmg under 50% HP');

  const foe = realm.mobs.spawn('stonegnawer', 0.5, 11, -2.5)!;
  foe.hp = foe.maxHp = 200;
  const hpBefore = p.stats.hp;
  attack(sim, p, foe.id, 0, -1);
  assert.ok(p.stats.hp > hpBefore, 'Blood-Thorn Ring must heal on melee hits');

  // Hardmode post-Kankāl (`boss:3`) drops Seam Essence over repeated kills
  sim.flags.add('boss:3');
  let gotEssence = false;
  for (let i = 0; i < 40 && !gotEssence; i++) {
    const m = realm.mobs.spawn('thornling', 0.5, 11, -2.5)!;
    m.hitBy.set(p.id, 50);
    onMobKilled(realm, m);
    if (realm.drops.list.some((d) => d.active && d.it.k === 'seam_essence')) gotEssence = true;
    realm.mobs.remove(m);
  }
  assert.equal(gotEssence, true, 'Hardmode post-boss:3 hostile kills must drop seam_essence');
});
