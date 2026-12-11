// Unit tests for Sculpted 3D Sky Shrine Astrolabe Beacons & Wind-Updraft Slipstream Rings (`SkyShrineView`):
// verifies strict zero-BoxGeometry / zero-AdditiveBlending / NormalBlending / clamped-HDR <= 1.8 craft rules,
// vertex color clamping, runtime scene graph richness for celestial_citadel / aether_observatory / wind_shrine,
// dimension gating, distance culling, smooth transform & shader uTime animation, clear(), and dispose().
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import * as THREE from 'three';
import { GEN } from '../../src/core/constants';
import {
  SKY_SHRINE_MAX_HDR,
  SKY_SHRINE_RENDER_DIST,
  SkyShrineView,
} from '../../src/render/skyShrineView';
import {
  type SkyIslandPlacement,
  nearestSkyIsland,
} from '../../src/world/gen/skyIslands';

const SKY_SHRINE_VIEW_SRC = path.resolve(process.cwd(), 'src/render/skyShrineView.ts');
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

function auditSkyShrineGraph(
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

    // Never BoxGeometry
    assert.equal(
      obj.geometry instanceof THREE.BoxGeometry || obj.geometry.type === 'BoxGeometry',
      false,
      `${label}: BoxGeometry is forbidden on SkyShrineView meshes`,
    );

    // Non-empty finite position vertices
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
        `${label}: AdditiveBlending is forbidden on SkyShrineView materials`,
      );
      assert.equal(
        mat.blending,
        THREE.NormalBlending,
        `${label}: every SkyShrineView material must use THREE.NormalBlending`,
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
      assert.ok(Number.isFinite(v), `visible SkyShrineView object transform must remain finite (got ${v})`);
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

function shiftIsland(p: SkyIslandPlacement, tx: number, ty: number, tz: number): SkyIslandPlacement {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const dz = tz - p.z;
  return {
    ...p,
    x: tx,
    y: ty,
    z: tz,
    standX: p.standX + dx,
    standY: p.standY + dy,
    standZ: p.standZ + dz,
    updrafts: p.updrafts.map((u) => ({
      ...u,
      x: u.x + dx,
      y: u.y + dy,
      z: u.z + dz,
    })),
    beacon: p.beacon
      ? {
          ...p.beacon,
          x: p.beacon.x + dx,
          y: p.beacon.y + dy,
          z: p.beacon.z + dz,
        }
      : null,
  };
}

// ----------------------------------------------------------------------------
// 1. Static Source Craft Audit
// ----------------------------------------------------------------------------

test('SkyShrineView source enforces zero BoxGeometry, zero AdditiveBlending, NormalBlending, and SKY_SHRINE_MAX_HDR <= 1.8', () => {
  const src = fs.readFileSync(SKY_SHRINE_VIEW_SRC, 'utf8');
  assert.equal(/\bBoxGeometry\b/.test(src), false, 'src/render/skyShrineView.ts must contain ZERO BoxGeometry');
  assert.equal(/\bBoxBufferGeometry\b/.test(src), false, 'src/render/skyShrineView.ts must contain ZERO BoxBufferGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(src), false, 'src/render/skyShrineView.ts must contain ZERO AdditiveBlending');
  assert.equal(/\bNormalBlending\b/.test(src), true, 'src/render/skyShrineView.ts must explicitly use NormalBlending');
  assert.ok(SKY_SHRINE_MAX_HDR > 0 && SKY_SHRINE_MAX_HDR <= 1.8, `SKY_SHRINE_MAX_HDR (${SKY_SHRINE_MAX_HDR}) <= 1.8`);
  assert.ok(SKY_SHRINE_RENDER_DIST > 0, `SKY_SHRINE_RENDER_DIST (${SKY_SHRINE_RENDER_DIST}) > 0`);
});

// ----------------------------------------------------------------------------
// 2. Runtime Scene-Graph Craft Audit Across All 3 Sky Island Archetypes
// ----------------------------------------------------------------------------

test('SkyShrineView renders sculpted NormalBlending clamped-HDR astrolabes & wind-updraft rings for citadel, observatory, and wind shrine', () => {
  const seed = 42;
  const citadel = nearestSkyIsland(seed, 0, 0, 'celestial_citadel', 24, GEN);
  const observatory = nearestSkyIsland(seed, 0, 0, 'aether_observatory', 24, GEN);
  const windShrine = nearestSkyIsland(seed, 0, 0, 'wind_shrine', 24, GEN);
  assert.ok(citadel && observatory && windShrine, 'located all 3 sky island archetypes on seed 42');

  const scene = new THREE.Scene();
  const view = new SkyShrineView(scene);
  assert.equal(scene.children.includes(view.root), true, 'SkyShrineView attaches view.root to scene');

  // Near Celestial Citadel via update()
  view.update(0.5, 1.0, seed, citadel.x, citadel.y + 4, citadel.z, 0, GEN);
  assert.ok(view.activeAstrolabeCount() >= 1, `activeAstrolabeCount() >= 1 near citadel (got ${view.activeAstrolabeCount()})`);
  auditSkyShrineGraph(view.root, 'celestial_citadel', 8);

  // Near Aether Observatory via update()
  view.update(0.5, 1.5, seed, observatory.x, observatory.y + 4, observatory.z, 0, GEN);
  assert.ok(view.activeAstrolabeCount() >= 1, `activeAstrolabeCount() >= 1 near observatory (got ${view.activeAstrolabeCount()})`);
  auditSkyShrineGraph(view.root, 'aether_observatory', 8);

  // Near Wind Shrine via update()
  view.update(0.5, 2.0, seed, windShrine.x, windShrine.y + 4, windShrine.z, 0, GEN);
  assert.ok(view.activeUpdraftCount() >= 1, `activeUpdraftCount() >= 1 near wind_shrine (got ${view.activeUpdraftCount()})`);
  auditSkyShrineGraph(view.root, 'wind_shrine', 4);

  // Simultaneous astrolabe + updraft cluster via syncIslands()
  const nearCitadel = shiftIsland(citadel, 0, 162, 0);
  const nearObs = shiftIsland(observatory, -28, 164, 0);
  const nearWind = shiftIsland(windShrine, 28, 160, 0);
  view.syncIslands([nearCitadel, nearObs, nearWind], 0, 164, 16, 2.5);
  assert.ok(view.activeAstrolabeCount() >= 2, `syncIslands activates both astrolabes (got ${view.activeAstrolabeCount()})`);
  assert.ok(view.activeUpdraftCount() >= 1, `syncIslands activates updraft (got ${view.activeUpdraftCount()})`);
  auditSkyShrineGraph(view.root, 'combined_shrines', 16);

  view.dispose();
});

// ----------------------------------------------------------------------------
// 3. Dimension Gating, Distance Culling & Smooth Multi-Frame Animation
// ----------------------------------------------------------------------------

test('SkyShrineView gates non-Overworld dims, culls distant islands, and animates armillary rotations, rising slipstream rings, and uTime smoothly', () => {
  const seed = 42;
  const citadel = nearestSkyIsland(seed, 0, 0, 'celestial_citadel', 24, GEN);
  const windShrine = nearestSkyIsland(seed, 0, 0, 'wind_shrine', 24, GEN);
  assert.ok(citadel && windShrine, 'located citadel and wind_shrine');

  const scene = new THREE.Scene();
  const view = new SkyShrineView(scene);

  // Animate real Celestial Citadel across multiple update() frames
  let t = 1.0;
  view.update(0.5, t, seed, citadel.x, citadel.y + 4, citadel.z, 0, GEN);
  assert.ok(view.activeAstrolabeCount() >= 1, 'citadel astrolabe active before animation');
  const citBefore = snapshotVisibleTransforms(view.root);
  const citUTimeBefore = collectVisibleUTimes(view.root);

  for (let i = 0; i < 12; i++) {
    t += 0.1;
    view.update(0.1, t, seed, citadel.x, citadel.y + 4, citadel.z, 0, GEN);
  }
  const citAfter = snapshotVisibleTransforms(view.root);
  const citUTimeAfter = collectVisibleUTimes(view.root);
  const citMoved = countMovedTransforms(citBefore, citAfter);
  assert.ok(
    citMoved.movedRot >= 1 || citMoved.movedAny >= 2,
    `citadel armillary rings rotate smoothly across frames (movedRot=${citMoved.movedRot}, movedAny=${citMoved.movedAny})`,
  );
  for (const [matId, beforeVal] of citUTimeBefore) {
    const afterVal = citUTimeAfter.get(matId);
    assert.ok(afterVal !== undefined && Number.isFinite(afterVal), 'citadel shader uTime remains finite');
    assert.ok(afterVal > beforeVal, `citadel shader uTime advances (${beforeVal} -> ${afterVal})`);
  }

  // Animate real Wind Shrine across multiple update() frames
  t += 0.5;
  view.update(0.5, t, seed, windShrine.x, windShrine.y + 4, windShrine.z, 0, GEN);
  assert.ok(view.activeUpdraftCount() >= 1, 'wind_shrine updraft active before animation');
  const windBefore = snapshotVisibleTransforms(view.root);
  const windUTimeBefore = collectVisibleUTimes(view.root);

  for (let i = 0; i < 12; i++) {
    t += 0.1;
    view.update(0.1, t, seed, windShrine.x, windShrine.y + 4, windShrine.z, 0, GEN);
  }
  const windAfter = snapshotVisibleTransforms(view.root);
  const windUTimeAfter = collectVisibleUTimes(view.root);
  const windMoved = countMovedTransforms(windBefore, windAfter);
  assert.ok(
    windMoved.movedPos >= 1 || windMoved.movedAny >= 2,
    `wind_shrine slipstream rings rise & animate smoothly across frames (movedPos=${windMoved.movedPos}, movedAny=${windMoved.movedAny})`,
  );
  for (const [matId, beforeVal] of windUTimeBefore) {
    const afterVal = windUTimeAfter.get(matId);
    assert.ok(afterVal !== undefined && Number.isFinite(afterVal), 'wind_shrine shader uTime remains finite');
    assert.ok(afterVal > beforeVal, `wind_shrine shader uTime advances (${beforeVal} -> ${afterVal})`);
  }
  assert.ok(
    citUTimeBefore.size + windUTimeBefore.size > 0,
    'active SkyShrineView shaders expose animating uTime uniforms',
  );

  // Dimension gating: dim !== 0 hides all active assemblies
  for (const dim of [1, 2] as const) {
    t += 0.5;
    view.update(0.5, t, seed, citadel.x, citadel.y + 4, citadel.z, dim, GEN);
    assert.equal(view.activeAstrolabeCount(), 0, `dim ${dim}: activeAstrolabeCount() === 0`);
    assert.equal(view.activeUpdraftCount(), 0, `dim ${dim}: activeUpdraftCount() === 0`);
    const stats = auditSkyShrineGraph(view.root, `dim_${dim}`, 0);
    assert.equal(stats.visibleMeshes, 0, `dim ${dim}: zero visible meshes`);
  }

  // Gen gating: gen < 3 hides all active assemblies
  t += 0.5;
  view.update(0.5, t, seed, citadel.x, citadel.y + 4, citadel.z, 0, 2);
  assert.equal(view.activeAstrolabeCount(), 0, 'gen 2: activeAstrolabeCount() === 0');
  assert.equal(view.activeUpdraftCount(), 0, 'gen 2: activeUpdraftCount() === 0');

  // Distance culling via syncIslands: player > 200 blocks away from any island
  const farX = Math.max(citadel.x, windShrine.x) + Math.max(260, SKY_SHRINE_RENDER_DIST + 120);
  const farZ = Math.max(citadel.z, windShrine.z) + Math.max(260, SKY_SHRINE_RENDER_DIST + 120);
  view.syncIslands([citadel, windShrine], farX, 165, farZ, t + 1.0);
  assert.equal(view.activeAstrolabeCount(), 0, 'distant player culls astrolabes');
  assert.equal(view.activeUpdraftCount(), 0, 'distant player culls updrafts');
  const culledStats = auditSkyShrineGraph(view.root, 'distance_culled', 0);
  assert.equal(culledStats.visibleMeshes, 0, 'distant player hides all shrine meshes');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 4. Clean clear() and dispose() Lifecycle
// ----------------------------------------------------------------------------

test('SkyShrineView clear() hides all slots cleanly without breaking subsequent update(), and dispose() disposes geometries/materials and detaches root', () => {
  const seed = 42;
  const citadel = nearestSkyIsland(seed, 0, 0, 'celestial_citadel', 24, GEN);
  assert.ok(citadel, 'located citadel');

  const scene = new THREE.Scene();
  const view = new SkyShrineView(scene);
  view.update(0.5, 1.0, seed, citadel.x, citadel.y + 4, citadel.z, 0, GEN);
  assert.ok(view.activeAstrolabeCount() >= 1);

  // clear() hides all pooled slots
  view.clear();
  assert.equal(view.activeAstrolabeCount(), 0, 'clear() resets activeAstrolabeCount() to 0');
  assert.equal(view.activeUpdraftCount(), 0, 'clear() resets activeUpdraftCount() to 0');
  const afterClear = auditSkyShrineGraph(view.root, 'after_clear', 0);
  assert.equal(afterClear.visibleMeshes, 0, 'clear() hides every mesh under view.root');

  // Subsequent update() recovers cleanly without throwing
  assert.doesNotThrow(() => {
    view.update(0.5, 2.0, seed, citadel.x, citadel.y + 4, citadel.z, 0, GEN);
  });
  assert.ok(view.activeAstrolabeCount() >= 1, 'update() after clear() re-activates astrolabe cleanly');

  // Track every unique BufferGeometry and Material under view.root to verify dispose() calls .dispose()
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  view.root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj.geometry) geometries.add(obj.geometry);
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (m) materials.add(m);
    }
  });
  assert.ok(geometries.size > 0, 'SkyShrineView owns >= 1 BufferGeometry');
  assert.ok(materials.size > 0, 'SkyShrineView owns >= 1 Material');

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
  assert.equal(scene.children.includes(view.root), false, 'dispose() removes view.root from scene');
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
