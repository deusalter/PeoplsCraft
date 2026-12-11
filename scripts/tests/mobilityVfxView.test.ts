// Milestone B18: Unit tests for Pooled, Zero-Allocation Sculpted 3D Mobility VFX
// (`src/render/mobilityVfxView.ts`).
// 1. Static & Runtime AAA Craft Audit (zero BoxGeometry/BoxBufferGeometry, zero AdditiveBlending,
//    explicit NormalBlending & Math.pow(..., 2.2), srgbHexToLinear accuracy, >= 12 visible meshes,
//    >= 300 triangles, finite non-zero bounds, strict NormalBlending & HDR <= MOBILITY_VFX_MAX_HDR + 1e-4
//    for both default palette and bright custom colorHex: 0xffffff)
// 2. 3-Phase Combat/Mobility Curves (Anticipation -> Explosive Snap Overshoot -> Weighted Dissipation -> Expiry),
//    strict Grounding (minY >= 0.005 on every active frame for grounded specs), upward rise on wing_launch_burst,
//    radial expansion on dive_slam_crater, & clean yaw axis swap on air_dash_ring and warp_blink_ribbon
// 3. Zero-Allocation 16-Slot Pooling, Oldest-Slot Recycling, clear(), & Idempotent dispose()
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  MOBILITY_VFX_KINDS,
  MOBILITY_VFX_MAX_HDR,
  MOBILITY_VFX_SPECS,
  MobilityVfxView,
  srgbHexToLinear,
  type MobilityVfxKind,
  type MobilityVfxSpec,
} from '../../src/render/mobilityVfxView';

const EXPECTED_KINDS: readonly MobilityVfxKind[] = [
  'air_dash_ring',
  'wing_launch_burst',
  'dive_slam_crater',
  'warp_blink_ribbon',
];

const POOL_PER_KIND = 4;
const HDR_LIMIT = MOBILITY_VFX_MAX_HDR + 1e-4;

const SPEC_BY_KIND = new Map<MobilityVfxKind, MobilityVfxSpec>(
  MOBILITY_VFX_SPECS.map((s) => [s.key, s]),
);

function getSpec(kind: MobilityVfxKind): MobilityVfxSpec {
  const spec = SPEC_BY_KIND.get(kind);
  assert.ok(spec, `MOBILITY_VFX_SPECS missing spec for "${kind}"`);
  return spec;
}

function collectMeshes(root: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) out.push(obj);
  });
  return out;
}

const _visVec = new THREE.Vector3();
const _visScale = new THREE.Vector3();
const _visQuat = new THREE.Quaternion();
const _visPos = new THREE.Vector3();
const _visInstMat = new THREE.Matrix4();
const _visWorldMat = new THREE.Matrix4();

function collectVisibleMeshes(root: THREE.Object3D): THREE.Mesh[] {
  root.updateMatrixWorld(true);
  const out: THREE.Mesh[] = [];
  const walk = (obj: THREE.Object3D): void => {
    if (!obj.visible) return;
    if (obj instanceof THREE.Mesh) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const anyVisibleMat = mats.some((m) => m && m.visible !== false && (!m.transparent || m.opacity > 0.002));
      if (anyVisibleMat) {
        obj.matrixWorld.decompose(_visPos, _visQuat, _visScale);
        const maxAxisScale = Math.max(Math.abs(_visScale.x), Math.abs(_visScale.y), Math.abs(_visScale.z));
        if (maxAxisScale > 1e-4) {
          out.push(obj);
        }
      }
    }
    for (let i = 0; i < obj.children.length; i++) {
      walk(obj.children[i]);
    }
  };
  walk(root);
  return out;
}

function countTriangles(meshes: readonly THREE.Mesh[]): number {
  let tris = 0;
  for (const mesh of meshes) {
    const geo = mesh.geometry;
    const pos = geo.attributes.position as THREE.BufferAttribute | undefined;
    if (!pos) continue;
    const baseTris = geo.index ? geo.index.count / 3 : pos.count / 3;
    const mult = mesh instanceof THREE.InstancedMesh ? mesh.count : 1;
    tris += baseTris * mult;
  }
  return tris;
}

function getSlotRoot(view: MobilityVfxView, kind: MobilityVfxKind, slotIndex = 0): THREE.Group {
  const root = view.group.getObjectByName(`mobility_${kind}_${slotIndex}`);
  assert.ok(root instanceof THREE.Group, `missing pooled slot root "mobility_${kind}_${slotIndex}"`);
  return root;
}

function findSingleActiveSlot(view: MobilityVfxView, kind: MobilityVfxKind): THREE.Group {
  const prefix = `mobility_${kind}_`;
  const active: THREE.Group[] = [];
  for (const child of view.group.children) {
    if (child instanceof THREE.Group && child.name.startsWith(prefix) && child.visible) {
      active.push(child);
    }
  }
  assert.equal(active.length, 1, `expected exactly 1 active slot for "${kind}" (found ${active.length})`);
  return active[0];
}

/** Steps `view.update(dt)` in sub-steps <= stepDt until reaching targetAge. */
function advanceToAge(
  view: MobilityVfxView,
  currentAge: number,
  targetAge: number,
  stepDt = 0.02,
): number {
  let age = currentAge;
  while (age + 1e-9 < targetAge) {
    const dt = Math.min(stepDt, targetAge - age);
    view.update(dt);
    age += dt;
  }
  return age;
}

function assertAllTransformsFinite(root: THREE.Object3D, label: string): void {
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    for (const v of [
      obj.position.x, obj.position.y, obj.position.z,
      obj.rotation.x, obj.rotation.y, obj.rotation.z,
      obj.scale.x, obj.scale.y, obj.scale.z,
    ]) {
      assert.ok(
        Number.isFinite(v),
        `${label}: "${obj.name || obj.type}" has non-finite transform value (${v})`,
      );
    }
    for (const el of obj.matrixWorld.elements) {
      assert.ok(
        Number.isFinite(el),
        `${label}: "${obj.name || obj.type}" has non-finite matrixWorld element`,
      );
    }
  });
}

function assertMaterialsAndHdrAudit(root: THREE.Object3D, context: string): void {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!mat) continue;

      assert.equal(
        mat.blending,
        THREE.NormalBlending,
        `${context}: "${obj.name || obj.type}" must use THREE.NormalBlending (got ${mat.blending})`,
      );
      assert.notEqual(
        mat.blending,
        THREE.AdditiveBlending,
        `${context}: "${obj.name || obj.type}" must never use THREE.AdditiveBlending`,
      );

      if (obj instanceof THREE.Mesh) {
        const col = obj.geometry.attributes.color as THREE.BufferAttribute | undefined;
        if ('vertexColors' in mat && (mat as { vertexColors?: boolean }).vertexColors === true) {
          const pos = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
          assert.ok(
            pos && col && col.count === pos.count,
            `${context}: "${obj.name || obj.type}" vertexColors material requires matching geometry color attribute`,
          );
        }
        if (col) {
          for (let i = 0; i < col.count; i++) {
            const r = col.getX(i);
            const g = col.getY(i);
            const b = col.getZ(i);
            assert.ok(
              Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)
              && r >= -1e-4 && g >= -1e-4 && b >= -1e-4,
              `${context}: "${obj.name || obj.type}" vertex color[${i}] must be finite >= 0`,
            );
            assert.ok(
              r <= HDR_LIMIT && g <= HDR_LIMIT && b <= HDR_LIMIT,
              `${context}: "${obj.name || obj.type}" vertex color[${i}] (${r.toFixed(4)}, ${g.toFixed(4)}, ${b.toFixed(4)}) exceeds HDR limit ${HDR_LIMIT}`,
            );
          }
        }
      }

      if ('color' in mat && (mat as { color?: unknown }).color instanceof THREE.Color) {
        const c = (mat as { color: THREE.Color }).color;
        for (const [ch, val] of [['r', c.r], ['g', c.g], ['b', c.b]] as const) {
          assert.ok(
            Number.isFinite(val) && val >= -1e-4,
            `${context}: "${obj.name || obj.type}" color.${ch} must be finite >= 0 (got ${val})`,
          );
          assert.ok(
            val <= HDR_LIMIT,
            `${context}: "${obj.name || obj.type}" color.${ch}=${val.toFixed(4)} exceeds HDR limit ${HDR_LIMIT}`,
          );
        }
      }

      if ('emissive' in mat && (mat as { emissive?: unknown }).emissive instanceof THREE.Color) {
        const e = (mat as { emissive: THREE.Color }).emissive;
        const intensity =
          'emissiveIntensity' in mat && typeof (mat as { emissiveIntensity?: unknown }).emissiveIntensity === 'number'
            ? (mat as { emissiveIntensity: number }).emissiveIntensity
            : 1;
        assert.ok(Number.isFinite(intensity), `${context}: "${obj.name || obj.type}" emissiveIntensity must be finite`);
        for (const [ch, val] of [['r', e.r * intensity], ['g', e.g * intensity], ['b', e.b * intensity]] as const) {
          assert.ok(
            Number.isFinite(val) && val >= -1e-4 && val <= HDR_LIMIT,
            `${context}: "${obj.name || obj.type}" emissive.${ch}=${val.toFixed(4)} exceeds HDR limit ${HDR_LIMIT}`,
          );
        }
      }

      if (mat instanceof THREE.ShaderMaterial && mat.uniforms) {
        for (const [uName, uniform] of Object.entries(mat.uniforms)) {
          const v = uniform?.value;
          if (v instanceof THREE.Color) {
            for (const [ch, val] of [['r', v.r], ['g', v.g], ['b', v.b]] as const) {
              assert.ok(
                Number.isFinite(val) && val >= -1e-4 && val <= HDR_LIMIT,
                `${context}: "${obj.name || obj.type}" shader uniform ${uName}.${ch}=${val.toFixed(4)} exceeds HDR limit ${HDR_LIMIT}`,
              );
            }
          }
        }
      }
    }
  });
}

/**
 * Computes exact vertex-accurate world-space Box3 and maximum XZ radius from `(originX, originZ)`
 * across all currently visible meshes inside `root`, skipping hidden branches, zero-scaled meshes,
 * and fully transparent meshes.
 */
function computeVisibleWorldBounds(
  root: THREE.Object3D,
  originX = 0,
  originZ = 0,
): { box: THREE.Box3; maxRadiusXZ: number } {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  let maxRadiusXZ = 0;

  const expandPoint = (v: THREE.Vector3): void => {
    box.expandByPoint(v);
    const r = Math.hypot(v.x - originX, v.z - originZ);
    if (r > maxRadiusXZ) maxRadiusXZ = r;
  };

  const walk = (obj: THREE.Object3D): void => {
    if (!obj.visible) return;
    if (obj instanceof THREE.Mesh) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const anyVisibleMat = mats.some((m) => m && m.visible !== false && (!m.transparent || m.opacity > 0.002));
      if (anyVisibleMat) {
        obj.matrixWorld.decompose(_visPos, _visQuat, _visScale);
        const maxAxisScale = Math.max(Math.abs(_visScale.x), Math.abs(_visScale.y), Math.abs(_visScale.z));
        const posAttr = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
        if (maxAxisScale > 1e-4 && posAttr && posAttr.count > 0) {
          if (obj instanceof THREE.InstancedMesh) {
            for (let inst = 0; inst < obj.count; inst++) {
              obj.getMatrixAt(inst, _visInstMat);
              _visWorldMat.multiplyMatrices(obj.matrixWorld, _visInstMat);
              for (let i = 0; i < posAttr.count; i++) {
                _visVec.fromBufferAttribute(posAttr, i).applyMatrix4(_visWorldMat);
                expandPoint(_visVec);
              }
            }
          } else {
            for (let i = 0; i < posAttr.count; i++) {
              _visVec.fromBufferAttribute(posAttr, i).applyMatrix4(obj.matrixWorld);
              expandPoint(_visVec);
            }
          }
        }
      }
    }
    for (let i = 0; i < obj.children.length; i++) {
      walk(obj.children[i]);
    }
  };

  walk(root);
  return { box, maxRadiusXZ };
}

interface PhaseSnapshot {
  box: THREE.Box3;
  size: THREE.Vector3;
  diagonal: number;
  maxRadiusXZ: number;
  summedScale: number;
  avgOpacity: number;
  hdrPeak: number;
  avgHdr: number;
  transforms: number[];
}

function captureSlotSnapshot(slotRoot: THREE.Group, originX = 0, originZ = 0): PhaseSnapshot {
  const { box, maxRadiusXZ } = computeVisibleWorldBounds(slotRoot, originX, originZ);
  const size = new THREE.Vector3();
  if (!box.isEmpty()) box.getSize(size);

  const transforms: number[] = [];
  let summedScale = 0;
  let opacitySum = 0;
  let opacityCount = 0;
  let hdrPeak = 0;
  let hdrSum = 0;
  let hdrCount = 0;

  slotRoot.traverse((obj) => {
    if (obj === slotRoot) return;
    transforms.push(
      obj.position.x, obj.position.y, obj.position.z,
      obj.rotation.x, obj.rotation.y, obj.rotation.z,
      obj.scale.x, obj.scale.y, obj.scale.z,
    );
    if (obj.visible) {
      summedScale += Math.abs(obj.scale.x) + Math.abs(obj.scale.y) + Math.abs(obj.scale.z);
    }
    if (obj instanceof THREE.Mesh) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m) continue;
        opacitySum += m.opacity;
        opacityCount++;
        if ('color' in m && m.color instanceof THREE.Color) {
          const peak = Math.max(m.color.r, m.color.g, m.color.b);
          hdrPeak = Math.max(hdrPeak, peak);
          hdrSum += peak;
          hdrCount++;
        }
      }
    }
  });

  return {
    box,
    size,
    diagonal: size.length(),
    maxRadiusXZ,
    summedScale,
    avgOpacity: opacityCount > 0 ? opacitySum / opacityCount : 0,
    hdrPeak,
    avgHdr: hdrCount > 0 ? hdrSum / hdrCount : 0,
    transforms,
  };
}

function transformDelta(a: PhaseSnapshot, b: PhaseSnapshot): number {
  const n = Math.min(a.transforms.length, b.transforms.length);
  let diff = 0;
  for (let i = 0; i < n; i++) {
    diff += Math.abs(a.transforms[i] - b.transforms[i]);
  }
  return diff;
}

function snapshotPoolResources(root: THREE.Object3D): {
  objectCount: number;
  meshCount: number;
  geos: Set<THREE.BufferGeometry>;
  mats: Set<THREE.Material>;
} {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  let objectCount = 0;
  let meshCount = 0;
  root.traverse((obj) => {
    objectCount++;
    if (obj instanceof THREE.Mesh) {
      meshCount++;
      geos.add(obj.geometry);
      const ms = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of ms) {
        if (m) mats.add(m);
      }
    }
  });
  return { objectCount, meshCount, geos, mats };
}

// ============================================================================
// Suite 1 — Static & Runtime AAA Craft Audit (All 4 Mobility VFX Archetypes)
// ============================================================================

test('MobilityVfxView: Static & Runtime AAA Craft Audit (srgbHexToLinear, sculpted detail >= 12 meshes / >= 300 tris, NormalBlending & HDR <= 1.80)', () => {
  // 1A. Static source audit on src/render/mobilityVfxView.ts
  const srcPath = path.resolve(process.cwd(), 'src/render/mobilityVfxView.ts');
  const srcText = fs.readFileSync(srcPath, 'utf8');
  const codeOnly = srcText
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

  assert.equal(/\bBoxGeometry\b/.test(codeOnly), false, 'mobilityVfxView.ts must contain ZERO literal BoxGeometry');
  assert.equal(/\bBoxBufferGeometry\b/.test(codeOnly), false, 'mobilityVfxView.ts must contain ZERO literal BoxBufferGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(codeOnly), false, 'mobilityVfxView.ts must contain ZERO literal AdditiveBlending');
  assert.match(codeOnly, /\bNormalBlending\b/, 'mobilityVfxView.ts must explicitly use NormalBlending');
  assert.match(
    codeOnly,
    /Math\.pow\(.+?,\s*2\.2\)/,
    'mobilityVfxView.ts must perform Math.pow(..., 2.2) sRGB-to-linear decoding',
  );

  // 1B. Exported constants & specs
  assert.deepEqual(
    [...MOBILITY_VFX_KINDS],
    [...EXPECTED_KINDS],
    'MOBILITY_VFX_KINDS must contain the exact 4 mobility archetypes',
  );
  assert.equal(MOBILITY_VFX_MAX_HDR, 1.8, 'MOBILITY_VFX_MAX_HDR must equal 1.8');
  assert.equal(MOBILITY_VFX_SPECS.length, 4, 'MOBILITY_VFX_SPECS must define all 4 mobility specs');
  assert.deepEqual(
    MOBILITY_VFX_SPECS.map((s) => s.key),
    [...EXPECTED_KINDS],
    'MOBILITY_VFX_SPECS keys must match MOBILITY_VFX_KINDS',
  );
  assert.equal(getSpec('air_dash_ring').grounded, false, 'air_dash_ring must be aerial (grounded: false)');
  assert.equal(getSpec('wing_launch_burst').grounded, true, 'wing_launch_burst must be grounded (grounded: true)');
  assert.equal(getSpec('dive_slam_crater').grounded, true, 'dive_slam_crater must be grounded (grounded: true)');
  assert.equal(getSpec('warp_blink_ribbon').grounded, false, 'warp_blink_ribbon must be aerial (grounded: false)');

  for (const spec of MOBILITY_VFX_SPECS) {
    assert.ok(spec.label.length > 0, `${spec.key}: spec.label must be non-empty`);
    assert.ok(spec.duration > 0.3 && spec.duration < 2.0, `${spec.key}: spec.duration must be positive`);
    assert.ok(spec.defaultRadius > 0.5 && spec.defaultRadius < 4.0, `${spec.key}: spec.defaultRadius must be positive`);
    for (const ch of [...spec.primaryHdr, ...spec.secondaryHdr]) {
      assert.ok(
        Number.isFinite(ch) && ch >= 0 && ch <= HDR_LIMIT,
        `${spec.key}: spec HDR channel ${ch} must stay in [0..${HDR_LIMIT}]`,
      );
    }
  }

  // 1C. srgbHexToLinear accuracy (0xffffff, 0x000000, 0x808080, 0xff8040)
  const assertRgbClose = (actual: readonly [number, number, number], expected: readonly [number, number, number], label: string): void => {
    for (let i = 0; i < 3; i++) {
      assert.ok(
        Math.abs(actual[i] - expected[i]) < 1e-6,
        `srgbHexToLinear(${label})[${i}]: expected ${expected[i].toFixed(6)}, got ${actual[i].toFixed(6)}`,
      );
    }
  };
  assertRgbClose(srgbHexToLinear(0xffffff), [1, 1, 1], '0xffffff');
  assertRgbClose(srgbHexToLinear(0x000000), [0, 0, 0], '0x000000');
  const mid = Math.pow(128 / 255, 2.2);
  assertRgbClose(srgbHexToLinear(0x808080), [mid, mid, mid], '0x808080');
  assertRgbClose(
    srgbHexToLinear(0xff8040),
    [1, Math.pow(128 / 255, 2.2), Math.pow(64 / 255, 2.2)],
    '0xff8040',
  );

  // 1D. Runtime sculpted geometry, NormalBlending, and HDR ceiling audit across all 4 kinds
  const scene = new THREE.Scene();
  const view = new MobilityVfxView(scene);

  // Verify every pre-allocated mesh across the entire pool uses zero BoxGeometry and finite positions
  const allPoolMeshes = collectMeshes(view.group);
  assert.ok(
    allPoolMeshes.length >= 4 * POOL_PER_KIND * 12,
    `expected rich pre-allocated sculpted mesh pool across 4x${POOL_PER_KIND} slots (>= ${4 * POOL_PER_KIND * 12}, got ${allPoolMeshes.length})`,
  );
  for (const mesh of allPoolMeshes) {
    assert.equal(
      mesh.geometry instanceof THREE.BoxGeometry,
      false,
      `mesh "${mesh.name || mesh.type}" must never use BoxGeometry`,
    );
    assert.notEqual(
      mesh.geometry.type,
      'BoxGeometry',
      `mesh "${mesh.name || mesh.type}" geometry.type must never be BoxGeometry`,
    );
    assert.notEqual(
      mesh.geometry.type,
      'BoxBufferGeometry',
      `mesh "${mesh.name || mesh.type}" geometry.type must never be BoxBufferGeometry`,
    );
    const pos = mesh.geometry.attributes.position as THREE.BufferAttribute | undefined;
    assert.ok(pos && pos.count >= 3, `mesh "${mesh.name || mesh.type}" must have valid position vertices`);
    for (let i = 0; i < pos.count; i++) {
      assert.ok(
        Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)),
        `mesh "${mesh.name || mesh.type}" vertex ${i} must be finite`,
      );
    }
  }

  // Trigger all 4 kinds and audit at exact peak explosive snap (u = 0.34), plus anticipation & dissipation,
  // with BOTH default palette and bright custom colorHex: 0xffffff
  const palettes: Array<{ label: string; colorHex: number | undefined }> = [
    { label: 'default palette', colorHex: undefined },
    { label: 'custom bright 0xffffff', colorHex: 0xffffff },
  ];

  for (const palette of palettes) {
    // Concurrent all-4 check at peak snap
    view.clear();
    for (let i = 0; i < MOBILITY_VFX_KINDS.length; i++) {
      const kind = MOBILITY_VFX_KINDS[i];
      const spec = getSpec(kind);
      const y = spec.grounded ? 0 : 1.4;
      const id = view.trigger(kind, i * 6.0, y, 0, 0.35 * i, spec.defaultRadius, palette.colorHex);
      assert.ok(id >= 0, `trigger(${kind}, ${palette.label}) must return valid slot id`);
    }
    assert.equal(view.activeCount(), 4, `all 4 mobility VFX must be active (${palette.label})`);
    assertMaterialsAndHdrAudit(view.group, `${palette.label} @ all-4 spawn u=0.00`);
    advanceToAge(view, 0, 0.27, 0.02); // u ~ 0.28..0.40 peak snap across all 4
    assertAllTransformsFinite(view.group, `${palette.label} @ all-4 peak snap`);
    assertMaterialsAndHdrAudit(view.group, `${palette.label} @ all-4 peak snap`);

    // Exact per-kind check at anticipation (u = 0.06), peak snap (u = 0.34), dissipation (u = 0.78)
    for (const kind of MOBILITY_VFX_KINDS) {
      const spec = getSpec(kind);
      const dur = spec.duration;
      const spawnY = spec.grounded ? 0 : 1.4;

      view.clear();
      view.trigger(kind, 0, spawnY, 0, 0.28 * Math.PI, spec.defaultRadius, palette.colorHex);
      const slotRoot = findSingleActiveSlot(view, kind);

      let age = 0;
      age = advanceToAge(view, age, dur * 0.06, 0.02);
      assertAllTransformsFinite(slotRoot, `${kind} (${palette.label}) @ anticipation u=0.06`);
      assertMaterialsAndHdrAudit(slotRoot, `${kind} (${palette.label}) @ anticipation u=0.06`);

      age = advanceToAge(view, age, dur * 0.34, 0.02);
      assertAllTransformsFinite(slotRoot, `${kind} (${palette.label}) @ peak snap u=0.34`);
      assertMaterialsAndHdrAudit(slotRoot, `${kind} (${palette.label}) @ peak snap u=0.34`);

      const visibleMeshes = collectVisibleMeshes(slotRoot);
      const triCount = countTriangles(visibleMeshes);
      assert.ok(
        visibleMeshes.length >= 12,
        `${kind} (${palette.label}) @ u=0.34: expected >= 12 visible sculpted meshes (got ${visibleMeshes.length})`,
      );
      assert.ok(
        triCount >= 300,
        `${kind} (${palette.label}) @ u=0.34: expected >= 300 sculpted triangles (got ${triCount})`,
      );

      const { box } = computeVisibleWorldBounds(slotRoot, 0, 0);
      assert.equal(box.isEmpty(), false, `${kind} (${palette.label}) @ u=0.34: bounding box must be non-empty`);
      const size = new THREE.Vector3();
      box.getSize(size);
      for (const v of [box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z]) {
        assert.ok(Number.isFinite(v), `${kind} (${palette.label}) @ u=0.34: bounding box coordinate must be finite`);
      }
      assert.ok(
        size.x > 0.05 && size.y > 0.05 && size.z > 0.05,
        `${kind} (${palette.label}) @ u=0.34: bounding box must have non-zero 3D extent (size=${size.x.toFixed(3)}x${size.y.toFixed(3)}x${size.z.toFixed(3)})`,
      );

      age = advanceToAge(view, age, dur * 0.78, 0.02);
      assertAllTransformsFinite(slotRoot, `${kind} (${palette.label}) @ dissipation u=0.78`);
      assertMaterialsAndHdrAudit(slotRoot, `${kind} (${palette.label}) @ dissipation u=0.78`);
    }
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Suite 2 — 3-Phase Combat/Mobility Curves, Grounding (minY >= 0.005), & Yaw Alignment
// ============================================================================

test('MobilityVfxView: 3-Phase Combat/Mobility Curves, Grounding (minY >= 0.005), Signature Motion, & Yaw Axis Alignment', () => {
  const scene = new THREE.Scene();
  const view = new MobilityVfxView(scene);

  // 22 normalized lifetime sample points spanning u = 0.00 .. 1.05, hitting exact phase checkpoints
  const uSamples = [
    0.00, 0.02, 0.06, 0.10, 0.14, 0.20, 0.26, 0.30, 0.34, 0.36, 0.42,
    0.48, 0.54, 0.60, 0.66, 0.72, 0.78, 0.84, 0.90, 0.96, 1.00, 1.05,
  ] as const;

  // 2A. Full-lifetime sweep across all 4 mobility archetypes triggered at (0, 0, 0)
  for (const kind of MOBILITY_VFX_KINDS) {
    const spec = getSpec(kind);
    const dur = spec.duration;
    view.clear();
    const id = view.trigger(kind, 0, 0, 0, 0, spec.defaultRadius);
    assert.ok(id >= 0, `${kind}: trigger must return valid slot id`);
    const slotRoot = findSingleActiveSlot(view, kind);

    const snapshots = new Map<number, PhaseSnapshot>();
    let age = 0;
    let activeFramesChecked = 0;

    for (const u of uSamples) {
      if (u > 0) {
        age = advanceToAge(view, age, dur * u, 0.02);
      }

      if (u <= 0.96) {
        assert.equal(view.activeCount(), 1, `${kind}: must stay active at u=${u}`);
        assert.equal(slotRoot.visible, true, `${kind}: root must remain visible at u=${u}`);
      }

      if (slotRoot.visible) {
        activeFramesChecked++;
        assertAllTransformsFinite(slotRoot, `${kind} @ u=${u}`);
        assertMaterialsAndHdrAudit(slotRoot, `${kind} @ u=${u}`);

        const snap = captureSlotSnapshot(slotRoot, 0, 0);
        assert.equal(snap.box.isEmpty(), false, `${kind} @ u=${u}: active effect must have visible geometry`);
        snapshots.set(u, snap);

        if (spec.grounded) {
          assert.ok(
            snap.box.min.y >= 0.005,
            `${kind} (grounded) @ u=${u}: minY=${snap.box.min.y.toFixed(4)} sunk below arena floor threshold 0.005`,
          );
        }
      }
    }

    assert.ok(
      activeFramesChecked >= 20,
      `${kind}: expected >= 20 active frames audited across lifetime (checked ${activeFramesChecked})`,
    );

    // Clean auto-expiry once age >= duration (u = 1.05)
    assert.equal(view.activeCount(), 0, `${kind}: must auto-expire once age >= duration (${dur}s)`);
    assert.equal(slotRoot.visible, false, `${kind}: slot root must be hidden upon expiry`);

    // Distinct 3-phase evolution: Anticipation (u = 0.06) -> Explosive Snap Peak (u = 0.34) -> Weighted Dissipation (u = 0.78)
    const antSnap = snapshots.get(0.06)!;
    const peakSnap = snapshots.get(0.34)!;
    const dissSnap = snapshots.get(0.78)!;
    assert.ok(antSnap && peakSnap && dissSnap, `${kind}: missing phase snapshots for u=0.06 / 0.34 / 0.78`);

    const antToPeakDelta = transformDelta(antSnap, peakSnap);
    assert.ok(
      antToPeakDelta > 0.20,
      `${kind}: must show clear transform articulation from anticipation (u=0.06) to peak snap (u=0.34) (delta=${antToPeakDelta.toFixed(3)})`,
    );
    const hasSnapSurge =
      peakSnap.diagonal > antSnap.diagonal + 0.05
      || peakSnap.summedScale > antSnap.summedScale + 0.10
      || peakSnap.maxRadiusXZ > antSnap.maxRadiusXZ + 0.05;
    assert.ok(
      hasSnapSurge,
      `${kind}: peak snap (u=0.34) must expand/surge beyond anticipation (u=0.06) `
      + `(diag ${antSnap.diagonal.toFixed(3)}->${peakSnap.diagonal.toFixed(3)}, `
      + `scaleSum ${antSnap.summedScale.toFixed(3)}->${peakSnap.summedScale.toFixed(3)}, `
      + `radiusXZ ${antSnap.maxRadiusXZ.toFixed(3)}->${peakSnap.maxRadiusXZ.toFixed(3)})`,
    );

    const peakToDissDelta = transformDelta(peakSnap, dissSnap);
    assert.ok(
      peakToDissDelta > 0.15,
      `${kind}: must continue evolving dynamically from peak snap (u=0.34) to weighted dissipation (u=0.78) (delta=${peakToDissDelta.toFixed(3)})`,
    );

    const hasDimming =
      dissSnap.avgOpacity < peakSnap.avgOpacity - 0.04
      || dissSnap.hdrPeak < peakSnap.hdrPeak - 0.08
      || dissSnap.avgHdr < peakSnap.avgHdr - 0.06;
    assert.ok(
      hasDimming,
      `${kind}: weighted dissipation (u=0.78) must measurably dim opacity/HDR below peak snap (u=0.34) `
      + `(opacity ${peakSnap.avgOpacity.toFixed(3)}->${dissSnap.avgOpacity.toFixed(3)}, `
      + `hdrPeak ${peakSnap.hdrPeak.toFixed(3)}->${dissSnap.hdrPeak.toFixed(3)}, `
      + `avgHdr ${peakSnap.avgHdr.toFixed(3)}->${dissSnap.avgHdr.toFixed(3)})`,
    );

    // Signature motion checks for grounded locomotion archetypes
    const early02 = snapshots.get(0.02)!;
    const snap36 = snapshots.get(0.36)!;
    assert.ok(early02 && snap36, `${kind}: missing u=0.02 / u=0.36 snapshots`);

    if (kind === 'wing_launch_burst') {
      assert.ok(
        snap36.box.max.y > early02.box.max.y + 0.25,
        `wing_launch_burst: must rise significantly upward during snap `
        + `(maxY at u=0.02: ${early02.box.max.y.toFixed(3)} -> u=0.36: ${snap36.box.max.y.toFixed(3)})`,
      );
    }

    if (kind === 'dive_slam_crater') {
      assert.ok(
        snap36.maxRadiusXZ > early02.maxRadiusXZ + 0.25,
        `dive_slam_crater: must expand radially outward during snap `
        + `(radiusXZ at u=0.02: ${early02.maxRadiusXZ.toFixed(3)} -> u=0.36: ${snap36.maxRadiusXZ.toFixed(3)})`,
      );
    }
  }

  // 2B. Yaw axis alignment on directional aerial archetypes (`air_dash_ring` and `warp_blink_ribbon`)
  // Use fresh isolated instances so elapsed `t` is identical between yaw = 0 and yaw = Math.PI / 2.
  for (const kind of ['air_dash_ring', 'warp_blink_ribbon'] as const) {
    const spec = getSpec(kind);
    const dur = spec.duration;

    const scene0 = new THREE.Scene();
    const view0 = new MobilityVfxView(scene0);
    view0.trigger(kind, 0, 1.4, 0, 0, spec.defaultRadius);
    advanceToAge(view0, 0, dur * 0.34, 0.02);
    const root0 = findSingleActiveSlot(view0, kind);
    const { box: box0 } = computeVisibleWorldBounds(root0, 0, 0);
    const size0 = new THREE.Vector3();
    box0.getSize(size0);

    const scene90 = new THREE.Scene();
    const view90 = new MobilityVfxView(scene90);
    view90.trigger(kind, 0, 1.4, 0, Math.PI / 2, spec.defaultRadius);
    advanceToAge(view90, 0, dur * 0.34, 0.02);
    const root90 = findSingleActiveSlot(view90, kind);
    const { box: box90 } = computeVisibleWorldBounds(root90, 0, 0);
    const size90 = new THREE.Vector3();
    box90.getSize(size90);

    assert.ok(
      Math.abs(root90.rotation.y - Math.PI / 2) < 1e-6,
      `${kind}: slotRoot.rotation.y must match yaw=Math.PI/2 (got ${root90.rotation.y})`,
    );
    assert.ok(
      Math.abs(size0.z - size0.x) > 0.15,
      `${kind}: must exhibit distinct primary vs lateral axis extent at yaw=0 (sizeX=${size0.x.toFixed(3)}, sizeZ=${size0.z.toFixed(3)})`,
    );
    assert.ok(
      Math.abs(size90.x - size0.z) < 0.03 && Math.abs(size90.z - size0.x) < 0.03,
      `${kind}: yaw=0 vs yaw=Math.PI/2 must cleanly swap X/Z primary axis extent `
      + `(yaw0: [${size0.x.toFixed(3)}, ${size0.z.toFixed(3)}], yaw90: [${size90.x.toFixed(3)}, ${size90.z.toFixed(3)}])`,
    );
    assert.ok(
      Math.sign(size0.z - size0.x) === Math.sign(size90.x - size90.z),
      `${kind}: primary axis orientation must invert cleanly between X and Z at yaw=Math.PI/2`,
    );

    view0.dispose();
    view90.dispose();
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Suite 3 — Zero-Allocation 16-Slot Pooling, Oldest-Slot Recycling, clear(), & Idempotent dispose()
// ============================================================================

test('MobilityVfxView: Zero-Allocation 16-Slot Pooling, Oldest-Slot Recycling, clear(), & Idempotent dispose()', () => {
  const scene = new THREE.Scene();
  const view = new MobilityVfxView(scene);

  assert.equal(scene.children.includes(view.group), true, 'constructor must add view.group to scene');
  assert.equal(view.activeCount(), 0, 'starts with activeCount() === 0');
  assert.equal(view.group.children.length, MOBILITY_VFX_KINDS.length * POOL_PER_KIND, 'must pre-allocate 16 pooled roots');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `pooled slot "${child.name}" must start hidden`);
  }

  // Record exact baseline Object3D / mesh / geometry / material counts & identities
  const baseline = snapshotPoolResources(view.group);
  assert.ok(baseline.meshCount >= 4 * POOL_PER_KIND * 12, `expected pre-allocated sculpted pool (got ${baseline.meshCount} meshes)`);
  assert.ok(baseline.geos.size > 0, 'pool must pre-allocate BufferGeometries');
  assert.ok(baseline.mats.size > 0, 'pool must pre-allocate Materials');

  const assertZeroAllocations = (stage: string): void => {
    const now = snapshotPoolResources(view.group);
    assert.equal(now.objectCount, baseline.objectCount, `${stage}: Object3D count must remain identical (zero allocs)`);
    assert.equal(now.meshCount, baseline.meshCount, `${stage}: mesh count must remain identical (zero allocs)`);
    assert.equal(now.geos.size, baseline.geos.size, `${stage}: unique geometry count must remain identical`);
    assert.equal(now.mats.size, baseline.mats.size, `${stage}: unique material count must remain identical`);
    for (const g of now.geos) {
      assert.equal(baseline.geos.has(g), true, `${stage}: unexpected newly allocated BufferGeometry detected`);
    }
    for (const m of now.mats) {
      assert.equal(baseline.mats.has(m), true, `${stage}: unexpected newly allocated Material detected`);
    }
  };

  // 3A. Trigger 6 effects of the SAME kind -> cap activeCount() at 4 and recycle oldest slots (ids[4]===ids[0], ids[5]===ids[1])
  const sameKindIds: number[] = [];
  for (let i = 0; i < 6; i++) {
    const id = view.trigger('air_dash_ring', i * 3.0, 1.4, 0, i * 0.4, 1.35, i === 5 ? 0xffffff : undefined);
    assert.ok(id >= 0, `same-kind trigger #${i} must return valid slot id`);
    sameKindIds.push(id);
  }
  assert.equal(view.activeCount(), POOL_PER_KIND, 'triggering 6 effects of the same kind must cap activeCount() at 4');
  assert.equal(sameKindIds[4], sameKindIds[0], '5th trigger of same kind must recycle oldest slot (ids[4] === ids[0])');
  assert.equal(sameKindIds[5], sameKindIds[1], '6th trigger of same kind must recycle second-oldest slot (ids[5] === ids[1])');
  assertZeroAllocations('after 6 same-kind triggers + recycling');

  // 3B. clear() resets activeCount() to 0 and hides all roots
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `clear() must hide slot root "${child.name}"`);
  }
  assertZeroAllocations('after clear()');

  // 3C. Trigger 4 of EVERY kind -> reach activeCount() === 16, then trigger 2 more per kind to verify recycling across all kinds
  const idsByKind = new Map<MobilityVfxKind, number[]>();
  for (const k of MOBILITY_VFX_KINDS) idsByKind.set(k, []);
  const customColors: Array<number | undefined> = [undefined, 0xffffff, 0x44d8ff, 0xffb844, 0xc266ff, 0xff5a36];

  for (let round = 0; round < POOL_PER_KIND; round++) {
    for (let kIdx = 0; kIdx < MOBILITY_VFX_KINDS.length; kIdx++) {
      const kind = MOBILITY_VFX_KINDS[kIdx];
      const spec = getSpec(kind);
      const y = spec.grounded ? 0 : 1.4;
      const id = view.trigger(kind, round * 4.0, y, kIdx * 4.0, round * 0.35, spec.defaultRadius, customColors[(round + kIdx) % customColors.length]);
      assert.ok(id >= 0, `round ${round} trigger(${kind}) must succeed`);
      idsByKind.get(kind)!.push(id);
    }
  }
  assert.equal(view.activeCount(), 16, 'triggering 4 of every kind must reach activeCount() === 16');

  for (let round = POOL_PER_KIND; round < 6; round++) {
    for (let kIdx = 0; kIdx < MOBILITY_VFX_KINDS.length; kIdx++) {
      const kind = MOBILITY_VFX_KINDS[kIdx];
      const spec = getSpec(kind);
      const y = spec.grounded ? 0 : 1.4;
      const id = view.trigger(kind, round * 4.0, y, kIdx * 4.0, round * 0.35, spec.defaultRadius, customColors[(round + kIdx) % customColors.length]);
      assert.ok(id >= 0, `recycle round ${round} trigger(${kind}) must succeed`);
      idsByKind.get(kind)!.push(id);
    }
  }
  assert.equal(view.activeCount(), 16, 'recycling past 16 active effects must keep activeCount() capped at 16');
  for (const kind of MOBILITY_VFX_KINDS) {
    const ids = idsByKind.get(kind)!;
    assert.equal(ids[4], ids[0], `${kind}: 5th trigger must recycle oldest slot (ids[4] === ids[0])`);
    assert.equal(ids[5], ids[1], `${kind}: 6th trigger must recycle second-oldest slot (ids[5] === ids[1])`);
  }

  for (let step = 0; step < 8; step++) {
    view.update(0.03);
    assertAllTransformsFinite(view.group, `16-slot pooling update step ${step}`);
    assertMaterialsAndHdrAudit(view.group, `16-slot pooling update step ${step}`);
  }
  assertZeroAllocations('after 16-slot saturation + recycling + 8 update(0.03) steps');

  // Verify clear() again from full 16-slot saturation
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() from 16 active slots must immediately set activeCount() === 0');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `clear() must hide "${child.name}"`);
  }

  // Re-trigger one of each kind after clear() to confirm clean reuse
  for (let i = 0; i < MOBILITY_VFX_KINDS.length; i++) {
    const kind = MOBILITY_VFX_KINDS[i];
    const spec = getSpec(kind);
    const yaw = 0.4 + i * 0.3;
    const id = view.trigger(kind, i * 4.0, spec.grounded ? 0 : 1.4, -2.0, yaw, spec.defaultRadius, 0xffffff);
    assert.ok(id >= 0, `post-clear trigger(${kind}) must succeed`);
    const slotRoot = getSlotRoot(view, kind, 0);
    assert.ok(Math.abs(slotRoot.rotation.y - yaw) < 1e-6, `${kind}: yaw must apply cleanly after clear()`);
  }
  assert.equal(view.activeCount(), 4, '4 mobility VFX active after post-clear re-trigger');
  view.update(0.03);
  assertMaterialsAndHdrAudit(view.group, 'post-clear re-trigger');
  assertZeroAllocations('after post-clear re-trigger');

  // 3D. Instrument GPU dispose() to verify complete cleanup & strict idempotency on double dispose()
  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();
  let totalDisposeCalls = 0;

  for (const g of baseline.geos) {
    const orig = g.dispose.bind(g);
    g.dispose = () => {
      disposedGeos.add(g);
      totalDisposeCalls++;
      orig();
    };
  }
  for (const m of baseline.mats) {
    const orig = m.dispose.bind(m);
    m.dispose = () => {
      disposedMats.add(m);
      totalDisposeCalls++;
      orig();
    };
  }

  view.dispose();
  const callsAfterFirstDispose = totalDisposeCalls;
  view.dispose();

  assert.equal(scene.children.includes(view.group), false, 'dispose() must remove view.group from scene');
  assert.equal(scene.children.length, 0, 'scene.children must be empty after dispose()');
  assert.equal(view.activeCount(), 0, 'activeCount() must be 0 after dispose()');
  assert.equal(disposedGeos.size, baseline.geos.size, 'first dispose() must dispose every pooled geometry');
  assert.equal(disposedMats.size, baseline.mats.size, 'first dispose() must dispose every pooled material');
  assert.equal(totalDisposeCalls, callsAfterFirstDispose, 'double dispose() must be strictly idempotent');

  // Post-dispose trigger() & update() are safe no-ops
  assert.equal(view.trigger('air_dash_ring', 0, 1.4, 0), -1, 'post-dispose trigger() must return -1');
  assert.equal(view.trigger('dive_slam_crater', 0, 0, 0, 0, 2.0, 0xffffff), -1, 'post-dispose trigger() must return -1');
  assert.doesNotThrow(() => view.update(0.03), 'post-dispose update() must be a safe no-op');
  assert.equal(view.activeCount(), 0, 'activeCount() stays 0 after post-dispose update()');
  assert.equal(scene.children.length, 0, 'scene.children stays empty after post-dispose update()');
});

// ============================================================================
// Suite 4 — Warp-Blink Ribbon Tapered Portal Corridor, Zero Clipping, & Sweep
// ============================================================================

test('MobilityVfxView: warp_blink_ribbon transit rings taper cleanly around spear without clipping and sweep boldly into dissipation', () => {
  const scene = new THREE.Scene();
  const view = new MobilityVfxView(scene);
  const spec = getSpec('warp_blink_ribbon');
  const rad = spec.defaultRadius;
  const dur = spec.duration;
  const spawnY = 1.75;

  view.trigger('warp_blink_ribbon', 0, spawnY, 0, 0, rad);
  const slotRoot = findSingleActiveSlot(view, 'warp_blink_ribbon');

  const spearRoot = slotRoot.getObjectByName('dw_warp_spear_root');
  assert.ok(spearRoot instanceof THREE.Group, 'warp_blink_ribbon must expose dw_warp_spear_root');

  const rings: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const ring = slotRoot.getObjectByName(`dw_warp_ring_${i}`);
    assert.ok(ring instanceof THREE.Group, `warp_blink_ribbon must expose dw_warp_ring_${i}`);
    rings.push(ring);
  }

  const measureRadialXYInSlot = (
    node: THREE.Object3D,
    slotInverseWorld: THREE.Matrix4,
  ): { minR: number; maxR: number } => {
    let minR = Infinity;
    let maxR = 0;
    const localMat = new THREE.Matrix4();
    const v = new THREE.Vector3();
    node.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const pos = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
      if (!pos) return;
      localMat.multiplyMatrices(slotInverseWorld, obj.matrixWorld);
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(localMat);
        const rXY = Math.hypot(v.x, v.y);
        if (rXY < minR) minR = rXY;
        if (rXY > maxR) maxR = rXY;
      }
    });
    return { minR, maxR };
  };

  // Peak explosive snap (u = 0.34)
  let age = advanceToAge(view, 0, dur * 0.34, 0.01);
  slotRoot.updateMatrixWorld(true);
  const invSlotSnap = slotRoot.matrixWorld.clone().invert();

  const snapRingScales = rings.map((r) => r.scale.x);
  const minRingScale = Math.min(...snapRingScales);
  const maxRingScale = Math.max(...snapRingScales);
  const taperSpread = maxRingScale - minRingScale;

  assert.ok(
    taperSpread >= 0.15 * rad,
    `warp_blink_ribbon @ u=0.34: transit rings must exhibit tapered stagger spread >= ${(0.15 * rad).toFixed(3)} `
    + `(got ${taperSpread.toFixed(3)} across [${snapRingScales.map((s) => s.toFixed(3)).join(', ')}])`,
  );
  for (let i = 1; i < snapRingScales.length; i++) {
    assert.ok(
      snapRingScales[i] > snapRingScales[i - 1],
      `warp_blink_ribbon @ u=0.34: ring ${i} (${snapRingScales[i].toFixed(3)}) must be wider than rear ring ${i - 1} (${snapRingScales[i - 1].toFixed(3)})`,
    );
  }

  const { maxR: spearMaxR } = measureRadialXYInSlot(spearRoot, invSlotSnap);
  assert.ok(spearMaxR > 0.05, `warp_blink_ribbon @ u=0.34: spearMaxR must be positive (got ${spearMaxR.toFixed(4)})`);

  for (let i = 0; i < rings.length; i++) {
    const { minR: innerAperture } = measureRadialXYInSlot(rings[i], invSlotSnap);
    assert.ok(
      innerAperture > spearMaxR,
      `warp_blink_ribbon @ u=0.34: ring ${i} innerAperture (${innerAperture.toFixed(4)}) must strictly clear spearMaxR (${spearMaxR.toFixed(4)}) with zero interpenetration`,
    );
  }

  const snapSpearZ = spearRoot.position.z;
  const snapSpearXY = spearRoot.scale.x;

  // Weighted dissipation (u = 0.68)
  age = advanceToAge(view, age, dur * 0.68, 0.01);
  assert.ok(age >= dur * 0.68 - 1e-6);
  slotRoot.updateMatrixWorld(true);

  const dissSpearZ = spearRoot.position.z;
  const dissSpearXY = spearRoot.scale.x;
  const dissRingScales = rings.map((r) => r.scale.x);

  const forwardSweep = dissSpearZ - snapSpearZ;
  assert.ok(
    forwardSweep >= 0.45 * rad,
    `warp_blink_ribbon: spear must sweep strongly forward from snap u=0.34 (${snapSpearZ.toFixed(3)}) to dissipation u=0.68 (${dissSpearZ.toFixed(3)}), delta=${forwardSweep.toFixed(3)}`,
  );
  assert.ok(
    dissSpearXY < snapSpearXY - 0.10 * rad,
    `warp_blink_ribbon: spear XY scale must taper into dissipation (${snapSpearXY.toFixed(3)} -> ${dissSpearXY.toFixed(3)})`,
  );
  for (let i = 0; i < rings.length; i++) {
    assert.ok(
      dissRingScales[i] < snapRingScales[i] - 0.20 * rad,
      `warp_blink_ribbon: ring ${i} must visibly pinch shut from snap u=0.34 (${snapRingScales[i].toFixed(3)}) to dissipation u=0.68 (${dissRingScales[i].toFixed(3)})`,
    );
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});
