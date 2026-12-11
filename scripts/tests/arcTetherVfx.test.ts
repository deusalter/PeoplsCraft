// Milestone B26: Unit tests for Pooled, Zero-Allocation Sculpted 3D Elemental Chain-Lightning,
// Radiant Beams & Void-Siphon Tether VFX (`src/render/arcTetherVfx.ts`).
// 1. Static & Runtime AAA Craft Audit (zero BoxGeometry/BoxBufferGeometry, zero AdditiveBlending,
//    explicit NormalBlending, Math.pow(..., 2.2) sRGB-to-linear decoding, upward rim attenuation
//    `1 - ny * ny * 0.85`, ARC_TETHER_MAX_HDR === 1.8, all 4 specs <= 1.78, MeshBasicMaterial &
//    ShaderMaterial HDR <= 1.801, ShaderMaterial transparent/depthWrite/NormalBlending, 0 unnamed
//    meshes across all 16 slots, vertex color channels <= 0.90, top-cap ny > 0.60 luminance <= 0.651,
//    and >= 16 sculpted meshes & >= 600 triangles per slot)
// 2. Dynamic Endpoint Alignment (1..28m, diagonal 3D, anti-parallel -Z, zero-length & NaN guards),
//    Floor Clearance (minY >= 0.01 at y = 0.60m), & 3-Phase Combat Lifecycle
//    (Linking Snap Overshoot -> Active Energy Surge & Directional Travelers -> Sever & Dissolve Auto-Release)
// 3. Zero-Allocation 16-Slot Pooling, `setTether()` + `syncTethers()`, Oldest-Slot Recycling,
//    `clear()`, & Idempotent `dispose()`
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  ARC_TETHER_KINDS,
  ARC_TETHER_MAX_HDR,
  ARC_TETHER_SPECS,
  ArcTetherVfxView,
  srgbHexToLinear,
  type ArcTetherEntry,
  type ArcTetherKind,
  type ArcTetherPhase,
  type ArcTetherSpec,
} from '../../src/render/arcTetherVfx';

const EXPECTED_KINDS: readonly ArcTetherKind[] = [
  'solar_radiant_tether',
  'glacial_frost_chain',
  'tempest_chain_lightning',
  'nightlord_void_siphon',
];

const POOL_PER_KIND = 4;
const TOTAL_POOL_SLOTS = EXPECTED_KINDS.length * POOL_PER_KIND;
const SPEC_HDR_LIMIT = 1.78 + 1e-6;
const RUNTIME_HDR_LIMIT = 1.801;
const VERTEX_COLOR_LIMIT = 0.9001;
const TOP_CAP_LUM_LIMIT = 0.651;
const MIN_FLOOR_CLEARANCE_Y = 0.01;
const LINK_DURATION = 0.32;
const SEVER_DURATION = 0.44;

const SPEC_BY_KIND = new Map<ArcTetherKind, ArcTetherSpec>(
  ARC_TETHER_SPECS.map((s) => [s.key, s]),
);

function getSpec(kind: ArcTetherKind): ArcTetherSpec {
  const spec = SPEC_BY_KIND.get(kind);
  assert.ok(spec, `ARC_TETHER_SPECS missing spec for "${kind}"`);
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

function getSlotRoot(view: ArcTetherVfxView, kind: ArcTetherKind, slotIndex = 0): THREE.Group {
  const root = view.group.getObjectByName(`arc_tether_${kind}_${slotIndex}`);
  assert.ok(root instanceof THREE.Group, `missing pooled slot root "arc_tether_${kind}_${slotIndex}"`);
  return root;
}

function findSingleActiveSlot(view: ArcTetherVfxView, kind: ArcTetherKind): { root: THREE.Group; slotIndex: number } {
  const prefix = `arc_tether_${kind}_`;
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

function getSlotLayers(slotRoot: THREE.Group, kind: ArcTetherKind, slotIndex: number): {
  startAnchor: THREE.Group;
  endAnchor: THREE.Group;
  spanLayer: THREE.Group;
  travelerLayer: THREE.Group;
} {
  const startAnchor = slotRoot.getObjectByName(`${kind}_start_anchor_${slotIndex}`);
  const endAnchor = slotRoot.getObjectByName(`${kind}_end_anchor_${slotIndex}`);
  const spanLayer = slotRoot.getObjectByName(`${kind}_span_layer_${slotIndex}`);
  const travelerLayer = slotRoot.getObjectByName(`${kind}_traveler_layer_${slotIndex}`);
  assert.ok(startAnchor instanceof THREE.Group, `missing startAnchor for ${slotRoot.name}`);
  assert.ok(endAnchor instanceof THREE.Group, `missing endAnchor for ${slotRoot.name}`);
  assert.ok(spanLayer instanceof THREE.Group, `missing spanLayer for ${slotRoot.name}`);
  assert.ok(travelerLayer instanceof THREE.Group, `missing travelerLayer for ${slotRoot.name}`);
  return { startAnchor, endAnchor, spanLayer, travelerLayer };
}

function getBeamShaderMaterial(slotRoot: THREE.Group, kind: ArcTetherKind): THREE.ShaderMaterial {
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
  assert.ok(found, `${kind}: missing dark-core + Fresnel ShaderMaterial on tether slot "${slotRoot.name}"`);
  return found;
}

function advanceTime(view: ArcTetherVfxView, totalDt: number, stepDt = 0.04): void {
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

      const colAttr = obj.geometry.attributes.color as THREE.BufferAttribute | undefined;
      const nrmAttr = obj.geometry.attributes.normal as THREE.BufferAttribute | undefined;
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
            `${context}: "${obj.name}" vertex color[${i}] (${r.toFixed(4)}, ${g.toFixed(4)}, ${b.toFixed(4)}) exceeds <= 0.90 clamp`,
          );

          // Upward-facing top-cap vertices (ny > 0.60) must keep linear luminance <= 0.651
          if (nrmAttr && i < nrmAttr.count) {
            const ny = nrmAttr.getY(i);
            if (Number.isFinite(ny) && ny > 0.60) {
              const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
              assert.ok(
                lum <= TOP_CAP_LUM_LIMIT,
                `${context}: "${obj.name}" top-cap vertex[${i}] (ny=${ny.toFixed(3)}) linear luminance `
                + `${lum.toFixed(4)} exceeds <= ${TOP_CAP_LUM_LIMIT}`,
              );
            }
          }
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

function computeMeshWorldCenter(mesh: THREE.Mesh, out: THREE.Vector3): boolean {
  const box = new THREE.Box3();
  expandBoxByMesh(box, mesh);
  if (box.isEmpty()) return false;
  box.getCenter(out);
  return true;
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

test('ArcTetherVfxView: Static & Runtime AAA Craft Audit (zero BoxGeometry/AdditiveBlending, HDR <= 1.80, 0 Unnamed Meshes, Top-Cap Lum <= 0.65, Rich Sculpted Geometry)', () => {
  // 1A. Static source audit on src/render/arcTetherVfx.ts
  const srcPath = path.resolve(process.cwd(), 'src/render/arcTetherVfx.ts');
  const srcText = fs.readFileSync(srcPath, 'utf8');
  const codeOnly = srcText
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

  assert.equal(/\bBoxGeometry\b/.test(codeOnly), false, 'arcTetherVfx.ts must contain ZERO BoxGeometry occurrences');
  assert.equal(/\bBoxBufferGeometry\b/.test(codeOnly), false, 'arcTetherVfx.ts must contain ZERO BoxBufferGeometry occurrences');
  assert.equal(/\bAdditiveBlending\b/.test(codeOnly), false, 'arcTetherVfx.ts must contain ZERO AdditiveBlending occurrences');
  assert.match(
    codeOnly,
    /\bNormalBlending\b/,
    'arcTetherVfx.ts must explicitly enforce THREE.NormalBlending',
  );
  assert.match(
    codeOnly,
    /Math\.pow\(.+?,\s*2\.2\)/,
    'arcTetherVfx.ts must perform Math.pow(..., 2.2) sRGB-to-linear decoding',
  );
  assert.match(
    codeOnly,
    /1\s*-\s*ny\s*\*\s*ny\s*\*\s*0\.85/,
    'arcTetherVfx.ts must include explicit upward rim attenuation `1 - ny * ny * 0.85`',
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

  // 1C. Verify exported ARC_TETHER_MAX_HDR === 1.8 and all 4 ARC_TETHER_SPECS strictly <= 1.78
  assert.equal(ARC_TETHER_MAX_HDR, 1.8, 'ARC_TETHER_MAX_HDR must equal 1.8');
  assert.deepEqual(
    [...ARC_TETHER_KINDS],
    [...EXPECTED_KINDS],
    'ARC_TETHER_KINDS must contain the exact 4 point-to-point tether archetypes',
  );
  assert.equal(ARC_TETHER_SPECS.length, 4, 'ARC_TETHER_SPECS must contain all 4 tether specs');
  assert.deepEqual(
    ARC_TETHER_SPECS.map((s) => s.key),
    [...EXPECTED_KINDS],
    'ARC_TETHER_SPECS keys must match ARC_TETHER_KINDS',
  );

  for (const spec of ARC_TETHER_SPECS) {
    assert.ok(spec.label.length > 0, `${spec.key}: spec.label must be non-empty`);
    assert.ok(spec.subtitle.length > 0, `${spec.key}: spec.subtitle must be non-empty`);
    assert.ok(spec.defaultThickness >= 0.5 && spec.defaultThickness <= 2.0, `${spec.key}: defaultThickness out of range`);
    for (const ch of [
      ...spec.primaryHdr,
      ...spec.secondaryHdr,
      ...spec.conduitCoreRgb,
      ...spec.darkCoreRgb,
    ]) {
      assert.ok(
        Number.isFinite(ch) && ch >= 0 && ch <= SPEC_HDR_LIMIT,
        `${spec.key}: spec RGB/HDR channel ${ch} must stay strictly in [0..1.78]`,
      );
    }
  }
  assert.equal(getSpec('solar_radiant_tether').flowDir, 1.0, 'solar_radiant_tether flowDir must be +1 (start -> end)');
  assert.equal(getSpec('nightlord_void_siphon').flowDir, -1.0, 'nightlord_void_siphon flowDir must be -1 (end -> start)');

  // 1D. Runtime traversal across ALL 16 pre-allocated pooled slots
  const scene = new THREE.Scene();
  const view = new ArcTetherVfxView(scene);

  assert.equal(view.group.children.length, TOTAL_POOL_SLOTS, `expected ${TOTAL_POOL_SLOTS} pooled slot roots`);

  const allPoolMeshes = collectMeshes(view.group);
  assert.ok(
    allPoolMeshes.length >= TOTAL_POOL_SLOTS * 16,
    `expected rich pre-allocated sculpted pool (>= ${TOTAL_POOL_SLOTS * 16} meshes, got ${allPoolMeshes.length})`,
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

  // Verify sculpted richness (>= 16 meshes & >= 600 triangles) on EVERY slot of EVERY kind
  for (const kind of ARC_TETHER_KINDS) {
    for (let p = 0; p < POOL_PER_KIND; p++) {
      const slotRoot = getSlotRoot(view, kind, p);
      const slotMeshes = collectMeshes(slotRoot);
      const tris = countTriangles(slotMeshes);
      assert.ok(
        slotMeshes.length >= 16,
        `${kind}[${p}]: expected >= 16 sculpted meshes per slot (got ${slotMeshes.length})`,
      );
      assert.ok(
        tris >= 600,
        `${kind}[${p}]: expected >= 600 sculpted triangles per slot (got ${tris})`,
      );
      assert.ok(getBeamShaderMaterial(slotRoot, kind) instanceof THREE.ShaderMaterial);
    }
  }

  // Exercise ALL 16 slots simultaneously across linking, active, severing, and 0xffffff color override
  const phaseConfigs: Array<{ label: string; phase: ArcTetherPhase; phaseProgress: number; colorHex?: number }> = [
    { label: 'linking (default)', phase: 'linking', phaseProgress: 0.52 },
    { label: 'active (default)', phase: 'active', phaseProgress: 0.5 },
    { label: 'severing (default)', phase: 'severing', phaseProgress: 0.48 },
    { label: 'active (0xffffff override)', phase: 'active', phaseProgress: 0.5, colorHex: 0xffffff },
    { label: 'linking (0xffffff override)', phase: 'linking', phaseProgress: 0.70, colorHex: 0xffffff },
    { label: 'severing (0xffffff override)', phase: 'severing', phaseProgress: 0.35, colorHex: 0xffffff },
  ];

  for (const cfg of phaseConfigs) {
    view.clear();
    for (let k = 0; k < ARC_TETHER_KINDS.length; k++) {
      const kind = ARC_TETHER_KINDS[k];
      for (let p = 0; p < POOL_PER_KIND; p++) {
        const zOff = p * 3.0;
        const xOff = k * 8.0;
        const handle = view.setTether(
          `${kind}-${p}`,
          kind,
          [xOff - 2.6, 1.35, zOff],
          [xOff + 2.6, 1.35, zOff],
          {
            phase: cfg.phase,
            phaseProgress: cfg.phaseProgress,
            colorHex: cfg.colorHex,
          },
        );
        assert.ok(handle !== null && handle.active, `${cfg.label}: setTether(${kind}-${p}) must activate`);
      }
    }
    assert.equal(view.activeCount(), TOTAL_POOL_SLOTS, `${cfg.label}: all 16 slots must be active`);
    assertAllTransformsFinite(view.group, cfg.label);
    assertMaterialsAndHdrAudit(view.group, cfg.label);

    if (cfg.phase === 'active' && cfg.colorHex === undefined) {
      for (const kind of ARC_TETHER_KINDS) {
        const slotRoot = getSlotRoot(view, kind, 0);
        const { startAnchor, endAnchor, spanLayer, travelerLayer } = getSlotLayers(slotRoot, kind, 0);
        assert.ok(collectVisibleMeshes(startAnchor).length >= 1, `${kind}: startAnchor must render visible sculpted meshes`);
        assert.ok(collectVisibleMeshes(endAnchor).length >= 1, `${kind}: endAnchor must render visible sculpted meshes`);
        assert.ok(collectVisibleMeshes(spanLayer).length >= 1, `${kind}: spanLayer must render visible conduit/ribbon meshes`);
        assert.ok(collectVisibleMeshes(travelerLayer).length >= 1, `${kind}: travelerLayer must render visible traveling meshes`);
      }
    }
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Suite 2 — Dynamic Endpoint Alignment, Zero-Length/NaN Guards, Floor
//           Clearance (minY >= 0.01), & 3-Phase Combat Lifecycle
// ============================================================================

test('ArcTetherVfxView: Dynamic Endpoint Alignment (1..28m, Diagonal, Anti-Parallel -Z, Zero-Length/NaN Guards), Floor Clearance (minY >= 0.01), & 3-Phase Lifecycle', () => {
  const scene = new THREE.Scene();
  const view = new ArcTetherVfxView(scene);

  // 2A. Dynamic Endpoint Alignment across short (1.0m), standard (5.5m), long (28.0m),
  //     diagonal 3D, and anti-parallel (-Z) vectors using Vector3, tuple, and {x,y,z} inputs
  const alignmentCases: Array<{
    label: string;
    start: [number, number, number];
    end: [number, number, number];
    expectedLen: number;
    form: 'tuple' | 'vec3' | 'obj';
  }> = [
    { label: 'short 1.0m', start: [0, 1.2, 0], end: [0, 1.2, 1.0], expectedLen: 1.0, form: 'tuple' },
    { label: 'standard 5.5m', start: [-2.75, 1.35, 0], end: [2.75, 1.35, 0], expectedLen: 5.5, form: 'vec3' },
    { label: 'long 28.0m', start: [-14.0, 2.0, 0], end: [14.0, 2.0, 0], expectedLen: 28.0, form: 'obj' },
    {
      label: 'diagonal 3D',
      start: [-2.0, 1.1, -1.5],
      end: [3.5, 3.8, 4.2],
      expectedLen: Math.hypot(5.5, 2.7, 5.7),
      form: 'vec3',
    },
    { label: 'anti-parallel -Z', start: [0, 1.2, 4.0], end: [0, 1.2, 0.0], expectedLen: 4.0, form: 'tuple' },
  ];

  const worldStart = new THREE.Vector3();
  const worldEnd = new THREE.Vector3();
  const expectedStart = new THREE.Vector3();
  const expectedEnd = new THREE.Vector3();

  for (const kind of ARC_TETHER_KINDS) {
    for (const c of alignmentCases) {
      view.clear();
      const sArg = c.form === 'vec3'
        ? new THREE.Vector3(c.start[0], c.start[1], c.start[2])
        : c.form === 'obj'
          ? { x: c.start[0], y: c.start[1], z: c.start[2] }
          : c.start;
      const eArg = c.form === 'vec3'
        ? new THREE.Vector3(c.end[0], c.end[1], c.end[2])
        : c.form === 'obj'
          ? { x: c.end[0], y: c.end[1], z: c.end[2] }
          : c.end;

      const inst = view.setTether(`align-${kind}`, kind, sArg, eArg, { phase: 'active' });
      assert.ok(inst !== null && inst.active, `${kind} (${c.label}): setTether must succeed`);
      assert.ok(
        Math.abs(inst.length - c.expectedLen) < 1e-3,
        `${kind} (${c.label}): inst.length=${inst.length.toFixed(4)} must match ${c.expectedLen.toFixed(4)}`,
      );

      const { root, slotIndex } = findSingleActiveSlot(view, kind);
      const { startAnchor, endAnchor } = getSlotLayers(root, kind, slotIndex);
      assertAllTransformsFinite(root, `${kind} (${c.label})`);

      startAnchor.getWorldPosition(worldStart);
      endAnchor.getWorldPosition(worldEnd);
      expectedStart.set(c.start[0], c.start[1], c.start[2]);
      expectedEnd.set(c.end[0], c.end[1], c.end[2]);

      const startErr = worldStart.distanceTo(expectedStart);
      const endErr = worldEnd.distanceTo(expectedEnd);
      assert.ok(
        startErr < 1e-3,
        `${kind} (${c.label}): startAnchor world pos error ${startErr.toFixed(6)} exceeds 1e-3`,
      );
      assert.ok(
        endErr < 1e-3,
        `${kind} (${c.label}): endAnchor world pos error ${endErr.toFixed(6)} exceeds 1e-3`,
      );
    }
  }

  // 2B. Zero-length (start === end) & NaN / Infinity coordinate guards
  for (const kind of ARC_TETHER_KINDS) {
    view.clear();
    assert.doesNotThrow(() => {
      const h = view.setTether(`zero-${kind}`, kind, [2.0, 1.5, -1.0], [2.0, 1.5, -1.0], { phase: 'active' });
      assert.ok(h !== null && Number.isFinite(h.length) && h.length >= 0.25);
    }, `${kind}: zero-length tether must never throw`);
    const zeroSlot = findSingleActiveSlot(view, kind);
    assertAllTransformsFinite(zeroSlot.root, `${kind} zero-length`);
    const zeroBox = computeVisibleWorldBox3(zeroSlot.root);
    assert.equal(zeroBox.isEmpty(), false, `${kind} zero-length: must still produce valid finite geometry`);
    assert.ok(
      Number.isFinite(zeroBox.min.x) && Number.isFinite(zeroBox.min.y) && Number.isFinite(zeroBox.min.z)
      && Number.isFinite(zeroBox.max.x) && Number.isFinite(zeroBox.max.y) && Number.isFinite(zeroBox.max.z),
      `${kind} zero-length: world bounding box must be strictly finite`,
    );

    view.clear();
    assert.doesNotThrow(() => {
      const h = view.setTether(
        `nan-${kind}`,
        kind,
        [Number.NaN, 1.2, Number.POSITIVE_INFINITY],
        { x: 2.5, y: Number.NaN, z: Number.NEGATIVE_INFINITY },
        { phase: 'active' },
      );
      assert.ok(h !== null && Number.isFinite(h.length));
    }, `${kind}: NaN/Infinity coordinate inputs must never throw`);
    const nanSlot = findSingleActiveSlot(view, kind);
    assertAllTransformsFinite(nanSlot.root, `${kind} NaN guard`);
    const nanBox = computeVisibleWorldBox3(nanSlot.root);
    assert.equal(nanBox.isEmpty(), false, `${kind} NaN guard: must produce valid finite geometry`);
    assert.ok(
      Number.isFinite(nanBox.min.x) && Number.isFinite(nanBox.min.y) && Number.isFinite(nanBox.min.z)
      && Number.isFinite(nanBox.max.x) && Number.isFinite(nanBox.max.y) && Number.isFinite(nanBox.max.z),
      `${kind} NaN guard: world bounding box must be strictly finite`,
    );
  }

  // 2C. Floor Clearance (minY >= 0.01) for ALL 4 kinds at y = 0.60m (horizontal & angled,
  //     during linking overshoot AND active)
  const clearanceConfigs: Array<{
    label: string;
    start: [number, number, number];
    end: [number, number, number];
    phase: ArcTetherPhase;
    phaseProgress?: number;
  }> = [
    { label: 'horizontal y=0.60 linking overshoot (0.72)', start: [-2.6, 0.60, 0], end: [2.6, 0.60, 0], phase: 'linking', phaseProgress: 0.72 },
    { label: 'horizontal y=0.60 linking snap (0.52)', start: [-2.6, 0.60, 0], end: [2.6, 0.60, 0], phase: 'linking', phaseProgress: 0.52 },
    { label: 'horizontal y=0.60 active', start: [-2.6, 0.60, 0], end: [2.6, 0.60, 0], phase: 'active' },
    { label: 'angled y=0.60->2.10 linking overshoot', start: [-2.4, 0.60, -0.5], end: [2.4, 2.10, 0.8], phase: 'linking', phaseProgress: 0.72 },
    { label: 'angled y=2.10->0.60 active', start: [-2.4, 2.10, -0.5], end: [2.4, 0.60, 0.8], phase: 'active' },
  ];

  for (const kind of ARC_TETHER_KINDS) {
    for (const cfg of clearanceConfigs) {
      view.clear();
      view.setTether(`floor-${kind}`, kind, cfg.start, cfg.end, {
        phase: cfg.phase,
        phaseProgress: cfg.phaseProgress,
      });
      const { root } = findSingleActiveSlot(view, kind);
      const box = computeVisibleWorldBox3(root);
      assert.equal(box.isEmpty(), false, `${kind} (${cfg.label}): visible world box must be non-empty`);
      assert.ok(
        box.min.y >= MIN_FLOOR_CLEARANCE_Y,
        `${kind} (${cfg.label}): floor penetration detected (minY=${box.min.y.toFixed(5)} < ${MIN_FLOOR_CLEARANCE_Y})`,
      );
    }
  }

  // 2D. True 3-Phase Combat Animation Curve (linking -> active -> severing -> auto-release)
  const spanStart = new THREE.Vector3(-2.75, 1.35, 0);
  const spanEnd = new THREE.Vector3(2.75, 1.35, 0);
  const spanAxis = new THREE.Vector3().subVectors(spanEnd, spanStart).normalize();
  const spanLen = spanStart.distanceTo(spanEnd); // 5.5m

  for (const kind of ARC_TETHER_KINDS) {
    // Phase 1: Linking — phaseProgress 0.15 has shorter active span than 0.70,
    //          endAnchor overshoots (scale > 1.02) during late linking, and settles cleanly to 'active'
    view.clear();
    view.setTether(`life-${kind}`, kind, spanStart, spanEnd, { phase: 'linking', phaseProgress: 0.15 });
    const earlySlot = findSingleActiveSlot(view, kind);
    const earlyLayers = getSlotLayers(earlySlot.root, kind, earlySlot.slotIndex);
    const earlySpanScaleZ = earlyLayers.spanLayer.scale.z;

    view.setTether(`life-${kind}`, kind, spanStart, spanEnd, { phase: 'linking', phaseProgress: 0.70 });
    const lateLayers = getSlotLayers(earlySlot.root, kind, earlySlot.slotIndex);
    const lateSpanScaleZ = lateLayers.spanLayer.scale.z;
    const lateEndScale = lateLayers.endAnchor.scale.x;

    assert.ok(
      earlySpanScaleZ < lateSpanScaleZ * 0.95,
      `${kind} @ linking: phaseProgress=0.15 span (${earlySpanScaleZ.toFixed(3)}) must be shorter than 0.70 (${lateSpanScaleZ.toFixed(3)})`,
    );
    assert.equal(lateLayers.endAnchor.visible, true, `${kind} @ linking (0.70): endAnchor must lock on & be visible`);
    assert.ok(
      lateEndScale > 1.02,
      `${kind} @ linking (0.70): endAnchor must exhibit easeOutBack overshoot > 1.02 (got ${lateEndScale.toFixed(4)})`,
    );

    // Fresh spawn starts in 'linking' and settles cleanly into 'active' once update() passes LINK_DURATION
    view.clear();
    const freshHandle = view.setTether(`fresh-${kind}`, kind, spanStart, spanEnd);
    assert.ok(freshHandle !== null && freshHandle.phase === 'linking', `${kind}: new tether must start in 'linking'`);
    advanceTime(view, LINK_DURATION + 0.06, 0.04);
    assert.equal(
      freshHandle.phase,
      'active',
      `${kind}: stepping update() past LINK_DURATION (${LINK_DURATION}s) must settle cleanly into 'active'`,
    );

    // Phase 2: Active — update(0.12) advances travelers / cryo links / sparks / soul-shards
    const activeSlot = findSingleActiveSlot(view, kind);
    const activeLayers = getSlotLayers(activeSlot.root, kind, activeSlot.slotIndex);
    const activeBeamMat = getBeamShaderMaterial(activeSlot.root, kind);

    activeSlot.root.updateMatrixWorld(true);
    const beforeSlotTransforms = recordLayerTransforms(activeSlot.root);
    const beforeTravelerTransforms = recordLayerTransforms(activeLayers.travelerLayer);

    // Record axial projections of visible meshes inside travelerLayer before update(0.12)
    const travelerMeshes = collectVisibleMeshes(activeLayers.travelerLayer);
    const beforeProj = new Map<THREE.Mesh, number>();
    const tmpCenter = new THREE.Vector3();
    for (const m of travelerMeshes) {
      if (computeMeshWorldCenter(m, tmpCenter)) {
        beforeProj.set(m, tmpCenter.sub(spanStart).dot(spanAxis));
      }
    }

    const activeBeamRadial = activeLayers.spanLayer.scale.x;
    const activeOpacity = activeBeamMat.uniforms.uOpacity.value as number;
    assert.ok(activeOpacity > 0.75, `${kind} @ active: beam uOpacity must be strong (> 0.75, got ${activeOpacity.toFixed(4)})`);

    view.update(0.12);
    assertAllTransformsFinite(activeSlot.root, `${kind} @ active + 0.12s`);

    const afterSlotTransforms = recordLayerTransforms(activeSlot.root);
    const afterTravelerTransforms = recordLayerTransforms(activeLayers.travelerLayer);
    assert.ok(
      arrayL1Delta(beforeSlotTransforms, afterSlotTransforms) > 0.02,
      `${kind} @ active: update(0.12) must smoothly animate tether transforms`,
    );
    assert.ok(
      arrayL1Delta(beforeTravelerTransforms, afterTravelerTransforms) > 0.01,
      `${kind} @ active: update(0.12) must advance traveling beads / cryo links / sparks / soul-shards`,
    );

    // Verify directional axial travel for solar_radiant_tether (start -> end) and nightlord_void_siphon (end -> start)
    if (kind === 'solar_radiant_tether' || kind === 'nightlord_void_siphon') {
      activeSlot.root.updateMatrixWorld(true);
      let posMoves = 0;
      let negMoves = 0;
      for (const [m, p0] of beforeProj.entries()) {
        if (!computeMeshWorldCenter(m, tmpCenter)) continue;
        const p1 = tmpCenter.sub(spanStart).dot(spanAxis);
        const dz = p1 - p0;
        // Ignore single-step wrap-around jumps across the [0..spanLen] endpoints
        if (Math.abs(dz) > 0.01 && Math.abs(dz) < spanLen * 0.45) {
          if (dz > 0) posMoves++;
          else negMoves++;
        }
      }
      if (kind === 'solar_radiant_tether') {
        assert.ok(
          posMoves >= 1 && negMoves === 0,
          `solar_radiant_tether: traveling diamond light-beads must glide from start -> end (+axis), `
          + `got posMoves=${posMoves}, negMoves=${negMoves}`,
        );
      } else {
        assert.ok(
          negMoves >= 1 && posMoves === 0,
          `nightlord_void_siphon: siphoned obsidian soul-shards must pull from end -> start (-axis), `
          + `got posMoves=${posMoves}, negMoves=${negMoves}`,
        );
      }
    }

    // Phase 3: Severing — severTether(id) tapers beam thickness, fades visibility, and auto-releases slot
    assert.equal(view.severTether('nonexistent-tether-key'), false, 'severTether on unknown key must return false');
    const severed = view.severTether(`fresh-${kind}`);
    assert.equal(severed, true, `${kind}: severTether(id) must return true for active tether`);
    assert.equal(freshHandle.phase, 'severing', `${kind}: handle.phase must immediately become 'severing'`);

    // Mid-sever (~55% of SEVER_DURATION): beam thickness tapers & visibility fades cleanly
    advanceTime(view, SEVER_DURATION * 0.55, 0.04);
    assert.equal(view.activeCount(), 1, `${kind}: tether must remain active while severing`);
    const midSeverRadial = activeLayers.spanLayer.scale.x;
    const midSeverOpacity = activeBeamMat.uniforms.uOpacity.value as number;
    assert.ok(
      midSeverRadial < activeBeamRadial * 0.65,
      `${kind} @ mid-sever: beam thickness must taper sharply below active `
      + `(midSeverRadial=${midSeverRadial.toFixed(4)} vs active=${activeBeamRadial.toFixed(4)})`,
    );
    assert.ok(
      midSeverOpacity < activeOpacity * 0.75,
      `${kind} @ mid-sever: beam visibility must fade cleanly below active `
      + `(midSeverOpacity=${midSeverOpacity.toFixed(4)} vs active=${activeOpacity.toFixed(4)})`,
    );

    // Step past remaining sever duration -> auto-releases cleanly back to pool
    advanceTime(view, SEVER_DURATION * 0.55 + 0.08, 0.04);
    assert.equal(view.activeCount(), 0, `${kind}: completing sever duration must auto-release slot (activeCount === 0)`);
    assert.equal(freshHandle.active, false, `${kind}: handle.active must become false after auto-release`);
    assert.equal(activeSlot.root.visible, false, `${kind}: slot root must hide cleanly after auto-release`);
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Suite 3 — Zero-Allocation 16-Slot Pooling, setTether() + syncTethers(),
//           Oldest-Slot Recycling, clear(), & Idempotent dispose()
// ============================================================================

test('ArcTetherVfxView: Zero-Allocation 16-Slot Pooling, setTether() + syncTethers(), Oldest-Slot Recycling, clear(), & Idempotent dispose()', () => {
  const scene = new THREE.Scene();
  const view = new ArcTetherVfxView(scene);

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
    `expected ${TOTAL_POOL_SLOTS} pre-allocated pooled tether roots (4 kinds × ${POOL_PER_KIND} slots)`,
  );
  assert.ok(
    baseline.meshCount >= TOTAL_POOL_SLOTS * 16,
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
  const slotIdsByKind: Record<ArcTetherKind, number[]> = {
    solar_radiant_tether: [],
    glacial_frost_chain: [],
    tempest_chain_lightning: [],
    nightlord_void_siphon: [],
  };

  for (let k = 0; k < ARC_TETHER_KINDS.length; k++) {
    const kind = ARC_TETHER_KINDS[k];
    const xBase = k * 9.0;

    const h0 = view.setTether(`${kind}-0`, kind, new THREE.Vector3(xBase - 2, 1.3, 0), new THREE.Vector3(xBase + 2, 1.3, 0), { phase: 'active' });
    const h1 = view.setTether(`${kind}-1`, kind, [xBase - 2, 1.3, 4], [xBase + 2, 1.3, 4], { phase: 'linking', phaseProgress: 0.55 });
    const h2 = view.setTether(`${kind}-2`, kind, { x: xBase - 2, y: 1.3, z: 8 }, { x: xBase + 2, y: 1.3, z: 8 }, { phase: 'active' });
    const h3 = view.setTether(`${kind}-3`, kind, [xBase - 2, 1.3, 12], [xBase + 2, 1.3, 12], { phase: 'active' });

    for (const h of [h0, h1, h2, h3]) {
      assert.ok(h !== null && h.active, `${kind}: saturation setTether must succeed`);
      slotIdsByKind[kind].push(h.id);
    }
  }
  assert.equal(view.activeCount(), TOTAL_POOL_SLOTS, `16-slot saturation must hit activeCount() === ${TOTAL_POOL_SLOTS}`);

  // 5th spawn of solar_radiant_tether recycles oldest slot cleanly without exceeding 16 or allocating
  const recycledSolar = view.setTether(
    'solar-overflow-5',
    'solar_radiant_tether',
    [30, 1.5, 30],
    [36, 1.5, 30],
    { phase: 'active', colorHex: 0xffffff },
  );
  assert.ok(recycledSolar !== null, '5th solar_radiant_tether must succeed by recycling oldest slot');
  assert.equal(
    recycledSolar.id,
    slotIdsByKind.solar_radiant_tether[0],
    '5th solar_radiant_tether must recycle oldest slot (slot 0)',
  );
  assert.equal(recycledSolar.key, 'solar-overflow-5', 'recycled handle must update key');
  assert.equal(view.activeCount(), TOTAL_POOL_SLOTS, 'activeCount() must remain strictly capped at 16');

  const recycledSolarRoot = getSlotRoot(view, 'solar_radiant_tether', 0);
  recycledSolarRoot.updateMatrixWorld(true);
  const recycledStart = new THREE.Vector3();
  const recycledEnd = new THREE.Vector3();
  const recycledLayers = getSlotLayers(recycledSolarRoot, 'solar_radiant_tether', 0);
  recycledLayers.startAnchor.getWorldPosition(recycledStart);
  recycledLayers.endAnchor.getWorldPosition(recycledEnd);
  assert.ok(recycledStart.distanceTo(new THREE.Vector3(30, 1.5, 30)) < 1e-3, 'recycled slot startAnchor must move to new start');
  assert.ok(recycledEnd.distanceTo(new THREE.Vector3(36, 1.5, 30)) < 1e-3, 'recycled slot endAnchor must move to new end');

  // 5th spawn of nightlord_void_siphon recycles oldest slot cleanly
  const recycledNight = view.setTether(
    'nightlord-overflow-5',
    'nightlord_void_siphon',
    [40, 1.5, 30],
    [45, 1.5, 30],
    { phase: 'active' },
  );
  assert.ok(recycledNight !== null, '5th nightlord_void_siphon must succeed by recycling oldest slot');
  assert.equal(
    recycledNight.id,
    slotIdsByKind.nightlord_void_siphon[0],
    '5th nightlord_void_siphon must recycle oldest slot (slot 0)',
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

  // 3C. syncTethers() adds, updates endpoints in-place, and transitions omitted entries into 'severing' before release
  let simTime = 2.0;
  const makeEntries = (dx: number): ArcTetherEntry[] => [
    {
      id: 'sync-solar',
      kind: 'solar_radiant_tether',
      start: [-2.5 + dx, 1.35, -6],
      end: [2.5 + dx, 1.35, -6],
      phase: 'active',
    },
    {
      id: 'sync-glacial',
      kind: 'glacial_frost_chain',
      start: [-2.5 + dx, 1.35, -2],
      end: [2.5 + dx, 1.35, -2],
      phase: 'active',
    },
    {
      id: 'sync-tempest',
      kind: 'tempest_chain_lightning',
      start: [-2.5 + dx, 1.35, 2],
      end: [2.5 + dx, 1.35, 2],
      phase: 'active',
    },
    {
      id: 'sync-nightlord',
      kind: 'nightlord_void_siphon',
      start: [-2.5 + dx, 1.35, 6],
      end: [2.5 + dx, 1.35, 6],
      colorHex: 0xffffff,
      phase: 'active',
    },
  ];

  view.syncTethers(makeEntries(0), 0, simTime);
  assert.equal(view.activeCount(), 4, 'syncTethers with 4 entries must activate 4 slots');
  assertMaterialsAndHdrAudit(view.group, 'syncTethers initial audit');

  // Update endpoints in-place across multiple frames
  for (let step = 1; step <= 5; step++) {
    simTime += 0.05;
    view.syncTethers(makeEntries(step * 0.4), 0.05, simTime);
    assert.equal(view.activeCount(), 4, `syncTethers in-place update step ${step} must retain 4 slots`);
  }

  const shiftedSolar = findSingleActiveSlot(view, 'solar_radiant_tether');
  shiftedSolar.root.updateMatrixWorld(true);
  const shiftedLayers = getSlotLayers(shiftedSolar.root, 'solar_radiant_tether', shiftedSolar.slotIndex);
  const shiftedStart = new THREE.Vector3();
  const shiftedEnd = new THREE.Vector3();
  shiftedLayers.startAnchor.getWorldPosition(shiftedStart);
  shiftedLayers.endAnchor.getWorldPosition(shiftedEnd);
  assert.ok(
    shiftedStart.distanceTo(new THREE.Vector3(-2.5 + 2.0, 1.35, -6)) < 1e-3,
    'syncTethers must update startAnchor position in-place',
  );
  assert.ok(
    shiftedEnd.distanceTo(new THREE.Vector3(2.5 + 2.0, 1.35, -6)) < 1e-3,
    'syncTethers must update endAnchor position in-place',
  );
  assertZeroAllocations('after syncTethers add + in-place endpoint updates');

  // Omit 2 entries (glacial & nightlord) -> they transition gracefully into 'severing' before clean release
  const retainedEntries: ArcTetherEntry[] = [
    {
      id: 'sync-solar',
      kind: 'solar_radiant_tether',
      start: [-0.5, 1.35, -6],
      end: [4.5, 1.35, -6],
      phase: 'active',
    },
    {
      id: 'sync-tempest',
      kind: 'tempest_chain_lightning',
      start: [-0.5, 1.35, 2],
      end: [4.5, 1.35, 2],
      phase: 'active',
    },
  ];

  const glacialRoot = getSlotRoot(view, 'glacial_frost_chain', 0);
  const nightRoot = getSlotRoot(view, 'nightlord_void_siphon', 0);
  const glacialSpan = getSlotLayers(glacialRoot, 'glacial_frost_chain', 0).spanLayer;
  const activeGlacialRadial = glacialSpan.scale.x;

  // Step halfway through SEVER_DURATION: omitted entries are actively severing (tapered & still visible)
  for (let i = 0; i < 4; i++) {
    simTime += 0.05;
    view.syncTethers(retainedEntries, 0.05, simTime);
  }
  assert.equal(view.activeCount(), 4, 'omitted entries must stay active during their severing fade');
  assert.ok(
    glacialSpan.scale.x < activeGlacialRadial * 0.65,
    'omitted glacial_frost_chain must transition into severing & taper radius',
  );

  // Step past full SEVER_DURATION: omitted entries cleanly release back to pool -> activeCount drops to 2
  for (let i = 0; i < 8; i++) {
    simTime += 0.05;
    view.syncTethers(retainedEntries, 0.05, simTime);
  }
  assert.equal(view.activeCount(), 2, 'omitted entries must cleanly release after SEVER_DURATION (activeCount === 2)');
  assert.equal(getSlotRoot(view, 'solar_radiant_tether', 0).visible, true, 'retained solar_radiant_tether must stay visible');
  assert.equal(getSlotRoot(view, 'tempest_chain_lightning', 0).visible, true, 'retained tempest_chain_lightning must stay visible');
  assert.equal(glacialRoot.visible, false, 'omitted glacial_frost_chain must hide cleanly after severing');
  assert.equal(nightRoot.visible, false, 'omitted nightlord_void_siphon must hide cleanly after severing');
  assertZeroAllocations('after syncTethers omit + severing release');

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

  // Post-dispose API calls must be safe no-ops and setTether() must return null
  assert.equal(
    view.setTether('after-dispose', 'solar_radiant_tether', [0, 1.35, 0], [4, 1.35, 0]),
    null,
    'setTether() after dispose() must return null',
  );
  assert.equal(
    view.setTether('after-dispose-2', 'nightlord_void_siphon', new THREE.Vector3(0, 1, 0), new THREE.Vector3(3, 1, 0), { colorHex: 0xffffff }),
    null,
    'setTether() with Vector3 & opts after dispose() must return null',
  );
  assert.equal(view.severTether('after-dispose'), false, 'severTether() after dispose() must return false');
  assert.doesNotThrow(() => view.syncTethers(retainedEntries, 0.05, simTime + 0.05), 'syncTethers() after dispose() must not throw');
  assert.doesNotThrow(() => view.update(0.05), 'update() after dispose() must not throw');
  assert.doesNotThrow(() => view.clear(), 'clear() after dispose() must not throw');
  assert.equal(view.activeCount(), 0, 'activeCount() remains 0 after post-dispose calls');
  assert.equal(scene.children.length, 0, 'scene.children remains empty after post-dispose calls');
});
