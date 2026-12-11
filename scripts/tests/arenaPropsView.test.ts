// Unit tests for Sculpted 3D Arena & Dungeon Storytelling Props (`ArenaPropsView`) — Milestone A14:
// verifies strict zero-BoxGeometry, zero-AdditiveBlending (NormalBlending only), sRGB-to-linear
// decoding (Math.pow(..., 2.2)), clamped HDR (ARENA_PROP_MAX_HDR <= 1.8, effective
// vertexColor*materialColor <= 1.85, emissive & shader Color uniforms <= 1.805, fragment shader
// vec3(1.8) clamping), matching finite vertexColors/normals/positions (>= 12 verts),
// strict grounding across all 8 variants / 4 families (minY - cy in [-0.05, 0.15] & height >= 1.4),
// Family 1 Fallen Titan Weapon Monuments (`greatsword`, `halberd`) with wind-reactive tattered
// pennant shaders & cairn_base/ward_core/altar anchor scanning, Family 2 Runic Lore Steles &
// Wayfarer Stone Cairns (`lore_stele`, `wayfarer_cairn`) with 8-block proximity pulse reactivity,
// Family 3 Dungeon Entry Archway Braziers & Swaying Chain-Censers (`dungeon_brazier`, `trial_censer`)
// with flame flicker & pendulum sway, Family 4 Hollow & Rift Tethered Floating Obelisk Shards
// (`hollow_obelisk`, `rift_obelisk`) with orbiting micro-pylons, advancing tether shader uTime,
// and Dim 1 vs Dim 2 classification, plus throttled world scanning, immediate dim-switch clearing,
// 120-frame zero-hitch budget (< 350ms), NaN/Infinity/negative/huge dt & invalid block ID resilience,
// and idempotent disposal.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import { B } from '../../src/data/blocks';
import {
  ARENA_PROP_FAMILIES,
  ARENA_PROP_MAX_HDR,
  ARENA_PROP_PROXIMITY_RADIUS,
  ARENA_PROP_VARIANTS,
  ArenaPropsView,
  classifyArenaAnchor,
  scanNearbyArenaProps,
  type ArenaPropFamily,
  type ArenaPropVariant,
  type ArenaWindState,
  type ArenaWorldReader,
  type DetectedArenaProp,
} from '../../src/render/arenaPropsView';

const ARENA_PROPS_SRC = path.resolve(process.cwd(), 'src/render/arenaPropsView.ts');
const MAX_EFFECTIVE_HDR = 1.85;
const MAX_HDR_UNIFORM = 1.805;
const MAX_PALETTE_HDR = 1.8;
const HDR_EPS = 1e-4;

const EXPECTED_FAMILIES: readonly ArenaPropFamily[] = [
  'titan_weapon',
  'lore_stele',
  'gate_brazier',
  'tethered_obelisk',
];

const EXPECTED_VARIANTS: readonly ArenaPropVariant[] = [
  'greatsword',
  'halberd',
  'lore_stele',
  'wayfarer_cairn',
  'dungeon_brazier',
  'trial_censer',
  'hollow_obelisk',
  'rift_obelisk',
];

const VARIANT_TO_FAMILY: Readonly<Record<ArenaPropVariant, ArenaPropFamily>> = {
  greatsword: 'titan_weapon',
  halberd: 'titan_weapon',
  lore_stele: 'lore_stele',
  wayfarer_cairn: 'lore_stele',
  dungeon_brazier: 'gate_brazier',
  trial_censer: 'gate_brazier',
  hollow_obelisk: 'tethered_obelisk',
  rift_obelisk: 'tethered_obelisk',
};

const CALM_WIND: ArenaWindState = { wx: 0.3, wz: 0.1, windSpeed: 0.4, intensity: 0.05 };
const STORM_WIND: ArenaWindState = { wx: 8.5, wz: 3.5, windSpeed: 9.2, intensity: 1.0 };

class MockArenaWorld implements ArenaWorldReader {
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

function makeProp(
  variant: ArenaPropVariant,
  x: number,
  y: number,
  z: number,
  overrides: Partial<DetectedArenaProp> = {},
): DetectedArenaProp {
  const family = VARIANT_TO_FAMILY[variant];
  const defaultDim = variant === 'hollow_obelisk' ? 1 : variant === 'rift_obelisk' ? 2 : 0;
  return {
    key: `${family}:${variant}:${x},${y},${z}`,
    family,
    variant,
    x,
    y,
    z,
    cx: x + 0.5,
    cy: y + 1.0,
    cz: z + 0.5,
    yaw: 0,
    dim: defaultDim,
    seed: 0.37,
    ...overrides,
  };
}

function makeAllEightProps(baseY = 63): DetectedArenaProp[] {
  return EXPECTED_VARIANTS.map((variant, idx) =>
    makeProp(variant, (idx - 4) * 3, baseY, (idx % 2 === 0 ? 1 : -1) * 3),
  );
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

function computeVisibleWorldBounds(root: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const meshBox = new THREE.Box3();
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, root)) return;
    if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
    if (!obj.geometry.boundingBox) return;
    meshBox.copy(obj.geometry.boundingBox).applyMatrix4(obj.matrixWorld);
    box.union(meshBox);
  });
  return box;
}

interface VisibleSnapshot {
  visibleMeshCount: number;
  positions: number[];
  rotations: number[];
  scales: number[];
  worldPositions: number[];
  shaderTimes: number[];
  shaderNumbers: number[];
  colors: number[];
  glowEnergy: number;
  maxWorldY: number;
}

function captureVisibleSnapshot(root: THREE.Object3D): VisibleSnapshot {
  root.updateMatrixWorld(true);
  let visibleMeshCount = 0;
  const positions: number[] = [];
  const rotations: number[] = [];
  const scales: number[] = [];
  const worldPositions: number[] = [];
  const shaderTimes: number[] = [];
  const shaderNumbers: number[] = [];
  const colors: number[] = [];
  let glowEnergy = 0;
  let maxWorldY = -Infinity;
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
    if (tmpPos.y > maxWorldY) maxWorldY = tmpPos.y;

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if ('color' in mat && (mat as { color?: unknown }).color instanceof THREE.Color) {
        const c = (mat as { color: THREE.Color }).color;
        colors.push(c.r, c.g, c.b);
        if (mat.toneMapped === false || c.r > 0.9 || c.g > 0.9 || c.b > 0.9) {
          glowEnergy += c.r + c.g + c.b;
        }
      }
      if ('emissive' in mat && (mat as { emissive?: unknown }).emissive instanceof THREE.Color) {
        const e = (mat as { emissive: THREE.Color }).emissive;
        const intensity =
          'emissiveIntensity' in mat && typeof (mat as { emissiveIntensity?: unknown }).emissiveIntensity === 'number'
            ? (mat as { emissiveIntensity: number }).emissiveIntensity
            : 1;
        colors.push(e.r * intensity, e.g * intensity, e.b * intensity);
        glowEnergy += (e.r + e.g + e.b) * intensity;
      }
      if (mat instanceof THREE.ShaderMaterial) {
        for (const [uName, uniform] of Object.entries(mat.uniforms)) {
          const val = uniform?.value;
          if (typeof val === 'number') {
            if (uName === 'uTime') shaderTimes.push(val);
            shaderNumbers.push(val);
            if (/pulse|prox|glow|intensity/i.test(uName)) glowEnergy += val;
          } else if (val instanceof THREE.Color) {
            colors.push(val.r, val.g, val.b);
            glowEnergy += val.r + val.g + val.b;
          }
        }
      }
    }
  });

  return {
    visibleMeshCount,
    positions,
    rotations,
    scales,
    worldPositions,
    shaderTimes,
    shaderNumbers,
    colors,
    glowEnergy,
    maxWorldY,
  };
}

function l1Diff(a: readonly number[], b: readonly number[]): number {
  const n = Math.min(a.length, b.length);
  let sum = Math.abs(a.length - b.length);
  for (let i = 0; i < n; i++) sum += Math.abs(a[i] - b[i]);
  return sum;
}

// ----------------------------------------------------------------------------
// 1. Static Source & 3D Craft Audit (`src/render/arenaPropsView.ts`)
// ----------------------------------------------------------------------------

test('ArenaPropsView enforces zero BoxGeometry, zero AdditiveBlending, sRGB-to-linear decoding, clamped HDR <= 1.8 across all 8 variants / 4 families, and vec3(1.8) fragment shader clamp', () => {
  const src = fs.readFileSync(ARENA_PROPS_SRC, 'utf8');
  assert.equal(/\bBoxGeometry\b/.test(src), false, 'src/render/arenaPropsView.ts must contain ZERO BoxGeometry');
  assert.equal(/\bBoxBufferGeometry\b/.test(src), false, 'src/render/arenaPropsView.ts must contain ZERO BoxBufferGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(src), false, 'src/render/arenaPropsView.ts must contain ZERO AdditiveBlending');
  assert.ok(
    /Math\.pow\s*\([^)]*,\s*2\.2\s*\)/.test(src),
    'src/render/arenaPropsView.ts must include sRGB-to-linear decoding via Math.pow(..., 2.2)',
  );

  assert.ok(
    Number.isFinite(ARENA_PROP_MAX_HDR) && ARENA_PROP_MAX_HDR > 0 && ARENA_PROP_MAX_HDR <= MAX_PALETTE_HDR,
    `ARENA_PROP_MAX_HDR must be in (0, ${MAX_PALETTE_HDR}] (got ${ARENA_PROP_MAX_HDR})`,
  );
  assert.equal(
    ARENA_PROP_PROXIMITY_RADIUS,
    8.0,
    `ARENA_PROP_PROXIMITY_RADIUS must be 8.0 (got ${ARENA_PROP_PROXIMITY_RADIUS})`,
  );

  assert.deepEqual(
    [...ARENA_PROP_FAMILIES].sort(),
    [...EXPECTED_FAMILIES].sort(),
    'ARENA_PROP_FAMILIES must contain the exact 4 arena prop families',
  );
  assert.deepEqual(
    [...ARENA_PROP_VARIANTS].sort(),
    [...EXPECTED_VARIANTS].sort(),
    'ARENA_PROP_VARIANTS must contain all 8 sculpted arena prop variants',
  );

  const scene = new THREE.Scene();
  const view = new ArenaPropsView(scene);
  assert.equal(view.root.parent, scene, 'ArenaPropsView must mount its root into the supplied scene');

  // Mount ALL 8 variants across all 4 families simultaneously
  view.setProps(makeAllEightProps(63), 0);
  view.update({
    dt: 1 / 60,
    time: 1.25,
    px: 0,
    py: 64,
    pz: 0,
    dim: 0,
    wind: STORM_WIND,
    world: null,
  });

  assert.equal(view.activeCount, 8, 'all 8 variants must be active');
  assert.ok(view.visibleCount >= 8, `expected visibleCount >= 8 with all 8 variants mounted (got ${view.visibleCount})`);

  const stats = assertCraftStandards(view.root, 'ArenaPropsView(all-8-variants)');
  assertAllTransformsFinite(view.root, 'ArenaPropsView(all-8-variants)');

  assert.ok(stats.totalMeshes >= 16, `expected sculpted multi-part pool of >= 16 meshes (got ${stats.totalMeshes})`);
  assert.ok(stats.visibleMeshes >= 16, `expected >= 16 visible sculpted meshes (got ${stats.visibleMeshes})`);
  assert.ok(stats.visibleVertices >= 400, `expected rich sculpted vertex budget (got ${stats.visibleVertices})`);
  assert.ok(stats.shaderMaterials >= 1, `expected >= 1 ShaderMaterial for pennants/tethers/runes (got ${stats.shaderMaterials})`);

  view.dispose();
  assert.equal(view.root.parent, null, 'dispose() must detach root from scene');
});

// ----------------------------------------------------------------------------
// 2. Strict Grounding Audit (`minY >= -0.05`) Across All 8 Variants / 4 Families
// ----------------------------------------------------------------------------

test('All 8 ArenaPropsView variants ground solidly on block top (minY - cy in [-0.05, 0.15]) with tall sculptural height (maxY - cy >= 1.4)', () => {
  const cy = 64.0;
  const view = new ArenaPropsView();

  for (const variant of EXPECTED_VARIANTS) {
    const dim = variant === 'hollow_obelisk' ? 1 : variant === 'rift_obelisk' ? 2 : 0;
    view.setProps([makeProp(variant, 0, 63, 0, { cy })], dim);
    view.update({
      dt: 1 / 60,
      time: 0.75,
      px: 3.5,
      py: cy,
      pz: 3.5,
      dim,
      wind: CALM_WIND,
      world: null,
    });
    view.root.updateMatrixWorld(true);

    const bounds = computeVisibleWorldBounds(view.root);
    assert.equal(bounds.isEmpty(), false, `${variant}: visible world bounding box must be non-empty`);
    assert.ok(
      Number.isFinite(bounds.min.y) && Number.isFinite(bounds.max.y),
      `${variant}: bounding box min/max Y must be finite`,
    );

    const relMinY = bounds.min.y - cy;
    const relMaxY = bounds.max.y - cy;
    assert.ok(
      relMinY >= -0.05,
      `${variant}: prop sinks too far below block top (minY - cy = ${relMinY.toFixed(4)} < -0.05)`,
    );
    assert.ok(
      relMinY <= 0.15,
      `${variant}: prop floats above block top (minY - cy = ${relMinY.toFixed(4)} > 0.15)`,
    );
    assert.ok(
      relMaxY >= 1.4,
      `${variant}: prop lacks tall sculptural silhouette (maxY - cy = ${relMaxY.toFixed(4)} < 1.4)`,
    );
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 3. Family 1 — Fallen Titan Weapon Monuments (`greatsword` & `halberd`)
// ----------------------------------------------------------------------------

test('Family 1 titan weapons (greatsword & halberd) mount cleanly with wind-reactive tattered pennant shaders and scan detects cairn_base / ward_core / boss altars', () => {
  const view = new ArenaPropsView();
  view.setProps(
    [
      makeProp('greatsword', -2, 63, 0),
      makeProp('halberd', 2, 63, 0),
    ],
    0,
  );

  view.update({
    dt: 1 / 60,
    time: 0.3,
    px: 0,
    py: 64,
    pz: 4,
    dim: 0,
    wind: CALM_WIND,
    world: null,
  });

  assert.equal(view.activeCount, 2, 'both greatsword and halberd must be mounted');
  assert.ok(view.visibleCount >= 2, 'both titan weapons must be visible');
  const stats = assertCraftStandards(view.root, 'titan-weapons-calm@0.3');
  assert.ok(stats.shaderMaterials >= 1, 'titan weapons must include wind-reactive tattered pennant ShaderMaterial');

  const calmSnap = captureVisibleSnapshot(view.root);
  assert.ok(calmSnap.shaderTimes.length >= 1, 'pennant ShaderMaterial must expose finite uTime uniform');

  // Advance time and increase wind to storm strength
  view.update({
    dt: 0.6,
    time: 0.9,
    px: 0,
    py: 64,
    pz: 4,
    dim: 0,
    wind: STORM_WIND,
    world: null,
  });

  const stormSnap = captureVisibleSnapshot(view.root);
  assert.equal(stormSnap.shaderTimes.length, calmSnap.shaderTimes.length, 'shader count must remain consistent');
  for (let i = 0; i < calmSnap.shaderTimes.length; i++) {
    assert.ok(
      stormSnap.shaderTimes[i] > calmSnap.shaderTimes[i],
      `pennant shader uTime[${i}] must advance (${calmSnap.shaderTimes[i]} -> ${stormSnap.shaderTimes[i]})`,
    );
  }

  const windDelta =
    l1Diff(calmSnap.shaderNumbers, stormSnap.shaderNumbers) +
    l1Diff(calmSnap.rotations, stormSnap.rotations) +
    l1Diff(calmSnap.worldPositions, stormSnap.worldPositions);
  assert.ok(
    windDelta > 0.05,
    `storm wind must visibly alter pennant shader / motion (delta=${windDelta.toFixed(4)})`,
  );
  assertAllTransformsFinite(view.root, 'titan-weapons-storm@0.9');

  // World scanner detects cairn_base, ward_core, and flanking boss altars
  const world = new MockArenaWorld();
  // Ground pad around altar1 so flank placement resolves onto solid ground
  for (let gx = -3; gx <= 3; gx++) {
    for (let gz = 1; gz <= 7; gz++) {
      world.setBlock(gx, 63, gz, B.stone);
    }
  }
  world.setBlock(2, 63, 0, B.cairn_base);
  world.setBlock(-2, 63, 0, B.ward_core);
  world.setBlock(0, 63, 4, B.altar1);
  // Buried cairn_base (solid block above) must be skipped
  world.setBlock(5, 63, 5, B.cairn_base);
  world.setBlock(5, 64, 5, B.stone);

  const scanned = scanNearbyArenaProps(world, 0, 64, 0, 0, 16, 10, 4);
  assert.ok(scanned.length >= 3, `scanner must detect exposed cairn_base, ward_core, and flanking boss altar (got ${scanned.length})`);
  const titanWeapons = scanned.filter((p) => p.family === 'titan_weapon');
  assert.ok(titanWeapons.length >= 3, `expected >= 3 titan_weapon props from cairn_base + ward_core + flanking altar1 (got ${titanWeapons.length})`);
  const hasBuried = scanned.some((p) => p.x === 5 && p.y === 63 && p.z === 5);
  assert.equal(hasBuried, false, 'scanner must skip buried cairn_base blocks');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 4. Family 2 — Runic Lore Steles & Wayfarer Stone Cairns + 8-Block Proximity Pulse
// ----------------------------------------------------------------------------

test('Family 2 lore_stele & wayfarer_cairn react to 8-block player proximity (far < 0.05 -> close > 0.65) with visible rune glow / capstone response', () => {
  const view = new ArenaPropsView();
  const stele = makeProp('lore_stele', 0, 63, 0, { cx: 0, cy: 64, cz: 0 });
  const cairn = makeProp('wayfarer_cairn', 0, 63, -1, { cx: 0, cy: 64, cz: -1 });
  view.setProps([stele, cairn], 0);

  // Far away (px = 24, distance > 8 blocks)
  for (let i = 0; i < 6; i++) {
    view.update({
      dt: 1 / 60,
      time: 0.5 + i * (1 / 60),
      px: 24,
      py: 64,
      pz: 0,
      dim: 0,
      wind: CALM_WIND,
      world: null,
    });
  }

  const farProxStele = view.getProximityFactor(stele.key);
  const farProxCairn = view.getProximityFactor(cairn.key);
  assert.ok(
    Number.isFinite(farProxStele) && farProxStele < 0.05,
    `far lore_stele proximity factor must be < 0.05 at px=24 (got ${farProxStele})`,
  );
  assert.ok(
    Number.isFinite(farProxCairn) && farProxCairn < 0.05,
    `far wayfarer_cairn proximity factor must be < 0.05 at px=24 (got ${farProxCairn})`,
  );
  const farSnap = captureVisibleSnapshot(view.root);
  assertCraftStandards(view.root, 'lore-stele-cairn-far');

  // Approach close (px = 2.5, distance < 8 blocks) — step smoothly so damped proximity converges
  for (let i = 0; i < 40; i++) {
    view.update({
      dt: 1 / 30,
      time: 1.0 + i * (1 / 30),
      px: 2.5,
      py: 64,
      pz: 0,
      dim: 0,
      wind: CALM_WIND,
      world: null,
    });
  }

  const closeProxStele = view.getProximityFactor(stele.key);
  const closeProxCairn = view.getProximityFactor(cairn.key);
  assert.ok(
    Number.isFinite(closeProxStele) && closeProxStele > 0.65,
    `close lore_stele proximity factor must rise > 0.65 at px=2.5 (got ${closeProxStele})`,
  );
  assert.ok(
    Number.isFinite(closeProxCairn) && closeProxCairn > 0.65,
    `close wayfarer_cairn proximity factor must rise > 0.65 at px=2.5 (got ${closeProxCairn})`,
  );

  const closeSnap = captureVisibleSnapshot(view.root);
  const glowRise = closeSnap.glowEnergy - farSnap.glowEnergy;
  const heightRise = closeSnap.maxWorldY - farSnap.maxWorldY;
  const visualDelta =
    l1Diff(farSnap.colors, closeSnap.colors) +
    l1Diff(farSnap.worldPositions, closeSnap.worldPositions);
  assert.ok(
    glowRise > 0.05 || heightRise > 0.02 || visualDelta > 0.1,
    `close proximity must visibly brighten runes or elevate capstone (glowRise=${glowRise.toFixed(4)}, heightRise=${heightRise.toFixed(4)}, visualDelta=${visualDelta.toFixed(4)})`,
  );

  // Peak proximity pulse must still obey clamped HDR <= 1.8
  assertCraftStandards(view.root, 'lore-stele-cairn-close');
  assertAllTransformsFinite(view.root, 'lore-stele-cairn-close');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 5. Family 3 — Dungeon Entry Archway Braziers & Swaying Chain-Censers
// ----------------------------------------------------------------------------

test('Family 3 dungeon_brazier & trial_censer animate flame flicker and pendulum censer sway with rotDelta > 0.05 between t=0.2 and t=0.65', () => {
  const view = new ArenaPropsView();
  view.setProps(
    [
      makeProp('dungeon_brazier', -2, 63, 0),
      makeProp('trial_censer', 2, 63, 0),
    ],
    0,
  );

  view.update({
    dt: 1 / 60,
    time: 0.2,
    px: 0,
    py: 64,
    pz: 4,
    dim: 0,
    wind: STORM_WIND,
    world: null,
  });

  assert.equal(view.activeCount, 2, 'dungeon_brazier and trial_censer must be mounted');
  assertCraftStandards(view.root, 'gate-brazier-censer@0.2');
  const snapA = captureVisibleSnapshot(view.root);
  assert.ok(snapA.visibleMeshCount >= 4, 'expected multi-part sculpted brazier and censer meshes');

  view.update({
    dt: 0.45,
    time: 0.65,
    px: 0,
    py: 64,
    pz: 4,
    dim: 0,
    wind: STORM_WIND,
    world: null,
  });

  const snapB = captureVisibleSnapshot(view.root);
  const rotDelta = l1Diff(snapA.rotations, snapB.rotations);
  const flameDelta =
    l1Diff(snapA.scales, snapB.scales) +
    l1Diff(snapA.colors, snapB.colors) +
    l1Diff(snapA.worldPositions, snapB.worldPositions);

  assert.ok(
    rotDelta > 0.05,
    `pendulum-swaying censer must exhibit clear rotation delta between t=0.2 and t=0.65 (rotDelta=${rotDelta.toFixed(4)})`,
  );
  assert.ok(
    flameDelta > 0.01,
    `sculpted brazier & censer flames must visibly flicker (flameDelta=${flameDelta.toFixed(4)})`,
  );
  assertAllTransformsFinite(view.root, 'gate-brazier-censer@0.65');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 6. Family 4 — Hollow & Rift Tethered Floating Obelisk Shards
// ----------------------------------------------------------------------------

test('Family 4 hollow_obelisk (dim=1) & rift_obelisk (dim=2) orbit micro-pylons, advance tether shader uTime, and distinguish Dim 1 vs Dim 2 in scanner & classifier', () => {
  const view = new ArenaPropsView();

  // Dim 1 Hollow Obelisk
  view.setProps([makeProp('hollow_obelisk', 0, 40, 0)], 1);
  view.update({
    dt: 1 / 60,
    time: 0.3,
    px: 0,
    py: 41,
    pz: 4,
    dim: 1,
    wind: CALM_WIND,
    world: null,
  });
  const hollowStats = assertCraftStandards(view.root, 'hollow-obelisk@0.3');
  assert.ok(hollowStats.shaderMaterials >= 1, 'hollow_obelisk must include tether/energy ShaderMaterial');
  const hollowA = captureVisibleSnapshot(view.root);
  assert.ok(hollowA.shaderTimes.length >= 1, 'hollow_obelisk tether shader must drive uTime');

  view.update({
    dt: 0.8,
    time: 1.1,
    px: 0,
    py: 41,
    pz: 4,
    dim: 1,
    wind: CALM_WIND,
    world: null,
  });
  const hollowB = captureVisibleSnapshot(view.root);
  const hollowMotion =
    l1Diff(hollowA.worldPositions, hollowB.worldPositions) +
    l1Diff(hollowA.rotations, hollowB.rotations);
  const hollowTimeDelta = l1Diff(hollowA.shaderTimes, hollowB.shaderTimes);
  assert.ok(
    hollowMotion > 0.05,
    `hollow_obelisk orbiting micro-pylons & shards must animate (motion=${hollowMotion.toFixed(4)})`,
  );
  assert.ok(
    hollowTimeDelta > 0.1,
    `hollow_obelisk tether shader uTime must advance (timeDelta=${hollowTimeDelta.toFixed(4)})`,
  );
  assertAllTransformsFinite(view.root, 'hollow-obelisk@1.1');

  // Dim 2 Rift Obelisk
  view.setProps([makeProp('rift_obelisk', 0, 96, 0)], 2);
  view.update({
    dt: 1 / 60,
    time: 0.3,
    px: 0,
    py: 97,
    pz: 4,
    dim: 2,
    wind: CALM_WIND,
    world: null,
  });
  const riftStats = assertCraftStandards(view.root, 'rift-obelisk@0.3');
  assert.ok(riftStats.shaderMaterials >= 1, 'rift_obelisk must include tether/energy ShaderMaterial');
  const riftA = captureVisibleSnapshot(view.root);
  assert.ok(riftA.shaderTimes.length >= 1, 'rift_obelisk tether shader must drive uTime');

  view.update({
    dt: 0.8,
    time: 1.1,
    px: 0,
    py: 97,
    pz: 4,
    dim: 2,
    wind: CALM_WIND,
    world: null,
  });
  const riftB = captureVisibleSnapshot(view.root);
  const riftMotion =
    l1Diff(riftA.worldPositions, riftB.worldPositions) +
    l1Diff(riftA.rotations, riftB.rotations);
  const riftTimeDelta = l1Diff(riftA.shaderTimes, riftB.shaderTimes);
  assert.ok(
    riftMotion > 0.05,
    `rift_obelisk orbiting micro-pylons & shards must animate (motion=${riftMotion.toFixed(4)})`,
  );
  assert.ok(
    riftTimeDelta > 0.1,
    `rift_obelisk tether shader uTime must advance (timeDelta=${riftTimeDelta.toFixed(4)})`,
  );
  assertAllTransformsFinite(view.root, 'rift-obelisk@1.1');

  // Classifier & scanner must distinguish Dim 1 (hollow_obelisk) vs Dim 2 (rift_obelisk)
  assert.equal(classifyArenaAnchor(B.hollow_frame, 1), 'tethered_obelisk', 'hollow_frame must classify as tethered_obelisk');
  assert.equal(classifyArenaAnchor(B.rift_frame, 2), 'tethered_obelisk', 'rift_frame must classify as tethered_obelisk');
  assert.equal(classifyArenaAnchor(B.nightglass, 1), 'tethered_obelisk', 'nightglass must classify as tethered_obelisk');
  assert.equal(classifyArenaAnchor(B.prism_crystal, 2), 'tethered_obelisk', 'prism_crystal must classify as tethered_obelisk');

  const dim1World = new MockArenaWorld();
  for (let gx = -3; gx <= 3; gx++) {
    for (let gz = -3; gz <= 3; gz++) {
      dim1World.setBlock(gx, 40, gz, B.gloomstone);
    }
  }
  dim1World.setBlock(0, 40, 0, B.hollow_frame);
  dim1World.setBlock(3, 40, 3, B.nightglass);
  const dim1Scanned = scanNearbyArenaProps(dim1World, 0, 41, 0, 1, 16, 8, 4);
  assert.ok(
    dim1Scanned.some((p) => p.variant === 'hollow_obelisk'),
    'scanNearbyArenaProps in Dim 1 must detect hollow_obelisk props',
  );
  assert.equal(
    dim1Scanned.some((p) => p.variant === 'rift_obelisk'),
    false,
    'scanNearbyArenaProps in Dim 1 must not emit rift_obelisk props',
  );

  const dim2World = new MockArenaWorld();
  for (let gx = -3; gx <= 3; gx++) {
    for (let gz = -3; gz <= 3; gz++) {
      dim2World.setBlock(gx, 96, gz, B.riftstone);
    }
  }
  dim2World.setBlock(0, 96, 0, B.rift_frame);
  dim2World.setBlock(3, 96, 3, B.prism_crystal);
  const dim2Scanned = scanNearbyArenaProps(dim2World, 0, 97, 0, 2, 16, 8, 4);
  assert.ok(
    dim2Scanned.some((p) => p.variant === 'rift_obelisk'),
    'scanNearbyArenaProps in Dim 2 must detect rift_obelisk props',
  );
  assert.equal(
    dim2Scanned.some((p) => p.variant === 'hollow_obelisk'),
    false,
    'scanNearbyArenaProps in Dim 2 must not emit hollow_obelisk props',
  );

  view.dispose();
});

// ----------------------------------------------------------------------------
// 7. Throttled Scan, Dim Switch Clear, 120-Frame Budget, NaN Resilience & Dispose
// ----------------------------------------------------------------------------

test('ArenaPropsView throttles stationary world scans, rescans past scanInterval, clears immediately on dim switch & clear()', () => {
  const world = new MockArenaWorld();
  world.setBlock(2, 63, 2, B.cairn_base);

  const view = new ArenaPropsView(undefined, {
    scanRadius: 6,
    scanYRadius: 3,
    scanInterval: 0.5,
  });

  // Initial scan at t=1.0
  view.updateFrame(1 / 60, 1.0, world, 0, 64, 0, 0, null);
  const readsAfterInitial = world.readCount;
  assert.ok(readsAfterInitial > 0, 'initial updateFrame must scan nearby arena prop anchors');
  assert.ok(view.activeCount >= 1, `initial scan must mount cairn_base prop (got ${view.activeCount})`);

  // Stationary frames within scanInterval (0.5s) must make 0 extra world reads
  view.updateFrame(0.1, 1.1, world, 0, 64, 0, 0, null);
  view.updateFrame(0.15, 1.25, world, 0, 64, 0, 0, null);
  view.updateFrame(0.15, 1.4, world, 0, 64, 0, 0, null);
  assert.equal(
    world.readCount,
    readsAfterInitial,
    `stationary frames within scanInterval must make 0 extra world reads (${readsAfterInitial} -> ${world.readCount})`,
  );

  // Advancing past scanInterval (accumulated dt = 0.4 + 0.25 = 0.65 >= 0.5) triggers a rescan
  world.setBlock(-2, 63, -2, B.ward_core);
  view.updateFrame(0.25, 1.65, world, 0, 64, 0, 0, null);
  const readsAfterRescan = world.readCount;
  assert.ok(
    readsAfterRescan > readsAfterInitial,
    'updateFrame past scanInterval must trigger a fresh world scan',
  );
  assert.ok(view.activeCount >= 2, `rescan past scanInterval must detect second anchor (got ${view.activeCount})`);

  // Switching dimension with world = null must immediately clear stale props
  view.updateFrame(1 / 60, 1.7, null, 0, 40, 0, 1, null);
  assert.equal(view.activeCount, 0, 'dim switch with null world must immediately clear activeCount to 0');
  assert.equal(view.visibleCount, 0, 'dim switch with null world must immediately hide all props');

  // Explicit clear() hides everything
  view.setProps(makeAllEightProps(63), 0);
  view.updateFrame(1 / 60, 2.0, null, 0, 64, 0, 0, CALM_WIND);
  assert.equal(view.activeCount, 8);
  assert.ok(view.visibleCount > 0);
  view.clear();
  assert.equal(view.activeCount, 0, 'clear() must reset activeCount to 0');
  assert.equal(view.visibleCount, 0, 'clear() must reset visibleCount to 0');

  view.dispose();
});

test('ArenaPropsView meets 120-frame zero-hitch budget (< 350ms), resists NaN/Infinity/negative/huge dt & invalid block IDs, and disposes idempotently', () => {
  const scene = new THREE.Scene();
  const view = new ArenaPropsView(scene);

  view.setProps(makeAllEightProps(63), 0);

  // Warm up 5 frames
  for (let i = 0; i < 5; i++) {
    view.update({
      dt: 1 / 60,
      time: i * (1 / 60),
      px: 0,
      py: 64,
      pz: 0,
      dim: 0,
      wind: CALM_WIND,
      world: null,
    });
  }

  // 120-frame loop across all 8 active props
  const t0 = performance.now();
  for (let frame = 0; frame < 120; frame++) {
    const t = 1 + frame * (1 / 60);
    view.update({
      dt: 1 / 60,
      time: t,
      px: Math.sin(t) * 6,
      py: 64,
      pz: Math.cos(t) * 6,
      dim: 0,
      wind: { wx: Math.cos(t) * 5, wz: Math.sin(t) * 5, windSpeed: 6, intensity: 0.7 },
      world: null,
    });
  }
  const elapsedMs = performance.now() - t0;
  assert.ok(
    elapsedMs < 350,
    `120-frame ArenaPropsView budget exceeded: total=${elapsedMs.toFixed(2)}ms (limit < 350ms)`,
  );
  assertAllTransformsFinite(view.root, '120-frame-benchmark');

  // Invalid block IDs must never throw and must classify as null
  for (const badId of [Number.NaN, -1, 999, 1.5, Number.POSITIVE_INFINITY, 0]) {
    let result: unknown = 'UNSET';
    assert.doesNotThrow(() => {
      result = classifyArenaAnchor(badId, 0);
    }, `classifyArenaAnchor(${badId}) must not throw`);
    assert.equal(result, null, `classifyArenaAnchor(${badId}) must return null`);
  }

  // NaN / Infinity / negative / huge dt & bad coords/wind resilience
  const badInputs: Array<Parameters<ArenaPropsView['update']>[0]> = [
    { dt: Number.NaN, time: 5.0, px: 0, py: 64, pz: 0, dim: 0, world: null },
    { dt: -0.5, time: 5.1, px: 0, py: 64, pz: 0, dim: 0, world: null },
    { dt: Number.POSITIVE_INFINITY, time: 5.2, px: 0, py: 64, pz: 0, dim: 0, world: null },
    {
      dt: 9999,
      time: Number.NaN,
      px: Number.NaN,
      py: Number.NaN,
      pz: Number.NaN,
      dim: 0,
      wind: { wx: Number.NaN, wz: Number.NaN, windSpeed: Number.NaN, intensity: Number.NaN },
      world: null,
    },
  ];
  for (let i = 0; i < badInputs.length; i++) {
    assert.doesNotThrow(() => view.update(badInputs[i]), `bad input #${i} must not throw`);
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
    wind: CALM_WIND,
    world: null,
  });
  assertAllTransformsFinite(view.root, 'post-NaN recovery');
  assert.ok(view.visibleCount > 0, 'view must recover cleanly after NaN inputs');

  // Idempotent dispose() and post-dispose safety
  assert.equal(view.root.parent, scene, 'root should still be attached before dispose()');
  view.dispose();
  assert.equal(view.root.parent, null, 'dispose() must detach root from scene');
  assert.doesNotThrow(() => view.dispose(), 'second dispose() must be idempotent');
  assert.doesNotThrow(() => view.clear(), 'clear() after dispose() must be safe');
  assert.doesNotThrow(
    () => view.setProps([makeProp('greatsword', 0, 63, 0)], 0),
    'setProps() after dispose() must be safe',
  );
  assert.doesNotThrow(
    () => view.update({ dt: 1 / 60, time: 7.0, px: 0, py: 64, pz: 0, dim: 0, world: null }),
    'update() after dispose() must be safe no-op',
  );
  assert.doesNotThrow(
    () => view.updateFrame(1 / 60, 7.1, null, 0, 64, 0, 0, null),
    'updateFrame() after dispose() must be safe no-op',
  );
  assert.equal(view.root.parent, null, 'post-dispose calls must not re-attach root to scene');
});
