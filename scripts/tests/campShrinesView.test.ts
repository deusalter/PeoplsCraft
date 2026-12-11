// Unit & Craft Audit tests for Sculpted 3D Wayfarer Camp Shrines & Sanctuaries
// (`CampShrinesView`) — Milestone A26: verifies strict zero-BoxGeometry, zero-AdditiveBlending
// (NormalBlending only including every ShaderMaterial), sRGB-to-linear decoding
// (Math.pow(..., 2.2)), horizontal top-cap rim attenuation (ny * ny), ZERO unnamed THREE.Mesh or
// THREE.Group objects, WebGL2 ShaderMaterial `color` attribute guard (`vertexColors === true`
// paired with matching `geometry.attributes.color`), clamped HDR (CAMP_SHRINES_MAX_HDR === 1.8,
// effective vertexColor*materialColor <= 1.85, material colors, emissive*emissiveIntensity & shader
// Color uniforms <= 1.805, fragment shader vec3(1.8) + min/clamp), CAMP_SHRINES_PROXIMITY_RADIUS
// === 9.0, CAMP_SHRINES_DEFAULT_POOL_SIZE === 24, CAMP_SHRINES_TOP_CAP_MAX_LINEAR_LUMA === 0.65,
// CAMP_SHRINES_MAX_VERT_COLOR === 0.9, exact 4 CAMP_SHRINE_KINDS (`hearth_bonfire_shrine`,
// `frost_lantern_camp`, `sky_windchime_perch`, `eclipse_remembrance_altar`) & complete
// CAMP_SHRINE_SPECS metadata, mandatory top-cap linear luminance (<= 0.65 + 0.005) & max-vert-color
// (<= 0.90 + 0.005) guard across >= 50 upward-facing vertices per shrine, strict flush grounding
// (|minY - 64.0| <= 0.005) & sanctuary proportions (maxY - 64.0 in [2.30, 4.10], horizontal span
// in [2.10, 4.00]) across both unkindled and kindled states, live animations for
// `hearth_bonfire_shrine` (bonfire flame shader uTime, sparks & lantern <= 1.79 HDR),
// `frost_lantern_camp` (orbiting frost motes & cryo lantern sway <= 1.78 HDR),
// `sky_windchime_perch` (5 asynchronously rotating articulated windchime tube pivots rotDelta > 0.06
// & vertex-animated silk prayer ribbon ShaderMaterial with uTime + sin/cos, NormalBlending, <= 1.78 HDR),
// `eclipse_remembrance_altar` (counter-rotating bone-gold ash rings rotDelta > 0.15, >= 2 rotating
// assemblies <= 1.79 HDR), smooth monotonic `kindled: false -> true` transition via
// `getKindleFactor(id)` with HDR brightness boost (`kindledHdrSum > unkindledHdrSum`, <= 1.805 HDR)
// & `camPos` proximity presence boost, zero-allocation 24-slot pooling capacity & lifecycle
// (`maxShrines === 24`, 24 simultaneous shrines, 25th cleanly ignored, `setShrine`/`removeShrine`/
// `syncShrines`/`clear`), 120-frame performance budget across 8 active shrines (< 300ms),
// NaN/Infinity/negative/huge bad-input resilience & clean recovery, and idempotent `dispose()`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import {
  CAMP_SHRINE_KINDS,
  CAMP_SHRINE_SPECS,
  CAMP_SHRINES_DEFAULT_POOL_SIZE,
  CAMP_SHRINES_MAX_HDR,
  CAMP_SHRINES_MAX_VERT_COLOR,
  CAMP_SHRINES_PROXIMITY_RADIUS,
  CAMP_SHRINES_TOP_CAP_MAX_LINEAR_LUMA,
  CampShrinesView,
  type CampShrineInstance,
  type CampShrineKind,
} from '../../src/render/campShrinesView';

const CAMP_SHRINES_SRC = path.resolve(process.cwd(), 'src/render/campShrinesView.ts');
const MAX_EFFECTIVE_HDR = 1.85;
const MAX_HDR_UNIFORM = 1.805;
const MAX_PALETTE_HDR = 1.8;
const MAX_BONFIRE_HDR = 1.79;
const MAX_FROST_HDR = 1.78;
const MAX_WINDCHIME_HDR = 1.78;
const MAX_ECLIPSE_HDR = 1.79;
const TOP_CAP_MAX_LINEAR_LUMA = 0.65;
const TOP_CAP_LUMA_TOLERANCE = 0.005;
const MAX_VERT_COLOR_TOLERANCE = 0.005;
const HDR_EPS = 1e-4;

const EXPECTED_KINDS: readonly CampShrineKind[] = [
  'hearth_bonfire_shrine',
  'frost_lantern_camp',
  'sky_windchime_perch',
  'eclipse_remembrance_altar',
];

function makeShrine(
  id: string,
  kind: CampShrineKind,
  x: number,
  y: number,
  z: number,
  overrides: Partial<CampShrineInstance> = {},
): CampShrineInstance {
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

function makeAllFourShrines(
  baseY = 64.0,
  overrides: Partial<CampShrineInstance> = {},
): CampShrineInstance[] {
  return [
    makeShrine('shrine-hearth-1', 'hearth_bonfire_shrine', -14, baseY, -12, { yaw: 0.2, ...overrides }),
    makeShrine('shrine-frost-1', 'frost_lantern_camp', 14, baseY, -12, { yaw: -0.35, ...overrides }),
    makeShrine('shrine-sky-1', 'sky_windchime_perch', -14, baseY, 12, { yaw: 0.45, ...overrides }),
    makeShrine('shrine-eclipse-1', 'eclipse_remembrance_altar', 14, baseY, 12, { yaw: -0.25, ...overrides }),
  ];
}

function makeEightShrines(baseY = 64.0): CampShrineInstance[] {
  const entries: CampShrineInstance[] = [];
  for (let i = 0; i < 8; i++) {
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    const angle = (i / 8) * Math.PI * 2;
    const radius = 18;
    entries.push(
      makeShrine(
        `shrine-bench-${i}`,
        kind,
        Math.cos(angle) * radius,
        baseY,
        Math.sin(angle) * radius,
        {
          yaw: angle * 0.5,
          scale: 0.95 + (i % 3) * 0.05,
          kindled: i % 2 === 0,
          snapKindle: true,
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

interface RotationTrack {
  obj: THREE.Object3D;
  prevX: number;
  prevY: number;
  prevZ: number;
  accAbsDelta: number;
  accSignedX: number;
  accSignedY: number;
  accSignedZ: number;
  samples: Array<[number, number, number]>;
}

function beginRotationTracking(root: THREE.Object3D): Map<THREE.Object3D, RotationTrack> {
  const tracks = new Map<THREE.Object3D, RotationTrack>();
  root.traverse((obj) => {
    if (obj === root || !isEffectivelyVisible(obj, root)) return;
    tracks.set(obj, {
      obj,
      prevX: obj.rotation.x,
      prevY: obj.rotation.y,
      prevZ: obj.rotation.z,
      accAbsDelta: 0,
      accSignedX: 0,
      accSignedY: 0,
      accSignedZ: 0,
      samples: [[obj.rotation.x, obj.rotation.y, obj.rotation.z]],
    });
  });
  return tracks;
}

function sampleRotationTracking(
  root: THREE.Object3D,
  tracks: Map<THREE.Object3D, RotationTrack>,
): void {
  for (const [obj, tr] of tracks) {
    if (!isEffectivelyVisible(obj, root)) continue;
    const dx = angularDelta(tr.prevX, obj.rotation.x);
    const dy = angularDelta(tr.prevY, obj.rotation.y);
    const dz = angularDelta(tr.prevZ, obj.rotation.z);
    tr.accAbsDelta += Math.abs(dx) + Math.abs(dy) + Math.abs(dz);
    tr.accSignedX += dx;
    tr.accSignedY += dy;
    tr.accSignedZ += dz;
    tr.prevX = obj.rotation.x;
    tr.prevY = obj.rotation.y;
    tr.prevZ = obj.rotation.z;
    tr.samples.push([obj.rotation.x, obj.rotation.y, obj.rotation.z]);
  }
}

function trajectoryDifference(a: RotationTrack, b: RotationTrack): number {
  const n = Math.min(a.samples.length, b.samples.length);
  let diff = 0;
  for (let i = 0; i < n; i++) {
    diff +=
      Math.abs(angularDelta(a.samples[i][0], b.samples[i][0])) +
      Math.abs(angularDelta(a.samples[i][1], b.samples[i][1])) +
      Math.abs(angularDelta(a.samples[i][2], b.samples[i][2]));
  }
  return diff;
}

// ----------------------------------------------------------------------------
// 1. Static Source, 3D Craft, Named Meshes & WebGL2 Shader Safety Audit
// ----------------------------------------------------------------------------

test('CampShrinesView enforces zero BoxGeometry, zero AdditiveBlending, sRGB-to-linear decoding, horizontal top-cap rim attenuation, ZERO unnamed meshes/groups, WebGL2 color-attribute safety, exact constants/kinds/specs, clamped HDR <= 1.8 across all 4 shrines, and vec3(1.8) shader clamps', () => {
  const src = fs.readFileSync(CAMP_SHRINES_SRC, 'utf8');
  assert.equal(
    /\bBoxGeometry\b/.test(src),
    false,
    'src/render/campShrinesView.ts must contain ZERO BoxGeometry',
  );
  assert.equal(
    /\bBoxBufferGeometry\b/.test(src),
    false,
    'src/render/campShrinesView.ts must contain ZERO BoxBufferGeometry',
  );
  assert.equal(
    /\bAdditiveBlending\b/.test(src),
    false,
    'src/render/campShrinesView.ts must contain ZERO AdditiveBlending',
  );
  assert.ok(
    /Math\.pow\s*\([^)]*,\s*2\.2\s*\)/.test(src),
    'src/render/campShrinesView.ts must include sRGB-to-linear decoding via Math.pow(..., 2.2)',
  );
  assert.ok(
    /\bny\s*\*\s*ny\b/.test(src),
    'src/render/campShrinesView.ts vertex baker must include horizontal top-cap rim attenuation (ny * ny)',
  );

  assert.equal(
    CAMP_SHRINES_MAX_HDR,
    1.8,
    `CAMP_SHRINES_MAX_HDR must be strictly 1.8 (got ${CAMP_SHRINES_MAX_HDR})`,
  );
  assert.equal(
    CAMP_SHRINES_PROXIMITY_RADIUS,
    9.0,
    `CAMP_SHRINES_PROXIMITY_RADIUS must be strictly 9.0 (got ${CAMP_SHRINES_PROXIMITY_RADIUS})`,
  );
  assert.equal(
    CAMP_SHRINES_DEFAULT_POOL_SIZE,
    24,
    `CAMP_SHRINES_DEFAULT_POOL_SIZE must be strictly 24 (got ${CAMP_SHRINES_DEFAULT_POOL_SIZE})`,
  );
  assert.equal(
    CAMP_SHRINES_TOP_CAP_MAX_LINEAR_LUMA,
    0.65,
    `CAMP_SHRINES_TOP_CAP_MAX_LINEAR_LUMA must be strictly 0.65 (got ${CAMP_SHRINES_TOP_CAP_MAX_LINEAR_LUMA})`,
  );
  assert.equal(
    CAMP_SHRINES_MAX_VERT_COLOR,
    0.9,
    `CAMP_SHRINES_MAX_VERT_COLOR must be strictly 0.9 (got ${CAMP_SHRINES_MAX_VERT_COLOR})`,
  );

  assert.equal(
    CAMP_SHRINE_KINDS.length,
    EXPECTED_KINDS.length,
    `CAMP_SHRINE_KINDS must contain exactly ${EXPECTED_KINDS.length} camp shrine kinds`,
  );
  assert.deepEqual(
    [...CAMP_SHRINE_KINDS].sort(),
    [...EXPECTED_KINDS].sort(),
    'CAMP_SHRINE_KINDS must contain the exact 4 sculpted camp shrine kinds',
  );

  for (const kind of EXPECTED_KINDS) {
    const spec = CAMP_SHRINE_SPECS[kind];
    assert.ok(spec, `CAMP_SHRINE_SPECS.${kind} must be defined`);
    assert.equal(spec.kind, kind, `CAMP_SHRINE_SPECS.${kind}.kind must match key`);
    assert.ok(
      typeof spec.label === 'string' && spec.label.trim().length > 0,
      `CAMP_SHRINE_SPECS.${kind}.label must be a non-empty string`,
    );
    assert.ok(
      Number.isFinite(spec.footprintRadius) && spec.footprintRadius > 0,
      `CAMP_SHRINE_SPECS.${kind}.footprintRadius must be > 0 (got ${spec.footprintRadius})`,
    );
    assert.ok(
      Number.isFinite(spec.approxHeight) && spec.approxHeight >= 2.0 && spec.approxHeight <= 4.5,
      `CAMP_SHRINE_SPECS.${kind}.approxHeight must be in [2.0, 4.5] (got ${spec.approxHeight})`,
    );
    assert.ok(
      Number.isFinite(spec.maxHdr) && spec.maxHdr > 0 && spec.maxHdr <= MAX_PALETTE_HDR,
      `CAMP_SHRINE_SPECS.${kind}.maxHdr must be in (0, ${MAX_PALETTE_HDR}] (got ${spec.maxHdr})`,
    );
    const specRec = spec as unknown as Record<string, unknown>;
    if (typeof specRec.approxWidth === 'number') {
      assert.ok(
        Number.isFinite(specRec.approxWidth) && specRec.approxWidth > 0,
        `CAMP_SHRINE_SPECS.${kind}.approxWidth must be finite > 0`,
      );
    }
    if (typeof specRec.defaultScale === 'number') {
      assert.ok(
        Number.isFinite(specRec.defaultScale) && specRec.defaultScale > 0,
        `CAMP_SHRINE_SPECS.${kind}.defaultScale must be finite > 0`,
      );
    }
    for (const textKey of ['biomeTheme', 'biome', 'sanctuaryRole', 'realmTheme'] as const) {
      if (textKey in specRec && specRec[textKey] !== undefined) {
        assert.ok(
          typeof specRec[textKey] === 'string' && (specRec[textKey] as string).trim().length > 0,
          `CAMP_SHRINE_SPECS.${kind}.${textKey} must be a non-empty string`,
        );
      }
    }
  }

  const scene = new THREE.Scene();
  const view = new CampShrinesView(scene);
  assert.equal(view.group.parent, scene, 'CampShrinesView must mount its group into the supplied scene');
  if ('root' in view) {
    assert.equal(
      (view as { root?: THREE.Group }).root,
      view.group,
      'CampShrinesView.root must alias CampShrinesView.group',
    );
  }

  // Mount ALL 4 camp shrines simultaneously kindled (kindled: true, snapKindle: true) via syncShrines
  view.syncShrines(makeAllFourShrines(64.0, { kindled: true, snapKindle: true }), 1 / 60, 1.0);
  assert.equal(view.activeCount(), 4, 'all 4 camp shrines must be active simultaneously');

  const stats = assertCraftStandards(view.group, 'CampShrinesView(all-4-kinds@kindled=true)');
  assertAllTransformsFinite(view.group, 'CampShrinesView(all-4-kinds@kindled=true)');

  assert.ok(
    stats.totalGroups >= 5,
    `expected structured named THREE.Group hierarchy across all 4 shrines (got ${stats.totalGroups})`,
  );
  assert.ok(
    stats.totalMeshes >= 24,
    `expected richly sculpted multi-part camp shrines with >= 24 meshes (got ${stats.totalMeshes})`,
  );
  assert.ok(
    stats.visibleMeshes >= 24,
    `expected >= 24 visible sculpted meshes across all 4 camp shrines (got ${stats.visibleMeshes})`,
  );
  assert.ok(
    stats.visibleVertices >= 1000,
    `expected rich sculpted vertex budget across all 4 camp shrines (got ${stats.visibleVertices})`,
  );
  assert.ok(
    stats.visibleShaderMaterials >= 2,
    `expected >= 2 active ShaderMaterials across all 4 kindled shrines (got ${stats.visibleShaderMaterials})`,
  );

  view.dispose();
  assert.equal(view.group.parent, null, 'dispose() must detach group from scene');
});

// ----------------------------------------------------------------------------
// 2. Mandatory Top-Cap Linear Luminance (<= 0.65) & Max-Vert-Color (<= 0.90) Guard Audit
// ----------------------------------------------------------------------------

test('All 4 CampShrinesView shrines satisfy max-vert-color (<= 0.905) and top-cap linear luminance guard (ny > 0.5 => luma <= 0.655) across >= 50 upward-facing vertices per shrine', () => {
  const groundY = 64.0;
  const maxAllowedVertChannel = CAMP_SHRINES_MAX_VERT_COLOR + MAX_VERT_COLOR_TOLERANCE;
  const maxAllowedLuma = TOP_CAP_MAX_LINEAR_LUMA + TOP_CAP_LUMA_TOLERANCE;
  const view = new CampShrinesView();

  for (const kind of EXPECTED_KINDS) {
    view.clear();
    view.setShrine(
      makeShrine(`topcap-${kind}`, kind, 0, groundY, 0, { kindled: true, snapKindle: true }),
    );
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
            `${kind} (${obj.name}): vertex #${i} exceeded max-vert-color cap (${maxAllowedVertChannel.toFixed(4)}): raw=(${vr.toFixed(4)},${vg.toFixed(4)},${vb.toFixed(4)}), eff=(${r.toFixed(4)},${g.toFixed(4)},${b.toFixed(4)})`,
          );

          const ny = nrm.getY(i);
          if (ny <= 0.5) continue;

          upwardVertexCount++;
          const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          if (luma > peakTopCapLuma) peakTopCapLuma = luma;

          assert.ok(
            Number.isFinite(luma) && luma <= maxAllowedLuma,
            `${kind} (${obj.name}): top-cap vertex #${i} (ny=${ny.toFixed(3)}) exceeded linear luminance cap: luma=${luma.toFixed(4)} > ${maxAllowedLuma.toFixed(4)} (rgb=${r.toFixed(3)},${g.toFixed(3)},${b.toFixed(3)})`,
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

// ----------------------------------------------------------------------------
// 3. Strict Flush Grounding (|minY - 64.0| <= 0.005) & Sanctuary Proportions Audit
// ----------------------------------------------------------------------------

test('All 4 CampShrinesView shrines seat strictly flush on ground (|minY - 64.0| <= 0.005) with sanctuary height in [2.30, 4.10] and horizontal span in [2.10, 4.00] in BOTH unkindled and kindled states', () => {
  const groundY = 64.0;
  const view = new CampShrinesView();
  const states: Array<{ label: string; kindled: boolean }> = [
    { label: 'unkindled', kindled: false },
    { label: 'kindled', kindled: true },
  ];

  for (const kind of EXPECTED_KINDS) {
    for (const st of states) {
      view.clear();
      view.setShrine(
        makeShrine(`ground-${kind}`, kind, 0, groundY, 0, {
          kindled: st.kindled,
          snapKindle: true,
        }),
      );
      view.update(1 / 60, 1.0);
      view.group.updateMatrixWorld(true);
      assert.equal(view.activeCount(), 1, `${kind}@${st.label}: expected activeCount() === 1`);

      const bounds = computeVisibleStructuralWorldBounds(view.group);
      assert.ok(
        bounds.structuralMeshCount >= 1,
        `${kind}@${st.label}: expected >= 1 visible opaque structural mesh (got ${bounds.structuralMeshCount})`,
      );
      assert.equal(
        bounds.box.isEmpty(),
        false,
        `${kind}@${st.label}: structural bounding box must be non-empty`,
      );
      assert.ok(
        Number.isFinite(bounds.box.min.x) &&
          Number.isFinite(bounds.box.min.y) &&
          Number.isFinite(bounds.box.min.z) &&
          Number.isFinite(bounds.box.max.x) &&
          Number.isFinite(bounds.box.max.y) &&
          Number.isFinite(bounds.box.max.z),
        `${kind}@${st.label}: structural bounding box extents must be finite`,
      );

      const relMinY = bounds.box.min.y - groundY;
      const relMaxY = bounds.box.max.y - groundY;
      const spanX = bounds.box.max.x - bounds.box.min.x;
      const spanZ = bounds.box.max.z - bounds.box.min.z;
      const maxHorizSpan = Math.max(spanX, spanZ);

      assert.ok(
        Math.abs(relMinY) <= 0.005,
        `${kind}@${st.label}: shrine must seat flush on ground (|minY - ${groundY}| = ${Math.abs(relMinY).toFixed(5)} > 0.005, relMinY=${relMinY.toFixed(5)})`,
      );
      assert.ok(
        relMaxY >= 2.3 && relMaxY <= 4.1,
        `${kind}@${st.label}: sanctuary height must be in [2.30, 4.10] (maxY - ${groundY} = ${relMaxY.toFixed(4)})`,
      );
      assert.ok(
        maxHorizSpan >= 2.1 && maxHorizSpan <= 4.0 && spanX <= 4.0 && spanZ <= 4.0,
        `${kind}@${st.label}: horizontal span must be in [2.10, 4.00] (spanX=${spanX.toFixed(4)}, spanZ=${spanZ.toFixed(4)}, maxSpan=${maxHorizSpan.toFixed(4)})`,
      );

      assertCraftStandards(view.group, `grounding(${kind}@${st.label})`);
      assertAllTransformsFinite(view.group, `grounding(${kind}@${st.label})`);
    }
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 4. `hearth_bonfire_shrine` & `frost_lantern_camp` Live Animations
// ----------------------------------------------------------------------------

test('hearth_bonfire_shrine animates bonfire flame shader uTime, sparks & wayfarer lantern (motion + shaderTimeDelta > 0.08, <= 1.79 HDR) and frost_lantern_camp animates orbiting frost motes & cryo lantern sway (posDelta + rotDelta + shaderTimeDelta > 0.08, <= 1.78 HDR)', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(24.0, groundY, 0.0);

  // Part A: hearth_bonfire_shrine
  {
    const view = new CampShrinesView();
    view.setShrine(
      makeShrine('anim-hearth', 'hearth_bonfire_shrine', 0, groundY, 0, {
        kindled: true,
        snapKindle: true,
      }),
    );
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'hearth_bonfire_shrine@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_BONFIRE_HDR + HDR_EPS,
      `hearth_bonfire_shrine@t=0.2 peak HDR must stay <= ${MAX_BONFIRE_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `hearth_bonfire_shrine must expose >= 1 visible bonfire flame shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    let prevSnap = snapA;
    let motion = 0;
    for (let step = 1; step <= 8; step++) {
      const simTime = 0.2 + step * 0.1;
      view.update(0.1, simTime, farCam);
      const currSnap = captureVisibleSnapshot(view.group);
      motion +=
        l1Diff(prevSnap.positions, currSnap.positions) +
        angularL1Diff(prevSnap.rotations, currSnap.rotations) +
        l1Diff(prevSnap.scales, currSnap.scales);

      assert.ok(
        currSnap.hdrPeakChannel <= MAX_BONFIRE_HDR + HDR_EPS,
        `hearth_bonfire_shrine@step-${step} peak HDR must stay <= ${MAX_BONFIRE_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `hearth_bonfire_shrine@step-${step}`);
      prevSnap = currSnap;
    }

    const snapB = prevSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'hearth_bonfire_shrine shader count must remain consistent across t = 0.2 -> 1.0',
    );

    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `hearth_bonfire_shrine bonfire flame shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    assert.ok(
      motion > 0.02,
      `hearth_bonfire_shrine sparks / wayfarer lantern must animate visibly (got motion=${motion.toFixed(5)})`,
    );
    assert.ok(
      motion + shaderTimeDelta > 0.08,
      `hearth_bonfire_shrine motion + shaderTimeDelta must exceed 0.08 (motion=${motion.toFixed(4)}, shaderTimeDelta=${shaderTimeDelta.toFixed(4)})`,
    );

    assertCraftStandards(view.group, 'hearth_bonfire_shrine@t=1.0');
    view.dispose();
  }

  // Part B: frost_lantern_camp
  {
    const view = new CampShrinesView();
    view.setShrine(
      makeShrine('anim-frost', 'frost_lantern_camp', 0, groundY, 0, {
        kindled: true,
        snapKindle: true,
      }),
    );
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'frost_lantern_camp@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_FROST_HDR + HDR_EPS,
      `frost_lantern_camp@t=0.2 peak HDR must stay <= ${MAX_FROST_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );

    let prevSnap = snapA;
    let posDelta = 0;
    let rotDelta = 0;
    for (let step = 1; step <= 8; step++) {
      const simTime = 0.2 + step * 0.1;
      view.update(0.1, simTime, farCam);
      const currSnap = captureVisibleSnapshot(view.group);
      posDelta += l1Diff(prevSnap.positions, currSnap.positions);
      rotDelta += angularL1Diff(prevSnap.rotations, currSnap.rotations);

      assert.ok(
        currSnap.hdrPeakChannel <= MAX_FROST_HDR + HDR_EPS,
        `frost_lantern_camp@step-${step} peak HDR must stay <= ${MAX_FROST_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `frost_lantern_camp@step-${step}`);
      prevSnap = currSnap;
    }

    const snapB = prevSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'frost_lantern_camp shader count must remain consistent across t = 0.2 -> 1.0',
    );

    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `frost_lantern_camp shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    assert.ok(
      posDelta + rotDelta > 0.02,
      `frost_lantern_camp orbiting frost motes & cryo lantern sway must produce measurable transform motion (posDelta=${posDelta.toFixed(5)}, rotDelta=${rotDelta.toFixed(5)})`,
    );
    assert.ok(
      posDelta + rotDelta + shaderTimeDelta > 0.08,
      `frost_lantern_camp posDelta + rotDelta + shaderTimeDelta must exceed 0.08 (pos=${posDelta.toFixed(4)}, rot=${rotDelta.toFixed(4)}, shader=${shaderTimeDelta.toFixed(4)})`,
    );

    assertCraftStandards(view.group, 'frost_lantern_camp@t=1.0');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 5. `sky_windchime_perch` Articulated 5 Windchime Tubes & Vertex-Animated Silk Prayer Ribbons
// ----------------------------------------------------------------------------

test('sky_windchime_perch articulates all 5 windchime tube pivots asynchronously across t = 0.2 -> 1.0 (rotDelta > 0.06) and animates silk prayer ribbon ShaderMaterial with uTime + sin/cos vertex displacement, NormalBlending, and <= 1.78 HDR', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(24.0, groundY, 0.0);
  const view = new CampShrinesView();

  view.setShrine(
    makeShrine('anim-sky', 'sky_windchime_perch', 0, groundY, 0, {
      kindled: true,
      snapKindle: true,
    }),
  );
  view.update(1 / 60, 0.2, farCam);

  assertCraftStandards(view.group, 'sky_windchime_perch@t=0.2');
  const snapA = captureVisibleSnapshot(view.group);
  assert.ok(
    snapA.hdrPeakChannel <= MAX_WINDCHIME_HDR + HDR_EPS,
    `sky_windchime_perch@t=0.2 peak HDR must stay <= ${MAX_WINDCHIME_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
  );

  // Locate visible vertex-animated silk prayer ribbon ShaderMaterial(s) at t = 0.2
  interface RibbonShaderRecord {
    meshName: string;
    mat: THREE.ShaderMaterial;
    initialUTime: number;
  }
  const ribbonShaders: RibbonShaderRecord[] = [];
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
          `sky_windchime_perch (${obj.name}): silk prayer ribbon ShaderMaterial must use NormalBlending`,
        );
        assert.ok(
          typeof uTimeVal === 'number' && Number.isFinite(uTimeVal),
          `sky_windchime_perch (${obj.name}): vertex-animated ribbon ShaderMaterial must expose finite numeric uTime uniform`,
        );
        ribbonShaders.push({
          meshName: obj.name,
          mat,
          initialUTime: uTimeVal,
        });
      }
    }
  });

  assert.ok(
    ribbonShaders.length >= 1,
    'sky_windchime_perch must expose >= 1 visible silk prayer ribbon ShaderMaterial whose vertexShader uses uTime + sin/cos',
  );

  const tracks = beginRotationTracking(view.group);
  for (let step = 1; step <= 8; step++) {
    const simTime = 0.2 + step * 0.1;
    view.update(0.1, simTime, farCam);
    sampleRotationTracking(view.group, tracks);

    const currSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      currSnap.hdrPeakChannel <= MAX_WINDCHIME_HDR + HDR_EPS,
      `sky_windchime_perch@step-${step} peak HDR must stay <= ${MAX_WINDCHIME_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertAllTransformsFinite(view.group, `sky_windchime_perch@step-${step}`);
  }

  // Verify silk prayer ribbon shader uTime advances across t = 0.2 -> 1.0
  for (const rec of ribbonShaders) {
    const finalUTime = rec.mat.uniforms.uTime?.value;
    assert.ok(
      typeof finalUTime === 'number' && Number.isFinite(finalUTime),
      `sky_windchime_perch (${rec.meshName}): final uTime must be finite`,
    );
    assert.ok(
      finalUTime - rec.initialUTime > 0.1,
      `sky_windchime_perch (${rec.meshName}): silk prayer ribbon shader uTime must advance (${rec.initialUTime} -> ${finalUTime})`,
    );
  }

  // Verify all 5 articulated windchime tube pivots rotate asynchronously
  const allRotating = [...tracks.values()].filter((tr) => tr.accAbsDelta > 0.002);
  const namedChimeRotating = allRotating.filter((tr) => /chime|tube/i.test(tr.obj.name));
  const chimePivots = namedChimeRotating.length >= 5 ? namedChimeRotating : allRotating;

  assert.ok(
    chimePivots.length >= 5,
    `sky_windchime_perch must articulate >= 5 rotating windchime tube pivots (found ${chimePivots.length} total rotating, ${namedChimeRotating.length} chime/tube-named)`,
  );

  // Pick the 5 primary windchime pivots (prefer chime/tube-named sorted by motion, else top 5)
  const topFive = [...chimePivots]
    .sort((a, b) => b.accAbsDelta - a.accAbsDelta)
    .slice(0, 5);

  const chimeRotDelta = topFive.reduce((sum, tr) => sum + tr.accAbsDelta, 0);
  assert.ok(
    chimeRotDelta > 0.06,
    `sky_windchime_perch 5 windchime tube pivots total rotDelta must exceed 0.06 (got ${chimeRotDelta.toFixed(5)})`,
  );

  // Asynchronous check: verify the 5 pivots follow distinct phase trajectories (not rigid unison)
  const distinctGroups: RotationTrack[] = [];
  let maxPairwiseDiff = 0;
  for (let i = 0; i < topFive.length; i++) {
    let matchedExisting = false;
    for (const rep of distinctGroups) {
      if (trajectoryDifference(topFive[i], rep) <= 1e-4) {
        matchedExisting = true;
        break;
      }
    }
    if (!matchedExisting) distinctGroups.push(topFive[i]);

    for (let j = i + 1; j < topFive.length; j++) {
      const d = trajectoryDifference(topFive[i], topFive[j]);
      if (d > maxPairwiseDiff) maxPairwiseDiff = d;
    }
  }

  assert.ok(
    distinctGroups.length >= 4 && maxPairwiseDiff > 0.005,
    `sky_windchime_perch 5 windchime tube pivots must rotate asynchronously rather than in rigid unison (distinctTrajectories=${distinctGroups.length}, maxPairwiseDiff=${maxPairwiseDiff.toFixed(5)})`,
  );

  assertCraftStandards(view.group, 'sky_windchime_perch@t=1.0');
  view.dispose();
});

// ----------------------------------------------------------------------------
// 6. `eclipse_remembrance_altar` Counter-Rotating Ash Rings & Kindled / Unkindled Transition Audit
// ----------------------------------------------------------------------------

test('eclipse_remembrance_altar counter-rotates >= 2 ash ring assemblies (rotDelta > 0.15, <= 1.79 HDR), smoothly ramps kindled: false -> true monotonically via getKindleFactor(id) with HDR brightness boost, and responds to camPos proximity presence within <= 1.805 HDR', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(30.0, groundY, 0.0);
  const closeCam = new THREE.Vector3(2.0, groundY, 0.0);

  // Part A: Counter-rotating bone-gold ash rings on eclipse_remembrance_altar
  {
    const view = new CampShrinesView();
    view.setShrine(
      makeShrine('anim-eclipse', 'eclipse_remembrance_altar', 0, groundY, 0, {
        kindled: true,
        snapKindle: true,
      }),
    );
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'eclipse_remembrance_altar@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_ECLIPSE_HDR + HDR_EPS,
      `eclipse_remembrance_altar@t=0.2 peak HDR must stay <= ${MAX_ECLIPSE_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );

    const tracks = beginRotationTracking(view.group);
    for (let step = 1; step <= 8; step++) {
      const simTime = 0.2 + step * 0.1;
      view.update(0.1, simTime, farCam);
      sampleRotationTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_ECLIPSE_HDR + HDR_EPS,
        `eclipse_remembrance_altar@step-${step} peak HDR must stay <= ${MAX_ECLIPSE_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `eclipse_remembrance_altar@step-${step}`);
    }

    const rotatingAssemblies = [...tracks.values()].filter((tr) => tr.accAbsDelta > 0.05);
    const totalRotDelta = rotatingAssemblies.reduce((sum, tr) => sum + tr.accAbsDelta, 0);

    assert.ok(
      rotatingAssemblies.length >= 2,
      `eclipse_remembrance_altar must have >= 2 continuously rotating ring assemblies (got ${rotatingAssemblies.length})`,
    );
    assert.ok(
      totalRotDelta > 0.15,
      `eclipse_remembrance_altar ash rings rotDelta must exceed 0.15 across t = 0.2 -> 1.0 (got ${totalRotDelta.toFixed(5)})`,
    );

    // Verify counter-rotation / opposing angular velocity directions between rotating assemblies
    let minAxisDot = 1;
    for (let i = 0; i < rotatingAssemblies.length; i++) {
      const a = rotatingAssemblies[i];
      const lenA = Math.hypot(a.accSignedX, a.accSignedY, a.accSignedZ);
      if (lenA < 1e-5) continue;
      for (let j = i + 1; j < rotatingAssemblies.length; j++) {
        const b = rotatingAssemblies[j];
        const lenB = Math.hypot(b.accSignedX, b.accSignedY, b.accSignedZ);
        if (lenB < 1e-5) continue;
        const dot =
          (a.accSignedX * b.accSignedX +
            a.accSignedY * b.accSignedY +
            a.accSignedZ * b.accSignedZ) /
          (lenA * lenB);
        if (dot < minAxisDot) minAxisDot = dot;
      }
    }
    assert.ok(
      minAxisDot < 0.2,
      `eclipse_remembrance_altar rotating rings must counter-rotate or oppose axes rather than spinning in lockstep (minAxisDot=${minAxisDot.toFixed(4)})`,
    );

    assertCraftStandards(view.group, 'eclipse_remembrance_altar@t=1.0');
    view.dispose();
  }

  // Part B: Smooth monotonic kindled: false -> true ramp without snapKindle + HDR brightness boost
  {
    const id = 'kindle-ramp-eclipse';
    const view = new CampShrinesView();
    view.setShrine(
      makeShrine(id, 'eclipse_remembrance_altar', 0, groundY, 0, {
        kindled: false,
        snapKindle: true,
      }),
    );
    view.update(1 / 60, 0.1, farCam);
    assert.ok(
      view.getKindleFactor(id) < 0.01,
      `initial snapped unkindled getKindleFactor must be ~0 (got ${view.getKindleFactor(id)})`,
    );

    // Command kindled: true WITHOUT snapKindle -> must smoothly ramp monotonically from 0 toward 1
    view.setShrine(
      makeShrine(id, 'eclipse_remembrance_altar', 0, groundY, 0, {
        kindled: true,
      }),
    );

    let prevFactor = view.getKindleFactor(id);
    let sawIntermediate = false;
    const totalTicks = 120;

    for (let tick = 1; tick <= totalTicks; tick++) {
      view.update(1 / 60, 0.1 + tick * (1 / 60), farCam);
      const curFactor = view.getKindleFactor(id);
      assert.ok(
        Number.isFinite(curFactor) && curFactor >= 0 && curFactor <= 1,
        `tick ${tick}: getKindleFactor must remain finite in [0, 1] (got ${curFactor})`,
      );
      assert.ok(
        curFactor >= prevFactor - 1e-6,
        `tick ${tick}: kindle ramp must be monotonically non-decreasing (${prevFactor.toFixed(5)} -> ${curFactor.toFixed(5)})`,
      );
      if (tick === 1) {
        assert.ok(
          curFactor > 0.0 && curFactor < 0.95,
          `tick 1: omitting snapKindle must ramp smoothly instead of teleporting to 1.0 (got ${curFactor.toFixed(5)})`,
        );
      }
      if (curFactor > 0.08 && curFactor < 0.92) {
        sawIntermediate = true;
      }

      const snap = captureVisibleSnapshot(view.group);
      assert.ok(
        snap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `tick ${tick}: kindle ramp peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `kindle-ramp-tick-${tick}`);
      prevFactor = curFactor;
    }

    assert.equal(
      sawIntermediate,
      true,
      'smooth kindled: false -> true ramp must pass through intermediate values in (0.08, 0.92)',
    );
    assert.ok(
      prevFactor > 0.85,
      `after ${totalTicks} ticks (2.0s), getKindleFactor must approach 1.0 (got ${prevFactor.toFixed(5)})`,
    );
    view.dispose();

    // Phase-matched unkindled vs kindled HDR brightness comparison at identical timestamp
    const unkindledView = new CampShrinesView();
    unkindledView.setShrine(
      makeShrine('cmp-unkindled', 'eclipse_remembrance_altar', 0, groundY, 0, {
        kindled: false,
        snapKindle: true,
      }),
    );
    unkindledView.update(1 / 60, 1.0, farCam);
    const unkindledSnap = captureVisibleSnapshot(unkindledView.group);
    assert.ok(
      unkindledSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `unkindled shrine peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${unkindledSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertCraftStandards(unkindledView.group, 'eclipse_remembrance_altar@unkindled');
    unkindledView.dispose();

    const kindledView = new CampShrinesView();
    kindledView.setShrine(
      makeShrine('cmp-kindled', 'eclipse_remembrance_altar', 0, groundY, 0, {
        kindled: true,
        snapKindle: true,
      }),
    );
    kindledView.update(1 / 60, 1.0, farCam);
    const kindledSnap = captureVisibleSnapshot(kindledView.group);
    assert.ok(
      kindledSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `kindled shrine peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${kindledSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertCraftStandards(kindledView.group, 'eclipse_remembrance_altar@kindled');
    kindledView.dispose();

    assert.ok(
      kindledSnap.hdrBrightnessSum > unkindledSnap.hdrBrightnessSum + 0.02,
      `kindled shrine must visibly boost flame/glow HDR brightness over unkindled (unkindled=${unkindledSnap.hdrBrightnessSum.toFixed(4)}, kindled=${kindledSnap.hdrBrightnessSum.toFixed(4)})`,
    );
  }

  // Part C: camPos proximity presence boost (FAR camPos=30m vs CLOSE camPos=2m inside 9.0m radius)
  {
    const id = 'prox-presence-eclipse';

    const farView = new CampShrinesView();
    farView.setShrine(
      makeShrine(id, 'eclipse_remembrance_altar', 0, groundY, 0, {
        kindled: true,
        snapKindle: true,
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

    const closeView = new CampShrinesView();
    closeView.setShrine(
      makeShrine(id, 'eclipse_remembrance_altar', 0, groundY, 0, {
        kindled: true,
        snapKindle: true,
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
      `camPos proximity inside CAMP_SHRINES_PROXIMITY_RADIUS (9.0m) must boost sanctuary glow/presence (far=${farPresenceScore.toFixed(4)}, close=${closePresenceScore.toFixed(4)}, farHdr=${farSnap.hdrBrightnessSum.toFixed(4)}, closeHdr=${closeSnap.hdrBrightnessSum.toFixed(4)})`,
    );
  }
});

// ----------------------------------------------------------------------------
// 7. Zero-Allocation 24-Slot Pooling Capacity & Lifecycle Audit
// ----------------------------------------------------------------------------

test('CampShrinesView allocates a 24-slot pool by default, mounts 24 simultaneous shrines, cleanly ignores a 25th, and handles setShrine/removeShrine/syncShrines/clear lifecycle', () => {
  const scene = new THREE.Scene();
  const view = new CampShrinesView(scene);
  const originCam = new THREE.Vector3(0, 64, 0);

  assert.equal(
    view.maxShrines,
    24,
    `default CampShrinesView pool size must be 24 (got ${view.maxShrines})`,
  );
  assert.equal(view.activeCount(), 0, 'fresh CampShrinesView must start with activeCount() === 0');
  assert.deepEqual(
    [...view.getActiveIds()],
    [],
    'fresh CampShrinesView must start with empty getActiveIds()',
  );
  assert.equal(
    view.getKindleFactor('missing-shrine'),
    0,
    'getKindleFactor for unknown id must safely return 0',
  );

  // Mount 24 simultaneous shrines filling the full default pool
  const fullPoolIds: string[] = [];
  for (let i = 0; i < 24; i++) {
    const id = `pool-shrine-${String(i).padStart(2, '0')}`;
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    fullPoolIds.push(id);
    const added = view.setShrine(
      makeShrine(id, kind, (i % 6) * 10 - 25, 64.0, Math.floor(i / 6) * 10 - 15, {
        kindled: i % 2 === 0,
        snapKindle: true,
      }),
    );
    assert.equal(added, true, `mounting shrine #${i + 1} within 24-slot capacity must return true`);
  }
  view.update(1 / 60, 0.5, originCam);

  assert.equal(view.activeCount(), 24, 'mounting 24 shrines must set activeCount() === 24');
  assert.equal(view.getActiveIds().length, 24, 'getActiveIds().length must be 24');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [...fullPoolIds].sort(),
    'getActiveIds() must contain all 24 mounted shrine IDs',
  );
  assertAllTransformsFinite(view.group, '24-slot-full-pool');

  // 25th shrine beyond capacity must be cleanly rejected / ignored without throwing
  let overflowResult = true;
  assert.doesNotThrow(() => {
    overflowResult = view.setShrine(
      makeShrine('pool-shrine-overflow-25', 'eclipse_remembrance_altar', 100, 64, 100),
    );
  }, 'mounting a 25th shrine beyond 24-slot capacity must not throw');
  assert.equal(overflowResult, false, '25th overflow shrine setShrine() must return false');
  assert.equal(view.activeCount(), 24, '25th shrine must not inflate activeCount() beyond 24');
  assert.equal(view.getActiveIds().length, 24, '25th shrine must not expand getActiveIds() beyond 24');
  assert.equal(
    view.getActiveIds().includes('pool-shrine-overflow-25'),
    false,
    '25th overflow shrine must not be inserted into active IDs',
  );

  // clear() resets activeCount() to 0, clears getActiveIds(), and hides all meshes
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  assert.deepEqual([...view.getActiveIds()], [], 'clear() must empty getActiveIds()');
  assert.equal(
    captureVisibleSnapshot(view.group).visibleMeshCount,
    0,
    'clear() must hide all shrine meshes',
  );

  // setShrine upserts & kind-swaps (updating existing ID must not inflate activeCount())
  assert.equal(view.setShrine(makeShrine('s1', 'hearth_bonfire_shrine', -10, 64, 0)), true);
  assert.equal(view.activeCount(), 1, 'inserting s1 must set activeCount() === 1');
  assert.deepEqual([...view.getActiveIds()], ['s1'], 'getActiveIds() must contain s1');

  assert.equal(view.setShrine(makeShrine('s2', 'frost_lantern_camp', 10, 64, 0)), true);
  assert.equal(view.activeCount(), 2, 'inserting s2 must set activeCount() === 2');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    ['s1', 's2'],
    'getActiveIds() must contain s1 and s2',
  );

  assert.equal(
    view.setShrine(
      makeShrine('s1', 'hearth_bonfire_shrine', -12, 64, 4, {
        yaw: 1.1,
        scale: 1.08,
        kindled: true,
        snapKindle: true,
      }),
    ),
    true,
  );
  assert.equal(view.activeCount(), 2, 'upserting existing id s1 must not inflate activeCount()');

  assert.equal(
    view.setShrine(
      makeShrine('s1', 'sky_windchime_perch', -12, 64, 4, {
        yaw: 0.4,
        scale: 1.0,
        kindled: true,
        snapKindle: true,
      }),
    ),
    true,
  );
  assert.equal(view.activeCount(), 2, 'kind-swap on existing id s1 must keep activeCount() === 2');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    ['s1', 's2'],
    'kind-swap on s1 must keep active IDs intact',
  );

  assert.equal(view.removeShrine('missing-id'), false, 'removing unknown id must safely return false');
  assert.equal(view.activeCount(), 2, 'removing unknown id must be a safe no-op');

  assert.equal(view.removeShrine('s1'), true, 'removeShrine(s1) must return true');
  assert.equal(view.activeCount(), 1, 'removeShrine(s1) must decrement activeCount() to 1');
  assert.deepEqual(
    [...view.getActiveIds()],
    ['s2'],
    'getActiveIds() after removeShrine(s1) must contain only s2',
  );

  assert.equal(view.removeShrine('s2'), true, 'removeShrine(s2) must return true');
  assert.equal(view.activeCount(), 0, 'removeShrine(s2) must decrement activeCount() to 0');
  assert.deepEqual([...view.getActiveIds()], [], 'getActiveIds() after removing all must be empty');

  // syncShrines adds/drops/swaps entries cleanly and hides dropped slots
  const allFour = makeAllFourShrines(64.0, { kindled: true, snapKindle: true });
  view.syncShrines(allFour, 1 / 60, 0.5, originCam);
  assert.equal(view.activeCount(), 4, 'syncShrines with 4 entries must set activeCount() === 4');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    allFour.map((s) => s.id).sort(),
    'getActiveIds() must match all 4 synced shrines',
  );
  const snapAllFour = captureVisibleSnapshot(view.group);
  assert.ok(snapAllFour.visibleMeshCount >= 24, 'all 4 synced camp shrines must be visible');

  // Drop 2 shrines -> dropped slots must be hidden
  view.syncShrines([allFour[0], allFour[2]], 1 / 60, 0.6, originCam);
  assert.equal(view.activeCount(), 2, 'syncShrines dropping 2 entries must set activeCount() === 2');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [allFour[0].id, allFour[2].id].sort(),
    'getActiveIds() must reflect the 2 remaining shrines',
  );
  const snapTwo = captureVisibleSnapshot(view.group);
  assert.ok(
    snapTwo.visibleMeshCount < snapAllFour.visibleMeshCount,
    `dropped shrine slots must be hidden (${snapTwo.visibleMeshCount} < ${snapAllFour.visibleMeshCount})`,
  );

  // Swap to a different set of 3 shrines (drop 2, add 3)
  view.syncShrines(
    [
      allFour[1],
      allFour[3],
      makeShrine('extra-eclipse', 'eclipse_remembrance_altar', 0, 64, -20, {
        yaw: 0.8,
        kindled: true,
        snapKindle: true,
      }),
    ],
    1 / 60,
    0.7,
    originCam,
  );
  assert.equal(view.activeCount(), 3, 'syncShrines swap must set activeCount() === 3');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [allFour[1].id, allFour[3].id, 'extra-eclipse'].sort(),
    'getActiveIds() must match the swapped set of 3 shrines',
  );

  // clear() once more before dispose
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  assert.equal(
    captureVisibleSnapshot(view.group).visibleMeshCount,
    0,
    'clear() must hide all shrine meshes',
  );

  view.dispose();
});

// ----------------------------------------------------------------------------
// 8. 120-Frame Performance Budget, Bad-Input Resilience & Idempotent dispose()
// ----------------------------------------------------------------------------

test('CampShrinesView meets 120-frame budget across 8 active shrines (< 300ms), resists bad inputs with clean recovery, and disposes idempotently', () => {
  const scene = new THREE.Scene();
  const view = new CampShrinesView(scene);
  const camPos = new THREE.Vector3(0, 64, 0);

  const eightShrines = makeEightShrines(64.0);
  view.syncShrines(eightShrines, 1 / 60, 1.0, camPos);
  assert.equal(view.activeCount(), 8, 'all 8 benchmark shrines must be active');

  // Warm up 5 frames
  for (let i = 0; i < 5; i++) {
    camPos.set(Math.sin(i) * 14, 64, Math.cos(i) * 14);
    view.update(1 / 60, 1.0 + i * (1 / 60), camPos);
  }

  // 120-frame zero-hitch budget across 8 active camp shrines
  const t0 = performance.now();
  for (let frame = 0; frame < 120; frame++) {
    const t = 2.0 + frame * (1 / 60);
    camPos.set(Math.sin(t) * 18, 64, Math.cos(t) * 16);
    view.update(1 / 60, t, camPos);
  }
  const elapsedMs = performance.now() - t0;
  assert.ok(
    elapsedMs < 300,
    `120-frame CampShrinesView budget (8 active shrines) exceeded: total=${elapsedMs.toFixed(2)}ms (limit < 300ms)`,
  );
  assertAllTransformsFinite(view.group, '120-frame-benchmark');
  assertCraftStandards(view.group, '120-frame-benchmark');

  // NaN / Infinity / negative / huge dt, timeSec, coords, yaw, scale, kindleProgress, camPos & unknown kind resilience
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
    for (const s of eightShrines) {
      const kf = view.getKindleFactor(s.id);
      assert.ok(
        Number.isFinite(kf) && kf >= 0 && kf <= 1,
        `bad update #${i}: getKindleFactor(${s.id}) must remain finite in [0, 1] (got ${kf})`,
      );
    }
  }

  const badEntries: CampShrineInstance[] = [
    makeShrine(
      'bad-coords',
      'hearth_bonfire_shrine',
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
    ),
    makeShrine('bad-yaw-scale', 'frost_lantern_camp', 0, 64, 0, {
      yaw: Number.NaN,
      scale: Number.POSITIVE_INFINITY,
    }),
    makeShrine('bad-scale-neg', 'sky_windchime_perch', 0, 64, 0, {
      yaw: Number.POSITIVE_INFINITY,
      scale: -3.5,
    }),
    makeShrine('bad-scale-zero', 'eclipse_remembrance_altar', 0, 64, 0, { scale: 0 }),
    makeShrine('bad-scale-huge', 'eclipse_remembrance_altar', 0, 64, 0, { scale: 1e9 }),
    makeShrine('bad-kindle-nan', 'hearth_bonfire_shrine', 0, 64, 0, {
      kindleProgress: Number.NaN,
      snapKindle: true,
    }),
    makeShrine('bad-kindle-inf', 'frost_lantern_camp', 0, 64, 0, {
      kindleProgress: Number.POSITIVE_INFINITY,
      snapKindle: true,
    }),
    makeShrine('bad-kindle-neginf', 'sky_windchime_perch', 0, 64, 0, {
      kindleProgress: Number.NEGATIVE_INFINITY,
      snapKindle: true,
    }),
    makeShrine('bad-kindle-neg', 'eclipse_remembrance_altar', 0, 64, 0, {
      kindleProgress: -4.2,
      snapKindle: true,
    }),
    makeShrine('bad-kindle-huge', 'frost_lantern_camp', 0, 64, 0, {
      kindleProgress: 1e6,
      snapKindle: true,
    }),
    makeShrine('bad-kind', 'unknown_camp_shrine' as unknown as CampShrineKind, 0, 64, 0),
  ];

  const badCamPos = new THREE.Vector3(
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  );
  for (const entry of badEntries) {
    assert.doesNotThrow(() => view.setShrine(entry), `setShrine(${entry.id}) must not throw`);
    assert.doesNotThrow(
      () => view.update(1 / 60, 5.5, badCamPos),
      `update after setShrine(${entry.id}) must not throw`,
    );
    assertAllTransformsFinite(view.group, `bad entry ${entry.id}`);
  }

  assert.doesNotThrow(
    () => view.syncShrines(badEntries, Number.NaN, Number.POSITIVE_INFINITY, badCamPos),
    'syncShrines with bad entries and bad dt/timeSec/camPos must not throw',
  );
  assertAllTransformsFinite(view.group, 'bad syncShrines');

  // Post-bad-input recovery
  camPos.set(0, 64, 0);
  view.syncShrines(eightShrines, 1 / 60, 6.0, camPos);
  assert.equal(
    view.activeCount(),
    8,
    'view must recover cleanly to 8 active shrines after NaN/bad inputs',
  );
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    eightShrines.map((s) => s.id).sort(),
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
    () => view.setShrine(eightShrines[0]),
    'setShrine() after dispose() must be a safe no-op',
  );
  assert.doesNotThrow(
    () => view.removeShrine(eightShrines[0].id),
    'removeShrine() after dispose() must be a safe no-op',
  );
  assert.doesNotThrow(
    () => view.syncShrines(eightShrines, 1 / 60, 7.0, camPos),
    'syncShrines() after dispose() must be a safe no-op',
  );
  assert.doesNotThrow(
    () => view.update(1 / 60, 7.1, camPos),
    'update() after dispose() must be a safe no-op',
  );
  assert.equal(
    view.getKindleFactor(eightShrines[0].id),
    0,
    'getKindleFactor() after dispose() must safely return 0',
  );
  assert.equal(view.activeCount(), 0, 'post-dispose calls must keep activeCount() === 0');
  assert.deepEqual(
    [...view.getActiveIds()],
    [],
    'post-dispose calls must keep getActiveIds() empty',
  );
  assert.equal(view.group.parent, null, 'post-dispose calls must not re-attach group to scene');
});
