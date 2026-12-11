// Unit & Craft Audit tests for Sculpted 3D Dungeon Vault Traps & Mechanical Hazards
// (`DungeonTrapsView`) — Milestone A24: verifies strict zero-BoxGeometry, zero-AdditiveBlending
// (NormalBlending only including every ShaderMaterial), sRGB-to-linear decoding
// (Math.pow(..., 2.2)), architectural horizontal top-cap rim attenuation (ny * ny),
// mandatory architectural top-cap linear luminance & max-vert-color guard (every vertex channel
// <= DUNGEON_TRAPS_MAX_VERT_COLOR + 0.005, ny > 0.5 => luma <= Math.pow(0.82, 2.2) + 0.005,
// >= 50 upward-facing vertices verified per trap), WebGL2 ShaderMaterial `color` attribute guard
// (`vertexColors === true` paired with matching `geometry.attributes.color`), clamped HDR
// (DUNGEON_TRAPS_MAX_HDR === 1.8, effective vertexColor*materialColor <= 1.85, material colors,
// emissive*emissiveIntensity & shader Color uniforms <= 1.805, fragment shader vec3(1.8) + min/clamp),
// DUNGEON_TRAPS_PROXIMITY_RADIUS === 10.0, DUNGEON_TRAPS_DEFAULT_POOL_SIZE === 24,
// DUNGEON_TRAPS_TOP_CAP_MAX_LINEAR_LUMA === Math.pow(0.82, 2.2), DUNGEON_TRAPS_MAX_VERT_COLOR === 0.9,
// exact DUNGEON_TRAP_KINDS & complete DUNGEON_TRAP_SPECS metadata, matching finite
// positions/normals/vertexColors (>= 12 verts) across all 4 monumental dungeon traps
// (`swinging_pendulum_arch`, `ember_brazier_jet`, `frost_spike_portcullis`, `eclipse_prism_turret`),
// strict flush grounding (|minY - 64.0| <= 0.005) across anticipation (0.08), peak snap (0.46),
// and recovery (0.92) with peak height in [1.95, 4.60], pendulum pier-clearance sweep audit
// (`rotZRange > 0.45 rad`, `|pendulumPivot.rotation.z| <= 0.40 rad`, shader uTime <= 1.76 HDR),
// ember brazier vent-petal opening & flame plume eruption cycle (<= 1.79 HDR, NormalBlending),
// frost spike portcullis 9-spear anticipation -> explosive snap (`snapTopY - retractedTopY > 1.1m`,
// <= 1.75 HDR), eclipse prism gimbal counter-rotation (`rotDelta > 0.15`), void beam discharge pulse
// (<= 1.79 HDR) & proximity armed boost (FAR px=28 < 0.05, CLOSE px=2.0 / armed:1 > 0.70, <= 1.805 HDR),
// zero-allocation 24-slot pooling capacity & lifecycle (`maxTraps === 24`, 24 simultaneous traps,
// 25th cleanly ignored, `setTrap`, `removeTrap`, `syncTraps`, `activeCount()`, `getActiveIds()`,
// `clear()`), 120-frame zero-hitch budget across 8 active traps (< 300ms), NaN/Infinity/negative/huge
// bad-input resilience (dt, time, coords, yaw, scale, armed, cyclePhase, px/py/pz & unknown kind),
// clean recovery, and idempotent `dispose()`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import {
  DUNGEON_TRAP_KINDS,
  DUNGEON_TRAP_SPECS,
  DUNGEON_TRAPS_DEFAULT_POOL_SIZE,
  DUNGEON_TRAPS_MAX_HDR,
  DUNGEON_TRAPS_MAX_VERT_COLOR,
  DUNGEON_TRAPS_PROXIMITY_RADIUS,
  DUNGEON_TRAPS_TOP_CAP_MAX_LINEAR_LUMA,
  DungeonTrapsView,
  type DungeonTrapEntry,
  type DungeonTrapKind,
} from '../../src/render/dungeonTrapsView';

const DUNGEON_TRAPS_SRC = path.resolve(process.cwd(), 'src/render/dungeonTrapsView.ts');
const MAX_EFFECTIVE_HDR = 1.85;
const MAX_HDR_UNIFORM = 1.805;
const MAX_PALETTE_HDR = 1.8;
const MAX_PENDULUM_HDR = 1.76;
const MAX_EMBER_HDR = 1.79;
const MAX_FROST_HDR = 1.75;
const MAX_ECLIPSE_HDR = 1.79;
const TOP_CAP_MAX_LINEAR_LUMA = Math.pow(0.82, 2.2);
const TOP_CAP_LUMA_TOLERANCE = 0.005;
const MAX_VERT_COLOR_TOLERANCE = 0.005;
const HDR_EPS = 1e-4;

const EXPECTED_KINDS: readonly DungeonTrapKind[] = [
  'swinging_pendulum_arch',
  'ember_brazier_jet',
  'frost_spike_portcullis',
  'eclipse_prism_turret',
];

function makeTrap(
  id: string,
  kind: DungeonTrapKind,
  x: number,
  y: number,
  z: number,
  overrides: Partial<DungeonTrapEntry> = {},
): DungeonTrapEntry {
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

function makeAllFourTraps(baseY = 64.0, overrides: Partial<DungeonTrapEntry> = {}): DungeonTrapEntry[] {
  return [
    makeTrap('trap-pendulum-1', 'swinging_pendulum_arch', -18, baseY, -14, { yaw: 0.2, ...overrides }),
    makeTrap('trap-ember-1', 'ember_brazier_jet', 18, baseY, -14, { yaw: -0.35, ...overrides }),
    makeTrap('trap-frost-1', 'frost_spike_portcullis', -18, baseY, 16, { yaw: 0.5, ...overrides }),
    makeTrap('trap-eclipse-1', 'eclipse_prism_turret', 18, baseY, 16, { yaw: -0.25, ...overrides }),
  ];
}

function makeEightTraps(baseY = 64.0): DungeonTrapEntry[] {
  const entries: DungeonTrapEntry[] = [];
  for (let i = 0; i < 8; i++) {
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    const angle = (i / 8) * Math.PI * 2;
    const radius = 22;
    entries.push(
      makeTrap(
        `trap-bench-${i}`,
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

function isOpaqueNonEmissiveArchMesh(mesh: THREE.Mesh): boolean {
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  return mats.some((mat) => {
    if (!(mat instanceof THREE.MeshBasicMaterial)) return false;
    if (mat.vertexColors !== true) return false;
    if (mat.toneMapped === false) return false;
    if (mat.transparent === true || mat.depthWrite === false) return false;
    return true;
  });
}

function isVfxOrEmissiveMesh(mesh: THREE.Mesh): boolean {
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  return mats.some((mat) => {
    if (mat instanceof THREE.ShaderMaterial) return true;
    if (mat.transparent === true) return true;
    if (mat.toneMapped === false) return true;
    return false;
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

function angularL1Diff(a: readonly number[], b: readonly number[]): number {
  const n = Math.min(a.length, b.length);
  let sum = Math.abs(a.length - b.length);
  for (let i = 0; i < n; i++) {
    const delta = Math.atan2(Math.sin(b[i] - a[i]), Math.cos(b[i] - a[i]));
    sum += Math.abs(delta);
  }
  return sum;
}

interface MeshWorldMetrics {
  visible: boolean;
  minY: number;
  maxY: number;
  height: number;
  meanRadiusXZ: number;
  worldQuat: THREE.Quaternion;
  worldScaleY: number;
}

function capturePerMeshWorldMetrics(
  root: THREE.Object3D,
  centerX: number,
  centerZ: number,
): Map<THREE.Mesh, MeshWorldMetrics> {
  root.updateMatrixWorld(true);
  const out = new Map<THREE.Mesh, MeshWorldMetrics>();
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scale = new THREE.Vector3();

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const visible = isEffectivelyVisible(obj, root);
    if (!visible) return;
    const posAttr = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
    if (!posAttr || posAttr.count === 0) return;

    box.makeEmpty();
    let radSum = 0;
    for (let i = 0; i < posAttr.count; i++) {
      v.fromBufferAttribute(posAttr, i).applyMatrix4(obj.matrixWorld);
      box.expandByPoint(v);
      radSum += Math.hypot(v.x - centerX, v.z - centerZ);
    }

    obj.matrixWorld.decompose(pos, quat, scale);
    out.set(obj, {
      visible: true,
      minY: box.min.y,
      maxY: box.max.y,
      height: box.max.y - box.min.y,
      meanRadiusXZ: radSum / posAttr.count,
      worldQuat: quat.clone(),
      worldScaleY: Math.abs(scale.y),
    });
  });

  return out;
}

// ----------------------------------------------------------------------------
// 1. Static Source, 3D Craft, Architectural Top-Cap Shading & WebGL2 Shader Audit
// ----------------------------------------------------------------------------

test('DungeonTrapsView enforces zero BoxGeometry, zero AdditiveBlending, sRGB-to-linear decoding, horizontal top-cap rim attenuation, WebGL2 color-attribute safety, exact specs & constants, clamped HDR <= 1.8 across all 4 dungeon traps, and vec3(1.8) shader clamps', () => {
  const src = fs.readFileSync(DUNGEON_TRAPS_SRC, 'utf8');
  assert.equal(
    /\bBoxGeometry\b/.test(src),
    false,
    'src/render/dungeonTrapsView.ts must contain ZERO BoxGeometry',
  );
  assert.equal(
    /\bBoxBufferGeometry\b/.test(src),
    false,
    'src/render/dungeonTrapsView.ts must contain ZERO BoxBufferGeometry',
  );
  assert.equal(
    /\bAdditiveBlending\b/.test(src),
    false,
    'src/render/dungeonTrapsView.ts must contain ZERO AdditiveBlending',
  );
  assert.ok(
    /Math\.pow\s*\([^)]*,\s*2\.2\s*\)/.test(src),
    'src/render/dungeonTrapsView.ts must include sRGB-to-linear decoding via Math.pow(..., 2.2)',
  );
  assert.ok(
    /\bny\s*\*\s*ny\b/.test(src),
    'src/render/dungeonTrapsView.ts architectural vertex baker must include horizontal top-cap rim attenuation (ny * ny)',
  );

  assert.equal(
    DUNGEON_TRAPS_MAX_HDR,
    1.8,
    `DUNGEON_TRAPS_MAX_HDR must be strictly 1.8 (got ${DUNGEON_TRAPS_MAX_HDR})`,
  );
  assert.equal(
    DUNGEON_TRAPS_PROXIMITY_RADIUS,
    10.0,
    `DUNGEON_TRAPS_PROXIMITY_RADIUS must be strictly 10.0 (got ${DUNGEON_TRAPS_PROXIMITY_RADIUS})`,
  );
  assert.equal(
    DUNGEON_TRAPS_DEFAULT_POOL_SIZE,
    24,
    `DUNGEON_TRAPS_DEFAULT_POOL_SIZE must be strictly 24 (got ${DUNGEON_TRAPS_DEFAULT_POOL_SIZE})`,
  );
  assert.ok(
    Math.abs(DUNGEON_TRAPS_TOP_CAP_MAX_LINEAR_LUMA - TOP_CAP_MAX_LINEAR_LUMA) < 1e-6,
    `DUNGEON_TRAPS_TOP_CAP_MAX_LINEAR_LUMA must equal Math.pow(0.82, 2.2) (${TOP_CAP_MAX_LINEAR_LUMA.toFixed(6)}, got ${DUNGEON_TRAPS_TOP_CAP_MAX_LINEAR_LUMA})`,
  );
  assert.equal(
    DUNGEON_TRAPS_MAX_VERT_COLOR,
    0.9,
    `DUNGEON_TRAPS_MAX_VERT_COLOR must be strictly 0.9 (got ${DUNGEON_TRAPS_MAX_VERT_COLOR})`,
  );

  assert.equal(
    DUNGEON_TRAP_KINDS.length,
    EXPECTED_KINDS.length,
    `DUNGEON_TRAP_KINDS must contain exactly ${EXPECTED_KINDS.length} trap kinds`,
  );
  assert.deepEqual(
    [...DUNGEON_TRAP_KINDS].sort(),
    [...EXPECTED_KINDS].sort(),
    'DUNGEON_TRAP_KINDS must contain the exact 4 sculpted dungeon trap kinds',
  );

  for (const kind of EXPECTED_KINDS) {
    const spec = DUNGEON_TRAP_SPECS[kind];
    assert.ok(spec, `DUNGEON_TRAP_SPECS.${kind} must be defined`);
    assert.equal(spec.kind, kind, `DUNGEON_TRAP_SPECS.${kind}.kind must match key`);
    assert.ok(
      typeof spec.label === 'string' && spec.label.trim().length > 0,
      `DUNGEON_TRAP_SPECS.${kind}.label must be a non-empty string`,
    );
    assert.ok(
      Number.isFinite(spec.footprintRadius) && spec.footprintRadius > 0,
      `DUNGEON_TRAP_SPECS.${kind}.footprintRadius must be > 0 (got ${spec.footprintRadius})`,
    );
    assert.ok(
      Number.isFinite(spec.approxWidth) && spec.approxWidth > 0,
      `DUNGEON_TRAP_SPECS.${kind}.approxWidth must be > 0 (got ${spec.approxWidth})`,
    );
    assert.ok(
      Number.isFinite(spec.approxHeight) && spec.approxHeight >= 1.8 && spec.approxHeight <= 5.0,
      `DUNGEON_TRAP_SPECS.${kind}.approxHeight must be in [1.8, 5.0] (got ${spec.approxHeight})`,
    );
    assert.ok(
      Number.isFinite(spec.maxHdr) && spec.maxHdr > 0 && spec.maxHdr <= MAX_PALETTE_HDR,
      `DUNGEON_TRAP_SPECS.${kind}.maxHdr must be in (0, ${MAX_PALETTE_HDR}] (got ${spec.maxHdr})`,
    );
  }

  const scene = new THREE.Scene();
  const view = new DungeonTrapsView(scene);
  assert.equal(view.group.parent, scene, 'DungeonTrapsView must mount its group into the supplied scene');

  // Mount ALL 4 dungeon traps simultaneously at peak action (cyclePhase: 0.46) via syncTraps
  view.syncTraps(makeAllFourTraps(64.0, { cyclePhase: 0.46 }), 1 / 60, 1.0);

  assert.equal(view.activeCount(), 4, 'all 4 dungeon traps must be active simultaneously');

  const stats = assertCraftStandards(view.group, 'DungeonTrapsView(all-4-kinds@0.46)');
  assertAllTransformsFinite(view.group, 'DungeonTrapsView(all-4-kinds@0.46)');

  assert.ok(
    stats.totalMeshes >= 16,
    `expected sculpted multi-part dungeon traps with >= 16 meshes (got ${stats.totalMeshes})`,
  );
  assert.ok(
    stats.visibleMeshes >= 16,
    `expected >= 16 visible sculpted meshes across all 4 dungeon traps (got ${stats.visibleMeshes})`,
  );
  assert.ok(
    stats.visibleVertices >= 600,
    `expected rich sculpted vertex budget across all 4 dungeon traps (got ${stats.visibleVertices})`,
  );
  assert.ok(
    stats.visibleShaderMaterials >= 1,
    `expected >= 1 active ShaderMaterial across all 4 dungeon traps (got ${stats.visibleShaderMaterials})`,
  );

  view.dispose();
  assert.equal(view.group.parent, null, 'dispose() must detach group from scene');
});

// ----------------------------------------------------------------------------
// 2. Mandatory Architectural Top-Cap Linear Luminance & Max-Vert-Color Guard Audit
// ----------------------------------------------------------------------------

test('All 4 DungeonTrapsView traps satisfy max-vert-color (<= 0.905) and architectural top-cap linear luminance guard (ny > 0.5 => luma <= Math.pow(0.82, 2.2) + 0.005) across >= 50 upward-facing vertices per trap', () => {
  const groundY = 64.0;
  const maxAllowedVertChannel = DUNGEON_TRAPS_MAX_VERT_COLOR + MAX_VERT_COLOR_TOLERANCE;
  const maxAllowedLuma = TOP_CAP_MAX_LINEAR_LUMA + TOP_CAP_LUMA_TOLERANCE;
  const view = new DungeonTrapsView();

  for (const kind of EXPECTED_KINDS) {
    view.clear();
    view.setTrap(makeTrap(`topcap-${kind}`, kind, 0, groundY, 0, { cyclePhase: 0.46 }));
    view.update(1 / 60, 1.0);
    view.group.updateMatrixWorld(true);

    assert.equal(view.activeCount(), 1, `${kind}: expected activeCount() === 1 when mounted individually`);

    let archMeshCount = 0;
    let totalAuditedVerts = 0;
    let upwardVertexCount = 0;
    let peakVertChannel = 0;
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
      archMeshCount >= 1,
      `${kind}: expected >= 1 visible opaque non-emissive vertex-colored architectural MeshBasicMaterial mesh (got ${archMeshCount})`,
    );
    assert.ok(
      totalAuditedVerts >= 50,
      `${kind}: expected >= 50 audited architectural vertices (got ${totalAuditedVerts})`,
    );
    assert.ok(
      upwardVertexCount >= 50,
      `${kind}: expected >= 50 upward-facing architectural vertices (ny > 0.5) audited (got ${upwardVertexCount})`,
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

// ----------------------------------------------------------------------------
// 3. Strict Flush Grounding (|minY - 64.0| <= 0.005) Across Anticipation, Snap & Recovery
// ----------------------------------------------------------------------------

test('All 4 DungeonTrapsView traps seat strictly flush on ground (|minY - 64.0| <= 0.005) across anticipation (0.08), peak snap (0.46), and recovery (0.92), with peak height in [1.95, 4.60]', () => {
  const groundY = 64.0;
  const view = new DungeonTrapsView();
  const auditPhases: Array<{ label: string; phase: number; checkPeakHeight: boolean }> = [
    { label: 'anticipation/retracted', phase: 0.08, checkPeakHeight: false },
    { label: 'peak-snap/eruption', phase: 0.46, checkPeakHeight: true },
    { label: 'recovery', phase: 0.92, checkPeakHeight: false },
  ];

  for (const kind of EXPECTED_KINDS) {
    for (const { label, phase, checkPeakHeight } of auditPhases) {
      view.clear();
      view.setTrap(makeTrap(`ground-${kind}`, kind, 0, groundY, 0, { cyclePhase: phase }));
      view.update(1 / 60, 1.0);
      view.group.updateMatrixWorld(true);

      assert.equal(
        view.activeCount(),
        1,
        `${kind}@${label}: expected activeCount() === 1 when mounted individually`,
      );

      const { box, structuralMeshCount } = computeVisibleStructuralWorldBounds(view.group);
      assert.ok(
        structuralMeshCount >= 1,
        `${kind}@${label}: expected >= 1 visible opaque structural mesh (got ${structuralMeshCount})`,
      );
      assert.equal(box.isEmpty(), false, `${kind}@${label}: structural world bounding box must be non-empty`);
      assert.ok(
        Number.isFinite(box.min.x) &&
          Number.isFinite(box.max.x) &&
          Number.isFinite(box.min.y) &&
          Number.isFinite(box.max.y) &&
          Number.isFinite(box.min.z) &&
          Number.isFinite(box.max.z),
        `${kind}@${label}: bounding box extents must be finite`,
      );

      const relMinY = box.min.y - groundY;
      const relMaxY = box.max.y - groundY;

      assert.ok(
        relMinY >= -0.005,
        `${kind}@${label} (phase=${phase}): trap sinks or pokes below ground (minY - ${groundY} = ${relMinY.toFixed(5)} < -0.005)`,
      );
      assert.ok(
        relMinY <= 0.005,
        `${kind}@${label} (phase=${phase}): trap floats above ground (minY - ${groundY} = ${relMinY.toFixed(5)} > 0.005)`,
      );

      if (checkPeakHeight) {
        assert.ok(
          relMaxY >= 1.95 && relMaxY <= 4.6,
          `${kind}@${label} (phase=${phase}): peak trap height must be in [1.95, 4.60] (maxY - ${groundY} = ${relMaxY.toFixed(4)})`,
        );
      }

      assertCraftStandards(view.group, `grounding(${kind}@${label})`);
      assertAllTransformsFinite(view.group, `grounding(${kind}@${label})`);
    }
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 4. Pendulum Pier-Clearance & Mechanical Sweep Audit (`swinging_pendulum_arch`)
// ----------------------------------------------------------------------------

test('swinging_pendulum_arch sweeps measurably across 12 cyclePhases (rotZRange > 0.45 rad) while staying within pier inner clearance (|pendulumPivot.rotation.z| <= 0.40 rad) and advancing rune-edge trail shader uTime within <= 1.76 HDR', () => {
  const groundY = 64.0;
  const view = new DungeonTrapsView();
  const id = 'pendulum-audit-1';

  view.setTrap(makeTrap(id, 'swinging_pendulum_arch', 0, groundY, 0, { cyclePhase: 0.0 }));
  view.update(1 / 60, 0.2);
  assert.equal(view.activeCount(), 1, 'swinging_pendulum_arch must be active');

  let pendulumPivot: THREE.Object3D | null = null;
  view.group.traverse((obj) => {
    if (pendulumPivot) return;
    if (!isEffectivelyVisible(obj, view.group)) return;
    if (obj.name === 'pendulumPivot') {
      pendulumPivot = obj;
    }
  });
  assert.ok(
    pendulumPivot !== null,
    'swinging_pendulum_arch must expose an active visible pendulumPivot Object3D',
  );
  const pivot: THREE.Object3D = pendulumPivot;

  let minRotZ = Number.POSITIVE_INFINITY;
  let maxRotZ = Number.NEGATIVE_INFINITY;
  let maxAbsRotZ = 0;

  const sampleCount = 12;
  for (let i = 0; i < sampleCount; i++) {
    const phase = (i / (sampleCount - 1)) * 0.95;
    view.setTrap(makeTrap(id, 'swinging_pendulum_arch', 0, groundY, 0, { cyclePhase: phase }));
    view.update(1 / 60, 0.2 + i * 0.05);

    const rotZ = pivot.rotation.z;
    assert.ok(Number.isFinite(rotZ), `pendulumPivot.rotation.z must be finite at phase=${phase.toFixed(3)}`);
    assert.ok(
      Math.abs(rotZ) <= 0.4 + 1e-5,
      `pendulumPivot.rotation.z exceeded pier inner clearance at phase=${phase.toFixed(3)}: |${rotZ.toFixed(4)}| > 0.40 rad`,
    );

    if (rotZ < minRotZ) minRotZ = rotZ;
    if (rotZ > maxRotZ) maxRotZ = rotZ;
    if (Math.abs(rotZ) > maxAbsRotZ) maxAbsRotZ = Math.abs(rotZ);

    const snap = captureVisibleSnapshot(view.group);
    assert.ok(
      snap.hdrPeakChannel <= MAX_PENDULUM_HDR + HDR_EPS,
      `swinging_pendulum_arch peak HDR must stay <= ${MAX_PENDULUM_HDR} at phase=${phase.toFixed(3)} (got ${snap.hdrPeakChannel.toFixed(4)})`,
    );
    assertAllTransformsFinite(view.group, `swinging_pendulum_arch@phase-${phase.toFixed(2)}`);
  }

  const rotZRange = maxRotZ - minRotZ;
  assert.ok(
    rotZRange > 0.45,
    `pendulumPivot must sweep measurably across 12 phases (rotZRange=${rotZRange.toFixed(4)} <= 0.45 rad; min=${minRotZ.toFixed(4)}, max=${maxRotZ.toFixed(4)})`,
  );
  assert.ok(
    maxAbsRotZ <= 0.4 + 1e-5,
    `pendulumPivot maxAbsRotZ (${maxAbsRotZ.toFixed(4)}) must stay <= 0.40 rad`,
  );

  // Verify glowing rune-edge trail shader uTime advances cleanly across t = 0.2 -> 1.0 within <= 1.76 HDR
  view.setTrap(makeTrap(id, 'swinging_pendulum_arch', 0, groundY, 0, { cyclePhase: 0.46 }));
  view.update(1 / 60, 0.2);
  const snapA = captureVisibleSnapshot(view.group);
  assert.ok(
    snapA.shaderTimes.length >= 1,
    'swinging_pendulum_arch must expose >= 1 visible rune-edge trail shader with uTime',
  );
  assert.ok(
    snapA.hdrPeakChannel <= MAX_PENDULUM_HDR + HDR_EPS,
    `swinging_pendulum_arch initial shader peak HDR must stay <= ${MAX_PENDULUM_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
  );

  for (let step = 1; step <= 8; step++) {
    view.update(0.1, 0.2 + step * 0.1);
    const curr = captureVisibleSnapshot(view.group);
    assert.ok(
      curr.hdrPeakChannel <= MAX_PENDULUM_HDR + HDR_EPS,
      `swinging_pendulum_arch shader peak HDR must stay <= ${MAX_PENDULUM_HDR} at step ${step} (got ${curr.hdrPeakChannel.toFixed(4)})`,
    );
  }
  const snapB = captureVisibleSnapshot(view.group);
  assert.equal(
    snapB.shaderTimes.length,
    snapA.shaderTimes.length,
    'swinging_pendulum_arch shader count must remain consistent',
  );
  for (let i = 0; i < snapA.shaderTimes.length; i++) {
    assert.ok(
      snapB.shaderTimes[i] > snapA.shaderTimes[i] + 0.1,
      `swinging_pendulum_arch rune-edge trail shader uTime[${i}] must advance (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
    );
  }

  assertCraftStandards(view.group, 'swinging_pendulum_arch@end');
  assertAllTransformsFinite(view.group, 'swinging_pendulum_arch@end');
  view.dispose();
});

// ----------------------------------------------------------------------------
// 5. Anticipation -> Explosive Snap -> Recovery Mechanical Cycle Audit
//    (`ember_brazier_jet` & `frost_spike_portcullis`)
// ----------------------------------------------------------------------------

test('ember_brazier_jet vent petals open wider (recovery -> anticipation -> eruption) with sharply peaking NormalBlending flame plume (<= 1.79 HDR), and frost_spike_portcullis 9 glacial spears rise dramatically (snapTopY - retractedTopY > 1.1m, <= 1.75 HDR)', () => {
  const groundY = 64.0;

  // Part A: ember_brazier_jet
  {
    const view = new DungeonTrapsView();
    const id = 'ember-cycle-1';

    view.setTrap(makeTrap(id, 'ember_brazier_jet', 0, groundY, 0, { cyclePhase: 0.92 }));
    view.update(1 / 60, 1.0);
    const recoveryMetrics = capturePerMeshWorldMetrics(view.group, 0, 0);
    const recoverySnap = captureVisibleSnapshot(view.group);
    assertCraftStandards(view.group, 'ember_brazier_jet@recovery(0.92)');

    view.setTrap(makeTrap(id, 'ember_brazier_jet', 0, groundY, 0, { cyclePhase: 0.24 }));
    view.update(1 / 60, 1.0);
    const anticMetrics = capturePerMeshWorldMetrics(view.group, 0, 0);
    const anticSnap = captureVisibleSnapshot(view.group);
    assertCraftStandards(view.group, 'ember_brazier_jet@anticipation(0.24)');

    view.setTrap(makeTrap(id, 'ember_brazier_jet', 0, groundY, 0, { cyclePhase: 0.46 }));
    view.update(1 / 60, 1.0);
    const eruptMetrics = capturePerMeshWorldMetrics(view.group, 0, 0);
    const eruptSnap = captureVisibleSnapshot(view.group);
    assertCraftStandards(view.group, 'ember_brazier_jet@eruption(0.46)');

    for (const [phaseLabel, snap] of [
      ['recovery(0.92)', recoverySnap],
      ['anticipation(0.24)', anticSnap],
      ['eruption(0.46)', eruptSnap],
    ] as const) {
      assert.ok(
        snap.hdrPeakChannel <= MAX_EMBER_HDR + HDR_EPS,
        `ember_brazier_jet@${phaseLabel} peak HDR must stay <= ${MAX_EMBER_HDR} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
    }

    // Audit vent petals: opaque non-emissive architectural meshes that open across 0.92 -> 0.24 -> 0.46
    let movingPetalCount = 0;
    let petalAngleAnticSum = 0;
    let petalAngleEruptSum = 0;
    let petalRadiusRecoverySum = 0;
    let petalRadiusAnticSum = 0;
    let petalRadiusEruptSum = 0;

    for (const [mesh, mErupt] of eruptMetrics.entries()) {
      if (!isOpaqueNonEmissiveArchMesh(mesh)) continue;
      const mRec = recoveryMetrics.get(mesh);
      const mAnt = anticMetrics.get(mesh);
      if (!mRec || !mAnt) continue;

      const angleRecToErupt = mRec.worldQuat.angleTo(mErupt.worldQuat);
      const radDiffRecToErupt = Math.abs(mErupt.meanRadiusXZ - mRec.meanRadiusXZ);
      if (angleRecToErupt > 0.02 || radDiffRecToErupt > 0.005) {
        movingPetalCount++;
        const angleRecToAnt = mRec.worldQuat.angleTo(mAnt.worldQuat);
        petalAngleAnticSum += angleRecToAnt;
        petalAngleEruptSum += angleRecToErupt;
        petalRadiusRecoverySum += mRec.meanRadiusXZ;
        petalRadiusAnticSum += mAnt.meanRadiusXZ;
        petalRadiusEruptSum += mErupt.meanRadiusXZ;
      }
    }

    assert.ok(
      movingPetalCount >= 1,
      `ember_brazier_jet must contain visible articulated vent petal meshes that open during eruption (found ${movingPetalCount})`,
    );
    const meanAngleAntic = petalAngleAnticSum / movingPetalCount;
    const meanAngleErupt = petalAngleEruptSum / movingPetalCount;
    const meanRadRec = petalRadiusRecoverySum / movingPetalCount;
    const meanRadAnt = petalRadiusAnticSum / movingPetalCount;
    const meanRadErupt = petalRadiusEruptSum / movingPetalCount;

    assert.ok(
      meanAngleAntic > 0.008 || meanRadAnt > meanRadRec + 0.002,
      `ember_brazier_jet vent petals must begin opening from recovery (0.92) -> anticipation (0.24) (angleAntic=${meanAngleAntic.toFixed(4)}, radRec=${meanRadRec.toFixed(4)} -> radAnt=${meanRadAnt.toFixed(4)})`,
    );
    assert.ok(
      meanAngleErupt > meanAngleAntic + 0.02,
      `ember_brazier_jet vent petals must open wider at eruption (0.46) than anticipation (0.24) (angleAntic=${meanAngleAntic.toFixed(4)}, angleErupt=${meanAngleErupt.toFixed(4)})`,
    );
    assert.ok(
      meanRadErupt > meanRadRec + 0.005,
      `ember_brazier_jet vent petals must flare outward radially from recovery -> eruption (radRec=${meanRadRec.toFixed(4)}, radErupt=${meanRadErupt.toFixed(4)})`,
    );

    // Audit flame plume: peaks sharply in scale/height at eruption (0.46) vs retracted (0.92)
    let bestPlumeGrowth = Number.NEGATIVE_INFINITY;
    let bestPlumeEruptHeight = 0;
    let bestPlumeRetractHeight = 0;
    let bestPlumeEruptScaleY = 0;
    let bestPlumeRetractScaleY = 0;
    let vfxEruptCount = 0;

    for (const [mesh, mErupt] of eruptMetrics.entries()) {
      if (!isVfxOrEmissiveMesh(mesh)) continue;
      vfxEruptCount++;
      const mRec = recoveryMetrics.get(mesh);
      const recHeight = mRec ? mRec.height : 0;
      const recScaleY = mRec ? mRec.worldScaleY : 0;
      const growth = mErupt.height - recHeight;
      if (growth > bestPlumeGrowth) {
        bestPlumeGrowth = growth;
        bestPlumeEruptHeight = mErupt.height;
        bestPlumeRetractHeight = recHeight;
        bestPlumeEruptScaleY = mErupt.worldScaleY;
        bestPlumeRetractScaleY = recScaleY;
      }
    }

    assert.ok(
      vfxEruptCount >= 1,
      `ember_brazier_jet must render >= 1 visible flame plume VFX mesh during eruption (got ${vfxEruptCount})`,
    );
    assert.ok(
      bestPlumeGrowth > 0.35,
      `ember_brazier_jet flame plume height must peak sharply at eruption (0.46) vs retracted (0.92) (retractH=${bestPlumeRetractHeight.toFixed(4)}, eruptH=${bestPlumeEruptHeight.toFixed(4)}, growth=${bestPlumeGrowth.toFixed(4)})`,
    );
    assert.ok(
      bestPlumeEruptScaleY > bestPlumeRetractScaleY * 1.25 || bestPlumeEruptHeight > bestPlumeRetractHeight * 1.35,
      `ember_brazier_jet flame plume must expand sharply at eruption (scaleY ${bestPlumeRetractScaleY.toFixed(3)} -> ${bestPlumeEruptScaleY.toFixed(3)}, height ${bestPlumeRetractHeight.toFixed(3)} -> ${bestPlumeEruptHeight.toFixed(3)})`,
    );

    view.dispose();
  }

  // Part B: frost_spike_portcullis
  {
    const view = new DungeonTrapsView();
    const id = 'frost-cycle-1';

    view.setTrap(makeTrap(id, 'frost_spike_portcullis', 0, groundY, 0, { cyclePhase: 0.92 }));
    view.update(1 / 60, 1.0);
    const retractedMetrics = capturePerMeshWorldMetrics(view.group, 0, 0);
    const retractedSnap = captureVisibleSnapshot(view.group);
    assertCraftStandards(view.group, 'frost_spike_portcullis@retracted(0.92)');

    view.setTrap(makeTrap(id, 'frost_spike_portcullis', 0, groundY, 0, { cyclePhase: 0.22 }));
    view.update(1 / 60, 1.0);
    const anticMetrics = capturePerMeshWorldMetrics(view.group, 0, 0);
    const anticSnap = captureVisibleSnapshot(view.group);
    assertCraftStandards(view.group, 'frost_spike_portcullis@anticipation(0.22)');

    view.setTrap(makeTrap(id, 'frost_spike_portcullis', 0, groundY, 0, { cyclePhase: 0.46 }));
    view.update(1 / 60, 1.0);
    const snapMetrics = capturePerMeshWorldMetrics(view.group, 0, 0);
    const snapSnap = captureVisibleSnapshot(view.group);
    assertCraftStandards(view.group, 'frost_spike_portcullis@snap(0.46)');

    for (const [phaseLabel, snap] of [
      ['retracted(0.92)', retractedSnap],
      ['anticipation(0.22)', anticSnap],
      ['snap(0.46)', snapSnap],
    ] as const) {
      assert.ok(
        snap.hdrPeakChannel <= MAX_FROST_HDR + HDR_EPS,
        `frost_spike_portcullis@${phaseLabel} peak HDR must stay <= ${MAX_FROST_HDR} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
    }

    // Identify rising glacial spear mesh(es) across 0.92 -> 0.22 -> 0.46 (excluding shader/depthWrite:false mist VFX)
    const risingSpears: Array<{ retractedTopY: number; anticTopY: number; snapTopY: number }> = [];
    for (const [mesh, mSnap] of snapMetrics.entries()) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const isSolidSpearCandidate = mats.some(
        (mat) => !(mat instanceof THREE.ShaderMaterial) && mat.depthWrite !== false,
      );
      if (!isSolidSpearCandidate) continue;

      const mRet = retractedMetrics.get(mesh);
      const mAnt = anticMetrics.get(mesh);
      const retractedTopY = mRet ? mRet.maxY : groundY;
      const anticTopY = mAnt ? mAnt.maxY : groundY;
      const snapTopY = mSnap.maxY;

      if (snapTopY - retractedTopY > 0.5) {
        risingSpears.push({ retractedTopY, anticTopY, snapTopY });
      }
    }

    assert.ok(
      risingSpears.length >= 1,
      `frost_spike_portcullis must have rising glacial spear geometry across 0.92 -> 0.22 -> 0.46 (found ${risingSpears.length} rising meshes)`,
    );

    let peakRetractedTopY = Number.NEGATIVE_INFINITY;
    let peakAnticTopY = Number.NEGATIVE_INFINITY;
    let peakSnapTopY = Number.NEGATIVE_INFINITY;

    for (const spear of risingSpears) {
      if (spear.retractedTopY > peakRetractedTopY) peakRetractedTopY = spear.retractedTopY;
      if (spear.anticTopY > peakAnticTopY) peakAnticTopY = spear.anticTopY;
      if (spear.snapTopY > peakSnapTopY) peakSnapTopY = spear.snapTopY;

      assert.ok(
        spear.anticTopY > spear.retractedTopY + 0.02,
        `frost_spike_portcullis rising spear must telegraph upward from retracted (0.92) -> anticipation (0.22) (${spear.retractedTopY.toFixed(4)} -> ${spear.anticTopY.toFixed(4)})`,
      );
      assert.ok(
        spear.snapTopY > spear.anticTopY + 0.5,
        `frost_spike_portcullis rising spear must snap explosively from anticipation (0.22) -> peak snap (0.46) (${spear.anticTopY.toFixed(4)} -> ${spear.snapTopY.toFixed(4)})`,
      );
    }

    const totalRise = peakSnapTopY - peakRetractedTopY;
    assert.ok(
      peakAnticTopY > peakRetractedTopY + 0.02,
      `frost_spike_portcullis spears must rise visibly during anticipation telegraph (retractedTopY=${peakRetractedTopY.toFixed(4)}, anticTopY=${peakAnticTopY.toFixed(4)})`,
    );
    assert.ok(
      totalRise > 1.1,
      `frost_spike_portcullis peak snap rise (snapTopY - retractedTopY = ${totalRise.toFixed(4)}m) must exceed 1.1m`,
    );

    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 6. Eclipse Gimbal Counter-Rotation, Void Beam Pulse & Proximity Armed Boost
// ----------------------------------------------------------------------------

test('eclipse_prism_turret gimbals counter-rotate across t=0.2..1.0 (rotDelta > 0.15), void beam ring shader advances uTime and pulses at discharge (0.46) vs idle (0.92) within <= 1.79 HDR, and proximity armed transition boosts armedFactor & glow (<= 1.805 HDR)', () => {
  const groundY = 64.0;
  const view = new DungeonTrapsView();
  const id = 'eclipse-audit-1';

  // Part A: Continuous gimbal counter-rotation & void beam shader uTime from t = 0.2 -> 1.0
  view.setTrap(makeTrap(id, 'eclipse_prism_turret', 0, groundY, 0, { armed: 0 }));
  view.update(1 / 60, 0.2, 28.0, groundY, 0.0);
  assert.equal(view.activeCount(), 1, 'eclipse_prism_turret must be active');
  assertCraftStandards(view.group, 'eclipse_prism_turret@0.2');

  const snapA = captureVisibleSnapshot(view.group);
  assert.ok(
    snapA.shaderTimes.length >= 1,
    'eclipse_prism_turret must expose >= 1 visible void beam/ring shader with uTime',
  );
  assert.ok(
    snapA.hdrPeakChannel <= MAX_ECLIPSE_HDR + HDR_EPS,
    `eclipse_prism_turret initial peak HDR must stay <= ${MAX_ECLIPSE_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
  );

  // Track individual visible rotating Object3Ds across t=0.2..1.0 to confirm multi-ring gimbal motion
  const initialRotations = new Map<THREE.Object3D, THREE.Euler>();
  view.group.traverse((obj) => {
    if (obj === view.group || !isEffectivelyVisible(obj, view.group)) return;
    initialRotations.set(obj, obj.rotation.clone());
  });

  let prevSnap = snapA;
  let rotDelta = 0;
  for (let i = 1; i <= 8; i++) {
    view.update(0.1, 0.2 + 0.1 * i, 28.0, groundY, 0.0);
    const currSnap = captureVisibleSnapshot(view.group);
    rotDelta += angularL1Diff(prevSnap.rotations, currSnap.rotations);
    assert.ok(
      currSnap.hdrPeakChannel <= MAX_ECLIPSE_HDR + HDR_EPS,
      `eclipse_prism_turret peak HDR must stay <= ${MAX_ECLIPSE_HDR} at step ${i} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertAllTransformsFinite(view.group, `eclipse_prism_turret@step-${i}`);
    prevSnap = currSnap;
  }

  const snapB = prevSnap;
  assert.equal(
    snapB.shaderTimes.length,
    snapA.shaderTimes.length,
    'eclipse_prism_turret shader count must remain consistent',
  );
  for (let i = 0; i < snapA.shaderTimes.length; i++) {
    assert.ok(
      snapB.shaderTimes[i] > snapA.shaderTimes[i] + 0.1,
      `eclipse_prism_turret void beam shader uTime[${i}] must advance (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
    );
  }
  assert.ok(
    rotDelta > 0.15,
    `eclipse_prism_turret gimbal rings must rotate continuously across t=0.2->1.0 (rotDelta=${rotDelta.toFixed(4)} <= 0.15)`,
  );

  let rotatingObjectCount = 0;
  for (const [obj, initEuler] of initialRotations.entries()) {
    const dx = Math.abs(Math.atan2(Math.sin(obj.rotation.x - initEuler.x), Math.cos(obj.rotation.x - initEuler.x)));
    const dy = Math.abs(Math.atan2(Math.sin(obj.rotation.y - initEuler.y), Math.cos(obj.rotation.y - initEuler.y)));
    const dz = Math.abs(Math.atan2(Math.sin(obj.rotation.z - initEuler.z), Math.cos(obj.rotation.z - initEuler.z)));
    if (dx + dy + dz > 0.02) rotatingObjectCount++;
  }
  assert.ok(
    rotatingObjectCount >= 2,
    `eclipse_prism_turret must have >= 2 counter-rotating gimbal/prism assemblies (found ${rotatingObjectCount})`,
  );

  // Part B: Void beam ring discharge pulse at cyclePhase 0.46 vs idle 0.92 (<= 1.79 HDR)
  view.setTrap(makeTrap(id, 'eclipse_prism_turret', 0, groundY, 0, { armed: 0, cyclePhase: 0.92 }));
  view.update(1 / 60, 1.0, 28.0, groundY, 0.0);
  const idlePulseSnap = captureVisibleSnapshot(view.group);
  const idleMetrics = capturePerMeshWorldMetrics(view.group, 0, 0);

  view.setTrap(makeTrap(id, 'eclipse_prism_turret', 0, groundY, 0, { armed: 0, cyclePhase: 0.46 }));
  view.update(1 / 60, 1.0, 28.0, groundY, 0.0);
  const dischargePulseSnap = captureVisibleSnapshot(view.group);
  const dischargeMetrics = capturePerMeshWorldMetrics(view.group, 0, 0);

  assert.ok(
    idlePulseSnap.hdrPeakChannel <= MAX_ECLIPSE_HDR + HDR_EPS,
    `eclipse_prism_turret idle phase HDR must stay <= ${MAX_ECLIPSE_HDR} (got ${idlePulseSnap.hdrPeakChannel.toFixed(4)})`,
  );
  assert.ok(
    dischargePulseSnap.hdrPeakChannel <= MAX_ECLIPSE_HDR + HDR_EPS,
    `eclipse_prism_turret discharge phase HDR must stay <= ${MAX_ECLIPSE_HDR} (got ${dischargePulseSnap.hdrPeakChannel.toFixed(4)})`,
  );

  let idleVfxScaleSum = 0;
  for (const [mesh, m] of idleMetrics.entries()) {
    if (isVfxOrEmissiveMesh(mesh)) idleVfxScaleSum += m.worldScaleY + m.height;
  }
  let dischargeVfxScaleSum = 0;
  for (const [mesh, m] of dischargeMetrics.entries()) {
    if (isVfxOrEmissiveMesh(mesh)) dischargeVfxScaleSum += m.worldScaleY + m.height;
  }

  const hdrPulseGain = dischargePulseSnap.hdrBrightnessSum - idlePulseSnap.hdrBrightnessSum;
  const uniformPulseGain = dischargePulseSnap.shaderNumericUniformsSum - idlePulseSnap.shaderNumericUniformsSum;
  const vfxPulseGain = dischargeVfxScaleSum - idleVfxScaleSum;
  assert.ok(
    hdrPulseGain > 0.02 || uniformPulseGain > 0.05 || vfxPulseGain > 0.05,
    `eclipse_prism_turret void beam must pulse visibly at discharge (0.46) vs idle (0.92) (hdrGain=${hdrPulseGain.toFixed(4)}, uniformGain=${uniformPulseGain.toFixed(4)}, vfxGain=${vfxPulseGain.toFixed(4)})`,
  );

  // Part C: Proximity armed transition (FAR px=28 < 0.05, CLOSE px=2.0 > 0.70 + higher HDR <= 1.805, explicit armed:1 with FAR > 0.70)
  let simTime = 2.0;
  const settleSteps = 20;
  view.setTrap(makeTrap(id, 'eclipse_prism_turret', 0, groundY, 0, { armed: 0, cyclePhase: 0.46 }));

  for (let i = 0; i < settleSteps; i++) {
    simTime += 0.1;
    view.update(0.1, simTime, 28.0, groundY, 0.0);
  }
  const farArmedFactor = view.getArmedFactor(id);
  assert.ok(
    Number.isFinite(farArmedFactor) && farArmedFactor < 0.05,
    `eclipse_prism_turret getArmedFactor must be < 0.05 when player is FAR at px=28 (got ${farArmedFactor})`,
  );
  const farSnap = captureVisibleSnapshot(view.group);
  assert.ok(
    farSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
    `eclipse_prism_turret FAR HDR peak must stay <= ${MAX_HDR_UNIFORM} (got ${farSnap.hdrPeakChannel.toFixed(4)})`,
  );

  for (let i = 0; i < settleSteps; i++) {
    simTime += 0.1;
    view.update(0.1, simTime, 2.0, groundY, 0.0);
  }
  const closeArmedFactor = view.getArmedFactor(id);
  assert.ok(
    Number.isFinite(closeArmedFactor) && closeArmedFactor > 0.7,
    `eclipse_prism_turret getArmedFactor must be > 0.70 when player is CLOSE at px=2.0 (got ${closeArmedFactor})`,
  );
  const closeSnap = captureVisibleSnapshot(view.group);
  assert.ok(
    closeSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
    `eclipse_prism_turret CLOSE HDR peak must stay <= ${MAX_HDR_UNIFORM} (got ${closeSnap.hdrPeakChannel.toFixed(4)})`,
  );
  assert.ok(
    closeSnap.hdrBrightnessSum > farSnap.hdrBrightnessSum,
    `eclipse_prism_turret CLOSE armed glow must be brighter than FAR idle glow (farHdrSum=${farSnap.hdrBrightnessSum.toFixed(4)}, closeHdrSum=${closeSnap.hdrBrightnessSum.toFixed(4)})`,
  );

  assertCraftStandards(view.group, 'eclipse_prism_turret@close-armed');
  assertAllTransformsFinite(view.group, 'eclipse_prism_turret@close-armed');

  // Explicit armed: 1 override holds armed > 0.70 even with FAR player (px = 28)
  view.setTrap(makeTrap(id, 'eclipse_prism_turret', 0, groundY, 0, { armed: 1, cyclePhase: 0.46 }));
  for (let i = 0; i < settleSteps; i++) {
    simTime += 0.1;
    view.update(0.1, simTime, 28.0, groundY, 0.0);
  }
  const explicitArmedFactor = view.getArmedFactor(id);
  assert.ok(
    Number.isFinite(explicitArmedFactor) && explicitArmedFactor > 0.7,
    `eclipse_prism_turret explicit armed:1 must hold getArmedFactor > 0.70 with FAR player (got ${explicitArmedFactor})`,
  );
  const explicitSnap = captureVisibleSnapshot(view.group);
  assert.ok(
    explicitSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
    `eclipse_prism_turret explicit armed:1 HDR peak must stay <= ${MAX_HDR_UNIFORM} (got ${explicitSnap.hdrPeakChannel.toFixed(4)})`,
  );

  view.dispose();
});

// ----------------------------------------------------------------------------
// 7. Zero-Allocation 24-Slot Pooling Capacity & Lifecycle Audit
// ----------------------------------------------------------------------------

test('DungeonTrapsView allocates a 24-slot pool by default, mounts 24 simultaneous traps, cleanly ignores a 25th, and handles setTrap/removeTrap/syncTraps/clear lifecycle', () => {
  const scene = new THREE.Scene();
  const view = new DungeonTrapsView(scene);

  assert.equal(
    view.maxTraps,
    24,
    `default DungeonTrapsView pool size must be 24 (got ${view.maxTraps})`,
  );
  assert.equal(view.activeCount(), 0, 'fresh DungeonTrapsView must start with activeCount() === 0');
  assert.deepEqual([...view.getActiveIds()], [], 'fresh DungeonTrapsView must start with empty getActiveIds()');
  assert.equal(
    view.getArmedFactor('missing-trap'),
    0,
    'getArmedFactor for unknown id must safely return 0',
  );

  // Mount 24 simultaneous traps filling the full default pool
  const fullPoolIds: string[] = [];
  for (let i = 0; i < 24; i++) {
    const id = `pool-trap-${String(i).padStart(2, '0')}`;
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    fullPoolIds.push(id);
    view.setTrap(makeTrap(id, kind, (i % 6) * 16 - 40, 64.0, Math.floor(i / 6) * 16 - 24));
  }
  view.update(1 / 60, 0.5, 0, 64, 0);

  assert.equal(view.activeCount(), 24, 'mounting 24 traps must set activeCount() === 24');
  assert.equal(view.getActiveIds().length, 24, 'getActiveIds().length must be 24');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [...fullPoolIds].sort(),
    'getActiveIds() must contain all 24 mounted trap IDs',
  );
  assertAllTransformsFinite(view.group, '24-slot-full-pool');

  // 25th trap beyond capacity must be cleanly rejected / ignored without throwing
  assert.doesNotThrow(
    () => view.setTrap(makeTrap('pool-trap-overflow-25', 'eclipse_prism_turret', 100, 64, 100)),
    'mounting a 25th trap beyond 24-slot capacity must not throw',
  );
  assert.equal(view.activeCount(), 24, '25th trap must not inflate activeCount() beyond 24');
  assert.equal(view.getActiveIds().length, 24, '25th trap must not expand getActiveIds() beyond 24');
  assert.equal(
    view.getActiveIds().includes('pool-trap-overflow-25'),
    false,
    '25th overflow trap must not be inserted into active IDs',
  );

  // clear() resets activeCount() to 0, clears getActiveIds(), and hides all meshes
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  assert.deepEqual([...view.getActiveIds()], [], 'clear() must empty getActiveIds()');
  assert.equal(captureVisibleSnapshot(view.group).visibleMeshCount, 0, 'clear() must hide all trap meshes');

  // setTrap upserts & kind-swaps (updating existing ID must not inflate activeCount())
  view.setTrap(makeTrap('t1', 'swinging_pendulum_arch', -15, 64, 0));
  assert.equal(view.activeCount(), 1, 'inserting t1 must set activeCount() === 1');
  assert.deepEqual([...view.getActiveIds()], ['t1'], 'getActiveIds() must contain t1');

  view.setTrap(makeTrap('t2', 'ember_brazier_jet', 15, 64, 0));
  assert.equal(view.activeCount(), 2, 'inserting t2 must set activeCount() === 2');
  assert.deepEqual([...view.getActiveIds()].sort(), ['t1', 't2'], 'getActiveIds() must contain t1 and t2');

  view.setTrap(
    makeTrap('t1', 'swinging_pendulum_arch', -18, 64, 6, { yaw: 1.1, scale: 1.1, armed: 0.8, cyclePhase: 0.46 }),
  );
  assert.equal(view.activeCount(), 2, 'upserting existing id t1 must not inflate activeCount()');

  view.setTrap(
    makeTrap('t1', 'frost_spike_portcullis', -18, 64, 6, { yaw: 0.4, scale: 1.0, armed: 1.0, cyclePhase: 0.46 }),
  );
  assert.equal(view.activeCount(), 2, 'kind-swap on existing id t1 must keep activeCount() === 2');
  assert.deepEqual([...view.getActiveIds()].sort(), ['t1', 't2'], 'kind-swap on t1 must keep active IDs intact');

  view.removeTrap('missing-id');
  assert.equal(view.activeCount(), 2, 'removing unknown id must be a safe no-op');

  view.removeTrap('t1');
  assert.equal(view.activeCount(), 1, 'removeTrap(t1) must decrement activeCount() to 1');
  assert.deepEqual([...view.getActiveIds()], ['t2'], 'getActiveIds() after removeTrap(t1) must contain only t2');

  view.removeTrap('t2');
  assert.equal(view.activeCount(), 0, 'removeTrap(t2) must decrement activeCount() to 0');
  assert.deepEqual([...view.getActiveIds()], [], 'getActiveIds() after removing all must be empty');

  // syncTraps adds/drops/swaps entries cleanly and hides dropped slots
  const allFour = makeAllFourTraps(64.0, { cyclePhase: 0.46 });
  view.syncTraps(allFour, 1 / 60, 0.5, 0, 64, 0);
  assert.equal(view.activeCount(), 4, 'syncTraps with 4 entries must set activeCount() === 4');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    allFour.map((t) => t.id).sort(),
    'getActiveIds() must match all 4 synced traps',
  );
  const snapAllFour = captureVisibleSnapshot(view.group);
  assert.ok(snapAllFour.visibleMeshCount >= 16, 'all 4 synced dungeon traps must be visible');

  // Drop 2 traps -> dropped slots must be hidden
  view.syncTraps([allFour[0], allFour[2]], 1 / 60, 0.6, 0, 64, 0);
  assert.equal(view.activeCount(), 2, 'syncTraps dropping 2 entries must set activeCount() === 2');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [allFour[0].id, allFour[2].id].sort(),
    'getActiveIds() must reflect the 2 remaining traps',
  );
  const snapTwo = captureVisibleSnapshot(view.group);
  assert.ok(
    snapTwo.visibleMeshCount < snapAllFour.visibleMeshCount,
    `dropped trap slots must be hidden (${snapTwo.visibleMeshCount} < ${snapAllFour.visibleMeshCount})`,
  );

  // Swap to a different set of 3 traps (drop 2, add 3)
  view.syncTraps(
    [
      allFour[1],
      allFour[3],
      makeTrap('extra-eclipse', 'eclipse_prism_turret', 0, 64, -20, { yaw: 0.8 }),
    ],
    1 / 60,
    0.7,
    0,
    64,
    0,
  );
  assert.equal(view.activeCount(), 3, 'syncTraps swap must set activeCount() === 3');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [allFour[1].id, allFour[3].id, 'extra-eclipse'].sort(),
    'getActiveIds() must match the swapped set of 3 traps',
  );

  // clear() once more before dispose
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  assert.equal(captureVisibleSnapshot(view.group).visibleMeshCount, 0, 'clear() must hide all trap meshes');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 8. 120-Frame Performance Budget, Bad-Input Resilience & Idempotent dispose()
// ----------------------------------------------------------------------------

test('DungeonTrapsView meets 120-frame budget across 8 active traps (< 300ms), resists bad inputs with clean recovery, and disposes idempotently', () => {
  const scene = new THREE.Scene();
  const view = new DungeonTrapsView(scene);

  const eightTraps = makeEightTraps(64.0);
  view.syncTraps(eightTraps, 1 / 60, 1.0, 0, 64, 0);
  assert.equal(view.activeCount(), 8, 'all 8 benchmark traps must be active');

  // Warm up 5 frames
  for (let i = 0; i < 5; i++) {
    view.update(1 / 60, 1.0 + i * (1 / 60), Math.sin(i) * 16, 64, Math.cos(i) * 16);
  }

  // 120-frame zero-hitch budget across 8 active dungeon traps
  const t0 = performance.now();
  for (let frame = 0; frame < 120; frame++) {
    const t = 2.0 + frame * (1 / 60);
    view.update(1 / 60, t, Math.sin(t) * 20, 64, Math.cos(t) * 18);
  }
  const elapsedMs = performance.now() - t0;
  assert.ok(
    elapsedMs < 300,
    `120-frame DungeonTrapsView budget (8 active traps) exceeded: total=${elapsedMs.toFixed(2)}ms (limit < 300ms)`,
  );
  assertAllTransformsFinite(view.group, '120-frame-benchmark');
  assertCraftStandards(view.group, '120-frame-benchmark');

  // NaN / Infinity / negative / huge dt, time, coords, yaw, scale, armed, cyclePhase, px/py/pz & unknown kind resilience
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
    for (const t of eightTraps) {
      const af = view.getArmedFactor(t.id);
      assert.ok(
        Number.isFinite(af) && af >= 0 && af <= 1,
        `bad update #${i}: getArmedFactor(${t.id}) must remain finite in [0, 1] (got ${af})`,
      );
    }
  }

  const badEntries: DungeonTrapEntry[] = [
    makeTrap('bad-coords', 'swinging_pendulum_arch', Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY),
    makeTrap('bad-yaw-scale', 'ember_brazier_jet', 0, 64, 0, {
      yaw: Number.NaN,
      scale: Number.POSITIVE_INFINITY,
    }),
    makeTrap('bad-scale-neg', 'frost_spike_portcullis', 0, 64, 0, {
      yaw: Number.POSITIVE_INFINITY,
      scale: -3.5,
    }),
    makeTrap('bad-scale-zero', 'eclipse_prism_turret', 0, 64, 0, { scale: 0 }),
    makeTrap('bad-scale-huge', 'eclipse_prism_turret', 0, 64, 0, { scale: 1e9 }),
    makeTrap('bad-armed-nan', 'swinging_pendulum_arch', 0, 64, 0, { armed: Number.NaN }),
    makeTrap('bad-armed-inf', 'ember_brazier_jet', 0, 64, 0, { armed: Number.POSITIVE_INFINITY }),
    makeTrap('bad-armed-neg', 'frost_spike_portcullis', 0, 64, 0, { armed: -4.2 }),
    makeTrap('bad-armed-huge', 'eclipse_prism_turret', 0, 64, 0, { armed: 1e6 }),
    makeTrap('bad-phase-nan', 'swinging_pendulum_arch', 0, 64, 0, { cyclePhase: Number.NaN }),
    makeTrap('bad-phase-inf', 'ember_brazier_jet', 0, 64, 0, { cyclePhase: Number.POSITIVE_INFINITY }),
    makeTrap('bad-phase-neginf', 'frost_spike_portcullis', 0, 64, 0, { cyclePhase: Number.NEGATIVE_INFINITY }),
    makeTrap('bad-phase-neg', 'eclipse_prism_turret', 0, 64, 0, { cyclePhase: -9.75 }),
    makeTrap('bad-phase-huge', 'frost_spike_portcullis', 0, 64, 0, { cyclePhase: 1e8 }),
    makeTrap('bad-kind', 'unknown_dungeon_trap' as unknown as DungeonTrapKind, 0, 64, 0),
  ];

  for (const entry of badEntries) {
    assert.doesNotThrow(() => view.setTrap(entry), `setTrap(${entry.id}) must not throw`);
    assert.doesNotThrow(
      () => view.update(1 / 60, 5.5, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY),
      `update after setTrap(${entry.id}) must not throw`,
    );
    assertAllTransformsFinite(view.group, `bad entry ${entry.id}`);
  }

  assert.doesNotThrow(
    () =>
      view.syncTraps(
        badEntries,
        Number.NaN,
        Number.POSITIVE_INFINITY,
        Number.NaN,
        Number.NEGATIVE_INFINITY,
        Number.POSITIVE_INFINITY,
      ),
    'syncTraps with bad entries and bad dt/time/player coords must not throw',
  );
  assertAllTransformsFinite(view.group, 'bad syncTraps');

  // Post-bad-input recovery
  view.syncTraps(eightTraps, 1 / 60, 6.0, 0, 64, 0);
  assert.equal(view.activeCount(), 8, 'view must recover cleanly to 8 active traps after NaN/bad inputs');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    eightTraps.map((t) => t.id).sort(),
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
  assert.doesNotThrow(() => view.setTrap(eightTraps[0]), 'setTrap() after dispose() must be a safe no-op');
  assert.doesNotThrow(() => view.removeTrap(eightTraps[0].id), 'removeTrap() after dispose() must be a safe no-op');
  assert.doesNotThrow(
    () => view.syncTraps(eightTraps, 1 / 60, 7.0, 0, 64, 0),
    'syncTraps() after dispose() must be a safe no-op',
  );
  assert.doesNotThrow(
    () => view.update(1 / 60, 7.1, 0, 64, 0),
    'update() after dispose() must be a safe no-op',
  );
  assert.equal(
    view.getArmedFactor(eightTraps[0].id),
    0,
    'getArmedFactor() after dispose() must safely return 0',
  );
  assert.equal(view.activeCount(), 0, 'post-dispose calls must keep activeCount() === 0');
  assert.deepEqual([...view.getActiveIds()], [], 'post-dispose calls must keep getActiveIds() empty');
  assert.equal(view.group.parent, null, 'post-dispose calls must not re-attach group to scene');
});

// ----------------------------------------------------------------------------
// 9. Regression Audits: Eclipse Gimbal Dish Clearance & Pendulum Trail Visibility
// ----------------------------------------------------------------------------

test('eclipse_prism_turret outer gimbal crown finial maintains >= 1.58m local minY (>= 0.06m clearance above 1.52m gilt dish petals) across all cyclePhases and outerRotZ angles', () => {
  const groundY = 64.0;
  const view = new DungeonTrapsView();
  const id = 'eclipse-clearance-reg';

  view.setTrap(makeTrap(id, 'eclipse_prism_turret', 0, groundY, 0, { armed: 1, cyclePhase: 0.32 }));
  view.update(1 / 60, 1.0);
  view.group.updateMatrixWorld(true);

  let staticMesh: THREE.Mesh | null = null;
  let gimbalOuterPivot: THREE.Object3D | null = null;
  let gimbalOuterMesh: THREE.Mesh | null = null;

  view.group.traverse((obj) => {
    if (!isEffectivelyVisible(obj, view.group)) return;
    if (obj instanceof THREE.Mesh && obj.name === 'eclipseTurretStatic') staticMesh = obj;
    if (obj.name === 'gimbalOuterPivot') gimbalOuterPivot = obj;
    if (obj instanceof THREE.Mesh && obj.name === 'eclipseGimbalOuter') gimbalOuterMesh = obj;
  });

  assert.ok(staticMesh !== null, 'eclipse_prism_turret must expose visible eclipseTurretStatic mesh');
  assert.ok(gimbalOuterPivot !== null, 'eclipse_prism_turret must expose visible gimbalOuterPivot');
  assert.ok(gimbalOuterMesh !== null, 'eclipse_prism_turret must expose visible eclipseGimbalOuter mesh');

  const dishBox = computeMeshExactWorldBox(staticMesh);
  const dishTopRelY = dishBox.max.y - groundY;
  assert.ok(
    dishTopRelY <= 1.53,
    `eclipse_prism_turret gilt relay dish maxY must stay <= 1.53m (got ${dishTopRelY.toFixed(4)}m)`,
  );

  // Sweep 24 deterministic cycle phases (including exact 0.32 where outerRotZ = Math.PI)
  let worstPhaseMinY = Number.POSITIVE_INFINITY;
  for (let i = 0; i <= 24; i++) {
    const phase = i === 24 ? 0.32 : (i / 24) * 0.999;
    view.setTrap(makeTrap(id, 'eclipse_prism_turret', 0, groundY, 0, { armed: 1, cyclePhase: phase }));
    view.update(1 / 60, 1.0 + i * 0.05);
    view.group.updateMatrixWorld(true);

    const gimbalBox = computeMeshExactWorldBox(gimbalOuterMesh);
    const relMinY = gimbalBox.min.y - groundY;
    const clearance = relMinY - dishTopRelY;
    if (relMinY < worstPhaseMinY) worstPhaseMinY = relMinY;

    assert.ok(
      relMinY >= 1.58,
      `eclipse_prism_turret outer gimbal finial dipped below 1.58m at phase=${phase.toFixed(3)} (minY=${relMinY.toFixed(4)}m)`,
    );
    assert.ok(
      clearance >= 0.06,
      `eclipse_prism_turret outer gimbal finial clearance above dish petals (${dishTopRelY.toFixed(4)}m) dropped below 0.06m at phase=${phase.toFixed(3)} (clearance=${clearance.toFixed(4)}m)`,
    );
  }

  // Direct full 360-deg outerRotZ sweep including exact Math.PI (crown finial straight down)
  const pivotRef: THREE.Object3D = gimbalOuterPivot;
  let worstAngleMinY = Number.POSITIVE_INFINITY;
  for (let s = 0; s < 16; s++) {
    const rotZ = (s / 16) * Math.PI * 2;
    pivotRef.rotation.set(0, 0, rotZ, 'YXZ');
    view.group.updateMatrixWorld(true);

    const gimbalBox = computeMeshExactWorldBox(gimbalOuterMesh);
    const relMinY = gimbalBox.min.y - groundY;
    const clearance = relMinY - dishTopRelY;
    if (relMinY < worstAngleMinY) worstAngleMinY = relMinY;

    assert.ok(
      relMinY >= 1.58,
      `eclipse_prism_turret outer gimbal finial dipped below 1.58m at outerRotZ=${rotZ.toFixed(3)} (minY=${relMinY.toFixed(4)}m)`,
    );
    assert.ok(
      clearance >= 0.06,
      `eclipse_prism_turret outer gimbal finial clearance above dish petals dropped below 0.06m at outerRotZ=${rotZ.toFixed(3)} (clearance=${clearance.toFixed(4)}m)`,
    );
  }

  assert.ok(worstPhaseMinY >= 1.58 && worstAngleMinY >= 1.58);
  view.dispose();
});

test('swinging_pendulum_arch motion-trail ribbon extends visibly beyond the opaque crescent blade half-width without clipping the basalt piers', () => {
  const groundY = 64.0;
  const view = new DungeonTrapsView();
  const id = 'pendulum-trail-reg';

  for (const phase of [0.25, 0.35, 0.46]) {
    view.setTrap(makeTrap(id, 'swinging_pendulum_arch', 0, groundY, 0, { armed: 1, cyclePhase: phase }));
    view.update(1 / 60, 1.0);
    view.group.updateMatrixWorld(true);

    let bladeMesh: THREE.Mesh | null = null;
    let trailMesh: THREE.Mesh | null = null;
    view.group.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (!isEffectivelyVisible(obj, view.group)) return;
      if (obj.name === 'pendulumGuillotineBody') bladeMesh = obj;
      if (obj.name === 'pendulumMotionTrail') trailMesh = obj;
    });

    assert.ok(bladeMesh !== null, `phase=${phase}: pendulumGuillotineBody must be visible`);
    assert.ok(trailMesh !== null, `phase=${phase}: pendulumMotionTrail must be visible`);

    const bladePos = (bladeMesh as THREE.Mesh).geometry.attributes.position as THREE.BufferAttribute;
    let bladeHalfWidth = 0;
    for (let i = 0; i < bladePos.count; i++) {
      const absX = Math.abs(bladePos.getX(i));
      if (absX > bladeHalfWidth) bladeHalfWidth = absX;
    }
    assert.ok(bladeHalfWidth > 0.35, `expected crescent blade half-width > 0.35m (got ${bladeHalfWidth.toFixed(4)}m)`);

    const tMesh = trailMesh as THREE.Mesh;
    const tMat = tMesh.material as THREE.ShaderMaterial;
    const uIntensity = Number(tMat.uniforms.uIntensity?.value ?? 0);
    const uMaxU = Number(tMat.uniforms.uMaxU?.value ?? 1);
    assert.ok(
      uIntensity > 0.35,
      `phase=${phase}: pendulumMotionTrail uIntensity must be bold (> 0.35, got ${uIntensity.toFixed(4)})`,
    );
    assert.ok(
      uMaxU > 0.5,
      `phase=${phase}: pendulumMotionTrail uMaxU must expose active slash arc (> 0.5, got ${uMaxU.toFixed(4)})`,
    );

    const trailPos = tMesh.geometry.attributes.position as THREE.BufferAttribute;
    const trailUv = tMesh.geometry.attributes.uv as THREE.BufferAttribute;
    const vWorld = new THREE.Vector3();
    let maxActiveLocalAbsX = 0;
    let maxActiveWorldAbsX = 0;
    let activeVertsBeyondBlade = 0;

    for (let i = 0; i < trailPos.count; i++) {
      const u = trailUv.getX(i);
      if (u > uMaxU + 1e-4) continue;
      const lx = Math.abs(trailPos.getX(i));
      if (lx > maxActiveLocalAbsX) maxActiveLocalAbsX = lx;
      if (lx > bladeHalfWidth + 0.05) activeVertsBeyondBlade++;

      vWorld.fromBufferAttribute(trailPos, i).applyMatrix4(tMesh.matrixWorld);
      const wx = Math.abs(vWorld.x);
      if (wx > maxActiveWorldAbsX) maxActiveWorldAbsX = wx;
    }

    assert.ok(
      maxActiveLocalAbsX > bladeHalfWidth + 0.35,
      `phase=${phase}: active trail ribbon must extend > 0.35m beyond crescent blade half-width (${bladeHalfWidth.toFixed(4)}m), got ${maxActiveLocalAbsX.toFixed(4)}m`,
    );
    assert.ok(
      activeVertsBeyondBlade >= 20,
      `phase=${phase}: expected >= 20 active trail vertices clearly outside opaque blade half-width (got ${activeVertsBeyondBlade})`,
    );
    assert.ok(
      maxActiveWorldAbsX < 1.3,
      `phase=${phase}: active trail ribbon must stay clear of basalt piers at |x|=1.32m (got max |worldX|=${maxActiveWorldAbsX.toFixed(4)}m)`,
    );
  }

  view.dispose();
});
