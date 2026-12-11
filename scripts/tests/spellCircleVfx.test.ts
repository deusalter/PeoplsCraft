// Milestone B17: Unit tests for Pooled, Zero-Allocation Sculpted 3D Elemental Spell-Cast Circles,
// Ground Mandalas & Invocation Seals (`src/render/spellCircleVfx.ts`).
// 1. Static & Runtime AAA Craft Audit (zero BoxGeometry/BoxBufferGeometry, zero AdditiveBlending,
//    NormalBlending + Math.pow(..., 2.2) sRGB-to-linear decoding, srgbHexToLinear accuracy,
//    >= 12 visible meshes & >= 300 tris per kind, strict NormalBlending & HDR <= 1.8001 across
//    every MeshBasicMaterial & ShaderMaterial uniform including colorHex: 0xffffff)
// 2. Grounded Bounds (minY >= 0.005 on every active frame) & 3-Phase Lifecycle Choreography
//    (Cast-In Unfold -> Active Arcane Rotation/Pulse -> Harmonic Dissolve -> Clean Expiry)
// 3. Zero-Allocation Pooling, spawn() + syncCircles(), Oldest-Slot Recycling, clear(), & Idempotent dispose()
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  SPELL_CIRCLE_KINDS,
  SPELL_CIRCLE_MAX_HDR,
  SPELL_CIRCLE_SPECS,
  SpellCircleVfxView,
  srgbHexToLinear,
  type SpellCircleKind,
  type SpellCircleSpec,
  type SpellCircleSyncEntry,
} from '../../src/render/spellCircleVfx';

const EXPECTED_KINDS: readonly SpellCircleKind[] = [
  'solar_sanctum',
  'frost_domain',
  'storm_conduit',
  'eclipse_rift_seal',
];

const POOL_PER_KIND = 4;
const HDR_LIMIT = SPELL_CIRCLE_MAX_HDR + 1e-4;
const MIN_GROUNDED_Y = 0.005;

const SPEC_BY_KIND = new Map<SpellCircleKind, SpellCircleSpec>(
  SPELL_CIRCLE_SPECS.map((s) => [s.key, s]),
);

function getSpec(kind: SpellCircleKind): SpellCircleSpec {
  const spec = SPEC_BY_KIND.get(kind);
  assert.ok(spec, `SPELL_CIRCLE_SPECS missing spec for "${kind}"`);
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

function getSlotRoot(view: SpellCircleVfxView, kind: SpellCircleKind, slotIndex = 0): THREE.Group {
  const root = view.group.getObjectByName(`spell_circle_${kind}_${slotIndex}`);
  assert.ok(root instanceof THREE.Group, `missing pooled slot root "spell_circle_${kind}_${slotIndex}"`);
  return root;
}

function findSingleActiveSlot(view: SpellCircleVfxView, kind: SpellCircleKind): THREE.Group {
  const prefix = `spell_circle_${kind}_`;
  const active: THREE.Group[] = [];
  for (const child of view.group.children) {
    if (child instanceof THREE.Group && child.name.startsWith(prefix) && child.visible) {
      active.push(child);
    }
  }
  assert.equal(active.length, 1, `expected exactly 1 active slot for "${kind}" (found ${active.length})`);
  return active[0];
}

/** Steps `view.update(dt)` in sub-steps <= stepDt (well below 0.25s clamp) until reaching targetAge. */
function advanceToAge(
  view: SpellCircleVfxView,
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

interface CircleSnapshot {
  box: THREE.Box3;
  size: THREE.Vector3;
  radius: number;
  volume: number;
  avgOpacity: number;
  hdrPeak: number;
  transforms: number[];
}

function captureSlotSnapshot(slotRoot: THREE.Group): CircleSnapshot {
  const box = computeVisibleWorldBox3(slotRoot);
  const size = new THREE.Vector3();
  if (!box.isEmpty()) box.getSize(size);

  const transforms: number[] = [];
  let opacitySum = 0;
  let opacityCount = 0;
  let hdrPeak = 0;
  const seenMats = new Set<THREE.Material>();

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
  };
}

function transformDelta(a: CircleSnapshot, b: CircleSnapshot): number {
  const n = Math.min(a.transforms.length, b.transforms.length);
  let diff = 0;
  for (let i = 0; i < n; i++) {
    diff += Math.abs(a.transforms[i] - b.transforms[i]);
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

test('SpellCircleVfxView: Static & Runtime AAA Craft Audit (all 4 kinds, sRGB->linear, zero BoxGeometry/AdditiveBlending, HDR <= 1.80)', () => {
  // 1A. Static source audit on src/render/spellCircleVfx.ts
  const srcPath = path.resolve(process.cwd(), 'src/render/spellCircleVfx.ts');
  const srcText = fs.readFileSync(srcPath, 'utf8');
  const codeOnly = srcText
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

  assert.equal(/\bBoxGeometry\b/.test(codeOnly), false, 'spellCircleVfx.ts must contain ZERO literal BoxGeometry');
  assert.equal(/\bBoxBufferGeometry\b/.test(codeOnly), false, 'spellCircleVfx.ts must contain ZERO literal BoxBufferGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(codeOnly), false, 'spellCircleVfx.ts must contain ZERO literal AdditiveBlending');
  assert.match(
    codeOnly,
    /\bNormalBlending\b/,
    'spellCircleVfx.ts must explicitly configure THREE.NormalBlending',
  );
  assert.match(
    codeOnly,
    /Math\.pow\(.+?,\s*2\.2\)/,
    'spellCircleVfx.ts must perform Math.pow(..., 2.2) sRGB-to-linear decoding',
  );

  // 1B. Verify srgbHexToLinear decoding accuracy
  const linWhite = srgbHexToLinear(0xffffff);
  assert.ok(Math.abs(linWhite[0] - 1) < 1e-6 && Math.abs(linWhite[1] - 1) < 1e-6 && Math.abs(linWhite[2] - 1) < 1e-6,
    `srgbHexToLinear(0xffffff) must decode to [1, 1, 1] (got [${linWhite.join(', ')}])`);

  const linBlack = srgbHexToLinear(0x000000);
  assert.ok(Math.abs(linBlack[0]) < 1e-6 && Math.abs(linBlack[1]) < 1e-6 && Math.abs(linBlack[2]) < 1e-6,
    `srgbHexToLinear(0x000000) must decode to [0, 0, 0] (got [${linBlack.join(', ')}])`);

  const expectedMid = Math.pow(128 / 255, 2.2);
  const linMid = srgbHexToLinear(0x808080);
  for (let c = 0; c < 3; c++) {
    assert.ok(
      Math.abs(linMid[c] - expectedMid) < 1e-6,
      `srgbHexToLinear(0x808080)[${c}] must equal Math.pow(128/255, 2.2)≈${expectedMid.toFixed(6)} (got ${linMid[c]})`,
    );
  }

  const linCustom = srgbHexToLinear(0xff8040);
  assert.ok(Math.abs(linCustom[0] - 1) < 1e-6, 'srgbHexToLinear red channel check');
  assert.ok(Math.abs(linCustom[1] - Math.pow(0x80 / 255, 2.2)) < 1e-6, 'srgbHexToLinear green channel check');
  assert.ok(Math.abs(linCustom[2] - Math.pow(0x40 / 255, 2.2)) < 1e-6, 'srgbHexToLinear blue channel check');

  // 1C. Verify exported kinds, specs, and HDR ceiling
  assert.deepEqual(
    [...SPELL_CIRCLE_KINDS],
    [...EXPECTED_KINDS],
    'SPELL_CIRCLE_KINDS must contain the exact 4 spell circle archetypes',
  );
  assert.equal(SPELL_CIRCLE_MAX_HDR, 1.8, 'SPELL_CIRCLE_MAX_HDR must equal 1.8');
  assert.equal(SPELL_CIRCLE_SPECS.length, 4, 'SPELL_CIRCLE_SPECS must contain all 4 specs');
  assert.deepEqual(
    SPELL_CIRCLE_SPECS.map((s) => s.key),
    [...EXPECTED_KINDS],
    'SPELL_CIRCLE_SPECS keys must match SPELL_CIRCLE_KINDS',
  );
  for (const spec of SPELL_CIRCLE_SPECS) {
    assert.ok(spec.label.length > 0, `${spec.key}: spec.label must be non-empty`);
    assert.ok(spec.defaultRadius > 0.5 && spec.defaultRadius < 8.0, `${spec.key}: spec.defaultRadius out of range`);
    assert.ok(spec.defaultDuration >= 1.0 && spec.defaultDuration <= 12.0, `${spec.key}: spec.defaultDuration out of range`);
    for (const ch of [...spec.primaryHdr, ...spec.secondaryHdr, ...spec.darkCoreRgb]) {
      assert.ok(
        Number.isFinite(ch) && ch >= 0 && ch <= HDR_LIMIT,
        `${spec.key}: spec RGB/HDR channel ${ch} must stay in [0..${HDR_LIMIT}]`,
      );
    }
  }

  // 1D. Runtime sculpted geometry & material audit at active phase (u ≈ 0.45)
  const scene = new THREE.Scene();
  const view = new SpellCircleVfxView(scene);

  // Verify zero BoxGeometry, descriptive mesh .name hygiene, and finite vertex positions across entire pre-allocated pool
  const poolMeshes = collectMeshes(view.group);
  assert.ok(
    poolMeshes.length >= 4 * POOL_PER_KIND * 12,
    `expected rich pre-allocated sculpted mesh pool across 4x${POOL_PER_KIND} slots (got ${poolMeshes.length})`,
  );
  for (const mesh of poolMeshes) {
    assert.ok(
      typeof mesh.name === 'string' && mesh.name.trim().length > 0 && mesh.name !== 'unnamed_mesh',
      `every pooled mesh across all 4 archetypes must have a descriptive .name (got "${mesh.name}")`,
    );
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

  // Spawn all 4 kinds with uniform duration = 4.0s and advance to active phase (u = 0.45 -> age = 1.80s)
  const auditDuration = 4.0;
  for (let i = 0; i < SPELL_CIRCLE_KINDS.length; i++) {
    const kind = SPELL_CIRCLE_KINDS[i];
    const spec = getSpec(kind);
    const id = view.spawn(kind, i * 8.0, 0, 0, spec.defaultRadius, auditDuration, { yaw: i * 0.25 });
    assert.ok(id >= 0, `spawn(${kind}) must return valid slot id`);
  }
  assert.equal(view.activeCount(), 4, 'all 4 spell circle kinds must be active');

  advanceToAge(view, 0, auditDuration * 0.45, 0.05);

  let foundSolarFresnelShader = false;
  for (const kind of SPELL_CIRCLE_KINDS) {
    const slotRoot = findSingleActiveSlot(view, kind);
    assertAllTransformsFinite(slotRoot, `${kind} @ active u=0.45`);

    const visibleMeshes = collectVisibleMeshes(slotRoot);
    const tris = countTriangles(visibleMeshes);
    const box = computeVisibleWorldBox3(slotRoot);
    const size = new THREE.Vector3();
    if (!box.isEmpty()) box.getSize(size);

    assert.ok(
      visibleMeshes.length >= 12,
      `${kind}: expected >= 12 visible sculpted meshes at active u=0.45 (got ${visibleMeshes.length})`,
    );
    assert.ok(
      tris >= 300,
      `${kind}: expected >= 300 sculpted triangles at active u=0.45 (got ${tris})`,
    );
    assert.equal(box.isEmpty(), false, `${kind}: active bounding box must be non-empty`);
    for (const v of [box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z]) {
      assert.ok(Number.isFinite(v), `${kind}: active bounding box coordinate must be finite (got ${v})`);
    }
    assert.ok(
      size.x > 0.5 && size.z > 0.5 && size.y > 0.05,
      `${kind}: active bounding box must have non-zero 3D volume (size=${size.x.toFixed(2)}x${size.y.toFixed(2)}x${size.z.toFixed(2)})`,
    );

    if (kind === 'solar_sanctum') {
      slotRoot.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m instanceof THREE.ShaderMaterial && m.uniforms?.uColor?.value instanceof THREE.Color) {
            foundSolarFresnelShader = true;
          }
        }
      });
    }
  }
  assert.equal(foundSolarFresnelShader, true, 'solar_sanctum must include its NormalBlending Fresnel rim ShaderMaterial with uColor uniform');

  // Traverse EVERY material across default palette AND bright custom colorHex: 0xffffff at unfold, active, dissolve
  const palettes: Array<{ label: string; colorHex: number | undefined }> = [
    { label: 'default palette', colorHex: undefined },
    { label: 'bright white override 0xffffff', colorHex: 0xffffff },
  ];

  for (const palette of palettes) {
    view.clear();
    for (let i = 0; i < SPELL_CIRCLE_KINDS.length; i++) {
      const kind = SPELL_CIRCLE_KINDS[i];
      const spec = getSpec(kind);
      view.spawn(kind, i * 8.0, 0, 0, spec.defaultRadius, auditDuration, {
        yaw: 0.2 * i,
        colorHex: palette.colorHex,
        intensity: 1.0,
      });
    }
    assertMaterialsAndHdrAudit(view.group, `${palette.label} @ spawn u=0.00`);

    let age = 0;
    for (const [phaseLabel, uTarget] of [
      ['cast-in unfold', 0.08],
      ['active arcane pulse', 0.45],
      ['harmonic dissolve', 0.90],
    ] as const) {
      age = advanceToAge(view, age, auditDuration * uTarget, 0.05);
      assertAllTransformsFinite(view.group, `${palette.label} @ ${phaseLabel} u=${uTarget}`);
      assertMaterialsAndHdrAudit(view.group, `${palette.label} @ ${phaseLabel} u=${uTarget}`);
    }
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Suite 2 — Grounded Bounds (minY >= 0.005) & 3-Phase Lifecycle Choreography
// ============================================================================

test('SpellCircleVfxView: Grounded Bounds (minY >= 0.005) & 3-Phase Lifecycle Choreography (Unfold -> Active Motion -> Dissolve -> Expiry)', () => {
  const scene = new THREE.Scene();
  const view = new SpellCircleVfxView(scene);

  for (const kind of SPELL_CIRCLE_KINDS) {
    const spec = getSpec(kind);
    const dur = spec.defaultDuration;

    // 2A. Full-lifetime grounded floor clearance audit (u = 0.00 -> 1.05 in 24 steps)
    {
      view.clear();
      const id = view.spawn(kind, 0, 0, 0, spec.defaultRadius, dur);
      assert.ok(id >= 0, `${kind}: spawn must return valid slot id`);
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
          assert.equal(box.isEmpty(), false, `${kind}: visible geometry required at u=${u.toFixed(3)}`);
          assert.ok(
            box.min.y >= MIN_GROUNDED_Y,
            `${kind} @ u=${u.toFixed(3)} (age=${age.toFixed(3)}s/${dur}s): `
            + `must stay cleanly grounded above floor without clipping/z-fighting `
            + `(minY=${box.min.y.toFixed(5)} < ${MIN_GROUNDED_Y})`,
          );
          activeFramesChecked++;
        }
      }

      assert.ok(activeFramesChecked >= 20, `${kind}: expected >= 20 active frames audited (got ${activeFramesChecked})`);
      assert.equal(view.activeCount(), 0, `${kind}: must auto-expire once age >= duration (${dur}s)`);
      assert.equal(slotRoot.visible, false, `${kind}: slot root must hide cleanly on expiry`);
    }

    // 2B. Distinct 3-Phase Choreography (Cast-In Unfold -> Active Rotation/Pulse -> Harmonic Dissolve -> Expiry)
    {
      view.clear();
      view.spawn(kind, 0, 0, 0, spec.defaultRadius, dur);
      const slotRoot = findSingleActiveSlot(view, kind);

      let age = 0;

      // Cast-In Unfold: u ≈ 0.02 -> u ≈ 0.16 expands bounding radius/volume measurably
      age = advanceToAge(view, age, dur * 0.02, 0.02);
      const unfoldEarly = captureSlotSnapshot(slotRoot);
      assert.equal(unfoldEarly.box.isEmpty(), false, `${kind}: visible geometry at early unfold u=0.02`);

      age = advanceToAge(view, age, dur * 0.16, 0.02);
      const unfoldLate = captureSlotSnapshot(slotRoot);
      assert.equal(unfoldLate.box.isEmpty(), false, `${kind}: visible geometry at late unfold u=0.16`);

      const expandedMeasurably =
        unfoldLate.radius > unfoldEarly.radius + 0.05
        || unfoldLate.volume > unfoldEarly.volume * 1.15;
      assert.ok(
        expandedMeasurably,
        `${kind}: cast-in unfold (u=0.02 -> u=0.16) must measurably expand bounding radius/volume `
        + `(radius ${unfoldEarly.radius.toFixed(3)}->${unfoldLate.radius.toFixed(3)}, `
        + `vol ${unfoldEarly.volume.toFixed(3)}->${unfoldLate.volume.toFixed(3)})`,
      );

      // Active Arcane Rotation/Pulse: u ≈ 0.30 -> u ≈ 0.48 -> u ≈ 0.65 exhibits genuine frame-to-frame motion
      age = advanceToAge(view, age, dur * 0.30, 0.04);
      const activeEarly = captureSlotSnapshot(slotRoot);

      age = advanceToAge(view, age, dur * 0.48, 0.04);
      const activePeak = captureSlotSnapshot(slotRoot);

      age = advanceToAge(view, age, dur * 0.65, 0.04);
      const activeLate = captureSlotSnapshot(slotRoot);

      const motionFirstHalf = transformDelta(activeEarly, activePeak);
      const motionSecondHalf = transformDelta(activePeak, activeLate);
      const totalActiveMotion = transformDelta(activeEarly, activeLate);
      assert.ok(
        motionFirstHalf > 0.25 && motionSecondHalf > 0.25 && totalActiveMotion > 0.45,
        `${kind}: active phase (u=0.30->0.48->0.65) must exhibit continuous arcane rotation/pulse motion `
        + `(d1=${motionFirstHalf.toFixed(3)}, d2=${motionSecondHalf.toFixed(3)}, total=${totalActiveMotion.toFixed(3)})`,
      );

      // Harmonic Dissolve: u ≈ 0.84 -> u ≈ 0.96 dims opacity/HDR cleanly compared to peak active (u ≈ 0.48)
      age = advanceToAge(view, age, dur * 0.84, 0.04);
      const dissEarly = captureSlotSnapshot(slotRoot);

      age = advanceToAge(view, age, dur * 0.96, 0.04);
      const dissLate = captureSlotSnapshot(slotRoot);

      const dimmedVsPeak =
        dissLate.avgOpacity < activePeak.avgOpacity * 0.65
        || dissLate.hdrPeak < activePeak.hdrPeak * 0.72;
      assert.ok(
        dimmedVsPeak,
        `${kind}: harmonic dissolve at u=0.96 must dim cleanly vs active peak u=0.48 `
        + `(opacity ${activePeak.avgOpacity.toFixed(3)}->${dissLate.avgOpacity.toFixed(3)}, `
        + `hdrPeak ${activePeak.hdrPeak.toFixed(3)}->${dissLate.hdrPeak.toFixed(3)})`,
      );
      const dimmedMonotonically =
        dissLate.avgOpacity < dissEarly.avgOpacity - 0.02
        || dissLate.hdrPeak < dissEarly.hdrPeak - 0.02;
      assert.ok(
        dimmedMonotonically,
        `${kind}: harmonic dissolve must dim progressively from u=0.84 to u=0.96 `
        + `(opacity ${dissEarly.avgOpacity.toFixed(3)}->${dissLate.avgOpacity.toFixed(3)}, `
        + `hdrPeak ${dissEarly.hdrPeak.toFixed(3)}->${dissLate.hdrPeak.toFixed(3)})`,
      );

      // Clean Expiry past duration
      age = advanceToAge(view, age, dur + 0.12, 0.04);
      assert.equal(view.activeCount(), 0, `${kind}: activeCount() must drop to 0 past duration`);
      assert.equal(slotRoot.visible, false, `${kind}: slot root must be hidden after expiry`);
    }
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Suite 3 — Zero-Allocation Pooling, spawn() + syncCircles(), Recycling, clear(), & Idempotent dispose()
// ============================================================================

test('SpellCircleVfxView: Zero-Allocation Pooling, spawn() + syncCircles(), Oldest-Slot Recycling, clear(), & Idempotent dispose()', () => {
  const scene = new THREE.Scene();
  const view = new SpellCircleVfxView(scene);

  assert.equal(scene.children.includes(view.group), true, 'constructor must add view.group to scene');
  assert.equal(view.activeCount(), 0, 'starts with activeCount() === 0');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `pooled slot "${child.name}" must start hidden`);
  }

  // Record exact baseline GPU & scene-graph resource sets immediately after construction
  const baseline = snapshotPoolResources(view.group);
  assert.equal(
    baseline.rootChildCount,
    SPELL_CIRCLE_KINDS.length * POOL_PER_KIND,
    `expected ${SPELL_CIRCLE_KINDS.length * POOL_PER_KIND} pre-allocated pooled slot roots`,
  );
  assert.ok(baseline.meshCount >= 4 * POOL_PER_KIND * 12, `expected rich pre-allocated sculpted pool (got ${baseline.meshCount} meshes)`);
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

  // 3A. Spawning 6 circles of the same kind caps activeCount() at pool capacity (4) & recycles oldest slot cleanly
  const sameKindIds: number[] = [];
  for (let i = 0; i < 6; i++) {
    const id = view.spawn('solar_sanctum', i * 5.0, 0, 0, 2.2 + i * 0.15, 5.0, {
      yaw: i * 0.3,
      colorHex: i === 5 ? 0xffffff : undefined,
    });
    assert.ok(id >= 0, `solar_sanctum spawn #${i} must return valid slot id`);
    sameKindIds.push(id);
  }
  assert.equal(view.activeCount(), POOL_PER_KIND, `spawning 6 solar_sanctum circles must cap activeCount() at ${POOL_PER_KIND}`);
  assert.equal(sameKindIds[4], sameKindIds[0], '5th concurrent spawn must recycle oldest slot (slot 0)');
  assert.equal(sameKindIds[5], sameKindIds[1], '6th concurrent spawn must recycle second-oldest slot (slot 1)');
  for (let step = 0; step < 5; step++) {
    view.update(0.05);
    assertAllTransformsFinite(view.group, `same-kind recycle update ${step}`);
    assertMaterialsAndHdrAudit(view.group, `same-kind recycle update ${step}`);
  }
  assertZeroAllocations('after spawning 6 same-kind circles + updates');

  // 3B. clear() resets activeCount() to 0 and hides all roots
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `clear() must hide slot root "${child.name}"`);
  }
  assertZeroAllocations('after clear()');

  // 3C. syncCircles(entries, dt, time): activate 4 circles -> unfold 0.5s -> update in-place -> omit 2 -> dissolve -> drop to 2
  let simTime = 10.0;
  const makeFourEntries = (offsetX: number, radiusScale: number): SpellCircleSyncEntry[] => [
    { id: 'sync-solar', kind: 'solar_sanctum', x: -9 + offsetX, y: 0, z: 0, radius: 2.2 * radiusScale, yaw: 0.1 },
    { id: 'sync-frost', kind: 'frost_domain', x: -3 + offsetX, y: 0, z: 0, radius: 2.3 * radiusScale, yaw: 0.2 },
    { id: 'sync-storm', kind: 'storm_conduit', x: 3 + offsetX, y: 0, z: 0, radius: 2.4 * radiusScale, yaw: 0.3 },
    { id: 'sync-eclipse', kind: 'eclipse_rift_seal', x: 9 + offsetX, y: 0, z: 0, radius: 2.5 * radiusScale, yaw: 0.4, colorHex: 0xffffff },
  ];

  // Initial sync activates 4 slots
  simTime += 0.05;
  view.syncCircles(makeFourEntries(0, 1.0), 0.05, simTime);
  assert.equal(view.activeCount(), 4, 'syncCircles with 4 entries must activate 4 slots');

  // Unfold smoothly over 0.5s (10 steps of 0.05s) while updating positions & radii in-place
  for (let i = 1; i <= 10; i++) {
    simTime += 0.05;
    view.syncCircles(makeFourEntries(i * 0.25, 1.0 + i * 0.02), 0.05, simTime);
    assert.equal(view.activeCount(), 4, `syncCircles unfold step ${i} must keep 4 active circles`);
  }
  assertZeroAllocations('after syncCircles 4-entry unfold + in-place updates');
  assertMaterialsAndHdrAudit(view.group, 'syncCircles 4-entry active state');

  // Confirm updated positions took effect in-place on slot 0 of each kind
  const finalOffsetX = 10 * 0.25;
  const expectedXByKind: Record<SpellCircleKind, number> = {
    solar_sanctum: -9 + finalOffsetX,
    frost_domain: -3 + finalOffsetX,
    storm_conduit: 3 + finalOffsetX,
    eclipse_rift_seal: 9 + finalOffsetX,
  };
  for (const kind of SPELL_CIRCLE_KINDS) {
    const slotRoot = findSingleActiveSlot(view, kind);
    assert.ok(
      Math.abs(slotRoot.position.x - expectedXByKind[kind]) < 1e-5,
      `${kind}: syncCircles must update position in-place (expected x=${expectedXByKind[kind]}, got ${slotRoot.position.x})`,
    );
    const box = computeVisibleWorldBox3(slotRoot);
    assert.ok(box.min.y >= MIN_GROUNDED_Y, `${kind}: synced circle must remain grounded (minY=${box.min.y.toFixed(4)})`);
  }

  // Omit 2 entries (keep only solar_sanctum & storm_conduit) -> triggers harmonic dissolve on omitted 2
  const twoEntries: SpellCircleSyncEntry[] = [
    { id: 'sync-solar', kind: 'solar_sanctum', x: -6.5, y: 0, z: 0, radius: 2.4, yaw: 0.1 },
    { id: 'sync-storm', kind: 'storm_conduit', x: 5.5, y: 0, z: 0, radius: 2.6, yaw: 0.3 },
  ];

  // Immediately after omitting 2 entries (dt = 0.05s < SYNC_DISSOLVE_DURATION 0.36s), all 4 remain active while dissolving
  simTime += 0.05;
  view.syncCircles(twoEntries, 0.05, simTime);
  assert.equal(
    view.activeCount(),
    4,
    'omitting 2 synced entries must keep activeCount() === 4 briefly while harmonic dissolve runs',
  );

  // Advance another 0.45s (9 steps of 0.05s; total dissolve elapsed 0.50s > 0.36s) -> drops cleanly to 2
  for (let i = 0; i < 9; i++) {
    simTime += 0.05;
    view.syncCircles(twoEntries, 0.05, simTime);
  }
  assert.equal(view.activeCount(), 2, 'after 0.45s dissolve window, activeCount() must drop to 2');
  assert.equal(getSlotRoot(view, 'solar_sanctum', 0).visible, true, 'retained solar_sanctum must remain visible');
  assert.equal(getSlotRoot(view, 'storm_conduit', 0).visible, true, 'retained storm_conduit must remain visible');
  assert.equal(getSlotRoot(view, 'frost_domain', 0).visible, false, 'omitted frost_domain must hide after harmonic dissolve');
  assert.equal(getSlotRoot(view, 'eclipse_rift_seal', 0).visible, false, 'omitted eclipse_rift_seal must hide after harmonic dissolve');
  assertZeroAllocations('after syncCircles partial omit + harmonic dissolve');

  // Verify clear() again cleans up synced circles cleanly
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset synced activeCount() to 0');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `clear() must hide synced slot root "${child.name}"`);
  }

  // 3D. Instrument dispose() on every baseline GPU resource to verify idempotent double dispose()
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

  // Post-dispose spawn() / syncCircles() / update() are safe no-ops
  assert.equal(view.spawn('solar_sanctum', 0, 0, 0), -1, 'spawn() after dispose() must return -1');
  assert.equal(view.spawn('eclipse_rift_seal', 1, 0, 2, 2.5, 4.0, { colorHex: 0xffffff }), -1, 'spawn() after dispose() must return -1');
  assert.doesNotThrow(() => view.syncCircles(twoEntries, 0.05, simTime + 0.05), 'syncCircles() after dispose() must not throw');
  assert.doesNotThrow(() => view.update(0.05), 'update() after dispose() must not throw');
  assert.equal(view.activeCount(), 0, 'activeCount() stays 0 after post-dispose calls');
  assert.equal(scene.children.length, 0, 'scene.children stays empty after post-dispose calls');
});

// ============================================================================
// Suite 4 — P2 Polish Audit: Named Mesh Telemetry, Continuous Storm Conduit Arcs,
//           Solar Sanctum Rising Embers & Eclipse Amethyst Bevel Contrast
// ============================================================================

test('SpellCircleVfxView: P2 Polish Audit (zero unnamed meshes, continuous 4-spire storm arcs, bolder solar embers, eclipse amethyst rims)', () => {
  const scene = new THREE.Scene();
  const view = new SpellCircleVfxView(scene);

  // 4A. Zero unnamed meshes across all 4 archetypes (every slot & node)
  for (const kind of SPELL_CIRCLE_KINDS) {
    const slotRoot = getSlotRoot(view, kind, 0);
    const meshes = collectMeshes(slotRoot);
    assert.ok(meshes.length >= 12, `${kind}: expected >= 12 sculpted meshes in slot 0`);
    for (const mesh of meshes) {
      assert.ok(
        mesh.name.trim().length > 0 && mesh.name !== 'unnamed_mesh' && !/^mesh$/i.test(mesh.name),
        `${kind}: mesh must carry a descriptive .name (got "${mesh.name}")`,
      );
    }
  }

  // 4B. storm_conduit: all 4 perimeter crown-to-crown lightning spans stay continuously visible
  //     with dynamic radial crackle modulation across every active frame (zero binary dropout)
  {
    const spec = getSpec('storm_conduit');
    const dur = 4.0;
    view.spawn('storm_conduit', 0, 0, 0, spec.defaultRadius, dur);
    const stormSlot = findSingleActiveSlot(view, 'storm_conduit');

    const perimArcs: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const arc = stormSlot.getObjectByName(`storm_perim_arc_${i}`);
      assert.ok(arc instanceof THREE.Mesh, `storm_conduit must expose named mesh "storm_perim_arc_${i}"`);
      perimArcs.push(arc);
    }

    const minThick = [Infinity, Infinity, Infinity, Infinity];
    const maxThick = [0, 0, 0, 0];

    // Step finely across the entire active window (u = 0.20..0.80, 48 frames across multiple crackle cycles)
    let age = advanceToAge(view, 0, dur * 0.20, 0.04);
    const activeFrames = 48;
    for (let f = 0; f < activeFrames; f++) {
      const targetAge = dur * (0.20 + (f / (activeFrames - 1)) * 0.60);
      if (f > 0) {
        age = advanceToAge(view, age, targetAge, 0.025);
      }
      for (let i = 0; i < 4; i++) {
        const arc = perimArcs[i];
        assert.equal(
          arc.visible,
          true,
          `storm_conduit perimeter bridge storm_perim_arc_${i} must stay continuously visible at active frame ${f} (age=${age.toFixed(3)}s)`,
        );
        assert.ok(
          arc.scale.x >= 0.45 && arc.scale.y >= 0.45 && arc.scale.x <= 1.50,
          `storm_perim_arc_${i} radial crackle scale must modulate cleanly (got scale.x=${arc.scale.x.toFixed(3)})`,
        );
        assert.ok(
          arc.scale.z > 1.0,
          `storm_perim_arc_${i} must span crown-to-crown distance (got scale.z=${arc.scale.z.toFixed(3)})`,
        );
        minThick[i] = Math.min(minThick[i], arc.scale.x);
        maxThick[i] = Math.max(maxThick[i], arc.scale.x);
      }
    }

    for (let i = 0; i < 4; i++) {
      assert.ok(
        maxThick[i] - minThick[i] > 0.25,
        `storm_perim_arc_${i} must exhibit dynamic crackle radial modulation across active frames (min=${minThick[i].toFixed(3)}, max=${maxThick[i].toFixed(3)})`,
      );
    }
    assertMaterialsAndHdrAudit(stormSlot, 'storm_conduit continuous perimeter lightning audit');
  }

  // 4C. solar_sanctum: bolder rising golden ember crystals & extended hover arc
  {
    view.clear();
    const spec = getSpec('solar_sanctum');
    const dur = 4.0;
    view.spawn('solar_sanctum', 0, 0, 0, spec.defaultRadius, dur);
    const solarSlot = findSingleActiveSlot(view, 'solar_sanctum');

    const ember0 = solarSlot.getObjectByName('solar_ember_0');
    assert.ok(ember0 instanceof THREE.Mesh, 'solar_sanctum must expose solar_ember_0');
    ember0.geometry.computeBoundingBox();
    const localSize = new THREE.Vector3();
    ember0.geometry.boundingBox?.getSize(localSize);
    assert.ok(
      localSize.y >= 0.145 && localSize.x >= 0.075,
      `solar_sanctum ember crystal geometry must be scaled up ~+35% (got ${localSize.x.toFixed(3)}x${localSize.y.toFixed(3)})`,
    );

    let maxEmberY = 0;
    let age = advanceToAge(view, 0, dur * 0.25, 0.04);
    for (let f = 0; f < 30; f++) {
      age = advanceToAge(view, age, dur * (0.25 + (f / 29) * 0.50), 0.04);
      for (let i = 0; i < 10; i++) {
        const ember = solarSlot.getObjectByName(`solar_ember_${i}`);
        if (ember && ember.visible) {
          maxEmberY = Math.max(maxEmberY, ember.position.y);
        }
      }
    }
    assert.ok(
      maxEmberY >= 0.98,
      `solar_sanctum rising ember arc must extend cleanly above y=0.98 at default radius (got maxY=${maxEmberY.toFixed(3)})`,
    );
  }

  // 4D. eclipse_rift_seal: boosted amethyst rim bevels on major & minor obsidian crescent arcs (strictly <= 1.80 HDR)
  {
    view.clear();
    const spec = getSpec('eclipse_rift_seal');
    view.spawn('eclipse_rift_seal', 0, 0, 0, spec.defaultRadius, 4.0);
    advanceToAge(view, 0, 1.8, 0.05);
    const eclipseSlot = findSingleActiveSlot(view, 'eclipse_rift_seal');

    for (const arcName of ['eclipse_major_obsidian_arc', 'eclipse_minor_obsidian_arc'] as const) {
      const arc = eclipseSlot.getObjectByName(arcName);
      assert.ok(arc instanceof THREE.Mesh, `eclipse_rift_seal must expose named mesh "${arcName}"`);
      const col = arc.geometry.attributes.color as THREE.BufferAttribute | undefined;
      assert.ok(col && col.count > 0, `${arcName}: must bake linear vertex colors`);
      let maxAmethystB = 0;
      let maxChannel = 0;
      for (let i = 0; i < col.count; i++) {
        const r = col.getX(i);
        const g = col.getY(i);
        const b = col.getZ(i);
        maxAmethystB = Math.max(maxAmethystB, b);
        maxChannel = Math.max(maxChannel, r, g, b);
      }
      assert.ok(
        maxAmethystB >= 0.22,
        `${arcName}: amethyst rim bevel highlight must separate crisply from dark floors (got maxB=${maxAmethystB.toFixed(3)})`,
      );
      assert.ok(
        maxChannel <= HDR_LIMIT,
        `${arcName}: vertex colors must stay strictly <= ${HDR_LIMIT} (got max=${maxChannel.toFixed(3)})`,
      );
    }
    assertMaterialsAndHdrAudit(eclipseSlot, 'eclipse_rift_seal amethyst bevel audit');
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});
