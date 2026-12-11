// Milestone B24: Unit tests for Pooled, Zero-Allocation Sculpted 3D Active Aegis Ward Domes,
// Parry-Barrier Hex Shields & Boss Invulnerability Shells (`src/render/guardianShieldVfx.ts`).
// 1. Static & Runtime AAA Craft Audit (zero BoxGeometry/BoxBufferGeometry, zero AdditiveBlending,
//    explicit NormalBlending, Math.pow(..., 2.2) sRGB-to-linear decoding, upward rim attenuation
//    `1 - ny * ny * 0.85`, <= 0.90 vertex clamp, GUARDIAN_SHIELD_MAX_HDR === 1.8, all 4 specs <= 1.8,
//    MeshBasicMaterial & ShaderMaterial HDR <= 1.801, ShaderMaterial transparent/depthWrite/NormalBlending,
//    vertex colors <= 0.905, and >= 18 sculpted meshes & >= 600 triangles per ward slot)
// 2. Concentric Shell Separation (membraneMaxR < cageMinR - 0.02 & cageMaxR < orbitMinR - 0.02 in
//    0.40 <= worldY <= 1.75), Grounding (minY >= 0.002, groundLayer minY >= 0.005), & True 3-Phase
//    Combat Curve (Deploy Snap Overshoot -> Active Ward + Monotonic Hit Ripple -> Fracture Shatter Burst & Auto-Release)
// 3. Zero-Allocation 16-Slot Pooling, `setShield()` + `syncShields()`, Oldest-Slot Recycling,
//    `clear()`, & Idempotent `dispose()`
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  GUARDIAN_SHIELD_KINDS,
  GUARDIAN_SHIELD_MAX_HDR,
  GUARDIAN_SHIELD_SPECS,
  GuardianShieldVfxView,
  srgbHexToLinear,
  type GuardianShieldEntry,
  type GuardianShieldKind,
  type GuardianShieldSpec,
} from '../../src/render/guardianShieldVfx';

const EXPECTED_KINDS: readonly GuardianShieldKind[] = [
  'solar_aegis_dome',
  'frost_bastion_shell',
  'storm_deflect_lattice',
  'nightlord_eclipse_ward',
];

const POOL_PER_KIND = 4;
const TOTAL_POOL_SLOTS = EXPECTED_KINDS.length * POOL_PER_KIND;
const SPEC_HDR_LIMIT = GUARDIAN_SHIELD_MAX_HDR + 1e-6;
const RUNTIME_HDR_LIMIT = 1.801;
const VERTEX_COLOR_LIMIT = 0.905;
const MIN_GLOBAL_Y = 0.002;
const MIN_GROUND_LAYER_Y = 0.005;
const RADIAL_BAND_MIN_Y = 0.40;
const RADIAL_BAND_MAX_Y = 1.75;
const MIN_RADIAL_AIR_GAP = 0.02;

const SPEC_BY_KIND = new Map<GuardianShieldKind, GuardianShieldSpec>(
  GUARDIAN_SHIELD_SPECS.map((s) => [s.key, s]),
);

function getSpec(kind: GuardianShieldKind): GuardianShieldSpec {
  const spec = SPEC_BY_KIND.get(kind);
  assert.ok(spec, `GUARDIAN_SHIELD_SPECS missing spec for "${kind}"`);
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

function getSlotRoot(view: GuardianShieldVfxView, kind: GuardianShieldKind, slotIndex = 0): THREE.Group {
  const root = view.group.getObjectByName(`guardian_shield_${kind}_${slotIndex}`);
  assert.ok(root instanceof THREE.Group, `missing pooled slot root "guardian_shield_${kind}_${slotIndex}"`);
  return root;
}

function findSingleActiveSlot(view: GuardianShieldVfxView, kind: GuardianShieldKind): THREE.Group {
  const prefix = `guardian_shield_${kind}_`;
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

function getMembraneShaderMaterial(slotRoot: THREE.Group, kind: GuardianShieldKind): THREE.ShaderMaterial {
  const membraneLayer = getNamedLayer(slotRoot, `${kind}_membrane_layer`);
  let found: THREE.ShaderMaterial | null = null;
  membraneLayer.traverse((obj) => {
    if (found || !(obj instanceof THREE.Mesh)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (m instanceof THREE.ShaderMaterial) {
        found = m;
        break;
      }
    }
  });
  assert.ok(found, `${kind}: missing Fresnel ShaderMaterial inside "${kind}_membrane_layer"`);
  return found;
}

function advanceTime(view: GuardianShieldVfxView, totalDt: number, stepDt = 0.02): void {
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

    // Every geometry with a color attribute must have finite channels strictly <= 0.905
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
            `${context}: "${obj.name || obj.type}" vertex color[${i}] (${r.toFixed(4)}, ${g.toFixed(4)}, ${b.toFixed(4)}) exceeds <= ${VERTEX_COLOR_LIMIT} clamp`,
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
        for (const reqUniform of ['uCoreColor', 'uRimColor', 'uRippleColor'] as const) {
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

function computeVisibleWorldBox3(root: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();

  const walk = (obj: THREE.Object3D): void => {
    if (!obj.visible) return;
    if (obj instanceof THREE.Mesh) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      if (mats.some((m) => isMaterialVisible(m))) {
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

interface RadialBandStats {
  minR: number;
  maxR: number;
  sampleCount: number;
}

/**
 * Measures horizontal radial extent `Math.hypot(vx - centerX, vz - centerZ)` across all
 * world-transformed vertices of visible meshes inside `layer` whose world Y falls in [yMin, yMax].
 */
function measureHorizontalRadialBand(
  layer: THREE.Object3D,
  centerX = 0,
  centerZ = 0,
  yMin = RADIAL_BAND_MIN_Y,
  yMax = RADIAL_BAND_MAX_Y,
): RadialBandStats {
  layer.updateMatrixWorld(true);
  let minR = Infinity;
  let maxR = -Infinity;
  let sampleCount = 0;

  const visitVertex = (vx: number, vy: number, vz: number): void => {
    if (vy < yMin || vy > yMax) return;
    const r = Math.hypot(vx - centerX, vz - centerZ);
    if (r < minR) minR = r;
    if (r > maxR) maxR = r;
    sampleCount++;
  };

  const walk = (obj: THREE.Object3D): void => {
    if (!obj.visible) return;
    if (obj instanceof THREE.Mesh) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      if (mats.some((m) => isMaterialVisible(m))) {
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

  walk(layer);
  return { minR, maxR, sampleCount };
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

test('GuardianShieldVfxView: Static & Runtime AAA Craft Audit (zero BoxGeometry/AdditiveBlending, sRGB->linear, upward rim attenuation, HDR <= 1.80, Fresnel ShaderMaterial, rich sculpted geometry)', () => {
  // 1A. Static source audit on src/render/guardianShieldVfx.ts
  const srcPath = path.resolve(process.cwd(), 'src/render/guardianShieldVfx.ts');
  const srcText = fs.readFileSync(srcPath, 'utf8');
  const codeOnly = srcText
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

  assert.equal(/\bBoxGeometry\b/.test(codeOnly), false, 'guardianShieldVfx.ts must contain ZERO BoxGeometry occurrences');
  assert.equal(/\bBoxBufferGeometry\b/.test(codeOnly), false, 'guardianShieldVfx.ts must contain ZERO BoxBufferGeometry occurrences');
  assert.equal(/\bAdditiveBlending\b/.test(codeOnly), false, 'guardianShieldVfx.ts must contain ZERO AdditiveBlending occurrences');
  assert.match(
    codeOnly,
    /\bNormalBlending\b/,
    'guardianShieldVfx.ts must explicitly enforce THREE.NormalBlending',
  );
  assert.match(
    codeOnly,
    /Math\.pow\(.+?,\s*2\.2\)/,
    'guardianShieldVfx.ts must perform Math.pow(..., 2.2) sRGB-to-linear decoding',
  );
  assert.match(
    codeOnly,
    /1\s*-\s*ny\s*\*\s*ny\s*\*\s*0\.85/,
    'guardianShieldVfx.ts must include explicit upward rim attenuation `1 - ny * ny * 0.85`',
  );
  assert.match(
    codeOnly,
    /clamp\([^;]+,\s*0\s*,\s*0\.90?\)/,
    'guardianShieldVfx.ts must clamp baked vertex color channels to <= 0.90',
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

  // 1C. Verify exported GUARDIAN_SHIELD_MAX_HDR === 1.8 and all 4 specs strictly <= 1.8
  assert.equal(GUARDIAN_SHIELD_MAX_HDR, 1.8, 'GUARDIAN_SHIELD_MAX_HDR must equal 1.8');
  assert.deepEqual(
    [...GUARDIAN_SHIELD_KINDS],
    [...EXPECTED_KINDS],
    'GUARDIAN_SHIELD_KINDS must contain the exact 4 guardian shield archetypes',
  );
  assert.equal(GUARDIAN_SHIELD_SPECS.length, 4, 'GUARDIAN_SHIELD_SPECS must contain all 4 ward specs');
  assert.deepEqual(
    GUARDIAN_SHIELD_SPECS.map((s) => s.key),
    [...EXPECTED_KINDS],
    'GUARDIAN_SHIELD_SPECS keys must match GUARDIAN_SHIELD_KINDS',
  );
  for (const spec of GUARDIAN_SHIELD_SPECS) {
    assert.ok(spec.label.length > 0, `${spec.key}: spec.label must be non-empty`);
    assert.ok(spec.subtitle.length > 0, `${spec.key}: spec.subtitle must be non-empty`);
    assert.ok(spec.defaultRadius >= 1.0 && spec.defaultRadius <= 3.0, `${spec.key}: defaultRadius out of range`);
    assert.ok(spec.defaultHeight >= 1.5 && spec.defaultHeight <= 4.0, `${spec.key}: defaultHeight out of range`);
    for (const ch of [
      ...spec.primaryHdr,
      ...spec.secondaryHdr,
      ...spec.membraneCoreRgb,
      ...spec.darkCoreRgb,
    ]) {
      assert.ok(
        Number.isFinite(ch) && ch >= 0 && ch <= SPEC_HDR_LIMIT,
        `${spec.key}: spec RGB/HDR channel ${ch} must stay strictly in [0..${GUARDIAN_SHIELD_MAX_HDR}]`,
      );
    }
  }

  // 1D. Runtime pool & sculpted geometry/material audit
  const scene = new THREE.Scene();
  const view = new GuardianShieldVfxView(scene);

  const poolMeshes = collectMeshes(view.group);
  assert.ok(
    poolMeshes.length >= TOTAL_POOL_SLOTS * 18,
    `expected rich pre-allocated sculpted ward pool (>= ${TOTAL_POOL_SLOTS * 18} meshes, got ${poolMeshes.length})`,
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

  // Activate all 4 ward shields (both active & with live triggerRipple()) and audit default + bright 0xffffff palettes
  const palettes: Array<{ label: string; colorHex: number | undefined }> = [
    { label: 'default palette', colorHex: undefined },
    { label: 'bright white override 0xffffff', colorHex: 0xffffff },
  ];

  for (const palette of palettes) {
    view.clear();
    for (let i = 0; i < GUARDIAN_SHIELD_KINDS.length; i++) {
      const kind = GUARDIAN_SHIELD_KINDS[i];
      const slotId = view.setShield(`audit-${kind}`, kind, i * 7.0, 0, 0, {
        radius: 1.55,
        height: 2.35,
        yaw: i * 0.25,
        phase: 'active',
        colorHex: palette.colorHex,
      });
      assert.ok(slotId >= 0, `setShield(${kind}) must return valid slot id`);
    }
    assert.equal(view.activeCount(), 4, 'all 4 ward shields must be active');
    assertAllTransformsFinite(view.group, `${palette.label} @ active`);
    assertMaterialsAndHdrAudit(view.group, `${palette.label} @ active`);

    // Trigger live Fresnel hit ripples across all 4 wards and advance mid-ripple
    for (const kind of GUARDIAN_SHIELD_KINDS) {
      const ok = view.triggerRipple(`audit-${kind}`, [0.55, 0.25, 0.80], undefined, undefined, 1.0);
      assert.equal(ok, true, `${kind}: triggerRipple must succeed on active ward`);
    }
    advanceTime(view, 0.16, 0.04);
    assertAllTransformsFinite(view.group, `${palette.label} @ active + live ripple`);
    assertMaterialsAndHdrAudit(view.group, `${palette.label} @ active + live ripple`);

    // Verify sculpted mesh count (>= 18), triangle richness (>= 600), and 4 concentric layers per slot
    if (palette.colorHex === undefined) {
      for (const kind of GUARDIAN_SHIELD_KINDS) {
        const slotRoot = findSingleActiveSlot(view, kind);
        const groundLayer = getNamedLayer(slotRoot, `${kind}_ground_layer`);
        const membraneLayer = getNamedLayer(slotRoot, `${kind}_membrane_layer`);
        const cageLayer = getNamedLayer(slotRoot, `${kind}_cage_layer`);
        const orbitLayer = getNamedLayer(slotRoot, `${kind}_orbit_layer`);

        assert.ok(collectVisibleMeshes(groundLayer).length >= 1, `${kind}: groundLayer must have visible sculpted meshes`);
        assert.ok(collectVisibleMeshes(membraneLayer).length >= 1, `${kind}: membraneLayer must have visible Fresnel membrane`);
        assert.ok(collectVisibleMeshes(cageLayer).length >= 4, `${kind}: cageLayer must have sculpted ribs/cage meshes`);
        assert.ok(collectVisibleMeshes(orbitLayer).length >= 4, `${kind}: orbitLayer must have orbiting ward plates/rings`);

        const slotMeshes = collectVisibleMeshes(slotRoot);
        const tris = countTriangles(slotMeshes);
        assert.ok(
          slotMeshes.length >= 18,
          `${kind}: expected >= 18 sculpted meshes per slot (got ${slotMeshes.length})`,
        );
        assert.ok(
          tris >= 600,
          `${kind}: expected >= 600 sculpted triangles per slot (got ${tris})`,
        );
      }
    }

    // Also audit deploying & shattering states under HDR/blending rules
    for (const kind of GUARDIAN_SHIELD_KINDS) {
      view.setShield(`audit-${kind}`, kind, 0, 0, 0, {
        phase: 'deploying',
        phaseProgress: 0.42,
        colorHex: palette.colorHex,
      });
    }
    assertAllTransformsFinite(view.group, `${palette.label} @ deploying`);
    assertMaterialsAndHdrAudit(view.group, `${palette.label} @ deploying`);

    for (const kind of GUARDIAN_SHIELD_KINDS) {
      view.shatterShield(`audit-${kind}`);
    }
    advanceTime(view, 0.24, 0.04);
    assertAllTransformsFinite(view.group, `${palette.label} @ shattering`);
    assertMaterialsAndHdrAudit(view.group, `${palette.label} @ shattering`);
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Suite 2 — Concentric Shell Separation, Grounding & 3-Phase Combat Curve + Hit Ripple
// ============================================================================

test('GuardianShieldVfxView: Concentric Shell Separation (membrane < cage < orbit), Grounding, & 3-Phase Combat Curve (Deploy Overshoot -> Active + Ripple -> Shatter Burst & Auto-Release)', () => {
  const scene = new THREE.Scene();
  const view = new GuardianShieldVfxView(scene);

  for (const kind of GUARDIAN_SHIELD_KINDS) {
    const spec = getSpec(kind);
    assert.ok(spec.defaultRadius > 0);

    // 2A. Active Rest Grounding & Explicit Concentric Radial Air-Gap Separation
    {
      view.clear();
      const key = `sep-${kind}`;
      view.setShield(key, kind, 0, 0, 0, {
        radius: 1.55,
        height: 2.35,
        yaw: 0.18,
        phase: 'active',
      });
      const slotRoot = findSingleActiveSlot(view, kind);
      const groundLayer = getNamedLayer(slotRoot, `${kind}_ground_layer`);
      const membraneLayer = getNamedLayer(slotRoot, `${kind}_membrane_layer`);
      const cageLayer = getNamedLayer(slotRoot, `${kind}_cage_layer`);
      const orbitLayer = getNamedLayer(slotRoot, `${kind}_orbit_layer`);

      const checkActiveGroundingAndClearance = (label: string): void => {
        assertAllTransformsFinite(slotRoot, `${kind} ${label}`);
        const overallBox = computeVisibleWorldBox3(slotRoot);
        const groundBox = computeVisibleWorldBox3(groundLayer);
        assert.equal(overallBox.isEmpty(), false, `${kind} (${label}): visible geometry required`);
        assert.equal(groundBox.isEmpty(), false, `${kind} (${label}): visible groundLayer geometry required`);
        assert.ok(
          overallBox.min.y >= MIN_GLOBAL_Y,
          `${kind} (${label}): overall minY must stay cleanly grounded >= ${MIN_GLOBAL_Y} (got ${overallBox.min.y.toFixed(5)})`,
        );
        assert.ok(
          groundBox.min.y >= MIN_GROUND_LAYER_Y,
          `${kind} (${label}): groundLayer minY must stay staggered >= ${MIN_GROUND_LAYER_Y} (got ${groundBox.min.y.toFixed(5)})`,
        );

        const memBand = measureHorizontalRadialBand(membraneLayer, 0, 0, RADIAL_BAND_MIN_Y, RADIAL_BAND_MAX_Y);
        const cageBand = measureHorizontalRadialBand(cageLayer, 0, 0, RADIAL_BAND_MIN_Y, RADIAL_BAND_MAX_Y);
        const orbitBand = measureHorizontalRadialBand(orbitLayer, 0, 0, RADIAL_BAND_MIN_Y, RADIAL_BAND_MAX_Y);

        assert.ok(
          memBand.sampleCount > 0,
          `${kind} (${label}): membraneLayer must have vertices in mid-body band [${RADIAL_BAND_MIN_Y}, ${RADIAL_BAND_MAX_Y}]`,
        );
        assert.ok(
          cageBand.sampleCount > 0,
          `${kind} (${label}): cageLayer must have vertices in mid-body band [${RADIAL_BAND_MIN_Y}, ${RADIAL_BAND_MAX_Y}]`,
        );
        assert.ok(
          orbitBand.sampleCount > 0,
          `${kind} (${label}): orbitLayer must have vertices in mid-body band [${RADIAL_BAND_MIN_Y}, ${RADIAL_BAND_MAX_Y}]`,
        );

        assert.ok(
          memBand.maxR < cageBand.minR - MIN_RADIAL_AIR_GAP,
          `${kind} (${label}): concentric air-gap violation membrane vs cage — `
          + `membraneMaxR=${memBand.maxR.toFixed(4)} must be < cageMinR - ${MIN_RADIAL_AIR_GAP} `
          + `(cageMinR=${cageBand.minR.toFixed(4)}, gap=${(cageBand.minR - memBand.maxR).toFixed(4)})`,
        );
        assert.ok(
          cageBand.maxR < orbitBand.minR - MIN_RADIAL_AIR_GAP,
          `${kind} (${label}): concentric air-gap violation cage vs orbit — `
          + `cageMaxR=${cageBand.maxR.toFixed(4)} must be < orbitMinR - ${MIN_RADIAL_AIR_GAP} `
          + `(orbitMinR=${orbitBand.minR.toFixed(4)}, gap=${(orbitBand.minR - cageBand.maxR).toFixed(4)})`,
        );
      };

      checkActiveGroundingAndClearance('active rest t=0');

      const t0Transforms = recordLayerTransforms(slotRoot);
      advanceTime(view, 0.36, 0.06);
      checkActiveGroundingAndClearance('active animated t=0.36');
      const t1Transforms = recordLayerTransforms(slotRoot);
      assert.ok(
        arrayL1Delta(t0Transforms, t1Transforms) > 0.25,
        `${kind}: active ward barrier must animate smoothly over time (orbit/cage secondary motion)`,
      );
    }

    // 2B. 3-Phase Combat Curve: Deploying Overshoot -> Active Settle -> Hit Ripple -> Shatter Burst & Auto-Release
    {
      view.clear();
      const key = `curve-${kind}`;
      view.setShield(key, kind, 0, 0, 0, {
        radius: 1.55,
        height: 2.35,
      });
      const slotRoot = findSingleActiveSlot(view, kind);
      const membraneLayer = getNamedLayer(slotRoot, `${kind}_membrane_layer`);
      const cageLayer = getNamedLayer(slotRoot, `${kind}_cage_layer`);
      const orbitLayer = getNamedLayer(slotRoot, `${kind}_orbit_layer`);
      const membraneMat = getMembraneShaderMaterial(slotRoot, kind);

      // Phase 1: Deploying — scale snaps upward with easeOutBack overshoot then settles cleanly into active
      advanceTime(view, 0.05, 0.01);
      const deployEarlyMemScale = membraneLayer.scale.x;
      const deployEarlyCageScale = cageLayer.scale.x;

      advanceTime(view, 0.19, 0.01); // elapsed = 0.24s (near easeOutBack peak)
      const deployPeakMemScale = membraneLayer.scale.x;
      const deployPeakCageScale = cageLayer.scale.x;

      advanceTime(view, 0.20, 0.02); // elapsed = 0.44s > DEPLOY_DURATION (0.36s) -> settled into active
      const activeMemScale = membraneLayer.scale.x;
      const activeCageScale = cageLayer.scale.x;

      assert.ok(
        deployEarlyMemScale < deployPeakMemScale && deployEarlyCageScale < deployPeakCageScale,
        `${kind}: deploying(0.05s) must be smaller than deploying(0.24s) `
        + `(scale ${deployEarlyCageScale.toFixed(3)} -> ${deployPeakCageScale.toFixed(3)})`,
      );
      assert.ok(
        deployPeakMemScale > activeMemScale * 1.02 && deployPeakCageScale > activeCageScale * 1.02,
        `${kind}: deploying(0.24s) must overshoot active rest scale via easeOutBack `
        + `(deployPeak=${deployPeakCageScale.toFixed(3)} vs active=${activeCageScale.toFixed(3)})`,
      );
      assert.ok(
        Math.abs(activeMemScale - 1.55) < 1e-4 && Math.abs(activeCageScale - 1.55) < 1e-4,
        `${kind}: deploying must settle cleanly into active rest scale=1.55 after DEPLOY_DURATION `
        + `(got mem=${activeMemScale.toFixed(4)}, cage=${activeCageScale.toFixed(4)})`,
      );

      // Phase 2: Active + triggerRipple() — traveling Fresnel hit-ripple wave & monotonic progress -> clean zero
      const rippleOk = view.triggerRipple(key, [0.5, 0.3, 0.8], undefined, undefined, 1.0);
      assert.equal(rippleOk, true, `${kind}: triggerRipple() must return true on active ward`);

      const hitDirUniform = membraneMat.uniforms.uHitDir.value as THREE.Vector3;
      const expectedDir = new THREE.Vector3(0.5, 0.3, 0.8).normalize();
      assert.ok(
        hitDirUniform.distanceTo(expectedDir) < 1e-4,
        `${kind}: triggerRipple() must set normalized uHitDir`,
      );

      const rippleProgressSamples: number[] = [];
      let peakRippleStrength = 0;
      for (let step = 0; step < 5; step++) {
        view.update(0.08); // 0.08, 0.16, 0.24, 0.32, 0.40 (< RIPPLE_DURATION 0.50)
        const prog = membraneMat.uniforms.uRippleProgress.value as number;
        const str = membraneMat.uniforms.uRippleStrength.value as number;
        rippleProgressSamples.push(prog);
        if (str > peakRippleStrength) peakRippleStrength = str;
        if (step >= 0 && step <= 3) {
          assert.ok(
            str > 0.2,
            `${kind}: active ripple step ${step + 1} must drive uRippleStrength > 0.2 (got ${str.toFixed(4)})`,
          );
        }
      }
      assert.ok(peakRippleStrength > 0.5, `${kind}: hit ripple peak strength must exceed 0.5 (got ${peakRippleStrength.toFixed(4)})`);
      for (let i = 1; i < rippleProgressSamples.length; i++) {
        assert.ok(
          rippleProgressSamples[i] > rippleProgressSamples[i - 1] + 0.05,
          `${kind}: uRippleProgress must advance monotonically across update(0.08) steps `
          + `([${rippleProgressSamples.map((v) => v.toFixed(3)).join(', ')}])`,
        );
      }

      // Advance past RIPPLE_DURATION (0.50s) -> ripple cleanly ends
      view.update(0.08); // 0.48s
      view.update(0.08); // 0.56s >= 0.50s
      assert.equal(
        membraneMat.uniforms.uRippleStrength.value,
        0,
        `${kind}: uRippleStrength must cleanly return to 0 after ripple duration`,
      );
      assert.equal(
        membraneMat.uniforms.uRippleProgress.value,
        0,
        `${kind}: uRippleProgress must cleanly reset to 0 after ripple duration`,
      );

      // Phase 3: Shattering — radial expansion of outer shards/plates, uShatter > 0.2, fade, & auto-release
      const activeOuterBand = measureHorizontalRadialBand(orbitLayer, 0, 0, 0.0, 4.0);
      const activeCageBand = measureHorizontalRadialBand(cageLayer, 0, 0, 0.0, 4.0);
      const activeMaxR = Math.max(activeOuterBand.maxR, activeCageBand.maxR);

      const shatterOk = view.shatterShield(key);
      assert.equal(shatterOk, true, `${kind}: shatterShield() must return true on active ward`);

      advanceTime(view, 0.24, 0.02); // mid-shatter (s ≈ 0.444)
      const midShatterU = membraneMat.uniforms.uShatter.value as number;
      const midShatterOp = membraneMat.uniforms.uOpacity.value as number;
      const shatterOuterBand = measureHorizontalRadialBand(orbitLayer, 0, 0, 0.0, 5.0);
      const shatterCageBand = measureHorizontalRadialBand(cageLayer, 0, 0, 0.0, 5.0);
      const shatterMaxR = Math.max(shatterOuterBand.maxR, shatterCageBand.maxR);

      assert.ok(
        midShatterU > 0.2,
        `${kind}: shattering mid-frame must drive uShatter > 0.2 (got ${midShatterU.toFixed(4)})`,
      );
      assert.ok(
        shatterMaxR > activeMaxR + 0.05,
        `${kind}: shattering must expand outer shards/plates radially beyond active rest `
        + `(activeMaxR=${activeMaxR.toFixed(3)} -> shatterMaxR=${shatterMaxR.toFixed(3)})`,
      );
      assertAllTransformsFinite(slotRoot, `${kind} @ mid-shatter`);

      // Late shatter (0.44s, s ≈ 0.815) fades visibility cleanly below mid-shatter & active
      advanceTime(view, 0.20, 0.02);
      const lateShatterOp = membraneMat.uniforms.uOpacity.value as number;
      assert.ok(
        lateShatterOp < midShatterOp && lateShatterOp < 0.40,
        `${kind}: late shatter must fade membrane visibility cleanly `
        + `(midOp=${midShatterOp.toFixed(3)} -> lateOp=${lateShatterOp.toFixed(3)})`,
      );

      // Past SHATTER_DURATION (0.54s) -> auto-releases pooled slot cleanly
      advanceTime(view, 0.18, 0.02); // total 0.62s > 0.54s
      assert.equal(view.activeCount(), 0, `${kind}: activeCount() must drop to 0 once shatter finishes`);
      assert.equal(slotRoot.visible, false, `${kind}: slot root must hide cleanly after shatter finishes`);
    }
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Suite 3 — Zero-Allocation 16-Slot Pooling, setShield() + syncShields(),
//           Oldest-Slot Recycling, clear(), & Idempotent dispose()
// ============================================================================

test('GuardianShieldVfxView: Zero-Allocation 16-Slot Pooling, setShield() + syncShields(), Oldest-Slot Recycling, clear(), & Idempotent dispose()', () => {
  const scene = new THREE.Scene();
  const view = new GuardianShieldVfxView(scene);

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
    `expected ${TOTAL_POOL_SLOTS} pre-allocated pooled ward roots (4 kinds × ${POOL_PER_KIND} slots)`,
  );
  assert.ok(
    baseline.meshCount >= TOTAL_POOL_SLOTS * 18,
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

  // 3A. Saturate all 16 slots (4 per kind) via setShield() & recycle oldest slot on 5th spawn of a kind
  const idsByKind: Record<GuardianShieldKind, number[]> = {
    solar_aegis_dome: [],
    frost_bastion_shell: [],
    storm_deflect_lattice: [],
    nightlord_eclipse_ward: [],
  };
  for (let k = 0; k < GUARDIAN_SHIELD_KINDS.length; k++) {
    const kind = GUARDIAN_SHIELD_KINDS[k];
    for (let s = 0; s < POOL_PER_KIND; s++) {
      const slotId = view.setShield(`${kind}-sat-${s}`, kind, k * 6.0, 0, s * 6.0, {
        radius: 1.55,
        height: 2.35,
        phase: 'active',
      });
      assert.ok(slotId >= 0, `${kind} saturation #${s} must return valid slot id`);
      idsByKind[kind].push(slotId);
    }
  }
  assert.equal(view.activeCount(), TOTAL_POOL_SLOTS, `16-slot saturation must hit activeCount() === ${TOTAL_POOL_SLOTS}`);

  // Spawning a 5th solar_aegis_dome recycles its oldest slot cleanly without exceeding 16 or allocating
  const recycledSolarId = view.setShield('solar_aegis_dome-sat-overflow', 'solar_aegis_dome', 24, 0, 24, {
    radius: 1.70,
    height: 2.45,
    colorHex: 0xffffff,
  });
  assert.equal(
    recycledSolarId,
    idsByKind.solar_aegis_dome[0],
    '5th solar_aegis_dome must recycle oldest slot (slot 0)',
  );
  assert.equal(view.activeCount(), TOTAL_POOL_SLOTS, 'activeCount() must stay capped at 16 after overflow recycle');

  const recycledNightId = view.setShield('nightlord_eclipse_ward-sat-overflow', 'nightlord_eclipse_ward', 30, 0, 24, {
    radius: 1.65,
    height: 2.40,
  });
  assert.equal(
    recycledNightId,
    idsByKind.nightlord_eclipse_ward[0],
    '5th nightlord_eclipse_ward must recycle oldest slot (slot 0)',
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

  // 3C. syncShields() adds, updates in-place, applies inline rippleProgress/rippleStrength, & shatters omitted entries
  let simTime = 5.0;
  const makeEntries = (offsetX: number, withRipple: boolean): GuardianShieldEntry[] => [
    {
      id: 'sync-solar',
      kind: 'solar_aegis_dome',
      x: -7.5 + offsetX,
      y: 0,
      z: 0,
      radius: 1.55,
      height: 2.35,
      phase: 'active',
      rippleProgress: withRipple ? 0.34 : undefined,
      rippleStrength: withRipple ? 0.95 : undefined,
      hitDir: withRipple ? [0.55, 0.25, 0.80] : undefined,
    },
    {
      id: 'sync-frost',
      kind: 'frost_bastion_shell',
      x: -2.5 + offsetX,
      y: 0,
      z: 0,
      radius: 1.55,
      height: 2.35,
      phase: 'active',
      rippleProgress: withRipple ? 0.34 : undefined,
      rippleStrength: withRipple ? 0.95 : undefined,
      hitDir: withRipple ? [0.55, 0.25, 0.80] : undefined,
    },
    {
      id: 'sync-storm',
      kind: 'storm_deflect_lattice',
      x: 2.5 + offsetX,
      y: 0,
      z: 0,
      radius: 1.60,
      height: 2.35,
      phase: 'active',
      rippleProgress: withRipple ? 0.34 : undefined,
      rippleStrength: withRipple ? 0.95 : undefined,
      hitDir: withRipple ? [0.55, 0.25, 0.80] : undefined,
    },
    {
      id: 'sync-night',
      kind: 'nightlord_eclipse_ward',
      x: 7.5 + offsetX,
      y: 0,
      z: 0,
      radius: 1.60,
      height: 2.40,
      phase: 'active',
      colorHex: 0xffffff,
      rippleProgress: withRipple ? 0.34 : undefined,
      rippleStrength: withRipple ? 0.95 : undefined,
      hitDir: withRipple ? [0.55, 0.25, 0.80] : undefined,
    },
  ];

  // Initial sync with inline rippleProgress & rippleStrength
  view.syncShields(makeEntries(0, true), 0, simTime);
  assert.equal(view.activeCount(), 4, 'syncShields with 4 entries must activate 4 slots');
  for (const kind of GUARDIAN_SHIELD_KINDS) {
    const slotRoot = findSingleActiveSlot(view, kind);
    const mat = getMembraneShaderMaterial(slotRoot, kind);
    const prog = mat.uniforms.uRippleProgress.value as number;
    const str = mat.uniforms.uRippleStrength.value as number;
    assert.ok(
      Math.abs(prog - 0.34) < 1e-4,
      `${kind}: syncShields must apply inline rippleProgress=0.34 (got ${prog})`,
    );
    assert.ok(
      str > 0.5,
      `${kind}: syncShields must apply inline rippleStrength=0.95 (got uRippleStrength=${str.toFixed(4)})`,
    );
  }
  assertMaterialsAndHdrAudit(view.group, 'syncShields inline ripple audit');

  // Update in-place across several frames
  for (let step = 1; step <= 6; step++) {
    simTime += 0.05;
    view.syncShields(makeEntries(step * 0.25, false), 0.05, simTime);
    assert.equal(view.activeCount(), 4, `syncShields in-place update step ${step} must retain 4 slots`);
  }
  const shiftedSolar = findSingleActiveSlot(view, 'solar_aegis_dome');
  assert.ok(
    Math.abs(shiftedSolar.position.x - (-7.5 + 6 * 0.25)) < 1e-5,
    'syncShields must update slot world position in-place',
  );
  assertZeroAllocations('after syncShields add + inline ripple + in-place updates');

  // Omit 2 entries (retain solar_aegis_dome & storm_deflect_lattice) -> omitted 2 shatter cleanly & release
  const retainedEntries: GuardianShieldEntry[] = [
    { id: 'sync-solar', kind: 'solar_aegis_dome', x: -6.0, y: 0, z: 0, phase: 'active' },
    { id: 'sync-storm', kind: 'storm_deflect_lattice', x: 4.0, y: 0, z: 0, phase: 'active' },
  ];

  // Immediately after omitting (dt = 0.05s < SHATTER_DURATION 0.54s), omitted 2 are actively shattering
  simTime += 0.05;
  view.syncShields(retainedEntries, 0.05, simTime);
  assert.equal(view.activeCount(), 4, 'omitting 2 entries keeps activeCount() === 4 briefly while fracture shatter runs');
  const shatteringFrostMat = getMembraneShaderMaterial(getSlotRoot(view, 'frost_bastion_shell', 0), 'frost_bastion_shell');
  assert.ok(
    (shatteringFrostMat.uniforms.uShatter.value as number) > 0.05,
    'omitted frost_bastion_shell must enter shattering phase (uShatter > 0)',
  );

  // Advance past SHATTER_DURATION (12 * 0.05s = 0.60s > 0.54s) -> drops cleanly to 2
  for (let step = 0; step < 12; step++) {
    simTime += 0.05;
    view.syncShields(retainedEntries, 0.05, simTime);
  }
  assert.equal(view.activeCount(), 2, 'after shatter duration elapses, activeCount() must drop cleanly to 2');
  assert.equal(getSlotRoot(view, 'solar_aegis_dome', 0).visible, true, 'retained solar_aegis_dome must remain visible');
  assert.equal(getSlotRoot(view, 'storm_deflect_lattice', 0).visible, true, 'retained storm_deflect_lattice must remain visible');
  assert.equal(getSlotRoot(view, 'frost_bastion_shell', 0).visible, false, 'omitted frost_bastion_shell must hide after shatter');
  assert.equal(getSlotRoot(view, 'nightlord_eclipse_ward', 0).visible, false, 'omitted nightlord_eclipse_ward must hide after shatter');
  assertZeroAllocations('after syncShields omit 2 + fracture shatter release');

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

  // Post-dispose API calls must be safe no-ops and setShield() must return -1
  assert.equal(view.setShield('post-dispose', 'solar_aegis_dome', 0, 0, 0), -1, 'setShield() after dispose() must return -1');
  assert.equal(
    view.setShield('post-dispose-2', 'nightlord_eclipse_ward', 1, 0, 2, { radius: 2.0, colorHex: 0xffffff }),
    -1,
    'setShield() with opts after dispose() must return -1',
  );
  assert.equal(view.shatterShield('post-dispose'), false, 'shatterShield() after dispose() must return false');
  assert.equal(view.triggerRipple('post-dispose', [0.5, 0.3, 0.8]), false, 'triggerRipple() after dispose() must return false');
  assert.doesNotThrow(() => view.syncShields(retainedEntries, 0.05, simTime + 0.05), 'syncShields() after dispose() must not throw');
  assert.doesNotThrow(() => view.update(0.05), 'update() after dispose() must not throw');
  assert.doesNotThrow(() => view.clear(), 'clear() after dispose() must not throw');
  assert.equal(view.activeCount(), 0, 'activeCount() remains 0 after post-dispose calls');
  assert.equal(scene.children.length, 0, 'scene.children remains empty after post-dispose calls');
});

// ============================================================================
// Suite 4 — BB2 Visual Audit Regressions:
//   - 0 unnamed meshes across all 16 pooled slots (all 4 archetypes)
//   - minY >= 0.005 across deploying@0.25/0.58/0.72, active, shattering@0.22/0.34/0.55/0.88
//   - Strict concentric normalized radial separation (cage > membrane + 0.08, orbit > cage + 0.06)
//   - Grounded bell-shaped Fresnel membrane skirt (membrane minY <= 0.06)
//   - Tightened parry-ripple crest & crystalline triangular shatter cells
// ============================================================================

test('GuardianShieldVfxView: BB2 Audit Regressions (0 unnamed meshes, full-lifecycle minY >= 0.005, strict concentric rNorm air-gaps, grounded membrane skirt <= 0.06)', () => {
  const srcPath = path.resolve(process.cwd(), 'src/render/guardianShieldVfx.ts');
  const srcText = fs.readFileSync(srcPath, 'utf8');

  // Verify shader upgrades: tightened parry-ripple bandWidth, grounded skirt alpha fade, non-rectangular shard shatter
  assert.match(
    srcText,
    /bandWidth\s*=\s*0\.10\s*\+\s*0\.05\s*\*\s*uRippleProgress/,
    'SHIELD_FRESNEL_FRAG must use tightened parry-ripple bandWidth = 0.10 + 0.05 * uRippleProgress',
  );
  assert.match(
    srcText,
    /smoothstep\(\s*0\.0\s*,\s*0\.06\s*,\s*vUv\.y\s*\)/,
    'SHIELD_FRESNEL_FRAG must softly fade the bottom membrane skirt (vUv.y < 0.06) into the ground ring',
  );
  assert.equal(
    /floor\(vUv\s*\*\s*vec2\(14\.0,\s*9\.0\)\)/.test(srcText),
    false,
    'SHIELD_FRESNEL_FRAG must not use rectangular checkerboard shatter cells',
  );
  assert.match(
    srcText,
    /\bshardCell\(/,
    'SHIELD_FRESNEL_FRAG must use skewed triangular/hex crystalline shardCell shatter fractures',
  );

  const scene = new THREE.Scene();
  const view = new GuardianShieldVfxView(scene);

  // 4A. Zero unnamed meshes across all 4 archetypes & all 16 pooled slots
  const allMeshes = collectMeshes(view.group);
  const unnamedMeshes = allMeshes.filter((m) => !m.name || m.name.trim().length === 0);
  assert.equal(
    unnamedMeshes.length,
    0,
    `expected 0 unnamed meshes across all 16 pooled slots (found ${unnamedMeshes.length} unnamed out of ${allMeshes.length})`,
  );

  const lifecycleSamples: ReadonlyArray<{
    readonly label: string;
    readonly phase: 'deploying' | 'active' | 'shattering';
    readonly phaseProgress?: number;
  }> = [
    { label: 'deploying@0.25', phase: 'deploying', phaseProgress: 0.25 },
    { label: 'deploying@0.58', phase: 'deploying', phaseProgress: 0.58 },
    { label: 'deploying@0.72', phase: 'deploying', phaseProgress: 0.72 },
    { label: 'active', phase: 'active' },
    { label: 'shattering@0.22', phase: 'shattering', phaseProgress: 0.22 },
    { label: 'shattering@0.34', phase: 'shattering', phaseProgress: 0.34 },
    { label: 'shattering@0.55', phase: 'shattering', phaseProgress: 0.55 },
    { label: 'shattering@0.88', phase: 'shattering', phaseProgress: 0.88 },
  ];

  for (const kind of GUARDIAN_SHIELD_KINDS) {
    const spec = getSpec(kind);
    const radius = spec.defaultRadius;
    const height = spec.defaultHeight;
    const hScale = height / 2.0;

    // 4B. Full-lifecycle grounding: minY >= 0.005 across every deploy, active, and shatter sample
    for (const sample of lifecycleSamples) {
      view.clear();
      view.setShield(`reg-${kind}`, kind, 0, 0, 0, {
        radius,
        height,
        yaw: 0.22,
        phase: sample.phase,
        phaseProgress: sample.phaseProgress,
      });
      const slotRoot = findSingleActiveSlot(view, kind);
      const box = computeVisibleWorldBox3(slotRoot);
      assert.equal(box.isEmpty(), false, `${kind} (${sample.label}): must have visible geometry`);
      assert.ok(
        box.min.y >= 0.005,
        `${kind} (${sample.label}): ground penetration detected — minY=${box.min.y.toFixed(5)} must be >= 0.005`,
      );

      // Storm plasma rings must stay strictly elevated (>= 0.05m) throughout shatter
      if (kind === 'storm_deflect_lattice' && sample.phase === 'shattering') {
        for (const ringIdx of [0, 1] as const) {
          const ringObj = slotRoot.getObjectByName(`sn_storm_plasma_ring_${ringIdx}`);
          assert.ok(ringObj, `missing sn_storm_plasma_ring_${ringIdx}`);
          const ringBox = computeVisibleWorldBox3(ringObj);
          assert.ok(
            ringBox.min.y >= 0.05,
            `storm_deflect_lattice (${sample.label}): sn_storm_plasma_ring_${ringIdx} minY=${ringBox.min.y.toFixed(4)} must stay >= 0.05`,
          );
        }
      }
    }

    // 4C. Grounded membrane skirt (minY <= 0.06) & strict normalized concentric radial air-gaps
    //     across full mid-body band localY in [0.25, 1.65] (worldY in [0.25*hScale, 1.65*hScale])
    view.clear();
    view.setShield(`conc-${kind}`, kind, 0, 0, 0, {
      radius,
      height,
      yaw: 0.15,
      phase: 'active',
    });
    const slotRoot = findSingleActiveSlot(view, kind);
    const membraneLayer = getNamedLayer(slotRoot, `${kind}_membrane_layer`);
    const cageLayer = getNamedLayer(slotRoot, `${kind}_cage_layer`);
    const orbitLayer = getNamedLayer(slotRoot, `${kind}_orbit_layer`);

    const memBox = computeVisibleWorldBox3(membraneLayer);
    assert.ok(
      memBox.min.y >= 0.005 && memBox.min.y <= 0.06,
      `${kind}: membrane_layer skirt must be grounded near emitter ring in [0.005, 0.06] (got minY=${memBox.min.y.toFixed(5)})`,
    );

    const midMinY = 0.25 * hScale;
    const midMaxY = 1.65 * hScale;
    const memBand = measureHorizontalRadialBand(membraneLayer, 0, 0, midMinY, midMaxY);
    const cageBand = measureHorizontalRadialBand(cageLayer, 0, 0, midMinY, midMaxY);
    const orbitBand = measureHorizontalRadialBand(orbitLayer, 0, 0, midMinY, midMaxY);

    assert.ok(memBand.sampleCount > 0, `${kind}: membraneLayer needs samples in mid-body band`);
    assert.ok(cageBand.sampleCount > 0, `${kind}: cageLayer needs samples in mid-body band`);
    assert.ok(orbitBand.sampleCount > 0, `${kind}: orbitLayer needs samples in mid-body band`);

    const memMaxRNorm = memBand.maxR / radius;
    const cageMinRNorm = cageBand.minR / radius;
    const cageMaxRNorm = cageBand.maxR / radius;
    const orbitMinRNorm = orbitBand.minR / radius;

    assert.ok(
      cageMinRNorm > memMaxRNorm + 0.08,
      `${kind}: cage_layer midMinRNorm (${cageMinRNorm.toFixed(4)}) must exceed membrane_layer midMaxRNorm (${memMaxRNorm.toFixed(4)}) + 0.08 `
      + `(gap=${(cageMinRNorm - memMaxRNorm).toFixed(4)})`,
    );
    assert.ok(
      orbitMinRNorm > cageMaxRNorm + 0.06,
      `${kind}: orbit_layer midMinRNorm (${orbitMinRNorm.toFixed(4)}) must exceed cage_layer midMaxRNorm (${cageMaxRNorm.toFixed(4)}) + 0.06 `
      + `(gap=${(orbitMinRNorm - cageMaxRNorm).toFixed(4)})`,
    );
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});
