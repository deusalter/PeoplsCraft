// Milestone B16: Unit tests for Pooled, Zero-Allocation Sculpted 3D Combat Finisher VFX
// (`src/render/combatFinisherVfx.ts`).
// 1. Static & Runtime AAA Craft Audit (all 4 finisher archetypes: zero BoxGeometry/BoxBufferGeometry,
//    zero AdditiveBlending, sRGB->linear Math.pow(..., 2.2) decoding, sculpted detail >= 6 meshes &
//    >= 250 tris, signature part counts, strict NormalBlending & HDR <= 1.8001 across all phases + 0xffffff)
// 2. 3-Phase Combat Curves (Anticipation -> Explosive Snap Overshoot -> Weighted Dissipation -> Expiry),
//    including `void_execute` anticipation implosion -> outward rupture & `riposte_break` grounded ring
// 3. Zero-Allocation Pooling, Oldest-Slot Recycling, clear(), & Idempotent dispose()
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  COMBAT_FINISHER_KINDS,
  COMBAT_FINISHER_MAX_HDR,
  COMBAT_FINISHER_SPECS,
  CombatFinisherVfxView,
  type CombatFinisherKind,
  type CombatFinisherSpec,
} from '../../src/render/combatFinisherVfx';

const EXPECTED_KINDS: readonly CombatFinisherKind[] = [
  'parry_clash',
  'crit_cleave',
  'riposte_break',
  'void_execute',
];

const POOL_PER_KIND = 4;
const HDR_LIMIT = 1.8001;

const SPEC_BY_KIND = new Map<CombatFinisherKind, CombatFinisherSpec>(
  COMBAT_FINISHER_SPECS.map((s) => [s.key, s]),
);

function getSpec(kind: CombatFinisherKind): CombatFinisherSpec {
  const spec = SPEC_BY_KIND.get(kind);
  assert.ok(spec, `COMBAT_FINISHER_SPECS missing spec for "${kind}"`);
  return spec;
}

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

function getSlotRoot(view: CombatFinisherVfxView, kind: CombatFinisherKind, slotIndex = 0): THREE.Group {
  const root = view.group.getObjectByName(`finisher_${kind}_${slotIndex}`);
  assert.ok(root instanceof THREE.Group, `missing pooled slot root "finisher_${kind}_${slotIndex}"`);
  return root;
}

function findSingleActiveSlot(view: CombatFinisherVfxView, kind: CombatFinisherKind): THREE.Group {
  const prefix = `finisher_${kind}_`;
  const active: THREE.Group[] = [];
  for (const child of view.group.children) {
    if (child instanceof THREE.Group && child.name.startsWith(prefix) && child.visible) {
      active.push(child);
    }
  }
  assert.equal(active.length, 1, `expected exactly 1 active slot for "${kind}" (found ${active.length})`);
  return active[0];
}

/** Steps `view.update(dt)` using the 1-arg signature in sub-steps <= stepDt until reaching targetAge. */
function advanceToAge(
  view: CombatFinisherVfxView,
  currentAge: number,
  targetAge: number,
  stepDt = 0.02,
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
 * skipping hidden branches, zero-scaled meshes, and fully transparent meshes.
 */
function computeVisibleWorldBox3(root: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();

  const walk = (obj: THREE.Object3D): void => {
    if (!obj.visible) return;
    if (obj instanceof THREE.Mesh) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const anyVisibleMat = mats.some((m) => m && m.visible !== false && (!m.transparent || m.opacity > 0.002));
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

interface PhaseSnapshot {
  box: THREE.Box3;
  size: THREE.Vector3;
  diagonal: number;
  summedScale: number;
  avgOpacity: number;
  hdrPeak: number;
  transforms: number[];
}

function captureSlotSnapshot(slotRoot: THREE.Group): PhaseSnapshot {
  const box = computeVisibleWorldBox3(slotRoot);
  const size = new THREE.Vector3();
  if (!box.isEmpty()) box.getSize(size);

  const transforms: number[] = [];
  let summedScale = 0;
  let opacitySum = 0;
  let opacityCount = 0;
  let hdrPeak = 0;

  slotRoot.traverse((obj) => {
    if (obj === slotRoot) return;
    transforms.push(
      obj.position.x, obj.position.y, obj.position.z,
      obj.rotation.x, obj.rotation.y, obj.rotation.z,
      obj.scale.x, obj.scale.y, obj.scale.z,
    );
    if (obj.visible) {
      summedScale += Math.abs(obj.scale.x) + Math.abs(obj.scale.y) + Math.abs(obj.scale.z);
    }
    if (obj instanceof THREE.Mesh) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m) continue;
        opacitySum += m.opacity;
        opacityCount++;
        if ('color' in m && m.color instanceof THREE.Color) {
          hdrPeak = Math.max(hdrPeak, m.color.r, m.color.g, m.color.b);
        }
      }
    }
  });

  return {
    box,
    size,
    diagonal: size.length(),
    summedScale,
    avgOpacity: opacityCount > 0 ? opacitySum / opacityCount : 0,
    hdrPeak,
    transforms,
  };
}

function transformDelta(a: PhaseSnapshot, b: PhaseSnapshot): number {
  const n = Math.min(a.transforms.length, b.transforms.length);
  let diff = 0;
  for (let i = 0; i < n; i++) {
    diff += Math.abs(a.transforms[i] - b.transforms[i]);
  }
  return diff;
}

/**
 * Finds the repeating sculpted signature feature nodes inside a finisher slot root
 * (e.g. 10 radial shards, 6 rune chevrons, 8 mandala segments, 6 reality splinters).
 */
function findFeatureNodes(slotRoot: THREE.Group, namePattern: RegExp): THREE.Object3D[] {
  // 1. Check named nodes matching the archetype pattern
  const matched: THREE.Object3D[] = [];
  slotRoot.traverse((obj) => {
    if (obj === slotRoot) return;
    if (obj.name && namePattern.test(obj.name)) {
      matched.push(obj);
    }
  });

  let bestNodes: THREE.Object3D[] = [];
  if (matched.length > 0) {
    const matchedSet = new Set(matched);
    const topLevel: THREE.Object3D[] = [];
    for (const node of matched) {
      const parentMatched = node.parent !== null && matchedSet.has(node.parent);
      if (!parentMatched) topLevel.push(node);

      // Handle a named container group (e.g. "shards" / "splinters") whose children are the items
      if (node instanceof THREE.Group && node.children.length > bestNodes.length) {
        const meshBearing = node.children.filter((c) => c instanceof THREE.Mesh || collectMeshes(c).length > 0);
        if (meshBearing.length > bestNodes.length) {
          bestNodes = meshBearing;
        }
      }
    }
    if (topLevel.length > bestNodes.length) {
      bestNodes = topLevel;
    }
    // If a single container matched and its children also matched by name, use the child items
    if (topLevel.length === 1 && topLevel[0] instanceof THREE.Group) {
      const meshBearing = topLevel[0].children.filter((c) => c instanceof THREE.Mesh || collectMeshes(c).length > 0);
      if (meshBearing.length > bestNodes.length) {
        bestNodes = meshBearing;
      }
    }
  }

  // 2. Compare against largest shared-BufferGeometry mesh cluster (handles unnamed or alternatively named arrays)
  const byGeo = new Map<THREE.BufferGeometry, THREE.Mesh[]>();
  for (const mesh of collectMeshes(slotRoot)) {
    const list = byGeo.get(mesh.geometry) ?? [];
    list.push(mesh);
    byGeo.set(mesh.geometry, list);
  }
  let largestGeoCluster: THREE.Mesh[] = [];
  for (const list of byGeo.values()) {
    if (list.length > largestGeoCluster.length) {
      largestGeoCluster = list;
    }
  }

  return largestGeoCluster.length > bestNodes.length ? largestGeoCluster : bestNodes;
}

function countArchetypeFeatures(slotRoot: THREE.Group, namePattern: RegExp): number {
  let instancedCount = 0;
  slotRoot.traverse((obj) => {
    if (obj instanceof THREE.InstancedMesh && (!obj.name || namePattern.test(obj.name))) {
      instancedCount += obj.count;
    }
  });
  return Math.max(instancedCount, findFeatureNodes(slotRoot, namePattern).length);
}

/** Computes world-space vertex centroid of an Object3D subtree (works for meshes, offset pivots, or groups). */
function computeSubtreeWorldCentroid(obj: THREE.Object3D): THREE.Vector3 {
  const sum = new THREE.Vector3();
  let count = 0;
  obj.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const pos = node.geometry.attributes.position as THREE.BufferAttribute | undefined;
    if (!pos || pos.count === 0) return;
    for (let i = 0; i < pos.count; i++) {
      _tmpVec.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld);
      sum.add(_tmpVec);
      count++;
    }
  });
  if (count > 0) return sum.divideScalar(count);
  return obj.getWorldPosition(new THREE.Vector3());
}

/** Measures the mean radial distance of `nodes` from their shared world-space geometric center. */
function measureAverageRadialSpread(slotRoot: THREE.Group, nodes: readonly THREE.Object3D[]): number {
  slotRoot.updateMatrixWorld(true);
  const centroids = nodes.map((n) => computeSubtreeWorldCentroid(n));
  const center = new THREE.Vector3();
  for (const c of centroids) center.add(c);
  center.divideScalar(Math.max(1, centroids.length));

  let distSum = 0;
  for (const c of centroids) {
    distSum += c.distanceTo(center);
  }
  return distSum / Math.max(1, centroids.length);
}

function snapshotPoolResources(root: THREE.Object3D): {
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

// ============================================================================
// Test 1 — Static & Runtime AAA Craft Audit (All 4 Combat Finisher Archetypes)
// ============================================================================

test('CombatFinisherVfxView: Static & Runtime AAA Craft Audit (all 4 kinds, zero BoxGeometry/AdditiveBlending, HDR <= 1.80)', () => {
  // Static source audit on src/render/combatFinisherVfx.ts
  const srcPath = path.resolve(process.cwd(), 'src/render/combatFinisherVfx.ts');
  const srcText = fs.readFileSync(srcPath, 'utf8');
  const codeOnly = srcText
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

  assert.equal(/\bBoxGeometry\b/.test(codeOnly), false, 'combatFinisherVfx.ts must contain ZERO literal BoxGeometry');
  assert.equal(/\bBoxBufferGeometry\b/.test(codeOnly), false, 'combatFinisherVfx.ts must contain ZERO literal BoxBufferGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(codeOnly), false, 'combatFinisherVfx.ts must contain ZERO literal AdditiveBlending');
  assert.match(
    codeOnly,
    /Math\.pow\(.+?,\s*2\.2\)/,
    'combatFinisherVfx.ts must perform Math.pow(..., 2.2) sRGB-to-linear decoding',
  );

  // Verify exported kinds, specs, and HDR ceiling
  assert.deepEqual(
    [...COMBAT_FINISHER_KINDS],
    [...EXPECTED_KINDS],
    'COMBAT_FINISHER_KINDS must contain the exact 4 combat finisher kinds',
  );
  assert.equal(COMBAT_FINISHER_MAX_HDR, 1.8, 'COMBAT_FINISHER_MAX_HDR must equal 1.8');
  assert.equal(COMBAT_FINISHER_SPECS.length, 4, 'COMBAT_FINISHER_SPECS must contain all 4 finisher specs');
  assert.deepEqual(
    COMBAT_FINISHER_SPECS.map((s) => s.key),
    [...EXPECTED_KINDS],
    'COMBAT_FINISHER_SPECS keys must match COMBAT_FINISHER_KINDS',
  );

  for (const spec of COMBAT_FINISHER_SPECS) {
    assert.ok(spec.label.length > 0, `${spec.key}: spec.label must be non-empty`);
    assert.ok(spec.duration > 0.3 && spec.duration < 2.0, `${spec.key}: spec.duration must be positive`);
    assert.ok(spec.defaultRadius > 0.5 && spec.defaultRadius < 4.0, `${spec.key}: spec.defaultRadius must be positive`);
    for (const ch of [...spec.primaryHdr, ...spec.secondaryHdr]) {
      assert.ok(
        Number.isFinite(ch) && ch >= 0 && ch <= HDR_LIMIT,
        `${spec.key}: spec HDR channel ${ch} must stay in [0..${HDR_LIMIT}]`,
      );
    }
  }

  // Trigger all 4 finishers and inspect EVERY mesh across view.group
  const scene = new THREE.Scene();
  const view = new CombatFinisherVfxView(scene);

  for (let i = 0; i < COMBAT_FINISHER_KINDS.length; i++) {
    const kind = COMBAT_FINISHER_KINDS[i];
    const id = view.trigger(kind, i * 6.0, 1.0, 0, 0.25 * i, 1.5);
    assert.ok(id >= 0, `trigger(${kind}) must return valid slot id`);
  }
  assert.equal(view.activeCount(), 4, 'all 4 combat finishers must be active');

  const allMeshes = collectMeshes(view.group);
  assert.ok(
    allMeshes.length >= 4 * POOL_PER_KIND * 6,
    `expected rich pre-allocated sculpted mesh pool across 4x${POOL_PER_KIND} slots (got ${allMeshes.length})`,
  );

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
    assert.notEqual(
      mesh.geometry.type,
      'BoxBufferGeometry',
      `mesh "${mesh.name || mesh.type}" geometry.type must never be BoxBufferGeometry`,
    );
    const pos = mesh.geometry.attributes.position as THREE.BufferAttribute | undefined;
    assert.ok(pos && pos.count >= 3, `mesh "${mesh.name || mesh.type}" must have valid position vertices`);
    for (let i = 0; i < pos.count; i++) {
      assert.ok(
        Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)),
        `mesh "${mesh.name || mesh.type}" vertex ${i} must be finite`,
      );
    }
  }

  // Per-archetype sculpted detail & signature part counts
  for (const kind of COMBAT_FINISHER_KINDS) {
    const slotRoot = getSlotRoot(view, kind, 0);
    const meshes = collectMeshes(slotRoot);
    const tris = countTriangles(meshes);

    assert.ok(
      meshes.length >= 6,
      `${kind}: expected >= 6 sculpted meshes per active finisher (got ${meshes.length})`,
    );
    assert.ok(
      tris >= 250,
      `${kind}: expected >= 250 sculpted triangles per active finisher (got ${tris})`,
    );

    if (kind === 'parry_clash') {
      const shards = countArchetypeFeatures(slotRoot, /shard|spark_shard|debris|fragment|splinter|needle/i);
      assert.ok(shards >= 10, `parry_clash: expected >= 10 radial shards (found ${shards})`);
    } else if (kind === 'crit_cleave') {
      const chevrons = countArchetypeFeatures(slotRoot, /chevron|rune|glyph|sigil|wedge|mark/i);
      assert.ok(chevrons >= 6, `crit_cleave: expected >= 6 floating rune chevrons (found ${chevrons})`);
    } else if (kind === 'riposte_break') {
      const segments = countArchetypeFeatures(slotRoot, /mandala|segment|petal|seal|wedge|crystal|plate|shard/i);
      assert.ok(segments >= 8, `riposte_break: expected >= 8 shattering mandala segments (found ${segments})`);
    } else if (kind === 'void_execute') {
      const splinters = countArchetypeFeatures(slotRoot, /splinter|shard|sliver|fragment|crystal|fang/i);
      assert.ok(splinters >= 6, `void_execute: expected >= 6 reality splinters (found ${splinters})`);
    }
  }

  // Audit ALL material colors & blending across Anticipation (u~0.09), Peak Snap (u~0.34),
  // Weighted Dissipation (u~0.78), with BOTH default palette AND extreme custom white override (0xffffff)
  const palettes: Array<{ label: string; colorHex: number | undefined }> = [
    { label: 'default palette', colorHex: undefined },
    { label: 'white override 0xffffff', colorHex: 0xffffff },
  ];

  for (const palette of palettes) {
    // 1. Concurrent 4-finisher audit across phases
    view.clear();
    for (let i = 0; i < COMBAT_FINISHER_KINDS.length; i++) {
      view.trigger(COMBAT_FINISHER_KINDS[i], i * 6.0, 1.0, 0, 0.25 * i, 1.5, palette.colorHex);
    }
    assertMaterialsAndHdrAudit(view.group, `${palette.label} @ all-4 trigger u=0.00`);

    let age = 0;
    age = advanceToAge(view, age, 0.072); // u ~ 0.08..0.10 (anticipation)
    assertMaterialsAndHdrAudit(view.group, `${palette.label} @ all-4 anticipation u~0.09`);

    age = advanceToAge(view, age, 0.265); // u ~ 0.28..0.37 (peak snap)
    assertMaterialsAndHdrAudit(view.group, `${palette.label} @ all-4 peak snap u~0.34`);

    age = advanceToAge(view, age, 0.575); // u ~ 0.60..0.80 (weighted dissipation)
    assertMaterialsAndHdrAudit(view.group, `${palette.label} @ all-4 dissipation u~0.78`);

    // 2. Exact per-kind phase audit at u = 0.09, u = 0.34, u = 0.78
    for (const kind of COMBAT_FINISHER_KINDS) {
      const dur = getSpec(kind).duration;
      view.clear();
      view.trigger(kind, 0, 1.0, 0, 0.3, 1.5, palette.colorHex);

      let kAge = 0;
      for (const [phaseName, uTarget] of [
        ['anticipation', 0.09],
        ['peak snap', 0.34],
        ['dissipation', 0.78],
      ] as const) {
        kAge = advanceToAge(view, kAge, dur * uTarget);
        assertAllTransformsFinite(view.group, `${kind} (${palette.label}) @ ${phaseName} u=${uTarget}`);
        assertMaterialsAndHdrAudit(view.group, `${kind} (${palette.label}) @ ${phaseName} u=${uTarget}`);
      }
    }
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Test 2 — 3-Phase Combat Curves, Void Execute Implosion->Rupture, & Riposte Grounding
// ============================================================================

test('CombatFinisherVfxView: 3-Phase Combat Curves (Anticipation -> Snap Overshoot -> Dissipation -> Expiry), Void Implosion->Rupture, & Riposte Grounding', () => {
  const scene = new THREE.Scene();
  const view = new CombatFinisherVfxView(scene);

  // 2A. Canonical 3-phase lifecycle across all 4 combat finisher archetypes using 1-arg update(0.02)
  for (const kind of COMBAT_FINISHER_KINDS) {
    const dur = getSpec(kind).duration;
    view.clear();
    const id = view.trigger(kind, 0, 1.0, 0, 0.3, 1.5);
    assert.ok(id >= 0, `${kind}: trigger returned valid id`);
    const slotRoot = findSingleActiveSlot(view, kind);

    let age = 0;

    // Phase 1: Anticipation (u ~ 0.10)
    age = advanceToAge(view, age, dur * 0.10, 0.02);
    assert.equal(view.activeCount(), 1, `${kind}: active at anticipation u=0.10`);
    assert.equal(slotRoot.visible, true, `${kind}: root visible at anticipation u=0.10`);
    assertAllTransformsFinite(slotRoot, `${kind} @ anticipation u=0.10`);
    const antSnap = captureSlotSnapshot(slotRoot);
    assert.equal(antSnap.box.isEmpty(), false, `${kind}: visible geometry present at anticipation u=0.10`);

    // Phase 2: Peak Explosive Snap Overshoot (u ~ 0.34)
    age = advanceToAge(view, age, dur * 0.34, 0.02);
    assert.equal(view.activeCount(), 1, `${kind}: active at peak snap u=0.34`);
    assert.equal(slotRoot.visible, true, `${kind}: root visible at peak snap u=0.34`);
    assertAllTransformsFinite(slotRoot, `${kind} @ peak snap u=0.34`);
    const peakSnap = captureSlotSnapshot(slotRoot);
    assert.equal(peakSnap.box.isEmpty(), false, `${kind}: visible geometry present at peak snap u=0.34`);

    const antToPeakDelta = transformDelta(antSnap, peakSnap);
    assert.ok(
      antToPeakDelta > 0.25,
      `${kind}: must articulate dynamically from anticipation to peak snap (delta=${antToPeakDelta.toFixed(3)})`,
    );
    const hasSnapExpansion =
      peakSnap.diagonal > antSnap.diagonal + 0.08
      || peakSnap.summedScale > antSnap.summedScale + 0.15;
    assert.ok(
      hasSnapExpansion,
      `${kind}: peak snap (u=0.34) must show measurable expansion/surge over anticipation (u=0.10) `
      + `(diag ${antSnap.diagonal.toFixed(3)}->${peakSnap.diagonal.toFixed(3)}, `
      + `scaleSum ${antSnap.summedScale.toFixed(3)}->${peakSnap.summedScale.toFixed(3)})`,
    );

    // Phase 3: Weighted Dissipation (u ~ 0.78 -> late u ~ 0.92)
    age = advanceToAge(view, age, dur * 0.78, 0.02);
    assert.equal(view.activeCount(), 1, `${kind}: active at weighted dissipation u=0.78`);
    assert.equal(slotRoot.visible, true, `${kind}: root visible at weighted dissipation u=0.78`);
    assertAllTransformsFinite(slotRoot, `${kind} @ weighted dissipation u=0.78`);
    const dissSnap = captureSlotSnapshot(slotRoot);

    assert.ok(
      dissSnap.avgOpacity < peakSnap.avgOpacity - 0.04,
      `${kind}: opacity must decay smoothly during weighted dissipation u=0.78 `
      + `(${peakSnap.avgOpacity.toFixed(3)} -> ${dissSnap.avgOpacity.toFixed(3)})`,
    );

    age = advanceToAge(view, age, dur * 0.92, 0.02);
    assert.equal(view.activeCount(), 1, `${kind}: active at late dissipation u=0.92`);
    assertAllTransformsFinite(slotRoot, `${kind} @ late dissipation u=0.92`);
    const lateDissSnap = captureSlotSnapshot(slotRoot);
    assert.ok(
      lateDissSnap.avgOpacity <= dissSnap.avgOpacity + 1e-4 && lateDissSnap.avgOpacity < peakSnap.avgOpacity * 0.65,
      `${kind}: opacity must continue decaying smoothly into late dissipation u=0.92 `
      + `(peak=${peakSnap.avgOpacity.toFixed(3)}, u0.78=${dissSnap.avgOpacity.toFixed(3)}, u0.92=${lateDissSnap.avgOpacity.toFixed(3)})`,
    );

    // Phase 4: Expiry (u > 1.0)
    age = advanceToAge(view, age, dur + 0.08, 0.02);
    assert.equal(view.activeCount(), 0, `${kind}: must auto-deactivate past duration (${dur}s)`);
    assert.equal(slotRoot.visible, false, `${kind}: root must auto-hide on expiry`);
  }

  // 2B. `void_execute` anticipation implosion -> snap outward rupture of its 6 reality splinters
  {
    const voidDur = getSpec('void_execute').duration;
    view.clear();
    view.trigger('void_execute', 0, 1.0, 0, 0.3, 1.5);
    const voidRoot = findSingleActiveSlot(view, 'void_execute');
    const splinters = findFeatureNodes(voidRoot, /splinter|shard|sliver|fragment|crystal|fang/i);
    assert.ok(
      splinters.length >= 6,
      `void_execute: expected >= 6 reality splinters for implosion->rupture check (found ${splinters.length})`,
    );

    const spreadAtSpawn = measureAverageRadialSpread(voidRoot, splinters);

    let age = 0;
    age = advanceToAge(view, age, voidDur * 0.14, 0.02);
    const spreadAtImplosion = measureAverageRadialSpread(voidRoot, splinters);

    age = advanceToAge(view, age, voidDur * 0.38, 0.02);
    const spreadAtRupture = measureAverageRadialSpread(voidRoot, splinters);

    assert.ok(
      spreadAtImplosion < spreadAtSpawn - 0.02,
      `void_execute: splinters must implode inward during anticipation u=0.0->0.14 `
      + `(spread ${spreadAtSpawn.toFixed(4)} -> ${spreadAtImplosion.toFixed(4)})`,
    );
    assert.ok(
      spreadAtRupture > spreadAtSpawn + 0.12 && spreadAtRupture > spreadAtImplosion * 1.35,
      `void_execute: splinters must rupture far outward during snap u=0.14->0.38 `
      + `(spawn=${spreadAtSpawn.toFixed(4)}, implosion=${spreadAtImplosion.toFixed(4)}, rupture=${spreadAtRupture.toFixed(4)})`,
    );
  }

  // 2C. `riposte_break` grounded shockwave ring & bolder +18% mandala segments:
  // strict minY >= 0.000 across all active frames when triggered at y = 0 (at both custom & default radius)
  for (const testRadius of [1.5, getSpec('riposte_break').defaultRadius]) {
    const riposteDur = getSpec('riposte_break').duration;
    view.clear();
    view.trigger('riposte_break', 0, 0, 0, 0.3, testRadius);
    const riposteRoot = findSingleActiveSlot(view, 'riposte_break');
    const rUnit = testRadius / 1.75;

    const dt = 0.04;
    let checkedFrames = 0;
    let peakMandalaMinScale = 0;
    for (let frame = 0; frame < 30; frame++) {
      if (frame > 0) view.update(dt);
      if (!riposteRoot.visible) break;
      checkedFrames++;

      assertAllTransformsFinite(riposteRoot, `riposte_break grounded (r=${testRadius}) frame=${frame}`);
      const box = computeVisibleWorldBox3(riposteRoot);
      assert.equal(box.isEmpty(), false, `riposte_break frame=${frame}: active finisher must have visible geometry`);
      assert.ok(
        box.min.y >= 0,
        `riposte_break (r=${testRadius}) frame=${frame} (age=${(frame * dt).toFixed(2)}s/${riposteDur}s): `
        + `must stay strictly grounded at y=0 with zero floor clipping (minY=${box.min.y.toFixed(4)} < 0.0000)`,
      );

      const uNow = (frame * dt) / riposteDur;
      if (uNow >= 0.32 && uNow <= 0.40) {
        let minSegScale = Infinity;
        for (let i = 0; i < 8; i++) {
          const seg = riposteRoot.getObjectByName(`riposte_mandalaSeg_${i}`);
          assert.ok(seg instanceof THREE.Group, `riposte_break: missing riposte_mandalaSeg_${i}`);
          assert.equal(collectMeshes(seg).length, 5, `riposte_mandalaSeg_${i}: expected 5 sculpted meshes`);
          minSegScale = Math.min(minSegScale, seg.scale.x);
        }
        peakMandalaMinScale = Math.max(peakMandalaMinScale, minSegScale);
      }
    }

    assert.ok(
      checkedFrames >= 20,
      `riposte_break (r=${testRadius}): expected >= 20 active frames audited across ${riposteDur}s lifetime (checked ${checkedFrames})`,
    );
    assert.ok(
      peakMandalaMinScale >= rUnit * 1.40,
      `riposte_break (r=${testRadius}): +18% bolder mandala segments must reach >= ${(rUnit * 1.40).toFixed(3)} scale at peak snap `
      + `(got min segment scale ${peakMandalaMinScale.toFixed(3)})`,
    );
    assert.equal(view.activeCount(), 0, 'riposte_break: must expire cleanly after all active frames');
  }

  // 2D. `parry_clash` bolder 8-point starburst diagonals at peak snap (u = 0.35):
  // all 4 diagonal rays preserve obsidian spine + HDR golden rim and pierce proudly past the outer metallic deflect ring
  {
    const parryDur = getSpec('parry_clash').duration;
    const parryRadius = getSpec('parry_clash').defaultRadius;
    view.clear();
    view.trigger('parry_clash', 0, 1.0, 0, 0, parryRadius);
    const parryRoot = findSingleActiveSlot(view, 'parry_clash');

    advanceToAge(view, 0, parryDur * 0.35, 0.01);
    parryRoot.updateMatrixWorld(true);
    assertMaterialsAndHdrAudit(parryRoot, 'parry_clash peak snap u=0.35 diagonal ray audit');

    const centerWorld = new THREE.Vector3(0, 1.0, 0);
    const maxRadialXY = (obj: THREE.Object3D): number => {
      let maxR = 0;
      obj.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return;
        const pos = node.geometry.attributes.position as THREE.BufferAttribute | undefined;
        if (!pos) return;
        for (let i = 0; i < pos.count; i++) {
          _tmpVec.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld);
          const dx = _tmpVec.x - centerWorld.x;
          const dy = _tmpVec.y - centerWorld.y;
          const r = Math.hypot(dx, dy);
          if (r > maxR) maxR = r;
        }
      });
      return maxR;
    };

    const outerRing = parryRoot.getObjectByName('parryShockRingOuter');
    assert.ok(outerRing instanceof THREE.Group, 'parry_clash: missing parryShockRingOuter');
    const outerRingMaxR = maxRadialXY(outerRing);

    let minCardinalR = Infinity;
    for (let i = 0; i < 4; i++) {
      const card = parryRoot.getObjectByName(`parryCardinalRay_${i}`);
      assert.ok(card instanceof THREE.Group, `parry_clash: missing parryCardinalRay_${i}`);
      const cardR = maxRadialXY(card);
      minCardinalR = Math.min(minCardinalR, cardR);
      assert.ok(
        cardR > outerRingMaxR + 0.12 * parryRadius,
        `parry_clash u=0.35: cardinal ray ${i} (r=${cardR.toFixed(4)}) must pierce past outer ring (r=${outerRingMaxR.toFixed(4)})`,
      );
    }

    for (let i = 0; i < 4; i++) {
      const diag = parryRoot.getObjectByName(`parryDiagonalRay_${i}`);
      assert.ok(diag instanceof THREE.Group, `parry_clash: missing parryDiagonalRay_${i}`);
      assert.equal(
        collectMeshes(diag).length,
        3,
        `parryDiagonalRay_${i}: must preserve 3-layer obsidian spine + inner/outer HDR golden rim`,
      );
      const diagR = maxRadialXY(diag);
      assert.ok(
        diagR > outerRingMaxR + 0.04 * parryRadius,
        `parry_clash u=0.35: diagonal ray ${i} (r=${diagR.toFixed(4)}) must pierce proudly past outer metallic deflect ring (r=${outerRingMaxR.toFixed(4)})`,
      );
      assert.ok(
        diagR < minCardinalR - 0.05 * parryRadius,
        `parry_clash u=0.35: diagonal ray ${i} (r=${diagR.toFixed(4)}) should stay subordinate to cardinal rays (min=${minCardinalR.toFixed(4)})`,
      );
    }
  }

  view.dispose();
  assert.equal(scene.children.length, 0);
});

// ============================================================================
// Test 3 — Zero-Allocation Pooling, Oldest-Slot Recycling, clear(), & Idempotent dispose()
// ============================================================================

test('CombatFinisherVfxView: Zero-Allocation Pooling, Oldest-Slot Recycling, clear(), & Idempotent dispose()', () => {
  const scene = new THREE.Scene();
  const view = new CombatFinisherVfxView(scene);

  assert.equal(scene.children.includes(view.group), true, 'constructor must add view.group to scene');
  assert.equal(view.activeCount(), 0, 'starts with activeCount() === 0');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `pooled slot "${child.name}" must start hidden`);
  }

  // Record exact baseline mesh/geometry/material sets immediately after construction
  const baseline = snapshotPoolResources(view.group);
  assert.ok(baseline.meshCount >= 4 * POOL_PER_KIND * 6, `expected pre-allocated sculpted pool (got ${baseline.meshCount} meshes)`);
  assert.ok(baseline.geos.size > 0, 'pool must pre-allocate BufferGeometries');
  assert.ok(baseline.mats.size > 0, 'pool must pre-allocate Materials');

  const assertZeroAllocations = (stage: string): void => {
    const now = snapshotPoolResources(view.group);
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

  // Trigger 24 finishers across all 4 kinds (6 per kind > POOL_PER_KIND=4 -> forces oldest-slot recycling)
  const triggeredIdsByKind = new Map<CombatFinisherKind, number[]>();
  for (const k of COMBAT_FINISHER_KINDS) triggeredIdsByKind.set(k, []);
  const customColors: Array<number | undefined> = [undefined, 0xffffff, 0xff5522, 0x44d4ff, 0xd466ff, 0xffd044];

  for (let round = 0; round < 6; round++) {
    for (let kIdx = 0; kIdx < COMBAT_FINISHER_KINDS.length; kIdx++) {
      const kind = COMBAT_FINISHER_KINDS[kIdx];
      const yaw = round * 0.42 + kIdx * 0.31;
      const radius = 1.1 + round * 0.25;
      const colorHex = customColors[(round + kIdx) % customColors.length];
      const id = view.trigger(kind, round * 3.0, 1.0, kIdx * 3.5, yaw, radius, colorHex);
      assert.ok(id >= 0, `round ${round} trigger(${kind}) must return valid slot id`);
      triggeredIdsByKind.get(kind)!.push(id);
    }
  }

  assert.equal(
    view.activeCount(),
    COMBAT_FINISHER_KINDS.length * POOL_PER_KIND,
    '24 triggers across 4 kinds must saturate 16-slot pool via oldest-slot recycling',
  );
  for (const kind of COMBAT_FINISHER_KINDS) {
    const ids = triggeredIdsByKind.get(kind)!;
    assert.equal(ids[4], ids[0], `${kind}: 5th concurrent trigger must recycle oldest slot (slot 0)`);
    assert.equal(ids[5], ids[1], `${kind}: 6th concurrent trigger must recycle second-oldest slot (slot 1)`);
  }

  // Step update(0.03) repeatedly and verify zero allocations + finite transforms + HDR compliance
  for (let i = 0; i < 10; i++) {
    view.update(0.03);
    assertAllTransformsFinite(view.group, `pooling update step ${i}`);
    assertMaterialsAndHdrAudit(view.group, `pooling update step ${i}`);
  }
  assertZeroAllocations('after 24 triggers + 10 update(0.03) steps');

  // clear() returns all slots to the pool cleanly
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  for (const child of view.group.children) {
    assert.equal(child.visible, false, `clear() must hide slot root "${child.name}"`);
  }
  assertZeroAllocations('after clear()');

  // Re-trigger all 4 kinds after clear() with custom yaw, radius, colorHex
  for (let i = 0; i < COMBAT_FINISHER_KINDS.length; i++) {
    const kind = COMBAT_FINISHER_KINDS[i];
    const yaw = 0.65 + i * 0.28;
    const id = view.trigger(kind, i * 4.0, 1.2, -1.5, yaw, 1.85, 0xffffff);
    assert.ok(id >= 0, `post-clear trigger(${kind}) must succeed`);
    const slotRoot = getSlotRoot(view, kind, 0);
    assert.ok(Math.abs(slotRoot.rotation.y - yaw) < 1e-6, `${kind}: custom yaw must be applied to slotRoot`);
  }
  assert.equal(view.activeCount(), 4, '4 finishers active after post-clear re-trigger');
  for (let i = 0; i < 6; i++) {
    view.update(0.03);
  }
  assertMaterialsAndHdrAudit(view.group, 'post-clear re-trigger + updates');
  assertZeroAllocations('after post-clear re-trigger + updates');

  // Instrument dispose() on every baseline GPU resource to verify idempotent double dispose()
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

  // Idempotent double dispose()
  view.dispose();
  const callsAfterFirstDispose = totalDisposeCalls;
  view.dispose();

  assert.equal(scene.children.includes(view.group), false, 'dispose() must remove view.group from scene');
  assert.equal(scene.children.length, 0, 'scene.children must be empty after dispose()');
  assert.equal(view.activeCount(), 0, 'activeCount() must be 0 after dispose()');
  assert.equal(disposedGeos.size, baseline.geos.size, 'first dispose() must dispose every pooled geometry');
  assert.equal(disposedMats.size, baseline.mats.size, 'first dispose() must dispose every pooled material');
  assert.equal(totalDisposeCalls, callsAfterFirstDispose, 'second dispose() must be a strict no-op');

  // Post-dispose trigger() returns -1 and update() is a safe no-op
  assert.equal(view.trigger('parry_clash', 0, 1, 0), -1, 'trigger() after dispose() must return -1');
  assert.equal(view.trigger('void_execute', 1, 1, 2, 0.4, 1.8, 0xffffff), -1, 'trigger() after dispose() must return -1');
  assert.doesNotThrow(() => view.update(0.03), 'update() after dispose() must be a safe no-op');
  assert.equal(view.activeCount(), 0, 'activeCount() stays 0 after post-dispose update()');
  assert.equal(scene.children.length, 0, 'scene.children stays empty after post-dispose update()');
});
