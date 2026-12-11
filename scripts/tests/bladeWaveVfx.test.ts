// Milestone B29: Unit tests for Pooled, Zero-Allocation Sculpted 3D Elemental Blade-Wave
// Crescents, Moonlight Arcs & Boss Destined-Cleave Projectiles (`src/render/bladeWaveVfx.ts`).
// 1. Static & Runtime AAA Craft Audit (zero BoxGeometry/BoxBufferGeometry, zero AdditiveBlending,
//    explicit NormalBlending, Math.pow(..., 2.2) sRGB-to-linear decoding, sharp pow(1.0 - ndv, 2.8)
//    Fresnel, rotation.order = 'YXZ', BLADE_WAVE_MAX_HDR === 1.8, all 4 specs channels <= 1.78,
//    MeshBasicMaterial & ShaderMaterial HDR <= 1.801, ShaderMaterial transparent/depthWrite/NormalBlending,
//    0 unnamed meshes across all 16 slots, shadedMat vertex colors <= 0.90 & world-space top-cap
//    linear luminance <= 0.651 across all yaw/pitch/roll orientations, and >= 18 sculpted meshes
//    & >= 800 triangles per slot)
// 2. Exact 'YXZ' Aim Alignment (0.00 deg drift across arbitrary 3D directions & rolls),
//    Floor Clearance (minY >= 0.015 from y = 1.1m across [0.04..0.96], including vertical
//    nightlord_destined_cleave during 1.24x impact flare), & 3-Stage Flight Choreography
//    (Draw-Release Overshoot -> High-Speed Cutting Flight -> Impact Burst & Dissolve + Auto-Release)
// 3. Zero-Allocation 16-Slot Pooling (`4 x 4`), `spawnWave()` + `syncWaves()`, NaN/Zero-Dir Guards,
//    Oldest-Slot Recycling, `clear()`, & Idempotent `dispose()`
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  BLADE_WAVE_KINDS,
  BLADE_WAVE_MAX_HDR,
  BLADE_WAVE_SPECS,
  BladeWaveVfxView,
  srgbHexToLinear,
  type BladeWaveEntry,
  type BladeWaveKind,
  type BladeWaveSpec,
} from '../../src/render/bladeWaveVfx';

const EXPECTED_KINDS: readonly BladeWaveKind[] = [
  'solar_dawn_wave',
  'glacial_moonlight_arc',
  'tempest_gale_crescent',
  'nightlord_destined_cleave',
];

const POOL_PER_KIND = 4;
const TOTAL_POOL_SLOTS = EXPECTED_KINDS.length * POOL_PER_KIND;
const SPEC_HDR_LIMIT = 1.78 + 1e-6;
const RUNTIME_HDR_LIMIT = 1.801;
const VERTEX_COLOR_LIMIT = 0.9001;
const TOP_CAP_LUM_LIMIT = 0.651;
const MIN_FLOOR_CLEARANCE_Y = 0.015;
const MIN_MESHES_PER_SLOT = 18;
const MIN_TRIANGLES_PER_SLOT = 800;

const FLOOR_SWEEP_US: readonly number[] = [0.04, 0.12, 0.42, 0.72, 0.86, 0.96];

const SPEC_BY_KIND = new Map<BladeWaveKind, BladeWaveSpec>(
  BLADE_WAVE_SPECS.map((s) => [s.key, s]),
);

function getSpec(kind: BladeWaveKind): BladeWaveSpec {
  const spec = SPEC_BY_KIND.get(kind);
  assert.ok(spec, `BLADE_WAVE_SPECS missing spec for "${kind}"`);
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

function getSlotRoot(view: BladeWaveVfxView, kind: BladeWaveKind, slotIndex = 0): THREE.Group {
  const root = view.group.getObjectByName(`blade_wave_${kind}_${slotIndex}`);
  assert.ok(root instanceof THREE.Group, `missing pooled slot root "blade_wave_${kind}_${slotIndex}"`);
  return root;
}

function findSingleActiveSlot(view: BladeWaveVfxView, kind: BladeWaveKind): { root: THREE.Group; slotIndex: number } {
  const prefix = `blade_wave_${kind}_`;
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

function getSlotHierarchy(slotRoot: THREE.Group, kind: BladeWaveKind, slotIndex: number): {
  wavePivot: THREE.Group;
  coreLayer: THREE.Group;
  accentLayer: THREE.Group;
  wakeLayer: THREE.Group;
  groundLayer: THREE.Group;
} {
  const wavePivot = slotRoot.getObjectByName(`${kind}_wave_pivot_${slotIndex}`);
  const coreLayer = slotRoot.getObjectByName(`${kind}_core_layer_${slotIndex}`);
  const accentLayer = slotRoot.getObjectByName(`${kind}_accent_layer_${slotIndex}`);
  const wakeLayer = slotRoot.getObjectByName(`${kind}_wake_layer_${slotIndex}`);
  const groundLayer = slotRoot.getObjectByName(`${kind}_ground_layer_${slotIndex}`);
  assert.ok(wavePivot instanceof THREE.Group, `missing wavePivot for ${slotRoot.name}`);
  assert.ok(coreLayer instanceof THREE.Group, `missing coreLayer for ${slotRoot.name}`);
  assert.ok(accentLayer instanceof THREE.Group, `missing accentLayer for ${slotRoot.name}`);
  assert.ok(wakeLayer instanceof THREE.Group, `missing wakeLayer for ${slotRoot.name}`);
  assert.ok(groundLayer instanceof THREE.Group, `missing groundLayer for ${slotRoot.name}`);
  return { wavePivot, coreLayer, accentLayer, wakeLayer, groundLayer };
}

function getWaveShaderMaterial(slotRoot: THREE.Group, kind: BladeWaveKind): THREE.ShaderMaterial {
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
  assert.ok(found, `${kind}: missing blade-wave Fresnel ShaderMaterial on slot "${slotRoot.name}"`);
  return found;
}

function advanceTime(view: BladeWaveVfxView, totalDt: number, stepDt = 0.05): void {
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
        // World-space transformed top-cap check across all yaw/pitch/roll orientations!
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
    if (!(obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points)) return;

    if (obj instanceof THREE.Mesh) {
      assert.ok(
        typeof obj.name === 'string' && obj.name.trim().length > 0,
        `${context}: every child THREE.Mesh must have a non-empty descriptive .name`,
      );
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
        for (const reqUniform of ['uCoreColor', 'uEdgeColor', 'uFlameColor'] as const) {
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
// Suite 1 — Static & Runtime AAA Craft Audit
// ============================================================================

test('BladeWaveVfxView: Static & Runtime AAA Craft Audit (Zero BoxGeometry/AdditiveBlending, HDR <= 1.80, 0 Unnamed Meshes across 16 Slots, World-Space Top-Cap Lum <= 0.65, Sharp pow(1.0 - ndv, 2.8) Fresnel, Rich Sculpted Geometry)', () => {
  // 1A. Comment-stripped static source audit on src/render/bladeWaveVfx.ts
  const srcPath = path.resolve(process.cwd(), 'src/render/bladeWaveVfx.ts');
  const srcText = fs.readFileSync(srcPath, 'utf8');
  const codeOnly = srcText
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

  assert.equal(/\bBoxGeometry\b/.test(codeOnly), false, 'bladeWaveVfx.ts must contain ZERO BoxGeometry occurrences');
  assert.equal(/\bBoxBufferGeometry\b/.test(codeOnly), false, 'bladeWaveVfx.ts must contain ZERO BoxBufferGeometry occurrences');
  assert.equal(/\bAdditiveBlending\b/.test(codeOnly), false, 'bladeWaveVfx.ts must contain ZERO AdditiveBlending occurrences');
  assert.match(
    codeOnly,
    /\bNormalBlending\b/,
    'bladeWaveVfx.ts must explicitly enforce THREE.NormalBlending',
  );
  assert.match(
    codeOnly,
    /Math\.pow\(.+?,\s*2\.2\)/,
    'bladeWaveVfx.ts must perform Math.pow(..., 2.2) sRGB-to-linear decoding',
  );
  assert.match(
    codeOnly,
    /pow\(\s*1\.0\s*-\s*ndv\s*,\s*2\.8\s*\)/,
    'bladeWaveVfx.ts must use sharp Fresnel pow(1.0 - ndv, 2.8)',
  );
  assert.match(
    codeOnly,
    /rotation\.order\s*=\s*['"]YXZ['"]/,
    'bladeWaveVfx.ts must explicitly set wavePivot.rotation.order = "YXZ"',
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

  // 1C. Verify BLADE_WAVE_MAX_HDR === 1.8 and all 4 kinds & specs channels <= 1.78
  assert.equal(BLADE_WAVE_MAX_HDR, 1.8, 'BLADE_WAVE_MAX_HDR must equal 1.8');
  assert.deepEqual(
    [...BLADE_WAVE_KINDS],
    [...EXPECTED_KINDS],
    'BLADE_WAVE_KINDS must contain the exact 4 elemental blade-wave archetypes',
  );
  assert.equal(BLADE_WAVE_SPECS.length, 4, 'BLADE_WAVE_SPECS must contain all 4 specs');
  assert.deepEqual(
    BLADE_WAVE_SPECS.map((s) => s.key),
    [...EXPECTED_KINDS],
    'BLADE_WAVE_SPECS keys must match BLADE_WAVE_KINDS',
  );

  for (const spec of BLADE_WAVE_SPECS) {
    assert.ok(spec.label.length > 0, `${spec.key}: spec.label must be non-empty`);
    assert.ok(spec.subtitle.length > 0, `${spec.key}: spec.subtitle must be non-empty`);
    assert.ok(spec.defaultSpeed > 5.0, `${spec.key}: defaultSpeed must represent fast traveling blade-wave`);
    assert.ok(spec.defaultDuration >= 1.0, `${spec.key}: defaultDuration must be >= 1.0s`);
    for (const ch of [
      ...spec.primaryHdr,
      ...spec.secondaryHdr,
      ...spec.bladeCoreRgb,
      ...spec.darkCoreRgb,
    ]) {
      assert.ok(
        Number.isFinite(ch) && ch >= 0 && ch <= SPEC_HDR_LIMIT,
        `${spec.key}: spec RGB/HDR channel ${ch} must stay strictly in [0..1.78]`,
      );
    }
  }

  // 1D. Runtime traversal across ALL 16 pre-allocated pooled slots
  const scene = new THREE.Scene();
  const view = new BladeWaveVfxView(scene);

  assert.equal(view.group.children.length, TOTAL_POOL_SLOTS, `expected ${TOTAL_POOL_SLOTS} pooled slot roots (4 x 4)`);

  const allPoolMeshes = collectMeshes(view.group);
  assert.ok(
    allPoolMeshes.length >= TOTAL_POOL_SLOTS * MIN_MESHES_PER_SLOT,
    `expected rich pre-allocated sculpted pool (>= ${TOTAL_POOL_SLOTS * MIN_MESHES_PER_SLOT} meshes, got ${allPoolMeshes.length})`,
  );

  let unnamedCount = 0;
  for (const mesh of allPoolMeshes) {
    if (typeof mesh.name !== 'string' || mesh.name.trim().length === 0) {
      unnamedCount++;
    }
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
  assert.equal(unnamedCount, 0, `expected 0 unnamed meshes across all 16 slots (found ${unnamedCount})`);

  // Verify rich sculpted geometry (>= 18 meshes & >= 800 triangles) on EVERY slot of EVERY archetype
  for (const kind of BLADE_WAVE_KINDS) {
    for (let p = 0; p < POOL_PER_KIND; p++) {
      const slotRoot = getSlotRoot(view, kind, p);
      const { wavePivot } = getSlotHierarchy(slotRoot, kind, p);
      assert.equal(wavePivot.rotation.order, 'YXZ', `${kind}[${p}]: wavePivot.rotation.order must be 'YXZ'`);
      const slotMeshes = collectMeshes(slotRoot);
      const tris = countTriangles(slotMeshes);
      assert.ok(
        slotMeshes.length >= MIN_MESHES_PER_SLOT,
        `${kind}[${p}]: expected >= ${MIN_MESHES_PER_SLOT} sculpted meshes per slot (got ${slotMeshes.length})`,
      );
      assert.ok(
        tris >= MIN_TRIANGLES_PER_SLOT,
        `${kind}[${p}]: expected >= ${MIN_TRIANGLES_PER_SLOT} sculpted triangles per slot (got ${tris})`,
      );
      assert.ok(getWaveShaderMaterial(slotRoot, kind) instanceof THREE.ShaderMaterial);
    }
  }

  // Exercise ALL 16 slots simultaneously across release (0.07), flight (0.44), impact (0.88),
  // plus 0xffffff tint override and varied yaw/pitch/roll orientations!
  const orientationDirs: readonly [number, number, number][] = [
    [0, 0, 1],
    [0.65, 0.32, 0.69],
    [-0.50, -0.45, -0.74],
    [0.25, 0.72, -0.65],
  ];
  const orientationRolls: readonly number[] = [0.0, 0.44, 1.34, Math.PI * 0.5];

  const auditConfigs: Array<{
    label: string;
    initialProgress: number;
    colorHex?: number;
  }> = [
    { label: 'release (0.07, default)', initialProgress: 0.07 },
    { label: 'flight (0.44, default)', initialProgress: 0.44 },
    { label: 'impact (0.88, default)', initialProgress: 0.88 },
    { label: 'release (0.07, 0xffffff override)', initialProgress: 0.07, colorHex: 0xffffff },
    { label: 'flight (0.44, 0xffffff override)', initialProgress: 0.44, colorHex: 0xffffff },
    { label: 'impact (0.88, 0xffffff override)', initialProgress: 0.88, colorHex: 0xffffff },
  ];

  for (const cfg of auditConfigs) {
    view.clear();
    for (let k = 0; k < BLADE_WAVE_KINDS.length; k++) {
      const kind = BLADE_WAVE_KINDS[k];
      for (let p = 0; p < POOL_PER_KIND; p++) {
        const dir = orientationDirs[(k + p) % orientationDirs.length];
        const roll = orientationRolls[(k + p) % orientationRolls.length];
        const handle = view.spawnWave(
          kind,
          [k * 8.0, 1.15, p * 8.0],
          dir,
          {
            roll,
            initialProgress: cfg.initialProgress,
            colorHex: cfg.colorHex,
          },
        );
        assert.ok(handle !== null && handle.active, `${cfg.label}: spawnWave(${kind}, slot ${p}) must activate`);
      }
    }
    assert.equal(view.activeCount(), TOTAL_POOL_SLOTS, `${cfg.label}: all 16 pooled slots must be active`);
    assertAllTransformsFinite(view.group, cfg.label);
    assertMaterialsAndHdrAudit(view.group, cfg.label);

    if (cfg.initialProgress === 0.44 && cfg.colorHex === undefined) {
      for (const kind of BLADE_WAVE_KINDS) {
        const slotRoot = getSlotRoot(view, kind, 0);
        const { wavePivot, coreLayer, groundLayer } = getSlotHierarchy(slotRoot, kind, 0);
        assert.ok(collectVisibleMeshes(coreLayer).length >= 1, `${kind}: coreLayer must render visible meshes at flight`);
        assert.ok(collectVisibleMeshes(wavePivot).length >= 4, `${kind}: wavePivot must render rich visible sculpted geometry at flight`);
        assert.ok(collectVisibleMeshes(groundLayer).length >= 1, `${kind}: groundLayer must render visible ground wake/rend at flight`);
      }
    }
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Suite 2 — Exact 'YXZ' Aim Alignment (0.00° Drift!), Floor Clearance
//           (minY >= 0.015 from y = 1.1m), & 3-Stage Flight Choreography
// ============================================================================

test('BladeWaveVfxView: Exact YXZ Aim Alignment (0.00 deg Drift), Floor Clearance (minY >= 0.015 from y = 1.1m), & 3-Stage Flight Choreography', () => {
  const scene = new THREE.Scene();
  const view = new BladeWaveVfxView(scene);

  // 2A. Exact 'YXZ' Aim Alignment across arbitrary 3D normalized directions & arbitrary roll values
  const testDirections: Array<{ name: string; dir: THREE.Vector3 }> = [
    { name: 'forward +Z', dir: new THREE.Vector3(0, 0, 1) },
    { name: 'backward -Z', dir: new THREE.Vector3(0, 0, -1) },
    { name: 'diagonal yaw+pitch (+X,+Y,+Z)', dir: new THREE.Vector3(0.62, 0.34, 0.71).normalize() },
    { name: 'pitched upward (-X,+Y,-Z)', dir: new THREE.Vector3(-0.32, 0.74, -0.59).normalize() },
    { name: 'pitched downward (+X,-Y,-Z)', dir: new THREE.Vector3(0.48, -0.58, -0.66).normalize() },
    { name: 'pure +X', dir: new THREE.Vector3(1, 0, 0) },
    { name: 'pure -X pitched down', dir: new THREE.Vector3(-0.85, -0.35, 0.39).normalize() },
  ];
  const testRolls: readonly number[] = [0, 0.44, 1.34, Math.PI / 2];

  for (const kind of BLADE_WAVE_KINDS) {
    for (const dCase of testDirections) {
      for (const roll of testRolls) {
        view.clear();
        const handle = view.spawnWave(kind, [0, 1.5, 0], dCase.dir, {
          roll,
          initialProgress: 0.42,
        });
        assert.ok(handle !== null && handle.active, `${kind} (${dCase.name}, roll=${roll}): spawnWave must activate`);

        const { root, slotIndex } = findSingleActiveSlot(view, kind);
        const { wavePivot } = getSlotHierarchy(root, kind, slotIndex);
        assert.equal(wavePivot.rotation.order, 'YXZ', `${kind}: wavePivot.rotation.order must remain 'YXZ'`);

        root.updateMatrixWorld(true);
        _p0.set(0, 0, 0).applyMatrix4(wavePivot.matrixWorld);
        _p1.set(0, 0, 1).applyMatrix4(wavePivot.matrixWorld);
        const worldForward = _p1.sub(_p0).normalize();

        const dot = worldForward.dot(dCase.dir);
        const clampedDot = Math.max(-1, Math.min(1, dot));
        const angleDeg = (Math.acos(clampedDot) * 180) / Math.PI;

        assert.ok(
          dot > 0.999999 && angleDeg < 0.01,
          `${kind} (${dCase.name}, roll=${roll.toFixed(2)}): aim alignment drift ${angleDeg.toFixed(5)} deg `
          + `(dot=${dot.toFixed(8)}, got=[${worldForward.x.toFixed(4)}, ${worldForward.y.toFixed(4)}, ${worldForward.z.toFixed(4)}], `
          + `expected=[${dCase.dir.x.toFixed(4)}, ${dCase.dir.y.toFixed(4)}, ${dCase.dir.z.toFixed(4)}])`,
        );
      }
    }
  }

  // 2B. Floor Clearance: minY >= 0.015 for ALL 4 kinds launched from origin = [0, 1.1, 0]
  //     along horizontal +Z across [0.04, 0.12, 0.42, 0.72, 0.86, 0.96]
  //     (explicitly including vertical nightlord_destined_cleave during 1.24x impact flare!)
  for (const kind of BLADE_WAVE_KINDS) {
    for (const u of FLOOR_SWEEP_US) {
      view.clear();
      const handle = view.spawnWave(kind, [0, 1.1, 0], [0, 0, 1], { initialProgress: u });
      assert.ok(handle !== null && handle.active, `${kind} @ u=${u}: spawnWave must activate`);
      view.update(0, 1.0 + u * 2.0);

      const { root, slotIndex } = findSingleActiveSlot(view, kind);
      const { groundLayer } = getSlotHierarchy(root, kind, slotIndex);
      assertAllTransformsFinite(root, `${kind} floor sweep @ u=${u}`);

      let overallBox = computeVisibleWorldBox3(root);
      if (overallBox.isEmpty()) {
        overallBox = computeVisibleWorldBox3(root, true);
      }
      assert.equal(overallBox.isEmpty(), false, `${kind} @ u=${u}: world bounding box must be non-empty`);
      assert.ok(
        overallBox.min.y >= MIN_FLOOR_CLEARANCE_Y,
        `${kind} @ u=${u}: floor clearance violation (minY=${overallBox.min.y.toFixed(4)}m < ${MIN_FLOOR_CLEARANCE_Y}m)`,
      );

      const groundBox = computeVisibleWorldBox3(groundLayer, true);
      if (!groundBox.isEmpty()) {
        assert.ok(
          groundBox.min.y >= MIN_FLOOR_CLEARANCE_Y,
          `${kind} @ u=${u}: groundLayer floor clearance violation (minY=${groundBox.min.y.toFixed(4)}m < ${MIN_FLOOR_CLEARANCE_Y}m)`,
        );
      }
    }
  }

  // 2C. 3-Stage Flight Choreography across ALL 4 archetypes
  const flightOrigin = new THREE.Vector3(1.5, 1.15, -2.0);
  const flightDir = new THREE.Vector3(0.55, 0.12, 0.826).normalize();

  for (const kind of BLADE_WAVE_KINDS) {
    const spec = getSpec(kind);

    // --- Stage 1: Draw-Release Overshoot (0.00..0.14) ---
    view.clear();
    const hStart = view.spawnWave(kind, [0, 1.15, 0], [0, 0, 1], { initialProgress: 0.0 });
    assert.ok(hStart !== null && hStart.active);
    assert.equal(hStart.stage, 'release', `${kind} @ u=0.0: stage must be 'release'`);
    const slotStart = findSingleActiveSlot(view, kind);
    const { wavePivot: pivotStart } = getSlotHierarchy(slotStart.root, kind, slotStart.slotIndex);
    assert.ok(
      Math.abs(pivotStart.scale.x - 0.35) < 0.02,
      `${kind} @ u=0.0: release scale must start near 0.35x (got ${pivotStart.scale.x.toFixed(4)})`,
    );

    view.clear();
    const hEarly = view.spawnWave(kind, [0, 1.15, 0], [0, 0, 1], { initialProgress: 0.005 });
    assert.ok(hEarly !== null && hEarly.active);
    assert.equal(hEarly.stage, 'release', `${kind} @ u=0.005: stage must be 'release'`);
    const slotEarly = findSingleActiveSlot(view, kind);
    const { wavePivot: pivotEarly } = getSlotHierarchy(slotEarly.root, kind, slotEarly.slotIndex);
    const scaleEarly = pivotEarly.scale.x;
    assert.ok(
      scaleEarly >= 0.35 && scaleEarly <= 0.55,
      `${kind} @ u=0.005: release scale must be expanding from ~0.35x (got ${scaleEarly.toFixed(4)})`,
    );

    view.clear();
    const hPeak = view.spawnWave(kind, [0, 1.15, 0], [0, 0, 1], { initialProgress: 0.11 });
    assert.ok(hPeak !== null && hPeak.active);
    assert.equal(hPeak.stage, 'release', `${kind} @ u=0.11: stage must be 'release'`);
    const slotPeak = findSingleActiveSlot(view, kind);
    const { wavePivot: pivotPeak } = getSlotHierarchy(slotPeak.root, kind, slotPeak.slotIndex);
    const scalePeak = pivotPeak.scale.x;
    assert.ok(
      scalePeak > 1.08,
      `${kind} @ u=0.11: release snap must overshoot > 1.08x (got ${scalePeak.toFixed(4)})`,
    );
    assert.ok(
      scalePeak > scaleEarly * 2.0,
      `${kind}: release scale must expand explosively from u=0.005 (${scaleEarly.toFixed(3)}) to u=0.11 (${scalePeak.toFixed(3)})`,
    );

    // --- Stage 2: High-Speed Cutting Flight (0.14..0.78) ---
    view.clear();
    const flightDuration = spec.defaultDuration;
    const flightSpeed = spec.defaultSpeed;
    const initU = 0.42;
    const hFlight = view.spawnWave(kind, flightOrigin, flightDir, {
      speed: flightSpeed,
      duration: flightDuration,
      initialProgress: initU,
    });
    assert.ok(hFlight !== null && hFlight.active);
    assert.equal(hFlight.stage, 'flight', `${kind} @ u=0.42: stage must be 'flight'`);

    const slotFlight = findSingleActiveSlot(view, kind);
    const { coreLayer, accentLayer, wakeLayer } = getSlotHierarchy(slotFlight.root, kind, slotFlight.slotIndex);
    const waveMat = getWaveShaderMaterial(slotFlight.root, kind);

    assert.equal(
      waveMat.uniforms.uOpacity.value,
      1,
      `${kind} @ flight (0.42): waveMat.uniforms.uOpacity must equal 1 (got ${waveMat.uniforms.uOpacity.value})`,
    );

    const expectedAge0 = initU * flightDuration;
    const expectedPos0 = flightOrigin.clone().addScaledVector(flightDir, flightSpeed * expectedAge0);
    assert.ok(
      slotFlight.root.position.distanceTo(expectedPos0) < 1e-3,
      `${kind} @ flight (0.42): position must match origin + dir * speed * age within 1e-3 `
      + `(got [${slotFlight.root.position.x.toFixed(4)}, ${slotFlight.root.position.y.toFixed(4)}, ${slotFlight.root.position.z.toFixed(4)}], `
      + `expected [${expectedPos0.x.toFixed(4)}, ${expectedPos0.y.toFixed(4)}, ${expectedPos0.z.toFixed(4)}])`,
    );
    assert.ok(
      Math.abs(hFlight.distanceTraveled - flightSpeed * expectedAge0) < 1e-3,
      `${kind} @ flight (0.42): distanceTraveled must equal speed * age`,
    );

    const beforeWake = recordLocalTransforms(wakeLayer);
    const beforeAccent = recordLocalTransforms(accentLayer);
    const beforeCore = recordLocalTransforms(coreLayer);
    const beforeTime = waveMat.uniforms.uTime.value as number;

    const dtStep = 0.08;
    view.update(dtStep);
    assertAllTransformsFinite(slotFlight.root, `${kind} @ flight + 0.08s`);

    const expectedAge1 = expectedAge0 + dtStep;
    const expectedPos1 = flightOrigin.clone().addScaledVector(flightDir, flightSpeed * expectedAge1);
    assert.ok(
      slotFlight.root.position.distanceTo(expectedPos1) < 1e-3,
      `${kind} @ flight + 0.08s: position must advance along origin + dir * speed * age within 1e-3`,
    );
    assert.ok(
      Math.abs(hFlight.distanceTraveled - flightSpeed * expectedAge1) < 1e-3,
      `${kind} @ flight + 0.08s: distanceTraveled must advance cleanly`,
    );

    const afterWake = recordLocalTransforms(wakeLayer);
    const afterAccent = recordLocalTransforms(accentLayer);
    const afterCore = recordLocalTransforms(coreLayer);
    const afterTime = waveMat.uniforms.uTime.value as number;

    assert.ok(
      afterTime > beforeTime + 0.05,
      `${kind} @ flight + 0.08s: blade-wave shader uTime must advance cleanly`,
    );
    const wakeDelta = arrayL1Delta(beforeWake, afterWake);
    const accentDelta = arrayL1Delta(beforeAccent, afterAccent);
    const coreDelta = arrayL1Delta(beforeCore, afterCore);
    assert.ok(
      wakeDelta > 0.002 || accentDelta > 0.002 || coreDelta > 0.002,
      `${kind} @ flight + 0.08s: wake motes/splinters/streamers must animate cleanly `
      + `(deltas: wake=${wakeDelta.toFixed(5)}, accent=${accentDelta.toFixed(5)}, core=${coreDelta.toFixed(5)})`,
    );

    // --- Stage 3: Impact Burst & Dissolve (0.78..1.00) + Auto-Release ---
    view.clear();
    const impactDuration = 1.5;
    const hImpact = view.spawnWave(kind, [0, 1.15, 0], [0, 0, 1], {
      duration: impactDuration,
      initialProgress: 0.92,
    });
    assert.ok(hImpact !== null && hImpact.active);
    assert.equal(hImpact.stage, 'impact', `${kind} @ u=0.92: stage must be 'impact'`);

    const slotImpact = findSingleActiveSlot(view, kind);
    const { wavePivot: pivotImpact } = getSlotHierarchy(slotImpact.root, kind, slotImpact.slotIndex);
    const impactMat = getWaveShaderMaterial(slotImpact.root, kind);
    const impactOpacity = impactMat.uniforms.uOpacity.value as number;

    assert.ok(
      pivotImpact.scale.x > 1.08 && pivotImpact.scale.z > 1.08,
      `${kind} @ impact (0.92): radial spanScale must flare > 1.08 `
      + `(got x=${pivotImpact.scale.x.toFixed(4)}, z=${pivotImpact.scale.z.toFixed(4)})`,
    );
    assert.ok(
      pivotImpact.scale.y < 0.6,
      `${kind} @ impact (0.92): thickness thickScale must taper thin < 0.6 (got ${pivotImpact.scale.y.toFixed(4)})`,
    );
    assert.ok(
      impactOpacity < 0.5,
      `${kind} @ impact (0.92): uOpacity must collapse < 0.5 (got ${impactOpacity.toFixed(4)})`,
    );

    // Advance past remaining 8% of duration -> auto-releases cleanly
    advanceTime(view, impactDuration * 0.10 + 0.06, 0.05);
    assert.equal(view.activeCount(), 0, `${kind}: stepping past duration must auto-release slot (activeCount === 0)`);
    assert.equal(hImpact.active, false, `${kind}: handle.active must become false after auto-release`);
    assert.equal(slotImpact.root.visible, false, `${kind}: slot root must hide cleanly after auto-release`);
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Suite 3 — Zero-Allocation 16-Slot Pooling (`4 x 4`), `spawnWave()` +
//           `syncWaves()`, NaN/Zero-Dir Guards, Oldest-Slot Recycling,
//           `clear()`, & Idempotent `dispose()`
// ============================================================================

test('BladeWaveVfxView: Zero-Allocation 16-Slot Pooling (4 x 4), spawnWave() + syncWaves(), NaN/Zero-Dir Guards, Oldest-Slot Recycling, clear(), & Idempotent dispose()', () => {
  const scene = new THREE.Scene();
  const view = new BladeWaveVfxView(scene);

  assert.equal(scene.children.includes(view.group), true, 'constructor must attach view.group to scene');
  assert.equal(view.activeCount(), 0, 'starts with activeCount() === 0');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `pooled slot "${child.name}" must start hidden`);
  }

  // Snapshot exact baseline scene-graph & GPU resource sets immediately after construction
  const baseline = snapshotPoolResources(view.group);
  assert.equal(
    baseline.rootChildCount,
    TOTAL_POOL_SLOTS,
    `expected ${TOTAL_POOL_SLOTS} pre-allocated pooled blade-wave roots (4 kinds × ${POOL_PER_KIND} slots)`,
  );
  assert.ok(
    baseline.meshCount >= TOTAL_POOL_SLOTS * MIN_MESHES_PER_SLOT,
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

  // 3A. Saturate all 16 slots (4 per kind) exercising Vector3, [x,y,z], and {x,y,z}
  const slotIdsByKind: Record<BladeWaveKind, number[]> = {
    solar_dawn_wave: [],
    glacial_moonlight_arc: [],
    tempest_gale_crescent: [],
    nightlord_destined_cleave: [],
  };

  for (let k = 0; k < BLADE_WAVE_KINDS.length; k++) {
    const kind = BLADE_WAVE_KINDS[k];
    for (let p = 0; p < POOL_PER_KIND; p++) {
      const origin = p % 3 === 0
        ? new THREE.Vector3(k * 6 - 9, 1.15, p * 3)
        : p % 3 === 1
          ? ([k * 6 - 9, 1.15, p * 3] as const)
          : { x: k * 6 - 9, y: 1.15, z: p * 3 };
      const dir = p % 3 === 0
        ? new THREE.Vector3(0.2 * p, 0, 1)
        : p % 3 === 1
          ? ([0, 0.1 * p, 1] as const)
          : { x: -0.2 * p, y: 0, z: 1 };
      const h = view.spawnWave(kind, origin, dir, {
        speed: 0,
        initialProgress: 0.42,
      });
      assert.ok(h !== null && h.active, `16-slot saturation spawn(${kind}, ${p}) must succeed`);
      slotIdsByKind[kind].push(h.id);
    }
  }
  assert.equal(view.activeCount(), TOTAL_POOL_SLOTS, `16-slot saturation must hit activeCount() === ${TOTAL_POOL_SLOTS}`);

  // 5th spawn of solar_dawn_wave recycles oldest slot cleanly without exceeding 16 or allocating
  const recycledSolar = view.spawnWave(
    'solar_dawn_wave',
    new THREE.Vector3(22, 1.4, -12),
    [1, 0, 0],
    { speed: 0, roll: 0.85, initialProgress: 0.42, colorHex: 0xffffff },
  );
  assert.ok(recycledSolar !== null, '5th solar_dawn_wave must succeed by recycling oldest slot');
  assert.equal(
    recycledSolar.id,
    slotIdsByKind.solar_dawn_wave[0],
    '5th solar_dawn_wave must recycle oldest slot (slot 0)',
  );
  assert.equal(view.activeCount(), TOTAL_POOL_SLOTS, 'activeCount() must remain strictly capped at 16');

  const recycledSolarRoot = getSlotRoot(view, 'solar_dawn_wave', 0);
  const { wavePivot: recycledSolarPivot } = getSlotHierarchy(recycledSolarRoot, 'solar_dawn_wave', 0);
  assert.ok(
    recycledSolarRoot.position.distanceTo(new THREE.Vector3(22, 1.4, -12)) < 1e-4,
    'recycled slot root must move to new origin (22, 1.4, -12)',
  );
  assert.ok(
    Math.abs(recycledSolarPivot.rotation.z - 0.85) < 1e-4,
    'recycled slot wavePivot must adopt new roll (0.85)',
  );

  // 5th spawn of nightlord_destined_cleave recycles oldest slot cleanly
  const recycledNight = view.spawnWave(
    'nightlord_destined_cleave',
    [18, 1.25, 14],
    { x: 0, y: 0, z: -1 },
    { speed: 0, initialProgress: 0.44, colorHex: 0xffffff },
  );
  assert.ok(recycledNight !== null, '5th nightlord_destined_cleave must succeed by recycling oldest slot');
  assert.equal(
    recycledNight.id,
    slotIdsByKind.nightlord_destined_cleave[0],
    '5th nightlord_destined_cleave must recycle oldest slot (slot 0)',
  );
  assert.equal(view.activeCount(), TOTAL_POOL_SLOTS, 'activeCount() must remain strictly 16');

  for (let step = 0; step < 4; step++) {
    view.update(0.05);
    assertAllTransformsFinite(view.group, `16-slot saturated update ${step}`);
    assertMaterialsAndHdrAudit(view.group, `16-slot saturated update ${step}`);
  }
  assertZeroAllocations('after 16-slot saturation + oldest-slot recycling + updates');

  // 3B. NaN / Infinity origin & dir + zero-length dir guards
  view.clear();
  assert.doesNotThrow(() => {
    const a = view.spawnWave(
      'solar_dawn_wave',
      new THREE.Vector3(Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY),
      new THREE.Vector3(Number.NaN, Number.NaN, Number.NaN),
      { roll: Number.NaN, initialProgress: 0.42 },
    );
    const b = view.spawnWave(
      'glacial_moonlight_arc',
      [Number.NaN, Number.NEGATIVE_INFINITY, Number.NaN] as const,
      [0, 0, 0] as const,
      { roll: Number.POSITIVE_INFINITY, initialProgress: 0.42 },
    );
    const c = view.spawnWave(
      'tempest_gale_crescent',
      { x: Number.POSITIVE_INFINITY, y: Number.NaN, z: Number.NEGATIVE_INFINITY },
      { x: 0, y: 0, z: 0 },
      { roll: Number.NEGATIVE_INFINITY, initialProgress: 0.42 },
    );
    const d = view.spawnWave(
      'nightlord_destined_cleave',
      [0, 1.15, 0],
      [1e-9, -1e-9, 0],
      { initialProgress: 0.42 },
    );
    for (const h of [a, b, c, d]) {
      assert.ok(h !== null && h.active, 'NaN/zero-dir guarded spawn must still activate safely');
    }
  }, 'NaN/Infinity/zero-dir inputs must never throw');

  assertAllTransformsFinite(view.group, 'NaN/zero-dir guarded slots');
  for (const kind of BLADE_WAVE_KINDS) {
    const slot = findSingleActiveSlot(view, kind);
    const { wavePivot } = getSlotHierarchy(slot.root, kind, slot.slotIndex);
    slot.root.updateMatrixWorld(true);
    _p0.set(0, 0, 0).applyMatrix4(wavePivot.matrixWorld);
    _p1.set(0, 0, 1).applyMatrix4(wavePivot.matrixWorld);
    const fwd = _p1.sub(_p0).normalize();
    assert.ok(
      fwd.dot(new THREE.Vector3(0, 0, 1)) > 0.9999,
      `${kind}: NaN/zero-length dir must fall back cleanly to +Z (got [${fwd.x.toFixed(3)}, ${fwd.y.toFixed(3)}, ${fwd.z.toFixed(3)}])`,
    );
    const box = computeVisibleWorldBox3(slot.root);
    assert.equal(box.isEmpty(), false, `${kind} NaN/zero-dir guard: must render finite visible geometry`);
    assert.ok(box.min.y >= MIN_FLOOR_CLEARANCE_Y, `${kind} NaN/zero-dir guard: minY must stay >= ${MIN_FLOOR_CLEARANCE_Y}`);
  }
  assertZeroAllocations('after NaN/zero-dir guard checks');

  // 3C. clear() hides all 16 slots & resets activeCount() to 0
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `clear() must hide pooled slot "${child.name}"`);
  }
  assertZeroAllocations('after clear()');

  // 3D. syncWaves() adds, updates in-place, and hides omitted entries cleanly
  let simTime = 1.25;
  const makeEntries = (dz: number, rollDelta: number, progress: number): BladeWaveEntry[] => [
    {
      id: 'sync-solar',
      kind: 'solar_dawn_wave',
      origin: [-6, 1.15, dz],
      dir: [0, 0, 1],
      speed: 0,
      roll: 0.0 + rollDelta,
      progress,
    },
    {
      id: 'sync-glacial',
      kind: 'glacial_moonlight_arc',
      origin: [-2, 1.15, dz],
      dir: [0, 0, 1],
      speed: 0,
      roll: 0.44 + rollDelta,
      progress,
    },
    {
      id: 'sync-tempest',
      kind: 'tempest_gale_crescent',
      origin: [2, 1.15, dz],
      dir: [0, 0, 1],
      speed: 0,
      roll: -0.24 + rollDelta,
      progress,
    },
    {
      id: 'sync-nightlord',
      kind: 'nightlord_destined_cleave',
      origin: [6, 1.15, dz],
      dir: [0, 0, 1],
      speed: 0,
      roll: 1.34 + rollDelta,
      colorHex: 0xffffff,
      progress,
    },
  ];

  view.syncWaves(makeEntries(0, 0, 0.40), 0, simTime);
  assert.equal(view.activeCount(), 4, 'syncWaves with 4 entries must activate 4 slots');
  assertMaterialsAndHdrAudit(view.group, 'syncWaves initial audit');

  for (let step = 1; step <= 5; step++) {
    simTime += 0.05;
    view.syncWaves(makeEntries(step * 0.6, step * 0.1, 0.40 + step * 0.04), 0.05, simTime);
    assert.equal(view.activeCount(), 4, `syncWaves in-place update step ${step} must retain 4 slots`);
  }

  const shiftedSolar = findSingleActiveSlot(view, 'solar_dawn_wave');
  const { wavePivot: shiftedSolarPivot } = getSlotHierarchy(shiftedSolar.root, 'solar_dawn_wave', shiftedSolar.slotIndex);
  assert.ok(
    shiftedSolar.root.position.distanceTo(new THREE.Vector3(-6, 1.15, 3.0)) < 1e-4,
    'syncWaves must update origin/position in-place',
  );
  assert.ok(
    Math.abs(shiftedSolarPivot.rotation.z - 0.5) < 1e-4,
    'syncWaves must update roll in-place',
  );
  assertZeroAllocations('after syncWaves add + in-place updates');

  // Omit 2 entries (glacial & nightlord) -> cleanly deactivated & hidden immediately
  const retainedEntries: BladeWaveEntry[] = [
    {
      id: 'sync-solar',
      kind: 'solar_dawn_wave',
      origin: [-6, 1.15, 3.6],
      dir: [0, 0, 1],
      speed: 0,
      roll: 0.5,
      progress: 0.62,
    },
    {
      id: 'sync-tempest',
      kind: 'tempest_gale_crescent',
      origin: [2, 1.15, 3.6],
      dir: [0, 0, 1],
      speed: 0,
      roll: 0.26,
      progress: 0.62,
    },
  ];

  simTime += 0.05;
  view.syncWaves(retainedEntries, 0.05, simTime);
  assert.equal(view.activeCount(), 2, 'omitted entries must be released cleanly (activeCount === 2)');
  assert.equal(getSlotRoot(view, 'solar_dawn_wave', 0).visible, true, 'retained solar_dawn_wave must stay visible');
  assert.equal(getSlotRoot(view, 'tempest_gale_crescent', 0).visible, true, 'retained tempest_gale_crescent must stay visible');
  assert.equal(getSlotRoot(view, 'glacial_moonlight_arc', 0).visible, false, 'omitted glacial_moonlight_arc must hide cleanly');
  assert.equal(getSlotRoot(view, 'nightlord_destined_cleave', 0).visible, false, 'omitted nightlord_destined_cleave must hide cleanly');
  assertZeroAllocations('after syncWaves omit + hide');

  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() resets synced activeCount() to 0');

  // 3E. Instrumented single-pass dispose(), idempotent double dispose(), & post-dispose safety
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
  assert.equal(view.activeCount(), 0, 'activeCount() must be 0 after dispose()');
  assert.equal(disposedGeos.size, baseline.geos.size, 'dispose() must dispose every pooled geometry');
  assert.equal(disposedMats.size, baseline.mats.size, 'dispose() must dispose every pooled material');
  assert.equal(totalDisposeCalls, callsAfterFirst, 'second dispose() must be a strict no-op');

  // Post-dispose API calls must be safe no-ops and spawnWave() must return null
  assert.equal(
    view.spawnWave('solar_dawn_wave', new THREE.Vector3(0, 1.15, 0), new THREE.Vector3(0, 0, 1)),
    null,
    'spawnWave() after dispose() must return null',
  );
  assert.equal(
    view.spawnWave('nightlord_destined_cleave', [0, 1.15, 0], [0, 0, 1], { colorHex: 0xffffff, initialProgress: 0.44 }),
    null,
    'spawnWave() with opts after dispose() must return null',
  );
  assert.doesNotThrow(() => view.syncWaves(retainedEntries, 0.05, simTime + 0.05), 'syncWaves() after dispose() must not throw');
  assert.doesNotThrow(() => view.update(0.05), 'update() after dispose() must not throw');
  assert.doesNotThrow(() => view.clear(), 'clear() after dispose() must not throw');
  assert.equal(view.activeCount(), 0, 'activeCount() remains 0 after post-dispose calls');
  assert.equal(scene.children.length, 0, 'scene.children remains empty after post-dispose calls');
});
