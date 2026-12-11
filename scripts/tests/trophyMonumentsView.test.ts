// Unit & Craft Audit tests for Sculpted 3D Boss Trophy Monuments
// (`TrophyMonumentsView`) — Milestone A28: verifies strict zero-BoxGeometry, zero-AdditiveBlending
// (NormalBlending only including every ShaderMaterial), sRGB-to-linear decoding
// (Math.pow(..., 2.2)), horizontal top-cap rim attenuation (ny * ny), ZERO unnamed THREE.Mesh or
// THREE.Group objects across ALL 16 pool slots, WebGL2 ShaderMaterial `color` attribute guard
// (`vertexColors === true` paired with matching `geometry.attributes.color`), clamped HDR
// (TROPHY_MONUMENTS_MAX_HDR === 1.8, effective vertexColor*materialColor <= 1.85, material colors,
// emissive*emissiveIntensity & shader Color uniforms <= 1.805, fragment shader vec3(1.8) +
// min/clamp), TROPHY_MONUMENTS_PROXIMITY_RADIUS === 9.0, TROPHY_MONUMENTS_DEFAULT_POOL_SIZE === 16,
// TROPHY_MONUMENTS_TOP_CAP_MAX_LINEAR_LUMA === 0.65, TROPHY_MONUMENTS_MAX_VERT_COLOR === 0.9, exact
// 4 TROPHY_MONUMENT_KINDS (`solar_seraph_plinth`, `glacial_sovereign_plinth`,
// `tempest_dragon_plinth`, `nightlord_eclipse_plinth`) & complete TROPHY_MONUMENT_SPECS metadata,
// mandatory WORLD-SPACE top-cap linear luminance (<= 0.65 + 0.005) & max-vert-color
// (<= 0.90 + 0.005) guard across 3 distinct animation timestamps (t = 0.0, 0.7, 1.5) and >= 50
// world-upward-facing vertices per monument, strict flush grounding (|minY - 64.0| <= 0.005) across
// BOTH unclaimed dormant (height in [1.05, 1.95]) AND claimed radiant (height in [2.90, 4.30],
// claimedMaxY > dormantMaxY + 1.00) states, live trophy animations for `solar_seraph_plinth`
// (counter-rotating sunburst halo medallion >= 2 rotating assemblies rotDelta > 0.12 &
// Dawn-Crystal/halo uTime <= 1.77 HDR), `glacial_sovereign_plinth` (floating hex frost-crown &
// orbiting frost motes posDelta + rotDelta > 0.12 <= 1.77 HDR), `tempest_dragon_plinth` (bronze
// wind-vanes & Storm-Sphere/electric arc shader uTime rotDelta + shaderTimeDelta > 0.15 <= 1.79
// HDR), `nightlord_eclipse_plinth` (Dark-Sun sphere / eclipse corona shader uTime & orbiting
// ash-shard ring rotDelta + shaderTimeDelta > 0.12 <= 1.79 HDR), smooth monotonic
// `claimed: false -> true` manifestation ramp via `getClaimFactor(id)` with trophy height/HDR
// brightness boost (`claimedHdrSum > dormantHdrSum`, <= 1.805 HDR) & `camPos` proximity boost
// (FAR 30m vs CLOSE 2m within 9.0m radius), zero-allocation 16-slot pooling capacity & lifecycle
// (`maxMonuments === 16`, 16 simultaneous monuments, 17th cleanly ignored,
// `setMonument`/`removeMonument`/`syncMonuments`/`clear`), 120-frame performance budget across 8
// active monuments (< 300ms), NaN/Infinity/negative/huge bad-input resilience & clean recovery, and
// idempotent `dispose()`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import {
  TROPHY_MONUMENT_KINDS,
  TROPHY_MONUMENT_SPECS,
  TROPHY_MONUMENTS_DEFAULT_POOL_SIZE,
  TROPHY_MONUMENTS_MAX_HDR,
  TROPHY_MONUMENTS_MAX_VERT_COLOR,
  TROPHY_MONUMENTS_PROXIMITY_RADIUS,
  TROPHY_MONUMENTS_TOP_CAP_MAX_LINEAR_LUMA,
  TrophyMonumentsView,
  type TrophyMonumentInstance,
  type TrophyMonumentKind,
} from '../../src/render/trophyMonumentsView';

const TROPHY_MONUMENTS_SRC = path.resolve(process.cwd(), 'src/render/trophyMonumentsView.ts');
const MAX_EFFECTIVE_HDR = 1.85;
const MAX_HDR_UNIFORM = 1.805;
const MAX_PALETTE_HDR = 1.8;
const MAX_SOLAR_HDR = 1.77;
const MAX_GLACIAL_HDR = 1.77;
const MAX_TEMPEST_HDR = 1.79;
const MAX_NIGHTLORD_HDR = 1.79;
const TOP_CAP_MAX_LINEAR_LUMA = 0.65;
const TOP_CAP_LUMA_TOLERANCE = 0.005;
const MAX_VERT_COLOR_TOLERANCE = 0.005;
const HDR_EPS = 1e-4;

const EXPECTED_KINDS: readonly TrophyMonumentKind[] = [
  'solar_seraph_plinth',
  'glacial_sovereign_plinth',
  'tempest_dragon_plinth',
  'nightlord_eclipse_plinth',
];

function makeMonument(
  id: string,
  kind: TrophyMonumentKind,
  x: number,
  y: number,
  z: number,
  overrides: Partial<TrophyMonumentInstance> = {},
): TrophyMonumentInstance {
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

function makeAllFourMonuments(
  baseY = 64.0,
  overrides: Partial<TrophyMonumentInstance> = {},
): TrophyMonumentInstance[] {
  return [
    makeMonument('monument-solar-1', 'solar_seraph_plinth', -14, baseY, -12, {
      yaw: 0.2,
      ...overrides,
    }),
    makeMonument('monument-glacial-1', 'glacial_sovereign_plinth', 14, baseY, -12, {
      yaw: -0.35,
      ...overrides,
    }),
    makeMonument('monument-tempest-1', 'tempest_dragon_plinth', -14, baseY, 12, {
      yaw: 0.45,
      ...overrides,
    }),
    makeMonument('monument-nightlord-1', 'nightlord_eclipse_plinth', 14, baseY, 12, {
      yaw: -0.25,
      ...overrides,
    }),
  ];
}

function makeEightMonuments(baseY = 64.0): TrophyMonumentInstance[] {
  const entries: TrophyMonumentInstance[] = [];
  for (let i = 0; i < 8; i++) {
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    const angle = (i / 8) * Math.PI * 2;
    const radius = 18;
    entries.push(
      makeMonument(
        `monument-bench-${i}`,
        kind,
        Math.cos(angle) * radius,
        baseY,
        Math.sin(angle) * radius,
        {
          yaw: angle * 0.5,
          scale: 0.95 + (i % 3) * 0.05,
          claimed: i % 2 === 0,
          snapClaim: true,
        },
      ),
    );
  }
  return entries;
}

function stepToTime(
  view: TrophyMonumentsView,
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
}

function beginMotionTracking(root: THREE.Object3D): Map<THREE.Object3D, MotionTrack> {
  const tracks = new Map<THREE.Object3D, MotionTrack>();
  root.traverse((obj) => {
    if (obj === root || !isEffectivelyVisible(obj, root)) return;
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
    });
  });
  return tracks;
}

function sampleMotionTracking(
  root: THREE.Object3D,
  tracks: Map<THREE.Object3D, MotionTrack>,
): void {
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
  }
}

// ----------------------------------------------------------------------------
// 1. Static Source, 3D Craft, Zero Unnamed Meshes Across All 16 Slots & WebGL2 Shader Safety Audit
// ----------------------------------------------------------------------------

test('TrophyMonumentsView enforces zero BoxGeometry, zero AdditiveBlending, sRGB-to-linear decoding, horizontal top-cap rim attenuation, ZERO unnamed meshes/groups across all 16 slots, WebGL2 color-attribute safety, exact constants/kinds/specs, clamped HDR <= 1.8 across all 4 monuments, and vec3(1.8) shader clamps', () => {
  const src = fs.readFileSync(TROPHY_MONUMENTS_SRC, 'utf8');
  assert.equal(
    /\bBoxGeometry\b/.test(src),
    false,
    'src/render/trophyMonumentsView.ts must contain ZERO BoxGeometry',
  );
  assert.equal(
    /\bBoxBufferGeometry\b/.test(src),
    false,
    'src/render/trophyMonumentsView.ts must contain ZERO BoxBufferGeometry',
  );
  assert.equal(
    /\bAdditiveBlending\b/.test(src),
    false,
    'src/render/trophyMonumentsView.ts must contain ZERO AdditiveBlending',
  );
  assert.ok(
    /Math\.pow\s*\([^)]*,\s*2\.2\s*\)/.test(src),
    'src/render/trophyMonumentsView.ts must include sRGB-to-linear decoding via Math.pow(..., 2.2)',
  );
  assert.ok(
    /\bny\s*\*\s*ny\b/.test(src),
    'src/render/trophyMonumentsView.ts vertex baker must include horizontal top-cap rim attenuation (ny * ny)',
  );

  assert.equal(
    TROPHY_MONUMENTS_MAX_HDR,
    1.8,
    `TROPHY_MONUMENTS_MAX_HDR must be strictly 1.8 (got ${TROPHY_MONUMENTS_MAX_HDR})`,
  );
  assert.equal(
    TROPHY_MONUMENTS_PROXIMITY_RADIUS,
    9.0,
    `TROPHY_MONUMENTS_PROXIMITY_RADIUS must be strictly 9.0 (got ${TROPHY_MONUMENTS_PROXIMITY_RADIUS})`,
  );
  assert.equal(
    TROPHY_MONUMENTS_DEFAULT_POOL_SIZE,
    16,
    `TROPHY_MONUMENTS_DEFAULT_POOL_SIZE must be strictly 16 (got ${TROPHY_MONUMENTS_DEFAULT_POOL_SIZE})`,
  );
  assert.equal(
    TROPHY_MONUMENTS_TOP_CAP_MAX_LINEAR_LUMA,
    0.65,
    `TROPHY_MONUMENTS_TOP_CAP_MAX_LINEAR_LUMA must be strictly 0.65 (got ${TROPHY_MONUMENTS_TOP_CAP_MAX_LINEAR_LUMA})`,
  );
  assert.equal(
    TROPHY_MONUMENTS_MAX_VERT_COLOR,
    0.9,
    `TROPHY_MONUMENTS_MAX_VERT_COLOR must be strictly 0.9 (got ${TROPHY_MONUMENTS_MAX_VERT_COLOR})`,
  );

  assert.equal(
    TROPHY_MONUMENT_KINDS.length,
    EXPECTED_KINDS.length,
    `TROPHY_MONUMENT_KINDS must contain exactly ${EXPECTED_KINDS.length} trophy monument kinds`,
  );
  assert.deepEqual(
    [...TROPHY_MONUMENT_KINDS].sort(),
    [...EXPECTED_KINDS].sort(),
    'TROPHY_MONUMENT_KINDS must contain the exact 4 sculpted boss trophy monument kinds',
  );

  for (const kind of EXPECTED_KINDS) {
    const spec = TROPHY_MONUMENT_SPECS[kind];
    assert.ok(spec, `TROPHY_MONUMENT_SPECS.${kind} must be defined`);
    assert.equal(spec.kind, kind, `TROPHY_MONUMENT_SPECS.${kind}.kind must match key`);
    assert.ok(
      typeof spec.label === 'string' && spec.label.trim().length > 0,
      `TROPHY_MONUMENT_SPECS.${kind}.label must be a non-empty string`,
    );

    const specRec = spec as unknown as Record<string, unknown>;
    assert.ok(
      typeof specRec.footprintRadius === 'number' &&
        Number.isFinite(specRec.footprintRadius) &&
        specRec.footprintRadius > 0,
      `TROPHY_MONUMENT_SPECS.${kind}.footprintRadius must be finite > 0 (got ${String(specRec.footprintRadius)})`,
    );
    assert.ok(
      typeof specRec.maxHdr === 'number' &&
        Number.isFinite(specRec.maxHdr) &&
        specRec.maxHdr > 0 &&
        specRec.maxHdr <= MAX_PALETTE_HDR,
      `TROPHY_MONUMENT_SPECS.${kind}.maxHdr must be in (0, ${MAX_PALETTE_HDR}] (got ${String(specRec.maxHdr)})`,
    );

    const claimedHeightVal =
      typeof specRec.claimedHeight === 'number'
        ? specRec.claimedHeight
        : typeof specRec.approxHeight === 'number'
          ? specRec.approxHeight
          : undefined;
    assert.ok(
      typeof claimedHeightVal === 'number' &&
        Number.isFinite(claimedHeightVal) &&
        claimedHeightVal >= 2.8 &&
        claimedHeightVal <= 4.5,
      `TROPHY_MONUMENT_SPECS.${kind} height metadata must be finite in [2.8, 4.5] (got ${String(claimedHeightVal)})`,
    );
    if (typeof specRec.dormantHeight === 'number') {
      assert.ok(
        Number.isFinite(specRec.dormantHeight) &&
          specRec.dormantHeight >= 1.0 &&
          specRec.dormantHeight <= 2.1,
        `TROPHY_MONUMENT_SPECS.${kind}.dormantHeight must be finite in [1.0, 2.1] (got ${specRec.dormantHeight})`,
      );
    }
    if (typeof specRec.approxWidth === 'number') {
      assert.ok(
        Number.isFinite(specRec.approxWidth) && specRec.approxWidth > 0,
        `TROPHY_MONUMENT_SPECS.${kind}.approxWidth must be finite > 0`,
      );
    }
    if (typeof specRec.defaultScale === 'number') {
      assert.ok(
        Number.isFinite(specRec.defaultScale) && specRec.defaultScale > 0,
        `TROPHY_MONUMENT_SPECS.${kind}.defaultScale must be finite > 0`,
      );
    }
    for (const textKey of [
      'bossName',
      'bossTitle',
      'bossId',
      'relicName',
      'realmTheme',
      'biomeTheme',
      'sanctuaryTheme',
      'wingTheme',
      'theme',
    ] as const) {
      if (textKey in specRec && specRec[textKey] !== undefined) {
        assert.ok(
          typeof specRec[textKey] === 'string' && (specRec[textKey] as string).trim().length > 0,
          `TROPHY_MONUMENT_SPECS.${kind}.${textKey} must be a non-empty string`,
        );
      }
    }
  }

  const scene = new THREE.Scene();
  const view = new TrophyMonumentsView(scene);
  assert.equal(view.group.parent, scene, 'TrophyMonumentsView must mount its group into the supplied scene');
  if ('root' in view) {
    assert.equal(
      (view as { root?: THREE.Group }).root,
      view.group,
      'TrophyMonumentsView.root must alias TrophyMonumentsView.group',
    );
  }
  assert.equal(
    view.maxMonuments,
    TROPHY_MONUMENTS_DEFAULT_POOL_SIZE,
    `TrophyMonumentsView must allocate ${TROPHY_MONUMENTS_DEFAULT_POOL_SIZE} pool slots by default`,
  );

  // Mount ALL 4 monuments simultaneously claimed (claimed: true, snapClaim: true) via syncMonuments
  view.syncMonuments(makeAllFourMonuments(64.0, { claimed: true, snapClaim: true }), 1 / 60, 1.0);
  assert.equal(view.activeCount(), 4, 'all 4 boss trophy monuments must be active simultaneously');

  // Traverse EVERY THREE.Mesh and THREE.Group across the entire 16-slot view (active AND inactive slots)
  const stats = assertCraftStandards(view.group, 'TrophyMonumentsView(all-4-kinds@claimed=true)');
  assertAllTransformsFinite(view.group, 'TrophyMonumentsView(all-4-kinds@claimed=true)');

  assert.ok(
    stats.totalGroups >= 16,
    `expected structured named THREE.Group hierarchy across all 16 pool slots (got ${stats.totalGroups})`,
  );
  assert.ok(
    stats.totalMeshes >= 24,
    `expected richly sculpted multi-part boss trophy monuments with >= 24 meshes (got ${stats.totalMeshes})`,
  );
  assert.ok(
    stats.visibleMeshes >= 24,
    `expected >= 24 visible sculpted meshes across all 4 claimed trophy monuments (got ${stats.visibleMeshes})`,
  );
  assert.ok(
    stats.visibleVertices >= 1000,
    `expected rich sculpted vertex budget across all 4 boss trophy monuments (got ${stats.visibleVertices})`,
  );
  assert.ok(
    stats.visibleShaderMaterials >= 3,
    `expected >= 3 active ShaderMaterials across all 4 claimed monuments (got ${stats.visibleShaderMaterials})`,
  );

  view.dispose();
  assert.equal(view.group.parent, null, 'dispose() must detach group from scene');
});

// ----------------------------------------------------------------------------
// 2. Mandatory World-Space Top-Cap Linear Luminance (<= 0.655) & Max-Vert-Color (<= 0.905) Audit
// ----------------------------------------------------------------------------

test('All 4 TrophyMonumentsView monuments satisfy max-vert-color (<= 0.905) and WORLD-SPACE top-cap linear luminance guard (worldNormal.y > 0.5 => luma <= 0.655) across t = 0.0, 0.7, 1.5 and >= 50 world-upward vertices per monument', () => {
  const groundY = 64.0;
  const maxAllowedVertChannel = TROPHY_MONUMENTS_MAX_VERT_COLOR + MAX_VERT_COLOR_TOLERANCE;
  const maxAllowedLuma = TOP_CAP_MAX_LINEAR_LUMA + TOP_CAP_LUMA_TOLERANCE;
  const timestamps = [0.0, 0.7, 1.5] as const;
  const view = new TrophyMonumentsView();
  const normalMatrix = new THREE.Matrix3();
  const worldNormal = new THREE.Vector3();

  for (const kind of EXPECTED_KINDS) {
    view.clear();
    view.setMonument(
      makeMonument(`topcap-${kind}`, kind, 0, groundY, 0, {
        claimed: true,
        snapClaim: true,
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
// 3. Strict Flush Grounding (|minY - 64.0| <= 0.005) Across BOTH Dormant & Claimed States
// ----------------------------------------------------------------------------

test('All 4 TrophyMonumentsView monuments seat strictly flush on ground (|minY - 64.0| <= 0.005) in BOTH dormant (height in [1.05, 1.95]) and claimed (height in [2.90, 4.30], claimedMaxY > dormantMaxY + 1.00) states', () => {
  const groundY = 64.0;
  const view = new TrophyMonumentsView();

  for (const kind of EXPECTED_KINDS) {
    // State A: Unclaimed dormant memorial plinth
    view.clear();
    view.setMonument(
      makeMonument(`ground-dormant-${kind}`, kind, 0, groundY, 0, {
        claimed: false,
        snapClaim: true,
      }),
    );
    view.update(1 / 60, 0.2);
    view.group.updateMatrixWorld(true);
    assert.equal(view.activeCount(), 1, `${kind}@dormant: expected activeCount() === 1`);

    const dormantBounds = computeVisibleStructuralWorldBounds(view.group);
    assert.ok(
      dormantBounds.structuralMeshCount >= 1,
      `${kind}@dormant: expected >= 1 visible opaque structural mesh (got ${dormantBounds.structuralMeshCount})`,
    );
    assert.equal(
      dormantBounds.box.isEmpty(),
      false,
      `${kind}@dormant: structural bounding box must be non-empty`,
    );
    assert.ok(
      Number.isFinite(dormantBounds.box.min.x) &&
        Number.isFinite(dormantBounds.box.min.y) &&
        Number.isFinite(dormantBounds.box.min.z) &&
        Number.isFinite(dormantBounds.box.max.x) &&
        Number.isFinite(dormantBounds.box.max.y) &&
        Number.isFinite(dormantBounds.box.max.z),
      `${kind}@dormant: structural bounding box extents must be finite`,
    );

    const dormantMinYDelta = dormantBounds.box.min.y - groundY;
    const dormantHeight = dormantBounds.box.max.y - groundY;
    assert.ok(
      Math.abs(dormantMinYDelta) <= 0.005,
      `${kind}@dormant: plinth must seat flush on ground (|minY - ${groundY}| = ${Math.abs(dormantMinYDelta).toFixed(5)} > 0.005, relMinY=${dormantMinYDelta.toFixed(5)})`,
    );
    assert.ok(
      dormantHeight >= 1.05 && dormantHeight <= 1.95,
      `${kind}@dormant: dormant plinth height must be in [1.05, 1.95] (maxY - ${groundY} = ${dormantHeight.toFixed(4)})`,
    );
    assertCraftStandards(view.group, `grounding(${kind}@dormant)`);
    assertAllTransformsFinite(view.group, `grounding(${kind}@dormant)`);

    // State B: Claimed radiant trophy monument (also verify stability across t = 0.2 and t = 1.2)
    view.clear();
    view.setMonument(
      makeMonument(`ground-claimed-${kind}`, kind, 0, groundY, 0, {
        claimed: true,
        snapClaim: true,
      }),
    );

    let prevTime = 0.0;
    for (const targetTime of [0.2, 1.2] as const) {
      stepToTime(view, prevTime, targetTime);
      prevTime = targetTime;
      view.group.updateMatrixWorld(true);
      assert.equal(view.activeCount(), 1, `${kind}@claimed@t=${targetTime}: expected activeCount() === 1`);

      const claimedBounds = computeVisibleStructuralWorldBounds(view.group);
      assert.ok(
        claimedBounds.structuralMeshCount >= 1,
        `${kind}@claimed@t=${targetTime}: expected >= 1 visible opaque structural mesh (got ${claimedBounds.structuralMeshCount})`,
      );
      assert.equal(
        claimedBounds.box.isEmpty(),
        false,
        `${kind}@claimed@t=${targetTime}: structural bounding box must be non-empty`,
      );
      assert.ok(
        Number.isFinite(claimedBounds.box.min.x) &&
          Number.isFinite(claimedBounds.box.min.y) &&
          Number.isFinite(claimedBounds.box.min.z) &&
          Number.isFinite(claimedBounds.box.max.x) &&
          Number.isFinite(claimedBounds.box.max.y) &&
          Number.isFinite(claimedBounds.box.max.z),
        `${kind}@claimed@t=${targetTime}: structural bounding box extents must be finite`,
      );

      const claimedMinYDelta = claimedBounds.box.min.y - groundY;
      const claimedHeight = claimedBounds.box.max.y - groundY;
      assert.ok(
        Math.abs(claimedMinYDelta) <= 0.005,
        `${kind}@claimed@t=${targetTime}: monument must seat flush on ground (|minY - ${groundY}| = ${Math.abs(claimedMinYDelta).toFixed(5)} > 0.005, relMinY=${claimedMinYDelta.toFixed(5)})`,
      );
      assert.ok(
        claimedHeight >= 2.9 && claimedHeight <= 4.3,
        `${kind}@claimed@t=${targetTime}: claimed trophy height must be in [2.90, 4.30] (maxY - ${groundY} = ${claimedHeight.toFixed(4)})`,
      );
      assert.ok(
        claimedBounds.box.max.y > dormantBounds.box.max.y + 1.0,
        `${kind}@claimed@t=${targetTime}: claimed boss relic must rise dramatically above dormant plinth (claimedMaxY=${claimedBounds.box.max.y.toFixed(4)}, dormantMaxY=${dormantBounds.box.max.y.toFixed(4)}, delta=${(claimedBounds.box.max.y - dormantBounds.box.max.y).toFixed(4)} <= 1.00)`,
      );

      assertCraftStandards(view.group, `grounding(${kind}@claimed@t=${targetTime})`);
      assertAllTransformsFinite(view.group, `grounding(${kind}@claimed@t=${targetTime})`);
    }
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 4. `solar_seraph_plinth` & `glacial_sovereign_plinth` Live Trophy Animations
// ----------------------------------------------------------------------------

test('solar_seraph_plinth counter-rotates sunburst halo medallion (>= 2 rotating assemblies, rotDelta > 0.12) & advances Dawn-Crystal/halo uTime (<= 1.77 HDR), and glacial_sovereign_plinth animates floating hex frost-crown & orbiting frost motes (posDelta + rotDelta > 0.12, <= 1.77 HDR)', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(24.0, groundY, 0.0);

  // Part A: solar_seraph_plinth
  {
    const view = new TrophyMonumentsView();
    view.setMonument(
      makeMonument('anim-solar', 'solar_seraph_plinth', 0, groundY, 0, {
        claimed: true,
        snapClaim: true,
      }),
    );
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'solar_seraph_plinth@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_SOLAR_HDR + HDR_EPS,
      `solar_seraph_plinth@t=0.2 peak HDR must stay <= ${MAX_SOLAR_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `solar_seraph_plinth must expose >= 1 visible Dawn-Crystal/halo shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 16; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_SOLAR_HDR + HDR_EPS,
        `solar_seraph_plinth@step-${step} peak HDR must stay <= ${MAX_SOLAR_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `solar_seraph_plinth@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'solar_seraph_plinth shader count must remain consistent across t = 0.2 -> 1.0',
    );
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `solar_seraph_plinth Dawn-Crystal/halo shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
    }

    const rotatingAssemblies = [...tracks.values()].filter((tr) => tr.accRotAbsDelta > 0.02);
    const totalRotDelta = rotatingAssemblies.reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);

    assert.ok(
      rotatingAssemblies.length >= 2,
      `solar_seraph_plinth must have >= 2 continuously rotating sunburst halo medallion assemblies (got ${rotatingAssemblies.length})`,
    );
    assert.ok(
      totalRotDelta > 0.12,
      `solar_seraph_plinth sunburst halo rotDelta must exceed 0.12 across t = 0.2 -> 1.0 (got ${totalRotDelta.toFixed(5)})`,
    );

    // Verify counter-rotation / opposing angular velocity directions between rotating assemblies
    let minAxisDot = 1;
    for (let i = 0; i < rotatingAssemblies.length; i++) {
      const a = rotatingAssemblies[i];
      const lenA = Math.hypot(a.accRotSignedX, a.accRotSignedY, a.accRotSignedZ);
      if (lenA < 1e-5) continue;
      for (let j = i + 1; j < rotatingAssemblies.length; j++) {
        const b = rotatingAssemblies[j];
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
      minAxisDot < 0.2,
      `solar_seraph_plinth sunburst halo assemblies must counter-rotate or oppose axes rather than spinning in lockstep (minAxisDot=${minAxisDot.toFixed(4)})`,
    );

    assertCraftStandards(view.group, 'solar_seraph_plinth@t=1.0');
    view.dispose();
  }

  // Part B: glacial_sovereign_plinth
  {
    const view = new TrophyMonumentsView();
    view.setMonument(
      makeMonument('anim-glacial', 'glacial_sovereign_plinth', 0, groundY, 0, {
        claimed: true,
        snapClaim: true,
      }),
    );
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'glacial_sovereign_plinth@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_GLACIAL_HDR + HDR_EPS,
      `glacial_sovereign_plinth@t=0.2 peak HDR must stay <= ${MAX_GLACIAL_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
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
        currSnap.hdrPeakChannel <= MAX_GLACIAL_HDR + HDR_EPS,
        `glacial_sovereign_plinth@step-${step} peak HDR must stay <= ${MAX_GLACIAL_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `glacial_sovereign_plinth@step-${step}`);
      prevSnap = currSnap;
    }

    const snapB = prevSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'glacial_sovereign_plinth shader count must remain consistent across t = 0.2 -> 1.0',
    );
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `glacial_sovereign_plinth shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
    }

    const localPosDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accPosDelta, 0);
    const posDelta = Math.max(localPosDelta, worldPosDelta);
    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);

    assert.ok(
      posDelta + rotDelta > 0.12,
      `glacial_sovereign_plinth floating hex frost-crown & orbiting frost motes must rotate/float cleanly across t = 0.2 -> 1.0 (posDelta=${posDelta.toFixed(5)}, rotDelta=${rotDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'glacial_sovereign_plinth@t=1.0');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 5. `tempest_dragon_plinth` & `nightlord_eclipse_plinth` Live Trophy Animations
// ----------------------------------------------------------------------------

test('tempest_dragon_plinth animates bronze wind-vanes & Storm-Sphere/electric arc shader uTime (rotDelta + shaderTimeDelta > 0.15, <= 1.79 HDR), and nightlord_eclipse_plinth animates Dark-Sun sphere / eclipse corona shader uTime & orbiting ash-shard ring (rotDelta + shaderTimeDelta > 0.12, <= 1.79 HDR)', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(24.0, groundY, 0.0);

  // Part A: tempest_dragon_plinth
  {
    const view = new TrophyMonumentsView();
    view.setMonument(
      makeMonument('anim-tempest', 'tempest_dragon_plinth', 0, groundY, 0, {
        claimed: true,
        snapClaim: true,
      }),
    );
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'tempest_dragon_plinth@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_TEMPEST_HDR + HDR_EPS,
      `tempest_dragon_plinth@t=0.2 peak HDR must stay <= ${MAX_TEMPEST_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `tempest_dragon_plinth must expose >= 1 visible Storm-Sphere/electric arc shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 16; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_TEMPEST_HDR + HDR_EPS,
        `tempest_dragon_plinth@step-${step} peak HDR must stay <= ${MAX_TEMPEST_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `tempest_dragon_plinth@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'tempest_dragon_plinth shader count must remain consistent across t = 0.2 -> 1.0',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `tempest_dragon_plinth Storm-Sphere/electric arc shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);
    assert.ok(
      rotDelta > 0.02,
      `tempest_dragon_plinth bronze wind-vanes must rotate visibly across t = 0.2 -> 1.0 (rotDelta=${rotDelta.toFixed(5)})`,
    );
    assert.ok(
      rotDelta + shaderTimeDelta > 0.15,
      `tempest_dragon_plinth rotDelta + shaderTimeDelta must exceed 0.15 (rotDelta=${rotDelta.toFixed(5)}, shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'tempest_dragon_plinth@t=1.0');
    view.dispose();
  }

  // Part B: nightlord_eclipse_plinth
  {
    const view = new TrophyMonumentsView();
    view.setMonument(
      makeMonument('anim-nightlord', 'nightlord_eclipse_plinth', 0, groundY, 0, {
        claimed: true,
        snapClaim: true,
      }),
    );
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'nightlord_eclipse_plinth@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_NIGHTLORD_HDR + HDR_EPS,
      `nightlord_eclipse_plinth@t=0.2 peak HDR must stay <= ${MAX_NIGHTLORD_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `nightlord_eclipse_plinth must expose >= 1 visible Dark-Sun/eclipse corona shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 16; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_NIGHTLORD_HDR + HDR_EPS,
        `nightlord_eclipse_plinth@step-${step} peak HDR must stay <= ${MAX_NIGHTLORD_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `nightlord_eclipse_plinth@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'nightlord_eclipse_plinth shader count must remain consistent across t = 0.2 -> 1.0',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `nightlord_eclipse_plinth Dark-Sun/eclipse corona shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);
    const posDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accPosDelta, 0);
    assert.ok(
      rotDelta + posDelta > 0.02,
      `nightlord_eclipse_plinth orbiting ash-shard ring must animate visibly across t = 0.2 -> 1.0 (rotDelta=${rotDelta.toFixed(5)}, posDelta=${posDelta.toFixed(5)})`,
    );
    assert.ok(
      rotDelta + shaderTimeDelta > 0.12,
      `nightlord_eclipse_plinth rotDelta + shaderTimeDelta must exceed 0.12 (rotDelta=${rotDelta.toFixed(5)}, shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'nightlord_eclipse_plinth@t=1.0');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 6. Smooth `claimed: false -> true` Manifestation Ramp & `camPos` Proximity Boost
// ----------------------------------------------------------------------------

test('TrophyMonumentsView smoothly ramps claimed: false -> true monotonically via getClaimFactor(id) with trophy height & HDR brightness boost (claimedHdrSum > dormantHdrSum), and responds to camPos proximity (FAR 30m vs CLOSE 2m within 9.0m radius) within <= 1.805 HDR', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(30.0, groundY, 0.0);
  const closeCam = new THREE.Vector3(2.0, groundY, 0.0);

  // Part A: Smooth monotonic claimed: false -> true ramp without snapClaim
  {
    const id = 'claim-ramp-solar';
    const view = new TrophyMonumentsView();
    view.setMonument(
      makeMonument(id, 'solar_seraph_plinth', 0, groundY, 0, {
        claimed: false,
        snapClaim: true,
      }),
    );
    view.update(1 / 60, 0.1, farCam);
    assert.ok(
      view.getClaimFactor(id) < 0.01,
      `initial snapped dormant getClaimFactor must be ~0 (got ${view.getClaimFactor(id)})`,
    );
    const dormantHeight = computeVisibleStructuralWorldBounds(view.group).box.max.y - groundY;

    // Command claimed: true WITHOUT snapClaim -> must smoothly ramp monotonically from 0 toward 1
    view.setMonument(
      makeMonument(id, 'solar_seraph_plinth', 0, groundY, 0, {
        claimed: true,
      }),
    );

    let prevClaim = view.getClaimFactor(id);
    let sawIntermediate = false;
    const totalTicks = 120;

    for (let tick = 1; tick <= totalTicks; tick++) {
      view.update(1 / 60, 0.1 + tick * (1 / 60), farCam);
      const curClaim = view.getClaimFactor(id);
      assert.ok(
        Number.isFinite(curClaim) && curClaim >= 0 && curClaim <= 1,
        `tick ${tick}: getClaimFactor must remain finite in [0, 1] (got ${curClaim})`,
      );
      assert.ok(
        curClaim >= prevClaim - 1e-6,
        `tick ${tick}: claim manifestation ramp must be monotonically non-decreasing (${prevClaim.toFixed(5)} -> ${curClaim.toFixed(5)})`,
      );
      if (tick === 1) {
        assert.ok(
          curClaim > 0.0 && curClaim < 0.95,
          `tick 1: omitting snapClaim must ramp smoothly instead of teleporting to 1.0 (got ${curClaim.toFixed(5)})`,
        );
      }
      if (curClaim > 0.08 && curClaim < 0.92) {
        sawIntermediate = true;
      }

      const snap = captureVisibleSnapshot(view.group);
      assert.ok(
        snap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `tick ${tick}: claim ramp peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `claim-ramp-tick-${tick}`);
      prevClaim = curClaim;
    }

    assert.equal(
      sawIntermediate,
      true,
      'smooth claimed: false -> true ramp must pass through intermediate values in (0.08, 0.92)',
    );
    assert.ok(
      prevClaim > 0.85,
      `after ${totalTicks} ticks (2.0s), getClaimFactor must approach 1.0 (got ${prevClaim.toFixed(5)})`,
    );

    const manifestedHeight = computeVisibleStructuralWorldBounds(view.group).box.max.y - groundY;
    assert.ok(
      manifestedHeight > dormantHeight + 0.8,
      `manifesting trophy must increase visible structural height (dormant=${dormantHeight.toFixed(4)}, manifested=${manifestedHeight.toFixed(4)})`,
    );
    view.dispose();
  }

  // Part B: Phase-matched dormant vs claimed HDR brightness & trophy height comparison at identical timestamp
  {
    const dormantView = new TrophyMonumentsView();
    dormantView.setMonument(
      makeMonument('cmp-dormant', 'nightlord_eclipse_plinth', 0, groundY, 0, {
        claimed: false,
        snapClaim: true,
      }),
    );
    dormantView.update(1 / 60, 1.0, farCam);
    const dormantSnap = captureVisibleSnapshot(dormantView.group);
    const dormantBounds = computeVisibleStructuralWorldBounds(dormantView.group);
    assert.ok(
      dormantSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `dormant monument peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${dormantSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertCraftStandards(dormantView.group, 'nightlord_eclipse_plinth@dormant');
    dormantView.dispose();

    const claimedView = new TrophyMonumentsView();
    claimedView.setMonument(
      makeMonument('cmp-claimed', 'nightlord_eclipse_plinth', 0, groundY, 0, {
        claimed: true,
        snapClaim: true,
      }),
    );
    claimedView.update(1 / 60, 1.0, farCam);
    const claimedSnap = captureVisibleSnapshot(claimedView.group);
    const claimedBounds = computeVisibleStructuralWorldBounds(claimedView.group);
    assert.ok(
      claimedSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `claimed monument peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${claimedSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertCraftStandards(claimedView.group, 'nightlord_eclipse_plinth@claimed');
    claimedView.dispose();

    assert.ok(
      claimedSnap.hdrBrightnessSum > dormantSnap.hdrBrightnessSum + 0.02,
      `claimed monument must visibly boost HDR brightness over dormant plinth (dormant=${dormantSnap.hdrBrightnessSum.toFixed(4)}, claimed=${claimedSnap.hdrBrightnessSum.toFixed(4)})`,
    );
    assert.ok(
      claimedBounds.box.max.y > dormantBounds.box.max.y + 1.0,
      `claimed monument height must exceed dormant plinth by > 1.0m (dormantMaxY=${dormantBounds.box.max.y.toFixed(4)}, claimedMaxY=${claimedBounds.box.max.y.toFixed(4)})`,
    );
  }

  // Part C: camPos proximity boost (FAR camPos=30m vs CLOSE camPos=2m inside 9.0m radius)
  {
    const id = 'prox-boost-nightlord';

    const farView = new TrophyMonumentsView();
    farView.setMonument(
      makeMonument(id, 'nightlord_eclipse_plinth', 0, groundY, 0, {
        claimed: true,
        snapClaim: true,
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

    const closeView = new TrophyMonumentsView();
    closeView.setMonument(
      makeMonument(id, 'nightlord_eclipse_plinth', 0, groundY, 0, {
        claimed: true,
        snapClaim: true,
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
      `camPos proximity inside TROPHY_MONUMENTS_PROXIMITY_RADIUS (9.0m) must boost monument glow/presence (far=${farPresenceScore.toFixed(4)}, close=${closePresenceScore.toFixed(4)}, farHdr=${farSnap.hdrBrightnessSum.toFixed(4)}, closeHdr=${closeSnap.hdrBrightnessSum.toFixed(4)})`,
    );
  }
});

// ----------------------------------------------------------------------------
// 7. Zero-Allocation 16-Slot Pooling Capacity & Lifecycle Audit
// ----------------------------------------------------------------------------

test('TrophyMonumentsView allocates a 16-slot pool by default, mounts 16 simultaneous monuments, cleanly ignores a 17th, and handles setMonument/removeMonument/syncMonuments/clear lifecycle', () => {
  const scene = new THREE.Scene();
  const view = new TrophyMonumentsView(scene);
  const originCam = new THREE.Vector3(0, 64, 0);

  assert.equal(
    view.maxMonuments,
    16,
    `default TrophyMonumentsView pool size must be 16 (got ${view.maxMonuments})`,
  );
  assert.equal(view.activeCount(), 0, 'fresh TrophyMonumentsView must start with activeCount() === 0');
  assert.deepEqual(
    [...view.getActiveIds()],
    [],
    'fresh TrophyMonumentsView must start with empty getActiveIds()',
  );
  assert.equal(
    view.getClaimFactor('missing-monument'),
    0,
    'getClaimFactor for unknown id must safely return 0',
  );

  // Mount 16 simultaneous monuments filling the full default pool
  const fullPoolIds: string[] = [];
  for (let i = 0; i < 16; i++) {
    const id = `pool-monument-${String(i).padStart(2, '0')}`;
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    fullPoolIds.push(id);
    const added = view.setMonument(
      makeMonument(id, kind, (i % 4) * 10 - 15, 64.0, Math.floor(i / 4) * 10 - 15, {
        claimed: i % 2 === 0,
        snapClaim: true,
      }),
    );
    assert.equal(added, true, `mounting monument #${i + 1} within 16-slot capacity must return true`);
  }
  view.update(1 / 60, 0.5, originCam);

  assert.equal(view.activeCount(), 16, 'mounting 16 monuments must set activeCount() === 16');
  assert.equal(view.getActiveIds().length, 16, 'getActiveIds().length must be 16');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [...fullPoolIds].sort(),
    'getActiveIds() must contain all 16 mounted monument IDs',
  );
  assertAllTransformsFinite(view.group, '16-slot-full-pool');

  // 17th monument beyond capacity must be cleanly rejected / ignored without throwing
  let overflowResult = true;
  assert.doesNotThrow(() => {
    overflowResult = view.setMonument(
      makeMonument('pool-monument-overflow-17', 'nightlord_eclipse_plinth', 100, 64, 100),
    );
  }, 'mounting a 17th monument beyond 16-slot capacity must not throw');
  assert.equal(overflowResult, false, '17th overflow monument setMonument() must return false');
  assert.equal(view.activeCount(), 16, '17th monument must not inflate activeCount() beyond 16');
  assert.equal(view.getActiveIds().length, 16, '17th monument must not expand getActiveIds() beyond 16');
  assert.equal(
    view.getActiveIds().includes('pool-monument-overflow-17'),
    false,
    '17th overflow monument must not be inserted into active IDs',
  );

  // clear() resets activeCount() to 0, clears getActiveIds(), and hides all meshes
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  assert.deepEqual([...view.getActiveIds()], [], 'clear() must empty getActiveIds()');
  assert.equal(
    captureVisibleSnapshot(view.group).visibleMeshCount,
    0,
    'clear() must hide all monument meshes',
  );

  // setMonument upserts & kind-swaps (updating existing ID must not inflate activeCount())
  assert.equal(view.setMonument(makeMonument('m1', 'solar_seraph_plinth', -10, 64, 0)), true);
  assert.equal(view.activeCount(), 1, 'inserting m1 must set activeCount() === 1');
  assert.deepEqual([...view.getActiveIds()], ['m1'], 'getActiveIds() must contain m1');

  assert.equal(view.setMonument(makeMonument('m2', 'glacial_sovereign_plinth', 10, 64, 0)), true);
  assert.equal(view.activeCount(), 2, 'inserting m2 must set activeCount() === 2');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    ['m1', 'm2'],
    'getActiveIds() must contain m1 and m2',
  );

  assert.equal(
    view.setMonument(
      makeMonument('m1', 'solar_seraph_plinth', -12, 64, 4, {
        yaw: 1.1,
        scale: 1.08,
        claimed: true,
        snapClaim: true,
      }),
    ),
    true,
  );
  assert.equal(view.activeCount(), 2, 'upserting existing id m1 must not inflate activeCount()');

  assert.equal(
    view.setMonument(
      makeMonument('m1', 'tempest_dragon_plinth', -12, 64, 4, {
        yaw: 0.4,
        scale: 1.0,
        claimed: true,
        snapClaim: true,
      }),
    ),
    true,
  );
  assert.equal(view.activeCount(), 2, 'kind-swap on existing id m1 must keep activeCount() === 2');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    ['m1', 'm2'],
    'kind-swap on m1 must keep active IDs intact',
  );

  assert.equal(view.removeMonument('missing-id'), false, 'removing unknown id must safely return false');
  assert.equal(view.activeCount(), 2, 'removing unknown id must be a safe no-op');

  assert.equal(view.removeMonument('m1'), true, 'removeMonument(m1) must return true');
  assert.equal(view.activeCount(), 1, 'removeMonument(m1) must decrement activeCount() to 1');
  assert.deepEqual(
    [...view.getActiveIds()],
    ['m2'],
    'getActiveIds() after removeMonument(m1) must contain only m2',
  );

  assert.equal(view.removeMonument('m2'), true, 'removeMonument(m2) must return true');
  assert.equal(view.activeCount(), 0, 'removeMonument(m2) must decrement activeCount() to 0');
  assert.deepEqual([...view.getActiveIds()], [], 'getActiveIds() after removing all must be empty');

  // syncMonuments adds/drops/swaps entries cleanly and hides dropped slots
  const allFour = makeAllFourMonuments(64.0, { claimed: true, snapClaim: true });
  view.syncMonuments(allFour, 1 / 60, 0.5, originCam);
  assert.equal(view.activeCount(), 4, 'syncMonuments with 4 entries must set activeCount() === 4');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    allFour.map((m) => m.id).sort(),
    'getActiveIds() must match all 4 synced monuments',
  );
  const snapAllFour = captureVisibleSnapshot(view.group);
  assert.ok(snapAllFour.visibleMeshCount >= 24, 'all 4 synced boss trophy monuments must be visible');

  // Drop 2 monuments -> dropped slots must be hidden
  view.syncMonuments([allFour[0], allFour[2]], 1 / 60, 0.6, originCam);
  assert.equal(view.activeCount(), 2, 'syncMonuments dropping 2 entries must set activeCount() === 2');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [allFour[0].id, allFour[2].id].sort(),
    'getActiveIds() must reflect the 2 remaining monuments',
  );
  const snapTwo = captureVisibleSnapshot(view.group);
  assert.ok(
    snapTwo.visibleMeshCount < snapAllFour.visibleMeshCount,
    `dropped monument slots must be hidden (${snapTwo.visibleMeshCount} < ${snapAllFour.visibleMeshCount})`,
  );

  // Swap to a different set of 3 monuments (drop 2, add 3)
  view.syncMonuments(
    [
      allFour[1],
      allFour[3],
      makeMonument('extra-nightlord', 'nightlord_eclipse_plinth', 0, 64, -20, {
        yaw: 0.8,
        claimed: true,
        snapClaim: true,
      }),
    ],
    1 / 60,
    0.7,
    originCam,
  );
  assert.equal(view.activeCount(), 3, 'syncMonuments swap must set activeCount() === 3');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [allFour[1].id, allFour[3].id, 'extra-nightlord'].sort(),
    'getActiveIds() must match the swapped set of 3 monuments',
  );

  // clear() once more before dispose
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  assert.equal(
    captureVisibleSnapshot(view.group).visibleMeshCount,
    0,
    'clear() must hide all monument meshes',
  );

  view.dispose();
});

// ----------------------------------------------------------------------------
// 8. 120-Frame Performance Budget, Bad-Input Resilience & Idempotent dispose()
// ----------------------------------------------------------------------------

test('TrophyMonumentsView meets 120-frame budget across 8 active monuments (< 300ms), resists bad inputs with clean recovery, and disposes idempotently', () => {
  const scene = new THREE.Scene();
  const view = new TrophyMonumentsView(scene);
  const camPos = new THREE.Vector3(0, 64, 0);

  const eightMonuments = makeEightMonuments(64.0);
  view.syncMonuments(eightMonuments, 1 / 60, 1.0, camPos);
  assert.equal(view.activeCount(), 8, 'all 8 benchmark monuments must be active');

  // Warm up 5 frames
  for (let i = 0; i < 5; i++) {
    camPos.set(Math.sin(i) * 14, 64, Math.cos(i) * 14);
    view.update(1 / 60, 1.0 + i * (1 / 60), camPos);
  }

  // 120-frame zero-hitch budget across 8 active boss trophy monuments
  const t0 = performance.now();
  for (let frame = 0; frame < 120; frame++) {
    const t = 2.0 + frame * (1 / 60);
    camPos.set(Math.sin(t) * 18, 64, Math.cos(t) * 16);
    view.update(1 / 60, t, camPos);
  }
  const elapsedMs = performance.now() - t0;
  assert.ok(
    elapsedMs < 300,
    `120-frame TrophyMonumentsView budget (8 active monuments) exceeded: total=${elapsedMs.toFixed(2)}ms (limit < 300ms)`,
  );
  assertAllTransformsFinite(view.group, '120-frame-benchmark');
  assertCraftStandards(view.group, '120-frame-benchmark');

  // NaN / Infinity / negative / huge dt, timeSec, coords, yaw, scale, claimProgress, camPos & unknown kind resilience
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
    for (const m of eightMonuments) {
      const cf = view.getClaimFactor(m.id);
      assert.ok(
        Number.isFinite(cf) && cf >= 0 && cf <= 1,
        `bad update #${i}: getClaimFactor(${m.id}) must remain finite in [0, 1] (got ${cf})`,
      );
    }
  }

  const badEntries: TrophyMonumentInstance[] = [
    makeMonument(
      'bad-coords',
      'solar_seraph_plinth',
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
    ),
    makeMonument('bad-yaw-scale', 'glacial_sovereign_plinth', 0, 64, 0, {
      yaw: Number.NaN,
      scale: Number.POSITIVE_INFINITY,
    }),
    makeMonument('bad-scale-neg', 'tempest_dragon_plinth', 0, 64, 0, {
      yaw: Number.POSITIVE_INFINITY,
      scale: -3.5,
    }),
    makeMonument('bad-scale-zero', 'nightlord_eclipse_plinth', 0, 64, 0, { scale: 0 }),
    makeMonument('bad-scale-huge', 'nightlord_eclipse_plinth', 0, 64, 0, { scale: 1e9 }),
    makeMonument('bad-claim-nan', 'solar_seraph_plinth', 0, 64, 0, {
      claimProgress: Number.NaN,
      snapClaim: true,
    }),
    makeMonument('bad-claim-inf', 'glacial_sovereign_plinth', 0, 64, 0, {
      claimProgress: Number.POSITIVE_INFINITY,
      snapClaim: true,
    }),
    makeMonument('bad-claim-neginf', 'tempest_dragon_plinth', 0, 64, 0, {
      claimProgress: Number.NEGATIVE_INFINITY,
      snapClaim: true,
    }),
    makeMonument('bad-claim-neg', 'nightlord_eclipse_plinth', 0, 64, 0, {
      claimProgress: -4.2,
      snapClaim: true,
    }),
    makeMonument('bad-claim-huge', 'glacial_sovereign_plinth', 0, 64, 0, {
      claimProgress: 1e6,
      snapClaim: true,
    }),
    makeMonument('bad-kind', 'unknown_trophy_monument' as unknown as TrophyMonumentKind, 0, 64, 0),
  ];

  const badCamPos = new THREE.Vector3(
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  );
  for (const entry of badEntries) {
    assert.doesNotThrow(() => view.setMonument(entry), `setMonument(${entry.id}) must not throw`);
    assert.doesNotThrow(
      () => view.update(1 / 60, 5.5, badCamPos),
      `update after setMonument(${entry.id}) must not throw`,
    );
    assertAllTransformsFinite(view.group, `bad entry ${entry.id}`);
  }

  assert.doesNotThrow(
    () => view.syncMonuments(badEntries, Number.NaN, Number.POSITIVE_INFINITY, badCamPos),
    'syncMonuments with bad entries and bad dt/timeSec/camPos must not throw',
  );
  assertAllTransformsFinite(view.group, 'bad syncMonuments');

  // Post-bad-input recovery
  camPos.set(0, 64, 0);
  view.syncMonuments(eightMonuments, 1 / 60, 6.0, camPos);
  assert.equal(
    view.activeCount(),
    8,
    'view must recover cleanly to 8 active monuments after NaN/bad inputs',
  );
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    eightMonuments.map((m) => m.id).sort(),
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
    () => view.setMonument(eightMonuments[0]),
    'setMonument() after dispose() must be a safe no-op',
  );
  assert.doesNotThrow(
    () => view.removeMonument(eightMonuments[0].id),
    'removeMonument() after dispose() must be a safe no-op',
  );
  assert.doesNotThrow(
    () => view.syncMonuments(eightMonuments, 1 / 60, 7.0, camPos),
    'syncMonuments() after dispose() must be a safe no-op',
  );
  assert.doesNotThrow(
    () => view.update(1 / 60, 7.1, camPos),
    'update() after dispose() must be a safe no-op',
  );
  assert.equal(
    view.getClaimFactor(eightMonuments[0].id),
    0,
    'getClaimFactor() after dispose() must safely return 0',
  );
  assert.equal(view.activeCount(), 0, 'post-dispose calls must keep activeCount() === 0');
  assert.deepEqual(
    [...view.getActiveIds()],
    [],
    'post-dispose calls must keep getActiveIds() empty',
  );
  assert.equal(view.group.parent, null, 'post-dispose calls must not re-attach group to scene');
});
