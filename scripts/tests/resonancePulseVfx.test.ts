// Milestone B37: Unit tests for Pooled, Zero-Allocation Sculpted 3D Elemental
// Resonance Pulse-Wave Combat Arts VFX (`src/render/resonancePulseVfx.ts`).
// 1. C37 1:1 Parity & Static/Runtime AAA Craft Audit across ALL 12 pool slots (`3 x 4`)
//    + standalone `createResonancePulseModel(kind, options?)` (exact C37 kind list & radiusM
//    values, zero BoxGeometry/BoxBufferGeometry, zero AdditiveBlending, NormalBlending enforced,
//    Math.pow(..., 2.2) sRGB-to-linear decoding, RESONANCE_PULSE_MAX_HDR === 1.80,
//    rotation.order = 'YXZ', grazing-Fresnel PULSE_AURA_FRAG with min(col, vec3(1.68)), fbm3,
//    & zero crossing-sine polka-dots, 0 unnamed nodes, HDR <= 1.80, finite vertex color
//    luminance <= 0.642 & world-space top-cap luminance <= 0.65, >= 18 sculpted named meshes/slot)
// 2. Exact 'YXZ' Aim Alignment (< 0.01 deg drift for scalar yaw AND {x,y,z} / [x,y,z] /
//    THREE.Vector3 3D forward vectors), Strict Ground Clearance (minY >= 0.01 across 25 samples
//    u in [0.01, 0.99] AND extreme scale x radiusM matrix with groundLayer.scale.y === 1.0),
//    & 4-Stage Choreography (`anticipation -> detonation -> harmonic -> dissolve`, measurable
//    radial wave expansion across stages, radiusM spec/override reporting, structural articulation
//    deltas, & live harmonic motion t = 1.0 -> 1.6)
// 3. Zero-Allocation 12-Slot Pooling (`3 x 4`), Oldest-Slot Recycling (4th same-kind caps at 3),
//    Full NaN/Infinity Sanitization Stress Test (0 non-finite matrixWorld entries + minY >= 0.01),
//    Natural Expiration (`age >= duration`), `clear()`, & Idempotent `dispose()`
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  RESONANCE_PULSE_KINDS,
  RESONANCE_PULSE_MAX_HDR,
  RESONANCE_PULSE_POOL_PER_KIND,
  RESONANCE_PULSE_POOL_SIZE,
  RESONANCE_PULSE_SPECS,
  ResonancePulseVfxView,
  createResonancePulseModel,
  srgbHexToLinear,
  type ResonancePulseAimInput,
  type ResonancePulseKind,
  type ResonancePulseSpec,
  type ResonancePulseStage,
} from '../../src/render/resonancePulseVfx';

const EXPECTED_KINDS: readonly ResonancePulseKind[] = [
  'solar_flare_ripple',
  'glacial_frost_nova',
  'tempest_sonic_boom',
  'nightlord_abyssal_toll',
];

const EXPECTED_RADIUS_BY_KIND: Readonly<Record<ResonancePulseKind, number>> = {
  solar_flare_ripple: 8.0,
  glacial_frost_nova: 7.5,
  tempest_sonic_boom: 9.0,
  nightlord_abyssal_toll: 8.5,
};

const EXPECTED_POOL_PER_KIND = 3;
const EXPECTED_TOTAL_POOL_SLOTS = EXPECTED_KINDS.length * EXPECTED_POOL_PER_KIND; // 12
const SPEC_HDR_LIMIT = 1.68 + 1e-6;
const RUNTIME_HDR_LIMIT = RESONANCE_PULSE_MAX_HDR + 1e-5; // 1.80001
const VERTEX_LUM_LIMIT = 0.6421; // strictly <= 0.642 linear luminance
const WORLD_TOPCAP_LUM_LIMIT = 0.6501; // strictly <= 0.65 world-space top-cap luminance
const MIN_GROUND_CLEARANCE_Y = 0.01;
const MIN_MESHES_PER_SLOT = 18;
const MAX_AIM_DRIFT_DEG = 0.01;

// 25 evenly-spaced progress samples spanning anticipation, detonation, harmonic, and dissolve
const GROUND_SWEEP_US: readonly number[] = Array.from(
  { length: 25 },
  (_, i) => +(0.01 + (i / 24) * 0.98).toFixed(4),
);

const SPEC_BY_KIND = new Map<ResonancePulseKind, ResonancePulseSpec>(
  RESONANCE_PULSE_SPECS.map((s) => [s.key, s]),
);

interface InternalPoolSlotRef {
  readonly kind: ResonancePulseKind;
  readonly slotIndex: number;
  readonly active: boolean;
  readonly root: THREE.Group;
  readonly pulsePivot: THREE.Group;
  readonly groundLayer: THREE.Group;
  readonly waveLayer: THREE.Group;
  readonly crestLayer: THREE.Group;
  readonly moteLayer: THREE.Group;
  readonly auraMat: THREE.ShaderMaterial;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
}

function getInternalPoolSlots(view: ResonancePulseVfxView): readonly InternalPoolSlotRef[] {
  const slots = (view as unknown as { slots?: readonly InternalPoolSlotRef[] }).slots;
  assert.ok(
    Array.isArray(slots) && slots.length === EXPECTED_TOTAL_POOL_SLOTS,
    `expected ${EXPECTED_TOTAL_POOL_SLOTS} pre-allocated internal pool slots`,
  );
  return slots;
}

function getInternalPoolSlot(
  view: ResonancePulseVfxView,
  kind: ResonancePulseKind,
  slotIndex: number,
): InternalPoolSlotRef {
  const slot = getInternalPoolSlots(view).find((s) => s.kind === kind && s.slotIndex === slotIndex);
  assert.ok(slot, `missing internal pool slot for "${kind}"[${slotIndex}]`);
  return slot;
}

function getSpec(kind: ResonancePulseKind): ResonancePulseSpec {
  const spec = SPEC_BY_KIND.get(kind);
  assert.ok(spec, `RESONANCE_PULSE_SPECS missing spec for "${kind}"`);
  return spec;
}

function expectedStageForU(u: number): ResonancePulseStage {
  if (u < 0.18) return 'anticipation';
  if (u < 0.40) return 'detonation';
  if (u < 0.74) return 'harmonic';
  return 'dissolve';
}

function isMaterialVisible(mat: THREE.Material | null | undefined): boolean {
  if (!mat || mat.visible === false) return false;
  if (mat instanceof THREE.ShaderMaterial) {
    const uOp = mat.uniforms?.uOpacity?.value;
    if (typeof uOp === 'number') return uOp > 0.002;
  }
  return !mat.transparent || mat.opacity > 0.002;
}

function collectMeshes(root: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) out.push(obj);
  });
  return out;
}

function getSlotRoot(view: ResonancePulseVfxView, kind: ResonancePulseKind, slotIndex = 0): THREE.Group {
  const root = view.group.getObjectByName(`resonance_pulse_${kind}_${slotIndex}`);
  assert.ok(root instanceof THREE.Group, `missing pooled slot root "resonance_pulse_${kind}_${slotIndex}"`);
  return root;
}

function findSingleActiveSlot(
  view: ResonancePulseVfxView,
  kind: ResonancePulseKind,
): { root: THREE.Group; slotIndex: number; slot: InternalPoolSlotRef } {
  const prefix = `resonance_pulse_${kind}_`;
  const active: Array<{ root: THREE.Group; slotIndex: number }> = [];
  for (const child of view.group.children) {
    if (child instanceof THREE.Group && child.name.startsWith(prefix) && child.visible) {
      const idx = Number.parseInt(child.name.slice(prefix.length), 10);
      active.push({ root: child, slotIndex: idx });
    }
  }
  assert.equal(active.length, 1, `expected exactly 1 active slot for "${kind}" (found ${active.length})`);
  const slot = getInternalPoolSlot(view, kind, active[0].slotIndex);
  return { root: active[0].root, slotIndex: active[0].slotIndex, slot };
}

function getSlotHierarchy(
  slotRoot: THREE.Group,
  kind: ResonancePulseKind,
  slotIndex: number,
): {
  pulsePivot: THREE.Group;
  groundLayer: THREE.Group;
  waveLayer: THREE.Group;
  crestLayer: THREE.Group;
  moteLayer: THREE.Group;
} {
  const pulsePivot = slotRoot.getObjectByName(`resonance_pulse_pivot_${kind}_${slotIndex}`);
  const groundLayer = slotRoot.getObjectByName(`resonance_pulse_ground_${kind}_${slotIndex}`);
  const waveLayer = slotRoot.getObjectByName(`resonance_pulse_wave_${kind}_${slotIndex}`);
  const crestLayer = slotRoot.getObjectByName(`resonance_pulse_crest_${kind}_${slotIndex}`);
  const moteLayer = slotRoot.getObjectByName(`resonance_pulse_motes_${kind}_${slotIndex}`);
  assert.ok(pulsePivot instanceof THREE.Group, `missing pulsePivot for ${slotRoot.name}`);
  assert.ok(groundLayer instanceof THREE.Group, `missing groundLayer for ${slotRoot.name}`);
  assert.ok(waveLayer instanceof THREE.Group, `missing waveLayer for ${slotRoot.name}`);
  assert.ok(crestLayer instanceof THREE.Group, `missing crestLayer for ${slotRoot.name}`);
  assert.ok(moteLayer instanceof THREE.Group, `missing moteLayer for ${slotRoot.name}`);
  return { pulsePivot, groundLayer, waveLayer, crestLayer, moteLayer };
}

function getSlotAuraMaterial(slotRoot: THREE.Group, kind: ResonancePulseKind): THREE.ShaderMaterial {
  let auraMat: THREE.ShaderMaterial | null = null;
  slotRoot.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (m instanceof THREE.ShaderMaterial && m.uniforms?.uCoreColor) {
        auraMat = m;
      }
    }
  });
  assert.ok(auraMat, `${kind}: missing grazing-Fresnel aura ShaderMaterial (uCoreColor) on "${slotRoot.name}"`);
  return auraMat;
}

function advanceTime(view: ResonancePulseVfxView, totalDt: number, stepDt = 0.05): void {
  let remaining = totalDt;
  while (remaining > 1e-9) {
    const dt = Math.min(stepDt, remaining);
    view.update(dt);
    remaining -= dt;
  }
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
    for (let i = 0; i < 16; i++) {
      const el = obj.matrixWorld.elements[i];
      assert.ok(
        Number.isFinite(el),
        `${label}: "${obj.name || obj.type}" has non-finite matrixWorld.elements[${i}] (${el})`,
      );
    }
  });
}

function assertZeroUnnamedNodes(root: THREE.Object3D, context: string): void {
  let unnamedMeshes = 0;
  let unnamedGroups = 0;
  let unnamedOther = 0;
  root.traverse((obj) => {
    const missing = typeof obj.name !== 'string' || obj.name.trim().length === 0;
    if (!missing) return;
    if (obj instanceof THREE.Mesh) unnamedMeshes++;
    else if (obj instanceof THREE.Group) unnamedGroups++;
    else unnamedOther++;
  });
  assert.equal(unnamedMeshes, 0, `${context}: expected 0 unnamed meshes (found ${unnamedMeshes})`);
  assert.equal(unnamedGroups, 0, `${context}: expected 0 unnamed groups (found ${unnamedGroups})`);
  assert.equal(unnamedOther, 0, `${context}: expected 0 unnamed scene nodes (found ${unnamedOther})`);
}

const _tmpVec = new THREE.Vector3();
const _tmpNrm = new THREE.Vector3();
const _tmpScale = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpPos = new THREE.Vector3();
const _tmpInstMat = new THREE.Matrix4();
const _tmpWorldMat = new THREE.Matrix4();
const _tmpNrmMat = new THREE.Matrix3();
const _p0 = new THREE.Vector3();
const _p1 = new THREE.Vector3();

function assertVertexColorsAndWorldUpwardLum(mesh: THREE.Mesh, context: string): void {
  const colAttr = mesh.geometry.attributes.color as THREE.BufferAttribute | undefined;
  const nrmAttr = mesh.geometry.attributes.normal as THREE.BufferAttribute | undefined;
  if (!colAttr) return;

  const checkWorldNormals = (worldMat: THREE.Matrix4, instanceLabel: string): void => {
    const hasInvertibleMat = Math.abs(worldMat.determinant()) > 1e-10;
    if (hasInvertibleMat) {
      _tmpNrmMat.getNormalMatrix(worldMat);
    }
    for (let i = 0; i < colAttr.count; i++) {
      const r = colAttr.getX(i);
      const g = colAttr.getY(i);
      const b = colAttr.getZ(i);
      assert.ok(
        Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)
        && r >= -1e-4 && g >= -1e-4 && b >= -1e-4,
        `${context}: "${mesh.name}"${instanceLabel} vertex color[${i}] must be finite >= 0 (got ${r}, ${g}, ${b})`,
      );

      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      assert.ok(
        Number.isFinite(lum) && lum <= VERTEX_LUM_LIMIT,
        `${context}: "${mesh.name}"${instanceLabel} vertex[${i}] linear luminance ${lum.toFixed(4)} exceeds <= 0.642`,
      );

      if (nrmAttr && i < nrmAttr.count && hasInvertibleMat) {
        _tmpNrm.fromBufferAttribute(nrmAttr, i).applyMatrix3(_tmpNrmMat);
        const nLen = _tmpNrm.length();
        if (nLen > 1e-5) {
          const worldNy = _tmpNrm.y / nLen;
          if (worldNy > 0.60) {
            assert.ok(
              lum <= WORLD_TOPCAP_LUM_LIMIT,
              `${context}: "${mesh.name}"${instanceLabel} world-space top-cap vertex[${i}] `
              + `(worldNy=${worldNy.toFixed(3)}) linear luminance ${lum.toFixed(4)} exceeds <= 0.65`,
            );
          }
        }
      }
    }
  };

  if (mesh instanceof THREE.InstancedMesh) {
    for (let inst = 0; inst < mesh.count; inst++) {
      mesh.getMatrixAt(inst, _tmpInstMat);
      _tmpWorldMat.multiplyMatrices(mesh.matrixWorld, _tmpInstMat);
      checkWorldNormals(_tmpWorldMat, `[inst ${inst}]`);
    }
  } else {
    checkWorldNormals(mesh.matrixWorld, '');
  }
}

function assertMaterialsAndHdrAudit(root: THREE.Object3D, context: string): void {
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    assert.ok(
      typeof obj.name === 'string' && obj.name.trim().length > 0,
      `${context}: every node in hierarchy must have a non-empty descriptive .name (got "${obj.name}" on ${obj.type})`,
    );

    if (!(obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points)) return;

    if (obj instanceof THREE.Mesh) {
      assert.equal(obj.geometry instanceof THREE.BoxGeometry, false, `${context}: "${obj.name}" must never use BoxGeometry`);
      assert.notEqual(obj.geometry.type, 'BoxGeometry', `${context}: "${obj.name}" must never use BoxGeometry`);
      assert.notEqual(obj.geometry.type, 'BoxBufferGeometry', `${context}: "${obj.name}" must never use BoxBufferGeometry`);
      assertVertexColorsAndWorldUpwardLum(obj, context);
    }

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

      if (obj instanceof THREE.Mesh && 'vertexColors' in mat && (mat as { vertexColors?: boolean }).vertexColors === true) {
        const pos = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
        const col = obj.geometry.attributes.color as THREE.BufferAttribute | undefined;
        assert.ok(
          pos && col && col.count === pos.count,
          `${context}: "${obj.name}" vertexColors material requires matching geometry color attribute`,
        );
      }

      if (mat instanceof THREE.MeshBasicMaterial || mat instanceof THREE.MeshStandardMaterial) {
        for (const [ch, val] of [['r', mat.color.r], ['g', mat.color.g], ['b', mat.color.b]] as const) {
          assert.ok(
            Number.isFinite(val) && val >= -1e-4,
            `${context}: "${obj.name || obj.type}" material.color.${ch} must be finite >= 0 (got ${val})`,
          );
          assert.ok(
            val <= RUNTIME_HDR_LIMIT,
            `${context}: "${obj.name || obj.type}" material.color.${ch}=${val.toFixed(4)} exceeds HDR limit ${RESONANCE_PULSE_MAX_HDR}`,
          );
        }
      }

      if (mat instanceof THREE.ShaderMaterial) {
        assert.equal(
          mat.blending,
          THREE.NormalBlending,
          `${context}: "${obj.name || obj.type}" ShaderMaterial must use THREE.NormalBlending`,
        );
        assert.equal(
          mat.transparent,
          true,
          `${context}: "${obj.name || obj.type}" ShaderMaterial must have transparent === true`,
        );
        assert.equal(
          mat.depthWrite,
          false,
          `${context}: "${obj.name || obj.type}" auraMat must have depthWrite === false`,
        );
        for (const reqUniform of ['uCoreColor', 'uPrimaryColor', 'uSecondaryColor'] as const) {
          const u = mat.uniforms?.[reqUniform];
          assert.ok(
            u?.value instanceof THREE.Color,
            `${context}: "${obj.name || obj.type}" ShaderMaterial missing THREE.Color uniform "${reqUniform}"`,
          );
        }
        if (mat.uniforms) {
          for (const [uName, uniform] of Object.entries(mat.uniforms)) {
            const v = uniform?.value;
            if (v instanceof THREE.Color) {
              for (const [ch, val] of [['r', v.r], ['g', v.g], ['b', v.b]] as const) {
                assert.ok(
                  Number.isFinite(val) && val >= -1e-4 && val <= RUNTIME_HDR_LIMIT,
                  `${context}: "${obj.name || obj.type}" ShaderMaterial uniform ${uName}.${ch}=${val.toFixed(4)} exceeds HDR limit ${RESONANCE_PULSE_MAX_HDR}`,
                );
              }
            }
          }
        }
      }
    }
  });
}

function expandBoxAndRadiusByMesh(
  box: THREE.Box3,
  mesh: THREE.Mesh,
  originX: number,
  originZ: number,
  radiusRef: { maxRadius: number },
): void {
  mesh.matrixWorld.decompose(_tmpPos, _tmpQuat, _tmpScale);
  const maxAxisScale = Math.max(Math.abs(_tmpScale.x), Math.abs(_tmpScale.y), Math.abs(_tmpScale.z));
  const posAttr = mesh.geometry.attributes.position as THREE.BufferAttribute | undefined;
  if (maxAxisScale <= 1e-4 || !posAttr || posAttr.count <= 0) return;

  if (mesh instanceof THREE.InstancedMesh) {
    for (let inst = 0; inst < mesh.count; inst++) {
      mesh.getMatrixAt(inst, _tmpInstMat);
      _tmpWorldMat.multiplyMatrices(mesh.matrixWorld, _tmpInstMat);
      for (let i = 0; i < posAttr.count; i++) {
        _tmpVec.fromBufferAttribute(posAttr, i).applyMatrix4(_tmpWorldMat);
        box.expandByPoint(_tmpVec);
        const r = Math.hypot(_tmpVec.x - originX, _tmpVec.z - originZ);
        if (r > radiusRef.maxRadius) radiusRef.maxRadius = r;
      }
    }
  } else {
    for (let i = 0; i < posAttr.count; i++) {
      _tmpVec.fromBufferAttribute(posAttr, i).applyMatrix4(mesh.matrixWorld);
      box.expandByPoint(_tmpVec);
      const r = Math.hypot(_tmpVec.x - originX, _tmpVec.z - originZ);
      if (r > radiusRef.maxRadius) radiusRef.maxRadius = r;
    }
  }
}

function computeVisibleWorldBounds(
  root: THREE.Object3D,
  includeHiddenAlpha = false,
  originX = 0,
  originZ = 0,
): { box: THREE.Box3; maxRadius: number } {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const radiusRef = { maxRadius: 0 };
  const walk = (obj: THREE.Object3D): void => {
    if (!obj.visible) return;
    if (obj instanceof THREE.Mesh) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      if (includeHiddenAlpha || mats.some((m) => isMaterialVisible(m))) {
        expandBoxAndRadiusByMesh(box, obj, originX, originZ, radiusRef);
      }
    }
    for (let i = 0; i < obj.children.length; i++) {
      walk(obj.children[i]);
    }
  };
  walk(root);
  return { box, maxRadius: radiusRef.maxRadius };
}

function recordLocalTransforms(root: THREE.Object3D): number[] {
  const out: number[] = [];
  root.traverse((obj) => {
    out.push(
      obj.position.x, obj.position.y, obj.position.z,
      obj.rotation.x, obj.rotation.y, obj.rotation.z,
      obj.scale.x, obj.scale.y, obj.scale.z,
    );
  });
  return out;
}

function arrayL1Delta(a: readonly number[], b: readonly number[]): number {
  const n = Math.min(a.length, b.length);
  let diff = 0;
  for (let i = 0; i < n; i++) {
    diff += Math.abs(a[i] - b[i]);
  }
  return diff;
}

function snapshotPoolResources(root: THREE.Object3D): {
  rootChildCount: number;
  sceneObjectCount: number;
  meshCount: number;
  geos: Set<THREE.BufferGeometry>;
  mats: Set<THREE.Material>;
} {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  let sceneObjectCount = 0;
  let meshCount = 0;
  root.traverse((obj) => {
    sceneObjectCount++;
    if (obj instanceof THREE.Mesh) {
      meshCount++;
      geos.add(obj.geometry);
      const ms = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of ms) {
        if (m) mats.add(m);
      }
    }
  });
  return { rootChildCount: root.children.length, sceneObjectCount, meshCount, geos, mats };
}

function auditFragmentShaderCleanliness(srcText: string, constName: string): void {
  const regex = new RegExp(`const\\s+${constName}\\s*=\\s*(?:\\/\\*[\\s\\S]*?\\*\\/\\s*)?\`([\\s\\S]*?)\`;`);
  const match = srcText.match(regex);
  assert.ok(match && match[1].length > 50, `resonancePulseVfx.ts must define ${constName} GLSL shader`);
  const fragCodeOnly = match[1]
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');
  assert.equal(
    /(?:sin|cos)\s*\([^)]*\)\s*\*\s*(?:sin|cos)\s*\([^)]*\)/.test(fragCodeOnly),
    false,
    `${constName} must contain ZERO crossing-sine polka-dot / fishnet products (sin*sin, sin*cos, cos*cos)`,
  );
  assert.match(fragCodeOnly, /\bfresnel\b/, `${constName} must compute grazing Fresnel rim attenuation`);
  assert.match(fragCodeOnly, /\bfbm3\s*\(/, `${constName} must use smooth fbm3 organic noise`);
  assert.match(
    fragCodeOnly,
    /min\s*\(\s*col\s*,\s*vec3\s*\(\s*1\.68\s*\)\s*\)/,
    `${constName} must explicitly clamp HDR output via min(col, vec3(1.68))`,
  );
}

// ============================================================================
// Suite 1 — C37 1:1 Parity & Static/Runtime AAA Craft Audit across ALL 12 Pool
//           Slots + Standalone `createResonancePulseModel`
// ============================================================================

test('ResonancePulseVfxView: C37 1:1 Parity & Static/Runtime AAA Craft Audit across ALL 12 Pool Slots + Standalone createResonancePulseModel (Zero BoxGeometry/AdditiveBlending/Polka-Dots, NormalBlending, Math.pow sRGB-to-Linear, HDR <= 1.80, Lum <= 0.642/0.65, 0 Unnamed Nodes, >= 18 Sculpted Meshes/Slot)', () => {
  // 1A. Exact 1:1 C37 Parity: RESONANCE_PULSE_KINDS & RESONANCE_PULSE_SPECS radiusM values
  assert.equal(RESONANCE_PULSE_MAX_HDR, 1.80, 'RESONANCE_PULSE_MAX_HDR must equal 1.80');
  assert.equal(RESONANCE_PULSE_POOL_PER_KIND, EXPECTED_POOL_PER_KIND, 'RESONANCE_PULSE_POOL_PER_KIND must equal 3');
  assert.equal(RESONANCE_PULSE_POOL_SIZE, EXPECTED_TOTAL_POOL_SLOTS, 'RESONANCE_PULSE_POOL_SIZE must equal 12 (3 x 4)');
  assert.deepEqual(
    [...RESONANCE_PULSE_KINDS],
    [...EXPECTED_KINDS],
    'RESONANCE_PULSE_KINDS must match exact C37 4-archetype list',
  );
  assert.equal(RESONANCE_PULSE_SPECS.length, 4, 'RESONANCE_PULSE_SPECS must contain all 4 specs');
  assert.deepEqual(
    RESONANCE_PULSE_SPECS.map((s) => s.key),
    [...EXPECTED_KINDS],
    'RESONANCE_PULSE_SPECS keys must match RESONANCE_PULSE_KINDS',
  );
  assert.deepEqual(
    RESONANCE_PULSE_SPECS.map((s) => s.id),
    [...EXPECTED_KINDS],
    'RESONANCE_PULSE_SPECS ids must match RESONANCE_PULSE_KINDS',
  );

  for (const spec of RESONANCE_PULSE_SPECS) {
    assert.equal(
      spec.radiusM,
      EXPECTED_RADIUS_BY_KIND[spec.key],
      `${spec.key}: C37 radiusM parity mismatch (expected ${EXPECTED_RADIUS_BY_KIND[spec.key]}, got ${spec.radiusM})`,
    );
    assert.ok(spec.label.length > 0, `${spec.key}: spec.label must be non-empty`);
    assert.ok(spec.elementLabel.length > 0, `${spec.key}: spec.elementLabel must be non-empty`);
    assert.ok(spec.subtitle.length > 0, `${spec.key}: spec.subtitle must be non-empty`);
    assert.ok(spec.defaultDuration >= 2.0, `${spec.key}: defaultDuration must be >= 2.0s`);
    assert.ok(spec.defaultScale > 0, `${spec.key}: defaultScale must be > 0`);
    for (const ch of [
      ...spec.primaryHdr,
      ...spec.secondaryHdr,
      ...spec.auraCoreRgb,
      ...spec.darkCoreRgb,
    ]) {
      assert.ok(
        Number.isFinite(ch) && ch >= 0 && ch <= SPEC_HDR_LIMIT,
        `${spec.key}: spec RGB/HDR channel ${ch} must stay strictly in [0..1.68]`,
      );
    }
  }

  // 1B. Comment-stripped static source audit on src/render/resonancePulseVfx.ts
  const srcPath = path.resolve(process.cwd(), 'src/render/resonancePulseVfx.ts');
  const srcText = fs.readFileSync(srcPath, 'utf8');
  const codeOnly = srcText
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

  assert.equal(/\bBoxGeometry\b/.test(codeOnly), false, 'resonancePulseVfx.ts must contain ZERO BoxGeometry occurrences');
  assert.equal(/\bBoxBufferGeometry\b/.test(codeOnly), false, 'resonancePulseVfx.ts must contain ZERO BoxBufferGeometry occurrences');
  assert.equal(/\bAdditiveBlending\b/.test(codeOnly), false, 'resonancePulseVfx.ts must contain ZERO AdditiveBlending occurrences');
  assert.match(
    codeOnly,
    /\bNormalBlending\b/,
    'resonancePulseVfx.ts must explicitly enforce THREE.NormalBlending',
  );
  assert.match(
    codeOnly,
    /Math\.pow\(.+?,\s*2\.2\)/,
    'resonancePulseVfx.ts must perform explicit Math.pow(..., 2.2) sRGB-to-linear decoding',
  );
  assert.match(
    codeOnly,
    /\bRESONANCE_PULSE_MAX_HDR\s*=\s*1\.80?\b/,
    'resonancePulseVfx.ts must define RESONANCE_PULSE_MAX_HDR = 1.80',
  );
  assert.match(
    codeOnly,
    /rotation\.order\s*=\s*['"]YXZ['"]/,
    'resonancePulseVfx.ts must explicitly set rotation.order = "YXZ"',
  );

  // Extract PULSE_AURA_FRAG and verify grazing-Fresnel + min(col, vec3(1.68)) + fbm3 + zero crossing-sine polka-dots
  auditFragmentShaderCleanliness(srcText, 'PULSE_AURA_FRAG');

  // 1C. Verify srgbHexToLinear decoding accuracy & NaN resilience
  const linWhite = srgbHexToLinear(0xffffff);
  assert.ok(
    Math.abs(linWhite[0] - 1) < 1e-6 && Math.abs(linWhite[1] - 1) < 1e-6 && Math.abs(linWhite[2] - 1) < 1e-6,
    `srgbHexToLinear(0xffffff) must decode to [1, 1, 1] (got [${linWhite.join(', ')}])`,
  );
  const linBlack = srgbHexToLinear(0x000000);
  assert.ok(
    Math.abs(linBlack[0]) < 1e-6 && Math.abs(linBlack[1]) < 1e-6 && Math.abs(linBlack[2]) < 1e-6,
    `srgbHexToLinear(0x000000) must decode to [0, 0, 0] (got [${linBlack.join(', ')}])`,
  );
  const expectedMid = Math.pow(128 / 255, 2.2);
  const linMid = srgbHexToLinear(0x808080);
  for (let c = 0; c < 3; c++) {
    assert.ok(
      Math.abs(linMid[c] - expectedMid) < 1e-6,
      `srgbHexToLinear(0x808080)[${c}] must equal Math.pow(128/255, 2.2)≈${expectedMid.toFixed(6)} (got ${linMid[c]})`,
    );
  }
  const linNan = srgbHexToLinear(Number.NaN);
  assert.ok(
    Number.isFinite(linNan[0]) && Number.isFinite(linNan[1]) && Number.isFinite(linNan[2]),
    'srgbHexToLinear(NaN) must return finite linear RGB values',
  );

  // 1D. Audit standalone createResonancePulseModel(kind, options?) for all 4 archetypes
  //     (default options + custom options + idempotent dispose)
  const mountScene = new THREE.Scene();
  const standaloneConfigs = [
    { label: 'default', opts: undefined },
    {
      label: 'custom options (progress=0.55, radiusM=9.0, scale=1.15, colorHex=0xffffff)',
      opts: { progress: 0.55, radiusM: 9.0, scale: 1.15, colorHex: 0xffffff, yaw: 0.42, time: 1.5 },
    },
  ] as const;

  for (const kind of RESONANCE_PULSE_KINDS) {
    for (const cfg of standaloneConfigs) {
      const model = createResonancePulseModel(kind, cfg.opts);
      mountScene.add(model.root);
      assert.equal(model.kind, kind, `${kind} (${cfg.label}): standalone model.kind mismatch`);
      assert.equal(model.spec.key, kind, `${kind} (${cfg.label}): standalone model.spec.key mismatch`);
      assert.equal(model.root.visible, true, `${kind} (${cfg.label}): standalone model.root must be visible`);
      assert.equal(
        model.pulsePivot.rotation.order,
        'YXZ',
        `${kind} (${cfg.label}): standalone pulsePivot.rotation.order must be 'YXZ'`,
      );
      assert.equal(
        model.auraMat.blending,
        THREE.NormalBlending,
        `${kind} (${cfg.label}): standalone auraMat must use NormalBlending`,
      );
      assertZeroUnnamedNodes(model.root, `standalone createResonancePulseModel(${kind}, ${cfg.label})`);

      const modelMeshes = collectMeshes(model.root);
      assert.ok(
        modelMeshes.length >= MIN_MESHES_PER_SLOT,
        `${kind} (${cfg.label}): standalone model must have >= ${MIN_MESHES_PER_SLOT} sculpted named meshes (got ${modelMeshes.length})`,
      );
      assert.ok(collectMeshes(model.groundLayer).length >= 1, `${kind} (${cfg.label}): standalone groundLayer must contain sculpted meshes`);
      assert.ok(collectMeshes(model.waveLayer).length >= 1, `${kind} (${cfg.label}): standalone waveLayer must contain sculpted meshes`);
      assert.ok(collectMeshes(model.crestLayer).length >= 1, `${kind} (${cfg.label}): standalone crestLayer must contain sculpted meshes`);
      assert.ok(collectMeshes(model.moteLayer).length >= 1, `${kind} (${cfg.label}): standalone moteLayer must contain sculpted meshes`);
      assert.ok(
        Math.abs(model.groundLayer.scale.y - 1.0) < 1e-6,
        `${kind} (${cfg.label}): standalone groundLayer.scale.y must remain 1.0 (got ${model.groundLayer.scale.y})`,
      );

      assertAllTransformsFinite(model.root, `standalone model (${kind}, ${cfg.label})`);
      assertMaterialsAndHdrAudit(model.root, `standalone model (${kind}, ${cfg.label})`);

      const { box: standaloneBox } = computeVisibleWorldBounds(model.root, true);
      assert.equal(standaloneBox.isEmpty(), false, `${kind} (${cfg.label}): standalone model must have non-empty geometry`);
      assert.ok(
        standaloneBox.min.y >= MIN_GROUND_CLEARANCE_Y,
        `${kind} (${cfg.label}): standalone model minY (${standaloneBox.min.y.toFixed(4)}m) must be >= ${MIN_GROUND_CLEARANCE_Y}m`,
      );

      // Verify clean idempotent dispose() on standalone model
      const geosCopy = [...model.ownedGeos];
      const matsCopy = [...model.ownedMats];
      assert.ok(geosCopy.length > 0, `${kind} (${cfg.label}): standalone model must track ownedGeos`);
      assert.ok(matsCopy.length > 0, `${kind} (${cfg.label}): standalone model must track ownedMats`);

      let disposeCalls = 0;
      const disposedGeos = new Set<THREE.BufferGeometry>();
      const disposedMats = new Set<THREE.Material>();
      for (const g of geosCopy) {
        const orig = g.dispose.bind(g);
        g.dispose = () => {
          disposedGeos.add(g);
          disposeCalls++;
          orig();
        };
      }
      for (const m of matsCopy) {
        const orig = m.dispose.bind(m);
        m.dispose = () => {
          disposedMats.add(m);
          disposeCalls++;
          orig();
        };
      }

      model.dispose();
      const callsAfterFirst = disposeCalls;
      assert.doesNotThrow(() => model.dispose(), `${kind} (${cfg.label}): second standalone model.dispose() must be idempotent`);
      assert.equal(disposedGeos.size, geosCopy.length, `${kind} (${cfg.label}): standalone dispose() must free all ownedGeos`);
      assert.equal(disposedMats.size, matsCopy.length, `${kind} (${cfg.label}): standalone dispose() must free all ownedMats`);
      assert.equal(disposeCalls, callsAfterFirst, `${kind} (${cfg.label}): second standalone model.dispose() must be a strict no-op`);
      mountScene.remove(model.root);
    }
  }
  assert.equal(mountScene.children.length, 0);

  // 1E. Runtime traversal across ALL 12 pre-allocated pooled slots (`3 x 4`)
  const scene = new THREE.Scene();
  const view = new ResonancePulseVfxView(scene);

  assert.equal(
    view.group.children.length,
    EXPECTED_TOTAL_POOL_SLOTS,
    `expected ${EXPECTED_TOTAL_POOL_SLOTS} pooled slot roots (3 x 4)`,
  );
  assertZeroUnnamedNodes(view.group, 'all 12 pooled slots');

  const allPoolMeshes = collectMeshes(view.group);
  assert.ok(
    allPoolMeshes.length >= EXPECTED_TOTAL_POOL_SLOTS * MIN_MESHES_PER_SLOT,
    `expected rich pre-allocated sculpted pool (>= ${EXPECTED_TOTAL_POOL_SLOTS * MIN_MESHES_PER_SLOT} meshes, got ${allPoolMeshes.length})`,
  );

  for (const mesh of allPoolMeshes) {
    assert.equal(mesh.geometry instanceof THREE.BoxGeometry, false, `mesh "${mesh.name}" must never use BoxGeometry`);
    assert.notEqual(mesh.geometry.type, 'BoxGeometry', `mesh "${mesh.name}" geometry.type must never be BoxGeometry`);
    assert.notEqual(mesh.geometry.type, 'BoxBufferGeometry', `mesh "${mesh.name}" geometry.type must never be BoxBufferGeometry`);
    const pos = mesh.geometry.attributes.position as THREE.BufferAttribute | undefined;
    assert.ok(pos && pos.count >= 3, `mesh "${mesh.name}" must have valid position vertices`);
    for (let i = 0; i < pos.count; i++) {
      assert.ok(
        Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)),
        `mesh "${mesh.name}" vertex ${i} must be finite`,
      );
    }
  }

  // Verify >= 18 sculpted named meshes, YXZ pivot, all 4 layers, and auraMat on EVERY slot
  for (const kind of RESONANCE_PULSE_KINDS) {
    for (let p = 0; p < RESONANCE_PULSE_POOL_PER_KIND; p++) {
      const slotRoot = getSlotRoot(view, kind, p);
      const { pulsePivot, groundLayer, waveLayer, crestLayer, moteLayer } = getSlotHierarchy(slotRoot, kind, p);
      assert.equal(pulsePivot.rotation.order, 'YXZ', `${kind}[${p}]: pulsePivot.rotation.order must be 'YXZ'`);

      const slotMeshes = collectMeshes(slotRoot);
      assert.ok(
        slotMeshes.length >= MIN_MESHES_PER_SLOT,
        `${kind}[${p}]: expected >= ${MIN_MESHES_PER_SLOT} sculpted named meshes per slot (got ${slotMeshes.length})`,
      );
      assert.ok(collectMeshes(groundLayer).length >= 1, `${kind}[${p}]: groundLayer must contain sculpted geometry`);
      assert.ok(collectMeshes(waveLayer).length >= 1, `${kind}[${p}]: waveLayer must contain sculpted geometry`);
      assert.ok(collectMeshes(crestLayer).length >= 1, `${kind}[${p}]: crestLayer must contain sculpted geometry`);
      assert.ok(collectMeshes(moteLayer).length >= 1, `${kind}[${p}]: moteLayer must contain sculpted geometry`);

      const auraMat = getSlotAuraMaterial(slotRoot, kind);
      assert.equal(auraMat.blending, THREE.NormalBlending, `${kind}[${p}]: auraMat must use NormalBlending`);
    }
  }

  // Exercise ALL 12 slots simultaneously across anticipation (0.10), detonation (0.34),
  // harmonic (0.58), and dissolve (0.88) under both default palette and 0xffffff tint override
  const auditYaws: readonly number[] = [0.0, 0.85, -1.42, 2.35];
  const auditConfigs: Array<{ label: string; initialProgress: number; colorHex?: number }> = [
    { label: 'anticipation (0.10, default)', initialProgress: 0.10 },
    { label: 'detonation (0.34, default)', initialProgress: 0.34 },
    { label: 'harmonic (0.58, default)', initialProgress: 0.58 },
    { label: 'dissolve (0.88, default)', initialProgress: 0.88 },
    { label: 'anticipation (0.10, 0xffffff override)', initialProgress: 0.10, colorHex: 0xffffff },
    { label: 'detonation (0.34, 0xffffff override)', initialProgress: 0.34, colorHex: 0xffffff },
    { label: 'harmonic (0.58, 0xffffff override)', initialProgress: 0.58, colorHex: 0xffffff },
    { label: 'dissolve (0.88, 0xffffff override)', initialProgress: 0.88, colorHex: 0xffffff },
  ];

  for (const cfg of auditConfigs) {
    view.clear();
    for (let k = 0; k < RESONANCE_PULSE_KINDS.length; k++) {
      const kind = RESONANCE_PULSE_KINDS[k];
      for (let p = 0; p < RESONANCE_PULSE_POOL_PER_KIND; p++) {
        const yaw = auditYaws[(k + p) % auditYaws.length];
        const id = view.spawn(kind, [k * 18.0, 0, p * 18.0], yaw, {
          scale: 0.85 + p * 0.25,
          radiusM: getSpec(kind).radiusM + (p - 1) * 1.0,
          initialProgress: cfg.initialProgress,
          colorHex: cfg.colorHex,
        });
        assert.ok(id > 0, `${cfg.label}: spawn(${kind}, slot ${p}) must return positive id (got ${id})`);
      }
    }
    assert.equal(view.getActiveCount(), EXPECTED_TOTAL_POOL_SLOTS, `${cfg.label}: all 12 pooled slots must be active`);
    view.update(0, 1.35);
    assertAllTransformsFinite(view.group, cfg.label);
    assertMaterialsAndHdrAudit(view.group, cfg.label);
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Suite 2 — Exact 'YXZ' Aim Alignment (< 0.01 deg), Ground Clearance
//           (minY >= 0.01 across u in [0.01, 0.99] + extreme scale x radiusM),
//           & 4-Stage Choreography (`anticipation -> detonation -> harmonic -> dissolve`)
// ============================================================================

test('ResonancePulseVfxView: Exact YXZ Aim Alignment (< 0.01 deg for Scalar Yaw & 3D Forward Vectors), Ground Clearance (minY >= 0.01 across 25 u samples & Extreme scale x radiusM with groundLayer.scale.y === 1.0), & 4-Stage Choreography (anticipation -> detonation -> harmonic -> dissolve, radial expansion, live harmonic motion)', () => {
  const scene = new THREE.Scene();
  const view = new ResonancePulseVfxView(scene);

  // 2A. Exact 'YXZ' Aim Alignment (< 0.01 deg drift) for BOTH scalar yaw AND 3D forward vectors
  const aimCases: ReadonlyArray<{
    readonly label: string;
    readonly input: ResonancePulseAimInput;
    readonly expectedYaw: number;
  }> = [
    { label: 'scalar 0.0', input: 0.0, expectedYaw: 0.0 },
    { label: 'scalar 0.52', input: 0.52, expectedYaw: 0.52 },
    { label: 'scalar -1.18', input: -1.18, expectedYaw: -1.18 },
    { label: 'scalar 0.75*PI', input: Math.PI * 0.75, expectedYaw: Math.PI * 0.75 },
    { label: 'scalar -2.64', input: -2.64, expectedYaw: -2.64 },
    { label: 'scalar PI', input: Math.PI, expectedYaw: Math.PI },
    { label: 'obj {1, 0, 0}', input: { x: 1, y: 0, z: 0 }, expectedYaw: Math.atan2(1, 0) },
    { label: 'obj {-0.6, 0.45, 0.8}', input: { x: -0.6, y: 0.45, z: 0.8 }, expectedYaw: Math.atan2(-0.6, 0.8) },
    { label: 'tuple [0.35, -0.25, -0.94]', input: [0.35, -0.25, -0.94] as const, expectedYaw: Math.atan2(0.35, -0.94) },
    { label: 'tuple [-0.82, 0.1, -0.57]', input: [-0.82, 0.1, -0.57] as const, expectedYaw: Math.atan2(-0.82, -0.57) },
    { label: 'Vector3(0.707, 0.3, 0.707)', input: new THREE.Vector3(0.707, 0.3, 0.707), expectedYaw: Math.atan2(0.707, 0.707) },
    { label: 'Vector3(-0.25, -0.8, 0.96)', input: new THREE.Vector3(-0.25, -0.8, 0.96), expectedYaw: Math.atan2(-0.25, 0.96) },
  ];

  for (const kind of RESONANCE_PULSE_KINDS) {
    for (const c of aimCases) {
      view.clear();
      const id = view.spawn(kind, [2.5, 0, -1.75], c.input, {
        scale: 1.0,
        initialProgress: 0.34,
      });
      assert.ok(id > 0, `${kind} (${c.label}): spawn must succeed`);
      view.update(0, 1.25);

      const inst = view.getActiveInstances()[0];
      assert.ok(inst, `${kind} (${c.label}): missing active instance`);
      assert.ok(
        Math.abs(inst.yaw - c.expectedYaw) < 1e-5,
        `${kind} (${c.label}): instance.yaw ${inst.yaw} != expected ${c.expectedYaw}`,
      );

      const { root, slotIndex } = findSingleActiveSlot(view, kind);
      const { pulsePivot } = getSlotHierarchy(root, kind, slotIndex);
      assert.equal(pulsePivot.rotation.order, 'YXZ', `${kind}: pulsePivot.rotation.order must be 'YXZ'`);
      assert.ok(
        Math.abs(pulsePivot.rotation.y - c.expectedYaw) < 1e-5,
        `${kind} (${c.label}): pulsePivot.rotation.y (${pulsePivot.rotation.y}) != expected (${c.expectedYaw})`,
      );
      assert.ok(Math.abs(pulsePivot.rotation.x) < 1e-6, `${kind} (${c.label}): pulsePivot.rotation.x must remain 0`);
      assert.ok(Math.abs(pulsePivot.rotation.z) < 1e-6, `${kind} (${c.label}): pulsePivot.rotation.z must remain 0`);

      root.updateMatrixWorld(true);
      _p0.set(0, 0, 0).applyMatrix4(pulsePivot.matrixWorld);
      _p1.set(0, 0, 1).applyMatrix4(pulsePivot.matrixWorld);
      const worldPosZ = _p1.clone().sub(_p0).normalize();
      const expectedFwd = new THREE.Vector3(Math.sin(c.expectedYaw), 0, Math.cos(c.expectedYaw)).normalize();

      const dotAim = Math.max(-1, Math.min(1, worldPosZ.dot(expectedFwd)));
      const driftDeg = (Math.acos(dotAim) * 180) / Math.PI;
      assert.ok(
        driftDeg < MAX_AIM_DRIFT_DEG,
        `${kind} (${c.label}): local +Z aim drift ${driftDeg.toFixed(5)} deg exceeds < ${MAX_AIM_DRIFT_DEG} deg `
        + `(worldPosZ=[${worldPosZ.toArray().map((n) => n.toFixed(4)).join(', ')}], `
        + `expected=[${expectedFwd.toArray().map((n) => n.toFixed(4)).join(', ')}])`,
      );
    }
  }

  // 2B. 25-Sample Ground Clearance Sweep across u in [0.01, 0.99] + Extreme scale x radiusM Matrix
  const extremeScales: readonly number[] = [0.45, 1.0, 2.0];
  const extremeStageUs: readonly number[] = [0.10, 0.34, 0.58, 0.88];

  for (const kind of RESONANCE_PULSE_KINDS) {
    const spec = getSpec(kind);
    const seenStages = new Set<ResonancePulseStage>();

    for (const u of GROUND_SWEEP_US) {
      view.clear();
      const id = view.spawn(kind, [0, 0, 0], 0.24, { initialProgress: u });
      assert.ok(id > 0, `${kind} @ u=${u}: spawn must succeed`);
      view.update(0, 0.60 + u * 3.2);

      const instances = view.getActiveInstances();
      assert.equal(instances.length, 1, `${kind} @ u=${u}: expected 1 active instance`);
      const expectedStage = expectedStageForU(u);
      assert.equal(
        instances[0].stage,
        expectedStage,
        `${kind} @ u=${u}: expected stage "${expectedStage}" (got "${instances[0].stage}")`,
      );
      assert.equal(
        instances[0].radiusM,
        spec.radiusM,
        `${kind} @ u=${u}: expected radiusM=${spec.radiusM} (got ${instances[0].radiusM})`,
      );
      seenStages.add(instances[0].stage);

      const { root, slotIndex } = findSingleActiveSlot(view, kind);
      const { groundLayer } = getSlotHierarchy(root, kind, slotIndex);
      assert.ok(
        Math.abs(groundLayer.scale.y - 1.0) < 1e-6,
        `${kind} @ u=${u} (${expectedStage}): groundLayer.scale.y must remain 1.0 (got ${groundLayer.scale.y})`,
      );
      assertAllTransformsFinite(root, `${kind} ground sweep @ u=${u}`);

      let { box: overallBox } = computeVisibleWorldBounds(root);
      if (overallBox.isEmpty()) {
        overallBox = computeVisibleWorldBounds(root, true).box;
      }
      assert.equal(overallBox.isEmpty(), false, `${kind} @ u=${u}: world Box3 must be non-empty`);
      assert.ok(
        overallBox.min.y >= MIN_GROUND_CLEARANCE_Y,
        `${kind} @ u=${u} (${expectedStage}): ground clearance violation (minY=${overallBox.min.y.toFixed(4)}m < ${MIN_GROUND_CLEARANCE_Y}m)`,
      );
    }

    assert.deepEqual(
      [...seenStages].sort(),
      ['anticipation', 'detonation', 'dissolve', 'harmonic'],
      `${kind}: 25-sample sweep must visit all 4 lifecycle stages`,
    );

    // Extreme scale x radiusM x stage matrix
    const extremeRadii: readonly number[] = [4.0, spec.radiusM, 12.0];
    for (const scale of extremeScales) {
      for (const radiusM of extremeRadii) {
        for (const u of extremeStageUs) {
          view.clear();
          const id = view.spawn(kind, [0, 0, 0], 0.35, {
            scale,
            radiusM,
            initialProgress: u,
          });
          assert.ok(id > 0, `${kind} (scale=${scale}, radiusM=${radiusM}, u=${u}): spawn must succeed`);
          view.update(0, 1.25);

          const inst = view.getActiveInstances()[0];
          assert.ok(inst, `${kind} (scale=${scale}, radiusM=${radiusM}, u=${u}): missing active instance`);
          assert.equal(
            inst.radiusM,
            radiusM,
            `${kind} (scale=${scale}, radiusM=${radiusM}, u=${u}): instance.radiusM mismatch`,
          );

          const { root, slotIndex } = findSingleActiveSlot(view, kind);
          const { groundLayer } = getSlotHierarchy(root, kind, slotIndex);
          assert.ok(
            Math.abs(groundLayer.scale.y - 1.0) < 1e-6,
            `${kind} (scale=${scale}, radiusM=${radiusM}, u=${u}): groundLayer.scale.y must be 1.0 (got ${groundLayer.scale.y})`,
          );

          let { box } = computeVisibleWorldBounds(root);
          if (box.isEmpty()) box = computeVisibleWorldBounds(root, true).box;
          assert.equal(
            box.isEmpty(),
            false,
            `${kind} (scale=${scale}, radiusM=${radiusM}, u=${u}): empty Box3`,
          );
          assert.ok(
            box.min.y >= MIN_GROUND_CLEARANCE_Y,
            `${kind} (scale=${scale}, radiusM=${radiusM}, u=${u}): ground clearance violation `
            + `(minY=${box.min.y.toFixed(4)}m < ${MIN_GROUND_CLEARANCE_Y}m)`,
          );
        }
      }
    }
  }

  // 2C. 4-Stage Choreography (`anticipation` 0.10 -> `detonation` 0.34 -> `harmonic` 0.58 -> `dissolve` 0.88),
  //     measurable radial wave expansion across stages, radiusM override scaling,
  //     structural articulation deltas, & live harmonic motion (t = 1.0 -> 1.6)
  const sizeTmp = new THREE.Vector3();

  for (const kind of RESONANCE_PULSE_KINDS) {
    const spec = getSpec(kind);

    const sampleAt = (u: number, simT = 1.25, radiusOverride?: number) => {
      view.clear();
      const id = view.spawn(kind, [0, 0, 0], 0.22, {
        duration: spec.defaultDuration,
        scale: 1.0,
        radiusM: radiusOverride ?? spec.radiusM,
        initialProgress: u,
      });
      assert.ok(id > 0, `${kind} @ u=${u}: spawn must succeed`);
      view.update(0, simT);

      const inst = view.getActiveInstances()[0];
      assert.ok(inst, `${kind} @ u=${u}: missing active instance`);
      const { root, slotIndex } = findSingleActiveSlot(view, kind);
      const { pulsePivot, groundLayer, waveLayer, crestLayer, moteLayer } = getSlotHierarchy(root, kind, slotIndex);
      const auraMat = getSlotAuraMaterial(root, kind);

      const overallBounds = computeVisibleWorldBounds(root, true, 0, 0);
      overallBounds.box.getSize(sizeTmp);
      const overallDiag = overallBounds.box.isEmpty() ? 0 : sizeTmp.length();

      const waveBounds = computeVisibleWorldBounds(waveLayer, true, 0, 0);
      waveBounds.box.getSize(sizeTmp);
      const waveDiag = waveBounds.box.isEmpty() ? 0 : sizeTmp.length();

      const crestBounds = computeVisibleWorldBounds(crestLayer, true, 0, 0);
      crestBounds.box.getSize(sizeTmp);
      const crestDiag = crestBounds.box.isEmpty() ? 0 : sizeTmp.length();

      const moteBounds = computeVisibleWorldBounds(moteLayer, true, 0, 0);
      moteBounds.box.getSize(sizeTmp);
      const moteDiag = moteBounds.box.isEmpty() ? 0 : sizeTmp.length();

      return {
        stage: inst.stage,
        radiusM: inst.radiusM,
        groundScaleY: groundLayer.scale.y,
        overallMaxRadius: overallBounds.maxRadius,
        waveMaxRadius: waveBounds.maxRadius,
        moteMaxRadius: moteBounds.maxRadius,
        overallDiag,
        waveDiag,
        crestDiag,
        moteDiag,
        groundTransforms: recordLocalTransforms(groundLayer),
        waveTransforms: recordLocalTransforms(waveLayer),
        crestTransforms: recordLocalTransforms(crestLayer),
        moteTransforms: recordLocalTransforms(moteLayer),
        pivotTransforms: recordLocalTransforms(pulsePivot),
        auraTime: auraMat.uniforms.uTime.value as number,
        auraOpacity: auraMat.uniforms.uOpacity.value as number,
      };
    };

    const sAnt = sampleAt(0.10, 1.0);
    const sDet = sampleAt(0.34, 1.25);
    const sHarT1 = sampleAt(0.58, 1.0);
    const sHarT2 = sampleAt(0.58, 1.6);
    const sDis = sampleAt(0.88, 1.6);

    // Accurate stage reporting & radiusM parity across all 4 lifecycle stages
    assert.equal(sAnt.stage, 'anticipation', `${kind} @ u=0.10 must report stage 'anticipation'`);
    assert.equal(sDet.stage, 'detonation', `${kind} @ u=0.34 must report stage 'detonation'`);
    assert.equal(sHarT1.stage, 'harmonic', `${kind} @ u=0.58 must report stage 'harmonic'`);
    assert.equal(sDis.stage, 'dissolve', `${kind} @ u=0.88 must report stage 'dissolve'`);
    assert.equal(sAnt.radiusM, spec.radiusM, `${kind}: anticipation radiusM must match spec`);
    assert.equal(sDet.radiusM, spec.radiusM, `${kind}: detonation radiusM must match spec`);
    assert.equal(sHarT1.radiusM, spec.radiusM, `${kind}: harmonic radiusM must match spec`);
    assert.equal(sDis.radiusM, spec.radiusM, `${kind}: dissolve radiusM must match spec`);

    // Custom radiusM override accurately reported & scales wave radial expansion
    const sHarSmallR = sampleAt(0.58, 1.25, 4.5);
    const sHarLargeR = sampleAt(0.58, 1.25, 11.5);
    assert.equal(sHarSmallR.radiusM, 4.5, `${kind}: custom radiusM=4.5 must be reported on instance`);
    assert.equal(sHarLargeR.radiusM, 11.5, `${kind}: custom radiusM=11.5 must be reported on instance`);
    assert.ok(
      sHarLargeR.waveMaxRadius > sHarSmallR.waveMaxRadius * 1.4,
      `${kind}: wave radial extent must scale with radiusM override `
      + `(radiusM=4.5 -> ${sHarSmallR.waveMaxRadius.toFixed(3)}m, radiusM=11.5 -> ${sHarLargeR.waveMaxRadius.toFixed(3)}m)`,
    );

    // groundLayer.scale.y === 1.0 strictly across every stage
    for (const [label, sample] of [
      ['anticipation (0.10)', sAnt],
      ['detonation (0.34)', sDet],
      ['harmonic (0.58)', sHarT1],
      ['dissolve (0.88)', sDis],
    ] as const) {
      assert.ok(
        Math.abs(sample.groundScaleY - 1.0) < 1e-6,
        `${kind} @ ${label}: groundLayer.scale.y must be 1.0 (got ${sample.groundScaleY})`,
      );
    }

    // Measurable radial wave expansion across anticipation -> detonation -> harmonic
    assert.ok(
      sDet.waveMaxRadius > sAnt.waveMaxRadius * 1.25 && sDet.waveMaxRadius - sAnt.waveMaxRadius > 0.35,
      `${kind}: wave maxRadius must expand significantly from anticipation (${sAnt.waveMaxRadius.toFixed(3)}m) `
      + `to detonation (${sDet.waveMaxRadius.toFixed(3)}m)`,
    );
    assert.ok(
      sHarT1.waveMaxRadius > sDet.waveMaxRadius * 1.15 && sHarT1.waveMaxRadius - sDet.waveMaxRadius > 0.35,
      `${kind}: wave maxRadius must expand significantly from detonation (${sDet.waveMaxRadius.toFixed(3)}m) `
      + `to harmonic (${sHarT1.waveMaxRadius.toFixed(3)}m)`,
    );
    assert.ok(
      sHarT1.waveMaxRadius >= spec.radiusM * 0.45,
      `${kind}: harmonic wave maxRadius (${sHarT1.waveMaxRadius.toFixed(3)}m) must reach substantial combat radius (>= ${(spec.radiusM * 0.45).toFixed(2)}m)`,
    );

    // Measurable structural articulation deltas: anticipation (0.10) -> detonation (0.34)
    const antToDetDelta =
      arrayL1Delta(sAnt.groundTransforms, sDet.groundTransforms)
      + arrayL1Delta(sAnt.waveTransforms, sDet.waveTransforms)
      + arrayL1Delta(sAnt.crestTransforms, sDet.crestTransforms)
      + arrayL1Delta(sAnt.moteTransforms, sDet.moteTransforms);
    const antToDetBoxDelta =
      Math.abs(sDet.overallDiag - sAnt.overallDiag)
      + Math.abs(sDet.waveDiag - sAnt.waveDiag)
      + Math.abs(sDet.crestDiag - sAnt.crestDiag);
    assert.ok(
      antToDetDelta > 0.12 || antToDetBoxDelta > 0.12,
      `${kind}: expected measurable structural articulation from anticipation (0.10) -> detonation (0.34) `
      + `(xformL1=${antToDetDelta.toFixed(4)}, boxDelta=${antToDetBoxDelta.toFixed(4)})`,
    );

    // Measurable structural articulation deltas: detonation (0.34) -> harmonic (0.58)
    const detToHarDelta =
      arrayL1Delta(sDet.groundTransforms, sHarT1.groundTransforms)
      + arrayL1Delta(sDet.waveTransforms, sHarT1.waveTransforms)
      + arrayL1Delta(sDet.crestTransforms, sHarT1.crestTransforms)
      + arrayL1Delta(sDet.moteTransforms, sHarT1.moteTransforms);
    const detToHarBoxDelta =
      Math.abs(sHarT1.overallDiag - sDet.overallDiag)
      + Math.abs(sHarT1.waveDiag - sDet.waveDiag)
      + Math.abs(sHarT1.moteDiag - sDet.moteDiag);
    assert.ok(
      detToHarDelta > 0.10 || detToHarBoxDelta > 0.10,
      `${kind}: expected measurable structural articulation from detonation (0.34) -> harmonic (0.58) `
      + `(xformL1=${detToHarDelta.toFixed(4)}, boxDelta=${detToHarBoxDelta.toFixed(4)})`,
    );

    // Live animation during harmonic between t=1.0 and t=1.6
    assert.ok(
      sHarT2.auraTime > sHarT1.auraTime + 0.55,
      `${kind} @ harmonic (0.58): auraMat.uniforms.uTime must advance from t=1.0 (${sHarT1.auraTime.toFixed(3)}) to t=1.6 (${sHarT2.auraTime.toFixed(3)})`,
    );
    const harmonicLiveDelta = arrayL1Delta(sHarT1.pivotTransforms, sHarT2.pivotTransforms);
    assert.ok(
      harmonicLiveDelta > 0.01,
      `${kind} @ harmonic (0.58): expected live secondary motion between t=1.0 and t=1.6 (L1=${harmonicLiveDelta.toFixed(4)})`,
    );

    // Measurable structural articulation deltas & clean fadeout: harmonic (0.58) -> dissolve (0.88)
    const harToDisDelta =
      arrayL1Delta(sHarT2.groundTransforms, sDis.groundTransforms)
      + arrayL1Delta(sHarT2.waveTransforms, sDis.waveTransforms)
      + arrayL1Delta(sHarT2.crestTransforms, sDis.crestTransforms)
      + arrayL1Delta(sHarT2.moteTransforms, sDis.moteTransforms);
    const harToDisBoxDelta =
      Math.abs(sDis.overallDiag - sHarT2.overallDiag)
      + Math.abs(sDis.waveDiag - sHarT2.waveDiag)
      + Math.abs(sDis.crestDiag - sHarT2.crestDiag);
    assert.ok(
      harToDisDelta > 0.08 || harToDisBoxDelta > 0.08,
      `${kind}: expected measurable structural articulation from harmonic (0.58) -> dissolve (0.88) `
      + `(xformL1=${harToDisDelta.toFixed(4)}, boxDelta=${harToDisBoxDelta.toFixed(4)})`,
    );
    assert.ok(
      sDis.auraOpacity < 0.48,
      `${kind} @ dissolve (0.88): auraMat.uniforms.uOpacity must fade cleanly (< 0.48, got ${sDis.auraOpacity.toFixed(4)})`,
    );
    assert.ok(
      sDis.auraOpacity < sHarT1.auraOpacity * 0.60,
      `${kind} @ dissolve (0.88): auraMat.uniforms.uOpacity (${sDis.auraOpacity.toFixed(4)}) must drop below 60% of harmonic (${sHarT1.auraOpacity.toFixed(4)})`,
    );
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Suite 3 — 12-Slot Pooling (3 x 4), Oldest-Slot Recycling, Full NaN/Infinity
//           Sanitization, Natural Expiration, `clear()`, & Idempotent `dispose()`
// ============================================================================

test('ResonancePulseVfxView: 12-Slot Pooling (3 x 4), Oldest-Slot Recycling, Full NaN/Infinity Sanitization (0 Non-Finite matrixWorld Entries), Natural Expiration, clear(), & Idempotent dispose()', () => {
  const scene = new THREE.Scene();
  const view = new ResonancePulseVfxView(scene);

  assert.equal(scene.children.includes(view.group), true, 'constructor must attach view.group to scene');
  assert.equal(view.getActiveCount(), 0, 'starts with getActiveCount() === 0');
  assert.equal(view.getActiveInstances().length, 0, 'starts with getActiveInstances().length === 0');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `pooled slot "${child.name}" must start hidden`);
  }

  // Snapshot exact baseline scene-graph & GPU resource sets immediately after construction
  const baseline = snapshotPoolResources(view.group);
  assert.equal(
    baseline.rootChildCount,
    EXPECTED_TOTAL_POOL_SLOTS,
    `expected ${EXPECTED_TOTAL_POOL_SLOTS} pre-allocated pooled pulse roots (4 kinds x ${EXPECTED_POOL_PER_KIND} slots)`,
  );
  assert.ok(
    baseline.meshCount >= EXPECTED_TOTAL_POOL_SLOTS * MIN_MESHES_PER_SLOT,
    `expected rich pre-allocated sculpted pool (got ${baseline.meshCount} meshes)`,
  );
  assert.ok(baseline.geos.size > 0, 'pool must pre-allocate BufferGeometries');
  assert.ok(baseline.mats.size > 0, 'pool must pre-allocate Materials');

  const assertZeroAllocations = (stage: string): void => {
    const now = snapshotPoolResources(view.group);
    assert.equal(now.rootChildCount, baseline.rootChildCount, `${stage}: view.group.children.length must remain strictly invariant (12)`);
    assert.equal(now.sceneObjectCount, baseline.sceneObjectCount, `${stage}: total sceneObjectCount must remain strictly invariant`);
    assert.equal(now.meshCount, baseline.meshCount, `${stage}: meshCount must remain strictly invariant`);
    assert.equal(now.geos.size, baseline.geos.size, `${stage}: unique geometry count must remain strictly invariant`);
    assert.equal(now.mats.size, baseline.mats.size, `${stage}: unique material count must remain strictly invariant`);
    for (const g of now.geos) {
      assert.equal(baseline.geos.has(g), true, `${stage}: unexpected newly allocated BufferGeometry`);
    }
    for (const m of now.mats) {
      assert.equal(baseline.mats.has(m), true, `${stage}: unexpected newly allocated Material`);
    }
  };

  // 3A. Spawning 4 pulses of the same kind caps at 3 active slots & recycles the oldest slot
  const sameKindIds: number[] = [];
  for (let i = 0; i < 4; i++) {
    const id = view.spawn('solar_flare_ripple', [i * 6, 0, -i * 2], 0.35 * i, {
      scale: 0.9 + i * 0.1,
      radiusM: 7.0 + i * 1.0,
      initialProgress: 0.34,
    });
    assert.ok(id > 0, `solar spawn #${i + 1} must return positive id`);
    sameKindIds.push(id);
  }
  assert.equal(
    view.getActiveCount(),
    RESONANCE_PULSE_POOL_PER_KIND,
    'spawning 4 pulses of the same kind must cap active count at RESONANCE_PULSE_POOL_PER_KIND (3)',
  );
  const activeSolarOnly = view.getActiveInstances();
  assert.equal(activeSolarOnly.length, RESONANCE_PULSE_POOL_PER_KIND, 'getActiveInstances() must report exactly 3 active solar pulses');
  assert.equal(
    activeSolarOnly.some((inst) => inst.id === sameKindIds[0]),
    false,
    'oldest solar_flare_ripple slot (1st spawn) must be recycled on 4th spawn',
  );
  const recycledInst = activeSolarOnly.find((inst) => inst.id === sameKindIds[3]);
  assert.ok(recycledInst, '4th solar_flare_ripple spawn must be active in recycled slot');
  assert.equal(recycledInst.radiusM, 10.0, 'recycled slot must adopt 4th spawn radiusM (10.0)');

  const recycledSolarSlot0 = getSlotRoot(view, 'solar_flare_ripple', 0);
  const { pulsePivot: recycledSolarPivot0 } = getSlotHierarchy(recycledSolarSlot0, 'solar_flare_ripple', 0);
  assert.ok(
    recycledSolarSlot0.position.distanceTo(new THREE.Vector3(18, 0, -6)) < 1e-4,
    'recycled slot 0 must adopt 4th spawn ground position (18, 0, -6)',
  );
  assert.ok(
    Math.abs(recycledSolarPivot0.rotation.y - 1.05) < 1e-4,
    'recycled slot 0 must adopt 4th spawn yaw (1.05)',
  );
  assertZeroAllocations('after 4th same-kind spawn recycling');

  // 3B. Saturate ALL 12 slots (3 per kind across all 4 kinds) concurrently
  view.clear();
  const spawnedIdsByKind: Record<ResonancePulseKind, number[]> = {
    solar_flare_ripple: [],
    glacial_frost_nova: [],
    tempest_sonic_boom: [],
    nightlord_abyssal_toll: [],
  };

  for (let k = 0; k < RESONANCE_PULSE_KINDS.length; k++) {
    const kind = RESONANCE_PULSE_KINDS[k];
    for (let p = 0; p < RESONANCE_PULSE_POOL_PER_KIND; p++) {
      const origin = p === 0
        ? new THREE.Vector3(k * 16 - 24, 0, p * 14)
        : p === 1
          ? ([k * 16 - 24, 0, p * 14] as const)
          : { x: k * 16 - 24, y: 0, z: p * 14 };
      const aim: ResonancePulseAimInput = p === 0
        ? 0.35 * k
        : p === 1
          ? { x: Math.sin(0.5 * k + 0.4), y: 0, z: Math.cos(0.5 * k + 0.4) }
          : new THREE.Vector3(-0.4, 0.2, 0.9);
      const id = view.spawn(kind, origin, aim, {
        scale: 0.9 + p * 0.2,
        radiusM: getSpec(kind).radiusM + (p - 1) * 1.2,
        ...(p === 2 ? { uNorm: 0.34 } : { initialProgress: 0.14 + p * 0.24 }),
      });
      assert.ok(id > 0, `12-slot saturation spawn(${kind}, ${p}) must return positive id`);
      spawnedIdsByKind[kind].push(id);
    }
  }
  assert.equal(view.getActiveCount(), RESONANCE_PULSE_POOL_SIZE, 'all 12 pooled slots must be active concurrently');
  assert.equal(view.getActiveInstances().length, RESONANCE_PULSE_POOL_SIZE, 'getActiveInstances() must report all 12 active slots');

  // Recycle oldest slot on nightlord_abyssal_toll while all 12 slots are saturated
  const oldestNightId = spawnedIdsByKind.nightlord_abyssal_toll[0];
  const recycledNightId = view.spawn('nightlord_abyssal_toll', [-14, 0, 12], -0.92, {
    scale: 1.15,
    radiusM: 9.5,
    initialProgress: 0.34,
    colorHex: 0xffffff,
  });
  assert.ok(recycledNightId > 0 && recycledNightId !== oldestNightId, '4th nightlord spawn must recycle oldest slot with fresh id');
  assert.equal(view.getActiveCount(), RESONANCE_PULSE_POOL_SIZE, 'total active count must remain strictly capped at 12');
  const nightInstances = view.getActiveInstances().filter((inst) => inst.kind === 'nightlord_abyssal_toll');
  assert.equal(nightInstances.length, RESONANCE_PULSE_POOL_PER_KIND, 'nightlord_abyssal_toll active count must stay capped at 3');
  assert.equal(nightInstances.some((inst) => inst.id === oldestNightId), false, 'oldest nightlord slot must be recycled');
  assert.equal(nightInstances.some((inst) => inst.id === recycledNightId), true, 'new nightlord slot must be active');

  for (let step = 0; step < 4; step++) {
    view.update(0.05);
    assertAllTransformsFinite(view.group, `12-slot saturated update ${step}`);
    assertMaterialsAndHdrAudit(view.group, `12-slot saturated update ${step}`);
  }
  assertZeroAllocations('after 12-slot saturation + oldest-slot recycling + updates');

  // 3C. Full NaN / Infinity Sanitization Stress Test (0 non-finite matrixWorld entries across EVERY node!)
  view.clear();
  assert.doesNotThrow(() => {
    for (const kind of RESONANCE_PULSE_KINDS) {
      const idObj = view.spawn(
        kind,
        { x: Number.NaN, y: Number.POSITIVE_INFINITY, z: Number.NEGATIVE_INFINITY },
        { x: Number.NaN, y: Number.POSITIVE_INFINITY, z: Number.NEGATIVE_INFINITY },
        {
          scale: Number.NaN,
          radiusM: Number.NaN,
          duration: Number.POSITIVE_INFINITY,
          colorHex: Number.NaN,
          initialProgress: Number.POSITIVE_INFINITY,
          uNorm: Number.NaN,
        },
      );
      const idTuple = view.spawn(
        kind,
        [Number.NaN, -5, Number.POSITIVE_INFINITY],
        Number.NaN,
        {
          scale: Number.NEGATIVE_INFINITY,
          radiusM: Number.POSITIVE_INFINITY,
          duration: Number.NaN,
          colorHex: Number.POSITIVE_INFINITY,
          uNorm: Number.NEGATIVE_INFINITY,
        },
      );
      const idVec = view.spawn(
        kind,
        new THREE.Vector3(Number.NEGATIVE_INFINITY, Number.NaN, Number.POSITIVE_INFINITY),
        new THREE.Vector3(Number.POSITIVE_INFINITY, Number.NaN, Number.NEGATIVE_INFINITY),
        {
          scale: -10,
          radiusM: Number.NEGATIVE_INFINITY,
          duration: -3,
          initialProgress: -4,
        },
      );
      assert.ok(
        idObj > 0 && idTuple > 0 && idVec > 0,
        `${kind}: NaN/Infinity/negative sanitized spawns must still activate safely`,
      );
    }

    view.update(Number.NaN, Number.NaN);
    view.update(Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY);
    view.update(Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY);
    view.update(0.016, 1.0);
  }, 'NaN/Infinity inputs to spawn() and update() must never throw');

  assert.equal(view.getActiveCount(), RESONANCE_PULSE_POOL_SIZE, 'all 12 NaN-sanitized slots should remain active after safe update');

  // Explicitly traverse EVERY mesh & group in view.group and verify 0 non-finite matrixWorld entries
  view.group.updateMatrixWorld(true);
  let checkedMatrixElements = 0;
  let nonFiniteElements = 0;
  view.group.traverse((obj) => {
    for (let i = 0; i < 16; i++) {
      checkedMatrixElements++;
      if (!Number.isFinite(obj.matrixWorld.elements[i])) {
        nonFiniteElements++;
      }
    }
  });
  assert.ok(
    checkedMatrixElements >= RESONANCE_PULSE_POOL_SIZE * MIN_MESHES_PER_SLOT * 16,
    'must audit matrixWorld elements on every node in the 12-slot scene graph',
  );
  assert.equal(
    nonFiniteElements,
    0,
    `expected 0 non-finite matrixWorld elements after NaN/Infinity stress test (found ${nonFiniteElements})`,
  );
  assertAllTransformsFinite(view.group, 'NaN/Infinity stress test');
  assertMaterialsAndHdrAudit(view.group, 'NaN/Infinity stress test');

  for (const kind of RESONANCE_PULSE_KINDS) {
    for (let p = 0; p < RESONANCE_PULSE_POOL_PER_KIND; p++) {
      const slotRoot = getSlotRoot(view, kind, p);
      const { box } = computeVisibleWorldBounds(slotRoot, true);
      assert.equal(box.isEmpty(), false, `${kind}[${p}] NaN stress: must render valid geometry`);
      assert.ok(
        box.min.y >= MIN_GROUND_CLEARANCE_Y,
        `${kind}[${p}] NaN stress: minY (${box.min.y.toFixed(4)}) must stay >= ${MIN_GROUND_CLEARANCE_Y}`,
      );
    }
  }
  assertZeroAllocations('after full NaN/Infinity sanitization stress test');

  // 3D. Natural Expiration when age >= duration
  view.clear();
  for (const kind of RESONANCE_PULSE_KINDS) {
    const id = view.spawn(kind, [0, 0, 0], 0.15, {
      duration: 0.60,
      initialProgress: 0.50,
    });
    assert.ok(id > 0);
  }
  assert.equal(view.getActiveCount(), RESONANCE_PULSE_KINDS.length);

  // Advance 0.35s (> remaining 0.30s) in clean 0.05s increments
  advanceTime(view, 0.35, 0.05);
  assert.equal(view.getActiveCount(), 0, 'all slots must expire naturally once age >= duration');
  assert.equal(view.getActiveInstances().length, 0, 'getActiveInstances() must be empty after natural expiration');
  for (const slot of getInternalPoolSlots(view)) {
    assert.equal(slot.active, false, `expired slot "${slot.root.name}" must set active = false`);
    assert.equal(slot.root.visible, false, `expired slot "${slot.root.name}" must hide cleanly`);
  }
  assertZeroAllocations('after natural expiration');

  // 3E. clear() resets active pulses cleanly
  for (const kind of RESONANCE_PULSE_KINDS) {
    view.spawn(kind, [0, 0, 0], 0.25, { initialProgress: 0.34 });
  }
  assert.equal(view.getActiveCount(), RESONANCE_PULSE_KINDS.length);
  view.clear();
  assert.equal(view.getActiveCount(), 0, 'clear() must reset getActiveCount() to 0');
  assert.equal(view.getActiveInstances().length, 0, 'clear() must empty getActiveInstances()');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `clear() must hide pooled slot "${child.name}"`);
  }
  assertZeroAllocations('after clear()');

  // 3F. Instrumented single-pass dispose(), idempotent double dispose(), & post-dispose safety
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
  const callsAfterFirst = totalDisposeCalls;
  assert.doesNotThrow(() => view.dispose(), 'second dispose() call must be completely idempotent');

  assert.equal(scene.children.includes(view.group), false, 'dispose() must detach view.group from scene');
  assert.equal(scene.children.length, 0, 'scene.children must be empty after dispose()');
  assert.equal(view.getActiveCount(), 0, 'getActiveCount() must be 0 after dispose()');
  assert.equal(disposedGeos.size, baseline.geos.size, 'dispose() must dispose every pooled geometry');
  assert.equal(disposedMats.size, baseline.mats.size, 'dispose() must dispose every pooled material');
  assert.equal(totalDisposeCalls, callsAfterFirst, 'second dispose() must be a strict no-op');

  // Post-dispose API calls must be safe no-ops and spawn() must return -1
  assert.equal(
    view.spawn('solar_flare_ripple', new THREE.Vector3(0, 0, 0)),
    -1,
    'spawn() after dispose() must return -1',
  );
  assert.equal(
    view.spawn('nightlord_abyssal_toll', [0, 0, 0], 0.5, { colorHex: 0xffffff, initialProgress: 0.34, radiusM: 9.0 }),
    -1,
    'spawn() with opts after dispose() must return -1',
  );
  assert.doesNotThrow(() => view.update(0.05), 'update() after dispose() must not throw');
  assert.doesNotThrow(() => view.clear(), 'clear() after dispose() must not throw');
  assert.equal(view.getActiveCount(), 0, 'getActiveCount() remains 0 after post-dispose calls');
  assert.equal(scene.children.length, 0, 'scene.children remains empty after post-dispose calls');
});
