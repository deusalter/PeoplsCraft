// Milestone B41: Unit tests for Pooled, Zero-Allocation Sculpted 3D Elemental
// Nova-Pillar & Sky-Beam Eruption Arts VFX (`src/render/novaPillarVfx.ts`).
// 1. C41 1:1 Parity & Static/Runtime AAA Craft Audit across ALL 12 pool slots (`3 x 4`)
//    + standalone `createNovaPillarModel(kind, options?)` (exact C41 kind list, element,
//    radiusM, defaultDuration, Glacial maxShellAlpha <= 0.48 & Nightlord maxShellAlpha <= 0.34,
//    zero BoxGeometry/BoxBufferGeometry, zero AdditiveBlending, NormalBlending enforced,
//    Math.pow(..., 2.2) sRGB-to-linear decoding, NOVA_PILLAR_MAX_HDR === 1.80,
//    rotation.order = 'YXZ', CatmullRomCurve3 smooth curves, grazing-Fresnel PILLAR_AURA_FRAG
//    with min(col, vec3(1.68)), fbm3, fresnel, uMaxAlpha & zero crossing-sine polka-dots,
//    0 unnamed nodes, HDR <= 1.80, finite vertex color luminance <= 0.642 & world-space
//    top-cap <= 0.65, >= 22 sculpted named meshes/slot across all 4 layers)
// 2. Exact 'YXZ' Aim Alignment (< 0.01 deg drift for scalar yaw AND {x,y,z} / [x,y,z] /
//    THREE.Vector3 3D forward vectors), Strict Ground Clearance (minY >= 0.01 across 25
//    samples u in [0.01, 0.99] AND extreme scale x radiusM matrix with groundLayer.scale.y === 1.0),
//    & 4-Stage Pillar Eruption Choreography (`telegraph -> ignition_beam -> sustained_nova ->
//    afterglow`, measurable vertical beam height rise from telegraph -> ignition_beam,
//    radiusM footprint expansion, consecutive-stage structural deltas, live sustained_nova
//    orbital rotation/shimmer t = 1.0 -> 1.6, & clean afterglow fadeout)
// 3. Zero-Allocation 12-Slot Pooling (`3 x 4`), Oldest-Slot Recycling (4th same-kind caps at 3),
//    Full NaN/Infinity Sanitization Stress Test (0 non-finite matrixWorld entries + minY >= 0.01),
//    Natural Expiration (`age >= duration`), `clear()`, & Idempotent `dispose()`
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  NOVA_PILLAR_KINDS,
  NOVA_PILLAR_MAX_HDR,
  NOVA_PILLAR_POOL_PER_KIND,
  NOVA_PILLAR_POOL_SIZE,
  NOVA_PILLAR_SPECS,
  NovaPillarVfxView,
  createNovaPillarModel,
  srgbHexToLinear,
  type NovaPillarAimInput,
  type NovaPillarElement,
  type NovaPillarKind,
  type NovaPillarPhase,
  type NovaPillarSpec,
} from '../../src/render/novaPillarVfx';

const EXPECTED_KINDS: readonly NovaPillarKind[] = [
  'solar_zenith_column',
  'glacial_spire_eruption',
  'tempest_fulmination_pillar',
  'nightlord_abyssal_pillar',
];

const EXPECTED_C41_PARITY: Readonly<
  Record<
    NovaPillarKind,
    {
      readonly element: NovaPillarElement;
      readonly radiusM: number;
      readonly defaultDuration: number;
      readonly maxShellAlphaCap: number;
    }
  >
> = {
  solar_zenith_column: {
    element: 'solar',
    radiusM: 6.5,
    defaultDuration: 1.85,
    maxShellAlphaCap: 0.72,
  },
  glacial_spire_eruption: {
    element: 'frost',
    radiusM: 6.0,
    defaultDuration: 1.90,
    maxShellAlphaCap: 0.48,
  },
  tempest_fulmination_pillar: {
    element: 'storm',
    radiusM: 7.5,
    defaultDuration: 1.80,
    maxShellAlphaCap: 0.72,
  },
  nightlord_abyssal_pillar: {
    element: 'void',
    radiusM: 8.0,
    defaultDuration: 2.10,
    maxShellAlphaCap: 0.34,
  },
};

const EXPECTED_POOL_PER_KIND = 3;
const EXPECTED_TOTAL_POOL_SLOTS = EXPECTED_KINDS.length * EXPECTED_POOL_PER_KIND; // 12
const SPEC_HDR_LIMIT = 1.68 + 1e-6;
const RUNTIME_HDR_LIMIT = NOVA_PILLAR_MAX_HDR + 1e-5; // 1.80001
const VERTEX_LUM_LIMIT = 0.6421; // strictly <= 0.642 linear luminance
const WORLD_TOPCAP_LUM_LIMIT = 0.6501; // strictly <= 0.65 world-space top-cap luminance
const MIN_GROUND_CLEARANCE_Y = 0.01;
const MIN_MESHES_PER_SLOT = 22;
const MAX_AIM_DRIFT_DEG = 0.01;

// 25 evenly-spaced progress samples spanning telegraph, ignition_beam, sustained_nova, and afterglow
const GROUND_SWEEP_US: readonly number[] = Array.from(
  { length: 25 },
  (_, i) => +(0.01 + (i / 24) * 0.98).toFixed(4),
);

const SPEC_BY_KIND = new Map<NovaPillarKind, NovaPillarSpec>(
  NOVA_PILLAR_SPECS.map((s) => [s.key, s]),
);

interface InternalPoolSlotRef {
  readonly kind: NovaPillarKind;
  readonly slotIndex: number;
  readonly active: boolean;
  readonly root: THREE.Group;
  readonly pillarPivot: THREE.Group;
  readonly groundLayer: THREE.Group;
  readonly beamLayer: THREE.Group;
  readonly ringLayer: THREE.Group;
  readonly crownLayer: THREE.Group;
  readonly auraMat: THREE.ShaderMaterial;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
}

function getInternalPoolSlots(view: NovaPillarVfxView): readonly InternalPoolSlotRef[] {
  const slots = (view as unknown as { slots?: readonly InternalPoolSlotRef[] }).slots;
  assert.ok(
    Array.isArray(slots) && slots.length === EXPECTED_TOTAL_POOL_SLOTS,
    `expected ${EXPECTED_TOTAL_POOL_SLOTS} pre-allocated internal pool slots`,
  );
  return slots;
}

function getInternalPoolSlot(
  view: NovaPillarVfxView,
  kind: NovaPillarKind,
  slotIndex: number,
): InternalPoolSlotRef {
  const slot = getInternalPoolSlots(view).find((s) => s.kind === kind && s.slotIndex === slotIndex);
  assert.ok(slot, `missing internal pool slot for "${kind}"[${slotIndex}]`);
  return slot;
}

function getSpec(kind: NovaPillarKind): NovaPillarSpec {
  const spec = SPEC_BY_KIND.get(kind);
  assert.ok(spec, `NOVA_PILLAR_SPECS missing spec for "${kind}"`);
  return spec;
}

function expectedPhaseForU(u: number): NovaPillarPhase {
  if (u < 0.18) return 'telegraph';
  if (u < 0.44) return 'ignition_beam';
  if (u < 0.76) return 'sustained_nova';
  return 'afterglow';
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

function getSlotRoot(view: NovaPillarVfxView, kind: NovaPillarKind, slotIndex = 0): THREE.Group {
  const root = view.group.getObjectByName(`nova_pillar_${kind}_${slotIndex}`);
  assert.ok(root instanceof THREE.Group, `missing pooled slot root "nova_pillar_${kind}_${slotIndex}"`);
  return root;
}

function findSingleActiveSlot(
  view: NovaPillarVfxView,
  kind: NovaPillarKind,
): { root: THREE.Group; slotIndex: number; slot: InternalPoolSlotRef } {
  const prefix = `nova_pillar_${kind}_`;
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
  kind: NovaPillarKind,
  slotIndex: number,
): {
  pillarPivot: THREE.Group;
  groundLayer: THREE.Group;
  beamLayer: THREE.Group;
  ringLayer: THREE.Group;
  crownLayer: THREE.Group;
} {
  const pillarPivot = slotRoot.getObjectByName(`nova_pillar_pivot_${kind}_${slotIndex}`);
  const groundLayer = slotRoot.getObjectByName(`nova_pillar_ground_${kind}_${slotIndex}`);
  const beamLayer = slotRoot.getObjectByName(`nova_pillar_beam_${kind}_${slotIndex}`);
  const ringLayer = slotRoot.getObjectByName(`nova_pillar_rings_${kind}_${slotIndex}`);
  const crownLayer = slotRoot.getObjectByName(`nova_pillar_crown_${kind}_${slotIndex}`);
  assert.ok(pillarPivot instanceof THREE.Group, `missing pillarPivot for ${slotRoot.name}`);
  assert.ok(groundLayer instanceof THREE.Group, `missing groundLayer for ${slotRoot.name}`);
  assert.ok(beamLayer instanceof THREE.Group, `missing beamLayer for ${slotRoot.name}`);
  assert.ok(ringLayer instanceof THREE.Group, `missing ringLayer for ${slotRoot.name}`);
  assert.ok(crownLayer instanceof THREE.Group, `missing crownLayer for ${slotRoot.name}`);
  return { pillarPivot, groundLayer, beamLayer, ringLayer, crownLayer };
}

function getSlotAuraMaterial(slotRoot: THREE.Group, kind: NovaPillarKind): THREE.ShaderMaterial {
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
  kind: NovaPillarKind,
  context: string,
): void {
  const uMaxAlpha = auraMat.uniforms?.uMaxAlpha?.value as number;
  assert.ok(
    typeof uMaxAlpha === 'number' && Number.isFinite(uMaxAlpha) && uMaxAlpha > 0,
    `${context} (${kind}): auraMat.uniforms.uMaxAlpha must be finite > 0 (got ${uMaxAlpha})`,
  );
  const cap = EXPECTED_C41_PARITY[kind].maxShellAlphaCap;
  assert.ok(
    uMaxAlpha <= cap + 1e-6,
    `${context} (${kind}): auraMat.uniforms.uMaxAlpha (${uMaxAlpha}) exceeds required cap <= ${cap}`,
  );
  if (kind === 'glacial_spire_eruption') {
    assert.ok(
      uMaxAlpha <= 0.48 + 1e-6,
      `${context} (${kind}): Glacial uMaxAlpha (${uMaxAlpha}) must be <= 0.48`,
    );
  }
  if (kind === 'nightlord_abyssal_pillar') {
    assert.ok(
      uMaxAlpha <= 0.34 + 1e-6,
      `${context} (${kind}): Nightlord uMaxAlpha (${uMaxAlpha}) must be <= 0.34`,
    );
  }
}

function advanceTime(view: NovaPillarVfxView, totalDt: number, stepDt = 0.05): void {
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
            `${context}: "${obj.name || obj.type}" material.color.${ch}=${val.toFixed(4)} exceeds HDR limit ${NOVA_PILLAR_MAX_HDR}`,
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
                  `${context}: "${obj.name || obj.type}" ShaderMaterial uniform ${uName}.${ch}=${val.toFixed(4)} exceeds HDR limit ${NOVA_PILLAR_MAX_HDR}`,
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
  assert.ok(match && match[1].length > 50, `novaPillarVfx.ts must define ${constName} GLSL shader`);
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
// Suite 1 — C41 1:1 Parity & Static/Runtime AAA Craft Audit across ALL 12 Pool
//           Slots + Standalone `createNovaPillarModel`
// ============================================================================

test('NovaPillarVfxView: C41 1:1 Parity & Static/Runtime AAA Craft Audit across ALL 12 Pool Slots + Standalone createNovaPillarModel (Zero BoxGeometry/AdditiveBlending/Polka-Dots, NormalBlending, Math.pow sRGB-to-Linear, CatmullRomCurve3, HDR <= 1.80, Lum <= 0.642/0.65, Glacial <= 0.48 / Nightlord <= 0.34, 0 Unnamed Nodes, >= 22 Sculpted Meshes/Slot)', () => {
  // 1A. Exact 1:1 C41 Parity: NOVA_PILLAR_KINDS & NOVA_PILLAR_SPECS element / radiusM / defaultDuration / maxShellAlpha
  assert.equal(NOVA_PILLAR_MAX_HDR, 1.80, 'NOVA_PILLAR_MAX_HDR must equal 1.80');
  assert.equal(NOVA_PILLAR_POOL_PER_KIND, EXPECTED_POOL_PER_KIND, 'NOVA_PILLAR_POOL_PER_KIND must equal 3');
  assert.equal(NOVA_PILLAR_POOL_SIZE, EXPECTED_TOTAL_POOL_SLOTS, 'NOVA_PILLAR_POOL_SIZE must equal 12 (3 x 4)');
  assert.deepEqual(
    [...NOVA_PILLAR_KINDS],
    [...EXPECTED_KINDS],
    'NOVA_PILLAR_KINDS must match exact C41 4-archetype list',
  );
  assert.equal(NOVA_PILLAR_SPECS.length, 4, 'NOVA_PILLAR_SPECS must contain all 4 specs');
  assert.deepEqual(
    NOVA_PILLAR_SPECS.map((s) => s.key),
    [...EXPECTED_KINDS],
    'NOVA_PILLAR_SPECS keys must match NOVA_PILLAR_KINDS',
  );
  assert.deepEqual(
    NOVA_PILLAR_SPECS.map((s) => s.id),
    [...EXPECTED_KINDS],
    'NOVA_PILLAR_SPECS ids must match NOVA_PILLAR_KINDS',
  );

  for (const spec of NOVA_PILLAR_SPECS) {
    const parity = EXPECTED_C41_PARITY[spec.key];
    assert.equal(
      spec.element,
      parity.element,
      `${spec.key}: C41 element parity mismatch (expected "${parity.element}", got "${spec.element}")`,
    );
    assert.equal(
      spec.radiusM,
      parity.radiusM,
      `${spec.key}: C41 radiusM parity mismatch (expected ${parity.radiusM}, got ${spec.radiusM})`,
    );
    assert.ok(
      Math.abs(spec.defaultDuration - parity.defaultDuration) < 1e-6,
      `${spec.key}: C41 defaultDuration parity mismatch (expected ${parity.defaultDuration}, got ${spec.defaultDuration})`,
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

  // Explicit C41 translucency caps on Glacial & Nightlord specs
  assert.ok(
    getSpec('glacial_spire_eruption').maxShellAlpha <= 0.48,
    'glacial_spire_eruption.maxShellAlpha must be <= 0.48',
  );
  assert.ok(
    getSpec('nightlord_abyssal_pillar').maxShellAlpha <= 0.34,
    'nightlord_abyssal_pillar.maxShellAlpha must be <= 0.34',
  );

  // 1B. Comment-stripped static source audit on src/render/novaPillarVfx.ts
  const srcPath = path.resolve(process.cwd(), 'src/render/novaPillarVfx.ts');
  const srcText = fs.readFileSync(srcPath, 'utf8');
  const codeOnly = srcText
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

  assert.equal(/\bBoxGeometry\b/.test(codeOnly), false, 'novaPillarVfx.ts must contain ZERO BoxGeometry occurrences');
  assert.equal(/\bBoxBufferGeometry\b/.test(codeOnly), false, 'novaPillarVfx.ts must contain ZERO BoxBufferGeometry occurrences');
  assert.equal(/\bAdditiveBlending\b/.test(codeOnly), false, 'novaPillarVfx.ts must contain ZERO AdditiveBlending occurrences');
  assert.match(
    codeOnly,
    /\bNormalBlending\b/,
    'novaPillarVfx.ts must explicitly enforce THREE.NormalBlending',
  );
  assert.match(
    codeOnly,
    /Math\.pow\(.+?,\s*2\.2\)/,
    'novaPillarVfx.ts must perform explicit Math.pow(..., 2.2) sRGB-to-linear decoding',
  );
  assert.match(
    codeOnly,
    /\bNOVA_PILLAR_MAX_HDR\s*=\s*1\.80?\b/,
    'novaPillarVfx.ts must define NOVA_PILLAR_MAX_HDR = 1.80',
  );
  assert.match(
    codeOnly,
    /rotation\.order\s*=\s*['"]YXZ['"]/,
    'novaPillarVfx.ts must explicitly set rotation.order = "YXZ"',
  );
  assert.match(
    codeOnly,
    /\bCatmullRomCurve3\b/,
    'novaPillarVfx.ts must use CatmullRomCurve3 for smooth curved ribbons/lightning/arcs',
  );

  // Extract PILLAR_AURA_FRAG and verify grazing-Fresnel + min(col, vec3(1.68)) + fbm3 + uMaxAlpha + zero crossing-sine polka-dots
  auditFragmentShaderCleanliness(srcText, 'PILLAR_AURA_FRAG');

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

  // 1D. Audit standalone createNovaPillarModel(kind, options?) for all 4 archetypes
  //     (default options + custom options + idempotent dispose)
  const mountScene = new THREE.Scene();
  const standaloneConfigs = [
    { label: 'default', opts: undefined },
    {
      label: 'custom options (progress=0.58, radiusM=9.0, scale=1.15, colorHex=0xffffff)',
      opts: { progress: 0.58, radiusM: 9.0, scale: 1.15, colorHex: 0xffffff, yaw: 0.42, time: 1.5 },
    },
  ] as const;

  for (const kind of NOVA_PILLAR_KINDS) {
    for (const cfg of standaloneConfigs) {
      const model = createNovaPillarModel(kind, cfg.opts);
      mountScene.add(model.root);
      assert.equal(model.kind, kind, `${kind} (${cfg.label}): standalone model.kind mismatch`);
      assert.equal(model.spec.key, kind, `${kind} (${cfg.label}): standalone model.spec.key mismatch`);
      assert.equal(model.root.visible, true, `${kind} (${cfg.label}): standalone model.root must be visible`);
      assert.equal(
        model.pillarPivot.rotation.order,
        'YXZ',
        `${kind} (${cfg.label}): standalone pillarPivot.rotation.order must be 'YXZ'`,
      );
      assert.equal(
        model.auraMat.blending,
        THREE.NormalBlending,
        `${kind} (${cfg.label}): standalone auraMat must use NormalBlending`,
      );
      assertKindMaxAlphaCap(model.auraMat, kind, `standalone createNovaPillarModel(${cfg.label})`);
      assertZeroUnnamedNodes(model.root, `standalone createNovaPillarModel(${kind}, ${cfg.label})`);

      const modelMeshes = collectMeshes(model.root);
      assert.ok(
        modelMeshes.length >= MIN_MESHES_PER_SLOT,
        `${kind} (${cfg.label}): standalone model must have >= ${MIN_MESHES_PER_SLOT} sculpted named meshes (got ${modelMeshes.length})`,
      );
      assert.ok(collectMeshes(model.groundLayer).length >= 1, `${kind} (${cfg.label}): standalone groundLayer must contain sculpted meshes`);
      assert.ok(collectMeshes(model.beamLayer).length >= 1, `${kind} (${cfg.label}): standalone beamLayer must contain sculpted meshes`);
      assert.ok(collectMeshes(model.ringLayer).length >= 1, `${kind} (${cfg.label}): standalone ringLayer must contain sculpted meshes`);
      assert.ok(collectMeshes(model.crownLayer).length >= 1, `${kind} (${cfg.label}): standalone crownLayer must contain sculpted meshes`);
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
  const view = new NovaPillarVfxView(scene);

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

  // Verify >= 22 sculpted named meshes, YXZ pivot, all 4 layers, and auraMat + uMaxAlpha caps on EVERY slot
  for (const kind of NOVA_PILLAR_KINDS) {
    for (let p = 0; p < NOVA_PILLAR_POOL_PER_KIND; p++) {
      const slotRoot = getSlotRoot(view, kind, p);
      const { pillarPivot, groundLayer, beamLayer, ringLayer, crownLayer } = getSlotHierarchy(slotRoot, kind, p);
      assert.equal(pillarPivot.rotation.order, 'YXZ', `${kind}[${p}]: pillarPivot.rotation.order must be 'YXZ'`);

      const slotMeshes = collectMeshes(slotRoot);
      assert.ok(
        slotMeshes.length >= MIN_MESHES_PER_SLOT,
        `${kind}[${p}]: expected >= ${MIN_MESHES_PER_SLOT} sculpted named meshes per slot (got ${slotMeshes.length})`,
      );
      assert.ok(collectMeshes(groundLayer).length >= 1, `${kind}[${p}]: groundLayer must contain sculpted geometry`);
      assert.ok(collectMeshes(beamLayer).length >= 1, `${kind}[${p}]: beamLayer must contain sculpted geometry`);
      assert.ok(collectMeshes(ringLayer).length >= 1, `${kind}[${p}]: ringLayer must contain sculpted geometry`);
      assert.ok(collectMeshes(crownLayer).length >= 1, `${kind}[${p}]: crownLayer must contain sculpted geometry`);

      const auraMat = getSlotAuraMaterial(slotRoot, kind);
      assert.equal(auraMat.blending, THREE.NormalBlending, `${kind}[${p}]: auraMat must use NormalBlending`);
      assertKindMaxAlphaCap(auraMat, kind, `pooled slot ${kind}[${p}] init`);
    }
  }

  // Exercise ALL 12 slots simultaneously across telegraph (0.09), ignition_beam (0.38),
  // sustained_nova (0.60), and afterglow (0.88) under both default palette and 0xffffff tint override
  const auditYaws: readonly number[] = [0.0, 0.85, -1.42, 2.35];
  const auditConfigs: Array<{ label: string; initialProgress: number; colorHex?: number }> = [
    { label: 'telegraph (0.09, default)', initialProgress: 0.09 },
    { label: 'ignition_beam (0.38, default)', initialProgress: 0.38 },
    { label: 'sustained_nova (0.60, default)', initialProgress: 0.60 },
    { label: 'afterglow (0.88, default)', initialProgress: 0.88 },
    { label: 'telegraph (0.09, 0xffffff override)', initialProgress: 0.09, colorHex: 0xffffff },
    { label: 'ignition_beam (0.38, 0xffffff override)', initialProgress: 0.38, colorHex: 0xffffff },
    { label: 'sustained_nova (0.60, 0xffffff override)', initialProgress: 0.60, colorHex: 0xffffff },
    { label: 'afterglow (0.88, 0xffffff override)', initialProgress: 0.88, colorHex: 0xffffff },
  ];

  for (const cfg of auditConfigs) {
    view.clear();
    for (let k = 0; k < NOVA_PILLAR_KINDS.length; k++) {
      const kind = NOVA_PILLAR_KINDS[k];
      for (let p = 0; p < NOVA_PILLAR_POOL_PER_KIND; p++) {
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
    view.update(0, 1.35);
    assertAllTransformsFinite(view.group, cfg.label);
    assertMaterialsAndHdrAudit(view.group, cfg.label);
    for (const kind of NOVA_PILLAR_KINDS) {
      for (let p = 0; p < NOVA_PILLAR_POOL_PER_KIND; p++) {
        const auraMat = getSlotAuraMaterial(getSlotRoot(view, kind, p), kind);
        assertKindMaxAlphaCap(auraMat, kind, `${cfg.label} slot[${p}]`);
      }
    }
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Suite 2 — Exact 'YXZ' Aim Alignment (< 0.01 deg), Ground Clearance
//           (minY >= 0.01 across u in [0.01, 0.99] + extreme scale x radiusM),
//           & 4-Stage Pillar Eruption Choreography
// ============================================================================

test('NovaPillarVfxView: Exact YXZ Aim Alignment (< 0.01 deg for Scalar Yaw & 3D Forward Vectors), Ground Clearance (minY >= 0.01 across 25 u samples & Extreme scale x radiusM with groundLayer.scale.y === 1.0), & 4-Stage Pillar Eruption Choreography (telegraph -> ignition_beam -> sustained_nova -> afterglow, beam height rise, radiusM scaling, live orbital shimmer, clean fadeout)', () => {
  const scene = new THREE.Scene();
  const view = new NovaPillarVfxView(scene);

  // 2A. Exact 'YXZ' Aim Alignment (< 0.01 deg drift) for BOTH scalar yaw AND 3D forward vectors
  const aimCases: ReadonlyArray<{
    readonly label: string;
    readonly input: NovaPillarAimInput;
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

  for (const kind of NOVA_PILLAR_KINDS) {
    for (const c of aimCases) {
      view.clear();
      const id = view.spawn(kind, [2.5, 0, -1.75], c.input, {
        scale: 1.0,
        initialProgress: 0.38,
      });
      assert.ok(id > 0, `${kind} (${c.label}): spawn must succeed`);
      view.update(0, 1.25);

      const slotInfo = view.getActiveSlots()[0];
      assert.ok(slotInfo, `${kind} (${c.label}): missing active slot info`);
      assert.ok(
        Math.abs(slotInfo.yaw - c.expectedYaw) < 1e-5,
        `${kind} (${c.label}): slotInfo.yaw ${slotInfo.yaw} != expected ${c.expectedYaw}`,
      );

      const { root, slotIndex } = findSingleActiveSlot(view, kind);
      const { pillarPivot } = getSlotHierarchy(root, kind, slotIndex);
      assert.equal(pillarPivot.rotation.order, 'YXZ', `${kind}: pillarPivot.rotation.order must be 'YXZ'`);
      assert.ok(
        Math.abs(pillarPivot.rotation.y - c.expectedYaw) < 1e-5,
        `${kind} (${c.label}): pillarPivot.rotation.y (${pillarPivot.rotation.y}) != expected (${c.expectedYaw})`,
      );
      assert.ok(Math.abs(pillarPivot.rotation.x) < 1e-6, `${kind} (${c.label}): pillarPivot.rotation.x must remain 0`);
      assert.ok(Math.abs(pillarPivot.rotation.z) < 1e-6, `${kind} (${c.label}): pillarPivot.rotation.z must remain 0`);

      root.updateMatrixWorld(true);
      _p0.set(0, 0, 0).applyMatrix4(pillarPivot.matrixWorld);
      _p1.set(0, 0, 1).applyMatrix4(pillarPivot.matrixWorld);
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
  const extremeStageUs: readonly number[] = [0.09, 0.38, 0.60, 0.88];

  for (const kind of NOVA_PILLAR_KINDS) {
    const spec = getSpec(kind);
    const seenPhases = new Set<NovaPillarPhase>();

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
      ['afterglow', 'ignition_beam', 'sustained_nova', 'telegraph'],
      `${kind}: 25-sample sweep must visit all 4 nova-pillar lifecycle phases`,
    );

    // Extreme scale ([0.45, 1.0, 2.0]) x radiusM ([3.5, spec.radiusM, 12.0]) matrix
    const extremeRadii: readonly number[] = [3.5, spec.radiusM, 12.0];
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

          const slotInfo = view.getActiveSlots()[0];
          assert.ok(
            slotInfo,
            `${kind} (scale=${scale}, radiusM=${radiusM}, u=${u}): missing active slot`,
          );
          assert.equal(
            slotInfo.radiusM,
            radiusM,
            `${kind} (scale=${scale}, radiusM=${radiusM}, u=${u}): slotInfo.radiusM mismatch`,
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

  // 2C. 4-Stage Pillar Eruption Choreography (`telegraph` 0.09 -> `ignition_beam` 0.38 ->
  //     `sustained_nova` 0.60 -> `afterglow` 0.88), measurable vertical beam eruption rise,
  //     radiusM footprint scaling, consecutive-stage structural deltas, live sustained_nova
  //     orbital rotation/shimmer (t = 1.0 -> 1.6), & clean afterglow fadeout
  const sizeTmp = new THREE.Vector3();

  for (const kind of NOVA_PILLAR_KINDS) {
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

      const slotInfo = view.getActiveSlots()[0];
      assert.ok(slotInfo, `${kind} @ u=${u}: missing active slot`);
      const { root, slotIndex } = findSingleActiveSlot(view, kind);
      const { pillarPivot, groundLayer, beamLayer, ringLayer, crownLayer } = getSlotHierarchy(root, kind, slotIndex);
      const auraMat = getSlotAuraMaterial(root, kind);

      const overallBounds = computeVisibleWorldBounds(root, true, 0, 0);
      overallBounds.box.getSize(sizeTmp);
      const overallDiag = overallBounds.box.isEmpty() ? 0 : sizeTmp.length();
      const overallMaxY = overallBounds.box.isEmpty() ? 0 : overallBounds.box.max.y;

      let beamBounds = computeVisibleWorldBounds(beamLayer, true, 0, 0);
      if (beamBounds.box.isEmpty()) {
        beamBounds = computeVisibleWorldBounds(beamLayer, true, 0, 0, true);
      }
      beamBounds.box.getSize(sizeTmp);
      const beamDiag = beamBounds.box.isEmpty() ? 0 : sizeTmp.length();
      const beamMinY = beamBounds.box.isEmpty() ? 0 : beamBounds.box.min.y;
      const beamMaxY = beamBounds.box.isEmpty() ? 0 : beamBounds.box.max.y;

      const ringBounds = computeVisibleWorldBounds(ringLayer, true, 0, 0);
      ringBounds.box.getSize(sizeTmp);
      const ringDiag = ringBounds.box.isEmpty() ? 0 : sizeTmp.length();

      const crownBounds = computeVisibleWorldBounds(crownLayer, true, 0, 0);
      crownBounds.box.getSize(sizeTmp);
      const crownDiag = crownBounds.box.isEmpty() ? 0 : sizeTmp.length();

      return {
        phase: slotInfo.phase,
        stage: slotInfo.stage,
        radiusM: slotInfo.radiusM,
        groundScaleY: groundLayer.scale.y,
        overallMaxRadius: overallBounds.maxRadius,
        overallMaxY,
        overallDiag,
        beamDiag,
        beamMinY,
        beamMaxY,
        ringDiag,
        crownDiag,
        groundTransforms: recordLocalTransforms(groundLayer),
        beamTransforms: recordLocalTransforms(beamLayer),
        ringTransforms: recordLocalTransforms(ringLayer),
        crownTransforms: recordLocalTransforms(crownLayer),
        pivotTransforms: recordLocalTransforms(pillarPivot),
        auraTime: auraMat.uniforms.uTime.value as number,
        auraOpacity: auraMat.uniforms.uOpacity.value as number,
        auraSurge: auraMat.uniforms.uSurge.value as number,
      };
    };

    const sTel = sampleAt(0.09, 1.0);
    const sIgn = sampleAt(0.38, 1.18);
    const sNovaT1 = sampleAt(0.60, 1.0);
    const sNovaT2 = sampleAt(0.60, 1.6);
    const sAfter = sampleAt(0.88, 1.75);

    // Accurate phase & stage reporting + radiusM parity across all 4 pillar phases
    assert.equal(sTel.phase, 'telegraph', `${kind} @ u=0.09 must report phase 'telegraph'`);
    assert.equal(sTel.stage, 'telegraph', `${kind} @ u=0.09 must report stage 'telegraph'`);
    assert.equal(sIgn.phase, 'ignition_beam', `${kind} @ u=0.38 must report phase 'ignition_beam'`);
    assert.equal(sIgn.stage, 'ignition_beam', `${kind} @ u=0.38 must report stage 'ignition_beam'`);
    assert.equal(sNovaT1.phase, 'sustained_nova', `${kind} @ u=0.60 must report phase 'sustained_nova'`);
    assert.equal(sNovaT1.stage, 'sustained_nova', `${kind} @ u=0.60 must report stage 'sustained_nova'`);
    assert.equal(sAfter.phase, 'afterglow', `${kind} @ u=0.88 must report phase 'afterglow'`);
    assert.equal(sAfter.stage, 'afterglow', `${kind} @ u=0.88 must report stage 'afterglow'`);

    assert.equal(sTel.radiusM, spec.radiusM, `${kind}: telegraph radiusM must match spec`);
    assert.equal(sIgn.radiusM, spec.radiusM, `${kind}: ignition_beam radiusM must match spec`);
    assert.equal(sNovaT1.radiusM, spec.radiusM, `${kind}: sustained_nova radiusM must match spec`);
    assert.equal(sAfter.radiusM, spec.radiusM, `${kind}: afterglow radiusM must match spec`);

    // Custom radiusM override accurately reported & expands outer footprint measurably
    const sNovaSmallR = sampleAt(0.60, 1.25, 3.5);
    const sNovaLargeR = sampleAt(0.60, 1.25, 12.0);
    assert.equal(sNovaSmallR.radiusM, 3.5, `${kind}: custom radiusM=3.5 must be reported on slot`);
    assert.equal(sNovaLargeR.radiusM, 12.0, `${kind}: custom radiusM=12.0 must be reported on slot`);
    assert.ok(
      sNovaLargeR.overallMaxRadius > sNovaSmallR.overallMaxRadius * 1.25,
      `${kind}: nova-pillar outer radial footprint must expand measurably with radiusM override `
      + `(radiusM=3.5 -> ${sNovaSmallR.overallMaxRadius.toFixed(3)}m, radiusM=12.0 -> ${sNovaLargeR.overallMaxRadius.toFixed(3)}m)`,
    );

    // groundLayer.scale.y === 1.0 strictly across every phase
    for (const [label, sample] of [
      ['telegraph (0.09)', sTel],
      ['ignition_beam (0.38)', sIgn],
      ['sustained_nova (0.60)', sNovaT1],
      ['afterglow (0.88)', sAfter],
    ] as const) {
      assert.ok(
        Math.abs(sample.groundScaleY - 1.0) < 1e-6,
        `${kind} @ ${label}: groundLayer.scale.y must be 1.0 (got ${sample.groundScaleY})`,
      );
    }

    // Measurable vertical beam eruption height rise from telegraph (0.09) -> ignition_beam (0.38)
    assert.ok(
      sIgn.beamMaxY > sTel.beamMaxY + 0.80,
      `${kind}: beamLayer max height must erupt dramatically upward from telegraph (0.09: maxY=${sTel.beamMaxY.toFixed(3)}m, `
      + `minY=${sTel.beamMinY.toFixed(3)}m) to ignition_beam (0.38: maxY=${sIgn.beamMaxY.toFixed(3)}m, `
      + `minY=${sIgn.beamMinY.toFixed(3)}m)`,
    );

    // Consecutive-stage structural articulation deltas: telegraph (0.09) -> ignition_beam (0.38)
    const telToIgnDelta =
      arrayL1Delta(sTel.groundTransforms, sIgn.groundTransforms)
      + arrayL1Delta(sTel.beamTransforms, sIgn.beamTransforms)
      + arrayL1Delta(sTel.ringTransforms, sIgn.ringTransforms)
      + arrayL1Delta(sTel.crownTransforms, sIgn.crownTransforms);
    const telToIgnBoxDelta =
      Math.abs(sIgn.overallDiag - sTel.overallDiag)
      + Math.abs(sIgn.beamDiag - sTel.beamDiag)
      + Math.abs(sIgn.ringDiag - sTel.ringDiag);
    assert.ok(
      telToIgnDelta > 0.15 || telToIgnBoxDelta > 0.15,
      `${kind}: expected measurable structural articulation from telegraph (0.09) -> ignition_beam (0.38) `
      + `(xformL1=${telToIgnDelta.toFixed(4)}, boxDelta=${telToIgnBoxDelta.toFixed(4)})`,
    );

    // Consecutive-stage structural articulation deltas: ignition_beam (0.38) -> sustained_nova (0.60)
    const ignToNovaDelta =
      arrayL1Delta(sIgn.groundTransforms, sNovaT1.groundTransforms)
      + arrayL1Delta(sIgn.beamTransforms, sNovaT1.beamTransforms)
      + arrayL1Delta(sIgn.ringTransforms, sNovaT1.ringTransforms)
      + arrayL1Delta(sIgn.crownTransforms, sNovaT1.crownTransforms);
    const ignToNovaBoxDelta =
      Math.abs(sNovaT1.overallDiag - sIgn.overallDiag)
      + Math.abs(sNovaT1.beamDiag - sIgn.beamDiag)
      + Math.abs(sNovaT1.crownDiag - sIgn.crownDiag);
    assert.ok(
      ignToNovaDelta > 0.10 || ignToNovaBoxDelta > 0.10,
      `${kind}: expected measurable structural articulation from ignition_beam (0.38) -> sustained_nova (0.60) `
      + `(xformL1=${ignToNovaDelta.toFixed(4)}, boxDelta=${ignToNovaBoxDelta.toFixed(4)})`,
    );

    // Live sustained_nova orbital rotation & shimmer motion between t = 1.0 and t = 1.6
    assert.ok(
      sNovaT2.auraTime > sNovaT1.auraTime + 0.55,
      `${kind} @ sustained_nova (0.60): auraMat.uniforms.uTime must advance from t=1.0 (${sNovaT1.auraTime.toFixed(3)}) to t=1.6 (${sNovaT2.auraTime.toFixed(3)})`,
    );
    const novaLiveDelta = arrayL1Delta(sNovaT1.pivotTransforms, sNovaT2.pivotTransforms);
    assert.ok(
      novaLiveDelta > 0.01,
      `${kind} @ sustained_nova (0.60): expected live orbital rotation/shimmer motion between t=1.0 and t=1.6 (L1=${novaLiveDelta.toFixed(4)})`,
    );

    // Consecutive-stage structural deltas & clean afterglow fadeout: sustained_nova (0.60) -> afterglow (0.88)
    const novaToAfterDelta =
      arrayL1Delta(sNovaT1.groundTransforms, sAfter.groundTransforms)
      + arrayL1Delta(sNovaT1.beamTransforms, sAfter.beamTransforms)
      + arrayL1Delta(sNovaT1.ringTransforms, sAfter.ringTransforms)
      + arrayL1Delta(sNovaT1.crownTransforms, sAfter.crownTransforms);
    const novaToAfterBoxDelta =
      Math.abs(sAfter.overallDiag - sNovaT1.overallDiag)
      + Math.abs(sAfter.beamDiag - sNovaT1.beamDiag)
      + Math.abs(sAfter.crownDiag - sNovaT1.crownDiag);
    assert.ok(
      novaToAfterDelta > 0.08 || novaToAfterBoxDelta > 0.08,
      `${kind}: expected measurable structural articulation from sustained_nova (0.60) -> afterglow (0.88) `
      + `(xformL1=${novaToAfterDelta.toFixed(4)}, boxDelta=${novaToAfterBoxDelta.toFixed(4)})`,
    );
    assert.ok(
      sAfter.auraOpacity < 0.45,
      `${kind} @ afterglow (0.88): auraMat.uniforms.uOpacity must fade cleanly (< 0.45, got ${sAfter.auraOpacity.toFixed(4)})`,
    );
    assert.ok(
      sAfter.auraOpacity < sNovaT1.auraOpacity * 0.55,
      `${kind} @ afterglow (0.88): auraMat.uniforms.uOpacity (${sAfter.auraOpacity.toFixed(4)}) must drop below 55% of sustained_nova (${sNovaT1.auraOpacity.toFixed(4)})`,
    );
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Suite 3 — 12-Slot Pooling (3 x 4), Oldest-Slot Recycling, Full NaN/Infinity
//           Sanitization, Natural Expiration, `clear()`, & Idempotent `dispose()`
// ============================================================================

test('NovaPillarVfxView: 12-Slot Pooling (3 x 4), Oldest-Slot Recycling, Full NaN/Infinity Sanitization (0 Non-Finite matrixWorld Entries), Natural Expiration, clear(), & Idempotent dispose()', () => {
  const scene = new THREE.Scene();
  const view = new NovaPillarVfxView(scene);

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
    `expected ${EXPECTED_TOTAL_POOL_SLOTS} pre-allocated pooled pillar roots (4 kinds x ${EXPECTED_POOL_PER_KIND} slots)`,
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

  // 3A. Spawning 4 pillars of the same kind caps at 3 active slots & recycles the oldest slot
  const sameKindIds: number[] = [];
  for (let i = 0; i < 4; i++) {
    const id = view.spawn('solar_zenith_column', [i * 6, 0, -i * 2], 0.35 * i, {
      scale: 0.9 + i * 0.1,
      radiusM: 5.5 + i * 1.0,
      initialProgress: 0.38,
    });
    assert.ok(id > 0, `solar spawn #${i + 1} must return positive id`);
    sameKindIds.push(id);
  }
  assert.equal(
    view.getActiveCount(),
    NOVA_PILLAR_POOL_PER_KIND,
    'spawning 4 pillars of the same kind must cap active count at NOVA_PILLAR_POOL_PER_KIND (3)',
  );
  const activeSolarOnly = view.getActiveSlots();
  assert.equal(activeSolarOnly.length, NOVA_PILLAR_POOL_PER_KIND, 'getActiveSlots() must report exactly 3 active solar pillars');
  assert.equal(
    activeSolarOnly.some((slot) => slot.id === sameKindIds[0]),
    false,
    'oldest solar_zenith_column slot (1st spawn) must be recycled on 4th spawn',
  );
  const recycledSlot = activeSolarOnly.find((slot) => slot.id === sameKindIds[3]);
  assert.ok(recycledSlot, '4th solar_zenith_column spawn must be active in recycled slot');
  assert.equal(recycledSlot.radiusM, 8.5, 'recycled slot must adopt 4th spawn radiusM (8.5)');

  const recycledSolarSlot0 = getSlotRoot(view, 'solar_zenith_column', 0);
  const { pillarPivot: recycledSolarPivot0 } = getSlotHierarchy(recycledSolarSlot0, 'solar_zenith_column', 0);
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
  const spawnedIdsByKind: Record<NovaPillarKind, number[]> = {
    solar_zenith_column: [],
    glacial_spire_eruption: [],
    tempest_fulmination_pillar: [],
    nightlord_abyssal_pillar: [],
  };

  for (let k = 0; k < NOVA_PILLAR_KINDS.length; k++) {
    const kind = NOVA_PILLAR_KINDS[k];
    for (let p = 0; p < NOVA_PILLAR_POOL_PER_KIND; p++) {
      const origin = p === 0
        ? new THREE.Vector3(k * 18 - 27, 0, p * 16)
        : p === 1
          ? ([k * 18 - 27, 0, p * 16] as const)
          : { x: k * 18 - 27, y: 0, z: p * 16 };
      const aim: NovaPillarAimInput = p === 0
        ? 0.35 * k
        : p === 1
          ? { x: Math.sin(0.5 * k + 0.4), y: 0, z: Math.cos(0.5 * k + 0.4) }
          : new THREE.Vector3(-0.4, 0.2, 0.9);
      const id = view.spawn(kind, origin, aim, {
        scale: 0.9 + p * 0.2,
        radiusM: getSpec(kind).radiusM + (p - 1) * 1.2,
        ...(p === 2 ? { uNorm: 0.60 } : { initialProgress: 0.09 + p * 0.29 }),
      });
      assert.ok(id > 0, `12-slot saturation spawn(${kind}, ${p}) must return positive id`);
      spawnedIdsByKind[kind].push(id);
    }
  }
  assert.equal(view.getActiveCount(), NOVA_PILLAR_POOL_SIZE, 'all 12 pooled slots must be active concurrently');
  assert.equal(view.getActiveSlots().length, NOVA_PILLAR_POOL_SIZE, 'getActiveSlots() must report all 12 active slots');

  // Recycle oldest slot on nightlord_abyssal_pillar while all 12 slots are saturated
  const oldestNightId = spawnedIdsByKind.nightlord_abyssal_pillar[0];
  const recycledNightId = view.spawn('nightlord_abyssal_pillar', [-14, 0, 12], -0.92, {
    scale: 1.15,
    radiusM: 9.5,
    initialProgress: 0.60,
    colorHex: 0xffffff,
  });
  assert.ok(recycledNightId > 0 && recycledNightId !== oldestNightId, '4th nightlord spawn must recycle oldest slot with fresh id');
  assert.equal(view.getActiveCount(), NOVA_PILLAR_POOL_SIZE, 'total active count must remain strictly capped at 12');
  const nightSlots = view.getActiveSlots().filter((s) => s.kind === 'nightlord_abyssal_pillar');
  assert.equal(nightSlots.length, NOVA_PILLAR_POOL_PER_KIND, 'nightlord_abyssal_pillar active count must stay capped at 3');
  assert.equal(nightSlots.some((s) => s.id === oldestNightId), false, 'oldest nightlord slot must be recycled');
  assert.equal(nightSlots.some((s) => s.id === recycledNightId), true, 'new nightlord slot must be active');

  for (let step = 0; step < 4; step++) {
    view.update(0.05);
    assertAllTransformsFinite(view.group, `12-slot saturated update ${step}`);
    assertMaterialsAndHdrAudit(view.group, `12-slot saturated update ${step}`);
  }
  assertZeroAllocations('after 12-slot saturation + oldest-slot recycling + updates');

  // 3C. Full NaN / Infinity Sanitization Stress Test (0 non-finite matrixWorld entries across EVERY node!)
  view.clear();
  assert.doesNotThrow(() => {
    for (const kind of NOVA_PILLAR_KINDS) {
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

  assert.equal(view.getActiveCount(), NOVA_PILLAR_POOL_SIZE, 'all 12 NaN-sanitized slots should remain active after safe update');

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
    checkedMatrixElements >= NOVA_PILLAR_POOL_SIZE * MIN_MESHES_PER_SLOT * 16,
    'must audit matrixWorld elements on every node in the 12-slot scene graph',
  );
  assert.equal(
    nonFiniteElements,
    0,
    `expected 0 non-finite matrixWorld elements after NaN/Infinity stress test (found ${nonFiniteElements})`,
  );
  assertAllTransformsFinite(view.group, 'NaN/Infinity stress test');
  assertMaterialsAndHdrAudit(view.group, 'NaN/Infinity stress test');

  for (const kind of NOVA_PILLAR_KINDS) {
    for (let p = 0; p < NOVA_PILLAR_POOL_PER_KIND; p++) {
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
  for (const kind of NOVA_PILLAR_KINDS) {
    const id = view.spawn(kind, [0, 0, 0], 0.15, {
      duration: 0.60,
      initialProgress: 0.50,
    });
    assert.ok(id > 0);
  }
  assert.equal(view.getActiveCount(), NOVA_PILLAR_KINDS.length);

  // Advance 0.35s (> remaining 0.30s) in clean 0.05s increments
  advanceTime(view, 0.35, 0.05);
  assert.equal(view.getActiveCount(), 0, 'all slots must expire naturally once age >= duration');
  assert.equal(view.getActiveSlots().length, 0, 'getActiveSlots() must be empty after natural expiration');
  for (const slot of getInternalPoolSlots(view)) {
    assert.equal(slot.active, false, `expired slot "${slot.root.name}" must set active = false`);
    assert.equal(slot.root.visible, false, `expired slot "${slot.root.name}" must hide cleanly`);
  }
  assertZeroAllocations('after natural expiration');

  // 3E. clear() resets active pillars cleanly
  for (const kind of NOVA_PILLAR_KINDS) {
    view.spawn(kind, [0, 0, 0], 0.25, { initialProgress: 0.38 });
  }
  assert.equal(view.getActiveCount(), NOVA_PILLAR_KINDS.length);
  view.clear();
  assert.equal(view.getActiveCount(), 0, 'clear() must reset getActiveCount() to 0');
  assert.equal(view.getActiveSlots().length, 0, 'clear() must empty getActiveSlots()');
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
    view.spawn('solar_zenith_column', new THREE.Vector3(0, 0, 0)),
    -1,
    'spawn() after dispose() must return -1',
  );
  assert.equal(
    view.spawn('nightlord_abyssal_pillar', [0, 0, 0], 0.5, { colorHex: 0xffffff, initialProgress: 0.38, radiusM: 9.5 }),
    -1,
    'spawn() with opts after dispose() must return -1',
  );
  assert.doesNotThrow(() => view.update(0.05), 'update() after dispose() must not throw');
  assert.doesNotThrow(() => view.clear(), 'clear() after dispose() must not throw');
  assert.equal(view.getActiveCount(), 0, 'getActiveCount() remains 0 after post-dispose calls');
  assert.equal(scene.children.length, 0, 'scene.children remains empty after post-dispose calls');
});
