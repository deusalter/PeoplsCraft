// Unit & Craft Audit tests for Sculpted 3D Articulated Treasure Chests & Reliquaries
// (`TreasureChestsView`) — Milestone A25: verifies strict zero-BoxGeometry, zero-AdditiveBlending
// (NormalBlending only including every ShaderMaterial), sRGB-to-linear decoding
// (Math.pow(..., 2.2)), horizontal top-cap rim attenuation (ny * ny), mandatory top-cap linear
// luminance (<= 0.65 + 0.005) & max-vert-color (<= 0.90 + 0.005) guard across >= 50 upward-facing
// vertices per chest, WebGL2 ShaderMaterial `color` attribute guard (`vertexColors === true` paired
// with matching `geometry.attributes.color`), clamped HDR (TREASURE_CHESTS_MAX_HDR === 1.8,
// effective vertexColor*materialColor <= 1.85, material colors, emissive*emissiveIntensity & shader
// Color uniforms <= 1.805, fragment shader vec3(1.8) + min/clamp), TREASURE_CHESTS_PROXIMITY_RADIUS
// === 8.0, TREASURE_CHESTS_DEFAULT_POOL_SIZE === 24, TREASURE_CHESTS_TOP_CAP_MAX_LINEAR_LUMA ===
// 0.65, TREASURE_CHESTS_MAX_VERT_COLOR === 0.9, exact 4 TREASURE_CHEST_KINDS
// (`oak_wayfarer_chest`, `gilt_crucible_coffer`, `frost_vault_strongbox`,
// `nightlord_eclipse_casket`) & complete TREASURE_CHEST_SPECS metadata, strict flush grounding
// (|minY - 64.0| <= 0.005) across BOTH closed (`openT = 0`) AND wide-open (`openT = 1`) states
// with closed height in [0.95, 1.65] and openMaxY > closedMaxY + 0.25, true articulated rear-hinge
// `lidPivot` curve (`closed -> anticipation latch pop -> overshoot -> settled open` with
// `getLidAngle(id)` matching `lidPivot.rotation.x` within 1e-4), smooth time-driven `openT` ramp &
// live reward plume/motes/eclipse-seal animation (<= 1.78 HDR, NormalBlending), proximity discovery
// glow boost on closed chests (`gilt_crucible_coffer`, `nightlord_eclipse_casket`, <= 1.78 HDR),
// zero-allocation 24-slot pooling capacity & lifecycle (`maxChests === 24`, 24 simultaneous chests,
// 25th cleanly ignored, `setChest`/`removeChest`/`syncChests`/`clear`), 120-frame performance
// budget across 8 active chests (< 300ms), NaN/Infinity/negative/huge bad-input resilience & clean
// recovery, and idempotent `dispose()`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import {
  TREASURE_CHEST_KINDS,
  TREASURE_CHEST_SPECS,
  TREASURE_CHESTS_DEFAULT_POOL_SIZE,
  TREASURE_CHESTS_MAX_HDR,
  TREASURE_CHESTS_MAX_VERT_COLOR,
  TREASURE_CHESTS_PROXIMITY_RADIUS,
  TREASURE_CHESTS_TOP_CAP_MAX_LINEAR_LUMA,
  TreasureChestsView,
  type TreasureChestEntry,
  type TreasureChestKind,
} from '../../src/render/treasureChestsView';

const TREASURE_CHESTS_SRC = path.resolve(process.cwd(), 'src/render/treasureChestsView.ts');
const MAX_EFFECTIVE_HDR = 1.85;
const MAX_HDR_UNIFORM = 1.805;
const MAX_PALETTE_HDR = 1.8;
const MAX_ACTIVE_HDR = 1.78;
const TOP_CAP_MAX_LINEAR_LUMA = 0.65;
const TOP_CAP_LUMA_TOLERANCE = 0.005;
const MAX_VERT_COLOR_TOLERANCE = 0.005;
const HDR_EPS = 1e-4;

const EXPECTED_KINDS: readonly TreasureChestKind[] = [
  'oak_wayfarer_chest',
  'gilt_crucible_coffer',
  'frost_vault_strongbox',
  'nightlord_eclipse_casket',
];

function makeChest(
  id: string,
  kind: TreasureChestKind,
  x: number,
  y: number,
  z: number,
  overrides: Partial<TreasureChestEntry> = {},
): TreasureChestEntry {
  return {
    id,
    kind,
    x,
    y,
    z,
    yaw: 0,
    scale: 1,
    ...overrides,
  };
}

function makeAllFourChests(baseY = 64.0, overrides: Partial<TreasureChestEntry> = {}): TreasureChestEntry[] {
  return [
    makeChest('chest-oak-1', 'oak_wayfarer_chest', -12, baseY, -10, { yaw: 0.2, ...overrides }),
    makeChest('chest-gilt-1', 'gilt_crucible_coffer', 12, baseY, -10, { yaw: -0.35, ...overrides }),
    makeChest('chest-frost-1', 'frost_vault_strongbox', -12, baseY, 12, { yaw: 0.45, ...overrides }),
    makeChest('chest-eclipse-1', 'nightlord_eclipse_casket', 12, baseY, 12, { yaw: -0.25, ...overrides }),
  ];
}

function makeEightChests(baseY = 64.0): TreasureChestEntry[] {
  const entries: TreasureChestEntry[] = [];
  for (let i = 0; i < 8; i++) {
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    const angle = (i / 8) * Math.PI * 2;
    const radius = 16;
    entries.push(
      makeChest(
        `chest-bench-${i}`,
        kind,
        Math.cos(angle) * radius,
        baseY,
        Math.sin(angle) * radius,
        {
          yaw: angle * 0.5,
          scale: 0.95 + (i % 3) * 0.05,
          openT: i % 2 === 0 ? 1.0 : 0.0,
          snapOpen: true,
        },
      ),
    );
  }
  return entries;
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

function isOpaqueStructuralMesh(mesh: THREE.Mesh): boolean {
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  return mats.some((mat) => {
    if (mat instanceof THREE.ShaderMaterial) return false;
    if (mat.transparent === true) return false;
    if (mat.depthWrite === false) return false;
    return true;
  });
}

function stripGlslComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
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
        `${label}: every material (including every ShaderMaterial) must use THREE.NormalBlending`,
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
        if (er > 0.1 || eg > 0.1 || eb > 0.1) hdrMeshes++;
      }

      if (mat instanceof THREE.ShaderMaterial) {
        shaderMaterials++;
        if (vis) visibleShaderMaterials++;

        // WebGL2 ShaderMaterial attribute guard: any vertexShader reading `color`
        // MUST set `vertexColors: true` AND pair with a matching `geometry.attributes.color`.
        const vsSrc = stripGlslComments(mat.vertexShader);
        if (/\bcolor\b/.test(vsSrc)) {
          assert.equal(
            mat.vertexColors,
            true,
            `${label}: ShaderMaterial.vertexShader references 'color' without mat.vertexColors === true (WebGL2 compile guard)`,
          );
          const colAttr = obj.geometry.attributes.color as THREE.BufferAttribute | undefined;
          assert.ok(
            colAttr && colAttr.count === pos.count,
            `${label}: ShaderMaterial.vertexShader references 'color' without matching geometry.attributes.color (got ${colAttr?.count ?? 0} vs ${pos.count})`,
          );
        }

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

function computeMeshExactWorldBox(mesh: THREE.Mesh, outBox = new THREE.Box3()): THREE.Box3 {
  outBox.makeEmpty();
  const pos = mesh.geometry.attributes.position as THREE.BufferAttribute | undefined;
  if (!pos) return outBox;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
    outBox.expandByPoint(v);
  }
  return outBox;
}

function computeVisibleStructuralWorldBounds(root: THREE.Object3D): {
  box: THREE.Box3;
  structuralMeshCount: number;
} {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const meshBox = new THREE.Box3();
  let structuralMeshCount = 0;

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, root)) return;
    if (!isOpaqueStructuralMesh(obj)) return;
    computeMeshExactWorldBox(obj, meshBox);
    if (meshBox.isEmpty()) return;
    box.union(meshBox);
    structuralMeshCount++;
  });

  return { box, structuralMeshCount };
}

interface VisibleSnapshot {
  visibleMeshCount: number;
  positions: number[];
  rotations: number[];
  scales: number[];
  worldPositions: number[];
  worldScales: number[];
  shaderTimes: number[];
  shaderNumericUniformsSum: number;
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
  const worldScales: number[] = [];
  const shaderTimes: number[] = [];
  let shaderNumericUniformsSum = 0;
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
    worldScales.push(tmpScale.x, tmpScale.y, tmpScale.z);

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
            if (uName === 'uTime') {
              shaderTimes.push(val);
            } else if (Number.isFinite(val)) {
              shaderNumericUniformsSum += val;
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
    worldScales,
    shaderTimes,
    shaderNumericUniformsSum,
    colors,
    hdrBrightnessSum,
    hdrPeakChannel,
  };
}

function l1Diff(a: readonly number[], b: readonly number[]): number {
  const n = Math.min(a.length, b.length);
  let sum = Math.abs(a.length - b.length);
  for (let i = 0; i < n; i++) {
    sum += Math.abs(b[i] - a[i]);
  }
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

function findVisibleLidPivot(root: THREE.Object3D): THREE.Object3D | null {
  let found: THREE.Object3D | null = null;
  root.traverse((obj) => {
    if (found) return;
    if (!isEffectivelyVisible(obj, root)) return;
    if (obj.name === 'lidPivot') {
      found = obj;
    }
  });
  return found;
}

// ----------------------------------------------------------------------------
// 1. Static Source, 3D Craft, Top-Cap Shading & WebGL2 Shader Safety Audit
// ----------------------------------------------------------------------------

test('TreasureChestsView enforces zero BoxGeometry, zero AdditiveBlending, sRGB-to-linear decoding, horizontal top-cap rim attenuation, WebGL2 color-attribute safety, exact specs & constants, clamped HDR <= 1.8 across all 4 chests, and vec3(1.8) shader clamps', () => {
  const src = fs.readFileSync(TREASURE_CHESTS_SRC, 'utf8');
  assert.equal(
    /\bBoxGeometry\b/.test(src),
    false,
    'src/render/treasureChestsView.ts must contain ZERO BoxGeometry',
  );
  assert.equal(
    /\bBoxBufferGeometry\b/.test(src),
    false,
    'src/render/treasureChestsView.ts must contain ZERO BoxBufferGeometry',
  );
  assert.equal(
    /\bAdditiveBlending\b/.test(src),
    false,
    'src/render/treasureChestsView.ts must contain ZERO AdditiveBlending',
  );
  assert.ok(
    /Math\.pow\s*\([^)]*,\s*2\.2\s*\)/.test(src),
    'src/render/treasureChestsView.ts must include sRGB-to-linear decoding via Math.pow(..., 2.2)',
  );
  assert.ok(
    /\bny\s*\*\s*ny\b/.test(src),
    'src/render/treasureChestsView.ts vertex baker must include horizontal top-cap rim attenuation (ny * ny)',
  );

  assert.equal(
    TREASURE_CHESTS_MAX_HDR,
    1.8,
    `TREASURE_CHESTS_MAX_HDR must be strictly 1.8 (got ${TREASURE_CHESTS_MAX_HDR})`,
  );
  assert.equal(
    TREASURE_CHESTS_PROXIMITY_RADIUS,
    8.0,
    `TREASURE_CHESTS_PROXIMITY_RADIUS must be strictly 8.0 (got ${TREASURE_CHESTS_PROXIMITY_RADIUS})`,
  );
  assert.equal(
    TREASURE_CHESTS_DEFAULT_POOL_SIZE,
    24,
    `TREASURE_CHESTS_DEFAULT_POOL_SIZE must be strictly 24 (got ${TREASURE_CHESTS_DEFAULT_POOL_SIZE})`,
  );
  assert.equal(
    TREASURE_CHESTS_TOP_CAP_MAX_LINEAR_LUMA,
    0.65,
    `TREASURE_CHESTS_TOP_CAP_MAX_LINEAR_LUMA must be strictly 0.65 (got ${TREASURE_CHESTS_TOP_CAP_MAX_LINEAR_LUMA})`,
  );
  assert.equal(
    TREASURE_CHESTS_MAX_VERT_COLOR,
    0.9,
    `TREASURE_CHESTS_MAX_VERT_COLOR must be strictly 0.9 (got ${TREASURE_CHESTS_MAX_VERT_COLOR})`,
  );

  assert.equal(
    TREASURE_CHEST_KINDS.length,
    EXPECTED_KINDS.length,
    `TREASURE_CHEST_KINDS must contain exactly ${EXPECTED_KINDS.length} chest kinds`,
  );
  assert.deepEqual(
    [...TREASURE_CHEST_KINDS].sort(),
    [...EXPECTED_KINDS].sort(),
    'TREASURE_CHEST_KINDS must contain the exact 4 sculpted treasure chest kinds',
  );

  for (const kind of EXPECTED_KINDS) {
    const spec = TREASURE_CHEST_SPECS[kind];
    assert.ok(spec, `TREASURE_CHEST_SPECS.${kind} must be defined`);
    assert.equal(spec.kind, kind, `TREASURE_CHEST_SPECS.${kind}.kind must match key`);
    assert.ok(
      typeof spec.label === 'string' && spec.label.trim().length > 0,
      `TREASURE_CHEST_SPECS.${kind}.label must be a non-empty string`,
    );
    assert.ok(
      (typeof spec.rarityTier === 'string' && spec.rarityTier.trim().length > 0) ||
        (typeof spec.rarityTier === 'number' && Number.isFinite(spec.rarityTier) && spec.rarityTier > 0),
      `TREASURE_CHEST_SPECS.${kind}.rarityTier must be a valid non-empty string or positive number`,
    );
    assert.ok(
      Number.isFinite(spec.footprintRadius) && spec.footprintRadius > 0,
      `TREASURE_CHEST_SPECS.${kind}.footprintRadius must be > 0 (got ${spec.footprintRadius})`,
    );
    assert.ok(
      Number.isFinite(spec.approxWidth) && spec.approxWidth >= 1.4,
      `TREASURE_CHEST_SPECS.${kind}.approxWidth must be >= 1.4 (got ${spec.approxWidth})`,
    );
    assert.ok(
      Number.isFinite(spec.approxHeightClosed) && spec.approxHeightClosed >= 1.0,
      `TREASURE_CHEST_SPECS.${kind}.approxHeightClosed must be >= 1.0 (got ${spec.approxHeightClosed})`,
    );
    assert.ok(
      Number.isFinite(spec.approxHeightOpen) && spec.approxHeightOpen > spec.approxHeightClosed,
      `TREASURE_CHEST_SPECS.${kind}.approxHeightOpen (${spec.approxHeightOpen}) must exceed approxHeightClosed (${spec.approxHeightClosed})`,
    );
    assert.ok(
      Number.isFinite(spec.maxHdr) && spec.maxHdr > 0 && spec.maxHdr <= MAX_PALETTE_HDR,
      `TREASURE_CHEST_SPECS.${kind}.maxHdr must be in (0, ${MAX_PALETTE_HDR}] (got ${spec.maxHdr})`,
    );
  }

  const scene = new THREE.Scene();
  const view = new TreasureChestsView(scene);
  assert.equal(view.group.parent, scene, 'TreasureChestsView must mount its group into the supplied scene');
  assert.equal(view.root, view.group, 'TreasureChestsView.root must alias TreasureChestsView.group');

  // Mount ALL 4 treasure chests simultaneously wide open (openT: 1.0, snapOpen: true) via syncChests
  view.syncChests(makeAllFourChests(64.0, { openT: 1.0, snapOpen: true }), 1 / 60, 1.0);
  assert.equal(view.activeCount(), 4, 'all 4 treasure chests must be active simultaneously');

  const stats = assertCraftStandards(view.group, 'TreasureChestsView(all-4-kinds@openT=1.0)');
  assertAllTransformsFinite(view.group, 'TreasureChestsView(all-4-kinds@openT=1.0)');

  assert.ok(
    stats.totalMeshes >= 16,
    `expected sculpted multi-part treasure chests with >= 16 meshes (got ${stats.totalMeshes})`,
  );
  assert.ok(
    stats.visibleMeshes >= 16,
    `expected >= 16 visible sculpted meshes across all 4 treasure chests (got ${stats.visibleMeshes})`,
  );
  assert.ok(
    stats.visibleVertices >= 600,
    `expected rich sculpted vertex budget across all 4 treasure chests (got ${stats.visibleVertices})`,
  );
  assert.ok(
    stats.visibleShaderMaterials >= 1,
    `expected >= 1 active ShaderMaterial across all 4 open treasure chests (got ${stats.visibleShaderMaterials})`,
  );

  view.dispose();
  assert.equal(view.group.parent, null, 'dispose() must detach group from scene');
});

// ----------------------------------------------------------------------------
// 2. Mandatory Top-Cap Linear Luminance (<= 0.65) & Max-Vert-Color (<= 0.90) Guard Audit
// ----------------------------------------------------------------------------

test('All 4 TreasureChestsView chests satisfy max-vert-color (<= 0.905) and top-cap linear luminance guard (ny > 0.5 => luma <= 0.655) across >= 50 upward-facing vertices per chest', () => {
  const groundY = 64.0;
  const maxAllowedVertChannel = TREASURE_CHESTS_MAX_VERT_COLOR + MAX_VERT_COLOR_TOLERANCE;
  const maxAllowedLuma = TOP_CAP_MAX_LINEAR_LUMA + TOP_CAP_LUMA_TOLERANCE;
  const view = new TreasureChestsView();

  for (const kind of EXPECTED_KINDS) {
    view.clear();
    view.setChest(makeChest(`topcap-${kind}`, kind, 0, groundY, 0, { openT: 0, snapOpen: true }));
    view.update(1 / 60, 1.0);
    view.group.updateMatrixWorld(true);

    assert.equal(view.activeCount(), 1, `${kind}: expected activeCount() === 1 when mounted individually`);

    let auditedMeshCount = 0;
    let totalAuditedVerts = 0;
    let upwardVertexCount = 0;
    let peakVertChannel = 0;
    let peakTopCapLuma = 0;

    view.group.traverse((obj: THREE.Object3D) => {
      if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, view.group)) return;
      const nrm = obj.geometry.attributes.normal as THREE.BufferAttribute | undefined;
      const col = obj.geometry.attributes.color as THREE.BufferAttribute | undefined;
      if (!nrm || !col || nrm.count !== col.count) return;

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!(mat instanceof THREE.MeshBasicMaterial)) continue;
        if (mat.vertexColors !== true) continue;
        if (mat.toneMapped === false) continue;
        if (mat.transparent === true || mat.depthWrite === false) continue;

        auditedMeshCount++;
        const mr = mat.color.r;
        const mg = mat.color.g;
        const mb = mat.color.b;

        for (let i = 0; i < nrm.count; i++) {
          totalAuditedVerts++;
          const vr = col.getX(i);
          const vg = col.getY(i);
          const vb = col.getZ(i);
          const r = vr * mr;
          const g = vg * mg;
          const b = vb * mb;

          const chanMax = Math.max(vr, vg, vb, r, g, b);
          if (chanMax > peakVertChannel) peakVertChannel = chanMax;

          assert.ok(
            Number.isFinite(vr) &&
              Number.isFinite(vg) &&
              Number.isFinite(vb) &&
              vr <= maxAllowedVertChannel &&
              vg <= maxAllowedVertChannel &&
              vb <= maxAllowedVertChannel &&
              r <= maxAllowedVertChannel &&
              g <= maxAllowedVertChannel &&
              b <= maxAllowedVertChannel,
            `${kind}: vertex #${i} exceeded max-vert-color cap (${maxAllowedVertChannel.toFixed(4)}): raw=(${vr.toFixed(4)},${vg.toFixed(4)},${vb.toFixed(4)}), eff=(${r.toFixed(4)},${g.toFixed(4)},${b.toFixed(4)})`,
          );

          const ny = nrm.getY(i);
          if (ny <= 0.5) continue;

          upwardVertexCount++;
          const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          if (luma > peakTopCapLuma) peakTopCapLuma = luma;

          assert.ok(
            Number.isFinite(luma) && luma <= maxAllowedLuma,
            `${kind}: top-cap vertex #${i} (ny=${ny.toFixed(3)}) exceeded linear luminance cap: luma=${luma.toFixed(4)} > ${maxAllowedLuma.toFixed(4)} (rgb=${r.toFixed(3)},${g.toFixed(3)},${b.toFixed(3)})`,
          );
        }
      }
    });

    assert.ok(
      auditedMeshCount >= 1,
      `${kind}: expected >= 1 visible opaque non-emissive vertex-colored MeshBasicMaterial mesh (got ${auditedMeshCount})`,
    );
    assert.ok(
      totalAuditedVerts >= 50,
      `${kind}: expected >= 50 audited vertices (got ${totalAuditedVerts})`,
    );
    assert.ok(
      upwardVertexCount >= 50,
      `${kind}: expected >= 50 upward-facing vertices (ny > 0.5) audited (got ${upwardVertexCount})`,
    );
    assert.ok(
      peakVertChannel <= maxAllowedVertChannel,
      `${kind}: peak vertex channel ${peakVertChannel.toFixed(4)} exceeded ${maxAllowedVertChannel.toFixed(4)}`,
    );
    assert.ok(
      peakTopCapLuma <= maxAllowedLuma,
      `${kind}: peak top-cap linear luma ${peakTopCapLuma.toFixed(4)} exceeded ${maxAllowedLuma.toFixed(4)}`,
    );
  }

  view.dispose();
});

test('All 4 TreasureChestsView chests satisfy strict world-space upward linear luminance (ny_world > 0.5 => maxUpwardStaticLum <= TREASURE_CHESTS_TOP_CAP_MAX_LINEAR_LUMA = 0.65) across every static & articulated/rotating mesh in BOTH CLOSED (openT=0.0) and OPEN (openT=1.0, t=2.4s) states', () => {
  const groundY = 64.0;
  const view = new TreasureChestsView();
  const normalMatrix = new THREE.Matrix3();
  const worldNormal = new THREE.Vector3();

  const states: ReadonlyArray<{ label: string; openT: number; time: number; yaw: number }> = [
    { label: 'CLOSED(openT=0.0,t=1.0)', openT: 0.0, time: 1.0, yaw: 0.35 },
    { label: 'CLOSED(openT=0.0,t=2.4)', openT: 0.0, time: 2.4, yaw: -0.42 },
    { label: 'OPEN(openT=1.0,t=2.4)', openT: 1.0, time: 2.4, yaw: 0.35 },
  ];

  const expectedArticulatedMeshes: Record<TreasureChestKind, readonly string[]> = {
    oak_wayfarer_chest: ['oakVaultedLid', 'oakBrassClasp'],
    gilt_crucible_coffer: ['giltCrownedLid', 'giltSunburstMedallion'],
    frost_vault_strongbox: ['frostVaultLid', 'frostSilverClasps'],
    nightlord_eclipse_casket: [
      'nightlordCrescentHornLid',
      'nightlordEclipseSealRing',
      'nightlordOrbRings',
    ],
  };

  for (const kind of EXPECTED_KINDS) {
    for (const st of states) {
      view.clear();
      view.setChest(
        makeChest(`world-luma-${kind}`, kind, 0, groundY, 0, {
          yaw: st.yaw,
          openT: st.openT,
          snapOpen: true,
        }),
      );
      view.update(1 / 60, st.time);
      view.group.updateMatrixWorld(true);

      let auditedMeshCount = 0;
      let worldUpwardVertexCount = 0;
      const seenMeshNames = new Set<string>();

      view.group.traverse((obj: THREE.Object3D) => {
        if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, view.group)) return;
        const nrm = obj.geometry.attributes.normal as THREE.BufferAttribute | undefined;
        const col = obj.geometry.attributes.color as THREE.BufferAttribute | undefined;
        if (!nrm || !col || nrm.count !== col.count) return;

        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (!(mat instanceof THREE.MeshBasicMaterial)) continue;
          if (mat.vertexColors !== true) continue;
          if (mat.toneMapped === false) continue;
          if (mat.transparent === true || mat.depthWrite === false) continue;

          auditedMeshCount++;
          seenMeshNames.add(obj.name);
          normalMatrix.getNormalMatrix(obj.matrixWorld);

          const mr = mat.color.r;
          const mg = mat.color.g;
          const mb = mat.color.b;
          let maxUpwardStaticLum = 0;

          for (let i = 0; i < nrm.count; i++) {
            worldNormal.fromBufferAttribute(nrm, i).applyMatrix3(normalMatrix).normalize();
            if (worldNormal.y <= 0.5) continue;

            worldUpwardVertexCount++;
            const r = col.getX(i) * mr;
            const g = col.getY(i) * mg;
            const b = col.getZ(i) * mb;
            const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
            if (luma > maxUpwardStaticLum) maxUpwardStaticLum = luma;

            assert.ok(
              Number.isFinite(luma) && luma <= TREASURE_CHESTS_TOP_CAP_MAX_LINEAR_LUMA,
              `${kind}@${st.label} mesh '${obj.name}' vert #${i} (ny_world=${worldNormal.y.toFixed(4)}): luma=${luma.toFixed(4)} exceeded TREASURE_CHESTS_TOP_CAP_MAX_LINEAR_LUMA (${TREASURE_CHESTS_TOP_CAP_MAX_LINEAR_LUMA})`,
            );
          }

          assert.ok(
            maxUpwardStaticLum <= TREASURE_CHESTS_TOP_CAP_MAX_LINEAR_LUMA,
            `${kind}@${st.label} mesh '${obj.name}': maxUpwardStaticLum=${maxUpwardStaticLum.toFixed(4)} exceeded ${TREASURE_CHESTS_TOP_CAP_MAX_LINEAR_LUMA}`,
          );
        }
      });

      assert.ok(
        auditedMeshCount >= 3,
        `${kind}@${st.label}: expected >= 3 visible static/articulated meshes audited (got ${auditedMeshCount})`,
      );
      assert.ok(
        worldUpwardVertexCount >= 50,
        `${kind}@${st.label}: expected >= 50 world-space upward vertices (ny_world > 0.5) audited (got ${worldUpwardVertexCount})`,
      );
      for (const expectedName of expectedArticulatedMeshes[kind]) {
        assert.ok(
          seenMeshNames.has(expectedName),
          `${kind}@${st.label}: expected articulated/rotating mesh '${expectedName}' to be audited`,
        );
      }
    }
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 3. Strict Flush Grounding (|minY - 64.0| <= 0.005) Across BOTH Closed & Open States
// ----------------------------------------------------------------------------

test('All 4 TreasureChestsView chests seat strictly flush on ground (|minY - 64.0| <= 0.005) in BOTH closed (openT=0) and wide-open (openT=1) states, with closed height in [0.95, 1.65] and openMaxY > closedMaxY + 0.25', () => {
  const groundY = 64.0;
  const view = new TreasureChestsView();

  for (const kind of EXPECTED_KINDS) {
    // Closed state (openT = 0)
    view.clear();
    view.setChest(makeChest(`ground-${kind}`, kind, 0, groundY, 0, { openT: 0, snapOpen: true }));
    view.update(1 / 60, 1.0);
    view.group.updateMatrixWorld(true);
    assert.equal(view.activeCount(), 1, `${kind}@closed: expected activeCount() === 1`);

    const closedBounds = computeVisibleStructuralWorldBounds(view.group);
    assert.ok(
      closedBounds.structuralMeshCount >= 1,
      `${kind}@closed: expected >= 1 visible opaque structural mesh (got ${closedBounds.structuralMeshCount})`,
    );
    assert.equal(closedBounds.box.isEmpty(), false, `${kind}@closed: structural bounding box must be non-empty`);
    assert.ok(
      Number.isFinite(closedBounds.box.min.y) && Number.isFinite(closedBounds.box.max.y),
      `${kind}@closed: vertical bounding extents must be finite`,
    );

    const closedRelMinY = closedBounds.box.min.y - groundY;
    const closedRelMaxY = closedBounds.box.max.y - groundY;
    assert.ok(
      closedRelMinY >= -0.005 && closedRelMinY <= 0.005,
      `${kind}@closed: chest must seat flush on ground (minY - ${groundY} = ${closedRelMinY.toFixed(5)} outside [-0.005, 0.005])`,
    );
    assert.ok(
      closedRelMaxY >= 0.95 && closedRelMaxY <= 1.65,
      `${kind}@closed: closed height must be in [0.95, 1.65] (maxY - ${groundY} = ${closedRelMaxY.toFixed(4)})`,
    );
    assertCraftStandards(view.group, `grounding(${kind}@closed)`);
    assertAllTransformsFinite(view.group, `grounding(${kind}@closed)`);

    // Wide-open state (openT = 1)
    view.setChest(makeChest(`ground-${kind}`, kind, 0, groundY, 0, { openT: 1, snapOpen: true }));
    view.update(1 / 60, 1.0);
    view.group.updateMatrixWorld(true);
    assert.equal(view.activeCount(), 1, `${kind}@open: expected activeCount() === 1`);

    const openBounds = computeVisibleStructuralWorldBounds(view.group);
    assert.ok(
      openBounds.structuralMeshCount >= 1,
      `${kind}@open: expected >= 1 visible opaque structural mesh (got ${openBounds.structuralMeshCount})`,
    );
    assert.equal(openBounds.box.isEmpty(), false, `${kind}@open: structural bounding box must be non-empty`);
    assert.ok(
      Number.isFinite(openBounds.box.min.y) && Number.isFinite(openBounds.box.max.y),
      `${kind}@open: vertical bounding extents must be finite`,
    );

    const openRelMinY = openBounds.box.min.y - groundY;
    const openRelMaxY = openBounds.box.max.y - groundY;
    assert.ok(
      openRelMinY >= -0.005 && openRelMinY <= 0.005,
      `${kind}@open: hinged open lid must not sink below floor and base must stay flush (minY - ${groundY} = ${openRelMinY.toFixed(5)} outside [-0.005, 0.005])`,
    );
    assert.ok(
      openBounds.box.max.y > closedBounds.box.max.y + 0.25,
      `${kind}@open: open structural height must exceed closed height by > 0.25m (closed=${closedRelMaxY.toFixed(4)}m, open=${openRelMaxY.toFixed(4)}m)`,
    );
    assertCraftStandards(view.group, `grounding(${kind}@open)`);
    assertAllTransformsFinite(view.group, `grounding(${kind}@open)`);
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 4. True Articulated Rear Hinge `lidPivot` Curve Audit
//    (`closed -> anticipation click -> overshoot -> settled open`)
// ----------------------------------------------------------------------------

test('All 4 TreasureChestsView chests articulate a rear-hinge lidPivot matching getLidAngle(id) within 1e-4 across sealed closed (0.0), anticipation latch pop (0.14), overshoot (0.68..0.84), and wide settled open (1.0)', () => {
  const groundY = 64.0;
  const view = new TreasureChestsView();

  for (const kind of EXPECTED_KINDS) {
    const id = `hinge-${kind}`;
    view.clear();
    view.setChest(makeChest(id, kind, 0, groundY, 0, { openT: 0.0, snapOpen: true }));
    view.update(1 / 60, 1.0);

    const lidPivot = findVisibleLidPivot(view.group);
    assert.ok(
      lidPivot !== null,
      `${kind}: must expose an active visible rear-hinge Object3D named 'lidPivot'`,
    );

    const sampleAngle = (openT: number, phaseLabel: string): number => {
      view.setChest(makeChest(id, kind, 0, groundY, 0, { openT, snapOpen: true }));
      view.update(1 / 60, 1.0);
      const apiAngle = view.getLidAngle(id);
      const pivotRotX = lidPivot.rotation.x;
      assert.ok(
        Number.isFinite(apiAngle) && Number.isFinite(pivotRotX),
        `${kind}@${phaseLabel}: lid angles must be finite (api=${apiAngle}, pivot=${pivotRotX})`,
      );
      assert.ok(
        Math.abs(apiAngle - pivotRotX) <= 1e-4,
        `${kind}@${phaseLabel}: getLidAngle(${id}) (${apiAngle.toFixed(6)}) must match lidPivot.rotation.x (${pivotRotX.toFixed(6)}) within 1e-4`,
      );
      assertAllTransformsFinite(view.group, `${kind}@${phaseLabel}`);
      return apiAngle;
    };

    // 1. Sealed closed (openT = 0.0)
    const closedAngle = sampleAngle(0.0, 'closed(0.0)');
    assert.ok(
      Math.abs(closedAngle) < 0.02,
      `${kind}@closed(0.0): lid must be sealed flush (|angle|=${Math.abs(closedAngle).toFixed(5)} >= 0.02)`,
    );

    // 2. Anticipation latch pop (openT = 0.14)
    const anticAngle = sampleAngle(0.14, 'anticipation(0.14)');
    assert.ok(
      Math.abs(anticAngle) > 0.015 && Math.abs(anticAngle) < 0.25,
      `${kind}@anticipation(0.14): lid must exhibit small anticipation latch pop in (0.015, 0.25) rad (got |angle|=${Math.abs(anticAngle).toFixed(5)})`,
    );

    // 3. Peak overshoot across openT = 0.68..0.84
    let peakOvershootAngle = 0;
    const overshootSamples = [0.68, 0.7, 0.72, 0.74, 0.76, 0.78, 0.8, 0.82, 0.84];
    for (const t of overshootSamples) {
      const a = sampleAngle(t, `overshoot(${t.toFixed(2)})`);
      if (Math.abs(a) > Math.abs(peakOvershootAngle)) {
        peakOvershootAngle = a;
      }
    }

    // 4. Settled wide open (openT = 1.0)
    const settledOpenAngle = sampleAngle(1.0, 'settled-open(1.0)');
    assert.ok(
      Math.abs(settledOpenAngle) >= 1.35 && Math.abs(settledOpenAngle) <= 1.95,
      `${kind}@settled-open(1.0): settled open lid angle must be in [1.35, 1.95] rad (got |angle|=${Math.abs(settledOpenAngle).toFixed(5)})`,
    );
    assert.ok(
      Math.abs(peakOvershootAngle) >= Math.abs(settledOpenAngle),
      `${kind}: lid hinge curve across 0.68..0.84 must exhibit overshoot >= settled open angle (|peak|=${Math.abs(peakOvershootAngle).toFixed(5)} < |settled|=${Math.abs(settledOpenAngle).toFixed(5)})`,
    );
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 5. Smooth Time-Driven `openT` Ramp & Reward Plume / Motes Live Animation Audit
// ----------------------------------------------------------------------------

test('TreasureChestsView smoothly ramps openT without instant teleport when snapOpen is omitted, and all 4 open chests animate rising reward motes, reward plume uTime & eclipse seal (motion + shaderTimeDelta > 0.08) within NormalBlending & <= 1.78 HDR', () => {
  const groundY = 64.0;

  // Part A: Smooth time-driven openT ramp without snapOpen
  {
    const view = new TreasureChestsView();
    const id = 'ramp-chest-1';

    view.setChest(makeChest(id, 'gilt_crucible_coffer', 0, groundY, 0, { openT: 0, snapOpen: true }));
    view.update(1 / 60, 0.1);
    assert.ok(
      view.getOpenT(id) < 0.01,
      `initial snapped closed openT must be ~0 (got ${view.getOpenT(id)})`,
    );

    // Command openT = 1.0 WITHOUT snapOpen -> must smoothly ramp over time
    view.setChest(makeChest(id, 'gilt_crucible_coffer', 0, groundY, 0, { openT: 1.0 }));

    let prevT = view.getOpenT(id);
    let sawIntermediate = false;
    const totalTicks = 120;

    for (let tick = 1; tick <= totalTicks; tick++) {
      view.update(1 / 60, 0.1 + tick * (1 / 60));
      const curT = view.getOpenT(id);
      assert.ok(
        Number.isFinite(curT) && curT >= 0 && curT <= 1,
        `tick ${tick}: getOpenT must remain finite in [0, 1] (got ${curT})`,
      );
      assert.ok(
        curT >= prevT - 1e-6,
        `tick ${tick}: openT ramp must be monotonically non-decreasing (${prevT.toFixed(5)} -> ${curT.toFixed(5)})`,
      );
      if (tick === 1) {
        assert.ok(
          curT > 0.0 && curT < 0.95,
          `tick 1: omitting snapOpen must ramp smoothly instead of teleporting to 1.0 (got ${curT.toFixed(5)})`,
        );
      }
      if (curT > 0.08 && curT < 0.92) {
        sawIntermediate = true;
      }
      prevT = curT;
    }

    assert.equal(
      sawIntermediate,
      true,
      'smooth time-driven openT ramp must pass through intermediate values in (0.08, 0.92)',
    );
    assert.ok(
      prevT > 0.85,
      `after ${totalTicks} ticks (2.0s), openT must approach target 1.0 (got ${prevT.toFixed(5)})`,
    );
    assertAllTransformsFinite(view.group, 'openT-smooth-ramp');
    view.dispose();
  }

  // Part B: Reward plume, rising reward light-motes & floating eclipse seal live animation across all 4 chests
  {
    const view = new TreasureChestsView();

    for (const kind of EXPECTED_KINDS) {
      const id = `anim-${kind}`;
      view.clear();
      view.setChest(makeChest(id, kind, 0, groundY, 0, { openT: 1.0, snapOpen: true }));
      view.update(1 / 60, 0.2, 24.0, groundY, 0.0);

      assertCraftStandards(view.group, `${kind}@open-t0.2`);
      const snapA = captureVisibleSnapshot(view.group);
      assert.ok(
        snapA.hdrPeakChannel <= MAX_ACTIVE_HDR + HDR_EPS,
        `${kind}@t=0.2 peak HDR must stay <= ${MAX_ACTIVE_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
      );

      let prevSnap = snapA;
      let motion = 0;
      for (let step = 1; step <= 8; step++) {
        const simTime = 0.2 + step * 0.1;
        view.update(0.1, simTime, 24.0, groundY, 0.0);
        const currSnap = captureVisibleSnapshot(view.group);
        motion +=
          l1Diff(prevSnap.positions, currSnap.positions) +
          angularL1Diff(prevSnap.rotations, currSnap.rotations) +
          l1Diff(prevSnap.scales, currSnap.scales);

        assert.ok(
          currSnap.hdrPeakChannel <= MAX_ACTIVE_HDR + HDR_EPS,
          `${kind}@step-${step} peak HDR must stay <= ${MAX_ACTIVE_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
        );
        assertAllTransformsFinite(view.group, `${kind}@step-${step}`);
        prevSnap = currSnap;
      }

      const snapB = prevSnap;
      assert.equal(
        snapB.shaderTimes.length,
        snapA.shaderTimes.length,
        `${kind}: shader count must remain consistent across animation steps`,
      );
      assert.ok(
        snapA.shaderTimes.length >= 1,
        `${kind}: open chest must expose >= 1 visible reward plume shader with uTime`,
      );

      let shaderTimeDelta = 0;
      for (let i = 0; i < snapA.shaderTimes.length; i++) {
        const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
        assert.ok(
          dtUniform > 0.1,
          `${kind}: reward plume shader uTime[${i}] must advance (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
        );
        shaderTimeDelta += dtUniform;
      }

      assert.ok(
        motion > 0.02,
        `${kind}: rising reward motes / animated ornaments must produce measurable transform motion (got ${motion.toFixed(5)})`,
      );
      assert.ok(
        motion + shaderTimeDelta > 0.08,
        `${kind}: combined motion + shaderTimeDelta must exceed 0.08 (motion=${motion.toFixed(4)}, shaderTimeDelta=${shaderTimeDelta.toFixed(4)})`,
      );

      if (kind === 'nightlord_eclipse_casket') {
        assert.ok(
          motion > 0.05,
          `nightlord_eclipse_casket floating eclipse seal + motes must exhibit clear live motion (got ${motion.toFixed(5)})`,
        );
      }

      assertCraftStandards(view.group, `${kind}@open-t1.0`);
    }

    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 6. Proximity Discovery Glow Boost (Closed Chests)
// ----------------------------------------------------------------------------

test('Closed gilt_crucible_coffer and nightlord_eclipse_casket smoothly brighten HDR discovery glow when player approaches from FAR (px=24) to CLOSE (px=1.5) over 30 ticks while staying strictly <= 1.78 HDR', () => {
  const groundY = 64.0;
  const auditedKinds: readonly TreasureChestKind[] = [
    'gilt_crucible_coffer',
    'nightlord_eclipse_casket',
  ];

  for (const kind of auditedKinds) {
    const id = `prox-${kind}`;

    // Phase-matched FAR vs CLOSE comparison at identical final timestamp (eliminates pulse phase bias)
    const farView = new TreasureChestsView();
    farView.setChest(makeChest(id, kind, 0, groundY, 0, { openT: 0, snapOpen: true }));
    for (let tick = 1; tick <= 30; tick++) {
      farView.update(1 / 30, tick * (1 / 30), 24.0, groundY, 0.0);
      const snap = captureVisibleSnapshot(farView.group);
      assert.ok(
        snap.hdrPeakChannel <= MAX_ACTIVE_HDR + HDR_EPS,
        `${kind}@FAR tick ${tick} peak HDR must stay <= ${MAX_ACTIVE_HDR} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
    }
    const farSnap = captureVisibleSnapshot(farView.group);
    assertCraftStandards(farView.group, `${kind}@FAR`);
    farView.dispose();

    const closeView = new TreasureChestsView();
    closeView.setChest(makeChest(id, kind, 0, groundY, 0, { openT: 0, snapOpen: true }));
    for (let tick = 1; tick <= 30; tick++) {
      closeView.update(1 / 30, tick * (1 / 30), 1.5, groundY, 0.0);
      const snap = captureVisibleSnapshot(closeView.group);
      assert.ok(
        snap.hdrPeakChannel <= MAX_ACTIVE_HDR + HDR_EPS,
        `${kind}@CLOSE tick ${tick} peak HDR must stay <= ${MAX_ACTIVE_HDR} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
    }
    const closeSnap = captureVisibleSnapshot(closeView.group);
    assertCraftStandards(closeView.group, `${kind}@CLOSE`);
    closeView.dispose();

    assert.ok(
      closeSnap.hdrBrightnessSum > farSnap.hdrBrightnessSum + 0.02,
      `${kind}: closed chest HDR discovery glow sum must brighten when player is CLOSE (px=1.5) vs FAR (px=24) (far=${farSnap.hdrBrightnessSum.toFixed(4)}, close=${closeSnap.hdrBrightnessSum.toFixed(4)})`,
    );

    // Also verify smooth continuous transition on a single view instance (FAR -> CLOSE over 30 ticks)
    const liveView = new TreasureChestsView();
    liveView.setChest(makeChest(id, kind, 0, groundY, 0, { openT: 0, snapOpen: true }));
    let simTime = 0;
    for (let tick = 1; tick <= 30; tick++) {
      simTime += 1 / 30;
      liveView.update(1 / 30, simTime, 24.0, groundY, 0.0);
    }
    const liveFarSnap = captureVisibleSnapshot(liveView.group);

    let firstApproachSnap: VisibleSnapshot | null = null;
    for (let tick = 1; tick <= 30; tick++) {
      simTime += 1 / 30;
      liveView.update(1 / 30, simTime, 1.5, groundY, 0.0);
      const cur = captureVisibleSnapshot(liveView.group);
      if (tick === 1) firstApproachSnap = cur;
      assert.ok(
        cur.hdrPeakChannel <= MAX_ACTIVE_HDR + HDR_EPS,
        `${kind}@live-approach tick ${tick} peak HDR must stay <= ${MAX_ACTIVE_HDR} (got ${cur.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(liveView.group, `${kind}@live-approach-tick-${tick}`);
    }
    const liveCloseSnap = captureVisibleSnapshot(liveView.group);
    assert.ok(firstApproachSnap !== null);
    assert.ok(
      liveCloseSnap.hdrBrightnessSum > liveFarSnap.hdrBrightnessSum,
      `${kind}: live FAR->CLOSE approach must increase HDR glow sum (${liveFarSnap.hdrBrightnessSum.toFixed(4)} -> ${liveCloseSnap.hdrBrightnessSum.toFixed(4)})`,
    );
    liveView.dispose();
  }
});

// ----------------------------------------------------------------------------
// 7. Zero-Allocation 24-Slot Pooling Capacity & Lifecycle Audit
// ----------------------------------------------------------------------------

test('TreasureChestsView allocates a 24-slot pool by default, mounts 24 simultaneous chests, cleanly ignores a 25th, and handles setChest/removeChest/syncChests/clear lifecycle', () => {
  const scene = new THREE.Scene();
  const view = new TreasureChestsView(scene);

  assert.equal(
    view.maxChests,
    24,
    `default TreasureChestsView pool size must be 24 (got ${view.maxChests})`,
  );
  assert.equal(view.activeCount(), 0, 'fresh TreasureChestsView must start with activeCount() === 0');
  assert.deepEqual([...view.getActiveIds()], [], 'fresh TreasureChestsView must start with empty getActiveIds()');
  assert.equal(view.getOpenT('missing-chest'), 0, 'getOpenT for unknown id must safely return 0');
  assert.equal(view.getLidAngle('missing-chest'), 0, 'getLidAngle for unknown id must safely return 0');

  // Mount 24 simultaneous chests filling the full default pool
  const fullPoolIds: string[] = [];
  for (let i = 0; i < 24; i++) {
    const id = `pool-chest-${String(i).padStart(2, '0')}`;
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    fullPoolIds.push(id);
    const added = view.setChest(
      makeChest(id, kind, (i % 6) * 8 - 20, 64.0, Math.floor(i / 6) * 8 - 12, {
        openT: i % 2 === 0 ? 1 : 0,
        snapOpen: true,
      }),
    );
    assert.equal(added, true, `mounting chest #${i + 1} within 24-slot capacity must return true`);
  }
  view.update(1 / 60, 0.5, 0, 64, 0);

  assert.equal(view.activeCount(), 24, 'mounting 24 chests must set activeCount() === 24');
  assert.equal(view.getActiveIds().length, 24, 'getActiveIds().length must be 24');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [...fullPoolIds].sort(),
    'getActiveIds() must contain all 24 mounted chest IDs',
  );
  assertAllTransformsFinite(view.group, '24-slot-full-pool');

  // 25th chest beyond capacity must be cleanly rejected / ignored without throwing
  let overflowResult = true;
  assert.doesNotThrow(() => {
    overflowResult = view.setChest(
      makeChest('pool-chest-overflow-25', 'nightlord_eclipse_casket', 100, 64, 100),
    );
  }, 'mounting a 25th chest beyond 24-slot capacity must not throw');
  assert.equal(overflowResult, false, '25th overflow chest setChest() must return false');
  assert.equal(view.activeCount(), 24, '25th chest must not inflate activeCount() beyond 24');
  assert.equal(view.getActiveIds().length, 24, '25th chest must not expand getActiveIds() beyond 24');
  assert.equal(
    view.getActiveIds().includes('pool-chest-overflow-25'),
    false,
    '25th overflow chest must not be inserted into active IDs',
  );

  // clear() resets activeCount() to 0, clears getActiveIds(), and hides all meshes
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  assert.deepEqual([...view.getActiveIds()], [], 'clear() must empty getActiveIds()');
  assert.equal(captureVisibleSnapshot(view.group).visibleMeshCount, 0, 'clear() must hide all chest meshes');

  // setChest upserts & kind-swaps (updating existing ID must not inflate activeCount())
  assert.equal(view.setChest(makeChest('c1', 'oak_wayfarer_chest', -10, 64, 0)), true);
  assert.equal(view.activeCount(), 1, 'inserting c1 must set activeCount() === 1');
  assert.deepEqual([...view.getActiveIds()], ['c1'], 'getActiveIds() must contain c1');

  assert.equal(view.setChest(makeChest('c2', 'gilt_crucible_coffer', 10, 64, 0)), true);
  assert.equal(view.activeCount(), 2, 'inserting c2 must set activeCount() === 2');
  assert.deepEqual([...view.getActiveIds()].sort(), ['c1', 'c2'], 'getActiveIds() must contain c1 and c2');

  assert.equal(
    view.setChest(
      makeChest('c1', 'oak_wayfarer_chest', -12, 64, 4, { yaw: 1.1, scale: 1.1, openT: 1.0, snapOpen: true }),
    ),
    true,
  );
  assert.equal(view.activeCount(), 2, 'upserting existing id c1 must not inflate activeCount()');

  assert.equal(
    view.setChest(
      makeChest('c1', 'frost_vault_strongbox', -12, 64, 4, { yaw: 0.4, scale: 1.0, openT: 0.5, snapOpen: true }),
    ),
    true,
  );
  assert.equal(view.activeCount(), 2, 'kind-swap on existing id c1 must keep activeCount() === 2');
  assert.deepEqual([...view.getActiveIds()].sort(), ['c1', 'c2'], 'kind-swap on c1 must keep active IDs intact');

  assert.equal(view.removeChest('missing-id'), false, 'removing unknown id must safely return false');
  assert.equal(view.activeCount(), 2, 'removing unknown id must be a safe no-op');

  assert.equal(view.removeChest('c1'), true, 'removeChest(c1) must return true');
  assert.equal(view.activeCount(), 1, 'removeChest(c1) must decrement activeCount() to 1');
  assert.deepEqual([...view.getActiveIds()], ['c2'], 'getActiveIds() after removeChest(c1) must contain only c2');

  assert.equal(view.removeChest('c2'), true, 'removeChest(c2) must return true');
  assert.equal(view.activeCount(), 0, 'removeChest(c2) must decrement activeCount() to 0');
  assert.deepEqual([...view.getActiveIds()], [], 'getActiveIds() after removing all must be empty');

  // syncChests adds/drops/swaps entries cleanly and hides dropped slots
  const allFour = makeAllFourChests(64.0, { openT: 1.0, snapOpen: true });
  view.syncChests(allFour, 1 / 60, 0.5, 0, 64, 0);
  assert.equal(view.activeCount(), 4, 'syncChests with 4 entries must set activeCount() === 4');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    allFour.map((c) => c.id).sort(),
    'getActiveIds() must match all 4 synced chests',
  );
  const snapAllFour = captureVisibleSnapshot(view.group);
  assert.ok(snapAllFour.visibleMeshCount >= 16, 'all 4 synced treasure chests must be visible');

  // Drop 2 chests -> dropped slots must be hidden
  view.syncChests([allFour[0], allFour[2]], 1 / 60, 0.6, 0, 64, 0);
  assert.equal(view.activeCount(), 2, 'syncChests dropping 2 entries must set activeCount() === 2');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [allFour[0].id, allFour[2].id].sort(),
    'getActiveIds() must reflect the 2 remaining chests',
  );
  const snapTwo = captureVisibleSnapshot(view.group);
  assert.ok(
    snapTwo.visibleMeshCount < snapAllFour.visibleMeshCount,
    `dropped chest slots must be hidden (${snapTwo.visibleMeshCount} < ${snapAllFour.visibleMeshCount})`,
  );

  // Swap to a different set of 3 chests (drop 2, add 3)
  view.syncChests(
    [
      allFour[1],
      allFour[3],
      makeChest('extra-eclipse', 'nightlord_eclipse_casket', 0, 64, -18, { yaw: 0.8, openT: 1, snapOpen: true }),
    ],
    1 / 60,
    0.7,
    0,
    64,
    0,
  );
  assert.equal(view.activeCount(), 3, 'syncChests swap must set activeCount() === 3');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [allFour[1].id, allFour[3].id, 'extra-eclipse'].sort(),
    'getActiveIds() must match the swapped set of 3 chests',
  );

  // clear() once more before dispose
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  assert.equal(captureVisibleSnapshot(view.group).visibleMeshCount, 0, 'clear() must hide all chest meshes');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 8. 120-Frame Performance Budget, Bad-Input Resilience & Idempotent dispose()
// ----------------------------------------------------------------------------

test('TreasureChestsView meets 120-frame budget across 8 active chests (< 300ms), resists bad inputs with clean recovery, and disposes idempotently', () => {
  const scene = new THREE.Scene();
  const view = new TreasureChestsView(scene);

  const eightChests = makeEightChests(64.0);
  view.syncChests(eightChests, 1 / 60, 1.0, 0, 64, 0);
  assert.equal(view.activeCount(), 8, 'all 8 benchmark chests must be active');

  // Warm up 5 frames
  for (let i = 0; i < 5; i++) {
    view.update(1 / 60, 1.0 + i * (1 / 60), Math.sin(i) * 12, 64, Math.cos(i) * 12);
  }

  // 120-frame zero-hitch budget across 8 active treasure chests
  const t0 = performance.now();
  for (let frame = 0; frame < 120; frame++) {
    const t = 2.0 + frame * (1 / 60);
    view.update(1 / 60, t, Math.sin(t) * 16, 64, Math.cos(t) * 14);
  }
  const elapsedMs = performance.now() - t0;
  assert.ok(
    elapsedMs < 300,
    `120-frame TreasureChestsView budget (8 active chests) exceeded: total=${elapsedMs.toFixed(2)}ms (limit < 300ms)`,
  );
  assertAllTransformsFinite(view.group, '120-frame-benchmark');
  assertCraftStandards(view.group, '120-frame-benchmark');

  // NaN / Infinity / negative / huge dt, time, coords, yaw, scale, openT, px/py/pz & unknown kind resilience
  const badUpdates: Array<[number, number, number | undefined, number | undefined, number | undefined]> = [
    [Number.NaN, 5.0, 0, 64, 0],
    [-0.5, 5.1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY],
    [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 1e12, -1e12, Number.NaN],
    [9999, Number.NaN, undefined, undefined, undefined],
  ];
  for (let i = 0; i < badUpdates.length; i++) {
    const [dt, time, px, py, pz] = badUpdates[i];
    assert.doesNotThrow(
      () => view.update(dt, time, px, py, pz),
      `bad update #${i} must not throw`,
    );
    assertAllTransformsFinite(view.group, `bad update #${i}`);
    for (const c of eightChests) {
      const ot = view.getOpenT(c.id);
      const la = view.getLidAngle(c.id);
      assert.ok(
        Number.isFinite(ot) && ot >= 0 && ot <= 1,
        `bad update #${i}: getOpenT(${c.id}) must remain finite in [0, 1] (got ${ot})`,
      );
      assert.ok(
        Number.isFinite(la),
        `bad update #${i}: getLidAngle(${c.id}) must remain finite (got ${la})`,
      );
    }
  }

  const badEntries: TreasureChestEntry[] = [
    makeChest('bad-coords', 'oak_wayfarer_chest', Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY),
    makeChest('bad-yaw-scale', 'gilt_crucible_coffer', 0, 64, 0, {
      yaw: Number.NaN,
      scale: Number.POSITIVE_INFINITY,
    }),
    makeChest('bad-scale-neg', 'frost_vault_strongbox', 0, 64, 0, {
      yaw: Number.POSITIVE_INFINITY,
      scale: -3.5,
    }),
    makeChest('bad-scale-zero', 'nightlord_eclipse_casket', 0, 64, 0, { scale: 0 }),
    makeChest('bad-scale-huge', 'nightlord_eclipse_casket', 0, 64, 0, { scale: 1e9 }),
    makeChest('bad-open-nan', 'oak_wayfarer_chest', 0, 64, 0, { openT: Number.NaN, snapOpen: true }),
    makeChest('bad-open-inf', 'gilt_crucible_coffer', 0, 64, 0, { openT: Number.POSITIVE_INFINITY, snapOpen: true }),
    makeChest('bad-open-neginf', 'frost_vault_strongbox', 0, 64, 0, {
      openT: Number.NEGATIVE_INFINITY,
      snapOpen: true,
    }),
    makeChest('bad-open-neg', 'nightlord_eclipse_casket', 0, 64, 0, { openT: -4.2, snapOpen: true }),
    makeChest('bad-open-huge', 'gilt_crucible_coffer', 0, 64, 0, { openT: 1e6, snapOpen: true }),
    makeChest('bad-kind', 'unknown_treasure_chest' as unknown as TreasureChestKind, 0, 64, 0),
  ];

  for (const entry of badEntries) {
    assert.doesNotThrow(() => view.setChest(entry), `setChest(${entry.id}) must not throw`);
    assert.doesNotThrow(
      () => view.update(1 / 60, 5.5, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY),
      `update after setChest(${entry.id}) must not throw`,
    );
    assertAllTransformsFinite(view.group, `bad entry ${entry.id}`);
  }

  assert.doesNotThrow(
    () =>
      view.syncChests(
        badEntries,
        Number.NaN,
        Number.POSITIVE_INFINITY,
        Number.NaN,
        Number.NEGATIVE_INFINITY,
        Number.POSITIVE_INFINITY,
      ),
    'syncChests with bad entries and bad dt/time/player coords must not throw',
  );
  assertAllTransformsFinite(view.group, 'bad syncChests');

  // Post-bad-input recovery
  view.syncChests(eightChests, 1 / 60, 6.0, 0, 64, 0);
  assert.equal(view.activeCount(), 8, 'view must recover cleanly to 8 active chests after NaN/bad inputs');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    eightChests.map((c) => c.id).sort(),
    'getActiveIds() must recover cleanly after bad inputs',
  );
  assertAllTransformsFinite(view.group, 'post-NaN recovery');
  assertCraftStandards(view.group, 'post-NaN recovery');

  // clear() & idempotent dispose()
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() before dispose() must reset activeCount() to 0');
  assert.equal(view.group.parent, scene, 'group must remain attached to scene before dispose()');

  view.dispose();
  assert.equal(view.group.parent, null, 'dispose() must detach group from parent scene');
  assert.equal(view.activeCount(), 0, 'activeCount() after dispose() must be 0');
  assert.deepEqual([...view.getActiveIds()], [], 'getActiveIds() after dispose() must be empty');
  assert.doesNotThrow(() => view.dispose(), 'second dispose() must be idempotent');

  // Post-dispose calls must be safe no-ops keeping activeCount() === 0
  assert.doesNotThrow(() => view.clear(), 'clear() after dispose() must be a safe no-op');
  assert.doesNotThrow(() => view.setChest(eightChests[0]), 'setChest() after dispose() must be a safe no-op');
  assert.doesNotThrow(() => view.removeChest(eightChests[0].id), 'removeChest() after dispose() must be a safe no-op');
  assert.doesNotThrow(
    () => view.syncChests(eightChests, 1 / 60, 7.0, 0, 64, 0),
    'syncChests() after dispose() must be a safe no-op',
  );
  assert.doesNotThrow(
    () => view.update(1 / 60, 7.1, 0, 64, 0),
    'update() after dispose() must be a safe no-op',
  );
  assert.equal(view.getOpenT(eightChests[0].id), 0, 'getOpenT() after dispose() must safely return 0');
  assert.equal(view.getLidAngle(eightChests[0].id), 0, 'getLidAngle() after dispose() must safely return 0');
  assert.equal(view.activeCount(), 0, 'post-dispose calls must keep activeCount() === 0');
  assert.deepEqual([...view.getActiveIds()], [], 'post-dispose calls must keep getActiveIds() empty');
  assert.equal(view.group.parent, null, 'post-dispose calls must not re-attach group to scene');
});
