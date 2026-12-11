// Milestone B13: Unit tests for Pooled Sculpted 3D Boss Phase-Awakening, Shatter-Dissolve & Triumph Ascension VFX (`BossAscensionVfxView`).
// 1. Static & Runtime AAA Craft Audit (zero BoxGeometry, zero AdditiveBlending, sRGB->linear decoding,
//    sculpted detail >= 350 tris / >= 6 meshes per burst, >= 6 phase_awaken pillars, >= 20 boss_shatter shards,
//    >= 3 trial_triumph rings, strict HDR <= 1.80 across all phases & extreme overrides)
// 2. 3-Phase Lifecycle Choreography (Compression -> Snap Expansion -> Skyward Dissipation -> Expiry)
// 3. Grounded Floor Contact (minY >= -0.05 across all 20 frames & minY <= 0.35 on grounded frames for all 4 kinds)
// 4. Zero-Allocation Pooling, Oldest-Slot Recycling, Custom Opts, clear(), & Idempotent dispose()
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  ASCENSION_MAX_HDR,
  ASCENSION_VFX_KINDS,
  BossAscensionVfxView,
  type AscensionTriggerOpts,
  type AscensionVfxKind,
} from '../../src/render/bossAscensionVfx';

const EXPECTED_KINDS: readonly AscensionVfxKind[] = [
  'phase_awaken',
  'boss_shatter',
  'trial_triumph',
  'mastery_burst',
];

const HDR_LIMIT = 1.8001;

function collectMeshes(root: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) out.push(obj);
  });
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

function getSlotRoot(view: BossAscensionVfxView, kind: AscensionVfxKind, slotIndex = 0): THREE.Group {
  const root = view.group.getObjectByName(`ascension_${kind}_${slotIndex}`);
  assert.ok(root instanceof THREE.Group, `missing pooled root group ascension_${kind}_${slotIndex}`);
  return root;
}

/** Advances `view.update` in safe sub-steps (<= 0.25) so `dt` clamping never distorts exact timing. */
function advanceView(
  view: BossAscensionVfxView,
  startTime: number,
  deltaTotal: number,
  stepDt = 0.02,
): number {
  let t = startTime;
  let remaining = deltaTotal;
  while (remaining > 1e-9) {
    const step = Math.min(stepDt, remaining);
    t += step;
    view.update(step, t);
    remaining -= step;
  }
  return t;
}

function assertAllTransformsFinite(root: THREE.Object3D, label: string): void {
  root.traverse((obj) => {
    for (const v of [
      obj.position.x, obj.position.y, obj.position.z,
      obj.rotation.x, obj.rotation.y, obj.rotation.z,
      obj.scale.x, obj.scale.y, obj.scale.z,
    ]) {
      assert.ok(Number.isFinite(v), `${label}: ${obj.name || obj.type} has non-finite transform (${v})`);
    }
  });
}

function assertMaterialsAudit(root: THREE.Object3D, context: string): void {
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

      if ('color' in mat && mat.color instanceof THREE.Color) {
        const c = mat.color;
        for (const [ch, val] of [['r', c.r], ['g', c.g], ['b', c.b]] as const) {
          assert.ok(
            Number.isFinite(val) && val >= 0,
            `${context}: "${obj.name || obj.type}" color.${ch} must be finite >= 0 (got ${val})`,
          );
          assert.ok(
            val <= HDR_LIMIT,
            `${context}: "${obj.name || obj.type}" color.${ch}=${val.toFixed(4)} exceeds HDR limit ${HDR_LIMIT}`,
          );
        }
      }

      if (mat instanceof THREE.ShaderMaterial && mat.uniforms) {
        for (const [uName, uniform] of Object.entries(mat.uniforms)) {
          const v = uniform?.value;
          if (v instanceof THREE.Color) {
            for (const [ch, val] of [['r', v.r], ['g', v.g], ['b', v.b]] as const) {
              assert.ok(
                Number.isFinite(val) && val >= 0 && val <= HDR_LIMIT,
                `${context}: "${obj.name || obj.type}" shader uniform ${uName}.${ch}=${val} out of [0..${HDR_LIMIT}]`,
              );
            }
          }
        }
      }
    }
  });
}

const _tmpVec = new THREE.Vector3();
const _tmpScale = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpPos = new THREE.Vector3();
const _tmpInstMat = new THREE.Matrix4();
const _tmpWorldMat = new THREE.Matrix4();

/**
 * Computes exact vertex-accurate world-space Box3 of all currently visible meshes inside `root`,
 * skipping invisible branches, zero-scaled meshes, and fully transparent meshes.
 */
function computeVisibleWorldBox3(root: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();

  const walk = (obj: THREE.Object3D): void => {
    if (!obj.visible) return;
    if (obj instanceof THREE.Mesh) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const anyVisibleMat = mats.some((m) => m && m.visible !== false && (!m.transparent || m.opacity > 0.002));
      if (anyVisibleMat) {
        obj.matrixWorld.decompose(_tmpPos, _tmpQuat, _tmpScale);
        const maxAxisScale = Math.max(Math.abs(_tmpScale.x), Math.abs(_tmpScale.y), Math.abs(_tmpScale.z));
        const posAttr = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
        if (maxAxisScale > 1e-4 && posAttr && posAttr.count > 0) {
          if (obj instanceof THREE.InstancedMesh) {
            for (let inst = 0; inst < obj.count; inst++) {
              obj.getMatrixAt(inst, _tmpInstMat);
              _tmpWorldMat.multiplyMatrices(obj.matrixWorld, _tmpInstMat);
              for (let i = 0; i < posAttr.count; i++) {
                _tmpVec.fromBufferAttribute(posAttr, i).applyMatrix4(_tmpWorldMat);
                box.expandByPoint(_tmpVec);
              }
            }
          } else {
            for (let i = 0; i < posAttr.count; i++) {
              _tmpVec.fromBufferAttribute(posAttr, i).applyMatrix4(obj.matrixWorld);
              box.expandByPoint(_tmpVec);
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
  return box;
}

interface PhaseSnapshot {
  box: THREE.Box3;
  size: THREE.Vector3;
  diagonal: number;
  minY: number;
  maxY: number;
  centerY: number;
  summedScale: number;
  avgOpacity: number;
  hdrPeak: number;
  transforms: number[];
}

function captureSlotSnapshot(slotRoot: THREE.Group): PhaseSnapshot {
  const box = computeVisibleWorldBox3(slotRoot);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  if (!box.isEmpty()) {
    box.getSize(size);
    box.getCenter(center);
  }

  const transforms: number[] = [];
  let summedScale = 0;
  let opacitySum = 0;
  let opacityCount = 0;
  let hdrPeak = 0;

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
          hdrPeak = Math.max(hdrPeak, m.color.r, m.color.g, m.color.b);
        }
      }
    }
  });

  return {
    box,
    size,
    diagonal: size.length(),
    minY: box.isEmpty() ? 0 : box.min.y,
    maxY: box.isEmpty() ? 0 : box.max.y,
    centerY: box.isEmpty() ? 0 : center.y,
    summedScale,
    avgOpacity: opacityCount > 0 ? opacitySum / opacityCount : 0,
    hdrPeak,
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

/**
 * Counts repeated sculpted structural elements (pillars, soul-shards, concentric rings)
 * cleanly across InstancedMesh batches, named containers, top-level named units,
 * shared-geometry clusters, or radial mesh groups.
 */
function countSculptedFeatureUnits(
  slotRoot: THREE.Group,
  namePattern: RegExp,
  minExpected: number,
): number {
  // 1. Check InstancedMesh matching feature name (or large batch)
  let instancedNamed = 0;
  let maxInstanced = 0;
  slotRoot.traverse((obj) => {
    if (obj instanceof THREE.InstancedMesh) {
      maxInstanced = Math.max(maxInstanced, obj.count);
      if (namePattern.test(obj.name)) instancedNamed += obj.count;
    }
  });
  if (instancedNamed >= minExpected) return instancedNamed;
  if (minExpected >= 12 && maxInstanced >= minExpected) return maxInstanced;

  // 2. Check container group whose name matches and whose children represent individual units
  let containerCount = 0;
  slotRoot.traverse((obj) => {
    if (namePattern.test(obj.name) && obj.children.length >= minExpected) {
      const meshBearing = obj.children.filter((c) => c instanceof THREE.Mesh || collectMeshes(c).length > 0).length;
      containerCount = Math.max(containerCount, meshBearing);
    }
  });
  if (containerCount >= minExpected) return containerCount;

  // 3. Check top-level individually named units matching the feature regex
  const namedUnits: THREE.Object3D[] = [];
  slotRoot.traverse((obj) => {
    if (obj === slotRoot) return;
    if (namePattern.test(obj.name)) {
      let ancestorMatched = false;
      let p = obj.parent;
      while (p && p !== slotRoot) {
        if (namePattern.test(p.name)) {
          ancestorMatched = true;
          break;
        }
        p = p.parent;
      }
      if (!ancestorMatched && (obj instanceof THREE.Mesh || collectMeshes(obj).length > 0)) {
        namedUnits.push(obj);
      }
    }
  });
  if (namedUnits.length >= minExpected) return namedUnits.length;

  // 4. Check largest cluster of meshes sharing the same BufferGeometry (typical for pooled pillars/shards/rings)
  const geoCounts = new Map<THREE.BufferGeometry, number>();
  for (const mesh of collectMeshes(slotRoot)) {
    const mult = mesh instanceof THREE.InstancedMesh ? mesh.count : 1;
    geoCounts.set(mesh.geometry, (geoCounts.get(mesh.geometry) ?? 0) + mult);
  }
  let maxSharedGeo = 0;
  for (const count of geoCounts.values()) {
    if (count > maxSharedGeo) maxSharedGeo = count;
  }
  if (maxSharedGeo >= minExpected) return maxSharedGeo;

  // 5. Fallback: largest group of mesh-bearing sibling nodes (e.g. concentric ring groups or radial pillar array)
  let maxMeshGroup = 0;
  slotRoot.traverse((obj) => {
    if (obj.children.length >= minExpected) {
      const meshBearing = obj.children.filter((c) => c instanceof THREE.Mesh || collectMeshes(c).length > 0).length;
      maxMeshGroup = Math.max(maxMeshGroup, meshBearing);
    }
  });
  return Math.max(namedUnits.length, maxSharedGeo, maxMeshGroup);
}

function countConcentricRings(slotRoot: THREE.Group): number {
  const byName = countSculptedFeatureUnits(slotRoot, /ring|laurel|halo|sigil|wreath|crown/i, 3);
  if (byName >= 3) return byName;

  // Geometric fallback: count distinct roughly circular horizontal ring meshes/groups
  slotRoot.updateMatrixWorld(true);
  let circularRingCount = 0;
  const localBox = new THREE.Box3();
  const localSize = new THREE.Vector3();
  for (const mesh of collectMeshes(slotRoot)) {
    mesh.geometry.computeBoundingBox();
    if (!mesh.geometry.boundingBox) continue;
    localBox.copy(mesh.geometry.boundingBox);
    localBox.getSize(localSize);
    const maxXZ = Math.max(localSize.x, localSize.z);
    const minXZ = Math.min(localSize.x, localSize.z);
    if (maxXZ >= 0.45 && minXZ / maxXZ >= 0.72 && localSize.y <= maxXZ * 0.45) {
      circularRingCount++;
    }
  }
  return Math.max(byName, circularRingCount);
}

function snapshotPoolResources(root: THREE.Object3D): {
  meshCount: number;
  geos: Set<THREE.BufferGeometry>;
  mats: Set<THREE.Material>;
} {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  let meshCount = 0;
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      meshCount++;
      geos.add(obj.geometry);
      const ms = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of ms) {
        if (m) mats.add(m);
      }
    }
  });
  return { meshCount, geos, mats };
}

// ============================================================================
// Test 1 — Static & Runtime AAA Craft Audit (All 4 Climax VFX Kinds)
// ============================================================================

test('BossAscensionVfxView: Static & Runtime AAA Craft Audit (all 4 kinds, zero BoxGeometry/AdditiveBlending, HDR <= 1.80)', () => {
  // Static source audit on src/render/bossAscensionVfx.ts
  const srcPath = path.resolve(process.cwd(), 'src/render/bossAscensionVfx.ts');
  const srcText = fs.readFileSync(srcPath, 'utf8');
  const codeOnly = srcText
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

  assert.equal(/\bBoxGeometry\b/.test(codeOnly), false, 'bossAscensionVfx.ts must contain ZERO literal BoxGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(codeOnly), false, 'bossAscensionVfx.ts must contain ZERO literal AdditiveBlending');
  assert.match(
    codeOnly,
    /Math\.pow\(.+?,\s*2\.2\)/,
    'bossAscensionVfx.ts must perform Math.pow(..., 2.2) sRGB-to-linear decoding',
  );

  // Exact exported constants
  assert.deepEqual(
    [...ASCENSION_VFX_KINDS],
    [...EXPECTED_KINDS],
    'ASCENSION_VFX_KINDS must contain exact 4 climax VFX kinds',
  );
  assert.equal(ASCENSION_MAX_HDR, 1.8, 'ASCENSION_MAX_HDR must equal 1.8');

  // Instantiate and trigger all 4 kinds
  const scene = new THREE.Scene();
  const view = new BossAscensionVfxView(scene);

  for (let i = 0; i < ASCENSION_VFX_KINDS.length; i++) {
    const kind = ASCENSION_VFX_KINDS[i];
    const id = view.trigger(kind, i * 10, 0, 0, { duration: 2.0, scale: 1.0 });
    assert.ok(id >= 0, `trigger(${kind}) must return valid slot id`);
  }
  assert.equal(view.activeCount(), 4, 'all 4 climax VFX kinds must be active');

  // Traverse EVERY mesh across the entire pooled view.group
  const allMeshes = collectMeshes(view.group);
  assert.ok(allMeshes.length >= 24, `expected rich pooled mesh hierarchy (got ${allMeshes.length})`);
  for (const mesh of allMeshes) {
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
    const pos = mesh.geometry.attributes.position as THREE.BufferAttribute | undefined;
    assert.ok(pos && pos.count >= 3, `mesh "${mesh.name || mesh.type}" must have valid position vertices`);
    for (let i = 0; i < pos.count; i++) {
      assert.ok(
        Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)),
        `mesh "${mesh.name || mesh.type}" vertex ${i} must be finite`,
      );
    }
  }

  // Per-kind sculpted geometry detail + signature architectural feature counts
  for (const kind of ASCENSION_VFX_KINDS) {
    const slotRoot = getSlotRoot(view, kind, 0);
    const meshes = collectMeshes(slotRoot);
    const tris = countTriangles(meshes);
    assert.ok(
      meshes.length >= 6,
      `${kind}: expected >= 6 sculpted meshes per active burst (got ${meshes.length})`,
    );
    assert.ok(
      tris >= 350,
      `${kind}: expected >= 350 sculpted triangles per active burst (got ${tris})`,
    );

    if (kind === 'phase_awaken') {
      const pillars = countSculptedFeatureUnits(slotRoot, /pillar|obelisk|monolith|column|rune/i, 6);
      assert.ok(
        pillars >= 6,
        `phase_awaken: expected >= 6 beveled rune pillars (got ${pillars})`,
      );
    } else if (kind === 'boss_shatter') {
      const shards = countSculptedFeatureUnits(slotRoot, /shard|soul|fragment|ember|splinter/i, 20);
      assert.ok(
        shards >= 20,
        `boss_shatter: expected >= 20 fractured soul-shards (got ${shards})`,
      );
    } else if (kind === 'trial_triumph') {
      const rings = countConcentricRings(slotRoot);
      assert.ok(
        rings >= 3,
        `trial_triumph: expected >= 3 concentric laurel/starlight rings (got ${rings})`,
      );
    }
  }

  // Audit material blending & HDR <= 1.8001 across Compression (u=0.12), Peak Snap (u=0.38), Skyward Dissipation (u=0.78)
  let t = 0;
  t = advanceView(view, t, 0.24); // age = 0.24, u = 0.12
  assertMaterialsAudit(view.group, 'default palette @ compression u=0.12');

  t = advanceView(view, t, 0.52); // age = 0.76, u = 0.38
  assertMaterialsAudit(view.group, 'default palette @ peak snap u=0.38');

  t = advanceView(view, t, 0.80); // age = 1.56, u = 0.78
  assertMaterialsAudit(view.group, 'default palette @ skyward dissipation u=0.78');

  // Extreme custom color overrides: colorHex: 0xffffff, accentHex: 0xffffff across all 3 phases
  view.clear();
  const extremeOpts: AscensionTriggerOpts = {
    duration: 2.0,
    scale: 1.0,
    colorHex: 0xffffff,
    accentHex: 0xffffff,
  };
  for (let i = 0; i < ASCENSION_VFX_KINDS.length; i++) {
    view.trigger(ASCENSION_VFX_KINDS[i], i * 10, 0, 0, extremeOpts);
  }
  assertMaterialsAudit(view.group, 'extreme white override @ trigger u=0.00');

  t = advanceView(view, t, 0.24); // u = 0.12
  assertMaterialsAudit(view.group, 'extreme white override @ compression u=0.12');

  t = advanceView(view, t, 0.52); // u = 0.38
  assertMaterialsAudit(view.group, 'extreme white override @ peak snap u=0.38');

  t = advanceView(view, t, 0.80); // u = 0.78
  assertMaterialsAudit(view.group, 'extreme white override @ skyward dissipation u=0.78');

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Test 2 — 3-Phase Lifecycle Choreography (Compression -> Snap -> Dissipation -> Expiry)
// ============================================================================

test('BossAscensionVfxView: 3-Phase Lifecycle Choreography across all 4 climax VFX kinds', () => {
  const scene = new THREE.Scene();
  const view = new BossAscensionVfxView(scene);
  let t = 0;

  for (const kind of ASCENSION_VFX_KINDS) {
    view.clear();
    const id = view.trigger(kind, 0, 0, 0, { duration: 2.0, scale: 1.0 });
    assert.ok(id >= 0, `${kind}: trigger returned valid slot id`);
    const slotRoot = getSlotRoot(view, kind, 0);

    // Phase 1: Anticipation Compression (t = 0.24, u = 0.12)
    t = advanceView(view, t, 0.24, 0.02);
    assert.equal(view.activeCount(), 1, `${kind}: active at compression u=0.12`);
    assert.equal(slotRoot.visible, true, `${kind}: root visible at compression u=0.12`);
    assertAllTransformsFinite(slotRoot, `${kind} @ compression u=0.12`);
    const compSnap = captureSlotSnapshot(slotRoot);
    assert.equal(compSnap.box.isEmpty(), false, `${kind}: visible geometry present at compression u=0.12`);

    // Phase 2: Peak Snap Expansion (t = 0.76, u = 0.38)
    t = advanceView(view, t, 0.52, 0.02);
    assert.equal(view.activeCount(), 1, `${kind}: active at peak snap u=0.38`);
    assert.equal(slotRoot.visible, true, `${kind}: root visible at peak snap u=0.38`);
    assertAllTransformsFinite(slotRoot, `${kind} @ peak snap u=0.38`);
    const snapSnap = captureSlotSnapshot(slotRoot);
    assert.equal(snapSnap.box.isEmpty(), false, `${kind}: visible geometry present at peak snap u=0.38`);

    // Assert measurable transform + bbox/scale expansion from Compression -> Peak Snap
    const compToSnapMove = transformDelta(compSnap, snapSnap);
    assert.ok(
      compToSnapMove > 0.30,
      `${kind}: must articulate significantly from compression to peak snap (delta=${compToSnapMove.toFixed(3)})`,
    );
    const hasSnapExpansion =
      snapSnap.diagonal > compSnap.diagonal + 0.15
      || snapSnap.maxY > compSnap.maxY + 0.15
      || snapSnap.summedScale > compSnap.summedScale + 0.20;
    assert.ok(
      hasSnapExpansion,
      `${kind}: peak snap (u=0.38) must expand measurably over compression (u=0.12) `
      + `(diag ${compSnap.diagonal.toFixed(2)}->${snapSnap.diagonal.toFixed(2)}, `
      + `maxY ${compSnap.maxY.toFixed(2)}->${snapSnap.maxY.toFixed(2)}, `
      + `scaleSum ${compSnap.summedScale.toFixed(2)}->${snapSnap.summedScale.toFixed(2)})`,
    );

    // Phase 3: Skyward Dissipation (t = 1.56, u = 0.78)
    t = advanceView(view, t, 0.80, 0.02);
    assert.equal(view.activeCount(), 1, `${kind}: active at skyward dissipation u=0.78`);
    assert.equal(slotRoot.visible, true, `${kind}: root visible at skyward dissipation u=0.78`);
    assertAllTransformsFinite(slotRoot, `${kind} @ skyward dissipation u=0.78`);
    const dissSnap = captureSlotSnapshot(slotRoot);

    const snapToDissMove = transformDelta(snapSnap, dissSnap);
    assert.ok(
      snapToDissMove > 0.10 || dissSnap.avgOpacity < snapSnap.avgOpacity - 0.04,
      `${kind}: skyward dissipation (u=0.78) must evolve smoothly from peak snap (u=0.38) `
      + `(move=${snapToDissMove.toFixed(3)}, opacity ${snapSnap.avgOpacity.toFixed(3)}->${dissSnap.avgOpacity.toFixed(3)})`,
    );
    assert.ok(
      dissSnap.avgOpacity < snapSnap.avgOpacity || dissSnap.centerY > snapSnap.centerY + 0.05,
      `${kind}: skyward dissipation must fade opacity or rise skyward `
      + `(opacity ${snapSnap.avgOpacity.toFixed(3)}->${dissSnap.avgOpacity.toFixed(3)}, `
      + `centerY ${snapSnap.centerY.toFixed(2)}->${dissSnap.centerY.toFixed(2)})`,
    );

    // Phase 4: Expiry (t = 2.10, u > 1.0)
    t = advanceView(view, t, 0.54, 0.02);
    assert.equal(view.activeCount(), 0, `${kind}: must auto-deactivate cleanly past duration (t=2.10)`);
    assert.equal(slotRoot.visible, false, `${kind}: root must hide cleanly on expiry`);
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Test 3 — Grounded Floor Contact (minY >= -0.05 Across All Phases & Kinds)
// ============================================================================

test('BossAscensionVfxView: Grounded Floor Contact (minY >= -0.05 across all 20 frames & minY <= 0.35 grounded)', () => {
  const scene = new THREE.Scene();
  const view = new BossAscensionVfxView(scene);
  let t = 0;

  for (const kind of ASCENSION_VFX_KINDS) {
    view.clear();
    view.trigger(kind, 0, 0, 0, { duration: 2.0, scale: 1.0 });
    const slotRoot = getSlotRoot(view, kind, 0);

    let checkedFrames = 0;
    // Frame 0 (trigger age=0.00s) + 19 active steps of dt = 0.10s (age 0.00..1.90s)
    for (let frame = 0; frame < 20; frame++) {
      if (frame > 0) {
        t += 0.10;
        view.update(0.10, t);
      }
      if (!slotRoot.visible) break;
      checkedFrames++;

      const age = frame * 0.10;
      const box = computeVisibleWorldBox3(slotRoot);
      assert.equal(
        box.isEmpty(),
        false,
        `${kind} frame ${frame} (age=${age.toFixed(2)}s): active burst must have visible geometry`,
      );
      assert.ok(
        box.min.y >= -0.05,
        `${kind} frame ${frame} (age=${age.toFixed(2)}s): burst sinks below floor (minY=${box.min.y.toFixed(4)} < -0.05)`,
      );

      // Initial compression & peak snap active frames (u <= 0.55) must remain grounded near the arena floor
      if (frame <= 11) {
        assert.ok(
          box.min.y <= 0.35,
          `${kind} frame ${frame} (age=${age.toFixed(2)}s): burst floats above floor on active grounded frame (minY=${box.min.y.toFixed(4)} > 0.35)`,
        );
      }
    }

    assert.equal(checkedFrames, 20, `${kind}: expected all 20 active frames (age 0.00..1.90s) to be audited`);

    // Final 0.10s step brings age to 2.00s -> expires cleanly
    t += 0.10;
    view.update(0.10, t);
    assert.equal(view.activeCount(), 0, `${kind}: expires cleanly at duration=2.00s`);
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Test 4 — Zero-Allocation Pooling, Oldest-Slot Recycling, Custom Opts, clear(), & Idempotent dispose()
// ============================================================================

test('BossAscensionVfxView: Zero-Allocation Pooling, Oldest-Slot Recycling, Custom Opts, clear(), & Idempotent dispose()', () => {
  const scene = new THREE.Scene();
  const view = new BossAscensionVfxView(scene);

  assert.equal(scene.children.includes(view.group), true, 'constructor adds view.group to scene');
  assert.equal(view.activeCount(), 0, 'starts with 0 active bursts');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `pooled slot ${child.name} starts hidden`);
  }

  const baseline = snapshotPoolResources(view.group);
  assert.ok(baseline.meshCount >= 96, `expected pre-allocated pool across 4x4 slots (got ${baseline.meshCount} meshes)`);
  assert.ok(baseline.geos.size > 0, 'pool pre-allocates geometries');
  assert.ok(baseline.mats.size > 0, 'pool pre-allocates materials');

  const assertZeroAllocations = (stage: string): void => {
    const now = snapshotPoolResources(view.group);
    assert.equal(now.meshCount, baseline.meshCount, `${stage}: mesh count must remain identical (zero allocs)`);
    assert.equal(now.geos.size, baseline.geos.size, `${stage}: unique geometry count must remain identical`);
    assert.equal(now.mats.size, baseline.mats.size, `${stage}: unique material count must remain identical`);
    for (const g of now.geos) {
      assert.equal(baseline.geos.has(g), true, `${stage}: unexpected newly allocated geometry detected`);
    }
    for (const m of now.mats) {
      assert.equal(baseline.mats.has(m), true, `${stage}: unexpected newly allocated material detected`);
    }
  };

  // Trigger 24 bursts across all 4 kinds (6 per kind > POOL_PER_KIND=4 -> forces oldest-slot recycling)
  const triggeredIdsByKind = new Map<AscensionVfxKind, number[]>();
  for (const k of ASCENSION_VFX_KINDS) triggeredIdsByKind.set(k, []);

  const customPalette = [0xffb84d, 0x70d6ff, 0xe066ff, 0xff5a5f, 0xffffff, 0x4dffb8];
  const customAccents = [0xff4422, 0xffd25a, 0x55aaff, 0xffaa33, 0xffffff, 0xaa66ff];

  for (let round = 0; round < 6; round++) {
    for (let kIdx = 0; kIdx < ASCENSION_VFX_KINDS.length; kIdx++) {
      const kind = ASCENSION_VFX_KINDS[kIdx];
      const scale = 0.75 + round * 0.25;
      const id = view.trigger(kind, round * 4.0, 0, kIdx * 4.5, {
        scale,
        colorHex: customPalette[round],
        accentHex: customAccents[round],
        duration: 2.5 + round * 0.25,
      });
      assert.ok(id >= 0, `round ${round} trigger(${kind}) returned valid slot id`);
      triggeredIdsByKind.get(kind)!.push(id);
    }
  }

  // Oldest-slot recycling caps active slots cleanly at 4 per kind = 16 total, reusing slot 0 & 1 ids on rounds 4 & 5
  assert.equal(view.activeCount(), 16, '24 triggers across 4 kinds recycle cleanly within 16-slot pool');
  for (const kind of ASCENSION_VFX_KINDS) {
    const ids = triggeredIdsByKind.get(kind)!;
    assert.equal(ids[4], ids[0], `${kind}: 5th concurrent trigger must recycle oldest slot (slot 0)`);
    assert.equal(ids[5], ids[1], `${kind}: 6th concurrent trigger must recycle second-oldest slot (slot 1)`);
  }

  // Update repeatedly and verify zero allocations + valid HDR/blending
  let t = 0;
  for (let i = 0; i < 16; i++) {
    t += 0.05;
    view.update(0.05, t);
  }
  assertZeroAllocations('after 24 triggers + 16 updates');
  assertMaterialsAudit(view.group, 'after 24 triggers + custom opts');

  // clear() hides all slots without reallocating or disposing
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() resets activeCount() to 0');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `clear() hides slot root ${child.name}`);
  }
  assertZeroAllocations('after clear()');

  // Re-trigger all 4 kinds after clear() -> verifies pool reuse + custom scale/color/duration opts
  for (let i = 0; i < ASCENSION_VFX_KINDS.length; i++) {
    const kind = ASCENSION_VFX_KINDS[i];
    const customScale = 1.2 + i * 0.2;
    const id = view.trigger(kind, i * 5, 0, -2, {
      scale: customScale,
      colorHex: 0xffd066,
      accentHex: 0x55ccff,
      duration: 2.0,
    });
    assert.ok(id >= 0, `post-clear trigger(${kind}) succeeds`);
    const slotRoot = getSlotRoot(view, kind, 0);
    assert.ok(
      Math.abs(slotRoot.scale.x - customScale) < 1e-6,
      `${kind}: custom scale (${customScale}) applied to slot root (got ${slotRoot.scale.x})`,
    );
  }
  assert.equal(view.activeCount(), 4, '4 bursts active after post-clear re-trigger');
  t = advanceView(view, t, 0.76); // u = 0.38 peak snap
  assertZeroAllocations('after post-clear re-trigger + update');
  assertMaterialsAudit(view.group, 'after post-clear re-trigger + update');

  // Track dispose calls on every unique geometry & material
  const geoDisposedSet = new Set<THREE.BufferGeometry>();
  const matDisposedSet = new Set<THREE.Material>();
  let totalDisposeCalls = 0;
  for (const g of baseline.geos) {
    const orig = g.dispose.bind(g);
    g.dispose = () => {
      geoDisposedSet.add(g);
      totalDisposeCalls++;
      orig();
    };
  }
  for (const m of baseline.mats) {
    const orig = m.dispose.bind(m);
    m.dispose = () => {
      matDisposedSet.add(m);
      totalDisposeCalls++;
      orig();
    };
  }

  // Idempotent double dispose()
  view.dispose();
  const callsAfterFirstDispose = totalDisposeCalls;
  view.dispose();

  assert.equal(scene.children.includes(view.group), false, 'dispose() removes view.group from scene');
  assert.equal(scene.children.length, 0, 'scene.children is empty after dispose()');
  assert.equal(view.activeCount(), 0, 'activeCount() is 0 after dispose()');
  assert.equal(geoDisposedSet.size, baseline.geos.size, 'every pooled geometry disposed on first dispose()');
  assert.equal(matDisposedSet.size, baseline.mats.size, 'every pooled material disposed on first dispose()');
  assert.equal(totalDisposeCalls, callsAfterFirstDispose, 'second dispose() must be a strict no-op');

  // Post-dispose trigger() returns -1 and update() is a safe no-op
  assert.equal(view.trigger('phase_awaken', 0, 0, 0), -1, 'trigger() after dispose() must return -1');
  assert.equal(view.trigger('mastery_burst', 1, 0, 2, { duration: 2.0 }), -1, 'trigger() after dispose() must return -1');
  view.update(0.05, t + 0.05);
  assert.equal(view.activeCount(), 0, 'update() after dispose() keeps activeCount() at 0');
  assert.equal(scene.children.length, 0, 'update() after dispose() does not re-add group to scene');
});
