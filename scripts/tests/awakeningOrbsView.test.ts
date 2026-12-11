// Milestone B20: Unit tests for Pooled, Zero-Allocation Sculpted 3D Boss-Arena Awakening Orbs,
// Soul-Shard Pickups & Resonance Nodes (`src/render/awakeningOrbsView.ts`).
// 1. Static & Runtime AAA Craft Audit (zero BoxGeometry/BoxBufferGeometry, zero AdditiveBlending,
//    NormalBlending + Math.pow(..., 2.2) sRGB-to-linear decoding, srgbHexToLinear accuracy,
//    >= 10 visible meshes, >= 300 tris, non-zero finite bounds, both non-empty orb_floorSigil_*
//    and orb_body_* groups per kind, strict NormalBlending & HDR <= 1.8001 across idle,
//    full proximity resonance, and bright custom colorHex: 0xffffff)
// 2. Grounded Floor Sigil (minY >= 0.005, maxY <= 0.12), Floating Orb Clearance
//    (orbBody minY >= 0.35m across t = 0..2.4s), & Proximity-Reactive Spin-Up + Magnetic Pull
//    (setHeroPosition(0, 1.0, 1.4) pulls orbBody toward +Z > 0.05 while floorSigil stays anchored
//    at (0, 0, 0), and produces strictly larger cumulative rotation/motion delta than idle)
// 3. Zero-Allocation 24-Slot Pooling, setOrb() + syncOrbs(), Kind Switching, Oldest-Slot
//    Recycling, clear(), & Idempotent dispose()
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  AWAKENING_ORB_KINDS,
  AWAKENING_ORB_MAX_HDR,
  AWAKENING_ORB_SPECS,
  AwakeningOrbsView,
  srgbHexToLinear,
  type AwakeningOrbEntry,
  type AwakeningOrbKind,
  type AwakeningOrbSpec,
} from '../../src/render/awakeningOrbsView';

const EXPECTED_KINDS: readonly AwakeningOrbKind[] = [
  'vitality_ember_orb',
  'stamina_gale_orb',
  'posture_gold_orb',
  'nightlord_soul_shard',
];

const POOL_PER_KIND = 6;
const TOTAL_POOL_SLOTS = EXPECTED_KINDS.length * POOL_PER_KIND;
const HDR_LIMIT = AWAKENING_ORB_MAX_HDR + 1e-4;
const FLOOR_SIGIL_MIN_Y = 0.005;
const FLOOR_SIGIL_MAX_Y = 0.12;
const ORB_BODY_MIN_Y = 0.35;

const SPEC_BY_KIND = new Map<AwakeningOrbKind, AwakeningOrbSpec>(
  AWAKENING_ORB_SPECS.map((s) => [s.key, s]),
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

function getSlotRoot(view: AwakeningOrbsView, kind: AwakeningOrbKind, slotIndex = 0): THREE.Group {
  const root = view.group.getObjectByName(`awakening_orb_${kind}_${slotIndex}`);
  assert.ok(root instanceof THREE.Group, `missing pooled slot root "awakening_orb_${kind}_${slotIndex}"`);
  return root;
}

function findSingleActiveSlot(view: AwakeningOrbsView, kind: AwakeningOrbKind): THREE.Group {
  const prefix = `awakening_orb_${kind}_`;
  const active: THREE.Group[] = [];
  for (const child of view.group.children) {
    if (child instanceof THREE.Group && child.name.startsWith(prefix) && child.visible) {
      active.push(child);
    }
  }
  assert.equal(active.length, 1, `expected exactly 1 active slot for "${kind}" (found ${active.length})`);
  return active[0];
}

function getSlotSubgroups(slotRoot: THREE.Group, kind: AwakeningOrbKind): {
  floorSigil: THREE.Group;
  orbBody: THREE.Group;
} {
  const idx = slotRoot.name.slice(slotRoot.name.lastIndexOf('_') + 1);
  const floorSigil = slotRoot.getObjectByName(`orb_floorSigil_${kind}_${idx}`);
  const orbBody = slotRoot.getObjectByName(`orb_body_${kind}_${idx}`);
  assert.ok(
    floorSigil instanceof THREE.Group,
    `missing floor sigil subgroup "orb_floorSigil_${kind}_${idx}" inside "${slotRoot.name}"`,
  );
  assert.ok(
    orbBody instanceof THREE.Group,
    `missing floating body subgroup "orb_body_${kind}_${idx}" inside "${slotRoot.name}"`,
  );
  return { floorSigil, orbBody };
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

interface SpinMotionSnapshot {
  readonly angles: number[];
  readonly linear: number[];
}

/**
 * Captures angular (rotations of orbBody, floorSigil, and all descendants) and internal
 * linear motion (descendant positions/scales & instanced matrices, excluding orbBody's own
 * magnetic pull translation) so spin-up acceleration is measured cleanly across dt steps.
 */
function captureOrbSpinMotion(slotRoot: THREE.Group, orbBody: THREE.Group, floorSigil: THREE.Group): SpinMotionSnapshot {
  const angles: number[] = [];
  const linear: number[] = [];
  slotRoot.traverse((obj) => {
    if (obj === slotRoot) return;
    angles.push(obj.rotation.x, obj.rotation.y, obj.rotation.z);
    if (obj !== orbBody && obj !== floorSigil) {
      linear.push(
        obj.position.x, obj.position.y, obj.position.z,
        obj.scale.x, obj.scale.y, obj.scale.z,
      );
    } else {
      linear.push(obj.scale.x, obj.scale.y, obj.scale.z);
    }
    if (obj instanceof THREE.InstancedMesh) {
      for (let inst = 0; inst < obj.count; inst++) {
        obj.getMatrixAt(inst, _tmpInstMat);
        for (let e = 0; e < 16; e++) linear.push(_tmpInstMat.elements[e]);
      }
    }
  });
  return { angles, linear };
}

function spinMotionStepDelta(a: SpinMotionSnapshot, b: SpinMotionSnapshot): number {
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

test('AwakeningOrbsView: Static & Runtime AAA Craft Audit (all 4 kinds, sRGB->linear, zero BoxGeometry/AdditiveBlending, dual floorSigil+orbBody, HDR <= 1.80)', () => {
  // 1A. Static source audit on src/render/awakeningOrbsView.ts
  const srcPath = path.resolve(process.cwd(), 'src/render/awakeningOrbsView.ts');
  const srcText = fs.readFileSync(srcPath, 'utf8');
  const codeOnly = srcText
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

  assert.equal(/\bBoxGeometry\b/.test(codeOnly), false, 'awakeningOrbsView.ts must contain ZERO literal BoxGeometry');
  assert.equal(/\bBoxBufferGeometry\b/.test(codeOnly), false, 'awakeningOrbsView.ts must contain ZERO literal BoxBufferGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(codeOnly), false, 'awakeningOrbsView.ts must contain ZERO literal AdditiveBlending');
  assert.match(
    codeOnly,
    /\bNormalBlending\b/,
    'awakeningOrbsView.ts must explicitly configure THREE.NormalBlending',
  );
  assert.match(
    codeOnly,
    /Math\.pow\(.+?,\s*2\.2\)/,
    'awakeningOrbsView.ts must perform Math.pow(..., 2.2) sRGB-to-linear decoding',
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
    [...AWAKENING_ORB_KINDS],
    [...EXPECTED_KINDS],
    'AWAKENING_ORB_KINDS must contain the exact 4 awakening orb & soul-shard kinds',
  );
  assert.equal(AWAKENING_ORB_MAX_HDR, 1.8, 'AWAKENING_ORB_MAX_HDR must equal 1.8');
  assert.equal(AWAKENING_ORB_SPECS.length, 4, 'AWAKENING_ORB_SPECS must contain all 4 specs');
  assert.deepEqual(
    AWAKENING_ORB_SPECS.map((s) => s.key),
    [...EXPECTED_KINDS],
    'AWAKENING_ORB_SPECS keys must match AWAKENING_ORB_KINDS',
  );
  for (const spec of AWAKENING_ORB_SPECS) {
    assert.ok(SPEC_BY_KIND.get(spec.key) === spec, `${spec.key}: spec map consistency`);
    assert.ok(spec.label.length > 0, `${spec.key}: spec.label must be non-empty`);
    assert.ok(spec.hoverHeight >= 0.60 && spec.hoverHeight <= 1.20, `${spec.key}: hoverHeight=${spec.hoverHeight} out of expected range`);
    for (const ch of [...spec.primaryHdr, ...spec.secondaryHdr, ...spec.darkCoreRgb]) {
      assert.ok(
        Number.isFinite(ch) && ch >= 0 && ch <= HDR_LIMIT,
        `${spec.key}: spec color channel ${ch} must stay in [0..${HDR_LIMIT}]`,
      );
    }
  }

  // 1D. Runtime sculpted geometry & material audit across all 4 kinds
  const scene = new THREE.Scene();
  const view = new AwakeningOrbsView(scene);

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

  // Place all 4 kinds via setOrb & advance update(0.016, 1.2)
  for (let i = 0; i < AWAKENING_ORB_KINDS.length; i++) {
    const kind = AWAKENING_ORB_KINDS[i];
    const slotId = view.setOrb(`audit-${kind}`, kind, i * 3.0, 0, 0, {
      scale: 1.0,
      proximity: 0,
    });
    assert.ok(slotId >= 0, `setOrb(${kind}) must return valid slot id`);
  }
  assert.equal(view.activeCount(), 4, 'all 4 awakening orb kinds must be active');
  view.update(0.016, 1.2);

  for (const kind of AWAKENING_ORB_KINDS) {
    const slotRoot = findSingleActiveSlot(view, kind);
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

    const fullBox = computeVisibleWorldBox3(slotRoot);
    const fullSize = new THREE.Vector3();
    fullBox.getSize(fullSize);
    assert.equal(fullBox.isEmpty(), false, `${kind}: bounding box must be non-empty`);
    assert.ok(
      Number.isFinite(fullSize.x) && Number.isFinite(fullSize.y) && Number.isFinite(fullSize.z)
      && fullSize.x > 0.1 && fullSize.y > 0.4 && fullSize.z > 0.1,
      `${kind}: bounding box must be non-zero & finite (size=${fullSize.x.toFixed(3)}x${fullSize.y.toFixed(3)}x${fullSize.z.toFixed(3)})`,
    );

    // Verify BOTH non-empty orb_floorSigil_* and orb_body_* subgroups
    const { floorSigil, orbBody } = getSlotSubgroups(slotRoot, kind);
    const floorMeshes = collectVisibleMeshes(floorSigil);
    const bodyMeshes = collectVisibleMeshes(orbBody);
    assert.ok(floorMeshes.length >= 1, `${kind}: orb_floorSigil_* must contain visible sculpted geometry`);
    assert.ok(bodyMeshes.length >= 4, `${kind}: orb_body_* must contain visible sculpted crystal/relic geometry (got ${bodyMeshes.length})`);

    const floorBox = computeVisibleWorldBox3(floorSigil);
    const bodyBox = computeVisibleWorldBox3(orbBody);
    assert.equal(floorBox.isEmpty(), false, `${kind}: orb_floorSigil_* bounding box must be non-empty`);
    assert.equal(bodyBox.isEmpty(), false, `${kind}: orb_body_* bounding box must be non-empty`);
  }

  // Audit EVERY material & vertex color attribute across idle (0), full proximity resonance (1),
  // and bright custom colorHex: 0xffffff (both idle and full proximity)
  const auditModes: Array<{ label: string; proximity: number; colorHex: number | undefined }> = [
    { label: 'idle (proximity=0)', proximity: 0, colorHex: undefined },
    { label: 'full resonance (proximity=1)', proximity: 1, colorHex: undefined },
    { label: 'bright white custom colorHex=0xffffff (idle)', proximity: 0, colorHex: 0xffffff },
    { label: 'bright white custom colorHex=0xffffff (proximity=1)', proximity: 1, colorHex: 0xffffff },
  ];

  for (const mode of auditModes) {
    view.clear();
    for (let i = 0; i < AWAKENING_ORB_KINDS.length; i++) {
      const kind = AWAKENING_ORB_KINDS[i];
      view.setOrb(`hdr-${kind}`, kind, i * 3.0, 0, 0, {
        scale: 1.0,
        proximity: mode.proximity,
        pullTargetX: i * 3.0,
        pullTargetY: 1.0,
        pullTargetZ: 1.4,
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
// Suite 2 — Grounded Floor Sigil, Floating Orb Clearance, & Proximity Spin-Up
//           + Magnetic Pull
// ============================================================================

test('AwakeningOrbsView: Grounded Floor Sigil (minY >= 0.005), Floating Orb Clearance (orbBody minY >= 0.35m), & Proximity-Reactive Spin-Up + Magnetic Pull', () => {
  const sampleSteps = 24; // t = 0.0 .. 2.4s in 0.10s steps

  // 2A. Verify floorSigil grounding & orbBody floating clearance across t = 0..2.4s
  //     for BOTH idle (proximity = 0) and full resonance (proximity = 1)
  const clearanceScene = new THREE.Scene();
  const clearanceView = new AwakeningOrbsView(clearanceScene);

  for (const kind of AWAKENING_ORB_KINDS) {
    for (const proximity of [0, 1] as const) {
      const modeLabel = proximity === 0 ? 'idle(0)' : 'resonant(1)';
      clearanceView.clear();
      clearanceView.clearHeroPosition();
      const slotId = clearanceView.setOrb(`clr-${kind}`, kind, 0, 0, 0, {
        scale: 1.0,
        proximity,
        pullTargetX: 0,
        pullTargetY: 1.0,
        pullTargetZ: 1.4,
      });
      assert.ok(slotId >= 0, `${kind} (${modeLabel}): setOrb must return valid slot id`);

      const slotRoot = findSingleActiveSlot(clearanceView, kind);
      const { floorSigil, orbBody } = getSlotSubgroups(slotRoot, kind);

      for (let step = 0; step <= sampleSteps; step++) {
        const dt = step === 0 ? 0.0 : 0.1;
        const t = +(step * 0.1).toFixed(3);
        clearanceView.update(dt, t);
        assertAllTransformsFinite(slotRoot, `${kind} ${modeLabel} @ t=${t.toFixed(2)}`);

        const floorBox = computeVisibleWorldBox3(floorSigil);
        assert.equal(floorBox.isEmpty(), false, `${kind} ${modeLabel} @ t=${t.toFixed(2)}: floorSigil must be non-empty`);
        assert.ok(
          floorBox.min.y >= FLOOR_SIGIL_MIN_Y && floorBox.max.y <= FLOOR_SIGIL_MAX_Y,
          `${kind} ${modeLabel} @ t=${t.toFixed(2)}: floorSigil world Y [${floorBox.min.y.toFixed(4)}, ${floorBox.max.y.toFixed(4)}] `
          + `must sit cleanly in [${FLOOR_SIGIL_MIN_Y}, ${FLOOR_SIGIL_MAX_Y}]m`,
        );

        const bodyBox = computeVisibleWorldBox3(orbBody);
        assert.equal(bodyBox.isEmpty(), false, `${kind} ${modeLabel} @ t=${t.toFixed(2)}: orbBody must be non-empty`);
        assert.ok(
          bodyBox.min.y >= ORB_BODY_MIN_Y,
          `${kind} ${modeLabel} @ t=${t.toFixed(2)}: orbBody world minY=${bodyBox.min.y.toFixed(4)}m must float cleanly >= ${ORB_BODY_MIN_Y}m`,
        );

        assert.ok(
          Math.abs(floorSigil.position.x) < 1e-6
          && Math.abs(floorSigil.position.y) < 1e-6
          && Math.abs(floorSigil.position.z) < 1e-6,
          `${kind} ${modeLabel} @ t=${t.toFixed(2)}: floorSigil must remain anchored at (0, 0, 0)`,
        );
      }
    }
  }
  clearanceView.dispose();
  assert.equal(clearanceScene.children.length, 0);

  // 2B. Compare idle (proximity = 0) vs heroic proximity via setHeroPosition(0, 1.0, 1.4)
  //     on matched fresh views so initial phaseOffset & spinPhase are 100% identical
  const spinDt = 0.04;
  const spinSteps = 25; // 1.0s comparison window

  for (const kind of AWAKENING_ORB_KINDS) {
    const idleScene = new THREE.Scene();
    const idleView = new AwakeningOrbsView(idleScene);
    idleView.clearHeroPosition();
    idleView.setOrb(`cmp-${kind}`, kind, 0, 0, 0, { scale: 1.0, proximity: 0 });
    idleView.update(0, 0);

    const proxScene = new THREE.Scene();
    const proxView = new AwakeningOrbsView(proxScene);
    proxView.setHeroPosition(0, 1.0, 1.4); // within 3.2m default pickup range
    proxView.setOrb(`cmp-${kind}`, kind, 0, 0, 0, { scale: 1.0 });
    proxView.update(0, 0);

    const idleRoot = findSingleActiveSlot(idleView, kind);
    const { floorSigil: idleFloor, orbBody: idleBody } = getSlotSubgroups(idleRoot, kind);

    const proxRoot = findSingleActiveSlot(proxView, kind);
    const { floorSigil: proxFloor, orbBody: proxBody } = getSlotSubgroups(proxRoot, kind);

    let prevIdle = captureOrbSpinMotion(idleRoot, idleBody, idleFloor);
    let prevProx = captureOrbSpinMotion(proxRoot, proxBody, proxFloor);
    let idleMotionTotal = 0;
    let proxMotionTotal = 0;

    for (let s = 1; s <= spinSteps; s++) {
      const t = +(s * spinDt).toFixed(4);
      idleView.update(spinDt, t);
      proxView.update(spinDt, t);

      const curIdle = captureOrbSpinMotion(idleRoot, idleBody, idleFloor);
      const curProx = captureOrbSpinMotion(proxRoot, proxBody, proxFloor);
      idleMotionTotal += spinMotionStepDelta(prevIdle, curIdle);
      proxMotionTotal += spinMotionStepDelta(prevProx, curProx);
      prevIdle = curIdle;
      prevProx = curProx;

      // Magnetic pull verification: orbBody shifts cleanly toward +Z while floorSigil stays anchored
      assert.ok(
        proxBody.position.z > 0.05,
        `${kind} @ t=${t.toFixed(2)}: heroic proximity at (0, 1.0, 1.4) must pull orbBody toward +Z > 0.05 (got ${proxBody.position.z.toFixed(4)})`,
      );
      assert.ok(
        Math.abs(idleBody.position.z) < 1e-4,
        `${kind} @ t=${t.toFixed(2)}: idle orbBody must not drift in Z (got ${idleBody.position.z.toFixed(5)})`,
      );
      assert.ok(
        Math.abs(proxFloor.position.x) < 1e-6
        && Math.abs(proxFloor.position.y) < 1e-6
        && Math.abs(proxFloor.position.z) < 1e-6,
        `${kind} @ t=${t.toFixed(2)}: floorSigil must stay anchored at (0, 0, 0) during magnetic pull`,
      );
    }

    assert.ok(
      idleMotionTotal > 0.05,
      `${kind}: idle orb must exhibit live hover/spin animation (idleMotionTotal=${idleMotionTotal.toFixed(4)})`,
    );
    assert.ok(
      proxMotionTotal > idleMotionTotal,
      `${kind}: proximity-reactive spin-up must produce strictly larger cumulative rotation/motion delta than idle `
      + `(prox=${proxMotionTotal.toFixed(4)} vs idle=${idleMotionTotal.toFixed(4)})`,
    );

    // Clearing hero position must smoothly release magnetic pull back toward (0, *, 0)
    proxView.clearHeroPosition();
    for (let s = 1; s <= 25; s++) {
      proxView.update(0.05, 1.0 + s * 0.05);
    }
    assert.ok(
      Math.abs(proxBody.position.z) < 0.02,
      `${kind}: clearHeroPosition() must release magnetic Z pull back toward 0 (got ${proxBody.position.z.toFixed(4)})`,
    );

    idleView.dispose();
    proxView.dispose();
  }
});

// ============================================================================
// Suite 3 — Zero-Allocation 24-Slot Pooling, setOrb() + syncOrbs(),
//           Kind Switching, Oldest-Slot Recycling, clear(), & Idempotent dispose()
// ============================================================================

test('AwakeningOrbsView: Zero-Allocation 24-Slot Pooling, setOrb() + syncOrbs(), Kind Switching, Oldest-Slot Recycling, clear(), & Idempotent dispose()', () => {
  const scene = new THREE.Scene();
  const view = new AwakeningOrbsView(scene);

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
    `expected ${TOTAL_POOL_SLOTS} pre-allocated pooled slot roots (${AWAKENING_ORB_KINDS.length}x${POOL_PER_KIND})`,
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

  // 3A. setOrb for 8 unique ids of the same kind caps activeCount() at POOL_PER_KIND (6) & recycles oldest slots
  const sameKindSlotIds: number[] = [];
  for (let i = 0; i < 8; i++) {
    const slotId = view.setOrb(`vit-${i}`, 'vitality_ember_orb', i * 2.0, 0, 0, {
      scale: 1.0,
      proximity: i * 0.12,
      colorHex: i === 7 ? 0xffffff : undefined,
    });
    assert.ok(slotId >= 0, `setOrb #${i} must return valid slot id`);
    sameKindSlotIds.push(slotId);
  }
  assert.equal(
    view.activeCount(),
    POOL_PER_KIND,
    `setOrb for 8 unique vitality_ember_orb ids must cap activeCount() at ${POOL_PER_KIND}`,
  );
  assert.equal(sameKindSlotIds[6], sameKindSlotIds[0], '7th unique id must recycle oldest slot (slot 0)');
  assert.equal(sameKindSlotIds[7], sameKindSlotIds[1], '8th unique id must recycle second-oldest slot (slot 1)');

  // Kind switching via setOrb on an existing active id deactivates old kind slot and activates new kind slot
  const switchedId = view.setOrb('vit-7', 'nightlord_soul_shard', 2.0, 0, -1.0, {
    proximity: 0.9,
  });
  assert.ok(switchedId >= 0, 'kind-switched setOrb must return valid slot id');
  assert.notEqual(switchedId, sameKindSlotIds[7], 'switching kind must allocate from target kind pool');
  assert.equal(view.activeCount(), POOL_PER_KIND, 'switching kind on existing id must preserve exact activeCount()');
  assert.equal(
    getSlotRoot(view, 'vitality_ember_orb', 1).visible,
    false,
    'old vitality_ember_orb slot must hide when id switches to nightlord_soul_shard',
  );
  assert.equal(
    getSlotRoot(view, 'nightlord_soul_shard', 0).visible,
    true,
    'new nightlord_soul_shard slot must become visible after kind switch',
  );

  for (let step = 0; step < 5; step++) {
    view.update(0.05, 0.2 + step * 0.05);
    assertAllTransformsFinite(view.group, `setOrb recycle/switch update ${step}`);
    assertMaterialsAndHdrAudit(view.group, `setOrb recycle/switch update ${step}`);
  }
  assertZeroAllocations('after 8 same-kind setOrb + kind switch + updates');

  // 3B. clear() hides all orbs and resets activeCount() to 0
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `clear() must hide slot root "${child.name}"`);
  }
  assertZeroAllocations('after clear()');

  // 3C. syncOrbs(entries, dt, time):
  //     4 orbs -> activeCount() === 4 -> update coords/proximity/kind in-place -> omit 2 -> drops cleanly to 2
  const initialFour: AwakeningOrbEntry[] = [
    { id: 'orb-0', kind: 'vitality_ember_orb', x: -3.0, y: 0, z: 0, proximity: 0.1 },
    { id: 'orb-1', kind: 'stamina_gale_orb', x: -1.0, y: 0, z: 0, proximity: 0.3 },
    { id: 'orb-2', kind: 'posture_gold_orb', x: 1.0, y: 0, z: 0, proximity: 0.5 },
    { id: 'orb-3', kind: 'nightlord_soul_shard', x: 3.0, y: 0, z: 0, proximity: 0.8, colorHex: 0xffffff },
  ];

  view.syncOrbs(initialFour, 0.05, 1.0);
  assert.equal(view.activeCount(), 4, 'syncOrbs with 4 entries must activate 4 slots');
  assertZeroAllocations('after initial 4-entry syncOrbs');

  // Update coordinates, proximity, pullTarget, and switch orb-2 from posture_gold_orb -> vitality_ember_orb in-place
  const updatedFour: AwakeningOrbEntry[] = [
    { id: 'orb-0', kind: 'vitality_ember_orb', x: -2.5, y: 0, z: 0.8, proximity: 0.95, pullTargetX: -2.5, pullTargetY: 1.0, pullTargetZ: 2.2 },
    { id: 'orb-1', kind: 'stamina_gale_orb', x: -0.5, y: 0, z: 0.8, proximity: 0.85 },
    { id: 'orb-2', kind: 'vitality_ember_orb', x: 1.5, y: 0, z: 0.8, proximity: 0.75 },
    { id: 'orb-3', kind: 'nightlord_soul_shard', x: 3.5, y: 0, z: 0.8, proximity: 1.0, colorHex: 0xffffff },
  ];

  view.syncOrbs(updatedFour, 0.05, 1.35);
  assert.equal(view.activeCount(), 4, 'in-place coordinate/proximity/kind update via syncOrbs must keep activeCount() === 4');
  assertZeroAllocations('after syncOrbs in-place coords/proximity/kind updates');
  assertMaterialsAndHdrAudit(view.group, 'syncOrbs in-place active state');

  // Verify updated coordinates & kind switch applied cleanly
  const vit0 = getSlotRoot(view, 'vitality_ember_orb', 0);
  assert.equal(vit0.visible, true, 'orb-0 vitality_ember_orb slot 0 must stay visible');
  assert.ok(
    Math.abs(vit0.position.x - (-2.5)) < 1e-5 && Math.abs(vit0.position.z - 0.8) < 1e-5,
    'orb-0 coordinates must update in-place',
  );
  assert.equal(
    getSlotRoot(view, 'posture_gold_orb', 0).visible,
    false,
    'orb-2 old posture_gold_orb slot must hide after kind switch',
  );
  assert.equal(
    getSlotRoot(view, 'vitality_ember_orb', 1).visible,
    true,
    'orb-2 switched vitality_ember_orb slot 1 must become visible',
  );

  // Omit 2 entries -> activeCount() drops cleanly to 2
  const retainedTwo: AwakeningOrbEntry[] = [
    updatedFour[0],
    updatedFour[3],
  ];
  view.syncOrbs(retainedTwo, 0.05, 1.60);
  assert.equal(view.activeCount(), 2, 'omitting 2 entries from syncOrbs must drop activeCount() cleanly to 2');
  assert.equal(getSlotRoot(view, 'vitality_ember_orb', 0).visible, true, 'retained orb-0 must stay visible');
  assert.equal(getSlotRoot(view, 'nightlord_soul_shard', 0).visible, true, 'retained orb-3 must stay visible');
  assert.equal(getSlotRoot(view, 'stamina_gale_orb', 0).visible, false, 'omitted orb-1 must hide');
  assert.equal(getSlotRoot(view, 'vitality_ember_orb', 1).visible, false, 'omitted orb-2 must hide');
  assertZeroAllocations('after syncOrbs omitting 2 entries');

  // Verify clear() again hides synced orbs cleanly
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

  // Post-dispose setOrb() / syncOrbs() / update() are safe no-ops
  assert.equal(
    view.setOrb('post-dispose', 'vitality_ember_orb', 0, 0, 0),
    -1,
    'setOrb() after dispose() must return -1',
  );
  assert.equal(
    view.setOrb('post-dispose-2', 'nightlord_soul_shard', 1, 0, 2, { colorHex: 0xffffff, proximity: 1 }),
    -1,
    'setOrb() with colorHex after dispose() must return -1',
  );
  assert.doesNotThrow(() => view.syncOrbs(retainedTwo, 0.05, 2.0), 'syncOrbs() after dispose() must not throw');
  assert.doesNotThrow(() => view.update(0.05, 2.1), 'update() after dispose() must not throw');
  assert.equal(view.activeCount(), 0, 'activeCount() stays 0 after post-dispose calls');
  assert.equal(scene.children.length, 0, 'scene.children stays empty after post-dispose calls');
});

// ============================================================================
// Suite 4 — AV3/AW2 Craft Regressions: Vertex Color Clamp, Concentric Gimbal
//           & Vane Clearances, Harmonic Splinters, Opaque Shaded Materials,
//           & 100% Named Scene Graph
// ============================================================================

test('AwakeningOrbsView: AV3/AW2 Regressions (maxVertColor <= 0.95, posture concentric air-gaps, stamina vane clearance, harmonic splinters >= 60 deg, opaque shadedMat, zero unnamed meshes)', () => {
  const scene = new THREE.Scene();
  const view = new AwakeningOrbsView(scene);

  for (let i = 0; i < AWAKENING_ORB_KINDS.length; i++) {
    const kind = AWAKENING_ORB_KINDS[i];
    view.setOrb(`reg-${kind}`, kind, i * 3.0, 0, 0, { scale: 1.0, proximity: 1.0 });
  }
  view.update(0.016, 2.0);

  // 4A. maxVertColor <= 0.95, zero unnamed meshes, min verts >= 18, and baseShadedMat.transparent === false
  let shadedMatCount = 0;
  let globalMaxVertColor = 0;

  for (const kind of AWAKENING_ORB_KINDS) {
    const slotRoot = findSingleActiveSlot(view, kind);
    const meshes = collectMeshes(slotRoot);
    assert.ok(meshes.length >= 10, `${kind}: expected >= 10 meshes`);

    for (const mesh of meshes) {
      assert.ok(
        typeof mesh.name === 'string' && mesh.name.trim().length > 0,
        `${kind}: every child mesh must have a descriptive non-empty .name (found unnamed mesh)`,
      );

      const posAttr = mesh.geometry.attributes.position as THREE.BufferAttribute | undefined;
      assert.ok(
        posAttr && posAttr.count >= 18,
        `${kind}: mesh "${mesh.name}" must have >= 18 vertices for sculpted silhouette (got ${posAttr?.count ?? 0})`,
      );

      const colAttr = mesh.geometry.attributes.color as THREE.BufferAttribute | undefined;
      if (colAttr) {
        for (let i = 0; i < colAttr.count; i++) {
          const r = colAttr.getX(i);
          const g = colAttr.getY(i);
          const b = colAttr.getZ(i);
          const peak = Math.max(r, g, b);
          if (peak > globalMaxVertColor) globalMaxVertColor = peak;
          assert.ok(
            peak <= 0.95,
            `${kind}: mesh "${mesh.name}" vertex color peak=${peak.toFixed(4)} exceeds 0.95 anti-chalk ceiling`,
          );
        }
      }

      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (mat instanceof THREE.MeshBasicMaterial && mat.vertexColors === true) {
          shadedMatCount++;
          assert.equal(
            mat.transparent,
            false,
            `${kind}: solid vertex-shaded material on "${mesh.name}" must have transparent === false`,
          );
        }
      }
    }
  }
  assert.ok(shadedMatCount >= 4, `expected opaque vertex-shaded materials across all 4 orbs (got ${shadedMatCount})`);
  assert.ok(globalMaxVertColor <= 0.95, `global maxVertColor=${globalMaxVertColor.toFixed(4)} must be <= 0.95`);

  // Helper: computes [minRadius, maxRadius] of a mesh's vertices relative to its orbBody origin
  const measureOrbLocalRadii = (
    orbBody: THREE.Group,
    mesh: THREE.Mesh,
  ): { minR: number; maxR: number } => {
    const invOrb = new THREE.Matrix4().copy(orbBody.matrixWorld).invert();
    const rel = new THREE.Matrix4().multiplyMatrices(invOrb, mesh.matrixWorld);
    const pos = mesh.geometry.attributes.position as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    let minR = Infinity;
    let maxR = 0;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(rel);
      const r = v.length();
      if (r < minR) minR = r;
      if (r > maxR) maxR = r;
    }
    return { minR, maxR };
  };

  // 4B. posture_gold_orb: strict 3-way spherical radial air-gap separation (goldCage < innerBevelRing < outerBevelRing)
  //     sampled across 30 timestamps at peak proximity (prox = 1.0) covering anticipation & explosive snap peaks!
  const postureRoot = findSingleActiveSlot(view, 'posture_gold_orb');
  const { orbBody: postureBody } = getSlotSubgroups(postureRoot, 'posture_gold_orb');
  const goldCage = postureBody.getObjectByName('pn_posture_gold_cage') as THREE.Mesh | undefined;
  const innerHdrLip = postureBody.getObjectByName('pn_posture_inner_hdr_lip') as THREE.Mesh | undefined;
  const innerBevelRing = postureBody.getObjectByName('pn_posture_inner_bevel_ring') as THREE.Mesh | undefined;
  const innerTeeth = postureBody.getObjectByName('pn_posture_inner_teeth') as THREE.Mesh | undefined;
  const outerInnerDarts = postureBody.getObjectByName('pn_posture_outer_inner_darts') as THREE.Mesh | undefined;
  const outerBevelRing = postureBody.getObjectByName('pn_posture_outer_bevel_ring') as THREE.Mesh | undefined;
  assert.ok(goldCage && innerHdrLip && innerBevelRing && innerTeeth && outerInnerDarts && outerBevelRing, 'posture_gold_orb named concentric meshes must exist');

  // 4C. stamina_gale_orb: vane inner clearance vs stabilizer halo across prox = 0 & prox = 1
  const staminaRoot = findSingleActiveSlot(view, 'stamina_gale_orb');
  const { orbBody: staminaBody } = getSlotSubgroups(staminaRoot, 'stamina_gale_orb');
  const stabilizerRing = staminaBody.getObjectByName('vs_stamina_stabilizer_ring') as THREE.Mesh | undefined;
  const vaneBody0 = staminaBody.getObjectByName('vs_stamina_vane_body_0') as THREE.Mesh | undefined;
  const vaneWake0 = staminaBody.getObjectByName('vs_stamina_vane_wake_0') as THREE.Mesh | undefined;
  assert.ok(stabilizerRing && vaneBody0 && vaneWake0, 'stamina_gale_orb stabilizer & vane meshes must exist');

  // 4D. nightlord_soul_shard: harmonic 3-splinter angular spacing >= 60 deg & flush veinsGroup scale === 1
  const nightlordRoot = findSingleActiveSlot(view, 'nightlord_soul_shard');
  const { orbBody: nightlordBody } = getSlotSubgroups(nightlordRoot, 'nightlord_soul_shard');
  const veinsGroup = nightlordBody.getObjectByName('pn_nightlord_veins_group');
  const splinters = [0, 1, 2].map((i) => nightlordBody.getObjectByName(`pn_nightlord_splinter_${i}`));
  assert.ok(veinsGroup && splinters.every(Boolean), 'nightlord_soul_shard veinsGroup & 3 named splinters must exist');

  for (let step = 0; step < 30; step++) {
    const t = 2.0 + step * 0.08;
    view.update(0.08, t);
    view.group.updateMatrixWorld(true);

    // Posture 3-shell radial separation
    const cageR = measureOrbLocalRadii(postureBody, goldCage);
    const innerLipR = measureOrbLocalRadii(postureBody, innerHdrLip);
    const innerRingR = measureOrbLocalRadii(postureBody, innerBevelRing);
    const innerTeethR = measureOrbLocalRadii(postureBody, innerTeeth);
    const outerDartsR = measureOrbLocalRadii(postureBody, outerInnerDarts);
    const outerRingR = measureOrbLocalRadii(postureBody, outerBevelRing);

    assert.ok(
      cageR.maxR < innerLipR.minR - 0.004 && cageR.maxR < innerRingR.minR - 0.010,
      `posture_gold_orb @ t=${t.toFixed(2)}: goldCage maxR (${cageR.maxR.toFixed(4)}) must strictly clear innerHdrLip minR (${innerLipR.minR.toFixed(4)}) & innerBevelRing minR (${innerRingR.minR.toFixed(4)})`,
    );
    assert.ok(
      innerTeethR.maxR < outerDartsR.minR - 0.008 && innerRingR.maxR < outerRingR.minR - 0.020,
      `posture_gold_orb @ t=${t.toFixed(2)}: innerTeeth maxR (${innerTeethR.maxR.toFixed(4)}) must strictly clear outerInnerDarts minR (${outerDartsR.minR.toFixed(4)}) & outerBevelRing minR (${outerRingR.minR.toFixed(4)})`,
    );

    // Stamina vane-vs-stabilizer clearance
    const stabR = measureOrbLocalRadii(staminaBody, stabilizerRing);
    const vBodyR = measureOrbLocalRadii(staminaBody, vaneBody0);
    const vWakeR = measureOrbLocalRadii(staminaBody, vaneWake0);
    assert.ok(
      stabR.maxR < Math.min(vBodyR.minR, vWakeR.minR) - 0.015,
      `stamina_gale_orb @ t=${t.toFixed(2)}: stabilizer maxR (${stabR.maxR.toFixed(4)}) must strictly clear vane minR (${Math.min(vBodyR.minR, vWakeR.minR).toFixed(4)})`,
    );

    // Nightlord flush veins & harmonic splinter spacing >= 60 deg
    assert.ok(
      Math.abs(veinsGroup.scale.x - 1) < 1e-6
      && Math.abs(veinsGroup.scale.y - 1) < 1e-6
      && Math.abs(veinsGroup.scale.z - 1) < 1e-6,
      `nightlord_soul_shard @ t=${t.toFixed(2)}: veinsGroup must remain flush at scale (1,1,1)`,
    );

    const angles = splinters.map((sp) => Math.atan2(sp!.position.z, sp!.position.x));
    for (let a = 0; a < 3; a++) {
      for (let b = a + 1; b < 3; b++) {
        let diff = Math.abs(angles[a] - angles[b]);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        const deg = (diff * 180) / Math.PI;
        assert.ok(
          deg >= 60,
          `nightlord_soul_shard @ t=${t.toFixed(2)}: splinters ${a} & ${b} angular separation ${deg.toFixed(1)} deg must be >= 60 deg`,
        );
      }
    }
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});
