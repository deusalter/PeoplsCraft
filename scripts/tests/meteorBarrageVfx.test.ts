// Milestone B32: Unit tests for Pooled, Zero-Allocation Sculpted 3D Elemental Meteor &
// Astral Bombardment Sky-Fall Combat VFX (`src/render/meteorBarrageVfx.ts`).
// 1. Static & Runtime AAA Craft Audit (zero BoxGeometry/BoxBufferGeometry, zero AdditiveBlending,
//    zero crossing-sine polka-dot/fishnet shader products in METEOR_AURA_FRAG, fbm3 + min(..., vec3(...))
//    shader clamp, explicit Math.pow(..., 2.2) sRGB-to-linear decoding, NormalBlending,
//    rotation.order = 'YXZ', METEOR_BARRAGE_MAX_HDR === 1.80, 0 unnamed meshes/groups across ALL
//    12 pool slots, HDR <= 1.80, world-space upward-facing vertex luminance <= 0.651 across default
//    + 0xffffff override on telegraph/descent/impact/dissipate, >= 24 sculpted meshes per slot
//    across all 4 archetypes, and standalone createMeteorBarrageModel(kind) mount + idempotent dispose)
// 2. Exact 'YXZ' Diagonal Descent Aim (0.00 deg drift across arbitrary yaw & angle values),
//    Strict Ground Clearance (minY >= 0.01 across 25 samples u in [0.01, 0.99] covering all 4 stages),
//    & 4-Stage Choreography (accelerating descent, impact shatter/break-apart into visible debrisLayer,
//    shock-corona overshoot & debris radial expansion from impact -> dissipate)
// 3. Zero-Allocation 12-Slot Pooling (`3 x 4`), Full NaN/Infinity Sanitization Stress Test (0
//    non-finite matrixWorld elements across every mesh & group), Oldest-Slot Recycling, Natural
//    Expiration, `clear()`, & Idempotent `dispose()`
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  METEOR_BARRAGE_KINDS,
  METEOR_BARRAGE_MAX_HDR,
  METEOR_BARRAGE_POOL_PER_KIND,
  METEOR_BARRAGE_POOL_SIZE,
  METEOR_BARRAGE_SPECS,
  MeteorBarrageVfxView,
  createMeteorBarrageModel,
  srgbHexToLinear,
  type MeteorBarrageKind,
  type MeteorBarrageSpec,
  type MeteorBarrageStage,
} from '../../src/render/meteorBarrageVfx';

const EXPECTED_KINDS: readonly MeteorBarrageKind[] = [
  'solar_crucible_meteor',
  'glacial_comet_hail',
  'tempest_thunderbolt_lance',
  'nightlord_eclipse_star',
];

const EXPECTED_POOL_PER_KIND = 3;
const EXPECTED_TOTAL_POOL_SLOTS = EXPECTED_KINDS.length * EXPECTED_POOL_PER_KIND; // 12
const SPEC_HDR_LIMIT = 1.78 + 1e-6;
const RUNTIME_HDR_LIMIT = METEOR_BARRAGE_MAX_HDR + 1e-3; // 1.801
const VERTEX_COLOR_LIMIT = 0.9001;
const UPWARD_LUM_LIMIT = 0.651;
const MIN_GROUND_CLEARANCE_Y = 0.01;
const MIN_MESHES_PER_SLOT = 24;
const MAX_AIM_DRIFT_DEG = 0.01;

// 25 evenly-spaced samples spanning telegraph, descent, impact, and dissipate across [0.01, 0.99]
const GROUND_SWEEP_US: readonly number[] = Array.from(
  { length: 25 },
  (_, i) => +(0.01 + (i / 24) * 0.98).toFixed(4),
);

const SPEC_BY_KIND = new Map<MeteorBarrageKind, MeteorBarrageSpec>(
  METEOR_BARRAGE_SPECS.map((s) => [s.key, s]),
);

function getSpec(kind: MeteorBarrageKind): MeteorBarrageSpec {
  const spec = SPEC_BY_KIND.get(kind);
  assert.ok(spec, `METEOR_BARRAGE_SPECS missing spec for "${kind}"`);
  return spec;
}

function expectedStageForU(u: number): MeteorBarrageStage {
  if (u < 0.18) return 'telegraph';
  if (u < 0.64) return 'descent';
  if (u < 0.76) return 'impact';
  return 'dissipate';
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

function getSlotRoot(view: MeteorBarrageVfxView, kind: MeteorBarrageKind, slotIndex = 0): THREE.Group {
  const root = view.group.getObjectByName(`meteor_barrage_${kind}_${slotIndex}`);
  assert.ok(root instanceof THREE.Group, `missing pooled slot root "meteor_barrage_${kind}_${slotIndex}"`);
  return root;
}

function findSingleActiveSlot(
  view: MeteorBarrageVfxView,
  kind: MeteorBarrageKind,
): { root: THREE.Group; slotIndex: number } {
  const prefix = `meteor_barrage_${kind}_`;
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
  kind: MeteorBarrageKind,
  slotIndex: number,
): {
  barragePivot: THREE.Group;
  telegraphLayer: THREE.Group;
  meteorPivot: THREE.Group;
  debrisLayer: THREE.Group;
} {
  const barragePivot = slotRoot.getObjectByName(`meteor_barrage_pivot_${kind}_${slotIndex}`);
  const telegraphLayer = slotRoot.getObjectByName(`meteor_barrage_telegraph_${kind}_${slotIndex}`);
  const meteorPivot = slotRoot.getObjectByName(`meteor_barrage_body_${kind}_${slotIndex}`);
  const debrisLayer = slotRoot.getObjectByName(`meteor_barrage_debris_${kind}_${slotIndex}`);
  assert.ok(barragePivot instanceof THREE.Group, `missing barragePivot for ${slotRoot.name}`);
  assert.ok(telegraphLayer instanceof THREE.Group, `missing telegraphLayer for ${slotRoot.name}`);
  assert.ok(meteorPivot instanceof THREE.Group, `missing meteorPivot for ${slotRoot.name}`);
  assert.ok(debrisLayer instanceof THREE.Group, `missing debrisLayer for ${slotRoot.name}`);
  return { barragePivot, telegraphLayer, meteorPivot, debrisLayer };
}

function getAuraShaderMaterial(slotRoot: THREE.Group, kind: MeteorBarrageKind): THREE.ShaderMaterial {
  let found: THREE.ShaderMaterial | null = null;
  slotRoot.traverse((obj) => {
    if (found || !(obj instanceof THREE.Mesh)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (m instanceof THREE.ShaderMaterial) {
        found = m;
        break;
      }
    }
  });
  assert.ok(found, `${kind}: missing meteor barrage aura ShaderMaterial on "${slotRoot.name}"`);
  return found;
}

function advanceTime(view: MeteorBarrageVfxView, totalDt: number, stepDt = 0.05): void {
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
const _upAxis = new THREE.Vector3(0, 1, 0);
const _downAxis = new THREE.Vector3(0, -1, 0);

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
          `${context}: "${obj.name || obj.type}" ShaderMaterial must have depthWrite === false`,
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

// ============================================================================
// Suite 1 — Static & Runtime AAA Craft Audit + Standalone Model Factory
// ============================================================================

test('MeteorBarrageVfxView: Static & Runtime AAA Craft Audit (Zero BoxGeometry/AdditiveBlending/Polka-Dots, HDR <= 1.80, 0 Unnamed Nodes across ALL 12 Pool Slots, World-Space Upward Lum <= 0.651, >= 24 Meshes/Slot, Standalone createMeteorBarrageModel)', () => {
  // 1A. Comment-stripped static source audit on src/render/meteorBarrageVfx.ts
  const srcPath = path.resolve(process.cwd(), 'src/render/meteorBarrageVfx.ts');
  const srcText = fs.readFileSync(srcPath, 'utf8');
  const codeOnly = srcText
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

  assert.equal(/\bBoxGeometry\b/.test(codeOnly), false, 'meteorBarrageVfx.ts must contain ZERO BoxGeometry occurrences');
  assert.equal(/\bBoxBufferGeometry\b/.test(codeOnly), false, 'meteorBarrageVfx.ts must contain ZERO BoxBufferGeometry occurrences');
  assert.equal(/\bAdditiveBlending\b/.test(codeOnly), false, 'meteorBarrageVfx.ts must contain ZERO AdditiveBlending occurrences');
  assert.match(
    codeOnly,
    /\bNormalBlending\b/,
    'meteorBarrageVfx.ts must explicitly enforce THREE.NormalBlending',
  );
  assert.match(
    codeOnly,
    /Math\.pow\(.+?,\s*2\.2\)/,
    'meteorBarrageVfx.ts must perform explicit Math.pow(..., 2.2) sRGB-to-linear decoding',
  );
  assert.match(
    codeOnly,
    /rotation\.order\s*=\s*['"]YXZ['"]/,
    'meteorBarrageVfx.ts must explicitly set rotation.order = "YXZ"',
  );

  // Extract METEOR_AURA_FRAG GLSL shader block and verify organic FBM slipstream (zero crossing-sine polka-dots/fishnets!)
  const fragMatch = srcText.match(/const\s+METEOR_AURA_FRAG\s*=\s*(?:\/\*[\s\S]*?\*\/\s*)?`([\s\S]*?)`;/);
  assert.ok(fragMatch && fragMatch[1].length > 50, 'meteorBarrageVfx.ts must define METEOR_AURA_FRAG GLSL shader');
  const fragCodeOnly = fragMatch[1]
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');
  assert.equal(
    /(?:sin|cos)\s*\([^)]*\)\s*\*\s*(?:sin|cos)\s*\([^)]*\)/.test(fragCodeOnly),
    false,
    'METEOR_AURA_FRAG must contain ZERO crossing-sine polka-dot / fishnet products (sin*sin, sin*cos, cos*cos)',
  );
  assert.match(fragCodeOnly, /\bfbm3\s*\(/, 'METEOR_AURA_FRAG must use smooth FBM slipstream flow');
  assert.match(fragCodeOnly, /\bmin\([\s\S]*?vec3\(/, 'METEOR_AURA_FRAG must explicitly clamp HDR output via min(..., vec3(...))');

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
  assert.equal(METEOR_BARRAGE_MAX_HDR, 1.80, 'METEOR_BARRAGE_MAX_HDR must equal 1.80');
  assert.equal(METEOR_BARRAGE_POOL_PER_KIND, EXPECTED_POOL_PER_KIND, 'METEOR_BARRAGE_POOL_PER_KIND must equal 3');
  assert.equal(METEOR_BARRAGE_POOL_SIZE, EXPECTED_TOTAL_POOL_SLOTS, 'METEOR_BARRAGE_POOL_SIZE must equal 12 (3 x 4)');
  assert.deepEqual(
    [...METEOR_BARRAGE_KINDS],
    [...EXPECTED_KINDS],
    'METEOR_BARRAGE_KINDS must contain the exact 4 sculpted sky-fall meteor archetypes',
  );
  assert.equal(METEOR_BARRAGE_SPECS.length, 4, 'METEOR_BARRAGE_SPECS must contain all 4 specs');
  assert.deepEqual(
    METEOR_BARRAGE_SPECS.map((s) => s.key),
    [...EXPECTED_KINDS],
    'METEOR_BARRAGE_SPECS keys must match METEOR_BARRAGE_KINDS',
  );

  for (const spec of METEOR_BARRAGE_SPECS) {
    assert.ok(spec.label.length > 0, `${spec.key}: spec.label must be non-empty`);
    assert.ok(spec.subtitle.length > 0, `${spec.key}: spec.subtitle must be non-empty`);
    assert.ok(spec.defaultDuration >= 1.5, `${spec.key}: defaultDuration must be >= 1.5s`);
    assert.ok(spec.defaultAngle >= 0.12 && spec.defaultAngle <= 0.78, `${spec.key}: defaultAngle must lie in [0.12..0.78]`);
    assert.ok(spec.defaultStartDist >= 4.0, `${spec.key}: defaultStartDist must be >= 4.0m`);
    assert.ok(spec.impactCenterY >= 0.4, `${spec.key}: impactCenterY must be >= 0.4m`);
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

  // 1D. Audit standalone createMeteorBarrageModel(kind) for all 4 archetypes (mount + idempotent dispose)
  const mountScene = new THREE.Scene();
  for (const kind of METEOR_BARRAGE_KINDS) {
    const model = createMeteorBarrageModel(kind);
    mountScene.add(model.root);
    assert.equal(model.kind, kind, `${kind}: standalone model.kind mismatch`);
    assert.equal(model.spec.key, kind, `${kind}: standalone model.spec.key mismatch`);
    assert.equal(model.root.visible, true, `${kind}: standalone model.root must be visible`);
    assert.equal(model.barragePivot.rotation.order, 'YXZ', `${kind}: standalone barragePivot.rotation.order must be 'YXZ'`);
    assert.equal(model.meteorPivot.rotation.order, 'YXZ', `${kind}: standalone meteorPivot.rotation.order must be 'YXZ'`);
    assertZeroUnnamedNodes(model.root, `standalone createMeteorBarrageModel(${kind})`);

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
  const view = new MeteorBarrageVfxView(scene);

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

  // Verify >= 24 sculpted meshes, YXZ pivots, layer structure, and ShaderMaterial on EVERY slot of EVERY archetype
  for (const kind of METEOR_BARRAGE_KINDS) {
    for (let p = 0; p < METEOR_BARRAGE_POOL_PER_KIND; p++) {
      const slotRoot = getSlotRoot(view, kind, p);
      const { barragePivot, telegraphLayer, meteorPivot, debrisLayer } = getSlotHierarchy(slotRoot, kind, p);
      assert.equal(barragePivot.rotation.order, 'YXZ', `${kind}[${p}]: barragePivot.rotation.order must be 'YXZ'`);
      assert.equal(meteorPivot.rotation.order, 'YXZ', `${kind}[${p}]: meteorPivot.rotation.order must be 'YXZ'`);
      const slotMeshes = collectMeshes(slotRoot);
      assert.ok(
        slotMeshes.length >= MIN_MESHES_PER_SLOT,
        `${kind}[${p}]: expected >= ${MIN_MESHES_PER_SLOT} sculpted meshes per slot (got ${slotMeshes.length})`,
      );
      assert.ok(collectMeshes(telegraphLayer).length >= 2, `${kind}[${p}]: telegraphLayer must contain sculpted target reticle geometry`);
      assert.ok(collectMeshes(meteorPivot).length >= 4, `${kind}[${p}]: meteorPivot must contain sculpted meteor & wake geometry`);
      assert.ok(collectMeshes(debrisLayer).length >= 3, `${kind}[${p}]: debrisLayer must contain sculpted shock-corona & debris geometry`);
      assert.ok(getAuraShaderMaterial(slotRoot, kind) instanceof THREE.ShaderMaterial);
    }
  }

  // Exercise ALL 12 slots simultaneously across telegraph (0.08), descent (0.48), impact (0.69), dissipate (0.88)
  // under both default palette and 0xffffff tint override
  const auditYaws: readonly number[] = [0.0, 0.85, -1.42, 2.35];
  const auditAngles: readonly number[] = [0.24, 0.42, 0.58, 0.70];
  const auditConfigs: Array<{ label: string; initialProgress: number; colorHex?: number }> = [
    { label: 'telegraph (0.08, default)', initialProgress: 0.08 },
    { label: 'descent (0.48, default)', initialProgress: 0.48 },
    { label: 'impact (0.69, default)', initialProgress: 0.69 },
    { label: 'dissipate (0.88, default)', initialProgress: 0.88 },
    { label: 'telegraph (0.08, 0xffffff override)', initialProgress: 0.08, colorHex: 0xffffff },
    { label: 'descent (0.48, 0xffffff override)', initialProgress: 0.48, colorHex: 0xffffff },
    { label: 'impact (0.69, 0xffffff override)', initialProgress: 0.69, colorHex: 0xffffff },
    { label: 'dissipate (0.88, 0xffffff override)', initialProgress: 0.88, colorHex: 0xffffff },
  ];

  for (const cfg of auditConfigs) {
    view.clear();
    for (let k = 0; k < METEOR_BARRAGE_KINDS.length; k++) {
      const kind = METEOR_BARRAGE_KINDS[k];
      for (let p = 0; p < METEOR_BARRAGE_POOL_PER_KIND; p++) {
        const yaw = auditYaws[(k + p) % auditYaws.length];
        const angle = auditAngles[(k + p) % auditAngles.length];
        const id = view.spawn(kind, [k * 10.0, 0, p * 10.0], {
          yaw,
          angle,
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
// Suite 2 — Exact 'YXZ' Diagonal Descent Aim (0.00 deg Drift), Strict Ground
//           Clearance (minY >= 0.01 across 25 samples u in [0.01, 0.99]), &
//           4-Stage Choreography
// ============================================================================

test('MeteorBarrageVfxView: Exact YXZ Diagonal Descent Aim (0.00 deg Drift), Strict Ground Clearance (minY >= 0.01 across 25 samples u in [0.01, 0.99]), & 4-Stage Choreography', () => {
  const scene = new THREE.Scene();
  const view = new MeteorBarrageVfxView(scene);

  // 2A. Exact 'YXZ' Diagonal Descent Aim across arbitrary (yaw, angle) combinations (< 0.01 deg drift)
  const aimCases: ReadonlyArray<{ yaw: number; angle: number }> = [
    { yaw: 0.0, angle: 0.36 },
    { yaw: Math.PI * 0.25, angle: 0.44 },
    { yaw: -Math.PI * 0.5, angle: 0.62 },
    { yaw: 2.18, angle: 0.22 },
    { yaw: -2.45, angle: 0.72 },
  ];

  for (const kind of METEOR_BARRAGE_KINDS) {
    const spec = getSpec(kind);
    for (const { yaw, angle } of aimCases) {
      view.clear();
      const id = view.spawn(kind, [0, 0, 0], {
        yaw,
        angle,
        startDist: 10.0,
        scale: 1.0,
        initialProgress: 0.42,
      });
      assert.ok(id > 0, `${kind} (yaw=${yaw.toFixed(2)}, angle=${angle.toFixed(2)}): spawn must succeed`);
      view.update(0, 1.25);

      const { root, slotIndex } = findSingleActiveSlot(view, kind);
      const { barragePivot, meteorPivot } = getSlotHierarchy(root, kind, slotIndex);
      assert.equal(barragePivot.rotation.order, 'YXZ', `${kind}: barragePivot.rotation.order must be 'YXZ'`);
      assert.equal(meteorPivot.rotation.order, 'YXZ', `${kind}: meteorPivot.rotation.order must be 'YXZ'`);
      assert.ok(
        Math.abs(barragePivot.rotation.y - yaw) < 1e-5,
        `${kind}: barragePivot.rotation.y (${barragePivot.rotation.y}) must match yaw (${yaw})`,
      );

      root.updateMatrixWorld(true);

      // Local -Y world direction of meteorPivot
      _p0.set(0, 0, 0).applyMatrix4(meteorPivot.matrixWorld);
      _p1.set(0, -1, 0).applyMatrix4(meteorPivot.matrixWorld);
      const worldNegY = _p1.clone().sub(_p0).normalize();

      // Exact expected plunge direction: vector from meteorPivot.position down to (0, impactCenterY, 0) rotated by yaw
      const localToTarget = new THREE.Vector3(0, spec.impactCenterY, 0).sub(meteorPivot.position);
      assert.ok(
        localToTarget.length() > 1.0,
        `${kind} @ u=0.42: meteorPivot must still be aloft along plunge path (dist=${localToTarget.length().toFixed(3)}m)`,
      );
      const expectedWorldDir = localToTarget.clone().applyAxisAngle(_upAxis, yaw).normalize();

      const dotAim = Math.max(-1, Math.min(1, worldNegY.dot(expectedWorldDir)));
      const driftDeg = (Math.acos(dotAim) * 180) / Math.PI;
      assert.ok(
        driftDeg < MAX_AIM_DRIFT_DEG,
        `${kind} (yaw=${yaw.toFixed(2)}, angle=${angle.toFixed(2)}): local -Y descent aim drift `
        + `${driftDeg.toFixed(4)} deg exceeds ${MAX_AIM_DRIFT_DEG} deg `
        + `(worldNegY=[${worldNegY.toArray().map((n) => n.toFixed(4)).join(', ')}], `
        + `expected=[${expectedWorldDir.toArray().map((n) => n.toFixed(4)).join(', ')}])`,
      );

      // Verify polar tilt angle from vertical (-Y) also matches requested angle
      const polarTiltRad = Math.acos(Math.max(-1, Math.min(1, worldNegY.dot(_downAxis))));
      const tiltErrDeg = (Math.abs(polarTiltRad - angle) * 180) / Math.PI;
      assert.ok(
        tiltErrDeg < MAX_AIM_DRIFT_DEG,
        `${kind} (yaw=${yaw.toFixed(2)}, angle=${angle.toFixed(2)}): polar descent tilt error ${tiltErrDeg.toFixed(4)} deg exceeds ${MAX_AIM_DRIFT_DEG} deg`,
      );

      const box = computeVisibleWorldBox3(root);
      assert.ok(
        !box.isEmpty() && box.min.y >= MIN_GROUND_CLEARANCE_Y,
        `${kind} (yaw=${yaw.toFixed(2)}, angle=${angle.toFixed(2)}): minY (${box.min.y.toFixed(4)}) must remain >= ${MIN_GROUND_CLEARANCE_Y}`,
      );
    }
  }

  // 2B. 25-Sample Ground Clearance Sweep across u in [0.01, 0.99] covering all 4 stages
  for (const kind of METEOR_BARRAGE_KINDS) {
    const seenStages = new Set<MeteorBarrageStage>();

    for (const u of GROUND_SWEEP_US) {
      view.clear();
      const id = view.spawn(kind, [0, 0, 0], { initialProgress: u });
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
      ['descent', 'dissipate', 'impact', 'telegraph'],
      `${kind}: 25-sample sweep must visit all 4 lifecycle stages`,
    );
  }

  // 2C. 4-Stage Choreography: Accelerating Descent, Impact Shatter into Visible debrisLayer,
  //     Shock-Corona Overshoot & Debris Radial Expansion (impact -> dissipate), & Opacity Fade
  const sizeA = new THREE.Vector3();
  const sizeB = new THREE.Vector3();

  for (const kind of METEOR_BARRAGE_KINDS) {
    const spec = getSpec(kind);

    const sampleAt = (u: number, simT = 1.25) => {
      view.clear();
      const id = view.spawn(kind, [0, 0, 0], {
        duration: spec.defaultDuration,
        angle: spec.defaultAngle,
        startDist: 10.0,
        scale: 1.0,
        initialProgress: u,
      });
      assert.ok(id > 0, `${kind} @ u=${u}: spawn must succeed`);
      view.update(0, simT);

      const inst = view.getActiveInstances()[0];
      assert.ok(inst, `${kind} @ u=${u}: missing active instance`);
      const { root, slotIndex } = findSingleActiveSlot(view, kind);
      const { barragePivot, meteorPivot, debrisLayer } = getSlotHierarchy(root, kind, slotIndex);
      const auraMat = getAuraShaderMaterial(root, kind);

      const debrisBox = computeVisibleWorldBox3(debrisLayer, true);
      debrisBox.getSize(sizeA);
      const debrisSpanXZ = debrisBox.isEmpty() ? 0 : Math.hypot(sizeA.x, sizeA.z);
      const debrisVisibleMeshCount = collectVisibleMeshes(debrisLayer).length;

      const meteorBox = computeVisibleWorldBox3(meteorPivot, true);
      meteorBox.getSize(sizeB);
      const meteorDiag = meteorBox.isEmpty() ? 0 : sizeB.length();

      return {
        stage: inst.stage,
        meteorY: meteorPivot.position.y,
        meteorZ: meteorPivot.position.z,
        meteorVisible: meteorPivot.visible,
        meteorDiag,
        debrisVisible: debrisLayer.visible,
        debrisVisibleMeshCount,
        debrisSpanXZ,
        debrisMinY: debrisBox.isEmpty() ? Infinity : debrisBox.min.y,
        debrisTransforms: recordLocalTransforms(debrisLayer),
        pivotTransforms: recordLocalTransforms(barragePivot),
        uOpacity: auraMat.uniforms.uOpacity.value as number,
      };
    };

    // 1. Accelerating descent: y drop in second half (0.41..0.62) strictly greater than first half (0.19..0.40)
    const sD19 = sampleAt(0.19, 1.25);
    const sD40 = sampleAt(0.40, 1.25);
    const sD41 = sampleAt(0.41, 1.25);
    const sD62 = sampleAt(0.62, 1.25);

    assert.equal(sD19.stage, 'descent', `${kind} @ u=0.19 must be 'descent'`);
    assert.equal(sD62.stage, 'descent', `${kind} @ u=0.62 must be 'descent'`);

    const firstHalfDrop = sD19.meteorY - sD40.meteorY;
    const secondHalfDrop = sD41.meteorY - sD62.meteorY;
    assert.ok(
      firstHalfDrop > 0.5,
      `${kind}: meteor must descend noticeably in first half (0.19..0.40 drop=${firstHalfDrop.toFixed(3)}m)`,
    );
    assert.ok(
      secondHalfDrop > firstHalfDrop * 1.5,
      `${kind}: descent must accelerate (firstHalfDrop=${firstHalfDrop.toFixed(3)}m, secondHalfDrop=${secondHalfDrop.toFixed(3)}m)`,
    );

    // 2. Visibility transition & meteor shatter/break-apart into visible debrisLayer at impact (u = 0.69)
    const sTelegraph = sampleAt(0.10, 1.25);
    const sMidDescent = sampleAt(0.50, 1.25);
    const sImpactStart = sampleAt(0.645, 1.25);
    const sImpactPeak = sampleAt(0.69, 1.25);
    const sImpactOvershoot = sampleAt(0.72, 1.25);
    const sDissipateMid = sampleAt(0.86, 1.25);
    const sDissipateLate = sampleAt(0.95, 1.25);

    assert.equal(sTelegraph.stage, 'telegraph');
    assert.equal(sMidDescent.stage, 'descent');
    assert.equal(sImpactPeak.stage, 'impact');
    assert.equal(sDissipateMid.stage, 'dissipate');

    assert.equal(sMidDescent.meteorVisible, true, `${kind} @ descent (0.50): meteorPivot must be visible`);
    assert.equal(sMidDescent.debrisVisible, false, `${kind} @ descent (0.50): debrisLayer must remain hidden prior to impact`);

    assert.equal(sImpactPeak.debrisVisible, true, `${kind} @ impact (0.69): debrisLayer must become visible`);
    assert.ok(
      sImpactPeak.debrisVisibleMeshCount >= 3,
      `${kind} @ impact (0.69): expected >= 3 visible debris/shock meshes (got ${sImpactPeak.debrisVisibleMeshCount})`,
    );
    assert.ok(
      sImpactPeak.debrisMinY >= MIN_GROUND_CLEARANCE_Y,
      `${kind} @ impact (0.69): debrisLayer minY (${sImpactPeak.debrisMinY.toFixed(4)}) must stay >= ${MIN_GROUND_CLEARANCE_Y}`,
    );
    assert.ok(
      Math.abs(sImpactPeak.meteorY - spec.impactCenterY) < 1e-4,
      `${kind} @ impact (0.69): meteorPivot must reach impactCenterY=${spec.impactCenterY} (got ${sImpactPeak.meteorY.toFixed(4)})`,
    );
    assert.ok(
      sImpactPeak.meteorDiag < sMidDescent.meteorDiag * 0.90 || !sImpactPeak.meteorVisible,
      `${kind} @ impact (0.69): meteor must shatter/compress on impact relative to mid-descent `
      + `(midDescent diag=${sMidDescent.meteorDiag.toFixed(3)}m, impact diag=${sImpactPeak.meteorDiag.toFixed(3)}m)`,
    );
    assert.equal(
      sDissipateMid.meteorVisible,
      false,
      `${kind} @ dissipate (0.86): shattered meteor core must hide cleanly once broken apart into debris`,
    );
    assert.equal(
      sDissipateMid.debrisVisible,
      true,
      `${kind} @ dissipate (0.86): debrisLayer must remain visible during outward radial dispersion`,
    );

    // 3. Shock-corona overshoot & debris radial expansion during impact -> dissipate
    const impactPeakSpan = Math.max(sImpactPeak.debrisSpanXZ, sImpactOvershoot.debrisSpanXZ);
    assert.ok(
      impactPeakSpan > sImpactStart.debrisSpanXZ * 1.15,
      `${kind}: shock-corona & debris must snap outward during impact overshoot `
      + `(u=0.645 span=${sImpactStart.debrisSpanXZ.toFixed(3)}m -> peak span=${impactPeakSpan.toFixed(3)}m)`,
    );
    assert.ok(
      sDissipateMid.debrisSpanXZ > sImpactPeak.debrisSpanXZ * 1.04,
      `${kind}: debris & shock ring must expand further radially from impact (0.69: ${sImpactPeak.debrisSpanXZ.toFixed(3)}m) `
      + `to dissipate (0.86: ${sDissipateMid.debrisSpanXZ.toFixed(3)}m)`,
    );
    const debrisDelta = arrayL1Delta(sImpactPeak.debrisTransforms, sDissipateMid.debrisTransforms);
    assert.ok(
      debrisDelta > 0.20,
      `${kind}: debrisLayer must exhibit strong radial & ballistic transform displacement from impact -> dissipate (L1=${debrisDelta.toFixed(4)})`,
    );

    // 4. Opacity envelope across active descent/impact vs late dissipate
    assert.ok(
      sMidDescent.uOpacity >= 0.80 && sImpactPeak.uOpacity >= 0.80,
      `${kind}: auraMat uOpacity must stay vibrant >= 0.80 during descent/impact `
      + `(descent=${sMidDescent.uOpacity.toFixed(3)}, impact=${sImpactPeak.uOpacity.toFixed(3)})`,
    );
    assert.ok(
      sDissipateLate.uOpacity < 0.25 && sDissipateLate.uOpacity < sImpactPeak.uOpacity * 0.30,
      `${kind} @ dissipate (0.95): auraMat uOpacity must fade cleanly (< 0.25, got ${sDissipateLate.uOpacity.toFixed(4)})`,
    );

    // 5. Continuous live animation during descent
    view.clear();
    view.spawn(kind, [0, 0, 0], { duration: spec.defaultDuration, initialProgress: 0.34 });
    view.update(0, 1.0);
    const liveSlot = findSingleActiveSlot(view, kind);
    const { barragePivot: livePivot } = getSlotHierarchy(liveSlot.root, kind, liveSlot.slotIndex);
    const liveAura = getAuraShaderMaterial(liveSlot.root, kind);
    const tBefore = liveAura.uniforms.uTime.value as number;
    const xformsBefore = recordLocalTransforms(livePivot);

    view.update(0.12);
    view.update(0.12);
    assertAllTransformsFinite(liveSlot.root, `${kind} live descent motion`);

    const tAfter = liveAura.uniforms.uTime.value as number;
    const xformDelta = arrayL1Delta(xformsBefore, recordLocalTransforms(livePivot));
    assert.ok(
      tAfter > tBefore + 0.20,
      `${kind}: auraMat uTime must advance smoothly during live descent (before=${tBefore.toFixed(3)}, after=${tAfter.toFixed(3)})`,
    );
    assert.ok(
      xformDelta > 0.25,
      `${kind}: live descent update must advance meteor position & secondary motion (L1=${xformDelta.toFixed(4)})`,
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

test('MeteorBarrageVfxView: Zero-Allocation 12-Slot Pooling (3 x 4), Full NaN/Infinity Sanitization, Oldest-Slot Recycling, Expiration, clear(), & Idempotent dispose()', () => {
  const scene = new THREE.Scene();
  const view = new MeteorBarrageVfxView(scene);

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
    `expected ${EXPECTED_TOTAL_POOL_SLOTS} pre-allocated pooled meteor barrage roots (4 kinds x ${EXPECTED_POOL_PER_KIND} slots)`,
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
  const spawnedIdsByKind: Record<MeteorBarrageKind, number[]> = {
    solar_crucible_meteor: [],
    glacial_comet_hail: [],
    tempest_thunderbolt_lance: [],
    nightlord_eclipse_star: [],
  };

  for (let k = 0; k < METEOR_BARRAGE_KINDS.length; k++) {
    const kind = METEOR_BARRAGE_KINDS[k];
    for (let p = 0; p < METEOR_BARRAGE_POOL_PER_KIND; p++) {
      const origin = p === 0
        ? new THREE.Vector3(k * 9 - 13.5, 0, p * 8)
        : p === 1
          ? ([k * 9 - 13.5, 0, p * 8] as const)
          : { x: k * 9 - 13.5, y: 0, z: p * 8 };
      const id = view.spawn(kind, origin, {
        yaw: 0.35 * k + 0.25 * p,
        angle: 0.34 + 0.08 * p,
        startDist: 8.5 + p,
        ...(p === 2 ? { uNorm: 0.52 } : { initialProgress: 0.44 }),
      });
      assert.ok(id > 0, `12-slot saturation spawn(${kind}, ${p}) must return positive id`);
      spawnedIdsByKind[kind].push(id);
    }
  }
  assert.equal(view.getActiveCount(), EXPECTED_TOTAL_POOL_SLOTS, 'all 12 pooled slots must be active simultaneously');
  assert.equal(view.getActiveInstances().length, EXPECTED_TOTAL_POOL_SLOTS, 'getActiveInstances() must report all 12 active slots');

  // 3B. Spawning a 4th slot of the same kind recycles the oldest slot cleanly without growing view.group.children
  const oldestSolarId = spawnedIdsByKind.solar_crucible_meteor[0];
  const recycledSolarId = view.spawn('solar_crucible_meteor', new THREE.Vector3(18, 0, -12), {
    yaw: 1.23,
    angle: 0.52,
    startDist: 9.2,
    initialProgress: 0.54,
    colorHex: 0xffffff,
  });
  assert.ok(recycledSolarId > 0 && recycledSolarId !== oldestSolarId, '4th solar spawn must succeed with fresh id');
  assert.equal(view.getActiveCount(), EXPECTED_TOTAL_POOL_SLOTS, 'total active count must remain strictly capped at 12');
  assert.equal(view.group.children.length, EXPECTED_TOTAL_POOL_SLOTS, 'view.group.children.length must remain 12');

  const solarInstances = view.getActiveInstances().filter((inst) => inst.kind === 'solar_crucible_meteor');
  assert.equal(solarInstances.length, METEOR_BARRAGE_POOL_PER_KIND, 'solar_crucible_meteor active count must stay capped at 3');
  assert.equal(
    solarInstances.some((inst) => inst.id === oldestSolarId),
    false,
    'oldest solar_crucible_meteor instance must have been recycled',
  );
  assert.equal(
    solarInstances.some((inst) => inst.id === recycledSolarId),
    true,
    'newly spawned solar_crucible_meteor instance must be active',
  );

  const recycledSolarRoot = getSlotRoot(view, 'solar_crucible_meteor', 0);
  const { barragePivot: recycledSolarPivot } = getSlotHierarchy(recycledSolarRoot, 'solar_crucible_meteor', 0);
  assert.ok(
    recycledSolarRoot.position.distanceTo(new THREE.Vector3(18, 0, -12)) < 1e-4,
    'recycled oldest solar slot (slot 0) must move to new target origin (18, 0, -12)',
  );
  assert.ok(
    Math.abs(recycledSolarPivot.rotation.y - 1.23) < 1e-4,
    'recycled oldest solar slot must adopt new yaw (1.23)',
  );

  // Also recycle oldest slot on nightlord_eclipse_star
  const oldestNightId = spawnedIdsByKind.nightlord_eclipse_star[0];
  const recycledNightId = view.spawn('nightlord_eclipse_star', [-16, 0, 14], {
    yaw: -0.92,
    angle: 0.48,
    initialProgress: 0.69,
  });
  assert.ok(recycledNightId > 0);
  assert.equal(view.getActiveCount(), EXPECTED_TOTAL_POOL_SLOTS);
  const nightInstances = view.getActiveInstances().filter((inst) => inst.kind === 'nightlord_eclipse_star');
  assert.equal(nightInstances.length, METEOR_BARRAGE_POOL_PER_KIND, 'nightlord_eclipse_star active count must stay capped at 3');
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
    for (const kind of METEOR_BARRAGE_KINDS) {
      const idObj = view.spawn(
        kind,
        { x: Number.NaN, y: Number.POSITIVE_INFINITY, z: Number.NEGATIVE_INFINITY },
        {
          scale: Number.NaN,
          duration: Number.POSITIVE_INFINITY,
          angle: Number.NaN,
          yaw: Number.NEGATIVE_INFINITY,
          startDist: Number.NaN,
          colorHex: Number.NaN,
          uNorm: Number.NaN,
          initialProgress: Number.POSITIVE_INFINITY,
        },
      );
      const idTuple = view.spawn(kind, [Number.NaN, Number.NaN, Number.NaN]);
      const idVec = view.spawn(
        kind,
        new THREE.Vector3(Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NaN),
        {
          scale: Number.NEGATIVE_INFINITY,
          duration: -10,
          angle: Number.POSITIVE_INFINITY,
          yaw: Number.NaN,
          startDist: Number.NEGATIVE_INFINITY,
          colorHex: Number.POSITIVE_INFINITY,
          uNorm: Number.POSITIVE_INFINITY,
        },
      );
      assert.ok(idObj > 0 && idTuple > 0 && idVec > 0, `${kind}: NaN/Infinity sanitized spawns must still activate safely`);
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

  for (const kind of METEOR_BARRAGE_KINDS) {
    const slotRoot = getSlotRoot(view, kind, 0);
    const box = computeVisibleWorldBox3(slotRoot, true);
    assert.equal(box.isEmpty(), false, `${kind} NaN stress: must render valid geometry`);
    assert.ok(
      box.min.y >= MIN_GROUND_CLEARANCE_Y,
      `${kind} NaN stress: minY (${box.min.y.toFixed(4)}) must stay >= ${MIN_GROUND_CLEARANCE_Y}`,
    );
  }
  assertZeroAllocations('after full NaN/Infinity sanitization stress test');

  // 3D. Natural Expiration when age >= duration
  view.clear();
  for (const kind of METEOR_BARRAGE_KINDS) {
    const id = view.spawn(kind, [0, 0, 0], {
      duration: 0.60,
      initialProgress: 0.50,
    });
    assert.ok(id > 0);
  }
  assert.equal(view.getActiveCount(), METEOR_BARRAGE_KINDS.length);

  // Advance 0.35s (> remaining 0.30s) in clean 0.05s increments
  advanceTime(view, 0.35, 0.05);
  assert.equal(view.getActiveCount(), 0, 'all slots must expire naturally once age >= duration');
  assert.equal(view.getActiveInstances().length, 0, 'getActiveInstances() must be empty after natural expiration');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `expired slot "${child.name}" must hide cleanly`);
  }
  assertZeroAllocations('after natural expiration');

  // 3E. clear() hides all slots & resets active count to 0
  for (const kind of METEOR_BARRAGE_KINDS) {
    view.spawn(kind, [0, 0, 0], { initialProgress: 0.54 });
  }
  assert.equal(view.getActiveCount(), METEOR_BARRAGE_KINDS.length);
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
    view.spawn('solar_crucible_meteor', new THREE.Vector3(0, 0, 0)),
    -1,
    'spawn() after dispose() must return -1',
  );
  assert.equal(
    view.spawn('nightlord_eclipse_star', [0, 0, 0], { colorHex: 0xffffff, initialProgress: 0.54 }),
    -1,
    'spawn() with opts after dispose() must return -1',
  );
  assert.doesNotThrow(() => view.update(0.05), 'update() after dispose() must not throw');
  assert.doesNotThrow(() => view.clear(), 'clear() after dispose() must not throw');
  assert.equal(view.getActiveCount(), 0, 'getActiveCount() remains 0 after post-dispose calls');
  assert.equal(scene.children.length, 0, 'scene.children remains empty after post-dispose calls');
});
