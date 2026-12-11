// Milestone B22: Unit tests for Pooled, Zero-Allocation Sculpted 3D Elemental Resonance
// & Spirit-Echo Summon VFX (`src/render/echoResonanceVfx.ts`).
// 1. Static & Runtime AAA Craft Audit (zero BoxGeometry/BoxBufferGeometry, zero AdditiveBlending,
//    explicit NormalBlending, Math.pow(..., 2.2) sRGB-to-linear decoding, top-cap rim attenuation
//    `1 - ny * ny * 0.85`, srgbHexToLinear accuracy, >= 14 visible meshes & >= 500 tris per kind,
//    non-empty groundSeal & spiritRig, strict NormalBlending & HDR <= 1.8001 across all phases + 0xffffff)
// 2. Grounded Summoning Seals (`minY >= 0.005` on every active frame) & True 3-Phase Combat Curve
//    (Anticipation -> Arrival Overshoot -> Resonant Hover/Strike & Fade + Secondary Ribbon Whip -> Auto-Expiry)
// 3. Zero-Allocation 16-Slot Pooling, `spawnEcho()` + `syncEchoes()`, Oldest-Slot Recycling,
//    16-Slot Saturation, `clear()`, & Idempotent `dispose()`
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  ECHO_RESONANCE_KINDS,
  ECHO_RESONANCE_MAX_HDR,
  ECHO_RESONANCE_SPECS,
  EchoResonanceVfxView,
  srgbHexToLinear,
  type EchoResonanceEntry,
  type EchoResonanceKind,
  type EchoResonanceSpec,
} from '../../src/render/echoResonanceVfx';

const EXPECTED_KINDS: readonly EchoResonanceKind[] = [
  'solar_flare_echo',
  'frost_valkyrie_echo',
  'tempest_drake_echo',
  'nightlord_reaper_echo',
];

const POOL_PER_KIND = 4;
const TOTAL_POOL_SLOTS = EXPECTED_KINDS.length * POOL_PER_KIND;
const HDR_LIMIT = ECHO_RESONANCE_MAX_HDR + 1e-4;
const MIN_GROUNDED_Y = 0.005;

const SPEC_BY_KIND = new Map<EchoResonanceKind, EchoResonanceSpec>(
  ECHO_RESONANCE_SPECS.map((s) => [s.key, s]),
);

function getSpec(kind: EchoResonanceKind): EchoResonanceSpec {
  const spec = SPEC_BY_KIND.get(kind);
  assert.ok(spec, `ECHO_RESONANCE_SPECS missing spec for "${kind}"`);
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

function getSlotRoot(view: EchoResonanceVfxView, kind: EchoResonanceKind, slotIndex = 0): THREE.Group {
  const root = view.group.getObjectByName(`echo_resonance_${kind}_${slotIndex}`);
  assert.ok(root instanceof THREE.Group, `missing pooled slot root "echo_resonance_${kind}_${slotIndex}"`);
  return root;
}

function findSingleActiveSlot(view: EchoResonanceVfxView, kind: EchoResonanceKind): THREE.Group {
  const prefix = `echo_resonance_${kind}_`;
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
  view: EchoResonanceVfxView,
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

interface EchoSnapshot {
  box: THREE.Box3;
  size: THREE.Vector3;
  radius: number;
  volume: number;
  avgOpacity: number;
  hdrPeak: number;
  transforms: number[];
  spiritTransforms: number[];
}

function captureSlotSnapshot(slotRoot: THREE.Group, kind: EchoResonanceKind): EchoSnapshot {
  const box = computeVisibleWorldBox3(slotRoot);
  const size = new THREE.Vector3();
  if (!box.isEmpty()) box.getSize(size);

  const spiritRig = getNamedChildGroup(slotRoot, `echo_spiritRig_${kind}_`);
  const transforms: number[] = [];
  const spiritTransforms: number[] = [];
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

  spiritRig.traverse((obj) => {
    recordTransform(obj, spiritTransforms);
  });

  const radius = size.length() * 0.5;
  const volume = size.x * size.y * size.z;

  return {
    box,
    size,
    radius,
    volume,
    avgOpacity: opacityCount > 0 ? opacitySum / opacityCount : 0,
    hdrPeak,
    transforms,
    spiritTransforms,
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

test('EchoResonanceVfxView: Static & Runtime AAA Craft Audit (all 4 echoes, sRGB->linear, top-cap rim, zero BoxGeometry/AdditiveBlending, HDR <= 1.80)', () => {
  // 1A. Static source audit on src/render/echoResonanceVfx.ts
  const srcPath = path.resolve(process.cwd(), 'src/render/echoResonanceVfx.ts');
  const srcText = fs.readFileSync(srcPath, 'utf8');
  const codeOnly = srcText
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

  assert.equal(/\bBoxGeometry\b/.test(codeOnly), false, 'echoResonanceVfx.ts must contain ZERO literal BoxGeometry');
  assert.equal(/\bBoxBufferGeometry\b/.test(codeOnly), false, 'echoResonanceVfx.ts must contain ZERO literal BoxBufferGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(codeOnly), false, 'echoResonanceVfx.ts must contain ZERO literal AdditiveBlending');
  assert.match(
    codeOnly,
    /\bNormalBlending\b/,
    'echoResonanceVfx.ts must explicitly configure THREE.NormalBlending',
  );
  assert.match(
    codeOnly,
    /Math\.pow\(.+?,\s*2\.2\)/,
    'echoResonanceVfx.ts must perform Math.pow(..., 2.2) sRGB-to-linear decoding',
  );
  assert.match(
    codeOnly,
    /1\s*-\s*ny\s*\*\s*ny\s*\*\s*0\.85/,
    'echoResonanceVfx.ts must include explicit top-cap rim attenuation `1 - ny * ny * 0.85`',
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
    [...ECHO_RESONANCE_KINDS],
    [...EXPECTED_KINDS],
    'ECHO_RESONANCE_KINDS must contain the exact 4 spirit-echo archetypes',
  );
  assert.equal(ECHO_RESONANCE_MAX_HDR, 1.8, 'ECHO_RESONANCE_MAX_HDR must equal 1.8');
  assert.equal(ECHO_RESONANCE_SPECS.length, 4, 'ECHO_RESONANCE_SPECS must contain all 4 specs');
  assert.deepEqual(
    ECHO_RESONANCE_SPECS.map((s) => s.key),
    [...EXPECTED_KINDS],
    'ECHO_RESONANCE_SPECS keys must match ECHO_RESONANCE_KINDS',
  );
  for (const spec of ECHO_RESONANCE_SPECS) {
    assert.ok(spec.label.length > 0, `${spec.key}: spec.label must be non-empty`);
    assert.ok(spec.subtitle.length > 0, `${spec.key}: spec.subtitle must be non-empty`);
    assert.ok(spec.defaultDuration >= 1.0 && spec.defaultDuration <= 10.0, `${spec.key}: spec.defaultDuration out of range`);
    assert.ok(spec.defaultScale >= 0.5 && spec.defaultScale <= 2.5, `${spec.key}: spec.defaultScale out of range`);
    for (const ch of [...spec.primaryHdr, ...spec.secondaryHdr, ...spec.darkCoreRgb]) {
      assert.ok(
        Number.isFinite(ch) && ch >= 0 && ch <= HDR_LIMIT,
        `${spec.key}: spec RGB/HDR channel ${ch} must stay in [0..${HDR_LIMIT}]`,
      );
    }
  }

  // 1D. Runtime sculpted geometry & material audit at peak arrival (u = 0.34)
  const scene = new THREE.Scene();
  const view = new EchoResonanceVfxView(scene);

  // Verify zero BoxGeometry / non-finite vertex positions across entire pre-allocated pool
  const poolMeshes = collectMeshes(view.group);
  assert.ok(
    poolMeshes.length >= TOTAL_POOL_SLOTS * 14,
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

  // Spawn all 4 kinds with uniform duration = 3.0s and advance to peak arrival (u = 0.34 -> age = 1.02s)
  const auditDuration = 3.0;
  for (let i = 0; i < ECHO_RESONANCE_KINDS.length; i++) {
    const kind = ECHO_RESONANCE_KINDS[i];
    const id = view.spawnEcho(kind, i * 8.0, 0, 0, {
      yaw: i * 0.25,
      scale: 1.0,
      duration: auditDuration,
    });
    assert.ok(id >= 0, `spawnEcho(${kind}) must return valid slot id`);
  }
  assert.equal(view.activeCount(), 4, 'all 4 spirit-echo kinds must be active');

  advanceToAge(view, 0, auditDuration * 0.34, 0.04);

  for (const kind of ECHO_RESONANCE_KINDS) {
    const slotRoot = findSingleActiveSlot(view, kind);
    assertAllTransformsFinite(slotRoot, `${kind} @ peak arrival u=0.34`);

    const groundSeal = getNamedChildGroup(slotRoot, `echo_groundSeal_${kind}_`);
    const spiritRig = getNamedChildGroup(slotRoot, `echo_spiritRig_${kind}_`);
    const sealMeshes = collectVisibleMeshes(groundSeal);
    const rigMeshes = collectVisibleMeshes(spiritRig);
    assert.ok(sealMeshes.length >= 2, `${kind}: echo_groundSeal_* must contain visible sculpted seal meshes (got ${sealMeshes.length})`);
    assert.ok(rigMeshes.length >= 8, `${kind}: echo_spiritRig_* must contain rich visible spirit meshes (got ${rigMeshes.length})`);

    const visibleMeshes = collectVisibleMeshes(slotRoot);
    const tris = countTriangles(visibleMeshes);
    const box = computeVisibleWorldBox3(slotRoot);
    const sealBox = computeVisibleWorldBox3(groundSeal);
    const rigBox = computeVisibleWorldBox3(spiritRig);
    const size = new THREE.Vector3();
    if (!box.isEmpty()) box.getSize(size);

    assert.ok(
      visibleMeshes.length >= 14,
      `${kind}: expected >= 14 visible sculpted meshes at peak arrival u=0.34 (got ${visibleMeshes.length})`,
    );
    assert.ok(
      tris >= 500,
      `${kind}: expected >= 500 sculpted triangles at peak arrival u=0.34 (got ${tris})`,
    );
    assert.equal(box.isEmpty(), false, `${kind}: peak arrival bounding box must be non-empty`);
    assert.equal(sealBox.isEmpty(), false, `${kind}: echo_groundSeal_* bounding box must be non-empty`);
    assert.equal(rigBox.isEmpty(), false, `${kind}: echo_spiritRig_* bounding box must be non-empty`);
    for (const v of [box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z]) {
      assert.ok(Number.isFinite(v), `${kind}: bounding box coordinate must be finite (got ${v})`);
    }
    assert.ok(
      size.x > 0.5 && size.z > 0.5 && size.y > 0.8,
      `${kind}: peak arrival bounding box must have substantial 3D volume (size=${size.x.toFixed(2)}x${size.y.toFixed(2)}x${size.z.toFixed(2)})`,
    );
  }

  // Traverse EVERY material & vertex color across default palette AND bright custom colorHex: 0xffffff
  // through anticipation, arrival, resonant hover, and fade
  const palettes: Array<{ label: string; colorHex: number | undefined }> = [
    { label: 'default palette', colorHex: undefined },
    { label: 'bright white override 0xffffff', colorHex: 0xffffff },
  ];

  for (const palette of palettes) {
    view.clear();
    for (let i = 0; i < ECHO_RESONANCE_KINDS.length; i++) {
      const kind = ECHO_RESONANCE_KINDS[i];
      view.spawnEcho(kind, i * 8.0, 0, 0, {
        yaw: 0.2 * i,
        scale: 1.0,
        duration: auditDuration,
        colorHex: palette.colorHex,
      });
    }
    assertMaterialsAndHdrAudit(view.group, `${palette.label} @ spawn u=0.00`);

    let age = 0;
    for (const [phaseLabel, uTarget] of [
      ['anticipation', 0.09],
      ['peak arrival overshoot', 0.34],
      ['resonant hover', 0.58],
      ['fade out', 0.90],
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
// Suite 2 — Grounded Summoning Seals (minY >= 0.005) & True 3-Phase Combat Curve
// ============================================================================

test('EchoResonanceVfxView: Grounded Summoning Seals (minY >= 0.005) & True 3-Phase Combat Curve (Anticipation -> Arrival Overshoot -> Resonant Hover/Strike & Fade -> Auto-Expiry)', () => {
  const scene = new THREE.Scene();
  const view = new EchoResonanceVfxView(scene);

  for (const kind of ECHO_RESONANCE_KINDS) {
    const spec = getSpec(kind);
    const dur = spec.defaultDuration;

    // 2A. Full-lifetime grounded floor clearance audit (u = 0.00 -> 1.05 in 24 steps)
    {
      view.clear();
      const id = view.spawnEcho(kind, 0, 0, 0, { duration: dur, scale: 1.0 });
      assert.ok(id >= 0, `${kind}: spawnEcho must return valid slot id`);
      const slotRoot = findSingleActiveSlot(view, kind);

      const steps = 24;
      const targetMaxU = 1.05;
      let age = 0;
      let activeFramesChecked = 0;

      for (let s = 0; s <= steps; s++) {
        const u = (s / steps) * targetMaxU;
        if (s > 0) {
          age = advanceToAge(view, age, dur * u, 0.04);
        }
        if (u < 0.999) {
          assert.equal(view.activeCount(), 1, `${kind}: must remain active at u=${u.toFixed(3)}`);
          assert.equal(slotRoot.visible, true, `${kind}: slot root must be visible at u=${u.toFixed(3)}`);
          assertAllTransformsFinite(slotRoot, `${kind} grounded step u=${u.toFixed(3)}`);

          const box = computeVisibleWorldBox3(slotRoot);
          if (u <= 0.96) {
            assert.equal(box.isEmpty(), false, `${kind}: visible geometry required at u=${u.toFixed(3)}`);
          }
          if (!box.isEmpty()) {
            assert.ok(
              box.min.y >= MIN_GROUNDED_Y,
              `${kind} @ u=${u.toFixed(3)} (age=${age.toFixed(3)}s/${dur}s): `
              + `must stay cleanly grounded above floor without clipping/z-fighting `
              + `(minY=${box.min.y.toFixed(5)} < ${MIN_GROUNDED_Y})`,
            );
            activeFramesChecked++;
          }
        }
      }

      assert.ok(activeFramesChecked >= 20, `${kind}: expected >= 20 active frames audited (got ${activeFramesChecked})`);
      assert.equal(view.activeCount(), 0, `${kind}: must auto-expire once age >= duration (${dur}s)`);
      assert.equal(slotRoot.visible, false, `${kind}: slot root must hide cleanly on expiry`);
    }

    // 2B. True 3-Phase Combat Choreography:
    //     Anticipation (u ≈ 0.04) -> Arrival Overshoot (u ≈ 0.32..0.38)
    //     -> Resonant Hover/Strike (u ≈ 0.45..0.72) -> Fade (u ≈ 0.88..0.96) -> Expiry
    {
      view.clear();
      view.spawnEcho(kind, 0, 0, 0, { duration: dur, scale: 1.0 });
      const slotRoot = findSingleActiveSlot(view, kind);

      let age = 0;

      // Early Anticipation (u = 0.04)
      age = advanceToAge(view, age, dur * 0.04, 0.02);
      const antEarly = captureSlotSnapshot(slotRoot, kind);
      assert.equal(antEarly.box.isEmpty(), false, `${kind}: visible geometry required at early anticipation u=0.04`);
      assert.ok(antEarly.box.min.y >= MIN_GROUNDED_Y, `${kind}: grounded at early anticipation u=0.04`);

      // Arrival Overshoot window (u = 0.32, 0.34, 0.38)
      age = advanceToAge(view, age, dur * 0.32, 0.02);
      const arr32 = captureSlotSnapshot(slotRoot, kind);
      age = advanceToAge(view, age, dur * 0.34, 0.02);
      const arr34 = captureSlotSnapshot(slotRoot, kind);
      age = advanceToAge(view, age, dur * 0.38, 0.02);
      const arr38 = captureSlotSnapshot(slotRoot, kind);

      const peakHeight = Math.max(arr32.size.y, arr34.size.y, arr38.size.y);
      const peakMaxY = Math.max(arr32.box.max.y, arr34.box.max.y, arr38.box.max.y);
      const peakRadius = Math.max(arr32.radius, arr34.radius, arr38.radius);
      const peakVolume = Math.max(arr32.volume, arr34.volume, arr38.volume);

      const expandedDramatically =
        peakHeight > antEarly.size.y * 1.15 + 0.10
        || peakMaxY > antEarly.box.max.y + 0.20
        || peakRadius > antEarly.radius + 0.15
        || peakVolume > antEarly.volume * 1.35;
      assert.ok(
        expandedDramatically,
        `${kind}: arrival overshoot (u=0.32..0.38) must expand height/extent dramatically above early anticipation (u=0.04) `
        + `(height ${antEarly.size.y.toFixed(3)}->${peakHeight.toFixed(3)}, `
        + `maxY ${antEarly.box.max.y.toFixed(3)}->${peakMaxY.toFixed(3)}, `
        + `radius ${antEarly.radius.toFixed(3)}->${peakRadius.toFixed(3)}, `
        + `vol ${antEarly.volume.toFixed(3)}->${peakVolume.toFixed(3)})`,
      );

      // Resonant Hover / Strike (u = 0.45 -> 0.58 -> 0.72) exhibits continuous live animation motion
      age = advanceToAge(view, age, dur * 0.45, 0.03);
      const resEarly = captureSlotSnapshot(slotRoot, kind);
      age = advanceToAge(view, age, dur * 0.58, 0.03);
      const resMid = captureSlotSnapshot(slotRoot, kind);
      age = advanceToAge(view, age, dur * 0.72, 0.03);
      const resLate = captureSlotSnapshot(slotRoot, kind);

      const totalFirst = arrayL1Delta(resEarly.transforms, resMid.transforms);
      const totalSecond = arrayL1Delta(resMid.transforms, resLate.transforms);
      const totalSpan = arrayL1Delta(resEarly.transforms, resLate.transforms);
      const spiritFirst = arrayL1Delta(resEarly.spiritTransforms, resMid.spiritTransforms);
      const spiritSecond = arrayL1Delta(resMid.spiritTransforms, resLate.spiritTransforms);
      const spiritSpan = arrayL1Delta(resEarly.spiritTransforms, resLate.spiritTransforms);

      assert.ok(
        totalFirst > 0.20 && totalSecond > 0.20 && totalSpan > 0.35,
        `${kind}: resonant hover/strike (u=0.45->0.58->0.72) must exhibit continuous live motion `
        + `(d1=${totalFirst.toFixed(3)}, d2=${totalSecond.toFixed(3)}, span=${totalSpan.toFixed(3)})`,
      );
      assert.ok(
        spiritFirst > 0.08 && spiritSecond > 0.08 && spiritSpan > 0.14,
        `${kind}: spiritRig wings/crescents/ribbons/weapons must actively articulate across resonant hover/strike `
        + `(spiritD1=${spiritFirst.toFixed(3)}, spiritD2=${spiritSecond.toFixed(3)}, spiritSpan=${spiritSpan.toFixed(3)})`,
      );

      // Fade phase (u = 0.88 -> 0.96) measurably dims material opacity/HDR below peak arrival (u = 0.34)
      age = advanceToAge(view, age, dur * 0.88, 0.03);
      const fadeEarly = captureSlotSnapshot(slotRoot, kind);
      age = advanceToAge(view, age, dur * 0.96, 0.03);
      const fadeLate = captureSlotSnapshot(slotRoot, kind);

      const dimmedVsArrival =
        fadeLate.avgOpacity < arr34.avgOpacity * 0.65
        || fadeLate.hdrPeak < arr34.hdrPeak * 0.72;
      assert.ok(
        dimmedVsArrival,
        `${kind}: fade phase at u=0.96 must measurably dim opacity/HDR below peak arrival u=0.34 `
        + `(opacity ${arr34.avgOpacity.toFixed(3)}->${fadeLate.avgOpacity.toFixed(3)}, `
        + `hdrPeak ${arr34.hdrPeak.toFixed(3)}->${fadeLate.hdrPeak.toFixed(3)})`,
      );

      const dimmedProgressively =
        fadeLate.avgOpacity < fadeEarly.avgOpacity - 0.02
        || fadeLate.hdrPeak < fadeEarly.hdrPeak - 0.02;
      assert.ok(
        dimmedProgressively,
        `${kind}: fade phase must dim progressively from u=0.88 to u=0.96 `
        + `(opacity ${fadeEarly.avgOpacity.toFixed(3)}->${fadeLate.avgOpacity.toFixed(3)}, `
        + `hdrPeak ${fadeEarly.hdrPeak.toFixed(3)}->${fadeLate.hdrPeak.toFixed(3)})`,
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
// Suite 3 — Zero-Allocation 16-Slot Pooling, spawnEcho() + syncEchoes(),
//           Oldest-Slot Recycling, clear(), & Idempotent dispose()
// ============================================================================

test('EchoResonanceVfxView: Zero-Allocation 16-Slot Pooling, spawnEcho() + syncEchoes(), Oldest-Slot Recycling, clear(), & Idempotent dispose()', () => {
  const scene = new THREE.Scene();
  const view = new EchoResonanceVfxView(scene);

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
    baseline.meshCount >= TOTAL_POOL_SLOTS * 14,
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

  // 3A. 6 same-kind spawnEcho() calls cap activeCount() at 4 & recycle oldest slots cleanly with zero allocations
  const sameKindIds: number[] = [];
  for (let i = 0; i < 6; i++) {
    const id = view.spawnEcho('solar_flare_echo', i * 5.0, 0, 0, {
      yaw: i * 0.3,
      scale: 0.9 + i * 0.05,
      duration: 4.5,
      colorHex: i === 5 ? 0xffffff : undefined,
    });
    assert.ok(id >= 0, `solar_flare_echo spawn #${i} must return valid slot id`);
    sameKindIds.push(id);
  }
  assert.equal(
    view.activeCount(),
    POOL_PER_KIND,
    `spawning 6 same-kind echoes must cap activeCount() at ${POOL_PER_KIND}`,
  );
  assert.equal(sameKindIds[4], sameKindIds[0], '5th same-kind spawnEcho() must recycle oldest slot (slot 0)');
  assert.equal(sameKindIds[5], sameKindIds[1], '6th same-kind spawnEcho() must recycle second-oldest slot (slot 1)');
  for (let step = 0; step < 5; step++) {
    view.update(0.05);
    assertAllTransformsFinite(view.group, `same-kind recycle update ${step}`);
    assertMaterialsAndHdrAudit(view.group, `same-kind recycle update ${step}`);
  }
  assertZeroAllocations('after 6 same-kind spawnEcho() calls + updates');

  // 3B. Full 16-slot saturation across all 4 kinds (4 × 4 = 16) + recycling while saturated
  view.clear();
  const saturatedIdsByKind: Record<EchoResonanceKind, number[]> = {
    solar_flare_echo: [],
    frost_valkyrie_echo: [],
    tempest_drake_echo: [],
    nightlord_reaper_echo: [],
  };
  for (let k = 0; k < ECHO_RESONANCE_KINDS.length; k++) {
    const kind = ECHO_RESONANCE_KINDS[k];
    for (let s = 0; s < POOL_PER_KIND; s++) {
      const id = view.spawnEcho(kind, k * 6.0, 0, s * 5.0, {
        yaw: (k + s) * 0.25,
        scale: 1.0,
        duration: 4.0,
      });
      assert.ok(id >= 0, `${kind} saturation spawn #${s} must return valid slot id`);
      saturatedIdsByKind[kind].push(id);
    }
  }
  assert.equal(view.activeCount(), TOTAL_POOL_SLOTS, `16-slot saturation must report activeCount() === ${TOTAL_POOL_SLOTS}`);

  // Overflowing a kind while saturated recycles its oldest slot and holds activeCount() at 16
  const overflowReaperId = view.spawnEcho('nightlord_reaper_echo', 24, 0, 24, {
    duration: 4.0,
    colorHex: 0xffffff,
  });
  assert.equal(
    overflowReaperId,
    saturatedIdsByKind.nightlord_reaper_echo[0],
    '5th nightlord_reaper_echo spawn while saturated must recycle its oldest slot',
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

  // 3D. syncEchoes(entries, dt, time): 4-echo arrival -> in-place update -> omit 2 -> smooth fade -> drop to 2
  let simTime = 10.0;
  const makeFourEntries = (offsetX: number, scaleFactor: number): EchoResonanceEntry[] => [
    { id: 'echo-solar', kind: 'solar_flare_echo', x: -9 + offsetX, y: 0, z: 0, yaw: 0.1, scale: 1.0 * scaleFactor },
    { id: 'echo-frost', kind: 'frost_valkyrie_echo', x: -3 + offsetX, y: 0, z: 0, yaw: 0.2, scale: 1.0 * scaleFactor },
    { id: 'echo-drake', kind: 'tempest_drake_echo', x: 3 + offsetX, y: 0, z: 0, yaw: 0.3, scale: 1.0 * scaleFactor },
    { id: 'echo-reaper', kind: 'nightlord_reaper_echo', x: 9 + offsetX, y: 0, z: 0, yaw: 0.4, scale: 1.0 * scaleFactor, colorHex: 0xffffff },
  ];

  // Initial sync activates 4 slots
  simTime += 0.05;
  view.syncEchoes(makeFourEntries(0, 1.0), 0.05, simTime);
  assert.equal(view.activeCount(), 4, 'syncEchoes with 4 entries must activate 4 slots');

  // Arrive smoothly across 0.60s (12 steps of 0.05s > SYNC_ARRIVE_DURATION 0.55s) while updating in-place
  for (let i = 1; i <= 12; i++) {
    simTime += 0.05;
    view.syncEchoes(makeFourEntries(i * 0.2, 1.0 + i * 0.015), 0.05, simTime);
    assert.equal(view.activeCount(), 4, `syncEchoes arrival/resonant step ${i} must keep 4 active echoes`);
  }
  assertZeroAllocations('after syncEchoes 4-echo arrival + in-place updates');
  assertMaterialsAndHdrAudit(view.group, 'syncEchoes 4-echo resonant state');

  // Confirm in-place position updates & grounded seals on all 4 synced echoes
  const finalOffsetX = 12 * 0.2;
  const expectedXByKind: Record<EchoResonanceKind, number> = {
    solar_flare_echo: -9 + finalOffsetX,
    frost_valkyrie_echo: -3 + finalOffsetX,
    tempest_drake_echo: 3 + finalOffsetX,
    nightlord_reaper_echo: 9 + finalOffsetX,
  };
  for (const kind of ECHO_RESONANCE_KINDS) {
    const slotRoot = findSingleActiveSlot(view, kind);
    assert.ok(
      Math.abs(slotRoot.position.x - expectedXByKind[kind]) < 1e-5,
      `${kind}: syncEchoes must update position in-place (expected x=${expectedXByKind[kind]}, got ${slotRoot.position.x})`,
    );
    const box = computeVisibleWorldBox3(slotRoot);
    assert.equal(box.isEmpty(), false, `${kind}: synced echo must have visible geometry`);
    assert.ok(box.min.y >= MIN_GROUNDED_Y, `${kind}: synced echo must remain grounded (minY=${box.min.y.toFixed(4)})`);
  }

  // Omit 2 entries (retain solar_flare_echo & tempest_drake_echo) -> triggers smooth fade on omitted 2
  const twoEntries: EchoResonanceEntry[] = [
    { id: 'echo-solar', kind: 'solar_flare_echo', x: -6.6, y: 0, z: 0, yaw: 0.1, scale: 1.1 },
    { id: 'echo-drake', kind: 'tempest_drake_echo', x: 5.4, y: 0, z: 0, yaw: 0.3, scale: 1.1 },
  ];

  // Immediately after omitting (dt = 0.05s < SYNC_FADE_DURATION 0.42s), activeCount() remains 4 while fading
  simTime += 0.05;
  view.syncEchoes(twoEntries, 0.05, simTime);
  assert.equal(
    view.activeCount(),
    4,
    'omitting 2 synced entries must keep activeCount() === 4 briefly while smooth fade runs',
  );

  // Advance another 0.45s (9 steps of 0.05s; total fade elapsed 0.50s > SYNC_FADE_DURATION 0.42s) -> drops to 2
  for (let i = 0; i < 9; i++) {
    simTime += 0.05;
    view.syncEchoes(twoEntries, 0.05, simTime);
  }
  assert.equal(view.activeCount(), 2, 'after 0.50s fade window, activeCount() must drop cleanly to 2');
  assert.equal(getSlotRoot(view, 'solar_flare_echo', 0).visible, true, 'retained solar_flare_echo must stay visible');
  assert.equal(getSlotRoot(view, 'tempest_drake_echo', 0).visible, true, 'retained tempest_drake_echo must stay visible');
  assert.equal(getSlotRoot(view, 'frost_valkyrie_echo', 0).visible, false, 'omitted frost_valkyrie_echo must hide after fade');
  assert.equal(getSlotRoot(view, 'nightlord_reaper_echo', 0).visible, false, 'omitted nightlord_reaper_echo must hide after fade');
  assertZeroAllocations('after syncEchoes omit 2 + smooth fade');

  // clear() cleans up synced echoes cleanly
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

  // Post-dispose spawnEcho() / syncEchoes() / update() / clear() are safe no-ops
  assert.equal(view.spawnEcho('solar_flare_echo', 0, 0, 0), -1, 'spawnEcho() after dispose() must return -1');
  assert.equal(
    view.spawnEcho('nightlord_reaper_echo', 1, 0, 2, { scale: 1.2, duration: 3.0, colorHex: 0xffffff }),
    -1,
    'spawnEcho() after dispose() with opts must return -1',
  );
  assert.doesNotThrow(() => view.syncEchoes(twoEntries, 0.05, simTime + 0.05), 'syncEchoes() after dispose() must not throw');
  assert.doesNotThrow(() => view.update(0.05), 'update() after dispose() must not throw');
  assert.doesNotThrow(() => view.clear(), 'clear() after dispose() must not throw');
  assert.equal(view.activeCount(), 0, 'activeCount() stays 0 after post-dispose calls');
  assert.equal(scene.children.length, 0, 'scene.children stays empty after post-dispose calls');
});

// ============================================================================
// Suite 4 — AX3 Visual Audit Silhouette & Sculpting Regression Locks
// ============================================================================

test('EchoResonanceVfxView: AX3 Silhouette Regression Locks (reaper scythe clearance & recessed eclipse ring, drake upper plasma helix clearance, maxVertColor <= 0.90)', () => {
  const scene = new THREE.Scene();
  const view = new EchoResonanceVfxView(scene);

  // 4A. Verify strict anti-whiteout vertex color ceiling (maxVertColor <= 0.90) across all 4 sculpted echoes
  for (const kind of ECHO_RESONANCE_KINDS) {
    const slotRoot = getSlotRoot(view, kind, 0);
    let maxVertColor = 0;
    let maxVertMesh = '';
    slotRoot.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const col = obj.geometry.attributes.color as THREE.BufferAttribute | undefined;
      if (!col) return;
      for (let i = 0; i < col.count; i++) {
        const peak = Math.max(col.getX(i), col.getY(i), col.getZ(i));
        if (peak > maxVertColor) {
          maxVertColor = peak;
          maxVertMesh = obj.name || obj.type;
        }
      }
    });
    assert.ok(
      maxVertColor <= 0.90,
      `${kind}: max baked vertex color must stay <= 0.90 (got ${maxVertColor.toFixed(4)} on "${maxVertMesh}")`,
    );
  }

  // 4B. nightlord_reaper_echo: dramatic sweeping scythe blade extends boldly outside the recessed eclipse ring
  //     (scytheMaxX > eclipseOuterR + 0.25m, eclipseRingPivot.position.z <= -0.28)
  {
    view.clear();
    const dur = 3.0;
    view.spawnEcho('nightlord_reaper_echo', 0, 0, 0, { duration: dur, scale: 1.0, yaw: 0 });
    advanceToAge(view, 0, dur * 0.34, 0.04);

    const slotRoot = findSingleActiveSlot(view, 'nightlord_reaper_echo');
    slotRoot.updateMatrixWorld(true);

    const eclipseRingPivot = slotRoot.getObjectByName('tn_reaper_eclipse_ring');
    const bladeMount = slotRoot.getObjectByName('tn_reaper_blade');
    assert.ok(eclipseRingPivot instanceof THREE.Group, 'nightlord_reaper_echo missing tn_reaper_eclipse_ring');
    assert.ok(bladeMount instanceof THREE.Group, 'nightlord_reaper_echo missing tn_reaper_blade');

    assert.ok(
      eclipseRingPivot.position.z <= -0.28,
      `nightlord_reaper_echo: eclipseRingPivot must be cleanly recessed behind scythe (z=${eclipseRingPivot.position.z.toFixed(3)} > -0.28)`,
    );

    const ringBox = computeVisibleWorldBox3(eclipseRingPivot);
    const bladeBox = computeVisibleWorldBox3(bladeMount);
    assert.equal(ringBox.isEmpty(), false, 'nightlord_reaper_echo: eclipse ring bounds must be non-empty');
    assert.equal(bladeBox.isEmpty(), false, 'nightlord_reaper_echo: scythe blade bounds must be non-empty');

    const eclipseOuterR = Math.max(Math.abs(ringBox.min.x), Math.abs(ringBox.max.x));
    const scytheMaxX = bladeBox.max.x;
    assert.ok(
      scytheMaxX > eclipseOuterR + 0.25,
      `nightlord_reaper_echo: scythe blade must extend boldly outside eclipse ring `
      + `(scytheMaxX=${scytheMaxX.toFixed(3)} <= eclipseOuterR=${eclipseOuterR.toFixed(3)} + 0.25)`,
    );
  }

  // 4C. tempest_drake_echo: upper plasmaCobalt lightning helix clears the drake head/jaw (rEnd >= 0.52)
  //     and muscular shoulder pauldrons + chest collar bridge sternum -> neck -> wing roots
  {
    view.clear();
    const dur = 3.0;
    view.spawnEcho('tempest_drake_echo', 0, 0, 0, { duration: dur, scale: 1.0, yaw: 0 });
    advanceToAge(view, 0, dur * 0.34, 0.04);

    const slotRoot = findSingleActiveSlot(view, 'tempest_drake_echo');
    const plasmaCobalt = slotRoot.getObjectByName('tn_drake_plasma_cobalt');
    assert.ok(plasmaCobalt instanceof THREE.Mesh, 'tempest_drake_echo missing tn_drake_plasma_cobalt');

    const pos = plasmaCobalt.geometry.attributes.position as THREE.BufferAttribute;
    assert.ok(pos && pos.count > 0, 'tn_drake_plasma_cobalt must have position vertices');

    // Measure upper helix radius near yEnd (top 5% of helix height)
    let maxY = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y > maxY) maxY = y;
    }
    let topRadiusSum = 0;
    let topCount = 0;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) >= maxY - 0.08) {
        topRadiusSum += Math.hypot(pos.getX(i), pos.getZ(i));
        topCount++;
      }
    }
    assert.ok(topCount > 0, 'tn_drake_plasma_cobalt must have upper-helix vertices near yEnd');
    const upperRadius = topRadiusSum / topCount;
    assert.ok(
      upperRadius >= 0.52,
      `tempest_drake_echo: upper plasmaCobalt helix must clear drake head/jaw (rEnd≈${upperRadius.toFixed(3)} < 0.52)`,
    );

    assert.ok(slotRoot.getObjectByName('tn_drake_pauldron_l'), 'tempest_drake_echo missing left shoulder pauldron');
    assert.ok(slotRoot.getObjectByName('tn_drake_pauldron_r'), 'tempest_drake_echo missing right shoulder pauldron');
    assert.ok(slotRoot.getObjectByName('tn_drake_chest_collar'), 'tempest_drake_echo missing armored chest collar');
  }

  // 4D. frost_valkyrie_echo: lifted metallic ice-silver halberd contrast & widened upper frost helix clearance
  {
    view.clear();
    const slotRoot = getSlotRoot(view, 'frost_valkyrie_echo', 0);
    for (const partName of ['sf_frost_spearhead', 'sf_frost_halberd_axe', 'sf_frost_counter_beak'] as const) {
      const mesh = slotRoot.getObjectByName(partName);
      assert.ok(mesh instanceof THREE.Mesh, `frost_valkyrie_echo missing ${partName}`);
      const col = mesh.geometry.attributes.color as THREE.BufferAttribute | undefined;
      assert.ok(col && col.count > 0, `${partName} must have baked vertex colors`);
      let peakBlue = 0;
      for (let i = 0; i < col.count; i++) {
        if (col.getZ(i) > peakBlue) peakBlue = col.getZ(i);
      }
      assert.ok(
        peakBlue >= 0.35 && peakBlue <= 0.90,
        `frost_valkyrie_echo ${partName}: metallic ice-silver rim must gleam cleanly in [0.35..0.90] (got ${peakBlue.toFixed(4)})`,
      );
    }

    const frostRibbon = slotRoot.getObjectByName('sf_frost_ribbon_sapphire_a');
    assert.ok(frostRibbon instanceof THREE.Mesh, 'frost_valkyrie_echo missing sf_frost_ribbon_sapphire_a');
    const pos = frostRibbon.geometry.attributes.position as THREE.BufferAttribute;
    let maxY = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) > maxY) maxY = pos.getY(i);
    }
    let topRadiusSum = 0;
    let topCount = 0;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) >= maxY - 0.08) {
        topRadiusSum += Math.hypot(pos.getX(i), pos.getZ(i));
        topCount++;
      }
    }
    const upperFrostR = topRadiusSum / Math.max(1, topCount);
    assert.ok(
      upperFrostR >= 0.38,
      `frost_valkyrie_echo: upper frost helix should frame halberd head cleanly (rEnd≈${upperFrostR.toFixed(3)} < 0.38)`,
    );
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});
