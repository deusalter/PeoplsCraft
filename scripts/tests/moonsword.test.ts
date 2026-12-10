// Unit & integration tests for Khanda-Candra, The Cleft-Moon Duelist (`src/sim/moonsword.ts`).
import test from 'node:test';
import assert from 'node:assert/strict';
import { B } from '../../src/data/blocks';
import { ITEMS } from '../../src/data/items';
import type { ChunkSource } from '../../src/sim/chunksource';
import { BURST, type Fx, type Sink } from '../../src/sim/fx';
import {
  MOONSWORD_HP,
  MOONSWORD_PHASE2_RATIO,
  startMoonsword,
  tickMoonsword,
  type MoonswordState,
} from '../../src/sim/moonsword';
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
  format: 2,
  id: 'w-msw',
  name: 'MoonswordTest',
  seed: 1337,
  seedText: '1337',
  created: 0,
  played: 0,
  owner: 'local',
  palettes: [],
  names: {},
  state: {
    clock: 0.7,
    tick: 1000,
    rnd: 4242,
    flags: [],
    quest: 0,
    events: { a: null, k: 0, g: 0, l: -10 },
    homes: [],
    worldSpawn: [0, 0],
    gates: [],
    summons: [],
    owed: {},
  },
});

function setupSim() {
  const fx: Fx[] = [];
  const store = testStore(10);
  const sink: Sink = {
    emit(_to, e) {
      fx.push(e);
    },
    send() {},
    broadcast() {},
  };
  const sim = new Sim(
    worldRecord(),
    { cheats: true, maxPlayers: 8, solo: false, manual: true },
    {
      sink,
      chunks: NO_SOURCE,
      edits: new EditMaps(new MemStorage(), []),
      store: () => store,
      log() {},
      requestSave() {},
    },
  );
  const p = sim.join('p1', 'Duelist', null, false);
  p.loading = false;
  p.clientReady = true;
  p.arriving = -1;
  p.body.teleport(0.5, 11, 0.5);
  sendTp(sim, p, false);
  p.grounded = true;
  p.fallPeak = 11;
  p.riseY = 11;
  p.riseTick = sim.tick;
  p.stats.hp = 500;
  p.stats.maxHp = 500;
  return { sim, p, realm: sim.realms[0], fx };
}

test('startMoonsword spawns 6,200 HP towering duelist and emits msw without triggering dm in Phase 1', () => {
  const { sim, p, realm, fx } = setupSim();
  const st = startMoonsword(sim, p, 5, 11, 5);
  assert.ok(st, 'MoonswordState created');
  assert.equal(st.phase, 1);
  assert.equal(st.maxHp, MOONSWORD_HP);
  assert.equal(MOONSWORD_HP, 6200);

  const m = realm.mobs.byId(st.mobId);
  assert.ok(m, 'backing hostile mob spawned');
  assert.equal(m.def.key, 'moonspawn');
  assert.equal(m.hp, MOONSWORD_HP);
  assert.equal(m.maxHp, MOONSWORD_HP);
  assert.equal(m.hw, 0.75);
  assert.equal(m.h, 3.2);

  const mswEvents = fx.filter((e) => e[0] === 'msw');
  assert.ok(mswEvents.length >= 1, 'initial msw FX emitted');
  assert.equal(mswEvents[0][1], m.id);
  assert.equal(mswEvents[0][2], 1, 'initial phase is 1');
  assert.equal(mswEvents[0][8], MOONSWORD_HP);
  assert.equal(mswEvents[0][9], MOONSWORD_HP);

  const dmEvents = fx.filter((e) => e[0] === 'dm' && e[1] === 1);
  assert.equal(dmEvents.length, 0, 'Phase 1 must NOT trigger Split-Moon Domain-Shift dm cutscene');
});

test('Phase 1 cycles dash-cleave, moonblade volley, and shadow-step cleanly while HP > 55%', () => {
  const { sim, p, realm, fx } = setupSim();
  let st: MoonswordState | null = startMoonsword(sim, p, 5, 11, 5);
  assert.ok(st);
  const m = realm.mobs.byId(st.mobId)!;

  // Keep player alive and at safe fighting range while cycling all 3 Phase 1 moves
  const seenStates = new Set<number>();
  let moonbladeShots = 0;

  for (let i = 0; i < 160; i++) {
    p.stats.hp = p.stats.maxHp;
    const beforeProj = realm.proj.list.filter((q) => q.active && q.key === 'moonblade').length;
    st = tickMoonsword(sim, st, 0.05);
    assert.ok(st, 'encounter stays active in Phase 1');
    seenStates.add(st.atkState);
    const afterProj = realm.proj.list.filter((q) => q.active && q.key === 'moonblade').length;
    if (afterProj > beforeProj) moonbladeShots += afterProj - beforeProj;
    // Clear expired/accumulated projectiles periodically so pool never fills
    if (i % 20 === 19) realm.proj.clear();
  }

  assert.equal(st!.phase, 1, 'still Phase 1 above 55% HP');
  assert.ok(st!.atkSeq >= 3, `expected >= 3 Phase 1 attacks cycled, got ${st!.atkSeq}`);
  assert.ok(seenStates.has(1), 'entered windup state (1)');
  assert.ok(seenStates.has(2), 'entered dash-cleave / shadow-step state (2)');
  assert.ok(seenStates.has(3), 'entered cross-slash volley state (3)');
  assert.ok(!seenStates.has(5), 'Phase 1 must not use Phase 2 rift plunge (5)');
  assert.ok(moonbladeShots >= 7, `expected >= 7 moonblade projectiles across 3 moves, got ${moonbladeShots}`);
  assert.ok(m.tpn >= 1, 'shadow-step blinked the boss');
  assert.equal(
    fx.filter((e) => e[0] === 'dm' && e[1] === 1).length,
    0,
    'no domain shift emitted while HP > 55%',
  );
});

test('Dropping HP <= 55% triggers Phase 2 dm cutscene ONCE, holds 5.4s invulnerable, summons shades, and unlocks rift plunge', () => {
  const { sim, p, realm, fx } = setupSim();
  let st: MoonswordState | null = startMoonsword(sim, p, 5, 11, 5);
  assert.ok(st);
  const m = realm.mobs.byId(st.mobId)!;
  const phase2Floor = Math.floor(MOONSWORD_HP * MOONSWORD_PHASE2_RATIO);

  // Drop boss below 55% HP
  m.hp = phase2Floor - 200;
  st = tickMoonsword(sim, st, 0.05);
  assert.ok(st);
  assert.equal(st.phase, 2, 'transitioned to Phase 2');
  assert.equal(st.atkState, 4, 'levitating in domain-shift state (4)');
  assert.ok(st.transitionT > 5.0 && st.transitionT <= 5.4, '5.4s cutscene hold active');
  assert.equal(m.hp, phase2Floor, 'poise clamped to 55% floor on transition');

  const dmStarts = fx.filter((e) => e[0] === 'dm' && e[1] === 1);
  assert.equal(dmStarts.length, 1, 'Split-Moon dm cutscene emitted exactly ONCE');

  // Tick through cutscene while attempting to chip boss HP — must remain invulnerable!
  for (let i = 0; i < 50; i++) {
    m.hp = 500;
    st = tickMoonsword(sim, st, 0.1);
    assert.ok(st);
    assert.ok(m.hp >= phase2Floor, 'boss remains invulnerable during 5.4s cutscene');
  }
  assert.ok(st!.transitionT > 0 && st!.transitionT < 0.6, 'still finishing 5.4s cutscene at 5.0s');
  assert.equal(st!.summonedShades, false, 'shades not summoned before cutscene ends');

  // Finish remaining 0.4s+ of cutscene
  for (let i = 0; i < 6; i++) {
    st = tickMoonsword(sim, st, 0.1);
    assert.ok(st);
  }
  assert.equal(st!.transitionT, 0, 'cutscene hold completed');
  assert.equal(st!.summonedShades, true, '2 moonspawn shades summoned on Phase 2 combat start');
  const shades = realm.mobs.list.filter((q) => q.active && q.id !== m.id && q.def.key === 'moonspawn');
  assert.equal(shades.length, 2, 'exactly 2 moonspawn shades active');

  // Cycle Phase 2 attacks until Sundered Rift Plunge (attack 3 -> atkState 5 + 12-bolt radial ring + slamRing)
  fx.length = 0;
  let sawRiftPlunge = false;
  let maxSingleTickMoonblades = 0;
  for (let i = 0; i < 200; i++) {
    p.stats.hp = p.stats.maxHp;
    realm.proj.clear();
    st = tickMoonsword(sim, st, 0.05);
    assert.ok(st);
    if (st.atkState === 5) sawRiftPlunge = true;
    const spawned = realm.proj.list.filter((q) => q.active && q.key === 'moonblade').length;
    if (spawned > maxSingleTickMoonblades) maxSingleTickMoonblades = spawned;
    if (sawRiftPlunge && maxSingleTickMoonblades >= 12) break;
  }

  assert.ok(sawRiftPlunge, 'Phase 2 executed Sundered Rift Plunge (atkState 5)');
  assert.ok(
    maxSingleTickMoonblades >= 12,
    `Sundered Rift Plunge fired 12-bolt radial moonblade ring (got ${maxSingleTickMoonblades})`,
  );
  assert.ok(
    fx.some((e) => e[0] === 'p' && e[1] === BURST.slamRing),
    'Sundered Rift Plunge emitted BURST.slamRing',
  );
  assert.ok(
    fx.some((e) => e[0] === 's' && e[1] === 'slam'),
    'Sundered Rift Plunge played slam sound',
  );
  assert.equal(
    fx.filter((e) => e[0] === 'dm' && e[1] === 1).length,
    0,
    'dm cutscene is NEVER re-triggered during Phase 2 combat',
  );
});

test('Defeating Khanda-Candra dissolves Sundered Moon Domain, hides msw view, and drops Seam Essence + mythic loot', () => {
  const { sim, p, realm, fx } = setupSim();
  let st: MoonswordState | null = startMoonsword(sim, p, 5, 11, 5);
  assert.ok(st);
  const m = realm.mobs.byId(st.mobId)!;

  // Enter Phase 2 and complete the 5.4s cutscene
  m.hp = Math.floor(MOONSWORD_HP * MOONSWORD_PHASE2_RATIO);
  st = tickMoonsword(sim, st, 0.05);
  for (let i = 0; i < 60; i++) st = tickMoonsword(sim, st, 0.1);
  assert.ok(st && st.phase === 2 && st.transitionT === 0);

  // Defeat the boss
  fx.length = 0;
  m.hp = 0;
  const after = tickMoonsword(sim, st, 0.05);
  assert.equal(after, null, 'encounter cleared on defeat');

  assert.ok(
    fx.some((e) => e[0] === 'dm' && e[1] === 0),
    'dissolved Sundered Moon Domain with dm=0',
  );
  assert.ok(
    fx.some((e) => e[0] === 'msw' && e[1] === 0 && e[2] === 0),
    'hid 3D armored swordsman view with msw mobId=0',
  );
  assert.ok(
    fx.some((e) => e[0] === 's' && e[1] === 'levelup'),
    'played victory levelup sound',
  );

  const activeDrops = realm.drops.list.filter((d) => d.active);
  const essDrop = activeDrops.find((d) => d.it.k === 'seam_essence');
  assert.ok(essDrop, 'dropped seam_essence');
  assert.ok(essDrop.it.n >= 4 && essDrop.it.n <= 6, `seam_essence count 4-6 (got ${essDrop.it.n})`);

  const mythicPool = new Set([
    'blink_shard',
    'halo_scepter',
    'seeker_harp',
    'splitter_glaive',
    'ember_flail',
    'void_harpoon',
    'vampire_fang',
    'berserk_heart',
  ]);
  assert.ok(
    activeDrops.some((d) => mythicPool.has(d.it.k)),
    'dropped a guaranteed mythic relic',
  );
  if (ITEMS.has('eclipse_cleaver')) {
    assert.ok(
      activeDrops.some((d) => d.it.k === 'eclipse_cleaver'),
      'dropped guaranteed eclipse_cleaver greatsword',
    );
  }
});
