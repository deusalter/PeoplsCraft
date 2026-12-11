// Unit tests for Sculpted 3D Crafting Stations & Hearth Sanctuaries (`StationView`):
// verifies strict zero-BoxGeometry, zero-AdditiveBlending (NormalBlending only),
// clamped HDR <= 1.8 (`STATION_MAX_HDR`) across all materials & shader uniforms,
// exact block IDs for all 17 station blocks, all 11 sculpted archetypes & live animations,
// proximity-reactive flourish within 6 blocks, throttled world scan, dimension toggling,
// distance culling, pool reuse, frame budget, and clean idempotent disposal.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import { B } from '../../src/data/blocks';
import {
  STATION_ARCHETYPES,
  STATION_ARCHETYPE_BY_KIND,
  STATION_BLOCK_IDS,
  STATION_KEYS,
  STATION_MAX_HDR,
  STATION_PROXIMITY_RADIUS,
  StationView,
  isStationKey,
  stationArchetypeForKind,
  stationKindFromBlockId,
  type StationKind,
  type StationRecord,
  type StationWorldReader,
} from '../../src/render/stationView';

const STATION_VIEW_SRC = path.resolve(process.cwd(), 'src/render/stationView.ts');
const MAX_HDR_EPS = 1.8001;

function isEffectivelyVisible(obj: THREE.Object3D, stopAt: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (!cur.visible) return false;
    if (cur === stopAt) return true;
    cur = cur.parent;
  }
  return true;
}

function assertStationCraftStandards(root: THREE.Object3D, label: string): {
  meshes: number;
  visibleMeshes: number;
  vertices: number;
  visibleVertices: number;
  triangles: number;
  visibleTriangles: number;
  hdrMeshes: number;
  shaderMaterials: number;
} {
  let meshes = 0;
  let visibleMeshes = 0;
  let vertices = 0;
  let visibleVertices = 0;
  let triangles = 0;
  let visibleTriangles = 0;
  let hdrMeshes = 0;
  let shaderMaterials = 0;

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    meshes++;
    const vis = isEffectivelyVisible(obj, root);
    if (vis) visibleMeshes++;

    assert.equal(
      obj.geometry instanceof THREE.BoxGeometry || obj.geometry.type === 'BoxGeometry',
      false,
      `${label}: BoxGeometry is strictly forbidden`,
    );

    const pos = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
    const nrm = obj.geometry.attributes.normal as THREE.BufferAttribute | undefined;
    assert.ok(pos && pos.count >= 12, `${label}: sculpted mesh must have >= 12 vertices`);
    assert.ok(nrm && nrm.count === pos.count, `${label}: sculpted mesh must have matching normals`);
    const triCount = obj.geometry.index ? obj.geometry.index.count / 3 : pos.count / 3;
    vertices += pos.count;
    triangles += triCount;
    if (vis) {
      visibleVertices += pos.count;
      visibleTriangles += triCount;
    }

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
          c.r >= -1e-4 && c.g >= -1e-4 && c.b >= -1e-4 &&
          c.r <= MAX_HDR_EPS && c.g <= MAX_HDR_EPS && c.b <= MAX_HDR_EPS,
          `${label}: HDR color (${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)}) must stay clamped <= 1.8`,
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
              Number.isFinite(vr) && Number.isFinite(vg) && Number.isFinite(vb) && vr >= -1e-4 && vg >= -1e-4 && vb >= -1e-4,
              `${label}: vertex colors must be finite and non-negative`,
            );
            if (vr > maxVertR) maxVertR = vr;
            if (vg > maxVertG) maxVertG = vg;
            if (vb > maxVertB) maxVertB = vb;
          }
        }

        if (mat.toneMapped === false) {
          hdrMeshes++;
          assert.ok(
            c.r * maxVertR <= MAX_HDR_EPS && c.g * maxVertG <= MAX_HDR_EPS && c.b * maxVertB <= MAX_HDR_EPS,
            `${label}: effective HDR product (${(c.r * maxVertR).toFixed(3)}, ${(c.g * maxVertG).toFixed(3)}, ${(c.b * maxVertB).toFixed(3)}) must stay <= 1.8`,
          );
        }
      } else if (mat instanceof THREE.ShaderMaterial) {
        shaderMaterials++;
        for (const [uName, uniform] of Object.entries(mat.uniforms)) {
          const val = uniform?.value;
          if (typeof val === 'number') {
            assert.ok(Number.isFinite(val), `${label}: shader uniform ${uName} must be finite`);
          } else if (val instanceof THREE.Color) {
            assert.ok(
              val.r >= -1e-4 && val.g >= -1e-4 && val.b >= -1e-4 &&
              val.r <= MAX_HDR_EPS && val.g <= MAX_HDR_EPS && val.b <= MAX_HDR_EPS,
              `${label}: shader Color uniform ${uName} (${val.r.toFixed(3)}, ${val.g.toFixed(3)}, ${val.b.toFixed(3)}) must stay <= 1.8`,
            );
          }
        }
      }
    }
  });

  return { meshes, visibleMeshes, vertices, visibleVertices, triangles, visibleTriangles, hdrMeshes, shaderMaterials };
}

function captureSnapshot(root: THREE.Object3D): { transforms: number[]; colors: number[]; uniforms: number[] } {
  root.updateMatrixWorld(true);
  const transforms: number[] = [];
  const colors: number[] = [];
  const uniforms: number[] = [];
  root.traverse((obj) => {
    if (obj === root || !isEffectivelyVisible(obj, root)) return;
    transforms.push(
      obj.position.x, obj.position.y, obj.position.z,
      obj.rotation.x, obj.rotation.y, obj.rotation.z,
      obj.scale.x, obj.scale.y, obj.scale.z,
    );
    if (!(obj instanceof THREE.Mesh)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (mat instanceof THREE.MeshBasicMaterial) {
        colors.push(mat.color.r, mat.color.g, mat.color.b);
      } else if (mat instanceof THREE.ShaderMaterial) {
        for (const k of Object.keys(mat.uniforms).sort()) {
          const v = mat.uniforms[k]?.value;
          if (typeof v === 'number') uniforms.push(v);
          else if (v instanceof THREE.Color) uniforms.push(v.r, v.g, v.b);
        }
      }
    }
  });
  return { transforms, colors, uniforms };
}

function l1Diff(a: readonly number[], b: readonly number[]): number {
  const n = Math.min(a.length, b.length);
  let sum = Math.abs(a.length - b.length);
  for (let i = 0; i < n; i++) sum += Math.abs(a[i] - b[i]);
  return sum;
}

// ----------------------------------------------------------------------------
// 1. Source Audit, Block ID Mapping & Strict 3D Craft Standards (HDR <= 1.8)
// ----------------------------------------------------------------------------

test('StationView enforces zero BoxGeometry, NormalBlending only, clamped HDR <= 1.8, and exact block IDs for all 17 stations', () => {
  const src = fs.readFileSync(STATION_VIEW_SRC, 'utf8');
  assert.equal(/\bBoxGeometry\b/.test(src), false, 'src/render/stationView.ts must contain ZERO BoxGeometry');
  assert.equal(/\bBoxBufferGeometry\b/.test(src), false, 'src/render/stationView.ts must contain ZERO BoxBufferGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(src), false, 'src/render/stationView.ts must contain ZERO AdditiveBlending');
  assert.ok(STATION_MAX_HDR <= 1.8 + 1e-6, `STATION_MAX_HDR must be <= 1.8 (got ${STATION_MAX_HDR})`);
  assert.equal(STATION_PROXIMITY_RADIUS, 6.0);

  assert.equal(STATION_KEYS.length, 17, 'must cover all 17 crafting & hearth station blocks');
  assert.equal(STATION_ARCHETYPES.length, 11, 'must define all 11 bespoke sculpted archetypes');

  for (const key of STATION_KEYS) {
    assert.equal(STATION_BLOCK_IDS[key], B[key], `STATION_BLOCK_IDS.${key} must match B.${key}`);
    assert.equal(isStationKey(key), true);
    assert.equal(stationKindFromBlockId(B[key]), key);
    assert.equal(stationArchetypeForKind(key), STATION_ARCHETYPE_BY_KIND[key]);
  }
  assert.equal(isStationKey('stone'), false);
  assert.equal(stationKindFromBlockId(0), null);
  assert.equal(stationKindFromBlockId(B.stone), null);
  assert.equal(stationKindFromBlockId(B.altar1), null);
  assert.equal(stationKindFromBlockId(-1), null);
  assert.equal(stationKindFromBlockId(Number.NaN), null);

  const scene = new THREE.Scene();
  const view = new StationView(scene, { poolPerKind: 1, maxDistance: 80 });
  assert.equal(scene.children.includes(view.group), true);
  assert.equal(view.root, view.group);

  // Mount all 17 station kinds simultaneously
  const allStations: StationRecord[] = STATION_KEYS.map((kind, i) => ({
    kind,
    x: i * 3,
    y: 64,
    z: 0,
    dim: 0,
  }));
  view.setStations(allStations, 0);
  view.update(0.05, 1.0, null, 24, 64, 0, 0);
  assert.equal(view.activeCount, 17);
  assert.equal(view.visibleCount, 17);

  const stats = assertStationCraftStandards(view.group, 'all_17_stations');
  assert.ok(stats.visibleMeshes >= 150, `17 sculpted stations must build rich multi-part meshes (got ${stats.visibleMeshes})`);
  assert.ok(stats.vertices >= 10000, `17 sculpted stations must have high-detail sculpted vertices (got ${stats.vertices})`);
  assert.ok(stats.hdrMeshes >= 25, `stations must include clamped HDR accent meshes (got ${stats.hdrMeshes})`);
  assert.ok(stats.shaderMaterials >= 3, `arcane & hearth stations must include custom GLSL rune halos (got ${stats.shaderMaterials})`);

  view.dispose();
  assert.equal(scene.children.includes(view.group), false);
});

// ----------------------------------------------------------------------------
// 2. All 11 Archetypes Sculpted & Animated Distinctly
// ----------------------------------------------------------------------------

test('All station archetypes animate smoothly over time with non-zero motion and distinct silhouettes', () => {
  const representatives: StationKind[] = [
    'workbench',
    'anvil',
    'furnace',
    'furnace_lit',
    'tinker_bench',
    'runeloom',
    'hearth_brazier',
    'whetstone_post',
    'prism_crucible',
    'eclipse_forge',
    'voidkiln',
    'emberforge',
  ];

  const silhouetteSigs = new Set<string>();

  for (const kind of representatives) {
    const view = new StationView(undefined, { poolPerKind: 1, maxDistance: 40 });
    view.setStations([{ kind, x: 0, y: 64, z: 0, dim: 0 }], 0);
    view.update(0.016, 0.2, null, 3.0, 64, 0, 0);
    const snap0 = captureSnapshot(view.group);

    for (let i = 1; i <= 30; i++) {
      view.update(1 / 60, 0.2 + i / 60, null, 3.0, 64, 0, 0);
    }
    const snap1 = captureSnapshot(view.group);

    const motion = l1Diff(snap0.transforms, snap1.transforms);
    assert.ok(
      motion > 0.08,
      `${kind}: sculpted station must animate measurably over 0.5s (motion=${motion.toFixed(4)})`,
    );

    const st = assertStationCraftStandards(view.group, `${kind}_animated`);
    assert.ok(st.visibleMeshes >= 6, `${kind}: must consist of >= 6 sculpted meshes (got ${st.visibleMeshes})`);
    silhouetteSigs.add(`${st.visibleMeshes}:${st.visibleVertices}:${Math.round(st.visibleTriangles)}`);
    view.dispose();
  }

  // At least 11 distinct mesh/vertex signatures across the 12 representatives (furnace & furnace_lit share hood mesh)
  assert.ok(
    silhouetteSigs.size >= 11,
    `each archetype must have a distinct sculpted mesh/vertex signature (got ${silhouetteSigs.size})`,
  );
});

// ----------------------------------------------------------------------------
// 3. Proximity-Reactive Flourish Within 6 Blocks (Clamped HDR <= 1.8)
// ----------------------------------------------------------------------------

test('StationView exhibits measurable proximity-reactive flourish within 6 blocks while staying strictly <= 1.8 HDR', () => {
  const targets: StationKind[] = [
    'workbench',
    'anvil',
    'furnace_lit',
    'tinker_bench',
    'runeloom',
    'hearth_brazier',
    'whetstone_post',
    'prism_crucible',
    'eclipse_forge',
    'voidkiln',
    'emberforge',
  ];

  for (const kind of targets) {
    const farView = new StationView(undefined, { poolPerKind: 1, maxDistance: 36 });
    const closeView = new StationView(undefined, { poolPerKind: 1, maxDistance: 36 });
    farView.setStations([{ kind, x: 0, y: 64, z: 0, dim: 0 }], 0);
    closeView.setStations([{ kind, x: 0, y: 64, z: 0, dim: 0 }], 0);

    for (let i = 0; i < 36; i++) {
      const t = 0.1 + i / 60;
      farView.update(1 / 60, t, null, 14.0, 64, 0, 0);   // beyond 6 blocks
      closeView.update(1 / 60, t, null, 1.8, 64, 0, 0);  // inside 6 blocks
    }

    assert.equal(farView.visibleCount, 1);
    assert.equal(closeView.visibleCount, 1);

    const farSnap = captureSnapshot(farView.group);
    const closeSnap = captureSnapshot(closeView.group);
    const resp =
      l1Diff(farSnap.transforms, closeSnap.transforms) +
      l1Diff(farSnap.colors, closeSnap.colors) +
      l1Diff(farSnap.uniforms, closeSnap.uniforms);

    assert.ok(
      resp > 0.05,
      `${kind}: must react visibly when player enters 6-block proximity radius (diff=${resp.toFixed(4)})`,
    );

    // Peak proximity must still obey HDR <= 1.8 strictly!
    assertStationCraftStandards(closeView.group, `${kind}_peak_proximity`);
    farView.dispose();
    closeView.dispose();
  }
});

// ----------------------------------------------------------------------------
// 4. Throttled World Scan, Dimension Toggling, Distance Culling & Pool Reuse
// ----------------------------------------------------------------------------

test('StationView throttles scans, clears on dimension travel, culls by distance, reuses pools, meets budget, and disposes cleanly', () => {
  const scene = new THREE.Scene();
  const view = new StationView(scene, {
    poolPerKind: 2,
    maxPerKind: 6,
    maxDistance: 16,
    scanRadius: 10,
    scanYRadius: 3,
    scanInterval: 0.5,
  });

  const blockMap = new Map<string, number>([
    ['10,64,10', B.workbench],
    ['12,64,10', B.anvil],
    ['14,64,10', B.furnace_lit],
    ['10,64,12', B.tinker_bench],
    ['12,64,12', B.runeloom],
    ['14,64,12', B.hearth_brazier],
    ['11,64,11', B.stone],       // ignored
    ['13,64,11', B.altar1],      // ignored (AltarView owns boss altars)
  ]);

  let reads = 0;
  const mockWorld: StationWorldReader = {
    getBlock(x, y, z) {
      reads++;
      return blockMap.get(`${x},${y},${z}`) ?? 0;
    },
  };

  // Initial update scans world and mounts all 6 crafting/hearth stations
  view.update(0.05, 0.05, mockWorld, 12, 64, 11, 0);
  const readsAfterInitial = reads;
  assert.ok(readsAfterInitial > 0, 'initial update must scan nearby blocks');
  assert.equal(view.activeCount, 6);
  assert.equal(view.visibleCount, 6);

  // Stationary frames within scanInterval must NOT trigger another voxel scan
  view.update(0.05, 0.10, mockWorld, 12, 64, 11, 0);
  view.update(0.05, 0.15, mockWorld, 12, 64, 11, 0);
  view.update(0.05, 0.20, mockWorld, 12, 64, 11, 0);
  assert.equal(reads, readsAfterInitial, 'stationary updates within scanInterval must throttle scanning');

  // Advancing past scanInterval triggers a rescan
  for (let i = 0; i < 12; i++) {
    view.update(0.05, 0.25 + i * 0.05, mockWorld, 12, 64, 11, 0);
  }
  assert.ok(reads > readsAfterInitial, 'crossing scanInterval must trigger a fresh scan');

  // Dimension switch to empty world clears previous dimension stations
  const emptyWorld: StationWorldReader = { getBlock: () => 0 };
  view.update(0.016, 1.0, emptyWorld, 12, 64, 11, 1);
  assert.equal(view.activeCount, 0);
  assert.equal(view.visibleCount, 0);

  // Direct scan() alias + distance culling
  const found = view.scan(mockWorld, 12, 64, 11, 0);
  assert.equal(found, 6);
  view.setViewerPosition(100, 64, 100);
  assert.equal(view.visibleCount, 0, 'stations beyond maxDistance must be culled');
  view.setViewerPosition(12, 64, 11);
  assert.equal(view.visibleCount, 6);

  // Pool reuse & growth verification
  const internals = view as unknown as {
    pools: Record<StationKind, Array<{ root: THREE.Group }>>;
  };
  const anvilRoot0 = internals.pools.anvil[0].root;
  view.setStations(
    [
      { kind: 'anvil', x: 0, y: 64, z: 0, dim: 0 },
      { kind: 'anvil', x: 2, y: 64, z: 0, dim: 0 },
      { kind: 'anvil', x: 4, y: 64, z: 0, dim: 0 },
    ],
    0,
  );
  assert.equal(internals.pools.anvil[0].root, anvilRoot0, 'pooled slot Group must be reused without reallocating');
  assert.equal(view.getStats().byKind.anvil.pooled, 3);

  // Performance budget: 20-station bustling workshop < 0.2ms average per frame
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
  assert.equal(view.visibleCount, 20);

  for (let i = 0; i < 50; i++) view.update(1 / 60, i * 0.016);
  const iters = 400;
  const t0 = performance.now();
  for (let i = 0; i < iters; i++) view.update(1 / 60, 2.0 + i * 0.016);
  const avgMs = (performance.now() - t0) / iters;
  assert.ok(avgMs < 0.25, `20-station update(dt, time) must stay < 0.25ms CPU cost (got ${avgMs.toFixed(4)}ms)`);

  // NaN resilience & clear()
  view.update(Number.NaN, Number.NaN, null, Number.NaN, 64, 0, 0);
  assertStationCraftStandards(view.group, 'post_nan_guard');

  view.clear();
  assert.equal(view.activeCount, 0);
  assert.equal(view.visibleCount, 0);

  // Clean idempotent disposal
  assert.doesNotThrow(() => view.dispose());
  assert.equal(scene.children.includes(view.group), false);
  assert.equal(view.group.children.length, 0);
  assert.doesNotThrow(() => view.dispose());
  assert.doesNotThrow(() => view.update(0.016, 10.0));
});
