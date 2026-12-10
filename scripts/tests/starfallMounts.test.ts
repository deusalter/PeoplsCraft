// Unit & integration tests for Rideable Mount definitions (`src/data/mounts.ts`),
// Starfall Meteor Shower simulation (`src/sim/starfall.ts`), and 3D StarfallView (`src/render/starfallView.ts`).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { B } from '../../src/data/blocks';
import { ITEMS } from '../../src/data/items';
import { MOUNTS, bestMountIn, mountOf } from '../../src/data/mounts';
import { StarfallView } from '../../src/render/starfallView';
import type { ChunkSource } from '../../src/sim/chunksource';
import { BURST, type Fx, type Sink } from '../../src/sim/fx';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import { maybeAutoStarfall, startStarfall, tickStarfall, type StarfallState } from '../../src/sim/starfall';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { sendTp } from '../../src/sim/travel';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';

const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };

function testStore(floorY = 12): { store: RealmStore; placed: Map<string, number> } {
  const placed = new Map<string, number>();
  const store: RealmStore = {
    onChange: null,
    getBlock: (x, y, z) => {
      const k = `${x},${y},${z}`;
      if (placed.has(k)) return placed.get(k)!;
      return y >= 0 && y <= floorY ? B.stone : 0;
    },
    ready: () => true,
    topY: () => floorY,
    biomeAt: () => 0,
    setBlock: (x, y, z, id) => {
      placed.set(`${x},${y},${z}`, id);
      return true;
    },
    getEnt: (): BlockEnt | null => null,
    setEnt: (): BlockEnt | null => null,
    removeEnt() {},
    sky: () => 15,
    block: () => 0,
    chunkEnts: () => null,
    areaReady: () => true,
    touch() {},
  };
  return { store, placed };
}

const worldRecord = (clock = 0.72): WorldRecord => ({
  format: 2,
  id: 'w-starfall',
  name: 'StarfallTest',
  seed: 2026,
  seedText: '2026',
  created: 0,
  played: 0,
  owner: 'local',
  palettes: [],
  names: {},
  state: {
    clock,
    tick: 1200,
    rnd: 98765,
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

function setupSim(clock = 0.72) {
  const fx: Fx[] = [];
  const { store, placed } = testStore(12);
  const sink: Sink = {
    emit(_to, e) {
      fx.push(e);
    },
    send() {},
    broadcast() {},
  };
  const sim = new Sim(
    worldRecord(clock),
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
  const p = sim.join('p1', 'Stargazer', null, false);
  p.loading = false;
  p.clientReady = true;
  p.arriving = -1;
  p.body.teleport(0.5, 13, 0.5);
  sendTp(sim, p, false);
  p.grounded = true;
  p.fallPeak = 13;
  p.riseY = 13;
  p.riseTick = sim.tick;
  return { sim, p, realm: sim.realms[0], fx, placed };
}

test('MOUNTS defines all 3 tiers with monotonic speedMul, hoverboard liquid skimming, and bestMountIn picks highest tier', () => {
  assert.equal(MOUNTS.length, 3);
  assert.deepEqual(
    MOUNTS.map((m) => m.key),
    ['ash_hound_whistle', 'cloud_strider_bridle', 'astral_hoverboard'],
  );
  assert.deepEqual(
    MOUNTS.map((m) => m.tier),
    [1, 2, 3],
  );

  // Monotonically increasing speedMul across tiers
  assert.ok(MOUNTS[0].speedMul < MOUNTS[1].speedMul);
  assert.ok(MOUNTS[1].speedMul < MOUNTS[2].speedMul);
  assert.equal(MOUNTS[0].speedMul, 1.65);
  assert.equal(MOUNTS[1].speedMul, 1.85);
  assert.equal(MOUNTS[2].speedMul, 2.05);

  const hound = mountOf('ash_hound_whistle')!;
  const strider = mountOf('cloud_strider_bridle')!;
  const board = mountOf('astral_hoverboard')!;
  assert.ok(hound && strider && board);
  assert.equal(hound.skimLiquids, false);
  assert.equal(strider.skimLiquids, false);
  assert.equal(board.skimLiquids, true);
  assert.equal(hound.noFallDmg, false);
  assert.equal(strider.noFallDmg, true);
  assert.equal(board.noFallDmg, true);
  assert.equal(mountOf('not_a_mount'), null);
  assert.equal(mountOf(null), null);
  assert.equal(mountOf(undefined), null);

  assert.equal(bestMountIn(['stick', 'ash_hound_whistle', 'cloud_strider_bridle'])?.key, 'cloud_strider_bridle');
  assert.equal(bestMountIn(['astral_hoverboard', 'ash_hound_whistle'])?.key, 'astral_hoverboard');
  assert.equal(bestMountIn(['stick', 'torch']), null);
});

test('startStarfall + tickStarfall spawns fallen stars, drops Major Astral Meteorite with guardians & cache, and ends with sf=0', () => {
  const { sim, realm, fx, placed } = setupSim(0.72);
  let st: StarfallState | null = startStarfall(sim, 0, 60);
  assert.ok(st);
  assert.equal(st.active, true);
  assert.equal(st.timer, 60);
  assert.equal(st.meteorDropped, false);
  assert.equal(st.starsSpawned, 0);

  const sfEvents = (): readonly unknown[][] => fx.filter((e) => (e as unknown[])[0] === 'sf') as unknown[][];
  assert.ok(
    sfEvents().some((e) => e[1] === 1),
    'startStarfall emits initial sf=1 streak FX',
  );
  assert.ok(fx.some((e) => e[0] === 's' && e[1] === 'bell'));
  assert.ok(fx.some((e) => e[0] === 's' && e[1] === 'portal'));

  // Tick through the first 30 seconds -> multiple fallen stars + Major Astral Meteorite impact at timer <= 35
  for (let i = 0; i < 60; i++) {
    st = tickStarfall(sim, st, 0.5);
    assert.ok(st, 'starfall stays active during first 30s');
  }

  assert.ok(st!.starsSpawned >= 6, `expected >= 6 fallen stars in 30s, got ${st!.starsSpawned}`);
  assert.equal(st!.meteorDropped, true, 'Major Astral Meteorite dropped halfway through event');

  const fallenStars = sfEvents().filter((e) => e[1] === 2);
  const majorMeteors = sfEvents().filter((e) => e[1] === 3);
  assert.equal(fallenStars.length, st!.starsSpawned);
  assert.equal(majorMeteors.length, 1, 'exactly one colossal meteorite crash emitted');
  assert.ok(
    fx.some((e) => e[0] === 'k' && e[1] === 0.48),
    'colossal meteorite triggers 0.48 camera shake',
  );
  assert.ok(
    fx.some((e) => e[0] === 'p' && e[1] === BURST.slamRing),
    'colossal meteorite emits slamRing burst',
  );
  assert.ok(
    fx.some((e) => e[0] === 's' && e[1] === 'meteor_impact'),
    'starfall plays meteor_impact sound',
  );

  // Verify glowing meteorite crystal/ore cluster carved onto surface
  const placedValues = [...placed.values()];
  assert.ok(placedValues.includes(B.prism_crystal), 'carved prism_crystal blocks on surface');
  assert.ok(placedValues.includes(B.aetherium_ore), 'carved aetherium_ore blocks on surface');

  // Verify 2 aether_wisp guardians spawned
  const wisps = realm.mobs.list.filter((m) => m.active && m.def.key === 'aether_wisp');
  assert.equal(wisps.length, 2, `expected 2 aether_wisp guardians, got ${wisps.length}`);

  // Verify crystal/star shard & seam_essence cache drops
  const expectedStarKey = ITEMS.has('star_shard') ? 'star_shard' : 'mana_crystal';
  const activeDrops = realm.drops.list.filter((d) => d.active);
  const starTotal = activeDrops
    .filter((d) => d.it.k === expectedStarKey)
    .reduce((sum, d) => sum + d.it.n, 0);
  assert.ok(starTotal >= st!.starsSpawned + 3, `expected fallen stars + meteorite shard cache (got ${starTotal})`);
  if (ITEMS.has('seam_essence')) {
    const essTotal = activeDrops
      .filter((d) => d.it.k === 'seam_essence')
      .reduce((sum, d) => sum + d.it.n, 0);
    assert.ok(essTotal >= 1 && essTotal <= 2, `expected 1-2 seam_essence cache (got ${essTotal})`);
  }

  // Finish remaining 30 seconds -> cleanly terminates with sf=0
  for (let i = 0; i < 65 && st; i++) {
    st = tickStarfall(sim, st, 0.5);
  }
  assert.equal(st, null, 'starfall ends cleanly when timer reaches 0');
  assert.ok(
    sfEvents().some((e) => e[1] === 0),
    'starfall emits sf=0 on completion',
  );

  // maybeAutoStarfall never triggers during daytime and eventually triggers deterministically at night
  const daySetup = setupSim(0.25);
  assert.equal(daySetup.sim.isNight(), false);
  for (let i = 0; i < 500; i++) {
    assert.equal(maybeAutoStarfall(daySetup.sim, null), null);
  }
  const nightSetup = setupSim(0.75);
  assert.equal(nightSetup.sim.isNight(), true);
  let auto: StarfallState | null = null;
  for (let i = 0; i < 3000 && !auto; i++) {
    auto = maybeAutoStarfall(nightSetup.sim, null);
  }
  assert.ok(auto && auto.active, 'maybeAutoStarfall deterministically starts natural night shower');
});

test('StarfallView tracks showerActive, animates falling stars & colossal meteors, and cleans up expired streaks', () => {
  const scene = new THREE.Scene();
  const view = new StarfallView(scene);
  const camPos = { x: 0, y: 64, z: 0 };

  assert.equal(view.showerActive, false);
  assert.equal(view.activeStreaks(), 0);
  assert.equal(scene.children.includes(view.group), true);

  // Start shower
  view.onEvent(1, 0, 64, 0, false);
  assert.equal(view.showerActive, true);

  // Trigger a fallen star streak and a colossal meteorite crash
  view.onEvent(2, 12, 64, -8, false);
  view.onEvent(3, -18, 64, 14, true);
  assert.equal(view.activeStreaks(), 2);

  // Advance partway through the 0.85s descent: streaks stay active and move downward
  let time = 0;
  for (let i = 0; i < 4; i++) {
    time += 0.1;
    view.update(0.1, time, camPos);
  }
  assert.equal(view.activeStreaks(), 2, 'streaks remain active mid-descent at 0.4s');

  // Advance past 0.85s: both streaks complete impact and clean up
  for (let i = 0; i < 6; i++) {
    time += 0.1;
    view.update(0.1, time, camPos);
  }
  assert.equal(view.activeStreaks(), 0, 'expired streaks clean up cleanly after impact');

  // Pool cap handles burst beyond 12 without exceeding 12 active slots
  for (let i = 0; i < 16; i++) {
    view.onEvent(2, i * 2, 64, -i, false);
  }
  assert.equal(view.activeStreaks(), 12);
  for (let i = 0; i < 10; i++) {
    time += 0.1;
    view.update(0.1, time, camPos);
  }
  assert.equal(view.activeStreaks(), 0);

  // End shower & dispose cleanly
  view.onEvent(0, 0, 0, 0, false);
  assert.equal(view.showerActive, false);

  view.dispose();
  assert.equal(scene.children.includes(view.group), false);
});
