// Milestone C4 QA Tests:
// 1. Procedural World Map Landmarks (Dungeons, Crystal Caverns, Floating Sky-Islands, Crucible Trial Altars)
// 2. Interactive Map Screen Layout, Landmark Glyphs & Filter Chips (320x240 and 480x270)
// 3. Dynamic World Event HUD Strip & Multi-Phase Boss Bar with Posture Sub-Bar (320x240, 400x240, 427x240, 480x270)
import assert from 'node:assert/strict';
import test from 'node:test';
import { clock } from '../../src/ui/kit/font/measure';
import type { Live, Node, PointerEv, Ui } from '../../src/ui/kit/node';
import { KeptPicture } from '../../src/ui/kit/parts/chart';
import { STATUS_H } from '../../src/ui/kit/parts/notices';
import { layout } from '../../src/ui/kit/scale';
import {
  type HudBar,
  type HudView,
  type WorldEventHud,
  bossPhaseLabel,
  hudParts,
  worldEventStrip,
} from '../../src/ui/kit/screens/play/hudview';
import {
  CHART_H,
  CHART_W,
  type ChartThing,
  type MapRow,
  type MapView,
  type PlaceGlyph,
  mapScreen,
} from '../../src/ui/kit/screens/play/mapview';
import { GridSurface, WORLD } from '../../src/ui/kit/surface';
import {
  MAP_LANDMARK_GROUPS,
  type MapLandmarkFilters,
  type MapLandmarkGroup,
  type MapLandmarksQuery,
  cavernsInViewport,
  clearMapLandmarkCache,
  defaultLandmarkFilters,
  dungeonsInViewport,
  mapLandmarksInViewport,
  skyIslandsInViewport,
  trialAltarsInViewport,
} from '../../src/ui/models/mapLandmarks';
import { FLASK_BUFF_KEYS, FLASK_META } from '../../src/ui/models/states';
import { Climate } from '../../src/world/gen/climate';
import { DUNGEON_SPECS, type DungeonKind, dungeonAt } from '../../src/world/gen/dungeons';
import { SKY_ISLAND_MAX_Y, SKY_ISLAND_MIN_Y } from '../../src/world/gen/skyIslands';

const SEED = 42;
const GEN = 3;
const LIVE_IDLE: Live = { hover: false, down: false, focus: false, t: 1.5 };

interface AbsNode {
  node: Node;
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

function makeUi(w: number, h: number): Ui {
  const scrolls = new Map<string, number>();
  return {
    layout: layout(w, h, 1),
    w,
    h,
    t: 1.5,
    held: null,
    scroll: (id) => scrolls.get(id) ?? 0,
    setScroll: (id, v) => {
      scrolls.set(id, v);
    },
    field: () => undefined,
    focused: () => null,
    focusOn() {},
    refuse() {},
    cue() {},
    invalidate() {},
    wake() {},
  };
}

function collectAbsNodes(node: Node, ox = 0, oy = 0, out: AbsNode[] = []): AbsNode[] {
  const x = ox + node.x;
  const y = oy + node.y;
  out.push({ node, id: node.id ?? '', x, y, w: node.w, h: node.h });
  for (const k of node.kids ?? []) collectAbsNodes(k, x, y, out);
  return out;
}

function rectsOverlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

function paintTree(node: Node, surf: GridSurface, live: Live = LIVE_IDLE): void {
  surf.translate(node.x, node.y);
  node.paint?.(surf, live);
  if (node.kids?.length) {
    if (node.clip) surf.clip(0, 0, node.w, node.h);
    for (const k of node.kids) paintTree(k, surf, live);
    if (node.clip) surf.unclip();
  }
  surf.translate(-node.x, -node.y);
}

function countPaintedPixels(surf: GridSurface): number {
  let count = 0;
  for (let i = 0; i < surf.cells.length; i++) {
    if (surf.cells[i] !== WORLD) count++;
  }
  return count;
}

function pointerEv(x = 4, y = 4, button = 0): PointerEv {
  return { x, y, gx: x, gy: y, button, shift: false, ctrl: false, alt: false, double: false };
}

test('mapLandmarksInViewport discovers dungeons across dims 0/1/2, all 3 cavern subtypes, all 3 sky-island archetypes, and trial altars', () => {
  clearMapLandmarkCache();
  const climate = new Climate(SEED);

  // Large Overworld viewport covering multiple biome belts so both seam_catacomb & sun_reliquary,
  // all 3 cavern subtypes, all 3 sky-island archetypes, and trial altars appear deterministically.
  const owQuery: MapLandmarksQuery = {
    dim: 0,
    seed: SEED,
    gen: GEN,
    climate,
    minX: -3200,
    minZ: -3200,
    maxX: 3200,
    maxZ: 3200,
  };

  const owDungeons = dungeonsInViewport(owQuery);
  const owDungeonKinds = new Set(owDungeons.map((m) => m.kind));
  assert.ok(owDungeonKinds.has('seam_catacomb'), 'dim 0 discovers seam_catacomb');
  assert.ok(owDungeonKinds.has('sun_reliquary'), 'dim 0 discovers sun_reliquary');
  for (const d of owDungeons) {
    assert.equal(d.group, 'dungeon');
    assert.equal(d.glyph, 'dungeon');
    assert.equal(d.dim, 0);
  }

  // Dim 1 (Hollow): ashen_sanctum
  const dim1Dungeons = dungeonsInViewport({
    dim: 1,
    seed: SEED,
    gen: GEN,
    climate: null,
    minX: -1600,
    minZ: -1600,
    maxX: 1600,
    maxZ: 1600,
  });
  assert.ok(dim1Dungeons.length > 0, 'dim 1 discovers at least one dungeon');
  assert.ok(
    dim1Dungeons.every((m) => m.kind === 'ashen_sanctum' && m.dim === 1 && m.glyph === 'dungeon'),
    'dim 1 dungeons are ashen_sanctum',
  );

  // Dim 2 (Islands/Rift): celestial_citadel
  const dim2Dungeons = dungeonsInViewport({
    dim: 2,
    seed: SEED,
    gen: GEN,
    climate: null,
    minX: -1600,
    minZ: -1600,
    maxX: 1600,
    maxZ: 1600,
  });
  assert.ok(dim2Dungeons.length > 0, 'dim 2 discovers at least one dungeon');
  assert.ok(
    dim2Dungeons.every((m) => m.kind === 'celestial_citadel' && m.dim === 2 && m.glyph === 'dungeon'),
    'dim 2 dungeons are celestial_citadel',
  );

  // Crystal Caverns: all 3 subtypes with distinct glyphs
  const caverns = cavernsInViewport(owQuery);
  const cavernByKind = new Map<string, Set<string>>();
  for (const c of caverns) {
    assert.equal(c.group, 'cavern');
    assert.equal(c.dim, 0);
    const set = cavernByKind.get(c.kind) ?? new Set<string>();
    set.add(c.glyph);
    cavernByKind.set(c.kind, set);
  }
  assert.deepEqual([...(cavernByKind.get('quartz') ?? [])], ['cavern_quartz']);
  assert.deepEqual([...(cavernByKind.get('magma') ?? [])], ['cavern_magma']);
  assert.deepEqual([...(cavernByKind.get('fungal') ?? [])], ['cavern_fungal']);

  // Floating Sky-Islands: all 3 archetypes with Y strictly in [148, 178]
  const islands = skyIslandsInViewport(owQuery);
  const islandKinds = new Set(islands.map((m) => m.kind));
  assert.ok(islandKinds.has('wind_shrine'), 'discovers wind_shrine sky island');
  assert.ok(islandKinds.has('aether_observatory'), 'discovers aether_observatory sky island');
  assert.ok(islandKinds.has('celestial_citadel'), 'discovers celestial_citadel sky island');
  for (const isl of islands) {
    assert.equal(isl.group, 'sky_island');
    assert.equal(isl.glyph, 'sky_island');
    assert.equal(isl.dim, 0);
    assert.ok(
      isl.y >= SKY_ISLAND_MIN_Y && isl.y <= SKY_ISLAND_MAX_Y,
      `sky island ${isl.id} altitude Y=${isl.y} must be in [${SKY_ISLAND_MIN_Y}, ${SKY_ISLAND_MAX_Y}]`,
    );
  }

  // Crucible Trial Altars matching dungeon altarPos
  const trials = trialAltarsInViewport(owQuery);
  assert.ok(trials.length > 0, 'discovers Crucible Trial Altars');
  for (const tr of trials) {
    assert.equal(tr.group, 'trial');
    assert.equal(tr.glyph, 'trial_altar');
    const match = /^trial:([a-z_]+)@(-?\d+),(-?\d+)$/.exec(tr.id);
    assert.ok(match, `trial id format matches dungeon region: ${tr.id}`);
    const kind = match[1] as DungeonKind;
    const rx = Number(match[2]);
    const rz = Number(match[3]);
    assert.ok(kind in DUNGEON_SPECS);
    const placed = dungeonAt(kind, rx, rz, SEED, climate, GEN);
    assert.ok(placed?.altarPos, `dungeon ${kind}@${rx},${rz} has altarPos`);
    assert.equal(tr.x, Math.round(placed.altarPos[0]));
    assert.equal(tr.y, Math.round(placed.altarPos[1]));
    assert.equal(tr.z, Math.round(placed.altarPos[2]));
  }
});

test('mapLandmarksInViewport enforces strict viewport culling, filter toggles, and determinism across cache clears', () => {
  const climate = new Climate(SEED);
  assert.deepEqual([...MAP_LANDMARK_GROUPS], ['dungeon', 'cavern', 'sky_island', 'trial']);
  assert.deepEqual(defaultLandmarkFilters(), {
    dungeon: true,
    cavern: true,
    sky_island: true,
    trial: true,
  });

  // Strict viewport culling
  const subMinX = -900;
  const subMaxX = 900;
  const subMinZ = -700;
  const subMaxZ = 700;
  const subQuery: MapLandmarksQuery = {
    dim: 0,
    seed: SEED,
    gen: GEN,
    climate,
    minX: subMinX,
    minZ: subMinZ,
    maxX: subMaxX,
    maxZ: subMaxZ,
  };
  const all = mapLandmarksInViewport(subQuery);
  assert.ok(all.length > 0, 'sub-viewport returns landmarks');
  for (const m of all) {
    assert.ok(
      m.x >= subMinX && m.x <= subMaxX && m.z >= subMinZ && m.z <= subMaxZ,
      `marker ${m.id} at (${m.x}, ${m.z}) must stay within [${subMinX}, ${subMaxX}] x [${subMinZ}, ${subMaxZ}]`,
    );
  }

  // Filter toggling: disabling each group excludes ONLY that group
  for (const group of MAP_LANDMARK_GROUPS) {
    const filters = { ...defaultLandmarkFilters(), [group]: false };
    const filtered = mapLandmarksInViewport({ ...subQuery, filters });
    assert.ok(
      filtered.every((m) => m.group !== group),
      `disabling ${group} excludes all ${group} markers`,
    );
    const expected = all.filter((m) => m.group !== group);
    assert.deepEqual(
      filtered.map((m) => m.id),
      expected.map((m) => m.id),
      `disabling ${group} preserves all other groups identically`,
    );
  }

  // Disabling all groups returns empty array
  const none = mapLandmarksInViewport({
    ...subQuery,
    filters: { dungeon: false, cavern: false, sky_island: false, trial: false },
  });
  assert.deepEqual(none, []);

  // Determinism across repeated calls and after clearMapLandmarkCache()
  const again = mapLandmarksInViewport(subQuery);
  assert.deepEqual(again, all, 'repeated cached call is identical');
  clearMapLandmarkCache();
  const fresh = mapLandmarksInViewport(subQuery);
  assert.deepEqual(fresh, all, 'post-clearMapLandmarkCache() call is identical');

  // Verify MapLandmarkGroup type union is exercised
  const groupsSeen = new Set<MapLandmarkGroup>(all.map((m) => m.group));
  assert.ok(groupsSeen.size >= 3, 'viewport includes multiple landmark groups');
});

// ============================================================================
// 2. Map Screen Layout, Landmark Glyphs & Filter Chips (320x240 and 480x270)
// ============================================================================

test('mapScreen renders all 6 landmark glyphs and 4 filter chips cleanly with zero overlap at 320x240 and 480x270', () => {
  const glyphs: readonly { glyph: PlaceGlyph; x: number; z: number; name: string; detail: string }[] = [
    { glyph: 'dungeon', x: -80, z: -40, name: 'Seam Catacomb', detail: '3-room dungeon complex' },
    { glyph: 'cavern_quartz', x: 60, z: -50, name: 'Quartz Grotto', detail: 'Underground cavern, Y 28' },
    { glyph: 'cavern_magma', x: -60, z: 70, name: 'Magma Vault', detail: 'Underground cavern, Y 18' },
    { glyph: 'cavern_fungal', x: 90, z: 60, name: 'Spore Hollow', detail: 'Underground cavern, Y 34' },
    { glyph: 'sky_island', x: 10, z: -90, name: 'Celestial Citadel', detail: 'Sky-island, Y 172' },
    { glyph: 'trial_altar', x: -10, z: 85, name: 'Crucible Trial Altar', detail: 'Wave arena & graded vault' },
  ];

  const things: ChartThing[] = [
    { kind: 'me', x: 0, z: 0, name: 'You', facing: 0 },
    ...glyphs.map(
      (g): ChartThing => ({
        kind: 'place',
        glyph: g.glyph,
        x: g.x,
        z: g.z,
        name: g.name,
        detail: g.detail,
      }),
    ),
  ];

  const rows: MapRow[] = [
    ...glyphs.map((g, i): MapRow => ({
      id: `row:lm.${i}`,
      name: g.name,
      dist: `${Math.round(Math.hypot(g.x, g.z))}m`,
      group: 'place',
      thing: things[i + 1],
      at: { x: g.x, z: g.z },
    })),
    {
      id: 'row:extra.1',
      name: 'Town Hub',
      dist: '12m',
      group: 'place',
      at: { x: 12, z: 0 },
    },
    {
      id: 'row:extra.2',
      name: 'Waystone',
      dist: '140m',
      group: 'place',
      at: { x: 140, z: 0 },
    },
  ];

  const toggled: MapLandmarkGroup[] = [];
  const filters: MapLandmarkFilters = {
    dungeon: true,
    cavern: true,
    sky_island: false,
    trial: true,
  };

  const view: MapView = {
    title: 'Living Ground',
    tabs: [
      { id: '0', icon: 'grass', name: 'Living Ground' },
      { id: '1', icon: 'gloomcap_teal', name: 'Hollow' },
      { id: '2', icon: 'skyturf', name: 'Rift' },
    ],
    tab: 0,
    zoom: 4,
    zooms: [8, 4, 2, 1],
    centre: { x: 0, z: 0 },
    picture: new KeptPicture(CHART_W, CHART_H),
    things,
    rings: [],
    blink: true,
    rows,
    chosen: 0,
    kind: 0,
    travel: {
      label: 'Travel to Town',
      disabled: false,
      line: 'Recall Stone to Town Hub',
      refused: false,
      way: '12 m east',
    },
    landmarkFilters: filters,
    landmarkCounts: { dungeon: 3, cavern: 5, sky_island: 2, trial: 4 },
    under: (x, z, thing) => (thing ? thing.name : `X ${x} Z ${z}`),
    words: {
      pointAt: 'Point at the chart',
      farther: 'Farther',
      farthest: 'Farthest',
      closer: 'Closer',
      closest: 'Closest',
      mark: 'mark',
      remove: 'remove',
      kinds: ['Point', 'House', 'Danger', 'Store', 'Stone', 'Gate', 'Ore', 'Way'],
      center: 'Center',
      landmarkNames: {
        dungeon: 'Dungeons',
        cavern: 'Crystal Caverns',
        sky_island: 'Floating Sky-Islands',
        trial: 'Crucible Trials',
      },
    },
    grab: { x: 0, z: 0, panned: false },
    onTab() {},
    onPan() {},
    onZoom() {},
    onCenter() {},
    onChoose() {},
    onKind() {},
    onMark() {},
    onUnmark() {},
    onToggleLandmark(group) {
      toggled.push(group);
    },
    onTravel() {},
    onClose() {},
  };

  for (const [w, h] of [
    [320, 240],
    [480, 270],
  ] as const) {
    const ui = makeUi(w, h);
    const root = mapScreen(view, ui);
    const allNodes = collectAbsNodes(root);

    const chipIds = MAP_LANDMARK_GROUPS.map((g) => `btn:lm-${g}`);
    const chips: AbsNode[] = [];
    for (const id of chipIds) {
      const chip = allNodes.find((n) => n.id === id);
      assert.ok(chip, `${w}x${h}: missing filter chip ${id}`);
      assert.ok(
        Number.isInteger(chip.x) &&
          Number.isInteger(chip.y) &&
          Number.isInteger(chip.w) &&
          Number.isInteger(chip.h),
        `${w}x${h}: chip ${id} coordinates must be integers`,
      );
      assert.ok(
        chip.x >= 0 && chip.y >= 0 && chip.x + chip.w <= w && chip.y + chip.h <= h,
        `${w}x${h}: chip ${id} (${chip.x},${chip.y},${chip.w}x${chip.h}) out of viewport bounds`,
      );
      chips.push(chip);
    }

    // Collect all key interactive / focusable siblings that must never overlap chips or each other
    const interactive = allNodes.filter(
      (n) =>
        n.id.startsWith('btn:lm-') ||
        n.id === 'btn:travel' ||
        n.id.startsWith('btn:mark-') ||
        n.id.startsWith('btn:map-') ||
        /^map\.places\.\d+$/.test(n.id),
    );
    assert.ok(interactive.some((n) => n.id === 'btn:travel'), `${w}x${h}: btn:travel exists`);
    assert.ok(interactive.some((n) => n.id === 'btn:mark-0'), `${w}x${h}: btn:mark-* exists`);
    assert.ok(interactive.some((n) => n.id === 'btn:map-in'), `${w}x${h}: btn:map-* exists`);
    assert.ok(interactive.some((n) => n.id === 'map.places.0'), `${w}x${h}: map.places.* exists`);

    for (let i = 0; i < interactive.length; i++) {
      const a = interactive[i];
      assert.ok(
        Number.isInteger(a.x) && Number.isInteger(a.y) && Number.isInteger(a.w) && Number.isInteger(a.h),
        `${w}x${h}: node ${a.id} has non-integer bounds`,
      );
      assert.ok(
        a.x >= 0 && a.y >= 0 && a.x + a.w <= w && a.y + a.h <= h,
        `${w}x${h}: node ${a.id} (${a.x},${a.y},${a.w}x${a.h}) out of viewport bounds`,
      );
      for (let j = i + 1; j < interactive.length; j++) {
        const b = interactive[j];
        assert.equal(
          rectsOverlap(a, b),
          false,
          `${w}x${h}: overlap between ${a.id} (${a.x},${a.y},${a.w}x${a.h}) and ${b.id} (${b.x},${b.y},${b.w}x${b.h})`,
        );
      }
    }

    // Every filter chip also has zero overlap against ANY other focusable node in the tree
    const focusables = allNodes.filter((n) => n.node.focus);
    for (const chip of chips) {
      for (const other of focusables) {
        if (other.node === chip.node) continue;
        assert.equal(
          rectsOverlap(chip, other),
          false,
          `${w}x${h}: chip ${chip.id} overlaps focusable ${other.id || '(anon)'}`,
        );
      }
    }

    // Paint full mapScreen onto GridSurface(w, h) with zero exceptions and non-empty pixels
    const surf = new GridSurface(w, h);
    paintTree(root, surf);
    assert.ok(countPaintedPixels(surf) > 0, `${w}x${h}: mapScreen paints non-empty pixels`);

    // Verify clicking filter chips invokes onToggleLandmark
    if (w === 480) {
      toggled.length = 0;
      for (const group of MAP_LANDMARK_GROUPS) {
        const chip = allNodes.find((n) => n.id === `btn:lm-${group}`)!;
        chip.node.on?.click?.(pointerEv());
      }
      assert.deepEqual(toggled, [...MAP_LANDMARK_GROUPS]);
    }
  }
});

// ============================================================================
// 3. Dynamic World Event HUD Strip & Multi-Phase Boss Bar with Posture Sub-Bar
// ============================================================================

test('bossPhaseLabel formats phase index and phase count cleanly', () => {
  assert.equal(bossPhaseLabel(0, 2), 'P1/2');
  assert.equal(bossPhaseLabel(1, 2), 'P2/2');
  assert.equal(bossPhaseLabel(2, 3), 'P3/3');
  assert.equal(bossPhaseLabel(0, 3), 'P1/3');
  assert.equal(bossPhaseLabel(5, 3), 'P3/3', 'clamps phase above total');
});

test('worldEventStrip renders all 3 dynamic world events with readable name, timer, and non-empty pixels', () => {
  const events: readonly WorldEventHud[] = [
    { id: 'blood_eclipse', name: 'Blood-Eclipse', progress: 0.25, remainingSec: 90, tag: '+16% Crit' },
    { id: 'solar_flare', name: 'Solar-Flare', progress: 0.5, remainingSec: 60, tag: '+35% Ember' },
    { id: 'astral_convergence', name: 'Astral Rift', progress: 0.75, remainingSec: 30, tag: '+75% Res' },
  ];

  for (const ev of events) {
    const node = worldEventStrip(4, 6, 118, ev, 19);
    assert.equal(node.id, 'world-event');
    assert.ok(
      Number.isInteger(node.x) &&
        Number.isInteger(node.y) &&
        Number.isInteger(node.w) &&
        Number.isInteger(node.h),
      `${ev.id}: strip bounds are integers`,
    );
    const readText = node.read?.text ?? '';
    assert.ok(readText.includes(ev.name), `${ev.id}: read text "${readText}" includes name "${ev.name}"`);
    const formattedTime = clock(ev.remainingSec!);
    assert.ok(
      readText.includes(formattedTime),
      `${ev.id}: read text "${readText}" includes formatted timer "${formattedTime}"`,
    );

    const surf = new GridSurface(140, 40);
    paintTree(node, surf);
    assert.ok(countPaintedPixels(surf) > 0, `${ev.id}: worldEventStrip paints non-empty pixels`);
  }
});

function buildFullHudView(opts: {
  worldEvent: WorldEventHud;
  bars: HudBar[];
}): HudView {
  const states: HudView['states'] = [
    ...FLASK_BUFF_KEYS.map((fk, idx) => ({
      icon: fk,
      good: true,
      seconds: 30 + idx * 25,
      accent: FLASK_META[fk].accent,
      tag: FLASK_META[fk].tag,
    })),
    {
      icon: 'state_burn',
      good: false,
      seconds: 12,
      stacks: 2,
    },
  ];

  return {
    hidden: false,
    compass: { heading: 90, marks: [], night: null, place: 'Living Ground' },
    bars: opts.bars,
    worldEvent: opts.worldEvent,
    look: { icon: 'stone', name: 'Cinder Stalker', life: 0.62, hostile: true },
    prompt: null,
    sight: null,
    crew: [
      { seat: 1, name: 'Wren', level: 24, life: 0.9, place: 'Living Ground', bars: 3 },
      { seat: 2, name: 'Taro', level: 22, life: 0.75, place: 'Living Ground', bars: 3 },
    ],
    states,
    tracker: {
      step: 'Shatter the Cleft Moon',
      have: '2 of 3',
      progress: { frac: 0.6, act: 3 },
    },
    toasts: [
      {
        frame: 'growth',
        icon: 'mark:guide',
        title: 'World Event Active',
        line: 'Hunt surging foes for bonus loot',
      },
    ],
    banner: null,
    feed: [
      { text: '+2 Eclipse Bar', c: 'violet.lt', name: 'Eclipse Bar', short: '+2 Eclipse Bar' },
      { text: '+1 Seam Essence', c: 'cyan.lt', name: 'Seam Essence', short: '+1 Seam Essence' },
    ],
    saved: null,
    chat: null,
    entry: false,
    hit: 'none',
    held: { text: 'Star-Forged Cleft Blade', c: 'ember.hi' },
    defence: '34',
    lees: '1280',
    life: { now: 145, max: 180 },
    hunger: { now: 18, max: 20 },
    arm: { now: 72, max: 90 },
    level: '28',
    practice: 0.65,
    hotbar: { cells: Array(9).fill(null), chosen: 0, cooling: [] },
    wash: { blow: 0, gate: 0, gold: false },
    mobility: { wing: 0.75, dash: 0.5, res: 0.85, skill: 1, skillCount: 4, concerto: 0.9 },
    marks: [],
  };
}

test('hudParts lays out active World Event, multi-phase Boss + Posture/Stagger bar, Tracker, Flasks, Crew, Look, Feed & Toasts with zero overlaps across 320x240, 400x240, 427x240, 480x270', () => {
  const stages = [
    [320, 240],
    [400, 240],
    [427, 240],
    [480, 270],
  ] as const;

  const events: readonly WorldEventHud[] = [
    { id: 'blood_eclipse', name: 'Blood-Eclipse', progress: 0.3, remainingSec: 84, tag: '+16% Crit' },
    { id: 'solar_flare', name: 'Solar-Flare', progress: 0.45, remainingSec: 66, tag: '+35% Ember' },
    { id: 'astral_convergence', name: 'Astral Rift', progress: 0.6, remainingSec: 48, tag: '+75% Res' },
  ];

  const bossConfigs: readonly { label: string; bar: HudBar }[] = [
    {
      label: 'posture-building',
      bar: {
        name: 'Cleft-Moon Sovereign',
        f: 0.48,
        marks: [0.5],
        phase: 1,
        phases: 2,
        posture: 0.72,
        staggered: false,
        domain: true,
        rage: 0.6,
      },
    },
    {
      label: 'posture-staggered',
      bar: {
        name: 'Cleft-Moon Sovereign',
        f: 0.38,
        marks: [0.5],
        phase: 1,
        phases: 2,
        posture: 1,
        staggered: true,
        domain: true,
        rage: 0.8,
        staggerLabel: 'BREAK',
      },
    },
  ];

  const violations: string[] = [];

  for (const [w, h] of stages) {
    const ui = makeUi(w, h);
    for (const ev of events) {
      for (const cfg of bossConfigs) {
        const tag = `${w}x${h}/${ev.id}/${cfg.label}`;
        const view = buildFullHudView({ worldEvent: ev, bars: [cfg.bar] });
        const parts = hudParts(ui, view);

        // 1. Every painted HUD node has integer bounds strictly inside [0, w] x [0, h]
        for (const p of parts) {
          if (
            !Number.isInteger(p.x) ||
            !Number.isInteger(p.y) ||
            !Number.isInteger(p.w) ||
            !Number.isInteger(p.h)
          ) {
            violations.push(`${tag}: node ${p.id ?? '(anon)'} non-integer bounds (${p.x},${p.y},${p.w}x${p.h})`);
          }
          if (p.x < 0 || p.y < 0 || p.x + p.w > w || p.y + p.h > h) {
            violations.push(`${tag}: node ${p.id ?? '(anon)'} (${p.x},${p.y},${p.w}x${p.h}) out of bounds ${w}x${h}`);
          }
        }

        const byId = (id: string): Node | undefined => parts.find((p) => p.id === id);
        const worldEvent = byId('world-event');
        const boss0 = byId('boss.0');
        const trackerNode = byId('tracker');
        const lookNode = byId('look');
        const crewNode = byId('crew');
        const toastNode = byId('toast.0');
        const hotbarNode = byId('hotbar');
        const compassNode = parts.find((p) => !p.id && p.y === 2 && p.w >= 182);
        const statusNodes = parts.filter((p) => !p.id && p.w === 18 && p.h === STATUS_H);
        const crossNode = parts.find(
          (p) => !p.id && p.w === 9 && p.h === 9 && p.y === Math.floor(h / 2) - 4,
        );

        assert.ok(worldEvent, `${tag}: world-event node exists`);
        assert.ok(boss0, `${tag}: boss.0 node exists`);
        assert.ok(lookNode, `${tag}: look node exists`);
        assert.ok(crewNode, `${tag}: crew node exists`);
        assert.ok(hotbarNode, `${tag}: hotbar node exists`);
        assert.ok(compassNode, `${tag}: compass node exists`);
        assert.ok(statusNodes.length >= 4, `${tag}: status frame nodes exist`);
        assert.ok(crossNode, `${tag}: crosshair node exists`);

        // 2. world-event has ZERO overlap with boss.0, tracker, look, crew, toast.0, hotbar, compass, and status frames
        const worldEventPeers: [string, Node | undefined][] = [
          ['boss.0', boss0],
          ['tracker', trackerNode],
          ['look', lookNode],
          ['crew', crewNode],
          ['toast.0', toastNode],
          ['hotbar', hotbarNode],
          ['compass', compassNode],
          ...statusNodes.map((s, i): [string, Node] => [`status.${i}`, s]),
        ];
        for (const [peerName, peer] of worldEventPeers) {
          if (!peer) continue;
          if (rectsOverlap(worldEvent, peer)) {
            violations.push(
              `${tag}: world-event (${worldEvent.x},${worldEvent.y},${worldEvent.w}x${worldEvent.h}) overlaps ${peerName} (${peer.x},${peer.y},${peer.w}x${peer.h})`,
            );
          }
        }

        // 3. boss.0 with posture sub-bar has height >= 26 and ZERO overlap with look, world-event, tracker, or crosshair
        assert.ok(
          boss0.h >= 26,
          `${tag}: boss.0 with posture sub-bar must have h >= 26, got ${boss0.h}`,
        );
        const bossPeers: [string, Node | undefined][] = [
          ['look', lookNode],
          ['world-event', worldEvent],
          ['tracker', trackerNode],
          ['crosshair', crossNode],
          ['compass', compassNode],
        ];
        for (const [peerName, peer] of bossPeers) {
          if (!peer) continue;
          if (rectsOverlap(boss0, peer)) {
            violations.push(
              `${tag}: boss.0 (${boss0.x},${boss0.y},${boss0.w}x${boss0.h}) overlaps ${peerName} (${peer.x},${peer.y},${peer.w}x${peer.h})`,
            );
          }
        }

        // 4. Painting all nodes onto GridSurface(w, h) succeeds with zero errors and non-empty pixels
        const root: Node = { x: 0, y: 0, w, h, kids: parts };
        const surf = new GridSurface(w, h);
        paintTree(root, surf);
        assert.ok(countPaintedPixels(surf) > 0, `${tag}: HUD paints non-empty pixels`);
      }
    }

    // Also verify non-boss exploration HUD so toast.0 actively renders alongside world-event & tracker with zero overlap
    const calmView = buildFullHudView({ worldEvent: events[0], bars: [] });
    const calmParts = hudParts(ui, calmView);
    const calmEv = calmParts.find((p) => p.id === 'world-event');
    const calmToast = calmParts.find((p) => p.id === 'toast.0');
    const calmTracker = calmParts.find((p) => p.id === 'tracker');
    assert.ok(calmEv, `${w}x${h}/calm: world-event exists`);
    if (calmToast && rectsOverlap(calmEv, calmToast)) {
      violations.push(
        `${w}x${h}/calm: world-event (${calmEv.x},${calmEv.y},${calmEv.w}x${calmEv.h}) overlaps toast.0 (${calmToast.x},${calmToast.y},${calmToast.w}x${calmToast.h})`,
      );
    }
    if (calmTracker && rectsOverlap(calmEv, calmTracker)) {
      violations.push(
        `${w}x${h}/calm: world-event (${calmEv.x},${calmEv.y},${calmEv.w}x${calmEv.h}) overlaps tracker (${calmTracker.x},${calmTracker.y},${calmTracker.w}x${calmTracker.h})`,
      );
    }
    const calmSurf = new GridSurface(w, h);
    paintTree({ x: 0, y: 0, w, h, kids: calmParts }, calmSurf);
    assert.ok(countPaintedPixels(calmSurf) > 0, `${w}x${h}/calm: HUD paints non-empty pixels`);
  }

  assert.deepEqual(violations, [], `HUD layout violations found:\n${violations.join('\n')}`);
});
