// Milestone B15: Unit tests for Pooled, Zero-Allocation Sculpted 3D Elemental Status-Effect
// & Combat Aura VFX (`src/render/statusAuraVfx.ts`).
// 1. Static & Runtime AAA Craft Audit (all 6 status auras: zero BoxGeometry, zero AdditiveBlending,
//    sRGB->linear Math.pow(..., 2.2) decoding, sculpted mesh & triangle budgets, per-kind feature counts,
//    strict NormalBlending & HDR <= 1.8001 across intensities & frames)
// 2. Grounded Target-Aligned Bounds (minY in [-0.05, 0.35]) & Distinct Frame-to-Frame Animation
//    across humanoid & boss target scales (all 6 kinds, 15 frames each)
// 3. Zero-Allocation Pooling, setTarget + syncEntries, Oldest-Slot Recycling, clear(), & Idempotent dispose()
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  STATUS_AURA_KINDS,
  STATUS_AURA_MAX_HDR,
  STATUS_AURA_SPECS,
  StatusAuraVfxView,
  type StatusAuraEntry,
  type StatusAuraKind,
} from '../../src/render/statusAuraVfx';

const EXPECTED_KINDS: readonly StatusAuraKind[] = [
  'burn',
  'frost',
  'shock',
  'venom',
  'void_mark',
  'ward_aegis',
];

const POOL_PER_KIND = 6;
const HDR_LIMIT = 1.8001;

function collectMeshes(root: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) out.push(obj);
  });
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

function findActiveSlotGroups(root: THREE.Group, kind: StatusAuraKind): THREE.Group[] {
  const prefix = `status_${kind}_`;
  const out: THREE.Group[] = [];
  for (const child of root.children) {
    if (child instanceof THREE.Group && child.name.startsWith(prefix) && child.visible) {
      out.push(child);
    }
  }
  return out;
}

function findSingleActiveSlot(root: THREE.Group, kind: StatusAuraKind): THREE.Group {
  const active = findActiveSlotGroups(root, kind);
  assert.equal(
    active.length,
    1,
    `expected exactly 1 active visible slot for "${kind}" (found ${active.length})`,
  );
  return active[0];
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
        `${label}: "${obj.name || obj.type}" has non-finite transform (${v})`,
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
          `${context}: "${obj.name || obj.type}" vertexColors material must have matching geometry color attribute`,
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
                `${context}: "${obj.name || obj.type}" ShaderMaterial uniform ${uName}.${ch}=${val.toFixed(4)} exceeds [0..${HDR_LIMIT}]`,
              );
            }
          } else if (v instanceof THREE.Vector3) {
            for (const [ch, val] of [['x', v.x], ['y', v.y], ['z', v.z]] as const) {
              assert.ok(
                Number.isFinite(val) && val >= -1e-4 && val <= HDR_LIMIT,
                `${context}: "${obj.name || obj.type}" ShaderMaterial uniform ${uName}.${ch}=${val.toFixed(4)} exceeds [0..${HDR_LIMIT}]`,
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
 * Computes exact vertex-accurate world-space Box3 of all visible meshes inside `root`.
 */
function computeExactWorldBox3(root: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();

  const walk = (obj: THREE.Object3D): void => {
    if (!obj.visible) return;
    if (obj instanceof THREE.Mesh) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const anyVisibleMat = mats.some((m) => {
        if (!m || m.visible === false) return false;
        if (m instanceof THREE.ShaderMaterial && m.uniforms?.uOpacity) {
          return Number(m.uniforms.uOpacity.value) > 0.002;
        }
        return !m.transparent || m.opacity > 0.002;
      });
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

/**
 * Counts archetype feature instances (tongues / shards / prongs / tendrils) in a slot root.
 * Checks named nodes and named container groups first; if builders leave meshes unnamed,
 * counts sculpted non-flat-ring meshes so valid unnamed rigs are verified by actual mesh count.
 */
function countArchetypeFeatures(slotRoot: THREE.Group, namePattern: RegExp): number {
  const namedNodes: THREE.Object3D[] = [];
  slotRoot.traverse((obj) => {
    if (obj === slotRoot) return;
    if (obj.name && namePattern.test(obj.name)) {
      namedNodes.push(obj);
    }
  });

  if (namedNodes.length > 0) {
    let containerChildren = 0;
    let distinctLeafOrGroupCount = 0;
    const namedSet = new Set(namedNodes);

    for (const node of namedNodes) {
      if (node instanceof THREE.Group && node.children.length > 1) {
        const hasUnnamedChildren = node.children.some((c) => !namedSet.has(c));
        if (hasUnnamedChildren) {
          containerChildren = Math.max(containerChildren, node.children.length);
        }
      }
      const parentAlsoMatched = node.parent !== null && namedSet.has(node.parent);
      if (!parentAlsoMatched) {
        distinctLeafOrGroupCount++;
      }
    }

    // Also handle a single container group whose children are also individually named
    const namedMeshes = namedNodes.filter((n) => n instanceof THREE.Mesh);
    const namedNonRootGroups = namedNodes.filter((n) => n instanceof THREE.Group && n.children.length > 0);
    let maxSubItems = Math.max(distinctLeafOrGroupCount, containerChildren);
    if (namedNonRootGroups.length === 1 && namedNodes.length > 1) {
      maxSubItems = Math.max(maxSubItems, namedNodes.length - 1);
    }
    if (namedMeshes.length > 0 && distinctLeafOrGroupCount === 1 && namedMeshes.length > maxSubItems) {
      maxSubItems = namedMeshes.length;
    }
    return maxSubItems;
  }

  // Fallback for unnamed sculpted meshes: count non-ground-ring sculpted meshes (exclude flat base rings)
  const meshes = collectMeshes(slotRoot);
  slotRoot.updateMatrixWorld(true);
  let nonRingMeshes = 0;
  for (const mesh of meshes) {
    const geo = mesh.geometry;
    geo.computeBoundingBox();
    const bb = geo.boundingBox;
    if (!bb) continue;
    const h = bb.max.y - bb.min.y;
    const w = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z);
    // Flat horizontal ground rings have very low height compared to their diameter and sit centered at origin
    const centerDist = Math.hypot((bb.max.x + bb.min.x) * 0.5, (bb.max.z + bb.min.z) * 0.5);
    const isCenteredFlatRing = h < 0.14 && w > 0.7 && centerDist < 0.15 && mesh.position.lengthSq() < 0.04;
    if (!isCenteredFlatRing) {
      nonRingMeshes++;
    }
  }
  return nonRingMeshes;
}

function snapshotResources(root: THREE.Object3D): {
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
  return { meshCount, geos, mats };
}

interface NodeTransformSnap {
  px: number;
  py: number;
  pz: number;
  rx: number;
  ry: number;
  rz: number;
  sx: number;
  sy: number;
  sz: number;
  wx: number;
  wy: number;
  wz: number;
}

function captureSlotTransforms(slotRoot: THREE.Group): Map<THREE.Object3D, NodeTransformSnap> {
  slotRoot.updateMatrixWorld(true);
  const out = new Map<THREE.Object3D, NodeTransformSnap>();
  const wp = new THREE.Vector3();
  slotRoot.traverse((obj) => {
    if (obj === slotRoot) return;
    obj.getWorldPosition(wp);
    out.set(obj, {
      px: obj.position.x,
      py: obj.position.y,
      pz: obj.position.z,
      rx: obj.rotation.x,
      ry: obj.rotation.y,
      rz: obj.rotation.z,
      sx: obj.scale.x,
      sy: obj.scale.y,
      sz: obj.scale.z,
      wx: wp.x,
      wy: wp.y,
      wz: wp.z,
    });
  });
  return out;
}

function measureTransformDelta(
  prev: Map<THREE.Object3D, NodeTransformSnap>,
  next: Map<THREE.Object3D, NodeTransformSnap>,
): number {
  let delta = 0;
  for (const [obj, a] of prev.entries()) {
    const b = next.get(obj);
    if (!b) continue;
    delta += Math.hypot(b.px - a.px, b.py - a.py, b.pz - a.pz);
    delta += Math.hypot(b.rx - a.rx, b.ry - a.ry, b.rz - a.rz);
    delta += Math.hypot(b.sx - a.sx, b.sy - a.sy, b.sz - a.sz);
    delta += Math.hypot(b.wx - a.wx, b.wy - a.wy, b.wz - a.wz);
  }
  return delta;
}

// ============================================================================
// Test 1 — Static & Runtime AAA Craft Audit (All 6 Status Auras)
// ============================================================================

test('Status Aura VFX: Static & Runtime AAA Craft Audit (all 6 status auras, NormalBlending, HDR <= 1.80)', () => {
  const srcPath = path.resolve(process.cwd(), 'src/render/statusAuraVfx.ts');
  const srcText = fs.readFileSync(srcPath, 'utf8');
  const codeOnly = srcText
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

  assert.equal(/\bBoxGeometry\b/.test(codeOnly), false, 'statusAuraVfx.ts must contain ZERO literal BoxGeometry');
  assert.equal(/\bBoxBufferGeometry\b/.test(codeOnly), false, 'statusAuraVfx.ts must contain ZERO literal BoxBufferGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(codeOnly), false, 'statusAuraVfx.ts must contain ZERO literal AdditiveBlending');
  assert.match(
    codeOnly,
    /Math\.pow\(.+?,\s*2\.2\)/,
    'statusAuraVfx.ts must perform Math.pow(..., 2.2) sRGB-to-linear decoding',
  );

  // Verify exported kinds, max HDR, and specs
  assert.deepEqual(
    [...STATUS_AURA_KINDS],
    [...EXPECTED_KINDS],
    'STATUS_AURA_KINDS must contain the exact 6 status aura kinds',
  );
  assert.equal(STATUS_AURA_MAX_HDR, 1.8, 'STATUS_AURA_MAX_HDR must equal 1.8');
  assert.equal(STATUS_AURA_SPECS.length, 6, 'STATUS_AURA_SPECS must define all 6 status aura specs');

  for (const kind of EXPECTED_KINDS) {
    const spec = STATUS_AURA_SPECS.find((s) => s.key === kind);
    assert.ok(spec, `STATUS_AURA_SPECS missing entry for "${kind}"`);
    assert.ok(spec.label.length > 0, `${kind}: spec.label must be non-empty`);
    for (const ch of [...spec.primaryHdr, ...spec.secondaryHdr]) {
      assert.ok(
        Number.isFinite(ch) && ch >= 0 && ch <= HDR_LIMIT,
        `${kind}: spec HDR channel ${ch} must stay in [0..${HDR_LIMIT}]`,
      );
    }
  }

  // Runtime audit: sync all 6 status auras around radius=0.7, height=1.8 targets
  const scene = new THREE.Scene();
  const view = new StatusAuraVfxView(scene);

  const makeAllSixEntries = (intensity: number): StatusAuraEntry[] =>
    STATUS_AURA_KINDS.map((kind, i) => ({
      id: `audit_${kind}`,
      kind,
      x: i * 5.0,
      y: 0,
      z: 0,
      radius: 0.7,
      height: 1.8,
      intensity,
    }));

  view.syncEntries(makeAllSixEntries(1.0), 0.05, 1.0);
  assert.equal(view.activeCount(), 6, 'syncEntries with all 6 kinds must activate 6 slots');

  // Traverse EVERY mesh across the entire view.group (all pooled slots)
  const allMeshes = collectMeshes(view.group);
  assert.ok(allMeshes.length >= 6 * POOL_PER_KIND * 6, `expected pooled sculpted meshes across all slots (got ${allMeshes.length})`);

  for (const mesh of allMeshes) {
    assert.equal(
      mesh.geometry instanceof THREE.BoxGeometry,
      false,
      `mesh "${mesh.name || mesh.type}" must never use BoxGeometry`,
    );
    assert.notEqual(
      mesh.geometry.type,
      'BoxGeometry',
      `mesh "${mesh.name || mesh.type}" geometry.type must never be BoxGeometry`,
    );
    const pos = mesh.geometry.attributes.position as THREE.BufferAttribute | undefined;
    assert.ok(pos && pos.count >= 3, `mesh "${mesh.name || mesh.type}" must have valid vertices`);
    for (let i = 0; i < pos.count; i++) {
      assert.ok(
        Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)),
        `mesh "${mesh.name || mesh.type}" vertex ${i} must be finite`,
      );
    }
  }

  // Per-aura sculpted richness & signature feature counts
  for (const kind of STATUS_AURA_KINDS) {
    const slotRoot = findSingleActiveSlot(view.group, kind);
    const meshes = collectMeshes(slotRoot);
    const tris = countTriangles(meshes);

    assert.ok(
      meshes.length >= 6,
      `${kind}: expected >= 6 sculpted meshes per active aura (got ${meshes.length})`,
    );
    assert.ok(
      tris >= 250,
      `${kind}: expected >= 250 sculpted triangles per active aura (got ${tris})`,
    );

    if (kind === 'burn') {
      const tongues = countArchetypeFeatures(slotRoot, /tongue|flame|ember|cinder|plume/i);
      assert.ok(tongues >= 6, `burn: expected >= 6 curled ember tongues (found ${tongues})`);
    } else if (kind === 'frost') {
      const shards = countArchetypeFeatures(slotRoot, /shard|crystal|spike|icicle|prism|pillar/i);
      assert.ok(shards >= 5, `frost: expected >= 5 jagged ice-crystal shards (found ${shards})`);
    } else if (kind === 'shock') {
      const prongs = countArchetypeFeatures(slotRoot, /prong|arc|bolt|lightning|fork|crack|spark/i);
      assert.ok(prongs >= 4, `shock: expected >= 4 lightning arc prongs (found ${prongs})`);
    } else if (kind === 'venom') {
      const tendrils = countArchetypeFeatures(slotRoot, /tendril|ribbon|vine|coil|miasma|lash|whip/i);
      assert.ok(tendrils >= 4, `venom: expected >= 4 toxic spore tendrils (found ${tendrils})`);
    } else if (kind === 'ward_aegis') {
      const fresnelMeshes = meshes.filter((m) => {
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        return mats.some((mat) => mat instanceof THREE.ShaderMaterial);
      });
      assert.ok(
        fresnelMeshes.length >= 3,
        `ward_aegis: expected >= 3 NormalBlending Fresnel facets using ShaderMaterial (found ${fresnelMeshes.length})`,
      );
      for (const fm of fresnelMeshes) {
        const mat = (Array.isArray(fm.material) ? fm.material[0] : fm.material) as THREE.ShaderMaterial;
        assert.equal(mat.blending, THREE.NormalBlending, 'ward_aegis Fresnel facet must use NormalBlending');
        assert.ok(
          mat.uniforms?.uRimColor?.value instanceof THREE.Color,
          'ward_aegis Fresnel ShaderMaterial must expose uRimColor THREE.Color uniform',
        );
        assert.ok(
          mat.uniforms?.uCoreColor?.value instanceof THREE.Color,
          'ward_aegis Fresnel ShaderMaterial must expose uCoreColor THREE.Color uniform',
        );
      }
    }
  }

  // Verify ALL material colors AND ShaderMaterial uRimColor/uCoreColor uniforms <= 1.8001
  // across low & high intensities (0.35, 1.0) and multiple animation frames
  const sampleTimes = [0.0, 0.35, 0.85, 1.45, 2.25];
  for (const intensity of [0.35, 1.0]) {
    const entries = makeAllSixEntries(intensity);
    for (const t of sampleTimes) {
      view.syncEntries(entries, 0.08, t);
      assertAllTransformsFinite(view.group, `intensity=${intensity}, t=${t}`);
      assertMaterialsAndHdrAudit(view.group, `intensity=${intensity}, t=${t}`);
    }
  }

  view.dispose();
});

// ============================================================================
// Test 2 — Grounded Target-Aligned Bounds (minY >= -0.05) & Distinct
//          Frame-to-Frame Animation (All 6 Kinds)
// ============================================================================

test('Status Aura VFX: Grounded Target-Aligned Bounds (minY in [-0.05, 0.35]) & Smooth Frame-to-Frame Animation (all 6 kinds)', () => {
  const scene = new THREE.Scene();
  const view = new StatusAuraVfxView(scene);

  const scaleConfigs = [
    { tag: 'humanoid', radius: 0.65, height: 1.8 },
    { tag: 'boss', radius: 1.4, height: 3.2 },
  ] as const;

  for (const kind of STATUS_AURA_KINDS) {
    const footprints: Record<string, number> = {};

    for (const cfg of scaleConfigs) {
      view.clear();
      const entry: StatusAuraEntry = {
        id: `bound_${kind}_${cfg.tag}`,
        kind,
        x: 0,
        y: 0,
        z: 0,
        radius: cfg.radius,
        height: cfg.height,
        intensity: 1.0,
      };

      const dt = 0.08;
      let prevSnap: Map<THREE.Object3D, NodeTransformSnap> | null = null;
      let firstSnap: Map<THREE.Object3D, NodeTransformSnap> | null = null;
      let lastSnap: Map<THREE.Object3D, NodeTransformSnap> | null = null;
      let cumulativeDelta = 0;
      let framesWithMotion = 0;
      let maxHorizSpan = 0;

      for (let frame = 0; frame < 15; frame++) {
        const time = (frame + 1) * dt;
        view.syncEntries([entry], dt, time);

        const slotRoot = findSingleActiveSlot(view.group, kind);
        assertAllTransformsFinite(slotRoot, `${kind}/${cfg.tag} frame=${frame}`);
        assertMaterialsAndHdrAudit(slotRoot, `${kind}/${cfg.tag} frame=${frame}`);

        const box = computeExactWorldBox3(slotRoot);
        assert.equal(box.isEmpty(), false, `${kind}/${cfg.tag} frame=${frame}: world Box3 must be non-empty`);
        assert.ok(
          box.min.y >= -0.05 && box.min.y <= 0.35,
          `${kind}/${cfg.tag} frame=${frame}: grounded minY must stay in [-0.05, 0.35] (got ${box.min.y.toFixed(4)})`,
        );

        const size = new THREE.Vector3();
        box.getSize(size);
        maxHorizSpan = Math.max(maxHorizSpan, Math.max(size.x, size.z));

        const snap = captureSlotTransforms(slotRoot);
        if (!firstSnap) firstSnap = snap;
        if (prevSnap) {
          const d = measureTransformDelta(prevSnap, snap);
          assert.ok(Number.isFinite(d), `${kind}/${cfg.tag} frame=${frame}: motion delta must be finite`);
          cumulativeDelta += d;
          if (d > 1e-4) framesWithMotion++;
        }
        prevSnap = snap;
        lastSnap = snap;
      }

      footprints[cfg.tag] = maxHorizSpan;

      const netDelta = firstSnap && lastSnap ? measureTransformDelta(firstSnap, lastSnap) : 0;
      assert.ok(
        cumulativeDelta > 0.15 && netDelta > 0.03,
        `${kind}/${cfg.tag}: expected measurable frame-to-frame animation across 15 frames `
        + `(cumulative=${cumulativeDelta.toFixed(4)}, net=${netDelta.toFixed(4)})`,
      );
      assert.ok(
        framesWithMotion >= 10,
        `${kind}/${cfg.tag}: expected smooth continuous animation across frames (moving frames=${framesWithMotion}/14)`,
      );
    }

    assert.ok(
      footprints.boss > footprints.humanoid * 1.15,
      `${kind}: boss scale (r=1.4,h=3.2) footprint (${footprints.boss.toFixed(2)}) must expand clearly beyond humanoid scale (${footprints.humanoid.toFixed(2)})`,
    );
  }

  view.dispose();
});

// ============================================================================
// Test 3 — Zero-Allocation Pooling, setTarget + syncEntries, Recycling,
//          clear(), & Idempotent dispose()
// ============================================================================

test('StatusAuraVfxView: Zero-Allocation Pooling, setTarget + syncEntries, Oldest-Slot Recycling, clear(), & Idempotent dispose()', () => {
  const scene = new THREE.Scene();
  const view = new StatusAuraVfxView(scene);

  assert.ok(scene.children.includes(view.group), 'constructor must add view.group to scene');
  assert.equal(view.activeCount(), 0, 'starts with activeCount() === 0');

  // Record exact baseline mesh/geometry/material sets right after construction
  const baseline = snapshotResources(view.group);
  assert.ok(baseline.meshCount > 0, 'pool must pre-allocate sculpted meshes');
  assert.ok(baseline.geos.size > 0, 'pool must pre-allocate BufferGeometries');
  assert.ok(baseline.mats.size > 0, 'pool must pre-allocate Materials');

  const assertZeroAllocations = (stage: string): void => {
    const now = snapshotResources(view.group);
    assert.equal(now.meshCount, baseline.meshCount, `${stage}: mesh count must remain 100% identical (zero allocs)`);
    assert.equal(now.geos.size, baseline.geos.size, `${stage}: geometry count must remain 100% identical`);
    assert.equal(now.mats.size, baseline.mats.size, `${stage}: material count must remain 100% identical`);
    for (const g of now.geos) {
      assert.equal(baseline.geos.has(g), true, `${stage}: newly allocated BufferGeometry detected`);
    }
    for (const m of now.mats) {
      assert.equal(baseline.mats.has(m), true, `${stage}: newly allocated Material detected`);
    }
  };

  // 1. syncEntries: activate all 6 kinds
  const allSix: StatusAuraEntry[] = STATUS_AURA_KINDS.map((kind, i) => ({
    id: `sync_${kind}`,
    kind,
    x: i * 3,
    y: 0,
    z: 0,
    radius: 0.7,
    height: 1.8,
    intensity: 1.0,
  }));
  view.syncEntries(allSix, 0.05, 0.5);
  assert.equal(view.activeCount(), 6, 'syncEntries(6) must yield activeCount() === 6');
  assertZeroAllocations('after syncEntries(6)');

  // 2. syncEntries: remove half (keep 3 kinds)
  view.syncEntries(allSix.slice(0, 3), 0.05, 0.55);
  assert.equal(view.activeCount(), 3, 'removing half via syncEntries must yield activeCount() === 3');
  assertZeroAllocations('after syncEntries(3)');

  // 3. syncEntries: 12 entries per kind (72 total) to exercise oldest-slot recycling (POOL_PER_KIND = 6)
  const overflowEntries: StatusAuraEntry[] = [];
  for (let k = 0; k < STATUS_AURA_KINDS.length; k++) {
    const kind = STATUS_AURA_KINDS[k];
    for (let n = 0; n < 12; n++) {
      overflowEntries.push({
        id: `overflow_${kind}_${n}`,
        kind,
        x: n * 10,
        y: 0,
        z: k * 4,
        radius: 0.7,
        height: 1.8,
        intensity: 1.0,
      });
    }
  }
  view.syncEntries(overflowEntries, 0.05, 0.75);
  assert.equal(
    view.activeCount(),
    STATUS_AURA_KINDS.length * POOL_PER_KIND,
    `12 entries per kind must saturate pool at ${STATUS_AURA_KINDS.length * POOL_PER_KIND} active slots via oldest-slot recycling`,
  );
  assertZeroAllocations('after syncEntries(72) oldest-slot recycling');

  // Verify the latest 6 entries (x = 60, 70, 80, 90, 100, 110) recycled the oldest 6 slots per kind
  for (const kind of STATUS_AURA_KINDS) {
    const activeSlots = findActiveSlotGroups(view.group, kind);
    assert.equal(activeSlots.length, POOL_PER_KIND, `${kind}: expected ${POOL_PER_KIND} visible slots after overflow`);
    const xs = activeSlots.map((g) => Math.round(g.position.x)).sort((a, b) => a - b);
    assert.deepEqual(
      xs,
      [60, 70, 80, 90, 100, 110],
      `${kind}: oldest-slot recycling must retain the 6 newest entries (got xs=${JSON.stringify(xs)})`,
    );
  }

  // 4. clear() then setTarget lifecycle (activation, in-place update, intensity=0 deactivation, recycling)
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must deactivate all slots');
  assertZeroAllocations('after clear()');

  view.setTarget('hero_1', 'burn', 2, 0, -1, 0.7, 1.8, 0.85);
  view.setTarget('hero_2', 'ward_aegis', -2, 0, 1, 0.75, 1.9, 1.0);
  assert.equal(view.activeCount(), 2, 'two setTarget activations must yield activeCount() === 2');

  // In-place update of existing target id must not consume another slot
  view.setTarget('hero_1', 'burn', 4, 0, -3, 0.8, 2.0, 0.65);
  assert.equal(view.activeCount(), 2, 'updating existing target id must keep activeCount() === 2');
  view.update(0.05, 1.0);
  assertZeroAllocations('after setTarget activations & update');

  // Deactivate via intensity = 0
  view.setTarget('hero_1', 'burn', 4, 0, -3, 0.8, 2.0, 0);
  assert.equal(view.activeCount(), 1, 'setTarget(..., intensity=0) must deactivate target');
  view.setTarget('hero_2', 'ward_aegis', -2, 0, 1, 0.75, 1.9, 0);
  assert.equal(view.activeCount(), 0, 'deactivating last target must yield activeCount() === 0');

  // Exercise direct setTarget recycling beyond POOL_PER_KIND
  for (let i = 0; i < 10; i++) {
    view.setTarget(`direct_frost_${i}`, 'frost', i * 2, 0, 0, 0.65, 1.8, 1.0);
  }
  assert.equal(view.activeCount(), POOL_PER_KIND, 'direct setTarget beyond pool capacity must recycle cleanly');
  view.update(0.05, 1.2);
  assertZeroAllocations('after direct setTarget recycling');

  // clear() resets everything cleanly
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `clear() must hide slot root "${child.name}"`);
  }
  assertZeroAllocations('after final clear()');

  // 5. Instrument dispose() on every baseline GPU resource to verify idempotent double dispose()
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
  view.dispose();

  assert.equal(scene.children.length, 0, 'dispose() must remove view.group from scene');
  assert.equal(view.activeCount(), 0, 'activeCount() must be 0 after dispose()');
  assert.equal(disposedGeos.size, baseline.geos.size, 'first dispose() must dispose every pooled geometry');
  assert.equal(disposedMats.size, baseline.mats.size, 'first dispose() must dispose every pooled material');
  assert.equal(totalDisposeCalls, callsAfterFirst, 'second dispose() must be a strict idempotent no-op');

  // Post-dispose calls must be safe no-ops
  assert.doesNotThrow(() => view.setTarget('after', 'burn', 0, 0, 0, 0.7, 1.8, 1.0), 'post-dispose setTarget must be safe');
  assert.doesNotThrow(() => view.syncEntries(allSix, 0.05, 2.0), 'post-dispose syncEntries must be safe');
  assert.doesNotThrow(() => view.update(0.05, 2.05), 'post-dispose update must be safe');
  assert.doesNotThrow(() => view.clear(), 'post-dispose clear must be safe');
  assert.equal(view.activeCount(), 0, 'activeCount() remains 0 after post-dispose calls');
  assert.equal(scene.children.length, 0, 'scene.children remains empty after post-dispose calls');
});

// ============================================================================
// Test 4 — P2 Visual Polish Guards (Burn Tongues, Shock Prongs, Void-Mark Ring)
// ============================================================================

test('Status Aura VFX P2 Polish: broader burn ember tongues, taller/thicker shock prongs over slimmer mid-ring, luminous amethyst-violet void_mark inner runes, and clean >= 0.55m radial clearance', () => {
  const scene = new THREE.Scene();
  const view = new StatusAuraVfxView(scene);

  const humanoidEntries: StatusAuraEntry[] = [
    { id: 'p2_burn', kind: 'burn', x: 0, y: 0, z: 0, radius: 0.65, height: 1.8, intensity: 1.0 },
    { id: 'p2_shock', kind: 'shock', x: 0, y: 0, z: 0, radius: 0.65, height: 1.8, intensity: 1.0 },
    { id: 'p2_void', kind: 'void_mark', x: 0, y: 0, z: 0, radius: 0.65, height: 1.8, intensity: 1.0 },
  ];
  view.syncEntries(humanoidEntries, 0.05, 0.9);

  // 1. Burn: broadened ember tongues (~22% wider chord) with clean >= 0.55m torso clearance
  const burnSlot = findSingleActiveSlot(view.group, 'burn');
  burnSlot.updateMatrixWorld(true);
  let burnTongueCount = 0;
  let burnTongueMinRadial = Infinity;
  let burnTongueMaxLocalWidth = 0;
  for (const child of burnSlot.children) {
    if (!child.name.startsWith('burn_tongue_')) continue;
    burnTongueCount++;
    child.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const pos = obj.geometry.attributes.position as THREE.BufferAttribute;
      obj.geometry.computeBoundingBox();
      if (obj.geometry.boundingBox) {
        const w = obj.geometry.boundingBox.max.x - obj.geometry.boundingBox.min.x;
        if (w > burnTongueMaxLocalWidth) burnTongueMaxLocalWidth = w;
      }
      for (let i = 0; i < pos.count; i++) {
        _tmpVec.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
        const rad = Math.hypot(_tmpVec.x, _tmpVec.z);
        if (rad < burnTongueMinRadial) burnTongueMinRadial = rad;
      }
    });
  }
  assert.equal(burnTongueCount, 6, 'burn must retain all 6 rising curled ember tongues');
  assert.ok(
    burnTongueMaxLocalWidth >= 0.23,
    `burn ember tongues must have broadened chord width (~22% wider, got maxLocalWidth=${burnTongueMaxLocalWidth.toFixed(4)})`,
  );
  assert.ok(
    burnTongueMinRadial >= 0.55,
    `burn ember tongues must maintain clean >= 0.55m radial clearance around humanoid body (got ${burnTongueMinRadial.toFixed(4)}m)`,
  );

  // 2. Shock: lengthened & thickened vertical prongs over slimmer horizontal mid-ring
  const shockSlot = findSingleActiveSlot(view.group, 'shock');
  shockSlot.updateMatrixWorld(true);
  const shockMidRing = shockSlot.getObjectByName('shock_midRing');
  assert.ok(shockMidRing, 'shock must contain shock_midRing');
  let midRingLocalHeight = 0;
  shockMidRing.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.geometry.computeBoundingBox();
    if (obj.geometry.boundingBox) {
      midRingLocalHeight = Math.max(midRingLocalHeight, obj.geometry.boundingBox.max.y - obj.geometry.boundingBox.min.y);
    }
  });
  assert.ok(
    midRingLocalHeight <= 0.050,
    `shock horizontal mid-ring must be slimmed (~15% thinner, got localHeight=${midRingLocalHeight.toFixed(4)})`,
  );

  let shockProngCount = 0;
  let prongMaxLocalHeight = 0;
  let prongMinRadial = Infinity;
  for (const child of shockSlot.children) {
    if (!child.name.startsWith('shock_prong_')) continue;
    shockProngCount++;
    child.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const pos = obj.geometry.attributes.position as THREE.BufferAttribute;
      obj.geometry.computeBoundingBox();
      if (obj.geometry.boundingBox) {
        const hSpan = obj.geometry.boundingBox.max.y - obj.geometry.boundingBox.min.y;
        if (hSpan > prongMaxLocalHeight) prongMaxLocalHeight = hSpan;
      }
      for (let i = 0; i < pos.count; i++) {
        _tmpVec.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
        const rad = Math.hypot(_tmpVec.x, _tmpVec.z);
        if (rad < prongMinRadial) prongMinRadial = rad;
      }
    });
  }
  assert.equal(shockProngCount, 4, 'shock must retain all 4 vertical lightning arc prongs');
  assert.ok(
    prongMaxLocalHeight >= 0.72,
    `shock vertical lightning prongs must be lengthened ~20% (got maxLocalHeight=${prongMaxLocalHeight.toFixed(4)})`,
  );
  assert.ok(
    prongMinRadial >= 0.55,
    `shock vertical lightning prongs must maintain clean >= 0.55m radial clearance (got ${prongMinRadial.toFixed(4)}m)`,
  );

  // 3. Void-Mark: deeper Nightlord amethyst-violet inner rune accents on tilted eclipse ring + obsidian-gold outer rim
  const voidSpec = STATUS_AURA_SPECS.find((s) => s.key === 'void_mark')!;
  assert.ok(
    voidSpec.primaryHdr[2] > voidSpec.primaryHdr[0] && voidSpec.primaryHdr[0] > voidSpec.primaryHdr[1]
    && voidSpec.primaryHdr[1] <= 0.30 && voidSpec.primaryHdr[2] <= STATUS_AURA_MAX_HDR,
    `void_mark primaryHdr must read as rich Nightlord amethyst-violet <= 1.80 HDR (got ${JSON.stringify(voidSpec.primaryHdr)})`,
  );
  const voidSlot = findSingleActiveSlot(view.group, 'void_mark');
  voidSlot.updateMatrixWorld(true);
  const eclipseRing = voidSlot.getObjectByName('eclipseRing');
  assert.ok(eclipseRing, 'void_mark must contain tilted eclipseRing');
  let innerVioletAccentCount = 0;
  let eclipseMinRadial = Infinity;
  eclipseRing.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (/voidInnerArc|voidInnerRune|voidAstrolabeVioletRune/.test(obj.name)) {
      innerVioletAccentCount++;
    }
    const pos = obj.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      _tmpVec.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
      const rad = Math.hypot(_tmpVec.x, _tmpVec.z);
      if (rad < eclipseMinRadial) eclipseMinRadial = rad;
    }
  });
  assert.ok(
    innerVioletAccentCount >= 11,
    `void_mark tilted eclipseRing must infuse amethyst-violet inner crescent arcs, rune sigils, and astrolabe rune ring (found ${innerVioletAccentCount})`,
  );
  assert.ok(
    eclipseMinRadial >= 0.55,
    `void_mark tilted eclipseRing must maintain clean >= 0.55m radial clearance (got ${eclipseMinRadial.toFixed(4)}m)`,
  );

  assertMaterialsAndHdrAudit(view.group, 'p2-polish-audit');
  view.dispose();
});
