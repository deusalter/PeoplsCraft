// Unit & Craft Audit tests for Sculpted 3D Guild Artisan Workshops
// (`GuildWorkshopsView`) — Milestone A27: verifies strict zero-BoxGeometry, zero-AdditiveBlending
// (NormalBlending only including every ShaderMaterial), sRGB-to-linear decoding
// (Math.pow(..., 2.2)), horizontal top-cap rim attenuation (ny * ny), ZERO unnamed THREE.Mesh or
// THREE.Group objects across ALL 24 pool slots, WebGL2 ShaderMaterial `color` attribute guard
// (`vertexColors === true` paired with matching `geometry.attributes.color`), clamped HDR
// (GUILD_WORKSHOPS_MAX_HDR === 1.8, effective vertexColor*materialColor <= 1.85, material colors,
// emissive*emissiveIntensity & shader Color uniforms <= 1.805, fragment shader vec3(1.8) +
// min/clamp), GUILD_WORKSHOPS_PROXIMITY_RADIUS === 9.0, GUILD_WORKSHOPS_DEFAULT_POOL_SIZE === 24,
// GUILD_WORKSHOPS_TOP_CAP_MAX_LINEAR_LUMA === 0.65, GUILD_WORKSHOPS_MAX_VERT_COLOR === 0.9, exact
// 4 GUILD_WORKSHOP_KINDS (`runesmith_hearth_forge`, `alchemist_distillery_bench`,
// `starweaver_loom_frame`, `void_transmuter_caldera`) & complete GUILD_WORKSHOP_SPECS metadata,
// mandatory WORLD-SPACE top-cap linear luminance (<= 0.65 + 0.005) & max-vert-color
// (<= 0.90 + 0.005) guard across 3 distinct animation timestamps (t = 0.0, 0.7, 1.5) and >= 50
// world-upward-facing vertices per workshop, strict flush grounding (|minY - 64.0| <= 0.005) &
// workshop proportions (maxY - 64.0 in [2.25, 4.10], horizontal span in [2.20, 4.20]) at BOTH
// t = 0.2 and t = 1.4, live animations for `runesmith_hearth_forge` (bellows pump rotDelta > 0.05
// & coal-ember trough shader uTime <= 1.77 HDR), `alchemist_distillery_bench` (translucent
// NormalBlending alembic glass transparent: true, depthWrite: false, spirit-burner flame / vapor
// bubbles & shader uTime motion + shaderTimeDelta > 0.08 <= 1.77 HDR), `starweaver_loom_frame`
// (rotating spindle rotDelta > 0.15, gliding shuttle posDelta > 0.04, vertex-animated star-silk
// tapestry ShaderMaterial with uTime + sin/cos, NormalBlending <= 1.77 HDR),
// `void_transmuter_caldera` (>= 2 counter-rotating astrolabe ring assemblies rotDelta > 0.15,
// churning void pool shader uTime <= 1.79 HDR), smooth monotonic `active: false -> true` ramp via
// `getWorkIntensity(id)` with HDR brightness boost (`activeHdrSum > idleHdrSum`, <= 1.805 HDR) &
// `camPos` proximity boost (FAR 30m vs CLOSE 2m within 9.0m radius), zero-allocation 24-slot
// pooling capacity & lifecycle (`maxWorkshops === 24`, 24 simultaneous workshops, 25th cleanly
// ignored, `setWorkshop`/`removeWorkshop`/`syncWorkshops`/`clear`), 120-frame performance budget
// across 8 active workshops (< 300ms), NaN/Infinity/negative/huge bad-input resilience & clean
// recovery, and idempotent `dispose()`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import {
  GUILD_WORKSHOP_KINDS,
  GUILD_WORKSHOP_SPECS,
  GUILD_WORKSHOPS_DEFAULT_POOL_SIZE,
  GUILD_WORKSHOPS_MAX_HDR,
  GUILD_WORKSHOPS_MAX_VERT_COLOR,
  GUILD_WORKSHOPS_PROXIMITY_RADIUS,
  GUILD_WORKSHOPS_TOP_CAP_MAX_LINEAR_LUMA,
  GuildWorkshopsView,
  type GuildWorkshopInstance,
  type GuildWorkshopKind,
} from '../../src/render/guildWorkshopsView';

const GUILD_WORKSHOPS_SRC = path.resolve(process.cwd(), 'src/render/guildWorkshopsView.ts');
const MAX_EFFECTIVE_HDR = 1.85;
const MAX_HDR_UNIFORM = 1.805;
const MAX_PALETTE_HDR = 1.8;
const MAX_FORGE_HDR = 1.77;
const MAX_ALCHEMY_HDR = 1.77;
const MAX_LOOM_HDR = 1.77;
const MAX_CALDERA_HDR = 1.79;
const TOP_CAP_MAX_LINEAR_LUMA = 0.65;
const TOP_CAP_LUMA_TOLERANCE = 0.005;
const MAX_VERT_COLOR_TOLERANCE = 0.005;
const HDR_EPS = 1e-4;

const EXPECTED_KINDS: readonly GuildWorkshopKind[] = [
  'runesmith_hearth_forge',
  'alchemist_distillery_bench',
  'starweaver_loom_frame',
  'void_transmuter_caldera',
];

function makeWorkshop(
  id: string,
  kind: GuildWorkshopKind,
  x: number,
  y: number,
  z: number,
  overrides: Partial<GuildWorkshopInstance> = {},
): GuildWorkshopInstance {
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

function makeAllFourWorkshops(
  baseY = 64.0,
  overrides: Partial<GuildWorkshopInstance> = {},
): GuildWorkshopInstance[] {
  return [
    makeWorkshop('workshop-forge-1', 'runesmith_hearth_forge', -14, baseY, -12, {
      yaw: 0.2,
      ...overrides,
    }),
    makeWorkshop('workshop-alchemy-1', 'alchemist_distillery_bench', 14, baseY, -12, {
      yaw: -0.35,
      ...overrides,
    }),
    makeWorkshop('workshop-loom-1', 'starweaver_loom_frame', -14, baseY, 12, {
      yaw: 0.45,
      ...overrides,
    }),
    makeWorkshop('workshop-caldera-1', 'void_transmuter_caldera', 14, baseY, 12, {
      yaw: -0.25,
      ...overrides,
    }),
  ];
}

function makeEightWorkshops(baseY = 64.0): GuildWorkshopInstance[] {
  const entries: GuildWorkshopInstance[] = [];
  for (let i = 0; i < 8; i++) {
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    const angle = (i / 8) * Math.PI * 2;
    const radius = 18;
    entries.push(
      makeWorkshop(
        `workshop-bench-${i}`,
        kind,
        Math.cos(angle) * radius,
        baseY,
        Math.sin(angle) * radius,
        {
          yaw: angle * 0.5,
          scale: 0.95 + (i % 3) * 0.05,
          active: i % 2 === 0,
          snapIntensity: true,
        },
      ),
    );
  }
  return entries;
}

function stepToTime(
  view: GuildWorkshopsView,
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

function angularL1Diff(a: readonly number[], b: readonly number[]): number {
  const n = Math.min(a.length, b.length);
  let sum = Math.abs(a.length - b.length);
  for (let i = 0; i < n; i++) {
    sum += Math.abs(angularDelta(a[i], b[i]));
  }
  return sum;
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
  rotSamples: Array<[number, number, number]>;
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
      rotSamples: [[obj.rotation.x, obj.rotation.y, obj.rotation.z]],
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
    tr.rotSamples.push([obj.rotation.x, obj.rotation.y, obj.rotation.z]);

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
// 1. Static Source, 3D Craft, Zero Unnamed Meshes & WebGL2 Shader Safety Audit
// ----------------------------------------------------------------------------

test('GuildWorkshopsView enforces zero BoxGeometry, zero AdditiveBlending, sRGB-to-linear decoding, horizontal top-cap rim attenuation, ZERO unnamed meshes/groups across all 24 slots, WebGL2 color-attribute safety, exact constants/kinds/specs, clamped HDR <= 1.8 across all 4 workshops, and vec3(1.8) shader clamps', () => {
  const src = fs.readFileSync(GUILD_WORKSHOPS_SRC, 'utf8');
  assert.equal(
    /\bBoxGeometry\b/.test(src),
    false,
    'src/render/guildWorkshopsView.ts must contain ZERO BoxGeometry',
  );
  assert.equal(
    /\bBoxBufferGeometry\b/.test(src),
    false,
    'src/render/guildWorkshopsView.ts must contain ZERO BoxBufferGeometry',
  );
  assert.equal(
    /\bAdditiveBlending\b/.test(src),
    false,
    'src/render/guildWorkshopsView.ts must contain ZERO AdditiveBlending',
  );
  assert.ok(
    /Math\.pow\s*\([^)]*,\s*2\.2\s*\)/.test(src),
    'src/render/guildWorkshopsView.ts must include sRGB-to-linear decoding via Math.pow(..., 2.2)',
  );
  assert.ok(
    /\bny\s*\*\s*ny\b/.test(src),
    'src/render/guildWorkshopsView.ts vertex baker must include horizontal top-cap rim attenuation (ny * ny)',
  );

  assert.equal(
    GUILD_WORKSHOPS_MAX_HDR,
    1.8,
    `GUILD_WORKSHOPS_MAX_HDR must be strictly 1.8 (got ${GUILD_WORKSHOPS_MAX_HDR})`,
  );
  assert.equal(
    GUILD_WORKSHOPS_PROXIMITY_RADIUS,
    9.0,
    `GUILD_WORKSHOPS_PROXIMITY_RADIUS must be strictly 9.0 (got ${GUILD_WORKSHOPS_PROXIMITY_RADIUS})`,
  );
  assert.equal(
    GUILD_WORKSHOPS_DEFAULT_POOL_SIZE,
    24,
    `GUILD_WORKSHOPS_DEFAULT_POOL_SIZE must be strictly 24 (got ${GUILD_WORKSHOPS_DEFAULT_POOL_SIZE})`,
  );
  assert.equal(
    GUILD_WORKSHOPS_TOP_CAP_MAX_LINEAR_LUMA,
    0.65,
    `GUILD_WORKSHOPS_TOP_CAP_MAX_LINEAR_LUMA must be strictly 0.65 (got ${GUILD_WORKSHOPS_TOP_CAP_MAX_LINEAR_LUMA})`,
  );
  assert.equal(
    GUILD_WORKSHOPS_MAX_VERT_COLOR,
    0.9,
    `GUILD_WORKSHOPS_MAX_VERT_COLOR must be strictly 0.9 (got ${GUILD_WORKSHOPS_MAX_VERT_COLOR})`,
  );

  assert.equal(
    GUILD_WORKSHOP_KINDS.length,
    EXPECTED_KINDS.length,
    `GUILD_WORKSHOP_KINDS must contain exactly ${EXPECTED_KINDS.length} guild workshop kinds`,
  );
  assert.deepEqual(
    [...GUILD_WORKSHOP_KINDS].sort(),
    [...EXPECTED_KINDS].sort(),
    'GUILD_WORKSHOP_KINDS must contain the exact 4 sculpted guild workshop kinds',
  );

  for (const kind of EXPECTED_KINDS) {
    const spec = GUILD_WORKSHOP_SPECS[kind];
    assert.ok(spec, `GUILD_WORKSHOP_SPECS.${kind} must be defined`);
    assert.equal(spec.kind, kind, `GUILD_WORKSHOP_SPECS.${kind}.kind must match key`);
    assert.ok(
      typeof spec.label === 'string' && spec.label.trim().length > 0,
      `GUILD_WORKSHOP_SPECS.${kind}.label must be a non-empty string`,
    );
    assert.ok(
      Number.isFinite(spec.footprintRadius) && spec.footprintRadius > 0,
      `GUILD_WORKSHOP_SPECS.${kind}.footprintRadius must be > 0 (got ${spec.footprintRadius})`,
    );
    assert.ok(
      Number.isFinite(spec.approxHeight) && spec.approxHeight >= 2.0 && spec.approxHeight <= 4.5,
      `GUILD_WORKSHOP_SPECS.${kind}.approxHeight must be in [2.0, 4.5] (got ${spec.approxHeight})`,
    );
    assert.ok(
      Number.isFinite(spec.maxHdr) && spec.maxHdr > 0 && spec.maxHdr <= MAX_PALETTE_HDR,
      `GUILD_WORKSHOP_SPECS.${kind}.maxHdr must be in (0, ${MAX_PALETTE_HDR}] (got ${spec.maxHdr})`,
    );
    const specRec = spec as unknown as Record<string, unknown>;
    if (typeof specRec.approxWidth === 'number') {
      assert.ok(
        Number.isFinite(specRec.approxWidth) && specRec.approxWidth > 0,
        `GUILD_WORKSHOP_SPECS.${kind}.approxWidth must be finite > 0`,
      );
    }
    if (typeof specRec.defaultScale === 'number') {
      assert.ok(
        Number.isFinite(specRec.defaultScale) && specRec.defaultScale > 0,
        `GUILD_WORKSHOP_SPECS.${kind}.defaultScale must be finite > 0`,
      );
    }
    for (const textKey of [
      'realmTheme',
      'biomeTheme',
      'biome',
      'craftRole',
      'guildDiscipline',
      'discipline',
      'workshopRole',
      'theme',
    ] as const) {
      if (textKey in specRec && specRec[textKey] !== undefined) {
        assert.ok(
          typeof specRec[textKey] === 'string' && (specRec[textKey] as string).trim().length > 0,
          `GUILD_WORKSHOP_SPECS.${kind}.${textKey} must be a non-empty string`,
        );
      }
    }
  }

  const scene = new THREE.Scene();
  const view = new GuildWorkshopsView(scene);
  assert.equal(view.group.parent, scene, 'GuildWorkshopsView must mount its group into the supplied scene');
  if ('root' in view) {
    assert.equal(
      (view as { root?: THREE.Group }).root,
      view.group,
      'GuildWorkshopsView.root must alias GuildWorkshopsView.group',
    );
  }
  assert.equal(
    view.maxWorkshops,
    GUILD_WORKSHOPS_DEFAULT_POOL_SIZE,
    `GuildWorkshopsView must allocate ${GUILD_WORKSHOPS_DEFAULT_POOL_SIZE} pool slots by default`,
  );

  // Mount ALL 4 workshops simultaneously active (active: true, snapIntensity: true) via syncWorkshops
  view.syncWorkshops(makeAllFourWorkshops(64.0, { active: true, snapIntensity: true }), 1 / 60, 1.0);
  assert.equal(view.activeCount(), 4, 'all 4 guild workshops must be active simultaneously');

  // Traverse EVERY THREE.Mesh and THREE.Group across the entire 24-slot view (active AND inactive slots)
  const stats = assertCraftStandards(view.group, 'GuildWorkshopsView(all-4-kinds@active=true)');
  assertAllTransformsFinite(view.group, 'GuildWorkshopsView(all-4-kinds@active=true)');

  assert.ok(
    stats.totalGroups >= 24,
    `expected structured named THREE.Group hierarchy across all 24 pool slots (got ${stats.totalGroups})`,
  );
  assert.ok(
    stats.totalMeshes >= 24,
    `expected richly sculpted multi-part guild workshops with >= 24 meshes (got ${stats.totalMeshes})`,
  );
  assert.ok(
    stats.visibleMeshes >= 24,
    `expected >= 24 visible sculpted meshes across all 4 guild workshops (got ${stats.visibleMeshes})`,
  );
  assert.ok(
    stats.visibleVertices >= 1000,
    `expected rich sculpted vertex budget across all 4 guild workshops (got ${stats.visibleVertices})`,
  );
  assert.ok(
    stats.visibleShaderMaterials >= 3,
    `expected >= 3 active ShaderMaterials across all 4 active workshops (got ${stats.visibleShaderMaterials})`,
  );

  view.dispose();
  assert.equal(view.group.parent, null, 'dispose() must detach group from scene');
});

// ----------------------------------------------------------------------------
// 2. Mandatory World-Space Top-Cap Linear Luminance (<= 0.65) & Max-Vert-Color (<= 0.90) Guard Audit
// ----------------------------------------------------------------------------

test('All 4 GuildWorkshopsView workshops satisfy max-vert-color (<= 0.905) and WORLD-SPACE top-cap linear luminance guard (worldNormal.y > 0.5 => luma <= 0.655) across t = 0.0, 0.7, 1.5 and >= 50 world-upward vertices per workshop', () => {
  const groundY = 64.0;
  const maxAllowedVertChannel = GUILD_WORKSHOPS_MAX_VERT_COLOR + MAX_VERT_COLOR_TOLERANCE;
  const maxAllowedLuma = TOP_CAP_MAX_LINEAR_LUMA + TOP_CAP_LUMA_TOLERANCE;
  const timestamps = [0.0, 0.7, 1.5] as const;
  const view = new GuildWorkshopsView();
  const normalMatrix = new THREE.Matrix3();
  const worldNormal = new THREE.Vector3();

  for (const kind of EXPECTED_KINDS) {
    view.clear();
    view.setWorkshop(
      makeWorkshop(`topcap-${kind}`, kind, 0, groundY, 0, {
        active: true,
        snapIntensity: true,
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
// 3. Strict Flush Grounding (|minY - 64.0| <= 0.005) Across Multiple Frames & Proportions
// ----------------------------------------------------------------------------

test('All 4 GuildWorkshopsView workshops seat strictly flush on ground (|minY - 64.0| <= 0.005) with height in [2.25, 4.10] and horizontal span in [2.20, 4.20] at BOTH t = 0.2 and t = 1.4', () => {
  const groundY = 64.0;
  const view = new GuildWorkshopsView();
  const timestamps = [0.2, 1.4] as const;

  for (const kind of EXPECTED_KINDS) {
    view.clear();
    view.setWorkshop(
      makeWorkshop(`ground-${kind}`, kind, 0, groundY, 0, {
        active: true,
        snapIntensity: true,
      }),
    );

    let prevTime = 0.0;
    for (const targetTime of timestamps) {
      stepToTime(view, prevTime, targetTime);
      prevTime = targetTime;
      view.group.updateMatrixWorld(true);
      assert.equal(view.activeCount(), 1, `${kind}@t=${targetTime}: expected activeCount() === 1`);

      const bounds = computeVisibleStructuralWorldBounds(view.group);
      assert.ok(
        bounds.structuralMeshCount >= 1,
        `${kind}@t=${targetTime}: expected >= 1 visible opaque structural mesh (got ${bounds.structuralMeshCount})`,
      );
      assert.equal(
        bounds.box.isEmpty(),
        false,
        `${kind}@t=${targetTime}: structural bounding box must be non-empty`,
      );
      assert.ok(
        Number.isFinite(bounds.box.min.x) &&
          Number.isFinite(bounds.box.min.y) &&
          Number.isFinite(bounds.box.min.z) &&
          Number.isFinite(bounds.box.max.x) &&
          Number.isFinite(bounds.box.max.y) &&
          Number.isFinite(bounds.box.max.z),
        `${kind}@t=${targetTime}: structural bounding box extents must be finite`,
      );

      const relMinY = bounds.box.min.y - groundY;
      const relMaxY = bounds.box.max.y - groundY;
      const spanX = bounds.box.max.x - bounds.box.min.x;
      const spanZ = bounds.box.max.z - bounds.box.min.z;
      const maxHorizSpan = Math.max(spanX, spanZ);

      assert.ok(
        Math.abs(relMinY) <= 0.005,
        `${kind}@t=${targetTime}: workshop must seat flush on ground (|minY - ${groundY}| = ${Math.abs(relMinY).toFixed(5)} > 0.005, relMinY=${relMinY.toFixed(5)})`,
      );
      assert.ok(
        relMaxY >= 2.25 && relMaxY <= 4.1,
        `${kind}@t=${targetTime}: workshop height must be in [2.25, 4.10] (maxY - ${groundY} = ${relMaxY.toFixed(4)})`,
      );
      assert.ok(
        maxHorizSpan >= 2.2 && maxHorizSpan <= 4.2 && spanX <= 4.2 && spanZ <= 4.2,
        `${kind}@t=${targetTime}: horizontal span must be in [2.20, 4.20] (spanX=${spanX.toFixed(4)}, spanZ=${spanZ.toFixed(4)}, maxSpan=${maxHorizSpan.toFixed(4)})`,
      );

      assertCraftStandards(view.group, `grounding(${kind}@t=${targetTime})`);
      assertAllTransformsFinite(view.group, `grounding(${kind}@t=${targetTime})`);
    }
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 4. `runesmith_hearth_forge` & `alchemist_distillery_bench` Live Animations
// ----------------------------------------------------------------------------

test('runesmith_hearth_forge pumps articulated bellows (rotDelta > 0.05) & advances coal-ember trough shader uTime (<= 1.77 HDR), and alchemist_distillery_bench renders translucent NormalBlending alembic glass & animates spirit-burner flame / vapor bubbles + shader uTime (motion + shaderTimeDelta > 0.08, <= 1.77 HDR)', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(24.0, groundY, 0.0);

  // Part A: runesmith_hearth_forge
  {
    const view = new GuildWorkshopsView();
    view.setWorkshop(
      makeWorkshop('anim-forge', 'runesmith_hearth_forge', 0, groundY, 0, {
        active: true,
        snapIntensity: true,
      }),
    );
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'runesmith_hearth_forge@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_FORGE_HDR + HDR_EPS,
      `runesmith_hearth_forge@t=0.2 peak HDR must stay <= ${MAX_FORGE_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `runesmith_hearth_forge must expose >= 1 visible coal-ember trough shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 16; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_FORGE_HDR + HDR_EPS,
        `runesmith_hearth_forge@step-${step} peak HDR must stay <= ${MAX_FORGE_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `runesmith_hearth_forge@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'runesmith_hearth_forge shader count must remain consistent across t = 0.2 -> 1.0',
    );
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `runesmith_hearth_forge coal-ember trough shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
    }

    const allRotating = [...tracks.values()].filter((tr) => tr.accRotAbsDelta > 0.002);
    const namedBellows = allRotating.filter((tr) => /bellow|pump|lever|paddle/i.test(tr.obj.name));
    const bellowsTargets = namedBellows.length > 0 ? namedBellows : allRotating;
    const bellowsRotDelta = bellowsTargets.reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);

    assert.ok(
      bellowsTargets.length >= 1 && bellowsRotDelta > 0.05,
      `runesmith_hearth_forge articulated bellows must pump visibly across t = 0.2 -> 1.0 (rotDelta=${bellowsRotDelta.toFixed(5)}, named=${namedBellows.length}, totalRotating=${allRotating.length})`,
    );

    assertCraftStandards(view.group, 'runesmith_hearth_forge@t=1.0');
    view.dispose();
  }

  // Part B: alchemist_distillery_bench
  {
    const view = new GuildWorkshopsView();
    view.setWorkshop(
      makeWorkshop('anim-alchemy', 'alchemist_distillery_bench', 0, groundY, 0, {
        active: true,
        snapIntensity: true,
      }),
    );
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'alchemist_distillery_bench@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_ALCHEMY_HDR + HDR_EPS,
      `alchemist_distillery_bench@t=0.2 peak HDR must stay <= ${MAX_ALCHEMY_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );

    // Verify translucent NormalBlending alembic glass (transparent: true, depthWrite: false)
    const alembicGlassMeshes: string[] = [];
    view.group.traverse((obj: THREE.Object3D) => {
      if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, view.group)) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (mat.transparent === true && mat.depthWrite === false) {
          assert.equal(
            mat.blending,
            THREE.NormalBlending,
            `alchemist_distillery_bench (${obj.name}): translucent glass/effect must use NormalBlending`,
          );
          const isGlassCandidate =
            !(mat instanceof THREE.ShaderMaterial) ||
            /glass|alembic|flask|retort|vessel|vial|coil|condenser|beaker/i.test(obj.name);
          if (isGlassCandidate) {
            alembicGlassMeshes.push(obj.name);
          }
        }
      }
    });
    assert.ok(
      alembicGlassMeshes.length >= 1,
      'alchemist_distillery_bench must expose >= 1 visible translucent NormalBlending alembic glass mesh (transparent: true, depthWrite: false)',
    );

    let prevSnap = snapA;
    let motion = 0;
    for (let step = 1; step <= 16; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      const currSnap = captureVisibleSnapshot(view.group);
      motion +=
        l1Diff(prevSnap.positions, currSnap.positions) +
        angularL1Diff(prevSnap.rotations, currSnap.rotations) +
        l1Diff(prevSnap.scales, currSnap.scales);

      assert.ok(
        currSnap.hdrPeakChannel <= MAX_ALCHEMY_HDR + HDR_EPS,
        `alchemist_distillery_bench@step-${step} peak HDR must stay <= ${MAX_ALCHEMY_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `alchemist_distillery_bench@step-${step}`);
      prevSnap = currSnap;
    }

    const snapB = prevSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'alchemist_distillery_bench shader count must remain consistent across t = 0.2 -> 1.0',
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `alchemist_distillery_bench must expose >= 1 visible shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `alchemist_distillery_bench shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    assert.ok(
      motion > 0.01,
      `alchemist_distillery_bench spirit-burner flame / vapor bubbles must animate visibly (got motion=${motion.toFixed(5)})`,
    );
    assert.ok(
      motion + shaderTimeDelta > 0.08,
      `alchemist_distillery_bench motion + shaderTimeDelta must exceed 0.08 (motion=${motion.toFixed(4)}, shaderTimeDelta=${shaderTimeDelta.toFixed(4)})`,
    );

    assertCraftStandards(view.group, 'alchemist_distillery_bench@t=1.0');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 5. `starweaver_loom_frame` Rotating Spindle, Gliding Shuttle & Vertex-Animated Star-Silk Tapestry
// ----------------------------------------------------------------------------

test('starweaver_loom_frame rotates spindle (rotDelta > 0.15), glides shuttle (posDelta > 0.04), and animates vertex-displaced star-silk tapestry ShaderMaterial with uTime + sin/cos, NormalBlending, and <= 1.77 HDR', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(24.0, groundY, 0.0);
  const view = new GuildWorkshopsView();

  view.setWorkshop(
    makeWorkshop('anim-loom', 'starweaver_loom_frame', 0, groundY, 0, {
      active: true,
      snapIntensity: true,
    }),
  );
  view.update(1 / 60, 0.2, farCam);

  assertCraftStandards(view.group, 'starweaver_loom_frame@t=0.2');
  const snapA = captureVisibleSnapshot(view.group);
  assert.ok(
    snapA.hdrPeakChannel <= MAX_LOOM_HDR + HDR_EPS,
    `starweaver_loom_frame@t=0.2 peak HDR must stay <= ${MAX_LOOM_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
  );

  // Locate visible vertex-animated star-silk tapestry ShaderMaterial(s) at t = 0.2
  interface TapestryShaderRecord {
    meshName: string;
    mat: THREE.ShaderMaterial;
    initialUTime: number;
  }
  const tapestryShaders: TapestryShaderRecord[] = [];
  view.group.traverse((obj: THREE.Object3D) => {
    if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, view.group)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!(mat instanceof THREE.ShaderMaterial)) continue;
      const vsSrc = stripGlslComments(mat.vertexShader);
      if (/\buTime\b/.test(vsSrc) && /\b(?:sin|cos)\s*\(/.test(vsSrc)) {
        const uTimeVal = mat.uniforms.uTime?.value;
        assert.equal(
          mat.blending,
          THREE.NormalBlending,
          `starweaver_loom_frame (${obj.name}): star-silk tapestry ShaderMaterial must use NormalBlending`,
        );
        assert.ok(
          typeof uTimeVal === 'number' && Number.isFinite(uTimeVal),
          `starweaver_loom_frame (${obj.name}): vertex-animated tapestry ShaderMaterial must expose finite numeric uTime uniform`,
        );
        tapestryShaders.push({
          meshName: obj.name,
          mat,
          initialUTime: uTimeVal,
        });
      }
    }
  });

  assert.ok(
    tapestryShaders.length >= 1,
    'starweaver_loom_frame must expose >= 1 visible star-silk tapestry ShaderMaterial whose vertexShader uses uTime + sin/cos',
  );

  const tracks = beginMotionTracking(view.group);
  for (let step = 1; step <= 16; step++) {
    const simTime = 0.2 + step * 0.05;
    view.update(0.05, simTime, farCam);
    sampleMotionTracking(view.group, tracks);

    const currSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      currSnap.hdrPeakChannel <= MAX_LOOM_HDR + HDR_EPS,
      `starweaver_loom_frame@step-${step} peak HDR must stay <= ${MAX_LOOM_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertAllTransformsFinite(view.group, `starweaver_loom_frame@step-${step}`);
  }

  // Verify star-silk tapestry shader uTime advances cleanly across t = 0.2 -> 1.0
  for (const rec of tapestryShaders) {
    const finalUTime = rec.mat.uniforms.uTime?.value;
    assert.ok(
      typeof finalUTime === 'number' && Number.isFinite(finalUTime),
      `starweaver_loom_frame (${rec.meshName}): final uTime must be finite`,
    );
    assert.ok(
      finalUTime - rec.initialUTime > 0.1,
      `starweaver_loom_frame (${rec.meshName}): star-silk tapestry shader uTime must advance (${rec.initialUTime} -> ${finalUTime})`,
    );
  }

  // Verify rotating spindle (rotDelta > 0.15)
  const allRotating = [...tracks.values()].filter((tr) => tr.accRotAbsDelta > 0.002);
  const namedSpindles = allRotating.filter((tr) =>
    /spindle|spool|roller|beam|reel|bobbin|wheel/i.test(tr.obj.name),
  );
  const spindleTargets = namedSpindles.length > 0 ? namedSpindles : allRotating;
  const spindleRotDelta = spindleTargets.reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);
  assert.ok(
    spindleTargets.length >= 1 && spindleRotDelta > 0.15,
    `starweaver_loom_frame spindle must rotate cleanly across t = 0.2 -> 1.0 (rotDelta=${spindleRotDelta.toFixed(5)}, named=${namedSpindles.length}, totalRotating=${allRotating.length})`,
  );

  // Verify gliding shuttle (posDelta > 0.04)
  const allTranslating = [...tracks.values()].filter((tr) => tr.accPosDelta > 0.001);
  const namedShuttles = allTranslating.filter((tr) =>
    /shuttle|carriage|reed|heald|heddle|slider/i.test(tr.obj.name),
  );
  const shuttleTargets = namedShuttles.length > 0 ? namedShuttles : allTranslating;
  const shuttlePosDelta = shuttleTargets.reduce((sum, tr) => sum + tr.accPosDelta, 0);
  assert.ok(
    shuttleTargets.length >= 1 && shuttlePosDelta > 0.04,
    `starweaver_loom_frame shuttle must glide visibly across t = 0.2 -> 1.0 (posDelta=${shuttlePosDelta.toFixed(5)}, named=${namedShuttles.length}, totalTranslating=${allTranslating.length})`,
  );

  assertCraftStandards(view.group, 'starweaver_loom_frame@t=1.0');
  view.dispose();
});

// ----------------------------------------------------------------------------
// 6. `void_transmuter_caldera` Counter-Rotating Astrolabe Rings, Void Pool & Intensity/Proximity Boost
// ----------------------------------------------------------------------------

test('void_transmuter_caldera counter-rotates >= 2 astrolabe ring assemblies (rotDelta > 0.15), advances churning void pool shader uTime (<= 1.79 HDR), smoothly ramps active: false -> true monotonically via getWorkIntensity(id) with HDR brightness boost, and responds to camPos proximity within <= 1.805 HDR', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(30.0, groundY, 0.0);
  const closeCam = new THREE.Vector3(2.0, groundY, 0.0);

  // Part A: Counter-rotating astrolabe rings & churning void pool shader on void_transmuter_caldera
  {
    const view = new GuildWorkshopsView();
    view.setWorkshop(
      makeWorkshop('anim-caldera', 'void_transmuter_caldera', 0, groundY, 0, {
        active: true,
        snapIntensity: true,
      }),
    );
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'void_transmuter_caldera@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_CALDERA_HDR + HDR_EPS,
      `void_transmuter_caldera@t=0.2 peak HDR must stay <= ${MAX_CALDERA_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `void_transmuter_caldera must expose >= 1 visible churning void pool shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 16; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_CALDERA_HDR + HDR_EPS,
        `void_transmuter_caldera@step-${step} peak HDR must stay <= ${MAX_CALDERA_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `void_transmuter_caldera@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'void_transmuter_caldera shader count must remain consistent across t = 0.2 -> 1.0',
    );
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `void_transmuter_caldera void pool shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
    }

    const rotatingAssemblies = [...tracks.values()].filter((tr) => tr.accRotAbsDelta > 0.05);
    const totalRotDelta = rotatingAssemblies.reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);

    assert.ok(
      rotatingAssemblies.length >= 2,
      `void_transmuter_caldera must have >= 2 continuously rotating astrolabe ring assemblies (got ${rotatingAssemblies.length})`,
    );
    assert.ok(
      totalRotDelta > 0.15,
      `void_transmuter_caldera astrolabe rings rotDelta must exceed 0.15 across t = 0.2 -> 1.0 (got ${totalRotDelta.toFixed(5)})`,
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
      `void_transmuter_caldera astrolabe rings must counter-rotate or oppose axes rather than spinning in lockstep (minAxisDot=${minAxisDot.toFixed(4)})`,
    );

    assertCraftStandards(view.group, 'void_transmuter_caldera@t=1.0');
    view.dispose();
  }

  // Part B: Smooth monotonic active: false -> true ramp without snapIntensity + HDR brightness boost
  {
    const id = 'intensity-ramp-caldera';
    const view = new GuildWorkshopsView();
    view.setWorkshop(
      makeWorkshop(id, 'void_transmuter_caldera', 0, groundY, 0, {
        active: false,
        snapIntensity: true,
      }),
    );
    view.update(1 / 60, 0.1, farCam);
    assert.ok(
      view.getWorkIntensity(id) < 0.01,
      `initial snapped idle getWorkIntensity must be ~0 (got ${view.getWorkIntensity(id)})`,
    );

    // Command active: true WITHOUT snapIntensity -> must smoothly ramp monotonically from 0 toward 1
    view.setWorkshop(
      makeWorkshop(id, 'void_transmuter_caldera', 0, groundY, 0, {
        active: true,
      }),
    );

    let prevIntensity = view.getWorkIntensity(id);
    let sawIntermediate = false;
    const totalTicks = 120;

    for (let tick = 1; tick <= totalTicks; tick++) {
      view.update(1 / 60, 0.1 + tick * (1 / 60), farCam);
      const curIntensity = view.getWorkIntensity(id);
      assert.ok(
        Number.isFinite(curIntensity) && curIntensity >= 0 && curIntensity <= 1,
        `tick ${tick}: getWorkIntensity must remain finite in [0, 1] (got ${curIntensity})`,
      );
      assert.ok(
        curIntensity >= prevIntensity - 1e-6,
        `tick ${tick}: work-intensity ramp must be monotonically non-decreasing (${prevIntensity.toFixed(5)} -> ${curIntensity.toFixed(5)})`,
      );
      if (tick === 1) {
        assert.ok(
          curIntensity > 0.0 && curIntensity < 0.95,
          `tick 1: omitting snapIntensity must ramp smoothly instead of teleporting to 1.0 (got ${curIntensity.toFixed(5)})`,
        );
      }
      if (curIntensity > 0.08 && curIntensity < 0.92) {
        sawIntermediate = true;
      }

      const snap = captureVisibleSnapshot(view.group);
      assert.ok(
        snap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `tick ${tick}: work-intensity ramp peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `intensity-ramp-tick-${tick}`);
      prevIntensity = curIntensity;
    }

    assert.equal(
      sawIntermediate,
      true,
      'smooth active: false -> true ramp must pass through intermediate values in (0.08, 0.92)',
    );
    assert.ok(
      prevIntensity > 0.85,
      `after ${totalTicks} ticks (2.0s), getWorkIntensity must approach 1.0 (got ${prevIntensity.toFixed(5)})`,
    );
    view.dispose();

    // Phase-matched idle vs active HDR brightness comparison at identical timestamp
    const idleView = new GuildWorkshopsView();
    idleView.setWorkshop(
      makeWorkshop('cmp-idle', 'void_transmuter_caldera', 0, groundY, 0, {
        active: false,
        snapIntensity: true,
      }),
    );
    idleView.update(1 / 60, 1.0, farCam);
    const idleSnap = captureVisibleSnapshot(idleView.group);
    assert.ok(
      idleSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `idle workshop peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${idleSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertCraftStandards(idleView.group, 'void_transmuter_caldera@idle');
    idleView.dispose();

    const activeView = new GuildWorkshopsView();
    activeView.setWorkshop(
      makeWorkshop('cmp-active', 'void_transmuter_caldera', 0, groundY, 0, {
        active: true,
        snapIntensity: true,
      }),
    );
    activeView.update(1 / 60, 1.0, farCam);
    const activeSnap = captureVisibleSnapshot(activeView.group);
    assert.ok(
      activeSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `active workshop peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${activeSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertCraftStandards(activeView.group, 'void_transmuter_caldera@active');
    activeView.dispose();

    assert.ok(
      activeSnap.hdrBrightnessSum > idleSnap.hdrBrightnessSum + 0.02,
      `active workshop must visibly boost HDR brightness over idle (idle=${idleSnap.hdrBrightnessSum.toFixed(4)}, active=${activeSnap.hdrBrightnessSum.toFixed(4)})`,
    );
  }

  // Part C: camPos proximity boost (FAR camPos=30m vs CLOSE camPos=2m inside 9.0m radius)
  {
    const id = 'prox-boost-caldera';

    const farView = new GuildWorkshopsView();
    farView.setWorkshop(
      makeWorkshop(id, 'void_transmuter_caldera', 0, groundY, 0, {
        active: true,
        snapIntensity: true,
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

    const closeView = new GuildWorkshopsView();
    closeView.setWorkshop(
      makeWorkshop(id, 'void_transmuter_caldera', 0, groundY, 0, {
        active: true,
        snapIntensity: true,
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
      `camPos proximity inside GUILD_WORKSHOPS_PROXIMITY_RADIUS (9.0m) must boost workshop glow/presence (far=${farPresenceScore.toFixed(4)}, close=${closePresenceScore.toFixed(4)}, farHdr=${farSnap.hdrBrightnessSum.toFixed(4)}, closeHdr=${closeSnap.hdrBrightnessSum.toFixed(4)})`,
    );
  }
});

// ----------------------------------------------------------------------------
// 7. Zero-Allocation 24-Slot Pooling Capacity & Lifecycle Audit
// ----------------------------------------------------------------------------

test('GuildWorkshopsView allocates a 24-slot pool by default, mounts 24 simultaneous workshops, cleanly ignores a 25th, and handles setWorkshop/removeWorkshop/syncWorkshops/clear lifecycle', () => {
  const scene = new THREE.Scene();
  const view = new GuildWorkshopsView(scene);
  const originCam = new THREE.Vector3(0, 64, 0);

  assert.equal(
    view.maxWorkshops,
    24,
    `default GuildWorkshopsView pool size must be 24 (got ${view.maxWorkshops})`,
  );
  assert.equal(view.activeCount(), 0, 'fresh GuildWorkshopsView must start with activeCount() === 0');
  assert.deepEqual(
    [...view.getActiveIds()],
    [],
    'fresh GuildWorkshopsView must start with empty getActiveIds()',
  );
  assert.equal(
    view.getWorkIntensity('missing-workshop'),
    0,
    'getWorkIntensity for unknown id must safely return 0',
  );

  // Mount 24 simultaneous workshops filling the full default pool
  const fullPoolIds: string[] = [];
  for (let i = 0; i < 24; i++) {
    const id = `pool-workshop-${String(i).padStart(2, '0')}`;
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    fullPoolIds.push(id);
    const added = view.setWorkshop(
      makeWorkshop(id, kind, (i % 6) * 10 - 25, 64.0, Math.floor(i / 6) * 10 - 15, {
        active: i % 2 === 0,
        snapIntensity: true,
      }),
    );
    assert.equal(added, true, `mounting workshop #${i + 1} within 24-slot capacity must return true`);
  }
  view.update(1 / 60, 0.5, originCam);

  assert.equal(view.activeCount(), 24, 'mounting 24 workshops must set activeCount() === 24');
  assert.equal(view.getActiveIds().length, 24, 'getActiveIds().length must be 24');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [...fullPoolIds].sort(),
    'getActiveIds() must contain all 24 mounted workshop IDs',
  );
  assertAllTransformsFinite(view.group, '24-slot-full-pool');

  // 25th workshop beyond capacity must be cleanly rejected / ignored without throwing
  let overflowResult = true;
  assert.doesNotThrow(() => {
    overflowResult = view.setWorkshop(
      makeWorkshop('pool-workshop-overflow-25', 'void_transmuter_caldera', 100, 64, 100),
    );
  }, 'mounting a 25th workshop beyond 24-slot capacity must not throw');
  assert.equal(overflowResult, false, '25th overflow workshop setWorkshop() must return false');
  assert.equal(view.activeCount(), 24, '25th workshop must not inflate activeCount() beyond 24');
  assert.equal(view.getActiveIds().length, 24, '25th workshop must not expand getActiveIds() beyond 24');
  assert.equal(
    view.getActiveIds().includes('pool-workshop-overflow-25'),
    false,
    '25th overflow workshop must not be inserted into active IDs',
  );

  // clear() resets activeCount() to 0, clears getActiveIds(), and hides all meshes
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  assert.deepEqual([...view.getActiveIds()], [], 'clear() must empty getActiveIds()');
  assert.equal(
    captureVisibleSnapshot(view.group).visibleMeshCount,
    0,
    'clear() must hide all workshop meshes',
  );

  // setWorkshop upserts & kind-swaps (updating existing ID must not inflate activeCount())
  assert.equal(view.setWorkshop(makeWorkshop('w1', 'runesmith_hearth_forge', -10, 64, 0)), true);
  assert.equal(view.activeCount(), 1, 'inserting w1 must set activeCount() === 1');
  assert.deepEqual([...view.getActiveIds()], ['w1'], 'getActiveIds() must contain w1');

  assert.equal(view.setWorkshop(makeWorkshop('w2', 'alchemist_distillery_bench', 10, 64, 0)), true);
  assert.equal(view.activeCount(), 2, 'inserting w2 must set activeCount() === 2');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    ['w1', 'w2'],
    'getActiveIds() must contain w1 and w2',
  );

  assert.equal(
    view.setWorkshop(
      makeWorkshop('w1', 'runesmith_hearth_forge', -12, 64, 4, {
        yaw: 1.1,
        scale: 1.08,
        active: true,
        snapIntensity: true,
      }),
    ),
    true,
  );
  assert.equal(view.activeCount(), 2, 'upserting existing id w1 must not inflate activeCount()');

  assert.equal(
    view.setWorkshop(
      makeWorkshop('w1', 'starweaver_loom_frame', -12, 64, 4, {
        yaw: 0.4,
        scale: 1.0,
        active: true,
        snapIntensity: true,
      }),
    ),
    true,
  );
  assert.equal(view.activeCount(), 2, 'kind-swap on existing id w1 must keep activeCount() === 2');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    ['w1', 'w2'],
    'kind-swap on w1 must keep active IDs intact',
  );

  assert.equal(view.removeWorkshop('missing-id'), false, 'removing unknown id must safely return false');
  assert.equal(view.activeCount(), 2, 'removing unknown id must be a safe no-op');

  assert.equal(view.removeWorkshop('w1'), true, 'removeWorkshop(w1) must return true');
  assert.equal(view.activeCount(), 1, 'removeWorkshop(w1) must decrement activeCount() to 1');
  assert.deepEqual(
    [...view.getActiveIds()],
    ['w2'],
    'getActiveIds() after removeWorkshop(w1) must contain only w2',
  );

  assert.equal(view.removeWorkshop('w2'), true, 'removeWorkshop(w2) must return true');
  assert.equal(view.activeCount(), 0, 'removeWorkshop(w2) must decrement activeCount() to 0');
  assert.deepEqual([...view.getActiveIds()], [], 'getActiveIds() after removing all must be empty');

  // syncWorkshops adds/drops/swaps entries cleanly and hides dropped slots
  const allFour = makeAllFourWorkshops(64.0, { active: true, snapIntensity: true });
  view.syncWorkshops(allFour, 1 / 60, 0.5, originCam);
  assert.equal(view.activeCount(), 4, 'syncWorkshops with 4 entries must set activeCount() === 4');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    allFour.map((w) => w.id).sort(),
    'getActiveIds() must match all 4 synced workshops',
  );
  const snapAllFour = captureVisibleSnapshot(view.group);
  assert.ok(snapAllFour.visibleMeshCount >= 24, 'all 4 synced guild workshops must be visible');

  // Drop 2 workshops -> dropped slots must be hidden
  view.syncWorkshops([allFour[0], allFour[2]], 1 / 60, 0.6, originCam);
  assert.equal(view.activeCount(), 2, 'syncWorkshops dropping 2 entries must set activeCount() === 2');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [allFour[0].id, allFour[2].id].sort(),
    'getActiveIds() must reflect the 2 remaining workshops',
  );
  const snapTwo = captureVisibleSnapshot(view.group);
  assert.ok(
    snapTwo.visibleMeshCount < snapAllFour.visibleMeshCount,
    `dropped workshop slots must be hidden (${snapTwo.visibleMeshCount} < ${snapAllFour.visibleMeshCount})`,
  );

  // Swap to a different set of 3 workshops (drop 2, add 3)
  view.syncWorkshops(
    [
      allFour[1],
      allFour[3],
      makeWorkshop('extra-caldera', 'void_transmuter_caldera', 0, 64, -20, {
        yaw: 0.8,
        active: true,
        snapIntensity: true,
      }),
    ],
    1 / 60,
    0.7,
    originCam,
  );
  assert.equal(view.activeCount(), 3, 'syncWorkshops swap must set activeCount() === 3');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [allFour[1].id, allFour[3].id, 'extra-caldera'].sort(),
    'getActiveIds() must match the swapped set of 3 workshops',
  );

  // clear() once more before dispose
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  assert.equal(
    captureVisibleSnapshot(view.group).visibleMeshCount,
    0,
    'clear() must hide all workshop meshes',
  );

  view.dispose();
});

// ----------------------------------------------------------------------------
// 8. 120-Frame Performance Budget, Bad-Input Resilience & Idempotent dispose()
// ----------------------------------------------------------------------------

test('GuildWorkshopsView meets 120-frame budget across 8 active workshops (< 300ms), resists bad inputs with clean recovery, and disposes idempotently', () => {
  const scene = new THREE.Scene();
  const view = new GuildWorkshopsView(scene);
  const camPos = new THREE.Vector3(0, 64, 0);

  const eightWorkshops = makeEightWorkshops(64.0);
  view.syncWorkshops(eightWorkshops, 1 / 60, 1.0, camPos);
  assert.equal(view.activeCount(), 8, 'all 8 benchmark workshops must be active');

  // Warm up 5 frames
  for (let i = 0; i < 5; i++) {
    camPos.set(Math.sin(i) * 14, 64, Math.cos(i) * 14);
    view.update(1 / 60, 1.0 + i * (1 / 60), camPos);
  }

  // 120-frame zero-hitch budget across 8 active guild workshops
  const t0 = performance.now();
  for (let frame = 0; frame < 120; frame++) {
    const t = 2.0 + frame * (1 / 60);
    camPos.set(Math.sin(t) * 18, 64, Math.cos(t) * 16);
    view.update(1 / 60, t, camPos);
  }
  const elapsedMs = performance.now() - t0;
  assert.ok(
    elapsedMs < 300,
    `120-frame GuildWorkshopsView budget (8 active workshops) exceeded: total=${elapsedMs.toFixed(2)}ms (limit < 300ms)`,
  );
  assertAllTransformsFinite(view.group, '120-frame-benchmark');
  assertCraftStandards(view.group, '120-frame-benchmark');

  // NaN / Infinity / negative / huge dt, timeSec, coords, yaw, scale, workIntensity, camPos & unknown kind resilience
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
    for (const w of eightWorkshops) {
      const wi = view.getWorkIntensity(w.id);
      assert.ok(
        Number.isFinite(wi) && wi >= 0 && wi <= 1,
        `bad update #${i}: getWorkIntensity(${w.id}) must remain finite in [0, 1] (got ${wi})`,
      );
    }
  }

  const badEntries: GuildWorkshopInstance[] = [
    makeWorkshop(
      'bad-coords',
      'runesmith_hearth_forge',
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
    ),
    makeWorkshop('bad-yaw-scale', 'alchemist_distillery_bench', 0, 64, 0, {
      yaw: Number.NaN,
      scale: Number.POSITIVE_INFINITY,
    }),
    makeWorkshop('bad-scale-neg', 'starweaver_loom_frame', 0, 64, 0, {
      yaw: Number.POSITIVE_INFINITY,
      scale: -3.5,
    }),
    makeWorkshop('bad-scale-zero', 'void_transmuter_caldera', 0, 64, 0, { scale: 0 }),
    makeWorkshop('bad-scale-huge', 'void_transmuter_caldera', 0, 64, 0, { scale: 1e9 }),
    makeWorkshop('bad-intensity-nan', 'runesmith_hearth_forge', 0, 64, 0, {
      workIntensity: Number.NaN,
      snapIntensity: true,
    }),
    makeWorkshop('bad-intensity-inf', 'alchemist_distillery_bench', 0, 64, 0, {
      workIntensity: Number.POSITIVE_INFINITY,
      snapIntensity: true,
    }),
    makeWorkshop('bad-intensity-neginf', 'starweaver_loom_frame', 0, 64, 0, {
      workIntensity: Number.NEGATIVE_INFINITY,
      snapIntensity: true,
    }),
    makeWorkshop('bad-intensity-neg', 'void_transmuter_caldera', 0, 64, 0, {
      workIntensity: -4.2,
      snapIntensity: true,
    }),
    makeWorkshop('bad-intensity-huge', 'alchemist_distillery_bench', 0, 64, 0, {
      workIntensity: 1e6,
      snapIntensity: true,
    }),
    makeWorkshop('bad-kind', 'unknown_guild_workshop' as unknown as GuildWorkshopKind, 0, 64, 0),
  ];

  const badCamPos = new THREE.Vector3(
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  );
  for (const entry of badEntries) {
    assert.doesNotThrow(() => view.setWorkshop(entry), `setWorkshop(${entry.id}) must not throw`);
    assert.doesNotThrow(
      () => view.update(1 / 60, 5.5, badCamPos),
      `update after setWorkshop(${entry.id}) must not throw`,
    );
    assertAllTransformsFinite(view.group, `bad entry ${entry.id}`);
  }

  assert.doesNotThrow(
    () => view.syncWorkshops(badEntries, Number.NaN, Number.POSITIVE_INFINITY, badCamPos),
    'syncWorkshops with bad entries and bad dt/timeSec/camPos must not throw',
  );
  assertAllTransformsFinite(view.group, 'bad syncWorkshops');

  // Post-bad-input recovery
  camPos.set(0, 64, 0);
  view.syncWorkshops(eightWorkshops, 1 / 60, 6.0, camPos);
  assert.equal(
    view.activeCount(),
    8,
    'view must recover cleanly to 8 active workshops after NaN/bad inputs',
  );
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    eightWorkshops.map((w) => w.id).sort(),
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
    () => view.setWorkshop(eightWorkshops[0]),
    'setWorkshop() after dispose() must be a safe no-op',
  );
  assert.doesNotThrow(
    () => view.removeWorkshop(eightWorkshops[0].id),
    'removeWorkshop() after dispose() must be a safe no-op',
  );
  assert.doesNotThrow(
    () => view.syncWorkshops(eightWorkshops, 1 / 60, 7.0, camPos),
    'syncWorkshops() after dispose() must be a safe no-op',
  );
  assert.doesNotThrow(
    () => view.update(1 / 60, 7.1, camPos),
    'update() after dispose() must be a safe no-op',
  );
  assert.equal(
    view.getWorkIntensity(eightWorkshops[0].id),
    0,
    'getWorkIntensity() after dispose() must safely return 0',
  );
  assert.equal(view.activeCount(), 0, 'post-dispose calls must keep activeCount() === 0');
  assert.deepEqual(
    [...view.getActiveIds()],
    [],
    'post-dispose calls must keep getActiveIds() empty',
  );
  assert.equal(view.group.parent, null, 'post-dispose calls must not re-attach group to scene');
});
