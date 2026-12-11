// Milestone B12: Unit tests for Pooled Sculpted 3D Boss-Arena Hazards (`BossHazardView`).
// 1. Static & Runtime AAA Craft Audit (zero BoxGeometry, zero AdditiveBlending, sRGB->linear decoding,
//    sculpted detail >= 350 tris / >= 6 meshes per hazard, 12 seismic spikes, strict HDR <= 1.80)
// 2. 3-Phase Lifecycle Choreography (Telegraph -> Explosive Detonation -> Dissipation -> Expiry)
// 3. Grounded Floor Contact (-0.08 <= minY <= 0.25 across 20 frames for all 4 hazard kinds)
// 4. Zero-Allocation Pooling, Custom Opts, Oldest-Slot Recycling, clear(), & Idempotent dispose()
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  BossHazardView,
  HAZARD_KINDS,
  HAZARD_MAX_HDR,
  type HazardKind,
  type HazardSpawnOpts,
} from '../../src/render/bossHazardView';

const EXPECTED_KINDS: readonly HazardKind[] = [
  'judgement_pillar',
  'void_rift',
  'lance_grid',
  'seismic_slam',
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

function getSlotRoot(view: BossHazardView, kind: HazardKind, slotIndex = 0): THREE.Group {
  const root = view.group.getObjectByName(`hazard_${kind}_${slotIndex}`);
  assert.ok(root instanceof THREE.Group, `missing pooled root group hazard_${kind}_${slotIndex}`);
  return root;
}

/** Advances `view.update` in safe sub-steps (<= 0.25) so `dt` clamping never distorts exact timing. */
function advanceView(
  view: BossHazardView,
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
  maxY: number;
  summedScale: number;
  avgOpacity: number;
  hdrPeak: number;
  transforms: number[];
}

function captureSlotSnapshot(slotRoot: THREE.Group): PhaseSnapshot {
  const box = computeVisibleWorldBox3(slotRoot);
  const size = new THREE.Vector3();
  if (!box.isEmpty()) box.getSize(size);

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
    maxY: box.isEmpty() ? 0 : box.max.y,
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

function countSeismicSpikes(seismicRoot: THREE.Group): number {
  // 1. Check InstancedMesh spike batch if present
  let instancedCount = 0;
  seismicRoot.traverse((obj) => {
    if (obj instanceof THREE.InstancedMesh && /spike/i.test(obj.name)) {
      instancedCount += obj.count;
    }
  });
  if (instancedCount >= 12) return instancedCount;

  // 2. Check container group named *spike* whose children are the individual spike groups/meshes
  let containerChildCount = 0;
  seismicRoot.traverse((obj) => {
    if (/spike/i.test(obj.name) && obj.children.length >= 12) {
      containerChildCount = Math.max(containerChildCount, obj.children.length);
    }
  });
  if (containerChildCount >= 12) return containerChildCount;

  // 3. Check individual spike-named nodes (counting top-level spike units so multi-mesh spike groups count once each)
  const spikeNamed: THREE.Object3D[] = [];
  seismicRoot.traverse((obj) => {
    if (obj === seismicRoot) return;
    if (/spike/i.test(obj.name)) {
      let ancestorIsSpike = false;
      let p = obj.parent;
      while (p && p !== seismicRoot) {
        if (/spike/i.test(p.name)) {
          ancestorIsSpike = true;
          break;
        }
        p = p.parent;
      }
      if (!ancestorIsSpike) spikeNamed.push(obj);
    }
  });
  if (spikeNamed.length >= 12) return spikeNamed.length;

  // 4. Fallback: check any child group containing 12 mesh-bearing radial spike nodes
  let maxRadialGroup = 0;
  seismicRoot.traverse((obj) => {
    if (obj.children.length >= 12) {
      const meshBearing = obj.children.filter((c) => c instanceof THREE.Mesh || collectMeshes(c).length > 0).length;
      maxRadialGroup = Math.max(maxRadialGroup, meshBearing);
    }
  });
  return maxRadialGroup;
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
// Test 1 — Static & Runtime AAA Craft Audit (All 4 Hazard Families)
// ============================================================================

test('BossHazardView: Static & Runtime AAA Craft Audit (all 4 kinds, zero BoxGeometry/AdditiveBlending, HDR <= 1.80)', () => {
  // Static source audit on src/render/bossHazardView.ts
  const srcPath = path.resolve(process.cwd(), 'src/render/bossHazardView.ts');
  const srcText = fs.readFileSync(srcPath, 'utf8');
  const codeOnly = srcText
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

  assert.equal(/\bBoxGeometry\b/.test(codeOnly), false, 'bossHazardView.ts must contain ZERO literal BoxGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(codeOnly), false, 'bossHazardView.ts must contain ZERO literal AdditiveBlending');
  assert.match(
    codeOnly,
    /Math\.pow\(.+?,\s*2\.2\)/,
    'bossHazardView.ts must perform Math.pow(..., 2.2) sRGB-to-linear decoding',
  );

  // Exact exported constants
  assert.deepEqual(
    [...HAZARD_KINDS],
    [...EXPECTED_KINDS],
    'HAZARD_KINDS must contain the exact 4 boss hazard kinds',
  );
  assert.equal(HAZARD_MAX_HDR, 1.8, 'HAZARD_MAX_HDR must equal 1.8');

  // Instantiate and spawn all 4 kinds
  const scene = new THREE.Scene();
  const view = new BossHazardView(scene);

  for (let i = 0; i < HAZARD_KINDS.length; i++) {
    const kind = HAZARD_KINDS[i];
    const id = view.spawn(kind, i * 10, 0, 0, { duration: 2.0, radius: 2.5 });
    assert.ok(id >= 0, `spawn(${kind}) must return valid slot id`);
  }
  assert.equal(view.activeCount(), 4, 'all 4 hazard kinds must be active');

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

  // Per-kind sculpted geometry detail + 12 seismic spikes verification
  for (const kind of HAZARD_KINDS) {
    const slotRoot = getSlotRoot(view, kind, 0);
    const meshes = collectMeshes(slotRoot);
    const tris = countTriangles(meshes);
    assert.ok(
      meshes.length >= 6,
      `${kind}: expected >= 6 sculpted meshes per active hazard (got ${meshes.length})`,
    );
    assert.ok(
      tris >= 350,
      `${kind}: expected >= 350 sculpted triangles per active hazard (got ${tris})`,
    );
    if (kind === 'seismic_slam') {
      const spikeCount = countSeismicSpikes(slotRoot);
      assert.ok(
        spikeCount >= 12,
        `seismic_slam: expected >= 12 erupting spike groups/meshes (got ${spikeCount})`,
      );
    }
  }

  // Audit material blending & HDR <= 1.8001 across Telegraph (u=0.35), Detonation (u=0.74), Dissipation (u=0.92)
  let t = 0;
  t = advanceView(view, t, 0.70); // u = 0.35
  assertMaterialsAudit(view.group, 'default palette @ telegraph u=0.35');

  t = advanceView(view, t, 0.78); // age = 1.48, u = 0.74
  assertMaterialsAudit(view.group, 'default palette @ detonation u=0.74');

  t = advanceView(view, t, 0.36); // age = 1.84, u = 0.92
  assertMaterialsAudit(view.group, 'default palette @ dissipation u=0.92');

  // Extreme custom color overrides: 0xffffff and [5.0, 5.0, 5.0] across all 3 phases
  const extremeOverrides: Array<{ label: string; color: HazardSpawnOpts['color'] }> = [
    { label: 'color=0xffffff', color: 0xffffff },
    { label: 'color=[5,5,5]', color: [5.0, 5.0, 5.0] },
  ];

  for (const ov of extremeOverrides) {
    view.clear();
    for (let i = 0; i < HAZARD_KINDS.length; i++) {
      view.spawn(HAZARD_KINDS[i], i * 10, 0, 0, {
        duration: 2.0,
        radius: 2.5,
        color: ov.color,
      });
    }
    assertMaterialsAudit(view.group, `${ov.label} @ spawn u=0.00`);

    t = advanceView(view, t, 0.70); // u = 0.35
    assertMaterialsAudit(view.group, `${ov.label} @ telegraph u=0.35`);

    t = advanceView(view, t, 0.78); // u = 0.74
    assertMaterialsAudit(view.group, `${ov.label} @ detonation u=0.74`);

    t = advanceView(view, t, 0.36); // u = 0.92
    assertMaterialsAudit(view.group, `${ov.label} @ dissipation u=0.92`);
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Test 2 — 3-Phase Lifecycle Choreography (Telegraph -> Detonation -> Dissipation -> Expiry)
// ============================================================================

test('BossHazardView: 3-Phase Lifecycle Choreography across all 4 hazard kinds', () => {
  const scene = new THREE.Scene();
  const view = new BossHazardView(scene);
  let t = 0;

  for (const kind of HAZARD_KINDS) {
    view.clear();
    const id = view.spawn(kind, 0, 0, 0, { duration: 2.0, radius: 2.5 });
    assert.ok(id >= 0, `${kind}: spawn returned valid id`);
    const slotRoot = getSlotRoot(view, kind, 0);

    // Phase 1: Telegraph (t = 0.70, u = 0.35)
    t = advanceView(view, t, 0.70);
    assert.equal(view.activeCount(), 1, `${kind}: active at telegraph u=0.35`);
    assert.equal(slotRoot.visible, true, `${kind}: root visible at telegraph u=0.35`);
    assertAllTransformsFinite(slotRoot, `${kind} @ telegraph u=0.35`);
    const teleSnap = captureSlotSnapshot(slotRoot);
    assert.equal(teleSnap.box.isEmpty(), false, `${kind}: visible geometry present at telegraph u=0.35`);

    // Phase 2: Peak Explosive Detonation (t = 1.48, u = 0.74)
    t = advanceView(view, t, 0.78);
    assert.equal(view.activeCount(), 1, `${kind}: active at detonation u=0.74`);
    assert.equal(slotRoot.visible, true, `${kind}: root visible at detonation u=0.74`);
    assertAllTransformsFinite(slotRoot, `${kind} @ detonation u=0.74`);
    const detSnap = captureSlotSnapshot(slotRoot);
    assert.equal(detSnap.box.isEmpty(), false, `${kind}: visible geometry present at detonation u=0.74`);

    // Verify distinct explosive detonation surge / articulation vs telegraph
    const teleToDetMove = transformDelta(teleSnap, detSnap);
    assert.ok(
      teleToDetMove > 0.35,
      `${kind}: must articulate significantly from telegraph to detonation (delta=${teleToDetMove.toFixed(3)})`,
    );
    const hasExplosiveSurge =
      detSnap.maxY > teleSnap.maxY + 0.08
      || detSnap.diagonal > teleSnap.diagonal + 0.12
      || detSnap.summedScale > teleSnap.summedScale + 0.20
      || detSnap.hdrPeak > teleSnap.hdrPeak + 0.08;
    assert.ok(
      hasExplosiveSurge,
      `${kind}: peak detonation (u=0.74) must show distinct explosive surge/expansion over telegraph (u=0.35) `
      + `(maxY ${teleSnap.maxY.toFixed(2)}->${detSnap.maxY.toFixed(2)}, `
      + `diag ${teleSnap.diagonal.toFixed(2)}->${detSnap.diagonal.toFixed(2)}, `
      + `scaleSum ${teleSnap.summedScale.toFixed(2)}->${detSnap.summedScale.toFixed(2)}, `
      + `hdr ${teleSnap.hdrPeak.toFixed(2)}->${detSnap.hdrPeak.toFixed(2)})`,
    );

    // Phase 3: Lingering Dissipation (t = 1.84, u = 0.92)
    t = advanceView(view, t, 0.36);
    assert.equal(view.activeCount(), 1, `${kind}: active at dissipation u=0.92`);
    assert.equal(slotRoot.visible, true, `${kind}: root visible at dissipation u=0.92`);
    assertAllTransformsFinite(slotRoot, `${kind} @ dissipation u=0.92`);
    const dissSnap = captureSlotSnapshot(slotRoot);

    const detToDissMove = transformDelta(detSnap, dissSnap);
    assert.ok(
      detToDissMove > 0.10 || dissSnap.avgOpacity < detSnap.avgOpacity - 0.04,
      `${kind}: dissipation (u=0.92) must visibly fade/recede from detonation (u=0.74) `
      + `(move=${detToDissMove.toFixed(3)}, opacity ${detSnap.avgOpacity.toFixed(3)}->${dissSnap.avgOpacity.toFixed(3)})`,
    );
    assert.ok(
      dissSnap.avgOpacity < detSnap.avgOpacity,
      `${kind}: material opacity must decay during dissipation (${detSnap.avgOpacity.toFixed(3)} -> ${dissSnap.avgOpacity.toFixed(3)})`,
    );

    // Phase 4: Expiry (t = 2.10, u > 1.0)
    t = advanceView(view, t, 0.26);
    assert.equal(view.activeCount(), 0, `${kind}: must deactivate automatically past duration (t=2.10)`);
    assert.equal(slotRoot.visible, false, `${kind}: root must hide automatically on expiry`);
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Test 3 — Grounded Floor Contact (minY >= -0.08 && minY <= 0.25 Across All Phases & Kinds)
// ============================================================================

test('BossHazardView: Grounded Floor Contact (-0.08 <= minY <= 0.25 across 20 frames for all 4 kinds)', () => {
  const scene = new THREE.Scene();
  const view = new BossHazardView(scene);
  let t = 0;

  for (const kind of HAZARD_KINDS) {
    view.clear();
    view.spawn(kind, 0, 0, 0, { duration: 2.0, radius: 2.5 });
    const slotRoot = getSlotRoot(view, kind, 0);

    let checkedFrames = 0;
    // Frame 0 (spawn) + 19 active steps of dt = 0.10 (age 0.00 -> 1.90) + expiry check at 2.00
    for (let frame = 0; frame < 20; frame++) {
      if (frame > 0) {
        t += 0.10;
        view.update(0.10, t);
      }
      if (!slotRoot.visible) break;
      checkedFrames++;

      const box = computeVisibleWorldBox3(slotRoot);
      assert.equal(
        box.isEmpty(),
        false,
        `${kind} frame ${frame} (age=${(frame * 0.10).toFixed(2)}s): active hazard must have visible geometry`,
      );
      assert.ok(
        box.min.y >= -0.08,
        `${kind} frame ${frame} (age=${(frame * 0.10).toFixed(2)}s): hazard sinks below floor (minY=${box.min.y.toFixed(4)} < -0.08)`,
      );
      assert.ok(
        box.min.y <= 0.25,
        `${kind} frame ${frame} (age=${(frame * 0.10).toFixed(2)}s): hazard floats above floor (minY=${box.min.y.toFixed(4)} > 0.25)`,
      );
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
// Test 4 — Zero-Allocation Pooling, Custom Opts, clear(), & Idempotent dispose()
// ============================================================================

test('BossHazardView: Zero-Allocation Pooling, Oldest-Slot Recycling, Custom Opts, clear(), & Idempotent dispose()', () => {
  const scene = new THREE.Scene();
  const view = new BossHazardView(scene);

  assert.equal(scene.children.includes(view.group), true, 'constructor adds view.group to scene');
  assert.equal(view.activeCount(), 0, 'starts with 0 active hazards');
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

  // Spawn 24 hazards across all 4 kinds (6 per kind > POOL_PER_KIND=4 -> forces oldest-slot recycling)
  const spawnedIdsByKind = new Map<HazardKind, number[]>();
  for (const k of HAZARD_KINDS) spawnedIdsByKind.set(k, []);

  for (let round = 0; round < 6; round++) {
    for (let kIdx = 0; kIdx < HAZARD_KINDS.length; kIdx++) {
      const kind = HAZARD_KINDS[kIdx];
      const yaw = round * 0.45 + kIdx * 0.25;
      const id = view.spawn(kind, round * 3.5, 0, kIdx * 4.0, {
        radius: 1.5 + round * 0.4,
        yaw,
        duration: 3.0,
        color: round % 2 === 0 ? 0xffaa33 : [1.4, 0.7, 1.75],
      });
      assert.ok(id >= 0, `round ${round} spawn(${kind}) returned valid slot id`);
      spawnedIdsByKind.get(kind)!.push(id);
    }
  }

  // Oldest-slot recycling caps active slots cleanly at 4 per kind = 16 total, reusing slot 0 & 1 ids on rounds 4 & 5
  assert.equal(view.activeCount(), 16, '24 spawns across 4 kinds recycle cleanly within 16-slot pool');
  for (const kind of HAZARD_KINDS) {
    const ids = spawnedIdsByKind.get(kind)!;
    assert.equal(ids[4], ids[0], `${kind}: 5th concurrent spawn must recycle oldest slot (slot 0)`);
    assert.equal(ids[5], ids[1], `${kind}: 6th concurrent spawn must recycle second-oldest slot (slot 1)`);
  }

  // Update repeatedly and verify zero allocations + valid HDR/transforms
  let t = 0;
  for (let i = 0; i < 16; i++) {
    t += 0.05;
    view.update(0.05, t);
  }
  assertZeroAllocations('after 24 spawns + 16 updates');
  assertMaterialsAudit(view.group, 'after 24 spawns + custom opts');

  // clear() hides all slots without reallocating or disposing
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() resets activeCount() to 0');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `clear() hides slot root ${child.name}`);
  }
  assertZeroAllocations('after clear()');

  // Spawn again after clear() -> verifies pool reuse + custom yaw
  for (let i = 0; i < HAZARD_KINDS.length; i++) {
    const kind = HAZARD_KINDS[i];
    const yaw = 0.75 + i * 0.3;
    const id = view.spawn(kind, i * 5, 0, -2, { radius: 2.2, yaw, duration: 2.0 });
    assert.ok(id >= 0, `post-clear spawn(${kind}) succeeds`);
    const slotRoot = getSlotRoot(view, kind, 0);
    assert.ok(Math.abs(slotRoot.rotation.y - yaw) < 1e-6, `${kind}: custom yaw applied to slot root`);
  }
  assert.equal(view.activeCount(), 4, '4 hazards active after post-clear re-spawn');
  t = advanceView(view, t, 0.50);
  assertZeroAllocations('after post-clear re-spawn + update');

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

  // Post-dispose spawn() returns -1 and update() is a safe no-op
  assert.equal(view.spawn('judgement_pillar', 0, 0, 0), -1, 'spawn() after dispose() must return -1');
  assert.equal(view.spawn('seismic_slam', 1, 0, 2, { duration: 2.0 }), -1, 'spawn() after dispose() returns -1');
  view.update(0.05, t + 0.05);
  assert.equal(view.activeCount(), 0, 'update() after dispose() keeps activeCount() at 0');
  assert.equal(scene.children.length, 0, 'update() after dispose() does not re-add group to scene');
});
