// Milestone B42: Unit tests for Pooled, Zero-Allocation Sculpted 3D Elemental
// Celestial-Vortex & Singularity Gravity-Well Arts VFX (`src/render/celestialVortexVfx.ts`).
// 1. C42 1:1 Registry Parity & Hard AAA Craft Invariants (Static + All 12 Pool Slots +
//    Standalone `createCelestialVortexModel`): exact C42 kind order & IDs, elements,
//    radiusM, defaultDuration, maxShellAlpha caps (<= 0.46 Solar/Glacial, <= 0.48 Tempest,
//    <= 0.34 Nightlord), CELESTIAL_VORTEX_MAX_HDR === 1.80, CELESTIAL_VORTEX_POOL_SIZE === 12,
//    ZERO BoxGeometry/BoxBufferGeometry, ZERO AdditiveBlending, explicit NormalBlending,
//    Math.pow(..., 2.2) sRGB-to-linear decoding, CatmullRomCurve3 smooth curves, grazing-Fresnel
//    VORTEX_AURA_FRAG with ZERO crossing-sine grid artifacts, 0 unnamed nodes, >= 22 sculpted
//    meshes/slot across all 4 layers, HDR <= 1.80, vertex luminance <= 0.642 & world top-cap
//    <= 0.65 & channels <= 0.90, and exact srgbHexToLinear(0x808080) decoding.
// 2. Exact 'YXZ' Aim Orientation (< 0.01 deg drift for scalar yaw & 3D forward vectors),
//    4-Stage Gravity-Well Choreography (`coalesce -> gravity_pull -> singularity_collapse ->
//    aftermath`), dynamic motion across frames, & Ground Clearance (25-sample u sweep in
//    [0.02..0.99] + extreme scale x radiusM matrix with groundLayer.scale.y === 1.0 ALWAYS
//    and non-empty world Box3.min.y >= 0.01).
// 3. Zero-Allocation 12-Slot Pooling (`3 x 4`), FIFO Oldest-Slot Recycling (5 same-kind spawns
//    cap at 3; 12 total across all 4 kinds), Full NaN/Infinity Sanitization (0 non-finite
//    matrixWorld entries), Auto-Expiration past duration, `clear()`, & Idempotent `dispose()`
//    (post-dispose `spawn()` returns -1).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  CELESTIAL_VORTEX_KINDS,
  CELESTIAL_VORTEX_MAX_HDR,
  CELESTIAL_VORTEX_POOL_PER_KIND,
  CELESTIAL_VORTEX_POOL_SIZE,
  CELESTIAL_VORTEX_SPECS,
  CelestialVortexVfxView,
  createCelestialVortexModel,
  srgbHexToLinear,
  type CelestialVortexAimInput,
  type CelestialVortexElement,
  type CelestialVortexKind,
  type CelestialVortexPhase,
  type CelestialVortexSpec,
} from '../../src/render/celestialVortexVfx';

const EXPECTED_KINDS: readonly CelestialVortexKind[] = [
  'solar_corona_maelstrom',
  'glacial_blizzard_gyre',
  'tempest_cyclone_eye',
  'nightlord_event_horizon',
];

const EXPECTED_C42_PARITY: Readonly<
  Record<
    CelestialVortexKind,
    {
      readonly element: CelestialVortexElement;
      readonly radiusM: number;
      readonly defaultDuration: number;
      readonly maxShellAlphaCap: number;
    }
  >
> = {
  solar_corona_maelstrom: {
    element: 'solar',
    radiusM: 7.0,
    defaultDuration: 2.10,
    maxShellAlphaCap: 0.46,
  },
  glacial_blizzard_gyre: {
    element: 'frost',
    radiusM: 6.5,
    defaultDuration: 2.15,
    maxShellAlphaCap: 0.46,
  },
  tempest_cyclone_eye: {
    element: 'storm',
    radiusM: 8.0,
    defaultDuration: 2.05,
    maxShellAlphaCap: 0.48,
  },
  nightlord_event_horizon: {
    element: 'void',
    radiusM: 8.5,
    defaultDuration: 2.30,
    maxShellAlphaCap: 0.34,
  },
};

const EXPECTED_POOL_PER_KIND = 3;
const EXPECTED_TOTAL_POOL_SLOTS = EXPECTED_KINDS.length * EXPECTED_POOL_PER_KIND; // 12
const SPEC_HDR_LIMIT = 1.68 + 1e-6;
const RUNTIME_HDR_LIMIT = CELESTIAL_VORTEX_MAX_HDR + 1e-5; // 1.80001
const VERTEX_LUM_LIMIT = 0.6421; // strictly <= 0.642 linear luminance
const WORLD_TOPCAP_LUM_LIMIT = 0.6501; // strictly <= 0.65 world-space top-cap luminance
const VERTEX_CHANNEL_LIMIT = 0.9001; // strictly <= 0.90 per channel
const MIN_GROUND_CLEARANCE_Y = 0.01;
const MIN_MESHES_PER_SLOT = 22;
const MAX_AIM_DRIFT_DEG = 0.01;

// 25 evenly-spaced progress samples spanning u in [0.02..0.99] across all 4 vortex stages
const GROUND_SWEEP_US: readonly number[] = Array.from(
  { length: 25 },
  (_, i) => +(0.02 + (i / 24) * 0.97).toFixed(4),
);

const SPEC_BY_KIND = new Map<CelestialVortexKind, CelestialVortexSpec>(
  CELESTIAL_VORTEX_SPECS.map((s) => [s.key, s]),
);

interface InternalPoolSlotRef {
  readonly kind: CelestialVortexKind;
  readonly slotIndex: number;
  readonly active: boolean;
  readonly root: THREE.Group;
  readonly vortexPivot: THREE.Group;
  readonly groundLayer: THREE.Group;
  readonly coreLayer: THREE.Group;
  readonly funnelLayer: THREE.Group;
  readonly orbitLayer: THREE.Group;
  readonly auraMat: THREE.ShaderMaterial;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
}

function getInternalPoolSlots(view: CelestialVortexVfxView): readonly InternalPoolSlotRef[] {
  const slots = (view as unknown as { slots?: readonly InternalPoolSlotRef[] }).slots;
  assert.ok(
    Array.isArray(slots) && slots.length === EXPECTED_TOTAL_POOL_SLOTS,
    `expected ${EXPECTED_TOTAL_POOL_SLOTS} pre-allocated internal pool slots`,
  );
  return slots;
}

function getInternalPoolSlot(
  view: CelestialVortexVfxView,
  kind: CelestialVortexKind,
  slotIndex: number,
): InternalPoolSlotRef {
  const slot = getInternalPoolSlots(view).find((s) => s.kind === kind && s.slotIndex === slotIndex);
  assert.ok(slot, `missing internal pool slot for "${kind}"[${slotIndex}]`);
  return slot;
}

function getSpec(kind: CelestialVortexKind): CelestialVortexSpec {
  const spec = SPEC_BY_KIND.get(kind);
  assert.ok(spec, `CELESTIAL_VORTEX_SPECS missing spec for "${kind}"`);
  return spec;
}

function expectedPhaseForU(u: number): CelestialVortexPhase {
  if (u < 0.18) return 'coalesce';
  if (u < 0.56) return 'gravity_pull';
  if (u < 0.80) return 'singularity_collapse';
  return 'aftermath';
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

function getSlotRoot(
  view: CelestialVortexVfxView,
  kind: CelestialVortexKind,
  slotIndex = 0,
): THREE.Group {
  const root = view.group.getObjectByName(`celestial_vortex_${kind}_${slotIndex}`);
  assert.ok(root instanceof THREE.Group, `missing pooled slot root "celestial_vortex_${kind}_${slotIndex}"`);
  return root;
}

function findSingleActiveSlot(
  view: CelestialVortexVfxView,
  kind: CelestialVortexKind,
): { root: THREE.Group; slotIndex: number; slot: InternalPoolSlotRef } {
  const prefix = `celestial_vortex_${kind}_`;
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
  kind: CelestialVortexKind,
  slotIndex: number,
): {
  vortexPivot: THREE.Group;
  groundLayer: THREE.Group;
  coreLayer: THREE.Group;
  funnelLayer: THREE.Group;
  orbitLayer: THREE.Group;
} {
  const vortexPivot = slotRoot.getObjectByName(`celestial_vortex_pivot_${kind}_${slotIndex}`);
  const groundLayer = slotRoot.getObjectByName(`celestial_vortex_ground_${kind}_${slotIndex}`);
  const coreLayer = slotRoot.getObjectByName(`celestial_vortex_core_${kind}_${slotIndex}`);
  const funnelLayer = slotRoot.getObjectByName(`celestial_vortex_funnel_${kind}_${slotIndex}`);
  const orbitLayer = slotRoot.getObjectByName(`celestial_vortex_orbit_${kind}_${slotIndex}`);
  assert.ok(vortexPivot instanceof THREE.Group, `missing vortexPivot for ${slotRoot.name}`);
  assert.ok(groundLayer instanceof THREE.Group, `missing groundLayer for ${slotRoot.name}`);
  assert.ok(coreLayer instanceof THREE.Group, `missing coreLayer for ${slotRoot.name}`);
  assert.ok(funnelLayer instanceof THREE.Group, `missing funnelLayer for ${slotRoot.name}`);
  assert.ok(orbitLayer instanceof THREE.Group, `missing orbitLayer for ${slotRoot.name}`);
  return { vortexPivot, groundLayer, coreLayer, funnelLayer, orbitLayer };
}

function getSlotAuraMaterial(slotRoot: THREE.Group, kind: CelestialVortexKind): THREE.ShaderMaterial {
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

function assertKindMaxAlphaCap(
  auraMat: THREE.ShaderMaterial,
  kind: CelestialVortexKind,
  context: string,
): void {
  const spec = getSpec(kind);
  const uMaxAlpha = auraMat.uniforms?.uMaxAlpha?.value as number;
  assert.ok(
    typeof uMaxAlpha === 'number' && Number.isFinite(uMaxAlpha) && uMaxAlpha > 0,
    `${context} (${kind}): auraMat.uniforms.uMaxAlpha must be finite > 0 (got ${uMaxAlpha})`,
  );
  const cap = EXPECTED_C42_PARITY[kind].maxShellAlphaCap;
  assert.ok(
    uMaxAlpha <= spec.maxShellAlpha + 1e-6,
    `${context} (${kind}): auraMat.uniforms.uMaxAlpha (${uMaxAlpha}) exceeds spec.maxShellAlpha (${spec.maxShellAlpha})`,
  );
  assert.ok(
    uMaxAlpha <= cap + 1e-6,
    `${context} (${kind}): auraMat.uniforms.uMaxAlpha (${uMaxAlpha}) exceeds required cap <= ${cap}`,
  );
  if (kind === 'solar_corona_maelstrom') {
    assert.ok(
      uMaxAlpha <= 0.46 + 1e-6,
      `${context} (${kind}): Solar uMaxAlpha (${uMaxAlpha}) must be <= 0.46`,
    );
  }
  if (kind === 'glacial_blizzard_gyre') {
    assert.ok(
      uMaxAlpha <= 0.46 + 1e-6,
      `${context} (${kind}): Glacial uMaxAlpha (${uMaxAlpha}) must be <= 0.46`,
    );
  }
  if (kind === 'tempest_cyclone_eye') {
    assert.ok(
      uMaxAlpha <= 0.48 + 1e-6,
      `${context} (${kind}): Tempest uMaxAlpha (${uMaxAlpha}) must be <= 0.48`,
    );
  }
  if (kind === 'nightlord_event_horizon') {
    assert.ok(
      uMaxAlpha <= 0.34 + 1e-6,
      `${context} (${kind}): Nightlord uMaxAlpha (${uMaxAlpha}) must be <= 0.34`,
    );
  }
}

function advanceTime(view: CelestialVortexVfxView, totalDt: number, stepDt = 0.05): void {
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
      assert.ok(
        r <= VERTEX_CHANNEL_LIMIT && g <= VERTEX_CHANNEL_LIMIT && b <= VERTEX_CHANNEL_LIMIT,
        `${context}: "${mesh.name}"${instanceLabel} vertex color[${i}] channels (${r.toFixed(4)}, ${g.toFixed(4)}, ${b.toFixed(4)}) exceed <= 0.90`,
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
            `${context}: "${obj.name || obj.type}" material.color.${ch}=${val.toFixed(4)} exceeds HDR limit ${CELESTIAL_VORTEX_MAX_HDR}`,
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
        for (const reqScalar of ['uTime', 'uOpacity', 'uSurge', 'uMaxAlpha', 'uPatternKind'] as const) {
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
                  `${context}: "${obj.name || obj.type}" ShaderMaterial uniform ${uName}.${ch}=${val.toFixed(4)} exceeds HDR limit ${CELESTIAL_VORTEX_MAX_HDR}`,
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
  ignoreVisibility = false,
): { box: THREE.Box3; maxRadius: number } {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const radiusRef = { maxRadius: 0 };
  const walk = (obj: THREE.Object3D): void => {
    if (!ignoreVisibility && !obj.visible) return;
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
  assert.ok(match && match[1].length > 50, `celestialVortexVfx.ts must define ${constName} GLSL shader`);
  const fragCodeOnly = match[1]
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');
  assert.equal(
    /(?:sin|cos)\s*\([^)]*\)\s*\*\s*(?:sin|cos)\s*\([^)]*\)/.test(fragCodeOnly),
    false,
    `${constName} must contain ZERO crossing-sine grid / polka-dot products (sin*sin, sin*cos, cos*cos)`,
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
// Suite 1 — C42 1:1 Registry Parity & Hard AAA Craft Invariants (Static +
//           All 12 Pool Slots + Standalone `createCelestialVortexModel`)
// ============================================================================

test('CelestialVortexVfxView: C42 1:1 Registry Parity & Hard AAA Craft Invariants (Static Scan + All 12 Pool Slots + Standalone Models: Zero BoxGeometry/AdditiveBlending/Crossing-Sine Grids, NormalBlending, Math.pow sRGB-to-Linear, CatmullRomCurve3, HDR <= 1.80, Lum <= 0.642/0.65 & Ch <= 0.90, Solar/Glacial <= 0.46 / Tempest <= 0.48 / Nightlord <= 0.34, 0 Unnamed Nodes, >= 22 Sculpted Meshes/Slot)', () => {
  // 1A. Exact C42 1:1 Registry Parity: kinds, elements, radiusM, defaultDuration, maxShellAlpha, pool size & HDR limit
  assert.equal(CELESTIAL_VORTEX_MAX_HDR, 1.80, 'CELESTIAL_VORTEX_MAX_HDR must equal 1.80');
  assert.equal(CELESTIAL_VORTEX_POOL_PER_KIND, EXPECTED_POOL_PER_KIND, 'CELESTIAL_VORTEX_POOL_PER_KIND must equal 3');
  assert.equal(CELESTIAL_VORTEX_POOL_SIZE, EXPECTED_TOTAL_POOL_SLOTS, 'CELESTIAL_VORTEX_POOL_SIZE must equal 12 (3 x 4)');
  assert.deepEqual(
    [...CELESTIAL_VORTEX_KINDS],
    [...EXPECTED_KINDS],
    'CELESTIAL_VORTEX_KINDS must match exact C42 4-archetype order & IDs',
  );
  assert.equal(CELESTIAL_VORTEX_SPECS.length, 4, 'CELESTIAL_VORTEX_SPECS must contain all 4 specs');
  assert.deepEqual(
    CELESTIAL_VORTEX_SPECS.map((s) => s.key),
    [...EXPECTED_KINDS],
    'CELESTIAL_VORTEX_SPECS keys must match CELESTIAL_VORTEX_KINDS',
  );
  assert.deepEqual(
    CELESTIAL_VORTEX_SPECS.map((s) => s.id),
    [...EXPECTED_KINDS],
    'CELESTIAL_VORTEX_SPECS ids must match CELESTIAL_VORTEX_KINDS',
  );

  for (const spec of CELESTIAL_VORTEX_SPECS) {
    const parity = EXPECTED_C42_PARITY[spec.key];
    assert.equal(
      spec.element,
      parity.element,
      `${spec.key}: C42 element parity mismatch (expected "${parity.element}", got "${spec.element}")`,
    );
    assert.equal(
      spec.radiusM,
      parity.radiusM,
      `${spec.key}: C42 radiusM parity mismatch (expected ${parity.radiusM}, got ${spec.radiusM})`,
    );
    assert.ok(
      Math.abs(spec.defaultDuration - parity.defaultDuration) < 1e-6,
      `${spec.key}: C42 defaultDuration parity mismatch (expected ${parity.defaultDuration}, got ${spec.defaultDuration})`,
    );
    assert.ok(spec.label.length > 0, `${spec.key}: spec.label must be non-empty`);
    assert.ok(spec.elementLabel.length > 0, `${spec.key}: spec.elementLabel must be non-empty`);
    assert.ok(spec.subtitle.length > 0, `${spec.key}: spec.subtitle must be non-empty`);
    assert.ok(spec.defaultScale > 0, `${spec.key}: defaultScale must be > 0`);
    assert.ok(
      Number.isFinite(spec.maxShellAlpha) && spec.maxShellAlpha > 0 && spec.maxShellAlpha <= parity.maxShellAlphaCap + 1e-6,
      `${spec.key}: maxShellAlpha (${spec.maxShellAlpha}) must be finite and <= ${parity.maxShellAlphaCap}`,
    );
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

  // Explicit C42 translucency caps per archetype
  assert.ok(getSpec('solar_corona_maelstrom').maxShellAlpha <= 0.46, 'solar_corona_maelstrom.maxShellAlpha must be <= 0.46');
  assert.ok(getSpec('glacial_blizzard_gyre').maxShellAlpha <= 0.46, 'glacial_blizzard_gyre.maxShellAlpha must be <= 0.46');
  assert.ok(getSpec('tempest_cyclone_eye').maxShellAlpha <= 0.48, 'tempest_cyclone_eye.maxShellAlpha must be <= 0.48');
  assert.ok(getSpec('nightlord_event_horizon').maxShellAlpha <= 0.34, 'nightlord_event_horizon.maxShellAlpha must be <= 0.34');

  // 1B. Static source scan of src/render/celestialVortexVfx.ts (comment-stripped)
  const srcPath = path.resolve(process.cwd(), 'src/render/celestialVortexVfx.ts');
  const srcText = fs.readFileSync(srcPath, 'utf8');
  const codeOnly = srcText
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

  assert.equal(/\bBoxGeometry\b/.test(codeOnly), false, 'celestialVortexVfx.ts must contain ZERO BoxGeometry occurrences');
  assert.equal(/\bBoxBufferGeometry\b/.test(codeOnly), false, 'celestialVortexVfx.ts must contain ZERO BoxBufferGeometry occurrences');
  assert.equal(/\bAdditiveBlending\b/.test(codeOnly), false, 'celestialVortexVfx.ts must contain ZERO AdditiveBlending occurrences');
  assert.match(codeOnly, /\bNormalBlending\b/, 'celestialVortexVfx.ts must explicitly enforce THREE.NormalBlending');
  assert.match(codeOnly, /Math\.pow\(.+?,\s*2\.2\)/, 'celestialVortexVfx.ts must perform explicit Math.pow(..., 2.2) sRGB-to-linear decoding');
  assert.match(codeOnly, /\bCELESTIAL_VORTEX_MAX_HDR\s*=\s*1\.80?\b/, 'celestialVortexVfx.ts must define CELESTIAL_VORTEX_MAX_HDR = 1.80');
  assert.match(codeOnly, /rotation\.order\s*=\s*['"]YXZ['"]/, 'celestialVortexVfx.ts must explicitly set rotation.order = "YXZ"');
  assert.match(codeOnly, /\bCatmullRomCurve3\b/, 'celestialVortexVfx.ts must use CatmullRomCurve3 for smooth spiral ribbons & lightning arcs');

  auditFragmentShaderCleanliness(srcText, 'VORTEX_AURA_FRAG');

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

  // 1D. Audit all 4 standalone createCelestialVortexModel(kind, options?) instances
  const mountScene = new THREE.Scene();
  const standaloneConfigs = [
    { label: 'default', opts: undefined },
    {
      label: 'custom options (progress=0.68, radiusM=10.5, scale=1.2, colorHex=0xffffff)',
      opts: { progress: 0.68, radiusM: 10.5, scale: 1.2, colorHex: 0xffffff, yaw: 0.42, time: 2.1 },
    },
  ] as const;

  for (const kind of CELESTIAL_VORTEX_KINDS) {
    for (const cfg of standaloneConfigs) {
      const model = createCelestialVortexModel(kind, cfg.opts);
      mountScene.add(model.root);
      assert.equal(model.kind, kind, `${kind} (${cfg.label}): standalone model.kind mismatch`);
      assert.equal(model.spec.key, kind, `${kind} (${cfg.label}): standalone model.spec.key mismatch`);
      assert.equal(model.root.visible, true, `${kind} (${cfg.label}): standalone model.root must be visible`);
      assert.equal(
        model.vortexPivot.rotation.order,
        'YXZ',
        `${kind} (${cfg.label}): standalone vortexPivot.rotation.order must be 'YXZ'`,
      );
      assert.equal(
        model.auraMat.blending,
        THREE.NormalBlending,
        `${kind} (${cfg.label}): standalone auraMat must use NormalBlending`,
      );
      assertKindMaxAlphaCap(model.auraMat, kind, `standalone createCelestialVortexModel(${cfg.label})`);
      assertZeroUnnamedNodes(model.root, `standalone createCelestialVortexModel(${kind}, ${cfg.label})`);

      const modelMeshes = collectMeshes(model.root);
      assert.ok(
        modelMeshes.length >= MIN_MESHES_PER_SLOT,
        `${kind} (${cfg.label}): standalone model must have >= ${MIN_MESHES_PER_SLOT} sculpted named meshes (got ${modelMeshes.length})`,
      );
      assert.ok(collectMeshes(model.groundLayer).length >= 1, `${kind} (${cfg.label}): standalone groundLayer must contain sculpted meshes`);
      assert.ok(collectMeshes(model.coreLayer).length >= 1, `${kind} (${cfg.label}): standalone coreLayer must contain sculpted meshes`);
      assert.ok(collectMeshes(model.funnelLayer).length >= 1, `${kind} (${cfg.label}): standalone funnelLayer must contain sculpted meshes`);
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

      // Verify idempotent dispose() on standalone model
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
  const view = new CelestialVortexVfxView(scene);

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

  for (const kind of CELESTIAL_VORTEX_KINDS) {
    for (let p = 0; p < CELESTIAL_VORTEX_POOL_PER_KIND; p++) {
      const slotRoot = getSlotRoot(view, kind, p);
      const { vortexPivot, groundLayer, coreLayer, funnelLayer, orbitLayer } = getSlotHierarchy(slotRoot, kind, p);
      assert.equal(vortexPivot.rotation.order, 'YXZ', `${kind}[${p}]: vortexPivot.rotation.order must be 'YXZ'`);

      const slotMeshes = collectMeshes(slotRoot);
      assert.ok(
        slotMeshes.length >= MIN_MESHES_PER_SLOT,
        `${kind}[${p}]: expected >= ${MIN_MESHES_PER_SLOT} sculpted named meshes per slot (got ${slotMeshes.length})`,
      );
      assert.ok(collectMeshes(groundLayer).length >= 1, `${kind}[${p}]: groundLayer must contain sculpted geometry`);
      assert.ok(collectMeshes(coreLayer).length >= 1, `${kind}[${p}]: coreLayer must contain sculpted geometry`);
      assert.ok(collectMeshes(funnelLayer).length >= 1, `${kind}[${p}]: funnelLayer must contain sculpted geometry`);
      assert.ok(collectMeshes(orbitLayer).length >= 1, `${kind}[${p}]: orbitLayer must contain sculpted geometry`);

      const auraMat = getSlotAuraMaterial(slotRoot, kind);
      assert.equal(auraMat.blending, THREE.NormalBlending, `${kind}[${p}]: auraMat must use NormalBlending`);
      assertKindMaxAlphaCap(auraMat, kind, `pooled slot ${kind}[${p}] init`);
    }
  }

  // Exercise ALL 12 slots simultaneously across coalesce (0.06), gravity_pull (0.38),
  // singularity_collapse (0.68), and aftermath (0.90) under default & 0xffffff tint override
  const auditYaws: readonly number[] = [0.0, 0.85, -1.42, 2.35];
  const auditConfigs: Array<{ label: string; initialProgress: number; colorHex?: number }> = [
    { label: 'coalesce (0.06, default)', initialProgress: 0.06 },
    { label: 'gravity_pull (0.38, default)', initialProgress: 0.38 },
    { label: 'singularity_collapse (0.68, default)', initialProgress: 0.68 },
    { label: 'aftermath (0.90, default)', initialProgress: 0.90 },
    { label: 'coalesce (0.06, 0xffffff override)', initialProgress: 0.06, colorHex: 0xffffff },
    { label: 'gravity_pull (0.38, 0xffffff override)', initialProgress: 0.38, colorHex: 0xffffff },
    { label: 'singularity_collapse (0.68, 0xffffff override)', initialProgress: 0.68, colorHex: 0xffffff },
    { label: 'aftermath (0.90, 0xffffff override)', initialProgress: 0.90, colorHex: 0xffffff },
  ];

  for (const cfg of auditConfigs) {
    view.clear();
    for (let k = 0; k < CELESTIAL_VORTEX_KINDS.length; k++) {
      const kind = CELESTIAL_VORTEX_KINDS[k];
      for (let p = 0; p < CELESTIAL_VORTEX_POOL_PER_KIND; p++) {
        const yaw = auditYaws[(k + p) % auditYaws.length];
        const id = view.spawn(kind, [k * 20.0, 0, p * 20.0], yaw, {
          scale: 0.85 + p * 0.25,
          radiusM: getSpec(kind).radiusM + (p - 1) * 1.2,
          initialProgress: cfg.initialProgress,
          colorHex: cfg.colorHex,
        });
        assert.ok(id > 0, `${cfg.label}: spawn(${kind}, slot ${p}) must return positive id (got ${id})`);
      }
    }
    assert.equal(view.getActiveCount(), EXPECTED_TOTAL_POOL_SLOTS, `${cfg.label}: all 12 pooled slots must be active`);
    view.update(0, 1.65);
    assertAllTransformsFinite(view.group, cfg.label);
    assertMaterialsAndHdrAudit(view.group, cfg.label);
    for (const kind of CELESTIAL_VORTEX_KINDS) {
      for (let p = 0; p < CELESTIAL_VORTEX_POOL_PER_KIND; p++) {
        const auraMat = getSlotAuraMaterial(getSlotRoot(view, kind, p), kind);
        assertKindMaxAlphaCap(auraMat, kind, `${cfg.label} slot[${p}]`);
      }
    }
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Suite 2 — Exact 'YXZ' Aim Orientation (< 0.01 deg), 4-Stage Choreography
//           (coalesce -> gravity_pull -> singularity_collapse -> aftermath),
//           & Ground Clearance (25-sample u sweep + Extreme scale x radiusM)
// ============================================================================

test('CelestialVortexVfxView: Exact YXZ Aim Orientation (< 0.01 deg for Scalar Yaw & 3D Forward Vectors), 4-Stage Choreography (coalesce -> gravity_pull -> singularity_collapse -> aftermath + Dynamic Frame Motion), & Ground Clearance (25-sample u sweep [0.02..0.99] + Extreme scale x radiusM with groundLayer.scale.y === 1.0 & minY >= 0.01)', () => {
  const scene = new THREE.Scene();
  const view = new CelestialVortexVfxView(scene);

  // 2A. Exact 'YXZ' Aim Orientation (< 0.01 deg drift) for scalar yaw AND 3D forward vectors (fx, 0, fz)
  const aimCases: ReadonlyArray<{
    readonly label: string;
    readonly input: CelestialVortexAimInput;
    readonly expectedYaw: number;
  }> = [
    { label: 'scalar 0.0', input: 0.0, expectedYaw: 0.0 },
    { label: 'scalar 0.52', input: 0.52, expectedYaw: 0.52 },
    { label: 'scalar -1.18', input: -1.18, expectedYaw: -1.18 },
    { label: 'scalar 0.75*PI', input: Math.PI * 0.75, expectedYaw: Math.PI * 0.75 },
    { label: 'scalar -2.64', input: -2.64, expectedYaw: -2.64 },
    { label: 'scalar PI', input: Math.PI, expectedYaw: Math.PI },
    { label: 'obj {1, 0, 0}', input: { x: 1, y: 0, z: 0 }, expectedYaw: Math.atan2(1, 0) },
    { label: 'obj {-0.6, 0, 0.8}', input: { x: -0.6, y: 0, z: 0.8 }, expectedYaw: Math.atan2(-0.6, 0.8) },
    { label: 'tuple [0.35, 0, -0.94]', input: [0.35, 0, -0.94] as const, expectedYaw: Math.atan2(0.35, -0.94) },
    { label: 'tuple [-0.82, 0.1, -0.57]', input: [-0.82, 0.1, -0.57] as const, expectedYaw: Math.atan2(-0.82, -0.57) },
    { label: 'Vector3(0.707, 0, 0.707)', input: new THREE.Vector3(0.707, 0, 0.707), expectedYaw: Math.atan2(0.707, 0.707) },
    { label: 'Vector3(-0.25, 0, 0.96)', input: new THREE.Vector3(-0.25, 0, 0.96), expectedYaw: Math.atan2(-0.25, 0.96) },
  ];

  for (const kind of CELESTIAL_VORTEX_KINDS) {
    for (const c of aimCases) {
      view.clear();
      const id = view.spawn(kind, [2.5, 0, -1.75], c.input, {
        scale: 1.0,
        initialProgress: 0.38,
      });
      assert.ok(id > 0, `${kind} (${c.label}): spawn must succeed`);
      view.update(0, 1.45);

      const slotInfo = view.getActiveSlots()[0];
      assert.ok(slotInfo, `${kind} (${c.label}): missing active slot info`);
      assert.ok(
        Math.abs(slotInfo.yaw - c.expectedYaw) < 1e-5,
        `${kind} (${c.label}): slotInfo.yaw ${slotInfo.yaw} != expected ${c.expectedYaw}`,
      );

      const { root, slotIndex } = findSingleActiveSlot(view, kind);
      const { vortexPivot } = getSlotHierarchy(root, kind, slotIndex);
      assert.equal(vortexPivot.rotation.order, 'YXZ', `${kind}: vortexPivot.rotation.order must be 'YXZ'`);
      assert.ok(
        Math.abs(vortexPivot.rotation.y - c.expectedYaw) < 1e-5,
        `${kind} (${c.label}): vortexPivot.rotation.y (${vortexPivot.rotation.y}) != expected (${c.expectedYaw})`,
      );
      assert.ok(Math.abs(vortexPivot.rotation.x) < 1e-6, `${kind} (${c.label}): vortexPivot.rotation.x must remain 0`);
      assert.ok(Math.abs(vortexPivot.rotation.z) < 1e-6, `${kind} (${c.label}): vortexPivot.rotation.z must remain 0`);

      root.updateMatrixWorld(true);
      _p0.set(0, 0, 0).applyMatrix4(vortexPivot.matrixWorld);
      _p1.set(0, 0, 1).applyMatrix4(vortexPivot.matrixWorld);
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

  // 2B. 25-Sample Ground Clearance Sweep (u in [0.02..0.99]) + Extreme (scale, radiusM) Matrix
  const extremePairs: ReadonlyArray<{ readonly scale: number; readonly radiusM: number }> = [
    { scale: 0.45, radiusM: 3.0 },
    { scale: 0.45, radiusM: 18.0 },
    { scale: 1.0, radiusM: 3.0 },
    { scale: 1.0, radiusM: 18.0 },
    { scale: 2.6, radiusM: 3.0 },
    { scale: 2.6, radiusM: 18.0 },
  ];
  const extremeStageUs: readonly number[] = [0.06, 0.38, 0.68, 0.90];

  for (const kind of CELESTIAL_VORTEX_KINDS) {
    const spec = getSpec(kind);
    const seenPhases = new Set<CelestialVortexPhase>();

    for (const u of GROUND_SWEEP_US) {
      view.clear();
      const id = view.spawn(kind, [0, 0, 0], 0.24, { initialProgress: u });
      assert.ok(id > 0, `${kind} @ u=${u}: spawn must succeed`);
      view.update(0, 0.60 + u * 3.2);

      const activeSlots = view.getActiveSlots();
      assert.equal(activeSlots.length, 1, `${kind} @ u=${u}: expected 1 active slot`);
      const expectedPhase = expectedPhaseForU(u);
      assert.equal(
        activeSlots[0].phase,
        expectedPhase,
        `${kind} @ u=${u}: expected phase "${expectedPhase}" (got "${activeSlots[0].phase}")`,
      );
      assert.equal(
        activeSlots[0].stage,
        expectedPhase,
        `${kind} @ u=${u}: expected stage alias "${expectedPhase}" (got "${activeSlots[0].stage}")`,
      );
      assert.equal(
        activeSlots[0].radiusM,
        spec.radiusM,
        `${kind} @ u=${u}: expected radiusM=${spec.radiusM} (got ${activeSlots[0].radiusM})`,
      );
      seenPhases.add(activeSlots[0].phase);

      const { root, slotIndex } = findSingleActiveSlot(view, kind);
      const { groundLayer } = getSlotHierarchy(root, kind, slotIndex);
      assert.ok(
        Math.abs(groundLayer.scale.y - 1.0) < 1e-6,
        `${kind} @ u=${u} (${expectedPhase}): groundLayer.scale.y must remain 1.0 (got ${groundLayer.scale.y})`,
      );
      assertAllTransformsFinite(root, `${kind} ground sweep @ u=${u}`);

      let { box: overallBox } = computeVisibleWorldBounds(root);
      if (overallBox.isEmpty()) {
        overallBox = computeVisibleWorldBounds(root, true).box;
      }
      assert.equal(overallBox.isEmpty(), false, `${kind} @ u=${u}: world Box3 must be non-empty`);
      assert.ok(
        overallBox.min.y >= MIN_GROUND_CLEARANCE_Y,
        `${kind} @ u=${u} (${expectedPhase}): ground clearance violation (minY=${overallBox.min.y.toFixed(4)}m < ${MIN_GROUND_CLEARANCE_Y}m)`,
      );
    }

    assert.deepEqual(
      [...seenPhases].sort(),
      ['aftermath', 'coalesce', 'gravity_pull', 'singularity_collapse'],
      `${kind}: 25-sample sweep must visit all 4 celestial-vortex lifecycle phases`,
    );

    // Extreme (scale, radiusM) combinations including (0.45, 3.0) and (2.6, 18.0) across all 4 stages
    for (const pair of extremePairs) {
      for (const u of extremeStageUs) {
        view.clear();
        const id = view.spawn(kind, [0, 0, 0], 0.35, {
          scale: pair.scale,
          radiusM: pair.radiusM,
          initialProgress: u,
        });
        assert.ok(
          id > 0,
          `${kind} (scale=${pair.scale}, radiusM=${pair.radiusM}, u=${u}): spawn must succeed`,
        );
        view.update(0, 1.50);

        const slotInfo = view.getActiveSlots()[0];
        assert.ok(slotInfo, `${kind} (scale=${pair.scale}, radiusM=${pair.radiusM}, u=${u}): missing active slot`);
        assert.equal(
          slotInfo.radiusM,
          pair.radiusM,
          `${kind} (scale=${pair.scale}, radiusM=${pair.radiusM}, u=${u}): slotInfo.radiusM mismatch`,
        );

        const { root, slotIndex } = findSingleActiveSlot(view, kind);
        const { groundLayer } = getSlotHierarchy(root, kind, slotIndex);
        assert.ok(
          Math.abs(groundLayer.scale.y - 1.0) < 1e-6,
          `${kind} (scale=${pair.scale}, radiusM=${pair.radiusM}, u=${u}): groundLayer.scale.y must remain 1.0 (got ${groundLayer.scale.y})`,
        );

        let { box } = computeVisibleWorldBounds(root);
        if (box.isEmpty()) box = computeVisibleWorldBounds(root, true).box;
        assert.equal(
          box.isEmpty(),
          false,
          `${kind} (scale=${pair.scale}, radiusM=${pair.radiusM}, u=${u}): empty Box3`,
        );
        assert.ok(
          box.min.y >= MIN_GROUND_CLEARANCE_Y,
          `${kind} (scale=${pair.scale}, radiusM=${pair.radiusM}, u=${u}): ground clearance violation `
          + `(minY=${box.min.y.toFixed(4)}m < ${MIN_GROUND_CLEARANCE_Y}m)`,
        );
      }
    }
  }

  // 2C. 4-Stage Choreography (`coalesce` 0.06 -> `gravity_pull` 0.38 ->
  //     `singularity_collapse` 0.68 -> `aftermath` 0.90), dynamic core/funnel animation,
  //     non-zero motion across frames, & clean aftermath fadeout
  const sizeTmp = new THREE.Vector3();

  for (const kind of CELESTIAL_VORTEX_KINDS) {
    const spec = getSpec(kind);

    const sampleAt = (u: number, simT = 1.45, radiusOverride?: number) => {
      view.clear();
      const id = view.spawn(kind, [0, 0, 0], 0.22, {
        duration: spec.defaultDuration,
        scale: 1.0,
        radiusM: radiusOverride ?? spec.radiusM,
        initialProgress: u,
      });
      assert.ok(id > 0, `${kind} @ u=${u}: spawn must succeed`);
      view.update(0, simT);

      const slotInfo = view.getActiveSlots()[0];
      assert.ok(slotInfo, `${kind} @ u=${u}: missing active slot`);
      const { root, slotIndex } = findSingleActiveSlot(view, kind);
      const { vortexPivot, groundLayer, coreLayer, funnelLayer, orbitLayer } = getSlotHierarchy(root, kind, slotIndex);
      const auraMat = getSlotAuraMaterial(root, kind);

      const overallBounds = computeVisibleWorldBounds(root, true, 0, 0);
      overallBounds.box.getSize(sizeTmp);
      const overallDiag = overallBounds.box.isEmpty() ? 0 : sizeTmp.length();

      const coreBounds = computeVisibleWorldBounds(coreLayer, true, 0, 0, true);
      coreBounds.box.getSize(sizeTmp);
      const coreDiag = coreBounds.box.isEmpty() ? 0 : sizeTmp.length();

      const funnelBounds = computeVisibleWorldBounds(funnelLayer, true, 0, 0, true);
      funnelBounds.box.getSize(sizeTmp);
      const funnelDiag = funnelBounds.box.isEmpty() ? 0 : sizeTmp.length();

      const orbitBounds = computeVisibleWorldBounds(orbitLayer, true, 0, 0, true);
      orbitBounds.box.getSize(sizeTmp);
      const orbitDiag = orbitBounds.box.isEmpty() ? 0 : sizeTmp.length();

      return {
        phase: slotInfo.phase,
        stage: slotInfo.stage,
        radiusM: slotInfo.radiusM,
        groundScaleY: groundLayer.scale.y,
        overallMaxRadius: overallBounds.maxRadius,
        overallDiag,
        coreDiag,
        funnelDiag,
        orbitDiag,
        groundTransforms: recordLocalTransforms(groundLayer),
        coreTransforms: recordLocalTransforms(coreLayer),
        funnelTransforms: recordLocalTransforms(funnelLayer),
        orbitTransforms: recordLocalTransforms(orbitLayer),
        pivotTransforms: recordLocalTransforms(vortexPivot),
        auraTime: auraMat.uniforms.uTime.value as number,
        auraOpacity: auraMat.uniforms.uOpacity.value as number,
        auraSurge: auraMat.uniforms.uSurge.value as number,
      };
    };

    const sCoal = sampleAt(0.06, 0.90);
    const sPullT1 = sampleAt(0.38, 1.20);
    const sPullT2 = sampleAt(0.38, 1.80);
    const sColT1 = sampleAt(0.68, 2.00);
    const sColT2 = sampleAt(0.68, 2.60);
    const sAfter = sampleAt(0.90, 2.95);

    // Accurate phase & stage reporting across all 4 vortex lifecycle phases
    assert.equal(sCoal.phase, 'coalesce', `${kind} @ u=0.06 must report phase 'coalesce'`);
    assert.equal(sCoal.stage, 'coalesce', `${kind} @ u=0.06 must report stage 'coalesce'`);
    assert.equal(sPullT1.phase, 'gravity_pull', `${kind} @ u=0.38 must report phase 'gravity_pull'`);
    assert.equal(sPullT1.stage, 'gravity_pull', `${kind} @ u=0.38 must report stage 'gravity_pull'`);
    assert.equal(sColT1.phase, 'singularity_collapse', `${kind} @ u=0.68 must report phase 'singularity_collapse'`);
    assert.equal(sColT1.stage, 'singularity_collapse', `${kind} @ u=0.68 must report stage 'singularity_collapse'`);
    assert.equal(sAfter.phase, 'aftermath', `${kind} @ u=0.90 must report phase 'aftermath'`);
    assert.equal(sAfter.stage, 'aftermath', `${kind} @ u=0.90 must report stage 'aftermath'`);

    assert.equal(sCoal.radiusM, spec.radiusM, `${kind}: coalesce radiusM must match spec`);
    assert.equal(sPullT1.radiusM, spec.radiusM, `${kind}: gravity_pull radiusM must match spec`);
    assert.equal(sColT1.radiusM, spec.radiusM, `${kind}: singularity_collapse radiusM must match spec`);
    assert.equal(sAfter.radiusM, spec.radiusM, `${kind}: aftermath radiusM must match spec`);

    // groundLayer.scale.y === 1.0 strictly across every phase
    for (const [label, sample] of [
      ['coalesce (0.06)', sCoal],
      ['gravity_pull (0.38)', sPullT1],
      ['singularity_collapse (0.68)', sColT1],
      ['aftermath (0.90)', sAfter],
    ] as const) {
      assert.ok(
        Math.abs(sample.groundScaleY - 1.0) < 1e-6,
        `${kind} @ ${label}: groundLayer.scale.y must be 1.0 (got ${sample.groundScaleY})`,
      );
    }

    // Dynamic consecutive-stage core/funnel/ground/orbit articulation: coalesce -> gravity_pull
    const coalToPullDelta =
      arrayL1Delta(sCoal.groundTransforms, sPullT1.groundTransforms)
      + arrayL1Delta(sCoal.coreTransforms, sPullT1.coreTransforms)
      + arrayL1Delta(sCoal.funnelTransforms, sPullT1.funnelTransforms)
      + arrayL1Delta(sCoal.orbitTransforms, sPullT1.orbitTransforms);
    const coalToPullBoxDelta =
      Math.abs(sPullT1.overallDiag - sCoal.overallDiag)
      + Math.abs(sPullT1.coreDiag - sCoal.coreDiag)
      + Math.abs(sPullT1.funnelDiag - sCoal.funnelDiag);
    assert.ok(
      coalToPullDelta > 0.15 || coalToPullBoxDelta > 0.15,
      `${kind}: expected measurable core/funnel articulation from coalesce (0.06) -> gravity_pull (0.38) `
      + `(xformL1=${coalToPullDelta.toFixed(4)}, boxDelta=${coalToPullBoxDelta.toFixed(4)})`,
    );

    // Dynamic consecutive-stage articulation: gravity_pull -> singularity_collapse
    const pullToColDelta =
      arrayL1Delta(sPullT1.groundTransforms, sColT1.groundTransforms)
      + arrayL1Delta(sPullT1.coreTransforms, sColT1.coreTransforms)
      + arrayL1Delta(sPullT1.funnelTransforms, sColT1.funnelTransforms)
      + arrayL1Delta(sPullT1.orbitTransforms, sColT1.orbitTransforms);
    const pullToColBoxDelta =
      Math.abs(sColT1.overallDiag - sPullT1.overallDiag)
      + Math.abs(sColT1.coreDiag - sPullT1.coreDiag)
      + Math.abs(sColT1.funnelDiag - sPullT1.funnelDiag);
    assert.ok(
      pullToColDelta > 0.10 || pullToColBoxDelta > 0.10,
      `${kind}: expected measurable core/funnel articulation from gravity_pull (0.38) -> singularity_collapse (0.68) `
      + `(xformL1=${pullToColDelta.toFixed(4)}, boxDelta=${pullToColBoxDelta.toFixed(4)})`,
    );

    // Non-zero live frame-to-frame motion during gravity_pull (t=1.20 -> t=1.80) and singularity_collapse (t=2.00 -> t=2.60)
    assert.ok(
      sPullT2.auraTime > sPullT1.auraTime + 0.55,
      `${kind} @ gravity_pull: auraMat.uniforms.uTime must advance across frames`,
    );
    const pullLiveDelta = arrayL1Delta(sPullT1.pivotTransforms, sPullT2.pivotTransforms);
    assert.ok(
      pullLiveDelta > 0.02,
      `${kind} @ gravity_pull: expected non-zero orbital/funnel motion between t=1.20 and t=1.80 (L1=${pullLiveDelta.toFixed(4)})`,
    );
    const colLiveDelta = arrayL1Delta(sColT1.pivotTransforms, sColT2.pivotTransforms);
    assert.ok(
      colLiveDelta > 0.02,
      `${kind} @ singularity_collapse: expected non-zero collapse motion between t=2.00 and t=2.60 (L1=${colLiveDelta.toFixed(4)})`,
    );

    // Consecutive-stage articulation & clean aftermath fadeout: singularity_collapse -> aftermath
    const colToAfterDelta =
      arrayL1Delta(sColT1.groundTransforms, sAfter.groundTransforms)
      + arrayL1Delta(sColT1.coreTransforms, sAfter.coreTransforms)
      + arrayL1Delta(sColT1.funnelTransforms, sAfter.funnelTransforms)
      + arrayL1Delta(sColT1.orbitTransforms, sAfter.orbitTransforms);
    const colToAfterBoxDelta =
      Math.abs(sAfter.overallDiag - sColT1.overallDiag)
      + Math.abs(sAfter.coreDiag - sColT1.coreDiag)
      + Math.abs(sAfter.orbitDiag - sColT1.orbitDiag);
    assert.ok(
      colToAfterDelta > 0.08 || colToAfterBoxDelta > 0.08,
      `${kind}: expected measurable structural delta from singularity_collapse (0.68) -> aftermath (0.90) `
      + `(xformL1=${colToAfterDelta.toFixed(4)}, boxDelta=${colToAfterBoxDelta.toFixed(4)})`,
    );
    assert.ok(
      sAfter.auraOpacity < 0.45,
      `${kind} @ aftermath (0.90): auraMat.uniforms.uOpacity must fade cleanly (< 0.45, got ${sAfter.auraOpacity.toFixed(4)})`,
    );
    assert.ok(
      sAfter.auraOpacity < sPullT1.auraOpacity * 0.55,
      `${kind} @ aftermath (0.90): auraMat.uniforms.uOpacity (${sAfter.auraOpacity.toFixed(4)}) must drop below 55% of gravity_pull (${sPullT1.auraOpacity.toFixed(4)})`,
    );

    // Verify smooth real-time stepping via update(dt) transitions cleanly through all 4 phases in order
    view.clear();
    const dur = 2.0;
    const stepId = view.spawn(kind, [0, 0, 0], 0.15, { duration: dur, initialProgress: 0.01 });
    assert.ok(stepId > 0);
    const observedOrder: CelestialVortexPhase[] = [];
    const recordPhase = () => {
      const cur = view.getActiveSlots()[0]?.phase;
      if (cur && observedOrder[observedOrder.length - 1] !== cur) {
        observedOrder.push(cur);
      }
    };
    recordPhase();
    for (let step = 0; step < 39; step++) {
      view.update(0.05);
      recordPhase();
    }
    assert.deepEqual(
      observedOrder,
      ['coalesce', 'gravity_pull', 'singularity_collapse', 'aftermath'],
      `${kind}: stepping through duration must transition cleanly coalesce -> gravity_pull -> singularity_collapse -> aftermath`,
    );
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Suite 3 — 12-Slot Pooling (3 x 4), FIFO Oldest-Slot Recycling, Full
//           NaN/Infinity Sanitization, Expiration, `clear()`, & Idempotent `dispose()`
// ============================================================================

test('CelestialVortexVfxView: 12-Slot Pooling (3 x 4), FIFO Oldest-Slot Recycling (5 Same-Kind Spawns Cap at 3 / 12 Total), Full NaN/Infinity Sanitization (0 Non-Finite Matrix Entries), Natural Expiration, clear(), & Idempotent dispose() (Post-Dispose spawn returns -1)', () => {
  const scene = new THREE.Scene();
  const view = new CelestialVortexVfxView(scene);

  assert.equal(scene.children.includes(view.group), true, 'constructor must attach view.group to scene');
  assert.equal(view.getActiveCount(), 0, 'starts with getActiveCount() === 0');
  assert.equal(view.getActiveSlots().length, 0, 'starts with getActiveSlots().length === 0');
  assert.equal(view.getActiveInstances().length, 0, 'starts with getActiveInstances().length === 0');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `pooled slot "${child.name}" must start hidden`);
  }

  // Snapshot exact baseline scene-graph & GPU resource sets immediately after construction
  const baseline = snapshotPoolResources(view.group);
  assert.equal(
    baseline.rootChildCount,
    EXPECTED_TOTAL_POOL_SLOTS,
    `expected ${EXPECTED_TOTAL_POOL_SLOTS} pre-allocated pooled vortex roots (4 kinds x ${EXPECTED_POOL_PER_KIND} slots)`,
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

  // 3A. Spawning 5 instances of the same kind recycles the oldest of its 3 dedicated slots (FIFO)
  const sameKindIds: number[] = [];
  for (let i = 0; i < 5; i++) {
    const id = view.spawn('solar_corona_maelstrom', [i * 6, 0, -i * 2], 0.30 * i, {
      scale: 0.9 + i * 0.08,
      radiusM: 5.5 + i * 1.0,
      initialProgress: 0.42,
    });
    assert.ok(id > 0, `solar spawn #${i + 1} must return positive id`);
    sameKindIds.push(id);
  }
  assert.equal(
    view.getActiveCount(),
    CELESTIAL_VORTEX_POOL_PER_KIND,
    'spawning 5 vortexes of the same kind must cap active count at CELESTIAL_VORTEX_POOL_PER_KIND (3)',
  );
  const activeSolarOnly = view.getActiveSlots();
  assert.equal(activeSolarOnly.length, CELESTIAL_VORTEX_POOL_PER_KIND, 'getActiveSlots() must report exactly 3 active solar vortexes');
  assert.equal(
    activeSolarOnly.some((slot) => slot.id === sameKindIds[0]),
    false,
    '1st (oldest) solar_corona_maelstrom slot must be recycled on 4th spawn',
  );
  assert.equal(
    activeSolarOnly.some((slot) => slot.id === sameKindIds[1]),
    false,
    '2nd (next-oldest) solar_corona_maelstrom slot must be recycled on 5th spawn',
  );
  for (const survivingId of [sameKindIds[2], sameKindIds[3], sameKindIds[4]]) {
    assert.equal(
      activeSolarOnly.some((slot) => slot.id === survivingId),
      true,
      `surviving solar_corona_maelstrom spawn id=${survivingId} must remain active`,
    );
  }
  const latestRecycled = activeSolarOnly.find((slot) => slot.id === sameKindIds[4]);
  assert.ok(latestRecycled, '5th solar_corona_maelstrom spawn must be active in recycled slot');
  assert.equal(latestRecycled.radiusM, 9.5, '5th spawn recycled slot must adopt radiusM (9.5)');

  // Verify slot 0 received 4th spawn (i=3 -> pos [18, 0, -6], yaw 0.90) & slot 1 received 5th spawn (i=4 -> pos [24, 0, -8], yaw 1.20)
  const recycledSolarSlot0 = getSlotRoot(view, 'solar_corona_maelstrom', 0);
  const { vortexPivot: recycledSolarPivot0 } = getSlotHierarchy(recycledSolarSlot0, 'solar_corona_maelstrom', 0);
  assert.ok(
    recycledSolarSlot0.position.distanceTo(new THREE.Vector3(18, 0, -6)) < 1e-4,
    'recycled slot 0 must adopt 4th spawn ground position (18, 0, -6)',
  );
  assert.ok(
    Math.abs(recycledSolarPivot0.rotation.y - 0.90) < 1e-4,
    'recycled slot 0 must adopt 4th spawn yaw (0.90)',
  );
  const recycledSolarSlot1 = getSlotRoot(view, 'solar_corona_maelstrom', 1);
  const { vortexPivot: recycledSolarPivot1 } = getSlotHierarchy(recycledSolarSlot1, 'solar_corona_maelstrom', 1);
  assert.ok(
    recycledSolarSlot1.position.distanceTo(new THREE.Vector3(24, 0, -8)) < 1e-4,
    'recycled slot 1 must adopt 5th spawn ground position (24, 0, -8)',
  );
  assert.ok(
    Math.abs(recycledSolarPivot1.rotation.y - 1.20) < 1e-4,
    'recycled slot 1 must adopt 5th spawn yaw (1.20)',
  );
  assertZeroAllocations('after 5 same-kind spawns FIFO recycling');

  // 3B. Saturate ALL 12 slots (3 per kind across all 4 kinds) concurrently
  view.clear();
  const spawnedIdsByKind: Record<CelestialVortexKind, number[]> = {
    solar_corona_maelstrom: [],
    glacial_blizzard_gyre: [],
    tempest_cyclone_eye: [],
    nightlord_event_horizon: [],
  };

  for (let k = 0; k < CELESTIAL_VORTEX_KINDS.length; k++) {
    const kind = CELESTIAL_VORTEX_KINDS[k];
    for (let p = 0; p < CELESTIAL_VORTEX_POOL_PER_KIND; p++) {
      const origin = p === 0
        ? new THREE.Vector3(k * 18 - 27, 0, p * 16)
        : p === 1
          ? ([k * 18 - 27, 0, p * 16] as const)
          : { x: k * 18 - 27, y: 0, z: p * 16 };
      const aim: CelestialVortexAimInput = p === 0
        ? 0.35 * k
        : p === 1
          ? { x: Math.sin(0.5 * k + 0.4), y: 0, z: Math.cos(0.5 * k + 0.4) }
          : new THREE.Vector3(-0.4, 0.2, 0.9);
      const id = view.spawn(kind, origin, aim, {
        scale: 0.9 + p * 0.2,
        radiusM: getSpec(kind).radiusM + (p - 1) * 1.2,
        ...(p === 2 ? { uNorm: 0.68 } : { initialProgress: 0.06 + p * 0.36 }),
      });
      assert.ok(id > 0, `12-slot saturation spawn(${kind}, ${p}) must return positive id`);
      spawnedIdsByKind[kind].push(id);
    }
  }
  assert.equal(view.getActiveCount(), CELESTIAL_VORTEX_POOL_SIZE, 'all 12 pooled slots must be active concurrently');
  assert.equal(view.getActiveSlots().length, CELESTIAL_VORTEX_POOL_SIZE, 'getActiveSlots() must report all 12 active slots');

  // Recycle oldest slot on nightlord_event_horizon while all 12 slots are saturated
  const oldestNightId = spawnedIdsByKind.nightlord_event_horizon[0];
  const recycledNightId = view.spawn('nightlord_event_horizon', [-14, 0, 12], -0.92, {
    scale: 1.15,
    radiusM: 9.5,
    initialProgress: 0.68,
    colorHex: 0xffffff,
  });
  assert.ok(recycledNightId > 0 && recycledNightId !== oldestNightId, '4th nightlord spawn must recycle oldest slot with fresh id');
  assert.equal(view.getActiveCount(), CELESTIAL_VORTEX_POOL_SIZE, 'total active count must remain strictly capped at 12');
  const nightSlots = view.getActiveSlots().filter((s) => s.kind === 'nightlord_event_horizon');
  assert.equal(nightSlots.length, CELESTIAL_VORTEX_POOL_PER_KIND, 'nightlord_event_horizon active count must stay capped at 3');
  assert.equal(nightSlots.some((s) => s.id === oldestNightId), false, 'oldest nightlord slot must be recycled');
  assert.equal(nightSlots.some((s) => s.id === recycledNightId), true, 'new nightlord slot must be active');

  for (let step = 0; step < 4; step++) {
    view.update(0.05);
    assertAllTransformsFinite(view.group, `12-slot saturated update ${step}`);
    assertMaterialsAndHdrAudit(view.group, `12-slot saturated update ${step}`);
  }
  assertZeroAllocations('after 12-slot saturation + oldest-slot recycling + updates');

  // 3C. Full NaN / Infinity / -Infinity Sanitization Stress Test (0 non-finite matrix entries!)
  view.clear();
  assert.doesNotThrow(() => {
    for (const kind of CELESTIAL_VORTEX_KINDS) {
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

    view.update(Number.NaN, Number.POSITIVE_INFINITY);
    view.update(Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY);
    view.update(Number.NEGATIVE_INFINITY, Number.NaN);
    view.update(0.016, 1.0);
  }, 'NaN/Infinity inputs to spawn() and update() must never throw');

  assert.equal(view.getActiveCount(), CELESTIAL_VORTEX_POOL_SIZE, 'all 12 NaN-sanitized slots should remain active after safe update');

  // Traverse EVERY mesh & group in view.group and verify 0 non-finite matrixWorld entries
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
    checkedMatrixElements >= CELESTIAL_VORTEX_POOL_SIZE * MIN_MESHES_PER_SLOT * 16,
    'must audit matrixWorld elements on every node in the 12-slot scene graph',
  );
  assert.equal(
    nonFiniteElements,
    0,
    `expected 0 non-finite matrixWorld elements after NaN/Infinity stress test (found ${nonFiniteElements})`,
  );
  assertAllTransformsFinite(view.group, 'NaN/Infinity stress test');
  assertMaterialsAndHdrAudit(view.group, 'NaN/Infinity stress test');

  for (const kind of CELESTIAL_VORTEX_KINDS) {
    for (let p = 0; p < CELESTIAL_VORTEX_POOL_PER_KIND; p++) {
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

  // 3D. Natural Auto-Expiration when age >= duration
  view.clear();
  for (const kind of CELESTIAL_VORTEX_KINDS) {
    const id = view.spawn(kind, [0, 0, 0], 0.15, {
      duration: 0.60,
      initialProgress: 0.50,
    });
    assert.ok(id > 0);
  }
  assert.equal(view.getActiveCount(), CELESTIAL_VORTEX_KINDS.length);

  advanceTime(view, 0.35, 0.05);
  assert.equal(view.getActiveCount(), 0, 'all slots must auto-expire cleanly once age >= duration');
  assert.equal(view.getActiveSlots().length, 0, 'getActiveSlots() must be empty after natural expiration');
  for (const slot of getInternalPoolSlots(view)) {
    assert.equal(slot.active, false, `expired slot "${slot.root.name}" must set active = false`);
    assert.equal(slot.root.visible, false, `expired slot "${slot.root.name}" must hide cleanly`);
  }
  assertZeroAllocations('after natural expiration');

  // 3E. clear() resets active count to 0 and hides all roots
  for (const kind of CELESTIAL_VORTEX_KINDS) {
    view.spawn(kind, [0, 0, 0], 0.25, { initialProgress: 0.42 });
  }
  assert.equal(view.getActiveCount(), CELESTIAL_VORTEX_KINDS.length);
  view.clear();
  assert.equal(view.getActiveCount(), 0, 'clear() must reset getActiveCount() to 0');
  assert.equal(view.getActiveSlots().length, 0, 'clear() must empty getActiveSlots()');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `clear() must hide pooled slot "${child.name}"`);
  }
  assertZeroAllocations('after clear()');

  // 3F. Instrumented single-pass dispose(), idempotent double dispose(), & post-dispose spawn() returns -1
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
    view.spawn('solar_corona_maelstrom', new THREE.Vector3(0, 0, 0)),
    -1,
    'spawn() after dispose() must return -1',
  );
  assert.equal(
    view.spawn('nightlord_event_horizon', [0, 0, 0], 0.5, { colorHex: 0xffffff, initialProgress: 0.42, radiusM: 9.5 }),
    -1,
    'spawn() with opts after dispose() must return -1',
  );
  assert.doesNotThrow(() => view.update(0.05), 'update() after dispose() must not throw');
  assert.doesNotThrow(() => view.clear(), 'clear() after dispose() must not throw');
  assert.equal(view.getActiveCount(), 0, 'getActiveCount() remains 0 after post-dispose calls');
  assert.equal(scene.children.length, 0, 'scene.children remains empty after post-dispose calls');
});
