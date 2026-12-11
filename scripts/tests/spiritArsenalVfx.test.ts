// Milestone B27: Unit tests for Pooled, Zero-Allocation Sculpted 3D Elemental Floating
// Blade-Swarms, Carian-Style Phalanx & Summoned Combat Drones (`src/render/spiritArsenalVfx.ts`).
// 1. Static & Runtime AAA Craft Audit (zero BoxGeometry/BoxBufferGeometry, zero AdditiveBlending,
//    explicit NormalBlending, Math.pow(..., 2.2) sRGB-to-linear decoding, upward rim attenuation
//    `1 - ny * ny * 0.85`, SPIRIT_ARSENAL_MAX_HDR === 1.8, all 4 specs weapon counts 5/6/4/7 and
//    channels <= 1.78, MeshBasicMaterial & ShaderMaterial HDR <= 1.801, ShaderMaterial
//    transparent/depthWrite/NormalBlending, 0 unnamed meshes across all 16 slots, vertex color
//    channels <= 0.90, world-space top-cap luminance <= 0.651 even mid-volley, and >= 24 sculpted
//    meshes & >= 1,000 triangles per slot)
// 2. Ground Clearance (minY >= 0.40m across all 4 phases), Weapon Count Articulation & 4-Stage
//    Choreography (Manifest Fan-Out -> Orbit Hover -> Volley Pull-Back/Launch Snap -> Dissolve)
// 3. Zero-Allocation 16-Slot Pooling, `setFormation()` + `syncFormations()`, Oldest-Slot Recycling,
//    `clear()`, & Idempotent `dispose()`
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  SPIRIT_ARSENAL_KINDS,
  SPIRIT_ARSENAL_MAX_HDR,
  SPIRIT_ARSENAL_SPECS,
  SpiritArsenalVfxView,
  srgbHexToLinear,
  type SpiritArsenalEntry,
  type SpiritArsenalKind,
  type SpiritArsenalPhase,
  type SpiritArsenalSpec,
} from '../../src/render/spiritArsenalVfx';

const EXPECTED_KINDS: readonly SpiritArsenalKind[] = [
  'solar_phalanx_blades',
  'glacial_crystal_swords',
  'tempest_arc_drones',
  'nightlord_eclipse_daggers',
];

const EXPECTED_WEAPON_COUNTS: Record<SpiritArsenalKind, number> = {
  solar_phalanx_blades: 5,
  glacial_crystal_swords: 6,
  tempest_arc_drones: 4,
  nightlord_eclipse_daggers: 7,
};

const POOL_PER_KIND = 4;
const TOTAL_POOL_SLOTS = EXPECTED_KINDS.length * POOL_PER_KIND;
const SPEC_HDR_LIMIT = 1.78 + 1e-6;
const RUNTIME_HDR_LIMIT = 1.801;
const VERTEX_COLOR_LIMIT = 0.9001;
const TOP_CAP_LUM_LIMIT = 0.651;
const MIN_GROUND_CLEARANCE_Y = 0.40;
const MIN_MESHES_PER_SLOT = 24;
const MIN_TRIANGLES_PER_SLOT = 1000;
const MANIFEST_DURATION = 0.44;
const VOLLEY_DURATION = 0.94;
const DISSOLVE_DURATION = 0.46;

const SPEC_BY_KIND = new Map<SpiritArsenalKind, SpiritArsenalSpec>(
  SPIRIT_ARSENAL_SPECS.map((s) => [s.key, s]),
);

function getSpec(kind: SpiritArsenalKind): SpiritArsenalSpec {
  const spec = SPEC_BY_KIND.get(kind);
  assert.ok(spec, `SPIRIT_ARSENAL_SPECS missing spec for "${kind}"`);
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

function getSlotRoot(view: SpiritArsenalVfxView, kind: SpiritArsenalKind, slotIndex = 0): THREE.Group {
  const root = view.group.getObjectByName(`spirit_arsenal_${kind}_${slotIndex}`);
  assert.ok(root instanceof THREE.Group, `missing pooled slot root "spirit_arsenal_${kind}_${slotIndex}"`);
  return root;
}

function findSingleActiveSlot(view: SpiritArsenalVfxView, kind: SpiritArsenalKind): { root: THREE.Group; slotIndex: number } {
  const prefix = `spirit_arsenal_${kind}_`;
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

function getSlotLayers(slotRoot: THREE.Group, kind: SpiritArsenalKind, slotIndex: number): {
  crestLayer: THREE.Group;
  weaponsLayer: THREE.Group;
  motesLayer: THREE.Group;
} {
  const crestLayer = slotRoot.getObjectByName(`${kind}_crest_layer_${slotIndex}`);
  const weaponsLayer = slotRoot.getObjectByName(`${kind}_weapons_layer_${slotIndex}`);
  const motesLayer = slotRoot.getObjectByName(`${kind}_motes_layer_${slotIndex}`);
  assert.ok(crestLayer instanceof THREE.Group, `missing crestLayer for ${slotRoot.name}`);
  assert.ok(weaponsLayer instanceof THREE.Group, `missing weaponsLayer for ${slotRoot.name}`);
  assert.ok(motesLayer instanceof THREE.Group, `missing motesLayer for ${slotRoot.name}`);
  return { crestLayer, weaponsLayer, motesLayer };
}

function getBladeShaderMaterial(slotRoot: THREE.Group, kind: SpiritArsenalKind): THREE.ShaderMaterial {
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
  assert.ok(found, `${kind}: missing dark-core + Fresnel ShaderMaterial on arsenal slot "${slotRoot.name}"`);
  return found;
}

function advanceTime(view: SpiritArsenalVfxView, totalDt: number, stepDt = 0.04): void {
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
        // Local top-cap check
        const localNy = nrmAttr.getY(i);
        if (Number.isFinite(localNy) && localNy > 0.60) {
          assert.ok(
            lum <= TOP_CAP_LUM_LIMIT,
            `${context}: "${mesh.name}"${instanceLabel} local top-cap vertex[${i}] (ny=${localNy.toFixed(3)}) `
            + `linear luminance ${lum.toFixed(4)} exceeds <= ${TOP_CAP_LUM_LIMIT}`,
          );
        }
        // World-space transformed top-cap check (critical when blades/hilts pitch/roll mid-volley!)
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

test('SpiritArsenalVfxView: Static & Runtime AAA Craft Audit (Zero BoxGeometry/AdditiveBlending, HDR <= 1.80, 0 Unnamed Meshes, World-Space Top-Cap Lum <= 0.65, Rich Sculpted Geometry)', () => {
  // 1A. Comment-stripped static source audit on src/render/spiritArsenalVfx.ts
  const srcPath = path.resolve(process.cwd(), 'src/render/spiritArsenalVfx.ts');
  const srcText = fs.readFileSync(srcPath, 'utf8');
  const codeOnly = srcText
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

  assert.equal(/\bBoxGeometry\b/.test(codeOnly), false, 'spiritArsenalVfx.ts must contain ZERO BoxGeometry occurrences');
  assert.equal(/\bBoxBufferGeometry\b/.test(codeOnly), false, 'spiritArsenalVfx.ts must contain ZERO BoxBufferGeometry occurrences');
  assert.equal(/\bAdditiveBlending\b/.test(codeOnly), false, 'spiritArsenalVfx.ts must contain ZERO AdditiveBlending occurrences');
  assert.match(
    codeOnly,
    /\bNormalBlending\b/,
    'spiritArsenalVfx.ts must explicitly enforce THREE.NormalBlending',
  );
  assert.match(
    codeOnly,
    /Math\.pow\(.+?,\s*2\.2\)/,
    'spiritArsenalVfx.ts must perform Math.pow(..., 2.2) sRGB-to-linear decoding',
  );
  assert.match(
    codeOnly,
    /1\s*-\s*ny\s*\*\s*ny\s*\*\s*0\.85/,
    'spiritArsenalVfx.ts must include explicit upward rim attenuation `1 - ny * ny * 0.85`',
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

  // 1C. Verify exported SPIRIT_ARSENAL_MAX_HDR === 1.8, exact weapon counts (5, 6, 4, 7), and specs <= 1.78
  assert.equal(SPIRIT_ARSENAL_MAX_HDR, 1.8, 'SPIRIT_ARSENAL_MAX_HDR must equal 1.8');
  assert.deepEqual(
    [...SPIRIT_ARSENAL_KINDS],
    [...EXPECTED_KINDS],
    'SPIRIT_ARSENAL_KINDS must contain the exact 4 floating weapon formation archetypes',
  );
  assert.equal(SPIRIT_ARSENAL_SPECS.length, 4, 'SPIRIT_ARSENAL_SPECS must contain all 4 specs');
  assert.deepEqual(
    SPIRIT_ARSENAL_SPECS.map((s) => s.key),
    [...EXPECTED_KINDS],
    'SPIRIT_ARSENAL_SPECS keys must match SPIRIT_ARSENAL_KINDS',
  );
  assert.deepEqual(
    SPIRIT_ARSENAL_SPECS.map((s) => s.weaponCount),
    [5, 6, 4, 7],
    'SPIRIT_ARSENAL_SPECS weapon counts must strictly match [5, 6, 4, 7]',
  );

  for (const spec of SPIRIT_ARSENAL_SPECS) {
    assert.ok(spec.label.length > 0, `${spec.key}: spec.label must be non-empty`);
    assert.ok(spec.subtitle.length > 0, `${spec.key}: spec.subtitle must be non-empty`);
    assert.equal(
      spec.weaponCount,
      EXPECTED_WEAPON_COUNTS[spec.key],
      `${spec.key}: weaponCount must equal ${EXPECTED_WEAPON_COUNTS[spec.key]}`,
    );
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
  const view = new SpiritArsenalVfxView(scene);

  assert.equal(view.group.children.length, TOTAL_POOL_SLOTS, `expected ${TOTAL_POOL_SLOTS} pooled slot roots`);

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

  // Verify sculpted richness (>= 24 meshes & >= 1,000 triangles) on EVERY slot of EVERY kind
  for (const kind of SPIRIT_ARSENAL_KINDS) {
    for (let p = 0; p < POOL_PER_KIND; p++) {
      const slotRoot = getSlotRoot(view, kind, p);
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
      assert.ok(getBladeShaderMaterial(slotRoot, kind) instanceof THREE.ShaderMaterial);
    }
  }

  // Exercise ALL 16 slots simultaneously across manifesting, hover, volley (rotated mid-launch!),
  // dissolving, and 0xffffff tint override
  const phaseConfigs: Array<{
    label: string;
    phase: SpiritArsenalPhase;
    phaseProgress: number;
    colorHex?: number;
    yaw?: number;
    targetDir?: readonly [number, number, number];
  }> = [
    { label: 'manifesting (default)', phase: 'manifesting', phaseProgress: 0.45 },
    { label: 'hover (default)', phase: 'hover', phaseProgress: 0.5 },
    { label: 'volley pull-back (default)', phase: 'volley', phaseProgress: 0.16, targetDir: [0, -0.05, 1] },
    { label: 'volley launch snap (default)', phase: 'volley', phaseProgress: 0.46, yaw: 0.72, targetDir: [0.35, -0.18, 0.92] },
    { label: 'dissolving (default)', phase: 'dissolving', phaseProgress: 0.50 },
    { label: 'hover (0xffffff override)', phase: 'hover', phaseProgress: 0.5, colorHex: 0xffffff },
    { label: 'volley (0xffffff override)', phase: 'volley', phaseProgress: 0.46, colorHex: 0xffffff, targetDir: [-0.25, 0.22, 0.94] },
    { label: 'dissolving (0xffffff override)', phase: 'dissolving', phaseProgress: 0.38, colorHex: 0xffffff },
  ];

  for (const cfg of phaseConfigs) {
    view.clear();
    for (let k = 0; k < SPIRIT_ARSENAL_KINDS.length; k++) {
      const kind = SPIRIT_ARSENAL_KINDS[k];
      for (let p = 0; p < POOL_PER_KIND; p++) {
        const handle = view.setFormation(
          `${kind}-${p}`,
          kind,
          k * 6.0,
          0,
          p * 4.0,
          {
            yaw: (cfg.yaw ?? 0) + p * 0.4,
            phase: cfg.phase,
            phaseProgress: cfg.phaseProgress,
            colorHex: cfg.colorHex,
            targetDir: cfg.targetDir,
          },
        );
        assert.ok(handle !== null && handle.active, `${cfg.label}: setFormation(${kind}-${p}) must activate`);
        assert.equal(handle.weaponCount, getSpec(kind).weaponCount, `${cfg.label}: handle.weaponCount must match spec`);
      }
    }
    assert.equal(view.activeCount(), TOTAL_POOL_SLOTS, `${cfg.label}: all 16 slots must be active`);
    assertAllTransformsFinite(view.group, cfg.label);
    assertMaterialsAndHdrAudit(view.group, cfg.label);

    if (cfg.phase === 'hover' && cfg.colorHex === undefined) {
      for (const kind of SPIRIT_ARSENAL_KINDS) {
        const spec = getSpec(kind);
        const slotRoot = getSlotRoot(view, kind, 0);
        const { crestLayer, weaponsLayer, motesLayer } = getSlotLayers(slotRoot, kind, 0);
        assert.ok(
          collectVisibleMeshes(weaponsLayer).length >= spec.weaponCount,
          `${kind}: weaponsLayer must render at least ${spec.weaponCount} visible weapon meshes`,
        );
        assert.ok(
          collectVisibleMeshes(crestLayer).length + collectVisibleMeshes(motesLayer).length >= 1,
          `${kind}: crestLayer / motesLayer must render visible companion geometry`,
        );
      }
    }
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Suite 2 — Ground Clearance (minY >= 0.40m), Weapon Count Articulation &
//           4-Stage Choreography (Manifest -> Hover -> Volley -> Dissolve)
// ============================================================================

test('SpiritArsenalVfxView: Ground Clearance (minY >= 0.40m), Weapon Count Articulation & 4-Stage Choreography (Manifest -> Hover -> Volley Pull-Back/Snap -> Dissolve)', () => {
  const scene = new THREE.Scene();
  const view = new SpiritArsenalVfxView(scene);

  // 2A. Ground clearance (minY >= 0.40m) around a grounded caster at (0, 0, 0) across all 4 phases
  const clearanceConfigs: Array<{
    label: string;
    phase: SpiritArsenalPhase;
    phaseProgress?: number;
    targetDir?: readonly [number, number, number];
  }> = [
    { label: 'manifesting (0.45)', phase: 'manifesting', phaseProgress: 0.45 },
    { label: 'hover', phase: 'hover', phaseProgress: 0.50 },
    { label: 'volley pull-back (0.18)', phase: 'volley', phaseProgress: 0.18, targetDir: [0, -0.05, 1] },
    { label: 'volley launch snap (0.44)', phase: 'volley', phaseProgress: 0.44, targetDir: [0, -0.05, 1] },
    { label: 'dissolving (0.50)', phase: 'dissolving', phaseProgress: 0.50 },
  ];

  for (const kind of SPIRIT_ARSENAL_KINDS) {
    for (const cfg of clearanceConfigs) {
      view.clear();
      view.setFormation(`clear-${kind}`, kind, 0, 0, 0, {
        yaw: 0,
        phase: cfg.phase,
        phaseProgress: cfg.phaseProgress,
        targetDir: cfg.targetDir,
      });
      const { root } = findSingleActiveSlot(view, kind);
      assertAllTransformsFinite(root, `${kind} (${cfg.label})`);
      const box = computeVisibleWorldBox3(root);
      assert.equal(box.isEmpty(), false, `${kind} (${cfg.label}): visible world box must be non-empty`);
      assert.ok(
        box.min.y >= MIN_GROUND_CLEARANCE_Y,
        `${kind} (${cfg.label}): ground clearance violation (minY=${box.min.y.toFixed(4)}m < ${MIN_GROUND_CLEARANCE_Y}m)`,
      );
    }
  }

  // 2B. NaN / Infinity coordinate & degenerate targetDir guards
  for (const kind of SPIRIT_ARSENAL_KINDS) {
    view.clear();
    assert.doesNotThrow(() => {
      const h = view.setFormation(`nan-${kind}`, kind, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, {
        yaw: Number.NaN,
        phase: 'volley',
        phaseProgress: 0.46,
        targetDir: [0, 0, 0],
      });
      assert.ok(h !== null && h.active);
    }, `${kind}: NaN coordinates & zero targetDir must never throw`);
    const nanSlot = findSingleActiveSlot(view, kind);
    assertAllTransformsFinite(nanSlot.root, `${kind} NaN guard`);
    const nanBox = computeVisibleWorldBox3(nanSlot.root);
    assert.equal(nanBox.isEmpty(), false, `${kind} NaN guard: must render valid finite geometry`);
    assert.ok(
      Number.isFinite(nanBox.min.x) && Number.isFinite(nanBox.min.y) && Number.isFinite(nanBox.min.z)
      && Number.isFinite(nanBox.max.x) && Number.isFinite(nanBox.max.y) && Number.isFinite(nanBox.max.z),
      `${kind} NaN guard: world bounding box must be strictly finite`,
    );
  }

  // 2C. 4-Stage Combat Choreography & Weapon Count Articulation for ALL 4 archetypes
  const sizeA = new THREE.Vector3();
  const sizeB = new THREE.Vector3();
  const centerA = new THREE.Vector3();
  const centerB = new THREE.Vector3();

  for (const kind of SPIRIT_ARSENAL_KINDS) {
    const spec = getSpec(kind);

    // Stage 1: Manifest (0..1) — early manifest (0.15) has smaller bounding extent than late manifest (0.75)
    view.clear();
    const manifestHandle = view.setFormation(`choreo-${kind}`, kind, 0, 0, 0, {
      yaw: 0,
      phase: 'manifesting',
      phaseProgress: 0.15,
    });
    assert.ok(manifestHandle !== null && manifestHandle.phase === 'manifesting');
    assert.equal(manifestHandle.weaponCount, spec.weaponCount, `${kind}: handle.weaponCount must equal ${spec.weaponCount}`);

    const slot = findSingleActiveSlot(view, kind);
    const { weaponsLayer } = getSlotLayers(slot.root, kind, slot.slotIndex);
    assert.ok(
      weaponsLayer.children.length >= spec.weaponCount,
      `${kind}: weaponsLayer must articulate at least ${spec.weaponCount} weapon entries (got ${weaponsLayer.children.length})`,
    );

    const earlyWeaponsBox = computeVisibleWorldBox3(weaponsLayer);
    const earlyExtent = earlyWeaponsBox.isEmpty() ? 0 : earlyWeaponsBox.getSize(sizeA).length();
    let earlyChildScaleSum = 0;
    for (const c of weaponsLayer.children) {
      earlyChildScaleSum += Math.max(Math.abs(c.scale.x), Math.abs(c.scale.y), Math.abs(c.scale.z));
    }

    view.setFormation(`choreo-${kind}`, kind, 0, 0, 0, {
      yaw: 0,
      phase: 'manifesting',
      phaseProgress: 0.75,
    });
    const lateWeaponsBox = computeVisibleWorldBox3(weaponsLayer);
    const lateExtent = lateWeaponsBox.isEmpty() ? 0 : lateWeaponsBox.getSize(sizeB).length();
    let lateChildScaleSum = 0;
    for (const c of weaponsLayer.children) {
      lateChildScaleSum += Math.max(Math.abs(c.scale.x), Math.abs(c.scale.y), Math.abs(c.scale.z));
    }

    assert.ok(
      earlyExtent < lateExtent * 0.95 || earlyChildScaleSum < lateChildScaleSum * 0.85,
      `${kind} @ manifest: early (0.15) extent/scale (${earlyExtent.toFixed(3)} / ${earlyChildScaleSum.toFixed(3)}) `
      + `must be strictly smaller than late (0.75) (${lateExtent.toFixed(3)} / ${lateChildScaleSum.toFixed(3)})`,
    );

    // Fresh spawn begins in 'manifesting' and settles cleanly into 'hover' after MANIFEST_DURATION
    view.clear();
    const freshHandle = view.setFormation(`fresh-${kind}`, kind, 0, 0, 0, { yaw: 0 });
    assert.ok(freshHandle !== null && freshHandle.phase === 'manifesting', `${kind}: new formation must start in 'manifesting'`);
    advanceTime(view, MANIFEST_DURATION + 0.06, 0.04);
    assert.equal(
      freshHandle.phase,
      'hover',
      `${kind}: advancing past MANIFEST_DURATION (${MANIFEST_DURATION}s) must settle cleanly into 'hover'`,
    );

    // Stage 2: Hover — update(0.14) produces non-zero asynchronous bob & ring/crest rotation
    const activeSlot = findSingleActiveSlot(view, kind);
    const activeLayers = getSlotLayers(activeSlot.root, kind, activeSlot.slotIndex);
    const bladeMat = getBladeShaderMaterial(activeSlot.root, kind);

    const beforeSlotTransforms = recordLayerTransforms(activeSlot.root);
    const beforeWeaponTransforms = recordLayerTransforms(activeLayers.weaponsLayer);
    view.update(0.14);
    assertAllTransformsFinite(activeSlot.root, `${kind} @ hover + 0.14s`);
    const afterSlotTransforms = recordLayerTransforms(activeSlot.root);
    const afterWeaponTransforms = recordLayerTransforms(activeLayers.weaponsLayer);

    assert.ok(
      arrayL1Delta(beforeSlotTransforms, afterSlotTransforms) > 0.015,
      `${kind} @ hover: update(0.14) must produce lively asynchronous bob & crest/ring motion`,
    );
    assert.ok(
      arrayL1Delta(beforeWeaponTransforms, afterWeaponTransforms) > 0.005,
      `${kind} @ hover: update(0.14) must articulate hovering weapon poise/bob`,
    );

    // Capture hover rest geometry baselines for Volley pull-back & launch snap comparisons
    const hoverWeaponsBox = computeVisibleWorldBox3(activeLayers.weaponsLayer);
    hoverWeaponsBox.getCenter(centerA);
    const hoverCenterZ = centerA.z;
    const hoverMinZ = hoverWeaponsBox.min.z;
    const hoverMaxZ = hoverWeaponsBox.max.z;
    const hoverCharge = bladeMat.uniforms.uCharge.value as number;
    const hoverOpacity = bladeMat.uniforms.uOpacity.value as number;
    const hoverFullBox = computeVisibleWorldBox3(activeSlot.root);
    const hoverFullExtent = hoverFullBox.getSize(sizeA).length();

    // Record per-child Z bounds in hover rest so we can verify leading weapon pull-back independently of fan curvature
    const hoverChildBoxes = activeLayers.weaponsLayer.children.map((ch) => computeVisibleWorldBox3(ch));

    // Stage 3: Volley — triggerVolley(id, [0, -0.05, 1]) -> pull-back (-Z) -> launch snap (+Z >= +0.35m) -> hover
    assert.equal(view.triggerVolley('nonexistent-arsenal-key', [0, -0.05, 1]), false, 'triggerVolley on unknown key must return false');
    const triggered = view.triggerVolley(`fresh-${kind}`, [0, -0.05, 1]);
    assert.equal(triggered, true, `${kind}: triggerVolley(id, [0, -0.05, 1]) must return true`);
    assert.equal(freshHandle.phase, 'volley', `${kind}: handle.phase must transition immediately to 'volley'`);

    // Early anticipation (phaseProgress = 0.14): leading weapon(s) pull back along -Z
    view.setFormation(`fresh-${kind}`, kind, 0, 0, 0, {
      yaw: 0,
      phase: 'volley',
      phaseProgress: 0.14,
      targetDir: [0, -0.05, 1],
    });
    const pullWeaponsBox = computeVisibleWorldBox3(activeLayers.weaponsLayer);
    pullWeaponsBox.getCenter(centerB);
    const pullCenterZ = centerB.z;
    let minChildMinZDelta = Infinity;
    for (let i = 0; i < activeLayers.weaponsLayer.children.length; i++) {
      const hBox = hoverChildBoxes[i];
      if (!hBox || hBox.isEmpty()) continue;
      const pBox = computeVisibleWorldBox3(activeLayers.weaponsLayer.children[i]);
      if (pBox.isEmpty()) continue;
      const dz = pBox.min.z - hBox.min.z;
      if (dz < minChildMinZDelta) minChildMinZDelta = dz;
    }

    assert.ok(
      pullWeaponsBox.min.z < hoverMinZ - 0.02
      || pullCenterZ < hoverCenterZ - 0.015
      || minChildMinZDelta < -0.04,
      `${kind} @ volley pull-back (0.14): leading weapon(s) must pull backward along -Z relative to hover rest `
      + `(minZ ${pullWeaponsBox.min.z.toFixed(4)} vs ${hoverMinZ.toFixed(4)}, `
      + `centroidZ ${pullCenterZ.toFixed(4)} vs ${hoverCenterZ.toFixed(4)}, `
      + `minChildMinZDelta=${minChildMinZDelta.toFixed(4)})`,
    );

    // Launch snap (phaseProgress = 0.46): leading weapon(s) surge forward >= +0.35m with heightened uCharge & launch trails!
    view.setFormation(`fresh-${kind}`, kind, 0, 0, 0, {
      yaw: 0,
      phase: 'volley',
      phaseProgress: 0.46,
      targetDir: [0, -0.05, 1],
    });
    const snapWeaponsBox = computeVisibleWorldBox3(activeLayers.weaponsLayer);
    const snapMaxZ = snapWeaponsBox.max.z;
    const snapForwardDelta = snapMaxZ - hoverMaxZ;
    const snapCharge = bladeMat.uniforms.uCharge.value as number;

    assert.ok(
      snapForwardDelta >= 0.35,
      `${kind} @ volley launch snap (0.46): maxZ must surge forward >= +0.35m over hover rest `
      + `(snapMaxZ=${snapMaxZ.toFixed(4)} vs hoverMaxZ=${hoverMaxZ.toFixed(4)}, delta=${snapForwardDelta.toFixed(4)}m)`,
    );
    assert.ok(
      snapCharge > hoverCharge + 0.45,
      `${kind} @ volley launch snap (0.46): uCharge must surge strongly over hover `
      + `(snapCharge=${snapCharge.toFixed(4)} vs hoverCharge=${hoverCharge.toFixed(4)})`,
    );

    // Verify visible launch trails / muzzle arcs during volley snap
    const snapVisibleMeshes = collectVisibleMeshes(activeSlot.root);
    const namedTrailMeshes = snapVisibleMeshes.filter((m) =>
      /trail|streak|jet|muzzle|arc|flare|lance|wake/i.test(m.name),
    );
    if (namedTrailMeshes.length > 0) {
      let activeTrailCount = 0;
      for (const tm of namedTrailMeshes) {
        tm.matrixWorld.decompose(_tmpPos, _tmpQuat, _tmpScale);
        if (Math.max(Math.abs(_tmpScale.x), Math.abs(_tmpScale.y), Math.abs(_tmpScale.z)) > 0.02) {
          activeTrailCount++;
        }
      }
      assert.ok(
        activeTrailCount >= 1,
        `${kind} @ volley launch snap (0.46): launch trail / muzzle arc meshes must be actively scaled & visible`,
      );
    }

    // Re-trigger clean volley from t = 0 and advance past VOLLEY_DURATION -> smoothly settles back into 'hover'
    assert.equal(view.triggerVolley(`fresh-${kind}`, [0, -0.05, 1]), true);
    assert.equal(freshHandle.phase, 'volley');
    advanceTime(view, VOLLEY_DURATION + 0.08, 0.04);
    assert.equal(
      freshHandle.phase,
      'hover',
      `${kind}: stepping past VOLLEY_DURATION (${VOLLEY_DURATION}s) must re-manifest cleanly back into 'hover'`,
    );

    // Stage 4: Dissolve — dissolveFormation(id) shrinks/fades formation and auto-releases after DISSOLVE_DURATION
    assert.equal(view.dissolveFormation('nonexistent-arsenal-key'), false, 'dissolveFormation on unknown key must return false');
    const dissolved = view.dissolveFormation(`fresh-${kind}`);
    assert.equal(dissolved, true, `${kind}: dissolveFormation(id) must return true`);
    assert.equal(freshHandle.phase, 'dissolving', `${kind}: handle.phase must immediately become 'dissolving'`);

    // Mid-dissolve (~58% of DISSOLVE_DURATION): formation shrinks & visibility fades cleanly while staying active
    advanceTime(view, DISSOLVE_DURATION * 0.58, 0.04);
    assert.equal(view.activeCount(), 1, `${kind}: formation must remain active mid-dissolve`);
    const midDissolveOpacity = bladeMat.uniforms.uOpacity.value as number;
    const midDissolveBox = computeVisibleWorldBox3(activeSlot.root);
    const midDissolveExtent = midDissolveBox.isEmpty() ? 0 : midDissolveBox.getSize(sizeB).length();

    assert.ok(
      midDissolveOpacity < hoverOpacity * 0.78,
      `${kind} @ mid-dissolve: uOpacity must fade cleanly below hover `
      + `(mid=${midDissolveOpacity.toFixed(4)} vs hover=${hoverOpacity.toFixed(4)})`,
    );
    assert.ok(
      midDissolveExtent < hoverFullExtent * 0.92,
      `${kind} @ mid-dissolve: formation bounding extent must shrink below hover `
      + `(mid=${midDissolveExtent.toFixed(4)} vs hover=${hoverFullExtent.toFixed(4)})`,
    );

    // Step past remaining dissolve duration -> auto-releases cleanly back to pool
    advanceTime(view, DISSOLVE_DURATION * 0.50 + 0.08, 0.04);
    assert.equal(view.activeCount(), 0, `${kind}: completing DISSOLVE_DURATION must auto-release slot (activeCount === 0)`);
    assert.equal(freshHandle.active, false, `${kind}: handle.active must become false after auto-release`);
    assert.equal(activeSlot.root.visible, false, `${kind}: slot root must hide cleanly after auto-release`);
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Suite 3 — Zero-Allocation 16-Slot Pooling, setFormation() + syncFormations(),
//           Oldest-Slot Recycling, clear(), & Idempotent dispose()
// ============================================================================

test('SpiritArsenalVfxView: Zero-Allocation 16-Slot Pooling, setFormation() + syncFormations(), Oldest-Slot Recycling, clear(), & Idempotent dispose()', () => {
  const scene = new THREE.Scene();
  const view = new SpiritArsenalVfxView(scene);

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
    `expected ${TOTAL_POOL_SLOTS} pre-allocated pooled arsenal roots (4 kinds × ${POOL_PER_KIND} slots)`,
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

  // 3A. Saturate all 16 slots (4 per kind)
  const slotIdsByKind: Record<SpiritArsenalKind, number[]> = {
    solar_phalanx_blades: [],
    glacial_crystal_swords: [],
    tempest_arc_drones: [],
    nightlord_eclipse_daggers: [],
  };

  for (let k = 0; k < SPIRIT_ARSENAL_KINDS.length; k++) {
    const kind = SPIRIT_ARSENAL_KINDS[k];
    const xBase = k * 8.0;

    const h0 = view.setFormation(`${kind}-0`, kind, xBase, 0, 0, { yaw: 0.1, phase: 'hover' });
    const h1 = view.setFormation(`${kind}-1`, kind, xBase, 0, 4, { yaw: 0.4, phase: 'manifesting', phaseProgress: 0.55 });
    const h2 = view.setFormation(`${kind}-2`, kind, xBase, 0, 8, { yaw: -0.3, phase: 'volley', phaseProgress: 0.46, targetDir: [0, -0.05, 1] });
    const h3 = view.setFormation(`${kind}-3`, kind, xBase, 0, 12, { yaw: 1.1, phase: 'hover' });

    for (const h of [h0, h1, h2, h3]) {
      assert.ok(h !== null && h.active, `${kind}: saturation setFormation must succeed`);
      slotIdsByKind[kind].push(h.id);
    }
  }
  assert.equal(view.activeCount(), TOTAL_POOL_SLOTS, `16-slot saturation must hit activeCount() === ${TOTAL_POOL_SLOTS}`);

  // 5th spawn of solar_phalanx_blades recycles oldest slot cleanly without exceeding 16 or allocating
  const recycledSolar = view.setFormation(
    'solar-overflow-5',
    'solar_phalanx_blades',
    24,
    0,
    24,
    { yaw: 1.25, phase: 'hover', colorHex: 0xffffff },
  );
  assert.ok(recycledSolar !== null, '5th solar_phalanx_blades must succeed by recycling oldest slot');
  assert.equal(
    recycledSolar.id,
    slotIdsByKind.solar_phalanx_blades[0],
    '5th solar_phalanx_blades must recycle oldest slot (slot 0)',
  );
  assert.equal(recycledSolar.key, 'solar-overflow-5', 'recycled handle must update key');
  assert.equal(view.activeCount(), TOTAL_POOL_SLOTS, 'activeCount() must remain strictly capped at 16');

  const recycledSolarRoot = getSlotRoot(view, 'solar_phalanx_blades', 0);
  assert.ok(
    recycledSolarRoot.position.distanceTo(new THREE.Vector3(24, 0, 24)) < 1e-4,
    'recycled slot root must move to new caster position (24, 0, 24)',
  );
  assert.ok(
    Math.abs(recycledSolarRoot.rotation.y - 1.25) < 1e-4,
    'recycled slot root must rotate to new yaw (1.25)',
  );

  // 5th spawn of nightlord_eclipse_daggers recycles oldest slot cleanly
  const recycledNight = view.setFormation(
    'nightlord-overflow-5',
    'nightlord_eclipse_daggers',
    32,
    0,
    24,
    { yaw: -0.8, phase: 'volley', phaseProgress: 0.46 },
  );
  assert.ok(recycledNight !== null, '5th nightlord_eclipse_daggers must succeed by recycling oldest slot');
  assert.equal(
    recycledNight.id,
    slotIdsByKind.nightlord_eclipse_daggers[0],
    '5th nightlord_eclipse_daggers must recycle oldest slot (slot 0)',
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

  // 3C. syncFormations() adds, updates position & yaw in-place, and transitions omitted entries into 'dissolving' before release
  let simTime = 2.0;
  const makeEntries = (dx: number, yawDelta: number): SpiritArsenalEntry[] => [
    {
      id: 'sync-solar',
      kind: 'solar_phalanx_blades',
      x: -6 + dx,
      y: 0,
      z: -4,
      yaw: 0.2 + yawDelta,
      phase: 'hover',
    },
    {
      id: 'sync-glacial',
      kind: 'glacial_crystal_swords',
      x: -2 + dx,
      y: 0,
      z: -4,
      yaw: -0.1 + yawDelta,
      phase: 'hover',
    },
    {
      id: 'sync-tempest',
      kind: 'tempest_arc_drones',
      x: 2 + dx,
      y: 0,
      z: -4,
      yaw: 0.3 + yawDelta,
      phase: 'hover',
    },
    {
      id: 'sync-nightlord',
      kind: 'nightlord_eclipse_daggers',
      x: 6 + dx,
      y: 0,
      z: -4,
      yaw: -0.4 + yawDelta,
      colorHex: 0xffffff,
      phase: 'hover',
    },
  ];

  view.syncFormations(makeEntries(0, 0), 0, simTime);
  assert.equal(view.activeCount(), 4, 'syncFormations with 4 entries must activate 4 slots');
  assertMaterialsAndHdrAudit(view.group, 'syncFormations initial audit');

  // Update position & yaw in-place across multiple frames
  for (let step = 1; step <= 5; step++) {
    simTime += 0.05;
    view.syncFormations(makeEntries(step * 0.5, step * 0.15), 0.05, simTime);
    assert.equal(view.activeCount(), 4, `syncFormations in-place update step ${step} must retain 4 slots`);
  }

  const shiftedSolar = findSingleActiveSlot(view, 'solar_phalanx_blades');
  assert.ok(
    shiftedSolar.root.position.distanceTo(new THREE.Vector3(-6 + 2.5, 0, -4)) < 1e-4,
    'syncFormations must update caster position in-place',
  );
  assert.ok(
    Math.abs(shiftedSolar.root.rotation.y - (0.2 + 0.75)) < 1e-4,
    'syncFormations must update caster yaw in-place',
  );
  assertZeroAllocations('after syncFormations add + in-place position/yaw updates');

  // Omit 2 entries (glacial & nightlord) -> they transition smoothly into 'dissolving' before clean release
  const retainedEntries: SpiritArsenalEntry[] = [
    {
      id: 'sync-solar',
      kind: 'solar_phalanx_blades',
      x: -3.5,
      y: 0,
      z: -4,
      yaw: 0.95,
      phase: 'hover',
    },
    {
      id: 'sync-tempest',
      kind: 'tempest_arc_drones',
      x: 4.5,
      y: 0,
      z: -4,
      yaw: 1.05,
      phase: 'hover',
    },
  ];

  const glacialRoot = getSlotRoot(view, 'glacial_crystal_swords', 0);
  const nightRoot = getSlotRoot(view, 'nightlord_eclipse_daggers', 0);
  const glacialBladeMat = getBladeShaderMaterial(glacialRoot, 'glacial_crystal_swords');
  const activeGlacialOpacity = glacialBladeMat.uniforms.uOpacity.value as number;

  // Step halfway through DISSOLVE_DURATION: omitted entries are actively dissolving (fading & still visible)
  for (let i = 0; i < 5; i++) {
    simTime += 0.05;
    view.syncFormations(retainedEntries, 0.05, simTime);
  }
  assert.equal(view.activeCount(), 4, 'omitted entries must stay active during their dissolve fade');
  assert.ok(
    (glacialBladeMat.uniforms.uOpacity.value as number) < activeGlacialOpacity * 0.80,
    'omitted glacial_crystal_swords must transition into dissolving & fade visibility',
  );

  // Step past full DISSOLVE_DURATION: omitted entries cleanly release back to pool -> activeCount drops to 2
  for (let i = 0; i < 8; i++) {
    simTime += 0.05;
    view.syncFormations(retainedEntries, 0.05, simTime);
  }
  assert.equal(view.activeCount(), 2, 'omitted entries must cleanly release after DISSOLVE_DURATION (activeCount === 2)');
  assert.equal(getSlotRoot(view, 'solar_phalanx_blades', 0).visible, true, 'retained solar_phalanx_blades must stay visible');
  assert.equal(getSlotRoot(view, 'tempest_arc_drones', 0).visible, true, 'retained tempest_arc_drones must stay visible');
  assert.equal(glacialRoot.visible, false, 'omitted glacial_crystal_swords must hide cleanly after dissolving');
  assert.equal(nightRoot.visible, false, 'omitted nightlord_eclipse_daggers must hide cleanly after dissolving');
  assertZeroAllocations('after syncFormations omit + dissolve release');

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

  // Post-dispose API calls must be safe no-ops and setFormation() must return null
  assert.equal(
    view.setFormation('after-dispose', 'solar_phalanx_blades', 0, 0, 0),
    null,
    'setFormation() after dispose() must return null',
  );
  assert.equal(
    view.setFormation('after-dispose-2', 'nightlord_eclipse_daggers', 2, 0, -1, { colorHex: 0xffffff, phase: 'hover' }),
    null,
    'setFormation() with opts after dispose() must return null',
  );
  assert.equal(view.triggerVolley('after-dispose', [0, -0.05, 1]), false, 'triggerVolley() after dispose() must return false');
  assert.equal(view.dissolveFormation('after-dispose'), false, 'dissolveFormation() after dispose() must return false');
  assert.doesNotThrow(() => view.syncFormations(retainedEntries, 0.05, simTime + 0.05), 'syncFormations() after dispose() must not throw');
  assert.doesNotThrow(() => view.update(0.05), 'update() after dispose() must not throw');
  assert.doesNotThrow(() => view.clear(), 'clear() after dispose() must not throw');
  assert.equal(view.activeCount(), 0, 'activeCount() remains 0 after post-dispose calls');
  assert.equal(scene.children.length, 0, 'scene.children remains empty after post-dispose calls');
});

// ============================================================================
// Suite 4 — P1/P2 Craft, Rigging & Aim Regression Guards
// ============================================================================

test('SpiritArsenalVfxView: YXZ Diagonal Volley Aim Lock (<= 0.05 deg on all 4 archetypes), Attached Nightlord Pommel Ring (Zero Air Gap), Eclipse Monolith Clearance & Halo Z Clearance', () => {
  const scene = new THREE.Scene();
  const view = new SpiritArsenalVfxView(scene);

  // 4A. Every weapon pivot on all 4 archetypes uses rotation.order === 'YXZ' and locks diagonal
  //     volley aim (yaw = 52 deg, pitch = 22 deg) within <= 0.05 deg error!
  const aimYawRad = (52 * Math.PI) / 180;
  const aimPitchRad = (22 * Math.PI) / 180;
  const targetDir: readonly [number, number, number] = [
    Math.sin(aimYawRad) * Math.cos(aimPitchRad),
    -Math.sin(aimPitchRad),
    Math.cos(aimYawRad) * Math.cos(aimPitchRad),
  ];
  const expectedForward = new THREE.Vector3(targetDir[0], targetDir[1], targetDir[2]).normalize();
  const actualForward = new THREE.Vector3();
  const worldQuat = new THREE.Quaternion();

  for (const kind of SPIRIT_ARSENAL_KINDS) {
    const spec = getSpec(kind);
    const count = spec.weaponCount;
    const denom = Math.max(1, count - 1);

    for (let i = 0; i < count; i++) {
      // Choose volley phaseProgress where weapon i has local u = 0.45 -> aimBlend === 1.0
      const startU = (i / denom) * 0.30;
      const lockedProgress = startU + 0.45 * 0.70;

      view.clear();
      view.setFormation(`aim-${kind}`, kind, 0, 0, 0, {
        yaw: 0,
        phase: 'volley',
        phaseProgress: lockedProgress,
        targetDir,
      });

      const { root, slotIndex } = findSingleActiveSlot(view, kind);
      const { weaponsLayer } = getSlotLayers(root, kind, slotIndex);
      root.updateMatrixWorld(true);

      const pivot = weaponsLayer.children[i];
      assert.ok(pivot, `${kind}: missing weapon pivot[${i}]`);
      assert.equal(
        pivot.rotation.order,
        'YXZ',
        `${kind}: weapon pivot "${pivot.name}" must use rotation.order === 'YXZ' (got '${pivot.rotation.order}')`,
      );

      pivot.getWorldQuaternion(worldQuat);
      actualForward.set(0, 0, 1).applyQuaternion(worldQuat).normalize();
      const cosErr = Math.min(1, Math.max(-1, actualForward.dot(expectedForward)));
      const errDeg = (Math.acos(cosErr) * 180) / Math.PI;
      assert.ok(
        errDeg <= 0.05,
        `${kind}: weapon pivot "${pivot.name}" diagonal volley aim error ${errDeg.toFixed(4)} deg exceeds <= 0.05 deg`,
      );
    }
  }

  // 4B. Nightlord dagger pommel rings overlap/touch grip along Z (zero floating gap!) & eclipse filigree clears monolith roots
  view.clear();
  view.setFormation('nightlord-craft', 'nightlord_eclipse_daggers', 0, 0, 0, {
    yaw: 0,
    phase: 'hover',
  });
  const nightSlot = findSingleActiveSlot(view, 'nightlord_eclipse_daggers');
  const localBoxA = new THREE.Box3();
  const localBoxB = new THREE.Box3();

  for (let i = 0; i < 7; i++) {
    const grip = nightSlot.root.getObjectByName(`tn_nightlord_dagger_grip_${i}`);
    const pommel = nightSlot.root.getObjectByName(`tn_nightlord_dagger_pommel_${i}`);
    const pommelCollar = nightSlot.root.getObjectByName(`tn_nightlord_dagger_pommel_collar_${i}`);
    assert.ok(grip instanceof THREE.Mesh, `missing tn_nightlord_dagger_grip_${i}`);
    assert.ok(pommel instanceof THREE.Mesh, `missing tn_nightlord_dagger_pommel_${i}`);
    assert.ok(pommelCollar instanceof THREE.Mesh, `missing tn_nightlord_dagger_pommel_collar_${i}`);

    grip.geometry.computeBoundingBox();
    pommel.geometry.computeBoundingBox();
    assert.ok(grip.geometry.boundingBox && pommel.geometry.boundingBox);

    localBoxA.copy(grip.geometry.boundingBox).translate(grip.position);
    localBoxB.copy(pommel.geometry.boundingBox).translate(pommel.position);

    assert.ok(
      localBoxB.max.z >= localBoxA.min.z - 1e-4,
      `tn_nightlord_dagger_pommel_${i} (z=[${localBoxB.min.z.toFixed(4)}, ${localBoxB.max.z.toFixed(4)}]) `
      + `floats behind tn_nightlord_dagger_grip_${i} (z=[${localBoxA.min.z.toFixed(4)}, ${localBoxA.max.z.toFixed(4)}]) with an air gap`,
    );
  }

  // Verify Nightlord eclipse filigree outer radius <= 0.77m strictly clears obsidian monolith roots (r >= 0.80m)
  const flareSeg0 = nightSlot.root.getObjectByName('tn_nightlord_eclipse_flare_seg_0');
  const monolith0 = nightSlot.root.getObjectByName('tn_nightlord_eclipse_monolith_0');
  assert.ok(flareSeg0 instanceof THREE.Mesh, 'missing tn_nightlord_eclipse_flare_seg_0');
  assert.ok(monolith0 instanceof THREE.Mesh, 'missing tn_nightlord_eclipse_monolith_0');
  const flarePos = flareSeg0.geometry.attributes.position as THREE.BufferAttribute;
  let flareMaxR = 0;
  for (let v = 0; v < flarePos.count; v++) {
    flareMaxR = Math.max(flareMaxR, Math.hypot(flarePos.getX(v), flarePos.getY(v)));
  }
  const monoPos = monolith0.geometry.attributes.position as THREE.BufferAttribute;
  let monoMinR = Infinity;
  for (let v = 0; v < monoPos.count; v++) {
    monoMinR = Math.min(monoMinR, Math.hypot(monoPos.getX(v), monoPos.getY(v)));
  }
  assert.ok(
    flareMaxR <= 0.77 + 1e-4 && monoMinR >= 0.80 - 1e-4 && flareMaxR < monoMinR,
    `nightlord eclipse filigree outerR=${flareMaxR.toFixed(4)}m must be <= 0.77m and cleanly clear monolith root minR=${monoMinR.toFixed(4)}m (>= 0.80m)`,
  );

  // 4C. Solar & Glacial pommel halos sit cleanly behind sword hilts at z <= -0.88m in hover
  for (const [kind, haloName] of [
    ['solar_phalanx_blades', 'sg_solar_halo_arc_group'],
    ['glacial_crystal_swords', 'sg_glacial_crest_group'],
  ] as const) {
    view.clear();
    view.setFormation(`halo-${kind}`, kind, 0, 0, 0, { yaw: 0, phase: 'hover' });
    const { root } = findSingleActiveSlot(view, kind);
    const halo = root.getObjectByName(haloName);
    assert.ok(halo, `${kind}: missing ${haloName}`);
    assert.ok(
      halo.position.z <= -0.88,
      `${kind}: halo Z (${halo.position.z.toFixed(4)}m) must sit cleanly behind sword pommel tips (<= -0.88m)`,
    );
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});
