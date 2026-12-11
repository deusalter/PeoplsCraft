// Milestone B14: Unit tests for Sculpted 3D Endgame Domain-Boss Trophy Reliquaries
// & Awakening Relic Pedestals (`src/render/relicPedestalView.ts`).
// 1. Static & Runtime AAA Craft Audit (all 9 reliquaries: zero BoxGeometry, zero AdditiveBlending,
//    sRGB->linear Math.pow(..., 2.2) decoding, named articulated groups, >= 10 meshes & >= 450 tris,
//    grounded plinth minY in [-0.02, 0.02], strict HDR <= 1.80)
// 2. Animation, Levitation, Counter-Rotating Halos & Proximity Resonance Brightening (all 9 reliquaries)
// 3. ReliquaryGalleryView Pooled Zero-Allocation Showcase, Proximity Reactivity, clear(), & Idempotent dispose()
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  RELIQUARY_KEYS,
  RELIQUARY_MAX_HDR,
  RELIQUARY_SPECS,
  ReliquaryGalleryView,
  buildReliquaryDisplay,
  disposeReliquaryDisplay,
  updateReliquaryAnim,
  type ReliquaryEntry,
  type ReliquaryKey,
  type ReliquaryRigData,
} from '../../src/render/relicPedestalView';

const EXPECTED_KEYS: readonly ReliquaryKey[] = [
  'trophy_eclipse',
  'trophy_tempest',
  'trophy_ignis',
  'trophy_glacies',
  'trophy_void',
  'relic_parry_aegis',
  'relic_sky_pinion',
  'relic_blood_chalice',
  'relic_astral_compass',
];

const REQUIRED_GROUPS = ['plinth', 'floater', 'haloOuter', 'haloInner', 'core'] as const;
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

function colorSum(c: THREE.Color): number {
  return c.r + c.g + c.b;
}

function rgbSum(rgb: readonly [number, number, number]): number {
  return rgb[0] + rgb[1] + rgb[2];
}

function isEffectivelyVisible(obj: THREE.Object3D, stopAt: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (!cur.visible) return false;
    if (cur === stopAt) return true;
    cur = cur.parent;
  }
  return true;
}

function assertAllTransformsFinite(root: THREE.Object3D, label: string): void {
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    for (const v of [
      obj.position.x, obj.position.y, obj.position.z,
      obj.rotation.x, obj.rotation.y, obj.rotation.z,
      obj.scale.x, obj.scale.y, obj.scale.z,
    ]) {
      assert.ok(Number.isFinite(v), `${label}: "${obj.name || obj.type}" has non-finite transform (${v})`);
    }
    for (const el of obj.matrixWorld.elements) {
      assert.ok(Number.isFinite(el), `${label}: "${obj.name || obj.type}" has non-finite matrixWorld element`);
    }
  });
}

function assertMaterialsAudit(root: THREE.Object3D, context: string): void {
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
            Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b) && r >= -1e-4 && g >= -1e-4 && b >= -1e-4,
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
                `${context}: "${obj.name || obj.type}" shader uniform ${uName}.${ch}=${val} out of [0..${HDR_LIMIT}]`,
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

function getRigData(group: THREE.Group, label: string): ReliquaryRigData {
  const rig = group.userData.reliquaryRig as ReliquaryRigData | undefined;
  assert.ok(rig, `${label}: missing userData.reliquaryRig`);
  return rig;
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

function findVisibleReliquaryInScene(scene: THREE.Scene, key: ReliquaryKey): THREE.Group {
  const matches: THREE.Group[] = [];
  scene.traverse((obj) => {
    if (obj instanceof THREE.Group) {
      const rig = obj.userData?.reliquaryRig as ReliquaryRigData | undefined;
      if (rig && rig.key === key && isEffectivelyVisible(obj, scene)) {
        matches.push(obj);
      }
    }
  });
  assert.ok(matches.length >= 1, `expected active visible reliquary "${key}" in gallery scene`);
  return matches[0];
}

// ============================================================================
// Test 1 — Static & Runtime AAA Craft Audit (All 9 Reliquaries)
// ============================================================================

test('Reliquary Pedestals: Static & Runtime AAA Craft Audit (all 9 reliquaries, grounded plinths, HDR <= 1.80)', () => {
  const srcPath = path.resolve(process.cwd(), 'src/render/relicPedestalView.ts');
  const srcText = fs.readFileSync(srcPath, 'utf8');
  const codeOnly = srcText
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

  assert.equal(/\bBoxGeometry\b/.test(codeOnly), false, 'relicPedestalView.ts must contain ZERO literal BoxGeometry');
  assert.equal(/\bBoxBufferGeometry\b/.test(codeOnly), false, 'relicPedestalView.ts must contain ZERO literal BoxBufferGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(codeOnly), false, 'relicPedestalView.ts must contain ZERO literal AdditiveBlending');
  assert.match(
    codeOnly,
    /Math\.pow\(.+?,\s*2\.2\)/,
    'relicPedestalView.ts must perform Math.pow(..., 2.2) sRGB-to-linear decoding',
  );

  // Verify exported constants & specs
  assert.deepEqual(
    [...RELIQUARY_KEYS],
    [...EXPECTED_KEYS],
    'RELIQUARY_KEYS must contain all 9 exact reliquary keys',
  );
  assert.equal(RELIQUARY_MAX_HDR, 1.8, 'RELIQUARY_MAX_HDR must equal 1.8');
  assert.equal(RELIQUARY_SPECS.length, 9, 'RELIQUARY_SPECS must define all 9 reliquaries');

  for (let i = 0; i < EXPECTED_KEYS.length; i++) {
    const key = EXPECTED_KEYS[i];
    const spec = RELIQUARY_SPECS.find((s) => s.key === key);
    assert.ok(spec, `RELIQUARY_SPECS missing entry for "${key}"`);
    assert.ok(spec.label.length > 0, `${key}: spec.label must be non-empty`);
    assert.ok(spec.subtitle.length > 0, `${key}: spec.subtitle must be non-empty`);
    assert.equal(
      spec.category,
      key.startsWith('trophy_') ? 'trophy' : 'relic',
      `${key}: spec.category must match trophy/relic prefix`,
    );
    for (const ch of [...spec.primaryHdr, ...spec.secondaryHdr]) {
      assert.ok(
        Number.isFinite(ch) && ch >= 0 && ch <= HDR_LIMIT,
        `${key}: spec HDR channel ${ch} must stay in [0..${HDR_LIMIT}]`,
      );
    }
  }

  // Runtime audit across all 9 reliquaries
  for (const key of RELIQUARY_KEYS) {
    const group = buildReliquaryDisplay(key);
    assert.ok(group instanceof THREE.Group, `${key}: buildReliquaryDisplay must return THREE.Group`);

    // Assert all 5 named articulated groups exist
    for (const groupName of REQUIRED_GROUPS) {
      const node = group.getObjectByName(groupName);
      assert.ok(node instanceof THREE.Group, `${key}: missing named articulated THREE.Group "${groupName}"`);
    }

    const rig = getRigData(group, key);
    assert.equal(rig.key, key, `${key}: rig.key must match`);

    // Sculpted geometry richness & zero BoxGeometry
    const meshes = collectMeshes(group);
    const tris = countTriangles(meshes);
    assert.ok(
      meshes.length >= 10,
      `${key}: expected >= 10 sculpted meshes per reliquary (got ${meshes.length})`,
    );
    assert.ok(
      tris >= 450,
      `${key}: expected >= 450 sculpted triangles per reliquary (got ${tris})`,
    );

    for (const mesh of meshes) {
      assert.equal(
        mesh.geometry instanceof THREE.BoxGeometry,
        false,
        `${key}: mesh "${mesh.name || mesh.type}" must never use BoxGeometry`,
      );
      assert.notEqual(
        mesh.geometry.type,
        'BoxGeometry',
        `${key}: mesh "${mesh.name || mesh.type}" geometry.type must never be BoxGeometry`,
      );
      const pos = mesh.geometry.attributes.position as THREE.BufferAttribute | undefined;
      assert.ok(pos && pos.count >= 3, `${key}: mesh "${mesh.name || mesh.type}" must have valid vertices`);
      for (let i = 0; i < pos.count; i++) {
        assert.ok(
          Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)),
          `${key}: mesh "${mesh.name || mesh.type}" vertex ${i} must be finite`,
        );
      }
    }

    // Strict NormalBlending & clamped HDR <= 1.8001 at rest
    assertMaterialsAudit(group, `${key} @ rest`);
    assertAllTransformsFinite(group, `${key} @ rest`);

    // Exact vertex-accurate grounded plinth Box3 check: minY in [-0.02, 0.02]
    const fullBox = computeExactWorldBox3(group);
    assert.equal(fullBox.isEmpty(), false, `${key}: full bounding box must be non-empty`);
    assert.ok(
      fullBox.min.y >= -0.02 && fullBox.min.y <= 0.02,
      `${key}: full reliquary minY must be grounded in [-0.02, 0.02] (got ${fullBox.min.y.toFixed(4)})`,
    );

    const plinthBox = computeExactWorldBox3(rig.plinth);
    assert.equal(plinthBox.isEmpty(), false, `${key}: plinth bounding box must be non-empty`);
    assert.ok(
      plinthBox.min.y >= -0.02 && plinthBox.min.y <= 0.02,
      `${key}: plinth minY must be grounded in [-0.02, 0.02] (got ${plinthBox.min.y.toFixed(4)})`,
    );

    // Clean disposal (and idempotent second call)
    disposeReliquaryDisplay(group);
    assert.equal(group.userData.reliquaryDisposed, true, `${key}: disposeReliquaryDisplay marks disposed`);
    assert.doesNotThrow(() => disposeReliquaryDisplay(group), `${key}: second disposeReliquaryDisplay is safe`);
  }
});

// ============================================================================
// Test 2 — Animation, Levitation, Counter-Rotating Halos & Proximity Resonance
// ============================================================================

test('Reliquary Pedestals: Animation, Levitation, Counter-Rotating Halos & Proximity Resonance (all 9 reliquaries)', () => {
  for (const key of RELIQUARY_KEYS) {
    const group = buildReliquaryDisplay(key);
    const rig = getRigData(group, key);

    const sampleState = (t: number, prox: number, tag: string) => {
      updateReliquaryAnim(group, t, prox);
      assertAllTransformsFinite(group, `${key} @ ${tag}`);
      assertMaterialsAudit(group, `${key} @ ${tag}`);

      const box = computeExactWorldBox3(group);
      assert.equal(box.isEmpty(), false, `${key} @ ${tag}: bounding box must not be empty`);
      assert.ok(
        box.min.y >= -0.02 && box.min.y <= 0.02,
        `${key} @ ${tag}: plinth minY must stay grounded in [-0.02, 0.02] (got ${box.min.y.toFixed(4)})`,
      );

      return {
        floaterY: rig.floater.position.y,
        haloOuterRot: rig.haloOuter.rotation.clone(),
        haloInnerRot: rig.haloInner.rotation.clone(),
        primaryHdrSum: colorSum(rig.primaryMat.color),
        primaryOpacity: rig.primaryMat.opacity,
        plinthHdrSum: colorSum(rig.plinthGlowMat.color),
        plinthOpacity: rig.plinthGlowMat.opacity,
      };
    };

    const s00 = sampleState(0.0, 0.0, 't=0.0,prox=0.0');
    const s06 = sampleState(0.6, 0.0, 't=0.6,prox=0.0');
    const s12p0 = sampleState(1.2, 0.0, 't=1.2,prox=0.0');
    const s12p1 = sampleState(1.2, 1.0, 't=1.2,prox=1.0');
    const s24p1 = sampleState(2.4, 1.0, 't=2.4,prox=1.0');

    // 1. Measurable levitation motion over time (at constant prox = 0)
    const levitationSpan =
      Math.max(s00.floaterY, s06.floaterY, s12p0.floaterY) -
      Math.min(s00.floaterY, s06.floaterY, s12p0.floaterY);
    assert.ok(
      levitationSpan > 0.01,
      `${key}: floater must exhibit measurable vertical levitation over time (span=${levitationSpan.toFixed(4)})`,
    );

    // 2. Measurable halo counter-rotation between t=0 and t=1.2
    const dOutX = s12p0.haloOuterRot.x - s00.haloOuterRot.x;
    const dOutY = s12p0.haloOuterRot.y - s00.haloOuterRot.y;
    const dOutZ = s12p0.haloOuterRot.z - s00.haloOuterRot.z;
    const dInX = s12p0.haloInnerRot.x - s00.haloInnerRot.x;
    const dInY = s12p0.haloInnerRot.y - s00.haloInnerRot.y;
    const dInZ = s12p0.haloInnerRot.z - s00.haloInnerRot.z;

    const outerSpinMag = Math.hypot(dOutX, dOutY, dOutZ);
    const innerSpinMag = Math.hypot(dInX, dInY, dInZ);
    assert.ok(
      outerSpinMag > 0.08,
      `${key}: haloOuter must rotate measurably over 1.2s (mag=${outerSpinMag.toFixed(4)})`,
    );
    assert.ok(
      innerSpinMag > 0.08,
      `${key}: haloInner must rotate measurably over 1.2s (mag=${innerSpinMag.toFixed(4)})`,
    );

    // Verify counter-rotation: opposite direction on shared spin axis (or negative angular dot product)
    const axisPairs: ReadonlyArray<readonly [number, number]> = [
      [dOutX, dInX],
      [dOutY, dInY],
      [dOutZ, dInZ],
    ];
    const hasOppositeAxis = axisPairs.some(([a, b]) => Math.abs(a) > 0.05 && Math.abs(b) > 0.05 && a * b < 0);
    const spinDot = dOutX * dInX + dOutY * dInY + dOutZ * dInZ;
    assert.ok(
      hasOppositeAxis || spinDot < -0.02,
      `${key}: haloOuter and haloInner must counter-rotate `
      + `(dOut=[${dOutX.toFixed(2)},${dOutY.toFixed(2)},${dOutZ.toFixed(2)}], `
      + `dIn=[${dInX.toFixed(2)},${dInY.toFixed(2)},${dInZ.toFixed(2)}])`,
    );

    // Continued motion from t=1.2 to t=2.4 at prox=1.0
    const laterOuterSpin = Math.hypot(
      s24p1.haloOuterRot.x - s12p1.haloOuterRot.x,
      s24p1.haloOuterRot.y - s12p1.haloOuterRot.y,
      s24p1.haloOuterRot.z - s12p1.haloOuterRot.z,
    );
    assert.ok(
      laterOuterSpin > 0.08,
      `${key}: halos must continue rotating from t=1.2 to t=2.4 under full resonance (mag=${laterOuterSpin.toFixed(4)})`,
    );

    // 3. Measurable proximity resonance boost at t=1.2 (prox=1.0 vs prox=0.0)
    assert.ok(
      s12p1.floaterY > s12p0.floaterY + 0.02,
      `${key}: proximity resonance must lift floater higher (${s12p0.floaterY.toFixed(3)} -> ${s12p1.floaterY.toFixed(3)})`,
    );
    assert.ok(
      s12p1.primaryHdrSum > s12p0.primaryHdrSum + 0.02,
      `${key}: proximity resonance must brighten primaryMat HDR (${s12p0.primaryHdrSum.toFixed(3)} -> ${s12p1.primaryHdrSum.toFixed(3)})`,
    );
    assert.ok(
      s12p1.primaryOpacity > s12p0.primaryOpacity + 0.005,
      `${key}: proximity resonance must increase primaryMat opacity (${s12p0.primaryOpacity.toFixed(3)} -> ${s12p1.primaryOpacity.toFixed(3)})`,
    );
    assert.ok(
      s12p1.plinthHdrSum > s12p0.plinthHdrSum + 0.02,
      `${key}: proximity resonance must brighten plinthGlowMat HDR (${s12p0.plinthHdrSum.toFixed(3)} -> ${s12p1.plinthHdrSum.toFixed(3)})`,
    );
    assert.ok(
      s12p1.plinthOpacity > s12p0.plinthOpacity + 0.005,
      `${key}: proximity resonance must increase plinthGlowMat opacity (${s12p0.plinthOpacity.toFixed(3)} -> ${s12p1.plinthOpacity.toFixed(3)})`,
    );

    disposeReliquaryDisplay(group);
  }
});

// ============================================================================
// Test 3 — ReliquaryGalleryView Pooled Zero-Allocation Showcase, Proximity
//          Reactivity, clear(), & Idempotent dispose()
// ============================================================================

test('ReliquaryGalleryView: Pooled Zero-Allocation Showcase, Proximity Reactivity, clear(), & Idempotent dispose()', () => {
  const scene = new THREE.Scene();
  const gallery = new ReliquaryGalleryView(scene);

  assert.ok(scene.children.length > 0, 'constructor must attach gallery root group to scene');
  assert.equal(gallery.activeCount(), 0, 'starts with 0 active reliquaries');

  // Snapshot baseline GPU resources right after construction (strict zero-allocation contract)
  const baseline = snapshotResources(scene);
  assert.ok(
    baseline.meshCount >= 90,
    `expected pre-allocated pool for all 9 reliquaries (got ${baseline.meshCount} meshes)`,
  );
  assert.ok(baseline.geos.size > 0, 'pool must pre-allocate geometries');
  assert.ok(baseline.mats.size > 0, 'pool must pre-allocate materials');

  const assertZeroAllocations = (stage: string): void => {
    const now = snapshotResources(scene);
    assert.equal(now.meshCount, baseline.meshCount, `${stage}: mesh count must remain 100% identical (zero allocs)`);
    assert.equal(now.geos.size, baseline.geos.size, `${stage}: unique geometry count must remain 100% identical`);
    assert.equal(now.mats.size, baseline.mats.size, `${stage}: unique material count must remain 100% identical`);
    for (const g of now.geos) {
      assert.equal(baseline.geos.has(g), true, `${stage}: unexpected newly allocated geometry detected`);
    }
    for (const m of now.mats) {
      assert.equal(baseline.mats.has(m), true, `${stage}: unexpected newly allocated material detected`);
    }
  };

  // Place all 9 reliquaries spaced along X (x = i * 6, y = 0, z = 0)
  const allEntries: ReliquaryEntry[] = RELIQUARY_KEYS.map((key, i) => ({
    key,
    x: i * 6,
    y: 0,
    z: 0,
  }));
  gallery.setEntries(allEntries);
  assert.equal(gallery.activeCount(), 9, 'setEntries with all 9 reliquaries must yield activeCount() === 9');

  // Step 20 frames standing right next to entry 0 (x=0, y=1.0, z=0), far from entry 8 (x=48)
  let t = 0;
  let nearYSum = 0;
  let farYSum = 0;
  const nearGroup = findVisibleReliquaryInScene(scene, RELIQUARY_KEYS[0]);
  const farGroup = findVisibleReliquaryInScene(scene, RELIQUARY_KEYS[8]);
  const nearRig = getRigData(nearGroup, RELIQUARY_KEYS[0]);
  const farRig = getRigData(farGroup, RELIQUARY_KEYS[8]);

  for (let frame = 0; frame < 20; frame++) {
    t += 0.05;
    gallery.update(0.05, t, 0, 1.0, 0);
    if (frame >= 10) {
      nearYSum += nearRig.floater.position.y;
      farYSum += farRig.floater.position.y;
    }
  }

  // Verify near entry 0 lifts & brightens significantly more than far entry 8
  const nearAvgY = nearYSum / 10;
  const farAvgY = farYSum / 10;
  assert.ok(
    nearRig.floater.position.y > farRig.floater.position.y,
    `near entry 0 floater.position.y (${nearRig.floater.position.y.toFixed(3)}) must exceed far entry 8 (${farRig.floater.position.y.toFixed(3)})`,
  );
  assert.ok(
    nearAvgY > farAvgY + 0.03,
    `near entry 0 average floater height (${nearAvgY.toFixed(3)}) must significantly exceed far entry 8 (${farAvgY.toFixed(3)})`,
  );

  // Compare palette-normalized HDR resonance ratios & opacities between near entry 0 and far entry 8
  const nearPrimaryNorm = colorSum(nearRig.primaryMat.color) / rgbSum(nearRig.spec.primaryHdr);
  const farPrimaryNorm = colorSum(farRig.primaryMat.color) / rgbSum(farRig.spec.primaryHdr);
  const nearPlinthNorm = colorSum(nearRig.plinthGlowMat.color) / rgbSum(nearRig.spec.primaryHdr);
  const farPlinthNorm = colorSum(farRig.plinthGlowMat.color) / rgbSum(farRig.spec.primaryHdr);

  assert.ok(
    nearPrimaryNorm > farPrimaryNorm + 0.04,
    `near entry 0 primary HDR resonance ratio (${nearPrimaryNorm.toFixed(3)}) must brighten significantly more than far entry 8 (${farPrimaryNorm.toFixed(3)})`,
  );
  assert.ok(
    nearPlinthNorm > farPlinthNorm + 0.04,
    `near entry 0 plinth HDR resonance ratio (${nearPlinthNorm.toFixed(3)}) must brighten significantly more than far entry 8 (${farPlinthNorm.toFixed(3)})`,
  );
  assert.ok(
    nearRig.primaryMat.opacity > farRig.primaryMat.opacity + 0.01,
    `near entry 0 primaryMat.opacity (${nearRig.primaryMat.opacity.toFixed(3)}) must exceed far entry 8 (${farRig.primaryMat.opacity.toFixed(3)})`,
  );
  assert.ok(
    nearRig.plinthGlowMat.opacity > farRig.plinthGlowMat.opacity + 0.01,
    `near entry 0 plinthGlowMat.opacity (${nearRig.plinthGlowMat.opacity.toFixed(3)}) must exceed far entry 8 (${farRig.plinthGlowMat.opacity.toFixed(3)})`,
  );

  // Zero allocations & full material/transform audit after 20 frames
  assertZeroAllocations('after setEntries(9) + 20 update frames');
  assertMaterialsAudit(scene, 'ReliquaryGalleryView after 20 update frames');
  assertAllTransformsFinite(scene, 'ReliquaryGalleryView after 20 update frames');

  // clear() resets activeCount() to 0 without allocating or disposing
  gallery.clear();
  assert.equal(gallery.activeCount(), 0, 'clear() must reset activeCount() to 0');
  assertZeroAllocations('after clear()');

  // Re-call setEntries with a subset and verify reuse with zero allocations
  const subsetEntries: ReliquaryEntry[] = [
    { key: 'trophy_void', x: 0, y: 0, z: 0, yaw: 0.25, scale: 1.1 },
    { key: 'trophy_ignis', x: 4, y: 0, z: -1, yaw: -0.2 },
    { key: 'relic_parry_aegis', x: -4, y: 0, z: -1, yaw: 0.2 },
  ];
  gallery.setEntries(subsetEntries);
  assert.equal(gallery.activeCount(), 3, 're-calling setEntries with 3 entries must yield activeCount() === 3');
  t += 0.05;
  gallery.update(0.05, t, 0, 1.0, 0);
  assertZeroAllocations('after subset setEntries + update');
  assertMaterialsAudit(scene, 'ReliquaryGalleryView after subset setEntries');

  // Instrument dispose() on every pooled geometry and material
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
  gallery.dispose();
  const callsAfterFirstDispose = totalDisposeCalls;
  gallery.dispose();

  assert.equal(scene.children.length, 0, 'dispose() must remove gallery root from scene');
  assert.equal(gallery.activeCount(), 0, 'activeCount() must be 0 after dispose()');
  assert.equal(disposedGeos.size, baseline.geos.size, 'every pooled geometry must be disposed on first dispose()');
  assert.equal(disposedMats.size, baseline.mats.size, 'every pooled material must be disposed on first dispose()');
  assert.equal(totalDisposeCalls, callsAfterFirstDispose, 'second dispose() must be a strict no-op');

  // Post-dispose setEntries(), update(), and clear() must be safe no-ops
  assert.doesNotThrow(() => gallery.setEntries(allEntries), 'setEntries() after dispose() must be a safe no-op');
  assert.doesNotThrow(() => gallery.update(0.05, t + 0.05, 0, 1.0, 0), 'update() after dispose() must be a safe no-op');
  assert.doesNotThrow(() => gallery.clear(), 'clear() after dispose() must be a safe no-op');
  assert.equal(gallery.activeCount(), 0, 'activeCount() stays 0 after post-dispose calls');
  assert.equal(scene.children.length, 0, 'scene.children stays empty after post-dispose calls');
});

// ============================================================================
// Test 4 — P2 Polish Regression: Wing Breakout, Blood-Ruby Hue, Cryo Frame & Calm Plinth
// ============================================================================

function computeMaxLocalRadiusXY(root: THREE.Object3D, origin: THREE.Vector3): number {
  root.updateMatrixWorld(true);
  let maxR = 0;
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const pos = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
    if (!pos) return;
    for (let i = 0; i < pos.count; i++) {
      _tmpVec.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld).sub(origin);
      const r = Math.hypot(_tmpVec.x, _tmpVec.y);
      if (r > maxR) maxR = r;
    }
  });
  return maxR;
}

test('Reliquary Pedestals P2 Polish: wing breakout past halo, blood-ruby chalice, dark cryo frame & calm plinth', () => {
  // 1. relic_blood_chalice deeper blood-ruby hue (no pink-rose washout)
  const bloodSpec = RELIQUARY_SPECS.find((s) => s.key === 'relic_blood_chalice');
  assert.ok(bloodSpec, 'relic_blood_chalice spec must exist');
  assert.ok(
    bloodSpec.primaryHdr[0] >= 1.70 && bloodSpec.primaryHdr[0] <= RELIQUARY_MAX_HDR,
    `relic_blood_chalice primaryHdr red must stay luminous & <= 1.80 (got ${bloodSpec.primaryHdr[0]})`,
  );
  assert.ok(
    bloodSpec.primaryHdr[1] <= 0.16 && bloodSpec.primaryHdr[2] <= 0.25,
    `relic_blood_chalice primaryHdr must stay deep blood-ruby, not pink-rose (got [${bloodSpec.primaryHdr.join(', ')}])`,
  );
  const rimR = (bloodSpec.plinthRimHex >> 16) & 255;
  const rimG = (bloodSpec.plinthRimHex >> 8) & 255;
  const rimB = bloodSpec.plinthRimHex & 255;
  assert.ok(
    rimR >= 0x70 && rimG <= 0x26 && rimB <= 0x40,
    `relic_blood_chalice plinthRimHex must be deep blood-ruby (got 0x${bloodSpec.plinthRimHex.toString(16)})`,
  );

  // 2. trophy_tempest & trophy_void wing tips break proudly past outer astrolabe halo ring
  for (const key of ['trophy_tempest', 'trophy_void'] as const) {
    const group = buildReliquaryDisplay(key);
    const rig = getRigData(group, key);
    group.updateMatrixWorld(true);
    const floaterOrigin = new THREE.Vector3();
    rig.floater.getWorldPosition(floaterOrigin);

    const haloR = computeMaxLocalRadiusXY(rig.haloOuter, floaterOrigin);
    const coreR = computeMaxLocalRadiusXY(rig.core, floaterOrigin);
    assert.ok(
      coreR > haloR + 0.04,
      `${key}: expanded wing tips (r=${coreR.toFixed(3)}) must break proudly past outer astrolabe halo (r=${haloR.toFixed(3)})`,
    );
    disposeReliquaryDisplay(group);
  }

  // 3. trophy_glacies darker twilight sapphire-slate metallic frame vs bright HDR crystal prongs
  {
    const group = buildReliquaryDisplay('trophy_glacies');
    const rig = getRigData(group, 'trophy_glacies');
    let shadedSum = 0;
    let shadedCount = 0;
    rig.haloOuter.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const mat = obj.material as THREE.MeshBasicMaterial;
      if (!mat.vertexColors) return;
      const col = obj.geometry.attributes.color as THREE.BufferAttribute | undefined;
      if (!col) return;
      for (let i = 0; i < col.count; i++) {
        shadedSum += (col.getX(i) + col.getY(i) + col.getZ(i)) / 3;
        shadedCount++;
      }
    });
    assert.ok(shadedCount > 0, 'trophy_glacies outer diadem must have shaded metallic frame vertices');
    const avgFrameLuma = shadedSum / shadedCount;
    assert.ok(
      avgFrameLuma < 0.28,
      `trophy_glacies metallic diadem frame must stay deep twilight sapphire-slate (avg linear luma=${avgFrameLuma.toFixed(3)})`,
    );
    disposeReliquaryDisplay(group);
  }

  // 4. Calmer plinth chamfer glow stays subordinate to floating emblem primaryMat
  for (const key of RELIQUARY_KEYS) {
    const group = buildReliquaryDisplay(key);
    const rig = getRigData(group, key);
    for (const prox of [0, 1]) {
      updateReliquaryAnim(group, 1.0, prox);
      assert.ok(
        colorSum(rig.plinthGlowMat.color) < colorSum(rig.primaryMat.color),
        `${key}@prox=${prox}: plinth glow must stay calmer than floating emblem primary HDR`,
      );
      assert.ok(
        rig.plinthGlowMat.opacity < rig.primaryMat.opacity,
        `${key}@prox=${prox}: plinth glow opacity must stay calmer than floating emblem`,
      );
    }
    disposeReliquaryDisplay(group);
  }
});
