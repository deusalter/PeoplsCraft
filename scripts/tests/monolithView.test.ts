// Unit tests for Sculpted 3D Floating Dimensional Monoliths (`MonolithView`):
// verifies strict zero-BoxGeometry / zero-AdditiveBlending / NormalBlending / clamped-HDR <= 1.8 craft rules,
// vertex color clamping, runtime scene graph richness for Hollow Brimstone & Rift Astral monoliths,
// dim 1/2 gating & dim 0 hiding, distance culling, smooth levitation/ring/shard/uTime animation, clear(), and dispose().
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import * as THREE from 'three';
import { GEN } from '../../src/core/constants';
import {
  MONOLITH_MAX_HDR,
  MONOLITH_RENDER_DIST,
  MonolithView,
} from '../../src/render/monolithView';
import {
  type MonolithPlacement,
  nearestMonolith,
} from '../../src/world/gen/monoliths';

const MONOLITH_VIEW_SRC = path.resolve(process.cwd(), 'src/render/monolithView.ts');
const HDR_CAP = 1.8 + 1e-4;

function isEffectivelyVisible(obj: THREE.Object3D, stopAt: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (!cur.visible) return false;
    if (cur === stopAt) return true;
    cur = cur.parent;
  }
  return true;
}

function assertClampedRgb(r: number, g: number, b: number, ctx: string): void {
  assert.ok(
    Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b),
    `${ctx}: RGB (${r}, ${g}, ${b}) must be finite`,
  );
  assert.ok(
    r >= -1e-6 && g >= -1e-6 && b >= -1e-6 && r <= HDR_CAP && g <= HDR_CAP && b <= HDR_CAP,
    `${ctx}: RGB (${r.toFixed(3)}, ${g.toFixed(3)}, ${b.toFixed(3)}) must stay in [0, 1.8]`,
  );
}

function auditMonolithGraph(
  root: THREE.Object3D,
  label: string,
  minVisibleMeshes: number,
): { totalMeshes: number; visibleMeshes: number } {
  let totalMeshes = 0;
  let visibleMeshes = 0;

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    totalMeshes++;
    if (isEffectivelyVisible(obj, root)) visibleMeshes++;

    // Zero BoxGeometry
    assert.equal(
      obj.geometry instanceof THREE.BoxGeometry || obj.geometry.type === 'BoxGeometry',
      false,
      `${label}: BoxGeometry is forbidden on MonolithView meshes`,
    );

    // Non-empty finite vertex positions
    const pos = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
    assert.ok(pos && pos.count > 0, `${label}: sculpted mesh must have a non-empty position attribute`);
    for (let i = 0; i < pos.count; i++) {
      assert.ok(
        Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)),
        `${label}: every vertex position must be finite`,
      );
    }

    // Vertex color attributes clamped to [0, 1.8]
    const vCol = obj.geometry.attributes.color as THREE.BufferAttribute | undefined;
    if (vCol) {
      for (let i = 0; i < vCol.count; i++) {
        assertClampedRgb(
          vCol.getX(i),
          vCol.getY(i),
          vCol.getZ(i),
          `${label}: vertex color[${i}]`,
        );
      }
    }

    // Material blending & HDR color/emissive/uniform clamping
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      assert.notEqual(
        mat.blending,
        THREE.AdditiveBlending,
        `${label}: AdditiveBlending is forbidden on MonolithView materials`,
      );
      assert.equal(
        mat.blending,
        THREE.NormalBlending,
        `${label}: every MonolithView material must use THREE.NormalBlending`,
      );

      const mAny = mat as unknown as { color?: unknown; emissive?: unknown };
      if (mAny.color instanceof THREE.Color) {
        assertClampedRgb(mAny.color.r, mAny.color.g, mAny.color.b, `${label}: material.color`);
      }
      if (mAny.emissive instanceof THREE.Color) {
        assertClampedRgb(mAny.emissive.r, mAny.emissive.g, mAny.emissive.b, `${label}: material.emissive`);
      }

      if (mat instanceof THREE.ShaderMaterial) {
        for (const [uName, uniform] of Object.entries(mat.uniforms)) {
          const val = uniform?.value;
          if (val instanceof THREE.Color) {
            assertClampedRgb(val.r, val.g, val.b, `${label}: ShaderMaterial uniform ${uName}`);
          } else if (val instanceof THREE.Vector3) {
            assert.ok(
              Number.isFinite(val.x) && Number.isFinite(val.y) && Number.isFinite(val.z),
              `${label}: ShaderMaterial Vector3 uniform ${uName} must be finite`,
            );
            if (!/^(u)?(pos|center|origin|dir|lightDir|sunDir|axis|normal|offset|cam)/i.test(uName)) {
              assertClampedRgb(val.x, val.y, val.z, `${label}: ShaderMaterial Vector3 uniform ${uName}`);
            }
          }
        }
      }
    }
  });

  assert.ok(
    visibleMeshes >= minVisibleMeshes,
    `${label}: expected at least ${minVisibleMeshes} visible sculpted meshes (got ${visibleMeshes})`,
  );

  return { totalMeshes, visibleMeshes };
}

function collectVisibleUTimes(root: THREE.Object3D): Map<string, number> {
  const times = new Map<string, number>();
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (!isEffectivelyVisible(obj, root)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (mat instanceof THREE.ShaderMaterial && mat.uniforms.uTime) {
        const val = mat.uniforms.uTime.value;
        if (typeof val === 'number') times.set(mat.uuid, val);
      }
    }
  });
  return times;
}

function snapshotVisibleTransforms(root: THREE.Object3D): Map<string, number[]> {
  const snap = new Map<string, number[]>();
  root.traverse((obj) => {
    if (obj === root) return;
    if (!isEffectivelyVisible(obj, root)) return;
    const vals = [
      obj.position.x,
      obj.position.y,
      obj.position.z,
      obj.rotation.x,
      obj.rotation.y,
      obj.rotation.z,
      obj.scale.x,
      obj.scale.y,
      obj.scale.z,
    ];
    for (const v of vals) {
      assert.ok(Number.isFinite(v), `visible MonolithView object transform must remain finite (got ${v})`);
    }
    snap.set(obj.uuid, vals);
  });
  return snap;
}

function countMovedTransforms(before: Map<string, number[]>, after: Map<string, number[]>): {
  movedPos: number;
  movedRot: number;
  movedAny: number;
} {
  let movedPos = 0;
  let movedRot = 0;
  let movedAny = 0;
  for (const [uuid, b] of before) {
    const a = after.get(uuid);
    if (!a) continue;
    const pDiff = Math.abs(a[0] - b[0]) > 1e-4 || Math.abs(a[1] - b[1]) > 1e-4 || Math.abs(a[2] - b[2]) > 1e-4;
    const rDiff = Math.abs(a[3] - b[3]) > 1e-4 || Math.abs(a[4] - b[4]) > 1e-4 || Math.abs(a[5] - b[5]) > 1e-4;
    const sDiff = Math.abs(a[6] - b[6]) > 1e-4 || Math.abs(a[7] - b[7]) > 1e-4 || Math.abs(a[8] - b[8]) > 1e-4;
    if (pDiff) movedPos++;
    if (rDiff) movedRot++;
    if (pDiff || rDiff || sDiff) movedAny++;
  }
  return { movedPos, movedRot, movedAny };
}

// ----------------------------------------------------------------------------
// 1. Static Source Craft Audit
// ----------------------------------------------------------------------------

test('MonolithView source enforces zero BoxGeometry, zero AdditiveBlending, NormalBlending, and MONOLITH_MAX_HDR === 1.8', () => {
  const src = fs.readFileSync(MONOLITH_VIEW_SRC, 'utf8');
  assert.equal(/\bBoxGeometry\b/.test(src), false, 'src/render/monolithView.ts must contain ZERO BoxGeometry');
  assert.equal(/\bBoxBufferGeometry\b/.test(src), false, 'src/render/monolithView.ts must contain ZERO BoxBufferGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(src), false, 'src/render/monolithView.ts must contain ZERO AdditiveBlending');
  assert.equal(/\bNormalBlending\b/.test(src), true, 'src/render/monolithView.ts must explicitly use NormalBlending');
  assert.equal(MONOLITH_MAX_HDR, 1.8, `MONOLITH_MAX_HDR (${MONOLITH_MAX_HDR}) must equal 1.8`);
  assert.equal(MONOLITH_RENDER_DIST, 160, `MONOLITH_RENDER_DIST (${MONOLITH_RENDER_DIST}) must equal 160`);
});

// ----------------------------------------------------------------------------
// 2. Runtime Scene-Graph Craft Audit for Hollow & Rift Monoliths
// ----------------------------------------------------------------------------

test('MonolithView renders sculpted NormalBlending clamped-HDR monoliths for Hollow (dim 1) and Rift (dim 2)', () => {
  const seed = 42;
  const hollow = nearestMonolith(seed, 1, 0, 0, 16, GEN);
  const rift = nearestMonolith(seed, 2, 0, 0, 16, GEN);
  assert.ok(hollow && rift, 'located both Hollow and Rift monoliths on seed 42');

  const scene = new THREE.Scene();
  const view = new MonolithView(scene);
  assert.equal(scene.children.includes(view.group), true, 'MonolithView attaches view.group to scene');

  // Hollow Brimstone Sanctuary (dim 1)
  view.update(0.1, 1.0, seed, hollow.x, hollow.y + 4, hollow.z, 1, GEN);
  assert.ok(view.activeCount >= 1, `Hollow dim 1: activeCount >= 1 (got ${view.activeCount})`);
  auditMonolithGraph(view.group, 'hollow_brimstone', 8);

  // Rift Astral Monolith Arena (dim 2)
  view.update(0.1, 2.0, seed, rift.x, rift.y + 4, rift.z, 2, GEN);
  assert.ok(view.activeCount >= 1, `Rift dim 2: activeCount >= 1 (got ${view.activeCount})`);
  auditMonolithGraph(view.group, 'rift_astral', 8);

  // Direct syncPlacements check for both variants
  view.syncPlacements([hollow], hollow.x, hollow.y + 4, hollow.z, 1);
  assert.equal(view.activeCount, 1, 'syncPlacements activates Hollow monolith in dim 1');
  auditMonolithGraph(view.group, 'sync_hollow', 8);

  view.syncPlacements([rift], rift.x, rift.y + 4, rift.z, 2);
  assert.equal(view.activeCount, 1, 'syncPlacements activates Rift monolith in dim 2');
  auditMonolithGraph(view.group, 'sync_rift', 8);

  view.dispose();
});

// ----------------------------------------------------------------------------
// 3. Dimension Gating, Distance Culling & Smooth Multi-Frame Animation
// ----------------------------------------------------------------------------

test('MonolithView gates dim 0 / gen < 3, culls beyond MONOLITH_RENDER_DIST, and animates levitation, counter-rotating bands, shards, and uTime smoothly', () => {
  const seed = 42;
  const hollow = nearestMonolith(seed, 1, 0, 0, 16, GEN);
  const rift = nearestMonolith(seed, 2, 0, 0, 16, GEN);
  assert.ok(hollow && rift, 'located both Hollow and Rift monoliths');

  const scene = new THREE.Scene();
  const view = new MonolithView(scene);

  let totalShaderUTimes = 0;

  // Animate both Hollow (dim 1) and Rift (dim 2) across frames
  for (const [label, placement, dim] of [
    ['hollow_brimstone', hollow, 1],
    ['rift_astral', rift, 2],
  ] as Array<[string, MonolithPlacement, 1 | 2]>) {
    let t = 1.0;
    view.update(0.1, t, seed, placement.x, placement.y + 4, placement.z, dim, GEN);
    assert.ok(view.activeCount >= 1, `${label}: active before animation`);

    const before = snapshotVisibleTransforms(view.group);
    const uTimesBefore = collectVisibleUTimes(view.group);
    totalShaderUTimes += uTimesBefore.size;

    for (let i = 0; i < 14; i++) {
      t += 0.1;
      view.update(0.1, t, seed, placement.x, placement.y + 4, placement.z, dim, GEN);
    }

    const after = snapshotVisibleTransforms(view.group);
    const uTimesAfter = collectVisibleUTimes(view.group);
    const moved = countMovedTransforms(before, after);

    assert.ok(
      moved.movedPos >= 1,
      `${label}: levitation / orbiting shards animate positions across frames (movedPos=${moved.movedPos})`,
    );
    assert.ok(
      moved.movedRot >= 1,
      `${label}: runic halo bands & obelisk rotate smoothly across frames (movedRot=${moved.movedRot})`,
    );

    for (const [matId, beforeVal] of uTimesBefore) {
      const afterVal = uTimesAfter.get(matId);
      assert.ok(afterVal !== undefined && Number.isFinite(afterVal), `${label}: shader uTime stays finite`);
      assert.ok(afterVal > beforeVal, `${label}: shader uTime advances (${beforeVal} -> ${afterVal})`);
    }
  }

  assert.ok(totalShaderUTimes > 0, 'MonolithView active shaders expose animating uTime uniforms');

  // Dim 0 (Overworld) hides all monoliths
  view.update(0.1, 4.0, seed, hollow.x, hollow.y + 4, hollow.z, 0, GEN);
  assert.equal(view.activeCount, 0, 'dim 0: activeCount === 0');
  const dim0Stats = auditMonolithGraph(view.group, 'dim_0', 0);
  assert.equal(dim0Stats.visibleMeshes, 0, 'dim 0: zero visible meshes');

  // syncPlacements in dim 0 also hides all
  view.syncPlacements([hollow, rift], hollow.x, hollow.y + 4, hollow.z, 0);
  assert.equal(view.activeCount, 0, 'syncPlacements in dim 0 hides all monoliths');

  // Gen < 3 hides all monoliths
  view.update(0.1, 4.5, seed, hollow.x, hollow.y + 4, hollow.z, 1, 2);
  assert.equal(view.activeCount, 0, 'gen 2 dim 1: activeCount === 0');
  view.update(0.1, 5.0, seed, rift.x, rift.y + 4, rift.z, 2, 2);
  assert.equal(view.activeCount, 0, 'gen 2 dim 2: activeCount === 0');

  // Distance culling beyond MONOLITH_RENDER_DIST
  const farDist = MONOLITH_RENDER_DIST + 80;
  view.syncPlacements([hollow], hollow.x + farDist, hollow.y + 4, hollow.z + farDist, 1);
  assert.equal(view.activeCount, 0, 'distant Hollow player culls monolith');
  const culledHollow = auditMonolithGraph(view.group, 'culled_hollow', 0);
  assert.equal(culledHollow.visibleMeshes, 0, 'distant Hollow player hides all meshes');

  view.syncPlacements([rift], rift.x + farDist, rift.y + 4, rift.z + farDist, 2);
  assert.equal(view.activeCount, 0, 'distant Rift player culls monolith');
  const culledRift = auditMonolithGraph(view.group, 'culled_rift', 0);
  assert.equal(culledRift.visibleMeshes, 0, 'distant Rift player hides all meshes');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 4. Clean clear() and dispose() Lifecycle
// ----------------------------------------------------------------------------

test('MonolithView clear() resets active visibility cleanly and dispose() detaches group and disposes all geometries & materials', () => {
  const seed = 42;
  const rift = nearestMonolith(seed, 2, 0, 0, 16, GEN);
  assert.ok(rift, 'located Rift monolith');

  const scene = new THREE.Scene();
  const view = new MonolithView(scene);
  view.update(0.1, 1.0, seed, rift.x, rift.y + 4, rift.z, 2, GEN);
  assert.ok(view.activeCount >= 1, 'monolith active before clear()');

  // clear() hides all slots
  view.clear();
  assert.equal(view.activeCount, 0, 'clear() resets activeCount to 0');
  const afterClear = auditMonolithGraph(view.group, 'after_clear', 0);
  assert.equal(afterClear.visibleMeshes, 0, 'clear() hides every mesh under view.group');

  // Subsequent update() re-activates cleanly
  assert.doesNotThrow(() => {
    view.update(0.1, 2.0, seed, rift.x, rift.y + 4, rift.z, 2, GEN);
  });
  assert.ok(view.activeCount >= 1, 'update() after clear() re-activates monolith cleanly');

  // Track every unique BufferGeometry and Material under view.group
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  view.group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj.geometry) geometries.add(obj.geometry);
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (m) materials.add(m);
    }
  });
  assert.ok(geometries.size > 0, 'MonolithView owns >= 1 BufferGeometry');
  assert.ok(materials.size > 0, 'MonolithView owns >= 1 Material');

  const disposedGeos = new Set<THREE.BufferGeometry>();
  for (const g of geometries) {
    const orig = g.dispose.bind(g);
    g.dispose = () => {
      disposedGeos.add(g);
      orig();
    };
  }
  const disposedMats = new Set<THREE.Material>();
  for (const m of materials) {
    const orig = m.dispose.bind(m);
    m.dispose = () => {
      disposedMats.add(m);
      orig();
    };
  }

  assert.doesNotThrow(() => view.dispose());
  assert.equal(scene.children.includes(view.group), false, 'dispose() detaches view.group from scene');
  assert.equal(scene.children.length, 0);
  assert.equal(
    disposedGeos.size,
    geometries.size,
    `dispose() called .dispose() on all geometries (${disposedGeos.size}/${geometries.size})`,
  );
  assert.equal(
    disposedMats.size,
    materials.size,
    `dispose() called .dispose() on all materials (${disposedMats.size}/${materials.size})`,
  );
});
