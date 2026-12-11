// Milestone B28: Unit tests for Pooled, Zero-Allocation Sculpted 3D Elemental Domain-Expansion
// Sky-Halos, Boss Phase-Nova Rings & Ultimate Resonance Bursts (`src/render/domainNovaVfx.ts`).
// 1. Static & Runtime AAA Craft Audit (zero BoxGeometry/BoxBufferGeometry, zero AdditiveBlending,
//    explicit NormalBlending, Math.pow(..., 2.2) sRGB-to-linear decoding, upward rim attenuation
//    `1 - ny * ny * 0.85`, DOMAIN_NOVA_MAX_HDR === 1.8, all 4 specs channels <= 1.78 and exact
//    halo altitudes [4.2, 4.4, 4.8, 4.8], MeshBasicMaterial & ShaderMaterial HDR <= 1.801,
//    ShaderMaterial transparent/depthWrite/NormalBlending, 0 unnamed meshes across all 8 slots,
//    vertex color channels <= 0.90, world-space top-cap luminance <= 0.651 even on tilted halos &
//    curved petals, and >= 24 sculpted meshes & >= 1,200 triangles per slot)
// 2. Strict Grounding (overall minY >= 0.012 & groundLayer minY >= 0.014 across ENTIRE 0..1 sweep),
//    Overhead Sky-Halo Altitudes (maxY >= 4.2m at hold 0.56), & 4-Stage Cinematic Choreography
//    (Implosion Charge -> Cataclysmic Detonation 1.16x Overshoot -> Domain Resonance Hold -> Dissolve)
// 3. Zero-Allocation 8-Slot Pooling (`2 x 4`), `spawnNova()` + `spawnAt()` + `syncNovas()`,
//    Oldest-Slot Recycling, `NaN` Guards, `clear()`, & Idempotent `dispose()`
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  DOMAIN_NOVA_KINDS,
  DOMAIN_NOVA_MAX_HDR,
  DOMAIN_NOVA_SPECS,
  DomainNovaVfxView,
  srgbHexToLinear,
  type DomainNovaEntry,
  type DomainNovaKind,
  type DomainNovaSpec,
} from '../../src/render/domainNovaVfx';

const EXPECTED_KINDS: readonly DomainNovaKind[] = [
  'solar_corona_nova',
  'glacial_absolute_zero',
  'tempest_maelstrom_surge',
  'nightlord_eclipse_domain',
];

const EXPECTED_HALO_ALTITUDES: readonly number[] = [4.2, 4.4, 4.8, 4.8];

const POOL_PER_KIND = 2;
const TOTAL_POOL_SLOTS = EXPECTED_KINDS.length * POOL_PER_KIND;
const SPEC_HDR_LIMIT = 1.78 + 1e-6;
const RUNTIME_HDR_LIMIT = 1.801;
const VERTEX_COLOR_LIMIT = 0.9001;
const TOP_CAP_LUM_LIMIT = 0.651;
const MIN_WORLD_Y = 0.012;
const MIN_GROUND_LAYER_Y = 0.014;
const MIN_HALO_ALTITUDE_Y = 4.2;
const MIN_MESHES_PER_SLOT = 24;
const MIN_TRIANGLES_PER_SLOT = 1200;

const GROUNDING_SWEEP_US: readonly number[] = [
  0.04, 0.16, 0.28, 0.34, 0.44, 0.58, 0.78, 0.92, 0.98,
];

const SPEC_BY_KIND = new Map<DomainNovaKind, DomainNovaSpec>(
  DOMAIN_NOVA_SPECS.map((s) => [s.key, s]),
);

function getSpec(kind: DomainNovaKind): DomainNovaSpec {
  const spec = SPEC_BY_KIND.get(kind);
  assert.ok(spec, `DOMAIN_NOVA_SPECS missing spec for "${kind}"`);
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

function getSlotRoot(view: DomainNovaVfxView, kind: DomainNovaKind, slotIndex = 0): THREE.Group {
  const root = view.group.getObjectByName(`domain_nova_${kind}_${slotIndex}`);
  assert.ok(root instanceof THREE.Group, `missing pooled slot root "domain_nova_${kind}_${slotIndex}"`);
  return root;
}

function findSingleActiveSlot(view: DomainNovaVfxView, kind: DomainNovaKind): { root: THREE.Group; slotIndex: number } {
  const prefix = `domain_nova_${kind}_`;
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

function getSlotLayers(slotRoot: THREE.Group, kind: DomainNovaKind, slotIndex: number): {
  groundLayer: THREE.Group;
  domeLayer: THREE.Group;
  crownLayer: THREE.Group;
  haloLayer: THREE.Group;
} {
  const groundLayer = slotRoot.getObjectByName(`${kind}_ground_layer_${slotIndex}`);
  const domeLayer = slotRoot.getObjectByName(`${kind}_dome_layer_${slotIndex}`);
  const crownLayer = slotRoot.getObjectByName(`${kind}_crown_layer_${slotIndex}`);
  const haloLayer = slotRoot.getObjectByName(`${kind}_halo_layer_${slotIndex}`);
  assert.ok(groundLayer instanceof THREE.Group, `missing groundLayer for ${slotRoot.name}`);
  assert.ok(domeLayer instanceof THREE.Group, `missing domeLayer for ${slotRoot.name}`);
  assert.ok(crownLayer instanceof THREE.Group, `missing crownLayer for ${slotRoot.name}`);
  assert.ok(haloLayer instanceof THREE.Group, `missing haloLayer for ${slotRoot.name}`);
  return { groundLayer, domeLayer, crownLayer, haloLayer };
}

function getDomeShaderMaterial(slotRoot: THREE.Group, kind: DomainNovaKind): THREE.ShaderMaterial {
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
  assert.ok(found, `${kind}: missing Fresnel wave dome ShaderMaterial on slot "${slotRoot.name}"`);
  return found;
}

function advanceTime(view: DomainNovaVfxView, totalDt: number, stepDt = 0.05): void {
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
        // Local top-cap linear luminance check
        const localNy = nrmAttr.getY(i);
        if (Number.isFinite(localNy) && localNy > 0.60) {
          assert.ok(
            lum <= TOP_CAP_LUM_LIMIT,
            `${context}: "${mesh.name}"${instanceLabel} local top-cap vertex[${i}] (ny=${localNy.toFixed(3)}) `
            + `linear luminance ${lum.toFixed(4)} exceeds <= ${TOP_CAP_LUM_LIMIT}`,
          );
        }
        // World-space transformed top-cap check (critical for tilted sky-halos & curved monolith petals!)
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

function computeVisibleMaxRadiusXZ(root: THREE.Object3D, originX = 0, originZ = 0): number {
  root.updateMatrixWorld(true);
  let maxR = 0;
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
                const r = Math.hypot(_tmpVec.x - originX, _tmpVec.z - originZ);
                if (r > maxR) maxR = r;
              }
            }
          } else {
            for (let i = 0; i < posAttr.count; i++) {
              _tmpVec.fromBufferAttribute(posAttr, i).applyMatrix4(obj.matrixWorld);
              const r = Math.hypot(_tmpVec.x - originX, _tmpVec.z - originZ);
              if (r > maxR) maxR = r;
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
  return maxR;
}

function recordLayerTransforms(root: THREE.Object3D): number[] {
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

test('DomainNovaVfxView: Static & Runtime AAA Craft Audit (Zero BoxGeometry/AdditiveBlending, HDR <= 1.80, 0 Unnamed Meshes across 8 Slots, World-Space Top-Cap Lum <= 0.65, Rich Sculpted Geometry)', () => {
  // 1A. Comment-stripped static source audit on src/render/domainNovaVfx.ts
  const srcPath = path.resolve(process.cwd(), 'src/render/domainNovaVfx.ts');
  const srcText = fs.readFileSync(srcPath, 'utf8');
  const codeOnly = srcText
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

  assert.equal(/\bBoxGeometry\b/.test(codeOnly), false, 'domainNovaVfx.ts must contain ZERO BoxGeometry occurrences');
  assert.equal(/\bBoxBufferGeometry\b/.test(codeOnly), false, 'domainNovaVfx.ts must contain ZERO BoxBufferGeometry occurrences');
  assert.equal(/\bAdditiveBlending\b/.test(codeOnly), false, 'domainNovaVfx.ts must contain ZERO AdditiveBlending occurrences');
  assert.match(
    codeOnly,
    /\bNormalBlending\b/,
    'domainNovaVfx.ts must explicitly enforce THREE.NormalBlending',
  );
  assert.match(
    codeOnly,
    /Math\.pow\(.+?,\s*2\.2\)/,
    'domainNovaVfx.ts must perform Math.pow(..., 2.2) sRGB-to-linear decoding',
  );
  assert.match(
    codeOnly,
    /1\s*-\s*ny\s*\*\s*ny\s*\*\s*0\.85/,
    'domainNovaVfx.ts must include explicit upward rim attenuation `1 - ny * ny * 0.85`',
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

  // 1C. Verify DOMAIN_NOVA_MAX_HDR === 1.8, all 4 kinds & specs channels <= 1.78, and exact halo altitudes [4.2, 4.4, 4.8, 4.8]
  assert.equal(DOMAIN_NOVA_MAX_HDR, 1.8, 'DOMAIN_NOVA_MAX_HDR must equal 1.8');
  assert.deepEqual(
    [...DOMAIN_NOVA_KINDS],
    [...EXPECTED_KINDS],
    'DOMAIN_NOVA_KINDS must contain the exact 4 elemental domain nova archetypes',
  );
  assert.equal(DOMAIN_NOVA_SPECS.length, 4, 'DOMAIN_NOVA_SPECS must contain all 4 specs');
  assert.deepEqual(
    DOMAIN_NOVA_SPECS.map((s) => s.key),
    [...EXPECTED_KINDS],
    'DOMAIN_NOVA_SPECS keys must match DOMAIN_NOVA_KINDS',
  );
  assert.deepEqual(
    DOMAIN_NOVA_SPECS.map((s) => s.haloAltitude),
    [...EXPECTED_HALO_ALTITUDES],
    'DOMAIN_NOVA_SPECS halo altitudes must strictly match [4.2, 4.4, 4.8, 4.8]',
  );

  for (const spec of DOMAIN_NOVA_SPECS) {
    assert.ok(spec.label.length > 0, `${spec.key}: spec.label must be non-empty`);
    assert.ok(spec.subtitle.length > 0, `${spec.key}: spec.subtitle must be non-empty`);
    assert.ok(spec.defaultRadius >= 2.5, `${spec.key}: defaultRadius must represent full-arena scale`);
    assert.ok(spec.defaultDuration >= 3.0, `${spec.key}: defaultDuration must be >= 3.0s`);
    for (const ch of [
      ...spec.primaryHdr,
      ...spec.secondaryHdr,
      ...spec.domeCoreRgb,
      ...spec.darkCoreRgb,
    ]) {
      assert.ok(
        Number.isFinite(ch) && ch >= 0 && ch <= SPEC_HDR_LIMIT,
        `${spec.key}: spec RGB/HDR channel ${ch} must stay strictly in [0..1.78]`,
      );
    }
  }

  // 1D. Runtime traversal across ALL 8 pre-allocated pooled slots
  const scene = new THREE.Scene();
  const view = new DomainNovaVfxView(scene);

  assert.equal(view.group.children.length, TOTAL_POOL_SLOTS, `expected ${TOTAL_POOL_SLOTS} pooled slot roots (2 x 4)`);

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
  assert.equal(unnamedCount, 0, `expected 0 unnamed meshes across all 8 slots (found ${unnamedCount})`);

  // Verify rich sculpted geometry (>= 24 meshes & >= 1,200 triangles) on EVERY slot of EVERY archetype
  for (const kind of DOMAIN_NOVA_KINDS) {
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
      assert.ok(getDomeShaderMaterial(slotRoot, kind) instanceof THREE.ShaderMaterial);
    }
  }

  // Exercise ALL 8 slots simultaneously across charge (0.14), detonation (0.34), hold (0.56),
  // dissolve (0.88), and 0xffffff tint override
  const auditConfigs: Array<{
    label: string;
    initialProgress: number;
    colorHex?: number;
    yaw?: number;
  }> = [
    { label: 'charge (0.14, default)', initialProgress: 0.14, yaw: 0.25 },
    { label: 'detonation (0.34, default)', initialProgress: 0.34, yaw: 0.65 },
    { label: 'hold (0.56, default)', initialProgress: 0.56, yaw: -0.45 },
    { label: 'dissolve (0.88, default)', initialProgress: 0.88, yaw: 1.15 },
    { label: 'detonation (0.34, 0xffffff override)', initialProgress: 0.34, colorHex: 0xffffff, yaw: 0.35 },
    { label: 'hold (0.56, 0xffffff override)', initialProgress: 0.56, colorHex: 0xffffff, yaw: -0.90 },
    { label: 'dissolve (0.88, 0xffffff override)', initialProgress: 0.88, colorHex: 0xffffff, yaw: 0.80 },
  ];

  for (const cfg of auditConfigs) {
    view.clear();
    for (let k = 0; k < DOMAIN_NOVA_KINDS.length; k++) {
      const kind = DOMAIN_NOVA_KINDS[k];
      for (let p = 0; p < POOL_PER_KIND; p++) {
        const handle = view.spawnAt(
          kind,
          k * 10.0,
          0,
          p * 10.0,
          {
            yaw: (cfg.yaw ?? 0) + p * 0.7,
            initialProgress: cfg.initialProgress,
            colorHex: cfg.colorHex,
          },
        );
        assert.ok(handle !== null && handle.active, `${cfg.label}: spawnAt(${kind}, slot ${p}) must activate`);
      }
    }
    assert.equal(view.activeCount(), TOTAL_POOL_SLOTS, `${cfg.label}: all 8 pooled slots must be active`);
    assertAllTransformsFinite(view.group, cfg.label);
    assertMaterialsAndHdrAudit(view.group, cfg.label);

    if (cfg.initialProgress === 0.56 && cfg.colorHex === undefined) {
      for (const kind of DOMAIN_NOVA_KINDS) {
        const slotRoot = getSlotRoot(view, kind, 0);
        const { groundLayer, domeLayer, crownLayer, haloLayer } = getSlotLayers(slotRoot, kind, 0);
        assert.ok(collectVisibleMeshes(groundLayer).length >= 1, `${kind}: groundLayer must render visible meshes at hold`);
        assert.ok(collectVisibleMeshes(domeLayer).length >= 1, `${kind}: domeLayer must render visible dome mesh at hold`);
        assert.ok(collectVisibleMeshes(crownLayer).length >= 1, `${kind}: crownLayer must render visible perimeter/vortex meshes at hold`);
        assert.ok(collectVisibleMeshes(haloLayer).length >= 1, `${kind}: haloLayer must render visible overhead sky-halo meshes at hold`);
      }
    }
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Suite 2 — Strict Grounding (minY >= 0.012 across ENTIRE 0..1 Sweep),
//           Overhead Sky-Halo Altitudes & 4-Stage Cinematic Choreography
// ============================================================================

test('DomainNovaVfxView: Strict Grounding (minY >= 0.012 across 0..1 Sweep), Overhead Sky-Halo Altitudes & 4-Stage Cinematic Choreography', () => {
  const scene = new THREE.Scene();
  const view = new DomainNovaVfxView(scene);

  // 2A. Sweep u across [0.04, 0.16, 0.28, 0.34, 0.44, 0.58, 0.78, 0.92, 0.98] for all 4 kinds:
  //     overall world minY >= 0.012 AND groundLayer minY >= 0.014 at EVERY sampled u!
  for (const kind of DOMAIN_NOVA_KINDS) {
    for (const u of GROUNDING_SWEEP_US) {
      view.clear();
      const handle = view.spawnAt(kind, 0, 0, 0, { yaw: 0, initialProgress: u });
      assert.ok(handle !== null && handle.active, `${kind} @ u=${u}: spawnAt must activate`);
      view.update(0, 1.2 + u * 2.5);

      const { root, slotIndex } = findSingleActiveSlot(view, kind);
      const { groundLayer } = getSlotLayers(root, kind, slotIndex);
      assertAllTransformsFinite(root, `${kind} @ u=${u}`);

      let overallBox = computeVisibleWorldBox3(root);
      if (overallBox.isEmpty()) {
        overallBox = computeVisibleWorldBox3(root, true);
      }
      assert.equal(overallBox.isEmpty(), false, `${kind} @ u=${u}: world bounding box must be non-empty`);
      assert.ok(
        overallBox.min.y >= MIN_WORLD_Y,
        `${kind} @ u=${u}: overall world grounding violation (minY=${overallBox.min.y.toFixed(4)}m < ${MIN_WORLD_Y}m)`,
      );

      let groundBox = computeVisibleWorldBox3(groundLayer);
      if (groundBox.isEmpty()) {
        groundBox = computeVisibleWorldBox3(groundLayer, true);
      }
      assert.equal(groundBox.isEmpty(), false, `${kind} @ u=${u}: groundLayer bounding box must be non-empty`);
      assert.ok(
        groundBox.min.y >= MIN_GROUND_LAYER_Y,
        `${kind} @ u=${u}: groundLayer grounding violation (minY=${groundBox.min.y.toFixed(4)}m < ${MIN_GROUND_LAYER_Y}m)`,
      );
    }
  }

  // 2B. Overhead Sky-Halo Altitudes & 4-Stage Cinematic Choreography for all 4 archetypes
  for (const kind of DOMAIN_NOVA_KINDS) {
    const spec = getSpec(kind);

    // --- Stage 1: Implosion Charge (u = 0.16) ---
    view.clear();
    const chargeHandle = view.spawnAt(kind, 0, 0, 0, { yaw: 0, initialProgress: 0.16 });
    assert.ok(chargeHandle !== null && chargeHandle.active);
    assert.equal(chargeHandle.stage, 'charge', `${kind} @ u=0.16: stage must be 'charge'`);
    view.update(0, 0.8);

    const chargeSlot = findSingleActiveSlot(view, kind);
    const chargeLayers = getSlotLayers(chargeSlot.root, kind, chargeSlot.slotIndex);
    const domeMat = getDomeShaderMaterial(chargeSlot.root, kind);

    const chargeDomeOpacity = domeMat.uniforms.uOpacity.value as number;
    const chargeGroundMaxR = computeVisibleMaxRadiusXZ(chargeLayers.groundLayer);
    const chargeDomeMaxR = computeVisibleMaxRadiusXZ(chargeLayers.domeLayer);
    const chargeOverallMaxR = computeVisibleMaxRadiusXZ(chargeSlot.root);

    assert.ok(
      chargeDomeOpacity > 0.05 && chargeDomeOpacity < 0.45,
      `${kind} @ charge (0.16): domeMat uOpacity must be low/condensed (got ${chargeDomeOpacity.toFixed(4)})`,
    );

    // --- Stage 2: Cataclysmic Detonation Snap + 1.16x Overshoot (u = 0.34) ---
    view.clear();
    const detHandle = view.spawnAt(kind, 0, 0, 0, { yaw: 0, initialProgress: 0.34 });
    assert.ok(detHandle !== null && detHandle.active);
    assert.equal(detHandle.stage, 'detonation', `${kind} @ u=0.34: stage must be 'detonation'`);
    view.update(0, 1.4);

    const detSlot = findSingleActiveSlot(view, kind);
    const detLayers = getSlotLayers(detSlot.root, kind, detSlot.slotIndex);
    const detDomeMat = getDomeShaderMaterial(detSlot.root, kind);

    const detSurge = detDomeMat.uniforms.uSurge.value as number;
    const detGroundMaxR = computeVisibleMaxRadiusXZ(detLayers.groundLayer);
    const detDomeMaxR = computeVisibleMaxRadiusXZ(detLayers.domeLayer);
    const detOverallMaxR = computeVisibleMaxRadiusXZ(detSlot.root);

    assert.ok(
      detSurge > 0.75,
      `${kind} @ detonation (0.34): uSurge must peak > 0.75 (got ${detSurge.toFixed(4)})`,
    );
    assert.ok(
      chargeGroundMaxR < detGroundMaxR && chargeDomeMaxR < detDomeMaxR && chargeOverallMaxR < detOverallMaxR,
      `${kind}: charge (0.16) must be condensed vs detonation (0.34) `
      + `(ground ${chargeGroundMaxR.toFixed(3)} vs ${detGroundMaxR.toFixed(3)}, `
      + `dome ${chargeDomeMaxR.toFixed(3)} vs ${detDomeMaxR.toFixed(3)}, `
      + `overall ${chargeOverallMaxR.toFixed(3)} vs ${detOverallMaxR.toFixed(3)})`,
    );

    // Check active shockwave presence at detonation (0.34)
    const detVisibleMeshes = collectVisibleMeshes(detSlot.root);
    const namedShockMeshes = detVisibleMeshes.filter((m) => /shock|wave|ripple|pulse|blast/i.test(m.name));
    if (namedShockMeshes.length > 0) {
      let activeShockCount = 0;
      for (const sm of namedShockMeshes) {
        sm.matrixWorld.decompose(_tmpPos, _tmpQuat, _tmpScale);
        if (Math.max(Math.abs(_tmpScale.x), Math.abs(_tmpScale.y), Math.abs(_tmpScale.z)) > 0.05) {
          activeShockCount++;
        }
      }
      assert.ok(
        activeShockCount >= 1,
        `${kind} @ detonation (0.34): shockwave mesh(es) must be actively scaled & visible`,
      );
    }

    // --- Stage 3: Domain Resonance Hold (u = 0.56) ---
    view.clear();
    const holdHandle = view.spawnAt(kind, 0, 0, 0, { yaw: 0, initialProgress: 0.56 });
    assert.ok(holdHandle !== null && holdHandle.active);
    assert.equal(holdHandle.stage, 'hold', `${kind} @ u=0.56: stage must be 'hold'`);
    view.update(0, 2.2);

    const holdSlot = findSingleActiveSlot(view, kind);
    const holdLayers = getSlotLayers(holdSlot.root, kind, holdSlot.slotIndex);
    const holdDomeMat = getDomeShaderMaterial(holdSlot.root, kind);

    const holdDomeOpacity = holdDomeMat.uniforms.uOpacity.value as number;
    const holdGroundMaxR = computeVisibleMaxRadiusXZ(holdLayers.groundLayer);
    const holdDomeMaxR = computeVisibleMaxRadiusXZ(holdLayers.domeLayer);
    const holdOverallMaxR = computeVisibleMaxRadiusXZ(holdSlot.root);

    assert.equal(
      holdDomeOpacity,
      1,
      `${kind} @ hold (0.56): domeMat.uniforms.uOpacity must be sustained at 1 (got ${holdDomeOpacity})`,
    );

    // Verify explosive 1.16x detonation overshoot relative to hold settle
    assert.ok(
      detOverallMaxR > holdOverallMaxR || detDomeMaxR > holdDomeMaxR || detGroundMaxR > holdGroundMaxR,
      `${kind}: detonation (0.34) must overshoot hold (0.56) `
      + `(overall ${detOverallMaxR.toFixed(3)} vs ${holdOverallMaxR.toFixed(3)}, `
      + `dome ${detDomeMaxR.toFixed(3)} vs ${holdDomeMaxR.toFixed(3)}, `
      + `ground ${detGroundMaxR.toFixed(3)} vs ${holdGroundMaxR.toFixed(3)})`,
    );
    assert.ok(
      detDomeMaxR > holdDomeMaxR * 1.04 || detGroundMaxR > holdGroundMaxR * 1.04,
      `${kind}: detonation (0.34) radial dome/ground overshoot must exceed hold (0.56) by > 4% `
      + `(dome ${detDomeMaxR.toFixed(3)} vs ${holdDomeMaxR.toFixed(3)}, `
      + `ground ${detGroundMaxR.toFixed(3)} vs ${holdGroundMaxR.toFixed(3)})`,
    );

    // Verify overhead sky-halo achieves high altitude (maxY >= 4.2m at hold 0.56)
    const holdHaloBox = computeVisibleWorldBox3(holdLayers.haloLayer);
    assert.equal(holdHaloBox.isEmpty(), false, `${kind} @ hold (0.56): haloLayer must be visible`);
    assert.ok(
      holdHaloBox.max.y >= MIN_HALO_ALTITUDE_Y,
      `${kind} @ hold (0.56): overhead haloLayer maxY (${holdHaloBox.max.y.toFixed(3)}m) must reach >= ${MIN_HALO_ALTITUDE_Y}m `
      + `(spec haloAltitude=${spec.haloAltitude}m)`,
    );

    // Verify rotating overhead halo & swirling vortex/motes animate cleanly across update(0.14)
    const beforeHalo = recordLayerTransforms(holdLayers.haloLayer);
    const beforeCrown = recordLayerTransforms(holdLayers.crownLayer);
    const beforeRoot = recordLayerTransforms(holdSlot.root);
    const beforeTime = holdDomeMat.uniforms.uTime.value as number;

    view.update(0.14);
    assertAllTransformsFinite(holdSlot.root, `${kind} @ hold + 0.14s`);

    const afterHalo = recordLayerTransforms(holdLayers.haloLayer);
    const afterCrown = recordLayerTransforms(holdLayers.crownLayer);
    const afterRoot = recordLayerTransforms(holdSlot.root);
    const afterTime = holdDomeMat.uniforms.uTime.value as number;

    assert.ok(
      afterTime > beforeTime + 0.10,
      `${kind} @ hold + 0.14s: dome shader uTime must advance cleanly`,
    );
    assert.ok(
      arrayL1Delta(beforeHalo, afterHalo) > 0.005,
      `${kind} @ hold + 0.14s: overhead haloLayer must rotate/animate cleanly`,
    );
    assert.ok(
      arrayL1Delta(beforeCrown, afterCrown) > 0.005 || arrayL1Delta(beforeRoot, afterRoot) > 0.02,
      `${kind} @ hold + 0.14s: swirling vortex/petals/motes must animate cleanly`,
    );

    // --- Stage 4: Tapered Dissolve (u = 0.90) & Auto-Release ---
    view.clear();
    const dissolveDuration = 2.0;
    const dissolveHandle = view.spawnAt(kind, 0, 0, 0, {
      yaw: 0,
      duration: dissolveDuration,
      initialProgress: 0.90,
    });
    assert.ok(dissolveHandle !== null && dissolveHandle.active);
    assert.equal(dissolveHandle.stage, 'dissolve', `${kind} @ u=0.90: stage must be 'dissolve'`);

    const dissolveSlot = findSingleActiveSlot(view, kind);
    const dissolveLayers = getSlotLayers(dissolveSlot.root, kind, dissolveSlot.slotIndex);
    const dissolveDomeMat = getDomeShaderMaterial(dissolveSlot.root, kind);

    const dissolveDomeOpacity = dissolveDomeMat.uniforms.uOpacity.value as number;
    const dissolveDomeMaxR = computeVisibleMaxRadiusXZ(dissolveLayers.domeLayer);
    const dissolveGroundMaxR = computeVisibleMaxRadiusXZ(dissolveLayers.groundLayer);

    assert.ok(
      dissolveDomeOpacity < 0.5,
      `${kind} @ dissolve (0.90): domeMat.uniforms.uOpacity must collapse < 0.5 (got ${dissolveDomeOpacity.toFixed(4)})`,
    );
    assert.ok(
      dissolveDomeMaxR < holdDomeMaxR * 0.85 && dissolveGroundMaxR < holdGroundMaxR * 0.95,
      `${kind} @ dissolve (0.90): tapered radial collapse expected vs hold (0.56) `
      + `(dome ${dissolveDomeMaxR.toFixed(3)} vs ${holdDomeMaxR.toFixed(3)}, `
      + `ground ${dissolveGroundMaxR.toFixed(3)} vs ${holdGroundMaxR.toFixed(3)})`,
    );

    // Advance past remaining 10% of duration (0.20s + buffer) -> auto-releases cleanly
    advanceTime(view, dissolveDuration * 0.12 + 0.08, 0.05);
    assert.equal(view.activeCount(), 0, `${kind}: stepping past duration must auto-release slot (activeCount === 0)`);
    assert.equal(dissolveHandle.active, false, `${kind}: handle.active must become false after auto-release`);
    assert.equal(dissolveSlot.root.visible, false, `${kind}: slot root must hide cleanly after auto-release`);
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Suite 3 — Zero-Allocation 8-Slot Pooling (`2 x 4`), `spawnNova()` +
//           `spawnAt()` + `syncNovas()`, Oldest-Slot Recycling, `clear()`,
//           & Idempotent `dispose()`
// ============================================================================

test('DomainNovaVfxView: Zero-Allocation 8-Slot Pooling (2 x 4), spawnNova() + spawnAt() + syncNovas(), Oldest-Slot Recycling, clear(), & Idempotent dispose()', () => {
  const scene = new THREE.Scene();
  const view = new DomainNovaVfxView(scene);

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
    `expected ${TOTAL_POOL_SLOTS} pre-allocated pooled domain nova roots (4 kinds × ${POOL_PER_KIND} slots)`,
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

  // 3A. Saturate all 8 slots (2 per kind) exercising Vector3, [x,y,z], {x,y,z}, and spawnAt()
  const slotIdsByKind: Record<DomainNovaKind, number[]> = {
    solar_corona_nova: [],
    glacial_absolute_zero: [],
    tempest_maelstrom_surge: [],
    nightlord_eclipse_domain: [],
  };

  const hSolar0 = view.spawnNova('solar_corona_nova', new THREE.Vector3(-12, 0, -6), { yaw: 0.1, initialProgress: 0.34 });
  const hSolar1 = view.spawnNova('solar_corona_nova', [-12, 0, 6] as const, { yaw: 0.4, initialProgress: 0.56 });

  const hGlacial0 = view.spawnNova('glacial_absolute_zero', { x: -4, y: 0, z: -6 }, { yaw: -0.2, initialProgress: 0.34 });
  const hGlacial1 = view.spawnAt('glacial_absolute_zero', -4, 0, 6, { yaw: 0.5, initialProgress: 0.56 });

  const hTempest0 = view.spawnNova('tempest_maelstrom_surge', new THREE.Vector3(4, 0, -6), { yaw: 0.3, initialProgress: 0.34 });
  const hTempest1 = view.spawnNova('tempest_maelstrom_surge', [4, 0, 6] as const, { yaw: -0.6, initialProgress: 0.56 });

  const hNight0 = view.spawnNova('nightlord_eclipse_domain', { x: 12, y: 0, z: -6 }, { yaw: 0.7, initialProgress: 0.34 });
  const hNight1 = view.spawnAt('nightlord_eclipse_domain', 12, 0, 6, { yaw: -0.8, initialProgress: 0.56 });

  const allHandles = [
    hSolar0, hSolar1,
    hGlacial0, hGlacial1,
    hTempest0, hTempest1,
    hNight0, hNight1,
  ];
  for (const h of allHandles) {
    assert.ok(h !== null && h.active, '8-slot saturation spawn must succeed');
    slotIdsByKind[h.kind].push(h.id);
  }
  assert.equal(view.activeCount(), TOTAL_POOL_SLOTS, `8-slot saturation must hit activeCount() === ${TOTAL_POOL_SLOTS}`);

  // Verify position bindings for Vector3, [x,y,z], {x,y,z}, and spawnAt()
  assert.ok(getSlotRoot(view, 'solar_corona_nova', 0).position.distanceTo(new THREE.Vector3(-12, 0, -6)) < 1e-4);
  assert.ok(getSlotRoot(view, 'solar_corona_nova', 1).position.distanceTo(new THREE.Vector3(-12, 0, 6)) < 1e-4);
  assert.ok(getSlotRoot(view, 'glacial_absolute_zero', 0).position.distanceTo(new THREE.Vector3(-4, 0, -6)) < 1e-4);
  assert.ok(getSlotRoot(view, 'glacial_absolute_zero', 1).position.distanceTo(new THREE.Vector3(-4, 0, 6)) < 1e-4);

  // 3rd spawn of solar_corona_nova recycles oldest slot cleanly without exceeding 8 or allocating
  const recycledSolar = view.spawnNova(
    'solar_corona_nova',
    new THREE.Vector3(24, 0, 18),
    { yaw: 1.25, radius: 4.0, initialProgress: 0.34, colorHex: 0xffffff },
  );
  assert.ok(recycledSolar !== null, '3rd solar_corona_nova must succeed by recycling oldest slot');
  assert.equal(
    recycledSolar.id,
    slotIdsByKind.solar_corona_nova[0],
    '3rd solar_corona_nova must recycle oldest slot (slot 0)',
  );
  assert.equal(view.activeCount(), TOTAL_POOL_SLOTS, 'activeCount() must remain strictly capped at 8');

  const recycledSolarRoot = getSlotRoot(view, 'solar_corona_nova', 0);
  assert.ok(
    recycledSolarRoot.position.distanceTo(new THREE.Vector3(24, 0, 18)) < 1e-4,
    'recycled slot root must move to new position (24, 0, 18)',
  );
  assert.ok(
    Math.abs(recycledSolarRoot.rotation.y - 1.25) < 1e-4,
    'recycled slot root must rotate to new yaw (1.25)',
  );

  // 3rd spawn of nightlord_eclipse_domain recycles oldest slot cleanly
  const recycledNight = view.spawnAt(
    'nightlord_eclipse_domain',
    30,
    0,
    22,
    { yaw: -0.95, initialProgress: 0.56, colorHex: 0xffffff },
  );
  assert.ok(recycledNight !== null, '3rd nightlord_eclipse_domain must succeed by recycling oldest slot');
  assert.equal(
    recycledNight.id,
    slotIdsByKind.nightlord_eclipse_domain[0],
    '3rd nightlord_eclipse_domain must recycle oldest slot (slot 0)',
  );
  assert.equal(view.activeCount(), TOTAL_POOL_SLOTS, 'activeCount() must remain strictly 8');

  for (let step = 0; step < 5; step++) {
    view.update(0.05);
    assertAllTransformsFinite(view.group, `8-slot saturated update ${step}`);
    assertMaterialsAndHdrAudit(view.group, `8-slot saturated update ${step}`);
  }
  assertZeroAllocations('after 8-slot saturation + oldest-slot recycling + updates');

  // 3B. NaN / Infinity coordinate & yaw guards across spawnNova (Vector3, tuple, object) and spawnAt
  view.clear();
  assert.doesNotThrow(() => {
    const a = view.spawnNova('solar_corona_nova', new THREE.Vector3(Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY), {
      yaw: Number.NaN,
      initialProgress: 0.34,
    });
    const b = view.spawnNova('glacial_absolute_zero', [Number.NaN, Number.NEGATIVE_INFINITY, Number.NaN] as const, {
      yaw: Number.POSITIVE_INFINITY,
      initialProgress: 0.56,
    });
    const c = view.spawnNova('tempest_maelstrom_surge', { x: Number.POSITIVE_INFINITY, y: Number.NaN, z: Number.NEGATIVE_INFINITY }, {
      yaw: Number.NEGATIVE_INFINITY,
      initialProgress: 0.34,
    });
    const d = view.spawnAt('nightlord_eclipse_domain', Number.NaN, Number.NaN, Number.NaN, {
      yaw: Number.NaN,
      initialProgress: 0.56,
    });
    for (const h of [a, b, c, d]) {
      assert.ok(h !== null && h.active, 'NaN-guarded spawn must still activate safely at finite fallback');
    }
  }, 'NaN/Infinity inputs must never throw');

  assertAllTransformsFinite(view.group, 'NaN/Infinity guarded slots');
  for (const kind of DOMAIN_NOVA_KINDS) {
    const slot = findSingleActiveSlot(view, kind);
    assert.ok(
      slot.root.position.distanceTo(new THREE.Vector3(0, 0, 0)) < 1e-6,
      `${kind}: NaN coordinates must fall back safely to (0, 0, 0)`,
    );
    const box = computeVisibleWorldBox3(slot.root);
    assert.equal(box.isEmpty(), false, `${kind} NaN guard: must render finite visible geometry`);
    assert.ok(box.min.y >= MIN_WORLD_Y, `${kind} NaN guard: minY must stay >= ${MIN_WORLD_Y}`);
  }
  assertZeroAllocations('after NaN/Infinity guard checks');

  // 3C. clear() hides all slots & resets activeCount() to 0
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `clear() must hide pooled slot "${child.name}"`);
  }
  assertZeroAllocations('after clear()');

  // 3D. syncNovas() adds, updates in-place, and hides omitted entries cleanly
  let simTime = 1.5;
  const makeEntries = (dx: number, yawDelta: number, progress: number): DomainNovaEntry[] => [
    {
      id: 'sync-solar',
      kind: 'solar_corona_nova',
      x: -10 + dx,
      y: 0,
      z: -4,
      radius: 3.4,
      yaw: 0.2 + yawDelta,
      progress,
    },
    {
      id: 'sync-glacial',
      kind: 'glacial_absolute_zero',
      x: -3 + dx,
      y: 0,
      z: -4,
      radius: 3.1,
      yaw: -0.1 + yawDelta,
      progress,
    },
    {
      id: 'sync-tempest',
      kind: 'tempest_maelstrom_surge',
      x: 4 + dx,
      y: 0,
      z: -4,
      radius: 3.3,
      yaw: 0.3 + yawDelta,
      progress,
    },
    {
      id: 'sync-nightlord',
      kind: 'nightlord_eclipse_domain',
      x: 11 + dx,
      y: 0,
      z: -4,
      radius: 3.5,
      yaw: -0.4 + yawDelta,
      colorHex: 0xffffff,
      progress,
    },
  ];

  view.syncNovas(makeEntries(0, 0, 0.34), 0, simTime);
  assert.equal(view.activeCount(), 4, 'syncNovas with 4 entries must activate 4 slots');
  assertMaterialsAndHdrAudit(view.group, 'syncNovas initial audit');

  // Update position, yaw, & progress in-place across multiple frames
  for (let step = 1; step <= 5; step++) {
    simTime += 0.05;
    view.syncNovas(makeEntries(step * 0.5, step * 0.15, 0.44 + step * 0.03), 0.05, simTime);
    assert.equal(view.activeCount(), 4, `syncNovas in-place update step ${step} must retain 4 slots`);
  }

  const shiftedSolar = findSingleActiveSlot(view, 'solar_corona_nova');
  assert.ok(
    shiftedSolar.root.position.distanceTo(new THREE.Vector3(-10 + 2.5, 0, -4)) < 1e-4,
    'syncNovas must update position in-place',
  );
  assert.ok(
    Math.abs(shiftedSolar.root.rotation.y - (0.2 + 0.75)) < 1e-4,
    'syncNovas must update yaw in-place',
  );
  assertZeroAllocations('after syncNovas add + in-place position/yaw updates');

  // Omit 2 entries (glacial & nightlord) -> cleanly deactivated & hidden immediately
  const retainedEntries: DomainNovaEntry[] = [
    {
      id: 'sync-solar',
      kind: 'solar_corona_nova',
      x: -7.5,
      y: 0,
      z: -4,
      yaw: 0.95,
      progress: 0.56,
    },
    {
      id: 'sync-tempest',
      kind: 'tempest_maelstrom_surge',
      x: 6.5,
      y: 0,
      z: -4,
      yaw: 1.05,
      progress: 0.56,
    },
  ];

  simTime += 0.05;
  view.syncNovas(retainedEntries, 0.05, simTime);
  assert.equal(view.activeCount(), 2, 'omitted entries must be released cleanly (activeCount === 2)');
  assert.equal(getSlotRoot(view, 'solar_corona_nova', 0).visible, true, 'retained solar_corona_nova must stay visible');
  assert.equal(getSlotRoot(view, 'tempest_maelstrom_surge', 0).visible, true, 'retained tempest_maelstrom_surge must stay visible');
  assert.equal(getSlotRoot(view, 'glacial_absolute_zero', 0).visible, false, 'omitted glacial_absolute_zero must hide cleanly');
  assert.equal(getSlotRoot(view, 'nightlord_eclipse_domain', 0).visible, false, 'omitted nightlord_eclipse_domain must hide cleanly');
  assertZeroAllocations('after syncNovas omit + hide');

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

  // Post-dispose API calls must be safe no-ops and spawnNova()/spawnAt() must return null
  assert.equal(
    view.spawnNova('solar_corona_nova', new THREE.Vector3(0, 0, 0)),
    null,
    'spawnNova() after dispose() must return null',
  );
  assert.equal(
    view.spawnNova('nightlord_eclipse_domain', [2, 0, -1], { colorHex: 0xffffff, initialProgress: 0.56 }),
    null,
    'spawnNova() with tuple + opts after dispose() must return null',
  );
  assert.equal(
    view.spawnAt('glacial_absolute_zero', 0, 0, 0, { initialProgress: 0.34 }),
    null,
    'spawnAt() after dispose() must return null',
  );
  assert.doesNotThrow(() => view.syncNovas(retainedEntries, 0.05, simTime + 0.05), 'syncNovas() after dispose() must not throw');
  assert.doesNotThrow(() => view.update(0.05), 'update() after dispose() must not throw');
  assert.doesNotThrow(() => view.clear(), 'clear() after dispose() must not throw');
  assert.equal(view.activeCount(), 0, 'activeCount() remains 0 after post-dispose calls');
  assert.equal(scene.children.length, 0, 'scene.children remains empty after post-dispose calls');
});
