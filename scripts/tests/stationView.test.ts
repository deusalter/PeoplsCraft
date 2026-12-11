// Unit tests for Sculpted 3D Endgame Crafting Station Overlay Renderer (`StationView`):
// verifies strict zero-BoxGeometry, zero-AdditiveBlending (NormalBlending only),
// clamped HDR <= 2.0, matching vertexColors attributes, exact block IDs, all 5 bespoke
// animated station toppers, pooling, dimension toggling, distance culling, world scanning,
// frame budget, and clean disposal.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import { B } from '../../src/data/blocks';
import {
  STATION_BLOCK_IDS,
  STATION_KEYS,
  StationView,
  isStationKey,
  stationKindFromBlockId,
  type StationKind,
  type StationRecord,
  type StationWorldReader,
} from '../../src/render/stationView';

const STATION_VIEW_SRC = path.resolve(process.cwd(), 'src/render/stationView.ts');

function assertStationCraftStandards(root: THREE.Object3D, label: string): {
  meshes: number;
  vertices: number;
  hdrMeshes: number;
} {
  let meshes = 0;
  let vertices = 0;
  let hdrMeshes = 0;

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    meshes++;

    assert.equal(
      obj.geometry instanceof THREE.BoxGeometry || obj.geometry.type === 'BoxGeometry',
      false,
      `${label}: BoxGeometry is strictly forbidden`,
    );

    const pos = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
    const nrm = obj.geometry.attributes.normal as THREE.BufferAttribute | undefined;
    assert.ok(pos && pos.count >= 12, `${label}: sculpted mesh must have valid vertices`);
    assert.ok(nrm && nrm.count === pos.count, `${label}: sculpted mesh must have matching normals`);
    vertices += pos.count;

    for (let i = 0; i < pos.count; i++) {
      assert.ok(
        Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)),
        `${label}: vertex positions must be finite`,
      );
    }

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      assert.equal(
        mat.blending,
        THREE.NormalBlending,
        `${label}: every StationView material must use THREE.NormalBlending`,
      );
      assert.notEqual(
        mat.blending,
        THREE.AdditiveBlending,
        `${label}: AdditiveBlending is forbidden`,
      );

      if (mat instanceof THREE.MeshBasicMaterial) {
        const c = mat.color;
        assert.ok(
          Number.isFinite(c.r) && Number.isFinite(c.g) && Number.isFinite(c.b),
          `${label}: material color must be finite`,
        );
        assert.ok(
          c.r <= 2.0001 && c.g <= 2.0001 && c.b <= 2.0001,
          `${label}: HDR color (${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)}) must stay clamped <= 2.0`,
        );

        let maxVertR = 1;
        let maxVertG = 1;
        let maxVertB = 1;
        if (mat.vertexColors) {
          const colAttr = obj.geometry.attributes.color as THREE.BufferAttribute | undefined;
          assert.ok(
            colAttr && colAttr.count === pos.count,
            `${label}: vertexColors material must pair with geometry color attribute`,
          );
          maxVertR = 0;
          maxVertG = 0;
          maxVertB = 0;
          for (let i = 0; i < colAttr.count; i++) {
            const vr = colAttr.getX(i);
            const vg = colAttr.getY(i);
            const vb = colAttr.getZ(i);
            assert.ok(
              Number.isFinite(vr) && Number.isFinite(vg) && Number.isFinite(vb),
              `${label}: vertex colors must be finite`,
            );
            if (vr > maxVertR) maxVertR = vr;
            if (vg > maxVertG) maxVertG = vg;
            if (vb > maxVertB) maxVertB = vb;
          }
        }

        if (mat.toneMapped === false) {
          hdrMeshes++;
          assert.ok(
            c.r * maxVertR <= 2.0001 && c.g * maxVertG <= 2.0001 && c.b * maxVertB <= 2.0001,
            `${label}: effective HDR product (${(c.r * maxVertR).toFixed(3)}, ${(c.g * maxVertG).toFixed(3)}, ${(c.b * maxVertB).toFixed(3)}) must stay <= 2.0`,
          );
        }
      }
    }
  });

  return { meshes, vertices, hdrMeshes };
}

// ----------------------------------------------------------------------------
// 1. Source Audit, Block ID Mapping & Strict 3D Craft Rules
// ----------------------------------------------------------------------------

test('StationView enforces zero BoxGeometry, NormalBlending only, clamped HDR <= 2.0, and exact block IDs', () => {
  const src = fs.readFileSync(STATION_VIEW_SRC, 'utf8');
  assert.equal(/\bBoxGeometry\b/.test(src), false, 'src/render/stationView.ts must contain ZERO BoxGeometry');
  assert.equal(/\bBoxBufferGeometry\b/.test(src), false, 'src/render/stationView.ts must contain ZERO BoxBufferGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(src), false, 'src/render/stationView.ts must contain ZERO AdditiveBlending');

  // Verify exact block IDs against src/data/blocks.ts
  assert.deepEqual([...STATION_KEYS], [
    'prism_crucible',
    'eclipse_forge',
    'runeloom',
    'voidkiln',
    'emberforge',
  ]);
  assert.equal(STATION_BLOCK_IDS.prism_crucible, B.prism_crucible);
  assert.equal(STATION_BLOCK_IDS.eclipse_forge, B.eclipse_forge);
  assert.equal(STATION_BLOCK_IDS.runeloom, B.runeloom);
  assert.equal(STATION_BLOCK_IDS.voidkiln, B.voidkiln);
  assert.equal(STATION_BLOCK_IDS.emberforge, B.emberforge);

  for (const key of STATION_KEYS) {
    assert.equal(isStationKey(key), true);
    assert.equal(stationKindFromBlockId(B[key]), key);
  }
  assert.equal(isStationKey('workbench'), false);
  assert.equal(stationKindFromBlockId(0), null);
  assert.equal(stationKindFromBlockId(B.stone), null);
  assert.equal(stationKindFromBlockId(B.workbench), null);

  const scene = new THREE.Scene();
  const view = new StationView(scene, { poolPerKind: 2 });
  assert.equal(scene.children.includes(view.group), true);

  const stats = assertStationCraftStandards(view.group, 'initial_pool');
  assert.ok(stats.meshes >= 100, `pooled station rigs must build rich multi-part sculpted meshes (got ${stats.meshes})`);
  assert.ok(stats.vertices >= 5000, `pooled station rigs must have high-detail sculpted vertices (got ${stats.vertices})`);
  assert.ok(stats.hdrMeshes >= 20, `stations must include clamped HDR accent meshes (got ${stats.hdrMeshes})`);

  view.dispose();
  assert.equal(scene.children.includes(view.group), false);
});

// ----------------------------------------------------------------------------
// 2. All 5 Bespoke Sculpted Toppers & Distinct Animations
// ----------------------------------------------------------------------------

test('StationView renders and animates all 5 bespoke endgame crafting station toppers distinctly', () => {
  const scene = new THREE.Scene();
  const view = new StationView(scene, { poolPerKind: 2 });

  const stations: StationRecord[] = [
    { kind: 'prism_crucible', x: 0, y: 64, z: 0, dim: 0 },
    { kind: 'eclipse_forge', x: 4, y: 64, z: 0, dim: 0 },
    { kind: 'runeloom', x: 8, y: 64, z: 0, dim: 0 },
    { kind: 'voidkiln', x: 12, y: 64, z: 0, dim: 0 },
    { kind: 'emberforge', x: 16, y: 64, z: 0, dim: 0 },
  ];
  view.setStations(stations, 0);
  assert.equal(view.getActiveCount(), 5);
  assert.equal(view.getVisibleCount(), 5);

  const internals = view as unknown as {
    pools: Record<StationKind, Array<{ active: boolean; root: THREE.Group; parts: { kind: StationKind; p: Record<string, unknown> } }>>;
  };

  // Sample t = 0.2 then advance to t = 1.4
  view.update(0.05, 0.2);

  const prismSlot = internals.pools.prism_crucible[0];
  const prismP = prismSlot.parts.p as {
    outerCrystal: THREE.Mesh;
    innerCore: THREE.Group;
    calibRing: THREE.Group;
  };
  const prismOuterY0 = prismP.outerCrystal.rotation.y;
  const prismInnerY0 = prismP.innerCore.rotation.y;
  const prismRingY0 = prismP.calibRing.rotation.y;

  const eclipseSlot = internals.pools.eclipse_forge[0];
  const eclipseP = eclipseSlot.parts.p as {
    orbGroup: THREE.Group;
    coronaRing: THREE.Group;
    sparks: THREE.Mesh[];
  };
  const eclipseCoronaY0 = eclipseP.coronaRing.rotation.y;
  const eclipseSpark0Pos0 = eclipseP.sparks[0].position.clone();

  const loomSlot = internals.pools.runeloom[0];
  const loomP = loomSlot.parts.p as {
    hexA: THREE.Mesh;
    hexB: THREE.Mesh;
    spindleOrbit: THREE.Group;
    spindleA: THREE.Group;
    spindleB: THREE.Group;
  };
  const loomHexAZ0 = loomP.hexA.rotation.z;
  const loomHexBZ0 = loomP.hexB.rotation.z;
  const loomOrbitY0 = loomP.spindleOrbit.rotation.y;

  const voidSlot = internals.pools.voidkiln[0];
  const voidP = voidSlot.parts.p as {
    orbGroup: THREE.Group;
    accretion: THREE.Mesh;
    shards: THREE.Mesh[];
  };
  const voidAccY0 = voidP.accretion.rotation.y;
  const voidShard0Pos0 = voidP.shards[0].position.clone();

  const emberSlot = internals.pools.emberforge[0];
  const emberP = emberSlot.parts.p as {
    brazierGroup: THREE.Group;
    crystalGroup: THREE.Group;
    cinders: THREE.Mesh[];
  };
  const emberBrazierY0 = emberP.brazierGroup.rotation.y;
  const emberCrystalY0 = emberP.crystalGroup.rotation.y;
  const emberCinder0Y0 = emberP.cinders[0].position.y;

  view.update(0.1, 1.4);

  // 1. prism_crucible: outer & inner prisms counter-rotate, gilded calibration ring precesses
  assert.ok(prismP.outerCrystal.rotation.y > prismOuterY0, 'prism_crucible outer prism rotates +Y');
  assert.ok(prismP.innerCore.rotation.y < prismInnerY0, 'prism_crucible inner core counter-rotates -Y');
  assert.notEqual(prismP.calibRing.rotation.y, prismRingY0, 'prism_crucible gilded calibration ring rotates');

  // 2. eclipse_forge: corona ring rotates & 6 anvil sparks orbit
  assert.equal(eclipseP.sparks.length, 6);
  assert.notEqual(eclipseP.coronaRing.rotation.y, eclipseCoronaY0, 'eclipse_forge corona ring spins');
  assert.ok(
    eclipseP.sparks[0].position.distanceTo(eclipseSpark0Pos0) > 0.1,
    'eclipse_forge anvil sparks orbit dynamically',
  );

  // 3. runeloom: hexagram rune-weave rings counter-rotate & twin spindles weave in anti-phase
  assert.ok(loomP.hexA.rotation.z > loomHexAZ0, 'runeloom hexA rotates forward');
  assert.ok(loomP.hexB.rotation.z < loomHexBZ0, 'runeloom hexB counter-rotates');
  assert.notEqual(loomP.spindleOrbit.rotation.y, loomOrbitY0, 'runeloom twin spindles orbit');
  assert.ok(
    Math.abs(loomP.spindleA.position.y + loomP.spindleB.position.y) < 1e-6,
    'runeloom twin spindles oscillate in exact anti-phase',
  );

  // 4. voidkiln: singularity accretion spins & 3 ember shards spiral inside the 3 horns
  assert.equal(voidP.shards.length, 3);
  assert.notEqual(voidP.accretion.rotation.y, voidAccY0, 'voidkiln accretion ring rotates');
  assert.ok(
    voidP.shards[0].position.distanceTo(voidShard0Pos0) > 0.05,
    'voidkiln singularity shards orbit',
  );

  // 5. emberforge: crystal spins, brazier halo counter-rotates, 4 cinders rise helically
  assert.equal(emberP.cinders.length, 4);
  assert.ok(emberP.crystalGroup.rotation.y > emberCrystalY0, 'emberforge hearth crystal spins +Y');
  assert.ok(emberP.brazierGroup.rotation.y < emberBrazierY0, 'emberforge iron-bronze brazier halo counter-rotates');
  assert.notEqual(emberP.cinders[0].position.y, emberCinder0Y0, 'emberforge molten cinders ascend');

  assertStationCraftStandards(view.group, 'post_animate');
  view.dispose();
});

// ----------------------------------------------------------------------------
// 3. Dimension Filtering, Distance Culling & Pool Reuse
// ----------------------------------------------------------------------------

test('StationView cleanly toggles dimension visibility, culls distant stations, and reuses pooled meshes', () => {
  const view = new StationView(undefined, { poolPerKind: 2, maxPerKind: 5, maxDistance: 12 });

  view.setStations(
    [
      { kind: 'prism_crucible', x: 2, y: 64, z: 2, dim: 0 },
      { kind: 'emberforge', x: 30, y: 64, z: 0, dim: 0 },
      { kind: 'voidkiln', x: 3, y: 64, z: 3, dim: 1 },
    ],
    0,
  );

  // No viewer position set yet -> dim 0 stations visible (2), dim 1 hidden (1)
  assert.equal(view.getActiveCount(), 3);
  assert.equal(view.getVisibleCount(), 2);

  // Set viewer at origin with maxDistance=12 -> emberforge at x=30 is distance-culled!
  view.setViewerPosition(0, 64, 0);
  assert.equal(view.getVisibleCount(), 1);

  const internals = view as unknown as {
    pools: Record<StationKind, Array<{ root: THREE.Group }>>;
  };
  const prismRoot = internals.pools.prism_crucible[0].root;
  const emberRoot = internals.pools.emberforge[0].root;
  const voidRoot = internals.pools.voidkiln[0].root;

  assert.equal(prismRoot.visible, true);
  assert.equal(emberRoot.visible, false);
  assert.equal(voidRoot.visible, false);

  // Walk near emberforge -> prism culls out, emberforge pops in
  view.setViewerPosition(28, 64, 0);
  assert.equal(prismRoot.visible, false);
  assert.equal(emberRoot.visible, true);

  // Travel to dim 1 near origin -> only voidkiln is visible
  view.setViewerPosition(0, 64, 0);
  view.setDim(1);
  assert.equal(prismRoot.visible, false);
  assert.equal(emberRoot.visible, false);
  assert.equal(voidRoot.visible, true);
  assert.equal(view.getVisibleCount(), 1);

  // Re-setting stations reuses the exact same pooled THREE.Group instances
  view.setStations([{ kind: 'prism_crucible', x: 1, y: 64, z: 1, dim: 1 }], 1);
  assert.equal(internals.pools.prism_crucible[0].root, prismRoot, 'pooled slot Group must be reused without reallocating');
  assert.equal(prismRoot.visible, true);
  assert.equal(voidRoot.visible, false);

  // Pool grows gracefully up to maxPerKind when > poolPerKind stations exist
  view.setStations(
    [
      { kind: 'emberforge', x: 0, y: 64, z: 0, dim: 1 },
      { kind: 'emberforge', x: 2, y: 64, z: 0, dim: 1 },
      { kind: 'emberforge', x: 4, y: 64, z: 0, dim: 1 },
      { kind: 'emberforge', x: 6, y: 64, z: 0, dim: 1 },
    ],
    1,
  );
  assert.equal(view.getStats().byKind.emberforge.pooled, 4);
  assert.equal(view.getVisibleCount(), 4);

  view.dispose();
});

// ----------------------------------------------------------------------------
// 4. World Scanner (`scanAround` & `update` integration), clear(), Performance & dispose()
// ----------------------------------------------------------------------------

test('StationView scanAround detects placed station blocks, centers overlays, meets <0.2ms update budget, and disposes cleanly', () => {
  const scene = new THREE.Scene();
  const view = new StationView(scene, { poolPerKind: 6, maxDistance: 24, scanRadius: 12, scanYRadius: 4 });

  const blockMap = new Map<string, number>([
    ['10,64,10', B.prism_crucible],
    ['12,64,10', B.eclipse_forge],
    ['14,64,10', B.runeloom],
    ['10,64,12', B.voidkiln],
    ['12,64,12', B.emberforge],
    ['11,64,11', B.workbench], // must be ignored
    ['13,64,11', B.furnace],   // must be ignored
  ]);
  const mockWorld: StationWorldReader = {
    getBlock(x, y, z) {
      return blockMap.get(`${x},${y},${z}`) ?? 0;
    },
  };

  const found = view.scanAround(mockWorld, 12, 64, 11, 0);
  assert.equal(found, 5, 'scanAround must detect all 5 endgame crafting stations and ignore non-endgame blocks');
  assert.equal(view.getActiveCount(), 5);
  assert.equal(view.getVisibleCount(), 5);

  const internals = view as unknown as {
    pools: Record<StationKind, Array<{ root: THREE.Group }>>;
  };
  assert.deepEqual(internals.pools.prism_crucible[0].root.position.toArray(), [10.5, 64, 10.5]);
  assert.deepEqual(internals.pools.eclipse_forge[0].root.position.toArray(), [12.5, 64, 10.5]);
  assert.deepEqual(internals.pools.runeloom[0].root.position.toArray(), [14.5, 64, 10.5]);
  assert.deepEqual(internals.pools.voidkiln[0].root.position.toArray(), [10.5, 64, 12.5]);
  assert.deepEqual(internals.pools.emberforge[0].root.position.toArray(), [12.5, 64, 12.5]);

  // Verify update(dt, time, world, px, py, pz, dim) refreshes on dimension travel & clears old dim stations
  view.clear();
  assert.equal(view.getActiveCount(), 0);
  assert.equal(view.getVisibleCount(), 0);
  view.update(0.016, 1.0, mockWorld, 12, 64, 11, 0);
  assert.equal(view.getVisibleCount(), 5);

  // Performance check: animate a full 20-station magical workshop and verify < 0.2ms average per frame
  const workshop: StationRecord[] = [];
  for (let i = 0; i < 20; i++) {
    workshop.push({
      kind: STATION_KEYS[i % STATION_KEYS.length],
      x: (i % 5) * 2,
      y: 64,
      z: Math.floor(i / 5) * 2,
      dim: 0,
    });
  }
  view.setStations(workshop, 0);
  view.setViewerPosition(4, 64, 3);
  assert.equal(view.getVisibleCount(), 20);

  // Warmup V8 JIT
  for (let i = 0; i < 50; i++) view.update(1 / 60, i * 0.016);
  const iters = 400;
  const t0 = performance.now();
  for (let i = 0; i < iters; i++) view.update(1 / 60, 2.0 + i * 0.016);
  const avgMs = (performance.now() - t0) / iters;
  assert.ok(avgMs < 0.2, `20-station update(dt, time) must stay < 0.2ms CPU cost (got ${avgMs.toFixed(4)}ms)`);

  // Clean idempotent disposal
  assert.doesNotThrow(() => view.dispose());
  assert.equal(scene.children.includes(view.group), false);
  assert.equal(view.group.children.length, 0);
  assert.doesNotThrow(() => view.dispose());
  assert.doesNotThrow(() => view.update(0.016, 10.0));
});
