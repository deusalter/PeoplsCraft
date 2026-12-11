// Milestone B30: Unit tests for Pooled, Zero-Allocation Sculpted 3D Celestial Astral Summon
// Limit-Break Manifestations (`src/render/celestialSummonVfx.ts`).
// 1. Static & Runtime AAA Craft Audit (zero BoxGeometry/BoxBufferGeometry, zero AdditiveBlending,
//    explicit NormalBlending, Math.pow(..., 2.2) sRGB-to-linear decoding, rotation.order = 'YXZ',
//    min(...) HDR shader clamping, CELESTIAL_SUMMON_MAX_HDR === 1.8, all 4 specs channels <= 1.78,
//    standalone createCelestialSummonRig / createCelestialSummonModel with >= 24 sculpted meshes &
//    >= 1,200 triangles, 0 unnamed meshes/groups across ALL 8 pool slots, MeshBasicMaterial &
//    ShaderMaterial HDR <= 1.801, ShaderMaterial transparent/depthWrite/NormalBlending, and
//    shadedMat vertex colors <= 0.90 & world-space top-cap linear luminance <= 0.651 across all stages)
// 2. Exact 'YXZ' Forward Aim (0.00 deg Drift across numeric yaw & 3D forward vectors), Strict Ground
//    Clearance (minY >= 0.01 across u in [0, 1] for all 4 archetypes), & Multi-Joint 4-Stage Articulation
//    (Anticipation -> Explosive Strike Snap + Overshoot -> Sustained Hold Motion -> Weighted Dissolution + Auto-Release)
// 3. Zero-Allocation 8-Slot Pooling (`2 x 4`), `spawn()`, NaN/Zero-Vec Guards, Oldest-Slot Recycling,
//    `clear()`, & Idempotent `dispose()`
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  CELESTIAL_SUMMON_KINDS,
  CELESTIAL_SUMMON_MAX_HDR,
  CELESTIAL_SUMMON_SPECS,
  CelestialSummonVfxView,
  createCelestialSummonModel,
  createCelestialSummonRig,
  srgbHexToLinear,
  type CelestialSummonKind,
  type CelestialSummonSpec,
} from '../../src/render/celestialSummonVfx';

const EXPECTED_KINDS: readonly CelestialSummonKind[] = [
  'solar_phoenix_avatar',
  'glacial_leviathan_coil',
  'tempest_wyrm_spiral',
  'nightlord_astral_hand',
];

const POOL_PER_KIND = 2;
const TOTAL_POOL_SLOTS = EXPECTED_KINDS.length * POOL_PER_KIND;
const SPEC_HDR_LIMIT = 1.78 + 1e-6;
const RUNTIME_HDR_LIMIT = 1.801;
const VERTEX_COLOR_LIMIT = 0.9001;
const TOP_CAP_LUM_LIMIT = 0.651;
const MIN_GROUND_CLEARANCE_Y = 0.01;
const MIN_MESHES_PER_RIG = 24;
const MIN_TRIANGLES_PER_RIG = 1200;

const GROUND_SWEEP_US: readonly number[] = [0.02, 0.14, 0.24, 0.34, 0.44, 0.58, 0.78, 0.92, 0.99];

const SPEC_BY_KIND = new Map<CelestialSummonKind, CelestialSummonSpec>(
  CELESTIAL_SUMMON_SPECS.map((s) => [s.key, s]),
);

function getSpec(kind: CelestialSummonKind): CelestialSummonSpec {
  const spec = SPEC_BY_KIND.get(kind);
  assert.ok(spec, `CELESTIAL_SUMMON_SPECS missing spec for "${kind}"`);
  return spec;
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

function getSlotRoot(view: CelestialSummonVfxView, kind: CelestialSummonKind, slotIndex = 0): THREE.Group {
  const root = view.group.getObjectByName(`celestial_summon_${kind}_${slotIndex}`);
  assert.ok(root instanceof THREE.Group, `missing pooled slot root "celestial_summon_${kind}_${slotIndex}"`);
  return root;
}

function findSingleActiveSlot(
  view: CelestialSummonVfxView,
  kind: CelestialSummonKind,
): { root: THREE.Group; slotIndex: number } {
  const prefix = `celestial_summon_${kind}_`;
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
  kind: CelestialSummonKind,
  suffix: string | number,
): {
  summonPivot: THREE.Group;
  riftLayer: THREE.Group;
  bodyLayer: THREE.Group;
  wakeLayer: THREE.Group;
} {
  const s = String(suffix);
  const summonPivot = slotRoot.getObjectByName(`${kind}_summon_pivot_${s}`);
  const riftLayer = slotRoot.getObjectByName(`${kind}_rift_layer_${s}`);
  const bodyLayer = slotRoot.getObjectByName(`${kind}_body_layer_${s}`);
  const wakeLayer = slotRoot.getObjectByName(`${kind}_wake_layer_${s}`);
  assert.ok(summonPivot instanceof THREE.Group, `missing summonPivot for ${slotRoot.name}`);
  assert.ok(riftLayer instanceof THREE.Group, `missing riftLayer for ${slotRoot.name}`);
  assert.ok(bodyLayer instanceof THREE.Group, `missing bodyLayer for ${slotRoot.name}`);
  assert.ok(wakeLayer instanceof THREE.Group, `missing wakeLayer for ${slotRoot.name}`);
  return { summonPivot, riftLayer, bodyLayer, wakeLayer };
}

function getAuraShaderMaterial(slotRoot: THREE.Group, kind: CelestialSummonKind): THREE.ShaderMaterial {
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
  assert.ok(found, `${kind}: missing celestial summon aura ShaderMaterial on "${slotRoot.name}"`);
  return found;
}

function advanceTime(view: CelestialSummonVfxView, totalDt: number, stepDt = 0.05): void {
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
    for (const el of obj.matrixWorld.elements) {
      assert.ok(
        Number.isFinite(el),
        `${label}: "${obj.name || obj.type}" has non-finite matrixWorld element`,
      );
    }
  });
}

function assertZeroUnnamedNodes(root: THREE.Object3D, context: string): void {
  let unnamedMeshes = 0;
  let unnamedGroups = 0;
  root.traverse((obj) => {
    const missing = typeof obj.name !== 'string' || obj.name.trim().length === 0;
    if (!missing) return;
    if (obj instanceof THREE.Mesh) unnamedMeshes++;
    else if (obj instanceof THREE.Group) unnamedGroups++;
  });
  assert.equal(unnamedMeshes, 0, `${context}: expected 0 unnamed meshes (found ${unnamedMeshes})`);
  assert.equal(unnamedGroups, 0, `${context}: expected 0 unnamed groups (found ${unnamedGroups})`);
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

function assertVertexColorsAndWorldTopCap(mesh: THREE.Mesh, context: string): void {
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
        // Local top-cap linear luminance check
        const localNy = nrmAttr.getY(i);
        if (Number.isFinite(localNy) && localNy > 0.60) {
          assert.ok(
            lum <= TOP_CAP_LUM_LIMIT,
            `${context}: "${mesh.name}"${instanceLabel} local top-cap vertex[${i}] (ny=${localNy.toFixed(3)}) `
            + `linear luminance ${lum.toFixed(4)} exceeds <= ${TOP_CAP_LUM_LIMIT}`,
          );
        }
        // World-space transformed top-cap linear luminance check across all articulated poses!
        if (hasInvertibleMat) {
          _tmpNrm.fromBufferAttribute(nrmAttr, i).applyMatrix3(_tmpNrmMat);
          const nLen = _tmpNrm.length();
          if (nLen > 1e-5) {
            const worldNy = _tmpNrm.y / nLen;
            if (worldNy > 0.60) {
              assert.ok(
                lum <= TOP_CAP_LUM_LIMIT,
                `${context}: "${mesh.name}"${instanceLabel} world-space top-cap vertex[${i}] `
                + `(worldNy=${worldNy.toFixed(3)}) linear luminance ${lum.toFixed(4)} exceeds <= ${TOP_CAP_LUM_LIMIT}`,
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
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Group) {
      assert.ok(
        typeof obj.name === 'string' && obj.name.trim().length > 0,
        `${context}: every THREE.Mesh and THREE.Group must have a non-empty descriptive .name`,
      );
    }
    if (!(obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points)) return;

    if (obj instanceof THREE.Mesh) {
      assertVertexColorsAndWorldTopCap(obj, context);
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
        for (const reqUniform of ['uCoreColor', 'uRimColor', 'uAccentColor'] as const) {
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

function recordNodeRotations(root: THREE.Object3D): Map<string, [number, number, number]> {
  const out = new Map<string, [number, number, number]>();
  let idx = 0;
  root.traverse((obj) => {
    const key = `${idx++}:${obj.name}`;
    out.set(key, [obj.rotation.x, obj.rotation.y, obj.rotation.z]);
  });
  return out;
}

function measureRotationDelta(
  a: Map<string, [number, number, number]>,
  b: Map<string, [number, number, number]>,
  jointThreshold = 0.025,
): { totalL1: number; changedJoints: number } {
  let totalL1 = 0;
  let changedJoints = 0;
  for (const [k, ra] of a.entries()) {
    const rb = b.get(k);
    if (!rb) continue;
    const d = Math.abs(ra[0] - rb[0]) + Math.abs(ra[1] - rb[1]) + Math.abs(ra[2] - rb[2]);
    totalL1 += d;
    if (d > jointThreshold) changedJoints++;
  }
  return { totalL1, changedJoints };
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
// Suite 1 — Static & Runtime AAA Craft Audit + Standalone Rig Factory
// ============================================================================

test('CelestialSummonVfxView: Static & Runtime AAA Craft Audit (Zero BoxGeometry/AdditiveBlending, HDR <= 1.80, 0 Unnamed Meshes/Groups across ALL 8 Pool Slots, World-Space Top-Cap Lum <= 0.65, Standalone createCelestialSummonRig)', () => {
  // 1A. Comment-stripped static source audit on src/render/celestialSummonVfx.ts
  const srcPath = path.resolve(process.cwd(), 'src/render/celestialSummonVfx.ts');
  const srcText = fs.readFileSync(srcPath, 'utf8');
  const codeOnly = srcText
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

  assert.equal(/\bBoxGeometry\b/.test(codeOnly), false, 'celestialSummonVfx.ts must contain ZERO BoxGeometry occurrences');
  assert.equal(/\bBoxBufferGeometry\b/.test(codeOnly), false, 'celestialSummonVfx.ts must contain ZERO BoxBufferGeometry occurrences');
  assert.equal(/\bAdditiveBlending\b/.test(codeOnly), false, 'celestialSummonVfx.ts must contain ZERO AdditiveBlending occurrences');
  assert.match(
    codeOnly,
    /\bNormalBlending\b/,
    'celestialSummonVfx.ts must explicitly enforce THREE.NormalBlending',
  );
  assert.match(
    codeOnly,
    /Math\.pow\(.+?,\s*2\.2\)/,
    'celestialSummonVfx.ts must perform Math.pow(..., 2.2) sRGB-to-linear decoding',
  );
  assert.match(
    codeOnly,
    /rotation\.order\s*=\s*['"]YXZ['"]/,
    'celestialSummonVfx.ts must explicitly set summonPivot.rotation.order = "YXZ"',
  );
  assert.match(
    codeOnly,
    /\bmin\([\s\S]*?vec3\(/,
    'celestialSummonVfx.ts fragment shader must explicitly clamp HDR output via min(..., vec3(...))',
  );

  // 1B. Verify srgbHexToLinear decoding accuracy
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

  // 1C. Verify CELESTIAL_SUMMON_MAX_HDR === 1.8 and all 4 kinds & specs channels <= 1.78
  assert.equal(CELESTIAL_SUMMON_MAX_HDR, 1.8, 'CELESTIAL_SUMMON_MAX_HDR must equal 1.8');
  assert.deepEqual(
    [...CELESTIAL_SUMMON_KINDS],
    [...EXPECTED_KINDS],
    'CELESTIAL_SUMMON_KINDS must contain the exact 4 sculpted celestial summon archetypes',
  );
  assert.equal(CELESTIAL_SUMMON_SPECS.length, 4, 'CELESTIAL_SUMMON_SPECS must contain all 4 specs');
  assert.deepEqual(
    CELESTIAL_SUMMON_SPECS.map((s) => s.key),
    [...EXPECTED_KINDS],
    'CELESTIAL_SUMMON_SPECS keys must match CELESTIAL_SUMMON_KINDS',
  );

  for (const spec of CELESTIAL_SUMMON_SPECS) {
    assert.ok(spec.label.length > 0, `${spec.key}: spec.label must be non-empty`);
    assert.ok(spec.subtitle.length > 0, `${spec.key}: spec.subtitle must be non-empty`);
    assert.ok(spec.defaultDuration >= 1.5, `${spec.key}: defaultDuration must be >= 1.5s`);
    assert.ok(spec.defaultScale > 0, `${spec.key}: defaultScale must be > 0`);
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

  // 1D. Verify standalone createCelestialSummonRig(kind) and createCelestialSummonModel alias
  assert.equal(
    createCelestialSummonModel,
    createCelestialSummonRig,
    'createCelestialSummonModel must be an exact alias for createCelestialSummonRig',
  );

  for (const kind of CELESTIAL_SUMMON_KINDS) {
    const rig = createCelestialSummonRig(kind);
    assert.equal(rig.kind, kind, `${kind}: standalone rig.kind mismatch`);
    assert.equal(rig.spec.key, kind, `${kind}: standalone rig.spec.key mismatch`);
    assert.equal(rig.summonPivot.rotation.order, 'YXZ', `${kind}: standalone rig summonPivot.rotation.order must be 'YXZ'`);
    assertZeroUnnamedNodes(rig.root, `standalone rig (${kind})`);

    const rigMeshes = collectMeshes(rig.root);
    const rigTris = countTriangles(rigMeshes);
    assert.ok(
      rigMeshes.length >= MIN_MESHES_PER_RIG,
      `${kind}: standalone rig must have >= ${MIN_MESHES_PER_RIG} sculpted meshes (got ${rigMeshes.length})`,
    );
    assert.ok(
      rigTris >= MIN_TRIANGLES_PER_RIG,
      `${kind}: standalone rig must have >= ${MIN_TRIANGLES_PER_RIG} sculpted triangles (got ${rigTris})`,
    );
    for (const mesh of rigMeshes) {
      assert.equal(mesh.geometry instanceof THREE.BoxGeometry, false, `standalone ${kind} mesh "${mesh.name}" must never use BoxGeometry`);
      assert.notEqual(mesh.geometry.type, 'BoxGeometry');
      assert.notEqual(mesh.geometry.type, 'BoxBufferGeometry');
    }
    assertAllTransformsFinite(rig.root, `standalone rig (${kind})`);
    assertMaterialsAndHdrAudit(rig.root, `standalone rig (${kind})`);

    // Verify clean idempotent dispose() on standalone rig
    const geosCopy = [...rig.ownedGeos];
    const matsCopy = [...rig.ownedMats];
    assert.ok(geosCopy.length > 0, `${kind}: standalone rig must track ownedGeos`);
    assert.ok(matsCopy.length > 0, `${kind}: standalone rig must track ownedMats`);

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

    rig.dispose();
    const callsAfterFirst = disposeCalls;
    assert.doesNotThrow(() => rig.dispose(), `${kind}: second standalone rig.dispose() must be idempotent`);
    assert.equal(disposedGeos.size, geosCopy.length, `${kind}: standalone dispose() must free all ownedGeos`);
    assert.equal(disposedMats.size, matsCopy.length, `${kind}: standalone dispose() must free all ownedMats`);
    assert.equal(disposeCalls, callsAfterFirst, `${kind}: second standalone rig.dispose() must be a strict no-op`);

    // Sanity check alias creates & disposes cleanly
    const aliasRig = createCelestialSummonModel(kind);
    assert.equal(aliasRig.kind, kind);
    aliasRig.dispose();
  }

  // 1E. Runtime traversal across ALL 8 pre-allocated pooled slots (`2 x 4`)
  const scene = new THREE.Scene();
  const view = new CelestialSummonVfxView(scene);

  assert.equal(view.group.children.length, TOTAL_POOL_SLOTS, `expected ${TOTAL_POOL_SLOTS} pooled slot roots (2 x 4)`);
  assertZeroUnnamedNodes(view.group, 'all 8 pooled slots');

  const allPoolMeshes = collectMeshes(view.group);
  assert.ok(
    allPoolMeshes.length >= TOTAL_POOL_SLOTS * MIN_MESHES_PER_RIG,
    `expected rich pre-allocated sculpted pool (>= ${TOTAL_POOL_SLOTS * MIN_MESHES_PER_RIG} meshes, got ${allPoolMeshes.length})`,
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

  // Verify rich sculpted geometry (>= 24 meshes & >= 1,200 triangles) on EVERY slot of EVERY archetype
  for (const kind of CELESTIAL_SUMMON_KINDS) {
    for (let p = 0; p < POOL_PER_KIND; p++) {
      const slotRoot = getSlotRoot(view, kind, p);
      const { summonPivot } = getSlotHierarchy(slotRoot, kind, p);
      assert.equal(summonPivot.rotation.order, 'YXZ', `${kind}[${p}]: summonPivot.rotation.order must be 'YXZ'`);
      const slotMeshes = collectMeshes(slotRoot);
      const tris = countTriangles(slotMeshes);
      assert.ok(
        slotMeshes.length >= MIN_MESHES_PER_RIG,
        `${kind}[${p}]: expected >= ${MIN_MESHES_PER_RIG} sculpted meshes per slot (got ${slotMeshes.length})`,
      );
      assert.ok(
        tris >= MIN_TRIANGLES_PER_RIG,
        `${kind}[${p}]: expected >= ${MIN_TRIANGLES_PER_RIG} sculpted triangles per slot (got ${tris})`,
      );
      assert.ok(getAuraShaderMaterial(slotRoot, kind) instanceof THREE.ShaderMaterial);
    }
  }

  // Exercise ALL 8 slots simultaneously across anticipation (0.14), strike (0.36), hold (0.56),
  // dissolve (0.86), plus 0xffffff tint override across varied yaw orientations!
  const auditYaws: readonly number[] = [0.0, 0.72, -1.35, 2.48];
  const auditConfigs: Array<{
    label: string;
    initialProgress: number;
    colorHex?: number;
  }> = [
    { label: 'anticipation (0.14, default)', initialProgress: 0.14 },
    { label: 'strike (0.36, default)', initialProgress: 0.36 },
    { label: 'hold (0.56, default)', initialProgress: 0.56 },
    { label: 'dissolve (0.86, default)', initialProgress: 0.86 },
    { label: 'anticipation (0.14, 0xffffff override)', initialProgress: 0.14, colorHex: 0xffffff },
    { label: 'strike (0.36, 0xffffff override)', initialProgress: 0.36, colorHex: 0xffffff },
    { label: 'hold (0.56, 0xffffff override)', initialProgress: 0.56, colorHex: 0xffffff },
    { label: 'dissolve (0.86, 0xffffff override)', initialProgress: 0.86, colorHex: 0xffffff },
  ];

  for (const cfg of auditConfigs) {
    view.clear();
    for (let k = 0; k < CELESTIAL_SUMMON_KINDS.length; k++) {
      const kind = CELESTIAL_SUMMON_KINDS[k];
      for (let p = 0; p < POOL_PER_KIND; p++) {
        const yaw = auditYaws[(k + p) % auditYaws.length];
        const handle = view.spawn(
          kind,
          [k * 10.0, 0, p * 10.0],
          yaw,
          {
            initialProgress: cfg.initialProgress,
            colorHex: cfg.colorHex,
          },
        );
        assert.ok(handle !== null && handle.active, `${cfg.label}: spawn(${kind}, slot ${p}) must activate`);
      }
    }
    assert.equal(view.getActiveCount(), TOTAL_POOL_SLOTS, `${cfg.label}: all 8 pooled slots must be active`);
    assert.equal(view.activeCount(), TOTAL_POOL_SLOTS, `${cfg.label}: activeCount() alias must match getActiveCount()`);
    assertAllTransformsFinite(view.group, cfg.label);
    assertMaterialsAndHdrAudit(view.group, cfg.label);

    if (cfg.initialProgress === 0.36 && cfg.colorHex === undefined) {
      for (const kind of CELESTIAL_SUMMON_KINDS) {
        const slotRoot = getSlotRoot(view, kind, 0);
        const { riftLayer, bodyLayer, wakeLayer } = getSlotHierarchy(slotRoot, kind, 0);
        assert.ok(collectVisibleMeshes(bodyLayer).length >= 6, `${kind}: bodyLayer must render rich visible sculpted geometry at strike`);
        assert.ok(collectMeshes(riftLayer).length >= 1, `${kind}: riftLayer must contain summoning rift geometry`);
        assert.ok(collectMeshes(wakeLayer).length >= 1, `${kind}: wakeLayer must contain spectral wake geometry`);
      }
    }
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Suite 2 — Exact 'YXZ' Forward Aim (0.00° Drift), Strict Ground Clearance
//           (minY >= 0.01 across u in [0, 1]), & Multi-Joint 4-Stage Articulation
// ============================================================================

test('CelestialSummonVfxView: Exact YXZ Forward Aim (0.00 deg Drift), Strict Ground Clearance (minY >= 0.01 across u in [0, 1]), & Multi-Joint 4-Stage Articulation', () => {
  const scene = new THREE.Scene();
  const view = new CelestialSummonVfxView(scene);

  // 2A. Exact 'YXZ' Forward Aim alignment (< 0.01 deg error) for numeric yaw & 3D forward vectors
  const numericYawCases: readonly number[] = [0, Math.PI * 0.25, -Math.PI * 0.5, Math.PI, 2.31, -2.74];
  const vectorForwardCases: Array<{
    name: string;
    input: THREE.Vector3 | readonly [number, number, number] | { readonly x: number; readonly y: number; readonly z: number };
    expectedX: number;
    expectedZ: number;
  }> = [
    { name: 'Vector3 +Z', input: new THREE.Vector3(0, 0, 1), expectedX: 0, expectedZ: 1 },
    { name: 'Vector3 diagonal (+X,+Y,+Z)', input: new THREE.Vector3(0.62, 0.38, 0.78), expectedX: 0.62, expectedZ: 0.78 },
    { name: 'Vector3 rear-left (-X,-Y,-Z)', input: new THREE.Vector3(-0.74, -0.45, -0.52), expectedX: -0.74, expectedZ: -0.52 },
    { name: 'tuple [x,y,z] pure +X', input: [1, 0.25, 0] as const, expectedX: 1, expectedZ: 0 },
    { name: 'tuple [x,y,z] oblique', input: [-0.45, 0.60, 0.89] as const, expectedX: -0.45, expectedZ: 0.89 },
    { name: 'object {x,y,z} pure -Z', input: { x: 0, y: 0.5, z: -1 }, expectedX: 0, expectedZ: -1 },
    { name: 'object {x,y,z} oblique', input: { x: 0.83, y: -0.32, z: -0.55 }, expectedX: 0.83, expectedZ: -0.55 },
  ];

  const assertYawAlignment = (
    kind: CelestialSummonKind,
    expectedYaw: number,
    caseLabel: string,
  ): void => {
    const { root, slotIndex } = findSingleActiveSlot(view, kind);
    const { summonPivot } = getSlotHierarchy(root, kind, slotIndex);
    assert.equal(summonPivot.rotation.order, 'YXZ', `${kind} (${caseLabel}): summonPivot.rotation.order must be 'YXZ'`);

    root.updateMatrixWorld(true);
    _p0.set(0, 0, 0).applyMatrix4(summonPivot.matrixWorld);
    _p1.set(0, 0, 1).applyMatrix4(summonPivot.matrixWorld);
    const worldForward = _p1.sub(_p0).normalize();
    const expectedForward = new THREE.Vector3(Math.sin(expectedYaw), 0, Math.cos(expectedYaw)).normalize();

    const dot = worldForward.dot(expectedForward);
    const clampedDot = Math.max(-1, Math.min(1, dot));
    const angleDeg = (Math.acos(clampedDot) * 180) / Math.PI;
    assert.ok(
      dot > 0.999999 && angleDeg < 0.01,
      `${kind} (${caseLabel}): yaw aim drift ${angleDeg.toFixed(5)} deg `
      + `(dot=${dot.toFixed(8)}, got=[${worldForward.x.toFixed(4)}, ${worldForward.y.toFixed(4)}, ${worldForward.z.toFixed(4)}], `
      + `expected=[${expectedForward.x.toFixed(4)}, ${expectedForward.y.toFixed(4)}, ${expectedForward.z.toFixed(4)}])`,
    );
  };

  for (const kind of CELESTIAL_SUMMON_KINDS) {
    for (const yaw of numericYawCases) {
      view.clear();
      const h = view.spawn(kind, [0, 0, 0], yaw, { initialProgress: 0.36 });
      assert.ok(h !== null && h.active, `${kind} (yaw=${yaw.toFixed(2)}): spawn must activate`);
      assert.ok(Math.abs(h.yaw - yaw) < 1e-6, `${kind}: handle.yaw must match numeric yaw`);
      assertYawAlignment(kind, yaw, `yaw=${yaw.toFixed(2)}`);
    }
    for (const vecCase of vectorForwardCases) {
      view.clear();
      const expectedYaw = Math.atan2(vecCase.expectedX, vecCase.expectedZ);
      const h = view.spawn(kind, [0, 0, 0], vecCase.input, { initialProgress: 0.36 });
      assert.ok(h !== null && h.active, `${kind} (${vecCase.name}): spawn must activate`);
      assert.ok(
        Math.abs(h.yaw - expectedYaw) < 1e-6,
        `${kind} (${vecCase.name}): handle.yaw (${h.yaw}) must match atan2(x, z) (${expectedYaw})`,
      );
      assertYawAlignment(kind, expectedYaw, vecCase.name);
    }
  }

  // 2B. Strict Ground Clearance: minY >= 0.01 for ALL 4 kinds across u in [0.02..0.99] at origin = [0, 0, 0]
  for (const kind of CELESTIAL_SUMMON_KINDS) {
    for (const u of GROUND_SWEEP_US) {
      view.clear();
      const h = view.spawn(kind, [0, 0, 0], [0, 0, 1], { initialProgress: u });
      assert.ok(h !== null && h.active, `${kind} @ u=${u}: spawn must activate`);
      view.update(0, 1.0 + u * 3.0);

      const { root } = findSingleActiveSlot(view, kind);
      assertAllTransformsFinite(root, `${kind} ground clearance sweep @ u=${u}`);

      let overallBox = computeVisibleWorldBox3(root);
      if (overallBox.isEmpty()) {
        overallBox = computeVisibleWorldBox3(root, true);
      }
      assert.equal(overallBox.isEmpty(), false, `${kind} @ u=${u}: world bounding box must be non-empty`);
      assert.ok(
        overallBox.min.y >= MIN_GROUND_CLEARANCE_Y,
        `${kind} @ u=${u}: ground clearance violation (minY=${overallBox.min.y.toFixed(4)}m < ${MIN_GROUND_CLEARANCE_Y}m)`,
      );
    }
  }

  // 2C. Multi-Joint 4-Stage Articulation across ALL 4 archetypes
  const sizeAnt = new THREE.Vector3();
  const sizeStrike = new THREE.Vector3();
  const centerAnt = new THREE.Vector3();
  const centerStrike = new THREE.Vector3();

  for (const kind of CELESTIAL_SUMMON_KINDS) {
    const spec = getSpec(kind);

    // --- Stage 1: Anticipation (u = 0.16) ---
    view.clear();
    const hAnt = view.spawn(kind, [0, 0, 0], 0, { initialProgress: 0.16 });
    assert.ok(hAnt !== null && hAnt.active);
    assert.equal(hAnt.stage, 'anticipation', `${kind} @ u=0.16: stage must be 'anticipation'`);
    view.update(0, 1.25);

    const slotAnt = findSingleActiveSlot(view, kind);
    const { bodyLayer: bodyAnt } = getSlotHierarchy(slotAnt.root, kind, slotAnt.slotIndex);
    const antRotations = recordNodeRotations(bodyAnt);
    const antTransforms = recordLocalTransforms(bodyAnt);
    const boxAnt = computeVisibleWorldBox3(slotAnt.root);
    assert.equal(boxAnt.isEmpty(), false, `${kind} @ anticipation (0.16): visible bounding box must be non-empty`);
    boxAnt.getSize(sizeAnt);
    boxAnt.getCenter(centerAnt);

    // --- Stage 2: Explosive Strike Snap + Overshoot (u = 0.36) ---
    view.clear();
    const hStrike = view.spawn(kind, [0, 0, 0], 0, { initialProgress: 0.36 });
    assert.ok(hStrike !== null && hStrike.active);
    assert.equal(hStrike.stage, 'strike', `${kind} @ u=0.36: stage must be 'strike'`);
    view.update(0, 1.25);

    const slotStrike = findSingleActiveSlot(view, kind);
    const { bodyLayer: bodyStrike } = getSlotHierarchy(slotStrike.root, kind, slotStrike.slotIndex);
    const strikeAuraMat = getAuraShaderMaterial(slotStrike.root, kind);
    assert.equal(
      strikeAuraMat.uniforms.uOpacity.value,
      1,
      `${kind} @ strike (0.36): auraMat uOpacity must equal 1 (got ${strikeAuraMat.uniforms.uOpacity.value})`,
    );

    const strikeRotations = recordNodeRotations(bodyStrike);
    const strikeTransforms = recordLocalTransforms(bodyStrike);
    const boxStrike = computeVisibleWorldBox3(slotStrike.root);
    assert.equal(boxStrike.isEmpty(), false, `${kind} @ strike (0.36): visible bounding box must be non-empty`);
    boxStrike.getSize(sizeStrike);
    boxStrike.getCenter(centerStrike);

    const { totalL1: rotDelta, changedJoints } = measureRotationDelta(antRotations, strikeRotations, 0.02);
    const bodyTransformDelta = arrayL1Delta(antTransforms, strikeTransforms);
    const poseExtentDelta = sizeAnt.distanceTo(sizeStrike) + centerAnt.distanceTo(centerStrike);

    assert.ok(
      changedJoints >= 2,
      `${kind}: expected multi-joint articulation between anticipation (0.16) and strike (0.36) `
      + `(only ${changedJoints} joint(s) rotated > 0.02 rad)`,
    );
    if (kind === 'nightlord_astral_hand') {
      assert.ok(
        changedJoints >= 5,
        `nightlord_astral_hand: expected >= 5 articulated joints (5 multi-phalanx fingers curling from splayed to crushing grasp), got ${changedJoints}`,
      );
    }
    assert.ok(
      rotDelta > 0.25,
      `${kind}: anticipation -> strike joint rotation L1 delta (${rotDelta.toFixed(4)} rad) must exceed 0.25 rad`,
    );
    assert.ok(
      bodyTransformDelta > 0.35,
      `${kind}: anticipation -> strike bodyLayer transform delta (${bodyTransformDelta.toFixed(4)}) must exceed 0.35`,
    );
    assert.ok(
      poseExtentDelta > 0.08,
      `${kind}: anticipation -> strike world bounding-box pose/extent delta (${poseExtentDelta.toFixed(4)}m) must exceed 0.08m`,
    );

    // --- Stage 3: Sustained Apex Hold (u = 0.56) + update(0.12) Live Motion ---
    view.clear();
    const hHold = view.spawn(kind, [0, 0, 0], 0, {
      duration: spec.defaultDuration,
      initialProgress: 0.56,
    });
    assert.ok(hHold !== null && hHold.active);
    assert.equal(hHold.stage, 'hold', `${kind} @ u=0.56: stage must be 'hold'`);

    const slotHold = findSingleActiveSlot(view, kind);
    const { riftLayer: riftHold, bodyLayer: bodyHold, wakeLayer: wakeHold } = getSlotHierarchy(
      slotHold.root,
      kind,
      slotHold.slotIndex,
    );
    const holdAuraMat = getAuraShaderMaterial(slotHold.root, kind);
    assert.equal(
      holdAuraMat.uniforms.uOpacity.value,
      1,
      `${kind} @ hold (0.56): auraMat uOpacity must equal 1`,
    );

    const beforeTime = holdAuraMat.uniforms.uTime.value as number;
    const beforeBody = recordLocalTransforms(bodyHold);
    const beforeRift = recordLocalTransforms(riftHold);
    const beforeWake = recordLocalTransforms(wakeHold);
    const progressBefore = hHold.progress;

    view.update(0.12);
    assertAllTransformsFinite(slotHold.root, `${kind} @ hold + 0.12s`);
    assert.equal(hHold.stage, 'hold', `${kind} @ hold + 0.12s: must remain in 'hold' stage`);
    assert.ok(hHold.progress > progressBefore + 0.01, `${kind} @ hold + 0.12s: progress must advance`);

    const afterTime = holdAuraMat.uniforms.uTime.value as number;
    assert.ok(afterTime > beforeTime + 0.08, `${kind} @ hold + 0.12s: auraMat uTime must advance cleanly`);

    const holdMotionDelta =
      arrayL1Delta(beforeBody, recordLocalTransforms(bodyHold))
      + arrayL1Delta(beforeRift, recordLocalTransforms(riftHold))
      + arrayL1Delta(beforeWake, recordLocalTransforms(wakeHold));
    assert.ok(
      holdMotionDelta > 0.01,
      `${kind} @ hold + 0.12s: secondary motion & pose oscillation must animate cleanly (delta=${holdMotionDelta.toFixed(5)})`,
    );

    // --- Stage 4: Weighted Dissolution (u = 0.88) + Post-Duration Auto-Release ---
    view.clear();
    const dissolveDuration = 2.0;
    const hDissolve = view.spawn(kind, [0, 0, 0], 0, {
      duration: dissolveDuration,
      initialProgress: 0.88,
    });
    assert.ok(hDissolve !== null && hDissolve.active);
    assert.equal(hDissolve.stage, 'dissolve', `${kind} @ u=0.88: stage must be 'dissolve'`);

    const slotDissolve = findSingleActiveSlot(view, kind);
    const dissolveAuraMat = getAuraShaderMaterial(slotDissolve.root, kind);
    const dissolveOpacity = dissolveAuraMat.uniforms.uOpacity.value as number;
    assert.ok(
      dissolveOpacity < 0.70,
      `${kind} @ dissolve (0.88): auraMat uOpacity must fade < 0.70 (got ${dissolveOpacity.toFixed(4)})`,
    );

    // Advance past remaining 12% of duration -> auto-releases cleanly
    advanceTime(view, dissolveDuration * 0.14 + 0.05, 0.05);
    assert.equal(view.getActiveCount(), 0, `${kind}: stepping past duration must auto-release slot (getActiveCount === 0)`);
    assert.equal(hDissolve.active, false, `${kind}: handle.active must become false after auto-release`);
    assert.equal(slotDissolve.root.visible, false, `${kind}: slot root must hide cleanly after auto-release`);
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Suite 3 — Zero-Allocation 8-Slot Pooling (`2 x 4`), `spawn()`, NaN Guards,
//           Oldest-Slot Recycling, `clear()`, & Idempotent `dispose()`
// ============================================================================

test('CelestialSummonVfxView: Zero-Allocation 8-Slot Pooling (2 x 4), spawn(), NaN Guards, Oldest-Slot Recycling, clear(), & Idempotent dispose()', () => {
  const scene = new THREE.Scene();
  const view = new CelestialSummonVfxView(scene);

  assert.equal(scene.children.includes(view.group), true, 'constructor must attach view.group to scene');
  assert.equal(view.getActiveCount(), 0, 'starts with getActiveCount() === 0');
  assert.equal(view.activeCount(), 0, 'starts with activeCount() === 0');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `pooled slot "${child.name}" must start hidden`);
  }

  // Snapshot exact baseline scene-graph & GPU resource sets immediately after construction
  const baseline = snapshotPoolResources(view.group);
  assert.equal(
    baseline.rootChildCount,
    TOTAL_POOL_SLOTS,
    `expected ${TOTAL_POOL_SLOTS} pre-allocated pooled celestial summon roots (4 kinds × ${POOL_PER_KIND} slots)`,
  );
  assert.ok(
    baseline.meshCount >= TOTAL_POOL_SLOTS * MIN_MESHES_PER_RIG,
    `expected rich pre-allocated sculpted pool (got ${baseline.meshCount} meshes)`,
  );
  assert.ok(baseline.geos.size > 0, 'pool must pre-allocate BufferGeometries');
  assert.ok(baseline.mats.size > 0, 'pool must pre-allocate Materials');

  const assertZeroAllocations = (stage: string): void => {
    const now = snapshotPoolResources(view.group);
    assert.equal(now.rootChildCount, baseline.rootChildCount, `${stage}: root child count must remain strictly invariant`);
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

  // 3A. Saturate all 8 slots (2 per kind) exercising Vector3, [x,y,z], and {x,y,z}
  const slotIdsByKind: Record<CelestialSummonKind, number[]> = {
    solar_phoenix_avatar: [],
    glacial_leviathan_coil: [],
    tempest_wyrm_spiral: [],
    nightlord_astral_hand: [],
  };

  for (let k = 0; k < CELESTIAL_SUMMON_KINDS.length; k++) {
    const kind = CELESTIAL_SUMMON_KINDS[k];
    for (let p = 0; p < POOL_PER_KIND; p++) {
      const origin = (k + p) % 3 === 0
        ? new THREE.Vector3(k * 8 - 12, 0, p * 6)
        : (k + p) % 3 === 1
          ? ([k * 8 - 12, 0, p * 6] as const)
          : { x: k * 8 - 12, y: 0, z: p * 6 };
      const forwardOrYaw = p === 0 ? 0.35 * k : new THREE.Vector3(0.3 * k, 0, 1);
      const h = view.spawn(kind, origin, forwardOrYaw, { initialProgress: 0.36 });
      assert.ok(h !== null && h.active, `8-slot saturation spawn(${kind}, ${p}) must succeed`);
      slotIdsByKind[kind].push(h.id);
    }
  }
  assert.equal(view.getActiveCount(), TOTAL_POOL_SLOTS, `8-slot saturation must hit getActiveCount() === ${TOTAL_POOL_SLOTS}`);

  // 3rd spawn of solar_phoenix_avatar recycles oldest slot cleanly without exceeding 8 or allocating
  const recycledSolar = view.spawn(
    'solar_phoenix_avatar',
    new THREE.Vector3(16, 0, -10),
    1.15,
    { initialProgress: 0.36, colorHex: 0xffffff },
  );
  assert.ok(recycledSolar !== null, '3rd solar_phoenix_avatar must succeed by recycling oldest slot');
  assert.equal(
    recycledSolar.id,
    slotIdsByKind.solar_phoenix_avatar[0],
    '3rd solar_phoenix_avatar must recycle oldest slot (slot 0)',
  );
  assert.equal(view.getActiveCount(), TOTAL_POOL_SLOTS, 'getActiveCount() must remain strictly capped at 8');

  const recycledSolarRoot = getSlotRoot(view, 'solar_phoenix_avatar', 0);
  const { summonPivot: recycledSolarPivot } = getSlotHierarchy(recycledSolarRoot, 'solar_phoenix_avatar', 0);
  assert.ok(
    recycledSolarRoot.position.distanceTo(new THREE.Vector3(16, 0, -10)) < 1e-4,
    'recycled slot root must move to new origin (16, 0, -10)',
  );
  assert.ok(
    Math.abs(recycledSolarPivot.rotation.y - 1.15) < 1e-4,
    'recycled slot summonPivot must adopt new yaw (1.15)',
  );

  // 3rd spawn of nightlord_astral_hand recycles oldest slot cleanly
  const recycledNight = view.spawn(
    'nightlord_astral_hand',
    [-14, 0, 12],
    { x: 0, y: 0, z: -1 },
    { initialProgress: 0.52, colorHex: 0xffffff },
  );
  assert.ok(recycledNight !== null, '3rd nightlord_astral_hand must succeed by recycling oldest slot');
  assert.equal(
    recycledNight.id,
    slotIdsByKind.nightlord_astral_hand[0],
    '3rd nightlord_astral_hand must recycle oldest slot (slot 0)',
  );
  assert.equal(view.getActiveCount(), TOTAL_POOL_SLOTS, 'getActiveCount() must remain strictly 8');

  for (let step = 0; step < 4; step++) {
    view.update(0.05);
    assertAllTransformsFinite(view.group, `8-slot saturated update ${step}`);
    assertMaterialsAndHdrAudit(view.group, `8-slot saturated update ${step}`);
  }
  assertZeroAllocations('after 8-slot saturation + oldest-slot recycling + updates');

  // 3B. NaN / Infinity origin & NaN / zero forward vector guards
  view.clear();
  assert.doesNotThrow(() => {
    const a = view.spawn(
      'solar_phoenix_avatar',
      new THREE.Vector3(Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY),
      new THREE.Vector3(Number.NaN, Number.NaN, Number.NaN),
      { initialProgress: 0.36, colorHex: Number.NaN },
    );
    const b = view.spawn(
      'glacial_leviathan_coil',
      [Number.NaN, Number.NEGATIVE_INFINITY, Number.NaN] as const,
      [0, 0, 0] as const,
      { initialProgress: 0.36 },
    );
    const c = view.spawn(
      'tempest_wyrm_spiral',
      { x: Number.POSITIVE_INFINITY, y: Number.NaN, z: Number.NEGATIVE_INFINITY },
      Number.NaN,
      { initialProgress: 0.36 },
    );
    const d = view.spawn(
      'nightlord_astral_hand',
      [0, 0, 0],
      { x: 1e-9, y: 5.0, z: -1e-9 },
      { initialProgress: 0.36 },
    );
    for (const h of [a, b, c, d]) {
      assert.ok(h !== null && h.active, 'NaN/zero-vector guarded spawn must still activate safely');
      assert.equal(h.yaw, 0, 'NaN/zero-vector guarded yaw must fall back cleanly to 0');
    }
  }, 'NaN/Infinity/zero-vector inputs must never throw');

  assertAllTransformsFinite(view.group, 'NaN/zero-vector guarded slots');
  for (const kind of CELESTIAL_SUMMON_KINDS) {
    const slot = findSingleActiveSlot(view, kind);
    const { summonPivot } = getSlotHierarchy(slot.root, kind, slot.slotIndex);
    slot.root.updateMatrixWorld(true);
    _p0.set(0, 0, 0).applyMatrix4(summonPivot.matrixWorld);
    _p1.set(0, 0, 1).applyMatrix4(summonPivot.matrixWorld);
    const fwd = _p1.sub(_p0).normalize();
    assert.ok(
      fwd.dot(new THREE.Vector3(0, 0, 1)) > 0.9999,
      `${kind}: NaN/zero forward must fall back cleanly to +Z (got [${fwd.x.toFixed(3)}, ${fwd.y.toFixed(3)}, ${fwd.z.toFixed(3)}])`,
    );
    const box = computeVisibleWorldBox3(slot.root);
    assert.equal(box.isEmpty(), false, `${kind} NaN guard: must render finite visible geometry`);
    assert.ok(
      box.min.y >= MIN_GROUND_CLEARANCE_Y,
      `${kind} NaN guard: minY (${box.min.y.toFixed(4)}) must stay >= ${MIN_GROUND_CLEARANCE_Y}`,
    );
  }
  assertZeroAllocations('after NaN/zero-vector guard checks');

  // 3C. clear() hides all 8 slots & resets getActiveCount() to 0
  view.clear();
  assert.equal(view.getActiveCount(), 0, 'clear() must reset getActiveCount() to 0');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `clear() must hide pooled slot "${child.name}"`);
  }
  assertZeroAllocations('after clear()');

  // 3D. Instrumented single-pass dispose(), idempotent double dispose(), & post-dispose safety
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

  // Post-dispose API calls must be safe no-ops and spawn() must return null
  assert.equal(
    view.spawn('solar_phoenix_avatar', new THREE.Vector3(0, 0, 0), 0),
    null,
    'spawn() after dispose() must return null',
  );
  assert.equal(
    view.spawn('nightlord_astral_hand', [0, 0, 0], [0, 0, 1], { colorHex: 0xffffff, initialProgress: 0.36 }),
    null,
    'spawn() with opts after dispose() must return null',
  );
  assert.doesNotThrow(() => view.update(0.05), 'update() after dispose() must not throw');
  assert.doesNotThrow(() => view.clear(), 'clear() after dispose() must not throw');
  assert.equal(view.getActiveCount(), 0, 'getActiveCount() remains 0 after post-dispose calls');
  assert.equal(scene.children.length, 0, 'scene.children remains empty after post-dispose calls');
});
