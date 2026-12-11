// Unit tests for Sculpted 3D World Flora & Props (`FloraView`) — Milestone A9:
// verifies strict zero-BoxGeometry, zero-AdditiveBlending (NormalBlending only),
// clamped HDR (FLORA_MAX_HDR <= 1.8, every FLORA_THEMES glowHdr channel <= 1.8,
// effective vertexColor*materialColor <= 1.85, HDR uniforms/materials <= 1.805),
// matching vertexColors attributes, complete 18-kind block ID & 4-category mapping,
// exposed-top surfaceMount scanner & nearest-first sorting/capping, distinct 3D
// category/hero silhouettes & palettes, smooth flame/spore/prism animations,
// calm-vs-gale wind sway amplification & rigid crystal grounding, throttled world
// scanning, dimension-switch clearing, distance culling, 120-frame budget with
// 18 active flora, NaN dt resilience, and idempotent disposal.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import { B } from '../../src/data/blocks';
import {
  FLORA_BLOCK_IDS,
  FLORA_KEYS,
  FLORA_MAX_HDR,
  FLORA_THEMES,
  FloraView,
  floraCategoryOf,
  floraKindFromBlockId,
  scanNearbyFlora,
  type DetectedFlora,
  type FloraCategory,
  type FloraKind,
  type FloraWindState,
  type FloraWorldReader,
} from '../../src/render/floraView';

const FLORA_VIEW_SRC = path.resolve(process.cwd(), 'src/render/floraView.ts');
const MAX_EFFECTIVE_HDR = 1.85;
const MAX_HDR_UNIFORM = 1.805;
const MAX_PALETTE_HDR = 1.8;
const HDR_EPS = 1e-4;

const ALL_EXPECTED_KINDS: readonly FloraKind[] = [
  'lantern',
  'torch',
  'crystal_cyan',
  'crystal_violet',
  'crystal_amber',
  'prism_crystal',
  'lumenite_block',
  'glowshroom',
  'sporelamp',
  'mushroom_red',
  'mushroom_brown',
  'lumen_frond',
  'reeds',
  'flower_red',
  'flower_yellow',
  'flower_blue',
  'flower_white',
  'fern',
];

const EXPECTED_CATEGORY: Readonly<Record<FloraKind, FloraCategory>> = {
  lantern: 'lantern',
  torch: 'lantern',
  crystal_cyan: 'crystal',
  crystal_violet: 'crystal',
  crystal_amber: 'crystal',
  prism_crystal: 'crystal',
  lumenite_block: 'crystal',
  glowshroom: 'sporecap',
  sporelamp: 'sporecap',
  mushroom_red: 'sporecap',
  mushroom_brown: 'sporecap',
  lumen_frond: 'sporecap',
  reeds: 'blossom',
  flower_red: 'blossom',
  flower_yellow: 'blossom',
  flower_blue: 'blossom',
  flower_white: 'blossom',
  fern: 'blossom',
};

const SURFACE_MOUNT_KINDS: ReadonlySet<FloraKind> = new Set<FloraKind>([
  'crystal_cyan',
  'crystal_violet',
  'crystal_amber',
  'prism_crystal',
  'lumenite_block',
  'sporelamp',
]);

const CALM_WIND: FloraWindState = { wx: 0.4, wz: 0.1, windSpeed: 0.4, intensity: 0.0 };
const STORM_WIND: FloraWindState = { wx: 9.0, wz: 3.0, windSpeed: 9.5, intensity: 1.0 };
const ZERO_WIND: FloraWindState = { wx: 0.0, wz: 0.0, windSpeed: 0.0, intensity: 0.0 };

class MockFloraWorld implements FloraWorldReader {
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

function makeDetectedFlora(kind: FloraKind, x: number, y: number, z: number): DetectedFlora {
  const surfaceMount = SURFACE_MOUNT_KINDS.has(kind);
  return {
    key: `${kind}:${x},${y},${z}`,
    kind,
    category: EXPECTED_CATEGORY[kind],
    x,
    y,
    z,
    cx: x + 0.5,
    cy: surfaceMount ? y + 1.0 : y,
    cz: z + 0.5,
    surfaceMount,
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
    assert.ok(pos && pos.count >= 12, `${label}: sculpted mesh must have >= 12 vertices (got ${pos?.count ?? 0})`);
    assert.ok(nrm && nrm.count === pos.count, `${label}: sculpted mesh must have matching normal attribute`);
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
          eb <= MAX_HDR_UNIFORM &&
          er <= MAX_EFFECTIVE_HDR + HDR_EPS &&
          eg <= MAX_EFFECTIVE_HDR + HDR_EPS &&
          eb <= MAX_EFFECTIVE_HDR + HDR_EPS,
          `${label}: emissive HDR (${er.toFixed(3)}, ${eg.toFixed(3)}, ${eb.toFixed(3)}) must stay <= ${MAX_HDR_UNIFORM}`,
        );
      }

      if (mat instanceof THREE.ShaderMaterial) {
        shaderMaterials++;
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

interface VisibleSnapshot {
  visibleMeshCount: number;
  transforms: number[];
  colors: number[];
  uniforms: number[];
}

function captureVisibleSnapshot(root: THREE.Object3D): VisibleSnapshot {
  root.updateMatrixWorld(true);
  let visibleMeshCount = 0;
  const transforms: number[] = [];
  const colors: number[] = [];
  const uniforms: number[] = [];

  root.traverse((obj) => {
    if (obj === root || !isEffectivelyVisible(obj, root)) return;
    transforms.push(
      obj.position.x, obj.position.y, obj.position.z,
      obj.rotation.x, obj.rotation.y, obj.rotation.z,
      obj.scale.x, obj.scale.y, obj.scale.z,
    );
    if (!(obj instanceof THREE.Mesh)) return;
    visibleMeshCount++;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if ('color' in mat && (mat as { color?: unknown }).color instanceof THREE.Color) {
        const c = (mat as { color: THREE.Color }).color;
        colors.push(c.r, c.g, c.b);
      }
      if ('emissive' in mat && (mat as { emissive?: unknown }).emissive instanceof THREE.Color) {
        const e = (mat as { emissive: THREE.Color }).emissive;
        const k =
          'emissiveIntensity' in mat && typeof (mat as { emissiveIntensity?: unknown }).emissiveIntensity === 'number'
            ? (mat as { emissiveIntensity: number }).emissiveIntensity
            : 1;
        colors.push(e.r * k, e.g * k, e.b * k);
      }
      if (mat instanceof THREE.ShaderMaterial) {
        for (const uKey of Object.keys(mat.uniforms).sort()) {
          const val = mat.uniforms[uKey]?.value;
          if (typeof val === 'number') {
            uniforms.push(val);
          } else if (val instanceof THREE.Color) {
            uniforms.push(val.r, val.g, val.b);
          } else if (val instanceof THREE.Vector3) {
            uniforms.push(val.x, val.y, val.z);
          }
        }
      }
    }
  });

  return { visibleMeshCount, transforms, colors, uniforms };
}

function l1Diff(a: readonly number[], b: readonly number[]): number {
  const n = Math.min(a.length, b.length);
  let sum = Math.abs(a.length - b.length);
  for (let i = 0; i < n; i++) sum += Math.abs(a[i] - b[i]);
  return sum;
}

function snapshotDiff(a: VisibleSnapshot, b: VisibleSnapshot): number {
  return l1Diff(a.transforms, b.transforms) + l1Diff(a.colors, b.colors) + l1Diff(a.uniforms, b.uniforms);
}

function themeColorVector(kind: FloraKind): number[] {
  const theme = FLORA_THEMES[kind];
  return [
    ...theme.baseRgb,
    ...theme.rimRgb,
    ...theme.accentBase,
    ...theme.accentRim,
    ...theme.glowHdr,
  ];
}

function vecDist(a: readonly number[], b: readonly number[]): number {
  const n = Math.min(a.length, b.length);
  let sum = 0;
  for (let i = 0; i < n; i++) sum += (a[i] - b[i]) ** 2;
  return Math.sqrt(sum);
}

interface SilhouetteMetrics {
  meshCount: number;
  totalVertices: number;
  sortedVerts: number[];
  size: THREE.Vector3;
  geomSig: string;
}

function measureKindSilhouette(kind: FloraKind): SilhouetteMetrics {
  const item = makeDetectedFlora(kind, 0, 64, 0);
  const view = new FloraView(undefined, { maxPerCategory: 2, maxTotal: 4, maxDistance: 32 });
  view.setFlora([item], 0);
  view.update(1 / 60, 0.35, null, 0.5, 64.5, 5.5, 0, ZERO_WIND);
  view.root.updateMatrixWorld(true);

  assert.equal(view.visibleCount, 1, `${kind}: single flora item must be visible for silhouette measurement`);

  const sortedVerts: number[] = [];
  const bbox = new THREE.Box3();
  let totalVertices = 0;

  view.root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, view.root)) return;
    const pos = obj.geometry.attributes.position as THREE.BufferAttribute;
    sortedVerts.push(pos.count);
    totalVertices += pos.count;
    obj.geometry.computeBoundingBox();
    if (obj.geometry.boundingBox) {
      bbox.union(obj.geometry.boundingBox.clone().applyMatrix4(obj.matrixWorld));
    }
  });

  sortedVerts.sort((a, b) => a - b);
  const size = new THREE.Vector3();
  bbox.getSize(size);
  view.dispose();

  const geomSig = `m=${sortedVerts.length}|v=${totalVertices}|d=${sortedVerts.join(',')}|b=${size.x.toFixed(2)}x${size.y.toFixed(2)}x${size.z.toFixed(2)}`;
  return { meshCount: sortedVerts.length, totalVertices, sortedVerts, size, geomSig };
}

function measureWindSwayMetrics(kind: FloraKind, wind: FloraWindState): {
  peakTiltFromZero: number;
  oscillationSpan: number;
  maxWorldXShift: number;
} {
  const item = makeDetectedFlora(kind, 2, 64, 2);
  const viewZero = new FloraView(undefined, { maxPerCategory: 2, maxTotal: 4, maxDistance: 32 });
  const viewWind = new FloraView(undefined, { maxPerCategory: 2, maxTotal: 4, maxDistance: 32 });
  viewZero.setFlora([item], 0);
  viewWind.setFlora([item], 0);

  const collectRotations = (root: THREE.Object3D): Array<[number, number]> => {
    const out: Array<[number, number]> = [];
    root.traverse((obj) => {
      if (obj === root || !isEffectivelyVisible(obj, root)) return;
      out.push([obj.rotation.x, obj.rotation.z]);
    });
    return out;
  };

  const computeBoundsCenterXZ = (root: THREE.Object3D): [number, number] => {
    root.updateMatrixWorld(true);
    const bbox = new THREE.Box3();
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, root)) return;
      obj.geometry.computeBoundingBox();
      if (obj.geometry.boundingBox) {
        bbox.union(obj.geometry.boundingBox.clone().applyMatrix4(obj.matrixWorld));
      }
    });
    const center = new THREE.Vector3();
    bbox.getCenter(center);
    return [center.x, center.z];
  };

  // Warm up a few frames so any smoothed sway state settles into active wind response
  let t = 0;
  for (let i = 0; i < 20; i++) {
    t += 1 / 30;
    viewZero.update(1 / 30, t, null, 2.5, 64.5, 7.5, 0, ZERO_WIND);
    viewWind.update(1 / 30, t, null, 2.5, 64.5, 7.5, 0, wind);
  }

  let peakTiltFromZero = 0;
  let maxWorldXShift = 0;
  let minRx: number[] | null = null;
  let maxRx: number[] | null = null;
  let minRz: number[] | null = null;
  let maxRz: number[] | null = null;

  for (let step = 0; step < 36; step++) {
    t += 1 / 15;
    viewZero.update(1 / 15, t, null, 2.5, 64.5, 7.5, 0, ZERO_WIND);
    viewWind.update(1 / 15, t, null, 2.5, 64.5, 7.5, 0, wind);

    assertAllTransformsFinite(viewWind.root, `${kind}_wind_step_${step}`);

    const rZero = collectRotations(viewZero.root);
    const rWind = collectRotations(viewWind.root);
    const n = Math.min(rZero.length, rWind.length);

    if (!minRx || minRx.length !== n) {
      minRx = new Array(n).fill(Infinity);
      maxRx = new Array(n).fill(-Infinity);
      minRz = new Array(n).fill(Infinity);
      maxRz = new Array(n).fill(-Infinity);
    }

    let stepTilt = 0;
    for (let i = 0; i < n; i++) {
      const [zx, zz] = rZero[i];
      const [wx, wz] = rWind[i];
      stepTilt = Math.max(stepTilt, Math.hypot(wx - zx, wz - zz));
      if (wx < minRx[i]) minRx[i] = wx;
      if (wx > maxRx![i]) maxRx![i] = wx;
      if (wz < minRz![i]) minRz![i] = wz;
      if (wz > maxRz![i]) maxRz![i] = wz;
    }
    if (stepTilt > peakTiltFromZero) peakTiltFromZero = stepTilt;

    const [zcx, zcz] = computeBoundsCenterXZ(viewZero.root);
    const [wcx, wcz] = computeBoundsCenterXZ(viewWind.root);
    const shift = Math.hypot(wcx - zcx, wcz - zcz);
    if (shift > maxWorldXShift) maxWorldXShift = shift;
  }

  let oscillationSpan = 0;
  if (minRx && maxRx && minRz && maxRz) {
    for (let i = 0; i < minRx.length; i++) {
      const span = Math.hypot(maxRx[i] - minRx[i], maxRz[i] - minRz[i]);
      if (span > oscillationSpan) oscillationSpan = span;
    }
  }

  viewZero.dispose();
  viewWind.dispose();

  return { peakTiltFromZero, oscillationSpan, maxWorldXShift };
}

// ----------------------------------------------------------------------------
// 1. Static Source & 3D Craft Audit (`src/render/floraView.ts`)
// ----------------------------------------------------------------------------

test('FloraView enforces zero BoxGeometry, NormalBlending only, finite sculpted geometry across all 18 kinds, and clamped HDR <= 1.8', () => {
  const src = fs.readFileSync(FLORA_VIEW_SRC, 'utf8');
  assert.equal(/\bBoxGeometry\b/.test(src), false, 'src/render/floraView.ts must contain ZERO BoxGeometry');
  assert.equal(/\bBoxBufferGeometry\b/.test(src), false, 'src/render/floraView.ts must contain ZERO BoxBufferGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(src), false, 'src/render/floraView.ts must contain ZERO AdditiveBlending');

  assert.ok(
    Number.isFinite(FLORA_MAX_HDR) && FLORA_MAX_HDR > 0 && FLORA_MAX_HDR <= MAX_PALETTE_HDR,
    `FLORA_MAX_HDR must be <= ${MAX_PALETTE_HDR} (got ${FLORA_MAX_HDR})`,
  );

  assert.equal(FLORA_KEYS.length, ALL_EXPECTED_KINDS.length, `FLORA_KEYS must contain all ${ALL_EXPECTED_KINDS.length} flora kinds`);
  assert.deepEqual([...FLORA_KEYS].sort(), [...ALL_EXPECTED_KINDS].sort(), 'FLORA_KEYS must match the exact 18 FloraKind entries');

  for (const kind of FLORA_KEYS) {
    const theme = FLORA_THEMES[kind];
    assert.ok(theme, `FLORA_THEMES.${kind} must exist`);
    assert.equal(theme.kind, kind, `FLORA_THEMES.${kind}.kind must match key`);
    assert.equal(theme.category, EXPECTED_CATEGORY[kind], `FLORA_THEMES.${kind}.category must match expected category`);
    assert.ok(typeof theme.label === 'string' && theme.label.length > 0, `FLORA_THEMES.${kind}.label must be non-empty`);
    assert.ok(Number.isFinite(theme.windFactor) && theme.windFactor >= 0, `FLORA_THEMES.${kind}.windFactor must be finite and >= 0`);

    for (const [field, rgb] of [
      ['baseRgb', theme.baseRgb],
      ['rimRgb', theme.rimRgb],
      ['accentBase', theme.accentBase],
      ['accentRim', theme.accentRim],
    ] as const) {
      assert.equal(rgb.length, 3, `FLORA_THEMES.${kind}.${field} must have 3 RGB channels`);
      for (let c = 0; c < 3; c++) {
        assert.ok(
          Number.isFinite(rgb[c]) && rgb[c] >= 0 && rgb[c] <= MAX_PALETTE_HDR,
          `FLORA_THEMES.${kind}.${field}[${c}] (${rgb[c]}) must be in [0, ${MAX_PALETTE_HDR}]`,
        );
      }
    }

    assert.equal(theme.glowHdr.length, 3, `FLORA_THEMES.${kind}.glowHdr must have 3 RGB channels`);
    for (let c = 0; c < 3; c++) {
      assert.ok(
        Number.isFinite(theme.glowHdr[c]) && theme.glowHdr[c] >= 0 && theme.glowHdr[c] <= MAX_PALETTE_HDR,
        `FLORA_THEMES.${kind}.glowHdr[${c}] (${theme.glowHdr[c]}) must be strictly <= ${MAX_PALETTE_HDR}`,
      );
    }
  }

  // Instantiate FloraView with all 18 flora kinds active simultaneously
  const scene = new THREE.Scene();
  const view = new FloraView(scene, {
    maxPerCategory: 8,
    maxTotal: 24,
    maxDistance: 80,
  });
  assert.equal(scene.children.includes(view.root), true, 'FloraView must attach root to provided scene');

  const allItems: DetectedFlora[] = ALL_EXPECTED_KINDS.map((kind, idx) =>
    makeDetectedFlora(kind, (idx % 6) * 3, 64, Math.floor(idx / 6) * 3),
  );
  view.setFlora(allItems, 0);

  for (let i = 0; i < 6; i++) {
    view.update(1 / 60, 0.25 + i / 60, null, 7.5, 64.5, 3.5, 0, CALM_WIND);
  }
  assert.equal(view.activeCount, 18, 'all 18 flora kinds must be active');
  assert.equal(view.visibleCount, 18, 'all 18 flora kinds must be visible within maxDistance');

  const calmStats = assertCraftStandards(view.root, 'floraView_all_18_calm');
  assert.ok(calmStats.visibleMeshes >= 18, `18 active flora must render >= 18 sculpted meshes (got ${calmStats.visibleMeshes})`);
  assert.ok(calmStats.visibleVertices >= 18 * 36, `18 active flora must render rich sculpted geometry (got ${calmStats.visibleVertices} verts)`);

  // Also audit under gale storm wind to ensure dynamic boosts never exceed HDR caps
  for (let i = 0; i < 10; i++) {
    view.update(1 / 30, 1.0 + i / 30, null, 7.5, 64.5, 3.5, 0, STORM_WIND);
  }
  assertCraftStandards(view.root, 'floraView_all_18_storm');
  assertAllTransformsFinite(view.root, 'floraView_all_18_storm');

  view.dispose();
  assert.equal(scene.children.includes(view.root), false, 'dispose() must detach FloraView.root from scene');
});

// ----------------------------------------------------------------------------
// 2. Block ID Mapping, Category Classification & Exposed-Top Scanner
// ----------------------------------------------------------------------------

test('FLORA_BLOCK_IDS, floraKindFromBlockId, floraCategoryOf, and scanNearbyFlora obey exposed-top & nearest-first rules', () => {
  // 2a. Exact block ID parity with src/data/blocks.ts
  for (const kind of FLORA_KEYS) {
    const expectedId = B[kind];
    assert.ok(
      typeof expectedId === 'number' && Number.isInteger(expectedId) && expectedId > 0,
      `B.${kind} must be a positive block ID`,
    );
    assert.equal(
      FLORA_BLOCK_IDS[kind],
      expectedId,
      `FLORA_BLOCK_IDS.${kind} must equal B.${kind} (${expectedId})`,
    );
    assert.equal(
      floraKindFromBlockId(expectedId),
      kind,
      `floraKindFromBlockId(B.${kind}) must return '${kind}'`,
    );
    assert.equal(
      floraCategoryOf(kind),
      EXPECTED_CATEGORY[kind],
      `floraCategoryOf('${kind}') must return '${EXPECTED_CATEGORY[kind]}'`,
    );
  }

  // 2b. Non-flora and invalid block IDs return null
  for (const nonFloraId of [0, B.stone, B.chest, B.altar1, -1, 999999, Number.NaN]) {
    assert.equal(
      floraKindFromBlockId(nonFloraId),
      null,
      `floraKindFromBlockId(${String(nonFloraId)}) must return null`,
    );
  }

  // 2c. Exposed-top rule & 4-category detection in scanNearbyFlora
  const world = new MockFloraWorld();
  // Buried crystal_cyan (covered by stone at y+1) -> MUST be skipped
  world.setBlock(2, 64, 0, B.crystal_cyan);
  world.setBlock(2, 65, 0, B.stone);

  // Exposed crystal_cyan (air at y+1) -> MUST be detected at cy = y + 1.0
  world.setBlock(4, 64, 0, B.crystal_cyan);

  // One representative from each of the other 3 categories
  world.setBlock(1, 64, 0, B.lantern);
  world.setBlock(3, 64, 0, B.glowshroom);
  world.setBlock(5, 64, 0, B.flower_red);

  const scanned = scanNearbyFlora(world, 0.5, 64.5, 0.5, 20, 8, 3);
  assert.equal(scanned.length, 4, `expected 4 exposed flora (buried crystal skipped), got ${scanned.length}`);

  // Buried crystal at (2,64,0) must not appear
  assert.equal(
    scanned.some((f) => f.x === 2 && f.y === 64 && f.z === 0),
    false,
    'buried crystal_cyan with B.stone at y+1 must be skipped by scanNearbyFlora',
  );

  // Exposed crystal at (4,64,0) must appear with surfaceMount=true and cy=y+1.0
  const exposedCrystal = scanned.find((f) => f.kind === 'crystal_cyan');
  assert.ok(exposedCrystal, 'exposed crystal_cyan with air at y+1 must be detected');
  assert.equal(exposedCrystal.x, 4);
  assert.equal(exposedCrystal.y, 64);
  assert.equal(exposedCrystal.z, 0);
  assert.equal(exposedCrystal.surfaceMount, true, 'exposed crystal_cyan must set surfaceMount = true');
  assert.ok(Math.abs(exposedCrystal.cx - 4.5) < 1e-6, `exposed crystal cx must be x + 0.5 (got ${exposedCrystal.cx})`);
  assert.ok(Math.abs(exposedCrystal.cy - 65.0) < 1e-6, `exposed crystal cy must be y + 1.0 (got ${exposedCrystal.cy})`);
  assert.ok(Math.abs(exposedCrystal.cz - 0.5) < 1e-6, `exposed crystal cz must be z + 0.5 (got ${exposedCrystal.cz})`);

  // All 4 categories represented
  const foundCategories = new Set(scanned.map((f) => f.category));
  assert.deepEqual(
    [...foundCategories].sort(),
    ['blossom', 'crystal', 'lantern', 'sporecap'],
    'scanNearbyFlora must detect all 4 flora categories',
  );

  // Nearest-first sorting verified
  const px = 0.5;
  const py = 64.5;
  const pz = 0.5;
  for (let i = 1; i < scanned.length; i++) {
    const prev = scanned[i - 1];
    const curr = scanned[i];
    const dPrev = (prev.cx - px) ** 2 + (prev.cy - py) ** 2 + (prev.cz - pz) ** 2;
    const dCurr = (curr.cx - px) ** 2 + (curr.cy - py) ** 2 + (curr.cz - pz) ** 2;
    assert.ok(
      dPrev <= dCurr + 1e-6,
      `scanNearbyFlora must sort nearest-first (idx ${i - 1} distSq=${dPrev.toFixed(2)} > idx ${i} distSq=${dCurr.toFixed(2)})`,
    );
  }
  assert.deepEqual(
    scanned.map((f) => f.kind),
    ['lantern', 'glowshroom', 'crystal_cyan', 'flower_red'],
    'expected nearest-first kind order from (0.5, 64.5, 0.5)',
  );

  // 2d. maxItems cap keeps nearest items only
  const crowdWorld = new MockFloraWorld();
  for (let x = 1; x <= 10; x++) {
    crowdWorld.setBlock(x, 64, 0, x % 2 === 0 ? B.flower_blue : B.reeds);
  }
  const capped = scanNearbyFlora(crowdWorld, 0.5, 64.5, 0.5, 4, 12, 2);
  assert.equal(capped.length, 4, 'scanNearbyFlora must enforce maxItems cap');
  assert.deepEqual(
    capped.map((f) => f.x),
    [1, 2, 3, 4],
    'maxItems cap must retain the 4 closest flora blocks',
  );
});

// ----------------------------------------------------------------------------
// 3. Distinct Category Silhouettes & Palettes
// ----------------------------------------------------------------------------

test('FloraView produces distinct sculpted 3D silhouettes and palettes across all 4 categories and hero kinds', () => {
  // 3a. Category representatives must have 4 completely distinct 3D geometry silhouettes
  const categoryReps: readonly FloraKind[] = ['lantern', 'crystal_cyan', 'glowshroom', 'reeds'];
  const catMetrics = new Map<FloraKind, SilhouetteMetrics>();
  const catSigs = new Map<string, FloraKind[]>();

  for (const kind of categoryReps) {
    const m = measureKindSilhouette(kind);
    catMetrics.set(kind, m);
    assert.ok(m.meshCount >= 2, `${kind}: sculpted category prop should have >= 2 meshes (got ${m.meshCount})`);
    assert.ok(m.totalVertices >= 36, `${kind}: sculpted category prop must have >= 36 vertices (got ${m.totalVertices})`);
    assert.ok(
      m.size.x > 0.08 && m.size.y > 0.12 && m.size.z > 0.08,
      `${kind}: sculpted prop must have substantial 3D bounding volume (got ${m.size.x.toFixed(2)}x${m.size.y.toFixed(2)}x${m.size.z.toFixed(2)})`,
    );
    const bucket = catSigs.get(m.geomSig) ?? [];
    bucket.push(kind);
    catSigs.set(m.geomSig, bucket);
  }

  assert.equal(
    catSigs.size,
    categoryReps.length,
    `all 4 flora categories must have distinct sculpted 3D silhouettes (duplicates: ${
      [...catSigs.values()].filter((g) => g.length > 1).map((g) => g.join('+')).join('; ')
    })`,
  );

  // 3b. All 9 hero kinds must produce distinct sculpted 3D silhouettes (or distinct structural + palette identities)
  const heroKinds: readonly FloraKind[] = [
    'lantern',
    'torch',
    'crystal_cyan',
    'glowshroom',
    'sporelamp',
    'reeds',
    'flower_red',
    'flower_blue',
    'fern',
  ];
  const heroMetrics = new Map<FloraKind, SilhouetteMetrics>();
  for (const kind of heroKinds) {
    const m = catMetrics.get(kind) ?? measureKindSilhouette(kind);
    heroMetrics.set(kind, m);
    assert.ok(m.totalVertices >= 24, `${kind}: hero flora must have >= 24 vertices (got ${m.totalVertices})`);
    assert.ok(m.size.x > 0.05 && m.size.y > 0.10 && m.size.z > 0.05, `${kind}: hero flora must have non-degenerate 3D volume`);
  }

  // Structurally distinct hero shapes must have unique geometry/bounding-box signatures
  const structuralHeroKinds: readonly FloraKind[] = [
    'lantern',
    'torch',
    'crystal_cyan',
    'glowshroom',
    'sporelamp',
    'reeds',
    'flower_red',
    'fern',
  ];
  const structuralSigs = new Map<string, FloraKind[]>();
  for (const kind of structuralHeroKinds) {
    const sig = heroMetrics.get(kind)!.geomSig;
    const list = structuralSigs.get(sig) ?? [];
    list.push(kind);
    structuralSigs.set(sig, list);
  }
  assert.equal(
    structuralSigs.size,
    structuralHeroKinds.length,
    `structural hero kinds must have distinct 3D silhouettes (duplicates: ${
      [...structuralSigs.values()].filter((g) => g.length > 1).map((g) => g.join('+')).join('; ')
    })`,
  );

  // Every pair of hero kinds (including flower_red vs flower_blue) must differ in silhouette and/or palette
  for (let i = 0; i < heroKinds.length; i++) {
    for (let j = i + 1; j < heroKinds.length; j++) {
      const a = heroKinds[i];
      const b = heroKinds[j];
      const sameGeom = heroMetrics.get(a)!.geomSig === heroMetrics.get(b)!.geomSig;
      const paletteDist = vecDist(themeColorVector(a), themeColorVector(b));
      assert.ok(
        !sameGeom || paletteDist > 0.2,
        `hero kinds ${a} and ${b} must differ in 3D silhouette or palette (sameGeom=${sameGeom}, paletteDist=${paletteDist.toFixed(3)})`,
      );
    }
  }

  // Color-variant sibling sets must have clearly distinct palettes
  for (const group of [
    ['crystal_cyan', 'crystal_violet', 'crystal_amber', 'prism_crystal', 'lumenite_block'],
    ['flower_red', 'flower_yellow', 'flower_blue', 'flower_white'],
    ['glowshroom', 'sporelamp', 'mushroom_red', 'mushroom_brown', 'lumen_frond'],
    ['lantern', 'torch'],
  ] as const) {
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        const dist = vecDist(themeColorVector(group[i]), themeColorVector(group[j]));
        assert.ok(
          dist > 0.12,
          `FLORA_THEMES.${group[i]} and ${group[j]} must have distinct palettes (dist=${dist.toFixed(4)})`,
        );
      }
    }
  }
});

// ----------------------------------------------------------------------------
// 4. Wind Sway, Weather Gust Amplification & Flame/Spore Animation
// ----------------------------------------------------------------------------

test('FloraView animates flames/spores/sway smoothly, amplifies wind tilt in storms, and keeps crystals grounded/rigid', () => {
  // 4a. Combined multi-kind scene animates smoothly between t=0.2 and t=1.6
  const animatedKinds: readonly FloraKind[] = [
    'reeds',
    'flower_red',
    'flower_blue',
    'fern',
    'lumen_frond',
    'lantern',
    'torch',
    'glowshroom',
  ];
  const combinedView = new FloraView(undefined, { maxPerCategory: 6, maxTotal: 16, maxDistance: 48 });
  combinedView.setFlora(
    animatedKinds.map((kind, i) => makeDetectedFlora(kind, i * 2, 64, 0)),
    0,
  );
  combinedView.update(1 / 60, 0.2, null, 7, 64.5, 6, 0, CALM_WIND);
  const snapEarly = captureVisibleSnapshot(combinedView.root);
  assertAllTransformsFinite(combinedView.root, 'flora_anim_t0_2');

  for (let i = 1; i <= 28; i++) {
    combinedView.update(0.05, 0.2 + i * 0.05, null, 7, 64.5, 6, 0, CALM_WIND);
  }
  const snapLate = captureVisibleSnapshot(combinedView.root);
  assertAllTransformsFinite(combinedView.root, 'flora_anim_t1_6');

  const combinedDelta = snapshotDiff(snapEarly, snapLate);
  assert.ok(
    combinedDelta > 0.05,
    `combined flora scene must animate measurably from t=0.2 to t=1.6 (delta=${combinedDelta.toFixed(4)})`,
  );
  combinedView.dispose();

  // 4b. Individual flame/spore/prism animation checks (t=0.2 vs t=1.6)
  for (const kind of ['lantern', 'torch', 'glowshroom', 'crystal_cyan'] as const) {
    const v = new FloraView(undefined, { maxPerCategory: 2, maxTotal: 4, maxDistance: 32 });
    v.setFlora([makeDetectedFlora(kind, 0, 64, 0)], 0);
    v.update(1 / 60, 0.2, null, 0.5, 64.5, 5.5, 0, CALM_WIND);
    const s1 = captureVisibleSnapshot(v.root);
    for (let i = 1; i <= 28; i++) {
      v.update(0.05, 0.2 + i * 0.05, null, 0.5, 64.5, 5.5, 0, CALM_WIND);
    }
    const s2 = captureVisibleSnapshot(v.root);
    const delta = snapshotDiff(s1, s2);
    assert.ok(
      delta > 0.005,
      `${kind}: expected live flame/spore/prism animation between t=0.2 and t=1.6 (delta=${delta.toFixed(5)})`,
    );
    assertAllTransformsFinite(v.root, `${kind}_anim`);
    v.dispose();
  }

  // 4c. Calm wind vs gale storm wind amplification on flexible flora
  const swayKinds: readonly FloraKind[] = ['reeds', 'flower_red', 'flower_blue'];
  let reedsStormTilt = 0;
  for (const kind of swayKinds) {
    const calm = measureWindSwayMetrics(kind, CALM_WIND);
    const storm = measureWindSwayMetrics(kind, STORM_WIND);

    const calmScore = calm.peakTiltFromZero + calm.oscillationSpan;
    const stormScore = storm.peakTiltFromZero + storm.oscillationSpan;

    assert.ok(
      storm.peakTiltFromZero > 0.03,
      `${kind}: storm wind must induce measurable angular tilt (got peakTiltFromZero=${storm.peakTiltFromZero.toFixed(4)})`,
    );
    assert.ok(
      stormScore > calmScore * 1.4 && stormScore > calmScore + 0.02,
      `${kind}: gale storm wind must amplify sway/tilt over calm wind (storm=${stormScore.toFixed(4)} vs calm=${calmScore.toFixed(4)})`,
    );
    assert.ok(
      storm.peakTiltFromZero < 2.0 && storm.maxWorldXShift < 3.0,
      `${kind}: storm sway must stay bounded and physically plausible (tilt=${storm.peakTiltFromZero.toFixed(4)}, shift=${storm.maxWorldXShift.toFixed(4)})`,
    );
    if (kind === 'reeds') reedsStormTilt = storm.peakTiltFromZero;
  }

  // 4d. Crystal clusters remain grounded/rigid under storm gusts (minimal/zero wind bend)
  const crystalStorm = measureWindSwayMetrics('crystal_cyan', STORM_WIND);
  assert.ok(
    FLORA_THEMES.crystal_cyan.windFactor <= 0.05,
    `crystal_cyan windFactor must be minimal/zero (got ${FLORA_THEMES.crystal_cyan.windFactor})`,
  );
  assert.ok(
    crystalStorm.peakTiltFromZero < 0.03 && crystalStorm.peakTiltFromZero < reedsStormTilt * 0.25,
    `crystal_cyan must stay grounded/rigid in gale storm wind (crystalTilt=${crystalStorm.peakTiltFromZero.toFixed(4)} vs reedsTilt=${reedsStormTilt.toFixed(4)})`,
  );
  assert.ok(
    crystalStorm.maxWorldXShift < 0.05,
    `crystal_cyan world footprint must stay grounded in gale storm wind (shift=${crystalStorm.maxWorldXShift.toFixed(4)})`,
  );
});

// ----------------------------------------------------------------------------
// 5. Throttled Scanning, Dimension Switch Clear, Distance Culling, Budget & Disposal
// ----------------------------------------------------------------------------

test('FloraView throttles scans, clears on dimension switch, culls by maxDistance, meets 120-frame budget, survives NaN dt, and disposes idempotently', () => {
  const scene = new THREE.Scene();
  const worldDim0 = new MockFloraWorld();
  worldDim0.setBlock(12, 64, 10, B.lantern);
  worldDim0.setBlock(13, 64, 10, B.crystal_cyan);
  worldDim0.setBlock(14, 64, 10, B.glowshroom);
  worldDim0.setBlock(15, 64, 10, B.reeds);
  const emptyWorldDim1 = new MockFloraWorld();

  const view = new FloraView(scene, {
    maxPerCategory: 6,
    maxTotal: 16,
    scanRadius: 8,
    scanYRadius: 2,
    scanInterval: 0.5,
    maxDistance: 12,
  });

  // 5a. Initial update scans world and populates active/visible flora
  view.update(0.05, 0.05, worldDim0, 10, 64, 10, 0, CALM_WIND);
  const readsAfterInitial = worldDim0.readCount;
  assert.ok(readsAfterInitial > 0, 'initial FloraView.update must scan world');
  assert.equal(view.activeCount, 4, 'expected 4 scanned flora items in dim 0');
  assert.equal(view.visibleCount, 4, 'all 4 nearby flora items must be visible');
  assert.equal(view.getActiveFlora().length, 4);

  // 5b. Stationary frames within scanInterval throttle world scanning
  view.update(0.05, 0.10, worldDim0, 10, 64, 10, 0, CALM_WIND);
  view.update(0.05, 0.15, worldDim0, 10, 64, 10, 0, CALM_WIND);
  view.update(0.05, 0.20, worldDim0, 10, 64, 10, 0, CALM_WIND);
  view.update(0.05, 0.25, worldDim0, 10, 64, 10, 0, CALM_WIND);
  assert.equal(
    worldDim0.readCount,
    readsAfterInitial,
    'stationary frames within scanInterval must throttle FloraView world scans',
  );

  // 5c. Crossing scanInterval triggers a fresh scan
  for (let step = 1; step <= 10; step++) {
    view.update(0.05, 0.25 + step * 0.05, worldDim0, 10, 64, 10, 0, CALM_WIND);
  }
  assert.ok(
    worldDim0.readCount > readsAfterInitial,
    'crossing scanInterval must trigger a fresh FloraView world scan',
  );

  // 5d. Dimension switch immediately clears previous flora and scans new world
  view.update(0.016, 0.80, emptyWorldDim1, 10, 64, 10, 1, CALM_WIND);
  assert.ok(emptyWorldDim1.readCount > 0, 'dimension switch must immediately scan the new dimension');
  assert.equal(view.activeCount, 0, 'dimension switch to empty world must clear old flora');
  assert.equal(view.visibleCount, 0);
  assert.equal(view.getActiveFlora().length, 0);

  // 5e. maxDistance culls distant items while preserving activeCount
  const nearItem = makeDetectedFlora('lantern', 0, 64, 0);
  const farItem = makeDetectedFlora('crystal_cyan', 30, 64, 0);
  view.setFlora([nearItem, farItem], 1);
  view.update(0.016, 0.85, null, 1.5, 64.5, 0.5, 1, CALM_WIND);
  assert.equal(view.activeCount, 2, 'activeCount should include both configured flora items');
  assert.equal(view.visibleCount, 1, 'maxDistance=12 must cull far item at x=30 while showing near item at x=0');

  // Move player to midpoint (dist ~15 from both > maxDistance=12) -> both culled
  view.update(0.016, 0.90, null, 15.5, 64.5, 0.5, 1, CALM_WIND);
  assert.equal(view.visibleCount, 0, 'both flora items beyond maxDistance=12 must be culled');

  // Move player near far item -> far item becomes visible
  view.update(0.016, 0.95, null, 29.5, 64.5, 0.5, 1, CALM_WIND);
  assert.equal(view.visibleCount, 1, 'far flora item must become visible when player approaches within maxDistance');

  // 5f. clear() & idempotent dispose()
  view.clear();
  assert.equal(view.activeCount, 0, 'clear() must reset activeCount to 0');
  assert.equal(view.visibleCount, 0, 'clear() must reset visibleCount to 0');
  assert.equal(view.getActiveFlora().length, 0, 'clear() must empty getActiveFlora()');

  assert.doesNotThrow(() => view.dispose());
  assert.equal(scene.children.includes(view.root), false, 'dispose() must remove root from scene');
  assert.doesNotThrow(() => view.dispose(), 'second dispose() must be idempotent');
  assert.doesNotThrow(() => view.clear(), 'clear() after dispose() must be safe');
  assert.doesNotThrow(
    () => view.update(0.016, 1.0, worldDim0, 10, 64, 10, 0, CALM_WIND),
    'update() after dispose() must be safe',
  );

  // 5g. 120-frame budget with all 18 flora kinds active + NaN dt resilience
  const bench = new FloraView(undefined, {
    maxPerCategory: 8,
    maxTotal: 24,
    maxDistance: 64,
  });
  const eighteenFlora = ALL_EXPECTED_KINDS.map((kind, i) =>
    makeDetectedFlora(kind, (i % 6) * 2, 64, Math.floor(i / 6) * 2),
  );
  bench.setFlora(eighteenFlora, 0);

  for (let i = 0; i < 12; i++) {
    bench.update(1 / 60, i / 60, null, 5, 64.5, 3, 0, CALM_WIND);
  }
  assert.equal(bench.activeCount, 18);
  assert.equal(bench.visibleCount, 18);

  const frames = 120;
  const t0 = performance.now();
  for (let i = 0; i < frames; i++) {
    const gust: FloraWindState = {
      wx: 4.5 + Math.sin(i * 0.15) * 4.0,
      wz: 1.5 + Math.cos(i * 0.11) * 1.5,
      windSpeed: 5.0 + Math.sin(i * 0.15) * 3.5,
      intensity: 0.5 + 0.5 * Math.sin(i * 0.08),
    };
    bench.update(1 / 60, 1.0 + i / 60, null, 5 + Math.sin(i * 0.09) * 2, 64.5, 3, 0, gust);
  }
  const avgMs = (performance.now() - t0) / frames;
  assert.ok(
    avgMs < 3.0,
    `18-flora FloraView.update must stay within frame budget (got ${avgMs.toFixed(4)}ms/frame)`,
  );
  assertAllTransformsFinite(bench.root, 'floraView_after_120_frames');

  // NaN / negative dt resilience
  assert.doesNotThrow(() => bench.update(Number.NaN, 5.0, null, 5, 64.5, 3, 0, STORM_WIND));
  assert.doesNotThrow(() => bench.update(-0.5, 5.1, null, 5, 64.5, 3, 0, STORM_WIND));
  assert.doesNotThrow(() => bench.update(1 / 60, 5.2, null, 5, 64.5, 3, 0, null));
  assertAllTransformsFinite(bench.root, 'floraView_after_bad_dt');
  assertCraftStandards(bench.root, 'floraView_after_bad_dt');
  bench.dispose();
});
