// Milestone B39: Unit tests for Pooled, Zero-Allocation Sculpted 3D Elemental
// Aegis-Ward Domes & Parry Sanctuaries VFX (`src/render/aegisDomeVfx.ts`).
// 1. C39 1:1 Parity & Static/Runtime AAA Craft Audit across ALL 12 pool slots (`3 x 4`)
//    + standalone `createAegisDomeModel(kind, options?)` (exact C39 kind list & radiusM
//    values, nightlord_eclipse_sanctum maxShellAlpha <= 0.34 on spec & runtime uMaxAlpha,
//    zero BoxGeometry/BoxBufferGeometry, zero AdditiveBlending, NormalBlending enforced,
//    Math.pow(..., 2.2) sRGB-to-linear decoding, AEGIS_DOME_MAX_HDR === 1.80,
//    rotation.order = 'YXZ', grazing-Fresnel DOME_AURA_FRAG with min(col, vec3(1.68)),
//    fbm3, fresnel, uMaxAlpha & zero crossing-sine polka-dots, 0 unnamed nodes,
//    HDR <= 1.80, finite vertex color luminance <= 0.642 & world-space top-cap <= 0.65,
//    >= 18 sculpted named meshes/slot across all 4 layers)
// 2. Exact 'YXZ' Aim Alignment (< 0.01 deg drift for scalar yaw AND {x,y,z} / [x,y,z] /
//    THREE.Vector3 3D forward vectors), Strict Ground Clearance (minY >= 0.01 across 25
//    samples u in [0.01, 0.99] AND extreme scale x radiusM matrix with groundLayer.scale.y === 1.0),
//    & 4-Stage Ward Choreography (`deploy -> bastion_hold -> deflection_pulse -> dissolve`,
//    uDeflectWave > 0.05 during deflection_pulse and === 0 outside, measurable deployment rise,
//    deflection pulse flare, consecutive-stage structural deltas, live bastion_hold orbit/rotation
//    motion t = 1.0 -> 1.6, & clean dissolve fadeout)
// 3. Zero-Allocation 12-Slot Pooling (`3 x 4`), Oldest-Slot Recycling (4th same-kind caps at 3),
//    Full NaN/Infinity Sanitization Stress Test (0 non-finite matrixWorld entries + minY >= 0.01),
//    Natural Expiration (`age >= duration`), `clear()`, & Idempotent `dispose()`
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  AEGIS_DOME_KINDS,
  AEGIS_DOME_MAX_HDR,
  AEGIS_DOME_POOL_PER_KIND,
  AEGIS_DOME_POOL_SIZE,
  AEGIS_DOME_SPECS,
  AegisDomeVfxView,
  createAegisDomeModel,
  srgbHexToLinear,
  type AegisDomeAimInput,
  type AegisDomeKind,
  type AegisDomeSpec,
  type AegisDomeStage,
} from '../../src/render/aegisDomeVfx';

const EXPECTED_KINDS: readonly AegisDomeKind[] = [
  'solar_bastion_dome',
  'glacial_prism_aegis',
  'tempest_vortex_barrier',
  'nightlord_eclipse_sanctum',
];

const EXPECTED_RADIUS_BY_KIND: Readonly<Record<AegisDomeKind, number>> = {
  solar_bastion_dome: 5.5,
  glacial_prism_aegis: 5.0,
  tempest_vortex_barrier: 6.0,
  nightlord_eclipse_sanctum: 6.5,
};

const EXPECTED_POOL_PER_KIND = 3;
const EXPECTED_TOTAL_POOL_SLOTS = EXPECTED_KINDS.length * EXPECTED_POOL_PER_KIND; // 12
const NIGHTLORD_MAX_SHELL_ALPHA = 0.34;
const SPEC_HDR_LIMIT = 1.68 + 1e-6;
const RUNTIME_HDR_LIMIT = AEGIS_DOME_MAX_HDR + 1e-5; // 1.80001
const VERTEX_LUM_LIMIT = 0.6421; // strictly <= 0.642 linear luminance
const WORLD_TOPCAP_LUM_LIMIT = 0.6501; // strictly <= 0.65 world-space top-cap luminance
const MIN_GROUND_CLEARANCE_Y = 0.01;
const MIN_MESHES_PER_SLOT = 18;
const MAX_AIM_DRIFT_DEG = 0.01;

// 25 evenly-spaced progress samples spanning deploy, bastion_hold, deflection_pulse, and dissolve
const GROUND_SWEEP_US: readonly number[] = Array.from(
  { length: 25 },
  (_, i) => +(0.01 + (i / 24) * 0.98).toFixed(4),
);

const SPEC_BY_KIND = new Map<AegisDomeKind, AegisDomeSpec>(
  AEGIS_DOME_SPECS.map((s) => [s.key, s]),
);

interface InternalPoolSlotRef {
  readonly kind: AegisDomeKind;
  readonly slotIndex: number;
  readonly active: boolean;
  readonly root: THREE.Group;
  readonly domePivot: THREE.Group;
  readonly groundLayer: THREE.Group;
  readonly frameLayer: THREE.Group;
  readonly shellLayer: THREE.Group;
  readonly orbitLayer: THREE.Group;
  readonly auraMat: THREE.ShaderMaterial;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
}

function getInternalPoolSlots(view: AegisDomeVfxView): readonly InternalPoolSlotRef[] {
  const slots = (view as unknown as { slots?: readonly InternalPoolSlotRef[] }).slots;
  assert.ok(
    Array.isArray(slots) && slots.length === EXPECTED_TOTAL_POOL_SLOTS,
    `expected ${EXPECTED_TOTAL_POOL_SLOTS} pre-allocated internal pool slots`,
  );
  return slots;
}

function getInternalPoolSlot(
  view: AegisDomeVfxView,
  kind: AegisDomeKind,
  slotIndex: number,
): InternalPoolSlotRef {
  const slot = getInternalPoolSlots(view).find((s) => s.kind === kind && s.slotIndex === slotIndex);
  assert.ok(slot, `missing internal pool slot for "${kind}"[${slotIndex}]`);
  return slot;
}

function getSpec(kind: AegisDomeKind): AegisDomeSpec {
  const spec = SPEC_BY_KIND.get(kind);
  assert.ok(spec, `AEGIS_DOME_SPECS missing spec for "${kind}"`);
  return spec;
}

function expectedStageForU(u: number): AegisDomeStage {
  if (u < 0.18) return 'deploy';
  if (u < 0.52) return 'bastion_hold';
  if (u < 0.76) return 'deflection_pulse';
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

function getSlotRoot(view: AegisDomeVfxView, kind: AegisDomeKind, slotIndex = 0): THREE.Group {
  const root = view.group.getObjectByName(`aegis_dome_${kind}_${slotIndex}`);
  assert.ok(root instanceof THREE.Group, `missing pooled slot root "aegis_dome_${kind}_${slotIndex}"`);
  return root;
}

function findSingleActiveSlot(
  view: AegisDomeVfxView,
  kind: AegisDomeKind,
): { root: THREE.Group; slotIndex: number; slot: InternalPoolSlotRef } {
  const prefix = `aegis_dome_${kind}_`;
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
  kind: AegisDomeKind,
  slotIndex: number,
): {
  domePivot: THREE.Group;
  groundLayer: THREE.Group;
  frameLayer: THREE.Group;
  shellLayer: THREE.Group;
  orbitLayer: THREE.Group;
} {
  const domePivot = slotRoot.getObjectByName(`aegis_dome_pivot_${kind}_${slotIndex}`);
  const groundLayer = slotRoot.getObjectByName(`aegis_dome_ground_${kind}_${slotIndex}`);
  const frameLayer = slotRoot.getObjectByName(`aegis_dome_frame_${kind}_${slotIndex}`);
  const shellLayer = slotRoot.getObjectByName(`aegis_dome_shell_${kind}_${slotIndex}`);
  const orbitLayer = slotRoot.getObjectByName(`aegis_dome_orbit_${kind}_${slotIndex}`);
  assert.ok(domePivot instanceof THREE.Group, `missing domePivot for ${slotRoot.name}`);
  assert.ok(groundLayer instanceof THREE.Group, `missing groundLayer for ${slotRoot.name}`);
  assert.ok(frameLayer instanceof THREE.Group, `missing frameLayer for ${slotRoot.name}`);
  assert.ok(shellLayer instanceof THREE.Group, `missing shellLayer for ${slotRoot.name}`);
  assert.ok(orbitLayer instanceof THREE.Group, `missing orbitLayer for ${slotRoot.name}`);
  return { domePivot, groundLayer, frameLayer, shellLayer, orbitLayer };
}

function getSlotAuraMaterial(slotRoot: THREE.Group, kind: AegisDomeKind): THREE.ShaderMaterial {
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

function advanceTime(view: AegisDomeVfxView, totalDt: number, stepDt = 0.05): void {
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
            `${context}: "${obj.name || obj.type}" material.color.${ch}=${val.toFixed(4)} exceeds HDR limit ${AEGIS_DOME_MAX_HDR}`,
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
        for (const reqScalar of ['uTime', 'uOpacity', 'uSurge', 'uDeflectWave', 'uMaxAlpha'] as const) {
          const u = mat.uniforms?.[reqScalar];
          assert.ok(
            typeof u?.value === 'number' && Number.isFinite(u.value),
            `${context}: "${obj.name || obj.type}" ShaderMaterial missing finite scalar uniform "${reqScalar}"`,
          );
        }
        if (mat.uniforms) {
          for (const [uName, uniform] of Object.entries(mat.uniforms)) {
            const v = uniform?.value;
            if (v instanceof THREE.Color) {
              for (const [ch, val] of [['r', v.r], ['g', v.g], ['b', v.b]] as const) {
                assert.ok(
                  Number.isFinite(val) && val >= -1e-4 && val <= RUNTIME_HDR_LIMIT,
                  `${context}: "${obj.name || obj.type}" ShaderMaterial uniform ${uName}.${ch}=${val.toFixed(4)} exceeds HDR limit ${AEGIS_DOME_MAX_HDR}`,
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
  assert.ok(match && match[1].length > 50, `aegisDomeVfx.ts must define ${constName} GLSL shader`);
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
  assert.match(fragCodeOnly, /\buMaxAlpha\b/, `${constName} must enforce per-archetype uMaxAlpha ceiling`);
  assert.match(
    fragCodeOnly,
    /min\s*\(\s*col\s*,\s*vec3\s*\(\s*1\.68\s*\)\s*\)/,
    `${constName} must explicitly clamp HDR output via min(col, vec3(1.68))`,
  );
}

// ============================================================================
// Suite 1 — C39 1:1 Parity & Static/Runtime AAA Craft Audit across ALL 12 Pool
//           Slots + Standalone `createAegisDomeModel`
// ============================================================================

test('AegisDomeVfxView: C39 1:1 Parity & Static/Runtime AAA Craft Audit across ALL 12 Pool Slots + Standalone createAegisDomeModel (Nightlord maxShellAlpha <= 0.34, Zero BoxGeometry/AdditiveBlending/Polka-Dots, NormalBlending, Math.pow sRGB-to-Linear, HDR <= 1.80, Lum <= 0.642/0.65, 0 Unnamed Nodes, >= 18 Sculpted Meshes/Slot)', () => {
  // 1A. Exact 1:1 C39 Parity: AEGIS_DOME_KINDS, AEGIS_DOME_SPECS radiusM values, & nightlord maxShellAlpha <= 0.34
  assert.equal(AEGIS_DOME_MAX_HDR, 1.80, 'AEGIS_DOME_MAX_HDR must equal 1.80');
  assert.equal(AEGIS_DOME_POOL_PER_KIND, EXPECTED_POOL_PER_KIND, 'AEGIS_DOME_POOL_PER_KIND must equal 3');
  assert.equal(AEGIS_DOME_POOL_SIZE, EXPECTED_TOTAL_POOL_SLOTS, 'AEGIS_DOME_POOL_SIZE must equal 12 (3 x 4)');
  assert.deepEqual(
    [...AEGIS_DOME_KINDS],
    [...EXPECTED_KINDS],
    'AEGIS_DOME_KINDS must match exact C39 4-archetype list',
  );
  assert.equal(AEGIS_DOME_SPECS.length, 4, 'AEGIS_DOME_SPECS must contain all 4 specs');
  assert.deepEqual(
    AEGIS_DOME_SPECS.map((s) => s.key),
    [...EXPECTED_KINDS],
    'AEGIS_DOME_SPECS keys must match AEGIS_DOME_KINDS',
  );
  assert.deepEqual(
    AEGIS_DOME_SPECS.map((s) => s.id),
    [...EXPECTED_KINDS],
    'AEGIS_DOME_SPECS ids must match AEGIS_DOME_KINDS',
  );

  for (const spec of AEGIS_DOME_SPECS) {
    assert.equal(
      spec.radiusM,
      EXPECTED_RADIUS_BY_KIND[spec.key],
      `${spec.key}: C39 radiusM parity mismatch (expected ${EXPECTED_RADIUS_BY_KIND[spec.key]}, got ${spec.radiusM})`,
    );
    assert.ok(spec.label.length > 0, `${spec.key}: spec.label must be non-empty`);
    assert.ok(spec.elementLabel.length > 0, `${spec.key}: spec.elementLabel must be non-empty`);
    assert.ok(spec.subtitle.length > 0, `${spec.key}: spec.subtitle must be non-empty`);
    assert.ok(spec.defaultDuration >= 2.0, `${spec.key}: defaultDuration must be >= 2.0s`);
    assert.ok(spec.defaultScale > 0, `${spec.key}: defaultScale must be > 0`);
    assert.ok(
      Number.isFinite(spec.maxShellAlpha) && spec.maxShellAlpha > 0 && spec.maxShellAlpha <= 0.72,
      `${spec.key}: maxShellAlpha (${spec.maxShellAlpha}) must be finite and strictly in (0..0.72]`,
    );
    if (spec.key === 'nightlord_eclipse_sanctum') {
      assert.ok(
        spec.maxShellAlpha <= NIGHTLORD_MAX_SHELL_ALPHA + 1e-6,
        `nightlord_eclipse_sanctum: spec.maxShellAlpha (${spec.maxShellAlpha}) must be <= ${NIGHTLORD_MAX_SHELL_ALPHA}`,
      );
    }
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

  // 1B. Comment-stripped static source audit on src/render/aegisDomeVfx.ts
  const srcPath = path.resolve(process.cwd(), 'src/render/aegisDomeVfx.ts');
  const srcText = fs.readFileSync(srcPath, 'utf8');
  const codeOnly = srcText
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

  assert.equal(/\bBoxGeometry\b/.test(codeOnly), false, 'aegisDomeVfx.ts must contain ZERO BoxGeometry occurrences');
  assert.equal(/\bBoxBufferGeometry\b/.test(codeOnly), false, 'aegisDomeVfx.ts must contain ZERO BoxBufferGeometry occurrences');
  assert.equal(/\bAdditiveBlending\b/.test(codeOnly), false, 'aegisDomeVfx.ts must contain ZERO AdditiveBlending occurrences');
  assert.match(
    codeOnly,
    /\bNormalBlending\b/,
    'aegisDomeVfx.ts must explicitly enforce THREE.NormalBlending',
  );
  assert.match(
    codeOnly,
    /Math\.pow\(.+?,\s*2\.2\)/,
    'aegisDomeVfx.ts must perform explicit Math.pow(..., 2.2) sRGB-to-linear decoding',
  );
  assert.match(
    codeOnly,
    /\bAEGIS_DOME_MAX_HDR\s*=\s*1\.80?\b/,
    'aegisDomeVfx.ts must define AEGIS_DOME_MAX_HDR = 1.80',
  );
  assert.match(
    codeOnly,
    /rotation\.order\s*=\s*['"]YXZ['"]/,
    'aegisDomeVfx.ts must explicitly set rotation.order = "YXZ"',
  );

  // Extract DOME_AURA_FRAG and verify grazing-Fresnel + min(col, vec3(1.68)) + fbm3 + uMaxAlpha + zero crossing-sine polka-dots
  auditFragmentShaderCleanliness(srcText, 'DOME_AURA_FRAG');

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

  // 1D. Audit standalone createAegisDomeModel(kind, options?) for all 4 archetypes
  //     (default options + custom options + idempotent dispose)
  const mountScene = new THREE.Scene();
  const standaloneConfigs = [
    { label: 'default', opts: undefined },
    {
      label: 'custom options (progress=0.64, radiusM=7.5, scale=1.15, colorHex=0xffffff)',
      opts: { progress: 0.64, radiusM: 7.5, scale: 1.15, colorHex: 0xffffff, yaw: 0.42, time: 1.5 },
    },
  ] as const;

  for (const kind of AEGIS_DOME_KINDS) {
    for (const cfg of standaloneConfigs) {
      const model = createAegisDomeModel(kind, cfg.opts);
      mountScene.add(model.root);
      assert.equal(model.kind, kind, `${kind} (${cfg.label}): standalone model.kind mismatch`);
      assert.equal(model.spec.key, kind, `${kind} (${cfg.label}): standalone model.spec.key mismatch`);
      assert.equal(model.root.visible, true, `${kind} (${cfg.label}): standalone model.root must be visible`);
      assert.equal(
        model.domePivot.rotation.order,
        'YXZ',
        `${kind} (${cfg.label}): standalone domePivot.rotation.order must be 'YXZ'`,
      );
      assert.equal(
        model.auraMat.blending,
        THREE.NormalBlending,
        `${kind} (${cfg.label}): standalone auraMat must use NormalBlending`,
      );
      if (kind === 'nightlord_eclipse_sanctum') {
        const uMax = model.auraMat.uniforms.uMaxAlpha.value as number;
        assert.ok(
          uMax <= NIGHTLORD_MAX_SHELL_ALPHA + 1e-6,
          `nightlord_eclipse_sanctum (${cfg.label}): standalone auraMat.uniforms.uMaxAlpha (${uMax}) must be <= ${NIGHTLORD_MAX_SHELL_ALPHA}`,
        );
      }
      assertZeroUnnamedNodes(model.root, `standalone createAegisDomeModel(${kind}, ${cfg.label})`);

      const modelMeshes = collectMeshes(model.root);
      assert.ok(
        modelMeshes.length >= MIN_MESHES_PER_SLOT,
        `${kind} (${cfg.label}): standalone model must have >= ${MIN_MESHES_PER_SLOT} sculpted named meshes (got ${modelMeshes.length})`,
      );
      assert.ok(collectMeshes(model.groundLayer).length >= 1, `${kind} (${cfg.label}): standalone groundLayer must contain sculpted meshes`);
      assert.ok(collectMeshes(model.frameLayer).length >= 1, `${kind} (${cfg.label}): standalone frameLayer must contain sculpted meshes`);
      assert.ok(collectMeshes(model.shellLayer).length >= 1, `${kind} (${cfg.label}): standalone shellLayer must contain sculpted meshes`);
      assert.ok(collectMeshes(model.orbitLayer).length >= 1, `${kind} (${cfg.label}): standalone orbitLayer must contain sculpted meshes`);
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
  const view = new AegisDomeVfxView(scene);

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

  // Verify >= 18 sculpted named meshes, YXZ pivot, all 4 layers, auraMat, & nightlord uMaxAlpha on EVERY slot
  for (const kind of AEGIS_DOME_KINDS) {
    for (let p = 0; p < AEGIS_DOME_POOL_PER_KIND; p++) {
      const slotRoot = getSlotRoot(view, kind, p);
      const { domePivot, groundLayer, frameLayer, shellLayer, orbitLayer } = getSlotHierarchy(slotRoot, kind, p);
      assert.equal(domePivot.rotation.order, 'YXZ', `${kind}[${p}]: domePivot.rotation.order must be 'YXZ'`);

      const slotMeshes = collectMeshes(slotRoot);
      assert.ok(
        slotMeshes.length >= MIN_MESHES_PER_SLOT,
        `${kind}[${p}]: expected >= ${MIN_MESHES_PER_SLOT} sculpted named meshes per slot (got ${slotMeshes.length})`,
      );
      assert.ok(collectMeshes(groundLayer).length >= 1, `${kind}[${p}]: groundLayer must contain sculpted geometry`);
      assert.ok(collectMeshes(frameLayer).length >= 1, `${kind}[${p}]: frameLayer must contain sculpted geometry`);
      assert.ok(collectMeshes(shellLayer).length >= 1, `${kind}[${p}]: shellLayer must contain sculpted geometry`);
      assert.ok(collectMeshes(orbitLayer).length >= 1, `${kind}[${p}]: orbitLayer must contain sculpted geometry`);

      const auraMat = getSlotAuraMaterial(slotRoot, kind);
      assert.equal(auraMat.blending, THREE.NormalBlending, `${kind}[${p}]: auraMat must use NormalBlending`);
      if (kind === 'nightlord_eclipse_sanctum') {
        const uMax = auraMat.uniforms.uMaxAlpha.value as number;
        assert.ok(
          uMax <= NIGHTLORD_MAX_SHELL_ALPHA + 1e-6,
          `nightlord_eclipse_sanctum[${p}]: initial auraMat.uniforms.uMaxAlpha (${uMax}) must be <= ${NIGHTLORD_MAX_SHELL_ALPHA}`,
        );
      }
    }
  }

  // Exercise ALL 12 slots simultaneously across deploy (0.09), bastion_hold (0.36),
  // deflection_pulse (0.64), and dissolve (0.88) under both default palette and 0xffffff tint override
  const auditYaws: readonly number[] = [0.0, 0.85, -1.42, 2.35];
  const auditConfigs: Array<{ label: string; initialProgress: number; colorHex?: number }> = [
    { label: 'deploy (0.09, default)', initialProgress: 0.09 },
    { label: 'bastion_hold (0.36, default)', initialProgress: 0.36 },
    { label: 'deflection_pulse (0.64, default)', initialProgress: 0.64 },
    { label: 'dissolve (0.88, default)', initialProgress: 0.88 },
    { label: 'deploy (0.09, 0xffffff override)', initialProgress: 0.09, colorHex: 0xffffff },
    { label: 'bastion_hold (0.36, 0xffffff override)', initialProgress: 0.36, colorHex: 0xffffff },
    { label: 'deflection_pulse (0.64, 0xffffff override)', initialProgress: 0.64, colorHex: 0xffffff },
    { label: 'dissolve (0.88, 0xffffff override)', initialProgress: 0.88, colorHex: 0xffffff },
  ];

  for (const cfg of auditConfigs) {
    view.clear();
    for (let k = 0; k < AEGIS_DOME_KINDS.length; k++) {
      const kind = AEGIS_DOME_KINDS[k];
      for (let p = 0; p < AEGIS_DOME_POOL_PER_KIND; p++) {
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

    for (let p = 0; p < AEGIS_DOME_POOL_PER_KIND; p++) {
      const nightSlot = getInternalPoolSlot(view, 'nightlord_eclipse_sanctum', p);
      const uMax = nightSlot.auraMat.uniforms.uMaxAlpha.value as number;
      assert.ok(
        uMax <= NIGHTLORD_MAX_SHELL_ALPHA + 1e-6,
        `${cfg.label}: nightlord_eclipse_sanctum[${p}] runtime uMaxAlpha (${uMax}) must stay <= ${NIGHTLORD_MAX_SHELL_ALPHA}`,
      );
    }
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Suite 2 — Exact 'YXZ' Aim Alignment (< 0.01 deg), Ground Clearance
//           (minY >= 0.01 across u in [0.01, 0.99] + extreme scale x radiusM),
//           & 4-Stage Ward Choreography
// ============================================================================

test('AegisDomeVfxView: Exact YXZ Aim Alignment (< 0.01 deg for Scalar Yaw & 3D Forward Vectors), Ground Clearance (minY >= 0.01 across 25 u samples & Extreme scale x radiusM with groundLayer.scale.y === 1.0), & 4-Stage Ward Choreography (deploy -> bastion_hold -> deflection_pulse -> dissolve, uDeflectWave, rise/flare, live orbit motion, clean fadeout)', () => {
  const scene = new THREE.Scene();
  const view = new AegisDomeVfxView(scene);

  // 2A. Exact 'YXZ' Aim Alignment (< 0.01 deg drift) for BOTH scalar yaw AND 3D forward vectors
  const aimCases: ReadonlyArray<{
    readonly label: string;
    readonly input: AegisDomeAimInput;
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

  for (const kind of AEGIS_DOME_KINDS) {
    for (const c of aimCases) {
      view.clear();
      const id = view.spawn(kind, [2.5, 0, -1.75], c.input, {
        scale: 1.0,
        initialProgress: 0.36,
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
      const { domePivot } = getSlotHierarchy(root, kind, slotIndex);
      assert.equal(domePivot.rotation.order, 'YXZ', `${kind}: domePivot.rotation.order must be 'YXZ'`);
      assert.ok(
        Math.abs(domePivot.rotation.y - c.expectedYaw) < 1e-5,
        `${kind} (${c.label}): domePivot.rotation.y (${domePivot.rotation.y}) != expected (${c.expectedYaw})`,
      );
      assert.ok(Math.abs(domePivot.rotation.x) < 1e-6, `${kind} (${c.label}): domePivot.rotation.x must remain 0`);
      assert.ok(Math.abs(domePivot.rotation.z) < 1e-6, `${kind} (${c.label}): domePivot.rotation.z must remain 0`);

      root.updateMatrixWorld(true);
      _p0.set(0, 0, 0).applyMatrix4(domePivot.matrixWorld);
      _p1.set(0, 0, 1).applyMatrix4(domePivot.matrixWorld);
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
  const extremeStageUs: readonly number[] = [0.09, 0.36, 0.64, 0.88];

  for (const kind of AEGIS_DOME_KINDS) {
    const spec = getSpec(kind);
    const seenStages = new Set<AegisDomeStage>();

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
      ['bastion_hold', 'deflection_pulse', 'deploy', 'dissolve'],
      `${kind}: 25-sample sweep must visit all 4 ward lifecycle stages`,
    );

    // Extreme scale ([0.45, 1.0, 2.0]) x radiusM ([3.5, spec.radiusM, 10.0]) matrix
    const extremeRadii: readonly number[] = [3.5, spec.radiusM, 10.0];
    for (const scale of extremeScales) {
      for (const radiusM of extremeRadii) {
        for (const u of extremeStageUs) {
          view.clear();
          const id = view.spawn(kind, [0, 0, 0], 0.35, {
            scale,
            radiusM,
            initialProgress: u,
          });
          assert.ok(
            id > 0,
            `${kind} (scale=${scale}, radiusM=${radiusM}, u=${u}): spawn must succeed`,
          );
          view.update(0, 1.25);

          const inst = view.getActiveInstances()[0];
          assert.ok(
            inst,
            `${kind} (scale=${scale}, radiusM=${radiusM}, u=${u}): missing active instance`,
          );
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

  // 2C. 4-Stage Ward Choreography (`deploy` 0.09 -> `bastion_hold` 0.36 -> `deflection_pulse` 0.64 -> `dissolve` 0.88),
  //     uDeflectWave activation/zeroing, measurable deployment rise & deflection pulse flare,
  //     radiusM override scaling, consecutive-stage structural articulation deltas,
  //     live bastion_hold orbit/rotation motion (t = 1.0 -> 1.6), & clean dissolve fadeout
  const sizeTmp = new THREE.Vector3();

  for (const kind of AEGIS_DOME_KINDS) {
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
      const { domePivot, groundLayer, frameLayer, shellLayer, orbitLayer } = getSlotHierarchy(root, kind, slotIndex);
      const auraMat = getSlotAuraMaterial(root, kind);

      const overallBounds = computeVisibleWorldBounds(root, true, 0, 0);
      overallBounds.box.getSize(sizeTmp);
      const overallDiag = overallBounds.box.isEmpty() ? 0 : sizeTmp.length();
      const overallMaxY = overallBounds.box.isEmpty() ? 0 : overallBounds.box.max.y;

      const frameBounds = computeVisibleWorldBounds(frameLayer, true, 0, 0);
      frameBounds.box.getSize(sizeTmp);
      const frameDiag = frameBounds.box.isEmpty() ? 0 : sizeTmp.length();
      const frameMaxY = frameBounds.box.isEmpty() ? 0 : frameBounds.box.max.y;

      const shellBounds = computeVisibleWorldBounds(shellLayer, true, 0, 0);
      shellBounds.box.getSize(sizeTmp);
      const shellDiag = shellBounds.box.isEmpty() ? 0 : sizeTmp.length();

      const orbitBounds = computeVisibleWorldBounds(orbitLayer, true, 0, 0);
      orbitBounds.box.getSize(sizeTmp);
      const orbitDiag = orbitBounds.box.isEmpty() ? 0 : sizeTmp.length();

      return {
        stage: inst.stage,
        radiusM: inst.radiusM,
        groundScaleY: groundLayer.scale.y,
        overallMaxRadius: overallBounds.maxRadius,
        frameMaxRadius: frameBounds.maxRadius,
        shellMaxRadius: shellBounds.maxRadius,
        orbitMaxRadius: orbitBounds.maxRadius,
        overallMaxY,
        frameMaxY,
        overallDiag,
        frameDiag,
        shellDiag,
        orbitDiag,
        groundTransforms: recordLocalTransforms(groundLayer),
        frameTransforms: recordLocalTransforms(frameLayer),
        shellTransforms: recordLocalTransforms(shellLayer),
        orbitTransforms: recordLocalTransforms(orbitLayer),
        pivotTransforms: recordLocalTransforms(domePivot),
        auraTime: auraMat.uniforms.uTime.value as number,
        auraOpacity: auraMat.uniforms.uOpacity.value as number,
        auraDeflectWave: auraMat.uniforms.uDeflectWave.value as number,
        auraMaxAlpha: auraMat.uniforms.uMaxAlpha.value as number,
      };
    };

    const sDepEarly = sampleAt(0.02, 0.85);
    const sDep = sampleAt(0.09, 1.0);
    const sHoldT1 = sampleAt(0.36, 1.0);
    const sHoldT2 = sampleAt(0.36, 1.6);
    const sDeflect = sampleAt(0.64, 1.35);
    const sDis = sampleAt(0.88, 1.75);

    // Accurate stage reporting & radiusM parity across all 4 ward stages
    assert.equal(sDepEarly.stage, 'deploy', `${kind} @ u=0.02 must report stage 'deploy'`);
    assert.equal(sDep.stage, 'deploy', `${kind} @ u=0.09 must report stage 'deploy'`);
    assert.equal(sHoldT1.stage, 'bastion_hold', `${kind} @ u=0.36 must report stage 'bastion_hold'`);
    assert.equal(sDeflect.stage, 'deflection_pulse', `${kind} @ u=0.64 must report stage 'deflection_pulse'`);
    assert.equal(sDis.stage, 'dissolve', `${kind} @ u=0.88 must report stage 'dissolve'`);
    assert.equal(sDep.radiusM, spec.radiusM, `${kind}: deploy radiusM must match spec`);
    assert.equal(sHoldT1.radiusM, spec.radiusM, `${kind}: bastion_hold radiusM must match spec`);
    assert.equal(sDeflect.radiusM, spec.radiusM, `${kind}: deflection_pulse radiusM must match spec`);
    assert.equal(sDis.radiusM, spec.radiusM, `${kind}: dissolve radiusM must match spec`);

    // Verify uDeflectWave > 0.05 during deflection_pulse (0.64) and === 0 strictly outside deflection_pulse
    assert.ok(
      sDeflect.auraDeflectWave > 0.05 && sDeflect.auraDeflectWave <= 1.0,
      `${kind} @ deflection_pulse (0.64): auraMat.uniforms.uDeflectWave (${sDeflect.auraDeflectWave.toFixed(4)}) must be > 0.05`,
    );
    assert.equal(
      sDepEarly.auraDeflectWave,
      0,
      `${kind} @ deploy (0.02): auraMat.uniforms.uDeflectWave must be 0 outside deflection_pulse`,
    );
    assert.equal(
      sDep.auraDeflectWave,
      0,
      `${kind} @ deploy (0.09): auraMat.uniforms.uDeflectWave must be 0 outside deflection_pulse`,
    );
    assert.equal(
      sHoldT1.auraDeflectWave,
      0,
      `${kind} @ bastion_hold (0.36): auraMat.uniforms.uDeflectWave must be 0 outside deflection_pulse`,
    );
    assert.equal(
      sDis.auraDeflectWave,
      0,
      `${kind} @ dissolve (0.88): auraMat.uniforms.uDeflectWave must be 0 outside deflection_pulse`,
    );

    // Custom radiusM override accurately reported & scales dome extent
    const sHoldSmallR = sampleAt(0.36, 1.25, 3.5);
    const sHoldLargeR = sampleAt(0.36, 1.25, 9.5);
    assert.equal(sHoldSmallR.radiusM, 3.5, `${kind}: custom radiusM=3.5 must be reported on instance`);
    assert.equal(sHoldLargeR.radiusM, 9.5, `${kind}: custom radiusM=9.5 must be reported on instance`);
    assert.ok(
      sHoldLargeR.overallMaxRadius > sHoldSmallR.overallMaxRadius * 1.40,
      `${kind}: dome radial extent must scale with radiusM override `
      + `(radiusM=3.5 -> ${sHoldSmallR.overallMaxRadius.toFixed(3)}m, radiusM=9.5 -> ${sHoldLargeR.overallMaxRadius.toFixed(3)}m)`,
    );

    // groundLayer.scale.y === 1.0 strictly across every stage
    for (const [label, sample] of [
      ['deploy (0.09)', sDep],
      ['bastion_hold (0.36)', sHoldT1],
      ['deflection_pulse (0.64)', sDeflect],
      ['dissolve (0.88)', sDis],
    ] as const) {
      assert.ok(
        Math.abs(sample.groundScaleY - 1.0) < 1e-6,
        `${kind} @ ${label}: groundLayer.scale.y must be 1.0 (got ${sample.groundScaleY})`,
      );
    }

    // Measurable deployment rise from early deploy (0.02) -> bastion_hold (0.36)
    assert.ok(
      sHoldT1.overallMaxY > sDepEarly.overallMaxY * 1.25 && sHoldT1.overallMaxY - sDepEarly.overallMaxY > 0.60,
      `${kind}: dome overall height must rise significantly from deploy (u=0.02: ${sDepEarly.overallMaxY.toFixed(3)}m) `
      + `to bastion_hold (u=0.36: ${sHoldT1.overallMaxY.toFixed(3)}m)`,
    );
    assert.ok(
      sHoldT1.overallMaxRadius > sDepEarly.overallMaxRadius * 1.20 && sHoldT1.overallMaxRadius - sDepEarly.overallMaxRadius > 0.60,
      `${kind}: dome overall maxRadius must expand significantly from deploy (u=0.02: ${sDepEarly.overallMaxRadius.toFixed(3)}m) `
      + `to bastion_hold (u=0.36: ${sHoldT1.overallMaxRadius.toFixed(3)}m)`,
    );
    assert.ok(
      sHoldT1.overallMaxRadius >= spec.radiusM * 0.45,
      `${kind}: bastion_hold dome maxRadius (${sHoldT1.overallMaxRadius.toFixed(3)}m) must reach substantial ward radius (>= ${(spec.radiusM * 0.45).toFixed(2)}m)`,
    );

    // Measurable structural articulation deltas: deploy (0.09) -> bastion_hold (0.36)
    const depToHoldDelta =
      arrayL1Delta(sDep.groundTransforms, sHoldT1.groundTransforms)
      + arrayL1Delta(sDep.frameTransforms, sHoldT1.frameTransforms)
      + arrayL1Delta(sDep.shellTransforms, sHoldT1.shellTransforms)
      + arrayL1Delta(sDep.orbitTransforms, sHoldT1.orbitTransforms);
    const depToHoldBoxDelta =
      Math.abs(sHoldT1.overallDiag - sDep.overallDiag)
      + Math.abs(sHoldT1.frameDiag - sDep.frameDiag)
      + Math.abs(sHoldT1.shellDiag - sDep.shellDiag);
    assert.ok(
      depToHoldDelta > 0.12 || depToHoldBoxDelta > 0.12,
      `${kind}: expected measurable structural articulation from deploy (0.09) -> bastion_hold (0.36) `
      + `(xformL1=${depToHoldDelta.toFixed(4)}, boxDelta=${depToHoldBoxDelta.toFixed(4)})`,
    );

    // Measurable deflection pulse flare & structural deltas: bastion_hold (0.36) -> deflection_pulse (0.64)
    const shellFlare = sDeflect.shellMaxRadius > sHoldT1.shellMaxRadius * 1.04;
    const radialFlare = sDeflect.overallMaxRadius > sHoldT1.overallMaxRadius * 1.03;
    const heightFlare = sDeflect.overallMaxY > sHoldT1.overallMaxY * 1.03;
    assert.ok(
      shellFlare || radialFlare || heightFlare,
      `${kind}: expected measurable deflection pulse expansion flare from bastion_hold (0.36) -> deflection_pulse (0.64) `
      + `(shellR: ${sHoldT1.shellMaxRadius.toFixed(3)} -> ${sDeflect.shellMaxRadius.toFixed(3)}, `
      + `overallR: ${sHoldT1.overallMaxRadius.toFixed(3)} -> ${sDeflect.overallMaxRadius.toFixed(3)}, `
      + `maxY: ${sHoldT1.overallMaxY.toFixed(3)} -> ${sDeflect.overallMaxY.toFixed(3)})`,
    );
    const holdToDeflectDelta =
      arrayL1Delta(sHoldT1.groundTransforms, sDeflect.groundTransforms)
      + arrayL1Delta(sHoldT1.frameTransforms, sDeflect.frameTransforms)
      + arrayL1Delta(sHoldT1.shellTransforms, sDeflect.shellTransforms)
      + arrayL1Delta(sHoldT1.orbitTransforms, sDeflect.orbitTransforms);
    const holdToDeflectBoxDelta =
      Math.abs(sDeflect.overallDiag - sHoldT1.overallDiag)
      + Math.abs(sDeflect.shellDiag - sHoldT1.shellDiag)
      + Math.abs(sDeflect.orbitDiag - sHoldT1.orbitDiag);
    assert.ok(
      holdToDeflectDelta > 0.10 || holdToDeflectBoxDelta > 0.10,
      `${kind}: expected measurable structural articulation from bastion_hold (0.36) -> deflection_pulse (0.64) `
      + `(xformL1=${holdToDeflectDelta.toFixed(4)}, boxDelta=${holdToDeflectBoxDelta.toFixed(4)})`,
    );

    // Live bastion_hold orbit/rotation motion between t = 1.0 and t = 1.6
    assert.ok(
      sHoldT2.auraTime > sHoldT1.auraTime + 0.55,
      `${kind} @ bastion_hold (0.36): auraMat.uniforms.uTime must advance from t=1.0 (${sHoldT1.auraTime.toFixed(3)}) to t=1.6 (${sHoldT2.auraTime.toFixed(3)})`,
    );
    const holdLiveDelta = arrayL1Delta(sHoldT1.pivotTransforms, sHoldT2.pivotTransforms);
    assert.ok(
      holdLiveDelta > 0.01,
      `${kind} @ bastion_hold (0.36): expected live orbit/rotation secondary motion between t=1.0 and t=1.6 (L1=${holdLiveDelta.toFixed(4)})`,
    );

    // Measurable structural articulation deltas & clean dissolve fadeout: deflection_pulse (0.64) -> dissolve (0.88)
    const deflectToDisDelta =
      arrayL1Delta(sDeflect.groundTransforms, sDis.groundTransforms)
      + arrayL1Delta(sDeflect.frameTransforms, sDis.frameTransforms)
      + arrayL1Delta(sDeflect.shellTransforms, sDis.shellTransforms)
      + arrayL1Delta(sDeflect.orbitTransforms, sDis.orbitTransforms);
    const deflectToDisBoxDelta =
      Math.abs(sDis.overallDiag - sDeflect.overallDiag)
      + Math.abs(sDis.shellDiag - sDeflect.shellDiag)
      + Math.abs(sDis.orbitDiag - sDeflect.orbitDiag);
    assert.ok(
      deflectToDisDelta > 0.08 || deflectToDisBoxDelta > 0.08,
      `${kind}: expected measurable structural articulation from deflection_pulse (0.64) -> dissolve (0.88) `
      + `(xformL1=${deflectToDisDelta.toFixed(4)}, boxDelta=${deflectToDisBoxDelta.toFixed(4)})`,
    );
    assert.ok(
      sDis.auraOpacity < 0.45,
      `${kind} @ dissolve (0.88): auraMat.uniforms.uOpacity must fade cleanly (< 0.45, got ${sDis.auraOpacity.toFixed(4)})`,
    );
    assert.ok(
      sDis.auraOpacity < sHoldT1.auraOpacity * 0.55,
      `${kind} @ dissolve (0.88): auraMat.uniforms.uOpacity (${sDis.auraOpacity.toFixed(4)}) must drop below 55% of bastion_hold (${sHoldT1.auraOpacity.toFixed(4)})`,
    );
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Suite 3 — 12-Slot Pooling (3 x 4), Oldest-Slot Recycling, Full NaN/Infinity
//           Sanitization, Natural Expiration, `clear()`, & Idempotent `dispose()`
// ============================================================================

test('AegisDomeVfxView: 12-Slot Pooling (3 x 4), Oldest-Slot Recycling, Full NaN/Infinity Sanitization (0 Non-Finite matrixWorld Entries), Natural Expiration, clear(), & Idempotent dispose()', () => {
  const scene = new THREE.Scene();
  const view = new AegisDomeVfxView(scene);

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
    `expected ${EXPECTED_TOTAL_POOL_SLOTS} pre-allocated pooled dome roots (4 kinds x ${EXPECTED_POOL_PER_KIND} slots)`,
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

  // 3A. Spawning 4 domes of the same kind caps at 3 active slots & recycles the oldest slot
  const sameKindIds: number[] = [];
  for (let i = 0; i < 4; i++) {
    const id = view.spawn('solar_bastion_dome', [i * 6, 0, -i * 2], 0.35 * i, {
      scale: 0.9 + i * 0.1,
      radiusM: 5.0 + i * 1.0,
      initialProgress: 0.36,
    });
    assert.ok(id > 0, `solar spawn #${i + 1} must return positive id`);
    sameKindIds.push(id);
  }
  assert.equal(
    view.getActiveCount(),
    AEGIS_DOME_POOL_PER_KIND,
    'spawning 4 domes of the same kind must cap active count at AEGIS_DOME_POOL_PER_KIND (3)',
  );
  const activeSolarOnly = view.getActiveInstances();
  assert.equal(activeSolarOnly.length, AEGIS_DOME_POOL_PER_KIND, 'getActiveInstances() must report exactly 3 active solar domes');
  assert.equal(
    activeSolarOnly.some((inst) => inst.id === sameKindIds[0]),
    false,
    'oldest solar_bastion_dome slot (1st spawn) must be recycled on 4th spawn',
  );
  const recycledInst = activeSolarOnly.find((inst) => inst.id === sameKindIds[3]);
  assert.ok(recycledInst, '4th solar_bastion_dome spawn must be active in recycled slot');
  assert.equal(recycledInst.radiusM, 8.0, 'recycled slot must adopt 4th spawn radiusM (8.0)');

  const recycledSolarSlot0 = getSlotRoot(view, 'solar_bastion_dome', 0);
  const { domePivot: recycledSolarPivot0 } = getSlotHierarchy(recycledSolarSlot0, 'solar_bastion_dome', 0);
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
  const spawnedIdsByKind: Record<AegisDomeKind, number[]> = {
    solar_bastion_dome: [],
    glacial_prism_aegis: [],
    tempest_vortex_barrier: [],
    nightlord_eclipse_sanctum: [],
  };

  for (let k = 0; k < AEGIS_DOME_KINDS.length; k++) {
    const kind = AEGIS_DOME_KINDS[k];
    for (let p = 0; p < AEGIS_DOME_POOL_PER_KIND; p++) {
      const origin = p === 0
        ? new THREE.Vector3(k * 16 - 24, 0, p * 14)
        : p === 1
          ? ([k * 16 - 24, 0, p * 14] as const)
          : { x: k * 16 - 24, y: 0, z: p * 14 };
      const aim: AegisDomeAimInput = p === 0
        ? 0.35 * k
        : p === 1
          ? { x: Math.sin(0.5 * k + 0.4), y: 0, z: Math.cos(0.5 * k + 0.4) }
          : new THREE.Vector3(-0.4, 0.2, 0.9);
      const id = view.spawn(kind, origin, aim, {
        scale: 0.9 + p * 0.2,
        radiusM: getSpec(kind).radiusM + (p - 1) * 1.2,
        ...(p === 2 ? { uNorm: 0.64 } : { initialProgress: 0.12 + p * 0.24 }),
      });
      assert.ok(id > 0, `12-slot saturation spawn(${kind}, ${p}) must return positive id`);
      spawnedIdsByKind[kind].push(id);
    }
  }
  assert.equal(view.getActiveCount(), AEGIS_DOME_POOL_SIZE, 'all 12 pooled slots must be active concurrently');
  assert.equal(view.getActiveInstances().length, AEGIS_DOME_POOL_SIZE, 'getActiveInstances() must report all 12 active slots');

  // Recycle oldest slot on nightlord_eclipse_sanctum while all 12 slots are saturated
  const oldestNightId = spawnedIdsByKind.nightlord_eclipse_sanctum[0];
  const recycledNightId = view.spawn('nightlord_eclipse_sanctum', [-14, 0, 12], -0.92, {
    scale: 1.15,
    radiusM: 7.5,
    initialProgress: 0.64,
    colorHex: 0xffffff,
  });
  assert.ok(recycledNightId > 0 && recycledNightId !== oldestNightId, '4th nightlord spawn must recycle oldest slot with fresh id');
  assert.equal(view.getActiveCount(), AEGIS_DOME_POOL_SIZE, 'total active count must remain strictly capped at 12');
  const nightInstances = view.getActiveInstances().filter((inst) => inst.kind === 'nightlord_eclipse_sanctum');
  assert.equal(nightInstances.length, AEGIS_DOME_POOL_PER_KIND, 'nightlord_eclipse_sanctum active count must stay capped at 3');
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
    for (const kind of AEGIS_DOME_KINDS) {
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

  assert.equal(view.getActiveCount(), AEGIS_DOME_POOL_SIZE, 'all 12 NaN-sanitized slots should remain active after safe update');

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
    checkedMatrixElements >= AEGIS_DOME_POOL_SIZE * MIN_MESHES_PER_SLOT * 16,
    'must audit matrixWorld elements on every node in the 12-slot scene graph',
  );
  assert.equal(
    nonFiniteElements,
    0,
    `expected 0 non-finite matrixWorld elements after NaN/Infinity stress test (found ${nonFiniteElements})`,
  );
  assertAllTransformsFinite(view.group, 'NaN/Infinity stress test');
  assertMaterialsAndHdrAudit(view.group, 'NaN/Infinity stress test');

  for (const kind of AEGIS_DOME_KINDS) {
    for (let p = 0; p < AEGIS_DOME_POOL_PER_KIND; p++) {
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
  for (const kind of AEGIS_DOME_KINDS) {
    const id = view.spawn(kind, [0, 0, 0], 0.15, {
      duration: 0.60,
      initialProgress: 0.50,
    });
    assert.ok(id > 0);
  }
  assert.equal(view.getActiveCount(), AEGIS_DOME_KINDS.length);

  // Advance 0.35s (> remaining 0.30s) in clean 0.05s increments
  advanceTime(view, 0.35, 0.05);
  assert.equal(view.getActiveCount(), 0, 'all slots must expire naturally once age >= duration');
  assert.equal(view.getActiveInstances().length, 0, 'getActiveInstances() must be empty after natural expiration');
  for (const slot of getInternalPoolSlots(view)) {
    assert.equal(slot.active, false, `expired slot "${slot.root.name}" must set active = false`);
    assert.equal(slot.root.visible, false, `expired slot "${slot.root.name}" must hide cleanly`);
  }
  assertZeroAllocations('after natural expiration');

  // 3E. clear() resets active domes cleanly
  for (const kind of AEGIS_DOME_KINDS) {
    view.spawn(kind, [0, 0, 0], 0.25, { initialProgress: 0.36 });
  }
  assert.equal(view.getActiveCount(), AEGIS_DOME_KINDS.length);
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
    view.spawn('solar_bastion_dome', new THREE.Vector3(0, 0, 0)),
    -1,
    'spawn() after dispose() must return -1',
  );
  assert.equal(
    view.spawn('nightlord_eclipse_sanctum', [0, 0, 0], 0.5, { colorHex: 0xffffff, initialProgress: 0.36, radiusM: 7.5 }),
    -1,
    'spawn() with opts after dispose() must return -1',
  );
  assert.doesNotThrow(() => view.update(0.05), 'update() after dispose() must not throw');
  assert.doesNotThrow(() => view.clear(), 'clear() after dispose() must not throw');
  assert.equal(view.getActiveCount(), 0, 'getActiveCount() remains 0 after post-dispose calls');
  assert.equal(scene.children.length, 0, 'scene.children remains empty after post-dispose calls');
});
