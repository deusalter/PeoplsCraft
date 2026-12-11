// Milestone B25: Unit tests for Pooled, Zero-Allocation Sculpted 3D Orbital Sky-Beams,
// Judgment Pillars & Boss Telegraph Strikes (`src/render/orbitalBeamVfx.ts`).
// 1. Static & Runtime AAA Craft Audit (zero BoxGeometry/BoxBufferGeometry, zero AdditiveBlending,
//    explicit NormalBlending, Math.pow(..., 2.2) sRGB-to-linear decoding, upward rim attenuation
//    `1 - ny * ny * 0.85`, <= 0.90 vertex clamp, ORBITAL_BEAM_MAX_HDR === 1.8, all 4 specs <= 1.8,
//    MeshBasicMaterial & ShaderMaterial HDR <= 1.801, ShaderMaterial transparent/depthWrite/NormalBlending,
//    vertex colors <= 0.905, non-empty descriptive `.name` on every child Mesh, and >= 14 sculpted
//    meshes & >= 500 triangles per slot)
// 2. Grounding (minY >= 0.014), High-Altitude Overhead Eclipse Disc ([5.75, 6.85]), Radial Clearances
//    for Orbiting Halo/Arc Rings, & True 4-Stage Animation Lifecycle
//    (Anticipation Lock-On -> Explosive Snap Overshoot -> Sustained Pillar Roar -> Scorched Afterglow & Auto-Release)
// 3. Zero-Allocation 16-Slot Pooling, `spawn()` (Vector3 / tuple / {x,y,z}) + `spawnAt()` + `syncBeams()`,
//    Oldest-Slot Recycling, `clear()`, & Idempotent `dispose()`
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  ORBITAL_BEAM_KINDS,
  ORBITAL_BEAM_MAX_HDR,
  ORBITAL_BEAM_SPECS,
  OrbitalBeamVfxView,
  srgbHexToLinear,
  type OrbitalBeamEntry,
  type OrbitalBeamKind,
  type OrbitalBeamSpec,
} from '../../src/render/orbitalBeamVfx';

const EXPECTED_KINDS: readonly OrbitalBeamKind[] = [
  'solar_judgment_pillar',
  'glacial_lance_barrage',
  'tempest_sky_smite',
  'nightlord_eclipse_beam',
];

const POOL_PER_KIND = 4;
const TOTAL_POOL_SLOTS = EXPECTED_KINDS.length * POOL_PER_KIND;
const SPEC_HDR_LIMIT = ORBITAL_BEAM_MAX_HDR + 1e-6;
const RUNTIME_HDR_LIMIT = 1.801;
const VERTEX_COLOR_LIMIT = 0.905;
const MIN_GROUNDING_Y = 0.014;
const MIN_RADIAL_CLEARANCE = 0.02;

const SPEC_BY_KIND = new Map<OrbitalBeamKind, OrbitalBeamSpec>(
  ORBITAL_BEAM_SPECS.map((s) => [s.key, s]),
);

function getSpec(kind: OrbitalBeamKind): OrbitalBeamSpec {
  const spec = SPEC_BY_KIND.get(kind);
  assert.ok(spec, `ORBITAL_BEAM_SPECS missing spec for "${kind}"`);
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

function getSlotRoot(view: OrbitalBeamVfxView, kind: OrbitalBeamKind, slotIndex = 0): THREE.Group {
  const root = view.group.getObjectByName(`orbital_beam_${kind}_${slotIndex}`);
  assert.ok(root instanceof THREE.Group, `missing pooled slot root "orbital_beam_${kind}_${slotIndex}"`);
  return root;
}

function findSingleActiveSlot(view: OrbitalBeamVfxView, kind: OrbitalBeamKind): THREE.Group {
  const prefix = `orbital_beam_${kind}_`;
  const active: THREE.Group[] = [];
  for (const child of view.group.children) {
    if (child instanceof THREE.Group && child.name.startsWith(prefix) && child.visible) {
      active.push(child);
    }
  }
  assert.equal(active.length, 1, `expected exactly 1 active slot for "${kind}" (found ${active.length})`);
  return active[0];
}

function getNamedLayer(slotRoot: THREE.Group, exactName: string): THREE.Group {
  const layer = slotRoot.getObjectByName(exactName);
  assert.ok(layer instanceof THREE.Group, `missing child layer "${exactName}" under "${slotRoot.name}"`);
  return layer;
}

function hasBeamShaderMaterial(mesh: THREE.Mesh): boolean {
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  return mats.some((m) => m instanceof THREE.ShaderMaterial);
}

function getBeamShaderMaterial(slotRoot: THREE.Group, kind: OrbitalBeamKind): THREE.ShaderMaterial {
  const columnLayer = getNamedLayer(slotRoot, `${kind}_column_layer`);
  let found: THREE.ShaderMaterial | null = null;
  const search = (root: THREE.Object3D): void => {
    root.traverse((obj) => {
      if (found || !(obj instanceof THREE.Mesh)) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m instanceof THREE.ShaderMaterial) {
          found = m;
          break;
        }
      }
    });
  };
  search(columnLayer);
  if (!found) search(slotRoot);
  assert.ok(found, `${kind}: missing dark-core + Fresnel ShaderMaterial on beam slot`);
  return found;
}

function advanceTime(view: OrbitalBeamVfxView, totalDt: number, stepDt = 0.04): void {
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

function assertMaterialsAndHdrAudit(root: THREE.Object3D, context: string): void {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points)) return;

    if (obj instanceof THREE.Mesh) {
      // Every single child THREE.Mesh must carry a non-empty descriptive .name
      assert.ok(
        typeof obj.name === 'string' && obj.name.trim().length > 0,
        `${context}: every child THREE.Mesh must have a non-empty descriptive .name`,
      );

      // Every geometry with a color attribute must have finite channels strictly <= 0.905
      const colAttr = obj.geometry.attributes.color as THREE.BufferAttribute | undefined;
      if (colAttr) {
        for (let i = 0; i < colAttr.count; i++) {
          const r = colAttr.getX(i);
          const g = colAttr.getY(i);
          const b = colAttr.getZ(i);
          assert.ok(
            Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)
            && r >= -1e-4 && g >= -1e-4 && b >= -1e-4,
            `${context}: "${obj.name}" vertex color[${i}] must be finite >= 0`,
          );
          assert.ok(
            r <= VERTEX_COLOR_LIMIT && g <= VERTEX_COLOR_LIMIT && b <= VERTEX_COLOR_LIMIT,
            `${context}: "${obj.name}" vertex color[${i}] (${r.toFixed(4)}, ${g.toFixed(4)}, ${b.toFixed(4)}) exceeds <= ${VERTEX_COLOR_LIMIT} clamp`,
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
        for (const reqUniform of ['uCoreColor', 'uRimColor', 'uVeinColor'] as const) {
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

const _tmpVec = new THREE.Vector3();
const _tmpScale = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpPos = new THREE.Vector3();
const _tmpInstMat = new THREE.Matrix4();
const _tmpWorldMat = new THREE.Matrix4();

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

function computeVisibleWorldBox3(root: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const walk = (obj: THREE.Object3D): void => {
    if (!obj.visible) return;
    if (obj instanceof THREE.Mesh) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      if (mats.some((m) => isMaterialVisible(m))) {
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

function computeMeshWorldBox3(mesh: THREE.Mesh): THREE.Box3 {
  const box = new THREE.Box3();
  expandBoxByMesh(box, mesh);
  return box;
}

interface RadialBandStats {
  minR: number;
  maxR: number;
  minY: number;
  maxY: number;
  sampleCount: number;
}

/**
 * Measures horizontal radial extent `Math.hypot(vx - centerX, vz - centerZ)` across all
 * world-transformed vertices of visible meshes inside `root` matching `meshFilter`
 * whose world Y falls in [yMin, yMax].
 */
function measureHorizontalRadialBand(
  root: THREE.Object3D,
  centerX = 0,
  centerZ = 0,
  yMin = -Infinity,
  yMax = Infinity,
  meshFilter?: (mesh: THREE.Mesh) => boolean,
): RadialBandStats {
  root.updateMatrixWorld(true);
  let minR = Infinity;
  let maxR = -Infinity;
  let foundMinY = Infinity;
  let foundMaxY = -Infinity;
  let sampleCount = 0;

  const visitVertex = (vx: number, vy: number, vz: number): void => {
    if (vy < yMin || vy > yMax) return;
    const r = Math.hypot(vx - centerX, vz - centerZ);
    if (r < minR) minR = r;
    if (r > maxR) maxR = r;
    if (vy < foundMinY) foundMinY = vy;
    if (vy > foundMaxY) foundMaxY = vy;
    sampleCount++;
  };

  const walk = (obj: THREE.Object3D): void => {
    if (!obj.visible) return;
    if (obj instanceof THREE.Mesh) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      if (mats.some((m) => isMaterialVisible(m)) && (!meshFilter || meshFilter(obj))) {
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
                visitVertex(_tmpVec.x, _tmpVec.y, _tmpVec.z);
              }
            }
          } else {
            for (let i = 0; i < posAttr.count; i++) {
              _tmpVec.fromBufferAttribute(posAttr, i).applyMatrix4(obj.matrixWorld);
              visitVertex(_tmpVec.x, _tmpVec.y, _tmpVec.z);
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
  return { minR, maxR, minY: foundMinY, maxY: foundMaxY, sampleCount };
}

function getRelativePathName(obj: THREE.Object3D, stopAt: THREE.Object3D): string {
  const names: string[] = [];
  let cur: THREE.Object3D | null = obj;
  while (cur && cur !== stopAt) {
    if (cur.name) names.push(cur.name);
    cur = cur.parent;
  }
  return names.join('/');
}

function recordLayerTransforms(root: THREE.Object3D): number[] {
  const out: number[] = [];
  root.traverse((obj) => {
    if (obj === root) return;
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

test('OrbitalBeamVfxView: Static & Runtime AAA Craft Audit (zero BoxGeometry/AdditiveBlending, HDR <= 1.80, Named Meshes, Dark-Core + Fresnel Shader, Rich Sculpted Geometry)', () => {
  // 1A. Static source audit on src/render/orbitalBeamVfx.ts
  const srcPath = path.resolve(process.cwd(), 'src/render/orbitalBeamVfx.ts');
  const srcText = fs.readFileSync(srcPath, 'utf8');
  const codeOnly = srcText
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

  assert.equal(/\bBoxGeometry\b/.test(codeOnly), false, 'orbitalBeamVfx.ts must contain ZERO BoxGeometry occurrences');
  assert.equal(/\bBoxBufferGeometry\b/.test(codeOnly), false, 'orbitalBeamVfx.ts must contain ZERO BoxBufferGeometry occurrences');
  assert.equal(/\bAdditiveBlending\b/.test(codeOnly), false, 'orbitalBeamVfx.ts must contain ZERO AdditiveBlending occurrences');
  assert.match(
    codeOnly,
    /\bNormalBlending\b/,
    'orbitalBeamVfx.ts must explicitly enforce THREE.NormalBlending',
  );
  assert.match(
    codeOnly,
    /Math\.pow\(.+?,\s*2\.2\)/,
    'orbitalBeamVfx.ts must perform Math.pow(..., 2.2) sRGB-to-linear decoding',
  );
  assert.match(
    codeOnly,
    /1\s*-\s*ny\s*\*\s*ny\s*\*\s*0\.85/,
    'orbitalBeamVfx.ts must include explicit upward rim attenuation `1 - ny * ny * 0.85`',
  );
  assert.match(
    codeOnly,
    /clamp\([^;]+,\s*0\s*,\s*0\.90?\)/,
    'orbitalBeamVfx.ts must clamp baked vertex color channels to <= 0.90',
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

  // 1C. Verify exported ORBITAL_BEAM_MAX_HDR === 1.8 and all 4 specs strictly <= 1.8
  assert.equal(ORBITAL_BEAM_MAX_HDR, 1.8, 'ORBITAL_BEAM_MAX_HDR must equal 1.8');
  assert.deepEqual(
    [...ORBITAL_BEAM_KINDS],
    [...EXPECTED_KINDS],
    'ORBITAL_BEAM_KINDS must contain the exact 4 orbital sky-beam archetypes',
  );
  assert.equal(ORBITAL_BEAM_SPECS.length, 4, 'ORBITAL_BEAM_SPECS must contain all 4 sky-beam specs');
  assert.deepEqual(
    ORBITAL_BEAM_SPECS.map((s) => s.key),
    [...EXPECTED_KINDS],
    'ORBITAL_BEAM_SPECS keys must match ORBITAL_BEAM_KINDS',
  );
  for (const spec of ORBITAL_BEAM_SPECS) {
    assert.ok(spec.label.length > 0, `${spec.key}: spec.label must be non-empty`);
    assert.ok(spec.subtitle.length > 0, `${spec.key}: spec.subtitle must be non-empty`);
    assert.ok(spec.defaultRadius >= 0.8 && spec.defaultRadius <= 3.0, `${spec.key}: defaultRadius out of range`);
    assert.ok(spec.defaultHeight >= 5.5 && spec.defaultHeight <= 10.0, `${spec.key}: defaultHeight out of range`);
    assert.ok(spec.defaultDuration >= 1.5 && spec.defaultDuration <= 6.0, `${spec.key}: defaultDuration out of range`);
    for (const ch of [
      ...spec.primaryHdr,
      ...spec.secondaryHdr,
      ...spec.columnCoreRgb,
      ...spec.darkCoreRgb,
    ]) {
      assert.ok(
        Number.isFinite(ch) && ch >= 0 && ch <= SPEC_HDR_LIMIT,
        `${spec.key}: spec RGB/HDR channel ${ch} must stay strictly in [0..${ORBITAL_BEAM_MAX_HDR}]`,
      );
    }
  }

  // 1D. Runtime pool & sculpted geometry/material audit
  const scene = new THREE.Scene();
  const view = new OrbitalBeamVfxView(scene);

  const poolMeshes = collectMeshes(view.group);
  assert.ok(
    poolMeshes.length >= TOTAL_POOL_SLOTS * 14,
    `expected rich pre-allocated sculpted beam pool (>= ${TOTAL_POOL_SLOTS * 14} meshes, got ${poolMeshes.length})`,
  );
  for (const mesh of poolMeshes) {
    assert.ok(
      typeof mesh.name === 'string' && mesh.name.trim().length > 0,
      `pooled child THREE.Mesh must have a non-empty descriptive .name (parent="${mesh.parent?.name ?? 'none'}")`,
    );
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

  // Verify sculpted richness per archetype slot (>= 14 meshes & >= 500 triangles)
  for (const kind of ORBITAL_BEAM_KINDS) {
    const slotRoot = getSlotRoot(view, kind, 0);
    const slotMeshes = collectMeshes(slotRoot);
    const tris = countTriangles(slotMeshes);
    assert.ok(
      slotMeshes.length >= 14,
      `${kind}: expected >= 14 sculpted meshes per slot (got ${slotMeshes.length})`,
    );
    assert.ok(
      tris >= 500,
      `${kind}: expected >= 500 sculpted triangles per slot (got ${tris})`,
    );
  }

  // Spawn all 4 sky-beams across all 4 lifecycle stages (anticipation, snap, roar, afterglow)
  // under both default chromatic palettes & bright 0xffffff colorHex override
  const palettes: Array<{ label: string; colorHex: number | undefined }> = [
    { label: 'default palette', colorHex: undefined },
    { label: 'bright white override 0xffffff', colorHex: 0xffffff },
  ];
  const stageChecks: Array<{ label: string; u: number }> = [
    { label: 'anticipation', u: 0.16 },
    { label: 'snap', u: 0.36 },
    { label: 'roar', u: 0.56 },
    { label: 'afterglow', u: 0.90 },
  ];

  for (const palette of palettes) {
    for (const stage of stageChecks) {
      view.clear();
      for (let i = 0; i < ORBITAL_BEAM_KINDS.length; i++) {
        const kind = ORBITAL_BEAM_KINDS[i];
        const slotId = view.spawnAt(kind, i * 8.0, 0, 0, {
          yaw: i * 0.22,
          initialProgress: stage.u,
          colorHex: palette.colorHex,
        });
        assert.ok(slotId >= 0, `spawnAt(${kind}) must return valid slot id`);
      }
      assert.equal(view.activeCount(), 4, 'all 4 orbital sky-beams must be active');
      assertAllTransformsFinite(view.group, `${palette.label} @ ${stage.label}`);
      assertMaterialsAndHdrAudit(view.group, `${palette.label} @ ${stage.label}`);

      if (palette.colorHex === undefined && stage.label === 'roar') {
        for (const kind of ORBITAL_BEAM_KINDS) {
          const slotRoot = findSingleActiveSlot(view, kind);
          const groundLayer = getNamedLayer(slotRoot, `${kind}_ground_layer`);
          const columnLayer = getNamedLayer(slotRoot, `${kind}_column_layer`);
          const orbitalLayer = getNamedLayer(slotRoot, `${kind}_orbital_layer`);

          assert.ok(collectVisibleMeshes(groundLayer).length >= 1, `${kind}: groundLayer must have visible sculpted meshes at roar`);
          assert.ok(collectVisibleMeshes(columnLayer).length >= 1, `${kind}: columnLayer must have visible sculpted column meshes at roar`);
          assert.ok(collectVisibleMeshes(orbitalLayer).length >= 1, `${kind}: orbitalLayer must have visible sculpted orbital meshes at roar`);
          assert.ok(getBeamShaderMaterial(slotRoot, kind) instanceof THREE.ShaderMaterial);
        }
      }
    }
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Suite 2 — Grounding, Overhead Eclipse Altitude, Radial Clearances &
//           True 4-Stage Animation Lifecycle
// ============================================================================

test('OrbitalBeamVfxView: Grounding (minY >= 0.014), Overhead Eclipse Altitude, Radial Clearances & 4-Stage Animation Lifecycle', () => {
  const scene = new THREE.Scene();
  const view = new OrbitalBeamVfxView(scene);

  for (const kind of ORBITAL_BEAM_KINDS) {
    const spec = getSpec(kind);

    // 2A. Anticipation (u = 0.16): ground telegraph sigil visible & grounded, column alpha near 0
    view.clear();
    const antId = view.spawnAt(kind, 0, 0, 0, {
      radius: spec.defaultRadius,
      height: spec.defaultHeight,
      duration: spec.defaultDuration,
      yaw: 0.15,
      initialProgress: 0.16,
    });
    assert.ok(antId >= 0, `${kind}: spawn at anticipation must succeed`);

    const antRoot = findSingleActiveSlot(view, kind);
    const antGround = getNamedLayer(antRoot, `${kind}_ground_layer`);
    const antBeamMat = getBeamShaderMaterial(antRoot, kind);

    assertAllTransformsFinite(antRoot, `${kind} @ anticipation (0.16)`);
    const antGroundBox = computeVisibleWorldBox3(antGround);
    const antOverallBox = computeVisibleWorldBox3(antRoot);
    const antGroundSize = new THREE.Vector3();
    assert.equal(antGroundBox.isEmpty(), false, `${kind} @ anticipation: groundLayer telegraph sigil must be visible`);
    assert.equal(antOverallBox.isEmpty(), false, `${kind} @ anticipation: visible beam geometry required`);
    antGroundBox.getSize(antGroundSize);
    assert.ok(
      antGroundSize.x > 0.25 && antGroundSize.z > 0.25,
      `${kind} @ anticipation: groundLayer telegraph sigil must span > 0.25m in XZ (got ${antGroundSize.x.toFixed(3)} × ${antGroundSize.z.toFixed(3)})`,
    );
    assert.ok(
      antGroundBox.min.y >= MIN_GROUNDING_Y,
      `${kind} @ anticipation: groundLayer minY must stay cleanly grounded >= ${MIN_GROUNDING_Y} (got ${antGroundBox.min.y.toFixed(5)})`,
    );
    assert.ok(
      antOverallBox.min.y >= MIN_GROUNDING_Y,
      `${kind} @ anticipation: overall minY must stay cleanly grounded >= ${MIN_GROUNDING_Y} (got ${antOverallBox.min.y.toFixed(5)})`,
    );
    assert.ok(
      (antBeamMat.uniforms.uOpacity.value as number) < 0.05,
      `${kind} @ anticipation: main column uOpacity must remain near 0 (< 0.05, got ${(antBeamMat.uniforms.uOpacity.value as number).toFixed(4)})`,
    );

    // 2B. Snap + Impact Overshoot (u = 0.36): column slams down with surge > 0.6 & radial overshoot > roar
    view.clear();
    view.spawnAt(kind, 0, 0, 0, {
      radius: spec.defaultRadius,
      height: spec.defaultHeight,
      duration: spec.defaultDuration,
      yaw: 0.15,
      initialProgress: 0.36,
    });
    const snapRoot = findSingleActiveSlot(view, kind);
    const snapColLayer = getNamedLayer(snapRoot, `${kind}_column_layer`);
    const snapBeamMat = getBeamShaderMaterial(snapRoot, kind);
    assertAllTransformsFinite(snapRoot, `${kind} @ snap (0.36)`);

    const snapOpacity = snapBeamMat.uniforms.uOpacity.value as number;
    const snapSurge = snapBeamMat.uniforms.uSurge.value as number;
    assert.ok(
      snapOpacity > 0.8,
      `${kind} @ snap (0.36): main column must slam down with uOpacity > 0.8 (got ${snapOpacity.toFixed(4)})`,
    );
    assert.ok(
      snapSurge > 0.6,
      `${kind} @ snap (0.36): impact surge must exceed 0.6 (got ${snapSurge.toFixed(4)})`,
    );

    const snapBeamBand = measureHorizontalRadialBand(snapColLayer, 0, 0, 1.0, 5.5, hasBeamShaderMaterial);
    const snapColBand = snapBeamBand.sampleCount > 0
      ? snapBeamBand
      : measureHorizontalRadialBand(snapColLayer, 0, 0, 1.0, 5.5);
    assert.ok(snapColBand.sampleCount > 0, `${kind} @ snap (0.36): column must occupy mid-altitude band [1.0, 5.5]`);

    // 2C. Sustained Pillar Roar (u = 0.56 for grounding/spatial + u = 0.58 for steady state & frame-to-frame motion)
    view.clear();
    view.spawnAt(kind, 0, 0, 0, {
      radius: spec.defaultRadius,
      height: spec.defaultHeight,
      duration: spec.defaultDuration,
      yaw: 0.15,
      initialProgress: 0.56,
    });
    const roarRoot = findSingleActiveSlot(view, kind);
    const roarGround = getNamedLayer(roarRoot, `${kind}_ground_layer`);
    const roarColLayer = getNamedLayer(roarRoot, `${kind}_column_layer`);
    const roarOrbitalLayer = getNamedLayer(roarRoot, `${kind}_orbital_layer`);
    assertAllTransformsFinite(roarRoot, `${kind} @ roar (0.56)`);

    const roarGroundBox = computeVisibleWorldBox3(roarGround);
    const roarOverallBox = computeVisibleWorldBox3(roarRoot);
    assert.equal(roarGroundBox.isEmpty(), false, `${kind} @ roar (0.56): groundLayer must remain visible`);
    assert.equal(roarOverallBox.isEmpty(), false, `${kind} @ roar (0.56): beam geometry must be visible`);
    assert.ok(
      roarGroundBox.min.y >= MIN_GROUNDING_Y,
      `${kind} @ roar (0.56): groundLayer minY must stay cleanly grounded >= ${MIN_GROUNDING_Y} (got ${roarGroundBox.min.y.toFixed(5)})`,
    );
    assert.ok(
      roarOverallBox.min.y >= MIN_GROUNDING_Y,
      `${kind} @ roar (0.56): overall minY must stay cleanly grounded >= ${MIN_GROUNDING_Y} (got ${roarOverallBox.min.y.toFixed(5)})`,
    );
    assert.ok(
      roarOverallBox.max.y >= 5.5,
      `${kind} @ roar (0.56): sustained sky pillar must tower to maxY >= 5.5m (got ${roarOverallBox.max.y.toFixed(3)}m)`,
    );

    // Nightlord Eclipse Beam: verify overhead fractured dark-sun eclipse disc sits cleanly in [5.75, 6.85]
    if (kind === 'nightlord_eclipse_beam') {
      roarRoot.updateMatrixWorld(true);
      const visibleAll = collectVisibleMeshes(roarRoot);
      const taggedEclipseMeshes: THREE.Mesh[] = [];
      const highOrbitalMeshes: THREE.Mesh[] = [];
      const tmpCenter = new THREE.Vector3();

      for (const m of visibleAll) {
        const mBox = computeMeshWorldBox3(m);
        if (mBox.isEmpty()) continue;
        mBox.getCenter(tmpCenter);
        const relPath = getRelativePathName(m, roarRoot);
        if (/(disc|sun|occlud|eclipse_core|eclipse_ring|eclipse_corona|corona)/i.test(relPath) && tmpCenter.y >= 4.5) {
          taggedEclipseMeshes.push(m);
        }
        if (tmpCenter.y >= 5.0 && (relPath.includes('_orbital_layer') || mBox.min.y >= 4.8)) {
          highOrbitalMeshes.push(m);
        }
      }

      const eclipseMeshes = taggedEclipseMeshes.length > 0 ? taggedEclipseMeshes : highOrbitalMeshes;
      assert.ok(
        eclipseMeshes.length >= 1,
        'nightlord_eclipse_beam @ roar (0.56): must render high-altitude overhead eclipse disc meshes',
      );
      const eclipseBox = new THREE.Box3();
      for (const m of eclipseMeshes) expandBoxByMesh(eclipseBox, m);
      const eclipseCenter = new THREE.Vector3();
      const eclipseSize = new THREE.Vector3();
      eclipseBox.getCenter(eclipseCenter);
      eclipseBox.getSize(eclipseSize);

      assert.ok(
        eclipseCenter.y >= 5.75 && eclipseCenter.y <= 6.85,
        `nightlord_eclipse_beam @ roar (0.56): overhead eclipse disc center Y must sit in [5.75, 6.85] `
        + `(got ${eclipseCenter.y.toFixed(3)}, span=[${eclipseBox.min.y.toFixed(3)}..${eclipseBox.max.y.toFixed(3)}])`,
      );
      assert.ok(
        Math.max(eclipseSize.x, eclipseSize.z) >= 0.5,
        `nightlord_eclipse_beam @ roar (0.56): overhead eclipse disc must have readable sculpted span >= 0.5m `
        + `(got ${eclipseSize.x.toFixed(3)} × ${eclipseSize.z.toFixed(3)})`,
      );
    }

    // Solar Judgment Pillar & Tempest Sky Smite: orbiting halo/arc rings stay radially outside inner beam column core
    if (kind === 'solar_judgment_pillar' || kind === 'tempest_sky_smite') {
      roarRoot.updateMatrixWorld(true);
      const orbitalVisible = collectVisibleMeshes(roarOrbitalLayer);
      const namedRingMeshes: THREE.Mesh[] = [];
      const midOrbitalMeshes: THREE.Mesh[] = [];
      for (const m of orbitalVisible) {
        const mBox = computeMeshWorldBox3(m);
        if (mBox.isEmpty()) continue;
        const relPath = getRelativePathName(m, roarOrbitalLayer);
        if (/(ring|halo|corona|arc)/i.test(relPath) && mBox.max.y >= 1.0) {
          namedRingMeshes.push(m);
        }
        if (mBox.max.y >= 1.2 && mBox.min.y <= 6.5) {
          midOrbitalMeshes.push(m);
        }
      }
      const targetRings = new Set(namedRingMeshes.length > 0 ? namedRingMeshes : midOrbitalMeshes);
      assert.ok(
        targetRings.size >= 1,
        `${kind} @ roar (0.56): must have visible orbiting halo/arc ring meshes in orbitalLayer`,
      );

      const ringBand = measureHorizontalRadialBand(
        roarOrbitalLayer,
        0,
        0,
        1.0,
        6.8,
        (m) => targetRings.has(m),
      );
      assert.ok(
        ringBand.sampleCount > 0,
        `${kind} @ roar (0.56): orbiting halo/arc rings must have vertices in [1.0, 6.8]`,
      );

      const coreBand = measureHorizontalRadialBand(
        roarColLayer,
        0,
        0,
        Math.max(0.8, ringBand.minY - 0.15),
        ringBand.maxY + 0.15,
        hasBeamShaderMaterial,
      );
      assert.ok(
        coreBand.sampleCount > 0,
        `${kind} @ roar (0.56): inner beam column core must have vertices overlapping orbiting ring altitudes `
        + `[${ringBand.minY.toFixed(2)}, ${ringBand.maxY.toFixed(2)}]`,
      );
      assert.ok(
        ringBand.minR > coreBand.maxR + MIN_RADIAL_CLEARANCE,
        `${kind} @ roar (0.56): orbiting halo/arc rings must stay radially outside inner beam column core `
        + `(coreMaxR=${coreBand.maxR.toFixed(4)}, ringMinR=${ringBand.minR.toFixed(4)}, `
        + `clearance=${(ringBand.minR - coreBand.maxR).toFixed(4)} <= ${MIN_RADIAL_CLEARANCE})`,
      );
    }

    // Roar steady state (u = 0.58): verify snap overshoot > roar steady state & smooth frame-to-frame motion
    view.clear();
    view.spawnAt(kind, 0, 0, 0, {
      radius: spec.defaultRadius,
      height: spec.defaultHeight,
      duration: spec.defaultDuration,
      yaw: 0.15,
      initialProgress: 0.58,
    });
    const roar58Root = findSingleActiveSlot(view, kind);
    const roar58ColLayer = getNamedLayer(roar58Root, `${kind}_column_layer`);
    const roar58OrbitalLayer = getNamedLayer(roar58Root, `${kind}_orbital_layer`);
    const roar58Box = computeVisibleWorldBox3(roar58Root);
    assert.ok(
      roar58Box.max.y >= 5.5,
      `${kind} @ roar (0.58): full-height sustained pillar must reach maxY >= 5.5m (got ${roar58Box.max.y.toFixed(3)}m)`,
    );

    const roarBeamBand = measureHorizontalRadialBand(roar58ColLayer, 0, 0, 1.0, 5.5, hasBeamShaderMaterial);
    const roarColBand = roarBeamBand.sampleCount > 0
      ? roarBeamBand
      : measureHorizontalRadialBand(roar58ColLayer, 0, 0, 1.0, 5.5);
    assert.ok(roarColBand.sampleCount > 0, `${kind} @ roar (0.58): column must occupy mid-altitude band [1.0, 5.5]`);
    assert.ok(
      snapColBand.maxR > roarColBand.maxR * 1.02,
      `${kind}: snap (0.36) radial flare overshoot must exceed roar (0.58) steady state `
      + `(snapMaxR=${snapColBand.maxR.toFixed(4)} vs roarMaxR=${roarColBand.maxR.toFixed(4)})`,
    );

    const beforeSlotTransforms = recordLayerTransforms(roar58Root);
    const beforeOrbitalTransforms = recordLayerTransforms(roar58OrbitalLayer);
    view.update(0.12);
    assertAllTransformsFinite(roar58Root, `${kind} @ roar + 0.12s`);
    const afterSlotTransforms = recordLayerTransforms(roar58Root);
    const afterOrbitalTransforms = recordLayerTransforms(roar58OrbitalLayer);
    assert.ok(
      arrayL1Delta(beforeSlotTransforms, afterSlotTransforms) > 0.05,
      `${kind} @ roar: update(0.12) must smoothly animate beam transforms`,
    );
    assert.ok(
      arrayL1Delta(beforeOrbitalTransforms, afterOrbitalTransforms) > 0.02,
      `${kind} @ roar: update(0.12) must smoothly animate orbiting rings/shards`,
    );

    // 2D. Scorched Afterglow Fade (u = 0.90) & Auto-Deactivation past duration
    view.clear();
    view.spawnAt(kind, 0, 0, 0, {
      radius: spec.defaultRadius,
      height: spec.defaultHeight,
      duration: spec.defaultDuration,
      yaw: 0.15,
      initialProgress: 0.90,
    });
    const afterRoot = findSingleActiveSlot(view, kind);
    const afterColLayer = getNamedLayer(afterRoot, `${kind}_column_layer`);
    const afterBeamMat = getBeamShaderMaterial(afterRoot, kind);
    assertAllTransformsFinite(afterRoot, `${kind} @ afterglow (0.90)`);

    const afterOpacity = afterBeamMat.uniforms.uOpacity.value as number;
    assert.ok(
      afterOpacity < 0.5,
      `${kind} @ afterglow (0.90): column alpha must fade below 0.5 (got ${afterOpacity.toFixed(4)})`,
    );

    const afterBeamBand = measureHorizontalRadialBand(afterColLayer, 0, 0, 1.0, 5.5, hasBeamShaderMaterial);
    const afterColBand = afterBeamBand.sampleCount > 0
      ? afterBeamBand
      : measureHorizontalRadialBand(afterColLayer, 0, 0, 1.0, 5.5);
    assert.ok(
      afterColBand.sampleCount > 0 && afterColBand.maxR < roarColBand.maxR * 0.85,
      `${kind} @ afterglow (0.90): column radius must taper cleanly below roar `
      + `(afterMaxR=${afterColBand.maxR.toFixed(4)} vs roarMaxR=${roarColBand.maxR.toFixed(4)})`,
    );

    // Step past remaining 10% of duration -> auto-deactivates cleanly
    advanceTime(view, spec.defaultDuration * 0.12 + 0.16, 0.04);
    assert.equal(view.activeCount(), 0, `${kind}: stepping past duration must auto-deactivate (activeCount === 0)`);
    assert.equal(afterRoot.visible, false, `${kind}: slot root must hide cleanly once beam finishes`);
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Suite 3 — Zero-Allocation 16-Slot Pooling, spawn() + spawnAt() + syncBeams(),
//           Oldest-Slot Recycling, clear(), & Idempotent dispose()
// ============================================================================

test('OrbitalBeamVfxView: Zero-Allocation 16-Slot Pooling, spawn() + spawnAt() + syncBeams(), Oldest-Slot Recycling, clear(), & Idempotent dispose()', () => {
  const scene = new THREE.Scene();
  const view = new OrbitalBeamVfxView(scene);

  assert.equal(scene.children.includes(view.group), true, 'constructor must attach view.group to scene');
  assert.equal(view.activeCount(), 0, 'starts with activeCount() === 0');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `pooled slot "${child.name}" must start hidden`);
  }

  // Record exact baseline scene-graph & GPU resource sets immediately after construction
  const baseline = snapshotPoolResources(view.group);
  assert.equal(
    baseline.rootChildCount,
    TOTAL_POOL_SLOTS,
    `expected ${TOTAL_POOL_SLOTS} pre-allocated pooled sky-beam roots (4 kinds × ${POOL_PER_KIND} slots)`,
  );
  assert.ok(
    baseline.meshCount >= TOTAL_POOL_SLOTS * 14,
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

  // 3A. Saturate all 16 slots (4 per kind) exercising Vector3, [x,y,z], {x,y,z}, and spawnAt()
  const idsByKind: Record<OrbitalBeamKind, number[]> = {
    solar_judgment_pillar: [],
    glacial_lance_barrage: [],
    tempest_sky_smite: [],
    nightlord_eclipse_beam: [],
  };

  for (let k = 0; k < ORBITAL_BEAM_KINDS.length; k++) {
    const kind = ORBITAL_BEAM_KINDS[k];
    const xBase = k * 8.0;

    // Slot 0: spawn with THREE.Vector3
    const id0 = view.spawn(kind, new THREE.Vector3(xBase, 0, 0), { initialProgress: 0.52 });
    // Slot 1: spawn with [x, y, z] tuple
    const id1 = view.spawn(kind, [xBase, 0, 7.0], { initialProgress: 0.36 });
    // Slot 2: spawn with { x, y, z } object literal
    const id2 = view.spawn(kind, { x: xBase, y: 0, z: 14.0 }, { initialProgress: 0.16 });
    // Slot 3: spawnAt explicit coordinates
    const id3 = view.spawnAt(kind, xBase, 0, 21.0, { initialProgress: 0.56 });

    for (const id of [id0, id1, id2, id3]) {
      assert.ok(id >= 0, `${kind}: saturation spawn must return valid slot id`);
    }
    idsByKind[kind].push(id0, id1, id2, id3);

    // Verify exact world positions applied for every position input shape
    const s0 = getSlotRoot(view, kind, 0);
    const s1 = getSlotRoot(view, kind, 1);
    const s2 = getSlotRoot(view, kind, 2);
    const s3 = getSlotRoot(view, kind, 3);
    assert.ok(Math.abs(s0.position.x - xBase) < 1e-5 && Math.abs(s0.position.z - 0) < 1e-5, `${kind}: Vector3 spawn position mismatch`);
    assert.ok(Math.abs(s1.position.x - xBase) < 1e-5 && Math.abs(s1.position.z - 7.0) < 1e-5, `${kind}: tuple spawn position mismatch`);
    assert.ok(Math.abs(s2.position.x - xBase) < 1e-5 && Math.abs(s2.position.z - 14.0) < 1e-5, `${kind}: {x,y,z} spawn position mismatch`);
    assert.ok(Math.abs(s3.position.x - xBase) < 1e-5 && Math.abs(s3.position.z - 21.0) < 1e-5, `${kind}: spawnAt position mismatch`);
  }
  assert.equal(view.activeCount(), TOTAL_POOL_SLOTS, `16-slot saturation must hit activeCount() === ${TOTAL_POOL_SLOTS}`);

  // Spawning a 5th solar_judgment_pillar recycles its oldest slot cleanly without exceeding 16 or allocating
  const recycledSolarId = view.spawn('solar_judgment_pillar', [36, 0, 36], {
    radius: 1.65,
    height: 7.8,
    colorHex: 0xffffff,
    initialProgress: 0.55,
  });
  assert.equal(
    recycledSolarId,
    idsByKind.solar_judgment_pillar[0],
    '5th solar_judgment_pillar must recycle oldest slot (slot 0)',
  );
  assert.equal(view.activeCount(), TOTAL_POOL_SLOTS, 'activeCount() must stay capped at 16 after overflow recycle');
  const recycledSolarRoot = getSlotRoot(view, 'solar_judgment_pillar', 0);
  assert.ok(
    Math.abs(recycledSolarRoot.position.x - 36) < 1e-5 && Math.abs(recycledSolarRoot.position.z - 36) < 1e-5,
    'recycled oldest slot must relocate to new spawn position',
  );

  // Spawning a 5th nightlord_eclipse_beam recycles its oldest slot cleanly
  const recycledNightId = view.spawn('nightlord_eclipse_beam', { x: 42, y: 0, z: 36 }, {
    initialProgress: 0.56,
  });
  assert.equal(
    recycledNightId,
    idsByKind.nightlord_eclipse_beam[0],
    '5th nightlord_eclipse_beam must recycle oldest slot (slot 0)',
  );
  assert.equal(view.activeCount(), TOTAL_POOL_SLOTS, 'activeCount() must stay strictly 16');

  for (let step = 0; step < 5; step++) {
    view.update(0.05);
    assertAllTransformsFinite(view.group, `16-slot saturated update ${step}`);
    assertMaterialsAndHdrAudit(view.group, `16-slot saturated update ${step}`);
  }
  assertZeroAllocations('after 16-slot saturation + oldest-slot recycling + updates');

  // 3B. clear() hides all slots & resets activeCount() to 0
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `clear() must hide pooled slot "${child.name}"`);
  }
  assertZeroAllocations('after clear()');

  // 3C. syncBeams() adds, updates in-place, and hides omitted entries cleanly
  let simTime = 3.0;
  const makeEntries = (offsetX: number, progress: number): OrbitalBeamEntry[] => [
    {
      id: 'sync-solar',
      kind: 'solar_judgment_pillar',
      x: -12 + offsetX,
      y: 0,
      z: 0,
      progress,
    },
    {
      id: 'sync-glacial',
      kind: 'glacial_lance_barrage',
      x: -4 + offsetX,
      y: 0,
      z: 0,
      progress,
    },
    {
      id: 'sync-tempest',
      kind: 'tempest_sky_smite',
      x: 4 + offsetX,
      y: 0,
      z: 0,
      progress,
    },
    {
      id: 'sync-nightlord',
      kind: 'nightlord_eclipse_beam',
      x: 12 + offsetX,
      y: 0,
      z: 0,
      colorHex: 0xffffff,
      progress,
    },
  ];

  view.syncBeams(makeEntries(0, 0.56), 0, simTime);
  assert.equal(view.activeCount(), 4, 'syncBeams with 4 entries must activate 4 slots');
  assertMaterialsAndHdrAudit(view.group, 'syncBeams initial audit');

  // Update in-place across multiple frames
  for (let step = 1; step <= 5; step++) {
    simTime += 0.05;
    view.syncBeams(makeEntries(step * 0.4, 0.56 + step * 0.01), 0.05, simTime);
    assert.equal(view.activeCount(), 4, `syncBeams in-place update step ${step} must retain 4 slots`);
  }
  const shiftedSolar = findSingleActiveSlot(view, 'solar_judgment_pillar');
  assert.ok(
    Math.abs(shiftedSolar.position.x - (-12 + 5 * 0.4)) < 1e-5,
    'syncBeams must update slot world position in-place',
  );
  assertZeroAllocations('after syncBeams add + in-place updates');

  // Omit 2 entries -> omitted slots hide cleanly immediately & activeCount drops to 2
  const retainedEntries: OrbitalBeamEntry[] = [
    { id: 'sync-solar', kind: 'solar_judgment_pillar', x: -10, y: 0, z: 0, progress: 0.58 },
    { id: 'sync-tempest', kind: 'tempest_sky_smite', x: 6, y: 0, z: 0, progress: 0.58 },
  ];
  simTime += 0.05;
  view.syncBeams(retainedEntries, 0.05, simTime);
  assert.equal(view.activeCount(), 2, 'omitting 2 entries from syncBeams must drop activeCount() to 2');
  assert.equal(getSlotRoot(view, 'solar_judgment_pillar', 0).visible, true, 'retained solar_judgment_pillar must stay visible');
  assert.equal(getSlotRoot(view, 'tempest_sky_smite', 0).visible, true, 'retained tempest_sky_smite must stay visible');
  assert.equal(getSlotRoot(view, 'glacial_lance_barrage', 0).visible, false, 'omitted glacial_lance_barrage must hide cleanly');
  assert.equal(getSlotRoot(view, 'nightlord_eclipse_beam', 0).visible, false, 'omitted nightlord_eclipse_beam must hide cleanly');
  assertZeroAllocations('after syncBeams omit 2');

  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() resets synced activeCount() to 0');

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
  assert.equal(view.activeCount(), 0, 'activeCount() must be 0 after dispose()');
  assert.equal(disposedGeos.size, baseline.geos.size, 'dispose() must dispose every pooled geometry');
  assert.equal(disposedMats.size, baseline.mats.size, 'dispose() must dispose every pooled material');
  assert.equal(totalDisposeCalls, callsAfterFirst, 'second dispose() must be a strict no-op');

  // Post-dispose API calls must be safe no-ops and spawn()/spawnAt() must return -1
  assert.equal(view.spawn('solar_judgment_pillar', [0, 0, 0]), -1, 'spawn() after dispose() must return -1');
  assert.equal(
    view.spawn('nightlord_eclipse_beam', new THREE.Vector3(1, 0, 2), { radius: 2.0, colorHex: 0xffffff }),
    -1,
    'spawn() with Vector3 & opts after dispose() must return -1',
  );
  assert.equal(view.spawnAt('tempest_sky_smite', 0, 0, 0), -1, 'spawnAt() after dispose() must return -1');
  assert.doesNotThrow(() => view.syncBeams(retainedEntries, 0.05, simTime + 0.05), 'syncBeams() after dispose() must not throw');
  assert.doesNotThrow(() => view.update(0.05), 'update() after dispose() must not throw');
  assert.doesNotThrow(() => view.clear(), 'clear() after dispose() must not throw');
  assert.equal(view.activeCount(), 0, 'activeCount() remains 0 after post-dispose calls');
  assert.equal(scene.children.length, 0, 'scene.children remains empty after post-dispose calls');
});

// ============================================================================
// Suite 4 — BE1 Visual & Clearance Regressions (Nightlord Helical Filaments,
//           Sky-Ring Snap Dispersal & Unobstructed Eclipse Disc, Tempest Braid Top Taper)
// ============================================================================

test('OrbitalBeamVfxView: BE1 Regressions — Fresnel Helical Void Filaments, Sky-Ring Dispersal on Snap/Roar, & Tempest Braid Top Taper', () => {
  // 4A. Shader regression: ORBITAL_BEAM_FRAG must not use polka-dot abs(w1 * 0.6 + w2 * 0.4)
  //     and must use sharp power-law helical streaks weighted by Fresnel
  const srcPath = path.resolve(process.cwd(), 'src/render/orbitalBeamVfx.ts');
  const srcText = fs.readFileSync(srcPath, 'utf8');
  const fragMatch = srcText.match(/const ORBITAL_BEAM_FRAG\s*=\s*\/\*[\s\S]*?\*\/\s*`([\s\S]*?)`;/);
  assert.ok(fragMatch, 'orbitalBeamVfx.ts must define ORBITAL_BEAM_FRAG');
  const fragSrc = fragMatch[1];

  assert.equal(
    /abs\(\s*w1\s*\*\s*0\.6\s*\+\s*w2\s*\*\s*0\.4\s*\)/.test(fragSrc),
    false,
    'ORBITAL_BEAM_FRAG must not contain the polka-dot abs(w1 * 0.6 + w2 * 0.4) threshold',
  );
  assert.match(
    fragSrc,
    /pow\([^;]+1\.0\s*-\s*abs\(sin\([^;]+\)\)[^;]*,\s*8\.0\)/,
    'ORBITAL_BEAM_FRAG must compute sharp power-law helical filaments (pow(..., 8.0))',
  );
  assert.match(
    fragSrc,
    /pow\([^;]+1\.0\s*-\s*abs\(sin\([^;]+\)\)[^;]*,\s*9\.0\)/,
    'ORBITAL_BEAM_FRAG must compute secondary sharp power-law helical filaments (pow(..., 9.0))',
  );
  assert.match(
    fragSrc,
    /smoothstep\(\s*0\.18\s*,\s*0\.75\s*,\s*fresnel\s*\)/,
    'ORBITAL_BEAM_FRAG must weight Nightlord helical filaments toward grazing Fresnel edge',
  );

  // 4B. Sky-ring dispersal & zero eclipse-disc slicing during snap/roar
  const scene = new THREE.Scene();
  const view = new OrbitalBeamVfxView(scene);

  // Anticipation (u = 0.16): sky-point lock-on rings visible for both Nightlord and Tempest
  view.spawnAt('nightlord_eclipse_beam', 0, 0, 0, { initialProgress: 0.16 });
  view.spawnAt('tempest_sky_smite', 8, 0, 0, { initialProgress: 0.16 });
  const nlAnt = findSingleActiveSlot(view, 'nightlord_eclipse_beam');
  const tpAnt = findSingleActiveSlot(view, 'tempest_sky_smite');
  for (const name of ['tn_nightlord_sky_ring_0', 'tn_nightlord_sky_ring_1']) {
    const obj = nlAnt.getObjectByName(name);
    assert.ok(obj, `nightlord_eclipse_beam missing "${name}"`);
    assert.equal(obj.visible, true, `nightlord_eclipse_beam "${name}" should be visible during anticipation (u = 0.16)`);
  }
  for (const name of ['tn_tempest_sky_ring_0', 'tn_tempest_sky_ring_1']) {
    const obj = tpAnt.getObjectByName(name);
    assert.ok(obj, `tempest_sky_smite missing "${name}"`);
    assert.equal(obj.visible, true, `tempest_sky_smite "${name}" should be visible during anticipation (u = 0.16)`);
  }

  // Late snap (u = 0.42), sustained roar (u = 0.44, 0.54, 0.72), & afterglow (u = 0.90):
  // Nightlord & Tempest sky rings must be cleanly dispersed (visible === false)
  for (const u of [0.42, 0.44, 0.54, 0.72, 0.90]) {
    view.clear();
    view.spawnAt('nightlord_eclipse_beam', 0, 0, 0, { initialProgress: u });
    view.spawnAt('tempest_sky_smite', 8, 0, 0, { initialProgress: u });
    const nlRoot = findSingleActiveSlot(view, 'nightlord_eclipse_beam');
    const tpRoot = findSingleActiveSlot(view, 'tempest_sky_smite');

    for (const name of ['tn_nightlord_sky_ring_0', 'tn_nightlord_sky_ring_1']) {
      const ring = nlRoot.getObjectByName(name);
      assert.ok(ring, `nightlord_eclipse_beam missing "${name}"`);
      assert.equal(
        ring.visible,
        false,
        `nightlord_eclipse_beam "${name}" must be hidden at u=${u} so it never slices the eclipse disc`,
      );
    }
    for (const name of ['tn_tempest_sky_ring_0', 'tn_tempest_sky_ring_1']) {
      const ring = tpRoot.getObjectByName(name);
      assert.ok(ring, `tempest_sky_smite missing "${name}"`);
      assert.equal(
        ring.visible,
        false,
        `tempest_sky_smite "${name}" must be hidden at u=${u} so flat horizontal rings do not hover by storm braids`,
      );
    }

    if (u === 0.54) {
      nlRoot.updateMatrixWorld(true);
      const discCore = nlRoot.getObjectByName('tn_nightlord_eclipse_disc_core');
      assert.ok(discCore instanceof THREE.Mesh, 'nightlord_eclipse_beam missing tn_nightlord_eclipse_disc_core');
      const visibleNlMeshes = collectVisibleMeshes(nlRoot);
      assert.equal(
        visibleNlMeshes.includes(discCore),
        true,
        'nightlord_eclipse_beam @ roar (u=0.54): tn_nightlord_eclipse_disc_core must be visible',
      );
      const discBox = computeMeshWorldBox3(discCore);
      assert.equal(discBox.isEmpty(), false, 'tn_nightlord_eclipse_disc_core world box must be non-empty');
      for (const m of visibleNlMeshes) {
        assert.equal(
          m.name.startsWith('tn_nightlord_sky_ring_'),
          false,
          `nightlord_eclipse_beam @ roar (u=0.54): visible mesh "${m.name}" must never be a sky ring slicing tn_nightlord_eclipse_disc_core`,
        );
      }

      // 4C. Tempest braid strands top taper: upper sky tip tapers inward narrower than mid-column body
      tpRoot.updateMatrixWorld(true);
      const tpCol = getNamedLayer(tpRoot, 'tempest_sky_smite_column_layer');
      const isBraid = (m: THREE.Mesh): boolean => m.name.startsWith('tn_tempest_braid_strand_');
      const midBand = measureHorizontalRadialBand(tpCol, 8, 0, 2.5, 4.5, isBraid);
      const topBand = measureHorizontalRadialBand(tpCol, 8, 0, 6.9, 7.5, isBraid);
      assert.ok(midBand.sampleCount > 0 && topBand.sampleCount > 0, 'tempest braid strands must span mid & top altitudes');
      assert.ok(
        topBand.maxR < midBand.maxR * 0.85,
        `tempest braid strands must taper cleanly toward top sky tip (topMaxR=${topBand.maxR.toFixed(4)} vs midMaxR=${midBand.maxR.toFixed(4)})`,
      );
    }
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});
