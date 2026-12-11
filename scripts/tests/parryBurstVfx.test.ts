// Milestone B34: Unit tests for Pooled, Zero-Allocation Sculpted 3D Perfect-Parry
// Counter-Clash Shockwave Bursts (`src/render/parryBurstVfx.ts`).
// 1. Static & Runtime AAA Craft Audit (zero BoxGeometry/BoxBufferGeometry, zero AdditiveBlending,
//    zero crossing-sine polka-dot/fishnet shader products in PARRY_AURA_FRAG, fbm3 +
//    min(..., vec3(...)) shader clamp, explicit Math.pow(..., 2.2) sRGB-to-linear decoding,
//    NormalBlending, rotation.order = 'YXZ', PARRY_BURST_MAX_HDR === 1.80, 0 unnamed meshes/groups
//    across ALL 12 pool slots, HDR <= 1.80, world-space upward-facing vertex luminance <= 0.651
//    across default + 0xffffff override on flash/burst/hold/fade, >= 20 sculpted meshes per slot
//    across all 4 archetypes, and standalone createParryBurstModel(kind) mount + idempotent dispose)
// 2. Exact 'YXZ' Clash-Plane Aim (0.00 deg drift across 5 3D forward vectors + varied roll cant &
//    scalar yaw/pitch overrides), Strict Ground Clearance (minY >= 0.01 across 25 samples
//    u in [0.01, 0.99] covering all 4 stages AND extreme roll 0/0.78/1.57 x scale 0.5/1.0/1.8),
//    & 4-Stage Choreography (flash active + compressed crest < 0.72, burst explosive overshoot +
//    outward petal/lance/spark displacement, hold resonant counter-window with rotation & uTime
//    deltas between t=1.0 and t=1.6, fade crisp elastic dissipation crest < 0.65 & uOpacity < 0.45)
// 3. Zero-Allocation 12-Slot Pooling (`3 x 4`), Full NaN/Infinity Sanitization Stress Test (0
//    non-finite matrixWorld elements across every mesh & group + minY >= 0.01), Oldest-Slot
//    Recycling, Natural Expiration, `clear()`, & Idempotent `dispose()`
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  PARRY_BURST_KINDS,
  PARRY_BURST_MAX_HDR,
  PARRY_BURST_POOL_PER_KIND,
  PARRY_BURST_POOL_SIZE,
  PARRY_BURST_SPECS,
  ParryBurstVfxView,
  createParryBurstModel,
  srgbHexToLinear,
  type ParryBurstKind,
  type ParryBurstSpec,
  type ParryBurstStage,
} from '../../src/render/parryBurstVfx';

const EXPECTED_KINDS: readonly ParryBurstKind[] = [
  'solar_aegis_clash',
  'glacial_mirror_riposte',
  'tempest_gale_deflect',
  'nightlord_eclipse_parry',
];

const EXPECTED_POOL_PER_KIND = 3;
const EXPECTED_TOTAL_POOL_SLOTS = EXPECTED_KINDS.length * EXPECTED_POOL_PER_KIND; // 12
const SPEC_HDR_LIMIT = 1.78 + 1e-6;
const RUNTIME_HDR_LIMIT = PARRY_BURST_MAX_HDR + 1e-3; // 1.801
const VERTEX_COLOR_LIMIT = 0.9001;
const UPWARD_LUM_LIMIT = 0.651;
const MIN_GROUND_CLEARANCE_Y = 0.01;
const MIN_MESHES_PER_SLOT = 20;
const MAX_AIM_DRIFT_DEG = 0.01;

// 25 evenly-spaced samples spanning flash, burst, hold, and fade across [0.01, 0.99]
const GROUND_SWEEP_US: readonly number[] = Array.from(
  { length: 25 },
  (_, i) => +(0.01 + (i / 24) * 0.98).toFixed(4),
);

const SPEC_BY_KIND = new Map<ParryBurstKind, ParryBurstSpec>(
  PARRY_BURST_SPECS.map((s) => [s.key, s]),
);

function getSpec(kind: ParryBurstKind): ParryBurstSpec {
  const spec = SPEC_BY_KIND.get(kind);
  assert.ok(spec, `PARRY_BURST_SPECS missing spec for "${kind}"`);
  return spec;
}

function expectedStageForU(u: number): ParryBurstStage {
  if (u < 0.10) return 'flash';
  if (u < 0.32) return 'burst';
  if (u < 0.68) return 'hold';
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

function getSlotRoot(view: ParryBurstVfxView, kind: ParryBurstKind, slotIndex = 0): THREE.Group {
  const root = view.group.getObjectByName(`parry_burst_${kind}_${slotIndex}`);
  assert.ok(root instanceof THREE.Group, `missing pooled slot root "parry_burst_${kind}_${slotIndex}"`);
  return root;
}

function findSingleActiveSlot(
  view: ParryBurstVfxView,
  kind: ParryBurstKind,
): { root: THREE.Group; slotIndex: number } {
  const prefix = `parry_burst_${kind}_`;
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
  kind: ParryBurstKind,
  slotIndex: number,
): {
  burstPivot: THREE.Group;
  crestLayer: THREE.Group;
  shockLayer: THREE.Group;
  sparkLayer: THREE.Group;
  flashLayer: THREE.Group;
} {
  const burstPivot = slotRoot.getObjectByName(`parry_burst_pivot_${kind}_${slotIndex}`);
  const crestLayer = slotRoot.getObjectByName(`parry_burst_crest_${kind}_${slotIndex}`);
  const shockLayer = slotRoot.getObjectByName(`parry_burst_shock_${kind}_${slotIndex}`);
  const sparkLayer = slotRoot.getObjectByName(`parry_burst_sparks_${kind}_${slotIndex}`);
  const flashLayer = slotRoot.getObjectByName(`parry_burst_flash_${kind}_${slotIndex}`);
  assert.ok(burstPivot instanceof THREE.Group, `missing burstPivot for ${slotRoot.name}`);
  assert.ok(crestLayer instanceof THREE.Group, `missing crestLayer for ${slotRoot.name}`);
  assert.ok(shockLayer instanceof THREE.Group, `missing shockLayer for ${slotRoot.name}`);
  assert.ok(sparkLayer instanceof THREE.Group, `missing sparkLayer for ${slotRoot.name}`);
  assert.ok(flashLayer instanceof THREE.Group, `missing flashLayer for ${slotRoot.name}`);
  return { burstPivot, crestLayer, shockLayer, sparkLayer, flashLayer };
}

function getSlotAuraMaterial(slotRoot: THREE.Group, kind: ParryBurstKind): THREE.ShaderMaterial {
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

function advanceTime(view: ParryBurstVfxView, totalDt: number, stepDt = 0.05): void {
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
  assert.ok(match && match[1].length > 50, `parryBurstVfx.ts must define ${constName} GLSL shader`);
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

test('ParryBurstVfxView: Static & Runtime AAA Craft Audit (Zero BoxGeometry/AdditiveBlending/Polka-Dots, HDR <= 1.80, 0 Unnamed Nodes across ALL 12 Pool Slots, World-Space Upward Lum <= 0.651, >= 20 Meshes/Slot, Standalone createParryBurstModel)', () => {
  // 1A. Comment-stripped static source audit on src/render/parryBurstVfx.ts
  const srcPath = path.resolve(process.cwd(), 'src/render/parryBurstVfx.ts');
  const srcText = fs.readFileSync(srcPath, 'utf8');
  const codeOnly = srcText
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

  assert.equal(/\bBoxGeometry\b/.test(codeOnly), false, 'parryBurstVfx.ts must contain ZERO BoxGeometry occurrences');
  assert.equal(/\bBoxBufferGeometry\b/.test(codeOnly), false, 'parryBurstVfx.ts must contain ZERO BoxBufferGeometry occurrences');
  assert.equal(/\bAdditiveBlending\b/.test(codeOnly), false, 'parryBurstVfx.ts must contain ZERO AdditiveBlending occurrences');
  assert.match(
    codeOnly,
    /\bNormalBlending\b/,
    'parryBurstVfx.ts must explicitly enforce THREE.NormalBlending',
  );
  assert.match(
    codeOnly,
    /Math\.pow\(.+?,\s*2\.2\)/,
    'parryBurstVfx.ts must perform explicit Math.pow(..., 2.2) sRGB-to-linear decoding',
  );
  assert.match(
    codeOnly,
    /rotation\.order\s*=\s*['"]YXZ['"]/,
    'parryBurstVfx.ts must explicitly set rotation.order = "YXZ"',
  );

  // Extract PARRY_AURA_FRAG and verify organic FBM + min(..., vec3(...)) clamp + zero polka-dots/fishnets
  auditFragmentShaderCleanliness(srcText, 'PARRY_AURA_FRAG');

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
  assert.equal(PARRY_BURST_MAX_HDR, 1.80, 'PARRY_BURST_MAX_HDR must equal 1.80');
  assert.equal(PARRY_BURST_POOL_PER_KIND, EXPECTED_POOL_PER_KIND, 'PARRY_BURST_POOL_PER_KIND must equal 3');
  assert.equal(PARRY_BURST_POOL_SIZE, EXPECTED_TOTAL_POOL_SLOTS, 'PARRY_BURST_POOL_SIZE must equal 12 (3 x 4)');
  assert.deepEqual(
    [...PARRY_BURST_KINDS],
    [...EXPECTED_KINDS],
    'PARRY_BURST_KINDS must contain the exact 4 sculpted perfect-parry counter-clash archetypes',
  );
  assert.equal(PARRY_BURST_SPECS.length, 4, 'PARRY_BURST_SPECS must contain all 4 specs');
  assert.deepEqual(
    PARRY_BURST_SPECS.map((s) => s.key),
    [...EXPECTED_KINDS],
    'PARRY_BURST_SPECS keys must match PARRY_BURST_KINDS',
  );

  for (const spec of PARRY_BURST_SPECS) {
    assert.ok(spec.label.length > 0, `${spec.key}: spec.label must be non-empty`);
    assert.ok(spec.subtitle.length > 0, `${spec.key}: spec.subtitle must be non-empty`);
    assert.ok(spec.defaultDuration >= 1.4, `${spec.key}: defaultDuration must be >= 1.4s`);
    assert.ok(spec.hoverHeight >= 1.4, `${spec.key}: hoverHeight must keep mid-air clearance >= 1.4m`);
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

  // 1D. Audit standalone createParryBurstModel(kind) for all 4 archetypes (mount + idempotent dispose)
  const mountScene = new THREE.Scene();
  for (const kind of PARRY_BURST_KINDS) {
    const model = createParryBurstModel(kind);
    mountScene.add(model.root);
    assert.equal(model.kind, kind, `${kind}: standalone model.kind mismatch`);
    assert.equal(model.spec.key, kind, `${kind}: standalone model.spec.key mismatch`);
    assert.equal(model.root.visible, true, `${kind}: standalone model.root must be visible`);
    assert.equal(model.burstPivot.rotation.order, 'YXZ', `${kind}: standalone burstPivot.rotation.order must be 'YXZ'`);
    assert.equal(model.auraMat.blending, THREE.NormalBlending, `${kind}: standalone auraMat must use NormalBlending`);
    assertZeroUnnamedNodes(model.root, `standalone createParryBurstModel(${kind})`);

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
  const view = new ParryBurstVfxView(scene);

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

  // Verify >= 20 sculpted meshes, YXZ pivots, layer structure, and auraMat on EVERY slot of EVERY archetype
  for (const kind of PARRY_BURST_KINDS) {
    for (let p = 0; p < PARRY_BURST_POOL_PER_KIND; p++) {
      const slotRoot = getSlotRoot(view, kind, p);
      const { burstPivot, crestLayer, shockLayer, sparkLayer, flashLayer } = getSlotHierarchy(slotRoot, kind, p);
      assert.equal(burstPivot.rotation.order, 'YXZ', `${kind}[${p}]: burstPivot.rotation.order must be 'YXZ'`);
      const slotMeshes = collectMeshes(slotRoot);
      assert.ok(
        slotMeshes.length >= MIN_MESHES_PER_SLOT,
        `${kind}[${p}]: expected >= ${MIN_MESHES_PER_SLOT} sculpted meshes per slot (got ${slotMeshes.length})`,
      );
      assert.ok(collectMeshes(crestLayer).length >= 1, `${kind}[${p}]: crestLayer must contain sculpted parry crest/hub geometry`);
      assert.ok(collectMeshes(shockLayer).length >= 1, `${kind}[${p}]: shockLayer must contain sculpted shock-ring/lance/petal geometry`);
      assert.ok(collectMeshes(sparkLayer).length >= 1, `${kind}[${p}]: sparkLayer must contain sculpted sparks/shards/talons/arcs`);
      assert.ok(collectMeshes(flashLayer).length >= 1, `${kind}[${p}]: flashLayer must contain sculpted razor impact flash geometry`);
      const auraMat = getSlotAuraMaterial(slotRoot, kind);
      assert.equal(auraMat.blending, THREE.NormalBlending, `${kind}[${p}]: auraMat must use NormalBlending`);
    }
  }

  // Exercise ALL 12 slots simultaneously across flash (0.06), burst (0.21), hold (0.48), fade (0.92)
  // under both default palette and 0xffffff tint override
  const auditYaws: readonly number[] = [0.0, 0.85, -1.42, 2.35];
  const auditRolls: readonly number[] = [0.0, 0.42, -0.78, 1.32];
  const auditConfigs: Array<{ label: string; initialProgress: number; colorHex?: number }> = [
    { label: 'flash (0.06, default)', initialProgress: 0.06 },
    { label: 'burst (0.21, default)', initialProgress: 0.21 },
    { label: 'hold (0.48, default)', initialProgress: 0.48 },
    { label: 'fade (0.92, default)', initialProgress: 0.92 },
    { label: 'flash (0.06, 0xffffff override)', initialProgress: 0.06, colorHex: 0xffffff },
    { label: 'burst (0.21, 0xffffff override)', initialProgress: 0.21, colorHex: 0xffffff },
    { label: 'hold (0.48, 0xffffff override)', initialProgress: 0.48, colorHex: 0xffffff },
    { label: 'fade (0.92, 0xffffff override)', initialProgress: 0.92, colorHex: 0xffffff },
  ];

  for (const cfg of auditConfigs) {
    view.clear();
    for (let k = 0; k < PARRY_BURST_KINDS.length; k++) {
      const kind = PARRY_BURST_KINDS[k];
      for (let p = 0; p < PARRY_BURST_POOL_PER_KIND; p++) {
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
// Suite 2 — Exact 'YXZ' Clash-Plane Aim (0.00 deg Drift across Yaw/Pitch/Roll),
//           Strict Ground Clearance (minY >= 0.01 across u in [0, 1] + Extreme
//           Roll/Scale), & 4-Stage Choreography
// ============================================================================

test('ParryBurstVfxView: Exact YXZ Clash-Plane Aim (0.00 deg Drift across Yaw/Pitch/Roll), Strict Ground Clearance (minY >= 0.01 across u in [0, 1] + Extreme Roll/Scale), & 4-Stage Choreography', () => {
  const scene = new THREE.Scene();
  const view = new ParryBurstVfxView(scene);

  // 2A. Exact 'YXZ' Clash-Plane Normal Aim across 5 distinct 3D forward vectors + varied roll cant (< 0.01 deg drift)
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

  for (const kind of PARRY_BURST_KINDS) {
    // 3D vector forward aim cases
    for (const { fwd, roll } of vecAimCases) {
      view.clear();
      const id = view.spawn(kind, [0, 0, 0], fwd, {
        roll,
        scale: 1.0,
        initialProgress: 0.24,
      });
      assert.ok(id > 0, `${kind} vecAim([${fwd.join(',')}], roll=${roll}): spawn must succeed`);
      view.update(0, 1.25);

      const { root, slotIndex } = findSingleActiveSlot(view, kind);
      const { burstPivot } = getSlotHierarchy(root, kind, slotIndex);
      assert.equal(burstPivot.rotation.order, 'YXZ', `${kind}: burstPivot.rotation.order must be 'YXZ'`);
      assert.ok(
        Math.abs(burstPivot.rotation.z - roll) < 1e-5,
        `${kind}: burstPivot.rotation.z (${burstPivot.rotation.z}) must match requested roll (${roll})`,
      );

      root.updateMatrixWorld(true);
      _p0.set(0, 0, 0).applyMatrix4(burstPivot.matrixWorld);
      _p1.set(0, 0, 1).applyMatrix4(burstPivot.matrixWorld);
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
        initialProgress: 0.24,
      });
      assert.ok(id > 0, `${kind} scalarAim(yaw=${yaw}, pitch=${pitch}, roll=${roll}): spawn must succeed`);
      view.update(0, 1.25);

      const { root, slotIndex } = findSingleActiveSlot(view, kind);
      const { burstPivot } = getSlotHierarchy(root, kind, slotIndex);
      assert.equal(burstPivot.rotation.order, 'YXZ');
      assert.ok(Math.abs(burstPivot.rotation.y - yaw) < 1e-5, `${kind}: yaw mismatch`);
      assert.ok(Math.abs(burstPivot.rotation.x - pitch) < 1e-5, `${kind}: pitch mismatch`);
      assert.ok(Math.abs(burstPivot.rotation.z - roll) < 1e-5, `${kind}: roll mismatch`);

      root.updateMatrixWorld(true);
      _p0.set(0, 0, 0).applyMatrix4(burstPivot.matrixWorld);
      _p1.set(0, 0, 1).applyMatrix4(burstPivot.matrixWorld);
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
  for (const kind of PARRY_BURST_KINDS) {
    const seenStages = new Set<ParryBurstStage>();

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
      ['burst', 'fade', 'flash', 'hold'],
      `${kind}: 25-sample sweep must visit all 4 lifecycle stages`,
    );

    // Extreme roll (0, 0.78, 1.57) x scale (0.5, 1.0, 1.8) across all 4 stages
    const extremeRolls: readonly number[] = [0.0, 0.78, 1.57];
    const extremeScales: readonly number[] = [0.5, 1.0, 1.8];
    const stageUs: readonly number[] = [0.06, 0.21, 0.48, 0.92];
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

  // 2C. Distinct 4-Stage Choreography Deltas (flash -> burst -> hold -> fade)
  const sizeTmp = new THREE.Vector3();

  for (const kind of PARRY_BURST_KINDS) {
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
      const { burstPivot, crestLayer, shockLayer, sparkLayer, flashLayer } = getSlotHierarchy(root, kind, slotIndex);
      const auraMat = getSlotAuraMaterial(root, kind);

      const shockBox = computeVisibleWorldBox3(shockLayer, true);
      shockBox.getSize(sizeTmp);
      const shockDiag = shockBox.isEmpty() ? 0 : sizeTmp.length();

      const sparkBox = computeVisibleWorldBox3(sparkLayer, true);
      sparkBox.getSize(sizeTmp);
      const sparkDiag = sparkBox.isEmpty() ? 0 : sizeTmp.length();

      return {
        stage: inst.stage,
        crestScaleX: crestLayer.scale.x,
        crestScaleY: crestLayer.scale.y,
        shockScaleX: shockLayer.scale.x,
        shockScaleY: shockLayer.scale.y,
        flashVisible: flashLayer.visible,
        flashVisibleMeshCount: collectVisibleMeshes(flashLayer).length,
        shockDiag,
        sparkDiag,
        shockTransforms: recordLocalTransforms(shockLayer),
        sparkTransforms: recordLocalTransforms(sparkLayer),
        crestRotations: recordLocalRotations(crestLayer),
        shockRotations: recordLocalRotations(shockLayer),
        sparkRotations: recordLocalRotations(sparkLayer),
        pivotTransforms: recordLocalTransforms(burstPivot),
        auraTime: auraMat.uniforms.uTime.value as number,
        auraOpacity: auraMat.uniforms.uOpacity.value as number,
      };
    };

    const sFlash = sampleAt(0.06, 1.0);
    const sBurst = sampleAt(0.21, 1.0);
    const sHoldT1 = sampleAt(0.48, 1.0);
    const sHoldT2 = sampleAt(0.48, 1.6);
    const sFade = sampleAt(0.92, 1.6);

    // Stage 1: flash (u = 0.06) — razor impact flash layer active & visible while crest is compressed (< 0.72)
    assert.equal(sFlash.stage, 'flash', `${kind} @ u=0.06 must be 'flash'`);
    assert.equal(sFlash.flashVisible, true, `${kind} @ flash (0.06): flashLayer must be visible`);
    assert.ok(
      sFlash.flashVisibleMeshCount >= 1,
      `${kind} @ flash (0.06): expected >= 1 visible razor impact flash mesh (got ${sFlash.flashVisibleMeshCount})`,
    );
    assert.ok(
      sFlash.crestScaleX < 0.72,
      `${kind} @ flash (0.06): crestLayer.scale.x must stay compressed (< 0.72, got ${sFlash.crestScaleX.toFixed(4)})`,
    );

    // Stage 2: burst (u = 0.21) — explosive radial expansion with overshoot (> hold resting radius or > 1.05) & outward petal/lance/spark displacement
    assert.equal(sBurst.stage, 'burst', `${kind} @ u=0.21 must be 'burst'`);
    const hasOvershoot = sBurst.shockScaleX > 1.05 || sBurst.shockDiag > sHoldT1.shockDiag;
    assert.ok(
      hasOvershoot,
      `${kind} @ burst (0.21): must exhibit explosive radial overshoot (shockScaleX=${sBurst.shockScaleX.toFixed(4)}, `
      + `burstShockDiag=${sBurst.shockDiag.toFixed(4)}m vs holdShockDiag=${sHoldT1.shockDiag.toFixed(4)}m)`,
    );
    assert.ok(
      sBurst.shockDiag > sFlash.shockDiag * 1.10 || sBurst.shockScaleX > sFlash.shockScaleX * 1.20,
      `${kind} @ burst (0.21): shockLayer must expand explosively from flash (flashDiag=${sFlash.shockDiag.toFixed(3)}m -> burstDiag=${sBurst.shockDiag.toFixed(3)}m)`,
    );

    const flashToBurstSparkDelta = arrayL1Delta(sFlash.sparkTransforms, sBurst.sparkTransforms);
    const flashToBurstShockDelta = arrayL1Delta(sFlash.shockTransforms, sBurst.shockTransforms);
    assert.ok(
      sBurst.sparkDiag > sFlash.sparkDiag * 1.04 || flashToBurstSparkDelta > 0.12 || flashToBurstShockDelta > 0.15,
      `${kind} @ burst (0.21): petals/lances/sparks must displace outward relative to flash `
      + `(flashSparkDiag=${sFlash.sparkDiag.toFixed(3)}m, burstSparkDiag=${sBurst.sparkDiag.toFixed(3)}m, `
      + `sparkL1=${flashToBurstSparkDelta.toFixed(4)}, shockL1=${flashToBurstShockDelta.toFixed(4)})`,
    );
    assert.ok(
      flashToBurstSparkDelta + flashToBurstShockDelta > 0.08,
      `${kind} @ burst (0.21): radial shock/spark transforms must displace meaningfully from flash -> burst`,
    );

    // Stage 3: hold (u = 0.48) — resonant counter-window hold with animated crest/ring rotation deltas & auraMat.uniforms.uTime progression between t=1.0 and t=1.6
    assert.equal(sHoldT1.stage, 'hold', `${kind} @ u=0.48 must be 'hold'`);
    assert.equal(sHoldT2.stage, 'hold', `${kind} @ u=0.48 (t=1.6) must be 'hold'`);
    assert.ok(
      sHoldT1.crestScaleX >= 0.85 && sHoldT2.crestScaleX >= 0.85,
      `${kind} @ hold (0.48): crestLayer.scale.x must sustain counter-window poise >= 0.85 (t=1.0: ${sHoldT1.crestScaleX.toFixed(4)}, t=1.6: ${sHoldT2.crestScaleX.toFixed(4)})`,
    );
    assert.ok(
      sHoldT2.auraTime > sHoldT1.auraTime + 0.55,
      `${kind} @ hold (0.48): auraMat.uniforms.uTime must advance from t=1.0 (${sHoldT1.auraTime.toFixed(3)}) to t=1.6 (${sHoldT2.auraTime.toFixed(3)})`,
    );
    const holdRotDelta =
      arrayL1Delta(sHoldT1.crestRotations, sHoldT2.crestRotations)
      + arrayL1Delta(sHoldT1.shockRotations, sHoldT2.shockRotations)
      + arrayL1Delta(sHoldT1.sparkRotations, sHoldT2.sparkRotations);
    const holdXformDelta = arrayL1Delta(sHoldT1.pivotTransforms, sHoldT2.pivotTransforms);
    assert.ok(
      holdRotDelta > 0.05 || holdXformDelta > 0.08,
      `${kind} @ hold (0.48): crest/ring rotations & resonant motion must animate between t=1.0 and t=1.6 (rotL1=${holdRotDelta.toFixed(4)}, xformL1=${holdXformDelta.toFixed(4)})`,
    );

    // Stage 4: fade (u = 0.92) — crisp elastic dissipation (crestLayer.scale.x < 0.65 & auraMat.uniforms.uOpacity < 0.45)
    assert.equal(sFade.stage, 'fade', `${kind} @ u=0.92 must be 'fade'`);
    assert.ok(
      sFade.crestScaleX < 0.65,
      `${kind} @ fade (0.92): crestLayer.scale.x must contract cleanly (< 0.65, got ${sFade.crestScaleX.toFixed(4)})`,
    );
    assert.ok(
      sFade.auraOpacity < 0.45,
      `${kind} @ fade (0.92): auraMat.uniforms.uOpacity must fade cleanly (< 0.45, got ${sFade.auraOpacity.toFixed(4)})`,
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

test('ParryBurstVfxView: Zero-Allocation 12-Slot Pooling (3 x 4), Full NaN/Infinity Sanitization, Oldest-Slot Recycling, Expiration, clear(), & Idempotent dispose()', () => {
  const scene = new THREE.Scene();
  const view = new ParryBurstVfxView(scene);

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
    `expected ${EXPECTED_TOTAL_POOL_SLOTS} pre-allocated pooled parry burst roots (4 kinds x ${EXPECTED_POOL_PER_KIND} slots)`,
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
  const spawnedIdsByKind: Record<ParryBurstKind, number[]> = {
    solar_aegis_clash: [],
    glacial_mirror_riposte: [],
    tempest_gale_deflect: [],
    nightlord_eclipse_parry: [],
  };

  for (let k = 0; k < PARRY_BURST_KINDS.length; k++) {
    const kind = PARRY_BURST_KINDS[k];
    for (let p = 0; p < PARRY_BURST_POOL_PER_KIND; p++) {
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
        ...(p === 2 ? { uNorm: 0.48 } : { initialProgress: 0.24 }),
      });
      assert.ok(id > 0, `12-slot saturation spawn(${kind}, ${p}) must return positive id`);
      spawnedIdsByKind[kind].push(id);
    }
  }
  assert.equal(view.getActiveCount(), EXPECTED_TOTAL_POOL_SLOTS, 'all 12 pooled slots must be active simultaneously');
  assert.equal(view.getActiveInstances().length, EXPECTED_TOTAL_POOL_SLOTS, 'getActiveInstances() must report all 12 active slots');

  // 3B. Spawning a 4th slot of the same kind recycles the oldest slot cleanly without growing view.group.children
  const oldestSolarId = spawnedIdsByKind.solar_aegis_clash[0];
  const recycledSolarId = view.spawn('solar_aegis_clash', new THREE.Vector3(16, 0, -10), 1.23, {
    pitch: -0.25,
    roll: 0.64,
    initialProgress: 0.24,
    colorHex: 0xffffff,
  });
  assert.ok(recycledSolarId > 0 && recycledSolarId !== oldestSolarId, '4th solar spawn must succeed with fresh id');
  assert.equal(view.getActiveCount(), EXPECTED_TOTAL_POOL_SLOTS, 'total active count must remain strictly capped at 12');
  assert.equal(view.group.children.length, EXPECTED_TOTAL_POOL_SLOTS, 'view.group.children.length must remain 12');

  const solarInstances = view.getActiveInstances().filter((inst) => inst.kind === 'solar_aegis_clash');
  assert.equal(solarInstances.length, PARRY_BURST_POOL_PER_KIND, 'solar_aegis_clash active count must stay capped at 3');
  assert.equal(
    solarInstances.some((inst) => inst.id === oldestSolarId),
    false,
    'oldest solar_aegis_clash instance must have been recycled',
  );
  assert.equal(
    solarInstances.some((inst) => inst.id === recycledSolarId),
    true,
    'newly spawned solar_aegis_clash instance must be active',
  );

  const recycledSolarRoot = getSlotRoot(view, 'solar_aegis_clash', 0);
  const { burstPivot: recycledSolarPivot } = getSlotHierarchy(recycledSolarRoot, 'solar_aegis_clash', 0);
  assert.ok(
    recycledSolarRoot.position.distanceTo(new THREE.Vector3(16, 0, -10)) < 1e-4,
    'recycled oldest solar slot (slot 0) must move to new target origin (16, 0, -10)',
  );
  assert.ok(
    Math.abs(recycledSolarPivot.rotation.y - 1.23) < 1e-4,
    'recycled oldest solar slot must adopt new yaw (1.23)',
  );

  // Also recycle oldest slot on nightlord_eclipse_parry
  const oldestNightId = spawnedIdsByKind.nightlord_eclipse_parry[0];
  const recycledNightId = view.spawn('nightlord_eclipse_parry', [-14, 0, 12], -0.92, {
    roll: 1.18,
    initialProgress: 0.48,
  });
  assert.ok(recycledNightId > 0);
  assert.equal(view.getActiveCount(), EXPECTED_TOTAL_POOL_SLOTS);
  const nightInstances = view.getActiveInstances().filter((inst) => inst.kind === 'nightlord_eclipse_parry');
  assert.equal(nightInstances.length, PARRY_BURST_POOL_PER_KIND, 'nightlord_eclipse_parry active count must stay capped at 3');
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
    for (const kind of PARRY_BURST_KINDS) {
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

  for (const kind of PARRY_BURST_KINDS) {
    for (let p = 0; p < PARRY_BURST_POOL_PER_KIND; p++) {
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
  for (const kind of PARRY_BURST_KINDS) {
    const id = view.spawn(kind, [0, 0, 0], 0, {
      duration: 0.60,
      initialProgress: 0.50,
    });
    assert.ok(id > 0);
  }
  assert.equal(view.getActiveCount(), PARRY_BURST_KINDS.length);

  // Advance 0.35s (> remaining 0.30s) in clean 0.05s increments
  advanceTime(view, 0.35, 0.05);
  assert.equal(view.getActiveCount(), 0, 'all slots must expire naturally once age >= duration');
  assert.equal(view.getActiveInstances().length, 0, 'getActiveInstances() must be empty after natural expiration');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `expired slot "${child.name}" must hide cleanly`);
  }
  assertZeroAllocations('after natural expiration');

  // 3E. clear() hides all slots & resets active count to 0
  for (const kind of PARRY_BURST_KINDS) {
    view.spawn(kind, [0, 0, 0], 0, { initialProgress: 0.24 });
  }
  assert.equal(view.getActiveCount(), PARRY_BURST_KINDS.length);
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
    view.spawn('solar_aegis_clash', new THREE.Vector3(0, 0, 0)),
    -1,
    'spawn() after dispose() must return -1',
  );
  assert.equal(
    view.spawn('nightlord_eclipse_parry', [0, 0, 0], 0.5, { colorHex: 0xffffff, initialProgress: 0.24 }),
    -1,
    'spawn() with opts after dispose() must return -1',
  );
  assert.doesNotThrow(() => view.update(0.05), 'update() after dispose() must not throw');
  assert.doesNotThrow(() => view.clear(), 'clear() after dispose() must not throw');
  assert.equal(view.getActiveCount(), 0, 'getActiveCount() remains 0 after post-dispose calls');
  assert.equal(scene.children.length, 0, 'scene.children remains empty after post-dispose calls');
});
