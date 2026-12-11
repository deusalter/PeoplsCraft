// Unit tests for Sculpted 3D Underground Cavern & Dungeon Storytelling Props (`DungeonPropsView`) —
// Milestone A17: verifies strict zero-BoxGeometry, zero-AdditiveBlending (NormalBlending only),
// sRGB-to-linear decoding (Math.pow(..., 2.2)), clamped HDR (DUNGEON_PROP_MAX_HDR <= 1.8, effective
// vertexColor*materialColor <= 1.85, emissive & shader Color uniforms <= 1.805, fragment shader
// vec3(1.8) + min/clamp), matching finite positions/normals/vertexColors (>= 12 verts) across all
// 4 dungeon prop kinds (`mine_cart_arch`, `crypt_sarcophagus`, `trap_ward_pylon`, `mana_wellspring`),
// strict flush grounding (minY - cy in [-0.05, 0.08] & sculptural height maxY - cy >= 1.5),
// swaying miner's oil lantern & flickering pale-cyan crypt flames (`rotDelta > 0.04`),
// `trap_ward_pylon` 7-block proximity acceleration (`closeRotDelta > farRotDelta * 2.0`) & rune
// brightness reactivity (`closeHdrSum > farHdrSum`, <= 1.805 HDR), `mana_wellspring` shimmering
// water shader `uTime` & rising glowing mana droplets (`posDelta > 0.05`) + 7-block proximity
// reactivity, world anchor classification & scanning (`B.iron_ore`, `B.bone_block`, `B.deepstone`,
// `B.mana_ore`, invalid IDs, buried skip), throttled stationary scans, immediate dim-switch clearing
// (`dim = 0 -> 1` or `2` even with `world = null`) + clean dim=0 rescan, 120-frame zero-hitch
// budget (< 300ms), NaN/Infinity/negative/huge input resilience, clear(), and idempotent disposal.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import { B } from '../../src/data/blocks';
import {
  DUNGEON_ANCHOR_BLOCK_IDS,
  DUNGEON_PROP_KINDS,
  DUNGEON_PROP_MAX_HDR,
  DUNGEON_PROP_PROXIMITY_RADIUS,
  DungeonPropsView,
  classifyDungeonAnchor,
  computeProximityFactor,
  isDungeonAnchorBlock,
  scanNearbyDungeonProps,
} from '../../src/render/dungeonPropsView';

type DungeonPropKind = (typeof DUNGEON_PROP_KINDS)[number];
type DetectedDungeonProp = ReturnType<typeof scanNearbyDungeonProps>[number];
type DungeonWorldReader = Parameters<typeof scanNearbyDungeonProps>[0];

const DUNGEON_PROPS_SRC = path.resolve(process.cwd(), 'src/render/dungeonPropsView.ts');
const MAX_EFFECTIVE_HDR = 1.85;
const MAX_HDR_UNIFORM = 1.805;
const MAX_PALETTE_HDR = 1.8;
const HDR_EPS = 1e-4;

const EXPECTED_KINDS: readonly DungeonPropKind[] = [
  'mine_cart_arch',
  'crypt_sarcophagus',
  'trap_ward_pylon',
  'mana_wellspring',
];

class MockDungeonWorld implements DungeonWorldReader {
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
  kind: DungeonPropKind,
  x: number,
  y: number,
  z: number,
  overrides: Partial<DetectedDungeonProp> = {},
): DetectedDungeonProp {
  return {
    key: `${kind}:${x},${y},${z}`,
    kind,
    x,
    y,
    z,
    cx: x + 0.5,
    cy: y + 1.0,
    cz: z + 0.5,
    yaw: 0,
    seed: 0.37,
    ...overrides,
  };
}

function makeAllFourProps(baseY = 23): DetectedDungeonProp[] {
  return [
    makeProp('mine_cart_arch', -4, baseY, -2, { seed: 0.19 }),
    makeProp('crypt_sarcophagus', 4, baseY, -2, { seed: 0.43 }),
    makeProp('trap_ward_pylon', -4, baseY, 4, { seed: 0.67 }),
    makeProp('mana_wellspring', 4, baseY, 4, { seed: 0.89 }),
  ];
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
  visibleShaderMaterials: number;
  hdrMeshes: number;
}

function assertCraftStandards(root: THREE.Object3D, label: string): CraftAuditStats {
  let totalMeshes = 0;
  let visibleMeshes = 0;
  let totalVertices = 0;
  let visibleVertices = 0;
  let shaderMaterials = 0;
  let visibleShaderMaterials = 0;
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
            Number.isFinite(vr) &&
              Number.isFinite(vg) &&
              Number.isFinite(vb) &&
              vr >= -HDR_EPS &&
              vg >= -HDR_EPS &&
              vb >= -HDR_EPS,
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
          c.r >= -HDR_EPS &&
            c.g >= -HDR_EPS &&
            c.b >= -HDR_EPS &&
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
          'emissiveIntensity' in mat &&
          typeof (mat as { emissiveIntensity?: unknown }).emissiveIntensity === 'number'
            ? (mat as { emissiveIntensity: number }).emissiveIntensity
            : 1;
        assert.ok(Number.isFinite(intensity), `${label}: emissiveIntensity must be finite`);
        const er = e.r * intensity;
        const eg = e.g * intensity;
        const eb = e.b * intensity;
        assert.ok(
          Number.isFinite(er) &&
            Number.isFinite(eg) &&
            Number.isFinite(eb) &&
            er >= -HDR_EPS &&
            eg >= -HDR_EPS &&
            eb >= -HDR_EPS &&
            er <= MAX_HDR_UNIFORM &&
            eg <= MAX_HDR_UNIFORM &&
            eb <= MAX_HDR_UNIFORM,
          `${label}: emissive HDR (${er.toFixed(3)}, ${eg.toFixed(3)}, ${eb.toFixed(3)}) must stay <= ${MAX_HDR_UNIFORM}`,
        );
      }

      if (mat instanceof THREE.ShaderMaterial) {
        shaderMaterials++;
        if (vis) visibleShaderMaterials++;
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
              Number.isFinite(val.r) &&
                Number.isFinite(val.g) &&
                Number.isFinite(val.b) &&
                val.r >= -HDR_EPS &&
                val.g >= -HDR_EPS &&
                val.b >= -HDR_EPS &&
                val.r <= MAX_HDR_UNIFORM &&
                val.g <= MAX_HDR_UNIFORM &&
                val.b <= MAX_HDR_UNIFORM,
              `${label}: shader Color uniform ${uName} (${val.r.toFixed(3)}, ${val.g.toFixed(3)}, ${val.b.toFixed(3)}) must stay in [0, ${MAX_HDR_UNIFORM}]`,
            );
            if (val.r > 1.02 || val.g > 1.02 || val.b > 1.02) hdrMeshes++;
          } else if (val instanceof THREE.Vector2) {
            assert.ok(
              Number.isFinite(val.x) && Number.isFinite(val.y),
              `${label}: shader vec2 ${uName} must be finite`,
            );
          } else if (val instanceof THREE.Vector3) {
            assert.ok(
              Number.isFinite(val.x) && Number.isFinite(val.y) && Number.isFinite(val.z),
              `${label}: shader vec3 ${uName} must be finite`,
            );
          } else if (val instanceof THREE.Vector4) {
            assert.ok(
              Number.isFinite(val.x) &&
                Number.isFinite(val.y) &&
                Number.isFinite(val.z) &&
                Number.isFinite(val.w),
              `${label}: shader vec4 ${uName} must be finite`,
            );
          }
        }
      }
    }
  });

  return {
    totalMeshes,
    visibleMeshes,
    totalVertices,
    visibleVertices,
    shaderMaterials,
    visibleShaderMaterials,
    hdrMeshes,
  };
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
  worldYs: number[];
  shaderTimes: number[];
  shaderNumbers: number[];
  colors: number[];
  hdrBrightnessSum: number;
  hdrPeakChannel: number;
}

function captureVisibleSnapshot(root: THREE.Object3D): VisibleSnapshot {
  root.updateMatrixWorld(true);
  let visibleMeshCount = 0;
  const positions: number[] = [];
  const rotations: number[] = [];
  const scales: number[] = [];
  const worldPositions: number[] = [];
  const worldYs: number[] = [];
  const shaderTimes: number[] = [];
  const shaderNumbers: number[] = [];
  const colors: number[] = [];
  let hdrBrightnessSum = 0;
  let hdrPeakChannel = 0;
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
    worldYs.push(tmpPos.y);

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if ('color' in mat && (mat as { color?: unknown }).color instanceof THREE.Color) {
        const c = (mat as { color: THREE.Color }).color;
        colors.push(c.r, c.g, c.b);
        if (mat.toneMapped === false) {
          hdrBrightnessSum += c.r + c.g + c.b;
          hdrPeakChannel = Math.max(hdrPeakChannel, c.r, c.g, c.b);
        }
      }
      if ('emissive' in mat && (mat as { emissive?: unknown }).emissive instanceof THREE.Color) {
        const e = (mat as { emissive: THREE.Color }).emissive;
        const intensity =
          'emissiveIntensity' in mat &&
          typeof (mat as { emissiveIntensity?: unknown }).emissiveIntensity === 'number'
            ? (mat as { emissiveIntensity: number }).emissiveIntensity
            : 1;
        const er = e.r * intensity;
        const eg = e.g * intensity;
        const eb = e.b * intensity;
        colors.push(er, eg, eb);
        hdrBrightnessSum += er + eg + eb;
        hdrPeakChannel = Math.max(hdrPeakChannel, er, eg, eb);
      }
      if (mat instanceof THREE.ShaderMaterial) {
        for (const [uName, uniform] of Object.entries(mat.uniforms)) {
          const val = uniform?.value;
          if (typeof val === 'number') {
            if (uName === 'uTime') shaderTimes.push(val);
            shaderNumbers.push(val);
            if (/prox|glow|rune|intensity|pulse|bright/i.test(uName)) {
              hdrBrightnessSum += val;
            }
          } else if (val instanceof THREE.Color) {
            colors.push(val.r, val.g, val.b);
            hdrBrightnessSum += val.r + val.g + val.b;
            hdrPeakChannel = Math.max(hdrPeakChannel, val.r, val.g, val.b);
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
    worldYs,
    shaderTimes,
    shaderNumbers,
    colors,
    hdrBrightnessSum,
    hdrPeakChannel,
  };
}

function l1Diff(a: readonly number[], b: readonly number[]): number {
  const n = Math.min(a.length, b.length);
  let sum = Math.abs(a.length - b.length);
  for (let i = 0; i < n; i++) sum += Math.abs(a[i] - b[i]);
  return sum;
}

function angularL1Diff(a: readonly number[], b: readonly number[]): number {
  const n = Math.min(a.length, b.length);
  let sum = Math.abs(a.length - b.length);
  for (let i = 0; i < n; i++) {
    const delta = Math.atan2(Math.sin(b[i] - a[i]), Math.cos(b[i] - a[i]));
    sum += Math.abs(delta);
  }
  return sum;
}

// ----------------------------------------------------------------------------
// 1. Static Source & 3D Craft Audit (`src/render/dungeonPropsView.ts`)
// ----------------------------------------------------------------------------

test('DungeonPropsView enforces zero BoxGeometry, zero AdditiveBlending, sRGB-to-linear decoding, clamped HDR <= 1.8 across all 4 dungeon prop kinds, and vec3(1.8) fragment shader clamp', () => {
  const src = fs.readFileSync(DUNGEON_PROPS_SRC, 'utf8');
  assert.equal(/\bBoxGeometry\b/.test(src), false, 'src/render/dungeonPropsView.ts must contain ZERO BoxGeometry');
  assert.equal(
    /\bBoxBufferGeometry\b/.test(src),
    false,
    'src/render/dungeonPropsView.ts must contain ZERO BoxBufferGeometry',
  );
  assert.equal(
    /\bAdditiveBlending\b/.test(src),
    false,
    'src/render/dungeonPropsView.ts must contain ZERO AdditiveBlending',
  );
  assert.ok(
    /Math\.pow\s*\([^)]*,\s*2\.2\s*\)/.test(src),
    'src/render/dungeonPropsView.ts must include sRGB-to-linear decoding via Math.pow(..., 2.2)',
  );

  assert.ok(
    Number.isFinite(DUNGEON_PROP_MAX_HDR) && DUNGEON_PROP_MAX_HDR > 0 && DUNGEON_PROP_MAX_HDR <= MAX_PALETTE_HDR,
    `DUNGEON_PROP_MAX_HDR must be in (0, ${MAX_PALETTE_HDR}] (got ${DUNGEON_PROP_MAX_HDR})`,
  );
  assert.equal(
    DUNGEON_PROP_PROXIMITY_RADIUS,
    7.0,
    `DUNGEON_PROP_PROXIMITY_RADIUS must be 7.0 (got ${DUNGEON_PROP_PROXIMITY_RADIUS})`,
  );

  assert.deepEqual(
    [...DUNGEON_PROP_KINDS],
    [...EXPECTED_KINDS],
    'DUNGEON_PROP_KINDS must contain the exact 4 sculpted dungeon prop kinds',
  );

  for (const kind of EXPECTED_KINDS) {
    const ids = DUNGEON_ANCHOR_BLOCK_IDS[kind];
    assert.ok(
      Array.isArray(ids) && ids.length >= 1,
      `DUNGEON_ANCHOR_BLOCK_IDS.${kind} must map to at least one anchor block ID`,
    );
    for (const id of ids) {
      assert.ok(
        Number.isInteger(id) && id > 0 && id < 256,
        `DUNGEON_ANCHOR_BLOCK_IDS.${kind} must contain valid positive block IDs (got ${id})`,
      );
    }
  }

  const scene = new THREE.Scene();
  const view = new DungeonPropsView(scene);
  assert.equal(view.group.parent, scene, 'DungeonPropsView must mount its group into the supplied scene');

  // Mount ALL 4 dungeon prop kinds simultaneously
  view.setProps(makeAllFourProps(23), 0);
  view.update(1 / 60, 1.25, 0, 24, 0, 0, null);

  assert.equal(view.activeCount, 4, 'all 4 dungeon prop kinds must be active');
  assert.ok(view.visibleCount >= 4, `expected visibleCount >= 4 with all 4 props mounted (got ${view.visibleCount})`);

  const stats = assertCraftStandards(view.group, 'DungeonPropsView(all-4-kinds)');
  assertAllTransformsFinite(view.group, 'DungeonPropsView(all-4-kinds)');

  assert.ok(stats.totalMeshes >= 16, `expected sculpted multi-part pool of >= 16 meshes (got ${stats.totalMeshes})`);
  assert.ok(stats.visibleMeshes >= 16, `expected >= 16 visible sculpted meshes (got ${stats.visibleMeshes})`);
  assert.ok(stats.visibleVertices >= 400, `expected rich sculpted vertex budget (got ${stats.visibleVertices})`);
  assert.ok(
    stats.shaderMaterials >= 1,
    `expected >= 1 ShaderMaterial for mana wellspring water / rune effects (got ${stats.shaderMaterials})`,
  );

  view.dispose();
  assert.equal(view.group.parent, null, 'dispose() must detach group from scene');
});

// ----------------------------------------------------------------------------
// 2. Strict Flush Grounding Audit (`minY in [-0.05, 0.08]`) Across All 4 Kinds
// ----------------------------------------------------------------------------

test('All 4 DungeonPropsView kinds seat flush on block top (minY - cy in [-0.05, 0.08]) with rich sculptural height (maxY - cy >= 1.5)', () => {
  const cy = 24.0;
  const view = new DungeonPropsView();

  for (const kind of EXPECTED_KINDS) {
    view.setProps([makeProp(kind, 0, 23, 0, { cy })], 0);
    view.update(1 / 60, 0.75, 3.5, cy, 3.5, 0, null);
    view.group.updateMatrixWorld(true);

    const bounds = computeVisibleWorldBounds(view.group);
    assert.equal(bounds.isEmpty(), false, `${kind}: visible world bounding box must be non-empty`);
    assert.ok(
      Number.isFinite(bounds.min.y) && Number.isFinite(bounds.max.y),
      `${kind}: bounding box min/max Y must be finite`,
    );

    const relMinY = bounds.min.y - cy;
    const relMaxY = bounds.max.y - cy;
    assert.ok(
      relMinY >= -0.05,
      `${kind}: prop sinks too far below block top (minY - cy = ${relMinY.toFixed(4)} < -0.05)`,
    );
    assert.ok(
      relMinY <= 0.08,
      `${kind}: prop floats above block top (minY - cy = ${relMinY.toFixed(4)} > 0.08)`,
    );
    assert.ok(
      relMaxY >= 1.5,
      `${kind}: prop lacks rich sculptural height (maxY - cy = ${relMaxY.toFixed(4)} < 1.5)`,
    );
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 3. `mine_cart_arch` & `crypt_sarcophagus` Animation (Lantern Sway & Crypt Flames)
// ----------------------------------------------------------------------------

test('mine_cart_arch & crypt_sarcophagus animate swaying oil lantern and flickering pale-cyan crypt flames (rotDelta > 0.04) within clamped HDR', () => {
  const view = new DungeonPropsView();
  view.setProps(
    [
      makeProp('mine_cart_arch', -3, 23, 0, { seed: 0.21 }),
      makeProp('crypt_sarcophagus', 3, 23, 0, { seed: 0.63 }),
    ],
    0,
  );

  view.update(1 / 60, 0.2, 0, 24, 4, 0, null);

  assert.equal(view.activeCount, 2, 'mine_cart_arch and crypt_sarcophagus must both be mounted');
  assert.ok(view.visibleCount >= 2, 'mine_cart_arch and crypt_sarcophagus must both be visible');
  assertCraftStandards(view.group, 'mine-crypt@0.2');

  const snapA = captureVisibleSnapshot(view.group);
  assert.ok(snapA.visibleMeshCount >= 6, 'expected multi-part sculpted mine arch and crypt sarcophagus meshes');

  // Step smoothly from t = 0.2 to t = 0.75
  const steps = 11;
  for (let i = 1; i <= steps; i++) {
    const t = 0.2 + (0.55 * i) / steps;
    view.update(0.55 / steps, t, 0, 24, 4, 0, null);
  }

  const snapB = captureVisibleSnapshot(view.group);
  const rotDelta = angularL1Diff(snapA.rotations, snapB.rotations);
  const flameAndMotionDelta =
    l1Diff(snapA.scales, snapB.scales) +
    l1Diff(snapA.worldPositions, snapB.worldPositions) +
    l1Diff(snapA.colors, snapB.colors);

  assert.ok(
    rotDelta > 0.04,
    `swaying miner's oil lantern must animate visibly between t=0.2 and t=0.75 (rotDelta=${rotDelta.toFixed(4)})`,
  );
  assert.ok(
    flameAndMotionDelta > 0.01,
    `pale-cyan crypt flames & lantern motion must visibly animate (delta=${flameAndMotionDelta.toFixed(4)})`,
  );

  assertCraftStandards(view.group, 'mine-crypt@0.75');
  assertAllTransformsFinite(view.group, 'mine-crypt@0.75');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 4. `trap_ward_pylon` 7-Block Proximity Acceleration & Brightness Reactivity
// ----------------------------------------------------------------------------

test('trap_ward_pylon accelerates gyroscopic ring spin (> 2x) and brightens runes smoothly within 7-block proximity while staying <= 1.805 HDR', () => {
  const pylon = makeProp('trap_ward_pylon', 0, 23, 0, {
    cx: 0,
    cy: 24,
    cz: 0,
    seed: 0.41,
  });

  // FAR view: player at px = 20 (distance 20 > 7)
  const farView = new DungeonPropsView();
  farView.setProps([pylon], 0);
  for (let i = 0; i < 30; i++) {
    farView.update(1 / 30, i * (1 / 30), 20, 24, 0, 0, null);
  }
  const farProx = farView.getProximityFactor(pylon.key);
  assert.ok(
    Number.isFinite(farProx) && farProx >= 0 && farProx < 0.05,
    `far trap_ward_pylon proximity factor must be < 0.05 at px=20 (got ${farProx})`,
  );

  const farBefore = captureVisibleSnapshot(farView.group);
  farView.update(0.25, 1.25, 20, 24, 0, 0, null);
  const farAfter = captureVisibleSnapshot(farView.group);
  const farRotDelta = angularL1Diff(farBefore.rotations, farAfter.rotations);
  const farHdrSum = farAfter.hdrBrightnessSum;

  assert.ok(
    farRotDelta > 0.005,
    `far trap_ward_pylon rings must still gently idle-spin during dt=0.25 (farRotDelta=${farRotDelta.toFixed(5)})`,
  );
  assertCraftStandards(farView.group, 'trap_ward_pylon-far');
  assertAllTransformsFinite(farView.group, 'trap_ward_pylon-far');

  // CLOSE view: matching pylon with player at px = 2.0 (distance 2.0 < 7)
  const closeView = new DungeonPropsView();
  closeView.setProps([pylon], 0);
  for (let i = 0; i < 30; i++) {
    closeView.update(1 / 30, i * (1 / 30), 2.0, 24, 0, 0, null);
  }
  const closeProx = closeView.getProximityFactor(pylon.key);
  assert.ok(
    Number.isFinite(closeProx) && closeProx > 0.7 && closeProx <= 1.0 + 1e-4,
    `close trap_ward_pylon proximity factor must be > 0.7 at px=2.0 (got ${closeProx})`,
  );

  const closeBefore = captureVisibleSnapshot(closeView.group);
  closeView.update(0.25, 1.25, 2.0, 24, 0, 0, null);
  const closeAfter = captureVisibleSnapshot(closeView.group);
  const closeRotDelta = angularL1Diff(closeBefore.rotations, closeAfter.rotations);
  const closeHdrSum = closeAfter.hdrBrightnessSum;

  assert.ok(
    closeRotDelta > farRotDelta * 2.0,
    `trap_ward_pylon rings must spin > 2x faster within 7-block proximity (farRotDelta=${farRotDelta.toFixed(5)}, closeRotDelta=${closeRotDelta.toFixed(5)})`,
  );
  assert.ok(
    closeHdrSum > farHdrSum,
    `trap_ward_pylon runes must brighten smoothly within 7-block proximity (farHdrSum=${farHdrSum.toFixed(4)}, closeHdrSum=${closeHdrSum.toFixed(4)})`,
  );
  assert.ok(
    closeAfter.hdrPeakChannel <= MAX_HDR_UNIFORM,
    `peak trap_ward_pylon HDR channel must stay <= ${MAX_HDR_UNIFORM} (got ${closeAfter.hdrPeakChannel.toFixed(4)})`,
  );

  assertCraftStandards(closeView.group, 'trap_ward_pylon-close');
  assertAllTransformsFinite(closeView.group, 'trap_ward_pylon-close');

  farView.dispose();
  closeView.dispose();
});

// ----------------------------------------------------------------------------
// 5. `mana_wellspring` Shimmering Spring Water & Rising Glowing Mana Droplets
// ----------------------------------------------------------------------------

test('mana_wellspring advances water shader uTime, lifts glowing mana droplets (posDelta > 0.05), and reacts smoothly to 7-block proximity', () => {
  const wellspring = makeProp('mana_wellspring', 0, 23, 0, {
    cx: 0,
    cy: 24,
    cz: 0,
    seed: 0.55,
  });

  const view = new DungeonPropsView();
  view.setProps([wellspring], 0);
  view.update(1 / 60, 0.2, 4.0, 24, 0, 0, null);

  assert.equal(view.activeCount, 1, 'mana_wellspring must be active');
  assert.ok(view.visibleCount >= 1, 'mana_wellspring must be visible');
  const statsA = assertCraftStandards(view.group, 'mana_wellspring@0.2');
  assert.ok(
    statsA.visibleShaderMaterials >= 1,
    `mana_wellspring must expose at least 1 active shimmering spring water ShaderMaterial (got ${statsA.visibleShaderMaterials})`,
  );

  const snapA = captureVisibleSnapshot(view.group);
  assert.ok(snapA.shaderTimes.length >= 1, 'mana_wellspring water shader must expose finite uTime uniform');

  // Step smoothly from t = 0.2 to t = 0.8
  const steps = 12;
  for (let i = 1; i <= steps; i++) {
    const t = 0.2 + (0.6 * i) / steps;
    view.update(0.6 / steps, t, 4.0, 24, 0, 0, null);
  }

  const snapB = captureVisibleSnapshot(view.group);
  assert.equal(snapB.shaderTimes.length, snapA.shaderTimes.length, 'wellspring shader count must remain consistent');
  for (let i = 0; i < snapA.shaderTimes.length; i++) {
    assert.ok(
      snapB.shaderTimes[i] > snapA.shaderTimes[i] + 0.1,
      `wellspring water shader uTime[${i}] must advance (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
    );
  }

  const dropletYDelta = l1Diff(snapA.worldYs, snapB.worldYs);
  assert.ok(
    dropletYDelta > 0.05,
    `rising glowing mana droplets must visibly change world Y positions between t=0.2 and t=0.8 (posDelta=${dropletYDelta.toFixed(4)})`,
  );

  // Verify smooth proximity reactivity within 7.0 blocks (FAR px=20 vs CLOSE px=2.0)
  for (let i = 0; i < 30; i++) {
    view.update(1 / 30, 1.0 + i * (1 / 30), 20.0, 24, 0, 0, null);
  }
  const farProx = view.getProximityFactor(wellspring.key);
  assert.ok(
    Number.isFinite(farProx) && farProx >= 0 && farProx < 0.05,
    `far mana_wellspring proximity factor must be < 0.05 at px=20 (got ${farProx})`,
  );
  const farSnap = captureVisibleSnapshot(view.group);

  for (let i = 0; i < 30; i++) {
    view.update(1 / 30, 2.0 + i * (1 / 30), 2.0, 24, 0, 0, null);
  }
  const closeProx = view.getProximityFactor(wellspring.key);
  assert.ok(
    Number.isFinite(closeProx) && closeProx > 0.7 && closeProx <= 1.0 + 1e-4,
    `close mana_wellspring proximity factor must be > 0.7 at px=2.0 (got ${closeProx})`,
  );
  const closeSnap = captureVisibleSnapshot(view.group);

  const proximityResponse =
    (closeSnap.hdrBrightnessSum - farSnap.hdrBrightnessSum) +
    l1Diff(farSnap.colors, closeSnap.colors) +
    l1Diff(farSnap.scales, closeSnap.scales);
  assert.ok(
    proximityResponse > 0.02,
    `mana_wellspring must react smoothly to player proximity within 7 blocks (response=${proximityResponse.toFixed(4)})`,
  );

  assertCraftStandards(view.group, 'mana_wellspring-close');
  assertAllTransformsFinite(view.group, 'mana_wellspring-close');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 6. World Anchor Scanner, Throttled Scanning & Immediate Dim-Switch Clearing
// ----------------------------------------------------------------------------

test('classifyDungeonAnchor, isDungeonAnchorBlock, computeProximityFactor, and scanNearbyDungeonProps detect all 4 cavern anchors, reject invalid IDs, and skip buried blocks', () => {
  // Classify all 4 cavern anchor block families
  const anchorChecks: Array<[string, number]> = [
    ['iron_ore', B.iron_ore],
    ['bone_block', B.bone_block],
    ['deepstone', B.deepstone],
    ['mana_ore', B.mana_ore],
  ];
  const classifiedKinds = new Set<DungeonPropKind>();
  for (const [label, bid] of anchorChecks) {
    const kind = classifyDungeonAnchor(bid);
    assert.ok(kind !== null, `classifyDungeonAnchor(B.${label}) must return a valid DungeonPropKind`);
    assert.equal(isDungeonAnchorBlock(bid), true, `isDungeonAnchorBlock(B.${label}) must return true`);
    classifiedKinds.add(kind);
  }
  assert.deepEqual(
    [...classifiedKinds].sort(),
    [...EXPECTED_KINDS].sort(),
    'B.iron_ore, B.bone_block, B.deepstone, and B.mana_ore must cover all 4 dungeon prop kinds',
  );

  // Invalid block IDs must never throw and must return null / false
  for (const badId of [Number.NaN, -1, 999, 1.5, Number.POSITIVE_INFINITY, 0]) {
    let kindResult: unknown = 'UNSET';
    let boolResult: unknown = 'UNSET';
    assert.doesNotThrow(() => {
      kindResult = classifyDungeonAnchor(badId);
      boolResult = isDungeonAnchorBlock(badId);
    }, `classifyDungeonAnchor / isDungeonAnchorBlock(${badId}) must not throw`);
    assert.equal(kindResult, null, `classifyDungeonAnchor(${badId}) must return null`);
    assert.equal(boolResult, false, `isDungeonAnchorBlock(${badId}) must return false`);
  }

  // Pure computeProximityFactor contract across close / mid / far / invalid distances
  const prox0 = computeProximityFactor(0);
  const proxClose = computeProximityFactor(2.0);
  const proxMid = computeProximityFactor(DUNGEON_PROP_PROXIMITY_RADIUS * 0.5);
  const proxEdge = computeProximityFactor(DUNGEON_PROP_PROXIMITY_RADIUS);
  const proxFar = computeProximityFactor(20.0);

  assert.ok(Number.isFinite(prox0) && prox0 >= 0.95 && prox0 <= 1.0 + 1e-4, `prox(0) must be ~1 (got ${prox0})`);
  assert.ok(Number.isFinite(proxClose) && proxClose > 0.7 && proxClose <= 1.0 + 1e-4, `prox(2.0) must be > 0.7 (got ${proxClose})`);
  assert.ok(Number.isFinite(proxMid) && proxMid > 0.05 && proxMid < 0.98, `prox(3.5) must be intermediate (got ${proxMid})`);
  assert.ok(Number.isFinite(proxEdge) && proxEdge >= 0 && proxEdge < 0.05, `prox(7.0) must be ~0 (got ${proxEdge})`);
  assert.ok(Number.isFinite(proxFar) && proxFar >= 0 && proxFar < 0.05, `prox(20.0) must be ~0 (got ${proxFar})`);
  assert.ok(prox0 >= proxClose && proxClose >= proxMid && proxMid > proxFar, 'computeProximityFactor must decay monotonically with distance');

  for (const badDist of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
    let val = -1;
    assert.doesNotThrow(() => {
      val = computeProximityFactor(badDist);
    }, `computeProximityFactor(${badDist}) must not throw`);
    assert.ok(Number.isFinite(val) && val >= 0 && val <= 1.0 + 1e-4, `computeProximityFactor(${badDist}) must return finite value in [0, 1]`);
  }

  // Build neutral stone cavern floor at y = 23 with subfloor at y = 22 and air above at y >= 24
  const world = new MockDungeonWorld();
  for (let gx = -10; gx <= 10; gx++) {
    for (let gz = -10; gz <= 10; gz++) {
      world.setBlock(gx, 22, gz, B.stone);
      world.setBlock(gx, 23, gz, B.stone);
    }
  }
  // Exposed anchors for all 4 kinds seated cleanly on cavern floor (y+1 = 24 is air)
  world.setBlock(-5, 23, -5, B.iron_ore);
  world.setBlock(5, 23, -5, B.bone_block);
  world.setBlock(-5, 23, 5, B.deepstone);
  world.setBlock(5, 23, 5, B.mana_ore);

  // Buried anchor encased in solid stone underground (solid block at y+1) — must be skipped
  for (let bx = -2; bx <= 2; bx++) {
    for (let by = 19; by <= 21; by++) {
      for (let bz = -2; bz <= 2; bz++) {
        world.setBlock(bx, by, bz, B.stone);
      }
    }
  }
  world.setBlock(0, 20, 0, B.bone_block);

  const scanned = scanNearbyDungeonProps(world, 0, 24, 0);
  const detectedKinds = new Set(scanned.map((p) => p.kind));
  for (const kind of EXPECTED_KINDS) {
    assert.ok(
      detectedKinds.has(kind),
      `scanNearbyDungeonProps must detect ${kind} on cavern floor (detected: ${[...detectedKinds].join(', ')})`,
    );
  }

  const hasBuried = scanned.some((p) => p.y <= 21 && Math.abs(p.x) <= 2 && Math.abs(p.z) <= 2);
  assert.equal(hasBuried, false, 'scanNearbyDungeonProps must skip buried anchor blocks with solid block at y+1');
});

test('DungeonPropsView throttles stationary world scans, rescans past scanInterval, clears immediately on dim switch (even with world = null), and rescans cleanly on dim = 0 return', () => {
  const world = new MockDungeonWorld();
  for (let gx = -8; gx <= 8; gx++) {
    for (let gz = -8; gz <= 8; gz++) {
      world.setBlock(gx, 22, gz, B.stone);
      world.setBlock(gx, 23, gz, B.stone);
    }
  }
  world.setBlock(2, 23, 2, B.iron_ore);

  const view = new DungeonPropsView(undefined, {
    scanRadius: 8,
    scanYRadius: 4,
    scanInterval: 0.5,
  });

  // Initial scan at t = 1.0 in Overworld (dim = 0)
  view.update(1 / 60, 1.0, 0, 24, 0, 0, world);
  const readsAfterInitial = world.readCount;
  assert.ok(readsAfterInitial > 0, 'initial Overworld update must scan nearby cavern anchors');
  assert.ok(view.activeCount >= 1, `initial scan must mount mine_cart_arch prop (got ${view.activeCount})`);
  assert.ok(view.visibleCount >= 1, `initial scan prop must be visible (got ${view.visibleCount})`);

  // Stationary frames within scanInterval (0.5s) must perform 0 extra world reads
  view.update(0.1, 1.1, 0, 24, 0, 0, world);
  view.update(0.15, 1.25, 0, 24, 0, 0, world);
  view.update(0.15, 1.4, 0, 24, 0, 0, world);
  assert.equal(
    world.readCount,
    readsAfterInitial,
    `stationary updates within scanInterval must make 0 extra world reads (${readsAfterInitial} -> ${world.readCount})`,
  );

  // Advancing past scanInterval triggers a rescan and picks up newly placed anchor
  world.setBlock(-3, 23, -3, B.mana_ore);
  view.update(0.25, 1.65, 0, 24, 0, 0, world);
  const readsAfterRescan = world.readCount;
  assert.ok(
    readsAfterRescan > readsAfterInitial,
    'update past scanInterval must trigger a fresh world scan',
  );
  assert.ok(
    view.activeCount >= 2,
    `rescan past scanInterval must detect second dungeon anchor (got ${view.activeCount})`,
  );

  // Switching to Hollow (dim = 1) with world = null immediately clears stale props
  view.update(1 / 60, 1.7, 0, 40, 0, 1, null);
  assert.equal(view.activeCount, 0, 'dim=1 switch with world=null must immediately clear activeCount to 0');
  assert.equal(view.visibleCount, 0, 'dim=1 switch with world=null must immediately hide all props');

  // Mount props again then switch to Skyrift (dim = 2) with world = null -> immediately clears
  view.setProps(makeAllFourProps(23), 0);
  view.update(1 / 60, 1.8, 0, 24, 0, 0, null);
  assert.equal(view.activeCount, 4);
  view.update(1 / 60, 1.9, 0, 96, 0, 2, null);
  assert.equal(view.activeCount, 0, 'dim=2 switch with world=null must immediately clear activeCount to 0');
  assert.equal(view.visibleCount, 0, 'dim=2 switch with world=null must immediately hide all props');

  // Returning to Overworld (dim = 0) rescans cleanly
  const readsBeforeReturn = world.readCount;
  view.update(1 / 60, 2.0, 0, 24, 0, 0, world);
  assert.ok(
    world.readCount > readsBeforeReturn,
    'returning to dim=0 must immediately rescan world for dungeon props',
  );
  assert.ok(view.activeCount >= 2, `returning to dim=0 must remount dungeon props (got ${view.activeCount})`);
  assert.ok(view.visibleCount >= 2, `returning to dim=0 must show remounted dungeon props (got ${view.visibleCount})`);

  view.dispose();
});

// ----------------------------------------------------------------------------
// 7. 120-Frame Zero-Hitch Budget, Resilience, clear() & Idempotent dispose()
// ----------------------------------------------------------------------------

test('DungeonPropsView meets 120-frame zero-hitch budget (< 300ms), resists NaN/Infinity/negative/huge inputs, clears cleanly, and disposes idempotently', () => {
  const scene = new THREE.Scene();
  const view = new DungeonPropsView(scene);

  view.setProps(makeAllFourProps(23), 0);

  // Warm up 5 frames
  for (let i = 0; i < 5; i++) {
    view.update(1 / 60, i * (1 / 60), 0, 24, 0, 0, null);
  }

  // 120-frame loop across all 4 active props
  const t0 = performance.now();
  for (let frame = 0; frame < 120; frame++) {
    const t = 1 + frame * (1 / 60);
    view.update(
      1 / 60,
      t,
      Math.sin(t * 1.4) * 9,
      24,
      Math.cos(t * 1.4) * 9,
      0,
      null,
    );
  }
  const elapsedMs = performance.now() - t0;
  assert.ok(
    elapsedMs < 300,
    `120-frame DungeonPropsView budget exceeded: total=${elapsedMs.toFixed(2)}ms (limit < 300ms)`,
  );
  assertAllTransformsFinite(view.group, '120-frame-benchmark');

  // NaN / Infinity / negative / huge dt, time, px/py/pz resilience
  const badCalls: Array<[number, number, number, number, number, number, DungeonWorldReader | null]> = [
    [Number.NaN, 5.0, 0, 24, 0, 0, null],
    [-0.5, 5.1, Number.NaN, 24, 0, 0, null],
    [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 0, 24, 0, 0, null],
    [9999, Number.NaN, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 0, null],
  ];
  for (let i = 0; i < badCalls.length; i++) {
    const args = badCalls[i];
    assert.doesNotThrow(() => view.update(...args), `bad input #${i} must not throw`);
    assertAllTransformsFinite(view.group, `bad input #${i}`);
  }

  // Clean recovery after extreme inputs
  view.update(1 / 60, 6.0, 0, 24, 0, 0, null);
  assertAllTransformsFinite(view.group, 'post-NaN recovery');
  assert.ok(view.visibleCount >= 4, 'view must recover cleanly after NaN inputs');

  // clear() hides all props
  view.clear();
  assert.equal(view.activeCount, 0, 'clear() must reset activeCount to 0');
  assert.equal(view.visibleCount, 0, 'clear() must reset visibleCount to 0');

  // Idempotent dispose() detaches group and turns subsequent calls into safe no-ops
  assert.equal(view.group.parent, scene, 'group must remain attached to scene before dispose()');
  view.dispose();
  assert.equal(view.group.parent, null, 'dispose() must detach group from parent scene');
  assert.doesNotThrow(() => view.dispose(), 'second dispose() must be idempotent');
  assert.doesNotThrow(() => view.clear(), 'clear() after dispose() must be safe');
  assert.doesNotThrow(
    () => view.setProps(makeAllFourProps(23), 0),
    'setProps() after dispose() must be safe',
  );
  assert.doesNotThrow(
    () => view.update(1 / 60, 7.0, 0, 24, 0, 0, null),
    'update() after dispose() must be a safe no-op',
  );
  assert.equal(view.group.parent, null, 'post-dispose calls must not re-attach group to scene');
});

// ----------------------------------------------------------------------------
// 8. P2 Visual Polish Guards (Travertine-Ash Crypt & Cerulean-Aqua Wellspring)
// ----------------------------------------------------------------------------

test('P2 Polish: crypt_sarcophagus uses rich weathered travertine-ash stone with deep recess mortar, and mana_wellspring clamps cerulean-aqua water core <= 1.68 HDR', () => {
  const view = new DungeonPropsView();
  view.setProps(
    [
      makeProp('crypt_sarcophagus', 0, 23, 0, { seed: 0.43 }),
      makeProp('mana_wellspring', 5, 23, 0, { seed: 0.77 }),
    ],
    0,
  );
  view.update(1 / 60, 0.85, 2.5, 24, 0, 0, null);
  view.group.updateMatrixWorld(true);

  let cryptStaticMesh: THREE.Mesh | null = null;
  let wellspringWaterMat: THREE.ShaderMaterial | null = null;

  view.group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, view.group)) return;
    if (obj.parent?.name === 'crypt_sarcophagus' && obj.material instanceof THREE.MeshBasicMaterial && obj.material.toneMapped !== false) {
      cryptStaticMesh = obj;
    }
    if (obj.parent?.name === 'mana_wellspring' && obj.material instanceof THREE.ShaderMaterial) {
      wellspringWaterMat = obj.material;
    }
  });

  // 1. Crypt sarcophagus weathered travertine-ash & deeper recess mortar audit
  assert.ok(cryptStaticMesh !== null, 'expected visible static mesh for crypt_sarcophagus');
  const colAttr = (cryptStaticMesh as THREE.Mesh).geometry.attributes.color as THREE.BufferAttribute;
  assert.ok(colAttr && colAttr.count > 100, 'crypt_sarcophagus static mesh must carry sRGB-decoded vertex colors');
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let darkMortarVerts = 0;
  let brightWashedOutVerts = 0;
  for (let i = 0; i < colAttr.count; i++) {
    const r = colAttr.getX(i);
    const g = colAttr.getY(i);
    const b = colAttr.getZ(i);
    sumR += r;
    sumG += g;
    sumB += b;
    if (r < 0.045 && g < 0.050 && b < 0.065) darkMortarVerts++;
    if (r > 0.78 && g > 0.75 && b > 0.70) brightWashedOutVerts++;
  }
  const meanR = sumR / colAttr.count;
  const meanG = sumG / colAttr.count;
  const meanB = sumB / colAttr.count;
  assert.ok(
    meanR >= meanG && meanG > meanB,
    `crypt_sarcophagus stone should have warm weathered travertine-ash balance R >= G > B (got ${meanR.toFixed(3)}, ${meanG.toFixed(3)}, ${meanB.toFixed(3)})`,
  );
  assert.ok(
    meanR < 0.36,
    `crypt_sarcophagus linear albedo should be toned down below bright ivory limestone (meanR=${meanR.toFixed(3)})`,
  );
  assert.ok(
    darkMortarVerts >= 24,
    `crypt_sarcophagus must include deep dark recess mortar shading (found ${darkMortarVerts} dark mortar verts)`,
  );
  assert.equal(
    brightWashedOutVerts,
    0,
    `crypt_sarcophagus stone must have 0 washed-out ivory vertices (found ${brightWashedOutVerts})`,
  );

  // 2. Mana wellspring deep cerulean-aqua water core & strict <= 1.68 HDR clamp
  assert.ok(wellspringWaterMat !== null, 'expected visible ShaderMaterial for mana_wellspring water');
  const wMat = wellspringWaterMat as THREE.ShaderMaterial;
  assert.match(
    wMat.fragmentShader,
    /vec3\s*\(\s*1\.68\s*\)/,
    'WELLSPRING_WATER_FRAG must strictly clamp water output to <= 1.68 HDR',
  );
  const uDeep = wMat.uniforms.uDeepColor?.value as THREE.Color;
  const uCyan = wMat.uniforms.uCyanColor?.value as THREE.Color;
  const uViolet = wMat.uniforms.uVioletColor?.value as THREE.Color;
  for (const [name, c] of [['uDeepColor', uDeep], ['uCyanColor', uCyan], ['uVioletColor', uViolet]] as const) {
    assert.ok(c instanceof THREE.Color, `mana_wellspring water shader must expose ${name}`);
    assert.ok(
      c.r <= 1.6801 && c.g <= 1.6801 && c.b <= 1.6801,
      `mana_wellspring ${name} (${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)}) must stay <= 1.68 HDR`,
    );
  }
  assert.ok(
    uCyan.b > uCyan.g && uCyan.g > uCyan.r && uCyan.r <= 0.16,
    `mana_wellspring uCyanColor must read as deep cerulean-aqua rather than pastel cyan (got ${uCyan.r.toFixed(3)}, ${uCyan.g.toFixed(3)}, ${uCyan.b.toFixed(3)})`,
  );

  view.dispose();
});
