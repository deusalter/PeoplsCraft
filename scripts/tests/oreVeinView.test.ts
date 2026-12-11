// Unit tests for Sculpted 3D Ore Vein Outcrops (`OreVeinView`) — Milestone A12:
// verifies strict zero-BoxGeometry, zero-AdditiveBlending (NormalBlending only),
// clamped HDR (ORE_VEIN_MAX_HDR <= 1.8, every ORE_THEMES channel strictly in [0, 1.8],
// effective vertexColor*materialColor <= 1.85, emissive & shader Color uniforms <= 1.805,
// fragment shader vec3(1.8) clamping), matching finite vertexColors/normals/positions (>= 12 verts),
// exact 11-ore block ID mapping & 3-family classification (metallic / crystalline / geode),
// exposed-face cavern normal detection (skipping completely buried ores, exact +Y/+X/-X/+Z/-Z
// normals & face-centers, nearest-first sorting & maxItems capping), 3 distinct family silhouettes
// & 11 distinct palettes, exact 5-face outward world bounding-box protrusion, smooth continuous
// cavern sparkle/shimmer animation, throttled scanning, immediate dimension-switch clearing,
// distance culling, 120-frame zero-hitch budget with 24 active outcrops, NaN/negative dt
// resilience, and idempotent disposal.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import { B } from '../../src/data/blocks';
import {
  ORE_BLOCK_IDS,
  ORE_KEYS,
  ORE_THEMES,
  ORE_VEIN_MAX_HDR,
  OreVeinView,
  oreFamilyOf,
  oreKindFromBlockId,
  scanNearbyOreVeins,
  type DetectedOreVein,
  type OreFace,
  type OreFamily,
  type OreKind,
  type OreWorldReader,
} from '../../src/render/oreVeinView';

const ORE_VEIN_SRC = path.resolve(process.cwd(), 'src/render/oreVeinView.ts');
const MAX_EFFECTIVE_HDR = 1.85;
const MAX_HDR_UNIFORM = 1.805;
const MAX_PALETTE_HDR = 1.8;
const HDR_EPS = 1e-4;

const ALL_EXPECTED_ORES: readonly OreKind[] = [
  'coal_ore',
  'iron_ore',
  'gold_ore',
  'mana_ore',
  'lumenite_ore',
  'aetherium_ore',
  'prismite_ore',
  'cindrite_ore',
  'umbrite_ore',
  'noctrium_ore',
  'eclipsium_ore',
];

const EXPECTED_FAMILY_BY_ORE: Readonly<Record<OreKind, OreFamily>> = {
  coal_ore: 'metallic',
  iron_ore: 'metallic',
  gold_ore: 'metallic',
  mana_ore: 'crystalline',
  lumenite_ore: 'crystalline',
  aetherium_ore: 'crystalline',
  prismite_ore: 'crystalline',
  cindrite_ore: 'geode',
  umbrite_ore: 'geode',
  noctrium_ore: 'geode',
  eclipsium_ore: 'geode',
};

const ALL_FACES: readonly OreFace[] = ['+Y', '+X', '-X', '+Z', '-Z'];

const FACE_NORMALS: Readonly<Record<OreFace, readonly [number, number, number]>> = {
  '+Y': [0, 1, 0],
  '+X': [1, 0, 0],
  '-X': [-1, 0, 0],
  '+Z': [0, 0, 1],
  '-Z': [0, 0, -1],
};

class MockOreWorld implements OreWorldReader {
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

  /** Places `blockId` at (x, y, z) enclosed by `B.stone` on all 6 faces, then optionally carves one exposed face to air. */
  placeEnclosedBlock(x: number, y: number, z: number, blockId: number, exposedFace?: OreFace): void {
    this.setBlock(x, y, z, blockId);
    this.setBlock(x + 1, y, z, B.stone);
    this.setBlock(x - 1, y, z, B.stone);
    this.setBlock(x, y + 1, z, B.stone);
    this.setBlock(x, y - 1, z, B.stone);
    this.setBlock(x, y, z + 1, B.stone);
    this.setBlock(x, y, z - 1, B.stone);
    if (exposedFace) {
      const [nx, ny, nz] = FACE_NORMALS[exposedFace];
      this.setBlock(x + nx, y + ny, z + nz, 0);
    }
  }

  clear(): void {
    this.blocks.clear();
  }
}

function makeVein(
  kind: OreKind,
  face: OreFace,
  x: number,
  y: number,
  z: number,
  overrides: Partial<DetectedOreVein> = {},
): DetectedOreVein {
  const [nx, ny, nz] = FACE_NORMALS[face];
  return {
    key: `${kind}:${face}:${x},${y},${z}`,
    kind,
    family: oreFamilyOf(kind),
    face,
    x,
    y,
    z,
    fx: x + 0.5 + nx * 0.5,
    fy: y + 0.5 + ny * 0.5,
    fz: z + 0.5 + nz * 0.5,
    nx,
    ny,
    nz,
    ...overrides,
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

function computeVisibleWorldBox(root: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true);
  const bbox = new THREE.Box3();
  const tmp = new THREE.Box3();
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, root)) return;
    if (obj.children.length === 0) {
      tmp.setFromObject(obj);
      if (!tmp.isEmpty()) bbox.union(tmp);
    } else {
      obj.geometry.computeBoundingBox();
      if (obj.geometry.boundingBox) {
        tmp.copy(obj.geometry.boundingBox).applyMatrix4(obj.matrixWorld);
        if (!tmp.isEmpty()) bbox.union(tmp);
      }
    }
  });
  return bbox;
}

interface VisibleSnapshot {
  visibleMeshCount: number;
  transforms: number[];
  meshWorldPos: number[];
  meshWorldScales: number[];
  colors: number[];
  uniforms: number[];
}

function captureVisibleSnapshot(root: THREE.Object3D): VisibleSnapshot {
  root.updateMatrixWorld(true);
  let visibleMeshCount = 0;
  const transforms: number[] = [];
  const meshWorldPos: number[] = [];
  const meshWorldScales: number[] = [];
  const colors: number[] = [];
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
    meshWorldPos.push(tmpPos.x, tmpPos.y, tmpPos.z);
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
      if ('opacity' in mat && typeof (mat as { opacity?: unknown }).opacity === 'number') {
        colors.push((mat as { opacity: number }).opacity);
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

  return { visibleMeshCount, transforms, meshWorldPos, meshWorldScales, colors, uniforms };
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

function themeColorVector(kind: OreKind): number[] {
  const t = ORE_THEMES[kind];
  return [
    ...t.rockBase,
    ...t.rockRim,
    ...t.mineralBase,
    ...t.mineralRim,
    ...t.glowHdr,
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

function measureOreSilhouette(vein: DetectedOreVein, t = 0.4): SilhouetteMetrics {
  const view = new OreVeinView(undefined, {
    maxPerFamily: 4,
    maxTotal: 12,
    maxDistance: 48,
  });
  view.setVeins([vein], 0);
  view.update(1 / 60, t, null, vein.fx + vein.nx * 4, vein.fy + vein.ny * 4, vein.fz + vein.nz * 4, 0);
  view.root.updateMatrixWorld(true);

  assert.equal(view.visibleCount, 1, `${vein.kind} (${vein.face}): single vein must be visible for silhouette measurement`);

  const sortedVerts: number[] = [];
  let totalVertices = 0;
  view.root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, view.root)) return;
    const pos = obj.geometry.attributes.position as THREE.BufferAttribute;
    sortedVerts.push(pos.count);
    totalVertices += pos.count;
  });

  const bbox = computeVisibleWorldBox(view.root);
  const size = new THREE.Vector3();
  bbox.getSize(size);
  sortedVerts.sort((a, b) => a - b);
  view.dispose();

  const geomSig = `m=${sortedVerts.length}|v=${totalVertices}|d=${sortedVerts.join(',')}|b=${size.x.toFixed(2)}x${size.y.toFixed(2)}x${size.z.toFixed(2)}`;
  return { meshCount: sortedVerts.length, totalVertices, sortedVerts, bbox, size, geomSig };
}

// ----------------------------------------------------------------------------
// 1. Static Source & 3D Craft Audit (`src/render/oreVeinView.ts`)
// ----------------------------------------------------------------------------

test('OreVeinView enforces zero BoxGeometry, zero AdditiveBlending, clamped HDR <= 1.8 across all 11 ores & 5 faces, finite sculpted geometry, and vec3(1.8) fragment shader clamp', () => {
  const src = fs.readFileSync(ORE_VEIN_SRC, 'utf8');
  assert.equal(/\bBoxGeometry\b/.test(src), false, 'src/render/oreVeinView.ts must contain ZERO BoxGeometry');
  assert.equal(/\bBoxBufferGeometry\b/.test(src), false, 'src/render/oreVeinView.ts must contain ZERO BoxBufferGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(src), false, 'src/render/oreVeinView.ts must contain ZERO AdditiveBlending');

  assert.ok(
    Number.isFinite(ORE_VEIN_MAX_HDR) && ORE_VEIN_MAX_HDR > 0 && ORE_VEIN_MAX_HDR <= MAX_PALETTE_HDR,
    `ORE_VEIN_MAX_HDR must be in (0, ${MAX_PALETTE_HDR}] (got ${ORE_VEIN_MAX_HDR})`,
  );

  assert.equal(ORE_KEYS.length, 11, `ORE_KEYS must contain exactly 11 ores (got ${ORE_KEYS.length})`);
  assert.equal(new Set(ORE_KEYS).size, 11, 'ORE_KEYS must contain 11 unique ore keys');
  assert.deepEqual(
    [...ORE_KEYS].sort(),
    [...ALL_EXPECTED_ORES].sort(),
    'ORE_KEYS must match the exact 11 PeoplsCraft ore kinds',
  );

  for (const kind of ORE_KEYS) {
    const theme = ORE_THEMES[kind];
    assert.ok(theme, `ORE_THEMES.${kind} must exist`);
    assert.equal(theme.kind, kind, `ORE_THEMES.${kind}.kind must match key`);
    assert.equal(theme.family, oreFamilyOf(kind), `ORE_THEMES.${kind}.family must match oreFamilyOf('${kind}')`);
    assert.ok(typeof theme.label === 'string' && theme.label.length > 0, `ORE_THEMES.${kind}.label must be non-empty`);
    assert.equal(typeof theme.hasSparkle, 'boolean', `ORE_THEMES.${kind}.hasSparkle must be boolean`);

    for (const [field, rgb] of [
      ['rockBase', theme.rockBase],
      ['rockRim', theme.rockRim],
      ['mineralBase', theme.mineralBase],
      ['mineralRim', theme.mineralRim],
      ['glowHdr', theme.glowHdr],
    ] as const) {
      assert.equal(rgb.length, 3, `ORE_THEMES.${kind}.${field} must have 3 RGB channels`);
      for (let c = 0; c < 3; c++) {
        assert.ok(
          Number.isFinite(rgb[c]) && rgb[c] >= 0 && rgb[c] <= MAX_PALETTE_HDR,
          `ORE_THEMES.${kind}.${field}[${c}] (${rgb[c]}) must be strictly in [0, ${MAX_PALETTE_HDR}]`,
        );
      }
    }
  }

  const scene = new THREE.Scene();
  const view = new OreVeinView(scene, {
    maxPerFamily: 8,
    maxTotal: 24,
    maxDistance: 64,
  });
  assert.equal(scene.children.includes(view.root), true, 'OreVeinView must attach root to provided scene');

  // Instantiate all 11 ore kinds across all 5 exposed faces (+Y, +X, -X, +Z, -Z)
  const veins: DetectedOreVein[] = ORE_KEYS.map((kind, i) => {
    const face = ALL_FACES[i % ALL_FACES.length];
    const x = (i - 5) * 3;
    return makeVein(kind, face, x, 10, 0);
  });
  view.setVeins(veins, 0);

  for (let i = 0; i < 6; i++) {
    view.update(1 / 60, 0.25 + i / 60, null, 0.5, 11.5, 6.5, 0);
  }
  assert.equal(view.activeCount, 11, 'all 11 ore kinds must be active');
  assert.equal(view.visibleCount, 11, 'all 11 ore kinds must be visible within maxDistance');

  const stats = assertCraftStandards(view.root, 'oreVeinView_all_11_ores_5_faces');
  assert.ok(stats.visibleMeshes >= 22, `11 active sculpted ore veins must render >= 22 meshes (got ${stats.visibleMeshes})`);
  assert.ok(stats.visibleVertices >= 11 * 36, `11 active sculpted ore veins must render rich geometry (got ${stats.visibleVertices} verts)`);
  assertAllTransformsFinite(view.root, 'oreVeinView_all_11_ores_5_faces');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 2. Block ID Mapping, Family Classification & Exposed-Face Normal Detection
// ----------------------------------------------------------------------------

test('ORE_BLOCK_IDS, oreKindFromBlockId, and oreFamilyOf accurately map all 11 ores and reject non-ore/invalid IDs', () => {
  for (const kind of ORE_KEYS) {
    const expectedId = B[kind];
    assert.ok(typeof expectedId === 'number' && expectedId > 0, `B.${kind} must be a positive block ID`);
    assert.equal(ORE_BLOCK_IDS[kind], expectedId, `ORE_BLOCK_IDS.${kind} must equal B.${kind}`);
    assert.equal(oreKindFromBlockId(expectedId), kind, `oreKindFromBlockId(B.${kind}) must return '${kind}'`);
    assert.equal(
      oreFamilyOf(kind),
      EXPECTED_FAMILY_BY_ORE[kind],
      `oreFamilyOf('${kind}') must be '${EXPECTED_FAMILY_BY_ORE[kind]}'`,
    );
  }

  const nonOreIds = [0, B.air, B.stone, B.chest, B.crystal_cyan, B.deepstone, B.gloomstone, B.riftstone, -1, 99999, NaN, Infinity, -Infinity];
  for (const id of nonOreIds) {
    assert.equal(oreKindFromBlockId(id), null, `oreKindFromBlockId(${id}) must return null`);
  }
});

test('scanNearbyOreVeins skips completely buried ores, detects exact +Y/+X/-X/+Z/-Z exposed faces & normals, sorts nearest-first, and caps maxItems', () => {
  const cavern = new MockOreWorld();

  // 1) Completely buried ore at (0, 10, 0) surrounded on all 6 faces by B.stone -> MUST NOT be detected
  cavern.placeEnclosedBlock(0, 10, 0, B.gold_ore);

  // 2) Floor ore at (4, 10, 0) with air ONLY at +Y
  cavern.placeEnclosedBlock(4, 10, 0, B.iron_ore, '+Y');

  // 3) Wall ores with air ONLY at +X, -X, +Z, -Z respectively
  cavern.placeEnclosedBlock(-4, 10, 0, B.prismite_ore, '+X');
  cavern.placeEnclosedBlock(0, 10, 4, B.cindrite_ore, '-X');
  cavern.placeEnclosedBlock(0, 10, -4, B.mana_ore, '+Z');
  cavern.placeEnclosedBlock(4, 10, 4, B.eclipsium_ore, '-Z');

  // Non-ore exposed blocks nearby must be ignored
  cavern.placeEnclosedBlock(-4, 10, -4, B.chest, '+Y');
  cavern.placeEnclosedBlock(-4, 10, 4, B.crystal_cyan, '+Y');

  const detected = scanNearbyOreVeins(cavern, 0.5, 10.5, 0.5, 16, 10, 4);

  // Buried ore must NOT be detected
  assert.equal(
    detected.some((v) => v.x === 0 && v.y === 10 && v.z === 0),
    false,
    'completely buried ore at (0, 10, 0) surrounded by stone must NOT be detected',
  );

  // Exactly the 5 exposed ores must be detected
  assert.equal(detected.length, 5, `expected exactly 5 exposed ore veins (got ${detected.length})`);

  const expectedCases: Array<{
    label: string;
    x: number; y: number; z: number;
    kind: OreKind; family: OreFamily; face: OreFace;
    nx: number; ny: number; nz: number;
    fx: number; fy: number; fz: number;
  }> = [
    {
      label: 'floor +Y ore',
      x: 4, y: 10, z: 0,
      kind: 'iron_ore', family: 'metallic', face: '+Y',
      nx: 0, ny: 1, nz: 0,
      fx: 4.5, fy: 11.0, fz: 0.5,
    },
    {
      label: 'wall +X ore',
      x: -4, y: 10, z: 0,
      kind: 'prismite_ore', family: 'crystalline', face: '+X',
      nx: 1, ny: 0, nz: 0,
      fx: -3.0, fy: 10.5, fz: 0.5,
    },
    {
      label: 'wall -X ore',
      x: 0, y: 10, z: 4,
      kind: 'cindrite_ore', family: 'geode', face: '-X',
      nx: -1, ny: 0, nz: 0,
      fx: 0.0, fy: 10.5, fz: 4.5,
    },
    {
      label: 'wall +Z ore',
      x: 0, y: 10, z: -4,
      kind: 'mana_ore', family: 'crystalline', face: '+Z',
      nx: 0, ny: 0, nz: 1,
      fx: 0.5, fy: 10.5, fz: -3.0,
    },
    {
      label: 'wall -Z ore',
      x: 4, y: 10, z: 4,
      kind: 'eclipsium_ore', family: 'geode', face: '-Z',
      nx: 0, ny: 0, nz: -1,
      fx: 4.5, fy: 10.5, fz: 4.0,
    },
  ];

  for (const exp of expectedCases) {
    const hit = detected.find((v) => v.x === exp.x && v.y === exp.y && v.z === exp.z);
    assert.ok(hit, `${exp.label} at (${exp.x},${exp.y},${exp.z}) must be detected`);
    assert.equal(hit.kind, exp.kind, `${exp.label}: kind must be '${exp.kind}'`);
    assert.equal(hit.family, exp.family, `${exp.label}: family must be '${exp.family}'`);
    assert.equal(hit.face, exp.face, `${exp.label}: face must be '${exp.face}'`);
    assert.equal(hit.nx, exp.nx, `${exp.label}: nx must be ${exp.nx}`);
    assert.equal(hit.ny, exp.ny, `${exp.label}: ny must be ${exp.ny}`);
    assert.equal(hit.nz, exp.nz, `${exp.label}: nz must be ${exp.nz}`);
    assert.ok(Math.abs(hit.fx - exp.fx) < 1e-6, `${exp.label}: fx must be ${exp.fx} (got ${hit.fx})`);
    assert.ok(Math.abs(hit.fy - exp.fy) < 1e-6, `${exp.label}: fy must be ${exp.fy} (got ${hit.fy})`);
    assert.ok(Math.abs(hit.fz - exp.fz) < 1e-6, `${exp.label}: fz must be ${exp.fz} (got ${hit.fz})`);
  }

  // Nearest-first sorting & maxItems capping
  const corridor = new MockOreWorld();
  for (let i = 1; i <= 10; i++) {
    corridor.placeEnclosedBlock(i * 2, 10, 0, i % 2 === 0 ? B.gold_ore : B.lumenite_ore, '+Y');
  }
  const px = 0.5;
  const py = 11.0;
  const pz = 0.5;
  const capped = scanNearbyOreVeins(corridor, px, py, pz, 4, 24, 4);
  assert.equal(capped.length, 4, `maxItems=4 must cap results to 4 (got ${capped.length})`);

  const dists = capped.map((v) => Math.hypot(v.fx - px, v.fy - py, v.fz - pz));
  for (let i = 1; i < dists.length; i++) {
    assert.ok(
      dists[i] + 1e-6 >= dists[i - 1],
      `scanNearbyOreVeins must sort nearest-first (dists: ${dists.map((d) => d.toFixed(2)).join(', ')})`,
    );
  }
  assert.deepEqual(
    capped.map((v) => v.x),
    [2, 4, 6, 8],
    `nearest-first capping should select closest ores [2, 4, 6, 8] (got [${capped.map((v) => v.x).join(', ')}])`,
  );
  assert.equal(new Set(capped.map((v) => v.key)).size, capped.length, 'every detected ore vein must have a unique key');
});

// ----------------------------------------------------------------------------
// 3. Distinct 3-Family Silhouettes, Exact 5-Face World Orientation & Subtle Animation
// ----------------------------------------------------------------------------

test('metallic (gold_ore), crystalline (prismite_ore), and geode (cindrite_ore) produce 3 distinct sculpted 3D silhouettes and all 11 ores have distinct palettes', () => {
  const met = measureOreSilhouette(makeVein('gold_ore', '+Y', 0, 10, 0));
  const cry = measureOreSilhouette(makeVein('prismite_ore', '+Y', 0, 10, 0));
  const geo = measureOreSilhouette(makeVein('cindrite_ore', '+Y', 0, 10, 0));

  for (const [label, m] of [
    ['metallic (gold_ore)', met],
    ['crystalline (prismite_ore)', cry],
    ['geode (cindrite_ore)', geo],
  ] as const) {
    assert.ok(m.meshCount >= 2, `${label}: must consist of >= 2 sculpted meshes (got ${m.meshCount})`);
    assert.ok(m.totalVertices >= 36, `${label}: must have rich sculpted geometry >= 36 verts (got ${m.totalVertices})`);
    assert.ok(
      Number.isFinite(m.size.x) && Number.isFinite(m.size.y) && Number.isFinite(m.size.z) &&
      m.size.x > 0.1 && m.size.y > 0.08 && m.size.z > 0.1,
      `${label}: bounding box size (${m.size.x.toFixed(2)}x${m.size.y.toFixed(2)}x${m.size.z.toFixed(2)}) must be positive and finite`,
    );
  }

  assert.notEqual(met.geomSig, cry.geomSig, 'metallic and crystalline families must have distinct 3D silhouettes');
  assert.notEqual(met.geomSig, geo.geomSig, 'metallic and geode families must have distinct 3D silhouettes');
  assert.notEqual(cry.geomSig, geo.geomSig, 'crystalline and geode families must have distinct 3D silhouettes');

  // Every pair among all 11 ores must have a distinct palette
  for (let i = 0; i < ORE_KEYS.length; i++) {
    for (let j = i + 1; j < ORE_KEYS.length; j++) {
      const a = ORE_KEYS[i];
      const b = ORE_KEYS[j];
      const d = vecDist(themeColorVector(a), themeColorVector(b));
      assert.ok(
        d > 0.08,
        `ORE_THEMES palettes for '${a}' and '${b}' must be distinct (Euclidean dist=${d.toFixed(4)})`,
      );
    }
  }
});

test('mounting an ore outcrop on +Y, +X, -X, +Z, and -Z protrudes strictly outward along its face normal', () => {
  for (const kind of ['gold_ore', 'prismite_ore', 'cindrite_ore'] as const) {
    for (const face of ALL_FACES) {
      const view = new OreVeinView(undefined, {
        maxPerFamily: 4,
        maxTotal: 12,
        maxDistance: 48,
      });
      const vein = makeVein(kind, face, 0, 10, 0);
      view.setVeins([vein], 0);
      view.update(1 / 60, 0.4, null, vein.fx + vein.nx * 4, vein.fy + vein.ny * 4, vein.fz + vein.nz * 4, 0);

      assert.equal(view.visibleCount, 1, `${kind} on ${face}: outcrop must be visible`);
      const bbox = computeVisibleWorldBox(view.root);
      assert.equal(bbox.isEmpty(), false, `${kind} on ${face}: world bounding box must be non-empty`);

      const center = bbox.getCenter(new THREE.Vector3());
      const facePt = new THREE.Vector3(vein.fx, vein.fy, vein.fz);
      const normal = new THREE.Vector3(vein.nx, vein.ny, vein.nz);
      const rel = center.clone().sub(facePt);
      const normalOffset = rel.dot(normal);
      const tangentOffset = rel.clone().addScaledVector(normal, -normalOffset).length();

      assert.ok(
        normalOffset > 0.01,
        `${kind} on ${face}: bounding box center must sit outward along face normal (dot=${normalOffset.toFixed(4)})`,
      );
      assert.ok(
        tangentOffset < 0.45,
        `${kind} on ${face}: outcrop must stay centered on block face (tangentOffset=${tangentOffset.toFixed(4)})`,
      );

      if (face === '+Y') {
        assert.ok(bbox.max.y > vein.fy + 0.05, `${kind} +Y must extend above fy=${vein.fy} (max.y=${bbox.max.y.toFixed(3)})`);
        assert.ok(
          bbox.max.y - vein.fy > vein.fy - bbox.min.y,
          `${kind} +Y must protrude further outward above fy than inward below fy`,
        );
      } else if (face === '+X') {
        assert.ok(bbox.max.x > vein.fx + 0.05, `${kind} +X must extend past fx=${vein.fx} (max.x=${bbox.max.x.toFixed(3)})`);
        assert.ok(
          bbox.max.x - vein.fx > vein.fx - bbox.min.x,
          `${kind} +X must protrude further outward past fx than inward behind fx`,
        );
      } else if (face === '-X') {
        assert.ok(bbox.min.x < vein.fx - 0.05, `${kind} -X must extend below fx=${vein.fx} (min.x=${bbox.min.x.toFixed(3)})`);
        assert.ok(
          vein.fx - bbox.min.x > bbox.max.x - vein.fx,
          `${kind} -X must protrude further outward below fx than inward behind fx`,
        );
      } else if (face === '+Z') {
        assert.ok(bbox.max.z > vein.fz + 0.05, `${kind} +Z must extend past fz=${vein.fz} (max.z=${bbox.max.z.toFixed(3)})`);
        assert.ok(
          bbox.max.z - vein.fz > vein.fz - bbox.min.z,
          `${kind} +Z must protrude further outward past fz than inward behind fz`,
        );
      } else if (face === '-Z') {
        assert.ok(bbox.min.z < vein.fz - 0.05, `${kind} -Z must extend below fz=${vein.fz} (min.z=${bbox.min.z.toFixed(3)})`);
        assert.ok(
          vein.fz - bbox.min.z > bbox.max.z - vein.fz,
          `${kind} -Z must protrude further outward below fz than inward behind fz`,
        );
      }

      view.dispose();
    }
  }
});

test('continuous smooth animation drifts cavern sparkle motes and shimmers crystalline/geode outcrops from t=0.2 to t=1.6 without NaNs', () => {
  for (const [label, kind] of [
    ['crystalline (prismite_ore)', 'prismite_ore'],
    ['geode (cindrite_ore)', 'cindrite_ore'],
    ['metallic (gold_ore)', 'gold_ore'],
  ] as const) {
    const view = new OreVeinView(undefined, { maxPerFamily: 4, maxTotal: 8, maxDistance: 40 });
    const vein = makeVein(kind, '+Y', 0, 10, 0);
    view.setVeins([vein], 0);
    view.update(1 / 60, 0.2, null, 0.5, 12.0, 4.5, 0);

    const snapA = captureVisibleSnapshot(view.root);
    assertCraftStandards(view.root, `${label}_anim_t0.2`);
    assertAllTransformsFinite(view.root, `${label}_anim_t0.2`);

    for (const t of [0.55, 0.9, 1.25, 1.6]) {
      view.update(0.35, t, null, 0.5, 12.0, 4.5, 0);
      assertAllTransformsFinite(view.root, `${label}_anim_t${t}`);
    }

    const snapB = captureVisibleSnapshot(view.root);
    assertCraftStandards(view.root, `${label}_anim_t1.6`);

    const totalDiff = snapshotDiff(snapA, snapB);
    const transformDiff = l1Diff(snapA.transforms, snapB.transforms);
    const colorOrUniformDiff = l1Diff(snapA.colors, snapB.colors) + l1Diff(snapA.uniforms, snapB.uniforms);

    if (kind === 'prismite_ore' || kind === 'cindrite_ore') {
      assert.ok(
        totalDiff > 0.02,
        `${label}: sparkle motes & crystalline/geode shimmer must animate across t=0.2..1.6 (totalDiff=${totalDiff.toFixed(4)}, transformDiff=${transformDiff.toFixed(4)}, colorOrUniformDiff=${colorOrUniformDiff.toFixed(4)})`,
      );
      if (ORE_THEMES[kind].hasSparkle) {
        assert.ok(
          transformDiff > 0.005 || l1Diff(snapA.meshWorldPos, snapB.meshWorldPos) > 0.005,
          `${label}: hasSparkle=true ore should exhibit drifting cavern sparkle mote motion (transformDiff=${transformDiff.toFixed(4)})`,
        );
      }
    } else {
      assert.ok(
        Number.isFinite(totalDiff),
        `${label}: animation state must remain finite across t=0.2..1.6`,
      );
    }

    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 4. Throttled Scanning, Dimension Switch Clear, Distance Culling, Frame Budget & Dispose
// ----------------------------------------------------------------------------

test('OreVeinView throttles world scans, immediately clears/rescans on dim switch, culls by maxDistance, and supports clear() + idempotent dispose()', () => {
  const world = new MockOreWorld();
  world.placeEnclosedBlock(2, 10, 0, B.gold_ore, '+Y');
  world.placeEnclosedBlock(-2, 10, 0, B.prismite_ore, '+X');
  world.placeEnclosedBlock(0, 10, -2, B.cindrite_ore, '+Z');

  const scene = new THREE.Scene();
  const view = new OreVeinView(scene, {
    maxPerFamily: 6,
    maxTotal: 18,
    scanRadius: 8,
    scanYRadius: 4,
    scanInterval: 0.6,
    maxDistance: 14,
  });

  // Initial scan on first update
  view.update(1 / 60, 0.1, world, 0.5, 11.0, 2.0, 0);
  const readsAfterInitial = world.readCount;
  assert.ok(readsAfterInitial > 0, 'first update with world must scan blocks');
  assert.equal(view.activeCount, 3, `expected 3 active ore veins after initial scan (got ${view.activeCount})`);
  assert.equal(view.visibleCount, 3, 'all 3 nearby ore veins must be visible within maxDistance');
  assert.equal(view.getActiveVeins().length, view.activeCount, 'getActiveVeins() length must match activeCount');

  // Stationary frames within scanInterval (total dt elapsed < 0.6) must NOT rescan
  view.update(0.1, 0.2, world, 0.5, 11.0, 2.0, 0);
  view.update(0.1, 0.3, world, 0.5, 11.0, 2.0, 0);
  view.update(0.1, 0.4, world, 0.5, 11.0, 2.0, 0);
  assert.equal(
    world.readCount,
    readsAfterInitial,
    'stationary updates within scanInterval must be throttled and perform zero additional world reads',
  );

  // Advancing past scanInterval must trigger a rescan
  view.update(0.4, 0.8, world, 0.5, 11.0, 2.0, 0);
  const readsAfterRescan = world.readCount;
  assert.ok(
    readsAfterRescan > readsAfterInitial,
    'update past scanInterval must trigger a world rescan',
  );

  // Distance culling when player moves beyond maxDistance (world = null preserves active list)
  view.update(1 / 60, 0.85, null, 0.5, 11.0, 60.0, 0);
  assert.equal(view.activeCount, 3, 'activeCount should remain populated while culled by distance');
  assert.equal(view.visibleCount, 0, 'ore veins beyond maxDistance must be culled (visibleCount === 0)');

  // Returning within maxDistance restores visibility
  view.update(1 / 60, 0.9, null, 0.5, 11.0, 2.0, 0);
  assert.equal(view.visibleCount, 3, 'returning within maxDistance must make ore veins visible again');

  // Dimension switch (dim 0 -> dim 1) immediately clears old veins & rescans even inside scanInterval
  const emptyDim1 = new MockOreWorld();
  view.update(1 / 60, 0.92, emptyDim1, 0.5, 11.0, 2.0, 1);
  assert.ok(emptyDim1.readCount > 0, 'dimension switch must trigger an immediate rescan on the new dimension');
  assert.equal(view.activeCount, 0, 'dimension switch to empty dimension must immediately clear previous active veins');
  assert.equal(view.visibleCount, 0, 'dimension switch to empty dimension must have visibleCount === 0');

  // Re-populate via setVeins and test dim switch with null world + clear()
  view.setVeins([makeVein('aetherium_ore', '+Y', 0, 10, 0)], 1);
  view.update(1 / 60, 1.0, null, 0.5, 11.0, 2.0, 1);
  assert.equal(view.activeCount, 1);
  assert.equal(view.visibleCount, 1);

  view.update(1 / 60, 1.02, null, 0.5, 11.0, 2.0, 2);
  assert.equal(view.activeCount, 0, 'dimension switch with null world must immediately clear old veins');
  assert.equal(view.visibleCount, 0);

  view.setVeins([makeVein('umbrite_ore', '+Z', 0, 10, 0)], 2);
  view.update(1 / 60, 1.1, null, 0.5, 11.0, 2.0, 2);
  assert.equal(view.activeCount, 1);
  view.clear();
  assert.equal(view.activeCount, 0, 'clear() must reset activeCount to 0');
  assert.equal(view.visibleCount, 0, 'clear() must reset visibleCount to 0');
  assert.equal(view.getActiveVeins().length, 0, 'clear() must empty getActiveVeins()');

  // Idempotent dispose() and post-dispose safety
  view.setVeins([makeVein('gold_ore', '+Y', 0, 10, 0)], 2);
  view.update(1 / 60, 1.2, null, 0.5, 11.0, 2.0, 2);
  assert.equal(view.visibleCount, 1);

  view.dispose();
  assert.equal(scene.children.includes(view.root), false, 'dispose() must detach root from scene');
  assert.equal(view.activeCount, 0, 'dispose() must reset activeCount to 0');
  assert.equal(view.visibleCount, 0, 'dispose() must reset visibleCount to 0');

  assert.doesNotThrow(() => {
    view.dispose();
    view.dispose();
    view.clear();
    view.setVeins([makeVein('noctrium_ore', '-X', 0, 10, 0)], 2);
    view.update(1 / 60, 1.5, world, 0.5, 11.0, 2.0, 2);
  }, 'post-dispose dispose()/clear()/setVeins()/update() must be safe no-ops');
  assert.equal(view.activeCount, 0, 'post-dispose activeCount must stay 0');
  assert.equal(view.visibleCount, 0, 'post-dispose visibleCount must stay 0');
  assert.equal(scene.children.includes(view.root), false, 'post-dispose root must stay detached');
});

test('OreVeinView sustains 120-frame zero-hitch budget with 24 active outcrops across all 3 families and handles NaN/negative/huge dt cleanly', () => {
  const view = new OreVeinView(undefined, {
    maxPerFamily: 10,
    maxTotal: 24,
    maxDistance: 64,
  });

  const metallicKinds: readonly OreKind[] = ['coal_ore', 'iron_ore', 'gold_ore'];
  const crystallineKinds: readonly OreKind[] = ['mana_ore', 'lumenite_ore', 'aetherium_ore', 'prismite_ore'];
  const geodeKinds: readonly OreKind[] = ['cindrite_ore', 'umbrite_ore', 'noctrium_ore', 'eclipsium_ore'];

  const veins: DetectedOreVein[] = [];
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const face = ALL_FACES[i % ALL_FACES.length];
    veins.push(
      makeVein(
        metallicKinds[i % metallicKinds.length],
        face,
        Math.round(Math.cos(angle) * 8),
        10,
        Math.round(Math.sin(angle) * 8),
      ),
    );
    veins.push(
      makeVein(
        crystallineKinds[i % crystallineKinds.length],
        ALL_FACES[(i + 1) % ALL_FACES.length],
        Math.round(Math.cos(angle + 0.3) * 12),
        10,
        Math.round(Math.sin(angle + 0.3) * 12),
      ),
    );
    veins.push(
      makeVein(
        geodeKinds[i % geodeKinds.length],
        ALL_FACES[(i + 2) % ALL_FACES.length],
        Math.round(Math.cos(angle + 0.6) * 16),
        10,
        Math.round(Math.sin(angle + 0.6) * 16),
      ),
    );
  }
  assert.equal(veins.length, 24);

  view.setVeins(veins, 0);

  // Warm-up frames
  for (let f = 0; f < 5; f++) {
    view.update(1 / 60, f / 60, null, 0, 12, 0, 0);
  }
  assert.equal(view.activeCount, 24, 'all 24 ore outcrops must be active');
  assert.equal(view.visibleCount, 24, 'all 24 ore outcrops must be visible');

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
    `120 frames with 24 active ore outcrops must stay within budget (total=${totalMs.toFixed(1)}ms, avg=${avgMs.toFixed(3)}ms, max=${maxFrameMs.toFixed(2)}ms)`,
  );
  assertAllTransformsFinite(view.root, 'oreVeinView_120_frame_budget');
  assertCraftStandards(view.root, 'oreVeinView_120_frame_budget');

  // NaN / negative / infinite / huge dt & time resilience
  assert.doesNotThrow(() => {
    view.update(NaN, simTime + 0.1, null, 0, 12, 0, 0);
    view.update(-0.5, simTime + 0.2, null, 0, 12, 0, 0);
    view.update(Infinity, simTime + 0.3, null, 0, 12, 0, 0);
    view.update(0, NaN, null, 0, 12, 0, 0);
    view.update(12.0, -4.0, null, 0, 12, 0, 0);
    view.update(1 / 60, simTime + 0.5, null, 0, 12, 0, 0);
  }, 'NaN/negative/infinite dt or time must never throw');

  assertAllTransformsFinite(view.root, 'oreVeinView_nan_resilience');
  assertCraftStandards(view.root, 'oreVeinView_nan_resilience');

  view.dispose();
});
