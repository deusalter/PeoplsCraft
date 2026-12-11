// Unit tests for Ambient World Ecology & Hearth VFX (`AmbientWorldView`) — Milestone A13:
// verifies strict zero-BoxGeometry, zero-AdditiveBlending (NormalBlending only), sRGB-to-linear
// decoding (Math.pow(..., 2.2)), clamped HDR (AMBIENT_WORLD_MAX_HDR <= 1.8, effective
// vertexColor*materialColor <= 1.85, emissive & shader Color uniforms <= 1.805, fragment shader
// vec3(1.8) clamping), matching finite vertexColors/normals/positions (>= 12 verts),
// all 4 ecology family activations by dim/elevation/time-of-day/hearth proximity
// (twilight fireflies + wing flutter & meadow pollen, underground cavern spore bells & crystal
// prism motes, Dim 1 Hollow rising magma cinders & ash flakes, Dim 2 Rift splinters & sky aurora
// ribbons, Overworld Sky-Citadel aurora ribbons with advancing uTime, exposed hearth detection &
// wind-reactive curling smoke plumes + ember sparks), throttled hearth scanning, immediate
// dimension-switch clearing, 120-frame zero-hitch budget, NaN/negative/huge dt resilience, and
// idempotent disposal.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import { B } from '../../src/data/blocks';
import {
  AMBIENT_ECOLOGY_FAMILIES,
  AMBIENT_WORLD_MAX_HDR,
  HEARTH_BLOCK_IDS,
  AmbientWorldView,
  computeEcologyWeights,
  hearthKindFromBlockId,
  isHearthBlock,
  scanNearbyHearths,
  type AmbientEcologyFamily,
  type AmbientEcologyWeights,
  type AmbientWindState,
  type AmbientWorldReader,
  type DetectedHearth,
  type HearthBlockKind,
} from '../../src/render/ambientWorldView';

const AMBIENT_WORLD_SRC = path.resolve(process.cwd(), 'src/render/ambientWorldView.ts');
const MAX_EFFECTIVE_HDR = 1.85;
const MAX_HDR_UNIFORM = 1.805;
const MAX_PALETTE_HDR = 1.8;
const HDR_EPS = 1e-4;

const EXPECTED_FAMILIES: readonly AmbientEcologyFamily[] = [
  'twilight_meadow',
  'cavern_spores',
  'realm_embers',
  'sky_hearth',
];

const ALL_HEARTH_KINDS: readonly HearthBlockKind[] = [
  'great_fire',
  'hearth_brazier',
  'furnace_lit',
  'emberforge',
];

class MockAmbientWorld implements AmbientWorldReader {
  private readonly blocks = new Map<string, number>();
  public readCount = 0;

  private key(x: number, y: number, z: number): string {
    return `${x},${y},${z}`;
  }

  setBlock(x: number, y: number, z: number, id: number): void {
    const k = this.key(x, y, z);
    if (id === 0) this.blocks.delete(k);
    else this.blocks.set(k, id);
  }

  getBlock(x: number, y: number, z: number): number {
    this.readCount++;
    return this.blocks.get(this.key(x, y, z)) ?? 0;
  }

  clear(): void {
    this.blocks.clear();
  }
}

function makeHearth(
  kind: HearthBlockKind,
  x: number,
  y: number,
  z: number,
): DetectedHearth {
  return {
    key: `${kind}:${x},${y},${z}`,
    kind,
    x,
    y,
    z,
    cx: x + 0.5,
    cy: y + 0.9,
    cz: z + 0.5,
  };
}

function zeroWeights(): AmbientEcologyWeights {
  return {
    twilightFireflies: 0,
    meadowPollen: 0,
    cavernSpores: 0,
    hollowCinders: 0,
    riftSplinters: 0,
    skyAurora: 0,
  };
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

interface CraftAuditStats {
  totalMeshes: number;
  visibleMeshes: number;
  totalVertices: number;
  visibleVertices: number;
  shaderMaterials: number;
  hdrMeshes: number;
}

function assertCraftStandards(root: THREE.Object3D, label: string): CraftAuditStats {
  let totalMeshes = 0;
  let visibleMeshes = 0;
  let totalVertices = 0;
  let visibleVertices = 0;
  let shaderMaterials = 0;
  let hdrMeshes = 0;

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    totalMeshes++;
    const vis = isEffectivelyVisible(obj, root);
    if (vis) visibleMeshes++;

    assert.equal(
      obj.geometry instanceof THREE.BoxGeometry || obj.geometry.type === 'BoxGeometry',
      false,
      `${label}: BoxGeometry is strictly forbidden`,
    );

    const pos = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
    const nrm = obj.geometry.attributes.normal as THREE.BufferAttribute | undefined;
    assert.ok(
      pos && pos.count >= 12,
      `${label}: sculpted mesh must have >= 12 vertices (got ${pos?.count ?? 0})`,
    );
    assert.ok(
      nrm && nrm.count === pos.count,
      `${label}: sculpted mesh must have matching normal attribute`,
    );
    totalVertices += pos.count;
    if (vis) visibleVertices += pos.count;

    for (let i = 0; i < pos.count; i++) {
      assert.ok(
        Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)),
        `${label}: vertex positions must be finite`,
      );
      assert.ok(
        Number.isFinite(nrm.getX(i)) && Number.isFinite(nrm.getY(i)) && Number.isFinite(nrm.getZ(i)),
        `${label}: vertex normals must be finite`,
      );
    }

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      assert.equal(
        mat.blending,
        THREE.NormalBlending,
        `${label}: every material must use THREE.NormalBlending`,
      );
      assert.notEqual(
        mat.blending,
        THREE.AdditiveBlending,
        `${label}: AdditiveBlending is strictly forbidden`,
      );

      let maxVertR = 1;
      let maxVertG = 1;
      let maxVertB = 1;
      if ('vertexColors' in mat && (mat as { vertexColors?: boolean }).vertexColors === true) {
        const colAttr = obj.geometry.attributes.color as THREE.BufferAttribute | undefined;
        assert.ok(
          colAttr && colAttr.count === pos.count,
          `${label}: vertexColors material must pair with matching geometry color attribute`,
        );
        maxVertR = 0;
        maxVertG = 0;
        maxVertB = 0;
        for (let i = 0; i < colAttr.count; i++) {
          const vr = colAttr.getX(i);
          const vg = colAttr.getY(i);
          const vb = colAttr.getZ(i);
          assert.ok(
            Number.isFinite(vr) && Number.isFinite(vg) && Number.isFinite(vb) &&
            vr >= -HDR_EPS && vg >= -HDR_EPS && vb >= -HDR_EPS,
            `${label}: vertex colors must be finite and non-negative`,
          );
          if (vr > maxVertR) maxVertR = vr;
          if (vg > maxVertG) maxVertG = vg;
          if (vb > maxVertB) maxVertB = vb;
        }
      }

      if ('color' in mat && (mat as { color?: unknown }).color instanceof THREE.Color) {
        const c = (mat as { color: THREE.Color }).color;
        assert.ok(
          Number.isFinite(c.r) && Number.isFinite(c.g) && Number.isFinite(c.b),
          `${label}: material color must be finite`,
        );
        assert.ok(
          c.r >= -HDR_EPS && c.g >= -HDR_EPS && c.b >= -HDR_EPS &&
          c.r <= MAX_HDR_UNIFORM &&
          c.g <= MAX_HDR_UNIFORM &&
          c.b <= MAX_HDR_UNIFORM,
          `${label}: material color (${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)}) must stay in [0, ${MAX_HDR_UNIFORM}]`,
        );

        const effR = c.r * maxVertR;
        const effG = c.g * maxVertG;
        const effB = c.b * maxVertB;
        assert.ok(
          effR <= MAX_EFFECTIVE_HDR + HDR_EPS &&
          effG <= MAX_EFFECTIVE_HDR + HDR_EPS &&
          effB <= MAX_EFFECTIVE_HDR + HDR_EPS,
          `${label}: effective vertexColor*materialColor HDR (${effR.toFixed(3)}, ${effG.toFixed(3)}, ${effB.toFixed(3)}) must stay <= ${MAX_EFFECTIVE_HDR}`,
        );
        if (mat.toneMapped === false || effR > 1.02 || effG > 1.02 || effB > 1.02) {
          hdrMeshes++;
        }
      }

      if ('emissive' in mat && (mat as { emissive?: unknown }).emissive instanceof THREE.Color) {
        const e = (mat as { emissive: THREE.Color }).emissive;
        const intensity =
          'emissiveIntensity' in mat && typeof (mat as { emissiveIntensity?: unknown }).emissiveIntensity === 'number'
            ? (mat as { emissiveIntensity: number }).emissiveIntensity
            : 1;
        assert.ok(Number.isFinite(intensity), `${label}: emissiveIntensity must be finite`);
        const er = e.r * intensity;
        const eg = e.g * intensity;
        const eb = e.b * intensity;
        assert.ok(
          Number.isFinite(er) && Number.isFinite(eg) && Number.isFinite(eb) &&
          er >= -HDR_EPS && eg >= -HDR_EPS && eb >= -HDR_EPS &&
          er <= MAX_HDR_UNIFORM &&
          eg <= MAX_HDR_UNIFORM &&
          eb <= MAX_HDR_UNIFORM,
          `${label}: emissive HDR (${er.toFixed(3)}, ${eg.toFixed(3)}, ${eb.toFixed(3)}) must stay <= ${MAX_HDR_UNIFORM}`,
        );
      }

      if (mat instanceof THREE.ShaderMaterial) {
        shaderMaterials++;
        const fsSrc = mat.fragmentShader;
        assert.ok(
          /vec3\s*\(\s*1\.80*(?:\s*,\s*1\.80*\s*,\s*1\.80*)?\s*\)/.test(fsSrc),
          `${label}: ShaderMaterial fragmentShader must include vec3(1.8) HDR clamp`,
        );
        assert.ok(
          /\b(?:min|clamp)\s*\(/.test(fsSrc),
          `${label}: ShaderMaterial fragmentShader must clamp/min output color`,
        );

        for (const [uName, uniform] of Object.entries(mat.uniforms)) {
          const val = uniform?.value;
          if (typeof val === 'number') {
            assert.ok(Number.isFinite(val), `${label}: shader uniform ${uName} must be finite`);
          } else if (val instanceof THREE.Color) {
            assert.ok(
              Number.isFinite(val.r) && Number.isFinite(val.g) && Number.isFinite(val.b) &&
              val.r >= -HDR_EPS && val.g >= -HDR_EPS && val.b >= -HDR_EPS &&
              val.r <= MAX_HDR_UNIFORM &&
              val.g <= MAX_HDR_UNIFORM &&
              val.b <= MAX_HDR_UNIFORM,
              `${label}: shader Color uniform ${uName} (${val.r.toFixed(3)}, ${val.g.toFixed(3)}, ${val.b.toFixed(3)}) must stay in [0, ${MAX_HDR_UNIFORM}]`,
            );
            if (val.r > 1.02 || val.g > 1.02 || val.b > 1.02) hdrMeshes++;
          } else if (val instanceof THREE.Vector2) {
            assert.ok(Number.isFinite(val.x) && Number.isFinite(val.y), `${label}: shader vec2 ${uName} must be finite`);
          } else if (val instanceof THREE.Vector3) {
            assert.ok(
              Number.isFinite(val.x) && Number.isFinite(val.y) && Number.isFinite(val.z),
              `${label}: shader vec3 ${uName} must be finite`,
            );
          } else if (val instanceof THREE.Vector4) {
            assert.ok(
              Number.isFinite(val.x) && Number.isFinite(val.y) && Number.isFinite(val.z) && Number.isFinite(val.w),
              `${label}: shader vec4 ${uName} must be finite`,
            );
          }
        }
      }
    }
  });

  return { totalMeshes, visibleMeshes, totalVertices, visibleVertices, shaderMaterials, hdrMeshes };
}

function assertAllTransformsFinite(root: THREE.Object3D, label: string): void {
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    assert.ok(
      Number.isFinite(obj.position.x) && Number.isFinite(obj.position.y) && Number.isFinite(obj.position.z),
      `${label}: position must be finite`,
    );
    assert.ok(
      Number.isFinite(obj.rotation.x) && Number.isFinite(obj.rotation.y) && Number.isFinite(obj.rotation.z),
      `${label}: rotation must be finite`,
    );
    assert.ok(
      Number.isFinite(obj.scale.x) && Number.isFinite(obj.scale.y) && Number.isFinite(obj.scale.z),
      `${label}: scale must be finite`,
    );
    for (const el of obj.matrixWorld.elements) {
      assert.ok(Number.isFinite(el), `${label}: matrixWorld elements must be finite`);
    }
  });
}

function assertWeightsFiniteInUnitRange(w: Readonly<AmbientEcologyWeights>, label: string): void {
  for (const [key, val] of Object.entries(w)) {
    assert.ok(
      Number.isFinite(val) && val >= -HDR_EPS && val <= 1 + HDR_EPS,
      `${label}: weight ${key} must be finite in [0, 1] (got ${val})`,
    );
  }
}

interface VisibleSnapshot {
  visibleMeshCount: number;
  positions: number[];
  rotations: number[];
  scales: number[];
  worldPositions: number[];
  shaderTimes: number[];
  colors: number[];
}

function captureVisibleSnapshot(root: THREE.Object3D): VisibleSnapshot {
  root.updateMatrixWorld(true);
  let visibleMeshCount = 0;
  const positions: number[] = [];
  const rotations: number[] = [];
  const scales: number[] = [];
  const worldPositions: number[] = [];
  const shaderTimes: number[] = [];
  const colors: number[] = [];
  const tmpPos = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpScale = new THREE.Vector3();

  root.traverse((obj) => {
    if (obj === root || !isEffectivelyVisible(obj, root)) return;
    positions.push(obj.position.x, obj.position.y, obj.position.z);
    rotations.push(obj.rotation.x, obj.rotation.y, obj.rotation.z);
    scales.push(obj.scale.x, obj.scale.y, obj.scale.z);
    if (!(obj instanceof THREE.Mesh)) return;
    visibleMeshCount++;
    obj.matrixWorld.decompose(tmpPos, tmpQuat, tmpScale);
    worldPositions.push(tmpPos.x, tmpPos.y, tmpPos.z);

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if ('color' in mat && (mat as { color?: unknown }).color instanceof THREE.Color) {
        const c = (mat as { color: THREE.Color }).color;
        colors.push(c.r, c.g, c.b);
      }
      if (mat instanceof THREE.ShaderMaterial) {
        const uTime = mat.uniforms.uTime?.value;
        if (typeof uTime === 'number') shaderTimes.push(uTime);
      }
    }
  });

  return { visibleMeshCount, positions, rotations, scales, worldPositions, shaderTimes, colors };
}

function l1Diff(a: readonly number[], b: readonly number[]): number {
  const n = Math.min(a.length, b.length);
  let sum = Math.abs(a.length - b.length);
  for (let i = 0; i < n; i++) sum += Math.abs(a[i] - b[i]);
  return sum;
}

function meanVisibleWorldX(root: THREE.Object3D): number {
  root.updateMatrixWorld(true);
  let sumX = 0;
  let count = 0;
  const tmp = new THREE.Vector3();
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, root)) return;
    obj.getWorldPosition(tmp);
    sumX += tmp.x;
    count++;
  });
  return count > 0 ? sumX / count : 0;
}

// ----------------------------------------------------------------------------
// 1. Static Source & 3D Craft Audit (`src/render/ambientWorldView.ts`)
// ----------------------------------------------------------------------------

test('AmbientWorldView enforces zero BoxGeometry, zero AdditiveBlending, sRGB-to-linear decoding, clamped HDR <= 1.8 across all 4 ecology families & hearths, and vec3(1.8) fragment shader clamp', () => {
  const src = fs.readFileSync(AMBIENT_WORLD_SRC, 'utf8');
  assert.equal(/\bBoxGeometry\b/.test(src), false, 'src/render/ambientWorldView.ts must contain ZERO BoxGeometry');
  assert.equal(/\bBoxBufferGeometry\b/.test(src), false, 'src/render/ambientWorldView.ts must contain ZERO BoxBufferGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(src), false, 'src/render/ambientWorldView.ts must contain ZERO AdditiveBlending');
  assert.ok(
    /Math\.pow\s*\([^)]*,\s*2\.2\s*\)/.test(src),
    'src/render/ambientWorldView.ts must include sRGB-to-linear decoding via Math.pow(..., 2.2)',
  );

  assert.ok(
    Number.isFinite(AMBIENT_WORLD_MAX_HDR) && AMBIENT_WORLD_MAX_HDR > 0 && AMBIENT_WORLD_MAX_HDR <= MAX_PALETTE_HDR,
    `AMBIENT_WORLD_MAX_HDR must be in (0, ${MAX_PALETTE_HDR}] (got ${AMBIENT_WORLD_MAX_HDR})`,
  );

  assert.deepEqual(
    [...AMBIENT_ECOLOGY_FAMILIES].sort(),
    [...EXPECTED_FAMILIES].sort(),
    'AMBIENT_ECOLOGY_FAMILIES must contain the 4 ambient ecology families',
  );

  assert.equal(HEARTH_BLOCK_IDS.great_fire, B.great_fire, 'HEARTH_BLOCK_IDS.great_fire must match B.great_fire');
  assert.equal(HEARTH_BLOCK_IDS.hearth_brazier, B.hearth_brazier, 'HEARTH_BLOCK_IDS.hearth_brazier must match B.hearth_brazier');
  assert.equal(HEARTH_BLOCK_IDS.furnace_lit, B.furnace_lit, 'HEARTH_BLOCK_IDS.furnace_lit must match B.furnace_lit');
  assert.equal(HEARTH_BLOCK_IDS.emberforge, B.emberforge, 'HEARTH_BLOCK_IDS.emberforge must match B.emberforge');

  const scene = new THREE.Scene();
  const view = new AmbientWorldView(scene);
  assert.equal(view.root.parent, scene, 'AmbientWorldView must mount its root into the supplied scene');

  // Activate all 4 ecology families + 3 distinct hearth kinds simultaneously
  view.setHearths(
    [
      makeHearth('great_fire', 4, 64, 4),
      makeHearth('hearth_brazier', -5, 64, 3),
      makeHearth('furnace_lit', 2, 64, -6),
    ],
    0,
  );
  view.update({
    dt: 1 / 60,
    time: 1.25,
    px: 0,
    py: 64,
    pz: 0,
    dim: 0,
    clock: 0.85,
    isNight: true,
    biomeId: 0,
    wind: { wx: 0.8, wz: 0.6, windSpeed: 5, intensity: 0.6 },
    world: null,
    forceWeights: {
      twilightFireflies: 1,
      meadowPollen: 1,
      cavernSpores: 1,
      hollowCinders: 1,
      riftSplinters: 1,
      skyAurora: 1,
    },
  });

  assert.equal(view.activeHearthCount, 3, 'all 3 hearths should be active');
  assert.ok(view.visibleCount > 0, 'all-active ecology view must report visibleCount > 0');

  const stats = assertCraftStandards(view.root, 'AmbientWorldView(all-4-families+hearths)');
  assertAllTransformsFinite(view.root, 'AmbientWorldView(all-4-families+hearths)');
  assertWeightsFiniteInUnitRange(view.weights, 'AmbientWorldView(all-4-families+hearths)');

  assert.ok(stats.totalMeshes >= 10, `expected sculpted pool of >= 10 meshes (got ${stats.totalMeshes})`);
  assert.ok(stats.visibleMeshes >= 10, `expected >= 10 visible meshes with all families active (got ${stats.visibleMeshes})`);
  assert.ok(stats.visibleVertices >= 200, `expected rich sculpted vertex budget (got ${stats.visibleVertices})`);
  assert.ok(stats.shaderMaterials >= 1, `expected >= 1 ShaderMaterial for aurora/plume VFX (got ${stats.shaderMaterials})`);

  view.dispose();
  assert.equal(view.root.parent, null, 'dispose() must detach root from scene');
});

// ----------------------------------------------------------------------------
// 2. All 4 Ecology Family Activations by Dim / Elevation / Time-of-Day / Hearth
// ----------------------------------------------------------------------------

test('Overworld surface twilight/night activates twilight fireflies with articulated wing flutter between t=0.2 and t=0.32', () => {
  const w = computeEcologyWeights(0, 64, 0.85, true, zeroWeights());
  assertWeightsFiniteInUnitRange(w, 'overworld twilight/night');
  assert.ok(w.twilightFireflies > 0.7, `expected twilightFireflies > 0.7 (got ${w.twilightFireflies})`);
  assert.equal(w.cavernSpores, 0, 'cavernSpores must be 0 on surface');
  assert.equal(w.hollowCinders, 0, 'hollowCinders must be 0 in dim 0');
  assert.equal(w.riftSplinters, 0, 'riftSplinters must be 0 in dim 0');
  assert.equal(w.skyAurora, 0, 'skyAurora must be 0 at surface y=64');

  const view = new AmbientWorldView();
  view.update({
    dt: 1 / 60,
    time: 0.2,
    px: 10,
    py: 64,
    pz: -10,
    dim: 0,
    clock: 0.85,
    isNight: true,
    biomeId: 0,
    world: null,
  });

  assert.ok(view.weights.twilightFireflies > 0.7, `view.weights.twilightFireflies should be > 0.7 (got ${view.weights.twilightFireflies})`);
  assert.ok(view.visibleCount > 0, 'twilight fireflies must be visible at night');
  const snapA = captureVisibleSnapshot(view.root);
  assert.ok(snapA.visibleMeshCount > 0, 'expected visible sculpted firefly meshes');
  assertCraftStandards(view.root, 'twilight-fireflies@0.2');

  view.update({
    dt: 0.12,
    time: 0.32,
    px: 10,
    py: 64,
    pz: -10,
    dim: 0,
    clock: 0.85,
    isNight: true,
    biomeId: 0,
    world: null,
  });

  const snapB = captureVisibleSnapshot(view.root);
  assert.ok(snapB.visibleMeshCount > 0, 'fireflies should remain visible at t=0.32');
  const rotDelta = l1Diff(snapA.rotations, snapB.rotations);
  const posDelta = l1Diff(snapA.worldPositions, snapB.worldPositions);
  assert.ok(
    rotDelta > 0.05,
    `articulated firefly wings must visibly flutter between t=0.2 and t=0.32 (rotDelta=${rotDelta.toFixed(4)})`,
  );
  assert.ok(
    posDelta > 0.01,
    `fireflies must drift smoothly between t=0.2 and t=0.32 (posDelta=${posDelta.toFixed(4)})`,
  );
  assertAllTransformsFinite(view.root, 'twilight-fireflies@0.32');

  view.dispose();
});

test('Overworld underground cavern (dim=0, py=24) activates spore bells & crystal prism motes and animates them', () => {
  const w = computeEcologyWeights(0, 24, 0.35, false, zeroWeights());
  assertWeightsFiniteInUnitRange(w, 'overworld underground cavern');
  assert.ok(w.cavernSpores > 0.8, `expected cavernSpores > 0.8 at py=24 (got ${w.cavernSpores})`);
  assert.equal(w.twilightFireflies, 0, 'twilightFireflies must be 0 underground');
  assert.equal(w.hollowCinders, 0, 'hollowCinders must be 0 in overworld cavern');
  assert.equal(w.riftSplinters, 0, 'riftSplinters must be 0 in overworld cavern');

  const view = new AmbientWorldView();
  view.update({
    dt: 1 / 60,
    time: 0.4,
    px: 0,
    py: 24,
    pz: 0,
    dim: 0,
    clock: 0.35,
    isNight: false,
    biomeId: 0,
    world: null,
  });

  assert.ok(view.weights.cavernSpores > 0.8, `view.weights.cavernSpores should be > 0.8 (got ${view.weights.cavernSpores})`);
  assert.ok(view.visibleCount > 0, 'cavern spore bells & crystal prism motes must be visible');
  const snapA = captureVisibleSnapshot(view.root);
  assert.ok(snapA.visibleMeshCount > 0, 'expected visible cavern spore/crystal meshes');
  assertCraftStandards(view.root, 'cavern-spores@0.4');

  view.update({
    dt: 0.5,
    time: 0.9,
    px: 0,
    py: 24,
    pz: 0,
    dim: 0,
    clock: 0.35,
    isNight: false,
    biomeId: 0,
    world: null,
  });

  const snapB = captureVisibleSnapshot(view.root);
  const motion = l1Diff(snapA.worldPositions, snapB.worldPositions) + l1Diff(snapA.rotations, snapB.rotations);
  assert.ok(
    motion > 0.05,
    `cavern spore bells and crystal prism motes must animate between t=0.4 and t=0.9 (motion=${motion.toFixed(4)})`,
  );
  assertAllTransformsFinite(view.root, 'cavern-spores@0.9');

  view.dispose();
});

test('Dim 1 Hollow (dim=1, py=40) activates rising magma cinders & ash flakes while silencing rift splinters', () => {
  const w = computeEcologyWeights(1, 40, 0.5, false, zeroWeights());
  assertWeightsFiniteInUnitRange(w, 'dim 1 hollow');
  assert.ok(w.hollowCinders > 0.8, `expected hollowCinders > 0.8 in dim 1 (got ${w.hollowCinders})`);
  assert.equal(w.riftSplinters, 0, 'riftSplinters must be 0 in dim 1');
  assert.equal(w.twilightFireflies, 0, 'twilightFireflies must be 0 in dim 1');

  const view = new AmbientWorldView();
  view.update({
    dt: 1 / 60,
    time: 1.0,
    px: 0,
    py: 40,
    pz: 0,
    dim: 1,
    clock: 0.5,
    isNight: false,
    biomeId: 0,
    world: null,
  });

  assert.ok(view.weights.hollowCinders > 0.8, 'hollowCinders weight must remain > 0.8');
  assert.equal(view.weights.riftSplinters, 0, 'riftSplinters weight must remain 0');
  assert.ok(view.visibleCount > 0, 'Hollow cinders & ash flakes must be visible');
  const snapA = captureVisibleSnapshot(view.root);
  assert.ok(snapA.visibleMeshCount > 0, 'expected visible Hollow cinder/ash meshes');
  assertCraftStandards(view.root, 'hollow-cinders@1.0');

  view.update({
    dt: 0.25,
    time: 1.25,
    px: 0,
    py: 40,
    pz: 0,
    dim: 1,
    clock: 0.5,
    isNight: false,
    biomeId: 0,
    world: null,
  });

  const snapB = captureVisibleSnapshot(view.root);
  const motion = l1Diff(snapA.worldPositions, snapB.worldPositions) + l1Diff(snapA.rotations, snapB.rotations);
  assert.ok(motion > 0.05, `Hollow cinders & ash flakes must animate (motion=${motion.toFixed(4)})`);
  assertAllTransformsFinite(view.root, 'hollow-cinders@1.25');

  view.dispose();
});

test('Dim 2 Rift (dim=2, py=96) activates void-rift splinters & sky aurora ribbons while silencing hollow cinders', () => {
  const w = computeEcologyWeights(2, 96, 0.5, false, zeroWeights());
  assertWeightsFiniteInUnitRange(w, 'dim 2 rift');
  assert.ok(w.riftSplinters > 0.8, `expected riftSplinters > 0.8 in dim 2 (got ${w.riftSplinters})`);
  assert.ok(w.skyAurora > 0.7, `expected skyAurora > 0.7 in dim 2 (got ${w.skyAurora})`);
  assert.equal(w.hollowCinders, 0, 'hollowCinders must be 0 in dim 2');
  assert.equal(w.twilightFireflies, 0, 'twilightFireflies must be 0 in dim 2');

  const view = new AmbientWorldView();
  view.update({
    dt: 1 / 60,
    time: 0.6,
    px: 0,
    py: 96,
    pz: 0,
    dim: 2,
    clock: 0.5,
    isNight: false,
    biomeId: 0,
    world: null,
  });

  assert.ok(view.weights.riftSplinters > 0.8, 'riftSplinters weight must remain > 0.8');
  assert.ok(view.weights.skyAurora > 0.7, 'skyAurora weight must remain > 0.7');
  assert.equal(view.weights.hollowCinders, 0, 'hollowCinders weight must remain 0');
  assert.ok(view.visibleCount > 0, 'Rift splinters & sky aurora ribbons must be visible');
  const snapA = captureVisibleSnapshot(view.root);
  assert.ok(snapA.visibleMeshCount > 0, 'expected visible Rift splinter/aurora meshes');
  assert.ok(snapA.shaderTimes.length > 0, 'expected active aurora ShaderMaterial with uTime uniform');
  assertCraftStandards(view.root, 'rift-splinters+aurora@0.6');

  view.update({
    dt: 0.4,
    time: 1.0,
    px: 0,
    py: 96,
    pz: 0,
    dim: 2,
    clock: 0.5,
    isNight: false,
    biomeId: 0,
    world: null,
  });

  const snapB = captureVisibleSnapshot(view.root);
  const motion = l1Diff(snapA.worldPositions, snapB.worldPositions) + l1Diff(snapA.rotations, snapB.rotations);
  const timeDelta = l1Diff(snapA.shaderTimes, snapB.shaderTimes);
  assert.ok(motion > 0.05, `Rift splinters must animate (motion=${motion.toFixed(4)})`);
  assert.ok(timeDelta > 0.1, `aurora shader uTime must advance (timeDelta=${timeDelta.toFixed(4)})`);
  assertAllTransformsFinite(view.root, 'rift-splinters+aurora@1.0');

  view.dispose();
});

test('Overworld Sky-Citadel elevation (dim=0, py=120) activates sky aurora ribbons and advances shader uTime', () => {
  const w = computeEcologyWeights(0, 120, 0.25, false, zeroWeights());
  assertWeightsFiniteInUnitRange(w, 'overworld sky-citadel');
  assert.ok(w.skyAurora > 0.8, `expected skyAurora > 0.8 at py=120 (got ${w.skyAurora})`);
  assert.equal(w.cavernSpores, 0, 'cavernSpores must be 0 at sky elevation');
  assert.equal(w.hollowCinders, 0, 'hollowCinders must be 0 in dim 0');
  assert.equal(w.riftSplinters, 0, 'riftSplinters must be 0 in dim 0');

  const view = new AmbientWorldView();
  view.update({
    dt: 1 / 60,
    time: 0.5,
    px: 0,
    py: 120,
    pz: 0,
    dim: 0,
    clock: 0.25,
    isNight: false,
    biomeId: 0,
    world: null,
  });

  assert.ok(view.weights.skyAurora > 0.8, 'skyAurora weight must remain > 0.8');
  assert.ok(view.visibleCount > 0, 'Sky-Citadel aurora ribbons must be visible');
  const snapA = captureVisibleSnapshot(view.root);
  assert.ok(snapA.visibleMeshCount > 0, 'expected visible sky aurora ribbon meshes');
  assert.ok(snapA.shaderTimes.length > 0, 'aurora ribbons must drive a ShaderMaterial uTime uniform');
  assertCraftStandards(view.root, 'sky-aurora@0.5');

  view.update({
    dt: 1.0,
    time: 1.5,
    px: 0,
    py: 120,
    pz: 0,
    dim: 0,
    clock: 0.25,
    isNight: false,
    biomeId: 0,
    world: null,
  });

  const snapB = captureVisibleSnapshot(view.root);
  assert.equal(snapB.shaderTimes.length, snapA.shaderTimes.length, 'aurora ribbon shader count must remain consistent');
  for (let i = 0; i < snapA.shaderTimes.length; i++) {
    assert.ok(
      snapB.shaderTimes[i] > snapA.shaderTimes[i],
      `aurora shader uTime[${i}] must advance (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
    );
  }
  assertAllTransformsFinite(view.root, 'sky-aurora@1.5');

  view.dispose();
});

test('Hearth proximity scanner detects exposed hearths, skips buried & non-hearth blocks, and mounts wind-reactive smoke plumes & ember sparks', () => {
  // Block ID helpers
  for (const kind of ALL_HEARTH_KINDS) {
    const id = HEARTH_BLOCK_IDS[kind];
    assert.equal(isHearthBlock(id), true, `isHearthBlock(${kind}=${id}) must be true`);
    assert.equal(hearthKindFromBlockId(id), kind, `hearthKindFromBlockId(${id}) must return '${kind}'`);
  }
  for (const nonHearth of [0, B.stone, B.chest, B.furnace, B.torch, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(isHearthBlock(nonHearth), false, `isHearthBlock(${nonHearth}) must be false`);
    assert.equal(hearthKindFromBlockId(nonHearth), null, `hearthKindFromBlockId(${nonHearth}) must be null`);
  }

  const world = new MockAmbientWorld();
  // 4 exposed hearths (air at y+1)
  world.setBlock(2, 64, 0, B.great_fire);
  world.setBlock(-3, 64, 1, B.hearth_brazier);
  world.setBlock(0, 64, 4, B.furnace_lit);
  world.setBlock(1, 64, -5, B.emberforge);

  // 2 buried hearths (solid B.stone directly above at y+1) — must be skipped
  world.setBlock(3, 64, 3, B.great_fire);
  world.setBlock(3, 65, 3, B.stone);
  world.setBlock(-2, 64, -2, B.hearth_brazier);
  world.setBlock(-2, 65, -2, B.stone);

  // Non-hearth blocks — must be skipped
  world.setBlock(0, 64, 0, B.stone);
  world.setBlock(1, 64, 1, B.chest);
  world.setBlock(-1, 64, 0, B.furnace);

  const detected = scanNearbyHearths(world, 0, 64, 0, 12, 10, 4);
  assert.equal(detected.length, 4, `expected exactly 4 exposed hearths (got ${detected.length})`);
  assert.deepEqual(
    detected.map((h) => h.kind).sort(),
    [...ALL_HEARTH_KINDS].sort(),
    'scanner must detect all 4 hearth kinds and skip buried/non-hearth blocks',
  );
  for (const h of detected) {
    assert.ok(
      Number.isFinite(h.cx) && Number.isFinite(h.cy) && Number.isFinite(h.cz),
      `hearth ${h.key} center must be finite`,
    );
    assert.ok(Math.abs(h.cx - (h.x + 0.5)) <= 0.5, `hearth ${h.key} cx must be anchored to block`);
    assert.ok(Math.abs(h.cz - (h.z + 0.5)) <= 0.5, `hearth ${h.key} cz must be anchored to block`);
  }

  // Respect maxHearths cap
  const capped = scanNearbyHearths(world, 0, 64, 0, 2, 10, 4);
  assert.equal(capped.length, 2, 'scanNearbyHearths must enforce maxHearths cap');

  // Mount hearths in AmbientWorldView with zero ambient weights so ONLY hearth plumes & embers are visible
  const view = new AmbientWorldView(undefined, { maxHearths: 6, scanRadius: 10, scanYRadius: 4 });
  const eastWind: AmbientWindState = { wx: 1, wz: 0, windSpeed: 12, intensity: 1 };
  const westWind: AmbientWindState = { wx: -1, wz: 0, windSpeed: 12, intensity: 1 };

  view.setHearths([makeHearth('great_fire', 0, 64, 0)], 0);
  view.update({
    dt: 1 / 60,
    time: 1.0,
    px: 0,
    py: 64,
    pz: 0,
    dim: 0,
    clock: 0.25,
    isNight: false,
    wind: eastWind,
    world: null,
    forceWeights: zeroWeights(),
  });

  assert.equal(view.activeHearthCount, 1, 'hearth must be mounted');
  assert.ok(view.visibleCount > 0, 'hearth smoke plumes & ember sparks must be visible');
  const eastSnap = captureVisibleSnapshot(view.root);
  assert.ok(eastSnap.visibleMeshCount > 0, 'expected visible smoke plume & ember spark meshes');
  const eastMeanX = meanVisibleWorldX(view.root);
  assertCraftStandards(view.root, 'hearth-plumes-east-wind');

  // Advance time slightly with same wind: plumes & sparks must animate
  view.update({
    dt: 0.25,
    time: 1.25,
    px: 0,
    py: 64,
    pz: 0,
    dim: 0,
    clock: 0.25,
    isNight: false,
    wind: eastWind,
    world: null,
    forceWeights: zeroWeights(),
  });
  const eastSnapLater = captureVisibleSnapshot(view.root);
  assert.ok(
    l1Diff(eastSnap.worldPositions, eastSnapLater.worldPositions) > 0.05,
    'hearth smoke plumes & ember sparks must rise and curl over time',
  );

  // Flip wind from +X to -X at the same timestamp and verify plume/spark drift flips direction
  view.update({
    dt: 1 / 60,
    time: 1.0,
    px: 0,
    py: 64,
    pz: 0,
    dim: 0,
    clock: 0.25,
    isNight: false,
    wind: westWind,
    world: null,
    forceWeights: zeroWeights(),
  });
  const westMeanX = meanVisibleWorldX(view.root);
  assert.ok(
    eastMeanX > westMeanX + 0.02,
    `hearth smoke plumes & sparks must drift with wind (+X mean=${eastMeanX.toFixed(4)} vs -X mean=${westMeanX.toFixed(4)})`,
  );

  view.dispose();
});

// ----------------------------------------------------------------------------
// 3. Throttled Hearth Scan, Dim Switch Clear, Zero-Hitch Budget, NaN & Dispose
// ----------------------------------------------------------------------------

test('AmbientWorldView throttles stationary hearth scans, rescans past scanInterval, and immediately clears/rescans on dim switch', () => {
  const world = new MockAmbientWorld();
  world.setBlock(2, 64, 2, B.great_fire);

  const view = new AmbientWorldView(undefined, {
    maxHearths: 6,
    scanRadius: 6,
    scanYRadius: 3,
    scanInterval: 0.5,
  });

  // Initial scan at t=1.0
  view.updateFrame(1 / 60, 1.0, world, 0, 64, 0, 0, 0.25, false, 0, null);
  const readsAfterInitial = world.readCount;
  assert.ok(readsAfterInitial > 0, 'initial updateFrame must scan nearby hearths');
  assert.equal(view.activeHearthCount, 1, 'initial scan must detect the great_fire hearth');

  // Stationary frames within scanInterval (0.5s) must NOT rescan
  view.updateFrame(1 / 60, 1.1, world, 0, 64, 0, 0, 0.25, false, 0, null);
  view.updateFrame(1 / 60, 1.25, world, 0, 64, 0, 0, 0.25, false, 0, null);
  view.updateFrame(1 / 60, 1.4, world, 0, 64, 0, 0, 0.25, false, 0, null);
  assert.equal(
    world.readCount,
    readsAfterInitial,
    `stationary frames within scanInterval must not rescan (reads ${readsAfterInitial} -> ${world.readCount})`,
  );

  // Advancing past scanInterval (t=1.65 >= 1.0 + 0.5) must trigger a rescan
  world.setBlock(-2, 64, -1, B.hearth_brazier);
  view.updateFrame(1 / 60, 1.65, world, 0, 64, 0, 0, 0.25, false, 0, null);
  const readsAfterRescan = world.readCount;
  assert.ok(
    readsAfterRescan > readsAfterInitial,
    'updateFrame past scanInterval must rescan the world',
  );
  assert.equal(view.activeHearthCount, 2, 'rescan past scanInterval must pick up newly placed hearth');

  // Switching dimension with a world immediately clears old hearths & rescans immediately (even within scanInterval)
  world.clear();
  world.setBlock(1, 40, 1, B.emberforge);
  view.updateFrame(1 / 60, 1.7, world, 0, 40, 0, 1, 0.25, false, 0, null);
  assert.ok(
    world.readCount > readsAfterRescan,
    'dimension switch must immediately trigger a fresh hearth scan',
  );
  assert.equal(view.activeHearthCount, 1, 'dim switch must replace stale dim 0 hearths with dim 1 hearths');
  assert.equal(view.getActiveHearths()[0]?.kind, 'emberforge', 'dim 1 scan must detect dim 1 emberforge');

  // Switching dimension with world = null immediately clears active hearths
  view.updateFrame(1 / 60, 1.72, null, 0, 96, 0, 2, 0.25, false, 0, null);
  assert.equal(view.activeHearthCount, 0, 'dim switch with null world must immediately clear active hearths');
  assert.equal(view.getActiveHearths().length, 0, 'getActiveHearths() must be empty after null-world dim switch');

  // Explicit clear() clears mounted hearths and hides active ambient ecology meshes
  view.setHearths([makeHearth('furnace_lit', 2, 64, 2)], 0);
  view.updateFrame(1 / 60, 2.0, null, 0, 64, 0, 0, 0.85, true, 0, null);
  assert.equal(view.activeHearthCount, 1);
  assert.ok(view.visibleCount > 0);
  view.clear();
  assert.equal(view.activeHearthCount, 0, 'clear() must reset activeHearthCount to 0');
  assert.equal(view.getActiveHearths().length, 0, 'clear() must empty getActiveHearths()');
  assert.equal(view.visibleCount, 0, 'clear() must hide all ambient ecology meshes');

  view.dispose();
});

test('AmbientWorldView meets 120-frame zero-hitch budget across all 4 ecology families, resists NaN/negative/huge dt, and disposes idempotently', () => {
  const scene = new THREE.Scene();
  const view = new AmbientWorldView(scene);

  view.setHearths(
    [
      makeHearth('great_fire', 4, 64, 2),
      makeHearth('hearth_brazier', -4, 64, -3),
      makeHearth('furnace_lit', 2, 64, -5),
      makeHearth('emberforge', -3, 64, 5),
    ],
    0,
  );

  // Warm up 5 frames
  for (let i = 0; i < 5; i++) {
    view.update({
      dt: 1 / 60,
      time: i * (1 / 60),
      px: 0,
      py: 64,
      pz: 0,
      dim: 0,
      clock: 0.85,
      isNight: true,
      wind: { wx: 0.6, wz: 0.8, windSpeed: 4, intensity: 0.5 },
      world: null,
      forceWeights: {
        twilightFireflies: 1,
        meadowPollen: 1,
        cavernSpores: 1,
        hollowCinders: 1,
        riftSplinters: 1,
        skyAurora: 1,
      },
    });
  }

  // 120-frame benchmark across all 4 families + hearths active simultaneously
  const t0 = performance.now();
  for (let frame = 0; frame < 120; frame++) {
    const t = 1 + frame * (1 / 60);
    const dim = frame % 3;
    const py = dim === 0 ? (frame % 2 === 0 ? 64 : frame % 4 === 1 ? 24 : 120) : dim === 1 ? 40 : 96;
    view.update({
      dt: 1 / 60,
      time: t,
      px: Math.sin(t) * 6,
      py,
      pz: Math.cos(t) * 6,
      dim,
      clock: (frame % 60) / 60,
      isNight: frame % 2 === 0,
      biomeId: frame % 5,
      wind: { wx: Math.cos(t), wz: Math.sin(t), windSpeed: 6, intensity: 0.7 },
      world: null,
      forceWeights: {
        twilightFireflies: 1,
        meadowPollen: 1,
        cavernSpores: 1,
        hollowCinders: 1,
        riftSplinters: 1,
        skyAurora: 1,
      },
    });
  }
  const elapsedMs = performance.now() - t0;
  const avgMs = elapsedMs / 120;
  assert.ok(
    avgMs < 12,
    `120-frame AmbientWorldView budget exceeded: total=${elapsedMs.toFixed(2)}ms avg=${avgMs.toFixed(3)}ms/frame`,
  );

  // NaN / negative / huge dt & invalid input resilience
  const badInputs: Array<Parameters<AmbientWorldView['update']>[0]> = [
    { dt: Number.NaN, time: 5.0, px: 0, py: 64, pz: 0, dim: 0, clock: 0.85, isNight: true, world: null },
    { dt: -0.5, time: 5.1, px: 0, py: 64, pz: 0, dim: 0, clock: 0.85, isNight: true, world: null },
    { dt: Number.POSITIVE_INFINITY, time: 5.2, px: 0, py: 64, pz: 0, dim: 1, clock: 0.5, isNight: false, world: null },
    { dt: 9999, time: Number.NaN, px: Number.NaN, py: Number.NaN, pz: Number.NaN, dim: 2, clock: Number.NaN, isNight: false, wind: { wx: Number.NaN, wz: Number.NaN, windSpeed: Number.NaN, intensity: Number.NaN }, world: null },
  ];
  for (let i = 0; i < badInputs.length; i++) {
    assert.doesNotThrow(() => view.update(badInputs[i]), `bad input #${i} must not throw`);
    assertWeightsFiniteInUnitRange(view.weights, `bad input #${i}`);
    assertAllTransformsFinite(view.root, `bad input #${i}`);
  }

  // Clean recovery after bad inputs
  view.update({
    dt: 1 / 60,
    time: 6.0,
    px: 0,
    py: 64,
    pz: 0,
    dim: 0,
    clock: 0.85,
    isNight: true,
    world: null,
  });
  assertAllTransformsFinite(view.root, 'post-NaN recovery');
  assert.ok(view.visibleCount > 0, 'view must recover cleanly after NaN inputs');

  // Idempotent dispose() and post-dispose safety
  assert.equal(view.root.parent, scene, 'root should still be attached before dispose()');
  view.dispose();
  assert.equal(view.root.parent, null, 'dispose() must remove root from scene');
  assert.doesNotThrow(() => view.dispose(), 'second dispose() must be idempotent');
  assert.doesNotThrow(() => view.clear(), 'clear() after dispose() must be safe');
  assert.doesNotThrow(
    () => view.setHearths([makeHearth('great_fire', 0, 64, 0)], 0),
    'setHearths() after dispose() must be safe',
  );
  assert.doesNotThrow(
    () => view.update({ dt: 1 / 60, time: 7.0, px: 0, py: 64, pz: 0, dim: 0, clock: 0.85, isNight: true, world: null }),
    'update() after dispose() must be safe',
  );
  assert.doesNotThrow(
    () => view.updateFrame(1 / 60, 7.1, null, 0, 64, 0, 0, 0.85, true, 0, null),
    'updateFrame() after dispose() must be safe',
  );
  assert.equal(view.root.parent, null, 'post-dispose calls must not re-attach root to scene');
});
