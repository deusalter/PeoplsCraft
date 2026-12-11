// Unit & Craft Audit tests for Sculpted 3D World Waybeacons & Signal Landmarks
// (`WaybeaconsView`) — Milestone A29: verifies strict zero-BoxGeometry, zero-AdditiveBlending
// (NormalBlending only including every ShaderMaterial), sRGB-to-linear decoding
// (Math.pow(..., 2.2)), horizontal top-cap rim attenuation (ny * ny), ZERO unnamed THREE.Mesh or
// THREE.Group objects across ALL 16 pool slots, WebGL2 ShaderMaterial `color` attribute guard
// (`vertexColors === true` paired with matching `geometry.attributes.color`), clamped HDR
// (WAYBEACONS_MAX_HDR === 1.8, effective vertexColor*materialColor <= 1.85, material colors,
// emissive*emissiveIntensity & shader Color uniforms <= 1.805, fragment shader vec3(1.8) +
// min/clamp), WAYBEACONS_PROXIMITY_RADIUS === 12.0, WAYBEACONS_DEFAULT_POOL_SIZE === 16,
// WAYBEACONS_TOP_CAP_MAX_LINEAR_LUMA === 0.65, WAYBEACONS_MAX_VERT_COLOR === 0.9, exact 4
// WAYBEACON_KINDS (`dawn_lighthouse_beacon`, `frost_aurora_spire`, `sky_citadel_orrery`,
// `eclipse_omen_monolith`) & complete WAYBEACON_SPECS metadata (`approxHeight >= 4.2`), mandatory
// WORLD-SPACE top-cap linear luminance (<= 0.65 + 0.005) & max-vert-color (<= 0.90 + 0.005) guard
// across 3 distinct animation timestamps (t = 0.0, 0.7, 1.5) and >= 50 world-upward-facing
// vertices per beacon, strict flush grounding (|minY - 64.0| <= 0.005) & towering landmark
// proportions (`maxY - 64.0` in [4.10, 5.80] including full beacon visuals when lit) across BOTH
// dormant (`lit: false`) and lit (`lit: true`) states, live signal animations for
// `dawn_lighthouse_beacon` (rotating Fresnel lens & sweeping translucent NormalBlending amber
// light-cones rotDelta > 0.15 & beam shader uTime <= 1.79 HDR), `frost_aurora_spire` (spinning
// cryo-prism rotDelta > 0.12 & vertex-animated vertical aurora curtain ShaderMaterial referencing
// uTime + sin/cos with advancing uTime & NormalBlending <= 1.77 HDR), `sky_citadel_orrery` (3
// nested counter-rotating armillary ring assemblies >= 3 distinct trajectories, rotDelta > 0.18 &
// starlight zenith shader uTime <= 1.77 HDR), `eclipse_omen_monolith` (Dark-Sun eclipse corona
// shader uTime & rising obsidian omen shards posDelta + rotDelta + shaderTimeDelta > 0.15 <= 1.79
// HDR), smooth monotonic `lit: false -> true` illumination ramp via `getBeaconFactor(id)` with
// HDR brightness boost (`litHdrSum > dormantHdrSum`, <= 1.805 HDR) & `camPos` proximity boost
// (FAR 36m vs CLOSE 3m within 12.0m radius), zero-allocation 16-slot pooling capacity & lifecycle
// (`maxBeacons === 16`, 16 simultaneous beacons, 17th cleanly ignored,
// `setBeacon`/`removeBeacon`/`syncBeacons`/`clear`), 120-frame performance budget across 8 active
// beacons (< 300ms), NaN/Infinity/negative/huge bad-input resilience & clean recovery, and
// idempotent `dispose()`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import {
  WAYBEACON_KINDS,
  WAYBEACON_SPECS,
  WAYBEACONS_DEFAULT_POOL_SIZE,
  WAYBEACONS_MAX_HDR,
  WAYBEACONS_MAX_VERT_COLOR,
  WAYBEACONS_PROXIMITY_RADIUS,
  WAYBEACONS_TOP_CAP_MAX_LINEAR_LUMA,
  WaybeaconsView,
  type WaybeaconInstance,
  type WaybeaconKind,
} from '../../src/render/waybeaconsView';

const WAYBEACONS_SRC = path.resolve(process.cwd(), 'src/render/waybeaconsView.ts');
const MAX_EFFECTIVE_HDR = 1.85;
const MAX_HDR_UNIFORM = 1.805;
const MAX_PALETTE_HDR = 1.8;
const MAX_DAWN_HDR = 1.79;
const MAX_FROST_HDR = 1.77;
const MAX_SKY_HDR = 1.77;
const MAX_ECLIPSE_HDR = 1.79;
const TOP_CAP_MAX_LINEAR_LUMA = 0.65;
const TOP_CAP_LUMA_TOLERANCE = 0.005;
const MAX_VERT_COLOR_TOLERANCE = 0.005;
const HDR_EPS = 1e-4;

const EXPECTED_KINDS: readonly WaybeaconKind[] = [
  'dawn_lighthouse_beacon',
  'frost_aurora_spire',
  'sky_citadel_orrery',
  'eclipse_omen_monolith',
];

function makeBeacon(
  id: string,
  kind: WaybeaconKind,
  x: number,
  y: number,
  z: number,
  overrides: Partial<WaybeaconInstance> = {},
): WaybeaconInstance {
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

function makeAllFourBeacons(
  baseY = 64.0,
  overrides: Partial<WaybeaconInstance> = {},
): WaybeaconInstance[] {
  return [
    makeBeacon('beacon-dawn-1', 'dawn_lighthouse_beacon', -18, baseY, -16, {
      yaw: 0.2,
      ...overrides,
    }),
    makeBeacon('beacon-frost-1', 'frost_aurora_spire', 18, baseY, -16, {
      yaw: -0.35,
      ...overrides,
    }),
    makeBeacon('beacon-sky-1', 'sky_citadel_orrery', -18, baseY, 16, {
      yaw: 0.45,
      ...overrides,
    }),
    makeBeacon('beacon-eclipse-1', 'eclipse_omen_monolith', 18, baseY, 16, {
      yaw: -0.25,
      ...overrides,
    }),
  ];
}

function makeEightBeacons(baseY = 64.0): WaybeaconInstance[] {
  const entries: WaybeaconInstance[] = [];
  for (let i = 0; i < 8; i++) {
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    const angle = (i / 8) * Math.PI * 2;
    const radius = 22;
    entries.push(
      makeBeacon(
        `beacon-bench-${i}`,
        kind,
        Math.cos(angle) * radius,
        baseY,
        Math.sin(angle) * radius,
        {
          yaw: angle * 0.5,
          scale: 0.95 + (i % 3) * 0.05,
          lit: i % 2 === 0,
          snapBeacon: true,
        },
      ),
    );
  }
  return entries;
}

function stepToTime(
  view: WaybeaconsView,
  fromTime: number,
  toTime: number,
  camPos?: THREE.Vector3,
  stepDt = 0.05,
): void {
  if (toTime <= fromTime) {
    view.update(1 / 60, toTime, camPos);
    return;
  }
  const steps = Math.max(1, Math.round((toTime - fromTime) / stepDt));
  const dt = (toTime - fromTime) / steps;
  for (let i = 1; i <= steps; i++) {
    view.update(dt, fromTime + i * dt, camPos);
  }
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

function isTranslucentMesh(mesh: THREE.Mesh): boolean {
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  return mats.some((mat) => mat.transparent === true);
}

function stripGlslComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
}

interface CraftAuditStats {
  totalGroups: number;
  totalMeshes: number;
  visibleMeshes: number;
  totalVertices: number;
  visibleVertices: number;
  shaderMaterials: number;
  visibleShaderMaterials: number;
  hdrMeshes: number;
}

function assertCraftStandards(root: THREE.Object3D, label: string): CraftAuditStats {
  let totalGroups = 0;
  let totalMeshes = 0;
  let visibleMeshes = 0;
  let totalVertices = 0;
  let visibleVertices = 0;
  let shaderMaterials = 0;
  let visibleShaderMaterials = 0;
  let hdrMeshes = 0;

  root.traverse((obj) => {
    if (obj instanceof THREE.Group) {
      totalGroups++;
      assert.ok(
        typeof obj.name === 'string' && obj.name.trim().length > 0,
        `${label}: every THREE.Group must have a non-empty name (parent=${obj.parent?.name || '<root>'})`,
      );
      return;
    }

    if (!(obj instanceof THREE.Mesh)) return;
    totalMeshes++;
    assert.ok(
      typeof obj.name === 'string' && obj.name.trim().length > 0,
      `${label}: every THREE.Mesh must have a non-empty name (parent=${obj.parent?.name || '<root>'})`,
    );

    const vis = isEffectivelyVisible(obj, root);
    if (vis) visibleMeshes++;

    assert.equal(
      obj.geometry instanceof THREE.BoxGeometry || obj.geometry.type === 'BoxGeometry',
      false,
      `${label} (${obj.name}): BoxGeometry is strictly forbidden`,
    );

    const pos = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
    const nrm = obj.geometry.attributes.normal as THREE.BufferAttribute | undefined;
    assert.ok(
      pos && pos.count >= 12,
      `${label} (${obj.name}): sculpted mesh must have >= 12 vertices (got ${pos?.count ?? 0})`,
    );
    assert.ok(
      nrm && nrm.count === pos.count,
      `${label} (${obj.name}): sculpted mesh must have matching normal attribute`,
    );
    totalVertices += pos.count;
    if (vis) visibleVertices += pos.count;

    for (let i = 0; i < pos.count; i++) {
      assert.ok(
        Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)),
        `${label} (${obj.name}): vertex positions must be finite`,
      );
      assert.ok(
        Number.isFinite(nrm.getX(i)) && Number.isFinite(nrm.getY(i)) && Number.isFinite(nrm.getZ(i)),
        `${label} (${obj.name}): vertex normals must be finite`,
      );
    }

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      assert.equal(
        mat.blending,
        THREE.NormalBlending,
        `${label} (${obj.name}): every material (including every ShaderMaterial) must use THREE.NormalBlending`,
      );
      assert.notEqual(
        mat.blending,
        THREE.AdditiveBlending,
        `${label} (${obj.name}): AdditiveBlending is strictly forbidden`,
      );

      let maxVertR = 1;
      let maxVertG = 1;
      let maxVertB = 1;
      if ('vertexColors' in mat && (mat as { vertexColors?: boolean }).vertexColors === true) {
        const colAttr = obj.geometry.attributes.color as THREE.BufferAttribute | undefined;
        assert.ok(
          colAttr && colAttr.count === pos.count,
          `${label} (${obj.name}): vertexColors material must pair with matching geometry color attribute`,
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
            `${label} (${obj.name}): vertex colors must be finite and non-negative`,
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
          `${label} (${obj.name}): material color must be finite`,
        );
        assert.ok(
          c.r >= -HDR_EPS &&
            c.g >= -HDR_EPS &&
            c.b >= -HDR_EPS &&
            c.r <= MAX_HDR_UNIFORM &&
            c.g <= MAX_HDR_UNIFORM &&
            c.b <= MAX_HDR_UNIFORM,
          `${label} (${obj.name}): material color (${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)}) must stay in [0, ${MAX_HDR_UNIFORM}]`,
        );

        const effR = c.r * maxVertR;
        const effG = c.g * maxVertG;
        const effB = c.b * maxVertB;
        assert.ok(
          effR <= MAX_EFFECTIVE_HDR + HDR_EPS &&
            effG <= MAX_EFFECTIVE_HDR + HDR_EPS &&
            effB <= MAX_EFFECTIVE_HDR + HDR_EPS,
          `${label} (${obj.name}): effective vertexColor*materialColor HDR (${effR.toFixed(3)}, ${effG.toFixed(3)}, ${effB.toFixed(3)}) must stay <= ${MAX_EFFECTIVE_HDR}`,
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
        assert.ok(Number.isFinite(intensity), `${label} (${obj.name}): emissiveIntensity must be finite`);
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
          `${label} (${obj.name}): emissive HDR (${er.toFixed(3)}, ${eg.toFixed(3)}, ${eb.toFixed(3)}) must stay <= ${MAX_HDR_UNIFORM}`,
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
            `${label} (${obj.name}): ShaderMaterial.vertexShader references 'color' without mat.vertexColors === true (WebGL2 compile guard)`,
          );
          const colAttr = obj.geometry.attributes.color as THREE.BufferAttribute | undefined;
          assert.ok(
            colAttr && colAttr.count === pos.count,
            `${label} (${obj.name}): ShaderMaterial.vertexShader references 'color' without matching geometry.attributes.color (got ${colAttr?.count ?? 0} vs ${pos.count})`,
          );
        }

        const fsSrc = mat.fragmentShader;
        assert.ok(
          /vec3\s*\(\s*1\.80*(?:\s*,\s*1\.80*\s*,\s*1\.80*)?\s*\)/.test(fsSrc),
          `${label} (${obj.name}): ShaderMaterial fragmentShader must include vec3(1.8) HDR clamp`,
        );
        assert.ok(
          /\b(?:min|clamp)\s*\(/.test(fsSrc),
          `${label} (${obj.name}): ShaderMaterial fragmentShader must clamp/min output color`,
        );

        for (const [uName, uniform] of Object.entries(mat.uniforms)) {
          const val = uniform?.value;
          if (typeof val === 'number') {
            assert.ok(Number.isFinite(val), `${label} (${obj.name}): shader uniform ${uName} must be finite`);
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
              `${label} (${obj.name}): shader Color uniform ${uName} (${val.r.toFixed(3)}, ${val.g.toFixed(3)}, ${val.b.toFixed(3)}) must stay in [0, ${MAX_HDR_UNIFORM}]`,
            );
            if (val.r > 1.02 || val.g > 1.02 || val.b > 1.02) hdrMeshes++;
          } else if (val instanceof THREE.Vector2) {
            assert.ok(
              Number.isFinite(val.x) && Number.isFinite(val.y),
              `${label} (${obj.name}): shader vec2 ${uName} must be finite`,
            );
          } else if (val instanceof THREE.Vector3) {
            assert.ok(
              Number.isFinite(val.x) && Number.isFinite(val.y) && Number.isFinite(val.z),
              `${label} (${obj.name}): shader vec3 ${uName} must be finite`,
            );
          } else if (val instanceof THREE.Vector4) {
            assert.ok(
              Number.isFinite(val.x) &&
                Number.isFinite(val.y) &&
                Number.isFinite(val.z) &&
                Number.isFinite(val.w),
              `${label} (${obj.name}): shader vec4 ${uName} must be finite`,
            );
          }
        }
      }
    }
  });

  return {
    totalGroups,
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

function computeVisibleFullWorldBounds(root: THREE.Object3D): {
  box: THREE.Box3;
  visibleMeshCount: number;
} {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const meshBox = new THREE.Box3();
  let visibleMeshCount = 0;

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, root)) return;
    computeMeshExactWorldBox(obj, meshBox);
    if (meshBox.isEmpty()) return;
    box.union(meshBox);
    visibleMeshCount++;
  });

  return { box, visibleMeshCount };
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

function angularDelta(fromRad: number, toRad: number): number {
  return Math.atan2(Math.sin(toRad - fromRad), Math.cos(toRad - fromRad));
}

interface MotionTrack {
  obj: THREE.Object3D;
  prevRotX: number;
  prevRotY: number;
  prevRotZ: number;
  accRotAbsDelta: number;
  accRotSignedX: number;
  accRotSignedY: number;
  accRotSignedZ: number;
  prevPosX: number;
  prevPosY: number;
  prevPosZ: number;
  accPosDelta: number;
  prevWorldQuat: THREE.Quaternion;
  accWorldQuatAngle: number;
}

function beginMotionTracking(root: THREE.Object3D): Map<THREE.Object3D, MotionTrack> {
  root.updateMatrixWorld(true);
  const tracks = new Map<THREE.Object3D, MotionTrack>();
  root.traverse((obj) => {
    if (obj === root || !isEffectivelyVisible(obj, root)) return;
    const prevWorldQuat = new THREE.Quaternion();
    obj.getWorldQuaternion(prevWorldQuat);
    tracks.set(obj, {
      obj,
      prevRotX: obj.rotation.x,
      prevRotY: obj.rotation.y,
      prevRotZ: obj.rotation.z,
      accRotAbsDelta: 0,
      accRotSignedX: 0,
      accRotSignedY: 0,
      accRotSignedZ: 0,
      prevPosX: obj.position.x,
      prevPosY: obj.position.y,
      prevPosZ: obj.position.z,
      accPosDelta: 0,
      prevWorldQuat,
      accWorldQuatAngle: 0,
    });
  });
  return tracks;
}

function sampleMotionTracking(
  root: THREE.Object3D,
  tracks: Map<THREE.Object3D, MotionTrack>,
): void {
  root.updateMatrixWorld(true);
  const curWorldQuat = new THREE.Quaternion();
  for (const [obj, tr] of tracks) {
    if (!isEffectivelyVisible(obj, root)) continue;
    const drx = angularDelta(tr.prevRotX, obj.rotation.x);
    const dry = angularDelta(tr.prevRotY, obj.rotation.y);
    const drz = angularDelta(tr.prevRotZ, obj.rotation.z);
    tr.accRotAbsDelta += Math.abs(drx) + Math.abs(dry) + Math.abs(drz);
    tr.accRotSignedX += drx;
    tr.accRotSignedY += dry;
    tr.accRotSignedZ += drz;
    tr.prevRotX = obj.rotation.x;
    tr.prevRotY = obj.rotation.y;
    tr.prevRotZ = obj.rotation.z;

    const dpx = obj.position.x - tr.prevPosX;
    const dpy = obj.position.y - tr.prevPosY;
    const dpz = obj.position.z - tr.prevPosZ;
    tr.accPosDelta += Math.hypot(dpx, dpy, dpz);
    tr.prevPosX = obj.position.x;
    tr.prevPosY = obj.position.y;
    tr.prevPosZ = obj.position.z;

    obj.getWorldQuaternion(curWorldQuat);
    const qAngle = tr.prevWorldQuat.angleTo(curWorldQuat);
    if (Number.isFinite(qAngle)) {
      tr.accWorldQuatAngle += qAngle;
    }
    tr.prevWorldQuat.copy(curWorldQuat);
  }
}

// ----------------------------------------------------------------------------
// 1. Static Source, 3D Craft, Zero Unnamed Meshes Across All 16 Slots & WebGL2 Shader Safety Audit
// ----------------------------------------------------------------------------

test('WaybeaconsView enforces zero BoxGeometry, zero AdditiveBlending, sRGB-to-linear decoding, horizontal top-cap rim attenuation, ZERO unnamed meshes/groups across all 16 slots, WebGL2 color-attribute safety, exact constants/kinds/specs, clamped HDR <= 1.8 across all 4 beacons, and vec3(1.8) shader clamps', () => {
  const src = fs.readFileSync(WAYBEACONS_SRC, 'utf8');
  assert.equal(
    /\bBoxGeometry\b/.test(src),
    false,
    'src/render/waybeaconsView.ts must contain ZERO BoxGeometry',
  );
  assert.equal(
    /\bBoxBufferGeometry\b/.test(src),
    false,
    'src/render/waybeaconsView.ts must contain ZERO BoxBufferGeometry',
  );
  assert.equal(
    /\bAdditiveBlending\b/.test(src),
    false,
    'src/render/waybeaconsView.ts must contain ZERO AdditiveBlending',
  );
  assert.ok(
    /Math\.pow\s*\([^)]*,\s*2\.2\s*\)/.test(src),
    'src/render/waybeaconsView.ts must include sRGB-to-linear decoding via Math.pow(..., 2.2)',
  );
  assert.ok(
    /\bny\s*\*\s*ny\b/.test(src),
    'src/render/waybeaconsView.ts vertex baker must include horizontal top-cap rim attenuation (ny * ny)',
  );

  assert.equal(
    WAYBEACONS_MAX_HDR,
    1.8,
    `WAYBEACONS_MAX_HDR must be strictly 1.8 (got ${WAYBEACONS_MAX_HDR})`,
  );
  assert.equal(
    WAYBEACONS_PROXIMITY_RADIUS,
    12.0,
    `WAYBEACONS_PROXIMITY_RADIUS must be strictly 12.0 (got ${WAYBEACONS_PROXIMITY_RADIUS})`,
  );
  assert.equal(
    WAYBEACONS_DEFAULT_POOL_SIZE,
    16,
    `WAYBEACONS_DEFAULT_POOL_SIZE must be strictly 16 (got ${WAYBEACONS_DEFAULT_POOL_SIZE})`,
  );
  assert.equal(
    WAYBEACONS_TOP_CAP_MAX_LINEAR_LUMA,
    0.65,
    `WAYBEACONS_TOP_CAP_MAX_LINEAR_LUMA must be strictly 0.65 (got ${WAYBEACONS_TOP_CAP_MAX_LINEAR_LUMA})`,
  );
  assert.equal(
    WAYBEACONS_MAX_VERT_COLOR,
    0.9,
    `WAYBEACONS_MAX_VERT_COLOR must be strictly 0.9 (got ${WAYBEACONS_MAX_VERT_COLOR})`,
  );

  assert.equal(
    WAYBEACON_KINDS.length,
    EXPECTED_KINDS.length,
    `WAYBEACON_KINDS must contain exactly ${EXPECTED_KINDS.length} waybeacon kinds`,
  );
  assert.deepEqual(
    [...WAYBEACON_KINDS].sort(),
    [...EXPECTED_KINDS].sort(),
    'WAYBEACON_KINDS must contain the exact 4 sculpted waybeacon kinds',
  );

  for (const kind of EXPECTED_KINDS) {
    const spec = WAYBEACON_SPECS[kind];
    assert.ok(spec, `WAYBEACON_SPECS.${kind} must be defined`);
    assert.equal(spec.kind, kind, `WAYBEACON_SPECS.${kind}.kind must match key`);
    assert.ok(
      typeof spec.label === 'string' && spec.label.trim().length > 0,
      `WAYBEACON_SPECS.${kind}.label must be a non-empty string`,
    );

    const specRec = spec as unknown as Record<string, unknown>;
    assert.ok(
      typeof specRec.approxHeight === 'number' &&
        Number.isFinite(specRec.approxHeight) &&
        specRec.approxHeight >= 4.2,
      `WAYBEACON_SPECS.${kind}.approxHeight must be finite >= 4.2 (got ${String(specRec.approxHeight)})`,
    );
    if ('footprintRadius' in specRec && specRec.footprintRadius !== undefined) {
      assert.ok(
        typeof specRec.footprintRadius === 'number' &&
          Number.isFinite(specRec.footprintRadius) &&
          specRec.footprintRadius > 0,
        `WAYBEACON_SPECS.${kind}.footprintRadius must be finite > 0 (got ${String(specRec.footprintRadius)})`,
      );
    }
    if ('maxHdr' in specRec && specRec.maxHdr !== undefined) {
      assert.ok(
        typeof specRec.maxHdr === 'number' &&
          Number.isFinite(specRec.maxHdr) &&
          specRec.maxHdr > 0 &&
          specRec.maxHdr <= MAX_PALETTE_HDR,
        `WAYBEACON_SPECS.${kind}.maxHdr must be in (0, ${MAX_PALETTE_HDR}] (got ${String(specRec.maxHdr)})`,
      );
    }
    if ('approxWidth' in specRec && specRec.approxWidth !== undefined) {
      assert.ok(
        typeof specRec.approxWidth === 'number' &&
          Number.isFinite(specRec.approxWidth) &&
          specRec.approxWidth > 0,
        `WAYBEACON_SPECS.${kind}.approxWidth must be finite > 0`,
      );
    }
    if ('defaultScale' in specRec && specRec.defaultScale !== undefined) {
      assert.ok(
        typeof specRec.defaultScale === 'number' &&
          Number.isFinite(specRec.defaultScale) &&
          specRec.defaultScale > 0,
        `WAYBEACON_SPECS.${kind}.defaultScale must be finite > 0`,
      );
    }
    for (const textKey of [
      'signalType',
      'signalName',
      'realmTheme',
      'biomeTheme',
      'landmarkTheme',
      'theme',
      'description',
    ] as const) {
      if (textKey in specRec && specRec[textKey] !== undefined) {
        assert.ok(
          typeof specRec[textKey] === 'string' && (specRec[textKey] as string).trim().length > 0,
          `WAYBEACON_SPECS.${kind}.${textKey} must be a non-empty string`,
        );
      }
    }
  }

  const scene = new THREE.Scene();
  const view = new WaybeaconsView(scene);
  assert.equal(view.group.parent, scene, 'WaybeaconsView must mount its group into the supplied scene');
  if ('root' in view) {
    assert.equal(
      (view as { root?: THREE.Group }).root,
      view.group,
      'WaybeaconsView.root must alias WaybeaconsView.group',
    );
  }
  assert.equal(
    view.maxBeacons,
    WAYBEACONS_DEFAULT_POOL_SIZE,
    `WaybeaconsView must allocate ${WAYBEACONS_DEFAULT_POOL_SIZE} pool slots by default`,
  );

  // Mount ALL 4 beacons simultaneously lit (lit: true, snapBeacon: true) via syncBeacons
  view.syncBeacons(makeAllFourBeacons(64.0, { lit: true, snapBeacon: true }), 1 / 60, 1.0);
  assert.equal(view.activeCount(), 4, 'all 4 waybeacons must be active simultaneously');

  // Traverse EVERY THREE.Mesh and THREE.Group across the entire 16-slot view (active AND inactive slots)
  const stats = assertCraftStandards(view.group, 'WaybeaconsView(all-4-kinds@lit=true)');
  assertAllTransformsFinite(view.group, 'WaybeaconsView(all-4-kinds@lit=true)');

  assert.ok(
    stats.totalGroups >= 16,
    `expected structured named THREE.Group hierarchy across all 16 pool slots (got ${stats.totalGroups})`,
  );
  assert.ok(
    stats.totalMeshes >= 24,
    `expected richly sculpted multi-part waybeacons with >= 24 meshes (got ${stats.totalMeshes})`,
  );
  assert.ok(
    stats.visibleMeshes >= 24,
    `expected >= 24 visible sculpted meshes across all 4 lit waybeacons (got ${stats.visibleMeshes})`,
  );
  assert.ok(
    stats.visibleVertices >= 1000,
    `expected rich sculpted vertex budget across all 4 waybeacons (got ${stats.visibleVertices})`,
  );
  assert.ok(
    stats.visibleShaderMaterials >= 4,
    `expected >= 4 active ShaderMaterials across all 4 lit waybeacons (got ${stats.visibleShaderMaterials})`,
  );

  view.dispose();
  assert.equal(view.group.parent, null, 'dispose() must detach group from scene');
});

// ----------------------------------------------------------------------------
// 2. Mandatory World-Space Top-Cap Linear Luminance (<= 0.655) & Max-Vert-Color (<= 0.905) Audit
// ----------------------------------------------------------------------------

test('All 4 WaybeaconsView beacons satisfy max-vert-color (<= 0.905) and WORLD-SPACE top-cap linear luminance guard (worldNormal.y > 0.5 => luma <= 0.655) across t = 0.0, 0.7, 1.5 and >= 50 world-upward vertices per beacon', () => {
  const groundY = 64.0;
  const maxAllowedVertChannel = WAYBEACONS_MAX_VERT_COLOR + MAX_VERT_COLOR_TOLERANCE;
  const maxAllowedLuma = TOP_CAP_MAX_LINEAR_LUMA + TOP_CAP_LUMA_TOLERANCE;
  const timestamps = [0.0, 0.7, 1.5] as const;
  const view = new WaybeaconsView();
  const normalMatrix = new THREE.Matrix3();
  const worldNormal = new THREE.Vector3();

  for (const kind of EXPECTED_KINDS) {
    view.clear();
    view.setBeacon(
      makeBeacon(`topcap-${kind}`, kind, 0, groundY, 0, {
        lit: true,
        snapBeacon: true,
      }),
    );

    let prevTime = 0.0;
    for (let tIdx = 0; tIdx < timestamps.length; tIdx++) {
      const targetTime = timestamps[tIdx];
      if (tIdx === 0) {
        view.update(1 / 60, targetTime);
      } else {
        stepToTime(view, prevTime, targetTime);
      }
      prevTime = targetTime;
      view.group.updateMatrixWorld(true);

      assert.equal(
        view.activeCount(),
        1,
        `${kind}@t=${targetTime}: expected activeCount() === 1 when mounted individually`,
      );

      let auditedMeshCount = 0;
      let totalAuditedVerts = 0;
      let worldUpwardVertexCount = 0;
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
          normalMatrix.getNormalMatrix(obj.matrixWorld);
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
              `${kind}@t=${targetTime} (${obj.name}): vertex #${i} exceeded max-vert-color cap (${maxAllowedVertChannel.toFixed(4)}): raw=(${vr.toFixed(4)},${vg.toFixed(4)},${vb.toFixed(4)}), eff=(${r.toFixed(4)},${g.toFixed(4)},${b.toFixed(4)})`,
            );

            worldNormal.fromBufferAttribute(nrm, i).applyMatrix3(normalMatrix);
            const lenSq = worldNormal.lengthSq();
            if (lenSq <= 1e-12) continue;
            worldNormal.multiplyScalar(1 / Math.sqrt(lenSq));

            if (worldNormal.y <= 0.5) continue;

            worldUpwardVertexCount++;
            const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
            if (luma > peakTopCapLuma) peakTopCapLuma = luma;

            assert.ok(
              Number.isFinite(luma) && luma <= maxAllowedLuma,
              `${kind}@t=${targetTime} (${obj.name}): world-space top-cap vertex #${i} (worldNormal.y=${worldNormal.y.toFixed(3)}) exceeded linear luminance cap: luma=${luma.toFixed(4)} > ${maxAllowedLuma.toFixed(4)} (rgb=${r.toFixed(3)},${g.toFixed(3)},${b.toFixed(3)})`,
            );
          }
        }
      });

      assert.ok(
        auditedMeshCount >= 1,
        `${kind}@t=${targetTime}: expected >= 1 visible opaque non-emissive vertex-colored MeshBasicMaterial mesh (got ${auditedMeshCount})`,
      );
      assert.ok(
        totalAuditedVerts >= 50,
        `${kind}@t=${targetTime}: expected >= 50 audited vertices (got ${totalAuditedVerts})`,
      );
      assert.ok(
        worldUpwardVertexCount >= 50,
        `${kind}@t=${targetTime}: expected >= 50 world-upward-facing vertices (worldNormal.y > 0.5) audited (got ${worldUpwardVertexCount})`,
      );
      assert.ok(
        peakVertChannel <= maxAllowedVertChannel,
        `${kind}@t=${targetTime}: peak vertex channel ${peakVertChannel.toFixed(4)} exceeded ${maxAllowedVertChannel.toFixed(4)}`,
      );
      assert.ok(
        peakTopCapLuma <= maxAllowedLuma,
        `${kind}@t=${targetTime}: peak world-space top-cap linear luma ${peakTopCapLuma.toFixed(4)} exceeded ${maxAllowedLuma.toFixed(4)}`,
      );
    }
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 3. Strict Flush Grounding (|minY - 64.0| <= 0.005) & Towering Landmark Proportions
// ----------------------------------------------------------------------------

test('All 4 WaybeaconsView beacons seat strictly flush on ground (|minY - 64.0| <= 0.005) and maintain towering landmark proportions (height in [4.10, 5.80] including full beacon visuals when lit) across BOTH dormant (lit: false) and lit (lit: true) states', () => {
  const groundY = 64.0;
  const view = new WaybeaconsView();

  for (const kind of EXPECTED_KINDS) {
    // State A: Dormant unlit waybeacon landmark
    view.clear();
    view.setBeacon(
      makeBeacon(`ground-dormant-${kind}`, kind, 0, groundY, 0, {
        lit: false,
        snapBeacon: true,
      }),
    );
    view.update(1 / 60, 0.2);
    view.group.updateMatrixWorld(true);
    assert.equal(view.activeCount(), 1, `${kind}@dormant: expected activeCount() === 1`);

    const dormantStructural = computeVisibleStructuralWorldBounds(view.group);
    const dormantFull = computeVisibleFullWorldBounds(view.group);
    assert.ok(
      dormantStructural.structuralMeshCount >= 1,
      `${kind}@dormant: expected >= 1 visible opaque structural mesh (got ${dormantStructural.structuralMeshCount})`,
    );
    assert.equal(
      dormantStructural.box.isEmpty(),
      false,
      `${kind}@dormant: structural bounding box must be non-empty`,
    );
    assert.ok(
      Number.isFinite(dormantStructural.box.min.x) &&
        Number.isFinite(dormantStructural.box.min.y) &&
        Number.isFinite(dormantStructural.box.min.z) &&
        Number.isFinite(dormantStructural.box.max.x) &&
        Number.isFinite(dormantStructural.box.max.y) &&
        Number.isFinite(dormantStructural.box.max.z),
      `${kind}@dormant: structural bounding box extents must be finite`,
    );

    const dormantMinYDelta = dormantStructural.box.min.y - groundY;
    const dormantHeight = dormantFull.box.max.y - groundY;
    assert.ok(
      Math.abs(dormantMinYDelta) <= 0.005,
      `${kind}@dormant: waybeacon base must seat strictly flush on ground (|minY - ${groundY}| = ${Math.abs(dormantMinYDelta).toFixed(5)} > 0.005, relMinY=${dormantMinYDelta.toFixed(5)})`,
    );
    assert.ok(
      dormantHeight >= 4.1 && dormantHeight <= 5.8,
      `${kind}@dormant: towering landmark height must be in [4.10, 5.80] (maxY - ${groundY} = ${dormantHeight.toFixed(4)})`,
    );
    assertCraftStandards(view.group, `grounding(${kind}@dormant)`);
    assertAllTransformsFinite(view.group, `grounding(${kind}@dormant)`);

    // State B: Lit active waybeacon landmark (verified across t = 0.2 and t = 1.2)
    view.clear();
    view.setBeacon(
      makeBeacon(`ground-lit-${kind}`, kind, 0, groundY, 0, {
        lit: true,
        snapBeacon: true,
      }),
    );

    let prevTime = 0.0;
    for (const targetTime of [0.2, 1.2] as const) {
      stepToTime(view, prevTime, targetTime);
      prevTime = targetTime;
      view.group.updateMatrixWorld(true);
      assert.equal(view.activeCount(), 1, `${kind}@lit@t=${targetTime}: expected activeCount() === 1`);

      const litStructural = computeVisibleStructuralWorldBounds(view.group);
      const litFull = computeVisibleFullWorldBounds(view.group);
      assert.ok(
        litStructural.structuralMeshCount >= 1,
        `${kind}@lit@t=${targetTime}: expected >= 1 visible opaque structural mesh (got ${litStructural.structuralMeshCount})`,
      );
      assert.equal(
        litStructural.box.isEmpty(),
        false,
        `${kind}@lit@t=${targetTime}: structural bounding box must be non-empty`,
      );
      assert.ok(
        Number.isFinite(litStructural.box.min.x) &&
          Number.isFinite(litStructural.box.min.y) &&
          Number.isFinite(litStructural.box.min.z) &&
          Number.isFinite(litStructural.box.max.x) &&
          Number.isFinite(litStructural.box.max.y) &&
          Number.isFinite(litStructural.box.max.z) &&
          Number.isFinite(litFull.box.max.y),
        `${kind}@lit@t=${targetTime}: bounding box extents must be finite`,
      );

      const litMinYDelta = litStructural.box.min.y - groundY;
      const litHeight = litFull.box.max.y - groundY;
      assert.ok(
        Math.abs(litMinYDelta) <= 0.005,
        `${kind}@lit@t=${targetTime}: waybeacon base must seat strictly flush on ground (|minY - ${groundY}| = ${Math.abs(litMinYDelta).toFixed(5)} > 0.005, relMinY=${litMinYDelta.toFixed(5)})`,
      );
      assert.ok(
        litHeight >= 4.1 && litHeight <= 5.8,
        `${kind}@lit@t=${targetTime}: towering lit waybeacon height (including full beacon visuals) must be in [4.10, 5.80] (maxY - ${groundY} = ${litHeight.toFixed(4)})`,
      );

      assertCraftStandards(view.group, `grounding(${kind}@lit@t=${targetTime})`);
      assertAllTransformsFinite(view.group, `grounding(${kind}@lit@t=${targetTime})`);
    }
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 4. `dawn_lighthouse_beacon` & `frost_aurora_spire` Live Signal Animations
// ----------------------------------------------------------------------------

test('dawn_lighthouse_beacon rotates Fresnel lens & sweeping translucent NormalBlending amber light-cones (rotDelta > 0.15) with advancing beam shader uTime (<= 1.79 HDR), and frost_aurora_spire spins cryo-prism (rotDelta > 0.12) with vertex-animated vertical aurora curtain ShaderMaterial (uTime + sin/cos, NormalBlending, <= 1.77 HDR)', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(36.0, groundY, 0.0);

  // Part A: dawn_lighthouse_beacon
  {
    const view = new WaybeaconsView();
    view.setBeacon(
      makeBeacon('anim-dawn', 'dawn_lighthouse_beacon', 0, groundY, 0, {
        lit: true,
        snapBeacon: true,
      }),
    );
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'dawn_lighthouse_beacon@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_DAWN_HDR + HDR_EPS,
      `dawn_lighthouse_beacon@t=0.2 peak HDR must stay <= ${MAX_DAWN_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `dawn_lighthouse_beacon must expose >= 1 visible beam shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const translucentMeshes: THREE.Mesh[] = [];
    view.group.traverse((obj: THREE.Object3D) => {
      if (obj instanceof THREE.Mesh && isEffectivelyVisible(obj, view.group) && isTranslucentMesh(obj)) {
        translucentMeshes.push(obj);
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          assert.equal(
            mat.blending,
            THREE.NormalBlending,
            `dawn_lighthouse_beacon translucent beam mesh (${obj.name}) must use THREE.NormalBlending`,
          );
        }
      }
    });
    assert.ok(
      translucentMeshes.length >= 1,
      `dawn_lighthouse_beacon must render >= 1 visible translucent sweeping amber light-cone mesh (got ${translucentMeshes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 16; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_DAWN_HDR + HDR_EPS,
        `dawn_lighthouse_beacon@step-${step} peak HDR must stay <= ${MAX_DAWN_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `dawn_lighthouse_beacon@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'dawn_lighthouse_beacon shader count must remain consistent across t = 0.2 -> 1.0',
    );
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `dawn_lighthouse_beacon beam shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
    }

    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);
    assert.ok(
      rotDelta > 0.15,
      `dawn_lighthouse_beacon Fresnel lens & sweeping light-cones rotDelta must exceed 0.15 across t = 0.2 -> 1.0 (got ${rotDelta.toFixed(5)})`,
    );

    const maxBeamWorldSweep = translucentMeshes.reduce((best, mesh) => {
      const tr = tracks.get(mesh);
      return tr ? Math.max(best, tr.accWorldQuatAngle) : best;
    }, 0);
    assert.ok(
      maxBeamWorldSweep > 0.1,
      `dawn_lighthouse_beacon translucent amber light-cones must sweep smoothly in world space across t = 0.2 -> 1.0 (maxBeamWorldSweep=${maxBeamWorldSweep.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'dawn_lighthouse_beacon@t=1.0');
    view.dispose();
  }

  // Part B: frost_aurora_spire
  {
    const view = new WaybeaconsView();
    view.setBeacon(
      makeBeacon('anim-frost', 'frost_aurora_spire', 0, groundY, 0, {
        lit: true,
        snapBeacon: true,
      }),
    );
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'frost_aurora_spire@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_FROST_HDR + HDR_EPS,
      `frost_aurora_spire@t=0.2 peak HDR must stay <= ${MAX_FROST_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );

    const auroraShaders: Array<{ name: string; mat: THREE.ShaderMaterial }> = [];
    view.group.traverse((obj: THREE.Object3D) => {
      if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, view.group)) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!(mat instanceof THREE.ShaderMaterial)) continue;
        assert.equal(
          mat.blending,
          THREE.NormalBlending,
          `frost_aurora_spire shader (${obj.name}) must use THREE.NormalBlending`,
        );
        const vsClean = stripGlslComments(mat.vertexShader);
        if (/\buTime\b/.test(vsClean) && /\b(?:sin|cos)\s*\(/.test(vsClean)) {
          auroraShaders.push({ name: obj.name, mat });
        }
      }
    });
    assert.ok(
      auroraShaders.length >= 1,
      `frost_aurora_spire must expose >= 1 visible vertex-animated vertical aurora curtain ShaderMaterial referencing uTime + sin/cos in vertexShader (got ${auroraShaders.length})`,
    );

    const initialAuroraTimes = auroraShaders.map(({ name, mat }) => {
      const val = mat.uniforms?.uTime?.value;
      assert.ok(
        typeof val === 'number' && Number.isFinite(val),
        `frost_aurora_spire aurora curtain shader (${name}) must expose finite numeric uTime uniform`,
      );
      return val;
    });

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 16; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_FROST_HDR + HDR_EPS,
        `frost_aurora_spire@step-${step} peak HDR must stay <= ${MAX_FROST_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `frost_aurora_spire@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'frost_aurora_spire shader count must remain consistent across t = 0.2 -> 1.0',
    );
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `frost_aurora_spire shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
    }
    for (let i = 0; i < auroraShaders.length; i++) {
      const { name, mat } = auroraShaders[i];
      const finalVal = mat.uniforms?.uTime?.value as number;
      assert.ok(
        typeof finalVal === 'number' && Number.isFinite(finalVal) && finalVal - initialAuroraTimes[i] > 0.1,
        `frost_aurora_spire vertex-animated aurora curtain shader (${name}) uTime must advance cleanly (${initialAuroraTimes[i]} -> ${finalVal})`,
      );
    }

    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);
    assert.ok(
      rotDelta > 0.12,
      `frost_aurora_spire cryo-prism must spin cleanly across t = 0.2 -> 1.0 (rotDelta=${rotDelta.toFixed(5)} <= 0.12)`,
    );

    assertCraftStandards(view.group, 'frost_aurora_spire@t=1.0');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 5. `sky_citadel_orrery` & `eclipse_omen_monolith` Live Celestial & Abyssal Animations
// ----------------------------------------------------------------------------

test('sky_citadel_orrery counter-rotates 3 nested armillary ring assemblies (>= 3 distinct trajectories, rotDelta > 0.18) & advances starlight zenith shader uTime (<= 1.77 HDR), and eclipse_omen_monolith animates Dark-Sun eclipse corona shader uTime & rising obsidian omen shards (posDelta + rotDelta + shaderTimeDelta > 0.15, <= 1.79 HDR)', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(36.0, groundY, 0.0);

  // Part A: sky_citadel_orrery
  {
    const view = new WaybeaconsView();
    view.setBeacon(
      makeBeacon('anim-sky', 'sky_citadel_orrery', 0, groundY, 0, {
        lit: true,
        snapBeacon: true,
      }),
    );
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'sky_citadel_orrery@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_SKY_HDR + HDR_EPS,
      `sky_citadel_orrery@t=0.2 peak HDR must stay <= ${MAX_SKY_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `sky_citadel_orrery must expose >= 1 visible starlight zenith shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 16; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_SKY_HDR + HDR_EPS,
        `sky_citadel_orrery@step-${step} peak HDR must stay <= ${MAX_SKY_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `sky_citadel_orrery@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'sky_citadel_orrery shader count must remain consistent across t = 0.2 -> 1.0',
    );
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `sky_citadel_orrery starlight zenith shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
    }

    const rotatingAssemblies = [...tracks.values()].filter((tr) => tr.accRotAbsDelta > 0.02);
    const totalRotDelta = rotatingAssemblies.reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);

    assert.ok(
      rotatingAssemblies.length >= 3,
      `sky_citadel_orrery must have >= 3 continuously rotating armillary ring assemblies (got ${rotatingAssemblies.length})`,
    );
    assert.ok(
      totalRotDelta > 0.18,
      `sky_citadel_orrery armillary ring rotDelta must exceed 0.18 across t = 0.2 -> 1.0 (got ${totalRotDelta.toFixed(5)})`,
    );

    // Verify >= 3 distinct angular velocity trajectories and counter-rotation/divergent axes
    const distinctTrajectories: MotionTrack[] = [];
    for (const tr of rotatingAssemblies) {
      const isDistinct = distinctTrajectories.every((prev) => {
        const dist = Math.hypot(
          tr.accRotSignedX - prev.accRotSignedX,
          tr.accRotSignedY - prev.accRotSignedY,
          tr.accRotSignedZ - prev.accRotSignedZ,
        );
        return dist > 0.02;
      });
      if (isDistinct) {
        distinctTrajectories.push(tr);
      }
    }
    assert.ok(
      distinctTrajectories.length >= 3,
      `sky_citadel_orrery must exhibit >= 3 distinct nested armillary ring rotational trajectories (got ${distinctTrajectories.length})`,
    );

    let minAxisDot = 1;
    for (let i = 0; i < distinctTrajectories.length; i++) {
      const a = distinctTrajectories[i];
      const lenA = Math.hypot(a.accRotSignedX, a.accRotSignedY, a.accRotSignedZ);
      if (lenA < 1e-5) continue;
      for (let j = i + 1; j < distinctTrajectories.length; j++) {
        const b = distinctTrajectories[j];
        const lenB = Math.hypot(b.accRotSignedX, b.accRotSignedY, b.accRotSignedZ);
        if (lenB < 1e-5) continue;
        const dot =
          (a.accRotSignedX * b.accRotSignedX +
            a.accRotSignedY * b.accRotSignedY +
            a.accRotSignedZ * b.accRotSignedZ) /
          (lenA * lenB);
        if (dot < minAxisDot) minAxisDot = dot;
      }
    }
    assert.ok(
      minAxisDot < 0.5,
      `sky_citadel_orrery nested armillary rings must counter-rotate or span distinct axes rather than spinning in lockstep (minAxisDot=${minAxisDot.toFixed(4)})`,
    );

    assertCraftStandards(view.group, 'sky_citadel_orrery@t=1.0');
    view.dispose();
  }

  // Part B: eclipse_omen_monolith
  {
    const view = new WaybeaconsView();
    view.setBeacon(
      makeBeacon('anim-eclipse', 'eclipse_omen_monolith', 0, groundY, 0, {
        lit: true,
        snapBeacon: true,
      }),
    );
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'eclipse_omen_monolith@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_ECLIPSE_HDR + HDR_EPS,
      `eclipse_omen_monolith@t=0.2 peak HDR must stay <= ${MAX_ECLIPSE_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `eclipse_omen_monolith must expose >= 1 visible Dark-Sun eclipse corona shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let prevSnap = snapA;
    let worldPosDelta = 0;
    for (let step = 1; step <= 16; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      worldPosDelta += l1Diff(prevSnap.worldPositions, currSnap.worldPositions);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_ECLIPSE_HDR + HDR_EPS,
        `eclipse_omen_monolith@step-${step} peak HDR must stay <= ${MAX_ECLIPSE_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `eclipse_omen_monolith@step-${step}`);
      prevSnap = currSnap;
    }

    const snapB = prevSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'eclipse_omen_monolith shader count must remain consistent across t = 0.2 -> 1.0',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `eclipse_omen_monolith Dark-Sun eclipse corona shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const localPosDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accPosDelta, 0);
    const posDelta = Math.max(localPosDelta, worldPosDelta);
    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);

    assert.ok(
      posDelta + rotDelta > 0.02,
      `eclipse_omen_monolith rising obsidian omen shards must animate visibly across t = 0.2 -> 1.0 (posDelta=${posDelta.toFixed(5)}, rotDelta=${rotDelta.toFixed(5)})`,
    );
    assert.ok(
      posDelta + rotDelta + shaderTimeDelta > 0.15,
      `eclipse_omen_monolith posDelta + rotDelta + shaderTimeDelta must exceed 0.15 (posDelta=${posDelta.toFixed(5)}, rotDelta=${rotDelta.toFixed(5)}, shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'eclipse_omen_monolith@t=1.0');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 6. Smooth `lit: false -> true` Illumination Ramp & `camPos` Proximity Boost
// ----------------------------------------------------------------------------

test('WaybeaconsView smoothly ramps lit: false -> true monotonically via getBeaconFactor(id), boosts HDR brightness (litHdrSum > dormantHdrSum), and responds to camPos proximity (FAR 36m vs CLOSE 3m within 12.0m radius) strictly within <= 1.805 HDR', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(36.0, groundY, 0.0);
  const closeCam = new THREE.Vector3(3.0, groundY, 0.0);

  // Part A: Smooth monotonic lit: false -> true ramp without snapBeacon
  {
    const id = 'beacon-ramp-dawn';
    const view = new WaybeaconsView();
    view.setBeacon(
      makeBeacon(id, 'dawn_lighthouse_beacon', 0, groundY, 0, {
        lit: false,
        snapBeacon: true,
      }),
    );
    view.update(1 / 60, 0.1, farCam);
    assert.ok(
      view.getBeaconFactor(id) < 0.01,
      `initial snapped dormant getBeaconFactor must be ~0 (got ${view.getBeaconFactor(id)})`,
    );

    // Command lit: true WITHOUT snapBeacon -> must smoothly ramp monotonically from 0 toward 1
    view.setBeacon(
      makeBeacon(id, 'dawn_lighthouse_beacon', 0, groundY, 0, {
        lit: true,
      }),
    );

    let prevFactor = view.getBeaconFactor(id);
    let sawIntermediate = false;
    const totalTicks = 120;

    for (let tick = 1; tick <= totalTicks; tick++) {
      view.update(1 / 60, 0.1 + tick * (1 / 60), farCam);
      const curFactor = view.getBeaconFactor(id);
      assert.ok(
        Number.isFinite(curFactor) && curFactor >= 0 && curFactor <= 1,
        `tick ${tick}: getBeaconFactor must remain finite in [0, 1] (got ${curFactor})`,
      );
      assert.ok(
        curFactor >= prevFactor - 1e-6,
        `tick ${tick}: beacon illumination ramp must be monotonically non-decreasing (${prevFactor.toFixed(5)} -> ${curFactor.toFixed(5)})`,
      );
      if (tick === 1) {
        assert.ok(
          curFactor > 0.0 && curFactor < 0.95,
          `tick 1: omitting snapBeacon must ramp smoothly instead of teleporting to 1.0 (got ${curFactor.toFixed(5)})`,
        );
      }
      if (curFactor > 0.08 && curFactor < 0.92) {
        sawIntermediate = true;
      }

      const snap = captureVisibleSnapshot(view.group);
      assert.ok(
        snap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `tick ${tick}: beacon ramp peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `beacon-ramp-tick-${tick}`);
      prevFactor = curFactor;
    }

    assert.equal(
      sawIntermediate,
      true,
      'smooth lit: false -> true ramp must pass through intermediate values in (0.08, 0.92)',
    );
    assert.ok(
      prevFactor > 0.85,
      `after ${totalTicks} ticks (2.0s), getBeaconFactor must approach 1.0 (got ${prevFactor.toFixed(5)})`,
    );
    view.dispose();
  }

  // Part B: Phase-matched dormant vs lit HDR brightness comparison across all 4 waybeacons at identical timestamp
  for (const kind of EXPECTED_KINDS) {
    const dormantView = new WaybeaconsView();
    dormantView.setBeacon(
      makeBeacon(`cmp-dormant-${kind}`, kind, 0, groundY, 0, {
        lit: false,
        snapBeacon: true,
      }),
    );
    dormantView.update(1 / 60, 1.0, farCam);
    const dormantSnap = captureVisibleSnapshot(dormantView.group);
    assert.ok(
      dormantSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `${kind}@dormant peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${dormantSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertCraftStandards(dormantView.group, `${kind}@dormant`);
    dormantView.dispose();

    const litView = new WaybeaconsView();
    litView.setBeacon(
      makeBeacon(`cmp-lit-${kind}`, kind, 0, groundY, 0, {
        lit: true,
        snapBeacon: true,
      }),
    );
    litView.update(1 / 60, 1.0, farCam);
    const litSnap = captureVisibleSnapshot(litView.group);
    assert.ok(
      litSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `${kind}@lit peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${litSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertCraftStandards(litView.group, `${kind}@lit`);
    litView.dispose();

    assert.ok(
      litSnap.hdrBrightnessSum > dormantSnap.hdrBrightnessSum + 0.02,
      `${kind}: lit waybeacon must visibly boost HDR brightness over dormant state (dormant=${dormantSnap.hdrBrightnessSum.toFixed(4)}, lit=${litSnap.hdrBrightnessSum.toFixed(4)})`,
    );
  }

  // Part C: camPos proximity boost (FAR camPos=36m vs CLOSE camPos=3m inside 12.0m radius)
  {
    const id = 'prox-boost-eclipse';

    const farView = new WaybeaconsView();
    farView.setBeacon(
      makeBeacon(id, 'eclipse_omen_monolith', 0, groundY, 0, {
        lit: true,
        snapBeacon: true,
      }),
    );
    for (let tick = 1; tick <= 30; tick++) {
      farView.update(1 / 30, tick * (1 / 30), farCam);
      const snap = captureVisibleSnapshot(farView.group);
      assert.ok(
        snap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `proximity@FAR tick ${tick} peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
    }
    const farSnap = captureVisibleSnapshot(farView.group);
    assertCraftStandards(farView.group, 'proximity@FAR');
    farView.dispose();

    const closeView = new WaybeaconsView();
    closeView.setBeacon(
      makeBeacon(id, 'eclipse_omen_monolith', 0, groundY, 0, {
        lit: true,
        snapBeacon: true,
      }),
    );
    for (let tick = 1; tick <= 30; tick++) {
      closeView.update(1 / 30, tick * (1 / 30), closeCam);
      const snap = captureVisibleSnapshot(closeView.group);
      assert.ok(
        snap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `proximity@CLOSE tick ${tick} peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
    }
    const closeSnap = captureVisibleSnapshot(closeView.group);
    assertCraftStandards(closeView.group, 'proximity@CLOSE');
    closeView.dispose();

    const farPresenceScore = farSnap.hdrBrightnessSum + farSnap.shaderNumericUniformsSum;
    const closePresenceScore = closeSnap.hdrBrightnessSum + closeSnap.shaderNumericUniformsSum;
    assert.ok(
      closePresenceScore > farPresenceScore + 0.01,
      `camPos proximity inside WAYBEACONS_PROXIMITY_RADIUS (12.0m) must boost waybeacon glow/presence (far=${farPresenceScore.toFixed(4)}, close=${closePresenceScore.toFixed(4)}, farHdr=${farSnap.hdrBrightnessSum.toFixed(4)}, closeHdr=${closeSnap.hdrBrightnessSum.toFixed(4)})`,
    );
  }
});

// ----------------------------------------------------------------------------
// 7. Zero-Allocation 16-Slot Pooling Capacity & Lifecycle Audit
// ----------------------------------------------------------------------------

test('WaybeaconsView allocates a 16-slot pool by default, mounts 16 simultaneous beacons, cleanly ignores a 17th, and handles setBeacon/removeBeacon/syncBeacons/clear lifecycle', () => {
  const scene = new THREE.Scene();
  const view = new WaybeaconsView(scene);
  const originCam = new THREE.Vector3(0, 64, 0);

  assert.equal(
    view.maxBeacons,
    16,
    `default WaybeaconsView pool size must be 16 (got ${view.maxBeacons})`,
  );
  assert.equal(view.activeCount(), 0, 'fresh WaybeaconsView must start with activeCount() === 0');
  assert.deepEqual(
    [...view.getActiveIds()],
    [],
    'fresh WaybeaconsView must start with empty getActiveIds()',
  );
  assert.equal(
    view.getBeaconFactor('missing-beacon'),
    0,
    'getBeaconFactor for unknown id must safely return 0',
  );

  // Mount 16 simultaneous beacons filling the full default pool
  const fullPoolIds: string[] = [];
  for (let i = 0; i < 16; i++) {
    const id = `pool-beacon-${String(i).padStart(2, '0')}`;
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    fullPoolIds.push(id);
    const added = view.setBeacon(
      makeBeacon(id, kind, (i % 4) * 14 - 21, 64.0, Math.floor(i / 4) * 14 - 21, {
        lit: i % 2 === 0,
        snapBeacon: true,
      }),
    );
    assert.equal(added, true, `mounting beacon #${i + 1} within 16-slot capacity must return true`);
  }
  view.update(1 / 60, 0.5, originCam);

  assert.equal(view.activeCount(), 16, 'mounting 16 beacons must set activeCount() === 16');
  assert.equal(view.getActiveIds().length, 16, 'getActiveIds().length must be 16');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [...fullPoolIds].sort(),
    'getActiveIds() must contain all 16 mounted beacon IDs',
  );
  assertAllTransformsFinite(view.group, '16-slot-full-pool');

  // 17th beacon beyond capacity must be cleanly rejected / ignored without throwing
  let overflowResult = true;
  assert.doesNotThrow(() => {
    overflowResult = view.setBeacon(
      makeBeacon('pool-beacon-overflow-17', 'eclipse_omen_monolith', 120, 64, 120),
    );
  }, 'mounting a 17th beacon beyond 16-slot capacity must not throw');
  assert.equal(overflowResult, false, '17th overflow beacon setBeacon() must return false');
  assert.equal(view.activeCount(), 16, '17th beacon must not inflate activeCount() beyond 16');
  assert.equal(view.getActiveIds().length, 16, '17th beacon must not expand getActiveIds() beyond 16');
  assert.equal(
    view.getActiveIds().includes('pool-beacon-overflow-17'),
    false,
    '17th overflow beacon must not be inserted into active IDs',
  );

  // clear() resets activeCount() to 0, clears getActiveIds(), and hides all meshes
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  assert.deepEqual([...view.getActiveIds()], [], 'clear() must empty getActiveIds()');
  assert.equal(
    captureVisibleSnapshot(view.group).visibleMeshCount,
    0,
    'clear() must hide all beacon meshes',
  );

  // setBeacon upserts & kind-swaps (updating existing ID must not inflate activeCount())
  assert.equal(view.setBeacon(makeBeacon('b1', 'dawn_lighthouse_beacon', -12, 64, 0)), true);
  assert.equal(view.activeCount(), 1, 'inserting b1 must set activeCount() === 1');
  assert.deepEqual([...view.getActiveIds()], ['b1'], 'getActiveIds() must contain b1');

  assert.equal(view.setBeacon(makeBeacon('b2', 'frost_aurora_spire', 12, 64, 0)), true);
  assert.equal(view.activeCount(), 2, 'inserting b2 must set activeCount() === 2');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    ['b1', 'b2'],
    'getActiveIds() must contain b1 and b2',
  );

  assert.equal(
    view.setBeacon(
      makeBeacon('b1', 'dawn_lighthouse_beacon', -14, 64, 5, {
        yaw: 1.1,
        scale: 1.08,
        lit: true,
        snapBeacon: true,
      }),
    ),
    true,
  );
  assert.equal(view.activeCount(), 2, 'upserting existing id b1 must not inflate activeCount()');

  assert.equal(
    view.setBeacon(
      makeBeacon('b1', 'sky_citadel_orrery', -14, 64, 5, {
        yaw: 0.4,
        scale: 1.0,
        lit: true,
        snapBeacon: true,
      }),
    ),
    true,
  );
  assert.equal(view.activeCount(), 2, 'kind-swap on existing id b1 must keep activeCount() === 2');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    ['b1', 'b2'],
    'kind-swap on b1 must keep active IDs intact',
  );

  assert.equal(view.removeBeacon('missing-id'), false, 'removing unknown id must safely return false');
  assert.equal(view.activeCount(), 2, 'removing unknown id must be a safe no-op');

  assert.equal(view.removeBeacon('b1'), true, 'removeBeacon(b1) must return true');
  assert.equal(view.activeCount(), 1, 'removeBeacon(b1) must decrement activeCount() to 1');
  assert.deepEqual(
    [...view.getActiveIds()],
    ['b2'],
    'getActiveIds() after removeBeacon(b1) must contain only b2',
  );

  assert.equal(view.removeBeacon('b2'), true, 'removeBeacon(b2) must return true');
  assert.equal(view.activeCount(), 0, 'removeBeacon(b2) must decrement activeCount() to 0');
  assert.deepEqual([...view.getActiveIds()], [], 'getActiveIds() after removing all must be empty');

  // syncBeacons adds/drops/swaps entries cleanly and hides dropped slots
  const allFour = makeAllFourBeacons(64.0, { lit: true, snapBeacon: true });
  view.syncBeacons(allFour, 1 / 60, 0.5, originCam);
  assert.equal(view.activeCount(), 4, 'syncBeacons with 4 entries must set activeCount() === 4');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    allFour.map((b) => b.id).sort(),
    'getActiveIds() must match all 4 synced beacons',
  );
  const snapAllFour = captureVisibleSnapshot(view.group);
  assert.ok(snapAllFour.visibleMeshCount >= 24, 'all 4 synced waybeacons must be visible');

  // Drop 2 beacons -> dropped slots must be hidden
  view.syncBeacons([allFour[0], allFour[2]], 1 / 60, 0.6, originCam);
  assert.equal(view.activeCount(), 2, 'syncBeacons dropping 2 entries must set activeCount() === 2');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [allFour[0].id, allFour[2].id].sort(),
    'getActiveIds() must reflect the 2 remaining beacons',
  );
  const snapTwo = captureVisibleSnapshot(view.group);
  assert.ok(
    snapTwo.visibleMeshCount < snapAllFour.visibleMeshCount,
    `dropped beacon slots must be hidden (${snapTwo.visibleMeshCount} < ${snapAllFour.visibleMeshCount})`,
  );

  // Swap to a different set of 3 beacons (drop 2, add 3)
  view.syncBeacons(
    [
      allFour[1],
      allFour[3],
      makeBeacon('extra-eclipse', 'eclipse_omen_monolith', 0, 64, -24, {
        yaw: 0.8,
        lit: true,
        snapBeacon: true,
      }),
    ],
    1 / 60,
    0.7,
    originCam,
  );
  assert.equal(view.activeCount(), 3, 'syncBeacons swap must set activeCount() === 3');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [allFour[1].id, allFour[3].id, 'extra-eclipse'].sort(),
    'getActiveIds() must match the swapped set of 3 beacons',
  );

  // clear() once more before dispose
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  assert.equal(
    captureVisibleSnapshot(view.group).visibleMeshCount,
    0,
    'clear() must hide all beacon meshes',
  );

  view.dispose();
});

// ----------------------------------------------------------------------------
// 8. 120-Frame Performance Budget, Bad-Input Resilience & Idempotent dispose()
// ----------------------------------------------------------------------------

test('WaybeaconsView meets 120-frame budget across 8 active beacons (< 300ms), resists bad inputs with clean recovery, and disposes idempotently', () => {
  const scene = new THREE.Scene();
  const view = new WaybeaconsView(scene);
  const camPos = new THREE.Vector3(0, 64, 0);

  const eightBeacons = makeEightBeacons(64.0);
  view.syncBeacons(eightBeacons, 1 / 60, 1.0, camPos);
  assert.equal(view.activeCount(), 8, 'all 8 benchmark beacons must be active');

  // Warm up 5 frames
  for (let i = 0; i < 5; i++) {
    camPos.set(Math.sin(i) * 18, 64, Math.cos(i) * 18);
    view.update(1 / 60, 1.0 + i * (1 / 60), camPos);
  }

  // 120-frame zero-hitch budget across 8 active waybeacons
  const t0 = performance.now();
  for (let frame = 0; frame < 120; frame++) {
    const t = 2.0 + frame * (1 / 60);
    camPos.set(Math.sin(t) * 22, 64, Math.cos(t) * 20);
    view.update(1 / 60, t, camPos);
  }
  const elapsedMs = performance.now() - t0;
  assert.ok(
    elapsedMs < 300,
    `120-frame WaybeaconsView budget (8 active beacons) exceeded: total=${elapsedMs.toFixed(2)}ms (limit < 300ms)`,
  );
  assertAllTransformsFinite(view.group, '120-frame-benchmark');
  assertCraftStandards(view.group, '120-frame-benchmark');

  // NaN / Infinity / negative / huge dt, timeSec, coords, yaw, scale, beaconProgress, camPos & unknown kind resilience
  const badUpdates: Array<[number, number, THREE.Vector3 | undefined]> = [
    [Number.NaN, 5.0, new THREE.Vector3(0, 64, 0)],
    [-0.5, 5.1, new THREE.Vector3(Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY)],
    [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, new THREE.Vector3(1e12, -1e12, Number.NaN)],
    [9999, Number.NaN, undefined],
    [1 / 60, 1e12, null as unknown as THREE.Vector3],
  ];
  for (let i = 0; i < badUpdates.length; i++) {
    const [dt, timeSec, badCam] = badUpdates[i];
    assert.doesNotThrow(
      () => view.update(dt, timeSec, badCam),
      `bad update #${i} must not throw`,
    );
    assertAllTransformsFinite(view.group, `bad update #${i}`);
    for (const b of eightBeacons) {
      const bf = view.getBeaconFactor(b.id);
      assert.ok(
        Number.isFinite(bf) && bf >= 0 && bf <= 1,
        `bad update #${i}: getBeaconFactor(${b.id}) must remain finite in [0, 1] (got ${bf})`,
      );
    }
  }

  const badEntries: WaybeaconInstance[] = [
    makeBeacon(
      'bad-coords',
      'dawn_lighthouse_beacon',
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
    ),
    makeBeacon('bad-yaw-scale', 'frost_aurora_spire', 0, 64, 0, {
      yaw: Number.NaN,
      scale: Number.POSITIVE_INFINITY,
    }),
    makeBeacon('bad-scale-neg', 'sky_citadel_orrery', 0, 64, 0, {
      yaw: Number.POSITIVE_INFINITY,
      scale: -3.5,
    }),
    makeBeacon('bad-scale-zero', 'eclipse_omen_monolith', 0, 64, 0, { scale: 0 }),
    makeBeacon('bad-scale-huge', 'eclipse_omen_monolith', 0, 64, 0, { scale: 1e9 }),
    makeBeacon('bad-progress-nan', 'dawn_lighthouse_beacon', 0, 64, 0, {
      beaconProgress: Number.NaN,
      snapBeacon: true,
    }),
    makeBeacon('bad-progress-inf', 'frost_aurora_spire', 0, 64, 0, {
      beaconProgress: Number.POSITIVE_INFINITY,
      snapBeacon: true,
    }),
    makeBeacon('bad-progress-neginf', 'sky_citadel_orrery', 0, 64, 0, {
      beaconProgress: Number.NEGATIVE_INFINITY,
      snapBeacon: true,
    }),
    makeBeacon('bad-progress-neg', 'eclipse_omen_monolith', 0, 64, 0, {
      beaconProgress: -4.2,
      snapBeacon: true,
    }),
    makeBeacon('bad-progress-huge', 'frost_aurora_spire', 0, 64, 0, {
      beaconProgress: 1e6,
      snapBeacon: true,
    }),
    makeBeacon('bad-kind', 'unknown_waybeacon' as unknown as WaybeaconKind, 0, 64, 0),
  ];

  const badCamPos = new THREE.Vector3(
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  );
  for (const entry of badEntries) {
    assert.doesNotThrow(() => view.setBeacon(entry), `setBeacon(${entry.id}) must not throw`);
    assert.doesNotThrow(
      () => view.update(1 / 60, 5.5, badCamPos),
      `update after setBeacon(${entry.id}) must not throw`,
    );
    assertAllTransformsFinite(view.group, `bad entry ${entry.id}`);
  }

  assert.doesNotThrow(
    () => view.syncBeacons(badEntries, Number.NaN, Number.POSITIVE_INFINITY, badCamPos),
    'syncBeacons with bad entries and bad dt/timeSec/camPos must not throw',
  );
  assertAllTransformsFinite(view.group, 'bad syncBeacons');

  // Post-bad-input recovery
  camPos.set(0, 64, 0);
  view.syncBeacons(eightBeacons, 1 / 60, 6.0, camPos);
  assert.equal(
    view.activeCount(),
    8,
    'view must recover cleanly to 8 active beacons after NaN/bad inputs',
  );
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    eightBeacons.map((b) => b.id).sort(),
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
  assert.doesNotThrow(
    () => view.setBeacon(eightBeacons[0]),
    'setBeacon() after dispose() must be a safe no-op',
  );
  assert.doesNotThrow(
    () => view.removeBeacon(eightBeacons[0].id),
    'removeBeacon() after dispose() must be a safe no-op',
  );
  assert.doesNotThrow(
    () => view.syncBeacons(eightBeacons, 1 / 60, 7.0, camPos),
    'syncBeacons() after dispose() must be a safe no-op',
  );
  assert.doesNotThrow(
    () => view.update(1 / 60, 7.1, camPos),
    'update() after dispose() must be a safe no-op',
  );
  assert.equal(
    view.getBeaconFactor(eightBeacons[0].id),
    0,
    'getBeaconFactor() after dispose() must safely return 0',
  );
  assert.equal(view.activeCount(), 0, 'post-dispose calls must keep activeCount() === 0');
  assert.deepEqual(
    [...view.getActiveIds()],
    [],
    'post-dispose calls must keep getActiveIds() empty',
  );
  assert.equal(view.group.parent, null, 'post-dispose calls must not re-attach group to scene');
});
