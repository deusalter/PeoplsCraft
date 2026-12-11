// Milestone B19: Unit tests for Pooled, Zero-Allocation Sculpted 3D Arena War-Standards &
// Realm Ritual Banners (`src/render/ritualBannersView.ts`).
// 1. Static & Runtime AAA Craft Audit (zero BoxGeometry/BoxBufferGeometry, zero AdditiveBlending,
//    NormalBlending + Math.pow(..., 2.2) sRGB-to-linear decoding, srgbHexToLinear accuracy,
//    >= 12 visible meshes, >= 400 tris & ShaderMaterial cloth per kind, strict NormalBlending &
//    HDR <= 1.8001 across every material, vertex color, and cloth ShaderMaterial uniform including
//    bright custom colorHex: 0xffffff)
// 2. Flush Grounded Plinths (|minY| <= 0.005), Ceremonial Scale (3.20m-3.85m), & Live Cloth +
//    Secondary Wind Animation (uTime, uWindStrength, measurable secondary transform motion while
//    plinth minY stays strictly locked at y = 0)
// 3. Zero-Allocation 24-Slot Pooling, setBanner() + syncBanners(), Kind Switching, Oldest-Slot
//    Recycling, clear(), & Idempotent dispose()
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  RITUAL_BANNER_KINDS,
  RITUAL_BANNER_MAX_HDR,
  RITUAL_BANNER_SPECS,
  RitualBannersView,
  srgbHexToLinear,
  type RitualBannerEntry,
  type RitualBannerKind,
  type RitualBannerSpec,
} from '../../src/render/ritualBannersView';

const EXPECTED_KINDS: readonly RitualBannerKind[] = [
  'sovereign_war_standard',
  'tempest_gale_pennant',
  'glacies_frost_banner',
  'nightlord_eclipse_banner',
];

const POOL_PER_KIND = 6;
const TOTAL_POOL_SLOTS = EXPECTED_KINDS.length * POOL_PER_KIND;
const HDR_LIMIT = RITUAL_BANNER_MAX_HDR + 1e-4;
const PLINTH_Y_EPS = 0.005;
const MIN_STATURE_Y = 3.20;
const MAX_STATURE_Y = 3.85;

const SPEC_BY_KIND = new Map<RitualBannerKind, RitualBannerSpec>(
  RITUAL_BANNER_SPECS.map((s) => [s.key, s]),
);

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

function getSlotRoot(view: RitualBannersView, kind: RitualBannerKind, slotIndex = 0): THREE.Group {
  const root = view.group.getObjectByName(`ritual_banner_${kind}_${slotIndex}`);
  assert.ok(root instanceof THREE.Group, `missing pooled slot root "ritual_banner_${kind}_${slotIndex}"`);
  return root;
}

function findSingleActiveSlot(view: RitualBannersView, kind: RitualBannerKind): THREE.Group {
  const prefix = `ritual_banner_${kind}_`;
  const active: THREE.Group[] = [];
  for (const child of view.group.children) {
    if (child instanceof THREE.Group && child.name.startsWith(prefix) && child.visible) {
      active.push(child);
    }
  }
  assert.equal(active.length, 1, `expected exactly 1 active slot for "${kind}" (found ${active.length})`);
  return active[0];
}

function findClothShaderMaterials(root: THREE.Object3D): THREE.ShaderMaterial[] {
  const out: THREE.ShaderMaterial[] = [];
  const seen = new Set<THREE.ShaderMaterial>();
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (mat instanceof THREE.ShaderMaterial && !seen.has(mat)) {
        seen.add(mat);
        out.push(mat);
      }
    }
  });
  return out;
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
        for (let i = 0; i < col.count; i++) {
          const r = col.getX(i);
          const g = col.getY(i);
          const b = col.getZ(i);
          assert.ok(
            Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)
            && r >= -1e-4 && g >= -1e-4 && b >= -1e-4,
            `${context}: "${obj.name || obj.type}" vertex color[${i}] must be finite >= 0`,
          );
          assert.ok(
            r <= HDR_LIMIT && g <= HDR_LIMIT && b <= HDR_LIMIT,
            `${context}: "${obj.name || obj.type}" vertex color[${i}] (${r.toFixed(3)}, ${g.toFixed(3)}, ${b.toFixed(3)}) exceeds HDR limit ${HDR_LIMIT}`,
          );
        }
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
          } else if (v instanceof THREE.Vector3 && /(color|hdr)/i.test(uName)) {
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

function captureDescendantTransforms(slotRoot: THREE.Group): number[] {
  const transforms: number[] = [];
  slotRoot.traverse((obj) => {
    if (obj === slotRoot) return;
    transforms.push(
      obj.position.x, obj.position.y, obj.position.z,
      obj.rotation.x, obj.rotation.y, obj.rotation.z,
      obj.scale.x, obj.scale.y, obj.scale.z,
    );
    if (obj instanceof THREE.InstancedMesh) {
      for (let inst = 0; inst < obj.count; inst++) {
        obj.getMatrixAt(inst, _tmpInstMat);
        for (let e = 0; e < 16; e++) transforms.push(_tmpInstMat.elements[e]);
      }
    }
  });
  return transforms;
}

function transformDelta(a: readonly number[], b: readonly number[]): number {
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

test('RitualBannersView: Static & Runtime AAA Craft Audit (all 4 kinds, sRGB->linear, zero BoxGeometry/AdditiveBlending, cloth ShaderMaterial, HDR <= 1.80)', () => {
  // 1A. Static source audit on src/render/ritualBannersView.ts
  const srcPath = path.resolve(process.cwd(), 'src/render/ritualBannersView.ts');
  const srcText = fs.readFileSync(srcPath, 'utf8');
  const codeOnly = srcText
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

  assert.equal(/\bBoxGeometry\b/.test(codeOnly), false, 'ritualBannersView.ts must contain ZERO literal BoxGeometry');
  assert.equal(/\bBoxBufferGeometry\b/.test(codeOnly), false, 'ritualBannersView.ts must contain ZERO literal BoxBufferGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(codeOnly), false, 'ritualBannersView.ts must contain ZERO literal AdditiveBlending');
  assert.match(
    codeOnly,
    /\bNormalBlending\b/,
    'ritualBannersView.ts must explicitly configure THREE.NormalBlending',
  );
  assert.match(
    codeOnly,
    /Math\.pow\(.+?,\s*2\.2\)/,
    'ritualBannersView.ts must perform Math.pow(..., 2.2) sRGB-to-linear decoding',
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
    [...RITUAL_BANNER_KINDS],
    [...EXPECTED_KINDS],
    'RITUAL_BANNER_KINDS must contain the exact 4 ceremonial war-standard kinds',
  );
  assert.equal(RITUAL_BANNER_MAX_HDR, 1.8, 'RITUAL_BANNER_MAX_HDR must equal 1.8');
  assert.equal(RITUAL_BANNER_SPECS.length, 4, 'RITUAL_BANNER_SPECS must contain all 4 specs');
  assert.deepEqual(
    RITUAL_BANNER_SPECS.map((s) => s.key),
    [...EXPECTED_KINDS],
    'RITUAL_BANNER_SPECS keys must match RITUAL_BANNER_KINDS',
  );
  for (const spec of RITUAL_BANNER_SPECS) {
    assert.ok(SPEC_BY_KIND.get(spec.key) === spec, `${spec.key}: spec map consistency`);
    assert.ok(spec.label.length > 0, `${spec.key}: spec.label must be non-empty`);
    assert.ok(
      spec.targetHeight >= MIN_STATURE_Y && spec.targetHeight <= MAX_STATURE_Y,
      `${spec.key}: spec.targetHeight=${spec.targetHeight} must sit in [${MIN_STATURE_Y}, ${MAX_STATURE_Y}]`,
    );
    for (const ch of [...spec.primaryHdr, ...spec.secondaryHdr]) {
      assert.ok(
        Number.isFinite(ch) && ch >= 0 && ch <= HDR_LIMIT,
        `${spec.key}: spec HDR channel ${ch} must stay in [0..${HDR_LIMIT}]`,
      );
    }
  }

  // 1D. Runtime sculpted geometry & material audit across all 4 kinds
  const scene = new THREE.Scene();
  const view = new RitualBannersView(scene);

  // Verify zero BoxGeometry / non-finite vertex positions across entire pre-allocated pool
  const poolMeshes = collectMeshes(view.group);
  assert.ok(
    poolMeshes.length >= TOTAL_POOL_SLOTS * 12,
    `expected rich pre-allocated sculpted mesh pool across ${TOTAL_POOL_SLOTS} slots (got ${poolMeshes.length})`,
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

  // Place all 4 kinds via setBanner & advance update(0.016, 1.2)
  for (let i = 0; i < RITUAL_BANNER_KINDS.length; i++) {
    const kind = RITUAL_BANNER_KINDS[i];
    const slotId = view.setBanner(`audit-${kind}`, kind, i * 4.0, 0, 0, i * 0.25, {
      scale: 1.0,
      windStrength: 1.25,
    });
    assert.ok(slotId >= 0, `setBanner(${kind}) must return valid slot id`);
  }
  assert.equal(view.activeCount(), 4, 'all 4 ritual banner kinds must be active');
  view.update(0.016, 1.2);

  for (const kind of RITUAL_BANNER_KINDS) {
    const slotRoot = findSingleActiveSlot(view, kind);
    assertAllTransformsFinite(slotRoot, `${kind} @ t=1.2`);

    const visibleMeshes = collectVisibleMeshes(slotRoot);
    const tris = countTriangles(visibleMeshes);
    assert.ok(
      visibleMeshes.length >= 12,
      `${kind}: expected >= 12 visible sculpted meshes (got ${visibleMeshes.length})`,
    );
    assert.ok(
      tris >= 400,
      `${kind}: expected >= 400 sculpted triangles (got ${tris})`,
    );

    const clothMats = findClothShaderMaterials(slotRoot);
    assert.ok(clothMats.length >= 1, `${kind}: must include a THREE.ShaderMaterial cloth banner mesh`);
    const clothMat = clothMats[0];
    assert.equal(clothMat.blending, THREE.NormalBlending, `${kind}: cloth ShaderMaterial must use THREE.NormalBlending`);
    assert.ok(clothMat.uniforms.uPrimaryHdr?.value instanceof THREE.Color, `${kind}: cloth ShaderMaterial must define uPrimaryHdr Color uniform`);
    assert.ok(clothMat.uniforms.uSecondaryHdr?.value instanceof THREE.Color, `${kind}: cloth ShaderMaterial must define uSecondaryHdr Color uniform`);
    assert.ok(clothMat.uniforms.uBaseColor?.value instanceof THREE.Color, `${kind}: cloth ShaderMaterial must define uBaseColor Color uniform`);
    assert.ok(clothMat.uniforms.uTrimColor?.value instanceof THREE.Color, `${kind}: cloth ShaderMaterial must define uTrimColor Color uniform`);
    assert.equal(typeof clothMat.uniforms.uMaxHdr?.value, 'number', `${kind}: cloth ShaderMaterial must define numeric uMaxHdr uniform`);
    assert.ok(
      (clothMat.uniforms.uMaxHdr.value as number) <= HDR_LIMIT,
      `${kind}: cloth ShaderMaterial uMaxHdr must stay <= ${HDR_LIMIT}`,
    );
  }

  // Audit EVERY material, vertex color, and cloth ShaderMaterial uniform under BOTH default palette & colorHex: 0xffffff
  const palettes: Array<{ label: string; colorHex: number | undefined }> = [
    { label: 'default palette', colorHex: undefined },
    { label: 'bright white override 0xffffff', colorHex: 0xffffff },
  ];

  for (const palette of palettes) {
    view.clear();
    for (let i = 0; i < RITUAL_BANNER_KINDS.length; i++) {
      const kind = RITUAL_BANNER_KINDS[i];
      view.setBanner(`palette-${kind}`, kind, i * 4.0, 0, 0, i * 0.2, {
        scale: 1.0,
        windStrength: 1.4,
        colorHex: palette.colorHex,
      });
    }
    view.update(0.016, 1.2);
    assertAllTransformsFinite(view.group, `${palette.label} @ t=1.2`);
    assertMaterialsAndHdrAudit(view.group, `${palette.label} @ t=1.2`);

    // Explicitly check the required cloth ShaderMaterial uniforms on every active kind
    for (const kind of RITUAL_BANNER_KINDS) {
      const slotRoot = findSingleActiveSlot(view, kind);
      const clothMats = findClothShaderMaterials(slotRoot);
      assert.ok(clothMats.length >= 1, `${palette.label} / ${kind}: missing cloth ShaderMaterial`);
      for (const cm of clothMats) {
        for (const uKey of ['uPrimaryHdr', 'uSecondaryHdr', 'uBaseColor', 'uTrimColor'] as const) {
          const c = cm.uniforms[uKey]?.value;
          assert.ok(c instanceof THREE.Color, `${palette.label} / ${kind}: missing THREE.Color uniform ${uKey}`);
          assert.ok(
            c.r <= HDR_LIMIT && c.g <= HDR_LIMIT && c.b <= HDR_LIMIT,
            `${palette.label} / ${kind}: ${uKey}=(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)}) exceeds ${HDR_LIMIT}`,
          );
        }
        const uMax = cm.uniforms.uMaxHdr?.value;
        assert.ok(
          typeof uMax === 'number' && Number.isFinite(uMax) && uMax <= HDR_LIMIT,
          `${palette.label} / ${kind}: uMaxHdr=${String(uMax)} exceeds ${HDR_LIMIT}`,
        );
      }
    }
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Suite 2 — Flush Grounded Plinths, Ceremonial Scale & Live Wind Animation
// ============================================================================

test('RitualBannersView: Flush Grounded Plinths (|minY| <= 0.005), Ceremonial Scale (3.20m-3.85m), & Live Cloth + Secondary Wind Animation', () => {
  const scene = new THREE.Scene();
  const view = new RitualBannersView(scene);

  const configuredWind = 1.35;
  const totalSteps = 40; // t = 0.00 -> 2.00 in 0.05s steps

  for (const kind of RITUAL_BANNER_KINDS) {
    view.clear();
    const slotId = view.setBanner(`wind-${kind}`, kind, 0, 0, 0, 0, {
      scale: 1.0,
      windStrength: configuredWind,
      windYaw: 0.25,
    });
    assert.ok(slotId >= 0, `${kind}: setBanner must return valid slot id`);

    const slotRoot = findSingleActiveSlot(view, kind);
    const clothMats = findClothShaderMaterials(slotRoot);
    assert.ok(clothMats.length >= 1, `${kind}: must contain a cloth ShaderMaterial`);
    const clothMat = clothMats[0];

    // Step t = 0.00 -> 2.00 via update(0.05, t)
    view.update(0.05, 0.0);
    assertAllTransformsFinite(slotRoot, `${kind} @ t=0.00`);

    const box0 = computeVisibleWorldBox3(slotRoot);
    assert.equal(box0.isEmpty(), false, `${kind}: bounding box must be non-empty at t=0.00`);
    assert.ok(
      Math.abs(box0.min.y) <= PLINTH_Y_EPS,
      `${kind} @ t=0.00: stepped plinth must sit flush on y=0 (minY=${box0.min.y.toFixed(5)}, limit ±${PLINTH_Y_EPS})`,
    );
    assert.ok(
      box0.max.y >= MIN_STATURE_Y && box0.max.y <= MAX_STATURE_Y,
      `${kind} @ t=0.00: heroic war-standard stature must be in [${MIN_STATURE_Y}, ${MAX_STATURE_Y}]m (got maxY=${box0.max.y.toFixed(4)}m)`,
    );

    assert.ok(
      Math.abs((clothMat.uniforms.uTime.value as number) - 0.0) < 1e-6,
      `${kind}: uTime at t=0.00 must equal 0.0 (got ${clothMat.uniforms.uTime.value})`,
    );
    assert.ok(
      Math.abs((clothMat.uniforms.uWindStrength.value as number) - configuredWind) < 1e-6,
      `${kind}: uWindStrength must match configured ${configuredWind} (got ${clothMat.uniforms.uWindStrength.value})`,
    );

    const startTransforms = captureDescendantTransforms(slotRoot);
    let prevTransforms = startTransforms;
    let prevUTime = clothMat.uniforms.uTime.value as number;
    let maxDeltaFromStart = 0;
    let cumulativePathDelta = 0;

    for (let s = 1; s <= totalSteps; s++) {
      const t = +(s * 0.05).toFixed(4);
      view.update(0.05, t);
      assertAllTransformsFinite(slotRoot, `${kind} @ t=${t.toFixed(2)}`);

      const uTime = clothMat.uniforms.uTime.value as number;
      const uWind = clothMat.uniforms.uWindStrength.value as number;
      assert.ok(
        uTime > prevUTime && Math.abs(uTime - t) < 1e-6,
        `${kind} @ t=${t.toFixed(2)}: cloth uTime must advance cleanly (prev=${prevUTime}, now=${uTime})`,
      );
      assert.ok(
        Math.abs(uWind - configuredWind) < 1e-6,
        `${kind} @ t=${t.toFixed(2)}: cloth uWindStrength must stay at ${configuredWind} (got ${uWind})`,
      );
      prevUTime = uTime;

      const box = computeVisibleWorldBox3(slotRoot);
      assert.equal(box.isEmpty(), false, `${kind} @ t=${t.toFixed(2)}: visible geometry required`);
      assert.ok(
        Math.abs(box.min.y) <= PLINTH_Y_EPS,
        `${kind} @ t=${t.toFixed(2)}: plinth minY drifted off ground (minY=${box.min.y.toFixed(5)}, limit ±${PLINTH_Y_EPS})`,
      );
      assert.ok(
        box.max.y >= MIN_STATURE_Y && box.max.y <= MAX_STATURE_Y,
        `${kind} @ t=${t.toFixed(2)}: banner maxY=${box.max.y.toFixed(4)}m drifted outside [${MIN_STATURE_Y}, ${MAX_STATURE_Y}]m`,
      );

      const curTransforms = captureDescendantTransforms(slotRoot);
      const stepDelta = transformDelta(prevTransforms, curTransforms);
      const fromStart = transformDelta(startTransforms, curTransforms);
      cumulativePathDelta += stepDelta;
      if (fromStart > maxDeltaFromStart) maxDeltaFromStart = fromStart;
      prevTransforms = curTransforms;
    }

    assert.ok(
      maxDeltaFromStart > 0.03 && cumulativePathDelta > 0.12,
      `${kind}: secondary articulated parts (tassels/chimes/icicles/finials/talismans) must exhibit measurable wind motion `
      + `(maxDeltaFromStart=${maxDeltaFromStart.toFixed(4)}, cumulativePathDelta=${cumulativePathDelta.toFixed(4)})`,
    );

    // Confirm updating windStrength updates uWindStrength cleanly
    view.setBanner(`wind-${kind}`, kind, 0, 0, 0, 0, {
      scale: 1.0,
      windStrength: 0.45,
    });
    assert.ok(
      Math.abs((clothMat.uniforms.uWindStrength.value as number) - 0.45) < 1e-6,
      `${kind}: updated windStrength=0.45 must propagate to cloth uWindStrength (got ${clothMat.uniforms.uWindStrength.value})`,
    );
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Suite 3 — Zero-Allocation 24-Slot Pooling, setBanner() + syncBanners(),
//           Kind Switching, Oldest-Slot Recycling, clear(), & Idempotent dispose()
// ============================================================================

test('RitualBannersView: Zero-Allocation 24-Slot Pooling, setBanner() + syncBanners(), Kind Switching, Oldest-Slot Recycling, clear(), & Idempotent dispose()', () => {
  const scene = new THREE.Scene();
  const view = new RitualBannersView(scene);

  assert.equal(scene.children.includes(view.group), true, 'constructor must add view.group to scene');
  assert.equal(view.activeCount(), 0, 'starts with activeCount() === 0');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `pooled slot "${child.name}" must start hidden`);
  }

  // Snapshot exact baseline GPU & scene-graph resource sets immediately after construction
  const baseline = snapshotPoolResources(view.group);
  assert.equal(
    baseline.rootChildCount,
    TOTAL_POOL_SLOTS,
    `expected ${TOTAL_POOL_SLOTS} pre-allocated pooled slot roots (${RITUAL_BANNER_KINDS.length}x${POOL_PER_KIND})`,
  );
  assert.ok(
    baseline.meshCount >= TOTAL_POOL_SLOTS * 12,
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

  // 3A. setBanner for 8 unique ids of the same kind caps activeCount() at POOL_PER_KIND (6) & recycles oldest slots
  const sameKindSlotIds: number[] = [];
  for (let i = 0; i < 8; i++) {
    const slotId = view.setBanner(`sov-${i}`, 'sovereign_war_standard', i * 3.0, 0, 0, i * 0.2, {
      scale: 1.0,
      windStrength: 1.1 + i * 0.05,
      colorHex: i === 7 ? 0xffffff : undefined,
    });
    assert.ok(slotId >= 0, `setBanner #${i} must return valid slot id`);
    sameKindSlotIds.push(slotId);
  }
  assert.equal(
    view.activeCount(),
    POOL_PER_KIND,
    `setBanner for 8 unique sovereign_war_standard ids must cap activeCount() at ${POOL_PER_KIND}`,
  );
  assert.equal(sameKindSlotIds[6], sameKindSlotIds[0], '7th unique id must recycle oldest slot (slot 0)');
  assert.equal(sameKindSlotIds[7], sameKindSlotIds[1], '8th unique id must recycle second-oldest slot (slot 1)');

  // Kind switching via setBanner on an existing active id deactivates old kind slot and activates new kind slot
  const switchedId = view.setBanner('sov-7', 'nightlord_eclipse_banner', 2.0, 0, -1.0, 0.5, {
    windStrength: 1.5,
  });
  assert.ok(switchedId >= 0, 'kind-switched setBanner must return valid slot id');
  assert.notEqual(switchedId, sameKindSlotIds[7], 'switching kind must allocate from target kind pool');
  assert.equal(view.activeCount(), POOL_PER_KIND, 'switching kind on existing id must preserve exact activeCount()');
  assert.equal(
    getSlotRoot(view, 'sovereign_war_standard', 1).visible,
    false,
    'old sovereign_war_standard slot must hide when id switches to nightlord_eclipse_banner',
  );
  assert.equal(
    getSlotRoot(view, 'nightlord_eclipse_banner', 0).visible,
    true,
    'new nightlord_eclipse_banner slot must become visible after kind switch',
  );

  for (let step = 0; step < 5; step++) {
    view.update(0.05, 0.2 + step * 0.05);
    assertAllTransformsFinite(view.group, `setBanner recycle/switch update ${step}`);
    assertMaterialsAndHdrAudit(view.group, `setBanner recycle/switch update ${step}`);
  }
  assertZeroAllocations('after 8 same-kind setBanner + kind switch + updates');

  // 3B. clear() hides all banners and resets activeCount() to 0
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `clear() must hide slot root "${child.name}"`);
  }
  assertZeroAllocations('after clear()');

  // 3C. syncBanners(entries, dt, time):
  //     4 banners -> activeCount() === 4 -> update coords/wind/kind in-place -> omit 2 -> drops cleanly to 2
  const initialFour: RitualBannerEntry[] = [
    { id: 'b-0', kind: 'sovereign_war_standard', x: -6, y: 0, z: 0, yaw: 0.1, windStrength: 1.0 },
    { id: 'b-1', kind: 'tempest_gale_pennant', x: -2, y: 0, z: 0, yaw: 0.2, windStrength: 1.2 },
    { id: 'b-2', kind: 'glacies_frost_banner', x: 2, y: 0, z: 0, yaw: 0.3, windStrength: 0.9 },
    { id: 'b-3', kind: 'nightlord_eclipse_banner', x: 6, y: 0, z: 0, yaw: 0.4, windStrength: 1.4, colorHex: 0xffffff },
  ];

  view.syncBanners(initialFour, 0.05, 1.0);
  assert.equal(view.activeCount(), 4, 'syncBanners with 4 entries must activate 4 slots');
  assertZeroAllocations('after initial 4-entry syncBanners');

  // Update coordinates, windStrength, and switch b-2 from glacies_frost_banner -> sovereign_war_standard in-place
  const updatedFour: RitualBannerEntry[] = [
    { id: 'b-0', kind: 'sovereign_war_standard', x: -5.5, y: 0, z: 1.2, yaw: 0.25, windStrength: 1.65 },
    { id: 'b-1', kind: 'tempest_gale_pennant', x: -1.5, y: 0, z: 1.2, yaw: 0.35, windStrength: 1.55 },
    { id: 'b-2', kind: 'sovereign_war_standard', x: 2.5, y: 0, z: 1.2, yaw: 0.45, windStrength: 1.35 },
    { id: 'b-3', kind: 'nightlord_eclipse_banner', x: 6.5, y: 0, z: 1.2, yaw: 0.55, windStrength: 1.75, colorHex: 0xffffff },
  ];

  view.syncBanners(updatedFour, 0.05, 1.35);
  assert.equal(view.activeCount(), 4, 'in-place coordinate/wind/kind update via syncBanners must keep activeCount() === 4');
  assertZeroAllocations('after syncBanners in-place coords/wind/kind updates');
  assertMaterialsAndHdrAudit(view.group, 'syncBanners in-place active state');

  // Verify updated coordinates and windStrength applied cleanly & old glacies slot deactivated
  const sov0 = getSlotRoot(view, 'sovereign_war_standard', 0);
  assert.equal(sov0.visible, true, 'b-0 sovereign_war_standard slot 0 must stay visible');
  assert.ok(Math.abs(sov0.position.x - (-5.5)) < 1e-5 && Math.abs(sov0.position.z - 1.2) < 1e-5,
    'b-0 coordinates must update in-place');
  const sov0Cloth = findClothShaderMaterials(sov0)[0];
  assert.ok(
    Math.abs((sov0Cloth.uniforms.uWindStrength.value as number) - 1.65) < 1e-6,
    'b-0 windStrength must update in-place to 1.65',
  );
  assert.ok(
    Math.abs((sov0Cloth.uniforms.uTime.value as number) - 1.35) < 1e-6,
    'b-0 uTime must advance to 1.35',
  );
  assert.equal(
    getSlotRoot(view, 'glacies_frost_banner', 0).visible,
    false,
    'b-2 old glacies_frost_banner slot must hide after kind switch',
  );
  assert.equal(
    getSlotRoot(view, 'sovereign_war_standard', 1).visible,
    true,
    'b-2 switched sovereign_war_standard slot 1 must become visible',
  );

  // Omit 2 entries -> activeCount() drops cleanly to 2
  const retainedTwo: RitualBannerEntry[] = [
    updatedFour[0],
    updatedFour[3],
  ];
  view.syncBanners(retainedTwo, 0.05, 1.60);
  assert.equal(view.activeCount(), 2, 'omitting 2 entries from syncBanners must drop activeCount() cleanly to 2');
  assert.equal(getSlotRoot(view, 'sovereign_war_standard', 0).visible, true, 'retained b-0 must stay visible');
  assert.equal(getSlotRoot(view, 'nightlord_eclipse_banner', 0).visible, true, 'retained b-3 must stay visible');
  assert.equal(getSlotRoot(view, 'tempest_gale_pennant', 0).visible, false, 'omitted b-1 must hide');
  assert.equal(getSlotRoot(view, 'sovereign_war_standard', 1).visible, false, 'omitted b-2 must hide');
  assertZeroAllocations('after syncBanners omitting 2 entries');

  // Verify clear() again hides synced banners cleanly
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `clear() must hide slot root "${child.name}"`);
  }

  // 3D. Instrument dispose() on every baseline GPU resource to verify clean disposal & idempotent double dispose()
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

  // Post-dispose setBanner() / syncBanners() / update() are safe no-ops
  assert.equal(
    view.setBanner('post-dispose', 'sovereign_war_standard', 0, 0, 0),
    -1,
    'setBanner() after dispose() must return -1',
  );
  assert.equal(
    view.setBanner('post-dispose-2', 'nightlord_eclipse_banner', 1, 0, 2, 0, { colorHex: 0xffffff }),
    -1,
    'setBanner() with colorHex after dispose() must return -1',
  );
  assert.doesNotThrow(() => view.syncBanners(retainedTwo, 0.05, 2.0), 'syncBanners() after dispose() must not throw');
  assert.doesNotThrow(() => view.update(0.05, 2.1), 'update() after dispose() must not throw');
  assert.equal(view.activeCount(), 0, 'activeCount() stays 0 after post-dispose calls');
  assert.equal(scene.children.length, 0, 'scene.children stays empty after post-dispose calls');
});

// ============================================================================
// Suite 4 — AU1 P0/P1 Regression Locks (Plinth Caps, Cloth Arch & Pin Anchor,
//           Nightlord Horn-Halo Clearance, & Consistent +Z Wind Swing Sign)
// ============================================================================

test('RitualBannersView: AU1 Regressions — non-whiteout plinth caps (maxVertColor <= 0.95), arched cloth top & pin=0 Z-anchor, Nightlord horn-to-halo clearance, & consistent +Z wind swing', () => {
  const scene = new THREE.Scene();
  const view = new RitualBannersView(scene);

  const MAX_VERT_COLOR = 0.95;
  const MAX_UPWARD_LIN_LUM = Math.pow(0.82, 2.2) + 1e-3;

  // Place all 4 kinds cleanly at origin slots for inspection
  for (let i = 0; i < RITUAL_BANNER_KINDS.length; i++) {
    const kind = RITUAL_BANNER_KINDS[i];
    view.setBanner(`reg-${kind}`, kind, i * 4.0, 0, 0, 0, {
      scale: 1.0,
      windStrength: 1.0,
      windYaw: 0,
    });
  }
  view.update(0.016, 2.4);

  for (const kind of RITUAL_BANNER_KINDS) {
    const slotRoot = findSingleActiveSlot(view, kind);

    // (a) Vertex color <= 0.95 across every shaded mesh & upward-facing (ny > 0.5) luminance <= 0.82^2.2
    let kindMaxVertCol = 0;
    let plinthChecked = false;
    slotRoot.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const col = obj.geometry.attributes.color as THREE.BufferAttribute | undefined;
      const nrm = obj.geometry.attributes.normal as THREE.BufferAttribute | undefined;
      if (!col) return;
      for (let i = 0; i < col.count; i++) {
        const r = col.getX(i);
        const g = col.getY(i);
        const b = col.getZ(i);
        const peak = Math.max(r, g, b);
        if (peak > kindMaxVertCol) kindMaxVertCol = peak;
        assert.ok(
          peak <= MAX_VERT_COLOR,
          `${kind}: mesh "${obj.name || 'unnamed'}" vertex color ${peak.toFixed(4)} exceeds ${MAX_VERT_COLOR}`,
        );
        if (nrm && nrm.getY(i) > 0.5) {
          const linLum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          assert.ok(
            linLum <= MAX_UPWARD_LIN_LUM,
            `${kind}: mesh "${obj.name || 'unnamed'}" upward-facing cap linear luminance ${linLum.toFixed(4)} exceeds ${MAX_UPWARD_LIN_LUM.toFixed(4)}`,
          );
        }
      }
      if (obj.name === 'bannerPlinth') {
        plinthChecked = true;
      }
    });
    assert.equal(plinthChecked, true, `${kind}: expected named bannerPlinth mesh`);
    assert.ok(
      kindMaxVertCol > 0.1 && kindMaxVertCol <= MAX_VERT_COLOR,
      `${kind}: maxVertColor=${kindMaxVertCol.toFixed(4)} must be in (0.1, ${MAX_VERT_COLOR}]`,
    );

    // (b) Top cloth edge (uv.y = 0) arches upward toward outer edges (archLift > 0) & shader anchors pin=0 at zOffset
    const clothObj = slotRoot.getObjectByName('bannerCloth');
    assert.ok(clothObj instanceof THREE.Mesh, `${kind}: expected named bannerCloth mesh`);
    const pos = clothObj.geometry.attributes.position as THREE.BufferAttribute;
    const uv = clothObj.geometry.attributes.uv as THREE.BufferAttribute;
    assert.ok(pos && uv, `${kind}: bannerCloth must have position and uv attributes`);

    let centerTopY = Infinity;
    let outerTopY = -Infinity;
    let maxTopZErr = 0;
    for (let i = 0; i < pos.count; i++) {
      if (uv.getY(i) < 1e-4) {
        const x = Math.abs(pos.getX(i));
        const y = pos.getY(i);
        const z = pos.getZ(i);
        if (x < 0.05) centerTopY = Math.min(centerTopY, y);
        if (x > 0.35) outerTopY = Math.max(outerTopY, y);
        maxTopZErr = Math.max(maxTopZErr, Math.abs(z - 0.055));
      }
    }
    const topArchRise = outerTopY - centerTopY;
    assert.ok(
      topArchRise > 0.010,
      `${kind}: bannerCloth top edge (uv.y=0) must arch upward to hug crossbar (outerTopY - centerTopY = ${topArchRise.toFixed(4)}m)`,
    );
    assert.ok(
      maxTopZErr < 1e-4,
      `${kind}: bannerCloth top edge (uv.y=0) must sit anchored cleanly at zOffset=0.055 (maxErr=${maxTopZErr.toFixed(5)})`,
    );

    const clothMat = clothObj.material;
    assert.ok(clothMat instanceof THREE.ShaderMaterial, `${kind}: bannerCloth must use ShaderMaterial`);
    assert.match(
      clothMat.vertexShader,
      /mix\(\s*p\.z\s*,[\s\S]*?,\s*pin\s*\)/,
      `${kind}: cloth vertex shader must scale forward pole-clearance clamp by pin so uv.y=0 stays anchored at zOffset`,
    );
  }

  // (c) Positive 3D clearance between Nightlord crescent horns and amethystHalo across animated frames
  const nlRoot = findSingleActiveSlot(view, 'nightlord_eclipse_banner');
  const hornL = nlRoot.getObjectByName('nightlordHornL');
  const hornR = nlRoot.getObjectByName('nightlordHornR');
  const haloGrp = nlRoot.getObjectByName('nightlordAmethystHalo');
  assert.ok(hornL instanceof THREE.Mesh && hornR instanceof THREE.Mesh, 'Nightlord must expose named crescent horns');
  assert.ok(haloGrp instanceof THREE.Group, 'Nightlord must expose named nightlordAmethystHalo group');

  const sampleWorldPts = (obj: THREE.Object3D): THREE.Vector3[] => {
    const pts: THREE.Vector3[] = [];
    obj.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const pAttr = child.geometry.attributes.position as THREE.BufferAttribute | undefined;
      if (!pAttr) return;
      const step = Math.max(1, Math.floor(pAttr.count / 120));
      for (let i = 0; i < pAttr.count; i += step) {
        pts.push(new THREE.Vector3().fromBufferAttribute(pAttr, i).applyMatrix4(child.matrixWorld));
      }
    });
    return pts;
  };

  let minHornHaloDist = Infinity;
  for (const t of [0.0, 0.8, 1.6, 2.4, 3.2]) {
    view.update(0.016, t);
    nlRoot.updateMatrixWorld(true);
    const hornPts = [...sampleWorldPts(hornL), ...sampleWorldPts(hornR)];
    const haloPts = sampleWorldPts(haloGrp);
    assert.ok(hornPts.length > 0 && haloPts.length > 0, 'horn and halo vertex samples must be non-empty');
    for (let i = 0; i < hornPts.length; i++) {
      for (let j = 0; j < haloPts.length; j++) {
        const d = hornPts[i].distanceTo(haloPts[j]);
        if (d < minHornHaloDist) minHornHaloDist = d;
      }
    }
  }
  assert.ok(
    minHornHaloDist >= 0.04,
    `Nightlord crescent horns must maintain >= 0.04m crisp air-gap around amethystHalo (got minDist=${minHornHaloDist.toFixed(4)}m)`,
  );

  // (d) Consistent +Z wind swing (rotation.x < 0) on Glacies icicles, Glacies chimes & Nightlord censers
  const glRoot = findSingleActiveSlot(view, 'glacies_frost_banner');
  const glChimes = [0, 1].map((i) => glRoot.getObjectByName(`glaciesChime_${i}`));
  const glIcicles = [0, 1, 2, 3, 4].map((i) => glRoot.getObjectByName(`glaciesIcicle_${i}`));
  const nlCensers = [0, 1].map((i) => nlRoot.getObjectByName(`nightlordCenser_${i}`));

  for (const obj of [...glChimes, ...glIcicles, ...nlCensers]) {
    assert.ok(obj, 'missing expected hanging wind weight object');
  }

  let glChimeSum = 0;
  let glIcicleSum = 0;
  let nlCenserSum = 0;
  const sampleCount = 24;
  for (let s = 0; s < sampleCount; s++) {
    const t = 0.2 + s * 0.15;
    view.update(0.016, t);
    for (const c of glChimes) {
      assert.ok(c!.rotation.x < 0, `Glacies chime "${c!.name}" @ t=${t.toFixed(2)} must swing into +Z wind (rotX=${c!.rotation.x.toFixed(4)} < 0)`);
      glChimeSum += c!.rotation.x;
    }
    for (const ic of glIcicles) {
      glIcicleSum += ic!.rotation.x;
    }
    for (const cen of nlCensers) {
      assert.ok(cen!.rotation.x < 0, `Nightlord censer "${cen!.name}" @ t=${t.toFixed(2)} must swing into +Z wind (rotX=${cen!.rotation.x.toFixed(4)} < 0)`);
      nlCenserSum += cen!.rotation.x;
    }
  }
  assert.ok(glChimeSum / (sampleCount * glChimes.length) < -0.05, 'Glacies chimes mean rotation.x must trail strongly into +Z wind');
  assert.ok(glIcicleSum / (sampleCount * glIcicles.length) < -0.05, 'Glacies icicles mean rotation.x must trail strongly into +Z wind');
  assert.ok(nlCenserSum / (sampleCount * nlCensers.length) < -0.05, 'Nightlord censers mean rotation.x must trail strongly into +Z wind');

  // Verify specifically at t = 2.4s (audit frame) that all 5 Glacies hem icicles trail forward (rotation.x < 0)
  view.update(0.016, 2.4);
  for (const ic of glIcicles) {
    assert.ok(
      ic!.rotation.x < 0,
      `Glacies icicle "${ic!.name}" @ t=2.40 must trail into +Z wind (rotX=${ic!.rotation.x.toFixed(4)} < 0)`,
    );
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});
