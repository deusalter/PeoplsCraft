// Unit tests for Sculpted 3D World Landmarks & Camp Props (`LandmarkPropsView`) — Milestone A10:
// verifies strict zero-BoxGeometry, zero-AdditiveBlending (NormalBlending only),
// clamped HDR (LANDMARK_MAX_HDR <= 1.8, every LANDMARK_THEMES RGB/glowHdr channel <= 1.8,
// effective vertexColor*materialColor <= 1.85, HDR uniforms/emissives <= 1.805),
// matching vertexColors attributes, custom waving banner ShaderMaterial (uTime, uWindStrength,
// vertex displacement, vec3(1.8) fragment clamp, NormalBlending, DoubleSide), complete 12-kind
// block ID & 4-category mapping, exposed-top surfaceMount scanner & nearest-first sorting/capping,
// distinct 3D category/hero silhouettes & palettes, smooth campfire/banner/canopy/sigil animation,
// calm-vs-storm banner wind response, throttled world scanning, dimension-switch clearing,
// distance culling, 120-frame budget with all 12 kinds active, NaN/negative dt resilience,
// and idempotent disposal.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import { B } from '../../src/data/blocks';
import {
  LANDMARK_BLOCK_IDS,
  LANDMARK_KEYS,
  LANDMARK_MAX_HDR,
  LANDMARK_THEMES,
  LandmarkPropsView,
  landmarkCategoryOf,
  landmarkKindFromBlockId,
  scanNearbyLandmarks,
  type DetectedLandmark,
  type LandmarkCategory,
  type LandmarkKind,
  type LandmarkWindState,
  type LandmarkWorldReader,
} from '../../src/render/landmarkPropsView';

const LANDMARK_VIEW_SRC = path.resolve(process.cwd(), 'src/render/landmarkPropsView.ts');
const MAX_EFFECTIVE_HDR = 1.85;
const MAX_HDR_UNIFORM = 1.805;
const MAX_PALETTE_HDR = 1.8;
const HDR_EPS = 1e-4;

const ALL_EXPECTED_KINDS: readonly LandmarkKind[] = [
  'great_fire',
  'ash_mine',
  'ward_turret',
  'brood_nest',
  'bedroll',
  'guest_bed',
  'guest_bed_held',
  'crate',
  'resonance_pylon',
  'bone_block',
  'hollow_frame',
  'rift_frame',
];

const EXPECTED_CATEGORY: Readonly<Record<LandmarkKind, LandmarkCategory>> = {
  great_fire: 'campfire',
  ash_mine: 'campfire',
  ward_turret: 'banner',
  brood_nest: 'banner',
  bedroll: 'artisan',
  guest_bed: 'artisan',
  guest_bed_held: 'artisan',
  crate: 'artisan',
  resonance_pylon: 'pillar',
  bone_block: 'pillar',
  hollow_frame: 'pillar',
  rift_frame: 'pillar',
};

const SURFACE_MOUNT_KINDS: ReadonlySet<LandmarkKind> = new Set<LandmarkKind>([
  'crate',
  'bone_block',
  'hollow_frame',
  'rift_frame',
]);

const CALM_WIND: LandmarkWindState = { wx: 0.3, wz: 0.1, windSpeed: 0.3, intensity: 0.0 };
const STORM_WIND: LandmarkWindState = { wx: 8.5, wz: 3.5, windSpeed: 9.2, intensity: 1.0 };
const ZERO_WIND: LandmarkWindState = { wx: 0.0, wz: 0.0, windSpeed: 0.0, intensity: 0.0 };
const CROSS_STORM_WIND: LandmarkWindState = { wx: -3.5, wz: 8.5, windSpeed: 9.2, intensity: 1.0 };

class MockLandmarkWorld implements LandmarkWorldReader {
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

function makeDetectedLandmark(kind: LandmarkKind, x: number, y: number, z: number): DetectedLandmark {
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

function collectVisibleBannerShaders(root: THREE.Object3D): THREE.ShaderMaterial[] {
  const shaders: THREE.ShaderMaterial[] = [];
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, root)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (mat instanceof THREE.ShaderMaterial && 'uWindStrength' in mat.uniforms && 'uTime' in mat.uniforms) {
        shaders.push(mat);
      }
    }
  });
  return shaders;
}

function assertBannerShaderContract(mat: THREE.ShaderMaterial, label: string): void {
  assert.equal(mat.blending, THREE.NormalBlending, `${label}: banner ShaderMaterial must use NormalBlending`);
  assert.equal(mat.side, THREE.DoubleSide, `${label}: banner ShaderMaterial must use DoubleSide`);

  assert.ok(
    typeof mat.uniforms.uTime?.value === 'number' && Number.isFinite(mat.uniforms.uTime.value),
    `${label}: banner ShaderMaterial must expose finite numeric uTime uniform`,
  );
  assert.ok(
    typeof mat.uniforms.uWindStrength?.value === 'number' && Number.isFinite(mat.uniforms.uWindStrength.value),
    `${label}: banner ShaderMaterial must expose finite numeric uWindStrength uniform`,
  );

  const vs = mat.vertexShader;
  const fsSrc = mat.fragmentShader;
  assert.ok(/\buTime\b/.test(vs), `${label}: banner vertexShader must reference uTime`);
  assert.ok(/\buWindStrength\b/.test(vs), `${label}: banner vertexShader must reference uWindStrength`);
  assert.ok(/\b(?:sin|cos)\s*\(/.test(vs), `${label}: banner vertexShader must perform trigonometric wave displacement`);
  assert.ok(
    /vec3\s*\(\s*1\.80*\s*\)/.test(fsSrc),
    `${label}: banner fragmentShader must include vec3(1.8) HDR clamp`,
  );
  assert.ok(
    /\b(?:min|clamp)\s*\(/.test(fsSrc),
    `${label}: banner fragmentShader must clamp/min color output to vec3(1.8)`,
  );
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
          } else if (val instanceof THREE.Vector2) {
            uniforms.push(val.x, val.y);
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

function themeColorVector(kind: LandmarkKind): number[] {
  const theme = LANDMARK_THEMES[kind];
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

function measureKindSilhouette(kind: LandmarkKind): SilhouetteMetrics {
  const item = makeDetectedLandmark(kind, 0, 64, 0);
  const view = new LandmarkPropsView(undefined, { maxPerCategory: 2, maxTotal: 4, maxDistance: 32 });
  view.setLandmarks([item], 0);
  view.update(1 / 60, 0.35, null, 0.5, 64.5, 5.5, 0, ZERO_WIND);
  view.root.updateMatrixWorld(true);

  assert.equal(view.visibleCount, 1, `${kind}: single landmark item must be visible for silhouette measurement`);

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

interface BannerWindMetrics {
  avgWindStrength: number;
  maxWindStrength: number;
  peakRotDiffFromZero: number;
  oscillationSpan: number;
  lastRotations: Array<[number, number, number]>;
}

function measureBannerWindMetrics(kind: LandmarkKind, wind: LandmarkWindState): BannerWindMetrics {
  const item = makeDetectedLandmark(kind, 2, 64, 2);
  const viewZero = new LandmarkPropsView(undefined, { maxPerCategory: 2, maxTotal: 4, maxDistance: 32 });
  const viewWind = new LandmarkPropsView(undefined, { maxPerCategory: 2, maxTotal: 4, maxDistance: 32 });
  viewZero.setLandmarks([item], 0);
  viewWind.setLandmarks([item], 0);

  const collectRotations = (root: THREE.Object3D): Array<[number, number, number]> => {
    const out: Array<[number, number, number]> = [];
    root.traverse((obj) => {
      if (obj === root || !isEffectivelyVisible(obj, root)) return;
      out.push([obj.rotation.x, obj.rotation.y, obj.rotation.z]);
    });
    return out;
  };

  // Warm up smoothed wind/sway state
  let t = 0;
  for (let i = 0; i < 20; i++) {
    t += 1 / 30;
    viewZero.update(1 / 30, t, null, 2.5, 64.5, 7.5, 0, ZERO_WIND);
    viewWind.update(1 / 30, t, null, 2.5, 64.5, 7.5, 0, wind);
  }

  let peakRotDiffFromZero = 0;
  let windStrengthSum = 0;
  let windStrengthSamples = 0;
  let maxWindStrength = 0;
  let minRx: number[] | null = null;
  let maxRx: number[] | null = null;
  let minRy: number[] | null = null;
  let maxRy: number[] | null = null;
  let minRz: number[] | null = null;
  let maxRz: number[] | null = null;
  let lastRotations: Array<[number, number, number]> = [];

  for (let step = 0; step < 36; step++) {
    t += 1 / 15;
    viewZero.update(1 / 15, t, null, 2.5, 64.5, 7.5, 0, ZERO_WIND);
    viewWind.update(1 / 15, t, null, 2.5, 64.5, 7.5, 0, wind);

    assertAllTransformsFinite(viewWind.root, `${kind}_banner_wind_step_${step}`);

    const shaders = collectVisibleBannerShaders(viewWind.root);
    assert.ok(shaders.length >= 1, `${kind}: expected at least 1 visible banner ShaderMaterial`);
    for (const sh of shaders) {
      const ws = sh.uniforms.uWindStrength.value as number;
      assert.ok(Number.isFinite(ws) && ws >= 0, `${kind}: uWindStrength must be finite and >= 0 (got ${ws})`);
      windStrengthSum += ws;
      windStrengthSamples++;
      if (ws > maxWindStrength) maxWindStrength = ws;
    }

    const rZero = collectRotations(viewZero.root);
    const rWind = collectRotations(viewWind.root);
    lastRotations = rWind;
    const n = Math.min(rZero.length, rWind.length);

    if (!minRx || minRx.length !== n) {
      minRx = new Array(n).fill(Infinity);
      maxRx = new Array(n).fill(-Infinity);
      minRy = new Array(n).fill(Infinity);
      maxRy = new Array(n).fill(-Infinity);
      minRz = new Array(n).fill(Infinity);
      maxRz = new Array(n).fill(-Infinity);
    }

    let stepDiff = 0;
    for (let i = 0; i < n; i++) {
      const [zx, zy, zz] = rZero[i];
      const [wx, wy, wz] = rWind[i];
      stepDiff = Math.max(stepDiff, Math.hypot(wx - zx, wy - zy, wz - zz));
      if (wx < minRx[i]) minRx[i] = wx;
      if (wx > maxRx![i]) maxRx![i] = wx;
      if (wy < minRy![i]) minRy![i] = wy;
      if (wy > maxRy![i]) maxRy![i] = wy;
      if (wz < minRz![i]) minRz![i] = wz;
      if (wz > maxRz![i]) maxRz![i] = wz;
    }
    if (stepDiff > peakRotDiffFromZero) peakRotDiffFromZero = stepDiff;
  }

  let oscillationSpan = 0;
  if (minRx && maxRx && minRy && maxRy && minRz && maxRz) {
    for (let i = 0; i < minRx.length; i++) {
      const span = Math.hypot(maxRx[i] - minRx[i], maxRy[i] - minRy[i], maxRz[i] - minRz[i]);
      if (span > oscillationSpan) oscillationSpan = span;
    }
  }

  viewZero.dispose();
  viewWind.dispose();

  return {
    avgWindStrength: windStrengthSamples > 0 ? windStrengthSum / windStrengthSamples : 0,
    maxWindStrength,
    peakRotDiffFromZero,
    oscillationSpan,
    lastRotations,
  };
}

// ----------------------------------------------------------------------------
// 1. Static Source & 3D Craft Audit (`src/render/landmarkPropsView.ts`)
// ----------------------------------------------------------------------------

test('LandmarkPropsView enforces zero BoxGeometry, NormalBlending only, finite sculpted geometry across all 12 kinds, clamped HDR <= 1.8, and waving banner ShaderMaterial', () => {
  const src = fs.readFileSync(LANDMARK_VIEW_SRC, 'utf8');
  assert.equal(/\bBoxGeometry\b/.test(src), false, 'src/render/landmarkPropsView.ts must contain ZERO BoxGeometry');
  assert.equal(/\bBoxBufferGeometry\b/.test(src), false, 'src/render/landmarkPropsView.ts must contain ZERO BoxBufferGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(src), false, 'src/render/landmarkPropsView.ts must contain ZERO AdditiveBlending');

  assert.ok(
    Number.isFinite(LANDMARK_MAX_HDR) && LANDMARK_MAX_HDR > 0 && LANDMARK_MAX_HDR <= MAX_PALETTE_HDR,
    `LANDMARK_MAX_HDR must be <= ${MAX_PALETTE_HDR} (got ${LANDMARK_MAX_HDR})`,
  );

  assert.equal(
    LANDMARK_KEYS.length,
    ALL_EXPECTED_KINDS.length,
    `LANDMARK_KEYS must contain all ${ALL_EXPECTED_KINDS.length} landmark kinds`,
  );
  assert.deepEqual(
    [...LANDMARK_KEYS].sort(),
    [...ALL_EXPECTED_KINDS].sort(),
    'LANDMARK_KEYS must match the exact 12 LandmarkKind entries',
  );

  for (const kind of LANDMARK_KEYS) {
    const theme = LANDMARK_THEMES[kind];
    assert.ok(theme, `LANDMARK_THEMES.${kind} must exist`);
    assert.equal(theme.kind, kind, `LANDMARK_THEMES.${kind}.kind must match key`);
    assert.equal(theme.category, EXPECTED_CATEGORY[kind], `LANDMARK_THEMES.${kind}.category must match expected category`);
    assert.ok(typeof theme.label === 'string' && theme.label.length > 0, `LANDMARK_THEMES.${kind}.label must be non-empty`);
    assert.ok(Number.isFinite(theme.windFactor) && theme.windFactor >= 0, `LANDMARK_THEMES.${kind}.windFactor must be finite and >= 0`);

    for (const [field, rgb] of [
      ['baseRgb', theme.baseRgb],
      ['rimRgb', theme.rimRgb],
      ['accentBase', theme.accentBase],
      ['accentRim', theme.accentRim],
      ['glowHdr', theme.glowHdr],
    ] as const) {
      assert.equal(rgb.length, 3, `LANDMARK_THEMES.${kind}.${field} must have 3 RGB channels`);
      for (let c = 0; c < 3; c++) {
        assert.ok(
          Number.isFinite(rgb[c]) && rgb[c] >= 0 && rgb[c] <= MAX_PALETTE_HDR,
          `LANDMARK_THEMES.${kind}.${field}[${c}] (${rgb[c]}) must be strictly in [0, ${MAX_PALETTE_HDR}]`,
        );
      }
    }
  }

  // Instantiate LandmarkPropsView with all 12 kinds active simultaneously
  const scene = new THREE.Scene();
  const view = new LandmarkPropsView(scene, {
    maxPerCategory: 6,
    maxTotal: 16,
    maxDistance: 80,
  });
  assert.equal(scene.children.includes(view.root), true, 'LandmarkPropsView must attach root to provided scene');

  const allItems: DetectedLandmark[] = ALL_EXPECTED_KINDS.map((kind, idx) =>
    makeDetectedLandmark(kind, (idx % 4) * 4, 64, Math.floor(idx / 4) * 4),
  );
  view.setLandmarks(allItems, 0);

  for (let i = 0; i < 6; i++) {
    view.update(1 / 60, 0.25 + i / 60, null, 6.5, 64.5, 4.5, 0, CALM_WIND);
  }
  assert.equal(view.activeCount, 12, 'all 12 landmark kinds must be active');
  assert.equal(view.visibleCount, 12, 'all 12 landmark kinds must be visible within maxDistance');

  const calmStats = assertCraftStandards(view.root, 'landmarkPropsView_all_12_calm');
  assert.ok(calmStats.visibleMeshes >= 24, `12 active sculpted landmarks must render >= 24 meshes (got ${calmStats.visibleMeshes})`);
  assert.ok(calmStats.visibleVertices >= 12 * 48, `12 active landmarks must render rich sculpted geometry (got ${calmStats.visibleVertices} verts)`);

  // Verify banner ShaderMaterials in combined scene
  const bannerShaders = collectVisibleBannerShaders(view.root);
  assert.ok(
    bannerShaders.length >= 2,
    `expected >= 2 visible banner ShaderMaterials for ward_turret + brood_nest (got ${bannerShaders.length})`,
  );
  for (let i = 0; i < bannerShaders.length; i++) {
    assertBannerShaderContract(bannerShaders[i], `combined_banner_shader_${i}`);
  }

  // Also audit under storm wind to ensure dynamic boosts never exceed HDR caps
  for (let i = 0; i < 10; i++) {
    view.update(1 / 30, 1.0 + i / 30, null, 6.5, 64.5, 4.5, 0, STORM_WIND);
  }
  assertCraftStandards(view.root, 'landmarkPropsView_all_12_storm');
  assertAllTransformsFinite(view.root, 'landmarkPropsView_all_12_storm');

  view.dispose();
  assert.equal(scene.children.includes(view.root), false, 'dispose() must detach LandmarkPropsView.root from scene');

  // Individually confirm both banner kinds emit compliant waving ShaderMaterials
  for (const bannerKind of ['ward_turret', 'brood_nest'] as const) {
    const bv = new LandmarkPropsView(undefined, { maxPerCategory: 2, maxTotal: 4, maxDistance: 32 });
    bv.setLandmarks([makeDetectedLandmark(bannerKind, 0, 64, 0)], 0);
    bv.update(1 / 60, 0.4, null, 0.5, 64.5, 5.5, 0, CALM_WIND);
    const shaders = collectVisibleBannerShaders(bv.root);
    assert.ok(shaders.length >= 1, `${bannerKind}: must render at least 1 waving banner ShaderMaterial`);
    for (let i = 0; i < shaders.length; i++) {
      assertBannerShaderContract(shaders[i], `${bannerKind}_shader_${i}`);
    }
    bv.dispose();
  }
});

// ----------------------------------------------------------------------------
// 2. Block ID Mapping, Category Classification & Exposed-Top Scanner
// ----------------------------------------------------------------------------

test('LANDMARK_BLOCK_IDS, landmarkKindFromBlockId, landmarkCategoryOf, and scanNearbyLandmarks obey exposed-top & nearest-first rules', () => {
  // 2a. Exact block ID parity with src/data/blocks.ts
  for (const kind of LANDMARK_KEYS) {
    const expectedId = B[kind];
    assert.ok(
      typeof expectedId === 'number' && Number.isInteger(expectedId) && expectedId > 0,
      `B.${kind} must be a positive block ID`,
    );
    assert.equal(
      LANDMARK_BLOCK_IDS[kind],
      expectedId,
      `LANDMARK_BLOCK_IDS.${kind} must equal B.${kind} (${expectedId})`,
    );
    assert.equal(
      landmarkKindFromBlockId(expectedId),
      kind,
      `landmarkKindFromBlockId(B.${kind}) must return '${kind}'`,
    );
    assert.equal(
      landmarkCategoryOf(kind),
      EXPECTED_CATEGORY[kind],
      `landmarkCategoryOf('${kind}') must return '${EXPECTED_CATEGORY[kind]}'`,
    );
  }

  // 2b. Non-landmark and invalid block IDs return null
  for (const nonLandmarkId of [0, B.stone, B.chest, B.altar1, B.lantern, -1, 999999, Number.NaN]) {
    assert.equal(
      landmarkKindFromBlockId(nonLandmarkId),
      null,
      `landmarkKindFromBlockId(${String(nonLandmarkId)}) must return null`,
    );
  }

  // 2c. Exposed-top rule for surfaceMount landmarks & ground-seated placement
  const world = new MockLandmarkWorld();

  // Buried full-cube surfaceMount blocks (covered by B.stone at y+1) -> MUST be skipped
  world.setBlock(-2, 64, 0, B.bone_block);
  world.setBlock(-2, 65, 0, B.stone);
  world.setBlock(-3, 64, 0, B.hollow_frame);
  world.setBlock(-3, 65, 0, B.stone);
  world.setBlock(-4, 64, 0, B.crate);
  world.setBlock(-4, 65, 0, B.stone);

  // Exposed surfaceMount blocks (air=0 at y+1) -> MUST be detected at cy = y + 1.0
  world.setBlock(4, 64, 0, B.bone_block);
  world.setBlock(5, 64, 0, B.hollow_frame);
  world.setBlock(6, 64, 0, B.crate);

  // Ground-seated landmarks -> MUST be detected at cy = y with surfaceMount = false
  world.setBlock(1, 64, 0, B.great_fire);
  world.setBlock(2, 64, 0, B.bedroll);
  world.setBlock(3, 64, 0, B.guest_bed);

  // Banner category representative (exposed) so all 4 categories are present
  world.setBlock(7, 64, 0, B.ward_turret);

  const scanned = scanNearbyLandmarks(world, 0.5, 64.5, 0.5, 24, 10, 3);
  assert.equal(scanned.length, 7, `expected 7 exposed landmarks (3 buried skipped), got ${scanned.length}`);

  // Buried blocks must not appear
  for (const [bx, kindName] of [[-2, 'bone_block'], [-3, 'hollow_frame'], [-4, 'crate']] as const) {
    assert.equal(
      scanned.some((item) => item.x === bx && item.y === 64 && item.z === 0),
      false,
      `buried ${kindName} with B.stone at y+1 must be skipped by scanNearbyLandmarks`,
    );
  }

  // Exposed surfaceMount blocks must appear at cy = y + 1.0
  for (const [ex, kind] of [[4, 'bone_block'], [5, 'hollow_frame'], [6, 'crate']] as const) {
    const found = scanned.find((item) => item.kind === kind && item.x === ex);
    assert.ok(found, `exposed ${kind} with air at y+1 must be detected`);
    assert.equal(found.surfaceMount, true, `exposed ${kind} must set surfaceMount = true`);
    assert.ok(Math.abs(found.cx - (ex + 0.5)) < 1e-6, `${kind}: cx must be x + 0.5 (got ${found.cx})`);
    assert.ok(Math.abs(found.cy - 65.0) < 1e-6, `${kind}: cy must be y + 1.0 (got ${found.cy})`);
    assert.ok(Math.abs(found.cz - 0.5) < 1e-6, `${kind}: cz must be z + 0.5 (got ${found.cz})`);
  }

  // Ground-seated blocks must appear at cy = y with surfaceMount = false
  for (const [gx, kind] of [[1, 'great_fire'], [2, 'bedroll'], [3, 'guest_bed']] as const) {
    const found = scanned.find((item) => item.kind === kind && item.x === gx);
    assert.ok(found, `ground-seated ${kind} must be detected`);
    assert.equal(found.surfaceMount, false, `ground-seated ${kind} must set surfaceMount = false`);
    assert.ok(Math.abs(found.cx - (gx + 0.5)) < 1e-6, `${kind}: cx must be x + 0.5 (got ${found.cx})`);
    assert.ok(Math.abs(found.cy - 64.0) < 1e-6, `${kind}: cy must be y (got ${found.cy})`);
    assert.ok(Math.abs(found.cz - 0.5) < 1e-6, `${kind}: cz must be z + 0.5 (got ${found.cz})`);
  }

  // All 4 categories detected
  const foundCategories = new Set(scanned.map((item) => item.category));
  assert.deepEqual(
    [...foundCategories].sort(),
    ['artisan', 'banner', 'campfire', 'pillar'],
    'scanNearbyLandmarks must detect all 4 landmark categories',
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
      `scanNearbyLandmarks must sort nearest-first (idx ${i - 1} distSq=${dPrev.toFixed(2)} > idx ${i} distSq=${dCurr.toFixed(2)})`,
    );
  }
  assert.deepEqual(
    scanned.map((item) => item.kind),
    ['great_fire', 'bedroll', 'guest_bed', 'bone_block', 'hollow_frame', 'crate', 'ward_turret'],
    'expected nearest-first landmark kind order from (0.5, 64.5, 0.5)',
  );

  // 2d. maxItems cap retains nearest landmarks only
  const crowdWorld = new MockLandmarkWorld();
  for (let x = 1; x <= 10; x++) {
    crowdWorld.setBlock(x, 64, 0, x % 2 === 0 ? B.bedroll : B.great_fire);
  }
  const capped = scanNearbyLandmarks(crowdWorld, 0.5, 64.5, 0.5, 4, 12, 2);
  assert.equal(capped.length, 4, 'scanNearbyLandmarks must enforce maxItems cap');
  assert.deepEqual(
    capped.map((item) => item.x),
    [1, 2, 3, 4],
    'maxItems cap must retain the 4 closest landmarks',
  );
});

// ----------------------------------------------------------------------------
// 3. Distinct Category Silhouettes & Palettes
// ----------------------------------------------------------------------------

test('LandmarkPropsView produces distinct sculpted 3D silhouettes and palettes across all 4 categories and hero kinds', () => {
  // 3a. All 4 category representatives must have completely distinct 3D geometry silhouettes
  const categoryReps: readonly LandmarkKind[] = ['great_fire', 'ward_turret', 'bedroll', 'resonance_pylon'];
  const catMetrics = new Map<LandmarkKind, SilhouetteMetrics>();
  const catSigs = new Map<string, LandmarkKind[]>();

  for (const kind of categoryReps) {
    const m = measureKindSilhouette(kind);
    catMetrics.set(kind, m);
    assert.ok(m.meshCount >= 2, `${kind}: sculpted category landmark should have >= 2 meshes (got ${m.meshCount})`);
    assert.ok(m.totalVertices >= 36, `${kind}: sculpted category landmark must have >= 36 vertices (got ${m.totalVertices})`);
    assert.ok(
      m.size.x > 0.12 && m.size.y > 0.12 && m.size.z > 0.12,
      `${kind}: sculpted landmark must have substantial 3D bounding volume (got ${m.size.x.toFixed(2)}x${m.size.y.toFixed(2)}x${m.size.z.toFixed(2)})`,
    );
    const bucket = catSigs.get(m.geomSig) ?? [];
    bucket.push(kind);
    catSigs.set(m.geomSig, bucket);
  }

  assert.equal(
    catSigs.size,
    categoryReps.length,
    `all 4 landmark categories must have distinct sculpted 3D silhouettes (duplicates: ${
      [...catSigs.values()].filter((g) => g.length > 1).map((g) => g.join('+')).join('; ')
    })`,
  );

  // 3b. All 11 hero kinds (+ guest_bed_held) must have rich 3D geometry & distinct silhouettes/palettes
  const heroKinds: readonly LandmarkKind[] = [
    'great_fire',
    'ash_mine',
    'ward_turret',
    'brood_nest',
    'bedroll',
    'guest_bed',
    'crate',
    'resonance_pylon',
    'bone_block',
    'hollow_frame',
    'rift_frame',
  ];
  const allMetrics = new Map<LandmarkKind, SilhouetteMetrics>();
  const heroSigSet = new Set<string>();

  for (const kind of ALL_EXPECTED_KINDS) {
    const m = catMetrics.get(kind) ?? measureKindSilhouette(kind);
    allMetrics.set(kind, m);
    assert.ok(m.meshCount >= 2, `${kind}: sculpted landmark must have >= 2 meshes (got ${m.meshCount})`);
    assert.ok(m.totalVertices >= 36, `${kind}: sculpted landmark must have >= 36 vertices (got ${m.totalVertices})`);
    assert.ok(
      m.size.x > 0.10 && m.size.y > 0.08 && m.size.z > 0.10,
      `${kind}: sculpted landmark must have non-degenerate 3D volume (got ${m.size.x.toFixed(2)}x${m.size.y.toFixed(2)}x${m.size.z.toFixed(2)})`,
    );
  }

  for (const kind of heroKinds) {
    heroSigSet.add(allMetrics.get(kind)!.geomSig);
  }
  assert.ok(
    heroSigSet.size >= 8,
    `expected >= 8 distinct 3D geometry silhouettes across the 11 hero landmark kinds (got ${heroSigSet.size})`,
  );

  // Cross-category pairs must always have distinct 3D silhouettes
  for (let i = 0; i < heroKinds.length; i++) {
    for (let j = i + 1; j < heroKinds.length; j++) {
      const a = heroKinds[i];
      const b = heroKinds[j];
      const sameGeom = allMetrics.get(a)!.geomSig === allMetrics.get(b)!.geomSig;
      if (EXPECTED_CATEGORY[a] !== EXPECTED_CATEGORY[b]) {
        assert.equal(
          sameGeom,
          false,
          `cross-category hero landmarks ${a} (${EXPECTED_CATEGORY[a]}) and ${b} (${EXPECTED_CATEGORY[b]}) must have distinct 3D silhouettes`,
        );
      } else {
        const paletteDist = vecDist(themeColorVector(a), themeColorVector(b));
        assert.ok(
          !sameGeom || paletteDist > 0.18,
          `hero landmarks ${a} and ${b} must differ in 3D silhouette or palette (sameGeom=${sameGeom}, paletteDist=${paletteDist.toFixed(3)})`,
        );
      }
    }
  }

  // Sibling sets within each category must have distinct palettes
  for (const group of [
    ['great_fire', 'ash_mine'],
    ['ward_turret', 'brood_nest'],
    ['bedroll', 'guest_bed', 'crate'],
    ['resonance_pylon', 'bone_block', 'hollow_frame', 'rift_frame'],
  ] as const) {
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        const dist = vecDist(themeColorVector(group[i]), themeColorVector(group[j]));
        assert.ok(
          dist > 0.12,
          `LANDMARK_THEMES.${group[i]} and ${group[j]} must have distinct palettes (dist=${dist.toFixed(4)})`,
        );
      }
    }
  }

  // guest_bed vs guest_bed_held must differ visibly in silhouette and/or palette (e.g. lit lantern/warm tint)
  const bedSameGeom = allMetrics.get('guest_bed')!.geomSig === allMetrics.get('guest_bed_held')!.geomSig;
  const bedPaletteDist = vecDist(themeColorVector('guest_bed'), themeColorVector('guest_bed_held'));
  assert.ok(
    !bedSameGeom || bedPaletteDist > 0.08,
    `guest_bed and guest_bed_held must differ visually in geometry or palette (sameGeom=${bedSameGeom}, paletteDist=${bedPaletteDist.toFixed(4)})`,
  );
});

// ----------------------------------------------------------------------------
// 4. Wind-Wave Banner Sway, Campfire Flame/Ember Animation & Pillar Sigil Pulse
// ----------------------------------------------------------------------------

test('LandmarkPropsView animates campfire flames/embers, banners, guest-bed canopy/lantern, and pillar sigils smoothly and responds to storm wind without NaNs', () => {
  // 4a. Combined multi-kind scene animates smoothly between t=0.2 and t=1.6
  const animatedKinds: readonly LandmarkKind[] = [
    'great_fire',
    'ash_mine',
    'ward_turret',
    'brood_nest',
    'guest_bed',
    'guest_bed_held',
    'resonance_pylon',
    'hollow_frame',
    'rift_frame',
  ];
  const combinedView = new LandmarkPropsView(undefined, { maxPerCategory: 6, maxTotal: 16, maxDistance: 64 });
  combinedView.setLandmarks(
    animatedKinds.map((kind, i) => makeDetectedLandmark(kind, i * 3, 64, 0)),
    0,
  );
  combinedView.update(1 / 60, 0.2, null, 12, 64.5, 6, 0, CALM_WIND);
  const snapEarly = captureVisibleSnapshot(combinedView.root);
  assertAllTransformsFinite(combinedView.root, 'landmark_anim_t0_2');

  for (let i = 1; i <= 28; i++) {
    combinedView.update(0.05, 0.2 + i * 0.05, null, 12, 64.5, 6, 0, CALM_WIND);
  }
  const snapLate = captureVisibleSnapshot(combinedView.root);
  assertAllTransformsFinite(combinedView.root, 'landmark_anim_t1_6');

  const combinedDelta = snapshotDiff(snapEarly, snapLate);
  assert.ok(
    combinedDelta > 0.05,
    `combined landmark scene must animate measurably from t=0.2 to t=1.6 (delta=${combinedDelta.toFixed(4)})`,
  );
  combinedView.dispose();

  // 4b. Individual category animation checks between t=0.2 and t=1.6
  for (const kind of [
    'great_fire',
    'ash_mine',
    'ward_turret',
    'brood_nest',
    'guest_bed',
    'guest_bed_held',
    'resonance_pylon',
    'hollow_frame',
    'rift_frame',
  ] as const) {
    const v = new LandmarkPropsView(undefined, { maxPerCategory: 2, maxTotal: 4, maxDistance: 32 });
    v.setLandmarks([makeDetectedLandmark(kind, 0, 64, 0)], 0);
    v.update(1 / 60, 0.2, null, 0.5, 64.5, 5.5, 0, CALM_WIND);
    const s1 = captureVisibleSnapshot(v.root);
    const shadersEarly = collectVisibleBannerShaders(v.root);
    const uTimeEarly = shadersEarly.length > 0 ? (shadersEarly[0].uniforms.uTime.value as number) : null;

    for (let i = 1; i <= 28; i++) {
      v.update(0.05, 0.2 + i * 0.05, null, 0.5, 64.5, 5.5, 0, CALM_WIND);
    }
    const s2 = captureVisibleSnapshot(v.root);
    const shadersLate = collectVisibleBannerShaders(v.root);
    const uTimeLate = shadersLate.length > 0 ? (shadersLate[0].uniforms.uTime.value as number) : null;

    const delta = snapshotDiff(s1, s2);
    assert.ok(
      delta > 0.005,
      `${kind}: expected smooth live animation between t=0.2 and t=1.6 (delta=${delta.toFixed(5)})`,
    );
    if (uTimeEarly !== null && uTimeLate !== null) {
      assert.ok(
        uTimeLate > uTimeEarly + 0.5,
        `${kind}: banner shader uTime must advance smoothly (early=${uTimeEarly.toFixed(3)}, late=${uTimeLate.toFixed(3)})`,
      );
    }
    assertAllTransformsFinite(v.root, `${kind}_anim`);
    v.dispose();
  }

  // 4c. Calm wind vs storm wind on ward_turret and brood_nest banners
  for (const bannerKind of ['ward_turret', 'brood_nest'] as const) {
    const calm = measureBannerWindMetrics(bannerKind, CALM_WIND);
    const storm = measureBannerWindMetrics(bannerKind, STORM_WIND);
    const crossStorm = measureBannerWindMetrics(bannerKind, CROSS_STORM_WIND);

    assert.ok(
      storm.avgWindStrength > calm.avgWindStrength * 1.3 && storm.avgWindStrength > calm.avgWindStrength + 0.1,
      `${bannerKind}: storm wind must cleanly increase banner shader uWindStrength (storm=${storm.avgWindStrength.toFixed(4)} vs calm=${calm.avgWindStrength.toFixed(4)})`,
    );
    assert.ok(
      storm.maxWindStrength < 20,
      `${bannerKind}: storm uWindStrength must stay bounded (got ${storm.maxWindStrength.toFixed(4)})`,
    );

    const calmMotion = calm.peakRotDiffFromZero + calm.oscillationSpan;
    const stormMotion = storm.peakRotDiffFromZero + storm.oscillationSpan;
    let directionDelta = 0;
    const n = Math.min(storm.lastRotations.length, crossStorm.lastRotations.length);
    for (let i = 0; i < n; i++) {
      const [sx, sy, sz] = storm.lastRotations[i];
      const [cx, cy, cz] = crossStorm.lastRotations[i];
      directionDelta = Math.max(directionDelta, Math.hypot(sx - cx, sy - cy, sz - cz));
    }

    assert.ok(
      stormMotion > calmMotion + 0.015 || directionDelta > 0.05,
      `${bannerKind}: banner orientation/sway must respond measurably to storm wind & wind direction (stormMotion=${stormMotion.toFixed(4)}, calmMotion=${calmMotion.toFixed(4)}, dirDelta=${directionDelta.toFixed(4)})`,
    );
    assert.ok(
      storm.peakRotDiffFromZero < Math.PI * 2.5,
      `${bannerKind}: banner wind orientation/sway must remain finite and bounded (rotDiff=${storm.peakRotDiffFromZero.toFixed(4)})`,
    );
  }
});

// ----------------------------------------------------------------------------
// 5. Throttled Scanning, Dimension Switch Clear, Distance Culling, Budget & Disposal
// ----------------------------------------------------------------------------

test('LandmarkPropsView throttles scans, clears on dimension switch, culls by maxDistance, meets 120-frame budget, survives NaN/negative dt, and disposes idempotently', () => {
  const scene = new THREE.Scene();
  const worldDim0 = new MockLandmarkWorld();
  worldDim0.setBlock(12, 64, 10, B.great_fire);
  worldDim0.setBlock(13, 64, 10, B.ward_turret);
  worldDim0.setBlock(14, 64, 10, B.bedroll);
  worldDim0.setBlock(15, 64, 10, B.resonance_pylon);
  const emptyWorldDim1 = new MockLandmarkWorld();

  const view = new LandmarkPropsView(scene, {
    maxPerCategory: 6,
    maxTotal: 16,
    scanRadius: 8,
    scanYRadius: 2,
    scanInterval: 0.5,
    maxDistance: 12,
  });

  // 5a. Initial update scans world and populates active/visible landmarks
  view.update(0.05, 0.05, worldDim0, 10, 64, 10, 0, CALM_WIND);
  const readsAfterInitial = worldDim0.readCount;
  assert.ok(readsAfterInitial > 0, 'initial LandmarkPropsView.update must scan world');
  assert.equal(view.activeCount, 4, 'expected 4 scanned landmarks in dim 0');
  assert.equal(view.visibleCount, 4, 'all 4 nearby landmarks must be visible');
  assert.equal(view.getActiveLandmarks().length, 4);

  // 5b. Stationary frames within scanInterval throttle world scanning
  view.update(0.05, 0.10, worldDim0, 10, 64, 10, 0, CALM_WIND);
  view.update(0.05, 0.15, worldDim0, 10, 64, 10, 0, CALM_WIND);
  view.update(0.05, 0.20, worldDim0, 10, 64, 10, 0, CALM_WIND);
  view.update(0.05, 0.25, worldDim0, 10, 64, 10, 0, CALM_WIND);
  assert.equal(
    worldDim0.readCount,
    readsAfterInitial,
    'stationary frames within scanInterval must throttle LandmarkPropsView world scans',
  );

  // 5c. Crossing scanInterval triggers a fresh scan
  for (let step = 1; step <= 10; step++) {
    view.update(0.05, 0.25 + step * 0.05, worldDim0, 10, 64, 10, 0, CALM_WIND);
  }
  assert.ok(
    worldDim0.readCount > readsAfterInitial,
    'crossing scanInterval must trigger a fresh LandmarkPropsView world scan',
  );

  // 5d. Dimension switch immediately clears previous landmarks and rescans new world
  view.update(0.016, 0.80, emptyWorldDim1, 10, 64, 10, 1, CALM_WIND);
  assert.ok(emptyWorldDim1.readCount > 0, 'dimension switch must immediately scan the new dimension');
  assert.equal(view.activeCount, 0, 'dimension switch to empty world must clear old landmarks');
  assert.equal(view.visibleCount, 0);
  assert.equal(view.getActiveLandmarks().length, 0);

  // 5e. maxDistance culls distant items while preserving activeCount
  const nearItem = makeDetectedLandmark('great_fire', 0, 64, 0);
  const farItem = makeDetectedLandmark('resonance_pylon', 30, 64, 0);
  view.setLandmarks([nearItem, farItem], 1);
  view.update(0.016, 0.85, null, 1.5, 64.5, 0.5, 1, CALM_WIND);
  assert.equal(view.activeCount, 2, 'activeCount should include both configured landmarks');
  assert.equal(view.visibleCount, 1, 'maxDistance=12 must cull far item at x=30 while showing near item at x=0');

  // Move player to midpoint (dist ~15 from both > maxDistance=12) -> both culled
  view.update(0.016, 0.90, null, 15.5, 64.5, 0.5, 1, CALM_WIND);
  assert.equal(view.visibleCount, 0, 'both landmarks beyond maxDistance=12 must be culled');

  // Move player near far item -> far item becomes visible
  view.update(0.016, 0.95, null, 29.5, 64.5, 0.5, 1, CALM_WIND);
  assert.equal(view.visibleCount, 1, 'far landmark must become visible when player approaches within maxDistance');

  // 5f. clear() & idempotent dispose()
  view.clear();
  assert.equal(view.activeCount, 0, 'clear() must reset activeCount to 0');
  assert.equal(view.visibleCount, 0, 'clear() must reset visibleCount to 0');
  assert.equal(view.getActiveLandmarks().length, 0, 'clear() must empty getActiveLandmarks()');

  assert.doesNotThrow(() => view.dispose());
  assert.equal(scene.children.includes(view.root), false, 'dispose() must remove root from scene');
  assert.doesNotThrow(() => view.dispose(), 'second dispose() must be idempotent');
  assert.doesNotThrow(() => view.clear(), 'clear() after dispose() must be safe');
  assert.doesNotThrow(
    () => view.update(0.016, 1.0, worldDim0, 10, 64, 10, 0, CALM_WIND),
    'update() after dispose() must be safe',
  );

  // 5g. 120-frame budget with all 12 landmark kinds active + NaN / negative dt resilience
  const bench = new LandmarkPropsView(undefined, {
    maxPerCategory: 6,
    maxTotal: 16,
    maxDistance: 64,
  });
  const twelveLandmarks = ALL_EXPECTED_KINDS.map((kind, i) =>
    makeDetectedLandmark(kind, (i % 4) * 3, 64, Math.floor(i / 4) * 3),
  );
  bench.setLandmarks(twelveLandmarks, 0);

  for (let i = 0; i < 12; i++) {
    bench.update(1 / 60, i / 60, null, 4.5, 64.5, 3, 0, CALM_WIND);
  }
  assert.equal(bench.activeCount, 12);
  assert.equal(bench.visibleCount, 12);

  const frames = 120;
  const t0 = performance.now();
  for (let i = 0; i < frames; i++) {
    const gust: LandmarkWindState = {
      wx: 4.5 + Math.sin(i * 0.15) * 4.0,
      wz: 1.5 + Math.cos(i * 0.11) * 2.0,
      windSpeed: 5.0 + Math.sin(i * 0.15) * 4.0,
      intensity: 0.5 + 0.5 * Math.sin(i * 0.08),
    };
    bench.update(1 / 60, 1.0 + i / 60, null, 4.5 + Math.sin(i * 0.09) * 2, 64.5, 3, 0, gust);
  }
  const avgMs = (performance.now() - t0) / frames;
  assert.ok(
    avgMs < 3.0,
    `12-landmark LandmarkPropsView.update must stay within frame budget (got ${avgMs.toFixed(4)}ms/frame)`,
  );
  assertAllTransformsFinite(bench.root, 'landmarkPropsView_after_120_frames');

  // NaN / negative dt and null wind resilience
  assert.doesNotThrow(() => bench.update(Number.NaN, 5.0, null, 4.5, 64.5, 3, 0, STORM_WIND));
  assert.doesNotThrow(() => bench.update(-0.5, 5.1, null, 4.5, 64.5, 3, 0, STORM_WIND));
  assert.doesNotThrow(() => bench.update(1 / 60, 5.2, null, 4.5, 64.5, 3, 0, null));
  assertAllTransformsFinite(bench.root, 'landmarkPropsView_after_bad_dt');
  assertCraftStandards(bench.root, 'landmarkPropsView_after_bad_dt');
  bench.dispose();
});
