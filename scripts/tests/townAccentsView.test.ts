// Unit tests for Sculpted 3D Town & Sanctuary Accents (`TownAccentsView`) — Milestone A16:
// verifies strict zero-BoxGeometry, zero-AdditiveBlending (NormalBlending only), sRGB-to-linear
// decoding (Math.pow(..., 2.2)), clamped HDR (TOWN_ACCENT_MAX_HDR <= 1.8, effective
// vertexColor*materialColor <= 1.85, emissive & shader Color uniforms <= 1.805, fragment shader
// vec3(1.8) + min/clamp), matching finite positions/normals/vertexColors (>= 12 verts) across all
// 4 town accent kinds (`forge_signpost`, `alchemist_terrarium`, `bounty_board`, `sanctuary_fountain`),
// strict flush grounding (minY - cy in [-0.05, 0.08] & sculptural height maxY - cy >= 1.6),
// pendulum anvil-sign & potion-vial chime sway (rotDelta > 0.05) + quench & fountain water shader
// uTime animation, dusk/night lantern warm-up reactivity (`computeNightGlowFactor` & live
// `nightGlowFactor` / HDR brightness shift while staying <= 1.805), world anchor classification &
// scanning (B.workbench, B.anvil, B.runeloom, B.town_pylon, invalid IDs, buried skip), throttled
// stationary scans, immediate dim-switch clearing (`dim !== 0` even with `world = null`) + clean
// dim=0 rescan, 120-frame zero-hitch budget (< 300ms), NaN/Infinity/negative/huge input resilience,
// clear(), and idempotent disposal.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import { B } from '../../src/data/blocks';
import {
  TOWN_ACCENT_ANCHOR_BLOCK_IDS,
  TOWN_ACCENT_KINDS,
  TOWN_ACCENT_MAX_HDR,
  TownAccentsView,
  classifyTownAnchor,
  computeNightGlowFactor,
  isTownAnchorBlock,
  scanNearbyTownAccents,
  type DetectedTownAccent,
  type TownAccentKind,
  type TownAccentWorldReader,
} from '../../src/render/townAccentsView';

const TOWN_ACCENTS_SRC = path.resolve(process.cwd(), 'src/render/townAccentsView.ts');
const MAX_EFFECTIVE_HDR = 1.85;
const MAX_HDR_UNIFORM = 1.805;
const MAX_PALETTE_HDR = 1.8;
const HDR_EPS = 1e-4;

const EXPECTED_KINDS: readonly TownAccentKind[] = [
  'forge_signpost',
  'alchemist_terrarium',
  'bounty_board',
  'sanctuary_fountain',
];

class MockTownWorld implements TownAccentWorldReader {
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

function makeAccent(
  kind: TownAccentKind,
  x: number,
  y: number,
  z: number,
  overrides: Partial<DetectedTownAccent> = {},
): DetectedTownAccent {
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

function makeAllFourAccents(baseY = 63): DetectedTownAccent[] {
  return [
    makeAccent('forge_signpost', -4, baseY, -2, { seed: 0.19 }),
    makeAccent('alchemist_terrarium', 4, baseY, -2, { seed: 0.43 }),
    makeAccent('bounty_board', -4, baseY, 4, { seed: 0.67 }),
    makeAccent('sanctuary_fountain', 4, baseY, 4, { seed: 0.89 }),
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
            if (/night|glow|lantern|intensity/i.test(uName)) {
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

// ----------------------------------------------------------------------------
// 1. Static Source & 3D Craft Audit (`src/render/townAccentsView.ts`)
// ----------------------------------------------------------------------------

test('TownAccentsView enforces zero BoxGeometry, zero AdditiveBlending, sRGB-to-linear decoding, clamped HDR <= 1.8 across all 4 town accent kinds, and vec3(1.8) fragment shader clamp', () => {
  const src = fs.readFileSync(TOWN_ACCENTS_SRC, 'utf8');
  assert.equal(/\bBoxGeometry\b/.test(src), false, 'src/render/townAccentsView.ts must contain ZERO BoxGeometry');
  assert.equal(
    /\bBoxBufferGeometry\b/.test(src),
    false,
    'src/render/townAccentsView.ts must contain ZERO BoxBufferGeometry',
  );
  assert.equal(
    /\bAdditiveBlending\b/.test(src),
    false,
    'src/render/townAccentsView.ts must contain ZERO AdditiveBlending',
  );
  assert.ok(
    /Math\.pow\s*\([^)]*,\s*2\.2\s*\)/.test(src),
    'src/render/townAccentsView.ts must include sRGB-to-linear decoding via Math.pow(..., 2.2)',
  );

  assert.ok(
    Number.isFinite(TOWN_ACCENT_MAX_HDR) && TOWN_ACCENT_MAX_HDR > 0 && TOWN_ACCENT_MAX_HDR <= MAX_PALETTE_HDR,
    `TOWN_ACCENT_MAX_HDR must be in (0, ${MAX_PALETTE_HDR}] (got ${TOWN_ACCENT_MAX_HDR})`,
  );

  assert.deepEqual(
    [...TOWN_ACCENT_KINDS],
    [...EXPECTED_KINDS],
    'TOWN_ACCENT_KINDS must contain the exact 4 sculpted town accent kinds',
  );

  for (const kind of EXPECTED_KINDS) {
    const ids = TOWN_ACCENT_ANCHOR_BLOCK_IDS[kind];
    assert.ok(
      Array.isArray(ids) && ids.length >= 1,
      `TOWN_ACCENT_ANCHOR_BLOCK_IDS.${kind} must map to at least one anchor block ID`,
    );
    for (const id of ids) {
      assert.ok(
        Number.isInteger(id) && id > 0 && id < 256,
        `TOWN_ACCENT_ANCHOR_BLOCK_IDS.${kind} must contain valid positive block IDs (got ${id})`,
      );
    }
  }

  const scene = new THREE.Scene();
  const view = new TownAccentsView(scene);
  assert.equal(view.group.parent, scene, 'TownAccentsView must mount its group into the supplied scene');

  // Mount ALL 4 town accent kinds simultaneously
  view.setAccents(makeAllFourAccents(63), 0);
  view.update(1 / 60, 1.25, 0, 64, 0, 0, null, 0.76);

  assert.equal(view.activeCount, 4, 'all 4 town accent kinds must be active');
  assert.ok(view.visibleCount >= 4, `expected visibleCount >= 4 with all 4 accents mounted (got ${view.visibleCount})`);

  const stats = assertCraftStandards(view.group, 'TownAccentsView(all-4-kinds)');
  assertAllTransformsFinite(view.group, 'TownAccentsView(all-4-kinds)');

  assert.ok(stats.totalMeshes >= 16, `expected sculpted multi-part pool of >= 16 meshes (got ${stats.totalMeshes})`);
  assert.ok(stats.visibleMeshes >= 16, `expected >= 16 visible sculpted meshes (got ${stats.visibleMeshes})`);
  assert.ok(stats.visibleVertices >= 400, `expected rich sculpted vertex budget (got ${stats.visibleVertices})`);
  assert.ok(
    stats.shaderMaterials >= 1,
    `expected >= 1 ShaderMaterial for quench/fountain water & glass shaders (got ${stats.shaderMaterials})`,
  );

  view.dispose();
  assert.equal(view.group.parent, null, 'dispose() must detach group from scene');
});

// ----------------------------------------------------------------------------
// 2. Strict Flush Grounding Audit (`minY in [-0.05, 0.08]`) Across All 4 Kinds
// ----------------------------------------------------------------------------

test('All 4 TownAccentsView kinds seat flush on block top (minY - cy in [-0.05, 0.08]) with rich sculptural height (maxY - cy >= 1.6)', () => {
  const cy = 64.0;
  const view = new TownAccentsView();

  for (const kind of EXPECTED_KINDS) {
    view.setAccents([makeAccent(kind, 0, 63, 0, { cy })], 0);
    view.update(1 / 60, 0.75, 3.5, cy, 3.5, 0, null, 0.25);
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
      `${kind}: accent sinks too far below block top (minY - cy = ${relMinY.toFixed(4)} < -0.05)`,
    );
    assert.ok(
      relMinY <= 0.08,
      `${kind}: accent floats above block top (minY - cy = ${relMinY.toFixed(4)} > 0.08)`,
    );
    assert.ok(
      relMaxY >= 1.6,
      `${kind}: accent lacks rich sculptural height (maxY - cy = ${relMaxY.toFixed(4)} < 1.6)`,
    );
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 3. Pendulum Sign & Potion-Vial Chime Sway + Fountain Water Shader Animation
// ----------------------------------------------------------------------------

test('forge_signpost & alchemist_terrarium animate pendulum anvil sign & vial chimes (rotDelta > 0.05) and advance quench water shader uTime', () => {
  const view = new TownAccentsView();
  view.setAccents(
    [
      makeAccent('forge_signpost', -2, 63, 0, { seed: 0.21 }),
      makeAccent('alchemist_terrarium', 2, 63, 0, { seed: 0.63 }),
    ],
    0,
  );

  view.update(1 / 60, 0.2, 0, 64, 4, 0, null, 0.55);

  assert.equal(view.activeCount, 2, 'forge_signpost and alchemist_terrarium must both be mounted');
  assert.ok(view.visibleCount >= 2, 'forge_signpost and alchemist_terrarium must both be visible');
  const statsA = assertCraftStandards(view.group, 'forge-alchemist@0.2');
  assert.ok(
    statsA.visibleShaderMaterials >= 1,
    `forge_signpost & alchemist_terrarium must expose at least 1 active water/glass ShaderMaterial (got ${statsA.visibleShaderMaterials})`,
  );

  const snapA = captureVisibleSnapshot(view.group);
  assert.ok(snapA.shaderTimes.length >= 1, 'quench water ShaderMaterial must expose finite uTime uniform');

  // Advance smoothly from t = 0.2 to t = 0.75
  const steps = 11;
  for (let i = 1; i <= steps; i++) {
    const t = 0.2 + (0.55 * i) / steps;
    view.update(0.55 / steps, t, 0, 64, 4, 0, null, 0.55);
  }

  const snapB = captureVisibleSnapshot(view.group);
  const rotDelta = l1Diff(snapA.rotations, snapB.rotations);
  assert.ok(
    rotDelta > 0.05,
    `pendulum anvil sign & potion-vial chimes must animate visibly between t=0.2 and t=0.75 (rotDelta=${rotDelta.toFixed(4)})`,
  );

  assert.equal(snapB.shaderTimes.length, snapA.shaderTimes.length, 'shader count must remain consistent');
  for (let i = 0; i < snapA.shaderTimes.length; i++) {
    assert.ok(
      snapB.shaderTimes[i] > snapA.shaderTimes[i] + 0.1,
      `quench water shader uTime[${i}] must advance (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
    );
  }

  assertCraftStandards(view.group, 'forge-alchemist@0.75');
  assertAllTransformsFinite(view.group, 'forge-alchemist@0.75');

  view.dispose();
});

test('sanctuary_fountain & bounty_board advance fountain water pool/cascade shader uTime cleanly with finite clamped HDR lanterns & seals', () => {
  const view = new TownAccentsView();
  view.setAccents(
    [
      makeAccent('sanctuary_fountain', -2, 63, 0, { seed: 0.31 }),
      makeAccent('bounty_board', 2, 63, 0, { seed: 0.77 }),
    ],
    0,
  );

  view.update(1 / 60, 0.2, 0, 64, 4, 0, null, 0.72);

  assert.equal(view.activeCount, 2, 'sanctuary_fountain and bounty_board must both be mounted');
  assert.ok(view.visibleCount >= 2, 'sanctuary_fountain and bounty_board must both be visible');
  const statsA = assertCraftStandards(view.group, 'fountain-bounty@0.2');
  assert.ok(
    statsA.visibleShaderMaterials >= 1,
    `sanctuary_fountain must expose active water pool/cascade ShaderMaterial (got ${statsA.visibleShaderMaterials})`,
  );

  const snapA = captureVisibleSnapshot(view.group);
  assert.ok(snapA.shaderTimes.length >= 1, 'fountain water shader must drive uTime uniform');

  // Advance from t = 0.2 to t = 0.75
  const steps = 11;
  for (let i = 1; i <= steps; i++) {
    const t = 0.2 + (0.55 * i) / steps;
    view.update(0.55 / steps, t, 0, 64, 4, 0, null, 0.72);
  }

  const snapB = captureVisibleSnapshot(view.group);
  assert.equal(snapB.shaderTimes.length, snapA.shaderTimes.length, 'fountain shader count must remain consistent');
  for (let i = 0; i < snapA.shaderTimes.length; i++) {
    assert.ok(
      snapB.shaderTimes[i] > snapA.shaderTimes[i] + 0.1,
      `fountain water shader uTime[${i}] must advance (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
    );
  }

  assertCraftStandards(view.group, 'fountain-bounty@0.75');
  assertAllTransformsFinite(view.group, 'fountain-bounty@0.75');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 4. Dusk/Night Lantern Warm-Up Reactivity (`computeNightGlowFactor` & Live HDR)
// ----------------------------------------------------------------------------

test('computeNightGlowFactor and live TownAccentsView lanterns warm up dramatically from noon (0.25) through dusk (0.50) to night (0.76) while staying <= 1.805 HDR', () => {
  const noonGlow = computeNightGlowFactor(0.25);
  const duskGlow = computeNightGlowFactor(0.50);
  const midnightGlow = computeNightGlowFactor(0.75);

  assert.ok(
    Number.isFinite(noonGlow) && noonGlow >= 0 && noonGlow < 0.2,
    `computeNightGlowFactor(0.25) at noon must be < 0.2 (got ${noonGlow})`,
  );
  assert.ok(
    Number.isFinite(duskGlow) && duskGlow >= 0.2 && duskGlow <= 0.9,
    `computeNightGlowFactor(0.50) at dusk must be intermediate in [0.2, 0.9] (got ${duskGlow})`,
  );
  assert.ok(
    Number.isFinite(midnightGlow) && midnightGlow > 0.85 && midnightGlow <= 1.0 + 1e-4,
    `computeNightGlowFactor(0.75) at midnight must be > 0.85 (got ${midnightGlow})`,
  );

  const view = new TownAccentsView();
  view.setAccents(makeAllFourAccents(63), 0);

  // Settle at noon (dayClock = 0.25)
  for (let i = 0; i < 10; i++) {
    view.update(1 / 20, 1.0 + i * 0.05, 0, 64, 0, 0, null, 0.25);
  }
  const noonFactor = view.nightGlowFactor;
  const noonSnap = captureVisibleSnapshot(view.group);
  assertCraftStandards(view.group, 'town-accents-noon@0.25');

  // Settle at twilight/night (dayClock = 0.76)
  for (let i = 0; i < 10; i++) {
    view.update(1 / 20, 3.0 + i * 0.05, 0, 64, 0, 0, null, 0.76);
  }
  const nightFactor = view.nightGlowFactor;
  const nightSnap = captureVisibleSnapshot(view.group);

  assert.ok(
    Number.isFinite(noonFactor) && Number.isFinite(nightFactor) && nightFactor > noonFactor + 0.6,
    `view.nightGlowFactor must rise significantly from noon to night (noon=${noonFactor.toFixed(4)}, night=${nightFactor.toFixed(4)})`,
  );

  const brightnessRise = nightSnap.hdrBrightnessSum - noonSnap.hdrBrightnessSum;
  const peakRise = nightSnap.hdrPeakChannel - noonSnap.hdrPeakChannel;
  assert.ok(
    brightnessRise > 0.1 || peakRise > 0.05,
    `lantern & terrarium HDR brightness must increase visibly at night (brightnessRise=${brightnessRise.toFixed(4)}, peakRise=${peakRise.toFixed(4)})`,
  );
  assert.ok(
    nightSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
    `peak night lantern HDR channel must stay <= ${MAX_HDR_UNIFORM} (got ${nightSnap.hdrPeakChannel.toFixed(4)})`,
  );

  // Full strict HDR & craft audit at peak night glow
  assertCraftStandards(view.group, 'town-accents-night@0.76');
  assertAllTransformsFinite(view.group, 'town-accents-night@0.76');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 5. World Anchor Scanner, Throttled Scanning & Immediate Dim-Switch Clearing
// ----------------------------------------------------------------------------

test('classifyTownAnchor, isTownAnchorBlock, and scanNearbyTownAccents detect all 4 town accent kinds on stone courtyard floor, reject invalid IDs, and skip buried blocks', () => {
  // Classify all 4 anchor block families
  const anchorChecks: Array<[string, number]> = [
    ['anvil', B.anvil],
    ['runeloom', B.runeloom],
    ['workbench', B.workbench],
    ['town_pylon', B.town_pylon],
  ];
  const classifiedKinds = new Set<TownAccentKind>();
  for (const [label, bid] of anchorChecks) {
    const kind = classifyTownAnchor(bid);
    assert.ok(kind !== null, `classifyTownAnchor(B.${label}) must return a valid TownAccentKind`);
    assert.equal(isTownAnchorBlock(bid), true, `isTownAnchorBlock(B.${label}) must return true`);
    classifiedKinds.add(kind);
  }
  assert.deepEqual(
    [...classifiedKinds].sort(),
    [...EXPECTED_KINDS].sort(),
    'B.anvil, B.runeloom, B.workbench, and B.town_pylon must cover all 4 town accent kinds',
  );

  // Invalid block IDs must never throw and must return null / false
  for (const badId of [Number.NaN, -1, 999, 1.5, Number.POSITIVE_INFINITY, 0]) {
    let kindResult: unknown = 'UNSET';
    let boolResult: unknown = 'UNSET';
    assert.doesNotThrow(() => {
      kindResult = classifyTownAnchor(badId);
      boolResult = isTownAnchorBlock(badId);
    }, `classifyTownAnchor / isTownAnchorBlock(${badId}) must not throw`);
    assert.equal(kindResult, null, `classifyTownAnchor(${badId}) must return null`);
    assert.equal(boolResult, false, `isTownAnchorBlock(${badId}) must return false`);
  }

  // Build stone courtyard floor at y = 63 with all 4 town station anchors seated at y = 64
  const world = new MockTownWorld();
  for (let gx = -12; gx <= 12; gx++) {
    for (let gz = -12; gz <= 12; gz++) {
      world.setBlock(gx, 63, gz, B.stone);
    }
  }
  world.setBlock(-5, 64, -5, B.anvil);
  world.setBlock(5, 64, -5, B.runeloom);
  world.setBlock(-5, 64, 5, B.workbench);
  world.setBlock(5, 64, 5, B.town_pylon);

  // Buried anchor encased in solid stone underground — must be skipped
  for (let bx = -1; bx <= 1; bx++) {
    for (let by = 60; by <= 62; by++) {
      for (let bz = -1; bz <= 1; bz++) {
        world.setBlock(bx, by, bz, B.stone);
      }
    }
  }
  world.setBlock(0, 61, 0, B.anvil);

  const scanned = scanNearbyTownAccents(world, 0, 64, 0, 12, 16, 6);
  const detectedKinds = new Set(scanned.map((a) => a.kind));
  for (const kind of EXPECTED_KINDS) {
    assert.ok(
      detectedKinds.has(kind),
      `scanNearbyTownAccents must detect ${kind} in stone courtyard (detected: ${[...detectedKinds].join(', ')})`,
    );
  }

  const hasBuried = scanned.some((a) => a.y <= 61 && Math.abs(a.x) <= 2 && Math.abs(a.z) <= 2);
  assert.equal(hasBuried, false, 'scanNearbyTownAccents must skip buried anchor blocks');
});

test('TownAccentsView throttles stationary world scans, rescans past scanInterval, clears immediately on dim switch (1 or 2, even with world = null), and rescans cleanly on dim = 0 return', () => {
  const world = new MockTownWorld();
  for (let gx = -8; gx <= 8; gx++) {
    for (let gz = -8; gz <= 8; gz++) {
      world.setBlock(gx, 63, gz, B.stone);
    }
  }
  world.setBlock(2, 64, 2, B.anvil);

  const view = new TownAccentsView(undefined, {
    scanRadius: 8,
    scanYRadius: 4,
    scanInterval: 0.5,
  });

  // Initial scan at t = 1.0 in Overworld (dim = 0)
  view.update(1 / 60, 1.0, 0, 64, 0, 0, world, 0.3);
  const readsAfterInitial = world.readCount;
  assert.ok(readsAfterInitial > 0, 'initial Overworld update must scan nearby town anchors');
  assert.ok(view.activeCount >= 1, `initial scan must mount forge_signpost accent (got ${view.activeCount})`);
  assert.ok(view.visibleCount >= 1, `initial scan accent must be visible (got ${view.visibleCount})`);

  // Stationary frames within scanInterval (0.5s) must perform 0 extra world reads
  view.update(0.1, 1.1, 0, 64, 0, 0, world, 0.3);
  view.update(0.15, 1.25, 0, 64, 0, 0, world, 0.3);
  view.update(0.15, 1.4, 0, 64, 0, 0, world, 0.3);
  assert.equal(
    world.readCount,
    readsAfterInitial,
    `stationary updates within scanInterval must make 0 extra world reads (${readsAfterInitial} -> ${world.readCount})`,
  );

  // Advancing past scanInterval triggers a rescan and picks up newly placed anchor
  world.setBlock(-3, 64, -3, B.town_pylon);
  view.update(0.25, 1.65, 0, 64, 0, 0, world, 0.3);
  const readsAfterRescan = world.readCount;
  assert.ok(
    readsAfterRescan > readsAfterInitial,
    'update past scanInterval must trigger a fresh world scan',
  );
  assert.ok(
    view.activeCount >= 2,
    `rescan past scanInterval must detect second town anchor (got ${view.activeCount})`,
  );

  // Switching to Hollow (dim = 1) with world = null immediately clears active accents
  view.update(1 / 60, 1.7, 0, 40, 0, 1, null, 0.3);
  assert.equal(view.activeCount, 0, 'dim=1 switch with world=null must immediately clear activeCount to 0');
  assert.equal(view.visibleCount, 0, 'dim=1 switch with world=null must immediately hide all accents');

  // Mount accents again then switch to Skyrift (dim = 2) with world = null -> immediately clears
  view.setAccents(makeAllFourAccents(63), 0);
  view.update(1 / 60, 1.8, 0, 64, 0, 0, null, 0.3);
  assert.equal(view.activeCount, 4);
  view.update(1 / 60, 1.9, 0, 96, 0, 2, null, 0.3);
  assert.equal(view.activeCount, 0, 'dim=2 switch with world=null must immediately clear activeCount to 0');
  assert.equal(view.visibleCount, 0, 'dim=2 switch with world=null must immediately hide all accents');

  // Returning to Overworld (dim = 0) rescans cleanly
  const readsBeforeReturn = world.readCount;
  view.update(1 / 60, 2.0, 0, 64, 0, 0, world, 0.3);
  assert.ok(
    world.readCount > readsBeforeReturn,
    'returning to dim=0 must immediately rescan world for town accents',
  );
  assert.ok(view.activeCount >= 2, `returning to dim=0 must remount town accents (got ${view.activeCount})`);
  assert.ok(view.visibleCount >= 2, `returning to dim=0 must show remounted town accents (got ${view.visibleCount})`);

  view.dispose();
});

// ----------------------------------------------------------------------------
// 6. 120-Frame Zero-Hitch Budget, NaN Resilience, clear() & Idempotent dispose()
// ----------------------------------------------------------------------------

test('TownAccentsView meets 120-frame zero-hitch budget (< 300ms), resists NaN/Infinity/negative/huge inputs, clears cleanly, and disposes idempotently', () => {
  const scene = new THREE.Scene();
  const view = new TownAccentsView(scene);

  view.setAccents(makeAllFourAccents(63), 0);

  // Warm up 5 frames
  for (let i = 0; i < 5; i++) {
    view.update(1 / 60, i * (1 / 60), 0, 64, 0, 0, null, 0.5);
  }

  // 120-frame loop across all 4 active accents
  const t0 = performance.now();
  for (let frame = 0; frame < 120; frame++) {
    const t = 1 + frame * (1 / 60);
    view.update(
      1 / 60,
      t,
      Math.sin(t) * 5,
      64,
      Math.cos(t) * 5,
      0,
      null,
      (0.25 + frame / 120) % 1,
    );
  }
  const elapsedMs = performance.now() - t0;
  assert.ok(
    elapsedMs < 300,
    `120-frame TownAccentsView budget exceeded: total=${elapsedMs.toFixed(2)}ms (limit < 300ms)`,
  );
  assertAllTransformsFinite(view.group, '120-frame-benchmark');

  // NaN / Infinity / negative / huge dt, time, px/py/pz, dayClock resilience
  const badCalls: Array<[number, number, number, number, number, number, TownAccentWorldReader | null, number]> = [
    [Number.NaN, 5.0, 0, 64, 0, 0, null, 0.5],
    [-0.5, 5.1, 0, 64, 0, 0, null, Number.NaN],
    [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 0, 64, 0, 0, null, Number.POSITIVE_INFINITY],
    [9999, Number.NaN, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 0, null, -999],
  ];
  for (let i = 0; i < badCalls.length; i++) {
    const args = badCalls[i];
    assert.doesNotThrow(() => view.update(...args), `bad input #${i} must not throw`);
    assertAllTransformsFinite(view.group, `bad input #${i}`);
  }

  // Clean recovery after extreme inputs
  view.update(1 / 60, 6.0, 0, 64, 0, 0, null, 0.75);
  assertAllTransformsFinite(view.group, 'post-NaN recovery');
  assert.ok(view.visibleCount >= 4, 'view must recover cleanly after NaN inputs');

  // clear() hides all accents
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
    () => view.setAccents(makeAllFourAccents(63), 0),
    'setAccents() after dispose() must be safe',
  );
  assert.doesNotThrow(
    () => view.update(1 / 60, 7.0, 0, 64, 0, 0, null, 0.5),
    'update() after dispose() must be a safe no-op',
  );
  assert.equal(view.group.parent, null, 'post-dispose calls must not re-attach group to scene');
});
