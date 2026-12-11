// Unit & Craft Audit tests for Sculpted 3D Ancient Biome Ruins & Landmarks
// (`BiomeRuinsView`) — Milestone A23: verifies strict zero-BoxGeometry, zero-AdditiveBlending
// (NormalBlending only including every ShaderMaterial), sRGB-to-linear decoding
// (Math.pow(..., 2.2)), architectural horizontal top-cap rim attenuation (ny * ny),
// mandatory architectural top-cap linear luminance guard (ny > 0.5 => luma <= Math.pow(0.82, 2.2) + 0.005,
// >= 50 upward-facing vertices verified per ruin), WebGL2 ShaderMaterial `color` attribute guard
// (`vertexColors === true` paired with matching `geometry.attributes.color`), clamped HDR
// (BIOME_RUINS_MAX_HDR === 1.8, effective vertexColor*materialColor <= 1.85, material colors,
// emissive*emissiveIntensity & shader Color uniforms <= 1.805, fragment shader vec3(1.8) + min/clamp),
// BIOME_RUINS_PROXIMITY_RADIUS === 10.0, BIOME_RUINS_DEFAULT_POOL_SIZE === 24,
// BIOME_RUINS_TOP_CAP_MAX_LINEAR_LUMA === Math.pow(0.82, 2.2), exact BIOME_RUIN_KINDS & complete
// BIOME_RUIN_SPECS metadata (`footprintRadius > 0`, `approxWidth >= 2.8`, `approxHeight >= 4.0`,
// `maxHdr <= 1.8`), matching finite positions/normals/vertexColors (>= 12 verts) across all 4
// monumental biome ruins (`sunstone_aqueduct_arch`, `glacial_observatory_dome`,
// `basalt_forge_monolith`, `void_spire_obelisk`), strict flush grounding (|minY - 64.0| <= 0.005),
// monumental ruin proportions (maxY - 64.0 in [3.85, 5.40], horizontal span in [2.4, 5.2]),
// live animations across all 4 ruins, proximity / resonance (`idle -> awakened`) speed (> 1.35x)
// & glow boost reactivity (FAR px=28 < 0.05, CLOSE px=2.0 / resonance:1 > 0.70, peak HDR <= 1.805),
// zero-allocation 24-slot pooling capacity & lifecycle (`maxRuins === 24`, 24 simultaneous ruins,
// 25th cleanly rejected/ignored, `setRuin`, `removeRuin`, `syncRuins`, `activeCount()`,
// `getActiveIds()`, `clear()`), 120-frame zero-hitch budget across 8 active ruins (< 300ms),
// NaN/Infinity/negative/huge/unknown-kind resilience (including `resonance` and `px/py/pz`),
// and idempotent `dispose()`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import {
  BIOME_RUIN_KINDS,
  BIOME_RUIN_SPECS,
  BIOME_RUINS_DEFAULT_POOL_SIZE,
  BIOME_RUINS_MAX_HDR,
  BIOME_RUINS_PROXIMITY_RADIUS,
  BIOME_RUINS_TOP_CAP_MAX_LINEAR_LUMA,
  BiomeRuinsView,
  type BiomeRuinEntry,
  type BiomeRuinKind,
} from '../../src/render/biomeRuinsView';

const BIOME_RUINS_SRC = path.resolve(process.cwd(), 'src/render/biomeRuinsView.ts');
const MAX_EFFECTIVE_HDR = 1.85;
const MAX_HDR_UNIFORM = 1.805;
const MAX_PALETTE_HDR = 1.8;
const MAX_WARM_RUIN_HDR = 1.75;
const TOP_CAP_MAX_LINEAR_LUMA = Math.pow(0.82, 2.2);
const TOP_CAP_LUMA_TOLERANCE = 0.005;
const HDR_EPS = 1e-4;

const EXPECTED_KINDS: readonly BiomeRuinKind[] = [
  'sunstone_aqueduct_arch',
  'glacial_observatory_dome',
  'basalt_forge_monolith',
  'void_spire_obelisk',
];

function makeRuin(
  id: string,
  kind: BiomeRuinKind,
  x: number,
  y: number,
  z: number,
  overrides: Partial<BiomeRuinEntry> = {},
): BiomeRuinEntry {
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

function makeAllFourRuins(baseY = 64.0): BiomeRuinEntry[] {
  return [
    makeRuin('ruin-sunstone-1', 'sunstone_aqueduct_arch', -18, baseY, -14, { yaw: 0.2 }),
    makeRuin('ruin-glacial-1', 'glacial_observatory_dome', 18, baseY, -14, { yaw: -0.35 }),
    makeRuin('ruin-basalt-1', 'basalt_forge_monolith', -18, baseY, 16, { yaw: 0.5 }),
    makeRuin('ruin-void-1', 'void_spire_obelisk', 18, baseY, 16, { yaw: -0.25 }),
  ];
}

function makeEightRuins(baseY = 64.0): BiomeRuinEntry[] {
  const entries: BiomeRuinEntry[] = [];
  for (let i = 0; i < 8; i++) {
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    const angle = (i / 8) * Math.PI * 2;
    const radius = 22;
    entries.push(
      makeRuin(
        `ruin-bench-${i}`,
        kind,
        Math.cos(angle) * radius,
        baseY,
        Math.sin(angle) * radius,
        { yaw: angle * 0.5, scale: 0.95 + (i % 3) * 0.05 },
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
    if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
    if (!obj.geometry.boundingBox) return;
    meshBox.copy(obj.geometry.boundingBox).applyMatrix4(obj.matrixWorld);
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
            if (uName === 'uTime') shaderTimes.push(val);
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
// 1. Static Source, 3D Craft, Architectural Top-Cap Shading & WebGL2 Shader Audit
// ----------------------------------------------------------------------------

test('BiomeRuinsView enforces zero BoxGeometry, zero AdditiveBlending, sRGB-to-linear decoding, horizontal top-cap rim attenuation, WebGL2 color-attribute safety, exact specs & constants, clamped HDR <= 1.8 across all 4 biome ruins, and vec3(1.8) shader clamps', () => {
  const src = fs.readFileSync(BIOME_RUINS_SRC, 'utf8');
  assert.equal(
    /\bBoxGeometry\b/.test(src),
    false,
    'src/render/biomeRuinsView.ts must contain ZERO BoxGeometry',
  );
  assert.equal(
    /\bBoxBufferGeometry\b/.test(src),
    false,
    'src/render/biomeRuinsView.ts must contain ZERO BoxBufferGeometry',
  );
  assert.equal(
    /\bAdditiveBlending\b/.test(src),
    false,
    'src/render/biomeRuinsView.ts must contain ZERO AdditiveBlending',
  );
  assert.ok(
    /Math\.pow\s*\([^)]*,\s*2\.2\s*\)/.test(src),
    'src/render/biomeRuinsView.ts must include sRGB-to-linear decoding via Math.pow(..., 2.2)',
  );
  assert.ok(
    /\bny\s*\*\s*ny\b/.test(src),
    'src/render/biomeRuinsView.ts architectural vertex baker must include horizontal top-cap rim attenuation (ny * ny)',
  );

  assert.equal(
    BIOME_RUINS_MAX_HDR,
    1.8,
    `BIOME_RUINS_MAX_HDR must be strictly 1.8 (got ${BIOME_RUINS_MAX_HDR})`,
  );
  assert.equal(
    BIOME_RUINS_PROXIMITY_RADIUS,
    10.0,
    `BIOME_RUINS_PROXIMITY_RADIUS must be strictly 10.0 (got ${BIOME_RUINS_PROXIMITY_RADIUS})`,
  );
  assert.equal(
    BIOME_RUINS_DEFAULT_POOL_SIZE,
    24,
    `BIOME_RUINS_DEFAULT_POOL_SIZE must be strictly 24 (got ${BIOME_RUINS_DEFAULT_POOL_SIZE})`,
  );
  assert.ok(
    Math.abs(BIOME_RUINS_TOP_CAP_MAX_LINEAR_LUMA - TOP_CAP_MAX_LINEAR_LUMA) < 1e-6,
    `BIOME_RUINS_TOP_CAP_MAX_LINEAR_LUMA must equal Math.pow(0.82, 2.2) (${TOP_CAP_MAX_LINEAR_LUMA.toFixed(6)}, got ${BIOME_RUINS_TOP_CAP_MAX_LINEAR_LUMA})`,
  );

  assert.deepEqual(
    [...BIOME_RUIN_KINDS],
    [...EXPECTED_KINDS],
    'BIOME_RUIN_KINDS must contain the exact 4 sculpted ancient biome ruin kinds',
  );

  for (const kind of EXPECTED_KINDS) {
    const spec = BIOME_RUIN_SPECS[kind];
    assert.ok(spec, `BIOME_RUIN_SPECS.${kind} must be defined`);
    assert.ok(
      Number.isFinite(spec.footprintRadius) && spec.footprintRadius > 0,
      `BIOME_RUIN_SPECS.${kind}.footprintRadius must be > 0 (got ${spec.footprintRadius})`,
    );
    assert.ok(
      Number.isFinite(spec.approxWidth) && spec.approxWidth >= 2.8,
      `BIOME_RUIN_SPECS.${kind}.approxWidth must be >= 2.8 (got ${spec.approxWidth})`,
    );
    assert.ok(
      Number.isFinite(spec.approxHeight) && spec.approxHeight >= 4.0,
      `BIOME_RUIN_SPECS.${kind}.approxHeight must be >= 4.0 (got ${spec.approxHeight})`,
    );
    assert.ok(
      Number.isFinite(spec.maxHdr) && spec.maxHdr > 0 && spec.maxHdr <= MAX_PALETTE_HDR,
      `BIOME_RUIN_SPECS.${kind}.maxHdr must be in (0, ${MAX_PALETTE_HDR}] (got ${spec.maxHdr})`,
    );
  }

  const scene = new THREE.Scene();
  const view = new BiomeRuinsView(scene);
  assert.equal(view.group.parent, scene, 'BiomeRuinsView must mount its group into the supplied scene');

  // Mount ALL 4 biome ruins simultaneously via syncRuins
  view.syncRuins(makeAllFourRuins(64.0), 1 / 60, 1.0);

  assert.equal(view.activeCount(), 4, 'all 4 biome ruins must be active simultaneously');

  const stats = assertCraftStandards(view.group, 'BiomeRuinsView(all-4-kinds)');
  assertAllTransformsFinite(view.group, 'BiomeRuinsView(all-4-kinds)');

  assert.ok(
    stats.totalMeshes >= 16,
    `expected sculpted multi-part biome ruins with >= 16 meshes (got ${stats.totalMeshes})`,
  );
  assert.ok(
    stats.visibleMeshes >= 16,
    `expected >= 16 visible sculpted meshes across all 4 biome ruins (got ${stats.visibleMeshes})`,
  );
  assert.ok(
    stats.visibleVertices >= 600,
    `expected rich sculpted vertex budget across all 4 biome ruins (got ${stats.visibleVertices})`,
  );
  assert.ok(
    stats.visibleShaderMaterials >= 1,
    `expected >= 1 active ShaderMaterial across all 4 biome ruins (got ${stats.visibleShaderMaterials})`,
  );

  view.dispose();
  assert.equal(view.group.parent, null, 'dispose() must detach group from scene');
});

// ----------------------------------------------------------------------------
// 2. Mandatory Architectural Top-Cap Linear Luminance Guard Audit
// ----------------------------------------------------------------------------

test('All 4 BiomeRuinsView ruins satisfy architectural top-cap linear luminance guard (ny > 0.5 => luma <= Math.pow(0.82, 2.2) + 0.005) across >= 50 upward-facing vertices per ruin', () => {
  const groundY = 64.0;
  const maxAllowedLuma = TOP_CAP_MAX_LINEAR_LUMA + TOP_CAP_LUMA_TOLERANCE;
  const view = new BiomeRuinsView();

  for (const kind of EXPECTED_KINDS) {
    view.clear();
    view.setRuin(makeRuin(`topcap-${kind}`, kind, 0, groundY, 0));
    view.update(1 / 60, 1.0);
    view.group.updateMatrixWorld(true);

    assert.equal(view.activeCount(), 1, `${kind}: expected activeCount() === 1 when mounted individually`);

    let archMeshCount = 0;
    let upwardVertexCount = 0;
    let peakTopCapLuma = 0;

    view.group.traverse((obj) => {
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

        archMeshCount++;
        const mr = mat.color.r;
        const mg = mat.color.g;
        const mb = mat.color.b;

        for (let i = 0; i < nrm.count; i++) {
          const ny = nrm.getY(i);
          if (ny <= 0.5) continue;

          upwardVertexCount++;
          const r = col.getX(i) * mr;
          const g = col.getY(i) * mg;
          const b = col.getZ(i) * mb;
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
      archMeshCount >= 1,
      `${kind}: expected >= 1 visible opaque non-emissive vertex-colored architectural MeshBasicMaterial mesh (got ${archMeshCount})`,
    );
    assert.ok(
      upwardVertexCount >= 50,
      `${kind}: expected >= 50 upward-facing architectural vertices (ny > 0.5) audited (got ${upwardVertexCount})`,
    );
    assert.ok(
      peakTopCapLuma <= maxAllowedLuma,
      `${kind}: peak top-cap linear luma ${peakTopCapLuma.toFixed(4)} exceeded ${maxAllowedLuma.toFixed(4)}`,
    );
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 3. Strict Flush Grounding (|minY| <= 0.005) & Monumental Ruin Proportions
// ----------------------------------------------------------------------------

test('All 4 BiomeRuinsView ruins seat flush on ground (|minY - 64.0| <= 0.005) with monumental proportions (maxY - 64.0 in [3.85, 5.40], horizontal span in [2.4, 5.2])', () => {
  const groundY = 64.0;
  const view = new BiomeRuinsView();

  for (const kind of EXPECTED_KINDS) {
    view.clear();
    view.setRuin(makeRuin(`ground-${kind}`, kind, 0, groundY, 0));
    view.update(1 / 60, 1.0);
    view.group.updateMatrixWorld(true);

    assert.equal(view.activeCount(), 1, `${kind}: expected activeCount() === 1 when mounted individually`);

    const { box, structuralMeshCount } = computeVisibleStructuralWorldBounds(view.group);
    assert.ok(
      structuralMeshCount >= 1,
      `${kind}: expected >= 1 visible opaque structural mesh (got ${structuralMeshCount})`,
    );
    assert.equal(box.isEmpty(), false, `${kind}: structural world bounding box must be non-empty`);
    assert.ok(
      Number.isFinite(box.min.x) &&
        Number.isFinite(box.max.x) &&
        Number.isFinite(box.min.y) &&
        Number.isFinite(box.max.y) &&
        Number.isFinite(box.min.z) &&
        Number.isFinite(box.max.z),
      `${kind}: bounding box extents must be finite`,
    );

    const relMinY = box.min.y - groundY;
    const relMaxY = box.max.y - groundY;
    const sizeX = box.max.x - box.min.x;
    const sizeZ = box.max.z - box.min.z;
    const horizSpan = Math.max(sizeX, sizeZ);

    assert.ok(
      relMinY >= -0.005,
      `${kind}: ruin sinks below ground (minY - ${groundY} = ${relMinY.toFixed(5)} < -0.005)`,
    );
    assert.ok(
      relMinY <= 0.005,
      `${kind}: ruin floats above ground (minY - ${groundY} = ${relMinY.toFixed(5)} > 0.005)`,
    );
    assert.ok(
      relMaxY >= 3.85 && relMaxY <= 5.4,
      `${kind}: monumental ruin height must be in [3.85, 5.40] (maxY - ${groundY} = ${relMaxY.toFixed(4)})`,
    );
    assert.ok(
      horizSpan >= 2.4 && horizSpan <= 5.2,
      `${kind}: monumental ruin horizontal span must be in [2.4, 5.2] (sizeX=${sizeX.toFixed(4)}, sizeZ=${sizeZ.toFixed(4)}, max=${horizSpan.toFixed(4)})`,
    );

    assertCraftStandards(view.group, `grounding(${kind})`);
    assertAllTransformsFinite(view.group, `grounding(${kind})`);
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 4. `sunstone_aqueduct_arch` & `glacial_observatory_dome` Live Animations
// ----------------------------------------------------------------------------

test('sunstone_aqueduct_arch & glacial_observatory_dome animate cleanly from t=0.2 to t=1.0 within clamped HDR and NormalBlending cryo-glass', () => {
  // Part A: sunstone_aqueduct_arch (swaying ivy-vine ribbons / sun-motes & shader uTime <= 1.75 HDR)
  {
    const view = new BiomeRuinsView();
    view.setRuin(makeRuin('sunstone-anim-1', 'sunstone_aqueduct_arch', 0, 64.0, 0));
    view.update(1 / 60, 0.2);

    assert.equal(view.activeCount(), 1, 'sunstone_aqueduct_arch must be active');
    assertCraftStandards(view.group, 'sunstone_aqueduct_arch@0.2');

    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_WARM_RUIN_HDR + HDR_EPS,
      `sunstone_aqueduct_arch initial peak HDR channel must stay <= ${MAX_WARM_RUIN_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );

    let prevSnap = snapA;
    let posDelta = 0;
    let rotDelta = 0;
    let colorDelta = 0;

    for (let i = 1; i <= 8; i++) {
      view.update(0.1, 0.2 + 0.1 * i);
      const currSnap = captureVisibleSnapshot(view.group);
      posDelta += l1Diff(prevSnap.worldPositions, currSnap.worldPositions);
      rotDelta += angularL1Diff(prevSnap.rotations, currSnap.rotations);
      colorDelta += l1Diff(prevSnap.colors, currSnap.colors);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_WARM_RUIN_HDR + HDR_EPS,
        `sunstone_aqueduct_arch peak HDR channel must stay <= ${MAX_WARM_RUIN_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `sunstone_aqueduct_arch@step-${i}`);
      prevSnap = currSnap;
    }

    const snapB = prevSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'sunstone_aqueduct_arch shader count must remain consistent',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      assert.ok(
        snapB.shaderTimes[i] > snapA.shaderTimes[i] + 0.1,
        `sunstone_aqueduct_arch shader uTime[${i}] must advance (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += snapB.shaderTimes[i] - snapA.shaderTimes[i];
    }

    const motion = posDelta + rotDelta + colorDelta;
    assert.ok(
      motion > 0.001,
      `sunstone_aqueduct_arch ivy ribbons & sun-motes must animate from t=0.2 to t=1.0 (posDelta=${posDelta.toFixed(4)}, rotDelta=${rotDelta.toFixed(4)}, colorDelta=${colorDelta.toFixed(4)})`,
    );
    assert.ok(
      motion + shaderTimeDelta > 0.08,
      `sunstone_aqueduct_arch combined motion + shaderTimeDelta must exceed 0.08 (motion=${motion.toFixed(4)}, shaderTimeDelta=${shaderTimeDelta.toFixed(4)})`,
    );

    assertCraftStandards(view.group, 'sunstone_aqueduct_arch@1.0');
    assertAllTransformsFinite(view.group, 'sunstone_aqueduct_arch@1.0');
    view.dispose();
  }

  // Part B: glacial_observatory_dome (tilted meridian armillary ring & turning astral lens core + NormalBlending cryo-glass <= 1.805 HDR)
  {
    const view = new BiomeRuinsView();
    view.setRuin(makeRuin('glacial-anim-1', 'glacial_observatory_dome', 0, 64.0, 0));
    view.update(1 / 60, 0.2);

    assert.equal(view.activeCount(), 1, 'glacial_observatory_dome must be active');
    assertCraftStandards(view.group, 'glacial_observatory_dome@0.2');

    // Verify translucent cryo-glass shader material stays NormalBlending (transparent: true, depthWrite: false)
    let cryoGlassCount = 0;
    view.group.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, view.group)) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (
          mat.transparent === true &&
          mat.depthWrite === false &&
          mat.blending === THREE.NormalBlending
        ) {
          cryoGlassCount++;
        }
      }
    });
    assert.ok(
      cryoGlassCount >= 1,
      `glacial_observatory_dome must include >= 1 visible translucent NormalBlending cryo-glass material (got ${cryoGlassCount})`,
    );

    const snapA = captureVisibleSnapshot(view.group);
    let prevSnap = snapA;
    let rotDelta = 0;

    for (let i = 1; i <= 8; i++) {
      view.update(0.1, 0.2 + 0.1 * i);
      const currSnap = captureVisibleSnapshot(view.group);
      rotDelta += angularL1Diff(prevSnap.rotations, currSnap.rotations);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `glacial_observatory_dome peak HDR channel must stay <= ${MAX_HDR_UNIFORM} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `glacial_observatory_dome@step-${i}`);
      prevSnap = currSnap;
    }

    const snapB = prevSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'glacial_observatory_dome shader count must remain consistent',
    );
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      assert.ok(
        snapB.shaderTimes[i] > snapA.shaderTimes[i] + 0.1,
        `glacial_observatory_dome shader uTime[${i}] must advance (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
    }

    assert.ok(
      rotDelta > 0.12,
      `glacial_observatory_dome meridian armillary ring & astral lens must rotate visibly from t=0.2 to t=1.0 (rotDelta=${rotDelta.toFixed(4)})`,
    );

    assertCraftStandards(view.group, 'glacial_observatory_dome@1.0');
    assertAllTransformsFinite(view.group, 'glacial_observatory_dome@1.0');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 5. `basalt_forge_monolith` & `void_spire_obelisk` Live Animations
// ----------------------------------------------------------------------------

test('basalt_forge_monolith & void_spire_obelisk animate cleanly from t=0.2 to t=1.0 within clamped HDR', () => {
  // Part A: basalt_forge_monolith (swaying forge chains, rising cinder motes & magma shader uTime <= 1.75 HDR)
  {
    const view = new BiomeRuinsView();
    view.setRuin(makeRuin('basalt-anim-1', 'basalt_forge_monolith', 0, 64.0, 0));
    view.update(1 / 60, 0.2);

    assert.equal(view.activeCount(), 1, 'basalt_forge_monolith must be active');
    assertCraftStandards(view.group, 'basalt_forge_monolith@0.2');

    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.shaderTimes.length >= 1,
      'basalt_forge_monolith magma shader must expose finite uTime uniform',
    );
    assert.ok(
      snapA.hdrPeakChannel <= MAX_WARM_RUIN_HDR + HDR_EPS,
      `basalt_forge_monolith initial peak HDR channel must stay <= ${MAX_WARM_RUIN_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );

    let prevSnap = snapA;
    let posDelta = 0;
    let rotDelta = 0;
    let colorDelta = 0;

    for (let i = 1; i <= 8; i++) {
      view.update(0.1, 0.2 + 0.1 * i);
      const currSnap = captureVisibleSnapshot(view.group);
      posDelta += l1Diff(prevSnap.worldPositions, currSnap.worldPositions);
      rotDelta += angularL1Diff(prevSnap.rotations, currSnap.rotations);
      colorDelta += l1Diff(prevSnap.colors, currSnap.colors);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_WARM_RUIN_HDR + HDR_EPS,
        `basalt_forge_monolith peak HDR channel must stay <= ${MAX_WARM_RUIN_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `basalt_forge_monolith@step-${i}`);
      prevSnap = currSnap;
    }

    const snapB = prevSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'basalt_forge_monolith shader count must remain consistent',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      assert.ok(
        snapB.shaderTimes[i] > snapA.shaderTimes[i] + 0.1,
        `basalt_forge_monolith magma shader uTime[${i}] must advance (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += snapB.shaderTimes[i] - snapA.shaderTimes[i];
    }

    const motion = posDelta + rotDelta + colorDelta;
    assert.ok(
      motion > 0.001,
      `basalt_forge_monolith swaying forge chains & rising cinder motes must animate from t=0.2 to t=1.0 (posDelta=${posDelta.toFixed(4)}, rotDelta=${rotDelta.toFixed(4)}, colorDelta=${colorDelta.toFixed(4)})`,
    );
    assert.ok(
      motion + shaderTimeDelta > 0.08,
      `basalt_forge_monolith combined motion + shaderTimeDelta must exceed 0.08 (motion=${motion.toFixed(4)}, shaderTimeDelta=${shaderTimeDelta.toFixed(4)})`,
    );

    assertCraftStandards(view.group, 'basalt_forge_monolith@1.0');
    assertAllTransformsFinite(view.group, 'basalt_forge_monolith@1.0');
    view.dispose();
  }

  // Part B: void_spire_obelisk (levitating spire tiers bob/twist & orbiting obsidian shards <= 1.805 HDR)
  {
    const view = new BiomeRuinsView();
    view.setRuin(makeRuin('void-anim-1', 'void_spire_obelisk', 0, 64.0, 0));
    view.update(1 / 60, 0.2);

    assert.equal(view.activeCount(), 1, 'void_spire_obelisk must be active');
    assertCraftStandards(view.group, 'void_spire_obelisk@0.2');

    const snapA = captureVisibleSnapshot(view.group);
    let prevSnap = snapA;
    let posDelta = 0;
    let rotDelta = 0;

    for (let i = 1; i <= 8; i++) {
      view.update(0.1, 0.2 + 0.1 * i);
      const currSnap = captureVisibleSnapshot(view.group);
      posDelta += l1Diff(prevSnap.worldPositions, currSnap.worldPositions);
      rotDelta += angularL1Diff(prevSnap.rotations, currSnap.rotations);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `void_spire_obelisk peak HDR channel must stay <= ${MAX_HDR_UNIFORM} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `void_spire_obelisk@step-${i}`);
      prevSnap = currSnap;
    }

    const snapB = prevSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'void_spire_obelisk shader count must remain consistent',
    );
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      assert.ok(
        snapB.shaderTimes[i] > snapA.shaderTimes[i] + 0.1,
        `void_spire_obelisk shader uTime[${i}] must advance (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
    }

    assert.ok(
      posDelta + rotDelta > 0.12,
      `void_spire_obelisk levitating tiers & orbiting obsidian shards must animate cleanly from t=0.2 to t=1.0 (posDelta=${posDelta.toFixed(4)}, rotDelta=${rotDelta.toFixed(4)})`,
    );

    assertCraftStandards(view.group, 'void_spire_obelisk@1.0');
    assertAllTransformsFinite(view.group, 'void_spire_obelisk@1.0');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 6. Proximity / Resonance (`idle -> awakened`) Speed & Glow Boost
// ----------------------------------------------------------------------------

test('Proximity / resonance idle -> awakened transition boosts rotation speed (> 1.35x) and glow brightness while clamping HDR <= 1.805 on glacial_observatory_dome and void_spire_obelisk', () => {
  const resonanceKinds: readonly BiomeRuinKind[] = [
    'glacial_observatory_dome',
    'void_spire_obelisk',
  ];

  for (const kind of resonanceKinds) {
    const view = new BiomeRuinsView();
    const id = `res-${kind}`;
    view.setRuin(makeRuin(id, kind, 0, 64.0, 0, { resonance: 0 }));

    let simTime = 1.0;
    const settleSteps = 20;
    const substeps = 5;
    const subDt = 0.25 / substeps;

    // 1) Settle player FAR away (px = 28 > BIOME_RUINS_PROXIMITY_RADIUS = 10.0) -> idle
    for (let i = 0; i < settleSteps; i++) {
      simTime += 0.1;
      view.update(0.1, simTime, 28.0, 64.0, 0.0);
    }

    const idleResonance = view.getResonanceFactor(id);
    assert.ok(
      Number.isFinite(idleResonance) && idleResonance < 0.05,
      `${kind}: getResonanceFactor must be < 0.05 when player is FAR at px=28 (got ${idleResonance})`,
    );

    let idleRotDelta = 0;
    let idleHdrAccum = 0;
    let prevSnap = captureVisibleSnapshot(view.group);
    for (let s = 0; s < substeps; s++) {
      simTime += subDt;
      view.update(subDt, simTime, 28.0, 64.0, 0.0);
      const currSnap = captureVisibleSnapshot(view.group);
      idleRotDelta += angularL1Diff(prevSnap.rotations, currSnap.rotations);
      idleHdrAccum += currSnap.hdrBrightnessSum;
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `${kind}: idle HDR peak must stay <= ${MAX_HDR_UNIFORM} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      prevSnap = currSnap;
    }
    const idleHdrSum = idleHdrAccum / substeps;
    assert.ok(
      idleRotDelta > 0.005,
      `${kind}: expected non-zero idle rotation during dt=0.25 (got ${idleRotDelta.toFixed(4)})`,
    );

    // 2) Move player CLOSE (px = 2.0 < BIOME_RUINS_PROXIMITY_RADIUS = 10.0) -> awakened
    for (let i = 0; i < settleSteps; i++) {
      simTime += 0.1;
      view.update(0.1, simTime, 2.0, 64.0, 0.0);
    }

    const awakenedResonance = view.getResonanceFactor(id);
    assert.ok(
      Number.isFinite(awakenedResonance) && awakenedResonance > 0.7,
      `${kind}: getResonanceFactor must be > 0.70 when player is CLOSE at px=2.0 (got ${awakenedResonance})`,
    );

    let awakenedRotDelta = 0;
    let awakenedHdrAccum = 0;
    prevSnap = captureVisibleSnapshot(view.group);
    for (let s = 0; s < substeps; s++) {
      simTime += subDt;
      view.update(subDt, simTime, 2.0, 64.0, 0.0);
      const currSnap = captureVisibleSnapshot(view.group);
      awakenedRotDelta += angularL1Diff(prevSnap.rotations, currSnap.rotations);
      awakenedHdrAccum += currSnap.hdrBrightnessSum;
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `${kind}: awakened HDR peak must stay <= ${MAX_HDR_UNIFORM} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      prevSnap = currSnap;
    }
    const awakenedHdrSum = awakenedHdrAccum / substeps;

    assert.ok(
      awakenedRotDelta > idleRotDelta * 1.35,
      `${kind}: awakened rotation must be > 1.35x faster than idle (idleRotDelta=${idleRotDelta.toFixed(4)}, awakenedRotDelta=${awakenedRotDelta.toFixed(4)})`,
    );
    assert.ok(
      awakenedHdrSum > idleHdrSum,
      `${kind}: awakened glow must be brighter than idle (idleHdrSum=${idleHdrSum.toFixed(4)}, awakenedHdrSum=${awakenedHdrSum.toFixed(4)})`,
    );

    assertCraftStandards(view.group, `proximity-awakened(${kind})`);
    assertAllTransformsFinite(view.group, `proximity-awakened(${kind})`);

    // 3) Explicit `resonance: 1` override holds awakened even when player is FAR (px = 28)
    view.setRuin(makeRuin(id, kind, 0, 64.0, 0, { resonance: 1 }));
    for (let i = 0; i < settleSteps; i++) {
      simTime += 0.1;
      view.update(0.1, simTime, 28.0, 64.0, 0.0);
    }
    const explicitAwakened = view.getResonanceFactor(id);
    assert.ok(
      Number.isFinite(explicitAwakened) && explicitAwakened > 0.7,
      `${kind}: explicit resonance:1 must keep getResonanceFactor > 0.70 even with player FAR (got ${explicitAwakened})`,
    );
    const explicitSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      explicitSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `${kind}: explicit resonance:1 HDR peak must stay <= ${MAX_HDR_UNIFORM} (got ${explicitSnap.hdrPeakChannel.toFixed(4)})`,
    );

    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 7. Zero-Allocation 24-Slot Pooling Capacity & Lifecycle Audit
// ----------------------------------------------------------------------------

test('BiomeRuinsView allocates a 24-slot pool by default, mounts 24 simultaneous ruins, cleanly ignores a 25th, and handles setRuin/removeRuin/syncRuins/clear lifecycle', () => {
  const scene = new THREE.Scene();
  const view = new BiomeRuinsView(scene);

  assert.equal(
    view.maxRuins,
    24,
    `default BiomeRuinsView pool size must be 24 (got ${view.maxRuins})`,
  );
  assert.equal(view.activeCount(), 0, 'fresh BiomeRuinsView must start with activeCount() === 0');
  assert.deepEqual([...view.getActiveIds()], [], 'fresh BiomeRuinsView must start with empty getActiveIds()');
  assert.equal(
    view.getResonanceFactor('missing-ruin'),
    0,
    'getResonanceFactor for unknown id must safely return 0',
  );

  // Mount 24 simultaneous ruins filling the full default pool
  const fullPoolIds: string[] = [];
  for (let i = 0; i < 24; i++) {
    const id = `pool-ruin-${String(i).padStart(2, '0')}`;
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    fullPoolIds.push(id);
    view.setRuin(makeRuin(id, kind, (i % 6) * 16 - 40, 64.0, Math.floor(i / 6) * 16 - 24));
  }
  view.update(1 / 60, 0.5, 0, 64, 0);

  assert.equal(view.activeCount(), 24, 'mounting 24 ruins must set activeCount() === 24');
  assert.equal(view.getActiveIds().length, 24, 'getActiveIds().length must be 24');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [...fullPoolIds].sort(),
    'getActiveIds() must contain all 24 mounted ruin IDs',
  );
  assertAllTransformsFinite(view.group, '24-slot-full-pool');

  // 25th ruin beyond capacity must be cleanly rejected / ignored without throwing
  assert.doesNotThrow(
    () => view.setRuin(makeRuin('pool-ruin-overflow-25', 'void_spire_obelisk', 100, 64, 100)),
    'mounting a 25th ruin beyond 24-slot capacity must not throw',
  );
  assert.equal(view.activeCount(), 24, '25th ruin must not inflate activeCount() beyond 24');
  assert.equal(view.getActiveIds().length, 24, '25th ruin must not expand getActiveIds() beyond 24');
  assert.equal(
    view.getActiveIds().includes('pool-ruin-overflow-25'),
    false,
    '25th overflow ruin must not be inserted into active IDs',
  );

  // clear() resets activeCount() to 0, clears getActiveIds(), and hides all meshes
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  assert.deepEqual([...view.getActiveIds()], [], 'clear() must empty getActiveIds()');
  assert.equal(captureVisibleSnapshot(view.group).visibleMeshCount, 0, 'clear() must hide all ruin meshes');

  // setRuin upserts & kind-swaps (updating existing ID must not inflate activeCount())
  view.setRuin(makeRuin('r1', 'sunstone_aqueduct_arch', -15, 64, 0));
  assert.equal(view.activeCount(), 1, 'inserting r1 must set activeCount() === 1');
  assert.deepEqual([...view.getActiveIds()], ['r1'], 'getActiveIds() must contain r1');

  view.setRuin(makeRuin('r2', 'glacial_observatory_dome', 15, 64, 0));
  assert.equal(view.activeCount(), 2, 'inserting r2 must set activeCount() === 2');
  assert.deepEqual([...view.getActiveIds()].sort(), ['r1', 'r2'], 'getActiveIds() must contain r1 and r2');

  view.setRuin(
    makeRuin('r1', 'sunstone_aqueduct_arch', -18, 64, 6, { yaw: 1.1, scale: 1.1, resonance: 0.8 }),
  );
  assert.equal(view.activeCount(), 2, 'upserting existing id r1 must not inflate activeCount()');

  view.setRuin(
    makeRuin('r1', 'basalt_forge_monolith', -18, 64, 6, { yaw: 0.4, scale: 1.0, resonance: 1.0 }),
  );
  assert.equal(view.activeCount(), 2, 'kind-swap on existing id r1 must keep activeCount() === 2');
  assert.deepEqual([...view.getActiveIds()].sort(), ['r1', 'r2'], 'kind-swap on r1 must keep active IDs intact');

  view.removeRuin('missing-id');
  assert.equal(view.activeCount(), 2, 'removing unknown id must be a safe no-op');

  view.removeRuin('r1');
  assert.equal(view.activeCount(), 1, 'removeRuin(r1) must decrement activeCount() to 1');
  assert.deepEqual([...view.getActiveIds()], ['r2'], 'getActiveIds() after removeRuin(r1) must contain only r2');

  view.removeRuin('r2');
  assert.equal(view.activeCount(), 0, 'removeRuin(r2) must decrement activeCount() to 0');
  assert.deepEqual([...view.getActiveIds()], [], 'getActiveIds() after removing all must be empty');

  // syncRuins adds/drops/swaps entries cleanly and hides dropped slots
  const allFour = makeAllFourRuins(64.0);
  view.syncRuins(allFour, 1 / 60, 0.5, 0, 64, 0);
  assert.equal(view.activeCount(), 4, 'syncRuins with 4 entries must set activeCount() === 4');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    allFour.map((r) => r.id).sort(),
    'getActiveIds() must match all 4 synced ruins',
  );
  const snapAllFour = captureVisibleSnapshot(view.group);
  assert.ok(snapAllFour.visibleMeshCount >= 16, 'all 4 synced biome ruins must be visible');

  // Drop 2 ruins -> dropped slots must be hidden
  view.syncRuins([allFour[0], allFour[2]], 1 / 60, 0.6, 0, 64, 0);
  assert.equal(view.activeCount(), 2, 'syncRuins dropping 2 entries must set activeCount() === 2');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [allFour[0].id, allFour[2].id].sort(),
    'getActiveIds() must reflect the 2 remaining ruins',
  );
  const snapTwo = captureVisibleSnapshot(view.group);
  assert.ok(
    snapTwo.visibleMeshCount < snapAllFour.visibleMeshCount,
    `dropped ruin slots must be hidden (${snapTwo.visibleMeshCount} < ${snapAllFour.visibleMeshCount})`,
  );

  // Swap to a different set of 3 ruins (drop 2, add 3)
  view.syncRuins(
    [
      allFour[1],
      allFour[3],
      makeRuin('extra-void', 'void_spire_obelisk', 0, 64, -20, { yaw: 0.8 }),
    ],
    1 / 60,
    0.7,
    0,
    64,
    0,
  );
  assert.equal(view.activeCount(), 3, 'syncRuins swap must set activeCount() === 3');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [allFour[1].id, allFour[3].id, 'extra-void'].sort(),
    'getActiveIds() must match the swapped set of 3 ruins',
  );

  // clear() once more before dispose
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  assert.equal(captureVisibleSnapshot(view.group).visibleMeshCount, 0, 'clear() must hide all ruin meshes');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 8. 120-Frame Performance Budget, Bad-Input Resilience & Idempotent dispose()
// ----------------------------------------------------------------------------

test('BiomeRuinsView meets 120-frame budget across 8 active ruins (< 300ms), resists bad inputs with clean recovery, and disposes idempotently', () => {
  const scene = new THREE.Scene();
  const view = new BiomeRuinsView(scene);

  const eightRuins = makeEightRuins(64.0);
  view.syncRuins(eightRuins, 1 / 60, 1.0, 0, 64, 0);
  assert.equal(view.activeCount(), 8, 'all 8 benchmark ruins must be active');

  // Warm up 5 frames
  for (let i = 0; i < 5; i++) {
    view.update(1 / 60, 1.0 + i * (1 / 60), Math.sin(i) * 16, 64, Math.cos(i) * 16);
  }

  // 120-frame zero-hitch budget across 8 active biome ruins
  const t0 = performance.now();
  for (let frame = 0; frame < 120; frame++) {
    const t = 2.0 + frame * (1 / 60);
    view.update(1 / 60, t, Math.sin(t) * 20, 64, Math.cos(t) * 18);
  }
  const elapsedMs = performance.now() - t0;
  assert.ok(
    elapsedMs < 300,
    `120-frame BiomeRuinsView budget (8 active ruins) exceeded: total=${elapsedMs.toFixed(2)}ms (limit < 300ms)`,
  );
  assertAllTransformsFinite(view.group, '120-frame-benchmark');
  assertCraftStandards(view.group, '120-frame-benchmark');

  // NaN / Infinity / negative / huge dt, time, coords, yaw, scale, resonance, px/py/pz & unknown kind resilience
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
    for (const r of eightRuins) {
      const rf = view.getResonanceFactor(r.id);
      assert.ok(
        Number.isFinite(rf) && rf >= 0 && rf <= 1,
        `bad update #${i}: getResonanceFactor(${r.id}) must remain finite in [0, 1] (got ${rf})`,
      );
    }
  }

  const badEntries: BiomeRuinEntry[] = [
    makeRuin('bad-coords', 'sunstone_aqueduct_arch', Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY),
    makeRuin('bad-yaw-scale', 'glacial_observatory_dome', 0, 64, 0, {
      yaw: Number.NaN,
      scale: Number.POSITIVE_INFINITY,
    }),
    makeRuin('bad-scale-neg', 'basalt_forge_monolith', 0, 64, 0, {
      yaw: Number.POSITIVE_INFINITY,
      scale: -3.5,
    }),
    makeRuin('bad-scale-zero', 'void_spire_obelisk', 0, 64, 0, { scale: 0 }),
    makeRuin('bad-scale-huge', 'void_spire_obelisk', 0, 64, 0, { scale: 1e9 }),
    makeRuin('bad-res-nan', 'sunstone_aqueduct_arch', 0, 64, 0, { resonance: Number.NaN }),
    makeRuin('bad-res-inf', 'glacial_observatory_dome', 0, 64, 0, {
      resonance: Number.POSITIVE_INFINITY,
    }),
    makeRuin('bad-res-neg', 'basalt_forge_monolith', 0, 64, 0, { resonance: -4.2 }),
    makeRuin('bad-res-huge', 'void_spire_obelisk', 0, 64, 0, { resonance: 1e6 }),
    makeRuin('bad-kind', 'unknown_biome_ruin' as unknown as BiomeRuinKind, 0, 64, 0),
  ];

  for (const entry of badEntries) {
    assert.doesNotThrow(() => view.setRuin(entry), `setRuin(${entry.id}) must not throw`);
    assert.doesNotThrow(
      () => view.update(1 / 60, 5.5, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY),
      `update after setRuin(${entry.id}) must not throw`,
    );
    assertAllTransformsFinite(view.group, `bad entry ${entry.id}`);
  }

  assert.doesNotThrow(
    () =>
      view.syncRuins(
        badEntries,
        Number.NaN,
        Number.POSITIVE_INFINITY,
        Number.NaN,
        Number.NEGATIVE_INFINITY,
        Number.POSITIVE_INFINITY,
      ),
    'syncRuins with bad entries and bad dt/time/player coords must not throw',
  );
  assertAllTransformsFinite(view.group, 'bad syncRuins');

  // Post-bad-input recovery
  view.syncRuins(eightRuins, 1 / 60, 6.0, 0, 64, 0);
  assert.equal(view.activeCount(), 8, 'view must recover cleanly to 8 active ruins after NaN/bad inputs');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    eightRuins.map((r) => r.id).sort(),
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
  assert.doesNotThrow(() => view.setRuin(eightRuins[0]), 'setRuin() after dispose() must be a safe no-op');
  assert.doesNotThrow(() => view.removeRuin(eightRuins[0].id), 'removeRuin() after dispose() must be a safe no-op');
  assert.doesNotThrow(
    () => view.syncRuins(eightRuins, 1 / 60, 7.0, 0, 64, 0),
    'syncRuins() after dispose() must be a safe no-op',
  );
  assert.doesNotThrow(
    () => view.update(1 / 60, 7.1, 0, 64, 0),
    'update() after dispose() must be a safe no-op',
  );
  assert.equal(
    view.getResonanceFactor(eightRuins[0].id),
    0,
    'getResonanceFactor() after dispose() must safely return 0',
  );
  assert.equal(view.activeCount(), 0, 'post-dispose calls must keep activeCount() === 0');
  assert.deepEqual([...view.getActiveIds()], [], 'post-dispose calls must keep getActiveIds() empty');
  assert.equal(view.group.parent, null, 'post-dispose calls must not re-attach group to scene');
});

// ----------------------------------------------------------------------------
// 9. P1/P2 Geometry & Mechanical Alignment Regressions (AX2 Visual Audit Fixes)
// ----------------------------------------------------------------------------

test('sunstone_aqueduct_arch keystone sun-disc medallion has zero cornice or gold-trim obstruction in |x| <= 0.30, y = 3.65..3.93, z >= 0.49', () => {
  const groundY = 64.0;
  const view = new BiomeRuinsView();
  view.setRuin(makeRuin('sunstone-medallion-clear', 'sunstone_aqueduct_arch', 0, groundY, 0));
  view.update(1 / 60, 0.5);
  view.group.updateMatrixWorld(true);

  let staticMesh: THREE.Mesh | null = null;
  let inlayMesh: THREE.Mesh | null = null;
  view.group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, view.group)) return;
    if (obj.name === 'sunstoneArchStatic') staticMesh = obj;
    if (obj.name === 'sunstoneKeystoneSunInlay') inlayMesh = obj;
  });

  assert.ok(staticMesh, 'sunstoneArchStatic mesh must be visible');
  assert.ok(inlayMesh, 'sunstoneKeystoneSunInlay mesh must be visible');

  // 1. Verify no horizontal cornice or gold-trim bar triangle spans into |x| <= 0.30, y = 3.65..3.93, z >= 0.49
  const pos = (staticMesh as THREE.Mesh).geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 3) {
    const x0 = pos.getX(i), y0 = pos.getY(i), z0 = pos.getZ(i);
    const x1 = pos.getX(i + 1), y1 = pos.getY(i + 1), z1 = pos.getZ(i + 1);
    const x2 = pos.getX(i + 2), y2 = pos.getY(i + 2), z2 = pos.getZ(i + 2);
    const minX = Math.min(x0, x1, x2);
    const maxX = Math.max(x0, x1, x2);
    const minY = Math.min(y0, y1, y2);
    const maxY = Math.max(y0, y1, y2);
    const maxZ = Math.max(z0, z1, z2);
    const minZ = Math.min(z0, z1, z2);

    const overlapsX = maxX >= -0.3 && minX <= 0.3;
    const overlapsY = maxY >= 3.65 && minY <= 3.93;
    const isProudFrontOrBack = maxZ >= 0.49 || minZ <= -0.49;
    if (overlapsX && overlapsY && isProudFrontOrBack) {
      const spanX = maxX - minX;
      assert.ok(
        spanX <= 0.35,
        `sunstoneArchStatic has wide horizontal cornice/trim triangle (spanX=${spanX.toFixed(3)}, x=[${minX.toFixed(3)},${maxX.toFixed(3)}], y=[${minY.toFixed(3)},${maxY.toFixed(3)}], z=[${minZ.toFixed(3)},${maxZ.toFixed(3)}]) obstructing keystone medallion`,
      );
      assert.ok(
        maxZ <= 0.525 && minZ >= -0.525,
        `sunstoneArchStatic has proud bar protruding past medallion bezel (z=[${minZ.toFixed(3)},${maxZ.toFixed(3)}]) inside keystone medallion zone`,
      );
    }
  }

  // 2. Raycast front (+Z -> -Z) and rear (-Z -> +Z) across the glowing sun-disc face:
  //    every ray must hit `sunstoneKeystoneSunInlay` first with zero obstruction from `sunstoneArchStatic`
  const raycaster = new THREE.Raycaster();
  const origin = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const targets: THREE.Object3D[] = [staticMesh, inlayMesh];
  let raysTested = 0;

  for (const zSign of [1, -1]) {
    dir.set(0, 0, -zSign);
    for (let ix = -2; ix <= 2; ix++) {
      for (let iy = -2; iy <= 2; iy++) {
        const rx = ix * 0.045;
        const ry = 3.79 + iy * 0.045;
        if (Math.hypot(rx, ry - 3.79) > 0.115) continue;
        origin.set(rx, groundY + ry, zSign * 2.0);
        raycaster.set(origin, dir);
        const hits = raycaster.intersectObjects(targets, false);
        assert.ok(hits.length > 0, `ray at (${rx.toFixed(3)}, ${ry.toFixed(3)}, zSign=${zSign}) must hit sun-disc`);
        assert.equal(
          hits[0].object.name,
          'sunstoneKeystoneSunInlay',
          `keystone sun-disc ray at (${rx.toFixed(3)}, ${ry.toFixed(3)}, zSign=${zSign}) was obstructed by ${hits[0].object.name} at z=${hits[0].point.z.toFixed(3)}`,
        );
        raysTested++;
      }
    }
  }
  assert.ok(raysTested >= 20, `expected >= 20 medallion clearance rays tested (got ${raysTested})`);

  view.dispose();
});

test('glacial_observatory_dome rib straps align perpendicular (-pitch) and outer meridian ring stays mechanically coupled to x = ±0.97 gimbal bearings during animation', () => {
  const groundY = 64.0;
  const view = new BiomeRuinsView();
  view.setRuin(makeRuin('glacial-gimbal-audit', 'glacial_observatory_dome', 0, groundY, 0, { resonance: 1 }));
  view.update(1 / 60, 0.2);
  view.group.updateMatrixWorld(true);

  let staticMesh: THREE.Mesh | null = null;
  let meridianPivot: THREE.Object3D | null = null;
  let eclipticPivot: THREE.Object3D | null = null;
  let lensPivot: THREE.Object3D | null = null;
  view.group.traverse((obj) => {
    if (!isEffectivelyVisible(obj, view.group)) return;
    if (obj instanceof THREE.Mesh && obj.name === 'glacialObservatoryStatic') staticMesh = obj;
    if (obj.name === 'meridianRingPivot') meridianPivot = obj;
    if (obj.name === 'eclipticRingPivot') eclipticPivot = obj;
    if (obj.name === 'astralLensPivot') lensPivot = obj;
  });

  assert.ok(staticMesh, 'glacialObservatoryStatic mesh must be visible');
  assert.ok(meridianPivot, 'meridianRingPivot must exist and be visible');
  assert.ok(eclipticPivot, 'eclipticRingPivot must exist and be visible');
  assert.ok(lensPivot, 'astralLensPivot must exist and be visible');
  assert.equal(
    (eclipticPivot as THREE.Object3D).parent,
    meridianPivot,
    'eclipticRingPivot must be nested inside meridianRingPivot for true two-axis gimbal coupling',
  );

  // 1. Verify all 10 brass dome-rib straps are oriented perpendicular (-pitch) to their inward-curving ribs
  const pos = (staticMesh as THREE.Mesh).geometry.attributes.position as THREE.BufferAttribute;
  const nrm = (staticMesh as THREE.Mesh).geometry.attributes.normal as THREE.BufferAttribute;
  const ribCfgs = [
    { az: Math.PI * 0.24, maxT: 0.62, tall: false },
    { az: Math.PI * 0.74, maxT: 0.96, tall: true },
    { az: Math.PI * 1.26, maxT: 0.96, tall: true },
    { az: Math.PI * 1.76, maxT: 0.56, tall: false },
  ];
  let strapsVerified = 0;

  for (const cfg of ribCfgs) {
    const sa = Math.sin(cfg.az);
    const ca = Math.cos(cfg.az);
    const segs = cfg.tall ? 12 : 8;
    const ribPts: [number, number, number][] = [];
    for (let i = 0; i <= segs; i++) {
      const u = (i / segs) * cfg.maxT;
      const theta = u * (Math.PI * 0.44);
      const rad = 1.46 + (0.42 - 1.46) * Math.pow(Math.sin(theta), 1.08);
      const y = 1.38 + Math.sin(theta) * 2.94;
      ribPts.push([sa * rad, y, ca * rad]);
    }
    const strapFracs = cfg.tall ? [0.22, 0.52, 0.8] : [0.35, 0.78];
    for (const sf of strapFracs) {
      const idxF = Math.min(segs - 1, Math.floor(sf * segs));
      const pA = ribPts[idxF];
      const pB = ribPts[Math.min(segs, idxF + 1)];
      const mx = (pA[0] + pB[0]) * 0.5;
      const my = (pA[1] + pB[1]) * 0.5;
      const mz = (pA[2] + pB[2]) * 0.5;
      const tLen = Math.hypot(pB[0] - pA[0], pB[1] - pA[1], pB[2] - pA[2]);
      const tx = (pB[0] - pA[0]) / tLen;
      const ty = (pB[1] - pA[1]) / tLen;
      const tz = (pB[2] - pA[2]) / tLen;
      // Inverted (+pitch) tangent would point outward instead of inward
      const invTx = -tx;
      const invTy = ty;
      const invTz = -tz;

      let alignedCapVerts = 0;
      let invertedCapVerts = 0;
      for (let i = 0; i < pos.count; i++) {
        const dx = pos.getX(i) - mx;
        const dy = pos.getY(i) - my;
        const dz = pos.getZ(i) - mz;
        if (dx * dx + dy * dy + dz * dz > 0.24 * 0.24) continue;
        const nx = nrm.getX(i);
        const ny = nrm.getY(i);
        const nz = nrm.getZ(i);
        if (ny <= 0.5) continue;
        const dotCorrect = nx * tx + ny * ty + nz * tz;
        const dotWrong = nx * invTx + ny * invTy + nz * invTz;
        if (dotCorrect > 0.992) alignedCapVerts++;
        if (dotWrong > 0.992 && dotCorrect < 0.96) invertedCapVerts++;
      }

      assert.ok(
        alignedCapVerts >= 6,
        `glacial dome strap at az=${cfg.az.toFixed(2)}, frac=${sf} must have >= 6 cap vertices aligned perpendicular (-pitch) with rib tangent (got ${alignedCapVerts})`,
      );
      assert.equal(
        invertedCapVerts,
        0,
        `glacial dome strap at az=${cfg.az.toFixed(2)}, frac=${sf} must have ZERO inverted (+pitch) cap vertices (got ${invertedCapVerts})`,
      );
      strapsVerified++;
    }
  }
  assert.equal(strapsVerified, 10, 'all 10 glacial observatory dome-rib brass straps must be audited');

  // 2. Verify outer meridian ring stays mechanically coupled to fixed horizontal bearings at x = ±0.97, y = 2.25
  //    while inner ecliptic ring & cryo-lens spin freely on Y inside it
  const leftAnchor = new THREE.Vector3();
  const rightAnchor = new THREE.Vector3();
  const meridianObj = meridianPivot as THREE.Object3D;
  const eclipticObj = eclipticPivot as THREE.Object3D;
  const lensObj = lensPivot as THREE.Object3D;

  let minMeridianX = Infinity;
  let maxMeridianX = -Infinity;
  const initialEclipticY = eclipticObj.rotation.y;
  const initialLensY = lensObj.rotation.y;

  for (let step = 1; step <= 24; step++) {
    view.update(0.15, 0.2 + step * 0.15, 0, groundY, 0);
    view.group.updateMatrixWorld(true);

    assert.ok(
      Math.abs(meridianObj.rotation.y) < 1e-6 && Math.abs(meridianObj.rotation.z) < 1e-6,
      `meridianRingPivot must rock strictly on horizontal gimbal X-axis (got rotY=${meridianObj.rotation.y}, rotZ=${meridianObj.rotation.z})`,
    );
    minMeridianX = Math.min(minMeridianX, meridianObj.rotation.x);
    maxMeridianX = Math.max(maxMeridianX, meridianObj.rotation.x);

    leftAnchor.set(-0.97, 0, 0).applyMatrix4(meridianObj.matrixWorld);
    rightAnchor.set(0.97, 0, 0).applyMatrix4(meridianObj.matrixWorld);

    assert.ok(
      Math.hypot(leftAnchor.x + 0.97, leftAnchor.y - (groundY + 2.25), leftAnchor.z) < 1e-5,
      `left gimbal trunnion drifted from fixed bearing (-0.97, ${groundY + 2.25}, 0): got (${leftAnchor.x.toFixed(4)}, ${leftAnchor.y.toFixed(4)}, ${leftAnchor.z.toFixed(4)})`,
    );
    assert.ok(
      Math.hypot(rightAnchor.x - 0.97, rightAnchor.y - (groundY + 2.25), rightAnchor.z) < 1e-5,
      `right gimbal trunnion drifted from fixed bearing (+0.97, ${groundY + 2.25}, 0): got (${rightAnchor.x.toFixed(4)}, ${rightAnchor.y.toFixed(4)}, ${rightAnchor.z.toFixed(4)})`,
    );
  }

  assert.ok(
    maxMeridianX - minMeridianX > 0.08,
    `outer meridian ring must rock visibly on its X gimbal axis (span=${(maxMeridianX - minMeridianX).toFixed(4)})`,
  );
  assert.ok(
    Math.abs(eclipticObj.rotation.y - initialEclipticY) > 1.0,
    `inner ecliptic ring must spin freely on Y inside outer meridian ring (deltaY=${Math.abs(eclipticObj.rotation.y - initialEclipticY).toFixed(4)})`,
  );
  assert.ok(
    Math.abs(lensObj.rotation.y - initialLensY) > 1.0,
    `cryo astral lens must spin freely on Y inside the armillary rings (deltaY=${Math.abs(lensObj.rotation.y - initialLensY).toFixed(4)})`,
  );

  view.dispose();
});

test('basalt_forge_monolith brow magma crack is seated flush on basalt lintel face (z <= 0.725, embedded into z = 0.70 face) with branching hairline forks', () => {
  const view = new BiomeRuinsView();
  view.setRuin(makeRuin('basalt-brow-flush', 'basalt_forge_monolith', 0, 64.0, 0));
  view.update(1 / 60, 0.5);
  view.group.updateMatrixWorld(true);

  let veinsMesh: THREE.Mesh | null = null;
  view.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && isEffectivelyVisible(obj, view.group) && obj.name === 'basaltForgeMagmaVeins') {
      veinsMesh = obj;
    }
  });
  assert.ok(veinsMesh, 'basaltForgeMagmaVeins mesh must be visible');

  const pos = (veinsMesh as THREE.Mesh).geometry.attributes.position as THREE.BufferAttribute;
  let browVertCount = 0;
  let minBrowZ = Infinity;
  let maxBrowZ = -Infinity;
  let minBrowY = Infinity;
  let maxBrowY = -Infinity;

  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    if (z <= 0.55) continue; // flank veins have z <= 0.52, rear spine z <= -0.66
    const y = pos.getY(i);
    browVertCount++;
    if (z < minBrowZ) minBrowZ = z;
    if (z > maxBrowZ) maxBrowZ = z;
    if (y < minBrowY) minBrowY = y;
    if (y > maxBrowY) maxBrowY = y;

    assert.ok(
      z <= 0.725,
      `basalt_forge_monolith brow magma crack vertex #${i} floats too far off lintel face z=0.70 (z=${z.toFixed(4)} > 0.725)`,
    );
  }

  assert.ok(
    browVertCount >= 120,
    `basalt_forge_monolith brow magma crack + branching hairline forks must have rich sculpted vertex count (got ${browVertCount})`,
  );
  assert.ok(
    minBrowZ < 0.7,
    `basalt_forge_monolith brow magma crack must embed solidly into basalt lintel face z=0.70 (minBrowZ=${minBrowZ.toFixed(4)})`,
  );
  assert.ok(
    maxBrowZ >= 0.708 && maxBrowZ <= 0.725,
    `basalt_forge_monolith brow magma crack must sit flush/slightly proud in [0.708, 0.725] (maxBrowZ=${maxBrowZ.toFixed(4)})`,
  );
  assert.ok(
    minBrowY >= 2.72 && maxBrowY <= 3.18,
    `basalt_forge_monolith brow magma crack & forks must sit across lintel face y=[2.72, 3.18] (got [${minBrowY.toFixed(3)}, ${maxBrowY.toFixed(3)}])`,
  );

  view.dispose();
});

test('void_spire_obelisk circular golden eclipse bands clear chamfered obsidian corners on all 3 tiers', () => {
  const view = new BiomeRuinsView();
  view.setRuin(makeRuin('void-band-clearance', 'void_spire_obelisk', 0, 64.0, 0));
  view.update(1 / 60, 0.5);
  view.group.updateMatrixWorld(true);

  const tierMeshes = new Map<string, THREE.Mesh>();
  view.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && isEffectivelyVisible(obj, view.group)) {
      if (
        obj.name === 'voidTier1Body' ||
        obj.name === 'voidTier2Body' ||
        obj.name === 'voidTier3Apex'
      ) {
        tierMeshes.set(obj.name, obj);
      }
    }
  });

  // Verify each golden eclipse band's outer radial span clears the chamfered obsidian corner radius
  // at that band's local Y elevation (flat-facet outer R > corner R + 0.03m)
  const checks: readonly { meshName: string; bandY: number; cornerR: number }[] = [
    { meshName: 'voidTier1Body', bandY: -0.34, cornerR: 0.567 },
    { meshName: 'voidTier1Body', bandY: 0.38, cornerR: 0.498 },
    { meshName: 'voidTier2Body', bandY: -0.3, cornerR: 0.438 },
    { meshName: 'voidTier2Body', bandY: 0.34, cornerR: 0.362 },
    { meshName: 'voidTier3Apex', bandY: -0.42, cornerR: 0.323 },
    { meshName: 'voidTier3Apex', bandY: 0.18, cornerR: 0.227 },
  ];

  for (const ck of checks) {
    const mesh = tierMeshes.get(ck.meshName);
    assert.ok(mesh, `expected ${ck.meshName} to be visible`);
    const pos = mesh.geometry.attributes.position as THREE.BufferAttribute;
    let maxBandR = 0;
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(pos.getY(i) - ck.bandY) > 0.03) continue;
      const r = Math.hypot(pos.getX(i), pos.getZ(i));
      if (r > maxBandR) maxBandR = r;
    }
    const flatFacetOuterR = maxBandR * Math.cos(Math.PI / 16);
    assert.ok(
      flatFacetOuterR > ck.cornerR + 0.03,
      `${ck.meshName} eclipse band at y=${ck.bandY} must clear chamfered corner R=${ck.cornerR.toFixed(3)} (flatFacetOuterR=${flatFacetOuterR.toFixed(4)})`,
    );
  }

  view.dispose();
});
