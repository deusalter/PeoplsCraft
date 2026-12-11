// Unit tests for Sculpted 3D Boss Altars, Waystone Pylons & Cleft-Moon Obelisks (`AltarView`):
// verifies strict zero-BoxGeometry, zero-AdditiveBlending (NormalBlending only),
// clamped HDR (<= 1.85 effective, ALTAR_MAX_HDR <= 1.8, WAYSTONE_CORE_MAX_HDR <= 1.75),
// matching vertexColors attributes, exact block IDs & world scanner detection,
// distinct per-monument palettes & bespoke sculpted silhouettes, proximity resonance pulse,
// awakened vs. dormant-defeated (`boss:1..8`) state transitions, throttled scanning,
// dimension-switch clearing, distance culling, idempotent disposal, and 120-frame budget.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import { B } from '../../src/data/blocks';
import {
  ALTAR_MAX_HDR,
  AltarView,
  BOSS_ALTAR_KEYS,
  MONUMENT_BLOCK_IDS,
  MONUMENT_KEYS,
  MONUMENT_THEMES,
  WAYSTONE_CORE_MAX_HDR,
  bossFlagForMonument,
  monumentKindFromBlockId,
  scanNearbyMonuments,
  type AltarWorldReader,
  type BossAltarKind,
  type DetectedMonument,
  type MonumentKind,
} from '../../src/render/altarView';

const ALTAR_VIEW_SRC = path.resolve(process.cwd(), 'src/render/altarView.ts');
const MAX_EFFECTIVE_HDR = 1.85;
const HDR_EPS = 1e-4;

class MockAltarWorld implements AltarWorldReader {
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

function makeMonument(kind: MonumentKind, x: number, y: number, z: number): DetectedMonument {
  const bossIdx = kind.startsWith('altar') ? Number(kind.slice(5)) : 0;
  return {
    key: `${kind}:${x},${y},${z}`,
    kind,
    x,
    y,
    z,
    cx: x + 0.5,
    cy: y + 1.0,
    cz: z + 0.5,
    bossIndex: bossIdx,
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

function assertAltarCraftStandards(root: THREE.Object3D, label: string): CraftAuditStats {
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
        `${label}: every AltarView material must use THREE.NormalBlending`,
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
            Number.isFinite(vr) && Number.isFinite(vg) && Number.isFinite(vb) && vr >= -HDR_EPS && vg >= -HDR_EPS && vb >= -HDR_EPS,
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
          c.r <= MAX_EFFECTIVE_HDR + HDR_EPS &&
          c.g <= MAX_EFFECTIVE_HDR + HDR_EPS &&
          c.b <= MAX_EFFECTIVE_HDR + HDR_EPS,
          `${label}: material color (${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)}) must stay in [0, ${MAX_EFFECTIVE_HDR}]`,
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
          er <= MAX_EFFECTIVE_HDR + HDR_EPS &&
          eg <= MAX_EFFECTIVE_HDR + HDR_EPS &&
          eb <= MAX_EFFECTIVE_HDR + HDR_EPS,
          `${label}: emissive HDR (${er.toFixed(3)}, ${eg.toFixed(3)}, ${eb.toFixed(3)}) must stay <= ${MAX_EFFECTIVE_HDR}`,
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
              val.r <= MAX_EFFECTIVE_HDR + HDR_EPS &&
              val.g <= MAX_EFFECTIVE_HDR + HDR_EPS &&
              val.b <= MAX_EFFECTIVE_HDR + HDR_EPS,
              `${label}: shader Color uniform ${uName} (${val.r.toFixed(3)}, ${val.g.toFixed(3)}, ${val.b.toFixed(3)}) must stay in [0, ${MAX_EFFECTIVE_HDR}]`,
            );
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

interface MonumentSnapshot {
  transforms: number[];
  colors: number[];
  uniforms: number[];
  colorSum: number;
}

function captureVisibleSnapshot(root: THREE.Object3D): MonumentSnapshot {
  root.updateMatrixWorld(true);
  const transforms: number[] = [];
  const colors: number[] = [];
  const uniforms: number[] = [];
  let colorSum = 0;

  root.traverse((obj) => {
    if (obj === root || !isEffectivelyVisible(obj, root)) return;
    transforms.push(
      obj.position.x, obj.position.y, obj.position.z,
      obj.rotation.x, obj.rotation.y, obj.rotation.z,
      obj.scale.x, obj.scale.y, obj.scale.z,
    );
    if (!(obj instanceof THREE.Mesh)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if ('color' in mat && (mat as { color?: unknown }).color instanceof THREE.Color) {
        const c = (mat as { color: THREE.Color }).color;
        colors.push(c.r, c.g, c.b);
        colorSum += c.r + c.g + c.b;
      }
      if ('emissive' in mat && (mat as { emissive?: unknown }).emissive instanceof THREE.Color) {
        const e = (mat as { emissive: THREE.Color }).emissive;
        const k =
          'emissiveIntensity' in mat && typeof (mat as { emissiveIntensity?: unknown }).emissiveIntensity === 'number'
            ? (mat as { emissiveIntensity: number }).emissiveIntensity
            : 1;
        colors.push(e.r * k, e.g * k, e.b * k);
        colorSum += (e.r + e.g + e.b) * k;
      }
      if (mat instanceof THREE.ShaderMaterial) {
        for (const uKey of Object.keys(mat.uniforms).sort()) {
          const val = mat.uniforms[uKey]?.value;
          if (typeof val === 'number') {
            uniforms.push(val);
          } else if (val instanceof THREE.Color) {
            uniforms.push(val.r, val.g, val.b);
            colorSum += val.r + val.g + val.b;
          } else if (val instanceof THREE.Vector3) {
            uniforms.push(val.x, val.y, val.z);
          }
        }
      }
    }
  });

  return { transforms, colors, uniforms, colorSum };
}

function l1Diff(a: readonly number[], b: readonly number[]): number {
  const n = Math.min(a.length, b.length);
  let sum = Math.abs(a.length - b.length);
  for (let i = 0; i < n; i++) sum += Math.abs(a[i] - b[i]);
  return sum;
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

// ----------------------------------------------------------------------------
// 1. Static Source & 3D Craft Audit
// ----------------------------------------------------------------------------

test('AltarView enforces zero BoxGeometry, NormalBlending only, finite sculpted geometry, and clamped HDR <= 1.85', () => {
  const src = fs.readFileSync(ALTAR_VIEW_SRC, 'utf8');
  assert.equal(/\bBoxGeometry\b/.test(src), false, 'src/render/altarView.ts must contain ZERO BoxGeometry');
  assert.equal(/\bBoxBufferGeometry\b/.test(src), false, 'src/render/altarView.ts must contain ZERO BoxBufferGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(src), false, 'src/render/altarView.ts must contain ZERO AdditiveBlending');

  // Verify exported HDR clamps and Waystone Pylon core clamp
  assert.ok(ALTAR_MAX_HDR <= 1.8 + HDR_EPS, `ALTAR_MAX_HDR must be <= 1.8 (got ${ALTAR_MAX_HDR})`);
  assert.ok(WAYSTONE_CORE_MAX_HDR <= 1.75 + HDR_EPS, `WAYSTONE_CORE_MAX_HDR must be <= 1.75 (got ${WAYSTONE_CORE_MAX_HDR})`);

  const waystoneHdr = MONUMENT_THEMES.town_pylon.primaryHdr;
  for (let c = 0; c < 3; c++) {
    assert.ok(
      Number.isFinite(waystoneHdr[c]) && waystoneHdr[c] >= 0 && waystoneHdr[c] <= 1.75 + HDR_EPS,
      `MONUMENT_THEMES.town_pylon.primaryHdr[${c}] must stay <= 1.75 (got ${waystoneHdr[c]})`,
    );
  }

  for (const kind of MONUMENT_KEYS) {
    const theme = MONUMENT_THEMES[kind];
    for (const paletteName of ['primaryHdr', 'secondaryHdr', 'defeatedHdr'] as const) {
      const rgb = theme[paletteName];
      for (let c = 0; c < 3; c++) {
        assert.ok(
          Number.isFinite(rgb[c]) && rgb[c] >= 0 && rgb[c] <= ALTAR_MAX_HDR + HDR_EPS,
          `${kind}.${paletteName}[${c}] (${rgb[c]}) must stay in [0, ${ALTAR_MAX_HDR}]`,
        );
      }
    }
  }

  // Instantiate AltarView with all 10 monument types active
  const scene = new THREE.Scene();
  const view = new AltarView(scene, { maxMonuments: 12, maxDistance: 80 });
  assert.equal(scene.children.includes(view.root), true, 'AltarView constructor must attach root to scene');

  const allTen = MONUMENT_KEYS.map((kind, idx) => makeMonument(kind, idx * 4, 64, 0));
  view.setMonuments(allTen, 0);
  view.update(0.016, 0.75, null, 18, 64, 0, 0, new Set());

  assert.equal(view.activeCount, 10, 'all 10 monument types must be active');
  assert.equal(view.visibleCount, 10, 'all 10 monument types must be visible within maxDistance');

  const stats = assertAltarCraftStandards(view.root, 'all_10_active');
  assert.ok(stats.visibleMeshes >= 40, `10 sculpted monuments must contain rich multi-part meshes (got ${stats.visibleMeshes})`);
  assert.ok(stats.visibleVertices >= 1500, `10 sculpted monuments must have detailed geometry (got ${stats.visibleVertices})`);
  assert.ok(stats.hdrMeshes >= 10, `sculpted monuments must include clamped HDR accents (got ${stats.hdrMeshes})`);

  view.dispose();
  assert.equal(scene.children.includes(view.root), false);
});

// ----------------------------------------------------------------------------
// 2. Block ID Mapping & World Scanner Detection
// ----------------------------------------------------------------------------

test('AltarView block ID mappings, boss flags, and scanNearbyMonuments detect and sort all 10 monuments accurately', () => {
  const expectedBossAltars: BossAltarKind[] = [
    'altar1', 'altar2', 'altar3', 'altar4',
    'altar5', 'altar6', 'altar7', 'altar8',
  ];
  const expectedMonuments: MonumentKind[] = [
    ...expectedBossAltars,
    'town_pylon',
    'seam_beacon',
  ];

  assert.deepEqual([...BOSS_ALTAR_KEYS], expectedBossAltars);
  assert.deepEqual([...MONUMENT_KEYS], expectedMonuments);

  // Exact match against src/data/blocks.ts
  assert.equal(MONUMENT_BLOCK_IDS.altar1, B.altar1);
  assert.equal(MONUMENT_BLOCK_IDS.altar2, B.altar2);
  assert.equal(MONUMENT_BLOCK_IDS.altar3, B.altar3);
  assert.equal(MONUMENT_BLOCK_IDS.altar4, B.altar4);
  assert.equal(MONUMENT_BLOCK_IDS.altar5, B.altar5);
  assert.equal(MONUMENT_BLOCK_IDS.altar6, B.altar6);
  assert.equal(MONUMENT_BLOCK_IDS.altar7, B.altar7);
  assert.equal(MONUMENT_BLOCK_IDS.altar8, B.altar8);
  assert.equal(MONUMENT_BLOCK_IDS.town_pylon, B.town_pylon);
  assert.equal(MONUMENT_BLOCK_IDS.seam_beacon, B.seam_beacon);

  for (const kind of expectedMonuments) {
    assert.equal(monumentKindFromBlockId(MONUMENT_BLOCK_IDS[kind]), kind, `monumentKindFromBlockId must map ${kind}`);
  }
  assert.equal(monumentKindFromBlockId(0), null);
  assert.equal(monumentKindFromBlockId(B.stone), null);
  assert.equal(monumentKindFromBlockId(B.trial_altar), null);
  assert.equal(monumentKindFromBlockId(B.workbench), null);
  assert.equal(monumentKindFromBlockId(-1), null);
  assert.equal(monumentKindFromBlockId(99999), null);
  assert.equal(monumentKindFromBlockId(Number.NaN), null);

  // Boss flag mapping
  for (let i = 1; i <= 8; i++) {
    const kind = `altar${i}` as BossAltarKind;
    assert.equal(bossFlagForMonument(kind), `boss:${i}`);
    assert.equal(MONUMENT_THEMES[kind].flagKey, `boss:${i}`);
    assert.equal(MONUMENT_THEMES[kind].bossIndex, i);
  }
  assert.equal(bossFlagForMonument('town_pylon'), null);
  assert.equal(bossFlagForMonument('seam_beacon'), null);
  assert.equal(MONUMENT_THEMES.town_pylon.flagKey, null);
  assert.equal(MONUMENT_THEMES.seam_beacon.flagKey, null);
  assert.equal(MONUMENT_THEMES.town_pylon.bossIndex, 0);
  assert.equal(MONUMENT_THEMES.seam_beacon.bossIndex, 0);

  // World scanner detection, coordinate centering, nearest-first sorting, and maxMonuments cap
  const world = new MockAltarWorld();
  const px = 10;
  const py = 64;
  const pz = 10;

  // Place all 10 monuments at strictly increasing distances along +X from (10, 64, 10)
  const placedOrder: Array<{ kind: MonumentKind; x: number; y: number; z: number; bossIndex: number }> = [
    { kind: 'town_pylon', x: 11, y: 64, z: 10, bossIndex: 0 },
    { kind: 'altar1', x: 13, y: 64, z: 10, bossIndex: 1 },
    { kind: 'seam_beacon', x: 15, y: 64, z: 10, bossIndex: 0 },
    { kind: 'altar2', x: 17, y: 65, z: 10, bossIndex: 2 },
    { kind: 'altar3', x: 19, y: 63, z: 10, bossIndex: 3 },
    { kind: 'altar4', x: 21, y: 64, z: 10, bossIndex: 4 },
    { kind: 'altar5', x: 23, y: 64, z: 10, bossIndex: 5 },
    { kind: 'altar6', x: 25, y: 64, z: 10, bossIndex: 6 },
    { kind: 'altar7', x: 27, y: 64, z: 10, bossIndex: 7 },
    { kind: 'altar8', x: 29, y: 64, z: 10, bossIndex: 8 },
  ];
  for (const p of placedOrder) {
    world.setBlock(p.x, p.y, p.z, MONUMENT_BLOCK_IDS[p.kind]);
  }
  // Non-monument distractors that must be ignored
  world.setBlock(10, 64, 11, B.stone);
  world.setBlock(11, 64, 11, B.trial_altar);
  world.setBlock(12, 64, 11, B.workbench);
  world.setBlock(13, 64, 11, B.relic_pedestal);
  world.setBlock(14, 64, 11, B.hearth_brazier);
  // Out-of-range altar outside scanR
  world.setBlock(60, 64, 10, B.altar1);

  const detected = scanNearbyMonuments(world, px, py, pz, 16, 22, 4);
  assert.equal(detected.length, 10, 'scanNearbyMonuments must detect all 10 in-range monuments and ignore distractors');

  let prevDistSq = -1;
  for (let i = 0; i < placedOrder.length; i++) {
    const exp = placedOrder[i];
    const got = detected[i];
    assert.equal(got.kind, exp.kind, `slot ${i} must be sorted nearest-first (expected ${exp.kind}, got ${got.kind})`);
    assert.equal(got.x, exp.x);
    assert.equal(got.y, exp.y);
    assert.equal(got.z, exp.z);
    assert.equal(got.cx, exp.x + 0.5);
    assert.equal(got.cy, exp.y + 1.0);
    assert.equal(got.cz, exp.z + 0.5);
    assert.equal(got.bossIndex, exp.bossIndex);
    assert.equal(got.key, `${exp.kind}:${exp.x},${exp.y},${exp.z}`);

    const distSq = (got.cx - px) ** 2 + (got.cy - py) ** 2 + (got.cz - pz) ** 2;
    assert.ok(distSq >= prevDistSq, 'detected monuments must be sorted nearest-first');
    prevDistSq = distSq;
  }

  // Respect maxMonuments cap
  const capped = scanNearbyMonuments(world, px, py, pz, 4, 22, 4);
  assert.equal(capped.length, 4, 'scanNearbyMonuments must cap results at maxMonuments');
  assert.deepEqual(
    capped.map((m) => m.kind),
    ['town_pylon', 'altar1', 'seam_beacon', 'altar2'],
    'capped scan must keep the 4 closest monuments',
  );
});

// ----------------------------------------------------------------------------
// 3. Distinct Palettes & Bespoke Sculpted Silhouettes Per Monument
// ----------------------------------------------------------------------------

test('All 10 monuments have distinct palettes and bespoke 3D sculpted silhouettes', () => {
  // 3a. Distinct primaryHdr palettes (no two identical)
  for (let i = 0; i < MONUMENT_KEYS.length; i++) {
    const aKind = MONUMENT_KEYS[i];
    const a = MONUMENT_THEMES[aKind].primaryHdr;
    for (let j = i + 1; j < MONUMENT_KEYS.length; j++) {
      const bKind = MONUMENT_KEYS[j];
      const b = MONUMENT_THEMES[bKind].primaryHdr;
      const dist = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      assert.ok(
        dist > 0.05,
        `monument themes ${aKind} and ${bKind} must have distinct primaryHdr palettes (dist=${dist.toFixed(4)})`,
      );
    }
  }

  // 3b. Distinct sculpted geometry/silhouette signatures per monument kind
  const signatures = new Map<MonumentKind, string>();
  const signatureCounts = new Map<string, MonumentKind[]>();

  for (const kind of MONUMENT_KEYS) {
    const view = new AltarView(undefined, { maxMonuments: 2, maxDistance: 32 });
    view.setMonuments([makeMonument(kind, 0, 64, 0)], 0);
    view.update(0.016, 0.5, null, 0, 64, 0, 0, new Set());
    view.root.updateMatrixWorld(true);

    const meshVertCounts: number[] = [];
    const bbox = new THREE.Box3();
    let totalVerts = 0;

    view.root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, view.root)) return;
      const pos = obj.geometry.attributes.position as THREE.BufferAttribute;
      meshVertCounts.push(pos.count);
      totalVerts += pos.count;
      obj.geometry.computeBoundingBox();
      if (obj.geometry.boundingBox) {
        const worldBox = obj.geometry.boundingBox.clone().applyMatrix4(obj.matrixWorld);
        bbox.union(worldBox);
      }
    });

    meshVertCounts.sort((a, b) => a - b);
    const size = new THREE.Vector3();
    bbox.getSize(size);

    assert.ok(meshVertCounts.length >= 4, `${kind}: must consist of >= 4 sculpted meshes (got ${meshVertCounts.length})`);
    assert.ok(totalVerts >= 120, `${kind}: must have >= 120 sculpted vertices (got ${totalVerts})`);
    assert.ok(size.y >= 0.8 && size.x >= 0.4 && size.z >= 0.4, `${kind}: bounding box must have substantial 3D monument volume`);

    const sig = `m=${meshVertCounts.length}|v=${totalVerts}|d=${meshVertCounts.join(',')}|b=${size.x.toFixed(2)}x${size.y.toFixed(2)}x${size.z.toFixed(2)}`;
    signatures.set(kind, sig);
    const list = signatureCounts.get(sig) ?? [];
    list.push(kind);
    signatureCounts.set(sig, list);

    view.dispose();
  }

  assert.equal(
    signatureCounts.size,
    MONUMENT_KEYS.length,
    `all 10 monuments must have bespoke sculpted geometry/silhouette signatures (duplicates: ${
      [...signatureCounts.values()].filter((g) => g.length > 1).map((g) => g.join('+')).join('; ')
    })`,
  );
});

// ----------------------------------------------------------------------------
// 4. Proximity Resonance Pulse & Awakened-vs-Defeated (`boss:1..8`) Behavior
// ----------------------------------------------------------------------------

test('AltarView animates smoothly, responds to player proximity while clamping HDR <= 1.85, and transitions boss altars when defeated', () => {
  // 4a. Animation over time & proximity resonance (far dist ~22 vs close dist ~3)
  const proximityTargets: MonumentKind[] = ['altar1', 'town_pylon', 'seam_beacon'];

  for (const kind of proximityTargets) {
    const mon = makeMonument(kind, 0, 64, 0);

    // Verify animated motion over time
    const animView = new AltarView(undefined, { maxMonuments: 2, maxDistance: 48 });
    animView.setMonuments([mon], 0);
    animView.update(1 / 60, 0.2, null, 3, 64, 0, 0, new Set());
    const snapStart = captureVisibleSnapshot(animView.root);
    for (let i = 1; i <= 45; i++) {
      animView.update(1 / 60, 0.2 + i / 60, null, 3, 64, 0, 0, new Set());
    }
    const snapLater = captureVisibleSnapshot(animView.root);
    const animTransformDelta = l1Diff(snapStart.transforms, snapLater.transforms);
    assert.ok(
      animTransformDelta > 0.05,
      `${kind}: animated parts must rotate/bob measurably over time (delta=${animTransformDelta.toFixed(4)})`,
    );
    assertAltarCraftStandards(animView.root, `${kind}_animated`);
    animView.dispose();

    // Compare far (~22 blocks) vs close (~3 blocks) over identical timesteps
    const farView = new AltarView(undefined, { maxMonuments: 2, maxDistance: 48 });
    const closeView = new AltarView(undefined, { maxMonuments: 2, maxDistance: 48 });
    farView.setMonuments([mon], 0);
    closeView.setMonuments([mon], 0);

    for (let i = 0; i < 36; i++) {
      const t = 0.1 + i / 60;
      farView.update(1 / 60, t, null, 22.5, 64, 0, 0, new Set());
      closeView.update(1 / 60, t, null, 3.0, 64, 0, 0, new Set());
    }

    assert.equal(farView.visibleCount, 1, `${kind}: far monument at dist ~22 must remain visible`);
    assert.equal(closeView.visibleCount, 1, `${kind}: close monument at dist ~3 must remain visible`);

    const farSnap = captureVisibleSnapshot(farView.root);
    const closeSnap = captureVisibleSnapshot(closeView.root);

    const proxTransformDiff = l1Diff(farSnap.transforms, closeSnap.transforms);
    const proxColorDiff = l1Diff(farSnap.colors, closeSnap.colors);
    const proxUniformDiff = l1Diff(farSnap.uniforms, closeSnap.uniforms);
    const totalProxResponse = proxTransformDiff + proxColorDiff + proxUniformDiff;

    assert.ok(
      totalProxResponse > 0.02,
      `${kind}: must exhibit measurable proximity resonance between dist ~22 and dist ~3 (transform=${proxTransformDiff.toFixed(4)}, color=${proxColorDiff.toFixed(4)}, uniform=${proxUniformDiff.toFixed(4)})`,
    );

    // Strictly verify clamped HDR <= 1.85 even at peak close-range resonance
    assertAltarCraftStandards(farView.root, `${kind}_far`);
    assertAltarCraftStandards(closeView.root, `${kind}_close`);

    farView.dispose();
    closeView.dispose();
  }

  // 4b. Dormant/Defeated (`boss:1..8`) vs Awakened (`new Set()`) transition for all 8 boss altars
  const allDefeatedFlags = new Set<string>(
    BOSS_ALTAR_KEYS.map((k) => bossFlagForMonument(k)!),
  );
  const emptyFlags = new Set<string>();

  for (const kind of BOSS_ALTAR_KEYS) {
    const mon = makeMonument(kind, 0, 64, 0);
    const awakeView = new AltarView(undefined, { maxMonuments: 2, maxDistance: 48 });
    const defeatedView = new AltarView(undefined, { maxMonuments: 2, maxDistance: 48 });
    awakeView.setMonuments([mon], 0);
    defeatedView.setMonuments([mon], 0);

    for (let i = 0; i < 36; i++) {
      const t = 0.1 + i / 60;
      awakeView.update(1 / 60, t, null, 3.5, 64, 0, 0, emptyFlags);
      defeatedView.update(1 / 60, t, null, 3.5, 64, 0, 0, allDefeatedFlags);
    }

    const awakeSnap = captureVisibleSnapshot(awakeView.root);
    const defeatedSnap = captureVisibleSnapshot(defeatedView.root);

    const stateTransformDiff = l1Diff(awakeSnap.transforms, defeatedSnap.transforms);
    const stateColorDiff = l1Diff(awakeSnap.colors, defeatedSnap.colors);
    const stateUniformDiff = l1Diff(awakeSnap.uniforms, defeatedSnap.uniforms);
    const totalStateDiff = stateTransformDiff + stateColorDiff + stateUniformDiff;

    assert.ok(
      totalStateDiff > 0.05,
      `${kind}: awakened vs defeated (${bossFlagForMonument(kind)}) must produce a clear visual/animation state shift (transform=${stateTransformDiff.toFixed(4)}, color=${stateColorDiff.toFixed(4)}, uniform=${stateUniformDiff.toFixed(4)})`,
    );

    assertAltarCraftStandards(awakeView.root, `${kind}_awakened`);
    assertAltarCraftStandards(defeatedView.root, `${kind}_defeated`);

    awakeView.dispose();
    defeatedView.dispose();
  }
});

// ----------------------------------------------------------------------------
// 5. Throttled Scanning, Dimension Switch Clear, Distance Culling & Idempotent dispose()
// ----------------------------------------------------------------------------

test('AltarView throttles world scans, clears on dimension switch, culls by distance, and disposes idempotently', () => {
  const scene = new THREE.Scene();
  const worldDim0 = new MockAltarWorld();
  worldDim0.setBlock(12, 64, 10, B.altar1);
  worldDim0.setBlock(14, 64, 10, B.town_pylon);

  const emptyWorldDim1 = new MockAltarWorld();

  const view = new AltarView(scene, {
    maxMonuments: 8,
    scanRadius: 8,
    scanYRadius: 2,
    scanInterval: 0.5,
    maxDistance: 20,
  });

  // Initial update triggers first scan
  view.update(0.05, 0.05, worldDim0, 10, 64, 10, 0, new Set());
  const readsAfterInitial = worldDim0.readCount;
  assert.ok(readsAfterInitial > 0, 'initial update must scan world');
  assert.equal(view.activeCount, 2);
  assert.equal(view.visibleCount, 2);
  assert.equal(view.getActiveMonuments().length, 2);

  // Small dt updates while stationary must NOT rescan before scanInterval elapses
  view.update(0.05, 0.10, worldDim0, 10, 64, 10, 0, new Set());
  view.update(0.05, 0.15, worldDim0, 10, 64, 10, 0, new Set());
  view.update(0.05, 0.20, worldDim0, 10, 64, 10, 0, new Set());
  view.update(0.05, 0.25, worldDim0, 10, 64, 10, 0, new Set());
  assert.equal(
    worldDim0.readCount,
    readsAfterInitial,
    'stationary updates within scanInterval must throttle world scanning',
  );

  // Crossing scanInterval with realistic frame steps triggers a rescan
  for (let step = 1; step <= 10; step++) {
    view.update(0.05, 0.25 + step * 0.05, worldDim0, 10, 64, 10, 0, new Set());
  }
  assert.ok(
    worldDim0.readCount > readsAfterInitial,
    'crossing scanInterval must trigger a fresh world scan',
  );

  // Switching dimension immediately clears previous dimension monuments and rescans new world
  view.update(0.016, 0.766, emptyWorldDim1, 10, 64, 10, 1, new Set());
  assert.ok(emptyWorldDim1.readCount > 0, 'dimension switch must immediately scan the new dimension');
  assert.equal(view.activeCount, 0, 'dimension switch to empty world must clear old dimension monuments');
  assert.equal(view.visibleCount, 0);
  assert.equal(view.getActiveMonuments().length, 0);

  // Distance culling via setMonuments + update(world = null)
  const nearMon = makeMonument('altar3', 2, 64, 0);
  const farMon = makeMonument('altar7', 42, 64, 0);
  view.setMonuments([nearMon, farMon], 1);
  assert.equal(view.activeCount, 2);

  view.update(0.016, 1.0, null, 0, 64, 0, 1, new Set());
  assert.equal(view.visibleCount, 1, 'monument beyond maxDistance (20) must be distance-culled');

  view.update(0.016, 1.05, null, 40, 64, 0, 1, new Set());
  assert.equal(view.visibleCount, 1, 'walking near far monument must reveal it and cull the old one');

  view.update(0.016, 1.1, null, 200, 64, 200, 1, new Set());
  assert.equal(view.visibleCount, 0, 'walking far from all monuments must cull all slots');

  // clear() hides everything and resets counts
  view.update(0.016, 1.15, null, 2, 64, 0, 1, new Set());
  assert.equal(view.visibleCount, 1);
  view.clear();
  assert.equal(view.activeCount, 0);
  assert.equal(view.visibleCount, 0);
  assert.equal(view.getActiveMonuments().length, 0);

  let visibleMeshesAfterClear = 0;
  view.root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && isEffectivelyVisible(obj, view.root)) visibleMeshesAfterClear++;
  });
  assert.equal(visibleMeshesAfterClear, 0, 'clear() must hide every rendered mesh');

  // Idempotent dispose() and post-dispose safety
  assert.equal(scene.children.includes(view.root), true);
  assert.doesNotThrow(() => view.dispose());
  assert.equal(scene.children.includes(view.root), false, 'dispose() must detach root from scene');
  assert.equal(view.activeCount, 0);
  assert.equal(view.visibleCount, 0);

  assert.doesNotThrow(() => view.dispose(), 'second dispose() call must be idempotent');
  assert.doesNotThrow(() => view.clear(), 'clear() after dispose() must not throw');
  assert.doesNotThrow(
    () => view.update(0.016, 2.0, worldDim0, 10, 64, 10, 0, new Set()),
    'update() after dispose() must not throw',
  );
});

// ----------------------------------------------------------------------------
// 6. Performance / Zero-Hitch 120-Frame Budget & NaN Resilience
// ----------------------------------------------------------------------------

test('AltarView meets frame budget over 120 frames with 10 active monuments and stays NaN-free with invalid dt', () => {
  const view = new AltarView(undefined, { maxMonuments: 12, maxDistance: 80 });
  const allTen = MONUMENT_KEYS.map((kind, idx) => makeMonument(kind, idx * 3, 64, 0));
  view.setMonuments(allTen, 0);

  const flags = new Set<string>(['boss:2', 'boss:5', 'boss:8']);

  // Warm up V8 JIT
  for (let i = 0; i < 20; i++) {
    view.update(1 / 60, i / 60, null, 12, 64, 2, 0, flags);
  }
  assert.equal(view.activeCount, 10);
  assert.equal(view.visibleCount, 10);

  const frames = 120;
  const t0 = performance.now();
  for (let i = 0; i < frames; i++) {
    view.update(1 / 60, 1.0 + i / 60, null, 12 + Math.sin(i * 0.1) * 4, 64, 2, 0, flags);
  }
  const elapsedMs = performance.now() - t0;
  const avgMs = elapsedMs / frames;

  assert.ok(
    avgMs < 1.5,
    `10-monument AltarView.update must stay well within frame budget (got ${avgMs.toFixed(4)}ms/frame over ${frames} frames)`,
  );
  assertAllTransformsFinite(view.root, 'after_120_frames');

  // Guard against bad dt = NaN and negative dt
  assert.doesNotThrow(() => view.update(Number.NaN, 5.0, null, 12, 64, 2, 0, flags));
  assert.doesNotThrow(() => view.update(-0.5, 5.1, null, 12, 64, 2, 0, flags));
  assertAllTransformsFinite(view.root, 'after_bad_dt');
  assertAltarCraftStandards(view.root, 'after_bad_dt');

  view.dispose();
});
