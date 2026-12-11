// Unit tests for Sculpted 3D Dimension Portal Veil & Floating Runes (`PortalView`):
// verifies strict zero-BoxGeometry / zero-AdditiveBlending / NormalBlending / clamped-HDR craft rules,
// voxel portal cluster detection (`scanNearbyPortals`), runtime scene graph richness,
// distinct Hollow vs. Rift palettes, shader uTime & transform animation, portal removal, clear(), and dispose().
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import * as THREE from 'three';
import { B } from '../../src/data/blocks';
import {
  type DetectedPortal,
  type PortalKind,
  PortalView,
  type PortalWorldReader,
  scanNearbyPortals,
} from '../../src/render/portalView';

const PORTAL_VIEW_SRC = path.resolve(process.cwd(), 'src/render/portalView.ts');

class MockPortalWorld implements PortalWorldReader {
  private readonly blocks = new Map<string, number>();

  private key(x: number, y: number, z: number): string {
    return `${x},${y},${z}`;
  }

  setBlock(x: number, y: number, z: number, id: number): void {
    const k = this.key(x, y, z);
    if (id === 0) this.blocks.delete(k);
    else this.blocks.set(k, id);
  }

  getBlock(x: number, y: number, z: number): number {
    return this.blocks.get(this.key(x, y, z)) ?? 0;
  }

  clear(): void {
    this.blocks.clear();
  }

  /**
   * Place a clean (w+2)x(h+2) frame surrounding a w x h portal sheet.
   * Portal blocks occupy:
   * - alongX = true:  x in [x0, x0 + w - 1], y in [y0, y0 + h - 1], z = z0
   * - alongX = false: x = x0,                y in [y0, y0 + h - 1], z in [z0, z0 + w - 1]
   */
  placeGate(
    x0: number,
    y0: number,
    z0: number,
    kind: PortalKind,
    alongX: boolean,
    w = 2,
    h = 3,
    withFrame = true,
  ): void {
    const frameId = kind === 'hollow' ? B.hollow_frame : B.rift_frame;
    const portalId = kind === 'hollow' ? B.hollow_portal : B.rift_portal;

    if (withFrame) {
      for (let dy = -1; dy <= h; dy++) {
        for (let du = -1; du <= w; du++) {
          const isEdge = dy === -1 || dy === h || du === -1 || du === w;
          if (!isEdge) continue;
          const x = alongX ? x0 + du : x0;
          const z = alongX ? z0 : z0 + du;
          this.setBlock(x, y0 + dy, z, frameId);
        }
      }
    }

    for (let dy = 0; dy < h; dy++) {
      for (let du = 0; du < w; du++) {
        const x = alongX ? x0 + du : x0;
        const z = alongX ? z0 : z0 + du;
        this.setBlock(x, y0 + dy, z, portalId);
      }
    }
  }
}

function isEffectivelyVisible(obj: THREE.Object3D, stopAt: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (!cur.visible) return false;
    if (cur === stopAt) return true;
    cur = cur.parent;
  }
  return true;
}

function auditPortalGraph(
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

    assert.equal(
      obj.geometry instanceof THREE.BoxGeometry || obj.geometry.type === 'BoxGeometry',
      false,
      `${label}: BoxGeometry is forbidden on PortalView meshes`,
    );

    const pos = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
    assert.ok(pos && pos.count > 0, `${label}: every sculpted mesh must have a non-empty position attribute`);
    for (let i = 0; i < pos.count; i++) {
      assert.ok(
        Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)),
        `${label}: every vertex coordinate must be finite`,
      );
    }

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      assert.equal(
        mat.blending,
        THREE.NormalBlending,
        `${label}: every PortalView material must use THREE.NormalBlending (never AdditiveBlending)`,
      );

      if (mat instanceof THREE.MeshBasicMaterial) {
        const c = mat.color;
        assert.ok(
          Number.isFinite(c.r) && Number.isFinite(c.g) && Number.isFinite(c.b),
          `${label}: MeshBasicMaterial color must be finite`,
        );
        assert.ok(
          c.r >= 0 && c.g >= 0 && c.b >= 0 && c.r <= 2.0001 && c.g <= 2.0001 && c.b <= 2.0001,
          `${label}: MeshBasicMaterial color (${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)}) must stay in [0, 2.0]`,
        );
      } else if (mat instanceof THREE.ShaderMaterial) {
        for (const [uName, uniform] of Object.entries(mat.uniforms)) {
          if (uniform?.value instanceof THREE.Color) {
            const c = uniform.value;
            assert.ok(
              Number.isFinite(c.r) && Number.isFinite(c.g) && Number.isFinite(c.b),
              `${label}: ShaderMaterial uniform ${uName} must be finite`,
            );
            assert.ok(
              c.r >= 0 && c.g >= 0 && c.b >= 0 && c.r <= 2.0001 && c.g <= 2.0001 && c.b <= 2.0001,
              `${label}: ShaderMaterial uniform ${uName} (${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)}) must stay in [0, 2.0]`,
            );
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

function collectVisibleColorSignature(root: THREE.Object3D): string {
  const colors: string[] = [];
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (!isEffectivelyVisible(obj, root)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (mat instanceof THREE.MeshBasicMaterial) {
        const c = mat.color;
        colors.push(`B:${c.r.toFixed(3)},${c.g.toFixed(3)},${c.b.toFixed(3)}`);
      } else if (mat instanceof THREE.ShaderMaterial) {
        for (const [uName, uniform] of Object.entries(mat.uniforms)) {
          if (uniform?.value instanceof THREE.Color) {
            const c = uniform.value;
            colors.push(`S:${uName}:${c.r.toFixed(3)},${c.g.toFixed(3)},${c.b.toFixed(3)}`);
          }
        }
      }
    }
  });
  colors.sort();
  return colors.join('|');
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
      assert.ok(Number.isFinite(v), `visible portal object transform must remain finite (got ${v})`);
    }
    snap.set(obj.uuid, vals);
  });
  return snap;
}

// ----------------------------------------------------------------------------
// 1. Static Source Craft Audit
// ----------------------------------------------------------------------------

test('PortalView source enforces zero BoxGeometry, zero AdditiveBlending, NormalBlending, and GLSL <= 2.0 clamping', () => {
  const src = fs.readFileSync(PORTAL_VIEW_SRC, 'utf8');
  assert.equal(/\bBoxGeometry\b/.test(src), false, 'src/render/portalView.ts must contain ZERO BoxGeometry');
  assert.equal(/\bBoxBufferGeometry\b/.test(src), false, 'src/render/portalView.ts must contain ZERO BoxBufferGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(src), false, 'src/render/portalView.ts must contain ZERO AdditiveBlending');
  assert.equal(/\bNormalBlending\b/.test(src), true, 'src/render/portalView.ts must explicitly use NormalBlending');
  assert.equal(/\bmin\s*\(/.test(src), true, 'src/render/portalView.ts GLSL shaders must clamp output via min(...)');
  assert.equal(/2\.0/.test(src), true, 'src/render/portalView.ts GLSL shaders must clamp HDR output at 2.0');
});

// ----------------------------------------------------------------------------
// 2. Portal Cluster Scanner (`scanNearbyPortals`)
// ----------------------------------------------------------------------------

test('scanNearbyPortals detects 2x3 hollow & rift gates in both orientations, sorts nearest-first, respects maxPortals, and ignores non-portal blocks', () => {
  const world = new MockPortalWorld();

  // Unrelated blocks (stone, water, empty frames without portal sheets) produce zero detections
  for (let x = -4; x <= 4; x++) {
    world.setBlock(x, 63, 0, B.stone);
    world.setBlock(x, 64, 2, B.water);
  }
  for (let dy = 0; dy <= 4; dy++) {
    world.setBlock(2, 64 + dy, -4, B.hollow_frame);
    world.setBlock(5, 64 + dy, -4, B.hollow_frame);
    world.setBlock(-6, 64 + dy, -4, B.rift_frame);
    world.setBlock(-3, 64 + dy, -4, B.rift_frame);
  }
  assert.deepEqual(scanNearbyPortals(world, 0, 65, 0), [], 'frames without portal sheets produce zero detections');

  // Hollow gate alongX = true: x in [4, 5], y in [64, 66], z = -6
  world.clear();
  world.placeGate(4, 64, -6, 'hollow', true, 2, 3, true);
  let found: DetectedPortal[] = scanNearbyPortals(world, 0, 65, 0);
  assert.equal(found.length, 1);
  assert.equal(found[0].kind, 'hollow');
  assert.equal(found[0].alongX, true);
  assert.equal(found[0].width, 2);
  assert.equal(found[0].height, 3);
  assert.equal(found[0].blockCount, 6);
  assert.ok(Math.abs(found[0].cx - 5.0) < 1e-6, `expected cx=5.0, got ${found[0].cx}`);
  assert.ok(Math.abs(found[0].cy - 65.5) < 1e-6, `expected cy=65.5, got ${found[0].cy}`);
  assert.ok(Math.abs(found[0].cz - -5.5) < 1e-6, `expected cz=-5.5, got ${found[0].cz}`);

  // Hollow gate alongX = false: x = -5, y in [64, 66], z in [2, 3]
  world.clear();
  world.placeGate(-5, 64, 2, 'hollow', false, 2, 3, true);
  found = scanNearbyPortals(world, 0, 65, 0);
  assert.equal(found.length, 1);
  assert.equal(found[0].kind, 'hollow');
  assert.equal(found[0].alongX, false);
  assert.equal(found[0].width, 2);
  assert.equal(found[0].height, 3);
  assert.equal(found[0].blockCount, 6);
  assert.ok(Math.abs(found[0].cx - -4.5) < 1e-6, `expected cx=-4.5, got ${found[0].cx}`);
  assert.ok(Math.abs(found[0].cy - 65.5) < 1e-6, `expected cy=65.5, got ${found[0].cy}`);
  assert.ok(Math.abs(found[0].cz - 3.0) < 1e-6, `expected cz=3.0, got ${found[0].cz}`);

  // Rift gate alongX = true: x in [2, 3], y in [65, 67], z = 5
  world.clear();
  world.placeGate(2, 65, 5, 'rift', true, 2, 3, true);
  found = scanNearbyPortals(world, 0, 65, 0);
  assert.equal(found.length, 1);
  assert.equal(found[0].kind, 'rift');
  assert.equal(found[0].alongX, true);
  assert.equal(found[0].width, 2);
  assert.equal(found[0].height, 3);
  assert.equal(found[0].blockCount, 6);
  assert.ok(Math.abs(found[0].cx - 3.0) < 1e-6, `expected cx=3.0, got ${found[0].cx}`);
  assert.ok(Math.abs(found[0].cy - 66.5) < 1e-6, `expected cy=66.5, got ${found[0].cy}`);
  assert.ok(Math.abs(found[0].cz - 5.5) < 1e-6, `expected cz=5.5, got ${found[0].cz}`);

  // Multiple nearby gates: nearest-first sorting and maxPortals cap
  world.clear();
  world.placeGate(0, 64, -20, 'hollow', true);  // far (~20 blocks)
  world.placeGate(0, 64, -6, 'rift', true);     // near (~6 blocks)
  world.placeGate(12, 64, 0, 'hollow', false);  // mid (~12 blocks)

  const all3 = scanNearbyPortals(world, 0, 65, 0, 4, 28, 12);
  assert.equal(all3.length, 3, 'detects all 3 nearby portals');
  const dists = all3.map((g) => Math.hypot(g.cx, g.cy - 65, g.cz));
  assert.ok(dists[0] < dists[1] && dists[1] < dists[2], `sorted nearest-first (dists=${dists.map((d) => d.toFixed(1)).join(', ')})`);
  assert.equal(all3[0].kind, 'rift', 'nearest gate is rift');

  const top2 = scanNearbyPortals(world, 0, 65, 0, 2, 28, 12);
  assert.equal(top2.length, 2, 'respects maxPortals = 2');
  assert.equal(top2[0].key, all3[0].key);
  assert.equal(top2[1].key, all3[1].key);
});

// ----------------------------------------------------------------------------
// 3. Runtime 3D Scene Graph Craft Audit, Distinct Palettes, Animation & Lifecycle
// ----------------------------------------------------------------------------

test('PortalView builds sculpted NormalBlending clamped-HDR meshes, distinct Hollow/Rift palettes, animates smoothly, and cleans up on removal/clear/dispose', () => {
  const scene = new THREE.Scene();
  const view = new PortalView(scene);
  assert.equal(scene.children.includes(view.root), true, 'PortalView attaches view.root to scene');

  const world = new MockPortalWorld();
  // Both a Hollow Gate (alongX = true) and a Rift Gate (alongX = false) nearby
  world.placeGate(-6, 64, -8, 'hollow', true);
  world.placeGate(6, 64, -6, 'rift', false);

  view.update(0.016, 1.0, world, 0, 65, 0, 0);
  assert.equal(view.activeCount, 2, 'activeCount === 2 when both gates are nearby');
  const active = view.getActivePortals();
  assert.equal(active.length, 2);
  assert.equal(active.some((p) => p.kind === 'hollow' && p.alongX === true), true);
  assert.equal(active.some((p) => p.kind === 'rift' && p.alongX === false), true);

  // Full craft audit: zero BoxGeometry, finite vertices, NormalBlending, RGB in [0, 2.0], >= 20 visible meshes/portal
  const stats = auditPortalGraph(view.root, 'dual_portals', 40);
  assert.ok(stats.visibleMeshes >= 40, `expected >= 40 visible sculpted meshes across 2 portals (got ${stats.visibleMeshes})`);

  // Verify animation over time (t = 1.0 -> t = 2.5): shader uTime advances and talismans/motes move/rotate
  const uTimesBefore = collectVisibleUTimes(view.root);
  const transformsBefore = snapshotVisibleTransforms(view.root);
  assert.ok(uTimesBefore.size > 0, 'active portal shaders expose uTime uniform');

  let t = 1.0;
  for (let step = 0; step < 15; step++) {
    t += 0.1;
    view.update(0.1, t, world, 0, 65, 0, 0);
  }
  assert.ok(Math.abs(t - 2.5) < 1e-6);

  const uTimesAfter = collectVisibleUTimes(view.root);
  const transformsAfter = snapshotVisibleTransforms(view.root);

  for (const [matId, before] of uTimesBefore) {
    const after = uTimesAfter.get(matId);
    assert.ok(after !== undefined && Number.isFinite(after), 'shader uTime must remain finite');
    assert.ok(after > before, `shader uTime must advance (${before} -> ${after})`);
  }

  let movedObjects = 0;
  for (const [uuid, before] of transformsBefore) {
    const after = transformsAfter.get(uuid);
    if (!after) continue;
    for (let k = 0; k < before.length; k++) {
      if (Math.abs(after[k] - before[k]) > 1e-4) {
        movedObjects++;
        break;
      }
    }
  }
  assert.ok(
    movedObjects >= 6,
    `orbiting talismans & rising motes must animate position/rotation across frames (moved=${movedObjects})`,
  );

  // Verify distinct color palettes between Hollow Gate and Rift Gate
  const hollowScene = new THREE.Scene();
  const hollowView = new PortalView(hollowScene);
  const hollowWorld = new MockPortalWorld();
  hollowWorld.placeGate(0, 64, -6, 'hollow', true);
  hollowView.update(0.016, 1.0, hollowWorld, 0, 65, 0, 0);
  assert.equal(hollowView.activeCount, 1);
  auditPortalGraph(hollowView.root, 'hollow_only', 20);
  const hollowSig = collectVisibleColorSignature(hollowView.root);

  const riftScene = new THREE.Scene();
  const riftView = new PortalView(riftScene);
  const riftWorld = new MockPortalWorld();
  riftWorld.placeGate(0, 64, -6, 'rift', true);
  riftView.update(0.016, 1.0, riftWorld, 0, 65, 0, 0);
  assert.equal(riftView.activeCount, 1);
  auditPortalGraph(riftView.root, 'rift_only', 20);
  const riftSig = collectVisibleColorSignature(riftView.root);

  assert.notEqual(hollowSig, riftSig, 'Hollow Gate and Rift Gate must use distinct shader/material color palettes');
  hollowView.dispose();
  riftView.dispose();

  // Verify portal removal: clear portal blocks from world, advance scan interval, confirm activeCount === 0 & hidden
  world.clear();
  for (let step = 0; step < 20; step++) {
    t += 0.1;
    view.update(0.1, t, world, 0, 65, 0, 0);
  }
  assert.equal(view.activeCount, 0, 'removing portal blocks drops activeCount to 0 after rescan');
  assert.equal(view.getActivePortals().length, 0);
  const afterRemove = auditPortalGraph(view.root, 'after_remove', 0);
  assert.equal(afterRemove.visibleMeshes, 0, 'all portal meshes hidden after removal');

  // Verify clear() hides all slots immediately
  world.placeGate(-6, 64, -8, 'hollow', true);
  t += 1.0;
  view.update(1.0, t, world, 0, 65, 0, 0);
  assert.equal(view.activeCount, 1);

  view.clear();
  assert.equal(view.activeCount, 0, 'clear() resets activeCount to 0');
  assert.equal(view.getActivePortals().length, 0);
  const afterClear = auditPortalGraph(view.root, 'after_clear', 0);
  assert.equal(afterClear.visibleMeshes, 0, 'clear() hides all meshes');

  // Verify dispose() removes root cleanly without throwing
  assert.doesNotThrow(() => view.dispose());
  assert.equal(scene.children.includes(view.root), false, 'dispose() removes view.root from scene');
  assert.equal(scene.children.length, 0);
});
