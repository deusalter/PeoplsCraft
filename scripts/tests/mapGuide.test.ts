// Comprehensive deterministic tests for:
// 1. Waystone & Town Hub Fast-Travel Simulation (src/sim/travel.ts, src/sim/known.ts)
// 2. World Map Model & Interactive Map UI (src/ui/models/map.ts, src/ui/play/map.ts, src/ui/kit/screens/play/mapview.ts)
// 3. Awakening Guide, Progression Compendium & Bounty Board Journal UI (src/ui/models/awakening.ts, src/ui/play/books.ts, books/awakening.ts, books/journal.ts)
import assert from 'node:assert/strict';
import test from 'node:test';
import { RpgMirror } from '../../src/client/rpg';
import { type Member, Social } from '../../src/client/social';
import { GEN } from '../../src/core/constants';
import { tx } from '../../src/core/text';
import { ACTIVE_SKILLS } from '../../src/data/activeSkills';
import { AWAKENING_ACTS, AWAKENING_MILESTONES } from '../../src/data/awakening';
import { CELL } from '../../src/data/map';
import { BOSSES } from '../../src/data/mobs';
import { REACTIONS } from '../../src/data/synergy';
import type { C2S, S2C } from '../../src/net/protocol';
import { checkC2S } from '../../src/net/validate';
import { STEP } from '../../src/sim/clock';
import { Inventory } from '../../src/sim/inventory';
import { travelMsg } from '../../src/sim/known';
import type { SimPlayer } from '../../src/sim/player';
import { PlayerStats } from '../../src/sim/stats';
import { freeChargesLeft } from '../../src/sim/townProgression';
import { fastTravelTo, waystoneMatches } from '../../src/sim/travel';
import { TURNING_FLAG, chunkHasPostTurningSeam } from '../../src/sim/worldEvolution';
import { ALTAR_MARK } from '../../src/ui/kit/art/chart';
import type { Live, Node, PointerEv, Ui } from '../../src/ui/kit/node';
import { PAGE_BOTTOM, PAGE_TEXT } from '../../src/ui/kit/parts/book';
import {
  ALTAR_DONE_MARK,
  LANDMARK_MARK,
  SEAM_MARK,
  TOWN_MARK,
  WAYSTONE_MARK,
  chartUnit,
} from '../../src/ui/kit/parts/chart';
import type { PixelMap } from '../../src/ui/kit/pixmap';
import { layout } from '../../src/ui/kit/scale';
import {
  AWAKENING_SPREADS,
  awakeningPages,
  awakeningRowCount,
} from '../../src/ui/kit/screens/books/awakening';
import {
  type JournalSection,
  SECTIONS,
  journalScreen,
} from '../../src/ui/kit/screens/books/journal';
import { CHART_H, CHART_W } from '../../src/ui/kit/screens/play/mapview';
import { GridSurface } from '../../src/ui/kit/surface';
import { awakeningModel } from '../../src/ui/models/awakening';
import { type MapInput, type MapModel, mapModel, placesPending } from '../../src/ui/models/map';
import { journalView } from '../../src/ui/play/books';
import type { PlayGame } from '../../src/ui/play/game';
import { mapWindow } from '../../src/ui/play/map';
import { Climate } from '../../src/world/gen/climate';
import { structAt, structRow } from '../../src/world/gen/structures';
import { type Rig, crew, put } from './codexlib';

// ---- Shared test helpers ---------------------------------------------------------------------

const LIVE_IDLE: Live = { hover: false, down: false, focus: false, t: 0 };

function told(r: Rig, p: SimPlayer): string[] {
  return r.ev
    .filter(([to, e]) => (to as { p?: number }).p === p.slot && e[0] === 't')
    .map(([, e]) => e[1] as string);
}

function arrive(p: SimPlayer): void {
  p.loading = false;
  p.clientReady = true;
  p.arriving = -1;
  p.pendingBed = false;
}

function clearInv(p: SimPlayer): void {
  p.inv.slots.fill(null);
  p.inv.touch();
}

function secs(r: Rig, s: number): void {
  r.sim.shared.tick += Math.round(s / STEP);
}

function fakeMember(slot: number, name: string, self = false): Member {
  return {
    slot,
    name,
    dim: 0,
    level: 8,
    armor: ['', '', ''],
    held: '',
    bed: null,
    sk: '',
    self,
    x: 0,
    z: 0,
    placed: true,
    flags: 0,
    lost: false,
  };
}

function fakeUi(): Ui {
  const L = layout(1280, 720);
  const scroll = new Map<string, number>();
  return {
    w: L.w,
    h: L.h,
    layout: L,
    t: 0,
    held: null,
    invalidate() {},
    wake() {},
    cue() {},
    refuse() {},
    focusOn() {},
    focused: () => null,
    scroll: (id: string) => scroll.get(id) ?? 0,
    setScroll: (id: string, v: number) => {
      scroll.set(id, v);
    },
    field: () => undefined,
  } as unknown as Ui;
}

function findNode(root: Node, id: string): Node | null {
  if (root.id === id) return root;
  for (const k of root.kids ?? []) {
    const found = findNode(k, id);
    if (found) return found;
  }
  return null;
}

function paintTree(node: Node, s: GridSurface): void {
  s.translate(node.x, node.y);
  if (node.clip) s.clip(0, 0, node.w, node.h);
  node.paint?.(s, LIVE_IDLE);
  for (const k of node.kids ?? []) paintTree(k, s);
  if (node.clip) s.unclip();
  s.translate(-node.x, -node.y);
}

function pointerEv(x: number, y: number, button = 0): PointerEv {
  return { x, y, gx: x, gy: y, button, shift: false, ctrl: false, alt: false, double: false };
}

function pixelMapSignature(pm: PixelMap): string {
  return `${pm.w}x${pm.h}:${Array.from(pm.cells).join(',')}`;
}

function runMapModelComplete(input: MapInput): MapModel {
  let m = mapModel(input);
  for (let i = 0; i < 40 && placesPending(); i++) {
    m = mapModel(input);
  }
  return m;
}

// ==============================================================================================
// 1. Waystone & Town Fast-Travel Sim (src/sim/travel.ts & src/sim/known.ts)
// ==============================================================================================

test('waystoneMatches validates placed town_pylon (<=4 blocks, same dim) and seam_wayshrine (<=8 blocks, same dim) and rejects invalid targets', () => {
  const r = crew();
  r.sim.shared.pylons = [
    [0, 100, r.store.top, -50],
    [1, 20, 64, 30],
  ];
  r.sim.shared.landmarks = [
    ['seam_wayshrine', 0, -200, 120],
    ['briar_shrine', 0, 50, 50],
    ['seam_wayshrine', 2, 10, 10],
  ];

  // Placed pylon exact match and boundary (radius 4)
  assert.equal(waystoneMatches(r.sim, 0, 100, -50), true, 'exact pylon match');
  assert.equal(waystoneMatches(r.sim, 0, 104, -50), true, 'pylon at distance 4 matches');
  assert.equal(waystoneMatches(r.sim, 0, 103, -48), true, 'pylon at sqrt(13)<=4 matches');
  assert.equal(waystoneMatches(r.sim, 0, 105, -50), false, 'pylon at distance 5 rejected');
  assert.equal(waystoneMatches(r.sim, 1, 100, -50), false, 'pylon wrong dim rejected');
  assert.equal(waystoneMatches(r.sim, 1, 20, 30), true, 'dim 1 pylon matches in dim 1');

  // Discovered seam_wayshrine exact match and boundary (radius 8)
  assert.equal(waystoneMatches(r.sim, 0, -200, 120), true, 'exact seam_wayshrine match');
  assert.equal(waystoneMatches(r.sim, 0, -192, 120), true, 'seam_wayshrine at distance 8 matches');
  assert.equal(waystoneMatches(r.sim, 0, -191, 120), false, 'seam_wayshrine at distance 9 rejected');
  assert.equal(waystoneMatches(r.sim, 1, -200, 120), false, 'seam_wayshrine wrong dim rejected');
  assert.equal(waystoneMatches(r.sim, 2, 10, 10), true, 'dim 2 seam_wayshrine matches in dim 2');

  // Non-wayshrine landmark, unknown coords, and out-of-range dim rejected
  assert.equal(waystoneMatches(r.sim, 0, 50, 50), false, 'non-wayshrine briar_shrine rejected');
  assert.equal(waystoneMatches(r.sim, 0, 999, 999), false, 'unknown coordinates rejected');
  assert.equal(waystoneMatches(r.sim, 3, 100, -50), false, 'invalid dim 3 rejected');
  assert.equal(waystoneMatches(r.sim, -1, 100, -50), false, 'invalid dim -1 rejected');
});

test('fastTravelTo teleports cleanly to Town Hub, placed pylon, and across unlocked dimensions', () => {
  const r = crew();
  const a = r.a;
  const top = r.store.top;
  const sent: S2C[] = [];
  (r.sim.sink as { send(slot: number, m: S2C): void }).send = (_slot, m) => {
    sent.push(m);
  };

  // Set up Living Town Hub with 2 housed residents + boss:1 => Rank 2 (1 daily free charge)
  r.sim.shared.homes = [
    { x: 120, y: top, z: -80, npc: 'wayfinder' },
    { x: 132, y: top, z: -80, npc: 'smith' },
  ];
  r.sim.addFlag('boss:1');
  r.sim.shared.pylons = [
    [0, -140, top, 90],
    [1, 40, top, -30],
    [2, -60, top, 50],
  ];

  // 1. Town Hub jump using recall_stone (does NOT consume free charge or waystone_charge)
  clearInv(a);
  a.inv.add({ k: 'recall_stone', n: 1 });
  a.inv.add({ k: 'waystone_charge', n: 2 });
  a.body.teleport(0.5, top, 0.5);
  assert.equal(freeChargesLeft(r.sim, a), 1);

  assert.equal(fastTravelTo(r.sim, a, { kind: 'town' }), true);
  assert.equal(a.dim, 0);
  assert.ok(Math.hypot(a.body.x - 120.5, a.body.z - -79.5) <= 3, `teleported near Town Hub: (${a.body.x}, ${a.body.z})`);
  assert.equal(a.recallT, 20);
  assert.equal(freeChargesLeft(r.sim, a), 1, 'recall_stone preserves free town charge');
  assert.equal(a.inv.count('waystone_charge'), 2, 'recall_stone preserves waystone_charge');
  assert.ok(sent.some((m) => m.t === 'tp' && m.dim === 0), 'tp packet sent');

  // 2. Waystone jump in Overworld via travelMsg (spends free daily Town charge first)
  arrive(a);
  a.recallT = 0;
  assert.equal(
    travelMsg(r.sim, a, { t: 'travel', to: { kind: 'waystone', dim: 0, x: -140, y: top, z: 90 } }),
    true,
  );
  assert.equal(a.dim, 0);
  assert.ok(Math.hypot(a.body.x - -139.5, a.body.z - 90.5) <= 3, 'teleported to Overworld pylon');
  assert.equal(a.recallT, 15);
  assert.equal(freeChargesLeft(r.sim, a), 0, 'daily free charge consumed first');
  assert.equal(a.inv.count('waystone_charge'), 2, 'item waystone_charge untouched when free charge used');

  // 3. Standing next to the placed pylon allows FREE jump across dimension once dim:1 is unlocked
  arrive(a);
  a.recallT = 0;
  r.sim.addFlag('dim:1');
  a.body.teleport(-139.5, top, 90.5); // right next to Overworld pylon [-140, top, 90]
  assert.equal(
    fastTravelTo(r.sim, a, { kind: 'waystone', dim: 1, x: 40, y: top, z: -30 }),
    true,
  );
  assert.equal(a.dim, 1, 'crossed into The Hollow (dim 1)');
  assert.ok(r.sim.realms[1].players.includes(a) && !r.sim.realms[0].players.includes(a));
  assert.ok(Math.hypot(a.body.x - 40.5, a.body.z - -29.5) <= 3, 'landed at Hollow pylon');
  assert.equal(a.inv.count('waystone_charge'), 2, 'standing next to a placed pylon jumps for free');

  // 4. Away from any pylon with 0 free charges: consumes 1 waystone_charge to cross to dim 2 when dim:2 is unlocked
  arrive(a);
  a.recallT = 0;
  r.sim.addFlag('dim:2');
  a.body.teleport(250.5, top, 250.5); // far from Hollow pylon
  assert.equal(
    fastTravelTo(r.sim, a, { kind: 'waystone', dim: 2, x: -60, y: top, z: 50 }),
    true,
  );
  assert.equal(a.dim, 2, 'crossed into The Islands (dim 2)');
  assert.ok(r.sim.realms[2].players.includes(a) && !r.sim.realms[1].players.includes(a));
  assert.equal(a.inv.count('waystone_charge'), 1, 'consumed 1 waystone_charge when away from pylon');

  // 5. Fast-travel to a discovered Overworld seam_wayshrine from dim 2 (away from pylon -> consumes last waystone_charge)
  r.sim.shared.landmarks = [['seam_wayshrine', 0, 210, -170]];
  arrive(a);
  a.recallT = 0;
  a.body.teleport(200.5, top, 200.5);
  assert.equal(
    fastTravelTo(r.sim, a, { kind: 'waystone', dim: 0, x: 214, y: top, z: -170 }),
    true,
  );
  assert.equal(a.dim, 0, 'returned to Overworld via seam_wayshrine');
  assert.ok(Math.hypot(a.body.x - 210.5, a.body.z - -169.5) <= 3, 'landed at seam_wayshrine origin');
  assert.equal(a.inv.count('waystone_charge'), 0, 'consumed remaining waystone_charge');

  // 6. Town Hub jump from dim 1 back to Overworld Town Hub using recall_stone
  arrive(a);
  a.recallT = 0;
  r.sim.realms[0].players.splice(r.sim.realms[0].players.indexOf(a), 1);
  r.sim.realms[1].players.push(a);
  a.dim = 1;
  a.body.teleport(0.5, top, 0.5);
  assert.equal(fastTravelTo(r.sim, a, { kind: 'town' }), true);
  assert.equal(a.dim, 0, 'town jump crosses back to Overworld');
  assert.ok(Math.hypot(a.body.x - 120.5, a.body.z - -79.5) <= 3);
});

test('fastTravelTo refuses unvisited dimensions, combat (inFight), cooldown (recallT > 0), unknown waystones, and missing charges', () => {
  const r = crew();
  const a = r.a;
  const top = r.store.top;
  r.sim.shared.homes = [{ x: 80, y: top, z: 80, npc: 'wayfinder' }];
  r.sim.shared.pylons = [
    [0, 60, top, 60],
    [1, 20, top, 20],
    [2, 30, top, 30],
  ];
  clearInv(a);
  a.inv.add({ k: 'waystone_charge', n: 3 });
  a.body.teleport(0.5, top, 0.5);

  // Refuses unvisited dimensions (dim:1 and dim:2 flags not set)
  assert.equal(fastTravelTo(r.sim, a, { kind: 'waystone', dim: 1, x: 20, y: top, z: 20 }), false);
  assert.equal(a.dim, 0);
  assert.ok(told(r, a).includes(tx('map.ui:no_crossing')));
  assert.equal(fastTravelTo(r.sim, a, { kind: 'waystone', dim: 2, x: 30, y: top, z: 30 }), false);
  assert.equal(a.inv.count('waystone_charge'), 3, 'no charge spent on refused crossing');

  // Refuses unknown waystone coordinates
  assert.equal(fastTravelTo(r.sim, a, { kind: 'waystone', dim: 0, x: 500, y: top, z: 500 }), false);
  assert.ok(told(r, a).includes(tx('map.ui:waystone_invalid')));
  assert.equal(a.inv.count('waystone_charge'), 3);

  // Refuses during cooldown (recallT > 0)
  a.recallT = 9.2;
  assert.equal(fastTravelTo(r.sim, a, { kind: 'town' }), false);
  assert.ok(told(r, a).includes(tx('map.ui:cooling', { s: 10 })));
  assert.equal(fastTravelTo(r.sim, a, { kind: 'waystone', dim: 0, x: 60, y: top, z: 60 }), false);
  assert.equal(a.inv.count('waystone_charge'), 3, 'no charge spent during cooldown');

  // Refuses during combat (inFight: recent hit + hostile targeting within 12 blocks)
  a.recallT = 0;
  r.ev.length = 0;
  const mob = put(r, 'gloomshade', 5.5, top, 0.5);
  mob.tp = a;
  assert.equal(fastTravelTo(r.sim, a, { kind: 'waystone', dim: 0, x: 60, y: top, z: 60 }), false);
  assert.ok(told(r, a).includes(tx('map.ui:fight')));
  assert.equal(fastTravelTo(r.sim, a, { kind: 'town' }), false);
  assert.equal(a.inv.count('waystone_charge'), 3, 'no charge spent during combat');

  // Remove mob and check recent-blow timer blocks until 10s elapse
  r.realm.mobs.remove(mob);
  a.fightT = r.sim.tick;
  secs(r, 4);
  assert.equal(fastTravelTo(r.sim, a, { kind: 'waystone', dim: 0, x: 60, y: top, z: 60 }), false);
  secs(r, 6.5);

  // Refuses when out of charges (no recall_stone, 0 free charges at Rank 1, 0 waystone_charge)
  clearInv(a);
  r.ev.length = 0;
  assert.equal(fastTravelTo(r.sim, a, { kind: 'town' }), false);
  assert.ok(told(r, a).includes(tx('map.ui:no_charge')));
  assert.equal(fastTravelTo(r.sim, a, { kind: 'waystone', dim: 0, x: 60, y: top, z: 60 }), false);

  // Town Hub jump without recall_stone succeeds by consuming waystone_charge
  a.inv.add({ k: 'waystone_charge', n: 1 });
  assert.equal(fastTravelTo(r.sim, a, { kind: 'town' }), true);
  assert.equal(a.inv.count('waystone_charge'), 0, 'town jump consumed waystone_charge when lacking recall_stone');
  assert.ok(Math.hypot(a.body.x - 80.5, a.body.z - 80.5) <= 3);
});

// ==============================================================================================
// 2. World Map Model & Interactive Map UI (map.ts, play/map.ts, mapview.ts)
// ==============================================================================================

test('mapModel surfaces Town Hub, placed Waystones, seam_wayshrine promotion, Boss Altar defeated toggle, Landmarks, and Era-II Seam Veins', () => {
  const seed = 42;
  const climate = new Climate(seed);
  const rpg = new RpgMirror();
  const inv = new Inventory();

  // Locate a deterministic arena1 (Boss 1 altar) in Overworld
  const arena1 = structRow('arena1')!;
  let altarOrigin: [number, number, number] | null = null;
  outer: for (let rz = -3; rz <= 3; rz++) {
    for (let rx = -3; rx <= 3; rx++) {
      const o = structAt(arena1, rx, rz, seed, climate, GEN);
      if (o) {
        altarOrigin = o;
        break outer;
      }
    }
  }
  assert.ok(altarOrigin, 'found deterministic arena1 altar for seed 42');

  // Locate a deterministic post-Turning seam chunk near (0,0)
  let seamChunk: [number, number] | null = null;
  for (let r = 0; r <= 12 && !seamChunk; r++) {
    for (let cz = -r; cz <= r && !seamChunk; cz++) {
      for (let cx = -r; cx <= r && !seamChunk; cx++) {
        if (chunkHasPostTurningSeam(seed, cx, cz)) seamChunk = [cx, cz];
      }
    }
  }
  assert.ok(seamChunk, 'found deterministic post-Turning seam chunk near origin');

  // Mark cells containing the altar and the deterministic seam chunk as known
  rpg.known.add(0, [
    Math.floor(altarOrigin[0] / CELL),
    Math.floor(altarOrigin[2] / CELL),
    Math.floor((seamChunk[0] * 16 + 8) / CELL),
    Math.floor((seamChunk[1] * 16 + 8) / CELL),
  ]);

  // Populate Town Hub, placed Waystone Pylons, discovered Landmarks (incl. seam_wayshrine), and recorded Seam Veins
  rpg.town = {
    rank: 3,
    score: 11,
    housed: 4,
    bosses: 3,
    acts: 1,
    aura: 3,
    freeCharges: 2,
    hub: [16, 65, -24],
    bounties: [],
  };
  rpg.rev.town++;
  rpg.pylons = [
    [0, 64, 66, 32],
    [1, -12, 64, 18],
  ];
  rpg.rev.pylons++;
  rpg.landmarks = [
    ['seam_wayshrine', 0, -48, 40],
    ['briar_shrine', 0, 128, -64],
  ];
  rpg.rev.landmarks++;
  rpg.seamVeins = [[24, 24]];
  rpg.rev.seamVeins++;

  const baseInput = (flags: ReadonlySet<string>, tab: 0 | 1 | 2 = 0): MapInput => ({
    seed,
    gen: GEN,
    climate,
    rpg,
    members: [fakeMember(1, 'Ada', true)],
    pings: [],
    me: { dim: 0, x: 0, z: 0, yaw: 0 },
    bed: null,
    fall: null,
    flags,
    tab,
    scale: 4,
    players: [],
    inv,
    recallT: 0,
  });

  // Pre-Turning & Boss 1 alive
  const mBefore = runMapModelComplete(baseInput(new Set()));

  const townPin = mBefore.places.find((p) => p.id === 'town:hub');
  assert.ok(townPin, 'Town Hub pin surfaced');
  assert.equal(townPin.category, 'town');
  assert.deepEqual(townPin.fastTravel, { kind: 'town', dim: 0, x: 16, y: 65, z: -24 });

  const pylonPin = mBefore.places.find((p) => p.id === 'waystone:0,64,66,32');
  assert.ok(pylonPin, 'Overworld placed Waystone Pylon surfaced');
  assert.equal(pylonPin.category, 'waystone');
  assert.deepEqual(pylonPin.fastTravel, { kind: 'waystone', dim: 0, x: 64, y: 66, z: 32 });
  assert.equal(
    mBefore.places.some((p) => p.id.startsWith('waystone:1,')),
    false,
    'dim-1 pylon is not listed on Overworld tab',
  );

  const wayshrinePin = mBefore.places.find((p) => p.id === 'wayshrine:0,-48,40');
  assert.ok(wayshrinePin, 'discovered seam_wayshrine promoted to fast-travel Waystone');
  assert.equal(wayshrinePin.kind, 'waystone');
  assert.equal(wayshrinePin.category, 'waystone');
  assert.equal(wayshrinePin.fastTravel?.kind, 'waystone');
  assert.equal(wayshrinePin.fastTravel?.x, -48);
  assert.equal(wayshrinePin.fastTravel?.z, 40);

  const briarPin = mBefore.places.find((p) => p.kind === 'briar_shrine');
  assert.ok(briarPin, 'discovered briar_shrine landmark surfaced');
  assert.equal(briarPin.category, 'landmark');
  assert.equal(briarPin.fastTravel, undefined);

  const altarBefore = mBefore.places.find((p) => p.kind === 'arena1');
  assert.ok(altarBefore, 'Boss Altar arena1 surfaced in known cell');
  assert.equal(altarBefore.category, 'altar');
  assert.equal(altarBefore.defeated, false, 'arena1 not defeated before boss:1 flag');

  assert.equal(
    mBefore.places.some((p) => p.category === 'seam'),
    false,
    'Era-II Seam Veins hidden before Turning / boss:3',
  );

  // Defeat boss:1 + trigger Era-II Turning (world:turning_erupted)
  const mTurning = runMapModelComplete(baseInput(new Set(['boss:1', TURNING_FLAG])));
  const altarAfter = mTurning.places.find((p) => p.kind === 'arena1');
  assert.ok(altarAfter);
  assert.equal(altarAfter.defeated, true, 'arena1 defeated flips true on boss:1 flag');
  assert.equal(altarAfter.detail, tx('ui.crew:altar_done'));

  const seams = mTurning.places.filter((p) => p.category === 'seam');
  assert.ok(seams.some((s) => s.id === 'seam:24,24'), 'recorded Turning seam vein surfaced');
  assert.ok(
    seams.some((s) => s.id === `seam_c:${seamChunk![0]},${seamChunk![1]}`),
    'deterministic post-Turning seam chunk surfaced in known area',
  );

  // Also verify boss:3 alone enables Era-II Turning seam veins
  const mBoss3 = runMapModelComplete(baseInput(new Set(['boss:3'])));
  assert.ok(
    mBoss3.places.some((p) => p.category === 'seam'),
    'boss:3 flag alone activates Era-II Turning seam veins on map',
  );

  // Verify dim 1 tab surfaces dim-1 pylon when dim:1 is unlocked
  const mHollow = runMapModelComplete(baseInput(new Set(['dim:1']), 1));
  assert.equal(mHollow.tab, 1);
  assert.ok(
    mHollow.places.some((p) => p.id === 'waystone:1,-12,64,18' && p.fastTravel?.dim === 1),
    'Hollow tab shows dim-1 Waystone pylon',
  );
});

test('mapWindow renders distinct glyphs (town, waystone, landmark, seam, altar_done) and routes chart clicks to travel vs mark', () => {
  // 1. Verify all five custom glyphs (and altar live) have distinct PixelMap artwork
  const glyphMaps: [string, PixelMap][] = [
    ['town', TOWN_MARK],
    ['waystone', WAYSTONE_MARK],
    ['landmark', LANDMARK_MARK],
    ['seam', SEAM_MARK],
    ['altar_done', ALTAR_DONE_MARK],
    ['altar', ALTAR_MARK],
  ];
  const sigs = glyphMaps.map(([, pm]) => pixelMapSignature(pm));
  assert.equal(
    new Set(sigs).size,
    glyphMaps.length,
    'town, waystone, landmark, seam, altar_done, and altar glyphs must all be visually distinct',
  );

  // 2. Wire up a mapWindow with all 5 place categories at well-separated coordinates around (0,0)
  const sent: C2S[] = [];
  let closed = 0;
  const social = new Social();
  social.slot = 1;
  social.members.set(1, fakeMember(1, 'Ada', true));
  const rpg = new RpgMirror();
  rpg.town.freeCharges = 2;
  const inv = new Inventory();
  inv.add({ k: 'recall_stone', n: 1 });
  inv.add({ k: 'waystone_charge', n: 2 });

  const places: MapModel['places'] = [
    {
      id: 'town:hub',
      kind: 'town',
      name: 'Living Town',
      icon: 'site:town',
      x: -36,
      z: 0,
      killed: false,
      category: 'town',
      fastTravel: { kind: 'town', dim: 0, x: -36, y: 64, z: 0 },
      detail: 'Rank 3',
    },
    {
      id: 'waystone:0,36,65,0',
      kind: 'waystone',
      name: 'Waystone',
      icon: 'site:waystone',
      x: 36,
      z: 0,
      killed: false,
      category: 'waystone',
      fastTravel: { kind: 'waystone', dim: 0, x: 36, y: 65, z: 0 },
      detail: 'Click to travel',
    },
    {
      id: 'landmark:briar_shrine@0,-36',
      kind: 'briar_shrine',
      name: 'Briar Shrine',
      icon: 'site:briar_shrine',
      x: 0,
      z: -36,
      killed: false,
      category: 'landmark',
    },
    {
      id: 'seam:36,-36',
      kind: 'seam',
      name: 'Seam Vein',
      icon: 'site:seam',
      x: 36,
      z: -36,
      killed: false,
      category: 'seam',
    },
    {
      id: 'arena1@0,0',
      kind: 'arena1',
      name: 'Vanahar Altar',
      icon: 'site:arena1',
      x: -36,
      z: -36,
      killed: false,
      defeated: true,
      category: 'altar',
    },
  ];

  const modelData: MapModel = {
    tab: 0,
    tabs: [{ key: 0, name: 'Living Ground' }],
    scale: 2,
    centre: { x: 0, z: 0 },
    me: { x: 0, z: 0, yaw: 0 },
    friends: [],
    pings: [],
    places,
    landmarks: [],
    marks: [],
    gates: [],
    store: null,
    bed: null,
    fall: null,
    nearEnds: [],
    travel: { can: true, cooling: 0, why: null, charges: 2, freeCharges: 2, hasRecall: true },
    held: [],
    plan: null,
    cells: () => [],
    sub: () => null,
  };

  const g = {
    inv,
    stats: new PlayerStats(),
    rpg,
    social,
    flags: new Set<string>(['boss:1', TURNING_FLAG]),
    dim: 0,
    clock: 0.25,
    player: { x: 0, y: 64, z: 0, yaw: 0 },
    worldSpawn: [0, 0] as [number, number],
    climate: { biomeAt: () => 0 },
    invc: { send: () => ({ ok: true }) },
    session: {
      send(m: C2S) {
        sent.push(m);
      },
      act() {},
    },
    mapInput: () => modelData,
  } as unknown as PlayGame;

  const ui = fakeUi();
  const mw = mapWindow(g, () => {
    closed++;
  });
  const root = mw.build(ui);

  // Paint the full map screen to GridSurface and confirm all 5 glyphs render without throwing
  const surf = new GridSurface(ui.w, ui.h);
  paintTree(root, surf);

  // Extract chart node (with empty known cells & player at (0,0), fit() picks zoom=1, centre=(0,0))
  const chart = findNode(root, 'map.chart');
  assert.ok(chart, 'map.chart node exists');

  // Verify the chart painted non-empty distinct 9x9 patches at each of the 5 glyph coordinates
  const patchAt = (wx: number, wz: number): string => {
    // chart itself paints relative to (0,0); let's paint chart standalone onto a clean surface to sample exact glyph pixels
    const cs = new GridSurface(CHART_W, CHART_H);
    chart.paint?.(cs, LIVE_IDLE);
    const [u, w] = chartUnit(CHART_W, CHART_H, 1, 0, 0, wx, wz);
    const vals: number[] = [];
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) vals.push(cs.at(u + dx, w + dy));
    }
    return vals.join(',');
  };
  const renderedPatches = [
    patchAt(-36, 0), // town
    patchAt(36, 0), // waystone
    patchAt(0, -36), // landmark
    patchAt(36, -36), // seam
    patchAt(-36, -36), // altar_done
  ];
  assert.equal(
    new Set(renderedPatches).size,
    5,
    'rendered chart pixel footprints for town, waystone, landmark, seam, and altar_done are all distinct',
  );

  // Click fast-travelable Waystone pin at (36, 0) -> sends { t: 'travel', to: { kind: 'waystone', ... } }
  const [wu, ww] = chartUnit(CHART_W, CHART_H, 1, 0, 0, 36, 0);
  chart.on?.down?.(pointerEv(wu, ww, 0));
  chart.on?.click?.(pointerEv(wu, ww, 0));
  assert.deepEqual(sent.at(-1), {
    t: 'travel',
    to: { kind: 'waystone', dim: 0, x: 36, y: 65, z: 0 },
  });
  assert.ok(checkC2S(sent.at(-1)) !== null, 'waystone travel C2S payload passes checkC2S');
  assert.equal(closed, 1);

  // Click fast-travelable Town Hub pin at (-36, 0) -> sends { t: 'travel', to: { kind: 'town', ... } }
  const [tu, tw] = chartUnit(CHART_W, CHART_H, 1, 0, 0, -36, 0);
  chart.on?.down?.(pointerEv(tu, tw, 0));
  chart.on?.click?.(pointerEv(tu, tw, 0));
  assert.deepEqual(sent.at(-1), {
    t: 'travel',
    to: { kind: 'town', dim: 0, x: -36, y: 64, z: 0 },
  });
  assert.ok(checkC2S(sent.at(-1)) !== null, 'town travel C2S payload passes checkC2S');
  assert.equal(closed, 2);

  // Click empty ground at (0, 44) -> sends { t: 'mark', d: 0, x: 0, z: 44, i: 0 }
  const [eu, ew] = chartUnit(CHART_W, CHART_H, 1, 0, 0, 0, 44);
  chart.on?.down?.(pointerEv(eu, ew, 0));
  chart.on?.click?.(pointerEv(eu, ew, 0));
  assert.deepEqual(sent.at(-1), { t: 'mark', d: 0, x: 0, z: 44, i: 0 });
  assert.ok(checkC2S(sent.at(-1)) !== null, 'mark C2S payload passes checkC2S');
  assert.equal(closed, 2, 'placing a mark does not close the map');

  // Clicking a fast-travelable Waystone pin while cooling down does NOT send travel
  const sentBeforeCool = sent.length;
  modelData.travel = { can: false, cooling: 12, why: 'Cooling', charges: 2, freeCharges: 2, hasRecall: true };
  const rootCool = mw.build(ui);
  const chartCool = findNode(rootCool, 'map.chart')!;
  chartCool.on?.down?.(pointerEv(wu, ww, 0));
  chartCool.on?.click?.(pointerEv(wu, ww, 0));
  assert.equal(sent.length, sentBeforeCool, 'waystone click during cooldown does not send travel');
  assert.equal(closed, 2, 'map remains open when fast-travel is unavailable');
});

// ==============================================================================================
// 3. Awakening Guide & Progression Compendium (awakening.ts, books.ts, books/awakening.ts, journal.ts)
// ==============================================================================================

test('awakeningModel returns 4 Acts, 20 Milestones with exact states & bonuses, 36 Active Skills, 6 Reactions, and 12 Bosses', () => {
  const rpg = new RpgMirror();
  const inv = new Inventory();
  const stats = new PlayerStats();

  // --- Fresh state (0 milestones completed) ---
  const m0 = awakeningModel(rpg, new Set(), inv, stats);
  assert.equal(m0.act, 1);
  assert.equal(m0.doneCount, 0);
  assert.equal(m0.totalMilestones, 20);
  assert.equal(m0.acts.length, 4);
  assert.deepEqual(
    m0.acts.map((a) => a.milestones.length),
    [5, 5, 5, 5],
  );
  const flat0 = m0.acts.flatMap((a) => a.milestones);
  assert.equal(flat0.length, 20);
  assert.equal(flat0[0].state, 'now');
  assert.equal(flat0[1].state, 'next');
  assert.ok(flat0.slice(2).every((ms) => ms.state === 'later'));
  assert.equal(m0.nextStep?.key, 'act1_hearth');
  assert.equal(m0.nextStep?.act, 1);
  assert.ok(m0.nextStep!.title.length > 0 && m0.nextStep!.guidance.length > 0);
  assert.deepEqual(m0.bonuses, { hp: 0, dmg: 0, crit: 0, atkSpeed: 0, resRate: 0, concertoRate: 0 });

  // Verify catalog sizes: 36 Active Skills, 6 Elemental Reactions, 12 Bosses (8 Great Feeders + 4 Domain)
  assert.equal(m0.skills.total, 36);
  assert.equal(m0.skills.items.length, 36);
  assert.equal(m0.skills.learnedCount, 0);
  assert.equal(m0.reactions.items.length, 6);
  assert.equal(Object.values(REACTIONS).length, 6);
  assert.equal(m0.bosses.total, 12);
  assert.equal(m0.bosses.items.length, 12);
  assert.equal(m0.bosses.items.filter((b) => !b.isDomain).length, BOSSES.length);
  assert.equal(m0.bosses.items.filter((b) => b.isDomain).length, 4);
  assert.equal(m0.bosses.defeatedCount, 0);

  // --- Mid-progression state ---
  const firstSix = AWAKENING_MILESTONES.slice(0, 6).map((m) => m.key); // All 5 Act I + act2_the_turn
  const learnedKeys = [ACTIVE_SKILLS[0].key, ACTIVE_SKILLS[1].key, ACTIVE_SKILLS[2].key];
  const equippedKey = ACTIVE_SKILLS[1].key;
  const packSkill = ACTIVE_SKILLS[3];
  inv.add({ k: packSkill.scrollKey, n: 1 });
  inv.add({ k: ACTIVE_SKILLS[0].scrollKey, n: 1 }); // already learned -> inPack must stay false

  rpg.progress = {
    act: 2,
    done: firstSix,
    reactions: 7,
    intros: 4,
    skills: learnedKeys,
    equipped: equippedKey,
  };

  const midFlags = new Set(['boss:1', 'boss:2', 'boss:3', 'domain:moonsword', 'domain:frost']);
  const mMid = awakeningModel(rpg, midFlags, inv, stats);

  assert.equal(mMid.act, 2);
  assert.equal(mMid.doneCount, 6);
  assert.equal(mMid.acts[0].doneCount, 5);
  assert.equal(mMid.acts[1].doneCount, 1);

  const flatMid = mMid.acts.flatMap((a) => a.milestones);
  assert.ok(flatMid.slice(0, 6).every((ms) => ms.state === 'done'));
  assert.equal(flatMid[6].key, 'act2_hollow_gate');
  assert.equal(flatMid[6].state, 'now');
  assert.equal(flatMid[7].key, 'act2_echo_bond');
  assert.equal(flatMid[7].state, 'next');
  assert.ok(flatMid.slice(8).every((ms) => ms.state === 'later'));
  assert.equal(mMid.nextStep?.key, 'act2_hollow_gate');
  assert.equal(mMid.nextStep?.act, 2);

  // Cumulative permanent stat bonuses from act1_vanahar (+10 HP) + act2_the_turn (+5% dmg)
  assert.deepEqual(mMid.bonuses, {
    hp: 10,
    dmg: 0.05,
    crit: 0,
    atkSpeed: 0,
    resRate: 0,
    concertoRate: 0,
  });

  // Active skill tracking: learned, equipped, inPack
  assert.equal(mMid.skills.learnedCount, 3);
  assert.equal(mMid.skills.equipped, equippedKey);
  const sk0 = mMid.skills.items.find((s) => s.key === ACTIVE_SKILLS[0].key)!;
  const sk1 = mMid.skills.items.find((s) => s.key === equippedKey)!;
  const sk3 = mMid.skills.items.find((s) => s.key === packSkill.key)!;
  const sk4 = mMid.skills.items.find((s) => s.key === ACTIVE_SKILLS[4].key)!;
  assert.equal(sk0.learned, true);
  assert.equal(sk0.equipped, false);
  assert.equal(sk0.inPack, false, 'learned skill with spare scroll in pack is not flagged inPack');
  assert.equal(sk1.learned, true);
  assert.equal(sk1.equipped, true);
  assert.equal(sk3.learned, false);
  assert.equal(sk3.inPack, true, 'unlearned scroll in pack is flagged inPack');
  assert.equal(sk4.learned, false);
  assert.equal(sk4.inPack, false);

  // Reactions & trigger counts
  assert.equal(mMid.reactions.count, 7);
  assert.equal(mMid.reactions.intros, 4);
  for (const rx of mMid.reactions.items) {
    assert.ok(rx.name.length > 0 && rx.desc.length > 0);
    assert.equal(rx.pair.length, 2);
  }

  // Bosses: 3 Great Feeders + 2 Domain bosses defeated = 5
  assert.equal(mMid.bosses.defeatedCount, 5);
  assert.equal(mMid.bosses.items.filter((b) => !b.isDomain && b.defeated).length, 3);
  assert.equal(mMid.bosses.items.filter((b) => b.isDomain && b.defeated).length, 2);

  // --- Full 20/20 completion state ---
  rpg.progress = {
    act: 4,
    done: AWAKENING_MILESTONES.map((m) => m.key),
    reactions: 25,
    intros: 12,
    skills: ACTIVE_SKILLS.map((s) => s.key),
    equipped: ACTIVE_SKILLS[0].key,
  };
  const mFull = awakeningModel(rpg, new Set(), inv, stats);
  assert.equal(mFull.doneCount, 20);
  assert.equal(mFull.nextStep, null);
  assert.deepEqual(mFull.bonuses, {
    hp: 90,
    dmg: 0.35,
    crit: 0.1,
    atkSpeed: 0.1,
    resRate: 0.25,
    concertoRate: 0.15,
  });
  assert.equal(AWAKENING_ACTS.length, 4);
});

test('journalView + journalScreen builds and paints cleanly across all 5 sections, all 7 Awakening spreads without overlap, and Bounty Board C2S payloads', () => {
  const sent: C2S[] = [];
  const social = new Social();
  social.slot = 1;
  social.members.set(1, fakeMember(1, 'Ada', true));
  social.members.set(2, fakeMember(2, 'Bea', false));

  const rpg = new RpgMirror();
  rpg.town = {
    rank: 3,
    score: 12,
    housed: 4,
    bosses: 3,
    acts: 2,
    aura: 3,
    freeCharges: 2,
    hub: [10, 64, 10],
    bounties: [
      ['ow_woodland_cull', 0, 0, 6], // offered -> btn:bounty-accept
      ['ow_briar_relic', 2, 1, 1], // ready -> btn:bounty-claim
      ['sand_ember_patrol', 1, 3, 6], // active
    ],
  };
  rpg.progress = {
    act: 2,
    done: AWAKENING_MILESTONES.slice(0, 7).map((m) => m.key),
    reactions: 5,
    intros: 3,
    skills: ACTIVE_SKILLS.slice(0, 6).map((s) => s.key),
    equipped: ACTIVE_SKILLS[0].key,
  };

  const inv = new Inventory();
  inv.add({ k: ACTIVE_SKILLS[7].scrollKey, n: 1 });
  const stats = new PlayerStats();

  const g = {
    inv,
    stats,
    rpg,
    social,
    flags: new Set<string>(['npc:wayfinder', 'boss:1', 'boss:2', 'boss:3', 'domain:moonsword']),
    dim: 0,
    clock: 0.25,
    player: { x: 0, y: 64, z: 0 },
    quests: {
      index: 3,
      target: null,
      tracker: () => ({ key: 'stonepick', title: '', have: 0, need: 1, where: '' }),
    },
    session: {
      send(m: C2S) {
        sent.push(m);
      },
    },
  } as unknown as PlayGame;

  const ui = fakeUi();
  const pageFoot = PAGE_BOTTOM - PAGE_TEXT.top;

  // 1. All 5 journal sections build and paint cleanly onto GridSurface
  const expectedSections: JournalSection[] = ['guide', 'awakening', 'asked', 'standing', 'crew'];
  assert.deepEqual(SECTIONS, expectedSections);

  for (const sec of expectedSections) {
    const v0 = journalView(g, () => {});
    v0.onSection(sec);
    const v = journalView(g, () => {});
    assert.equal(v.section, sec);
    const screen = journalScreen(v, ui);
    const surf = new GridSurface(ui.w, ui.h);
    paintTree(screen, surf);
  }

  // 2. Flip cleanly across all 7 Awakening spreads (0..6), verify layout bounds, non-overlapping rows, and paint
  const vStart = journalView(g, () => {});
  vStart.onSection('awakening');
  assert.equal(AWAKENING_SPREADS, 7);

  for (let spread = 0; spread < AWAKENING_SPREADS; spread++) {
    const vNav = journalView(g, () => {});
    vNav.onPage(spread);
    const v = journalView(g, () => {});
    assert.equal(v.awakeningSpread, spread, `flipped to Awakening spread ${spread}`);
    assert.ok(v.awakening, 'awakening compendium view populated');

    // Render full journalScreen for this spread
    const screen = journalScreen(v, ui);
    const surf = new GridSurface(ui.w, ui.h);
    paintTree(screen, surf);

    // Inspect awakeningPages directly for page bounds and non-overlapping interactive rows
    const pages = awakeningPages(v.awakening, spread, v.awakeningRow ?? 0, v.awakeningScroll ?? 0, () => {}, () => {});
    assert.ok(pages.left.length > 0, `spread ${spread} left page non-empty`);
    assert.ok(pages.right.length > 0, `spread ${spread} right page non-empty`);

    const checkBounds = (nodes: Node[], side: string) => {
      for (const n of nodes) {
        assert.ok(n.x >= 0 && n.x + n.w <= PAGE_TEXT.w, `spread ${spread} ${side} node x/w out of bounds: x=${n.x}, w=${n.w}`);
        assert.ok(n.y >= 0 && n.y + n.h <= pageFoot, `spread ${spread} ${side} node y/h out of bounds: y=${n.y}, h=${n.h}, foot=${pageFoot}`);
      }
    };
    checkBounds(pages.left, 'left');
    checkBounds(pages.right, 'right');

    // Verify all selectable rows (`awk.row.*`) on the left page have strictly non-overlapping vertical spans
    const rowNodes = pages.left
      .filter((n) => n.id?.startsWith('awk.row.'))
      .sort((a, b) => a.y - b.y);
    assert.ok(rowNodes.length > 0, `spread ${spread} has selectable rows`);
    for (let i = 1; i < rowNodes.length; i++) {
      assert.ok(
        rowNodes[i - 1].y + rowNodes[i - 1].h <= rowNodes[i].y,
        `spread ${spread} row ${i - 1} overlaps row ${i}: ${rowNodes[i - 1].y}+${rowNodes[i - 1].h} > ${rowNodes[i].y}`,
      );
    }

    // Exercise row selection & scroll on scrolled spreads (4 = 36 Skills, 6 = 12 Bosses)
    const count = awakeningRowCount(v.awakening, spread);
    if (spread === 4) assert.equal(count, 36);
    if (spread === 5) assert.equal(count, 6);
    if (spread === 6) assert.equal(count, 12);
    if (spread === 4 || spread === 6) {
      v.onAwakeningScroll?.(2);
      v.onAwakeningRow?.(count - 1);
      const vScrolled = journalView(g, () => {});
      const sScrolled = journalScreen(vScrolled, ui);
      paintTree(sScrolled, new GridSurface(ui.w, ui.h));
    }
  }

  // 3. Bounty Board actions on the 'asked' section send exact { t: 'bounty', ... } C2S payloads
  const vAsk = journalView(g, () => {});
  vAsk.onSection('asked');

  // Choose offered bounty index 0 -> click btn:bounty-accept
  vAsk.onBountyChoose?.(0);
  const vOffered = journalView(g, () => {});
  const screenOffered = journalScreen(vOffered, ui);
  const acceptBtn = findNode(screenOffered, 'btn:bounty-accept');
  assert.ok(acceptBtn, 'offered bounty shows Accept button');
  acceptBtn.on?.click?.(pointerEv(4, 4, 0));
  assert.deepEqual(sent.at(-1), { t: 'bounty', act: 'accept', id: 'ow_woodland_cull' });
  assert.ok(checkC2S(sent.at(-1)) !== null, 'bounty accept C2S payload passes checkC2S');

  // Choose ready bounty index 1 -> click btn:bounty-claim
  vOffered.onBountyChoose?.(1);
  const vReady = journalView(g, () => {});
  const screenReady = journalScreen(vReady, ui);
  const claimBtn = findNode(screenReady, 'btn:bounty-claim');
  assert.ok(claimBtn, 'ready bounty shows Claim button');
  claimBtn.on?.click?.(pointerEv(4, 4, 0));
  assert.deepEqual(sent.at(-1), { t: 'bounty', act: 'claim', id: 'ow_briar_relic' });
  assert.ok(checkC2S(sent.at(-1)) !== null, 'bounty claim C2S payload passes checkC2S');

  // Click btn:bounty-refresh -> sends { t: 'bounty', act: 'refresh' } with no id field
  const refreshBtn = findNode(screenReady, 'btn:bounty-refresh');
  assert.ok(refreshBtn, 'bounty board shows Refresh button');
  refreshBtn.on?.click?.(pointerEv(4, 4, 0));
  assert.deepEqual(sent.at(-1), { t: 'bounty', act: 'refresh' });
  assert.ok(checkC2S(sent.at(-1)) !== null, 'bounty refresh C2S payload passes checkC2S');

  // Direct handler check for all 3 actions
  vReady.onBountyAction?.('accept', 'sand_ember_patrol');
  assert.deepEqual(sent.at(-1), { t: 'bounty', act: 'accept', id: 'sand_ember_patrol' });
  vReady.onBountyAction?.('claim', 'ow_briar_relic');
  assert.deepEqual(sent.at(-1), { t: 'bounty', act: 'claim', id: 'ow_briar_relic' });
  vReady.onBountyAction?.('refresh');
  assert.deepEqual(sent.at(-1), { t: 'bounty', act: 'refresh' });

  // Reset journal section back to default 'guide' so shared module state stays tidy
  journalView(g, () => {}).onSection('guide');
});
