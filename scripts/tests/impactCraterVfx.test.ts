// Milestone B23: Unit tests for Pooled, Zero-Allocation Sculpted 3D Elemental Impact Craters
// & Ground-Shatter Combat VFX (`src/render/impactCraterVfx.ts`).
// 1. Static & Runtime AAA Craft Audit (zero BoxGeometry/BoxBufferGeometry, zero AdditiveBlending,
//    explicit NormalBlending, Math.pow(..., 2.2) sRGB-to-linear decoding, top-cap rim attenuation
//    `1 - ny * ny * 0.85`, <= 0.90 vertex color clamp, srgbHexToLinear accuracy, >= 16 visible meshes
//    & >= 500 tris per kind, non-empty crater_groundLayer_* & crater_rimLayer_*, strict NormalBlending,
//    vertex colors <= 0.9001, and HDR <= 1.8001 across all phases + bright custom 0xffffff)
// 2. Staggered Ground Layering (`groundLayer minY >= 0.005`), Flush Rim Contact (`minY >= 0.002`),
//    & True 3-Phase Combat Curve (Eruption Overshoot -> Lingering Smolder -> Graceful Sink & Fade -> Auto-Expiry)
// 3. Zero-Allocation 16-Slot Pooling, `spawnCrater()` + `syncCraters()`, Oldest-Slot Recycling,
//    16-Slot Saturation, `clear()`, & Idempotent `dispose()`
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  IMPACT_CRATER_KINDS,
  IMPACT_CRATER_MAX_HDR,
  IMPACT_CRATER_SPECS,
  ImpactCraterVfxView,
  srgbHexToLinear,
  type ImpactCraterEntry,
  type ImpactCraterKind,
  type ImpactCraterSpec,
} from '../../src/render/impactCraterVfx';

const EXPECTED_KINDS: readonly ImpactCraterKind[] = [
  'molten_caldera_slam',
  'glacial_shatter_burst',
  'tempest_thunder_crater',
  'nightlord_void_fissure',
];

const POOL_PER_KIND = 4;
const TOTAL_POOL_SLOTS = EXPECTED_KINDS.length * POOL_PER_KIND;
const HDR_LIMIT = IMPACT_CRATER_MAX_HDR + 1e-4;
const VERTEX_COLOR_LIMIT = 0.9001;
const MIN_RIM_CONTACT_Y = 0.002;
const MIN_GROUND_LAYER_Y = 0.005;

const SPEC_BY_KIND = new Map<ImpactCraterKind, ImpactCraterSpec>(
  IMPACT_CRATER_SPECS.map((s) => [s.key, s]),
);

function getSpec(kind: ImpactCraterKind): ImpactCraterSpec {
  const spec = SPEC_BY_KIND.get(kind);
  assert.ok(spec, `IMPACT_CRATER_SPECS missing spec for "${kind}"`);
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

function getEffectiveOpacity(mat: THREE.Material): number {
  if (mat instanceof THREE.ShaderMaterial) {
    const uOp = mat.uniforms?.uOpacity?.value;
    if (typeof uOp === 'number') return uOp;
  }
  return mat.opacity;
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

function getSlotRoot(view: ImpactCraterVfxView, kind: ImpactCraterKind, slotIndex = 0): THREE.Group {
  const root = view.group.getObjectByName(`impact_crater_${kind}_${slotIndex}`);
  assert.ok(root instanceof THREE.Group, `missing pooled slot root "impact_crater_${kind}_${slotIndex}"`);
  return root;
}

function findSingleActiveSlot(view: ImpactCraterVfxView, kind: ImpactCraterKind): THREE.Group {
  const prefix = `impact_crater_${kind}_`;
  const active: THREE.Group[] = [];
  for (const child of view.group.children) {
    if (child instanceof THREE.Group && child.name.startsWith(prefix) && child.visible) {
      active.push(child);
    }
  }
  assert.equal(active.length, 1, `expected exactly 1 active slot for "${kind}" (found ${active.length})`);
  return active[0];
}

function getNamedChildGroup(slotRoot: THREE.Group, prefix: string): THREE.Group {
  for (const child of slotRoot.children) {
    if (child instanceof THREE.Group && child.name.startsWith(prefix)) {
      return child;
    }
  }
  assert.fail(`missing child group "${prefix}*" under "${slotRoot.name}"`);
}

/** Steps `view.update(dt)` in sub-steps <= stepDt (well below 0.25s clamp) until reaching targetAge. */
function advanceToAge(
  view: ImpactCraterVfxView,
  currentAge: number,
  targetAge: number,
  stepDt = 0.04,
): number {
  let age = currentAge;
  while (age + 1e-9 < targetAge) {
    const dt = Math.min(stepDt, targetAge - age);
    view.update(dt);
    age += dt;
  }
  return age;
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

function assertMaterialsAndHdrAudit(root: THREE.Object3D, context: string): void {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points)) return;

    // Every geometry color attribute must stay strictly <= 0.9001 to prevent chalky ACES whiteout
    if (obj instanceof THREE.Mesh) {
      const colAttr = obj.geometry.attributes.color as THREE.BufferAttribute | undefined;
      if (colAttr) {
        for (let i = 0; i < colAttr.count; i++) {
          const r = colAttr.getX(i);
          const g = colAttr.getY(i);
          const b = colAttr.getZ(i);
          assert.ok(
            Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)
            && r >= -1e-4 && g >= -1e-4 && b >= -1e-4,
            `${context}: "${obj.name || obj.type}" vertex color[${i}] must be finite >= 0`,
          );
          assert.ok(
            r <= VERTEX_COLOR_LIMIT && g <= VERTEX_COLOR_LIMIT && b <= VERTEX_COLOR_LIMIT,
            `${context}: "${obj.name || obj.type}" vertex color[${i}] (${r.toFixed(4)}, ${g.toFixed(4)}, ${b.toFixed(4)}) exceeds <= 0.9001 clamp`,
          );
        }
      }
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
          `${context}: "${obj.name || obj.type}" vertexColors material requires matching geometry color attribute`,
        );
      }

      if ('color' in mat && (mat as { color?: unknown }).color instanceof THREE.Color) {
        const c = (mat as { color: THREE.Color }).color;
        for (const [ch, val] of [['r', c.r], ['g', c.g], ['b', c.b]] as const) {
          assert.ok(
            Number.isFinite(val) && val >= -1e-4,
            `${context}: "${obj.name || obj.type}" color.${ch} must be finite >= 0 (got ${val})`,
          );
          assert.ok(
            val <= HDR_LIMIT,
            `${context}: "${obj.name || obj.type}" color.${ch}=${val.toFixed(4)} exceeds HDR limit ${HDR_LIMIT}`,
          );
        }
      }

      if ('emissive' in mat && (mat as { emissive?: unknown }).emissive instanceof THREE.Color) {
        const e = (mat as { emissive: THREE.Color }).emissive;
        const intensity =
          'emissiveIntensity' in mat && typeof (mat as { emissiveIntensity?: unknown }).emissiveIntensity === 'number'
            ? (mat as { emissiveIntensity: number }).emissiveIntensity
            : 1;
        assert.ok(Number.isFinite(intensity), `${context}: "${obj.name || obj.type}" emissiveIntensity must be finite`);
        for (const [ch, val] of [['r', e.r * intensity], ['g', e.g * intensity], ['b', e.b * intensity]] as const) {
          assert.ok(
            Number.isFinite(val) && val >= -1e-4 && val <= HDR_LIMIT,
            `${context}: "${obj.name || obj.type}" emissive.${ch}=${val.toFixed(4)} exceeds HDR limit ${HDR_LIMIT}`,
          );
        }
      }

      if (mat instanceof THREE.ShaderMaterial && mat.uniforms) {
        for (const [uName, uniform] of Object.entries(mat.uniforms)) {
          const v = uniform?.value;
          if (v instanceof THREE.Color) {
            for (const [ch, val] of [['r', v.r], ['g', v.g], ['b', v.b]] as const) {
              assert.ok(
                Number.isFinite(val) && val >= -1e-4 && val <= HDR_LIMIT,
                `${context}: "${obj.name || obj.type}" shader uniform ${uName}.${ch}=${val.toFixed(4)} exceeds HDR limit ${HDR_LIMIT}`,
              );
            }
          } else if (v instanceof THREE.Vector3 && /color/i.test(uName)) {
            for (const [ch, val] of [['x', v.x], ['y', v.y], ['z', v.z]] as const) {
              assert.ok(
                Number.isFinite(val) && val >= -1e-4 && val <= HDR_LIMIT,
                `${context}: "${obj.name || obj.type}" shader uniform ${uName}.${ch}=${val.toFixed(4)} exceeds HDR limit ${HDR_LIMIT}`,
              );
            }
          } else if (uName === 'uMaxHdr' && typeof v === 'number') {
            assert.ok(
              Number.isFinite(v) && v >= 0 && v <= HDR_LIMIT,
              `${context}: "${obj.name || obj.type}" shader uniform uMaxHdr=${v} exceeds HDR limit ${HDR_LIMIT}`,
            );
          }
        }
      }
    }
  });
}

const _tmpVec = new THREE.Vector3();
const _tmpScale = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpPos = new THREE.Vector3();
const _tmpInstMat = new THREE.Matrix4();
const _tmpWorldMat = new THREE.Matrix4();

/**
 * Computes exact vertex-accurate world-space Box3 of all currently visible meshes inside `root`,
 * skipping hidden branches, zero-scaled meshes, and fully transparent meshes/shaders.
 */
function computeVisibleWorldBox3(root: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();

  const walk = (obj: THREE.Object3D): void => {
    if (!obj.visible) return;
    if (obj instanceof THREE.Mesh) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const anyVisibleMat = mats.some((m) => isMaterialVisible(m));
      if (anyVisibleMat) {
        obj.matrixWorld.decompose(_tmpPos, _tmpQuat, _tmpScale);
        const maxAxisScale = Math.max(Math.abs(_tmpScale.x), Math.abs(_tmpScale.y), Math.abs(_tmpScale.z));
        const posAttr = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
        if (maxAxisScale > 1e-4 && posAttr && posAttr.count > 0) {
          if (obj instanceof THREE.InstancedMesh) {
            for (let inst = 0; inst < obj.count; inst++) {
              obj.getMatrixAt(inst, _tmpInstMat);
              _tmpWorldMat.multiplyMatrices(obj.matrixWorld, _tmpInstMat);
              for (let i = 0; i < posAttr.count; i++) {
                _tmpVec.fromBufferAttribute(posAttr, i).applyMatrix4(_tmpWorldMat);
                box.expandByPoint(_tmpVec);
              }
            }
          } else {
            for (let i = 0; i < posAttr.count; i++) {
              _tmpVec.fromBufferAttribute(posAttr, i).applyMatrix4(obj.matrixWorld);
              box.expandByPoint(_tmpVec);
            }
          }
        }
      }
    }
    for (let i = 0; i < obj.children.length; i++) {
      walk(obj.children[i]);
    }
  };

  walk(root);
  return box;
}

interface CraterSnapshot {
  box: THREE.Box3;
  size: THREE.Vector3;
  groundBox: THREE.Box3;
  rimBox: THREE.Box3;
  rimSize: THREE.Vector3;
  rimMaxY: number;
  radius: number;
  volume: number;
  avgOpacity: number;
  hdrPeak: number;
  transforms: number[];
  rimTransforms: number[];
}

function captureCraterSnapshot(slotRoot: THREE.Group, kind: ImpactCraterKind): CraterSnapshot {
  const box = computeVisibleWorldBox3(slotRoot);
  const size = new THREE.Vector3();
  if (!box.isEmpty()) box.getSize(size);

  const groundLayer = getNamedChildGroup(slotRoot, `crater_groundLayer_${kind}_`);
  const rimLayer = getNamedChildGroup(slotRoot, `crater_rimLayer_${kind}_`);
  const groundBox = computeVisibleWorldBox3(groundLayer);
  const rimBox = computeVisibleWorldBox3(rimLayer);
  const rimSize = new THREE.Vector3();
  if (!rimBox.isEmpty()) rimBox.getSize(rimSize);

  const transforms: number[] = [];
  const rimTransforms: number[] = [];
  let opacitySum = 0;
  let opacityCount = 0;
  let hdrPeak = 0;
  const seenMats = new Set<THREE.Material>();

  const recordTransform = (obj: THREE.Object3D, dest: number[]): void => {
    dest.push(
      obj.position.x, obj.position.y, obj.position.z,
      obj.rotation.x, obj.rotation.y, obj.rotation.z,
      obj.scale.x, obj.scale.y, obj.scale.z,
    );
    if (obj instanceof THREE.InstancedMesh) {
      for (let inst = 0; inst < obj.count; inst++) {
        obj.getMatrixAt(inst, _tmpInstMat);
        for (let e = 0; e < 16; e++) dest.push(_tmpInstMat.elements[e]);
      }
    }
  };

  slotRoot.traverse((obj) => {
    if (obj === slotRoot) return;
    recordTransform(obj, transforms);
    if (obj instanceof THREE.Mesh) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m || seenMats.has(m)) continue;
        seenMats.add(m);
        opacitySum += getEffectiveOpacity(m);
        opacityCount++;
        if ('color' in m && m.color instanceof THREE.Color) {
          hdrPeak = Math.max(hdrPeak, m.color.r, m.color.g, m.color.b);
        }
        if (m instanceof THREE.ShaderMaterial && m.uniforms?.uColor?.value instanceof THREE.Color) {
          const uc = m.uniforms.uColor.value;
          hdrPeak = Math.max(hdrPeak, uc.r, uc.g, uc.b);
        }
      }
    }
  });

  rimLayer.traverse((obj) => {
    recordTransform(obj, rimTransforms);
  });

  const radius = size.length() * 0.5;
  const volume = size.x * size.y * size.z;

  return {
    box,
    size,
    groundBox,
    rimBox,
    rimSize,
    rimMaxY: rimBox.isEmpty() ? 0 : rimBox.max.y,
    radius,
    volume,
    avgOpacity: opacityCount > 0 ? opacitySum / opacityCount : 0,
    hdrPeak,
    transforms,
    rimTransforms,
  };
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
  meshCount: number;
  geos: Set<THREE.BufferGeometry>;
  mats: Set<THREE.Material>;
} {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  let meshCount = 0;
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      meshCount++;
      geos.add(obj.geometry);
      const ms = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of ms) {
        if (m) mats.add(m);
      }
    }
  });
  return { rootChildCount: root.children.length, meshCount, geos, mats };
}

// ============================================================================
// Suite 1 — Static & Runtime AAA Craft Audit
// ============================================================================

test('ImpactCraterVfxView: Static & Runtime AAA Craft Audit (all 4 craters, sRGB->linear, top-cap rim, <= 0.90 vertex clamp, zero BoxGeometry/AdditiveBlending, HDR <= 1.80)', () => {
  // 1A. Static source audit on src/render/impactCraterVfx.ts
  const srcPath = path.resolve(process.cwd(), 'src/render/impactCraterVfx.ts');
  const srcText = fs.readFileSync(srcPath, 'utf8');
  const codeOnly = srcText
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

  assert.equal(/\bBoxGeometry\b/.test(codeOnly), false, 'impactCraterVfx.ts must contain ZERO literal BoxGeometry');
  assert.equal(/\bBoxBufferGeometry\b/.test(codeOnly), false, 'impactCraterVfx.ts must contain ZERO literal BoxBufferGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(codeOnly), false, 'impactCraterVfx.ts must contain ZERO literal AdditiveBlending');
  assert.match(
    codeOnly,
    /\bNormalBlending\b/,
    'impactCraterVfx.ts must explicitly configure THREE.NormalBlending',
  );
  assert.match(
    codeOnly,
    /Math\.pow\(.+?,\s*2\.2\)/,
    'impactCraterVfx.ts must perform Math.pow(..., 2.2) sRGB-to-linear decoding',
  );
  assert.match(
    codeOnly,
    /1\s*-\s*ny\s*\*\s*ny\s*\*\s*0\.85/,
    'impactCraterVfx.ts must include explicit top-cap rim attenuation `1 - ny * ny * 0.85`',
  );
  assert.match(
    codeOnly,
    /clamp\([^;]+,\s*0\s*,\s*0\.90?\)/,
    'impactCraterVfx.ts must clamp baked vertex color channels to <= 0.90',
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

  const linCustom = srgbHexToLinear(0xff8040);
  assert.ok(Math.abs(linCustom[0] - 1) < 1e-6, 'srgbHexToLinear(0xff8040) red channel check');
  assert.ok(Math.abs(linCustom[1] - Math.pow(0x80 / 255, 2.2)) < 1e-6, 'srgbHexToLinear(0xff8040) green channel check');
  assert.ok(Math.abs(linCustom[2] - Math.pow(0x40 / 255, 2.2)) < 1e-6, 'srgbHexToLinear(0xff8040) blue channel check');

  // 1C. Verify exported kinds, specs, and HDR ceiling
  assert.deepEqual(
    [...IMPACT_CRATER_KINDS],
    [...EXPECTED_KINDS],
    'IMPACT_CRATER_KINDS must contain the exact 4 impact crater archetypes',
  );
  assert.equal(IMPACT_CRATER_MAX_HDR, 1.8, 'IMPACT_CRATER_MAX_HDR must equal 1.8');
  assert.equal(IMPACT_CRATER_SPECS.length, 4, 'IMPACT_CRATER_SPECS must contain all 4 specs');
  assert.deepEqual(
    IMPACT_CRATER_SPECS.map((s) => s.key),
    [...EXPECTED_KINDS],
    'IMPACT_CRATER_SPECS keys must match IMPACT_CRATER_KINDS',
  );
  for (const spec of IMPACT_CRATER_SPECS) {
    assert.ok(spec.label.length > 0, `${spec.key}: spec.label must be non-empty`);
    assert.ok(spec.subtitle.length > 0, `${spec.key}: spec.subtitle must be non-empty`);
    assert.ok(spec.defaultDuration >= 1.0 && spec.defaultDuration <= 10.0, `${spec.key}: spec.defaultDuration out of range`);
    assert.ok(spec.defaultRadius >= 1.0 && spec.defaultRadius <= 6.0, `${spec.key}: spec.defaultRadius out of range`);
    for (const ch of [...spec.primaryHdr, ...spec.secondaryHdr, ...spec.darkCoreRgb]) {
      assert.ok(
        Number.isFinite(ch) && ch >= 0 && ch <= HDR_LIMIT,
        `${spec.key}: spec RGB/HDR channel ${ch} must stay in [0..${HDR_LIMIT}]`,
      );
    }
  }

  // 1D. Runtime sculpted geometry & material audit at peak eruption/smolder (u = 0.16)
  const scene = new THREE.Scene();
  const view = new ImpactCraterVfxView(scene);

  // Verify zero BoxGeometry / non-finite vertex positions across entire pre-allocated pool
  const poolMeshes = collectMeshes(view.group);
  assert.ok(
    poolMeshes.length >= TOTAL_POOL_SLOTS * 16,
    `expected rich pre-allocated sculpted mesh pool across 4x${POOL_PER_KIND} slots (got ${poolMeshes.length})`,
  );
  for (const mesh of poolMeshes) {
    assert.equal(mesh.geometry instanceof THREE.BoxGeometry, false, `mesh "${mesh.name || mesh.type}" must never use BoxGeometry`);
    assert.notEqual(mesh.geometry.type, 'BoxGeometry', `mesh "${mesh.name || mesh.type}" geometry.type must never be BoxGeometry`);
    assert.notEqual(mesh.geometry.type, 'BoxBufferGeometry', `mesh "${mesh.name || mesh.type}" geometry.type must never be BoxBufferGeometry`);
    const pos = mesh.geometry.attributes.position as THREE.BufferAttribute | undefined;
    assert.ok(pos && pos.count >= 3, `mesh "${mesh.name || mesh.type}" must have valid position vertices`);
    for (let i = 0; i < pos.count; i++) {
      assert.ok(
        Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)),
        `mesh "${mesh.name || mesh.type}" vertex ${i} must be finite`,
      );
    }
  }

  // Spawn all 4 kinds with uniform duration = 3.2s and advance to peak eruption/smolder (u = 0.16)
  const auditDuration = 3.2;
  for (let i = 0; i < IMPACT_CRATER_KINDS.length; i++) {
    const kind = IMPACT_CRATER_KINDS[i];
    const id = view.spawnCrater(kind, i * 9.0, 0, 0, {
      yaw: i * 0.25,
      duration: auditDuration,
    });
    assert.ok(id >= 0, `spawnCrater(${kind}) must return valid slot id`);
  }
  assert.equal(view.activeCount(), 4, 'all 4 impact crater kinds must be active');

  advanceToAge(view, 0, auditDuration * 0.16, 0.04);

  for (const kind of IMPACT_CRATER_KINDS) {
    const slotRoot = findSingleActiveSlot(view, kind);
    assertAllTransformsFinite(slotRoot, `${kind} @ peak eruption u=0.16`);

    const groundLayer = getNamedChildGroup(slotRoot, `crater_groundLayer_${kind}_`);
    const rimLayer = getNamedChildGroup(slotRoot, `crater_rimLayer_${kind}_`);
    const groundMeshes = collectVisibleMeshes(groundLayer);
    const rimMeshes = collectVisibleMeshes(rimLayer);
    assert.ok(
      groundMeshes.length >= 2,
      `${kind}: crater_groundLayer_* must contain visible sculpted floor/fissure meshes (got ${groundMeshes.length})`,
    );
    assert.ok(
      rimMeshes.length >= 8,
      `${kind}: crater_rimLayer_* must contain rich visible upheaved rim/debris meshes (got ${rimMeshes.length})`,
    );

    const visibleMeshes = collectVisibleMeshes(slotRoot);
    const tris = countTriangles(visibleMeshes);
    const box = computeVisibleWorldBox3(slotRoot);
    const groundBox = computeVisibleWorldBox3(groundLayer);
    const rimBox = computeVisibleWorldBox3(rimLayer);
    const size = new THREE.Vector3();
    if (!box.isEmpty()) box.getSize(size);

    assert.ok(
      visibleMeshes.length >= 16,
      `${kind}: expected >= 16 visible sculpted meshes at peak eruption u=0.16 (got ${visibleMeshes.length})`,
    );
    assert.ok(
      tris >= 500,
      `${kind}: expected >= 500 sculpted triangles at peak eruption u=0.16 (got ${tris})`,
    );
    assert.equal(box.isEmpty(), false, `${kind}: peak eruption bounding box must be non-empty`);
    assert.equal(groundBox.isEmpty(), false, `${kind}: crater_groundLayer_* bounding box must be non-empty`);
    assert.equal(rimBox.isEmpty(), false, `${kind}: crater_rimLayer_* bounding box must be non-empty`);
    for (const v of [box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z]) {
      assert.ok(Number.isFinite(v), `${kind}: bounding box coordinate must be finite (got ${v})`);
    }
    assert.ok(
      size.x > 1.5 && size.z > 1.5 && size.y > 0.35,
      `${kind}: peak eruption bounding box must have substantial 3D crater footprint & relief `
      + `(size=${size.x.toFixed(2)}x${size.y.toFixed(2)}x${size.z.toFixed(2)})`,
    );
  }

  // Traverse EVERY material & vertex color across default palette AND bright custom colorHex: 0xffffff
  // through spawn, eruption snap, peak smolder, lingering smolder, and graceful sink/fade
  const palettes: Array<{ label: string; colorHex: number | undefined }> = [
    { label: 'default palette', colorHex: undefined },
    { label: 'bright white override 0xffffff', colorHex: 0xffffff },
  ];

  for (const palette of palettes) {
    view.clear();
    for (let i = 0; i < IMPACT_CRATER_KINDS.length; i++) {
      const kind = IMPACT_CRATER_KINDS[i];
      view.spawnCrater(kind, i * 9.0, 0, 0, {
        yaw: 0.2 * i,
        duration: auditDuration,
        colorHex: palette.colorHex,
      });
    }
    assertMaterialsAndHdrAudit(view.group, `${palette.label} @ spawn u=0.00`);

    let age = 0;
    for (const [phaseLabel, uTarget] of [
      ['eruption snap', 0.09],
      ['peak eruption/smolder', 0.16],
      ['lingering smolder', 0.45],
      ['graceful sink & fade', 0.88],
    ] as const) {
      age = advanceToAge(view, age, auditDuration * uTarget, 0.04);
      assertAllTransformsFinite(view.group, `${palette.label} @ ${phaseLabel} u=${uTarget}`);
      assertMaterialsAndHdrAudit(view.group, `${palette.label} @ ${phaseLabel} u=${uTarget}`);
    }
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Suite 2 — Staggered Ground Layering (groundLayer minY >= 0.005),
//           Flush Rim Contact (minY >= 0.002), & True 3-Phase Combat Curve
// ============================================================================

test('ImpactCraterVfxView: Staggered Ground Layering (groundLayer minY >= 0.005), Flush Rim Contact (minY >= 0.002), & True 3-Phase Combat Curve (Eruption Overshoot -> Lingering Smolder -> Graceful Sink & Fade -> Auto-Expiry)', () => {
  const scene = new THREE.Scene();
  const view = new ImpactCraterVfxView(scene);

  for (const kind of IMPACT_CRATER_KINDS) {
    const spec = getSpec(kind);
    const dur = spec.defaultDuration;

    // 2A. Full-lifetime floor contact & staggered ground-layer clearance audit (u = 0.00 -> 1.05 in 24 steps)
    {
      view.clear();
      const id = view.spawnCrater(kind, 0, 0, 0, { duration: dur, radius: spec.defaultRadius });
      assert.ok(id >= 0, `${kind}: spawnCrater must return valid slot id`);
      const slotRoot = findSingleActiveSlot(view, kind);
      const groundLayer = getNamedChildGroup(slotRoot, `crater_groundLayer_${kind}_`);

      const steps = 24;
      const targetMaxU = 1.05;
      let age = 0;
      let activeFramesChecked = 0;
      let groundFramesChecked = 0;

      for (let s = 0; s <= steps; s++) {
        const u = (s / steps) * targetMaxU;
        if (s > 0) {
          age = advanceToAge(view, age, dur * u, 0.04);
        }
        if (u < 0.999) {
          assert.equal(view.activeCount(), 1, `${kind}: must remain active at u=${u.toFixed(3)}`);
          assert.equal(slotRoot.visible, true, `${kind}: slot root must be visible at u=${u.toFixed(3)}`);
          assertAllTransformsFinite(slotRoot, `${kind} floor-clearance step u=${u.toFixed(3)}`);

          const box = computeVisibleWorldBox3(slotRoot);
          const groundBox = computeVisibleWorldBox3(groundLayer);
          if (u <= 0.96) {
            assert.equal(box.isEmpty(), false, `${kind}: visible geometry required at u=${u.toFixed(3)}`);
            assert.equal(groundBox.isEmpty(), false, `${kind}: visible groundLayer geometry required at u=${u.toFixed(3)}`);
          }
          if (!box.isEmpty()) {
            assert.ok(
              box.min.y >= MIN_RIM_CONTACT_Y,
              `${kind} @ u=${u.toFixed(3)} (age=${age.toFixed(3)}s/${dur}s): `
              + `global minY must stay cleanly above floor without sub-floor dip `
              + `(minY=${box.min.y.toFixed(5)} < ${MIN_RIM_CONTACT_Y})`,
            );
            activeFramesChecked++;
          }
          if (!groundBox.isEmpty()) {
            assert.ok(
              groundBox.min.y >= MIN_GROUND_LAYER_Y,
              `${kind} @ u=${u.toFixed(3)} (age=${age.toFixed(3)}s/${dur}s): `
              + `groundLayer minY must stay staggered cleanly above floor without z-fighting `
              + `(groundMinY=${groundBox.min.y.toFixed(5)} < ${MIN_GROUND_LAYER_Y})`,
            );
            groundFramesChecked++;
          }
        }
      }

      assert.ok(activeFramesChecked >= 20, `${kind}: expected >= 20 active frames audited (got ${activeFramesChecked})`);
      assert.ok(groundFramesChecked >= 20, `${kind}: expected >= 20 groundLayer frames audited (got ${groundFramesChecked})`);
      assert.equal(view.activeCount(), 0, `${kind}: must auto-expire once age >= duration (${dur}s)`);
      assert.equal(slotRoot.visible, false, `${kind}: slot root must hide cleanly on expiry`);
    }

    // 2B. True 3-Phase Combat Curve:
    //     Spawn (u = 0.00) -> Eruption Overshoot (u ≈ 0.12..0.16)
    //     -> Lingering Smolder (u ≈ 0.25..0.65) -> Graceful Sink & Fade (u ≈ 0.82..0.96) -> Auto-Expiry
    {
      view.clear();
      view.spawnCrater(kind, 0, 0, 0, { duration: dur, radius: spec.defaultRadius });
      const slotRoot = findSingleActiveSlot(view, kind);

      let age = 0;

      // Spawn frame (u = 0.00)
      const spawnSnap = captureCraterSnapshot(slotRoot, kind);
      assert.equal(spawnSnap.box.isEmpty(), false, `${kind}: visible geometry required at spawn u=0.00`);
      assert.ok(spawnSnap.box.min.y >= MIN_RIM_CONTACT_Y, `${kind}: flush floor contact at spawn u=0.00`);
      if (!spawnSnap.groundBox.isEmpty()) {
        assert.ok(spawnSnap.groundBox.min.y >= MIN_GROUND_LAYER_Y, `${kind}: staggered groundLayer at spawn u=0.00`);
      }

      // Explosive Eruption Overshoot window (u = 0.12, 0.14, 0.16)
      age = advanceToAge(view, age, dur * 0.12, 0.02);
      const erupt12 = captureCraterSnapshot(slotRoot, kind);
      age = advanceToAge(view, age, dur * 0.14, 0.02);
      const erupt14 = captureCraterSnapshot(slotRoot, kind);
      age = advanceToAge(view, age, dur * 0.16, 0.02);
      const erupt16 = captureCraterSnapshot(slotRoot, kind);

      const peakHeight = Math.max(erupt12.size.y, erupt14.size.y, erupt16.size.y);
      const peakMaxY = Math.max(erupt12.box.max.y, erupt14.box.max.y, erupt16.box.max.y);
      const peakRimMaxY = Math.max(erupt12.rimMaxY, erupt14.rimMaxY, erupt16.rimMaxY);
      const peakRadius = Math.max(erupt12.radius, erupt14.radius, erupt16.radius);
      const peakVolume = Math.max(erupt12.volume, erupt14.volume, erupt16.volume);

      const eruptedDramatically =
        peakHeight > spawnSnap.size.y * 1.15 + 0.10
        || peakMaxY > spawnSnap.box.max.y + 0.18
        || peakRadius > spawnSnap.radius + 0.15
        || peakVolume > spawnSnap.volume * 1.30;
      assert.ok(
        eruptedDramatically,
        `${kind}: explosive eruption overshoot (u=0.12..0.16) must reach peak upheaval height/extent cleanly above spawn u=0.00 `
        + `(height ${spawnSnap.size.y.toFixed(3)}->${peakHeight.toFixed(3)}, `
        + `maxY ${spawnSnap.box.max.y.toFixed(3)}->${peakMaxY.toFixed(3)}, `
        + `radius ${spawnSnap.radius.toFixed(3)}->${peakRadius.toFixed(3)}, `
        + `vol ${spawnSnap.volume.toFixed(3)}->${peakVolume.toFixed(3)})`,
      );

      // Lingering Smolder (u = 0.25 -> 0.45 -> 0.65) exhibits continuous live animation motion
      age = advanceToAge(view, age, dur * 0.25, 0.03);
      const smolderEarly = captureCraterSnapshot(slotRoot, kind);
      age = advanceToAge(view, age, dur * 0.45, 0.03);
      const smolderMid = captureCraterSnapshot(slotRoot, kind);
      age = advanceToAge(view, age, dur * 0.65, 0.03);
      const smolderLate = captureCraterSnapshot(slotRoot, kind);

      const totalFirst = arrayL1Delta(smolderEarly.transforms, smolderMid.transforms);
      const totalSecond = arrayL1Delta(smolderMid.transforms, smolderLate.transforms);
      const totalSpan = arrayL1Delta(smolderEarly.transforms, smolderLate.transforms);
      const rimFirst = arrayL1Delta(smolderEarly.rimTransforms, smolderMid.rimTransforms);
      const rimSecond = arrayL1Delta(smolderMid.rimTransforms, smolderLate.rimTransforms);
      const rimSpan = arrayL1Delta(smolderEarly.rimTransforms, smolderLate.rimTransforms);

      assert.ok(
        totalFirst > 0.15 && totalSecond > 0.15 && totalSpan > 0.28,
        `${kind}: lingering smolder (u=0.25->0.45->0.65) must exhibit continuous live motion `
        + `(d1=${totalFirst.toFixed(3)}, d2=${totalSecond.toFixed(3)}, span=${totalSpan.toFixed(3)})`,
      );
      assert.ok(
        rimFirst > 0.08 && rimSecond > 0.08 && rimSpan > 0.14,
        `${kind}: rimLayer embers/splinters/thunderbolts/shards/flames must actively animate during lingering smolder `
        + `(rimD1=${rimFirst.toFixed(3)}, rimD2=${rimSecond.toFixed(3)}, rimSpan=${rimSpan.toFixed(3)})`,
      );

      // Graceful Sink & Fade (u = 0.82 -> 0.90 -> 0.96)
      // Lowers rim height AND dims material opacity/HDR cleanly below peak eruption (u = 0.14) while keeping minY >= 0.002
      age = advanceToAge(view, age, dur * 0.82, 0.03);
      const sinkEarly = captureCraterSnapshot(slotRoot, kind);
      age = advanceToAge(view, age, dur * 0.90, 0.03);
      const sinkMid = captureCraterSnapshot(slotRoot, kind);
      age = advanceToAge(view, age, dur * 0.96, 0.03);
      const sinkLate = captureCraterSnapshot(slotRoot, kind);

      for (const [label, snap] of [
        ['u=0.82', sinkEarly],
        ['u=0.90', sinkMid],
        ['u=0.96', sinkLate],
      ] as const) {
        if (!snap.box.isEmpty()) {
          assert.ok(
            snap.box.min.y >= MIN_RIM_CONTACT_Y,
            `${kind}: graceful sink ${label} must preserve floor clearance minY >= ${MIN_RIM_CONTACT_Y} `
            + `(got ${snap.box.min.y.toFixed(5)})`,
          );
        }
        if (!snap.groundBox.isEmpty()) {
          assert.ok(
            snap.groundBox.min.y >= MIN_GROUND_LAYER_Y,
            `${kind}: graceful sink ${label} must preserve groundLayer minY >= ${MIN_GROUND_LAYER_Y} `
            + `(got ${snap.groundBox.min.y.toFixed(5)})`,
          );
        }
      }

      const sinkRimHeightRef = sinkLate.rimBox.isEmpty() ? 0 : sinkLate.rimMaxY;
      const sinkMidHeightRef = sinkMid.rimBox.isEmpty() ? 0 : sinkMid.rimMaxY;
      assert.ok(
        sinkRimHeightRef < erupt14.rimMaxY * 0.88 && sinkRimHeightRef < peakRimMaxY * 0.88,
        `${kind}: graceful sink at u=0.96 must lower rim height cleanly below peak eruption u=0.14 `
        + `(rimMaxY ${erupt14.rimMaxY.toFixed(3)} [peak ${peakRimMaxY.toFixed(3)}] -> mid ${sinkMidHeightRef.toFixed(3)} -> late ${sinkRimHeightRef.toFixed(3)})`,
      );

      const dimmedVsEruption =
        sinkLate.avgOpacity < erupt14.avgOpacity * 0.65
        || sinkLate.hdrPeak < erupt14.hdrPeak * 0.72;
      assert.ok(
        dimmedVsEruption,
        `${kind}: graceful sink & fade at u=0.96 must dim opacity/HDR cleanly below peak eruption u=0.14 `
        + `(opacity ${erupt14.avgOpacity.toFixed(3)}->${sinkLate.avgOpacity.toFixed(3)}, `
        + `hdrPeak ${erupt14.hdrPeak.toFixed(3)}->${sinkLate.hdrPeak.toFixed(3)})`,
      );

      const dimmedProgressively =
        sinkLate.avgOpacity < sinkEarly.avgOpacity - 0.02
        || sinkLate.hdrPeak < sinkEarly.hdrPeak - 0.02;
      assert.ok(
        dimmedProgressively,
        `${kind}: graceful sink & fade must dim progressively from u=0.82 to u=0.96 `
        + `(opacity ${sinkEarly.avgOpacity.toFixed(3)}->${sinkLate.avgOpacity.toFixed(3)}, `
        + `hdrPeak ${sinkEarly.hdrPeak.toFixed(3)}->${sinkLate.hdrPeak.toFixed(3)})`,
      );

      // Clean Auto-Expiry past duration
      age = advanceToAge(view, age, dur + 0.12, 0.04);
      assert.equal(view.activeCount(), 0, `${kind}: activeCount() must drop to 0 past duration`);
      assert.equal(slotRoot.visible, false, `${kind}: slot root must hide cleanly after expiry`);
    }
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Suite 3 — Zero-Allocation 16-Slot Pooling, spawnCrater() + syncCraters(),
//           Oldest-Slot Recycling, clear(), & Idempotent dispose()
// ============================================================================

test('ImpactCraterVfxView: Zero-Allocation 16-Slot Pooling, spawnCrater() + syncCraters(), Oldest-Slot Recycling, clear(), & Idempotent dispose()', () => {
  const scene = new THREE.Scene();
  const view = new ImpactCraterVfxView(scene);

  assert.equal(scene.children.includes(view.group), true, 'constructor must add view.group to scene');
  assert.equal(view.activeCount(), 0, 'starts with activeCount() === 0');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `pooled slot "${child.name}" must start hidden`);
  }

  // Record exact baseline GPU & scene-graph resource sets immediately after construction
  const baseline = snapshotPoolResources(view.group);
  assert.equal(
    baseline.rootChildCount,
    TOTAL_POOL_SLOTS,
    `expected ${TOTAL_POOL_SLOTS} pre-allocated pooled slot roots (4 kinds × ${POOL_PER_KIND} slots)`,
  );
  assert.ok(
    baseline.meshCount >= TOTAL_POOL_SLOTS * 16,
    `expected rich pre-allocated sculpted pool (got ${baseline.meshCount} meshes)`,
  );
  assert.ok(baseline.geos.size > 0, 'pool must pre-allocate BufferGeometries');
  assert.ok(baseline.mats.size > 0, 'pool must pre-allocate Materials');

  const assertZeroAllocations = (stage: string): void => {
    const now = snapshotPoolResources(view.group);
    assert.equal(now.rootChildCount, baseline.rootChildCount, `${stage}: group child count must remain 100% identical`);
    assert.equal(now.meshCount, baseline.meshCount, `${stage}: mesh count must remain 100% identical (zero allocs)`);
    assert.equal(now.geos.size, baseline.geos.size, `${stage}: unique geometry count must remain 100% identical`);
    assert.equal(now.mats.size, baseline.mats.size, `${stage}: unique material count must remain 100% identical`);
    for (const g of now.geos) {
      assert.equal(baseline.geos.has(g), true, `${stage}: unexpected newly allocated BufferGeometry detected`);
    }
    for (const m of now.mats) {
      assert.equal(baseline.mats.has(m), true, `${stage}: unexpected newly allocated Material detected`);
    }
  };

  // 3A. 6 same-kind spawnCrater() calls cap activeCount() at 4 & recycle oldest slots cleanly with zero allocations
  const sameKindIds: number[] = [];
  for (let i = 0; i < 6; i++) {
    const id = view.spawnCrater('molten_caldera_slam', i * 6.0, 0, 0, {
      yaw: i * 0.3,
      radius: 1.9 + i * 0.12,
      duration: 4.5,
      colorHex: i === 5 ? 0xffffff : undefined,
    });
    assert.ok(id >= 0, `molten_caldera_slam spawn #${i} must return valid slot id`);
    sameKindIds.push(id);
  }
  assert.equal(
    view.activeCount(),
    POOL_PER_KIND,
    `spawning 6 same-kind craters must cap activeCount() at ${POOL_PER_KIND}`,
  );
  assert.equal(sameKindIds[4], sameKindIds[0], '5th same-kind spawnCrater() must recycle oldest slot (slot 0)');
  assert.equal(sameKindIds[5], sameKindIds[1], '6th same-kind spawnCrater() must recycle second-oldest slot (slot 1)');
  for (let step = 0; step < 5; step++) {
    view.update(0.05);
    assertAllTransformsFinite(view.group, `same-kind recycle update ${step}`);
    assertMaterialsAndHdrAudit(view.group, `same-kind recycle update ${step}`);
  }
  assertZeroAllocations('after 6 same-kind spawnCrater() calls + updates');

  // 3B. Full 16-slot saturation across all 4 kinds (4 × 4 = 16) + recycling while saturated
  view.clear();
  const saturatedIdsByKind: Record<ImpactCraterKind, number[]> = {
    molten_caldera_slam: [],
    glacial_shatter_burst: [],
    tempest_thunder_crater: [],
    nightlord_void_fissure: [],
  };
  for (let k = 0; k < IMPACT_CRATER_KINDS.length; k++) {
    const kind = IMPACT_CRATER_KINDS[k];
    for (let s = 0; s < POOL_PER_KIND; s++) {
      const id = view.spawnCrater(kind, k * 7.0, 0, s * 6.0, {
        yaw: (k + s) * 0.25,
        radius: 2.1,
        duration: 4.0,
      });
      assert.ok(id >= 0, `${kind} saturation spawn #${s} must return valid slot id`);
      saturatedIdsByKind[kind].push(id);
    }
  }
  assert.equal(view.activeCount(), TOTAL_POOL_SLOTS, `16-slot saturation must report activeCount() === ${TOTAL_POOL_SLOTS}`);

  // Overflowing a kind while saturated recycles its oldest slot and holds activeCount() at 16
  const overflowVoidId = view.spawnCrater('nightlord_void_fissure', 26, 0, 26, {
    duration: 4.0,
    radius: 2.3,
    colorHex: 0xffffff,
  });
  assert.equal(
    overflowVoidId,
    saturatedIdsByKind.nightlord_void_fissure[0],
    '5th nightlord_void_fissure spawn while saturated must recycle its oldest slot',
  );
  assert.equal(view.activeCount(), TOTAL_POOL_SLOTS, 'activeCount() must stay capped at 16 after overflow recycle');
  for (let step = 0; step < 6; step++) {
    view.update(0.05);
    assertAllTransformsFinite(view.group, `16-slot saturation update ${step}`);
    assertMaterialsAndHdrAudit(view.group, `16-slot saturation update ${step}`);
  }
  assertZeroAllocations('after 16-slot saturation + overflow recycle');

  // 3C. clear() resets activeCount() to 0 and hides all roots
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `clear() must hide slot root "${child.name}"`);
  }
  assertZeroAllocations('after clear()');

  // 3D. syncCraters(entries, dt, time): 4-crater eruption -> in-place update -> omit 2 -> graceful sink -> drop to 2
  let simTime = 10.0;
  const makeFourEntries = (offsetX: number, radiusScale: number): ImpactCraterEntry[] => [
    { id: 'crater-molten', kind: 'molten_caldera_slam', x: -10 + offsetX, y: 0, z: 0, yaw: 0.1, radius: 2.15 * radiusScale },
    { id: 'crater-glacial', kind: 'glacial_shatter_burst', x: -3.5 + offsetX, y: 0, z: 0, yaw: 0.2, radius: 2.15 * radiusScale },
    { id: 'crater-tempest', kind: 'tempest_thunder_crater', x: 3.5 + offsetX, y: 0, z: 0, yaw: 0.3, radius: 2.20 * radiusScale },
    { id: 'crater-void', kind: 'nightlord_void_fissure', x: 10 + offsetX, y: 0, z: 0, yaw: 0.4, radius: 2.25 * radiusScale, colorHex: 0xffffff },
  ];

  // Initial sync activates 4 slots
  simTime += 0.05;
  view.syncCraters(makeFourEntries(0, 1.0), 0.05, simTime);
  assert.equal(view.activeCount(), 4, 'syncCraters with 4 entries must activate 4 slots');

  // Erupt smoothly across 0.50s (10 steps of 0.05s > SYNC_ERUPT_DURATION 0.42s) while updating in-place
  for (let i = 1; i <= 10; i++) {
    simTime += 0.05;
    view.syncCraters(makeFourEntries(i * 0.2, 1.0 + i * 0.015), 0.05, simTime);
    assert.equal(view.activeCount(), 4, `syncCraters eruption/smolder step ${i} must keep 4 active craters`);
  }
  assertZeroAllocations('after syncCraters 4-crater eruption + in-place updates');
  assertMaterialsAndHdrAudit(view.group, 'syncCraters 4-crater smoldering state');

  // Confirm in-place position updates, flush rim contact, & staggered ground layers on all 4 synced craters
  const finalOffsetX = 10 * 0.2;
  const expectedXByKind: Record<ImpactCraterKind, number> = {
    molten_caldera_slam: -10 + finalOffsetX,
    glacial_shatter_burst: -3.5 + finalOffsetX,
    tempest_thunder_crater: 3.5 + finalOffsetX,
    nightlord_void_fissure: 10 + finalOffsetX,
  };
  for (const kind of IMPACT_CRATER_KINDS) {
    const slotRoot = findSingleActiveSlot(view, kind);
    assert.ok(
      Math.abs(slotRoot.position.x - expectedXByKind[kind]) < 1e-5,
      `${kind}: syncCraters must update position in-place (expected x=${expectedXByKind[kind]}, got ${slotRoot.position.x})`,
    );
    const box = computeVisibleWorldBox3(slotRoot);
    const groundLayer = getNamedChildGroup(slotRoot, `crater_groundLayer_${kind}_`);
    const groundBox = computeVisibleWorldBox3(groundLayer);
    assert.equal(box.isEmpty(), false, `${kind}: synced crater must have visible geometry`);
    assert.equal(groundBox.isEmpty(), false, `${kind}: synced crater must have visible groundLayer`);
    assert.ok(box.min.y >= MIN_RIM_CONTACT_Y, `${kind}: synced crater must stay above floor (minY=${box.min.y.toFixed(4)})`);
    assert.ok(groundBox.min.y >= MIN_GROUND_LAYER_Y, `${kind}: synced crater groundLayer must stay staggered (groundMinY=${groundBox.min.y.toFixed(4)})`);
  }

  // Omit 2 entries (retain molten_caldera_slam & tempest_thunder_crater) -> triggers graceful sink on omitted 2
  const twoEntries: ImpactCraterEntry[] = [
    { id: 'crater-molten', kind: 'molten_caldera_slam', x: -8.0, y: 0, z: 0, yaw: 0.1, radius: 2.3 },
    { id: 'crater-tempest', kind: 'tempest_thunder_crater', x: 5.5, y: 0, z: 0, yaw: 0.3, radius: 2.3 },
  ];

  // Immediately after omitting (dt = 0.05s < SYNC_SINK_DURATION 0.48s), activeCount() stays 4 briefly while sinking
  simTime += 0.05;
  view.syncCraters(twoEntries, 0.05, simTime);
  assert.equal(
    view.activeCount(),
    4,
    'omitting 2 synced entries must keep activeCount() === 4 briefly while graceful sink runs',
  );

  // Advance another 0.50s (10 steps of 0.05s; total sink elapsed 0.55s > SYNC_SINK_DURATION 0.48s) -> drops cleanly to 2
  for (let i = 0; i < 10; i++) {
    simTime += 0.05;
    view.syncCraters(twoEntries, 0.05, simTime);
  }
  assert.equal(view.activeCount(), 2, 'after 0.55s sink window, activeCount() must drop cleanly to 2');
  assert.equal(getSlotRoot(view, 'molten_caldera_slam', 0).visible, true, 'retained molten_caldera_slam must stay visible');
  assert.equal(getSlotRoot(view, 'tempest_thunder_crater', 0).visible, true, 'retained tempest_thunder_crater must stay visible');
  assert.equal(getSlotRoot(view, 'glacial_shatter_burst', 0).visible, false, 'omitted glacial_shatter_burst must hide after sink');
  assert.equal(getSlotRoot(view, 'nightlord_void_fissure', 0).visible, false, 'omitted nightlord_void_fissure must hide after sink');
  assertZeroAllocations('after syncCraters omit 2 + graceful sink');

  // clear() cleans up synced craters cleanly
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset synced activeCount() to 0');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `clear() must hide synced slot root "${child.name}"`);
  }

  // 3E. Instrumented single-pass dispose(), idempotent double dispose(), & post-dispose no-op safety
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
  const callsAfterFirstDispose = totalDisposeCalls;
  assert.doesNotThrow(() => view.dispose(), 'second dispose() call must be completely idempotent');

  assert.equal(scene.children.includes(view.group), false, 'dispose() must remove view.group from scene');
  assert.equal(scene.children.length, 0, 'scene.children must be empty after dispose()');
  assert.equal(view.activeCount(), 0, 'activeCount() must be 0 after dispose()');
  assert.equal(disposedGeos.size, baseline.geos.size, 'first dispose() must dispose every pooled geometry');
  assert.equal(disposedMats.size, baseline.mats.size, 'first dispose() must dispose every pooled material');
  assert.equal(totalDisposeCalls, callsAfterFirstDispose, 'second dispose() must be a strict no-op');

  // Post-dispose spawnCrater() / syncCraters() / update() / clear() are safe no-ops
  assert.equal(view.spawnCrater('molten_caldera_slam', 0, 0, 0), -1, 'spawnCrater() after dispose() must return -1');
  assert.equal(
    view.spawnCrater('nightlord_void_fissure', 1, 0, 2, { radius: 2.5, duration: 3.0, colorHex: 0xffffff }),
    -1,
    'spawnCrater() after dispose() with opts must return -1',
  );
  assert.doesNotThrow(() => view.syncCraters(twoEntries, 0.05, simTime + 0.05), 'syncCraters() after dispose() must not throw');
  assert.doesNotThrow(() => view.update(0.05), 'update() after dispose() must not throw');
  assert.doesNotThrow(() => view.clear(), 'clear() after dispose() must not throw');
  assert.equal(view.activeCount(), 0, 'activeCount() stays 0 after post-dispose calls');
  assert.equal(scene.children.length, 0, 'scene.children stays empty after post-dispose calls');
});

// ============================================================================
// Suite 4 — BA2 Regression Audit: 0 Unnamed Meshes, Smooth Shockwave Fade,
//           Conformed Shard Cleavage Seams, Sculpted >= 10,000 Tris, & Fit
// ============================================================================

test('ImpactCraterVfxView: BA2 Regression Audit (0 unnamed meshes, smooth shockwave fade u=0.16..0.34, conformed shard cleavage seams, >= 10,000 total sculpted tris, glacial contrast & molten wedge seating)', () => {
  const scene = new THREE.Scene();
  const view = new ImpactCraterVfxView(scene);

  // 4A. Zero unnamed meshes across the entire 16-slot pool & valid UV attributes on every ShaderMaterial mesh
  const allPoolMeshes = collectMeshes(view.group);
  const unnamedMeshes: string[] = [];
  for (const mesh of allPoolMeshes) {
    if (!mesh.name || mesh.name.trim().length === 0) {
      unnamedMeshes.push(`${mesh.parent?.name || '<root>'}/${mesh.type}`);
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (mat instanceof THREE.ShaderMaterial) {
        const uv = mesh.geometry.attributes.uv as THREE.BufferAttribute | undefined;
        const pos = mesh.geometry.attributes.position as THREE.BufferAttribute | undefined;
        assert.ok(
          uv && pos && uv.count === pos.count,
          `ShaderMaterial mesh "${mesh.name}" must provide matching UV attribute`,
        );
      }
    }
  }
  assert.deepEqual(
    unnamedMeshes,
    [],
    `expected 0 unnamed meshes across all 4 crater archetypes (found ${unnamedMeshes.length}: ${unnamedMeshes.slice(0, 8).join(', ')})`,
  );

  // 4B. Sculpted triangle count >= 10,000 total across the 4 archetypes & >= 40 tris per rim wedge
  const auditDuration = 3.2;
  for (let i = 0; i < IMPACT_CRATER_KINDS.length; i++) {
    view.spawnCrater(IMPACT_CRATER_KINDS[i], i * 9.0, 0, 0, { duration: auditDuration });
  }
  advanceToAge(view, 0, auditDuration * 0.16, 0.04);

  let totalSculptedTris = 0;
  const wedgePatterns = [
    /^mg_molten_wedge_body_\d+$/,
    /^mg_glacial_spire_body_\d+$/,
    /^tv_slab_body_\d+$/,
    /^tv_nv_monolith_tooth_\d+$/,
  ];
  let wedgesChecked = 0;

  for (const kind of IMPACT_CRATER_KINDS) {
    const slotRoot = findSingleActiveSlot(view, kind);
    const visibleMeshes = collectVisibleMeshes(slotRoot);
    const kindTris = countTriangles(visibleMeshes);
    totalSculptedTris += kindTris;
    assert.ok(
      kindTris >= 2000,
      `${kind}: expected >= 2,000 sculpted triangles at peak eruption u=0.16 (got ${kindTris})`,
    );

    for (const mesh of visibleMeshes) {
      if (wedgePatterns.some((re) => re.test(mesh.name))) {
        const wTris = countTriangles([mesh]);
        assert.ok(
          wTris >= 40,
          `${kind}: rim wedge "${mesh.name}" must be multi-tiered sculpted geometry (>= 40 tris, got ${wTris})`,
        );
        wedgesChecked++;
      }
    }
  }
  assert.equal(wedgesChecked, 9 + 8 + 8 + 8, 'expected to audit all 33 primary sculpted rim wedges across all 4 archetypes');
  assert.ok(
    totalSculptedTris >= 10000,
    `expected >= 10,000 total sculpted triangles across the 4 crater archetypes (got ${totalSculptedTris})`,
  );

  // 4C. Nightlord void shard cleavage seam bounding radius <= shard rock bounding radius (no floating loops!)
  const nightlordSlot = findSingleActiveSlot(view, 'nightlord_void_fissure');
  let shardsChecked = 0;
  for (let i = 0; i < 8; i++) {
    const rock = nightlordSlot.getObjectByName(`tv_nv_shard_rock_${i}`);
    const seam = nightlordSlot.getObjectByName(`tv_nv_shard_seam_${i}`);
    assert.ok(rock instanceof THREE.Mesh, `missing tv_nv_shard_rock_${i}`);
    assert.ok(seam instanceof THREE.Mesh, `missing tv_nv_shard_seam_${i}`);

    rock.geometry.computeBoundingSphere();
    seam.geometry.computeBoundingSphere();
    const rockBS = rock.geometry.boundingSphere;
    const seamBS = seam.geometry.boundingSphere;
    assert.ok(rockBS && seamBS, `shard ${i}: bounding spheres must be computable`);
    assert.ok(
      seamBS.radius <= rockBS.radius + 1e-4,
      `tv_nv_shard_${i}: cleavage seam boundingSphere.radius (${seamBS.radius.toFixed(4)}) `
      + `must stay <= rock boundingSphere.radius (${rockBS.radius.toFixed(4)})`,
    );

    const maxOriginRadius = (geo: THREE.BufferGeometry): number => {
      const p = geo.attributes.position as THREE.BufferAttribute;
      let maxR = 0;
      for (let v = 0; v < p.count; v++) {
        const r = Math.hypot(p.getX(v), p.getY(v), p.getZ(v));
        if (r > maxR) maxR = r;
      }
      return maxR;
    };
    const rockMaxR = maxOriginRadius(rock.geometry);
    const seamMaxR = maxOriginRadius(seam.geometry);
    assert.ok(
      seamMaxR <= rockMaxR + 1e-4,
      `tv_nv_shard_${i}: cleavage seam max origin radius (${seamMaxR.toFixed(4)}) `
      + `must stay <= rock max origin radius (${rockMaxR.toFixed(4)})`,
    );
    shardsChecked++;
  }
  assert.equal(shardsChecked, 8, 'expected to audit all 8 levitating nightlord void shards');

  // 4D. Molten obsidian wedge core sits flush inside basalt wedge (no detached back triangle)
  const moltenSlot = findSingleActiveSlot(view, 'molten_caldera_slam');
  for (let i = 0; i < 9; i++) {
    const body = moltenSlot.getObjectByName(`mg_molten_wedge_body_${i}`);
    const obs = moltenSlot.getObjectByName(`mg_molten_wedge_obsidian_${i}`);
    assert.ok(body instanceof THREE.Mesh, `missing mg_molten_wedge_body_${i}`);
    assert.ok(obs instanceof THREE.Mesh, `missing mg_molten_wedge_obsidian_${i}`);
    body.geometry.computeBoundingBox();
    obs.geometry.computeBoundingBox();
    const bBox = body.geometry.boundingBox!;
    const oBox = obs.geometry.boundingBox!;
    const obsMinZ = oBox.min.z + obs.position.z;
    const obsMaxZ = oBox.max.z + obs.position.z;
    assert.ok(
      obsMinZ >= bBox.min.z - 0.01 && obsMaxZ <= bBox.max.z + 0.01,
      `mg_molten_wedge_${i}: obsidian inlay Z range [${obsMinZ.toFixed(3)}, ${obsMaxZ.toFixed(3)}] `
      + `must sit flush inside basalt body Z range [${bBox.min.z.toFixed(3)}, ${bBox.max.z.toFixed(3)}]`,
    );
  }

  // 4E. Glacial chromatic separation: deep royal sapphire primary vs icy cyan secondary
  const glacialSpec = getSpec('glacial_shatter_burst');
  assert.ok(
    glacialSpec.primaryHdr[0] <= 0.14 && glacialSpec.primaryHdr[1] <= 0.58 && glacialSpec.primaryHdr[2] >= 1.50,
    `glacial_shatter_burst primaryHdr must be deep royal sapphire (got [${glacialSpec.primaryHdr.join(', ')}])`,
  );
  assert.ok(
    glacialSpec.secondaryHdr[1] - glacialSpec.primaryHdr[1] >= 0.80,
    `glacial_shatter_burst secondaryHdr green (${glacialSpec.secondaryHdr[1]}) must cleanly separate from royal sapphire primaryHdr green (${glacialSpec.primaryHdr[1]})`,
  );

  // 4F. Smooth shockwave opacity fade across u = 0.16..0.34 on ALL 4 archetypes (no hard 1-frame pop-off)
  const shockMeshNamesByKind: Record<ImpactCraterKind, readonly string[]> = {
    molten_caldera_slam: ['mg_molten_shockwave_ring'],
    glacial_shatter_burst: ['mg_glacial_shock_ring'],
    tempest_thunder_crater: ['tv_shock_outer', 'tv_shock_inner'],
    nightlord_void_fissure: ['tv_nv_void_shock'],
  };

  for (const kind of IMPACT_CRATER_KINDS) {
    view.clear();
    const dur = getSpec(kind).defaultDuration;
    view.spawnCrater(kind, 0, 0, 0, { duration: dur });
    const slotRoot = findSingleActiveSlot(view, kind);

    const shockMeshes = shockMeshNamesByKind[kind].map((name) => {
      const m = slotRoot.getObjectByName(name);
      assert.ok(m instanceof THREE.Mesh, `${kind}: missing shockwave mesh "${name}"`);
      assert.ok(
        m.material instanceof THREE.ShaderMaterial,
        `${kind}: shockwave mesh "${name}" must use dedicated ShaderMaterial (not flat MeshBasicMaterial)`,
      );
      return m;
    });

    const sampleUs = [0.16, 0.19, 0.22, 0.25, 0.28, 0.31, 0.34, 0.38];
    const traces: number[][] = shockMeshes.map(() => []);
    let age = 0;

    for (const uTarget of sampleUs) {
      age = advanceToAge(view, age, dur * uTarget, 0.02);
      for (let mi = 0; mi < shockMeshes.length; mi++) {
        const mesh = shockMeshes[mi];
        const effOp = mesh.visible ? getEffectiveOpacity(mesh.material as THREE.Material) : 0;
        traces[mi].push(effOp);
      }
    }

    for (let mi = 0; mi < shockMeshes.length; mi++) {
      const name = shockMeshes[mi].name;
      const trace = traces[mi];
      // Active and visible at u = 0.16
      assert.ok(
        trace[0] >= 0.45,
        `${kind}/${name}: expected strong visible shockwave at u=0.16 (got opacity=${trace[0].toFixed(4)})`,
      );
      // Smooth monotonic fade from u = 0.16 to u = 0.34 without any hard jump
      for (let s = 1; s <= 6; s++) {
        const prev = trace[s - 1];
        const curr = trace[s];
        const drop = prev - curr;
        assert.ok(
          curr < prev - 0.005,
          `${kind}/${name}: shockwave opacity must strictly decrease from u=${sampleUs[s - 1]} (${prev.toFixed(4)}) `
          + `to u=${sampleUs[s]} (${curr.toFixed(4)})`,
        );
        assert.ok(
          drop <= 0.24,
          `${kind}/${name}: shockwave opacity drop (${drop.toFixed(4)}) from u=${sampleUs[s - 1]} to u=${sampleUs[s]} `
          + `must be smooth without hard 1-frame pop-off`,
        );
      }
      // Still softly fading (not popped to 0 prematurely) at u = 0.34, then cleanly dissolved by u = 0.38
      assert.ok(
        trace[6] > 0.005 && trace[6] < 0.18,
        `${kind}/${name}: expected soft residual tail at u=0.34 (got ${trace[6].toFixed(4)})`,
      );
      assert.ok(
        trace[7] <= 0.002,
        `${kind}/${name}: expected shockwave cleanly dissolved by u=0.38 (got ${trace[7].toFixed(4)})`,
      );
    }
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});
