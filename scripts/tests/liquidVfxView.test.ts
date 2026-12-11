// Unit tests for Sculpted 3D Liquid VFX (`LiquidVfxView`) — Milestone A11:
// verifies strict zero-BoxGeometry, zero-AdditiveBlending (NormalBlending only),
// clamped HDR (LIQUID_VFX_MAX_HDR <= 1.8, every LIQUID_VFX_THEMES channel <= 1.8,
// coreDark <= 0.35, effective vertexColor*materialColor <= 1.85, HDR uniforms/emissives <= 1.805,
// fragment shader vec3(1.8) clamping), matching finite vertexColors/normals/positions (>= 12 verts),
// water/lava block predicates, exposed vertical waterfall / shoreline / lava-vent world scanning,
// distinct 3D silhouettes & palettes across all 3 kinds, waterfall height scaling, continuous
// time-driven animation (uTime, splashing droplets, breathing foam, swelling lava dome/plume/cinders),
// throttled world scanning, immediate dimension-switch clearing, distance culling, 120-frame
// zero-hitch budget with 18 active features, NaN/negative dt resilience, and idempotent disposal.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import { B } from '../../src/data/blocks';
import {
  LIQUID_VFX_KINDS,
  LIQUID_VFX_MAX_HDR,
  LIQUID_VFX_THEMES,
  LiquidVfxView,
  isLavaBlock,
  isWaterBlock,
  scanNearbyLiquidFeatures,
  type DetectedLiquidFeature,
  type LiquidVfxKind,
  type LiquidWorldReader,
} from '../../src/render/liquidVfxView';

const LIQUID_VFX_SRC = path.resolve(process.cwd(), 'src/render/liquidVfxView.ts');
const MAX_EFFECTIVE_HDR = 1.85;
const MAX_HDR_UNIFORM = 1.805;
const MAX_PALETTE_HDR = 1.8;
const MAX_CORE_DARK = 0.35;
const HDR_EPS = 1e-4;

const ALL_EXPECTED_KINDS: readonly LiquidVfxKind[] = ['waterfall', 'shoreline', 'lava_vent'];

class MockLiquidWorld implements LiquidWorldReader {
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

function makeFeature(
  kind: LiquidVfxKind,
  x: number,
  y: number,
  z: number,
  overrides: Partial<DetectedLiquidFeature> = {},
): DetectedLiquidFeature {
  const defaultCy =
    kind === 'shoreline'
      ? y + 14 / 16 + 0.018
      : kind === 'lava_vent'
        ? y + 14 / 16 + 0.02
        : y;
  return {
    key: `${kind}:${x},${y},${z}`,
    kind,
    x,
    y,
    z,
    cx: x + 0.5,
    cy: defaultCy,
    cz: z + 0.5,
    facingYaw: 0,
    height: kind === 'waterfall' ? 4 : 1,
    intensity: 1,
    ...overrides,
  };
}

function angularDiff(a: number, b: number): number {
  return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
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

function collectVisibleTimeShaders(root: THREE.Object3D): THREE.ShaderMaterial[] {
  const out: THREE.ShaderMaterial[] = [];
  const seen = new Set<THREE.ShaderMaterial>();
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, root)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (mat instanceof THREE.ShaderMaterial && 'uTime' in mat.uniforms && !seen.has(mat)) {
        seen.add(mat);
        out.push(mat);
      }
    }
  });
  return out;
}

interface VisibleSnapshot {
  visibleMeshCount: number;
  transforms: number[];
  meshWorldY: number[];
  meshWorldScales: number[];
  colors: number[];
  uTimes: number[];
  uniforms: number[];
}

function captureVisibleSnapshot(root: THREE.Object3D): VisibleSnapshot {
  root.updateMatrixWorld(true);
  let visibleMeshCount = 0;
  const transforms: number[] = [];
  const meshWorldY: number[] = [];
  const meshWorldScales: number[] = [];
  const colors: number[] = [];
  const uTimes: number[] = [];
  const uniforms: number[] = [];
  const tmpPos = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpScale = new THREE.Vector3();

  root.traverse((obj) => {
    if (obj === root || !isEffectivelyVisible(obj, root)) return;
    transforms.push(
      obj.position.x, obj.position.y, obj.position.z,
      obj.rotation.x, obj.rotation.y, obj.rotation.z,
      obj.scale.x, obj.scale.y, obj.scale.z,
    );
    if (!(obj instanceof THREE.Mesh)) return;
    visibleMeshCount++;
    obj.matrixWorld.decompose(tmpPos, tmpQuat, tmpScale);
    meshWorldY.push(tmpPos.y);
    meshWorldScales.push(tmpScale.x, tmpScale.y, tmpScale.z);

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
            if (uKey === 'uTime') uTimes.push(val);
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

  return { visibleMeshCount, transforms, meshWorldY, meshWorldScales, colors, uTimes, uniforms };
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

function themeColorVector(kind: LiquidVfxKind): number[] {
  const t = LIQUID_VFX_THEMES[kind];
  return [
    ...t.coreDark,
    ...t.primaryHdr,
    ...t.secondaryHdr,
    ...t.accentBase,
    ...t.accentRim,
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
  bbox: THREE.Box3;
  size: THREE.Vector3;
  geomSig: string;
}

function measureFeatureSilhouette(feature: DetectedLiquidFeature, t = 0.4): SilhouetteMetrics {
  const view = new LiquidVfxView(undefined, {
    maxWaterfalls: 4,
    maxShorelines: 4,
    maxLavaVents: 4,
    maxDistance: 48,
  });
  view.setFeatures([feature], 0);
  view.update(1 / 60, t, null, feature.cx, feature.cy + 1, feature.cz + 6, 0);
  view.root.updateMatrixWorld(true);

  assert.equal(view.visibleCount, 1, `${feature.kind}: single feature must be visible for silhouette measurement`);

  const sortedVerts: number[] = [];
  const bbox = new THREE.Box3();
  const tmpBox = new THREE.Box3();
  let totalVertices = 0;

  view.root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, view.root)) return;
    const pos = obj.geometry.attributes.position as THREE.BufferAttribute;
    sortedVerts.push(pos.count);
    totalVertices += pos.count;
    obj.geometry.computeBoundingBox();
    if (obj.geometry.boundingBox) {
      tmpBox.copy(obj.geometry.boundingBox).applyMatrix4(obj.matrixWorld);
      bbox.union(tmpBox);
    }
  });

  sortedVerts.sort((a, b) => a - b);
  const size = new THREE.Vector3();
  bbox.getSize(size);
  view.dispose();

  const geomSig = `m=${sortedVerts.length}|v=${totalVertices}|d=${sortedVerts.join(',')}|b=${size.x.toFixed(2)}x${size.y.toFixed(2)}x${size.z.toFixed(2)}`;
  return { meshCount: sortedVerts.length, totalVertices, sortedVerts, bbox, size, geomSig };
}

// ----------------------------------------------------------------------------
// 1. Static Source & 3D Craft Audit (`src/render/liquidVfxView.ts`)
// ----------------------------------------------------------------------------

test('LiquidVfxView enforces zero BoxGeometry, zero AdditiveBlending, clamped HDR <= 1.8 (coreDark <= 0.35), finite sculpted geometry, and vec3(1.8) fragment shader clamp', () => {
  const src = fs.readFileSync(LIQUID_VFX_SRC, 'utf8');
  assert.equal(/\bBoxGeometry\b/.test(src), false, 'src/render/liquidVfxView.ts must contain ZERO BoxGeometry');
  assert.equal(/\bBoxBufferGeometry\b/.test(src), false, 'src/render/liquidVfxView.ts must contain ZERO BoxBufferGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(src), false, 'src/render/liquidVfxView.ts must contain ZERO AdditiveBlending');

  assert.ok(
    Number.isFinite(LIQUID_VFX_MAX_HDR) && LIQUID_VFX_MAX_HDR > 0 && LIQUID_VFX_MAX_HDR <= MAX_PALETTE_HDR,
    `LIQUID_VFX_MAX_HDR must be in (0, ${MAX_PALETTE_HDR}] (got ${LIQUID_VFX_MAX_HDR})`,
  );

  assert.deepEqual(
    [...LIQUID_VFX_KINDS],
    [...ALL_EXPECTED_KINDS],
    'LIQUID_VFX_KINDS must contain waterfall, shoreline, and lava_vent',
  );

  for (const kind of LIQUID_VFX_KINDS) {
    const theme = LIQUID_VFX_THEMES[kind];
    assert.ok(theme, `LIQUID_VFX_THEMES.${kind} must exist`);
    assert.equal(theme.kind, kind, `LIQUID_VFX_THEMES.${kind}.kind must match key`);
    assert.ok(typeof theme.label === 'string' && theme.label.length > 0, `LIQUID_VFX_THEMES.${kind}.label must be non-empty`);

    assert.equal(theme.coreDark.length, 3, `LIQUID_VFX_THEMES.${kind}.coreDark must have 3 channels`);
    for (let c = 0; c < 3; c++) {
      assert.ok(
        Number.isFinite(theme.coreDark[c]) && theme.coreDark[c] >= 0 && theme.coreDark[c] <= MAX_CORE_DARK,
        `LIQUID_VFX_THEMES.${kind}.coreDark[${c}] (${theme.coreDark[c]}) must be in [0, ${MAX_CORE_DARK}]`,
      );
    }

    for (const [field, rgb] of [
      ['primaryHdr', theme.primaryHdr],
      ['secondaryHdr', theme.secondaryHdr],
      ['accentBase', theme.accentBase],
      ['accentRim', theme.accentRim],
    ] as const) {
      assert.equal(rgb.length, 3, `LIQUID_VFX_THEMES.${kind}.${field} must have 3 RGB channels`);
      for (let c = 0; c < 3; c++) {
        assert.ok(
          Number.isFinite(rgb[c]) && rgb[c] >= 0 && rgb[c] <= MAX_PALETTE_HDR,
          `LIQUID_VFX_THEMES.${kind}.${field}[${c}] (${rgb[c]}) must be strictly in [0, ${MAX_PALETTE_HDR}]`,
        );
      }
    }
  }

  const scene = new THREE.Scene();
  const view = new LiquidVfxView(scene, {
    maxWaterfalls: 4,
    maxShorelines: 4,
    maxLavaVents: 4,
    maxDistance: 64,
  });
  assert.equal(scene.children.includes(view.root), true, 'LiquidVfxView must attach root to provided scene');

  const features: DetectedLiquidFeature[] = [
    makeFeature('waterfall', 0, 10, 0, { height: 5, facingYaw: 0, intensity: 1 }),
    makeFeature('shoreline', 6, 10, 0, { facingYaw: 0, intensity: 1 }),
    makeFeature('lava_vent', -6, 10, 0, { facingYaw: 0, intensity: 1 }),
  ];
  view.setFeatures(features, 0);

  for (let i = 0; i < 6; i++) {
    view.update(1 / 60, 0.25 + i / 60, null, 0.5, 11.5, 6.5, 0);
  }
  assert.equal(view.activeCount, 3, 'all 3 liquid VFX kinds must be active');
  assert.equal(view.visibleCount, 3, 'all 3 liquid VFX kinds must be visible within maxDistance');

  const stats = assertCraftStandards(view.root, 'liquidVfxView_all_3_kinds');
  assert.ok(stats.visibleMeshes >= 6, `3 active sculpted liquid features must render >= 6 meshes (got ${stats.visibleMeshes})`);
  assert.ok(stats.visibleVertices >= 3 * 48, `3 active liquid features must render rich sculpted geometry (got ${stats.visibleVertices} verts)`);
  assert.ok(stats.shaderMaterials >= 1, `expected >= 1 custom ShaderMaterial with vec3(1.8) clamp (got ${stats.shaderMaterials})`);
  assertAllTransformsFinite(view.root, 'liquidVfxView_all_3_kinds');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 2. Block Helpers & Waterfall / Shoreline / Lava-Vent World Detection
// ----------------------------------------------------------------------------

test('isWaterBlock and isLavaBlock accurately classify water, flowing water, lava, and non-liquid/invalid IDs', () => {
  const waterIds = [
    B.water,
    B.water7,
    B.water6,
    B.water5,
    B.water4,
    B.water3,
    B.water2,
    B.water1,
  ];
  for (const id of waterIds) {
    assert.equal(isWaterBlock(id), true, `isWaterBlock(${id}) must be true`);
    assert.equal(isLavaBlock(id), false, `isLavaBlock(${id}) must be false for water blocks`);
  }

  assert.equal(isLavaBlock(B.lava), true, `isLavaBlock(B.lava=${B.lava}) must be true`);
  assert.equal(isWaterBlock(B.lava), false, 'isWaterBlock(B.lava) must be false');

  const nonWaterIds = [0, B.air, B.lava, B.ice, B.stone, B.scoria, B.sand, -1, 99999, NaN, Infinity, -Infinity];
  for (const id of nonWaterIds) {
    assert.equal(isWaterBlock(id), false, `isWaterBlock(${id}) must be false`);
  }

  const nonLavaIds = [0, B.air, B.water, B.water7, B.water1, B.scoria, B.stone, B.ice, -1, 99999, NaN, Infinity, -Infinity];
  for (const id of nonLavaIds) {
    assert.equal(isLavaBlock(id), false, `isLavaBlock(${id}) must be false`);
  }
});

test('scanNearbyLiquidFeatures detects exposed 4-block waterfall, shoreline bank (excluding open ocean), and exposed vs buried lava vents', () => {
  const world = new MockLiquidWorld();

  // 1) Exposed 4-block vertical waterfall at (0, 10..13, 0):
  //    backed by B.stone at z = -1, open air at z = +1, solid floor at y = 9.
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      world.setBlock(dx, 9, dz, B.stone);
    }
  }
  for (let y = 10; y <= 13; y++) {
    world.setBlock(0, y, -1, B.stone);
    world.setBlock(0, y, 0, B.water);
    // Open air at (0, y, +1)
  }

  // 2) Shoreline water block at (6, 10, 0):
  //    B.stone bank at (6, 10, -1), open water at (6, 10, +1), air above (6, 11, 0), solid bed at y = 9.
  world.setBlock(6, 9, -1, B.stone);
  world.setBlock(6, 9, 0, B.sand);
  world.setBlock(6, 9, 1, B.sand);
  world.setBlock(6, 10, -1, B.stone);
  world.setBlock(6, 10, 0, B.water);
  world.setBlock(6, 10, 1, B.water);

  // 3) Exposed lava block at (-6, 10, 0) with air above vs buried lava at (-8, 10, 0) with B.stone above.
  world.setBlock(-6, 9, 0, B.scoria);
  world.setBlock(-6, 10, 0, B.lava);
  world.setBlock(-8, 9, 0, B.scoria);
  world.setBlock(-8, 10, 0, B.lava);
  world.setBlock(-8, 11, 0, B.stone);

  const features = scanNearbyLiquidFeatures(world, 0.5, 11.5, 1.5, 0, 16, 12, 6);

  // Waterfall check: exactly ONE waterfall at base (0, 10, 0), height 4, facing +Z (~0 rad).
  const waterfalls = features.filter((f) => f.kind === 'waterfall');
  assert.equal(waterfalls.length, 1, `expected exactly 1 waterfall feature (got ${waterfalls.length})`);
  const wf = waterfalls[0];
  assert.equal(wf.x, 0, 'waterfall base x must be 0');
  assert.equal(wf.y, 10, 'waterfall base y must be 10');
  assert.equal(wf.z, 0, 'waterfall base z must be 0');
  assert.equal(wf.height, 4, `waterfall height must be 4 (got ${wf.height})`);
  assert.ok(
    angularDiff(wf.facingYaw, 0) < 0.25,
    `waterfall facingYaw must face +Z (~0 rad, got ${wf.facingYaw.toFixed(3)})`,
  );
  assert.ok(Number.isFinite(wf.cx) && Number.isFinite(wf.cy) && Number.isFinite(wf.cz), 'waterfall center must be finite');
  assert.ok(Number.isFinite(wf.intensity) && wf.intensity > 0, 'waterfall intensity must be positive');

  // Shoreline check: detected at (6, 10, 0), cy near 10 + 14/16 + 0.018, facingYaw away from -Z bank -> +Z (~0 rad).
  const shorelines = features.filter((f) => f.kind === 'shoreline');
  const shoreAt6 = shorelines.find((f) => f.x === 6 && f.y === 10 && f.z === 0);
  assert.ok(shoreAt6, 'expected shoreline feature detected at (6, 10, 0)');
  const expectedShoreCy = 10 + 14 / 16 + 0.018;
  assert.ok(
    Math.abs(shoreAt6.cy - expectedShoreCy) < 0.08,
    `shoreline cy (${shoreAt6.cy.toFixed(4)}) must be near ${expectedShoreCy.toFixed(4)}`,
  );
  assert.ok(
    angularDiff(shoreAt6.facingYaw, 0) < 0.25,
    `shoreline facingYaw must point away from -Z bank toward +Z (~0 rad, got ${shoreAt6.facingYaw.toFixed(3)})`,
  );

  // Lava vent check: exposed (-6, 10, 0) detected, buried (-8, 10, 0) skipped.
  const lavaVents = features.filter((f) => f.kind === 'lava_vent');
  assert.equal(lavaVents.length, 1, `expected exactly 1 exposed lava_vent (got ${lavaVents.length})`);
  assert.equal(lavaVents[0].x, -6, 'exposed lava_vent must be at x = -6');
  assert.equal(lavaVents[0].y, 10, 'exposed lava_vent must be at y = 10');
  assert.equal(lavaVents[0].z, 0, 'exposed lava_vent must be at z = 0');
  assert.equal(
    lavaVents.some((f) => f.x === -8 && f.y === 10 && f.z === 0),
    false,
    'buried lava at (-8, 10, 0) with stone above must NOT be detected as lava_vent',
  );
});

test('scanNearbyLiquidFeatures ignores open mid-ocean water, points shoreline facingYaw away from opposite bank, and caps maxPerKind nearest-first', () => {
  // Pure open mid-ocean patch: no horizontally adjacent solid blocks anywhere at water surface y = 10.
  const oceanWorld = new MockLiquidWorld();
  for (let x = -4; x <= 4; x++) {
    for (let z = -4; z <= 4; z++) {
      oceanWorld.setBlock(x, 8, z, B.sand);
      oceanWorld.setBlock(x, 9, z, B.water);
      oceanWorld.setBlock(x, 10, z, B.water);
    }
  }
  const oceanFeatures = scanNearbyLiquidFeatures(oceanWorld, 0.5, 11.5, 0.5, 0, 12, 6, 4);
  const oceanShorelines = oceanFeatures.filter((f) => f.kind === 'shoreline');
  assert.equal(
    oceanShorelines.length,
    0,
    `open mid-ocean water without adjacent solid banks must NOT be flagged as shoreline (got ${oceanShorelines.length})`,
  );

  // Shoreline with solid bank on +Z -> away from bank is -Z (~PI rad).
  const oppositeBankWorld = new MockLiquidWorld();
  oppositeBankWorld.setBlock(0, 9, -1, B.sand);
  oppositeBankWorld.setBlock(0, 9, 0, B.sand);
  oppositeBankWorld.setBlock(0, 9, 1, B.stone);
  oppositeBankWorld.setBlock(0, 10, -1, B.water);
  oppositeBankWorld.setBlock(0, 10, 0, B.water);
  oppositeBankWorld.setBlock(0, 10, 1, B.stone);
  const oppFeatures = scanNearbyLiquidFeatures(oppositeBankWorld, 0.5, 11.5, 0.5, 0, 8, 5, 3);
  const oppShore = oppFeatures.find((f) => f.kind === 'shoreline' && f.x === 0 && f.y === 10 && f.z === 0);
  assert.ok(oppShore, 'shoreline with +Z bank must be detected');
  assert.ok(
    angularDiff(oppShore.facingYaw, Math.PI) < 0.25,
    `shoreline facingYaw must point away from +Z bank toward -Z (~PI rad, got ${oppShore.facingYaw.toFixed(3)})`,
  );

  // maxPerKind cap & nearest-first prioritization for lava vents
  const denseWorld = new MockLiquidWorld();
  for (let i = 1; i <= 8; i++) {
    denseWorld.setBlock(i * 2, 10, 0, B.lava);
  }
  const capped = scanNearbyLiquidFeatures(denseWorld, 0.5, 11.0, 0.5, 0, 3, 20, 3);
  const vents = capped.filter((f) => f.kind === 'lava_vent');
  assert.equal(vents.length, 3, `maxPerKind=3 must cap lava_vent results to 3 (got ${vents.length})`);
  const xs = vents.map((v) => v.x).sort((a, b) => a - b);
  assert.deepEqual(xs, [2, 4, 6], `nearest-first capping should pick closest lava vents [2, 4, 6] (got ${xs.join(',')})`);
  const uniqueKeys = new Set(capped.map((f) => f.key));
  assert.equal(uniqueKeys.size, capped.length, 'every detected feature must have a unique key');
});

// ----------------------------------------------------------------------------
// 3. Distinct 3D Silhouettes, Height Scaling & Time Animation
// ----------------------------------------------------------------------------

test('waterfall, shoreline, and lava_vent produce 3 distinct sculpted 3D silhouettes and distinct palettes', () => {
  const wf = measureFeatureSilhouette(makeFeature('waterfall', 0, 10, 0, { height: 4 }));
  const sh = measureFeatureSilhouette(makeFeature('shoreline', 0, 10, 0));
  const lv = measureFeatureSilhouette(makeFeature('lava_vent', 0, 10, 0));

  for (const [name, m] of [
    ['waterfall', wf],
    ['shoreline', sh],
    ['lava_vent', lv],
  ] as const) {
    assert.ok(m.meshCount >= 2, `${name}: must be composed of >= 2 sculpted meshes (got ${m.meshCount})`);
    assert.ok(m.totalVertices >= 36, `${name}: must have rich sculpted geometry >= 36 verts (got ${m.totalVertices})`);
    assert.ok(
      Number.isFinite(m.size.x) && Number.isFinite(m.size.y) && Number.isFinite(m.size.z) &&
      m.size.x > 0.1 && m.size.y > 0.02 && m.size.z > 0.1,
      `${name}: bounding box size (${m.size.x.toFixed(2)}x${m.size.y.toFixed(2)}x${m.size.z.toFixed(2)}) must be positive and finite`,
    );
  }

  assert.notEqual(wf.geomSig, sh.geomSig, 'waterfall and shoreline must have distinct 3D silhouettes');
  assert.notEqual(wf.geomSig, lv.geomSig, 'waterfall and lava_vent must have distinct 3D silhouettes');
  assert.notEqual(sh.geomSig, lv.geomSig, 'shoreline and lava_vent must have distinct 3D silhouettes');

  // Waterfall should be tall (vertical curtain), shoreline should be low/flat (waterline foam ribbon)
  assert.ok(
    wf.size.y > sh.size.y * 2.0,
    `4-block waterfall height (${wf.size.y.toFixed(2)}) should far exceed shoreline height (${sh.size.y.toFixed(2)})`,
  );

  // Palettes must be clearly distinct pairwise
  const wfPal = themeColorVector('waterfall');
  const shPal = themeColorVector('shoreline');
  const lvPal = themeColorVector('lava_vent');
  assert.ok(vecDist(wfPal, lvPal) > 0.8, 'waterfall and lava_vent palettes must be clearly distinct');
  assert.ok(vecDist(shPal, lvPal) > 0.8, 'shoreline and lava_vent palettes must be clearly distinct');
  assert.ok(vecDist(wfPal, shPal) > 0.08, 'waterfall and shoreline palettes must be distinct');
});

test('waterfall height scaling makes a height=6 waterfall significantly taller than a height=2 waterfall', () => {
  const shortWf = measureFeatureSilhouette(makeFeature('waterfall', 0, 10, 0, { height: 2 }));
  const tallWf = measureFeatureSilhouette(makeFeature('waterfall', 0, 10, 0, { height: 6 }));

  assert.ok(
    tallWf.size.y > shortWf.size.y * 1.6 && tallWf.size.y - shortWf.size.y >= 2.5,
    `height=6 waterfall Y span (${tallWf.size.y.toFixed(2)}) must be significantly taller than height=2 (${shortWf.size.y.toFixed(2)})`,
  );
  assert.ok(
    tallWf.bbox.max.y > shortWf.bbox.max.y + 2.0,
    `height=6 waterfall top (${tallWf.bbox.max.y.toFixed(2)}) must extend >= 2 blocks higher than height=2 (${shortWf.bbox.max.y.toFixed(2)})`,
  );
});

test('continuous smooth animation advances uTime, arcs waterfall droplets, breathes shoreline foam, and swells/rises lava-vent plume without NaNs', () => {
  // Waterfall animation (t = 0.2 vs t = 1.6)
  {
    const view = new LiquidVfxView(undefined, { maxWaterfalls: 2, maxDistance: 40 });
    const feat = makeFeature('waterfall', 0, 10, 0, { height: 5, intensity: 1 });
    view.setFeatures([feat], 0);
    view.update(1 / 60, 0.2, null, 0.5, 12, 6, 0);
    const snapA = captureVisibleSnapshot(view.root);
    const shadersA = collectVisibleTimeShaders(view.root).map((m) => m.uniforms.uTime.value as number);
    assertCraftStandards(view.root, 'waterfall_anim_t0.2');
    assertAllTransformsFinite(view.root, 'waterfall_anim_t0.2');

    for (const t of [0.55, 0.9, 1.25, 1.6]) {
      view.update(0.35, t, null, 0.5, 12, 6, 0);
      assertAllTransformsFinite(view.root, `waterfall_anim_t${t}`);
    }
    const snapB = captureVisibleSnapshot(view.root);
    const shadersB = collectVisibleTimeShaders(view.root).map((m) => m.uniforms.uTime.value as number);
    assertCraftStandards(view.root, 'waterfall_anim_t1.6');

    assert.ok(
      l1Diff(snapA.transforms, snapB.transforms) > 0.05,
      `waterfall splash droplets/mist must animate across t=0.2..1.6 (transform diff=${l1Diff(snapA.transforms, snapB.transforms).toFixed(4)})`,
    );
    assert.ok(
      l1Diff(snapA.meshWorldY, snapB.meshWorldY) > 0.02,
      `waterfall droplets must arc vertically across t=0.2..1.6 (worldY diff=${l1Diff(snapA.meshWorldY, snapB.meshWorldY).toFixed(4)})`,
    );
    for (let i = 0; i < Math.min(shadersA.length, shadersB.length); i++) {
      assert.ok(shadersB[i] > shadersA[i] + 0.5, `waterfall shader uTime must advance (${shadersA[i]} -> ${shadersB[i]})`);
    }
    view.dispose();
  }

  // Shoreline animation (t = 0.2 vs t = 1.6)
  {
    const view = new LiquidVfxView(undefined, { maxShorelines: 2, maxDistance: 40 });
    const feat = makeFeature('shoreline', 6, 10, 0, { intensity: 1 });
    view.setFeatures([feat], 0);
    view.update(1 / 60, 0.2, null, 6.5, 12, 5, 0);
    const snapA = captureVisibleSnapshot(view.root);
    const shadersA = collectVisibleTimeShaders(view.root).map((m) => m.uniforms.uTime.value as number);
    assertCraftStandards(view.root, 'shoreline_anim_t0.2');
    assertAllTransformsFinite(view.root, 'shoreline_anim_t0.2');

    for (const t of [0.55, 0.9, 1.25, 1.6]) {
      view.update(0.35, t, null, 6.5, 12, 5, 0);
      assertAllTransformsFinite(view.root, `shoreline_anim_t${t}`);
    }
    const snapB = captureVisibleSnapshot(view.root);
    const shadersB = collectVisibleTimeShaders(view.root).map((m) => m.uniforms.uTime.value as number);
    assertCraftStandards(view.root, 'shoreline_anim_t1.6');

    const totalDiff = snapshotDiff(snapA, snapB);
    const transformDiff = l1Diff(snapA.transforms, snapB.transforms);
    assert.ok(
      totalDiff > 0.05 && (transformDiff > 0.005 || shadersB.some((v, i) => v > (shadersA[i] ?? 0) + 0.5)),
      `shoreline foam crest must breathe smoothly across t=0.2..1.6 (totalDiff=${totalDiff.toFixed(4)}, transformDiff=${transformDiff.toFixed(4)})`,
    );
    for (let i = 0; i < Math.min(shadersA.length, shadersB.length); i++) {
      assert.ok(shadersB[i] > shadersA[i] + 0.5, `shoreline shader uTime must advance (${shadersA[i]} -> ${shadersB[i]})`);
    }
    view.dispose();
  }

  // Lava-vent animation (t = 0.2 vs t = 1.6)
  {
    const view = new LiquidVfxView(undefined, { maxLavaVents: 2, maxDistance: 40 });
    const feat = makeFeature('lava_vent', -6, 10, 0, { intensity: 1 });
    view.setFeatures([feat], 0);
    view.update(1 / 60, 0.2, null, -5.5, 12, 5, 0);
    const snapA = captureVisibleSnapshot(view.root);
    const shadersA = collectVisibleTimeShaders(view.root).map((m) => m.uniforms.uTime.value as number);
    assertCraftStandards(view.root, 'lava_vent_anim_t0.2');
    assertAllTransformsFinite(view.root, 'lava_vent_anim_t0.2');

    for (const t of [0.55, 0.9, 1.25, 1.6]) {
      view.update(0.35, t, null, -5.5, 12, 5, 0);
      assertAllTransformsFinite(view.root, `lava_vent_anim_t${t}`);
    }
    const snapB = captureVisibleSnapshot(view.root);
    const shadersB = collectVisibleTimeShaders(view.root).map((m) => m.uniforms.uTime.value as number);
    assertCraftStandards(view.root, 'lava_vent_anim_t1.6');

    assert.ok(
      l1Diff(snapA.transforms, snapB.transforms) > 0.05,
      `lava_vent dome/plume/cinders must swell and rise across t=0.2..1.6 (transformDiff=${l1Diff(snapA.transforms, snapB.transforms).toFixed(4)})`,
    );
    assert.ok(
      l1Diff(snapA.meshWorldY, snapB.meshWorldY) + l1Diff(snapA.meshWorldScales, snapB.meshWorldScales) > 0.03,
      'lava_vent meshes must show vertical rise or swelling scale changes across t=0.2..1.6',
    );
    for (let i = 0; i < Math.min(shadersA.length, shadersB.length); i++) {
      assert.ok(shadersB[i] > shadersA[i] + 0.5, `lava_vent shader uTime must advance (${shadersA[i]} -> ${shadersB[i]})`);
    }
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 4. Throttled Scanning, Dimension Switch Clear, Distance Culling, Frame Budget & Dispose
// ----------------------------------------------------------------------------

test('LiquidVfxView throttles world scans, immediately clears/rescans on dim switch, culls by maxDistance, and supports clear() + idempotent dispose()', () => {
  const world = new MockLiquidWorld();
  // Waterfall at (0, 10..12, 0)
  world.setBlock(0, 9, 0, B.stone);
  world.setBlock(0, 9, -1, B.stone);
  for (let y = 10; y <= 12; y++) {
    world.setBlock(0, y, -1, B.stone);
    world.setBlock(0, y, 0, B.water);
  }
  // Shoreline at (4, 10, 0)
  world.setBlock(4, 9, -1, B.stone);
  world.setBlock(4, 9, 0, B.sand);
  world.setBlock(4, 9, 1, B.sand);
  world.setBlock(4, 10, -1, B.stone);
  world.setBlock(4, 10, 0, B.water);
  world.setBlock(4, 10, 1, B.water);
  // Exposed lava at (-4, 10, 0)
  world.setBlock(-4, 9, 0, B.scoria);
  world.setBlock(-4, 10, 0, B.lava);

  const scene = new THREE.Scene();
  const view = new LiquidVfxView(scene, {
    maxWaterfalls: 6,
    maxShorelines: 6,
    maxLavaVents: 6,
    scanRadius: 8,
    scanYRadius: 4,
    scanInterval: 0.6,
    maxDistance: 14,
  });

  // Initial scan on first update
  view.update(1 / 60, 0.1, world, 0.5, 11.0, 3.0, 0);
  const readsAfterInitial = world.readCount;
  assert.ok(readsAfterInitial > 0, 'first update with world must scan blocks');
  assert.ok(view.activeCount >= 3, `expected >= 3 active features after initial scan (got ${view.activeCount})`);
  assert.equal(view.visibleCount, view.activeCount, 'all nearby features must be visible within maxDistance');
  assert.equal(view.getActiveFeatures().length, view.activeCount, 'getActiveFeatures() length must match activeCount');

  // Stationary frames within scanInterval (total dt elapsed < 0.6) must NOT rescan
  view.update(0.1, 0.2, world, 0.5, 11.0, 3.0, 0);
  view.update(0.1, 0.3, world, 0.5, 11.0, 3.0, 0);
  view.update(0.1, 0.4, world, 0.5, 11.0, 3.0, 0);
  assert.equal(
    world.readCount,
    readsAfterInitial,
    'stationary updates within scanInterval must be throttled and perform zero additional world reads',
  );

  // Advancing past scanInterval must trigger a rescan
  view.update(0.4, 0.8, world, 0.5, 11.0, 3.0, 0);
  const readsAfterRescan = world.readCount;
  assert.ok(
    readsAfterRescan > readsAfterInitial,
    'update past scanInterval must trigger a world rescan',
  );

  // Distance culling when player moves beyond maxDistance (world = null so active list is preserved)
  view.update(1 / 60, 0.85, null, 0.5, 11.0, 60.0, 0);
  assert.ok(view.activeCount >= 3, 'activeCount should remain populated while culled by distance');
  assert.equal(view.visibleCount, 0, 'features beyond maxDistance must be culled (visibleCount === 0)');

  // Returning within maxDistance restores visibility
  view.update(1 / 60, 0.9, null, 0.5, 11.0, 3.0, 0);
  assert.equal(view.visibleCount, view.activeCount, 'returning within maxDistance must make features visible again');

  // Dimension switch (dim 0 -> dim 1) immediately clears old features & rescans even inside scanInterval
  const emptyDim1 = new MockLiquidWorld();
  view.update(1 / 60, 0.92, emptyDim1, 0.5, 11.0, 3.0, 1);
  assert.ok(emptyDim1.readCount > 0, 'dimension switch must trigger an immediate rescan on the new dimension');
  assert.equal(view.activeCount, 0, 'dimension switch to empty dimension must immediately clear previous active features');
  assert.equal(view.visibleCount, 0, 'dimension switch to empty dimension must have visibleCount === 0');

  // Re-populate via setFeatures and test dim switch with null world + clear()
  view.setFeatures([makeFeature('lava_vent', 0, 10, 0)], 1);
  view.update(1 / 60, 1.0, null, 0.5, 11.0, 3.0, 1);
  assert.equal(view.activeCount, 1);
  assert.equal(view.visibleCount, 1);

  view.update(1 / 60, 1.02, null, 0.5, 11.0, 3.0, 2);
  assert.equal(view.activeCount, 0, 'dimension switch with null world must immediately clear old features');
  assert.equal(view.visibleCount, 0);

  view.setFeatures([makeFeature('shoreline', 0, 10, 0)], 2);
  view.update(1 / 60, 1.1, null, 0.5, 11.0, 3.0, 2);
  assert.equal(view.activeCount, 1);
  view.clear();
  assert.equal(view.activeCount, 0, 'clear() must reset activeCount to 0');
  assert.equal(view.visibleCount, 0, 'clear() must reset visibleCount to 0');
  assert.equal(view.getActiveFeatures().length, 0, 'clear() must empty getActiveFeatures()');

  // Idempotent dispose() and post-dispose safety
  view.setFeatures([makeFeature('waterfall', 0, 10, 0, { height: 3 })], 2);
  view.update(1 / 60, 1.2, null, 0.5, 11.0, 3.0, 2);
  assert.equal(view.visibleCount, 1);

  view.dispose();
  assert.equal(scene.children.includes(view.root), false, 'dispose() must detach root from scene');
  assert.equal(view.activeCount, 0, 'dispose() must reset activeCount to 0');
  assert.equal(view.visibleCount, 0, 'dispose() must reset visibleCount to 0');

  assert.doesNotThrow(() => {
    view.dispose();
    view.dispose();
    view.clear();
    view.setFeatures([makeFeature('lava_vent', 0, 10, 0)], 2);
    view.update(1 / 60, 1.5, world, 0.5, 11.0, 3.0, 2);
  }, 'post-dispose dispose()/clear()/setFeatures()/update() must be safe no-ops');
  assert.equal(view.activeCount, 0, 'post-dispose activeCount must stay 0');
  assert.equal(view.visibleCount, 0, 'post-dispose visibleCount must stay 0');
  assert.equal(scene.children.includes(view.root), false, 'post-dispose root must stay detached');
});

test('LiquidVfxView sustains 120-frame budget with 18 active features across all 3 kinds and handles NaN/negative/huge dt cleanly', () => {
  const view = new LiquidVfxView(undefined, {
    maxWaterfalls: 6,
    maxShorelines: 6,
    maxLavaVents: 6,
    maxDistance: 64,
  });

  const features: DetectedLiquidFeature[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    features.push(
      makeFeature('waterfall', Math.round(Math.cos(angle) * 10), 10, Math.round(Math.sin(angle) * 10), {
        height: 3 + (i % 4),
        facingYaw: angle,
      }),
    );
    features.push(
      makeFeature('shoreline', Math.round(Math.cos(angle + 0.35) * 14), 10, Math.round(Math.sin(angle + 0.35) * 14), {
        facingYaw: angle + 0.35,
      }),
    );
    features.push(
      makeFeature('lava_vent', Math.round(Math.cos(angle + 0.7) * 18), 10, Math.round(Math.sin(angle + 0.7) * 18), {
        facingYaw: angle + 0.7,
      }),
    );
  }
  assert.equal(features.length, 18);

  view.setFeatures(features, 0);

  // Warm-up frames
  for (let f = 0; f < 5; f++) {
    view.update(1 / 60, f / 60, null, 0, 12, 0, 0);
  }
  assert.equal(view.activeCount, 18, 'all 18 features must be active');
  assert.equal(view.visibleCount, 18, 'all 18 features must be visible');

  // 120-frame zero-hitch budget
  const tStart = performance.now();
  let maxFrameMs = 0;
  let simTime = 0.5;
  for (let f = 0; f < 120; f++) {
    simTime += 1 / 60;
    const f0 = performance.now();
    view.update(1 / 60, simTime, null, Math.sin(simTime) * 2, 12, Math.cos(simTime) * 2, 0);
    const dtMs = performance.now() - f0;
    if (dtMs > maxFrameMs) maxFrameMs = dtMs;
  }
  const totalMs = performance.now() - tStart;
  const avgMs = totalMs / 120;

  assert.ok(
    totalMs < 1500 && avgMs < 12,
    `120 frames with 18 active liquid VFX must stay within budget (total=${totalMs.toFixed(1)}ms, avg=${avgMs.toFixed(3)}ms, max=${maxFrameMs.toFixed(2)}ms)`,
  );
  assertAllTransformsFinite(view.root, 'liquidVfxView_120_frame_budget');
  assertCraftStandards(view.root, 'liquidVfxView_120_frame_budget');

  // NaN / negative / infinite / huge dt & time resilience
  assert.doesNotThrow(() => {
    view.update(NaN, simTime + 0.1, null, 0, 12, 0, 0);
    view.update(-0.5, simTime + 0.2, null, 0, 12, 0, 0);
    view.update(Infinity, simTime + 0.3, null, 0, 12, 0, 0);
    view.update(0, NaN, null, 0, 12, 0, 0);
    view.update(12.0, -4.0, null, 0, 12, 0, 0);
    view.update(1 / 60, simTime + 0.5, null, 0, 12, 0, 0);
  }, 'NaN/negative/infinite dt or time must never throw');

  assertAllTransformsFinite(view.root, 'liquidVfxView_nan_resilience');
  assertCraftStandards(view.root, 'liquidVfxView_nan_resilience');

  view.dispose();
});
