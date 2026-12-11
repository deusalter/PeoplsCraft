// Milestone B33: Unit tests for Pooled, Zero-Allocation Sculpted 3D Dimensional Rift-Tear
// Spatial Slash Combat VFX (`src/render/riftTearVfx.ts`).
// 1. Static & Runtime AAA Craft Audit (zero BoxGeometry/BoxBufferGeometry, zero AdditiveBlending,
//    zero crossing-sine polka-dot/fishnet shader products in RIFT_VOID_FRAG & RIFT_AURA_FRAG,
//    fbm3 + min(..., vec3(...)) shader clamp, explicit Math.pow(..., 2.2) sRGB-to-linear decoding,
//    NormalBlending, rotation.order = 'YXZ', RIFT_TEAR_MAX_HDR === 1.80, 0 unnamed meshes/groups
//    across ALL 12 pool slots, HDR <= 1.80, world-space upward-facing vertex luminance <= 0.651
//    across default + 0xffffff override on cut/snap/open/seal, >= 20 sculpted meshes per slot
//    across all 4 archetypes, and standalone createRiftTearModel(kind) mount + idempotent dispose)
// 2. Exact 'YXZ' Forward Aim (0.00 deg drift across 5 3D forward vectors + varied roll cant &
//    scalar yaw/pitch overrides), Strict Ground Clearance (minY >= 0.01 across 25 samples
//    u in [0.01, 0.99] covering all 4 stages AND extreme roll 0/0.78/1.57 x scale 0.5/1.0/1.8),
//    & 4-Stage Choreography (cut flash + narrow aperture, snap >1.05x elastic overshoot + outward
//    shard burst, open wide pulsing tear + uTime/shard/ring deltas, seal shut + opacity fade)
// 3. Zero-Allocation 12-Slot Pooling (`3 x 4`), Full NaN/Infinity Sanitization Stress Test (0
//    non-finite matrixWorld elements across every mesh & group), Oldest-Slot Recycling, Natural
//    Expiration, `clear()`, & Idempotent `dispose()`
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  RIFT_TEAR_KINDS,
  RIFT_TEAR_MAX_HDR,
  RIFT_TEAR_POOL_PER_KIND,
  RIFT_TEAR_POOL_SIZE,
  RIFT_TEAR_SPECS,
  RiftTearVfxView,
  createRiftTearModel,
  srgbHexToLinear,
  type RiftTearKind,
  type RiftTearSpec,
  type RiftTearStage,
} from '../../src/render/riftTearVfx';

const EXPECTED_KINDS: readonly RiftTearKind[] = [
  'solar_corona_rent',
  'glacial_mirror_fracture',
  'tempest_void_slipstream',
  'nightlord_destined_fissure',
];

const EXPECTED_POOL_PER_KIND = 3;
const EXPECTED_TOTAL_POOL_SLOTS = EXPECTED_KINDS.length * EXPECTED_POOL_PER_KIND; // 12
const SPEC_HDR_LIMIT = 1.78 + 1e-6;
const RUNTIME_HDR_LIMIT = RIFT_TEAR_MAX_HDR + 1e-3; // 1.801
const VERTEX_COLOR_LIMIT = 0.9001;
const UPWARD_LUM_LIMIT = 0.651;
const MIN_GROUND_CLEARANCE_Y = 0.01;
const MIN_MESHES_PER_SLOT = 20;
const MAX_AIM_DRIFT_DEG = 0.01;

// 25 evenly-spaced samples spanning cut, snap, open, and seal across [0.01, 0.99]
const GROUND_SWEEP_US: readonly number[] = Array.from(
  { length: 25 },
  (_, i) => +(0.01 + (i / 24) * 0.98).toFixed(4),
);

const SPEC_BY_KIND = new Map<RiftTearKind, RiftTearSpec>(
  RIFT_TEAR_SPECS.map((s) => [s.key, s]),
);

function getSpec(kind: RiftTearKind): RiftTearSpec {
  const spec = SPEC_BY_KIND.get(kind);
  assert.ok(spec, `RIFT_TEAR_SPECS missing spec for "${kind}"`);
  return spec;
}

function expectedStageForU(u: number): RiftTearStage {
  if (u < 0.14) return 'cut';
  if (u < 0.32) return 'snap';
  if (u < 0.76) return 'open';
  return 'seal';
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

function collectVisibleMeshes(root: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  const walk = (obj: THREE.Object3D): void => {
    if (!obj.visible) return;
    if (obj instanceof THREE.Mesh) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      if (mats.some((m) => isMaterialVisible(m))) {
        out.push(obj);
      }
    }
    for (let i = 0; i < obj.children.length; i++) {
      walk(obj.children[i]);
    }
  };
  walk(root);
  return out;
}

function getSlotRoot(view: RiftTearVfxView, kind: RiftTearKind, slotIndex = 0): THREE.Group {
  const root = view.group.getObjectByName(`rift_tear_${kind}_${slotIndex}`);
  assert.ok(root instanceof THREE.Group, `missing pooled slot root "rift_tear_${kind}_${slotIndex}"`);
  return root;
}

function findSingleActiveSlot(
  view: RiftTearVfxView,
  kind: RiftTearKind,
): { root: THREE.Group; slotIndex: number } {
  const prefix = `rift_tear_${kind}_`;
  const active: Array<{ root: THREE.Group; slotIndex: number }> = [];
  for (const child of view.group.children) {
    if (child instanceof THREE.Group && child.name.startsWith(prefix) && child.visible) {
      const idx = Number.parseInt(child.name.slice(prefix.length), 10);
      active.push({ root: child, slotIndex: idx });
    }
  }
  assert.equal(active.length, 1, `expected exactly 1 active slot for "${kind}" (found ${active.length})`);
  return active[0];
}

function getSlotHierarchy(
  slotRoot: THREE.Group,
  kind: RiftTearKind,
  slotIndex: number,
): {
  tearPivot: THREE.Group;
  interiorLayer: THREE.Group;
  lipLayer: THREE.Group;
  shardLayer: THREE.Group;
  flashLayer: THREE.Group;
} {
  const tearPivot = slotRoot.getObjectByName(`rift_tear_pivot_${kind}_${slotIndex}`);
  const interiorLayer = slotRoot.getObjectByName(`rift_tear_interior_${kind}_${slotIndex}`);
  const lipLayer = slotRoot.getObjectByName(`rift_tear_lips_${kind}_${slotIndex}`);
  const shardLayer = slotRoot.getObjectByName(`rift_tear_shards_${kind}_${slotIndex}`);
  const flashLayer = slotRoot.getObjectByName(`rift_tear_flash_${kind}_${slotIndex}`);
  assert.ok(tearPivot instanceof THREE.Group, `missing tearPivot for ${slotRoot.name}`);
  assert.ok(interiorLayer instanceof THREE.Group, `missing interiorLayer for ${slotRoot.name}`);
  assert.ok(lipLayer instanceof THREE.Group, `missing lipLayer for ${slotRoot.name}`);
  assert.ok(shardLayer instanceof THREE.Group, `missing shardLayer for ${slotRoot.name}`);
  assert.ok(flashLayer instanceof THREE.Group, `missing flashLayer for ${slotRoot.name}`);
  return { tearPivot, interiorLayer, lipLayer, shardLayer, flashLayer };
}

function getSlotShaderMaterials(
  slotRoot: THREE.Group,
  kind: RiftTearKind,
): { voidMat: THREE.ShaderMaterial; auraMat: THREE.ShaderMaterial } {
  let voidMat: THREE.ShaderMaterial | null = null;
  let auraMat: THREE.ShaderMaterial | null = null;
  slotRoot.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (m instanceof THREE.ShaderMaterial) {
        if (!voidMat && m.uniforms?.uVoidDeepColor) voidMat = m;
        if (!auraMat && m.uniforms?.uCoreColor) auraMat = m;
      }
    }
  });
  assert.ok(voidMat, `${kind}: missing cosmic void ShaderMaterial (uVoidDeepColor) on "${slotRoot.name}"`);
  assert.ok(auraMat, `${kind}: missing grazing-Fresnel aura ShaderMaterial (uCoreColor) on "${slotRoot.name}"`);
  return { voidMat, auraMat };
}

function advanceTime(view: RiftTearVfxView, totalDt: number, stepDt = 0.05): void {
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
        const isVoidMat = Boolean(mat.uniforms?.uVoidDeepColor);
        const isAuraMat = Boolean(mat.uniforms?.uCoreColor);
        assert.ok(
          isVoidMat || isAuraMat,
          `${context}: "${obj.name || obj.type}" ShaderMaterial must be either voidMat (uVoidDeepColor) or auraMat (uCoreColor)`,
        );
        if (isAuraMat) {
          assert.equal(
            mat.depthWrite,
            false,
            `${context}: "${obj.name || obj.type}" auraMat must have depthWrite === false`,
          );
        }
        for (const reqUniform of ['uPrimaryColor', 'uSecondaryColor'] as const) {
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
  assert.ok(match && match[1].length > 50, `riftTearVfx.ts must define ${constName} GLSL shader`);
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

test('RiftTearVfxView: Static & Runtime AAA Craft Audit (Zero BoxGeometry/AdditiveBlending/Polka-Dots, HDR <= 1.80, 0 Unnamed Nodes across ALL 12 Pool Slots, World-Space Upward Lum <= 0.651, >= 20 Meshes/Slot, Standalone createRiftTearModel)', () => {
  // 1A. Comment-stripped static source audit on src/render/riftTearVfx.ts
  const srcPath = path.resolve(process.cwd(), 'src/render/riftTearVfx.ts');
  const srcText = fs.readFileSync(srcPath, 'utf8');
  const codeOnly = srcText
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

  assert.equal(/\bBoxGeometry\b/.test(codeOnly), false, 'riftTearVfx.ts must contain ZERO BoxGeometry occurrences');
  assert.equal(/\bBoxBufferGeometry\b/.test(codeOnly), false, 'riftTearVfx.ts must contain ZERO BoxBufferGeometry occurrences');
  assert.equal(/\bAdditiveBlending\b/.test(codeOnly), false, 'riftTearVfx.ts must contain ZERO AdditiveBlending occurrences');
  assert.match(
    codeOnly,
    /\bNormalBlending\b/,
    'riftTearVfx.ts must explicitly enforce THREE.NormalBlending',
  );
  assert.match(
    codeOnly,
    /Math\.pow\(.+?,\s*2\.2\)/,
    'riftTearVfx.ts must perform explicit Math.pow(..., 2.2) sRGB-to-linear decoding',
  );
  assert.match(
    codeOnly,
    /rotation\.order\s*=\s*['"]YXZ['"]/,
    'riftTearVfx.ts must explicitly set rotation.order = "YXZ"',
  );

  // Extract BOTH RIFT_VOID_FRAG and RIFT_AURA_FRAG and verify organic FBM + min(..., vec3(...)) clamp + zero polka-dots/fishnets
  auditFragmentShaderCleanliness(srcText, 'RIFT_VOID_FRAG');
  auditFragmentShaderCleanliness(srcText, 'RIFT_AURA_FRAG');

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
  assert.equal(RIFT_TEAR_MAX_HDR, 1.80, 'RIFT_TEAR_MAX_HDR must equal 1.80');
  assert.equal(RIFT_TEAR_POOL_PER_KIND, EXPECTED_POOL_PER_KIND, 'RIFT_TEAR_POOL_PER_KIND must equal 3');
  assert.equal(RIFT_TEAR_POOL_SIZE, EXPECTED_TOTAL_POOL_SLOTS, 'RIFT_TEAR_POOL_SIZE must equal 12 (3 x 4)');
  assert.deepEqual(
    [...RIFT_TEAR_KINDS],
    [...EXPECTED_KINDS],
    'RIFT_TEAR_KINDS must contain the exact 4 sculpted dimensional rift-tear archetypes',
  );
  assert.equal(RIFT_TEAR_SPECS.length, 4, 'RIFT_TEAR_SPECS must contain all 4 specs');
  assert.deepEqual(
    RIFT_TEAR_SPECS.map((s) => s.key),
    [...EXPECTED_KINDS],
    'RIFT_TEAR_SPECS keys must match RIFT_TEAR_KINDS',
  );

  for (const spec of RIFT_TEAR_SPECS) {
    assert.ok(spec.label.length > 0, `${spec.key}: spec.label must be non-empty`);
    assert.ok(spec.subtitle.length > 0, `${spec.key}: spec.subtitle must be non-empty`);
    assert.ok(spec.defaultDuration >= 1.5, `${spec.key}: defaultDuration must be >= 1.5s`);
    assert.ok(spec.hoverHeight >= 1.4, `${spec.key}: hoverHeight must keep mid-air clearance >= 1.4m`);
    for (const ch of [
      ...spec.primaryHdr,
      ...spec.secondaryHdr,
      ...spec.voidDeepRgb,
      ...spec.auraCoreRgb,
      ...spec.darkCoreRgb,
    ]) {
      assert.ok(
        Number.isFinite(ch) && ch >= 0 && ch <= SPEC_HDR_LIMIT,
        `${spec.key}: spec RGB/HDR channel ${ch} must stay strictly in [0..1.78]`,
      );
    }
  }

  // 1D. Audit standalone createRiftTearModel(kind) for all 4 archetypes (mount + idempotent dispose)
  const mountScene = new THREE.Scene();
  for (const kind of RIFT_TEAR_KINDS) {
    const model = createRiftTearModel(kind);
    mountScene.add(model.root);
    assert.equal(model.kind, kind, `${kind}: standalone model.kind mismatch`);
    assert.equal(model.spec.key, kind, `${kind}: standalone model.spec.key mismatch`);
    assert.equal(model.root.visible, true, `${kind}: standalone model.root must be visible`);
    assert.equal(model.tearPivot.rotation.order, 'YXZ', `${kind}: standalone tearPivot.rotation.order must be 'YXZ'`);
    assert.equal(model.voidMat.blending, THREE.NormalBlending, `${kind}: standalone voidMat must use NormalBlending`);
    assert.equal(model.auraMat.blending, THREE.NormalBlending, `${kind}: standalone auraMat must use NormalBlending`);
    assertZeroUnnamedNodes(model.root, `standalone createRiftTearModel(${kind})`);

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
  const view = new RiftTearVfxView(scene);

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

  // Verify >= 20 sculpted meshes, YXZ pivots, layer structure, and voidMat + auraMat on EVERY slot of EVERY archetype
  for (const kind of RIFT_TEAR_KINDS) {
    for (let p = 0; p < RIFT_TEAR_POOL_PER_KIND; p++) {
      const slotRoot = getSlotRoot(view, kind, p);
      const { tearPivot, interiorLayer, lipLayer, shardLayer, flashLayer } = getSlotHierarchy(slotRoot, kind, p);
      assert.equal(tearPivot.rotation.order, 'YXZ', `${kind}[${p}]: tearPivot.rotation.order must be 'YXZ'`);
      const slotMeshes = collectMeshes(slotRoot);
      assert.ok(
        slotMeshes.length >= MIN_MESHES_PER_SLOT,
        `${kind}[${p}]: expected >= ${MIN_MESHES_PER_SLOT} sculpted meshes per slot (got ${slotMeshes.length})`,
      );
      assert.ok(collectMeshes(interiorLayer).length >= 1, `${kind}[${p}]: interiorLayer must contain sculpted void aperture geometry`);
      assert.ok(collectMeshes(lipLayer).length >= 2, `${kind}[${p}]: lipLayer must contain sculpted jagged fracture lip geometry`);
      assert.ok(collectMeshes(shardLayer).length >= 4, `${kind}[${p}]: shardLayer must contain sculpted shards/rings/filaments`);
      assert.ok(collectMeshes(flashLayer).length >= 1, `${kind}[${p}]: flashLayer must contain sculpted razor flash cut geometry`);
      const { voidMat, auraMat } = getSlotShaderMaterials(slotRoot, kind);
      assert.equal(voidMat.blending, THREE.NormalBlending, `${kind}[${p}]: voidMat must use NormalBlending`);
      assert.equal(auraMat.blending, THREE.NormalBlending, `${kind}[${p}]: auraMat must use NormalBlending`);
    }
  }

  // Exercise ALL 12 slots simultaneously across cut (0.07), snap (0.23), open (0.52), seal (0.90)
  // under both default palette and 0xffffff tint override
  const auditYaws: readonly number[] = [0.0, 0.85, -1.42, 2.35];
  const auditRolls: readonly number[] = [0.0, 0.42, -0.78, 1.32];
  const auditConfigs: Array<{ label: string; initialProgress: number; colorHex?: number }> = [
    { label: 'cut (0.07, default)', initialProgress: 0.07 },
    { label: 'snap (0.23, default)', initialProgress: 0.23 },
    { label: 'open (0.52, default)', initialProgress: 0.52 },
    { label: 'seal (0.90, default)', initialProgress: 0.90 },
    { label: 'cut (0.07, 0xffffff override)', initialProgress: 0.07, colorHex: 0xffffff },
    { label: 'snap (0.23, 0xffffff override)', initialProgress: 0.23, colorHex: 0xffffff },
    { label: 'open (0.52, 0xffffff override)', initialProgress: 0.52, colorHex: 0xffffff },
    { label: 'seal (0.90, 0xffffff override)', initialProgress: 0.90, colorHex: 0xffffff },
  ];

  for (const cfg of auditConfigs) {
    view.clear();
    for (let k = 0; k < RIFT_TEAR_KINDS.length; k++) {
      const kind = RIFT_TEAR_KINDS[k];
      for (let p = 0; p < RIFT_TEAR_POOL_PER_KIND; p++) {
        const yaw = auditYaws[(k + p) % auditYaws.length];
        const roll = auditRolls[(k + p) % auditRolls.length];
        const id = view.spawn(kind, [k * 8.0, 0, p * 8.0], yaw, {
          pitch: ((k - 1.5) * 0.24),
          roll,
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
// Suite 2 — Exact 'YXZ' Forward Aim (0.00 deg Drift across Yaw/Pitch/Roll),
//           Strict Ground Clearance (minY >= 0.01 across u in [0, 1] + Extreme
//           Roll/Scale), & 4-Stage Choreography
// ============================================================================

test('RiftTearVfxView: Exact YXZ Forward Aim (0.00 deg Drift across Yaw/Pitch/Roll), Strict Ground Clearance (minY >= 0.01 across u in [0, 1] + Extreme Roll/Scale), & 4-Stage Choreography', () => {
  const scene = new THREE.Scene();
  const view = new RiftTearVfxView(scene);

  // 2A. Exact 'YXZ' Forward Aim across 5 distinct 3D forward vectors + varied roll cant (< 0.01 deg drift)
  const vecAimCases: ReadonlyArray<{ fwd: readonly [number, number, number]; roll: number }> = [
    { fwd: [0.0, 0.0, 1.0], roll: 0.0 },
    { fwd: [0.85, 0.42, 0.65], roll: 0.48 },
    { fwd: [-1.20, -0.35, 0.90], roll: -0.92 },
    { fwd: [0.35, 1.15, -1.40], roll: 1.45 },
    { fwd: [-0.95, -0.88, -0.52], roll: -1.57 },
  ];

  const scalarAimCases: ReadonlyArray<{ yaw: number; pitch: number; roll: number }> = [
    { yaw: 0.0, pitch: 0.0, roll: 0.35 },
    { yaw: Math.PI * 0.35, pitch: -0.45, roll: -0.62 },
    { yaw: -2.15, pitch: 0.68, roll: 1.24 },
  ];

  for (const kind of RIFT_TEAR_KINDS) {
    // 3D vector forward aim cases
    for (const { fwd, roll } of vecAimCases) {
      view.clear();
      const id = view.spawn(kind, [0, 0, 0], fwd, {
        roll,
        scale: 1.0,
        initialProgress: 0.48,
      });
      assert.ok(id > 0, `${kind} vecAim([${fwd.join(',')}], roll=${roll}): spawn must succeed`);
      view.update(0, 1.25);

      const { root, slotIndex } = findSingleActiveSlot(view, kind);
      const { tearPivot } = getSlotHierarchy(root, kind, slotIndex);
      assert.equal(tearPivot.rotation.order, 'YXZ', `${kind}: tearPivot.rotation.order must be 'YXZ'`);
      assert.ok(
        Math.abs(tearPivot.rotation.z - roll) < 1e-5,
        `${kind}: tearPivot.rotation.z (${tearPivot.rotation.z}) must match requested roll (${roll})`,
      );

      root.updateMatrixWorld(true);
      _p0.set(0, 0, 0).applyMatrix4(tearPivot.matrixWorld);
      _p1.set(0, 0, 1).applyMatrix4(tearPivot.matrixWorld);
      const worldPosZ = _p1.clone().sub(_p0).normalize();
      const expectedFwd = new THREE.Vector3(fwd[0], fwd[1], fwd[2]).normalize();

      const dotAim = Math.max(-1, Math.min(1, worldPosZ.dot(expectedFwd)));
      const driftDeg = (Math.acos(dotAim) * 180) / Math.PI;
      assert.ok(
        driftDeg < MAX_AIM_DRIFT_DEG,
        `${kind} vecAim([${fwd.join(',')}], roll=${roll}): local +Z aim drift ${driftDeg.toFixed(4)} deg exceeds ${MAX_AIM_DRIFT_DEG} deg `
        + `(worldPosZ=[${worldPosZ.toArray().map((n) => n.toFixed(4)).join(', ')}], `
        + `expected=[${expectedFwd.toArray().map((n) => n.toFixed(4)).join(', ')}])`,
      );
    }

    // Scalar yaw + pitch override aim cases
    for (const { yaw, pitch, roll } of scalarAimCases) {
      view.clear();
      const id = view.spawn(kind, [0, 0, 0], yaw, {
        pitch,
        roll,
        scale: 1.0,
        initialProgress: 0.48,
      });
      assert.ok(id > 0, `${kind} scalarAim(yaw=${yaw}, pitch=${pitch}, roll=${roll}): spawn must succeed`);
      view.update(0, 1.25);

      const { root, slotIndex } = findSingleActiveSlot(view, kind);
      const { tearPivot } = getSlotHierarchy(root, kind, slotIndex);
      assert.equal(tearPivot.rotation.order, 'YXZ');
      assert.ok(Math.abs(tearPivot.rotation.y - yaw) < 1e-5, `${kind}: yaw mismatch`);
      assert.ok(Math.abs(tearPivot.rotation.x - pitch) < 1e-5, `${kind}: pitch mismatch`);
      assert.ok(Math.abs(tearPivot.rotation.z - roll) < 1e-5, `${kind}: roll mismatch`);

      root.updateMatrixWorld(true);
      _p0.set(0, 0, 0).applyMatrix4(tearPivot.matrixWorld);
      _p1.set(0, 0, 1).applyMatrix4(tearPivot.matrixWorld);
      const worldPosZ = _p1.clone().sub(_p0).normalize();
      // Under YXZ Euler (x=pitch, y=yaw, z=roll), local +Z maps to (sin(yaw)*cos(pitch), -sin(pitch), cos(yaw)*cos(pitch))
      const expectedFwd = new THREE.Vector3(
        Math.sin(yaw) * Math.cos(pitch),
        -Math.sin(pitch),
        Math.cos(yaw) * Math.cos(pitch),
      ).normalize();

      const dotAim = Math.max(-1, Math.min(1, worldPosZ.dot(expectedFwd)));
      const driftDeg = (Math.acos(dotAim) * 180) / Math.PI;
      assert.ok(
        driftDeg < MAX_AIM_DRIFT_DEG,
        `${kind} scalarAim(yaw=${yaw.toFixed(2)}, pitch=${pitch.toFixed(2)}, roll=${roll.toFixed(2)}): `
        + `local +Z aim drift ${driftDeg.toFixed(4)} deg exceeds ${MAX_AIM_DRIFT_DEG} deg`,
      );
    }
  }

  // 2B. 25-Sample Ground Clearance Sweep across u in [0.01, 0.99] covering all 4 stages
  //     AND Extreme Roll (0, 0.78, 1.57) x Scale (0.5, 1.0, 1.8) Clearance Audit
  for (const kind of RIFT_TEAR_KINDS) {
    const seenStages = new Set<RiftTearStage>();

    for (const u of GROUND_SWEEP_US) {
      view.clear();
      const id = view.spawn(kind, [0, 0, 0], 0, { initialProgress: u });
      assert.ok(id > 0, `${kind} @ u=${u}: spawn must succeed`);
      view.update(0, 0.60 + u * 3.8);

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
      ['cut', 'open', 'seal', 'snap'],
      `${kind}: 25-sample sweep must visit all 4 lifecycle stages`,
    );

    // Extreme roll (0, 0.78, 1.57) x scale (0.5, 1.0, 1.8) across all 4 stages
    const extremeRolls: readonly number[] = [0.0, 0.78, 1.57];
    const extremeScales: readonly number[] = [0.5, 1.0, 1.8];
    const stageUs: readonly number[] = [0.07, 0.23, 0.52, 0.90];
    for (const roll of extremeRolls) {
      for (const scale of extremeScales) {
        for (const u of stageUs) {
          view.clear();
          const id = view.spawn(kind, [0, 0, 0], 0.35, {
            roll,
            scale,
            initialProgress: u,
          });
          assert.ok(id > 0);
          view.update(0, 1.20);
          const { root } = findSingleActiveSlot(view, kind);
          let box = computeVisibleWorldBox3(root);
          if (box.isEmpty()) box = computeVisibleWorldBox3(root, true);
          assert.equal(box.isEmpty(), false, `${kind} (roll=${roll}, scale=${scale}, u=${u}): empty Box3`);
          assert.ok(
            box.min.y >= MIN_GROUND_CLEARANCE_Y,
            `${kind} (roll=${roll}, scale=${scale}, u=${u}): ground clearance violation (minY=${box.min.y.toFixed(4)}m < ${MIN_GROUND_CLEARANCE_Y}m)`,
          );
        }
      }
    }
  }

  // 2C. Distinct 4-Stage Choreography Deltas (cut -> snap -> open -> seal)
  const sizeTmp = new THREE.Vector3();

  for (const kind of RIFT_TEAR_KINDS) {
    const spec = getSpec(kind);

    const sampleAt = (u: number, simT = 1.25) => {
      view.clear();
      const id = view.spawn(kind, [0, 0, 0], 0.20, {
        duration: spec.defaultDuration,
        scale: 1.0,
        initialProgress: u,
      });
      assert.ok(id > 0, `${kind} @ u=${u}: spawn must succeed`);
      view.update(0, simT);

      const inst = view.getActiveInstances()[0];
      assert.ok(inst, `${kind} @ u=${u}: missing active instance`);
      const { root, slotIndex } = findSingleActiveSlot(view, kind);
      const { tearPivot, interiorLayer, shardLayer, flashLayer } = getSlotHierarchy(root, kind, slotIndex);
      const { voidMat, auraMat } = getSlotShaderMaterials(root, kind);

      const shardBox = computeVisibleWorldBox3(shardLayer, true);
      shardBox.getSize(sizeTmp);
      const shardDiag = shardBox.isEmpty() ? 0 : sizeTmp.length();

      return {
        stage: inst.stage,
        interiorScaleY: interiorLayer.scale.y,
        interiorScaleX: interiorLayer.scale.x,
        flashVisible: flashLayer.visible,
        flashVisibleMeshCount: collectVisibleMeshes(flashLayer).length,
        shardDiag,
        shardTransforms: recordLocalTransforms(shardLayer),
        shardRotations: recordLocalRotations(shardLayer),
        pivotTransforms: recordLocalTransforms(tearPivot),
        voidTime: voidMat.uniforms.uTime.value as number,
        voidOpacity: voidMat.uniforms.uOpacity.value as number,
        auraTime: auraMat.uniforms.uTime.value as number,
        auraOpacity: auraMat.uniforms.uOpacity.value as number,
      };
    };

    const sCut = sampleAt(0.07, 1.0);
    const sSnap = sampleAt(0.23, 1.0);
    const sOpenT1 = sampleAt(0.52, 1.0);
    const sOpenT2 = sampleAt(0.52, 1.6);
    const sSeal = sampleAt(0.94, 1.6);

    // Stage 1: cut (u = 0.07) — razor flash visible & active while tear opening interiorLayer.scale.y is narrow (< 0.25)
    assert.equal(sCut.stage, 'cut', `${kind} @ u=0.07 must be 'cut'`);
    assert.equal(sCut.flashVisible, true, `${kind} @ cut (0.07): flashLayer must be visible`);
    assert.ok(
      sCut.flashVisibleMeshCount >= 1,
      `${kind} @ cut (0.07): expected >= 1 visible razor flash mesh (got ${sCut.flashVisibleMeshCount})`,
    );
    assert.ok(
      sCut.interiorScaleY < 0.25,
      `${kind} @ cut (0.07): interiorLayer.scale.y must stay narrow (< 0.25, got ${sCut.interiorScaleY.toFixed(4)})`,
    );

    // Stage 2: snap (u = 0.23) — reality snaps wide open with > 1.05 elastic overshoot on interiorLayer.scale.y & outward shard burst
    assert.equal(sSnap.stage, 'snap', `${kind} @ u=0.23 must be 'snap'`);
    assert.ok(
      sSnap.interiorScaleY > 1.05,
      `${kind} @ snap (0.23): interiorLayer.scale.y must exhibit > 1.05 elastic overshoot (got ${sSnap.interiorScaleY.toFixed(4)})`,
    );
    const cutToSnapShardDelta = arrayL1Delta(sCut.shardTransforms, sSnap.shardTransforms);
    assert.ok(
      sSnap.shardDiag > sCut.shardDiag * 1.04 || cutToSnapShardDelta > 0.15,
      `${kind} @ snap (0.23): shards must burst outward relative to cut (cutDiag=${sCut.shardDiag.toFixed(3)}m, snapDiag=${sSnap.shardDiag.toFixed(3)}m, L1=${cutToSnapShardDelta.toFixed(4)})`,
    );
    assert.ok(
      cutToSnapShardDelta > 0.05,
      `${kind} @ snap (0.23): shardLayer transforms must move outward from cut -> snap (L1=${cutToSnapShardDelta.toFixed(4)})`,
    );

    // Stage 3: open (u = 0.52) — wide pulsing dimensional tear (>= 0.85) with animated voidMat uTime & shard/ring rotation deltas between t=1.0 and t=1.6
    assert.equal(sOpenT1.stage, 'open', `${kind} @ u=0.52 must be 'open'`);
    assert.ok(
      sOpenT1.interiorScaleY >= 0.85 && sOpenT2.interiorScaleY >= 0.85,
      `${kind} @ open (0.52): interiorLayer.scale.y must stay wide >= 0.85 (t=1.0: ${sOpenT1.interiorScaleY.toFixed(4)}, t=1.6: ${sOpenT2.interiorScaleY.toFixed(4)})`,
    );
    assert.ok(
      sOpenT2.voidTime > sOpenT1.voidTime + 0.55,
      `${kind} @ open (0.52): voidMat.uniforms.uTime must advance from t=1.0 (${sOpenT1.voidTime.toFixed(3)}) to t=1.6 (${sOpenT2.voidTime.toFixed(3)})`,
    );
    assert.ok(
      sOpenT2.auraTime > sOpenT1.auraTime + 0.55,
      `${kind} @ open (0.52): auraMat.uniforms.uTime must advance from t=1.0 (${sOpenT1.auraTime.toFixed(3)}) to t=1.6 (${sOpenT2.auraTime.toFixed(3)})`,
    );
    const openShardRotDelta = arrayL1Delta(sOpenT1.shardRotations, sOpenT2.shardRotations);
    const openShardXformDelta = arrayL1Delta(sOpenT1.shardTransforms, sOpenT2.shardTransforms);
    assert.ok(
      openShardRotDelta > 0.05 || openShardXformDelta > 0.08,
      `${kind} @ open (0.52): shard/ring rotations & pulsing motion must animate between t=1.0 and t=1.6 (rotL1=${openShardRotDelta.toFixed(4)}, xformL1=${openShardXformDelta.toFixed(4)})`,
    );

    // Stage 4: seal (u = 0.94) — elastic seal-shut (interiorLayer.scale.y < 0.40) & opacity fade (voidMat.uniforms.uOpacity < 0.55)
    assert.equal(sSeal.stage, 'seal', `${kind} @ u=0.94 must be 'seal'`);
    assert.ok(
      sSeal.interiorScaleY < 0.40,
      `${kind} @ seal (0.94): interiorLayer.scale.y must seal shut (< 0.40, got ${sSeal.interiorScaleY.toFixed(4)})`,
    );
    assert.ok(
      sSeal.voidOpacity < 0.55,
      `${kind} @ seal (0.94): voidMat.uniforms.uOpacity must fade cleanly (< 0.55, got ${sSeal.voidOpacity.toFixed(4)})`,
    );
    assert.ok(
      sSeal.auraOpacity < 0.55,
      `${kind} @ seal (0.94): auraMat.uniforms.uOpacity must fade cleanly (< 0.55, got ${sSeal.auraOpacity.toFixed(4)})`,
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

test('RiftTearVfxView: Zero-Allocation 12-Slot Pooling (3 x 4), Full NaN/Infinity Sanitization, Oldest-Slot Recycling, Expiration, clear(), & Idempotent dispose()', () => {
  const scene = new THREE.Scene();
  const view = new RiftTearVfxView(scene);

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
    `expected ${EXPECTED_TOTAL_POOL_SLOTS} pre-allocated pooled rift tear roots (4 kinds x ${EXPECTED_POOL_PER_KIND} slots)`,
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
  const spawnedIdsByKind: Record<RiftTearKind, number[]> = {
    solar_corona_rent: [],
    glacial_mirror_fracture: [],
    tempest_void_slipstream: [],
    nightlord_destined_fissure: [],
  };

  for (let k = 0; k < RIFT_TEAR_KINDS.length; k++) {
    const kind = RIFT_TEAR_KINDS[k];
    for (let p = 0; p < RIFT_TEAR_POOL_PER_KIND; p++) {
      const origin = p === 0
        ? new THREE.Vector3(k * 8 - 12, 0, p * 7)
        : p === 1
          ? ([k * 8 - 12, 0, p * 7] as const)
          : { x: k * 8 - 12, y: 0, z: p * 7 };
      const aim = p === 0
        ? new THREE.Vector3(0.4, 0.1 * k, 1.0)
        : p === 1
          ? ([0.2 * p, -0.1, 1.0] as const)
          : 0.35 * k + 0.25 * p;
      const id = view.spawn(kind, origin, aim, {
        roll: 0.28 * (p - 1),
        ...(p === 2 ? { uNorm: 0.52 } : { initialProgress: 0.44 }),
      });
      assert.ok(id > 0, `12-slot saturation spawn(${kind}, ${p}) must return positive id`);
      spawnedIdsByKind[kind].push(id);
    }
  }
  assert.equal(view.getActiveCount(), EXPECTED_TOTAL_POOL_SLOTS, 'all 12 pooled slots must be active simultaneously');
  assert.equal(view.getActiveInstances().length, EXPECTED_TOTAL_POOL_SLOTS, 'getActiveInstances() must report all 12 active slots');

  // 3B. Spawning a 4th slot of the same kind recycles the oldest slot cleanly without growing view.group.children
  const oldestSolarId = spawnedIdsByKind.solar_corona_rent[0];
  const recycledSolarId = view.spawn('solar_corona_rent', new THREE.Vector3(16, 0, -10), 1.23, {
    pitch: -0.25,
    roll: 0.64,
    initialProgress: 0.48,
    colorHex: 0xffffff,
  });
  assert.ok(recycledSolarId > 0 && recycledSolarId !== oldestSolarId, '4th solar spawn must succeed with fresh id');
  assert.equal(view.getActiveCount(), EXPECTED_TOTAL_POOL_SLOTS, 'total active count must remain strictly capped at 12');
  assert.equal(view.group.children.length, EXPECTED_TOTAL_POOL_SLOTS, 'view.group.children.length must remain 12');

  const solarInstances = view.getActiveInstances().filter((inst) => inst.kind === 'solar_corona_rent');
  assert.equal(solarInstances.length, RIFT_TEAR_POOL_PER_KIND, 'solar_corona_rent active count must stay capped at 3');
  assert.equal(
    solarInstances.some((inst) => inst.id === oldestSolarId),
    false,
    'oldest solar_corona_rent instance must have been recycled',
  );
  assert.equal(
    solarInstances.some((inst) => inst.id === recycledSolarId),
    true,
    'newly spawned solar_corona_rent instance must be active',
  );

  const recycledSolarRoot = getSlotRoot(view, 'solar_corona_rent', 0);
  const { tearPivot: recycledSolarPivot } = getSlotHierarchy(recycledSolarRoot, 'solar_corona_rent', 0);
  assert.ok(
    recycledSolarRoot.position.distanceTo(new THREE.Vector3(16, 0, -10)) < 1e-4,
    'recycled oldest solar slot (slot 0) must move to new target origin (16, 0, -10)',
  );
  assert.ok(
    Math.abs(recycledSolarPivot.rotation.y - 1.23) < 1e-4,
    'recycled oldest solar slot must adopt new yaw (1.23)',
  );

  // Also recycle oldest slot on nightlord_destined_fissure
  const oldestNightId = spawnedIdsByKind.nightlord_destined_fissure[0];
  const recycledNightId = view.spawn('nightlord_destined_fissure', [-14, 0, 12], -0.92, {
    roll: 1.18,
    initialProgress: 0.52,
  });
  assert.ok(recycledNightId > 0);
  assert.equal(view.getActiveCount(), EXPECTED_TOTAL_POOL_SLOTS);
  const nightInstances = view.getActiveInstances().filter((inst) => inst.kind === 'nightlord_destined_fissure');
  assert.equal(nightInstances.length, RIFT_TEAR_POOL_PER_KIND, 'nightlord_destined_fissure active count must stay capped at 3');
  assert.equal(nightInstances.some((inst) => inst.id === oldestNightId), false, 'oldest nightlord slot must be recycled');
  assert.equal(nightInstances.some((inst) => inst.id === recycledNightId), true, 'new nightlord slot must be active');

  for (let step = 0; step < 4; step++) {
    view.update(0.05);
    assertAllTransformsFinite(view.group, `12-slot saturated update ${step}`);
    assertMaterialsAndHdrAudit(view.group, `12-slot saturated update ${step}`);
  }
  assertZeroAllocations('after 12-slot saturation + oldest-slot recycling + updates');

  // 3C. Full NaN / Infinity Sanitization Stress Test (0 non-finite matrixWorld elements across EVERY node!)
  view.clear();
  assert.doesNotThrow(() => {
    for (const kind of RIFT_TEAR_KINDS) {
      const idObj = view.spawn(
        kind,
        { x: Number.NaN, y: Number.POSITIVE_INFINITY, z: Number.NEGATIVE_INFINITY },
        { x: Number.NaN, y: Number.NEGATIVE_INFINITY, z: Number.NaN },
        {
          scale: Number.NaN,
          duration: Number.POSITIVE_INFINITY,
          roll: Number.NaN,
          pitch: Number.NEGATIVE_INFINITY,
          colorHex: Number.NaN,
          uNorm: Number.NaN,
          initialProgress: Number.POSITIVE_INFINITY,
        },
      );
      const idTuple = view.spawn(kind, [Number.NaN, -5, Number.POSITIVE_INFINITY], Number.NaN);
      const idZeroVec = view.spawn(kind, [0, 0, 0], [0, 0, 0]);
      assert.ok(
        idObj > 0 && idTuple > 0 && idZeroVec > 0,
        `${kind}: NaN/Infinity/zero-forward sanitized spawns must still activate safely`,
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

  for (const kind of RIFT_TEAR_KINDS) {
    for (let p = 0; p < RIFT_TEAR_POOL_PER_KIND; p++) {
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
  for (const kind of RIFT_TEAR_KINDS) {
    const id = view.spawn(kind, [0, 0, 0], 0, {
      duration: 0.60,
      initialProgress: 0.50,
    });
    assert.ok(id > 0);
  }
  assert.equal(view.getActiveCount(), RIFT_TEAR_KINDS.length);

  // Advance 0.35s (> remaining 0.30s) in clean 0.05s increments
  advanceTime(view, 0.35, 0.05);
  assert.equal(view.getActiveCount(), 0, 'all slots must expire naturally once age >= duration');
  assert.equal(view.getActiveInstances().length, 0, 'getActiveInstances() must be empty after natural expiration');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `expired slot "${child.name}" must hide cleanly`);
  }
  assertZeroAllocations('after natural expiration');

  // 3E. clear() hides all slots & resets active count to 0
  for (const kind of RIFT_TEAR_KINDS) {
    view.spawn(kind, [0, 0, 0], 0, { initialProgress: 0.48 });
  }
  assert.equal(view.getActiveCount(), RIFT_TEAR_KINDS.length);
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
    view.spawn('solar_corona_rent', new THREE.Vector3(0, 0, 0)),
    -1,
    'spawn() after dispose() must return -1',
  );
  assert.equal(
    view.spawn('nightlord_destined_fissure', [0, 0, 0], 0.5, { colorHex: 0xffffff, initialProgress: 0.48 }),
    -1,
    'spawn() with opts after dispose() must return -1',
  );
  assert.doesNotThrow(() => view.update(0.05), 'update() after dispose() must not throw');
  assert.doesNotThrow(() => view.clear(), 'clear() after dispose() must not throw');
  assert.equal(view.getActiveCount(), 0, 'getActiveCount() remains 0 after post-dispose calls');
  assert.equal(scene.children.length, 0, 'scene.children remains empty after post-dispose calls');
});
