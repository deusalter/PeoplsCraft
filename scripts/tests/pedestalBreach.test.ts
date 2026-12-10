// Integration tests for Phase 14–15: 3D Relic Display Pedestals, Hardmode Cleft-Moon Obelisk 3-Wave Gauntlet
// (Split-Moon Domain-Shift broadcast + mythic reward shower), and Terraria-style Armor Set Active Procs inside Sim.
import test from 'node:test';
import assert from 'node:assert/strict';
import { B } from '../../src/data/blocks';
import { item } from '../../src/data/items';
import { RECIPES } from '../../src/data/recipes';
import { attack, fire } from '../../src/sim/actions';
import { pedestalBroken, usePedestal, useSeamBeacon } from '../../src/sim/arena';
import { cheat } from '../../src/sim/cheats';
import type { ChunkSource } from '../../src/sim/chunksource';
import type { Fx, Sink } from '../../src/sim/fx';
import { hurtPlayer } from '../../src/sim/player';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { sendTp } from '../../src/sim/travel';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';

const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };
function testStore(floorY = 10): RealmStore {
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
  format: 2, id: 'w', name: 'Test', seed: 42, seedText: '42', created: 0, played: 0, owner: 'local', palettes: [], names: {},
  state: { clock: 0.2, tick: 1000, rnd: 8888, flags: [], quest: 0, events: { a: null, k: 0, g: 0, l: -10 }, homes: [], worldSpawn: [0, 0], gates: [], summons: [], owed: {} },
});

function setupSim() {
  const fx: Fx[] = [];
  const store = testStore(10);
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

test('Relic Pedestal mounts, swaps, retrieves, broadcasts pd fx, and spills mounted item when broken', () => {
  assert.ok(item('relic_pedestal').block === B.relic_pedestal);
  assert.ok(RECIPES.some((r) => r.out === 'relic_pedestal'));
  assert.ok(item('seam_beacon').block === B.seam_beacon);
  assert.ok(RECIPES.some((r) => r.out === 'seam_beacon'));

  const { sim, p, realm, fx } = setupSim();
  p.inv.slots[0] = { k: 'world_breaker', n: 1 };
  p.inv.sel = 0;

  assert.equal(usePedestal(sim, p, 3, 11, 3), true);
  assert.equal(p.inv.slots[0], null, 'held weapon moved onto pedestal');
  assert.equal(sim.shared.pedestals?.length, 1);
  assert.equal(sim.shared.pedestals![0][4], 'world_breaker');
  assert.ok(fx.some((e) => e[0] === 'pd' && e[1] === 3 && e[4] === 'world_breaker'));

  // Swap with another weapon
  p.inv.slots[0] = { k: 'solar_cairn_wings', n: 1 };
  assert.equal(usePedestal(sim, p, 3, 11, 3), true);
  assert.equal(sim.shared.pedestals![0][4], 'solar_cairn_wings');
  assert.ok(p.inv.count('world_breaker') === 1, 'previous trophy returned to inventory');

  // Break pedestal -> mounted item spills onto ground and clears display
  pedestalBroken(sim, 0, 3, 11, 3);
  assert.equal(sim.shared.pedestals!.length, 0);
  const dropped = realm.drops.list.some((d) => d.active && d.it.k === 'solar_cairn_wings');
  assert.ok(dropped, 'mounted wing dropped when pedestal broken');
  assert.ok(fx.some((e) => e[0] === 'pd' && e[1] === 3 && e[4] === ''));
});

test('Cleft-Moon Obelisk summons the Cleft-Moon Duelist sword boss, shifts domain at 55% HP, and drops Cleft-Moon Greatsword on defeat', () => {
  const { sim, p, realm, fx } = setupSim();
  assert.equal(useSeamBeacon(sim, p, 5, 11, 5), true);
  assert.ok(sim.moonsword, 'Cleft-Moon Duelist encounter active');
  assert.ok(fx.some((e) => e[0] === 'msw' && e[1] > 0), 'broadcasts 3D Moonsword boss sync');
  assert.ok(!fx.some((e) => e[0] === 'dm' && e[1] === 1), 'Phase 1 does not split the moon yet');

  // Drop boss below 55% HP -> triggers Split-Moon cutscene & Domain Shift!
  const boss = realm.mobs.byId(sim.moonsword!.mobId)!;
  boss.hp = Math.floor(sim.moonsword!.maxHp * 0.5);
  sim.step();
  assert.equal(sim.moonsword!.phase, 2, 'entered Phase 2 Sundered Moon Domain');
  assert.ok(fx.some((e) => e[0] === 'dm' && e[1] === 1), 'broadcasts Split-Moon sword-cleave cutscene at 55% HP');

  // Finish boss after cutscene -> dissolves domain and drops eclipse_cleaver + seam_essence
  sim.moonsword!.transitionT = 0;
  realm.mobs.remove(boss);
  sim.step();
  assert.equal(sim.moonsword, null, 'encounter concluded cleanly');
  assert.ok(fx.some((e) => e[0] === 'dm' && e[1] === 0), 'broadcasts domain dissolve on victory');
  const drops = realm.drops.list.filter((d) => d.active).map((d) => d.it.k);
  assert.ok(drops.includes('eclipse_cleaver'), 'drops obtainable Cleft-Moon Greatsword');
  assert.ok(drops.includes('seam_essence'), 'victory drops Seam Essence');

  // /moon and /moonsword commands emit domain/boss fx
  fx.length = 0;
  cheat(sim, p, 'moon 30');
  assert.ok(fx.some((e) => e[0] === 'dm' && e[1] === 1));
  assert.equal(cheat(sim, p, 'moonsword'), 'moonsword true');
});

test('Armor Set Active Procs trigger in Sim across Melee, Ranged, Magic, and Summon sets', () => {
  // 1. Melee Bastion Counter-Shock (both Beat-3 finisher and taking hostile blow)
  {
    const { sim, p, realm } = setupSim();
    p.inv.armor = [{ k: 'iron_melee_0', n: 1 }, { k: 'iron_melee_1', n: 1 }, { k: 'iron_melee_2', n: 1 }];
    p.inv.slots[0] = { k: 'iron_sword', n: 1 };
    p.inv.sel = 0;
    p.stats.recompute(p.inv);
    const m1 = realm.mobs.spawn('shardling', 2.0, 11, 0.5)!;
    const m2 = realm.mobs.spawn('shardling', 3.2, 11, 0.5)!;
    const hp2Before = m2.hp;
    // Beat 1, 2, 3 finisher -> Bastion Shockwave hits m2 too & grants fortify
    attack(sim, p, m1.id, 1, 0);
    attack(sim, p, m1.id, 1, 0);
    attack(sim, p, m1.id, 1, 0);
    assert.ok(m2.hp < hp2Before, 'Bastion Shockwave hit adjacent mob on Beat-3 finisher');
    assert.ok((p.stats.buffs.get('fortify') ?? 0) > 0, 'Bastion Shockwave granted fortify');

    // Hurt counter-shock after cooldown
    p.setProcCdTick = -1e9;
    const hp2Mid = m2.hp;
    hurtPlayer(sim, p, 10, m1.x, m1.z, m1.def.name, m1, 1);
    assert.ok(m2.hp < hp2Mid, 'Bastion Counter-Shock triggered on taking a hostile blow');
  }

  // 2. Ranged Gale Surge (haste + twin volley on high-tier ranged set)
  {
    const { sim, p, realm } = setupSim();
    p.inv.armor = [{ k: 'prism_ranged_0', n: 1 }, { k: 'prism_ranged_1', n: 1 }, { k: 'prism_ranged_2', n: 1 }];
    p.inv.slots[0] = { k: 'prism_bow', n: 1 };
    p.inv.slots[1] = { k: 'arrow', n: 50 };
    p.inv.sel = 0;
    p.stats.recompute(p.inv);
    // Fire twice so tier-8 everyN=2 deterministically triggers Gale Surge + twin volley
    fire(sim, p, 0.5, 12.5, 0.5, 1, 0, 0);
    const before = realm.proj.list.filter((q) => q.active).length;
    fire(sim, p, 0.5, 12.5, 0.5, 1, 0, 0);
    const after = realm.proj.list.filter((q) => q.active).length;
    assert.ok((p.stats.buffs.get('haste') ?? 0) > 0, 'Gale Surge granted haste buff');
    assert.ok(after - before >= 2, 'Tier-8 Gale Surge fired bonus twin-volley arrow');
  }

  // 3. Magic Astral Siphon (Arm restore + bonus homing star-bolt)
  {
    const { sim, p, realm } = setupSim();
    p.inv.armor = [{ k: 'prism_magic_0', n: 1 }, { k: 'prism_magic_1', n: 1 }, { k: 'prism_magic_2', n: 1 }];
    p.inv.slots[0] = { k: 'prism_staff', n: 1 };
    p.inv.sel = 0;
    p.stats.recompute(p.inv);
    p.stats.mana = 120;
    fire(sim, p, 0.5, 12.5, 0.5, 1, 0, 0);
    const before = realm.proj.list.filter((q) => q.active).length;
    fire(sim, p, 0.5, 12.5, 0.5, 1, 0, 0);
    const after = realm.proj.list.filter((q) => q.active).length;
    assert.ok(after - before >= 2, 'Astral Siphon fired bonus homing star-bolt');
  }

  // 4. Summon Pack Blitz (heals summoner & boosts minions on whip strike)
  {
    const { sim, p, realm } = setupSim();
    p.inv.armor = [{ k: 'prism_summon_0', n: 1 }, { k: 'prism_summon_1', n: 1 }, { k: 'prism_summon_2', n: 1 }];
    p.inv.slots[0] = { k: 'thorn_lash', n: 1 };
    p.inv.sel = 0;
    p.stats.recompute(p.inv);
    p.stats.hp = Math.max(10, p.stats.maxHp - 30);
    const hp0 = p.stats.hp;
    const minion = realm.mobs.spawn(item('prism_totem').weapon!.minion!, 0.5, 11.5, 0.5)!;
    minion.owner = p.id;
    const foe = realm.mobs.spawn('shardling', 3.0, 11, 0.5)!;
    attack(sim, p, foe.id, 1, 0);
    assert.ok(p.stats.hp > hp0, 'Pack Blitz healed summoner');
    assert.ok(Math.hypot(minion.vx, minion.vz) > 5, 'Pack Blitz surged minion toward target');
  }
});
