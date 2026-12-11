// Milestone B21: Unit tests for Pooled, Zero-Allocation Sculpted 3D Elemental Weapon-Infusion
// & Blade-Enchantment Aura VFX (`src/render/weaponInfusionVfx.ts`).
// 1. Static & Runtime AAA Craft Audit (zero BoxGeometry/BoxBufferGeometry, zero AdditiveBlending,
//    NormalBlending + Math.pow(..., 2.2) sRGB-to-linear decoding, srgbHexToLinear accuracy,
//    >= 10 visible meshes, >= 300 tris, non-zero finite bounds, strict NormalBlending &
//    HDR <= 1.8001 across idle swingSpeed=0, active surge swingSpeed=1.0, and bright colorHex=0xffffff)
// 2. Blade-Axis +Y Alignment (minY >= -0.04, maxY in [1.05..1.48] at default bladeLen=1.2),
//    Proportional bladeLen Scaling (maxY_18 / maxY_08 >= 1.85), Matrix Attachment (90° Z rotation
//    aligns blade along -X instead of +Y), & Live Kinetic Motion + Stronger swingSpeed=1.0 vs 0.0
// 3. Zero-Allocation 16-Slot Pooling (4x4), setInfusion() + syncInfusions(), Kind Switching,
//    Oldest-Slot Recycling (6 same-kind -> caps at 4), clear(), & Idempotent dispose()
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  WEAPON_INFUSION_KINDS,
  WEAPON_INFUSION_MAX_HDR,
  WEAPON_INFUSION_SPECS,
  WeaponInfusionVfxView,
  srgbHexToLinear,
  type WeaponInfusionEntry,
  type WeaponInfusionKind,
  type WeaponInfusionSpec,
} from '../../src/render/weaponInfusionVfx';

const EXPECTED_KINDS: readonly WeaponInfusionKind[] = [
  'ember_edge',
  'frost_rime',
  'storm_arc',
  'void_eclipse',
];

const POOL_PER_KIND = 4;
const TOTAL_POOL_SLOTS = EXPECTED_KINDS.length * POOL_PER_KIND;
const HDR_LIMIT = WEAPON_INFUSION_MAX_HDR + 1e-4;
const DEFAULT_BLADE_LEN = 1.2;

const SPEC_BY_KIND = new Map<WeaponInfusionKind, WeaponInfusionSpec>(
  WEAPON_INFUSION_SPECS.map((s) => [s.key, s]),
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

function getSlotRoot(view: WeaponInfusionVfxView, kind: WeaponInfusionKind, slotIndex = 0): THREE.Group {
  const root = view.group.getObjectByName(`weapon_infusion_${kind}_${slotIndex}`);
  assert.ok(root instanceof THREE.Group, `missing pooled slot root "weapon_infusion_${kind}_${slotIndex}"`);
  return root;
}

function findSingleActiveSlot(view: WeaponInfusionVfxView, kind: WeaponInfusionKind): THREE.Group {
  const prefix = `weapon_infusion_${kind}_`;
  const active: THREE.Group[] = [];
  for (const child of view.group.children) {
    if (child instanceof THREE.Group && child.name.startsWith(prefix) && child.visible) {
      active.push(child);
    }
  }
  assert.equal(active.length, 1, `expected exactly 1 active slot for "${kind}" (found ${active.length})`);
  return active[0];
}

function getBladeRig(slotRoot: THREE.Group, kind: WeaponInfusionKind): THREE.Group {
  const idx = slotRoot.name.slice(slotRoot.name.lastIndexOf('_') + 1);
  const bladeRig = slotRoot.getObjectByName(`infusion_bladeRig_${kind}_${idx}`);
  assert.ok(
    bladeRig instanceof THREE.Group,
    `missing blade rig subgroup "infusion_bladeRig_${kind}_${idx}" inside "${slotRoot.name}"`,
  );
  return bladeRig;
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
            r <= HDR_LIMIT && g <= HDR_LIMIT && b <= HDR_LIMIT,
            `${context}: "${obj.name || obj.type}" vertex color[${i}] (${r.toFixed(3)}, ${g.toFixed(3)}, ${b.toFixed(3)}) exceeds HDR limit ${HDR_LIMIT}`,
          );
        }
      }
    }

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
          } else if (v instanceof THREE.Vector3 && /(color|hdr)/i.test(uName)) {
            for (const [ch, val] of [['x', v.x], ['y', v.y], ['z', v.z]] as const) {
              assert.ok(
                Number.isFinite(val) && val >= -1e-4 && val <= HDR_LIMIT,
                `${context}: "${obj.name || obj.type}" shader uniform ${uName}.${ch}=${val.toFixed(4)} exceeds HDR limit ${HDR_LIMIT}`,
              );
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

interface KineticSnapshot {
  readonly angles: number[];
  readonly linear: number[];
}

function captureSlotKineticMotion(slotRoot: THREE.Group): KineticSnapshot {
  const angles: number[] = [];
  const linear: number[] = [];
  slotRoot.traverse((obj) => {
    if (obj === slotRoot) return;
    angles.push(obj.rotation.x, obj.rotation.y, obj.rotation.z);
    linear.push(
      obj.position.x, obj.position.y, obj.position.z,
      obj.scale.x, obj.scale.y, obj.scale.z,
    );
    if (obj instanceof THREE.InstancedMesh) {
      for (let inst = 0; inst < obj.count; inst++) {
        obj.getMatrixAt(inst, _tmpInstMat);
        for (let e = 0; e < 16; e++) linear.push(_tmpInstMat.elements[e]);
      }
    }
  });
  return { angles, linear };
}

function kineticStepDelta(a: KineticSnapshot, b: KineticSnapshot): number {
  let diff = 0;
  const nAng = Math.min(a.angles.length, b.angles.length);
  for (let i = 0; i < nAng; i++) {
    const d = b.angles[i] - a.angles[i];
    diff += Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
  }
  const nLin = Math.min(a.linear.length, b.linear.length);
  for (let i = 0; i < nLin; i++) {
    diff += Math.abs(b.linear[i] - a.linear[i]);
  }
  return diff;
}

/**
 * Samples combined HDR radiance * opacity across all unique visible materials on a slot
 * so swing-surge HDR & opacity boosts are measured cleanly.
 */
function sampleSlotHdrEnergy(slotRoot: THREE.Group): number {
  const seen = new Set<THREE.Material>();
  let energy = 0;
  slotRoot.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!mat || seen.has(mat)) continue;
      seen.add(mat);
      const op = mat.transparent ? mat.opacity : 1;
      if ('color' in mat && (mat as { color?: unknown }).color instanceof THREE.Color) {
        const c = (mat as { color: THREE.Color }).color;
        energy += (c.r + c.g + c.b) * op;
      }
    }
  });
  return energy;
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

test('WeaponInfusionVfxView: Static & Runtime AAA Craft Audit (all 4 kinds, sRGB->linear, zero BoxGeometry/AdditiveBlending, >=10 meshes & >=300 tris, HDR <= 1.80)', () => {
  // 1A. Static source audit on src/render/weaponInfusionVfx.ts
  const srcPath = path.resolve(process.cwd(), 'src/render/weaponInfusionVfx.ts');
  const srcText = fs.readFileSync(srcPath, 'utf8');
  const codeOnly = srcText
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

  assert.equal(/\bBoxGeometry\b/.test(codeOnly), false, 'weaponInfusionVfx.ts must contain ZERO literal BoxGeometry');
  assert.equal(/\bBoxBufferGeometry\b/.test(codeOnly), false, 'weaponInfusionVfx.ts must contain ZERO literal BoxBufferGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(codeOnly), false, 'weaponInfusionVfx.ts must contain ZERO literal AdditiveBlending');
  assert.match(
    codeOnly,
    /\bNormalBlending\b/,
    'weaponInfusionVfx.ts must explicitly configure THREE.NormalBlending',
  );
  assert.match(
    codeOnly,
    /Math\.pow\(.+?,\s*2\.2\)/,
    'weaponInfusionVfx.ts must perform Math.pow(..., 2.2) sRGB-to-linear decoding',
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
    [...WEAPON_INFUSION_KINDS],
    [...EXPECTED_KINDS],
    'WEAPON_INFUSION_KINDS must contain the exact 4 elemental weapon-infusion kinds',
  );
  assert.equal(WEAPON_INFUSION_MAX_HDR, 1.8, 'WEAPON_INFUSION_MAX_HDR must equal 1.8');
  assert.equal(WEAPON_INFUSION_SPECS.length, 4, 'WEAPON_INFUSION_SPECS must contain all 4 specs');
  assert.deepEqual(
    WEAPON_INFUSION_SPECS.map((s) => s.key),
    [...EXPECTED_KINDS],
    'WEAPON_INFUSION_SPECS keys must match WEAPON_INFUSION_KINDS',
  );
  for (const spec of WEAPON_INFUSION_SPECS) {
    assert.ok(SPEC_BY_KIND.get(spec.key) === spec, `${spec.key}: spec map consistency`);
    assert.ok(spec.label.length > 0, `${spec.key}: spec.label must be non-empty`);
    assert.equal(spec.defaultBladeLen, DEFAULT_BLADE_LEN, `${spec.key}: defaultBladeLen must equal ${DEFAULT_BLADE_LEN}`);
    for (const ch of [...spec.primaryHdr, ...spec.secondaryHdr, ...spec.darkCoreRgb]) {
      assert.ok(
        Number.isFinite(ch) && ch >= 0 && ch <= HDR_LIMIT,
        `${spec.key}: spec color channel ${ch} must stay in [0..${HDR_LIMIT}]`,
      );
    }
  }

  // 1D. Runtime sculpted geometry & material audit across all 4 kinds
  const scene = new THREE.Scene();
  const view = new WeaponInfusionVfxView(scene);

  const poolMeshes = collectMeshes(view.group);
  assert.ok(
    poolMeshes.length >= TOTAL_POOL_SLOTS * 10,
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

  // Attach all 4 kinds via setInfusion & advance update(0.016, 1.2)
  for (let i = 0; i < WEAPON_INFUSION_KINDS.length; i++) {
    const kind = WEAPON_INFUSION_KINDS[i];
    const slotId = view.setInfusion(`audit-${kind}`, kind, i * 2.5, 0, 0, {
      bladeLen: DEFAULT_BLADE_LEN,
      swingSpeed: 0,
    });
    assert.ok(slotId >= 0, `setInfusion(${kind}) must return valid slot id`);
  }
  assert.equal(view.activeCount(), 4, 'all 4 weapon-infusion kinds must be active');
  view.update(0.016, 1.2);

  for (const kind of WEAPON_INFUSION_KINDS) {
    const slotRoot = findSingleActiveSlot(view, kind);
    const bladeRig = getBladeRig(slotRoot, kind);
    assertAllTransformsFinite(slotRoot, `${kind} @ t=1.2`);

    const visibleMeshes = collectVisibleMeshes(slotRoot);
    const tris = countTriangles(visibleMeshes);
    assert.ok(
      visibleMeshes.length >= 10,
      `${kind}: expected >= 10 visible sculpted meshes (got ${visibleMeshes.length})`,
    );
    assert.ok(
      tris >= 300,
      `${kind}: expected >= 300 sculpted triangles (got ${tris})`,
    );

    const rigMeshes = collectVisibleMeshes(bladeRig);
    assert.ok(
      rigMeshes.length >= 10,
      `${kind}: infusion_bladeRig_* must contain the sculpted infusion meshes (got ${rigMeshes.length})`,
    );

    const fullBox = computeVisibleWorldBox3(slotRoot);
    const fullSize = new THREE.Vector3();
    fullBox.getSize(fullSize);
    assert.equal(fullBox.isEmpty(), false, `${kind}: bounding box must be non-empty`);
    assert.ok(
      Number.isFinite(fullSize.x) && Number.isFinite(fullSize.y) && Number.isFinite(fullSize.z)
      && fullSize.x > 0.08 && fullSize.y > 0.9 && fullSize.z > 0.04,
      `${kind}: bounding box must be non-zero & finite (size=${fullSize.x.toFixed(3)}x${fullSize.y.toFixed(3)}x${fullSize.z.toFixed(3)})`,
    );
  }

  // Audit EVERY material & vertex color attribute across idle (swingSpeed=0),
  // active combat surge (swingSpeed=1.0), and bright custom colorHex=0xffffff (idle & surge)
  const auditModes: Array<{ label: string; swingSpeed: number; colorHex: number | undefined }> = [
    { label: 'idle (swingSpeed=0)', swingSpeed: 0, colorHex: undefined },
    { label: 'active combat surge (swingSpeed=1.0)', swingSpeed: 1.0, colorHex: undefined },
    { label: 'bright white custom colorHex=0xffffff (swingSpeed=0)', swingSpeed: 0, colorHex: 0xffffff },
    { label: 'bright white custom colorHex=0xffffff (swingSpeed=1.0)', swingSpeed: 1.0, colorHex: 0xffffff },
  ];

  for (const mode of auditModes) {
    view.clear();
    for (let i = 0; i < WEAPON_INFUSION_KINDS.length; i++) {
      const kind = WEAPON_INFUSION_KINDS[i];
      view.setInfusion(`hdr-${kind}`, kind, i * 2.5, 0, 0, {
        bladeLen: DEFAULT_BLADE_LEN,
        intensity: 1.0,
        swingSpeed: mode.swingSpeed,
        colorHex: mode.colorHex,
      });
    }
    view.update(0.016, 1.2);
    assertAllTransformsFinite(view.group, `${mode.label} @ t=1.2`);
    assertMaterialsAndHdrAudit(view.group, `${mode.label} @ t=1.2`);
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Suite 2 — Blade-Axis +Y Alignment, Proportional bladeLen Scaling,
//           Matrix Attachment & Live Kinetic Motion
// ============================================================================

test('WeaponInfusionVfxView: Blade-Axis +Y Alignment, Proportional bladeLen Scaling, Matrix Attachment & Live Kinetic Motion (swingSpeed=1.0 vs 0.0)', () => {
  const scene = new THREE.Scene();
  const view = new WeaponInfusionVfxView(scene);

  // 2A. Upright +Y alignment at default bladeLen = 1.2 across all 4 kinds
  const sampleTimes = [0.0, 0.5, 1.2, 2.0];
  for (const kind of WEAPON_INFUSION_KINDS) {
    view.clear();
    const slotId = view.setInfusion(`align-${kind}`, kind, 0, 0, 0, {
      bladeLen: DEFAULT_BLADE_LEN,
      swingSpeed: 0,
    });
    assert.ok(slotId >= 0, `${kind}: setInfusion must return valid slot id`);
    const slotRoot = findSingleActiveSlot(view, kind);

    for (const t of sampleTimes) {
      view.update(0.05, t);
      assertAllTransformsFinite(slotRoot, `${kind} upright @ t=${t.toFixed(2)}`);
      const box = computeVisibleWorldBox3(slotRoot);
      assert.equal(box.isEmpty(), false, `${kind} @ t=${t.toFixed(2)}: bounding box must be non-empty`);
      assert.ok(
        box.min.y >= -0.04,
        `${kind} @ t=${t.toFixed(2)}: upright minY=${box.min.y.toFixed(4)}m must stay guard-aligned (>= -0.04m)`,
      );
      assert.ok(
        box.max.y >= 1.05 && box.max.y <= 1.48,
        `${kind} @ t=${t.toFixed(2)}: upright maxY=${box.max.y.toFixed(4)}m must cleanly wrap 1.2m blade ([1.05..1.48]m)`,
      );
    }

    // 2B. Proportional bladeLen scaling: bladeLen = 1.8 vs bladeLen = 0.8
    view.clear();
    view.setInfusion(`scale-short-${kind}`, kind, 0, 0, 0, { bladeLen: 0.8, swingSpeed: 0 });
    view.update(0.016, 1.2);
    const shortBox = computeVisibleWorldBox3(findSingleActiveSlot(view, kind));

    view.clear();
    view.setInfusion(`scale-long-${kind}`, kind, 0, 0, 0, { bladeLen: 1.8, swingSpeed: 0 });
    view.update(0.016, 1.2);
    const longBox = computeVisibleWorldBox3(findSingleActiveSlot(view, kind));

    const ratio = longBox.max.y / shortBox.max.y;
    assert.ok(
      shortBox.max.y > 0.65 && longBox.max.y > 1.55,
      `${kind}: unexpected bladeLen bounds (0.8m maxY=${shortBox.max.y.toFixed(3)}, 1.8m maxY=${longBox.max.y.toFixed(3)})`,
    );
    assert.ok(
      ratio >= 1.85,
      `${kind}: bladeLen=1.8 must scale maxY proportionally vs bladeLen=0.8 `
      + `(maxY_18=${longBox.max.y.toFixed(3)}, maxY_08=${shortBox.max.y.toFixed(3)}, ratio=${ratio.toFixed(3)} < 1.85)`,
    );

    // 2C. Matrix attachment: 90° Z rotation aligns local +Y blade cleanly along world -X
    view.clear();
    const targetPos = new THREE.Vector3(2.4, 1.15, -1.6);
    const rotZ90 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI * 0.5);
    const worldMat = new THREE.Matrix4().compose(targetPos, rotZ90, new THREE.Vector3(1, 1, 1));

    // Pass sentinel x/y/z (99, 99, 99) to verify opts.matrix cleanly overrides them
    view.setInfusion(`mat-${kind}`, kind, 99, 99, 99, {
      bladeLen: DEFAULT_BLADE_LEN,
      matrix: worldMat,
      swingSpeed: 0.25,
    });
    view.update(0.016, 1.2);

    const matRoot = findSingleActiveSlot(view, kind);
    assert.ok(
      matRoot.position.distanceTo(targetPos) < 1e-5,
      `${kind}: opts.matrix must decompose translation onto slot root (got ${matRoot.position.toArray().join(', ')})`,
    );
    assert.ok(
      Math.abs(matRoot.quaternion.dot(rotZ90)) > 1 - 1e-5,
      `${kind}: opts.matrix must decompose rotation quaternion onto slot root`,
    );

    const matBox = computeVisibleWorldBox3(matRoot);
    const matSize = new THREE.Vector3();
    matBox.getSize(matSize);
    assert.ok(
      matBox.max.x <= targetPos.x + 0.08 && matBox.min.x <= targetPos.x - 1.05,
      `${kind}: +90° Z matrix must orient 1.2m blade along -X from x=${targetPos.x} `
      + `(got x=[${matBox.min.x.toFixed(3)}, ${matBox.max.x.toFixed(3)}])`,
    );
    assert.ok(
      matSize.x > matSize.y * 1.4,
      `${kind}: rotated blade span along X (${matSize.x.toFixed(3)}m) must clearly exceed vertical Y span (${matSize.y.toFixed(3)}m)`,
    );
  }

  view.dispose();
  assert.equal(scene.children.length, 0);

  // 2D. Live kinetic motion across t = 0.0..2.0 (dt = 0.05) AND stronger kinetic/HDR response
  //     at swingSpeed = 1.0 vs swingSpeed = 0.0 on matched fresh views (identical phaseOffset)
  const dt = 0.05;
  const steps = 40; // t = 0.0 .. 2.0s

  for (const kind of WEAPON_INFUSION_KINDS) {
    const idleScene = new THREE.Scene();
    const idleView = new WeaponInfusionVfxView(idleScene);
    idleView.setInfusion(`kin-${kind}`, kind, 0, 0, 0, {
      bladeLen: DEFAULT_BLADE_LEN,
      swingSpeed: 0.0,
    });
    idleView.update(0, 0);

    const surgeScene = new THREE.Scene();
    const surgeView = new WeaponInfusionVfxView(surgeScene);
    surgeView.setInfusion(`kin-${kind}`, kind, 0, 0, 0, {
      bladeLen: DEFAULT_BLADE_LEN,
      swingSpeed: 1.0,
    });
    surgeView.update(0, 0);

    const idleRoot = findSingleActiveSlot(idleView, kind);
    const surgeRoot = findSingleActiveSlot(surgeView, kind);

    let prevIdle = captureSlotKineticMotion(idleRoot);
    let prevSurge = captureSlotKineticMotion(surgeRoot);
    let idleMotionTotal = 0;
    let surgeMotionTotal = 0;
    let idleHdrSum = sampleSlotHdrEnergy(idleRoot);
    let surgeHdrSum = sampleSlotHdrEnergy(surgeRoot);

    for (let s = 1; s <= steps; s++) {
      const t = +(s * dt).toFixed(4);
      idleView.update(dt, t);
      surgeView.update(dt, t);

      const curIdle = captureSlotKineticMotion(idleRoot);
      const curSurge = captureSlotKineticMotion(surgeRoot);
      idleMotionTotal += kineticStepDelta(prevIdle, curIdle);
      surgeMotionTotal += kineticStepDelta(prevSurge, curSurge);
      prevIdle = curIdle;
      prevSurge = curSurge;

      idleHdrSum += sampleSlotHdrEnergy(idleRoot);
      surgeHdrSum += sampleSlotHdrEnergy(surgeRoot);
    }

    const idleHdrMean = idleHdrSum / (steps + 1);
    const surgeHdrMean = surgeHdrSum / (steps + 1);

    assert.ok(
      idleMotionTotal > 0.05,
      `${kind}: idle infusion must exhibit measurable internal animation across t=0..2.0s (idleMotion=${idleMotionTotal.toFixed(4)})`,
    );
    assert.ok(
      surgeMotionTotal > 0.05,
      `${kind}: active combat infusion must exhibit measurable internal animation across t=0..2.0s (surgeMotion=${surgeMotionTotal.toFixed(4)})`,
    );
    assert.ok(
      surgeMotionTotal > idleMotionTotal + 1e-3 || surgeHdrMean > idleHdrMean + 1e-3,
      `${kind}: swingSpeed=1.0 must produce stronger kinetic or HDR response than swingSpeed=0.0 `
      + `(motion: surge=${surgeMotionTotal.toFixed(4)} vs idle=${idleMotionTotal.toFixed(4)}; `
      + `hdrMean: surge=${surgeHdrMean.toFixed(4)} vs idle=${idleHdrMean.toFixed(4)})`,
    );

    idleView.dispose();
    surgeView.dispose();
    assert.equal(idleScene.children.length, 0);
    assert.equal(surgeScene.children.length, 0);
  }
});

// ============================================================================
// Suite 3 — Zero-Allocation 16-Slot Pooling, setInfusion() + syncInfusions(),
//           Kind Switching, Oldest-Slot Recycling, clear(), & Idempotent dispose()
// ============================================================================

test('WeaponInfusionVfxView: Zero-Allocation 16-Slot Pooling, setInfusion() + syncInfusions(), Kind Switching, Oldest-Slot Recycling, clear(), & Idempotent dispose()', () => {
  const scene = new THREE.Scene();
  const view = new WeaponInfusionVfxView(scene);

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
    `expected ${TOTAL_POOL_SLOTS} pre-allocated pooled slot roots (${WEAPON_INFUSION_KINDS.length}x${POOL_PER_KIND})`,
  );
  assert.ok(
    baseline.meshCount >= TOTAL_POOL_SLOTS * 10,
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

  // 3A. setInfusion for 6 unique ids of the same kind caps activeCount() at POOL_PER_KIND (4) & recycles oldest slots
  const sameKindSlotIds: number[] = [];
  for (let i = 0; i < 6; i++) {
    const slotId = view.setInfusion(`ember-${i}`, 'ember_edge', i * 1.5, 0.5, 0, {
      bladeLen: 1.1 + i * 0.08,
      swingSpeed: i * 0.18,
      colorHex: i === 5 ? 0xffffff : undefined,
    });
    assert.ok(slotId >= 0, `setInfusion #${i} must return valid slot id`);
    sameKindSlotIds.push(slotId);
  }
  assert.equal(
    view.activeCount(),
    POOL_PER_KIND,
    `setInfusion for 6 unique ember_edge ids must cap activeCount() at ${POOL_PER_KIND}`,
  );
  assert.equal(sameKindSlotIds[4], sameKindSlotIds[0], '5th unique id must recycle oldest slot (slot 0)');
  assert.equal(sameKindSlotIds[5], sameKindSlotIds[1], '6th unique id must recycle second-oldest slot (slot 1)');

  // Kind switching via setInfusion on an existing active id deactivates old kind slot and activates new kind slot
  const switchedId = view.setInfusion('ember-5', 'void_eclipse', 2.0, 0.6, -0.8, {
    bladeLen: 1.4,
    swingSpeed: 0.9,
  });
  assert.ok(switchedId >= 0, 'kind-switched setInfusion must return valid slot id');
  assert.notEqual(switchedId, sameKindSlotIds[5], 'switching kind must allocate from target kind pool');
  assert.equal(view.activeCount(), POOL_PER_KIND, 'switching kind on existing id must preserve exact activeCount()');
  assert.equal(
    getSlotRoot(view, 'ember_edge', 1).visible,
    false,
    'old ember_edge slot must hide when id switches to void_eclipse',
  );
  assert.equal(
    getSlotRoot(view, 'void_eclipse', 0).visible,
    true,
    'new void_eclipse slot must become visible after kind switch',
  );

  for (let step = 0; step < 5; step++) {
    view.update(0.05, 0.2 + step * 0.05);
    assertAllTransformsFinite(view.group, `setInfusion recycle/switch update ${step}`);
    assertMaterialsAndHdrAudit(view.group, `setInfusion recycle/switch update ${step}`);
  }
  assertZeroAllocations('after 6 same-kind setInfusion + kind switch + updates');

  // 3B. clear() hides all infusions and resets activeCount() to 0
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `clear() must hide slot root "${child.name}"`);
  }
  assertZeroAllocations('after clear()');

  // 3C. syncInfusions(entries, dt, time):
  //     4 infusions -> activeCount() === 4 -> update coords/bladeLen/swingSpeed/kind in-place -> omit 2 -> activeCount() === 2
  const initialFour: WeaponInfusionEntry[] = [
    { id: 'wpn-0', kind: 'ember_edge', x: -3.0, y: 0.55, z: 0, bladeLen: 1.2, swingSpeed: 0.1 },
    { id: 'wpn-1', kind: 'frost_rime', x: -1.0, y: 0.55, z: 0, bladeLen: 1.2, swingSpeed: 0.3 },
    { id: 'wpn-2', kind: 'storm_arc', x: 1.0, y: 0.55, z: 0, bladeLen: 1.2, swingSpeed: 0.5 },
    { id: 'wpn-3', kind: 'void_eclipse', x: 3.0, y: 0.55, z: 0, bladeLen: 1.2, swingSpeed: 0.8, colorHex: 0xffffff },
  ];

  view.syncInfusions(initialFour, 0.05, 1.0);
  assert.equal(view.activeCount(), 4, 'syncInfusions with 4 entries must activate 4 slots');
  assertZeroAllocations('after initial 4-entry syncInfusions');

  // In-place update: move positions, adjust bladeLen/swingSpeed, and switch wpn-2 from storm_arc -> ember_edge
  const updatedFour: WeaponInfusionEntry[] = [
    { id: 'wpn-0', kind: 'ember_edge', x: -2.4, y: 0.65, z: 0.7, bladeLen: 1.5, swingSpeed: 0.95, rotZ: -0.14 },
    { id: 'wpn-1', kind: 'frost_rime', x: -0.6, y: 0.65, z: 0.7, bladeLen: 1.35, swingSpeed: 0.85, rotZ: -0.14 },
    { id: 'wpn-2', kind: 'ember_edge', x: 1.4, y: 0.65, z: 0.7, bladeLen: 1.15, swingSpeed: 0.75, rotZ: -0.14 },
    { id: 'wpn-3', kind: 'void_eclipse', x: 3.2, y: 0.65, z: 0.7, bladeLen: 1.6, swingSpeed: 1.0, colorHex: 0xffffff },
  ];

  view.syncInfusions(updatedFour, 0.05, 1.35);
  assert.equal(view.activeCount(), 4, 'in-place update + kind switch via syncInfusions must keep activeCount() === 4');
  assertZeroAllocations('after syncInfusions in-place coords/bladeLen/swingSpeed/kind updates');
  assertMaterialsAndHdrAudit(view.group, 'syncInfusions in-place active state');

  const ember0 = getSlotRoot(view, 'ember_edge', 0);
  assert.equal(ember0.visible, true, 'wpn-0 ember_edge slot 0 must stay visible');
  assert.ok(
    Math.abs(ember0.position.x - (-2.4)) < 1e-5
    && Math.abs(ember0.position.y - 0.65) < 1e-5
    && Math.abs(ember0.position.z - 0.7) < 1e-5,
    'wpn-0 coordinates must update in-place',
  );
  assert.equal(
    getSlotRoot(view, 'storm_arc', 0).visible,
    false,
    'wpn-2 old storm_arc slot must hide after kind switch',
  );
  assert.equal(
    getSlotRoot(view, 'ember_edge', 1).visible,
    true,
    'wpn-2 switched ember_edge slot 1 must become visible',
  );

  // Omit 2 entries -> activeCount() drops cleanly to 2
  const retainedTwo: WeaponInfusionEntry[] = [
    updatedFour[0],
    updatedFour[3],
  ];
  view.syncInfusions(retainedTwo, 0.05, 1.60);
  assert.equal(view.activeCount(), 2, 'omitting 2 entries from syncInfusions must drop activeCount() cleanly to 2');
  assert.equal(getSlotRoot(view, 'ember_edge', 0).visible, true, 'retained wpn-0 must stay visible');
  assert.equal(getSlotRoot(view, 'void_eclipse', 0).visible, true, 'retained wpn-3 must stay visible');
  assert.equal(getSlotRoot(view, 'frost_rime', 0).visible, false, 'omitted wpn-1 must hide');
  assert.equal(getSlotRoot(view, 'ember_edge', 1).visible, false, 'omitted wpn-2 must hide');
  assertZeroAllocations('after syncInfusions omitting 2 entries');

  // Verify clear() again hides synced infusions cleanly
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `clear() must hide slot root "${child.name}"`);
  }

  // 3D. Instrument dispose() on every baseline GPU resource to verify single-pass disposal & idempotent double dispose()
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

  // Post-dispose setInfusion() / syncInfusions() / update() are safe no-ops
  assert.equal(
    view.setInfusion('post-dispose', 'ember_edge', 0, 0, 0),
    -1,
    'setInfusion() after dispose() must return -1',
  );
  assert.equal(
    view.setInfusion('post-dispose-2', 'void_eclipse', 1, 0.5, 2, { colorHex: 0xffffff, swingSpeed: 1 }),
    -1,
    'setInfusion() with colorHex after dispose() must return -1',
  );
  assert.doesNotThrow(() => view.syncInfusions(retainedTwo, 0.05, 2.0), 'syncInfusions() after dispose() must not throw');
  assert.doesNotThrow(() => view.update(0.05, 2.1), 'update() after dispose() must not throw');
  assert.equal(view.activeCount(), 0, 'activeCount() stays 0 after post-dispose calls');
  assert.equal(scene.children.length, 0, 'scene.children stays empty after post-dispose calls');
});

// ============================================================================
// Suite 4 — AX3/AY3 Fit, Clearance & Vertex-Color Regression Audit
// ============================================================================

test('WeaponInfusionVfxView: Regression Audit (maxVertColor <= 0.96, void_eclipse sliver clearance @ swingSpeed 0.45 & 1.0, ember_edge tip maxY >= 1.24, solid ricasso collars)', () => {
  const scene = new THREE.Scene();
  const view = new WeaponInfusionVfxView(scene);

  // 4A. maxVertColor <= 0.96 across all 4 infusions (eliminating frost_rime 1.184 overshoot)
  for (let i = 0; i < WEAPON_INFUSION_KINDS.length; i++) {
    const kind = WEAPON_INFUSION_KINDS[i];
    view.setInfusion(`vcol-${kind}`, kind, i * 2.5, 0, 0, {
      bladeLen: DEFAULT_BLADE_LEN,
      swingSpeed: 0.45,
    });
  }
  view.update(0.016, 1.2);

  for (const kind of WEAPON_INFUSION_KINDS) {
    const slotRoot = findSingleActiveSlot(view, kind);
    let maxVertColor = 0;
    slotRoot.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const colAttr = obj.geometry.attributes.color as THREE.BufferAttribute | undefined;
      if (!colAttr) return;
      for (let i = 0; i < colAttr.count; i++) {
        maxVertColor = Math.max(maxVertColor, colAttr.getX(i), colAttr.getY(i), colAttr.getZ(i));
      }
    });
    assert.ok(
      maxVertColor > 0.05 && maxVertColor <= 0.96,
      `${kind}: maxVertColor=${maxVertColor.toFixed(4)} must stay strictly in (0.05..0.96]`,
    );
  }

  // 4B. Solid ricasso-hugging guard collars on storm_arc & void_eclipse (no wide-gap open tube)
  for (const [kind, collarName] of [
    ['storm_arc', 'sv_storm_guardRing'],
    ['void_eclipse', 'sv_void_guardRing'],
  ] as const) {
    const slotRoot = findSingleActiveSlot(view, kind);
    const collar = slotRoot.getObjectByName(collarName);
    assert.ok(collar, `${kind}: missing guard collar group "${collarName}"`);
    let minInnerAbsX = Infinity;
    let minInnerAbsZ = Infinity;
    collar.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const pos = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
      if (!pos) return;
      for (let i = 0; i < pos.count; i++) {
        const ax = Math.abs(pos.getX(i));
        const az = Math.abs(pos.getZ(i));
        if (ax > 0.04 && az < 0.01) minInnerAbsX = Math.min(minInnerAbsX, ax);
        if (az > 0.015 && ax < 0.01) minInnerAbsZ = Math.min(minInnerAbsZ, az);
      }
    });
    assert.ok(
      minInnerAbsX <= 0.060 && minInnerAbsZ <= 0.026,
      `${kind}: guard collar must hug ricasso solidly (innerAbsX=${minInnerAbsX.toFixed(4)}, innerAbsZ=${minInnerAbsZ.toFixed(4)})`,
    );
  }

  // 4C. void_eclipse orbiting rune slivers maintain strictly positive radial clearance outside
  //     the spatial-tear sawtooth sheath at swingSpeed = 0.45 and 1.0 across a full orbit sweep
  const vTmp = new THREE.Vector3();
  for (const swingSpeed of [0.45, 1.0]) {
    view.clear();
    view.setInfusion('void-clearance', 'void_eclipse', 0, 0, 0, {
      bladeLen: DEFAULT_BLADE_LEN,
      swingSpeed,
    });
    const slotRoot = findSingleActiveSlot(view, 'void_eclipse');
    const tearSheath = slotRoot.getObjectByName('sv_void_tearSheath');
    assert.ok(tearSheath, 'void_eclipse: missing sv_void_tearSheath');

    const slivers: THREE.Object3D[] = [];
    for (let i = 0; i < 5; i++) {
      const sliver = slotRoot.getObjectByName(`sv_void_sliver_${i}`);
      assert.ok(sliver, `void_eclipse: missing sv_void_sliver_${i}`);
      slivers.push(sliver);
    }

    const sheathMeshes = collectMeshes(tearSheath);
    let worstClearance = Infinity;

    for (let step = 0; step <= 80; step++) {
      const t = +(step * 0.05).toFixed(4);
      view.update(0.05, t);
      slotRoot.updateMatrixWorld(true);

      // Collect all world-space sheath vertices for exact per-Y-slice tooth envelope
      const sheathPts: Array<[number, number, number]> = [];
      for (const mesh of sheathMeshes) {
        const pos = mesh.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          vTmp.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
          sheathPts.push([vTmp.x, vTmp.y, vTmp.z]);
        }
      }

      for (let s = 0; s < slivers.length; s++) {
        const sliver = slivers[s];
        const sliverBox = computeVisibleWorldBox3(sliver);
        const yLo = sliverBox.min.y - 0.02;
        const yHi = sliverBox.max.y + 0.02;

        let sliceMaxAbsX = 0;
        let sliceMaxAbsZ = 0;
        for (let p = 0; p < sheathPts.length; p++) {
          const [px, py, pz] = sheathPts[p];
          if (py >= yLo && py <= yHi) {
            const ax = Math.abs(px);
            const az = Math.abs(pz);
            if (ax > sliceMaxAbsX) sliceMaxAbsX = ax;
            if (az > sliceMaxAbsZ) sliceMaxAbsZ = az;
          }
        }

        // Exact Euclidean XZ clearance from every sliver vertex to the sheath slice's XZ AABB
        const sliverMeshes = collectMeshes(sliver);
        for (const mesh of sliverMeshes) {
          const pos = mesh.geometry.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < pos.count; i++) {
            vTmp.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
            const dx = Math.max(0, Math.abs(vTmp.x) - sliceMaxAbsX);
            const dz = Math.max(0, Math.abs(vTmp.z) - sliceMaxAbsZ);
            const clearance = Math.hypot(dx, dz);
            if (clearance < worstClearance) worstClearance = clearance;
            assert.ok(
              clearance > 0,
              `void_eclipse (swingSpeed=${swingSpeed}, t=${t}): sliver_${s} collided with spatial-tear sheath `
              + `(vert=(${vTmp.x.toFixed(4)}, ${vTmp.y.toFixed(4)}, ${vTmp.z.toFixed(4)}), `
              + `sheathSliceMax=(${sliceMaxAbsX.toFixed(4)}, ${sliceMaxAbsZ.toFixed(4)}), clearance=${clearance.toFixed(4)})`,
            );
          }
        }
      }
    }

    assert.ok(
      worstClearance > 0.004,
      `void_eclipse (swingSpeed=${swingSpeed}): minimum sliver-to-sheath radial clearance (${worstClearance.toFixed(4)}m) must be > 0.004m`,
    );
  }

  // 4D. ember_edge cleanly crowns the 1.2m blade tip with maxY >= 1.24 across idle & combat surge
  for (const swingSpeed of [0.0, 0.45, 1.0]) {
    view.clear();
    view.setInfusion('ember-tip', 'ember_edge', 0, 0, 0, {
      bladeLen: DEFAULT_BLADE_LEN,
      swingSpeed,
    });
    const slotRoot = findSingleActiveSlot(view, 'ember_edge');
    for (const t of [0.0, 0.35, 0.8, 1.2, 1.65, 2.0]) {
      view.update(0.05, t);
      const box = computeVisibleWorldBox3(slotRoot);
      assert.ok(
        box.max.y >= 1.24 && box.max.y <= 1.48,
        `ember_edge (swingSpeed=${swingSpeed}, t=${t}): maxY=${box.max.y.toFixed(4)}m must cleanly crown the 1.2m blade tip ([1.24..1.48]m)`,
      );
    }
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});
