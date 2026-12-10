// Unit tests for Living 3D Echo Companions: data definitions, lookup/priority,
// periodic healing, Arm restoration, magic/chain-lightning/homing projectiles, and Resonance charging.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B } from '../../src/data/blocks';
import { ECHOES, type EchoKey, bestEchoIn, echoOf } from '../../src/data/echoes';
import type { ChunkSource } from '../../src/sim/chunksource';
import { echoTick, playerEcho } from '../../src/sim/echoes';
import { BURST, type Fx, type Scope, type Sink } from '../../src/sim/fx';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { sendTp } from '../../src/sim/travel';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';

const GROUND = 64;
const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };

function flatStore(): RealmStore {
  const blocks = new Map<string, number>();
  return {
    onChange: null,
    getBlock: (x, y, z) => blocks.get(`${x},${y},${z}`) ?? (y >= 0 && y < GROUND ? B.stone : 0),
    ready: () => true,
    topY: () => GROUND - 1,
    biomeAt: () => 0,
    setBlock: (x, y, z, id) => { blocks.set(`${x},${y},${z}`, id); return true; },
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
  format: 2, id: 'e', name: 'EchoTest', seed: 23, seedText: '23', created: 0, played: 0, owner: 'local', palettes: [], names: {},
  state: { clock: 0.2, tick: 1000, rnd: 7777, flags: [], quest: 0, events: { a: null, k: 0, g: 0, l: -10 }, homes: [], worldSpawn: [0, 0], gates: [], summons: [], owed: {} },
});

function setupSim() {
  const ev: [Scope, Fx][] = [];
  const store = flatStore();
  const sink: Sink = { emit(to, e) { ev.push([to, e]); }, send() {}, broadcast() {} };
  const sim = new Sim(worldRecord(), { cheats: true, maxPlayers: 4, solo: true, manual: true }, {
    sink, chunks: NO_SOURCE, edits: new EditMaps(new MemStorage(), []), store: () => store, log() {}, requestSave() {},
  });
  const p = sim.join('p1', 'EchoKeeper', null, true);
  p.loading = false; p.clientReady = true; p.arriving = -1;
  p.body.teleport(0.5, GROUND, 0.5);
  sendTp(sim, p, false);
  p.stats.recompute(p.inv);
  return { sim, p, ev, realm: sim.realms[0] };
}

test('all 5 Echo Companions exist in ECHOES, scale monotonically in tier/dmg, and bestEchoIn picks highest tier', () => {
  const expectedKeys: EchoKey[] = [
    'wisp_lantern_echo',
    'spore_sprite_echo',
    'storm_owl_echo',
    'prism_seraph_echo',
    'cleft_moon_echo',
  ];
  assert.equal(ECHOES.length, 5);
  assert.deepEqual(ECHOES.map((e) => e.key), expectedKeys);

  for (let i = 0; i < ECHOES.length; i++) {
    const e = ECHOES[i];
    assert.equal(e.tier, i + 1);
    assert.equal(echoOf(e.key), e);
    if (i > 0) {
      assert.ok(e.tier > ECHOES[i - 1].tier, 'tier increases monotonically');
      assert.ok(e.dmg > ECHOES[i - 1].dmg, 'dmg increases monotonically');
      assert.ok(e.range > ECHOES[i - 1].range, 'range increases monotonically');
    }
  }

  assert.equal(echoOf(null), null);
  assert.equal(echoOf(undefined), null);
  assert.equal(echoOf('not_an_echo'), null);
  assert.equal(bestEchoIn(['stone', 'torch']), null);
  assert.equal(bestEchoIn(['wisp_lantern_echo', 'prism_seraph_echo', 'spore_sprite_echo'])?.key, 'prism_seraph_echo');
  assert.equal(bestEchoIn(['storm_owl_echo', 'cleft_moon_echo'])?.key, 'cleft_moon_echo');

  // playerEcho checks inv.acc first, falling back to hotbar slots 0..8 (and ignoring backpack slots >= 9)
  const { p } = setupSim();
  assert.equal(playerEcho(p), null);
  p.inv.slots[12] = { k: 'cleft_moon_echo', n: 1 };
  assert.equal(playerEcho(p), null, 'backpack slot >= 9 should not activate Echo');
  p.inv.slots[3] = { k: 'spore_sprite_echo', n: 1 };
  assert.equal(playerEcho(p)?.key, 'spore_sprite_echo', 'hotbar slot activates Echo when acc is empty');
  p.inv.acc[0] = { k: 'wisp_lantern_echo', n: 1 };
  assert.equal(playerEcho(p)?.key, 'wisp_lantern_echo', 'equipped trinket takes priority over hotbar');
  p.inv.acc[2] = { k: 'storm_owl_echo', n: 1 };
  assert.equal(playerEcho(p)?.key, 'storm_owl_echo', 'highest-tier equipped trinket wins');
});

test('Echo Companions heal, restore Arm, fire bolts/chain-lightning/prism-lances/homing moon-slivers, and charge Resonance', () => {
  // 1. wisp_lantern_echo heals injured player periodically and emits BURST.puff
  {
    const { sim, p, ev, realm } = setupSim();
    const wisp = echoOf('wisp_lantern_echo')!;
    p.inv.acc[0] = { k: 'wisp_lantern_echo', n: 1 };
    p.stats.hp = p.stats.maxHp - 20;
    p.statsDirty = false;
    realm.mobs.spawn('stonegnawer', 5.5, GROUND, 0.5);

    echoTick(sim, wisp.interval - 0.5);
    assert.equal(p.stats.hp, p.stats.maxHp - 20, 'should not heal before interval elapses');

    echoTick(sim, 0.5);
    assert.equal(p.stats.hp, p.stats.maxHp - 20 + wisp.healHp!, 'wisp should heal injured player on pulse');
    assert.equal(p.statsDirty, true);
    assert.equal(realm.proj.alive, 0, 'wisp has no projectile');
    assert.ok(ev.some(([, e]) => e[0] === 'p' && e[1] === BURST.puff && e[6] === wisp.color), 'wisp emits colored puff');
  }

  // 2. spore_sprite_echo fires sporebomb at nearby hostile
  {
    const { sim, p, ev, realm } = setupSim();
    const spore = echoOf('spore_sprite_echo')!;
    p.inv.slots[0] = { k: 'spore_sprite_echo', n: 1 };
    realm.mobs.spawn('stonegnawer', 8.5, GROUND, 0.5);

    echoTick(sim, spore.interval);
    assert.equal(realm.proj.alive, 1, 'spore_sprite_echo fires 1 projectile');
    const shot = realm.proj.list[0];
    assert.equal(shot.key, 'sporebomb');
    assert.equal(shot.dmg, spore.dmg);
    assert.equal(shot.style, 'magic');
    assert.ok(ev.some(([, e]) => e[0] === 's' && e[1] === 'echo_pulse'), 'emits echo_pulse sound');
  }

  // 3. storm_owl_echo fires chain-lightning bolt that chains across nearby hostiles
  {
    const { sim, p, realm } = setupSim();
    const owl = echoOf('storm_owl_echo')!;
    p.inv.acc[0] = { k: 'storm_owl_echo', n: 1 };
    const m1 = realm.mobs.spawn('stonegnawer', 5.5, GROUND, 0.5)!;
    const m2 = realm.mobs.spawn('stonegnawer', 8.5, GROUND, 0.5)!;
    const m3 = realm.mobs.spawn('stonegnawer', 11.5, GROUND, 0.5)!;
    const hp1 = m1.hp, hp2 = m2.hp, hp3 = m3.hp;

    echoTick(sim, owl.interval);
    assert.equal(realm.proj.alive, 1);
    const shot = realm.proj.list[0];
    assert.equal(shot.key, 'lightning');
    assert.deepEqual(shot.chain, { jumps: 2, r: 7, dmgMul: 0.65 });

    // Fly projectile into m1 and verify chain lightning damages m2 and m3
    for (let i = 0; i < 15; i++) realm.proj.tick(0.05);
    assert.ok(m1.hp < hp1, 'primary target damaged by lightning');
    assert.ok(m2.hp < hp2, 'second hostile damaged by chain hop 1');
    assert.ok(m3.hp < hp3, 'third hostile damaged by chain hop 2');
  }

  // 4. prism_seraph_echo heals HP, restores Arm (mana), and fires prismray lance
  {
    const { sim, p, realm } = setupSim();
    const seraph = echoOf('prism_seraph_echo')!;
    p.inv.acc[0] = { k: 'prism_seraph_echo', n: 1 };
    p.stats.recompute(p.inv);
    p.stats.hp = p.stats.maxHp - 15;
    p.stats.mana = 5;
    p.statsDirty = false;
    realm.mobs.spawn('stonegnawer', 10.5, GROUND, 0.5);

    echoTick(sim, seraph.interval);
    assert.equal(p.stats.hp, p.stats.maxHp - 15 + seraph.healHp!, 'seraph heals HP');
    assert.equal(p.stats.mana, 5 + seraph.armRestore!, 'seraph restores Arm (mana)');
    assert.equal(p.statsDirty, true);
    assert.equal(realm.proj.alive, 1, 'seraph fires prismray');
    assert.equal(realm.proj.list[0].key, 'prismray');
    assert.equal(realm.proj.list[0].dmg, seraph.dmg);
  }

  // 5. cleft_moon_echo fires piercing homing moonblade AND charges Resonance (+ ult_ready at 100)
  {
    const { sim, p, ev, realm } = setupSim();
    const moon = echoOf('cleft_moon_echo')!;
    p.inv.acc[0] = { k: 'cleft_moon_echo', n: 1 };
    p.resCharge = 92;
    realm.mobs.spawn('stonegnawer', 12.5, GROUND, 0.5);

    echoTick(sim, moon.interval);
    assert.equal(realm.proj.alive, 1, 'cleft_moon_echo fires moonblade');
    const shot = realm.proj.list[0];
    assert.equal(shot.key, 'moonblade');
    assert.equal(shot.dmg, moon.dmg);
    assert.equal(shot.pierce, true);
    assert.equal(shot.homing, 8);
    assert.equal(p.resCharge, 96, 'cleft_moon_echo adds resGain=4 to resCharge');
    assert.ok(ev.some(([to, e]) => 'p' in to && to.p === p.slot && e[0] === 'res' && e[1] === 96));
    assert.equal(ev.some(([, e]) => e[0] === 's' && e[1] === 'ult_ready'), false);

    // Second pulse crosses 100 -> emits ult_ready!
    echoTick(sim, moon.interval);
    assert.equal(p.resCharge, 100);
    assert.ok(ev.some(([to, e]) => 'p' in to && to.p === p.slot && e[0] === 'res' && e[1] === 100));
    assert.ok(ev.some(([to, e]) => 'p' in to && to.p === p.slot && e[0] === 's' && e[1] === 'ult_ready'));
  }
});
