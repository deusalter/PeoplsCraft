// Unit tests for Sculpted 3D Celestial Sky Vault Architecture (`CelestialView`) — Milestone A15:
// verifies strict zero-BoxGeometry, zero-AdditiveBlending (NormalBlending only), sRGB-to-linear
// decoding (Math.pow(..., 2.2)), true sky-dome material flags (depthWrite === false && fog === false),
// clamped HDR (CELESTIAL_MAX_HDR <= 1.8, effective vertexColor*materialColor <= 1.85, emissive &
// shader Color uniforms <= 1.805, fragment shader vec3(1.8) + min/clamp), matching finite
// positions/normals/vertexColors (>= 12 verts) across all 4 celestial states (Overworld Day,
// Overworld Night, The Hollow, The Skyrift), camera-anchored tracking with zero parallax drift,
// antipodal sun/moon orbit direction math, Solar Corona vs Cleft-Moon + moonlets + stardust halo
// live orbital/shader motion & dayClock arc sweep, weatherIntensity modulation, Dim 1 Hollow
// Caldera Eclipse Crown, Dim 2 Skyrift Shattered Reality Astrolabe counter-rotating rings, clean
// realm switching (0 -> 1 -> 2 -> 0 -> 99), clear(), 120-frame zero-hitch budget (< 250ms),
// NaN/Infinity/negative resilience, and idempotent disposal.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import {
  CELESTIAL_MAX_HDR,
  CELESTIAL_REALMS,
  CELESTIAL_SKY_RADIUS,
  CelestialView,
  computeMoonDirection,
  computeSunDirection,
  type CelestialCamPos,
  type CelestialRealm,
} from '../../src/render/celestialView';

const CELESTIAL_VIEW_SRC = path.resolve(process.cwd(), 'src/render/celestialView.ts');
const MAX_EFFECTIVE_HDR = 1.85;
const MAX_HDR_UNIFORM = 1.805;
const MAX_PALETTE_HDR = 1.8;
const HDR_EPS = 1e-4;

const EXPECTED_REALMS: readonly CelestialRealm[] = ['overworld', 'hollow', 'skyrift'];
const DEFAULT_CAM: CelestialCamPos = { x: 0, y: 64, z: 0 };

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
      `${label}: sculpted celestial mesh must have >= 12 vertices (got ${pos?.count ?? 0})`,
    );
    assert.ok(
      nrm && nrm.count === pos.count,
      `${label}: sculpted celestial mesh must have matching normal attribute`,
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
      assert.equal(
        mat.depthWrite,
        false,
        `${label}: every sky-dome celestial material must have depthWrite === false`,
      );
      assert.equal(
        (mat as { fog?: boolean }).fog,
        false,
        `${label}: every sky-dome celestial material must have fog === false`,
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
      Number.isFinite(obj.position.x) &&
        Number.isFinite(obj.position.y) &&
        Number.isFinite(obj.position.z),
      `${label}: position must be finite`,
    );
    assert.ok(
      Number.isFinite(obj.rotation.x) &&
        Number.isFinite(obj.rotation.y) &&
        Number.isFinite(obj.rotation.z),
      `${label}: rotation must be finite`,
    );
    assert.ok(
      Number.isFinite(obj.scale.x) &&
        Number.isFinite(obj.scale.y) &&
        Number.isFinite(obj.scale.z),
      `${label}: scale must be finite`,
    );
    for (const el of obj.matrixWorld.elements) {
      assert.ok(Number.isFinite(el), `${label}: matrixWorld elements must be finite`);
    }
  });
}

interface VisibleSnapshot {
  visibleMeshCount: number;
  visibleMeshIds: Set<string>;
  positions: number[];
  rotations: number[];
  scales: number[];
  worldPositions: number[];
  shaderTimes: number[];
  shaderNonTimeNumbers: number[];
  opacities: number[];
  colors: number[];
}

function captureVisibleSnapshot(root: THREE.Object3D): VisibleSnapshot {
  root.updateMatrixWorld(true);
  let visibleMeshCount = 0;
  const visibleMeshIds = new Set<string>();
  const positions: number[] = [];
  const rotations: number[] = [];
  const scales: number[] = [];
  const worldPositions: number[] = [];
  const shaderTimes: number[] = [];
  const shaderNonTimeNumbers: number[] = [];
  const opacities: number[] = [];
  const colors: number[] = [];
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
    visibleMeshIds.add(obj.uuid);
    obj.matrixWorld.decompose(tmpPos, tmpQuat, tmpScale);
    worldPositions.push(tmpPos.x, tmpPos.y, tmpPos.z);

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (typeof mat.opacity === 'number' && Number.isFinite(mat.opacity)) {
        opacities.push(mat.opacity);
      }
      if ('color' in mat && (mat as { color?: unknown }).color instanceof THREE.Color) {
        const c = (mat as { color: THREE.Color }).color;
        colors.push(c.r, c.g, c.b);
      }
      if ('emissive' in mat && (mat as { emissive?: unknown }).emissive instanceof THREE.Color) {
        const e = (mat as { emissive: THREE.Color }).emissive;
        const intensity =
          'emissiveIntensity' in mat &&
          typeof (mat as { emissiveIntensity?: unknown }).emissiveIntensity === 'number'
            ? (mat as { emissiveIntensity: number }).emissiveIntensity
            : 1;
        colors.push(e.r * intensity, e.g * intensity, e.b * intensity);
      }
      if (mat instanceof THREE.ShaderMaterial) {
        for (const [uName, uniform] of Object.entries(mat.uniforms)) {
          const val = uniform?.value;
          if (typeof val === 'number') {
            if (uName === 'uTime') shaderTimes.push(val);
            else shaderNonTimeNumbers.push(val);
          } else if (val instanceof THREE.Color) {
            colors.push(val.r, val.g, val.b);
          }
        }
      }
    }
  });

  return {
    visibleMeshCount,
    visibleMeshIds,
    positions,
    rotations,
    scales,
    worldPositions,
    shaderTimes,
    shaderNonTimeNumbers,
    opacities,
    colors,
  };
}

function l1Diff(a: readonly number[], b: readonly number[]): number {
  const n = Math.min(a.length, b.length);
  let sum = Math.abs(a.length - b.length);
  for (let i = 0; i < n; i++) sum += Math.abs(a[i] - b[i]);
  return sum;
}

function countIntersection(a: ReadonlySet<string>, b: ReadonlySet<string>): number {
  let overlap = 0;
  for (const id of a) {
    if (b.has(id)) overlap++;
  }
  return overlap;
}

// ----------------------------------------------------------------------------
// 1. Static Source & 3D Craft Audit (`src/render/celestialView.ts`)
// ----------------------------------------------------------------------------

test('CelestialView enforces zero BoxGeometry, zero AdditiveBlending, sRGB-to-linear decoding, depthWrite=false & fog=false, and clamped HDR <= 1.8 across all 4 celestial states', () => {
  const src = fs.readFileSync(CELESTIAL_VIEW_SRC, 'utf8');
  assert.equal(/\bBoxGeometry\b/.test(src), false, 'src/render/celestialView.ts must contain ZERO BoxGeometry');
  assert.equal(/\bBoxBufferGeometry\b/.test(src), false, 'src/render/celestialView.ts must contain ZERO BoxBufferGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(src), false, 'src/render/celestialView.ts must contain ZERO AdditiveBlending');
  assert.ok(
    /Math\.pow\s*\([^)]*,\s*2\.2\s*\)/.test(src),
    'src/render/celestialView.ts must include sRGB-to-linear decoding via Math.pow(..., 2.2)',
  );

  assert.ok(
    Number.isFinite(CELESTIAL_MAX_HDR) && CELESTIAL_MAX_HDR > 0 && CELESTIAL_MAX_HDR <= MAX_PALETTE_HDR,
    `CELESTIAL_MAX_HDR must be in (0, ${MAX_PALETTE_HDR}] (got ${CELESTIAL_MAX_HDR})`,
  );
  assert.ok(
    Number.isFinite(CELESTIAL_SKY_RADIUS) &&
      CELESTIAL_SKY_RADIUS >= 140 &&
      CELESTIAL_SKY_RADIUS <= 185,
    `CELESTIAL_SKY_RADIUS must be within [140, 185] (got ${CELESTIAL_SKY_RADIUS})`,
  );
  assert.deepEqual(
    [...CELESTIAL_REALMS],
    [...EXPECTED_REALMS],
    'CELESTIAL_REALMS must exactly equal ["overworld", "hollow", "skyrift"]',
  );

  const scene = new THREE.Scene();
  const view = new CelestialView(scene);
  assert.ok(view.group instanceof THREE.Group, 'CelestialView must expose a THREE.Group');
  assert.equal(view.group.parent, scene, 'CelestialView must mount view.group into the supplied scene');

  const states: ReadonlyArray<{
    label: string;
    dim: number;
    dayClock: number;
    time: number;
    weather: number;
    expectedRealm: CelestialRealm;
  }> = [
    { label: 'overworld-day', dim: 0, dayClock: 0.25, time: 1.0, weather: 0.0, expectedRealm: 'overworld' },
    { label: 'overworld-night', dim: 0, dayClock: 0.75, time: 2.0, weather: 0.0, expectedRealm: 'overworld' },
    { label: 'hollow-eclipse', dim: 1, dayClock: 0.5, time: 3.0, weather: 0.25, expectedRealm: 'hollow' },
    { label: 'skyrift-astrolabe', dim: 2, dayClock: 0.5, time: 4.0, weather: 0.25, expectedRealm: 'skyrift' },
  ];

  let totalMeshesSeen = 0;
  for (const st of states) {
    view.update(1 / 60, st.time, DEFAULT_CAM, st.dim, st.dayClock, st.weather);
    assert.equal(view.activeRealm, st.expectedRealm, `${st.label}: activeRealm mismatch`);
    assert.ok(view.visibleCount >= 1, `${st.label}: expected visibleCount >= 1 (got ${view.visibleCount})`);

    const stats = assertCraftStandards(view.group, `CelestialView(${st.label})`);
    assertAllTransformsFinite(view.group, `CelestialView(${st.label})`);
    totalMeshesSeen = Math.max(totalMeshesSeen, stats.totalMeshes);

    assert.ok(
      stats.visibleMeshes >= 3,
      `${st.label}: expected >= 3 visible sculpted meshes (got ${stats.visibleMeshes})`,
    );
    assert.ok(
      stats.visibleVertices >= 120,
      `${st.label}: expected rich sculpted vertex budget >= 120 (got ${stats.visibleVertices})`,
    );
    assert.ok(
      stats.visibleShaderMaterials >= 1,
      `${st.label}: expected >= 1 visible ShaderMaterial for corona/halo/nexus (got ${stats.visibleShaderMaterials})`,
    );
  }

  assert.ok(
    totalMeshesSeen >= 12,
    `expected multi-realm sculpted celestial pool of >= 12 meshes (got ${totalMeshesSeen})`,
  );

  view.dispose();
  assert.equal(view.group.parent, null, 'dispose() must detach view.group from scene');
});

// ----------------------------------------------------------------------------
// 2. Camera-Anchored Tracking Without Parallax Drift
// ----------------------------------------------------------------------------

test('CelestialView anchors cleanly to dramatic camera moves with zero parallax drift on sun & moon world offsets', () => {
  const scene = new THREE.Scene();
  const view = new CelestialView(scene);

  const camA: CelestialCamPos = { x: 0, y: 64, z: 0 };
  const camB: CelestialCamPos = { x: 420.5, y: 128.25, z: -910.75 };
  const fixedTime = 1.75;
  const fixedClock = 0.25;

  view.update(1 / 60, fixedTime, camA, 0, fixedClock, 0.0);
  assert.ok(
    Math.abs(view.group.position.x - camA.x) < 1e-4 &&
      Math.abs(view.group.position.y - camA.y) < 1e-4 &&
      Math.abs(view.group.position.z - camA.z) < 1e-4,
    'view.group.position must match initial camPos within 1e-4',
  );

  const sunA = view.getSunWorldPos(new THREE.Vector3());
  const moonA = view.getMoonWorldPos(new THREE.Vector3());
  const relSunA = new THREE.Vector3(sunA.x - camA.x, sunA.y - camA.y, sunA.z - camA.z);
  const relMoonA = new THREE.Vector3(moonA.x - camA.x, moonA.y - camA.y, moonA.z - camA.z);

  assert.ok(
    relSunA.length() >= 135 && relSunA.length() <= 190,
    `sun offset radius must lie within [135, 190] (got ${relSunA.length().toFixed(3)})`,
  );
  assert.ok(
    relMoonA.length() >= 135 && relMoonA.length() <= 190,
    `moon offset radius must lie within [135, 190] (got ${relMoonA.length().toFixed(3)})`,
  );

  // Move camera dramatically at the exact same time & dayClock
  view.update(0, fixedTime, camB, 0, fixedClock, 0.0);
  assert.ok(
    Math.abs(view.group.position.x - camB.x) < 1e-4 &&
      Math.abs(view.group.position.y - camB.y) < 1e-4 &&
      Math.abs(view.group.position.z - camB.z) < 1e-4,
    `view.group.position must track dramatic camPos move within 1e-4 (got ${view.group.position.toArray().join(', ')})`,
  );

  const sunB = view.getSunWorldPos(new THREE.Vector3());
  const moonB = view.getMoonWorldPos(new THREE.Vector3());
  const relSunB = new THREE.Vector3(sunB.x - camB.x, sunB.y - camB.y, sunB.z - camB.z);
  const relMoonB = new THREE.Vector3(moonB.x - camB.x, moonB.y - camB.y, moonB.z - camB.z);

  assert.ok(
    relSunB.distanceTo(relSunA) < 1e-4,
    `sun relative offset must have zero parallax drift (drift=${relSunB.distanceTo(relSunA).toExponential(3)})`,
  );
  assert.ok(
    relMoonB.distanceTo(relMoonA) < 1e-4,
    `moon relative offset must have zero parallax drift (drift=${relMoonB.distanceTo(relMoonA).toExponential(3)})`,
  );
  assert.ok(
    relSunB.length() >= 135 && relSunB.length() <= 190,
    `moved sun offset radius must stay within [135, 190] (got ${relSunB.length().toFixed(3)})`,
  );
  assert.ok(
    relMoonB.length() >= 135 && relMoonB.length() <= 190,
    `moved moon offset radius must stay within [135, 190] (got ${relMoonB.length().toFixed(3)})`,
  );

  // Confirm camera anchoring also holds in Hollow (dim=1) & Skyrift (dim=2)
  for (const dim of [1, 2]) {
    view.update(1 / 60, fixedTime, camB, dim, fixedClock, 0.0);
    assert.ok(
      Math.abs(view.group.position.x - camB.x) < 1e-4 &&
        Math.abs(view.group.position.y - camB.y) < 1e-4 &&
        Math.abs(view.group.position.z - camB.z) < 1e-4,
      `dim=${dim}: view.group.position must remain camera-anchored`,
    );
  }
  assertAllTransformsFinite(view.group, 'camera-anchoring');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 3. Overworld (dim === 0) Day/Night Orbit Progression & Solar Corona vs Cleft-Moon
// ----------------------------------------------------------------------------

test('Overworld computeSunDirection & computeMoonDirection are antipodal unit vectors, Solar Corona & Cleft-Moon animate cleanly, dayClock sweep advances sun arc, and weatherIntensity modulates corona/opacity', () => {
  const sunDir = new THREE.Vector3();
  const moonDir = new THREE.Vector3();

  // Pure unit-vector & strict antipodal verification across full day cycle
  for (const clock of [0.0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1.0]) {
    computeSunDirection(clock, sunDir);
    computeMoonDirection(clock, moonDir);

    assert.ok(
      Number.isFinite(sunDir.x) && Number.isFinite(sunDir.y) && Number.isFinite(sunDir.z),
      `sunDir at clock=${clock} must be finite`,
    );
    assert.ok(
      Number.isFinite(moonDir.x) && Number.isFinite(moonDir.y) && Number.isFinite(moonDir.z),
      `moonDir at clock=${clock} must be finite`,
    );
    assert.ok(
      Math.abs(sunDir.length() - 1) < 1e-5,
      `computeSunDirection(${clock}) must be unit length (got ${sunDir.length()})`,
    );
    assert.ok(
      Math.abs(moonDir.length() - 1) < 1e-5,
      `computeMoonDirection(${clock}) must be unit length (got ${moonDir.length()})`,
    );
    const dot = sunDir.dot(moonDir);
    assert.ok(
      Math.abs(dot - -1) < 1e-5,
      `sunDir and moonDir at clock=${clock} must be strictly antipodal (dot=${dot})`,
    );
  }

  // Noon (0.25): Sun high (y > 0.9), Moon below horizon (y < -0.9)
  computeSunDirection(0.25, sunDir);
  computeMoonDirection(0.25, moonDir);
  assert.ok(sunDir.y > 0.9, `noon sunDir.y must be > 0.9 (got ${sunDir.y.toFixed(4)})`);
  assert.ok(moonDir.y < -0.9, `noon moonDir.y must be < -0.9 (got ${moonDir.y.toFixed(4)})`);

  // Midnight (0.75): Cleft-Moon high (y > 0.9), Sun below horizon (y < -0.9)
  computeSunDirection(0.75, sunDir);
  computeMoonDirection(0.75, moonDir);
  assert.ok(moonDir.y > 0.9, `midnight moonDir.y must be > 0.9 (got ${moonDir.y.toFixed(4)})`);
  assert.ok(sunDir.y < -0.9, `midnight sunDir.y must be < -0.9 (got ${sunDir.y.toFixed(4)})`);

  const scene = new THREE.Scene();
  const view = new CelestialView(scene);

  // Daytime (dayClock = 0.25): Solar Corona meshes + advancing uTime & rotation/breathing motion
  view.update(1 / 60, 0.4, DEFAULT_CAM, 0, 0.25, 0.0);
  assert.equal(view.activeRealm, 'overworld');
  assert.ok(view.visibleCount >= 1, 'daytime must show Solar Corona');
  assertCraftStandards(view.group, 'overworld-day@0.4');
  const daySnapA = captureVisibleSnapshot(view.group);
  assert.ok(daySnapA.visibleMeshCount >= 3, `daytime Solar Corona expected >= 3 visible meshes (got ${daySnapA.visibleMeshCount})`);
  assert.ok(daySnapA.shaderTimes.length >= 1, 'daytime Solar Corona must expose shader uTime uniform');

  view.update(0.8, 1.2, DEFAULT_CAM, 0, 0.25, 0.0);
  const daySnapB = captureVisibleSnapshot(view.group);
  assert.equal(daySnapB.shaderTimes.length, daySnapA.shaderTimes.length);
  for (let i = 0; i < daySnapA.shaderTimes.length; i++) {
    assert.ok(
      daySnapB.shaderTimes[i] > daySnapA.shaderTimes[i],
      `daytime corona shader uTime[${i}] must advance (${daySnapA.shaderTimes[i]} -> ${daySnapB.shaderTimes[i]})`,
    );
  }
  const dayMotion =
    l1Diff(daySnapA.rotations, daySnapB.rotations) +
    l1Diff(daySnapA.scales, daySnapB.scales) +
    l1Diff(daySnapA.worldPositions, daySnapB.worldPositions);
  assert.ok(
    dayMotion > 0.02,
    `daytime Solar Corona must exhibit rotation/breathing motion between t=0.4 and t=1.2 (delta=${dayMotion.toFixed(4)})`,
  );

  // Nighttime (dayClock = 0.75): Cleft-Moon + orbiting moonlets + stardust halo
  view.update(1 / 60, 0.4, DEFAULT_CAM, 0, 0.75, 0.0);
  assert.equal(view.activeRealm, 'overworld');
  assert.ok(view.visibleCount >= 1, 'nighttime must show Cleft-Moon');
  assertCraftStandards(view.group, 'overworld-night@0.4');
  const nightSnapA = captureVisibleSnapshot(view.group);
  assert.ok(
    nightSnapA.visibleMeshCount >= 4,
    `nighttime Cleft-Moon + moonlets + stardust halo expected >= 4 visible meshes (got ${nightSnapA.visibleMeshCount})`,
  );
  assert.ok(nightSnapA.shaderTimes.length >= 1, 'nighttime Cleft-Moon must expose shader uTime uniform');
  assert.equal(
    countIntersection(daySnapA.visibleMeshIds, nightSnapA.visibleMeshIds),
    0,
    'noon Solar Corona and midnight Cleft-Moon must be distinct visible mesh sets',
  );

  view.update(0.8, 1.2, DEFAULT_CAM, 0, 0.75, 0.0);
  const nightSnapB = captureVisibleSnapshot(view.group);
  assert.equal(nightSnapB.shaderTimes.length, nightSnapA.shaderTimes.length);
  for (let i = 0; i < nightSnapA.shaderTimes.length; i++) {
    assert.ok(
      nightSnapB.shaderTimes[i] > nightSnapA.shaderTimes[i],
      `nighttime Cleft-Moon shader uTime[${i}] must advance (${nightSnapA.shaderTimes[i]} -> ${nightSnapB.shaderTimes[i]})`,
    );
  }
  const nightMotion =
    l1Diff(nightSnapA.rotations, nightSnapB.rotations) +
    l1Diff(nightSnapA.worldPositions, nightSnapB.worldPositions) +
    l1Diff(nightSnapA.scales, nightSnapB.scales);
  assert.ok(
    nightMotion > 0.05,
    `nighttime Cleft-Moon + moonlets + stardust halo must exhibit orbital/rotational motion between t=0.4 and t=1.2 (delta=${nightMotion.toFixed(4)})`,
  );

  // Sweep dayClock from 0.15 to 0.35 and verify sun world position smoothly advances along its sky arc
  const sweepClocks = [0.15, 0.2, 0.25, 0.3, 0.35];
  const sweepPositions: THREE.Vector3[] = [];
  for (const clk of sweepClocks) {
    view.update(1 / 60, 1.5, DEFAULT_CAM, 0, clk, 0.0);
    const pos = view.getSunWorldPos(new THREE.Vector3());
    const relLen = new THREE.Vector3(
      pos.x - DEFAULT_CAM.x,
      pos.y - DEFAULT_CAM.y,
      pos.z - DEFAULT_CAM.z,
    ).length();
    assert.ok(
      relLen >= 135 && relLen <= 190,
      `sweep clock=${clk}: sun distance from camera must stay within [135, 190] (got ${relLen.toFixed(2)})`,
    );
    sweepPositions.push(pos);
  }
  for (let i = 1; i < sweepPositions.length; i++) {
    const stepDist = sweepPositions[i].distanceTo(sweepPositions[i - 1]);
    assert.ok(
      stepDist > 10 && stepDist < 100,
      `sun world position must advance smoothly along arc from clock=${sweepClocks[i - 1]} to ${sweepClocks[i]} (stepDist=${stepDist.toFixed(2)})`,
    );
  }
  // Peak elevation at noon (index 2, dayClock = 0.25)
  assert.ok(
    sweepPositions[2].y > sweepPositions[0].y && sweepPositions[2].y > sweepPositions[4].y,
    `sun should peak at noon (0.15->${sweepPositions[0].y.toFixed(2)}, 0.25->${sweepPositions[2].y.toFixed(2)}, 0.35->${sweepPositions[4].y.toFixed(2)})`,
  );

  // Weather modulation: clear (0.0) vs heavy storm (1.0)
  view.update(1 / 60, 2.0, DEFAULT_CAM, 0, 0.25, 0.0);
  const clearSnap = captureVisibleSnapshot(view.group);
  assertCraftStandards(view.group, 'overworld-day-clear-weather');

  view.update(1 / 60, 2.0, DEFAULT_CAM, 0, 0.25, 1.0);
  const stormSnap = captureVisibleSnapshot(view.group);
  assertCraftStandards(view.group, 'overworld-day-storm-weather');
  assertAllTransformsFinite(view.group, 'overworld-day-storm-weather');

  const weatherDelta =
    l1Diff(clearSnap.opacities, stormSnap.opacities) +
    l1Diff(clearSnap.shaderNonTimeNumbers, stormSnap.shaderNonTimeNumbers) +
    l1Diff(clearSnap.colors, stormSnap.colors);
  assert.ok(
    weatherDelta > 0.05,
    `weatherIntensity (0.0 vs 1.0) must smoothly modulate opacity/corona uniforms (delta=${weatherDelta.toFixed(4)})`,
  );

  view.dispose();
});

// ----------------------------------------------------------------------------
// 4. The Hollow (`dim === 1`) — Caldera Eclipse Crown
// ----------------------------------------------------------------------------

test('The Hollow (dim=1) activates Caldera Eclipse Crown, hides Overworld & Skyrift rigs, advances magma corona shader uTime, and animates orbiting shards/crown between t=0.5 and t=1.3', () => {
  const scene = new THREE.Scene();
  const view = new CelestialView(scene);

  // Capture Overworld & Skyrift mesh UUID sets for strict isolation verification
  view.update(1 / 60, 0.5, DEFAULT_CAM, 0, 0.25, 0.0);
  const overworldIds = captureVisibleSnapshot(view.group).visibleMeshIds;
  view.update(1 / 60, 0.5, DEFAULT_CAM, 2, 0.5, 0.0);
  const skyriftIds = captureVisibleSnapshot(view.group).visibleMeshIds;

  // Activate The Hollow (dim=1) at t = 0.5
  view.update(1 / 60, 0.5, DEFAULT_CAM, 1, 0.5, 0.0);
  assert.equal(view.activeRealm, 'hollow', 'dim=1 must set activeRealm to "hollow"');
  assert.ok(view.visibleCount >= 1, 'dim=1 must render Hollow Caldera Eclipse');
  assertCraftStandards(view.group, 'hollow@0.5');

  const hollowA = captureVisibleSnapshot(view.group);
  assert.ok(
    hollowA.visibleMeshCount >= 4,
    `Hollow Caldera Eclipse expected >= 4 visible sculpted meshes (got ${hollowA.visibleMeshCount})`,
  );
  assert.equal(
    countIntersection(hollowA.visibleMeshIds, overworldIds),
    0,
    'Overworld meshes must be hidden while in The Hollow',
  );
  assert.equal(
    countIntersection(hollowA.visibleMeshIds, skyriftIds),
    0,
    'Skyrift meshes must be hidden while in The Hollow',
  );
  assert.ok(
    hollowA.shaderTimes.length >= 1,
    'Hollow Caldera Eclipse magma corona must expose shader uTime uniform',
  );

  // Advance to t = 1.3
  view.update(0.8, 1.3, DEFAULT_CAM, 1, 0.5, 0.0);
  assert.equal(view.activeRealm, 'hollow');
  assertCraftStandards(view.group, 'hollow@1.3');
  assertAllTransformsFinite(view.group, 'hollow@1.3');

  const hollowB = captureVisibleSnapshot(view.group);
  assert.equal(hollowB.shaderTimes.length, hollowA.shaderTimes.length);
  for (let i = 0; i < hollowA.shaderTimes.length; i++) {
    assert.ok(
      hollowB.shaderTimes[i] > hollowA.shaderTimes[i],
      `Hollow magma corona shader uTime[${i}] must advance (${hollowA.shaderTimes[i]} -> ${hollowB.shaderTimes[i]})`,
    );
  }

  const hollowMotion =
    l1Diff(hollowA.rotations, hollowB.rotations) +
    l1Diff(hollowA.worldPositions, hollowB.worldPositions);
  assert.ok(
    hollowMotion > 0.05,
    `Hollow orbiting obsidian shards & caldera crown must animate between t=0.5 and t=1.3 (delta=${hollowMotion.toFixed(4)})`,
  );

  view.dispose();
});

// ----------------------------------------------------------------------------
// 5. The Skyrift (`dim === 2`) — Shattered Reality Astrolabe
// ----------------------------------------------------------------------------

test('The Skyrift (dim=2) activates Shattered Reality Astrolabe, hides Overworld & Hollow rigs, counter-rotates rings (rotDelta > 0.05), and advances nexus shader uTime between t=0.5 and t=1.3', () => {
  const scene = new THREE.Scene();
  const view = new CelestialView(scene);

  // Capture Overworld & Hollow mesh UUID sets for strict isolation verification
  view.update(1 / 60, 0.5, DEFAULT_CAM, 0, 0.25, 0.0);
  const overworldIds = captureVisibleSnapshot(view.group).visibleMeshIds;
  view.update(1 / 60, 0.5, DEFAULT_CAM, 1, 0.5, 0.0);
  const hollowIds = captureVisibleSnapshot(view.group).visibleMeshIds;

  // Activate The Skyrift (dim=2) at t = 0.5
  view.update(1 / 60, 0.5, DEFAULT_CAM, 2, 0.5, 0.0);
  assert.equal(view.activeRealm, 'skyrift', 'dim=2 must set activeRealm to "skyrift"');
  assert.ok(view.visibleCount >= 1, 'dim=2 must render Skyrift Astrolabe');
  assertCraftStandards(view.group, 'skyrift@0.5');

  const riftA = captureVisibleSnapshot(view.group);
  assert.ok(
    riftA.visibleMeshCount >= 4,
    `Skyrift Astrolabe expected >= 4 visible sculpted meshes (got ${riftA.visibleMeshCount})`,
  );
  assert.equal(
    countIntersection(riftA.visibleMeshIds, overworldIds),
    0,
    'Overworld meshes must be hidden while in The Skyrift',
  );
  assert.equal(
    countIntersection(riftA.visibleMeshIds, hollowIds),
    0,
    'Hollow meshes must be hidden while in The Skyrift',
  );
  assert.ok(
    riftA.shaderTimes.length >= 1,
    'Skyrift Astrolabe nexus must expose shader uTime uniform',
  );

  // Advance to t = 1.3
  view.update(0.8, 1.3, DEFAULT_CAM, 2, 0.5, 0.0);
  assert.equal(view.activeRealm, 'skyrift');
  assertCraftStandards(view.group, 'skyrift@1.3');
  assertAllTransformsFinite(view.group, 'skyrift@1.3');

  const riftB = captureVisibleSnapshot(view.group);
  assert.equal(riftB.shaderTimes.length, riftA.shaderTimes.length);
  for (let i = 0; i < riftA.shaderTimes.length; i++) {
    assert.ok(
      riftB.shaderTimes[i] > riftA.shaderTimes[i],
      `Skyrift nexus shader uTime[${i}] must advance (${riftA.shaderTimes[i]} -> ${riftB.shaderTimes[i]})`,
    );
  }

  const rotDelta = l1Diff(riftA.rotations, riftB.rotations);
  assert.ok(
    rotDelta > 0.05,
    `Skyrift counter-rotating astrolabe rings must visibly rotate between t=0.5 and t=1.3 (rotDelta=${rotDelta.toFixed(4)})`,
  );

  view.dispose();
});

// ----------------------------------------------------------------------------
// 6. Realm Switching, Unknown Dim, 120-Frame Budget, NaN Resilience, clear() & dispose()
// ----------------------------------------------------------------------------

test('CelestialView swaps realms 0 -> 1 -> 2 -> 0 -> 99 cleanly without leaking visibility, clears cleanly, meets 120-frame budget (< 250ms), resists NaN/Infinity/negative inputs, and disposes idempotently', () => {
  const scene = new THREE.Scene();
  const view = new CelestialView(scene);

  // Realm switching 0 -> 1 -> 2 -> 0 -> 99
  view.update(1 / 60, 0.2, DEFAULT_CAM, 0, 0.25, 0.0);
  assert.equal(view.activeRealm, 'overworld');
  assert.ok(view.visibleCount > 0);
  const ids0 = captureVisibleSnapshot(view.group).visibleMeshIds;

  view.update(1 / 60, 0.3, DEFAULT_CAM, 1, 0.25, 0.0);
  assert.equal(view.activeRealm, 'hollow');
  assert.ok(view.visibleCount > 0);
  const ids1 = captureVisibleSnapshot(view.group).visibleMeshIds;
  assert.equal(countIntersection(ids0, ids1), 0, 'switching 0 -> 1 must not leak Overworld visibility');

  view.update(1 / 60, 0.4, DEFAULT_CAM, 2, 0.25, 0.0);
  assert.equal(view.activeRealm, 'skyrift');
  assert.ok(view.visibleCount > 0);
  const ids2 = captureVisibleSnapshot(view.group).visibleMeshIds;
  assert.equal(countIntersection(ids1, ids2), 0, 'switching 1 -> 2 must not leak Hollow visibility');
  assert.equal(countIntersection(ids0, ids2), 0, 'switching 1 -> 2 must not leak Overworld visibility');

  view.update(1 / 60, 0.5, DEFAULT_CAM, 0, 0.25, 0.0);
  assert.equal(view.activeRealm, 'overworld');
  assert.ok(view.visibleCount > 0);
  const ids0Again = captureVisibleSnapshot(view.group).visibleMeshIds;
  assert.equal(countIntersection(ids0Again, ids1), 0, 'switching 2 -> 0 must not leak Hollow visibility');
  assert.equal(countIntersection(ids0Again, ids2), 0, 'switching 2 -> 0 must not leak Skyrift visibility');

  // Unknown dim = 99 hides all rigs cleanly
  view.update(1 / 60, 0.6, DEFAULT_CAM, 99, 0.25, 0.0);
  assert.equal(view.activeRealm, null, 'unknown dim=99 must clear activeRealm to null');
  assert.equal(view.visibleCount, 0, 'unknown dim=99 must hide all celestial rigs (visibleCount === 0)');
  assert.equal(
    captureVisibleSnapshot(view.group).visibleMeshCount,
    0,
    'unknown dim=99 must leave 0 effectively visible meshes',
  );

  // Explicit clear() hides all rigs
  view.update(1 / 60, 0.7, DEFAULT_CAM, 0, 0.25, 0.0);
  assert.ok(view.visibleCount > 0);
  view.clear();
  assert.equal(view.activeRealm, null, 'clear() must reset activeRealm to null');
  assert.equal(view.visibleCount, 0, 'clear() must hide all rigs (visibleCount === 0)');
  assert.equal(
    captureVisibleSnapshot(view.group).visibleMeshCount,
    0,
    'clear() must leave 0 effectively visible meshes',
  );

  // Warm up 5 frames
  for (let i = 0; i < 5; i++) {
    view.update(1 / 60, i * (1 / 60), DEFAULT_CAM, i % 3, 0.25, 0.1);
  }

  // 120-frame zero-hitch loop cycling smoothly through all realms & day/night clocks
  const t0 = performance.now();
  const cam = { x: 0, y: 64, z: 0 };
  for (let frame = 0; frame < 120; frame++) {
    const t = 1 + frame * (1 / 60);
    const dim = frame < 40 ? 0 : frame < 80 ? 1 : 2;
    const dayClock = (frame * 0.025) % 1;
    const weather = 0.5 + 0.5 * Math.sin(t * 1.7);
    cam.x = Math.cos(t * 0.5) * 180;
    cam.y = 64 + Math.sin(t * 0.3) * 16;
    cam.z = Math.sin(t * 0.5) * 180;
    view.update(1 / 60, t, cam, dim, dayClock, weather);
  }
  const elapsedMs = performance.now() - t0;
  assert.ok(
    elapsedMs < 250,
    `120-frame CelestialView budget exceeded: total=${elapsedMs.toFixed(2)}ms (limit < 250ms)`,
  );
  assertAllTransformsFinite(view.group, '120-frame-benchmark');

  // NaN / Infinity / negative resilience on pure direction helpers
  const tmpDir = new THREE.Vector3();
  for (const badClock of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -3.75, 42.25]) {
    assert.doesNotThrow(() => computeSunDirection(badClock, tmpDir));
    assert.ok(
      Number.isFinite(tmpDir.x) && Number.isFinite(tmpDir.y) && Number.isFinite(tmpDir.z) &&
      Math.abs(tmpDir.length() - 1) < 1e-4,
      `computeSunDirection(${badClock}) must return finite unit vector`,
    );
    assert.doesNotThrow(() => computeMoonDirection(badClock, tmpDir));
    assert.ok(
      Number.isFinite(tmpDir.x) && Number.isFinite(tmpDir.y) && Number.isFinite(tmpDir.z) &&
      Math.abs(tmpDir.length() - 1) < 1e-4,
      `computeMoonDirection(${badClock}) must return finite unit vector`,
    );
  }

  // NaN / Infinity / negative resilience on update()
  const badUpdates: ReadonlyArray<{
    label: string;
    dt: number;
    time: number;
    camPos: CelestialCamPos;
    dim: number;
    dayClock: number;
    weather: number;
  }> = [
    { label: 'NaN dt', dt: Number.NaN, time: 5.0, camPos: DEFAULT_CAM, dim: 0, dayClock: 0.25, weather: 0 },
    { label: 'negative dt', dt: -0.5, time: 5.1, camPos: DEFAULT_CAM, dim: 0, dayClock: 0.25, weather: 0 },
    { label: 'Infinity dt', dt: Number.POSITIVE_INFINITY, time: 5.2, camPos: DEFAULT_CAM, dim: 1, dayClock: 0.5, weather: 0 },
    { label: 'NaN time', dt: 1 / 60, time: Number.NaN, camPos: DEFAULT_CAM, dim: 2, dayClock: 0.5, weather: 0 },
    { label: 'negative time', dt: 1 / 60, time: -42, camPos: DEFAULT_CAM, dim: 0, dayClock: 0.75, weather: 0 },
    {
      label: 'NaN/Infinity camPos',
      dt: 1 / 60,
      time: 5.3,
      camPos: { x: Number.NaN, y: Number.POSITIVE_INFINITY, z: Number.NEGATIVE_INFINITY },
      dim: 0,
      dayClock: 0.25,
      weather: 0,
    },
    { label: 'NaN dayClock', dt: 1 / 60, time: 5.4, camPos: DEFAULT_CAM, dim: 0, dayClock: Number.NaN, weather: 0 },
    { label: 'Infinity dayClock', dt: 1 / 60, time: 5.5, camPos: DEFAULT_CAM, dim: 0, dayClock: Number.POSITIVE_INFINITY, weather: 0 },
    { label: 'negative dayClock', dt: 1 / 60, time: 5.6, camPos: DEFAULT_CAM, dim: 0, dayClock: -2.25, weather: 0 },
    { label: 'NaN weather', dt: 1 / 60, time: 5.7, camPos: DEFAULT_CAM, dim: 0, dayClock: 0.25, weather: Number.NaN },
    { label: 'negative weather', dt: 1 / 60, time: 5.8, camPos: DEFAULT_CAM, dim: 1, dayClock: 0.25, weather: -5 },
    { label: 'Infinity weather', dt: 1 / 60, time: 5.9, camPos: DEFAULT_CAM, dim: 2, dayClock: 0.25, weather: Number.POSITIVE_INFINITY },
    { label: 'NaN dim', dt: 1 / 60, time: 6.0, camPos: DEFAULT_CAM, dim: Number.NaN, dayClock: 0.25, weather: 0 },
  ];

  for (const bad of badUpdates) {
    assert.doesNotThrow(
      () => view.update(bad.dt, bad.time, bad.camPos, bad.dim, bad.dayClock, bad.weather),
      `bad input (${bad.label}) must not throw`,
    );
    assertAllTransformsFinite(view.group, `bad input (${bad.label})`);
  }

  // Clean recovery after bad inputs
  view.update(1 / 60, 7.0, DEFAULT_CAM, 0, 0.25, 0.0);
  assert.equal(view.activeRealm, 'overworld', 'view must recover cleanly to overworld after bad inputs');
  assert.ok(view.visibleCount > 0, 'view must recover visibleCount > 0 after bad inputs');
  assertAllTransformsFinite(view.group, 'post-NaN recovery');
  assertCraftStandards(view.group, 'post-NaN recovery');

  // Idempotent dispose() and post-dispose safety
  assert.equal(view.group.parent, scene, 'view.group should still be attached before dispose()');
  view.dispose();
  assert.equal(view.group.parent, null, 'dispose() must detach view.group from scene');
  assert.equal(view.visibleCount, 0, 'dispose() must leave visibleCount === 0');
  assert.doesNotThrow(() => view.dispose(), 'second dispose() must be idempotent');
  assert.doesNotThrow(() => view.clear(), 'clear() after dispose() must be safe');
  assert.doesNotThrow(
    () => view.update(1 / 60, 8.0, DEFAULT_CAM, 0, 0.25, 0.0),
    'update() after dispose() must be a safe no-op',
  );
  assert.equal(view.visibleCount, 0, 'post-dispose update() must keep visibleCount === 0');
  assert.equal(view.group.parent, null, 'post-dispose update() must not re-attach view.group to scene');
});
