// Milestone B35: Unit tests for Pooled, Zero-Allocation Sculpted 3D Astral Binding-Chain
// & Posture-Lock Seals Combat VFX (`src/render/astralChainVfx.ts`).
// 1. Static & Runtime AAA Craft Audit (zero BoxGeometry/BoxBufferGeometry, zero AdditiveBlending,
//    zero crossing-sine polka-dot/fishnet shader products in CHAIN_AURA_FRAG, fbm3 +
//    min(..., vec3(...)) shader clamp, explicit Math.pow(..., 2.2) sRGB-to-linear decoding,
//    NormalBlending, rotation.order = 'YXZ' AND rotation.order = 'ZYX', ASTRAL_CHAIN_MAX_HDR === 1.80,
//    0 unnamed meshes/groups across ALL 12 pool slots, HDR <= 1.80, world-space upward-facing vertex
//    luminance <= 0.651 across default + 0xffffff override on erupt/snare/shatter/fade, >= 24 sculpted
//    meshes per slot across all 4 archetypes, and standalone createAstralChainModel(kind) mount +
//    idempotent dispose)
// 2. Exact 'YXZ' Yaw Aim (< 0.01 deg drift), Exact 'ZYX' 0.000m Chain Endpoint Lock (local (0,0,0) ->
//    anchorEyes[i] & local (1,0,0) -> collarLugs[i] < 0.001m on standalone models AND active pool slots
//    during snare u = 0.25, 0.45, 0.68 at arbitrary origin/yaw/radius/scale), Strict Ground Clearance
//    (minY >= 0.01 across 25 samples u in [0.01, 0.99] covering all 4 stages AND varied radius
//    1.2/2.35/3.6 x scale 0.5/1.0/1.8), & 4-Stage Snare Choreography (erupt partial chain reach &
//    rising anchors -> snare taut 1.0 lock & live collar rotation/tremor between t=1.0 and t=1.6 ->
//    shatter collar burst/rupture expansion -> fade clean uOpacity < 0.45 fadeout)
// 3. Zero-Allocation 12-Slot Pooling (`3 x 4`), Full NaN/Infinity Sanitization Stress Test (0
//    non-finite matrixWorld elements across every mesh & group + minY >= 0.01), Oldest-Slot
//    Recycling, Natural Expiration, `clear()`, & Idempotent `dispose()`
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  ASTRAL_CHAIN_KINDS,
  ASTRAL_CHAIN_MAX_HDR,
  ASTRAL_CHAIN_POOL_PER_KIND,
  ASTRAL_CHAIN_POOL_SIZE,
  ASTRAL_CHAIN_SPECS,
  AstralChainVfxView,
  createAstralChainModel,
  srgbHexToLinear,
  type AstralChainKind,
  type AstralChainSpec,
  type AstralChainStage,
} from '../../src/render/astralChainVfx';

const EXPECTED_KINDS: readonly AstralChainKind[] = [
  'solar_oath_shackles',
  'glacial_rime_fetters',
  'tempest_arc_tethers',
  'nightlord_destined_chains',
];

const EXPECTED_POOL_PER_KIND = 3;
const EXPECTED_TOTAL_POOL_SLOTS = EXPECTED_KINDS.length * EXPECTED_POOL_PER_KIND; // 12
const SPEC_HDR_LIMIT = 1.78 + 1e-6;
const RUNTIME_HDR_LIMIT = ASTRAL_CHAIN_MAX_HDR + 1e-3; // 1.801
const VERTEX_COLOR_LIMIT = 0.9001;
const UPWARD_LUM_LIMIT = 0.651;
const MIN_GROUND_CLEARANCE_Y = 0.01;
const MIN_MESHES_PER_SLOT = 24;
const MAX_YAW_DRIFT_DEG = 0.01;
const MAX_ENDPOINT_LOCK_ERR = 0.001;

// 25 evenly-spaced samples spanning erupt, snare, shatter, and fade across [0.01, 0.99]
const GROUND_SWEEP_US: readonly number[] = Array.from(
  { length: 25 },
  (_, i) => +(0.01 + (i / 24) * 0.98).toFixed(4),
);

const SPEC_BY_KIND = new Map<AstralChainKind, AstralChainSpec>(
  ASTRAL_CHAIN_SPECS.map((s) => [s.key, s]),
);

interface InternalPoolSlotRef {
  readonly kind: AstralChainKind;
  readonly slotIndex: number;
  readonly active: boolean;
  readonly root: THREE.Group;
  readonly chainPivot: THREE.Group;
  readonly sealLayer: THREE.Group;
  readonly anchorLayer: THREE.Group;
  readonly chainLayer: THREE.Group;
  readonly collarLayer: THREE.Group;
  readonly ambientLayer: THREE.Group;
  readonly auraMat: THREE.ShaderMaterial;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
}

function getInternalPoolSlots(view: AstralChainVfxView): readonly InternalPoolSlotRef[] {
  const slots = (view as unknown as { slots?: readonly InternalPoolSlotRef[] }).slots;
  assert.ok(Array.isArray(slots) && slots.length === EXPECTED_TOTAL_POOL_SLOTS, 'expected 12 pre-allocated internal pool slots');
  return slots;
}

function getInternalPoolSlot(
  view: AstralChainVfxView,
  kind: AstralChainKind,
  slotIndex: number,
): InternalPoolSlotRef {
  const slot = getInternalPoolSlots(view).find((s) => s.kind === kind && s.slotIndex === slotIndex);
  assert.ok(slot, `missing internal pool slot for "${kind}"[${slotIndex}]`);
  return slot;
}

function getSpec(kind: AstralChainKind): AstralChainSpec {
  const spec = SPEC_BY_KIND.get(kind);
  assert.ok(spec, `ASTRAL_CHAIN_SPECS missing spec for "${kind}"`);
  return spec;
}

function expectedStageForU(u: number): AstralChainStage {
  if (u < 0.14) return 'erupt';
  if (u < 0.76) return 'snare';
  if (u < 0.88) return 'shatter';
  return 'fade';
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

function getSlotRoot(view: AstralChainVfxView, kind: AstralChainKind, slotIndex = 0): THREE.Group {
  const root = view.group.getObjectByName(`astral_chain_${kind}_${slotIndex}`);
  assert.ok(root instanceof THREE.Group, `missing pooled slot root "astral_chain_${kind}_${slotIndex}"`);
  return root;
}

function findSingleActiveSlot(
  view: AstralChainVfxView,
  kind: AstralChainKind,
): { root: THREE.Group; slotIndex: number; slot: InternalPoolSlotRef } {
  const prefix = `astral_chain_${kind}_`;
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
  kind: AstralChainKind,
  slotIndex: number,
): {
  chainPivot: THREE.Group;
  sealLayer: THREE.Group;
  anchorLayer: THREE.Group;
  chainLayer: THREE.Group;
  collarLayer: THREE.Group;
  ambientLayer: THREE.Group;
} {
  const chainPivot = slotRoot.getObjectByName(`astral_chain_pivot_${kind}_${slotIndex}`);
  const sealLayer = slotRoot.getObjectByName(`astral_chain_seal_${kind}_${slotIndex}`);
  const anchorLayer = slotRoot.getObjectByName(`astral_chain_anchors_${kind}_${slotIndex}`);
  const chainLayer = slotRoot.getObjectByName(`astral_chain_links_${kind}_${slotIndex}`);
  const collarLayer = slotRoot.getObjectByName(`astral_chain_collar_${kind}_${slotIndex}`);
  const ambientLayer = slotRoot.getObjectByName(`astral_chain_ambient_${kind}_${slotIndex}`);
  assert.ok(chainPivot instanceof THREE.Group, `missing chainPivot for ${slotRoot.name}`);
  assert.ok(sealLayer instanceof THREE.Group, `missing sealLayer for ${slotRoot.name}`);
  assert.ok(anchorLayer instanceof THREE.Group, `missing anchorLayer for ${slotRoot.name}`);
  assert.ok(chainLayer instanceof THREE.Group, `missing chainLayer for ${slotRoot.name}`);
  assert.ok(collarLayer instanceof THREE.Group, `missing collarLayer for ${slotRoot.name}`);
  assert.ok(ambientLayer instanceof THREE.Group, `missing ambientLayer for ${slotRoot.name}`);
  return { chainPivot, sealLayer, anchorLayer, chainLayer, collarLayer, ambientLayer };
}

function getSlotAuraMaterial(slotRoot: THREE.Group, kind: AstralChainKind): THREE.ShaderMaterial {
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

function advanceTime(view: AstralChainVfxView, totalDt: number, stepDt = 0.05): void {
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
const _eyePos = new THREE.Vector3();
const _lugPos = new THREE.Vector3();

function assertCanonicalPartLists(
  partLists: Record<string, THREE.Object3D[]>,
  context: string,
): {
  anchorEyes: THREE.Object3D[];
  collarLugs: THREE.Object3D[];
  chainSpans: THREE.Object3D[];
} {
  const anchorEyes = partLists.anchorEyes;
  const collarLugs = partLists.collarLugs;
  const chainSpans = partLists.chainSpans;
  assert.ok(Array.isArray(anchorEyes), `${context}: missing canonical partLists.anchorEyes`);
  assert.ok(Array.isArray(collarLugs), `${context}: missing canonical partLists.collarLugs`);
  assert.ok(Array.isArray(chainSpans), `${context}: missing canonical partLists.chainSpans`);
  assert.equal(anchorEyes.length, 3, `${context}: partLists.anchorEyes must have length 3 (got ${anchorEyes.length})`);
  assert.equal(collarLugs.length, 3, `${context}: partLists.collarLugs must have length 3 (got ${collarLugs.length})`);
  assert.equal(chainSpans.length, 3, `${context}: partLists.chainSpans must have length 3 (got ${chainSpans.length})`);
  for (let i = 0; i < 3; i++) {
    assert.ok(anchorEyes[i] instanceof THREE.Object3D, `${context}: anchorEyes[${i}] must be a THREE.Object3D`);
    assert.ok(collarLugs[i] instanceof THREE.Object3D, `${context}: collarLugs[${i}] must be a THREE.Object3D`);
    assert.ok(chainSpans[i] instanceof THREE.Object3D, `${context}: chainSpans[${i}] must be a THREE.Object3D`);
    assert.equal(
      chainSpans[i].rotation.order,
      'ZYX',
      `${context}: chainSpans[${i}].rotation.order must be 'ZYX' (got '${chainSpans[i].rotation.order}')`,
    );
  }
  return { anchorEyes, collarLugs, chainSpans };
}

function assertExactChainEndpointLock(
  root: THREE.Object3D,
  partLists: Record<string, THREE.Object3D[]>,
  context: string,
): void {
  const { anchorEyes, collarLugs, chainSpans } = assertCanonicalPartLists(partLists, context);
  root.updateMatrixWorld(true);

  for (let i = 0; i < 3; i++) {
    const span = chainSpans[i];
    const eye = anchorEyes[i];
    const lug = collarLugs[i];

    assert.equal(
      span.rotation.order,
      'ZYX',
      `${context}: chainSpans[${i}].rotation.order must remain 'ZYX' during snare`,
    );

    _p0.set(0, 0, 0).applyMatrix4(span.matrixWorld);
    eye.getWorldPosition(_eyePos);
    const startErr = _p0.distanceTo(_eyePos);
    assert.ok(
      Number.isFinite(startErr) && startErr < MAX_ENDPOINT_LOCK_ERR,
      `${context}: chainSpans[${i}] local (0,0,0) -> anchorEyes[${i}] lock error ${startErr.toFixed(6)}m exceeds < ${MAX_ENDPOINT_LOCK_ERR}m `
      + `(spanStart=[${_p0.toArray().map((n) => n.toFixed(4)).join(', ')}], eye=[${_eyePos.toArray().map((n) => n.toFixed(4)).join(', ')}])`,
    );

    _p1.set(1, 0, 0).applyMatrix4(span.matrixWorld);
    lug.getWorldPosition(_lugPos);
    const endErr = _p1.distanceTo(_lugPos);
    assert.ok(
      Number.isFinite(endErr) && endErr < MAX_ENDPOINT_LOCK_ERR,
      `${context}: chainSpans[${i}] local (1,0,0) -> collarLugs[${i}] lock error ${endErr.toFixed(6)}m exceeds < ${MAX_ENDPOINT_LOCK_ERR}m `
      + `(spanEnd=[${_p1.toArray().map((n) => n.toFixed(4)).join(', ')}], lug=[${_lugPos.toArray().map((n) => n.toFixed(4)).join(', ')}])`,
    );
  }
}

function measureChainSpanMetrics(
  root: THREE.Object3D,
  partLists: Record<string, THREE.Object3D[]>,
  context: string,
): { avgSpanLen: number; avgTargetDist: number; avgReachRatio: number } {
  const { anchorEyes, collarLugs, chainSpans } = assertCanonicalPartLists(partLists, context);
  root.updateMatrixWorld(true);
  let sumSpan = 0;
  let sumTarget = 0;
  for (let i = 0; i < 3; i++) {
    _p0.set(0, 0, 0).applyMatrix4(chainSpans[i].matrixWorld);
    _p1.set(1, 0, 0).applyMatrix4(chainSpans[i].matrixWorld);
    anchorEyes[i].getWorldPosition(_eyePos);
    collarLugs[i].getWorldPosition(_lugPos);
    sumSpan += _p0.distanceTo(_p1);
    sumTarget += _eyePos.distanceTo(_lugPos);
  }
  const avgSpanLen = sumSpan / 3;
  const avgTargetDist = sumTarget / 3;
  return {
    avgSpanLen,
    avgTargetDist,
    avgReachRatio: avgTargetDist > 1e-5 ? avgSpanLen / avgTargetDist : 0,
  };
}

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
        `${context}: "${mesh.name}"${instanceLabel} vertex color[${i}] must be finite >= 0`,
      );
      assert.ok(
        r <= VERTEX_COLOR_LIMIT && g <= VERTEX_COLOR_LIMIT && b <= VERTEX_COLOR_LIMIT,
        `${context}: "${mesh.name}"${instanceLabel} vertex color[${i}] (${r.toFixed(4)}, ${g.toFixed(4)}, ${b.toFixed(4)}) exceeds <= 0.90 clamp`,
      );

      if (nrmAttr && i < nrmAttr.count) {
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        const localNy = nrmAttr.getY(i);
        if (Number.isFinite(localNy) && localNy > 0.60) {
          assert.ok(
            lum <= UPWARD_LUM_LIMIT,
            `${context}: "${mesh.name}"${instanceLabel} local upward vertex[${i}] (ny=${localNy.toFixed(3)}) `
            + `linear luminance ${lum.toFixed(4)} exceeds <= ${UPWARD_LUM_LIMIT}`,
          );
        }
        if (hasInvertibleMat) {
          _tmpNrm.fromBufferAttribute(nrmAttr, i).applyMatrix3(_tmpNrmMat);
          const nLen = _tmpNrm.length();
          if (nLen > 1e-5) {
            const worldNy = _tmpNrm.y / nLen;
            if (worldNy > 0.60) {
              assert.ok(
                lum <= UPWARD_LUM_LIMIT,
                `${context}: "${mesh.name}"${instanceLabel} world-space upward vertex[${i}] `
                + `(worldNy=${worldNy.toFixed(3)}) linear luminance ${lum.toFixed(4)} exceeds <= ${UPWARD_LUM_LIMIT}`,
              );
            }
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

      if (mat instanceof THREE.MeshBasicMaterial) {
        for (const [ch, val] of [['r', mat.color.r], ['g', mat.color.g], ['b', mat.color.b]] as const) {
          assert.ok(
            Number.isFinite(val) && val >= -1e-4,
            `${context}: "${obj.name || obj.type}" MeshBasicMaterial.color.${ch} must be finite >= 0 (got ${val})`,
          );
          assert.ok(
            val <= RUNTIME_HDR_LIMIT,
            `${context}: "${obj.name || obj.type}" MeshBasicMaterial.color.${ch}=${val.toFixed(4)} exceeds HDR limit ${RUNTIME_HDR_LIMIT}`,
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
                  `${context}: "${obj.name || obj.type}" ShaderMaterial uniform ${uName}.${ch}=${val.toFixed(4)} exceeds HDR limit ${RUNTIME_HDR_LIMIT}`,
                );
              }
            }
          }
        }
      }
    }
  });
}

function expandBoxByMesh(box: THREE.Box3, mesh: THREE.Mesh): void {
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
      }
    }
  } else {
    for (let i = 0; i < posAttr.count; i++) {
      _tmpVec.fromBufferAttribute(posAttr, i).applyMatrix4(mesh.matrixWorld);
      box.expandByPoint(_tmpVec);
    }
  }
}

function computeVisibleWorldBox3(root: THREE.Object3D, includeHiddenAlpha = false): THREE.Box3 {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const walk = (obj: THREE.Object3D): void => {
    if (!obj.visible) return;
    if (obj instanceof THREE.Mesh) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      if (includeHiddenAlpha || mats.some((m) => isMaterialVisible(m))) {
        expandBoxByMesh(box, obj);
      }
    }
    for (let i = 0; i < obj.children.length; i++) {
      walk(obj.children[i]);
    }
  };
  walk(root);
  return box;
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

function recordLocalRotations(root: THREE.Object3D): number[] {
  const out: number[] = [];
  root.traverse((obj) => {
    out.push(obj.rotation.x, obj.rotation.y, obj.rotation.z);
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
  assert.ok(match && match[1].length > 50, `astralChainVfx.ts must define ${constName} GLSL shader`);
  const fragCodeOnly = match[1]
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');
  assert.equal(
    /(?:sin|cos)\s*\([^)]*\)\s*\*\s*(?:sin|cos)\s*\([^)]*\)/.test(fragCodeOnly),
    false,
    `${constName} must contain ZERO crossing-sine polka-dot / fishnet products (sin*sin, sin*cos, cos*cos)`,
  );
  assert.match(fragCodeOnly, /\bfbm3\s*\(/, `${constName} must use smooth fbm3 organic noise`);
  assert.match(fragCodeOnly, /\bmin\([\s\S]*?vec3\(/, `${constName} must explicitly clamp HDR output via min(..., vec3(...))`);
}

// ============================================================================
// Suite 1 — Static & Runtime AAA Craft Audit + Standalone Model Factory
// ============================================================================

test('AstralChainVfxView: Static & Runtime AAA Craft Audit (Zero BoxGeometry/AdditiveBlending/Polka-Dots, YXZ & ZYX Euler Orders, HDR <= 1.80, 0 Unnamed Nodes across ALL 12 Pool Slots, World-Space Upward Lum <= 0.651, >= 24 Meshes/Slot, Standalone createAstralChainModel)', () => {
  // 1A. Comment-stripped static source audit on src/render/astralChainVfx.ts
  const srcPath = path.resolve(process.cwd(), 'src/render/astralChainVfx.ts');
  const srcText = fs.readFileSync(srcPath, 'utf8');
  const codeOnly = srcText
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

  assert.equal(/\bBoxGeometry\b/.test(codeOnly), false, 'astralChainVfx.ts must contain ZERO BoxGeometry occurrences');
  assert.equal(/\bBoxBufferGeometry\b/.test(codeOnly), false, 'astralChainVfx.ts must contain ZERO BoxBufferGeometry occurrences');
  assert.equal(/\bAdditiveBlending\b/.test(codeOnly), false, 'astralChainVfx.ts must contain ZERO AdditiveBlending occurrences');
  assert.match(
    codeOnly,
    /\bNormalBlending\b/,
    'astralChainVfx.ts must explicitly enforce THREE.NormalBlending',
  );
  assert.match(
    codeOnly,
    /Math\.pow\(.+?,\s*2\.2\)/,
    'astralChainVfx.ts must perform explicit Math.pow(..., 2.2) sRGB-to-linear decoding',
  );
  assert.match(
    codeOnly,
    /rotation\.order\s*=\s*['"]YXZ['"]/,
    'astralChainVfx.ts must explicitly set rotation.order = "YXZ"',
  );
  assert.match(
    codeOnly,
    /rotation\.order\s*=\s*['"]ZYX['"]/,
    'astralChainVfx.ts must explicitly set rotation.order = "ZYX" for exact chain span alignment',
  );

  // Extract CHAIN_AURA_FRAG and verify organic FBM + min(..., vec3(...)) clamp + zero polka-dots/fishnets
  auditFragmentShaderCleanliness(srcText, 'CHAIN_AURA_FRAG');

  // 1B. Verify srgbHexToLinear decoding accuracy & NaN resilience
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

  // 1C. Verify constants & specs contract
  assert.equal(ASTRAL_CHAIN_MAX_HDR, 1.80, 'ASTRAL_CHAIN_MAX_HDR must equal 1.80');
  assert.equal(ASTRAL_CHAIN_POOL_PER_KIND, EXPECTED_POOL_PER_KIND, 'ASTRAL_CHAIN_POOL_PER_KIND must equal 3');
  assert.equal(ASTRAL_CHAIN_POOL_SIZE, EXPECTED_TOTAL_POOL_SLOTS, 'ASTRAL_CHAIN_POOL_SIZE must equal 12 (3 x 4)');
  assert.deepEqual(
    [...ASTRAL_CHAIN_KINDS],
    [...EXPECTED_KINDS],
    'ASTRAL_CHAIN_KINDS must contain the exact 4 sculpted astral binding-chain archetypes',
  );
  assert.equal(ASTRAL_CHAIN_SPECS.length, 4, 'ASTRAL_CHAIN_SPECS must contain all 4 specs');
  assert.deepEqual(
    ASTRAL_CHAIN_SPECS.map((s) => s.key),
    [...EXPECTED_KINDS],
    'ASTRAL_CHAIN_SPECS keys must match ASTRAL_CHAIN_KINDS',
  );

  for (const spec of ASTRAL_CHAIN_SPECS) {
    assert.ok(spec.label.length > 0, `${spec.key}: spec.label must be non-empty`);
    assert.ok(spec.subtitle.length > 0, `${spec.key}: spec.subtitle must be non-empty`);
    assert.ok(spec.defaultDuration >= 4.0, `${spec.key}: defaultDuration must be >= 4.0s`);
    assert.ok(spec.defaultRadius >= 2.0, `${spec.key}: defaultRadius must be >= 2.0m`);
    assert.ok(spec.collarHeight >= 1.0, `${spec.key}: collarHeight must wrap torso >= 1.0m`);
    assert.ok(spec.collarRadius >= 0.6, `${spec.key}: collarRadius must clear knight torso >= 0.6m`);
    assert.ok(spec.anchorRadius >= 2.0, `${spec.key}: anchorRadius must be >= 2.0m`);
    assert.ok(spec.anchorEyeY >= 0.4, `${spec.key}: anchorEyeY must be >= 0.4m`);
    for (const ch of [
      ...spec.primaryHdr,
      ...spec.secondaryHdr,
      ...spec.auraCoreRgb,
      ...spec.darkCoreRgb,
    ]) {
      assert.ok(
        Number.isFinite(ch) && ch >= 0 && ch <= SPEC_HDR_LIMIT,
        `${spec.key}: spec RGB/HDR channel ${ch} must stay strictly in [0..1.78]`,
      );
    }
  }

  // 1D. Audit standalone createAstralChainModel(kind) for all 4 archetypes (mount + idempotent dispose)
  const mountScene = new THREE.Scene();
  for (const kind of ASTRAL_CHAIN_KINDS) {
    const model = createAstralChainModel(kind);
    mountScene.add(model.root);
    assert.equal(model.kind, kind, `${kind}: standalone model.kind mismatch`);
    assert.equal(model.spec.key, kind, `${kind}: standalone model.spec.key mismatch`);
    assert.equal(model.root.visible, true, `${kind}: standalone model.root must be visible`);
    assert.equal(model.chainPivot.rotation.order, 'YXZ', `${kind}: standalone chainPivot.rotation.order must be 'YXZ'`);
    assert.equal(model.auraMat.blending, THREE.NormalBlending, `${kind}: standalone auraMat must use NormalBlending`);
    assertZeroUnnamedNodes(model.root, `standalone createAstralChainModel(${kind})`);
    assertCanonicalPartLists(model.partLists, `standalone createAstralChainModel(${kind})`);

    const modelMeshes = collectMeshes(model.root);
    assert.ok(
      modelMeshes.length >= MIN_MESHES_PER_SLOT,
      `${kind}: standalone model must have >= ${MIN_MESHES_PER_SLOT} sculpted meshes (got ${modelMeshes.length})`,
    );
    assertAllTransformsFinite(model.root, `standalone model (${kind})`);
    assertMaterialsAndHdrAudit(model.root, `standalone model (${kind})`);

    // Verify clean idempotent dispose() on standalone model
    const geosCopy = [...model.ownedGeos];
    const matsCopy = [...model.ownedMats];
    assert.ok(geosCopy.length > 0, `${kind}: standalone model must track ownedGeos`);
    assert.ok(matsCopy.length > 0, `${kind}: standalone model must track ownedMats`);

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
    assert.doesNotThrow(() => model.dispose(), `${kind}: second standalone model.dispose() must be idempotent`);
    assert.equal(disposedGeos.size, geosCopy.length, `${kind}: standalone dispose() must free all ownedGeos`);
    assert.equal(disposedMats.size, matsCopy.length, `${kind}: standalone dispose() must free all ownedMats`);
    assert.equal(disposeCalls, callsAfterFirst, `${kind}: second standalone model.dispose() must be a strict no-op`);
    mountScene.remove(model.root);
  }
  assert.equal(mountScene.children.length, 0);

  // 1E. Runtime traversal across ALL 12 pre-allocated pooled slots (`3 x 4`)
  const scene = new THREE.Scene();
  const view = new AstralChainVfxView(scene);

  assert.equal(view.group.children.length, EXPECTED_TOTAL_POOL_SLOTS, `expected ${EXPECTED_TOTAL_POOL_SLOTS} pooled slot roots (3 x 4)`);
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

  // Verify >= 24 sculpted meshes, YXZ pivots, ZYX chain spans, 5 layers, canonical partLists, and auraMat on EVERY slot
  for (const kind of ASTRAL_CHAIN_KINDS) {
    for (let p = 0; p < ASTRAL_CHAIN_POOL_PER_KIND; p++) {
      const slotRoot = getSlotRoot(view, kind, p);
      const internalSlot = getInternalPoolSlot(view, kind, p);
      const { chainPivot, sealLayer, anchorLayer, chainLayer, collarLayer, ambientLayer } = getSlotHierarchy(slotRoot, kind, p);
      assert.equal(chainPivot.rotation.order, 'YXZ', `${kind}[${p}]: chainPivot.rotation.order must be 'YXZ'`);
      assertCanonicalPartLists(internalSlot.partLists, `pool slot ${kind}[${p}]`);

      const slotMeshes = collectMeshes(slotRoot);
      assert.ok(
        slotMeshes.length >= MIN_MESHES_PER_SLOT,
        `${kind}[${p}]: expected >= ${MIN_MESHES_PER_SLOT} sculpted meshes per slot (got ${slotMeshes.length})`,
      );
      assert.ok(collectMeshes(sealLayer).length >= 1, `${kind}[${p}]: sealLayer must contain sculpted ground seal geometry`);
      assert.ok(collectMeshes(anchorLayer).length >= 1, `${kind}[${p}]: anchorLayer must contain sculpted anchor stake/spire/bollard/fang geometry`);
      assert.ok(collectMeshes(chainLayer).length >= 1, `${kind}[${p}]: chainLayer must contain sculpted chain span geometry`);
      assert.ok(collectMeshes(collarLayer).length >= 1, `${kind}[${p}]: collarLayer must contain sculpted binding collar geometry`);
      assert.ok(collectMeshes(ambientLayer).length >= 1, `${kind}[${p}]: ambientLayer must contain sculpted embers/shards/slivers/corona geometry`);

      const auraMat = getSlotAuraMaterial(slotRoot, kind);
      assert.equal(auraMat.blending, THREE.NormalBlending, `${kind}[${p}]: auraMat must use NormalBlending`);
    }
  }

  // Exercise ALL 12 slots simultaneously across erupt (0.06), snare (0.42), shatter (0.82), fade (0.95)
  // under both default palette and 0xffffff tint override
  const auditYaws: readonly number[] = [0.0, 0.85, -1.42, 2.35];
  const auditRadii: readonly number[] = [1.85, 2.35, 3.15];
  const auditConfigs: Array<{ label: string; initialProgress: number; colorHex?: number }> = [
    { label: 'erupt (0.06, default)', initialProgress: 0.06 },
    { label: 'snare (0.42, default)', initialProgress: 0.42 },
    { label: 'shatter (0.82, default)', initialProgress: 0.82 },
    { label: 'fade (0.95, default)', initialProgress: 0.95 },
    { label: 'erupt (0.06, 0xffffff override)', initialProgress: 0.06, colorHex: 0xffffff },
    { label: 'snare (0.42, 0xffffff override)', initialProgress: 0.42, colorHex: 0xffffff },
    { label: 'shatter (0.82, 0xffffff override)', initialProgress: 0.82, colorHex: 0xffffff },
    { label: 'fade (0.95, 0xffffff override)', initialProgress: 0.95, colorHex: 0xffffff },
  ];

  for (const cfg of auditConfigs) {
    view.clear();
    for (let k = 0; k < ASTRAL_CHAIN_KINDS.length; k++) {
      const kind = ASTRAL_CHAIN_KINDS[k];
      for (let p = 0; p < ASTRAL_CHAIN_POOL_PER_KIND; p++) {
        const yaw = auditYaws[(k + p) % auditYaws.length];
        const radius = auditRadii[p % auditRadii.length];
        const id = view.spawn(kind, [k * 9.0, 0, p * 9.0], {
          yaw,
          radius,
          scale: 0.85 + p * 0.25,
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
// Suite 2 — Exact 'YXZ' Yaw Aim (< 0.01 deg), Exact 'ZYX' 0.000m Chain Endpoint
//           Lock, Strict Ground Clearance (minY >= 0.01), & 4-Stage Choreography
// ============================================================================

test('AstralChainVfxView: Exact YXZ Yaw Aim (< 0.01 deg), Exact ZYX 0.000m Chain Endpoint Lock, Strict Ground Clearance (minY >= 0.01 across u in [0, 1] + Radius x Scale), & 4-Stage Snare Choreography', () => {
  const scene = new THREE.Scene();
  const view = new AstralChainVfxView(scene);

  // 2A. Exact 'YXZ' Yaw Alignment (< 0.01 deg drift) across 6 distinct yaw angles
  const yawCases: readonly number[] = [0.0, 0.52, -1.18, Math.PI * 0.75, -2.64, Math.PI];

  for (const kind of ASTRAL_CHAIN_KINDS) {
    for (const yaw of yawCases) {
      view.clear();
      const id = view.spawn(kind, [2.5, 0, -1.75], {
        yaw,
        radius: 2.35,
        scale: 1.0,
        initialProgress: 0.42,
      });
      assert.ok(id > 0, `${kind} yaw=${yaw}: spawn must succeed`);
      view.update(0, 1.25);

      const { root, slotIndex } = findSingleActiveSlot(view, kind);
      const { chainPivot } = getSlotHierarchy(root, kind, slotIndex);
      assert.equal(chainPivot.rotation.order, 'YXZ', `${kind}: chainPivot.rotation.order must be 'YXZ'`);
      assert.ok(Math.abs(chainPivot.rotation.y - yaw) < 1e-5, `${kind}: yaw mismatch (${chainPivot.rotation.y} vs ${yaw})`);
      assert.ok(Math.abs(chainPivot.rotation.x) < 1e-6, `${kind}: chainPivot.rotation.x must remain 0`);
      assert.ok(Math.abs(chainPivot.rotation.z) < 1e-6, `${kind}: chainPivot.rotation.z must remain 0`);

      root.updateMatrixWorld(true);
      _p0.set(0, 0, 0).applyMatrix4(chainPivot.matrixWorld);
      _p1.set(0, 0, 1).applyMatrix4(chainPivot.matrixWorld);
      const worldPosZ = _p1.clone().sub(_p0).normalize();
      const expectedFwd = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)).normalize();

      const dotAim = Math.max(-1, Math.min(1, worldPosZ.dot(expectedFwd)));
      const driftDeg = (Math.acos(dotAim) * 180) / Math.PI;
      assert.ok(
        driftDeg < MAX_YAW_DRIFT_DEG,
        `${kind} yaw=${yaw.toFixed(3)}: local +Z yaw drift ${driftDeg.toFixed(5)} deg exceeds ${MAX_YAW_DRIFT_DEG} deg `
        + `(worldPosZ=[${worldPosZ.toArray().map((n) => n.toFixed(4)).join(', ')}], `
        + `expected=[${expectedFwd.toArray().map((n) => n.toFixed(4)).join(', ')}])`,
      );
    }
  }

  // 2B. Exact 'ZYX' 0.000m Chain Endpoint Lock Verification
  //     (both standalone createAstralChainModel(kind) AND active pool slots at snare u = 0.25, 0.45, 0.68)
  const standaloneScene = new THREE.Scene();
  for (const kind of ASTRAL_CHAIN_KINDS) {
    const model = createAstralChainModel(kind);
    standaloneScene.add(model.root);
    assertExactChainEndpointLock(model.root, model.partLists, `standalone ${kind} @ identity`);

    // Also verify endpoint lock holds under arbitrary parent world transform
    model.root.position.set(3.4, 0.25, -4.8);
    model.root.rotation.y = 1.37;
    assertExactChainEndpointLock(model.root, model.partLists, `standalone ${kind} @ transformed root`);

    model.dispose();
    standaloneScene.remove(model.root);
  }
  assert.equal(standaloneScene.children.length, 0);

  const snareLockUs: readonly number[] = [0.25, 0.45, 0.68];
  const snarePoseCases: ReadonlyArray<{
    label: string;
    origin: readonly [number, number, number];
    yaw: number;
    radius: number;
    scale: number;
  }> = [
    { label: 'origin_default', origin: [0, 0, 0], yaw: 0.0, radius: 2.35, scale: 1.0 },
    { label: 'compact_rotated', origin: [4.25, 0.15, -3.60], yaw: 1.18, radius: 1.50, scale: 0.75 },
    { label: 'wide_scaled', origin: [-6.40, 0.0, 5.10], yaw: -2.05, radius: 3.40, scale: 1.65 },
  ];

  for (const kind of ASTRAL_CHAIN_KINDS) {
    for (const pose of snarePoseCases) {
      for (const u of snareLockUs) {
        view.clear();
        const id = view.spawn(kind, pose.origin, {
          yaw: pose.yaw,
          radius: pose.radius,
          scale: pose.scale,
          initialProgress: u,
        });
        assert.ok(id > 0, `${kind} (${pose.label}, u=${u}): spawn must succeed`);
        view.update(0, 0.85 + u * 3.2);

        const inst = view.getActiveInstances()[0];
        assert.ok(inst && inst.stage === 'snare', `${kind} (${pose.label}, u=${u}): must be in 'snare' stage`);

        const { root, slot } = findSingleActiveSlot(view, kind);
        assertExactChainEndpointLock(root, slot.partLists, `pool ${kind} (${pose.label}, u=${u})`);
      }
    }
  }

  // 2C. 25-Sample Ground Clearance Sweep across u in [0.01, 0.99] covering all 4 stages
  //     AND Varied Radius (1.2, 2.35, 3.6) x Scale (0.5, 1.0, 1.8) Clearance Audit
  for (const kind of ASTRAL_CHAIN_KINDS) {
    const seenStages = new Set<AstralChainStage>();

    for (const u of GROUND_SWEEP_US) {
      view.clear();
      const id = view.spawn(kind, [0, 0, 0], { yaw: 0.24, initialProgress: u });
      assert.ok(id > 0, `${kind} @ u=${u}: spawn must succeed`);
      view.update(0, 0.60 + u * 4.5);

      const instances = view.getActiveInstances();
      assert.equal(instances.length, 1, `${kind} @ u=${u}: expected 1 active instance`);
      const expectedStage = expectedStageForU(u);
      assert.equal(
        instances[0].stage,
        expectedStage,
        `${kind} @ u=${u}: expected stage "${expectedStage}" (got "${instances[0].stage}")`,
      );
      seenStages.add(instances[0].stage);

      const { root } = findSingleActiveSlot(view, kind);
      assertAllTransformsFinite(root, `${kind} ground sweep @ u=${u}`);

      let overallBox = computeVisibleWorldBox3(root);
      if (overallBox.isEmpty()) {
        overallBox = computeVisibleWorldBox3(root, true);
      }
      assert.equal(overallBox.isEmpty(), false, `${kind} @ u=${u}: world Box3 must be non-empty`);
      assert.ok(
        overallBox.min.y >= MIN_GROUND_CLEARANCE_Y,
        `${kind} @ u=${u} (${expectedStage}): ground clearance violation (minY=${overallBox.min.y.toFixed(4)}m < ${MIN_GROUND_CLEARANCE_Y}m)`,
      );
    }

    assert.deepEqual(
      [...seenStages].sort(),
      ['erupt', 'fade', 'shatter', 'snare'],
      `${kind}: 25-sample sweep must visit all 4 lifecycle stages`,
    );

    const variedRadii: readonly number[] = [1.2, 2.35, 3.6];
    const variedScales: readonly number[] = [0.5, 1.0, 1.8];
    const stageUs: readonly number[] = [0.06, 0.42, 0.82, 0.95];
    for (const radius of variedRadii) {
      for (const scale of variedScales) {
        for (const u of stageUs) {
          view.clear();
          const id = view.spawn(kind, [0, 0, 0], {
            yaw: 0.35,
            radius,
            scale,
            initialProgress: u,
          });
          assert.ok(id > 0);
          view.update(0, 1.20);
          const { root } = findSingleActiveSlot(view, kind);
          let box = computeVisibleWorldBox3(root);
          if (box.isEmpty()) box = computeVisibleWorldBox3(root, true);
          assert.equal(box.isEmpty(), false, `${kind} (radius=${radius}, scale=${scale}, u=${u}): empty Box3`);
          assert.ok(
            box.min.y >= MIN_GROUND_CLEARANCE_Y,
            `${kind} (radius=${radius}, scale=${scale}, u=${u}): ground clearance violation (minY=${box.min.y.toFixed(4)}m < ${MIN_GROUND_CLEARANCE_Y}m)`,
          );
        }
      }
    }
  }

  // 2D. Distinct 4-Stage Snare Choreography Deltas (erupt -> snare -> shatter -> fade)
  const sizeTmp = new THREE.Vector3();

  for (const kind of ASTRAL_CHAIN_KINDS) {
    const spec = getSpec(kind);

    const sampleAt = (u: number, simT = 1.25) => {
      view.clear();
      const id = view.spawn(kind, [0, 0, 0], {
        yaw: 0.22,
        duration: spec.defaultDuration,
        radius: spec.defaultRadius,
        scale: 1.0,
        initialProgress: u,
      });
      assert.ok(id > 0, `${kind} @ u=${u}: spawn must succeed`);
      view.update(0, simT);

      const inst = view.getActiveInstances()[0];
      assert.ok(inst, `${kind} @ u=${u}: missing active instance`);
      const { root, slotIndex, slot } = findSingleActiveSlot(view, kind);
      const { chainPivot, anchorLayer, chainLayer, collarLayer, ambientLayer } = getSlotHierarchy(root, kind, slotIndex);
      const auraMat = getSlotAuraMaterial(root, kind);

      const anchorBox = computeVisibleWorldBox3(anchorLayer, true);
      anchorBox.getSize(sizeTmp);
      const anchorMaxY = anchorBox.isEmpty() ? 0 : anchorBox.max.y;
      const anchorHeight = anchorBox.isEmpty() ? 0 : sizeTmp.y;

      const collarBox = computeVisibleWorldBox3(collarLayer, true);
      collarBox.getSize(sizeTmp);
      const collarDiag = collarBox.isEmpty() ? 0 : sizeTmp.length();
      const collarSpanXZ = collarBox.isEmpty() ? 0 : Math.hypot(sizeTmp.x, sizeTmp.z);

      const spanMetrics = measureChainSpanMetrics(root, slot.partLists, `${kind} choreography @ u=${u}`);

      return {
        stage: inst.stage,
        root,
        partLists: slot.partLists,
        anchorMaxY,
        anchorHeight,
        collarDiag,
        collarSpanXZ,
        collarScaleX: collarLayer.scale.x,
        collarScaleZ: collarLayer.scale.z,
        avgSpanLen: spanMetrics.avgSpanLen,
        avgReachRatio: spanMetrics.avgReachRatio,
        anchorTransforms: recordLocalTransforms(anchorLayer),
        chainTransforms: recordLocalTransforms(chainLayer),
        collarTransforms: recordLocalTransforms(collarLayer),
        collarRotations: recordLocalRotations(collarLayer),
        ambientTransforms: recordLocalTransforms(ambientLayer),
        pivotTransforms: recordLocalTransforms(chainPivot),
        auraTime: auraMat.uniforms.uTime.value as number,
        auraOpacity: auraMat.uniforms.uOpacity.value as number,
      };
    };

    const sEruptStart = sampleAt(0.015, 1.0);
    const sErupt = sampleAt(0.05, 1.0);
    const sSnareT1 = sampleAt(0.42, 1.0);
    const sSnareT2 = sampleAt(0.42, 1.6);
    const sShatter = sampleAt(0.82, 1.6);
    const sFade = sampleAt(0.95, 1.6);

    // Stage 1: erupt (u = 0.015 & u = 0.05) — partial chain reach & rising anchors
    assert.equal(sEruptStart.stage, 'erupt', `${kind} @ u=0.015 must be 'erupt'`);
    assert.equal(sErupt.stage, 'erupt', `${kind} @ u=0.05 must be 'erupt'`);
    assert.ok(
      sErupt.avgReachRatio < 0.90 && sErupt.avgSpanLen < sSnareT1.avgSpanLen * 0.92,
      `${kind} @ erupt (0.05): chains must still be extending toward collar (reachRatio=${sErupt.avgReachRatio.toFixed(3)}, `
      + `eruptLen=${sErupt.avgSpanLen.toFixed(3)}m vs snareLen=${sSnareT1.avgSpanLen.toFixed(3)}m)`,
    );
    const anchorRiseDelta = arrayL1Delta(sEruptStart.anchorTransforms, sErupt.anchorTransforms);
    assert.ok(
      sErupt.anchorMaxY > sEruptStart.anchorMaxY + 0.04 || sSnareT1.anchorMaxY > sEruptStart.anchorMaxY + 0.04 || anchorRiseDelta > 0.08,
      `${kind} @ erupt: anchors must visibly rise during eruption (u=0.015 maxY=${sEruptStart.anchorMaxY.toFixed(3)}m -> `
      + `u=0.05 maxY=${sErupt.anchorMaxY.toFixed(3)}m -> snare maxY=${sSnareT1.anchorMaxY.toFixed(3)}m, L1=${anchorRiseDelta.toFixed(4)})`,
    );

    // Stage 2: snare (u = 0.42) — taut 1.0 chain lock & live collar rotation/tremor between t=1.0 and t=1.6
    assert.equal(sSnareT1.stage, 'snare', `${kind} @ u=0.42 (t=1.0) must be 'snare'`);
    assert.equal(sSnareT2.stage, 'snare', `${kind} @ u=0.42 (t=1.6) must be 'snare'`);
    assert.ok(
      Math.abs(sSnareT1.avgReachRatio - 1.0) < 0.01 && Math.abs(sSnareT2.avgReachRatio - 1.0) < 0.01,
      `${kind} @ snare (0.42): chains must be tautly locked at 1.0 reach (t=1.0: ${sSnareT1.avgReachRatio.toFixed(4)}, t=1.6: ${sSnareT2.avgReachRatio.toFixed(4)})`,
    );
    assert.ok(
      sSnareT2.auraTime > sSnareT1.auraTime + 0.55,
      `${kind} @ snare (0.42): auraMat.uniforms.uTime must advance from t=1.0 (${sSnareT1.auraTime.toFixed(3)}) to t=1.6 (${sSnareT2.auraTime.toFixed(3)})`,
    );
    const collarRotDelta = arrayL1Delta(sSnareT1.collarRotations, sSnareT2.collarRotations);
    const collarXformDelta = arrayL1Delta(sSnareT1.collarTransforms, sSnareT2.collarTransforms);
    assert.ok(
      collarRotDelta > 0.05 || collarXformDelta > 0.04,
      `${kind} @ snare (0.42): collar must exhibit live rotation/tremor between t=1.0 and t=1.6 `
      + `(rotL1=${collarRotDelta.toFixed(4)}, xformL1=${collarXformDelta.toFixed(4)})`,
    );

    // Stage 3: shatter (u = 0.82) — collar burst/rupture expansion & snapping chain retraction
    assert.equal(sShatter.stage, 'shatter', `${kind} @ u=0.82 must be 'shatter'`);
    const collarBurstExpanded =
      sShatter.collarSpanXZ > sSnareT1.collarSpanXZ * 1.06
      || sShatter.collarDiag > sSnareT1.collarDiag * 1.05
      || sShatter.collarScaleX > sSnareT1.collarScaleX * 1.08;
    assert.ok(
      collarBurstExpanded,
      `${kind} @ shatter (0.82): collar must burst/expand outward relative to snare hold `
      + `(snareSpanXZ=${sSnareT1.collarSpanXZ.toFixed(3)}m -> shatterSpanXZ=${sShatter.collarSpanXZ.toFixed(3)}m, `
      + `snareScaleX=${sSnareT1.collarScaleX.toFixed(3)} -> shatterScaleX=${sShatter.collarScaleX.toFixed(3)})`,
    );
    assert.ok(
      sShatter.avgSpanLen < sSnareT1.avgSpanLen * 0.88,
      `${kind} @ shatter (0.82): chains must rupture/retract from taut snare length `
      + `(shatterLen=${sShatter.avgSpanLen.toFixed(3)}m vs snareLen=${sSnareT1.avgSpanLen.toFixed(3)}m)`,
    );
    const snareToShatterDelta =
      arrayL1Delta(sSnareT2.collarTransforms, sShatter.collarTransforms)
      + arrayL1Delta(sSnareT2.chainTransforms, sShatter.chainTransforms)
      + arrayL1Delta(sSnareT2.ambientTransforms, sShatter.ambientTransforms);
    assert.ok(
      snareToShatterDelta > 0.12,
      `${kind} @ shatter (0.82): expected substantial rupture transform delta from snare -> shatter (L1=${snareToShatterDelta.toFixed(4)})`,
    );

    // Stage 4: fade (u = 0.95) — clean dissolution with auraMat.uniforms.uOpacity < 0.45
    assert.equal(sFade.stage, 'fade', `${kind} @ u=0.95 must be 'fade'`);
    assert.ok(
      sFade.auraOpacity < 0.45,
      `${kind} @ fade (0.95): auraMat.uniforms.uOpacity must fade cleanly (< 0.45, got ${sFade.auraOpacity.toFixed(4)})`,
    );
    assert.ok(
      sFade.auraOpacity < sSnareT1.auraOpacity * 0.5,
      `${kind} @ fade (0.95): auraMat.uniforms.uOpacity (${sFade.auraOpacity.toFixed(4)}) must be < 50% of snare hold (${sSnareT1.auraOpacity.toFixed(4)})`,
    );
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Suite 3 — Zero-Allocation 12-Slot Pooling (`3 x 4`), Full NaN/Infinity
//           Sanitization, Oldest-Slot Recycling, Expiration, `clear()`,
//           & Idempotent `dispose()`
// ============================================================================

test('AstralChainVfxView: Zero-Allocation 12-Slot Pooling (3 x 4), Full NaN/Infinity Sanitization, Oldest-Slot Recycling, Expiration, clear(), & Idempotent dispose()', () => {
  const scene = new THREE.Scene();
  const view = new AstralChainVfxView(scene);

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
    `expected ${EXPECTED_TOTAL_POOL_SLOTS} pre-allocated pooled astral chain roots (4 kinds x ${EXPECTED_POOL_PER_KIND} slots)`,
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

  // 3A. Saturate all 12 slots (3 per archetype) using Vector3, [x,y,z], and {x,y,z} (and test uNorm alias)
  const spawnedIdsByKind: Record<AstralChainKind, number[]> = {
    solar_oath_shackles: [],
    glacial_rime_fetters: [],
    tempest_arc_tethers: [],
    nightlord_destined_chains: [],
  };

  for (let k = 0; k < ASTRAL_CHAIN_KINDS.length; k++) {
    const kind = ASTRAL_CHAIN_KINDS[k];
    for (let p = 0; p < ASTRAL_CHAIN_POOL_PER_KIND; p++) {
      const origin = p === 0
        ? new THREE.Vector3(k * 9 - 13.5, 0, p * 8)
        : p === 1
          ? ([k * 9 - 13.5, 0, p * 8] as const)
          : { x: k * 9 - 13.5, y: 0, z: p * 8 };
      const id = view.spawn(kind, origin, {
        yaw: 0.35 * k + 0.28 * p,
        radius: 2.1 + p * 0.35,
        scale: 0.9 + p * 0.15,
        ...(p === 2 ? { uNorm: 0.42 } : { initialProgress: 0.30 + p * 0.12 }),
      });
      assert.ok(id > 0, `12-slot saturation spawn(${kind}, ${p}) must return positive id`);
      spawnedIdsByKind[kind].push(id);
    }
  }
  assert.equal(view.getActiveCount(), EXPECTED_TOTAL_POOL_SLOTS, 'all 12 pooled slots must be active simultaneously');
  assert.equal(view.getActiveInstances().length, EXPECTED_TOTAL_POOL_SLOTS, 'getActiveInstances() must report all 12 active slots');

  // 3B. Spawning a 4th slot of the same kind recycles the oldest slot cleanly without growing view.group.children
  const oldestSolarId = spawnedIdsByKind.solar_oath_shackles[0];
  const recycledSolarId = view.spawn('solar_oath_shackles', new THREE.Vector3(16, 0, -10), {
    yaw: 1.23,
    radius: 2.75,
    scale: 1.1,
    initialProgress: 0.42,
    colorHex: 0xffffff,
  });
  assert.ok(recycledSolarId > 0 && recycledSolarId !== oldestSolarId, '4th solar spawn must succeed with fresh id');
  assert.equal(view.getActiveCount(), EXPECTED_TOTAL_POOL_SLOTS, 'total active count must remain strictly capped at 12');
  assert.equal(view.group.children.length, EXPECTED_TOTAL_POOL_SLOTS, 'view.group.children.length must remain 12');

  const solarInstances = view.getActiveInstances().filter((inst) => inst.kind === 'solar_oath_shackles');
  assert.equal(solarInstances.length, ASTRAL_CHAIN_POOL_PER_KIND, 'solar_oath_shackles active count must stay capped at 3');
  assert.equal(
    solarInstances.some((inst) => inst.id === oldestSolarId),
    false,
    'oldest solar_oath_shackles instance must have been recycled',
  );
  assert.equal(
    solarInstances.some((inst) => inst.id === recycledSolarId),
    true,
    'newly spawned solar_oath_shackles instance must be active',
  );

  const recycledSolarRoot = getSlotRoot(view, 'solar_oath_shackles', 0);
  const { chainPivot: recycledSolarPivot } = getSlotHierarchy(recycledSolarRoot, 'solar_oath_shackles', 0);
  assert.ok(
    recycledSolarRoot.position.distanceTo(new THREE.Vector3(16, 0, -10)) < 1e-4,
    'recycled oldest solar slot (slot 0) must move to new target origin (16, 0, -10)',
  );
  assert.ok(
    Math.abs(recycledSolarPivot.rotation.y - 1.23) < 1e-4,
    'recycled oldest solar slot must adopt new yaw (1.23)',
  );

  // Also recycle oldest slot on nightlord_destined_chains
  const oldestNightId = spawnedIdsByKind.nightlord_destined_chains[0];
  const recycledNightId = view.spawn('nightlord_destined_chains', [-14, 0, 12], {
    yaw: -0.92,
    radius: 2.6,
    initialProgress: 0.45,
  });
  assert.ok(recycledNightId > 0);
  assert.equal(view.getActiveCount(), EXPECTED_TOTAL_POOL_SLOTS);
  const nightInstances = view.getActiveInstances().filter((inst) => inst.kind === 'nightlord_destined_chains');
  assert.equal(nightInstances.length, ASTRAL_CHAIN_POOL_PER_KIND, 'nightlord_destined_chains active count must stay capped at 3');
  assert.equal(nightInstances.some((inst) => inst.id === oldestNightId), false, 'oldest nightlord slot must be recycled');
  assert.equal(nightInstances.some((inst) => inst.id === recycledNightId), true, 'new nightlord slot must be active');

  for (let step = 0; step < 4; step++) {
    view.update(0.05);
    assertAllTransformsFinite(view.group, `12-slot saturated update ${step}`);
    assertMaterialsAndHdrAudit(view.group, `12-slot saturated update ${step}`);
  }
  assertZeroAllocations('after 12-slot saturation + oldest-slot recycling + updates');

  // 3C. Full NaN / Infinity Sanitization Stress Test (0 non-finite matrixWorld elements across EVERY node + minY >= 0.01!)
  view.clear();
  assert.doesNotThrow(() => {
    for (const kind of ASTRAL_CHAIN_KINDS) {
      const idObj = view.spawn(
        kind,
        { x: Number.NaN, y: Number.POSITIVE_INFINITY, z: Number.NEGATIVE_INFINITY },
        {
          scale: Number.NaN,
          radius: Number.POSITIVE_INFINITY,
          duration: Number.NaN,
          yaw: Number.NEGATIVE_INFINITY,
          colorHex: Number.NaN,
          uNorm: Number.NaN,
          initialProgress: Number.POSITIVE_INFINITY,
        },
      );
      const idTuple = view.spawn(kind, [Number.NaN, -5, Number.POSITIVE_INFINITY]);
      const idExtremeNeg = view.spawn(
        kind,
        new THREE.Vector3(Number.NEGATIVE_INFINITY, Number.NaN, Number.POSITIVE_INFINITY),
        { radius: -20, scale: -5, duration: -1, yaw: Number.NaN, initialProgress: -10 },
      );
      assert.ok(
        idObj > 0 && idTuple > 0 && idExtremeNeg > 0,
        `${kind}: NaN/Infinity/negative sanitized spawns must still activate safely`,
      );
    }

    view.update(Number.NaN, Number.NaN);
    view.update(Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY);
    view.update(0.016, 1.0);
  }, 'NaN/Infinity inputs to spawn() and update() must never throw');

  assert.equal(view.getActiveCount(), EXPECTED_TOTAL_POOL_SLOTS, 'all 12 NaN-sanitized slots should remain active after safe update');

  // Explicitly traverse EVERY mesh & group in view.group and verify every matrixWorld.elements[0..15] is finite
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
  assert.ok(checkedMatrixElements >= EXPECTED_TOTAL_POOL_SLOTS * MIN_MESHES_PER_SLOT * 16, 'must audit matrixWorld elements on every node');
  assert.equal(nonFiniteElements, 0, `expected 0 non-finite matrixWorld elements after NaN/Infinity stress test (found ${nonFiniteElements})`);
  assertAllTransformsFinite(view.group, 'NaN/Infinity stress test');
  assertMaterialsAndHdrAudit(view.group, 'NaN/Infinity stress test');

  for (const kind of ASTRAL_CHAIN_KINDS) {
    for (let p = 0; p < ASTRAL_CHAIN_POOL_PER_KIND; p++) {
      const slotRoot = getSlotRoot(view, kind, p);
      const box = computeVisibleWorldBox3(slotRoot, true);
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
  for (const kind of ASTRAL_CHAIN_KINDS) {
    const id = view.spawn(kind, [0, 0, 0], {
      duration: 0.60,
      initialProgress: 0.50,
    });
    assert.ok(id > 0);
  }
  assert.equal(view.getActiveCount(), ASTRAL_CHAIN_KINDS.length);

  // Advance 0.35s (> remaining 0.30s) in clean 0.05s increments
  advanceTime(view, 0.35, 0.05);
  assert.equal(view.getActiveCount(), 0, 'all slots must expire naturally once age >= duration');
  assert.equal(view.getActiveInstances().length, 0, 'getActiveInstances() must be empty after natural expiration');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `expired slot "${child.name}" must hide cleanly`);
  }
  assertZeroAllocations('after natural expiration');

  // 3E. clear() hides all slots & resets active count to 0
  for (const kind of ASTRAL_CHAIN_KINDS) {
    view.spawn(kind, [0, 0, 0], { initialProgress: 0.42 });
  }
  assert.equal(view.getActiveCount(), ASTRAL_CHAIN_KINDS.length);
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
    view.spawn('solar_oath_shackles', new THREE.Vector3(0, 0, 0)),
    -1,
    'spawn() after dispose() must return -1',
  );
  assert.equal(
    view.spawn('nightlord_destined_chains', [0, 0, 0], { yaw: 0.5, colorHex: 0xffffff, initialProgress: 0.42 }),
    -1,
    'spawn() with opts after dispose() must return -1',
  );
  assert.doesNotThrow(() => view.update(0.05), 'update() after dispose() must not throw');
  assert.doesNotThrow(() => view.clear(), 'clear() after dispose() must not throw');
  assert.equal(view.getActiveCount(), 0, 'getActiveCount() remains 0 after post-dispose calls');
  assert.equal(scene.children.length, 0, 'scene.children remains empty after post-dispose calls');
});
