// Unit & Craft Audit tests for Sculpted 3D Sky-Harbor Docks & Siege/Transit Platforms
// (`SkyDocksView` & `createSkyDockModel`) — Milestone A30: verifies strict zero-BoxGeometry,
// zero-AdditiveBlending (NormalBlending only including every ShaderMaterial), sRGB-to-linear
// decoding (Math.pow(..., 2.2)), horizontal top-cap rim attenuation (ny * ny), ZERO unnamed
// THREE.Mesh or THREE.Group objects across ALL 16 pool slots AND all 4 standalone
// `createSkyDockModel(kind)` builds, WebGL2 ShaderMaterial `color` attribute guard
// (`vertexColors === true` paired with matching `geometry.attributes.color`), clamped HDR
// (SKY_DOCKS_MAX_HDR === 1.8, effective vertexColor*materialColor <= 1.85, material colors,
// emissive*emissiveIntensity & shader Color uniforms <= 1.805, fragment shader vec3(1.8) +
// min/clamp), SKY_DOCKS_PROXIMITY_RADIUS === 10.0, SKY_DOCKS_DEFAULT_POOL_SIZE === 16,
// SKY_DOCKS_TOP_CAP_MAX_LINEAR_LUMA === 0.65, SKY_DOCKS_MAX_VERT_COLOR === 0.9, exact 4
// SKY_DOCK_KINDS (`harbor_gondola_crane`, `sky_skiff_mooring`, `siege_sun_ballista`,
// `rift_anchor_winch`) & complete SKY_DOCK_SPECS metadata, mandatory WORLD-SPACE top-cap linear
// luminance (<= 0.655) & max-vert-color (<= 0.905) audit across 3 distinct animation timestamps
// (t = 0.0, 0.8, 1.7) and >= 50 world-upward-facing vertices per dock, strict flush grounding
// (minY - 64.0 in [-0.0005, 0.01]) & structural proportions (height in [2.35, 5.10], horizontal
// span in [2.40, 5.20]) across BOTH idle (`active: false`) and active (`active: true` at
// t = 0.2, 1.4) frames, live articulated animations for `harbor_gondola_crane` (slewing crane jib
// & swaying/hoisting cargo gondola posDelta + rotDelta > 0.10 <= 1.77 HDR), `sky_skiff_mooring`
// (hovering/pitching sky-skiff & spinning twin aft gyro-thruster rings posDelta + rotDelta > 0.15
// + advancing thruster shader uTime <= 1.77 HDR), `siege_sun_ballista` (tracking/elevating turret
// & solar bolt shader uTime rotDelta + shaderTimeDelta > 0.12 <= 1.79 HDR), `rift_anchor_winch`
// (6-spoke capstan rotation, suspended obsidian rift-anchor hoist/sway & abyssal arc shader uTime
// posDelta + rotDelta + shaderTimeDelta > 0.15 <= 1.79 HDR), smooth monotonic `setSlotActive` &
// `playerPos` proximity activation (`activeBlend` 0 -> 1, FAR x = 30m < 0.05 vs CLOSE x = 2m
// > 0.65 within 10.0m radius, HDR glow brightening <= 1.805), zero-allocation 16-slot pooling
// capacity & lifecycle (`maxSlots === 16`, 16 simultaneous slots, 17th cleanly ignored,
// `setSlots`/`setSlotActive`/`clear`), 120-frame performance budget across 8 active docks
// (< 300ms), NaN/Infinity/negative/huge bad-input resilience & clean recovery, and idempotent
// `dispose()`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import {
  SKY_DOCK_KINDS,
  SKY_DOCK_SPECS,
  SKY_DOCKS_DEFAULT_POOL_SIZE,
  SKY_DOCKS_MAX_HDR,
  SKY_DOCKS_MAX_VERT_COLOR,
  SKY_DOCKS_PROXIMITY_RADIUS,
  SKY_DOCKS_TOP_CAP_MAX_LINEAR_LUMA,
  SkyDocksView,
  createSkyDockModel,
  type SkyDockKind,
  type SkyDockSlot,
} from '../../src/render/skyDocksView';

const SKY_DOCKS_SRC = path.resolve(process.cwd(), 'src/render/skyDocksView.ts');
const MAX_EFFECTIVE_HDR = 1.85;
const MAX_HDR_UNIFORM = 1.805;
const MAX_PALETTE_HDR = 1.8;
const MAX_CRANE_HDR = 1.77;
const MAX_SKIFF_HDR = 1.77;
const MAX_BALLISTA_HDR = 1.79;
const MAX_WINCH_HDR = 1.79;
const TOP_CAP_MAX_LINEAR_LUMA = 0.65;
const TOP_CAP_LUMA_TOLERANCE = 0.005;
const MAX_VERT_COLOR_TOLERANCE = 0.005;
const HDR_EPS = 1e-4;

const EXPECTED_KINDS: readonly SkyDockKind[] = [
  'harbor_gondola_crane',
  'sky_skiff_mooring',
  'siege_sun_ballista',
  'rift_anchor_winch',
];

function makeSlot(
  id: string,
  kind: SkyDockKind,
  x: number,
  y: number,
  z: number,
  overrides: Partial<SkyDockSlot> = {},
): SkyDockSlot {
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

function makeAllFourDocks(
  baseY = 64.0,
  overrides: Partial<SkyDockSlot> = {},
): SkyDockSlot[] {
  return [
    makeSlot('dock-crane-1', 'harbor_gondola_crane', -16, baseY, -14, {
      yaw: 0.2,
      ...overrides,
    }),
    makeSlot('dock-skiff-1', 'sky_skiff_mooring', 16, baseY, -14, {
      yaw: -0.35,
      ...overrides,
    }),
    makeSlot('dock-ballista-1', 'siege_sun_ballista', -16, baseY, 14, {
      yaw: 0.45,
      ...overrides,
    }),
    makeSlot('dock-winch-1', 'rift_anchor_winch', 16, baseY, 14, {
      yaw: -0.25,
      ...overrides,
    }),
  ];
}

function makeEightDocks(baseY = 64.0): SkyDockSlot[] {
  const entries: SkyDockSlot[] = [];
  for (let i = 0; i < 8; i++) {
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    const angle = (i / 8) * Math.PI * 2;
    const radius = 20;
    entries.push(
      makeSlot(
        `dock-bench-${i}`,
        kind,
        Math.cos(angle) * radius,
        baseY,
        Math.sin(angle) * radius,
        {
          yaw: angle * 0.5,
          scale: 0.95 + (i % 3) * 0.05,
          active: true,
          snapActive: true,
        },
      ),
    );
  }
  return entries;
}

function stepToTime(
  view: SkyDocksView,
  fromTime: number,
  toTime: number,
  playerPos?: THREE.Vector3,
  stepDt = 0.05,
): void {
  if (toTime <= fromTime) {
    view.update(1 / 60, toTime, playerPos);
    return;
  }
  const steps = Math.max(1, Math.round((toTime - fromTime) / stepDt));
  const dt = (toTime - fromTime) / steps;
  for (let i = 1; i <= steps; i++) {
    view.update(dt, fromTime + i * dt, playerPos);
  }
}

function extractStandaloneModelRoot(model: unknown, label: string): THREE.Object3D {
  if (model instanceof THREE.Object3D) return model;
  if (model && typeof model === 'object') {
    const rec = model as { group?: unknown; root?: unknown };
    if (rec.group instanceof THREE.Object3D) return rec.group;
    if (rec.root instanceof THREE.Object3D) return rec.root;
  }
  assert.fail(`${label}: createSkyDockModel() must return a THREE.Object3D or handle with .group/.root`);
}

function disposeStandaloneModel(model: unknown, label: string): void {
  if (model && typeof model === 'object' && 'dispose' in model) {
    const disposable = model as { dispose?: unknown };
    if (typeof disposable.dispose === 'function') {
      assert.doesNotThrow(
        () => (disposable.dispose as () => void)(),
        `${label}: standalone model dispose() must not throw`,
      );
      return;
    }
  }
  const root = extractStandaloneModelRoot(model, label);
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj.geometry) geometries.add(obj.geometry);
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (mat) materials.add(mat);
    }
  });
  for (const geo of geometries) geo.dispose();
  for (const mat of materials) mat.dispose();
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
          assert.ok(
            val !== undefined && val !== null,
            `${label} (${obj.name}): shader uniform ${uName} must have a defined non-null value`,
          );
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
          assert.ok(
            val !== undefined && val !== null,
            `captureVisibleSnapshot (${obj.name}): shader uniform ${uName} must have a defined non-null value`,
          );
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
// 1. Static Source, 3D Craft, Zero Unnamed Meshes Across All 16 Slots & createSkyDockModel, WebGL2 Shader Safety Audit
// ----------------------------------------------------------------------------

test('SkyDocksView & createSkyDockModel enforce zero BoxGeometry, zero AdditiveBlending, sRGB-to-linear decoding, horizontal top-cap rim attenuation, ZERO unnamed meshes/groups across all 16 pool slots and all 4 standalone models, WebGL2 color-attribute safety, exact constants/kinds/specs, clamped HDR <= 1.8, and vec3(1.8) shader clamps', () => {
  const src = fs.readFileSync(SKY_DOCKS_SRC, 'utf8');
  assert.equal(
    /\bBoxGeometry\b/.test(src),
    false,
    'src/render/skyDocksView.ts must contain ZERO BoxGeometry',
  );
  assert.equal(
    /\bBoxBufferGeometry\b/.test(src),
    false,
    'src/render/skyDocksView.ts must contain ZERO BoxBufferGeometry',
  );
  assert.equal(
    /\bAdditiveBlending\b/.test(src),
    false,
    'src/render/skyDocksView.ts must contain ZERO AdditiveBlending',
  );
  assert.ok(
    /Math\.pow\s*\([^)]*,\s*2\.2\s*\)/.test(src),
    'src/render/skyDocksView.ts must include sRGB-to-linear decoding via Math.pow(..., 2.2)',
  );
  assert.ok(
    /\bny\s*\*\s*ny\b/.test(src),
    'src/render/skyDocksView.ts vertex baker must include horizontal top-cap rim attenuation (ny * ny)',
  );

  assert.equal(
    SKY_DOCKS_MAX_HDR,
    1.8,
    `SKY_DOCKS_MAX_HDR must be strictly 1.8 (got ${SKY_DOCKS_MAX_HDR})`,
  );
  assert.equal(
    SKY_DOCKS_PROXIMITY_RADIUS,
    10.0,
    `SKY_DOCKS_PROXIMITY_RADIUS must be strictly 10.0 (got ${SKY_DOCKS_PROXIMITY_RADIUS})`,
  );
  assert.equal(
    SKY_DOCKS_DEFAULT_POOL_SIZE,
    16,
    `SKY_DOCKS_DEFAULT_POOL_SIZE must be strictly 16 (got ${SKY_DOCKS_DEFAULT_POOL_SIZE})`,
  );
  assert.equal(
    SKY_DOCKS_TOP_CAP_MAX_LINEAR_LUMA,
    0.65,
    `SKY_DOCKS_TOP_CAP_MAX_LINEAR_LUMA must be strictly 0.65 (got ${SKY_DOCKS_TOP_CAP_MAX_LINEAR_LUMA})`,
  );
  assert.equal(
    SKY_DOCKS_MAX_VERT_COLOR,
    0.9,
    `SKY_DOCKS_MAX_VERT_COLOR must be strictly 0.9 (got ${SKY_DOCKS_MAX_VERT_COLOR})`,
  );

  assert.equal(
    SKY_DOCK_KINDS.length,
    EXPECTED_KINDS.length,
    `SKY_DOCK_KINDS must contain exactly ${EXPECTED_KINDS.length} sky dock kinds`,
  );
  assert.deepEqual(
    [...SKY_DOCK_KINDS],
    [...EXPECTED_KINDS],
    'SKY_DOCK_KINDS must contain the exact 4 sculpted sky dock kinds',
  );

  for (const kind of EXPECTED_KINDS) {
    const spec = SKY_DOCK_SPECS[kind];
    assert.ok(spec, `SKY_DOCK_SPECS.${kind} must be defined`);
    assert.equal(spec.kind, kind, `SKY_DOCK_SPECS.${kind}.kind must match key`);
    assert.ok(
      typeof spec.label === 'string' && spec.label.trim().length > 0,
      `SKY_DOCK_SPECS.${kind}.label must be a non-empty string`,
    );

    const specRec = spec as unknown as Record<string, unknown>;
    assert.ok(
      Object.keys(specRec).length >= 3,
      `SKY_DOCK_SPECS.${kind} must provide complete structured metadata`,
    );
    if ('approxHeight' in specRec && specRec.approxHeight !== undefined) {
      assert.ok(
        typeof specRec.approxHeight === 'number' &&
          Number.isFinite(specRec.approxHeight) &&
          specRec.approxHeight >= 2.35 &&
          specRec.approxHeight <= 5.1,
        `SKY_DOCK_SPECS.${kind}.approxHeight must be finite in [2.35, 5.10] (got ${String(specRec.approxHeight)})`,
      );
    }
    if ('approxWidth' in specRec && specRec.approxWidth !== undefined) {
      assert.ok(
        typeof specRec.approxWidth === 'number' &&
          Number.isFinite(specRec.approxWidth) &&
          specRec.approxWidth > 0,
        `SKY_DOCK_SPECS.${kind}.approxWidth must be finite > 0 (got ${String(specRec.approxWidth)})`,
      );
    }
    if ('footprintRadius' in specRec && specRec.footprintRadius !== undefined) {
      assert.ok(
        typeof specRec.footprintRadius === 'number' &&
          Number.isFinite(specRec.footprintRadius) &&
          specRec.footprintRadius > 0,
        `SKY_DOCK_SPECS.${kind}.footprintRadius must be finite > 0 (got ${String(specRec.footprintRadius)})`,
      );
    }
    if ('maxHdr' in specRec && specRec.maxHdr !== undefined) {
      assert.ok(
        typeof specRec.maxHdr === 'number' &&
          Number.isFinite(specRec.maxHdr) &&
          specRec.maxHdr > 0 &&
          specRec.maxHdr <= MAX_PALETTE_HDR,
        `SKY_DOCK_SPECS.${kind}.maxHdr must be in (0, ${MAX_PALETTE_HDR}] (got ${String(specRec.maxHdr)})`,
      );
    }
    if ('defaultScale' in specRec && specRec.defaultScale !== undefined) {
      assert.ok(
        typeof specRec.defaultScale === 'number' &&
          Number.isFinite(specRec.defaultScale) &&
          specRec.defaultScale > 0,
        `SKY_DOCK_SPECS.${kind}.defaultScale must be finite > 0`,
      );
    }
    for (const textKey of [
      'dockTheme',
      'realmTheme',
      'biomeTheme',
      'landmarkTheme',
      'theme',
      'role',
      'description',
    ] as const) {
      if (textKey in specRec && specRec[textKey] !== undefined) {
        assert.ok(
          typeof specRec[textKey] === 'string' && (specRec[textKey] as string).trim().length > 0,
          `SKY_DOCK_SPECS.${kind}.${textKey} must be a non-empty string`,
        );
      }
    }
  }

  // Mount ALL 4 docks simultaneously (active: true, snapActive: true) via setSlots + update
  const scene = new THREE.Scene();
  const view = new SkyDocksView(scene);
  assert.equal(view.group.parent, scene, 'SkyDocksView must mount its group into the supplied scene');
  if ('root' in view) {
    assert.equal(
      (view as { root?: THREE.Group }).root,
      view.group,
      'SkyDocksView.root must alias SkyDocksView.group',
    );
  }
  assert.equal(
    view.maxSlots,
    SKY_DOCKS_DEFAULT_POOL_SIZE,
    `SkyDocksView must allocate ${SKY_DOCKS_DEFAULT_POOL_SIZE} pool slots by default`,
  );

  view.setSlots(makeAllFourDocks(64.0, { active: true, snapActive: true }));
  view.update(1 / 60, 1.0);
  assert.equal(view.activeCount(), 4, 'all 4 sky docks must be active simultaneously');

  // Traverse EVERY THREE.Mesh and THREE.Group across ALL 16 pool slots (active AND inactive)
  const stats = assertCraftStandards(view.group, 'SkyDocksView(all-4-kinds@active=true)');
  assertAllTransformsFinite(view.group, 'SkyDocksView(all-4-kinds@active=true)');

  assert.ok(
    stats.totalGroups >= 16,
    `expected structured named THREE.Group hierarchy across all 16 pool slots (got ${stats.totalGroups})`,
  );
  assert.ok(
    stats.totalMeshes >= 24,
    `expected richly sculpted multi-part sky docks with >= 24 meshes (got ${stats.totalMeshes})`,
  );
  assert.ok(
    stats.visibleMeshes >= 24,
    `expected >= 24 visible sculpted meshes across all 4 active sky docks (got ${stats.visibleMeshes})`,
  );
  assert.ok(
    stats.visibleVertices >= 1000,
    `expected rich sculpted vertex budget across all 4 sky docks (got ${stats.visibleVertices})`,
  );
  assert.ok(
    stats.visibleShaderMaterials >= 3,
    `expected >= 3 active ShaderMaterials across all 4 active sky docks (got ${stats.visibleShaderMaterials})`,
  );

  // Instantiate every kind via standalone createSkyDockModel(kind), audit craft & dispose cleanly
  for (const kind of EXPECTED_KINDS) {
    const standalone = createSkyDockModel(kind);
    const modelRoot = extractStandaloneModelRoot(standalone, `createSkyDockModel(${kind})`);
    const modelStats = assertCraftStandards(modelRoot, `createSkyDockModel(${kind})`);
    assertAllTransformsFinite(modelRoot, `createSkyDockModel(${kind})`);
    assert.ok(
      modelStats.totalMeshes >= 4,
      `createSkyDockModel(${kind}) must contain >= 4 sculpted meshes (got ${modelStats.totalMeshes})`,
    );
    assert.ok(
      modelStats.totalVertices >= 150,
      `createSkyDockModel(${kind}) must contain >= 150 sculpted vertices (got ${modelStats.totalVertices})`,
    );
    disposeStandaloneModel(standalone, `createSkyDockModel(${kind})`);
  }

  view.dispose();
  assert.equal(view.group.parent, null, 'dispose() must detach group from scene');
});

// ----------------------------------------------------------------------------
// 2. Mandatory World-Space Top-Cap Linear Luminance (<= 0.655) & Max-Vert-Color (<= 0.905) Audit
// ----------------------------------------------------------------------------

test('All 4 SkyDocksView docks satisfy max-vert-color (<= 0.905) and WORLD-SPACE top-cap linear luminance guard (worldNormal.y > 0.5 => luma <= 0.655) across t = 0.0, 0.8, 1.7 and >= 50 world-upward vertices per dock', () => {
  const groundY = 64.0;
  const maxAllowedVertChannel = SKY_DOCKS_MAX_VERT_COLOR + MAX_VERT_COLOR_TOLERANCE;
  const maxAllowedLuma = TOP_CAP_MAX_LINEAR_LUMA + TOP_CAP_LUMA_TOLERANCE;
  const timestamps = [0.0, 0.8, 1.7] as const;
  const view = new SkyDocksView();
  const normalMatrix = new THREE.Matrix3();
  const worldNormal = new THREE.Vector3();

  for (const kind of EXPECTED_KINDS) {
    view.clear();
    view.setSlots([
      makeSlot(`topcap-${kind}`, kind, 0, groundY, 0, {
        active: true,
        snapActive: true,
      }),
    ]);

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
// 3. Strict Flush Grounding (minY - 64.0 in [-0.0005, 0.01]) Across Idle & Active Animated Frames
// ----------------------------------------------------------------------------

test('All 4 SkyDocksView docks seat strictly flush on ground (minY - 64.0 in [-0.0005, 0.01]) with solid height in [2.35, 5.10] and horizontal span in [2.40, 5.20] across BOTH idle and active animated frames', () => {
  const groundY = 64.0;
  const farPlayer = new THREE.Vector3(30.0, groundY, 0.0);
  const view = new SkyDocksView();

  for (const kind of EXPECTED_KINDS) {
    // State A: Idle (active: false, snapActive: true) at t = 0.2
    view.clear();
    view.setSlots([
      makeSlot(`ground-idle-${kind}`, kind, 0, groundY, 0, {
        active: false,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farPlayer);
    view.group.updateMatrixWorld(true);
    assert.equal(view.activeCount(), 1, `${kind}@idle: expected activeCount() === 1`);

    const idleBounds = computeVisibleStructuralWorldBounds(view.group);
    assert.ok(
      idleBounds.structuralMeshCount >= 1,
      `${kind}@idle: expected >= 1 visible opaque structural mesh (got ${idleBounds.structuralMeshCount})`,
    );
    assert.equal(
      idleBounds.box.isEmpty(),
      false,
      `${kind}@idle: structural bounding box must be non-empty`,
    );
    assert.ok(
      Number.isFinite(idleBounds.box.min.x) &&
        Number.isFinite(idleBounds.box.min.y) &&
        Number.isFinite(idleBounds.box.min.z) &&
        Number.isFinite(idleBounds.box.max.x) &&
        Number.isFinite(idleBounds.box.max.y) &&
        Number.isFinite(idleBounds.box.max.z),
      `${kind}@idle: structural bounding box extents must be finite`,
    );

    const idleMinYDelta = idleBounds.box.min.y - groundY;
    const idleSolidHeight = idleBounds.box.max.y - groundY;
    const idleSpanX = idleBounds.box.max.x - idleBounds.box.min.x;
    const idleSpanZ = idleBounds.box.max.z - idleBounds.box.min.z;
    const idleMaxHorizSpan = Math.max(idleSpanX, idleSpanZ);

    assert.ok(
      idleMinYDelta >= -0.0005 && idleMinYDelta <= 0.01,
      `${kind}@idle: dock base must seat strictly flush on ground (minY - ${groundY} = ${idleMinYDelta.toFixed(6)}, required in [-0.0005, 0.01])`,
    );
    assert.ok(
      idleSolidHeight >= 2.35 && idleSolidHeight <= 5.1,
      `${kind}@idle: solid height must be in [2.35, 5.10] (maxY - ${groundY} = ${idleSolidHeight.toFixed(4)})`,
    );
    assert.ok(
      idleMaxHorizSpan >= 2.4 && idleMaxHorizSpan <= 5.2 && idleSpanX <= 5.2 && idleSpanZ <= 5.2,
      `${kind}@idle: horizontal span must be in [2.40, 5.20] (spanX=${idleSpanX.toFixed(4)}, spanZ=${idleSpanZ.toFixed(4)}, maxSpan=${idleMaxHorizSpan.toFixed(4)})`,
    );
    assertCraftStandards(view.group, `grounding(${kind}@idle)`);
    assertAllTransformsFinite(view.group, `grounding(${kind}@idle)`);

    // State B: Active animated frames (active: true, snapActive: true) at t = 0.2 and t = 1.4
    view.clear();
    view.setSlots([
      makeSlot(`ground-active-${kind}`, kind, 0, groundY, 0, {
        active: true,
        snapActive: true,
      }),
    ]);

    let prevTime = 0.0;
    for (const targetTime of [0.2, 1.4] as const) {
      stepToTime(view, prevTime, targetTime, farPlayer);
      prevTime = targetTime;
      view.group.updateMatrixWorld(true);
      assert.equal(view.activeCount(), 1, `${kind}@active@t=${targetTime}: expected activeCount() === 1`);

      const activeBounds = computeVisibleStructuralWorldBounds(view.group);
      assert.ok(
        activeBounds.structuralMeshCount >= 1,
        `${kind}@active@t=${targetTime}: expected >= 1 visible opaque structural mesh (got ${activeBounds.structuralMeshCount})`,
      );
      assert.equal(
        activeBounds.box.isEmpty(),
        false,
        `${kind}@active@t=${targetTime}: structural bounding box must be non-empty`,
      );
      assert.ok(
        Number.isFinite(activeBounds.box.min.x) &&
          Number.isFinite(activeBounds.box.min.y) &&
          Number.isFinite(activeBounds.box.min.z) &&
          Number.isFinite(activeBounds.box.max.x) &&
          Number.isFinite(activeBounds.box.max.y) &&
          Number.isFinite(activeBounds.box.max.z),
        `${kind}@active@t=${targetTime}: structural bounding box extents must be finite`,
      );

      const activeMinYDelta = activeBounds.box.min.y - groundY;
      const activeSolidHeight = activeBounds.box.max.y - groundY;
      const activeSpanX = activeBounds.box.max.x - activeBounds.box.min.x;
      const activeSpanZ = activeBounds.box.max.z - activeBounds.box.min.z;
      const activeMaxHorizSpan = Math.max(activeSpanX, activeSpanZ);

      assert.ok(
        activeMinYDelta >= -0.0005 && activeMinYDelta <= 0.01,
        `${kind}@active@t=${targetTime}: dock base must seat strictly flush on ground (minY - ${groundY} = ${activeMinYDelta.toFixed(6)}, required in [-0.0005, 0.01])`,
      );
      assert.ok(
        activeSolidHeight >= 2.35 && activeSolidHeight <= 5.1,
        `${kind}@active@t=${targetTime}: solid height must be in [2.35, 5.10] (maxY - ${groundY} = ${activeSolidHeight.toFixed(4)})`,
      );
      assert.ok(
        activeMaxHorizSpan >= 2.4 &&
          activeMaxHorizSpan <= 5.2 &&
          activeSpanX <= 5.2 &&
          activeSpanZ <= 5.2,
        `${kind}@active@t=${targetTime}: horizontal span must be in [2.40, 5.20] (spanX=${activeSpanX.toFixed(4)}, spanZ=${activeSpanZ.toFixed(4)}, maxSpan=${activeMaxHorizSpan.toFixed(4)})`,
      );

      assertCraftStandards(view.group, `grounding(${kind}@active@t=${targetTime})`);
      assertAllTransformsFinite(view.group, `grounding(${kind}@active@t=${targetTime})`);
    }
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 4. `harbor_gondola_crane` & `sky_skiff_mooring` Live Articulated Animations
// ----------------------------------------------------------------------------

test('harbor_gondola_crane slews jib & sways/hoists cargo gondola (posDelta + rotDelta > 0.10, <= 1.77 HDR) and sky_skiff_mooring hovers/pitches skiff & spins twin aft gyro-thruster rings (posDelta + rotDelta > 0.15, thruster shader uTime advances, <= 1.77 HDR) across t = 0.2 -> 1.4', () => {
  const groundY = 64.0;
  const farPlayer = new THREE.Vector3(30.0, groundY, 0.0);

  // Part A: harbor_gondola_crane
  {
    const view = new SkyDocksView();
    view.setSlots([
      makeSlot('anim-crane', 'harbor_gondola_crane', 0, groundY, 0, {
        active: true,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farPlayer);

    assertCraftStandards(view.group, 'harbor_gondola_crane@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_CRANE_HDR + HDR_EPS,
      `harbor_gondola_crane@t=0.2 peak HDR must stay <= ${MAX_CRANE_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );

    const tracks = beginMotionTracking(view.group);
    let prevSnap = snapA;
    let worldPosDelta = 0;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farPlayer);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      worldPosDelta += l1Diff(prevSnap.worldPositions, currSnap.worldPositions);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_CRANE_HDR + HDR_EPS,
        `harbor_gondola_crane@step-${step} peak HDR must stay <= ${MAX_CRANE_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `harbor_gondola_crane@step-${step}`);
      prevSnap = currSnap;
    }

    const snapB = prevSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'harbor_gondola_crane shader count must remain consistent across t = 0.2 -> 1.4',
    );
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `harbor_gondola_crane shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
    }

    const localPosDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accPosDelta, 0);
    const posDelta = Math.max(localPosDelta, worldPosDelta);
    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);

    assert.ok(
      posDelta + rotDelta > 0.1,
      `harbor_gondola_crane crane jib & cargo gondola must slew/sway/hoist cleanly across t = 0.2 -> 1.4 (posDelta=${posDelta.toFixed(5)}, rotDelta=${rotDelta.toFixed(5)}, sum=${(posDelta + rotDelta).toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'harbor_gondola_crane@t=1.4');
    view.dispose();
  }

  // Part B: sky_skiff_mooring
  {
    const view = new SkyDocksView();
    view.setSlots([
      makeSlot('anim-skiff', 'sky_skiff_mooring', 0, groundY, 0, {
        active: true,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farPlayer);

    assertCraftStandards(view.group, 'sky_skiff_mooring@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_SKIFF_HDR + HDR_EPS,
      `sky_skiff_mooring@t=0.2 peak HDR must stay <= ${MAX_SKIFF_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `sky_skiff_mooring must expose >= 1 visible thruster shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let prevSnap = snapA;
    let worldPosDelta = 0;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farPlayer);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      worldPosDelta += l1Diff(prevSnap.worldPositions, currSnap.worldPositions);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_SKIFF_HDR + HDR_EPS,
        `sky_skiff_mooring@step-${step} peak HDR must stay <= ${MAX_SKIFF_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `sky_skiff_mooring@step-${step}`);
      prevSnap = currSnap;
    }

    const snapB = prevSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'sky_skiff_mooring shader count must remain consistent across t = 0.2 -> 1.4',
    );
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `sky_skiff_mooring thruster shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
    }

    const localPosDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accPosDelta, 0);
    const posDelta = Math.max(localPosDelta, worldPosDelta);
    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);

    assert.ok(
      posDelta + rotDelta > 0.15,
      `sky_skiff_mooring hovering skiff & twin aft gyro-thruster rings must animate cleanly across t = 0.2 -> 1.4 (posDelta=${posDelta.toFixed(5)}, rotDelta=${rotDelta.toFixed(5)}, sum=${(posDelta + rotDelta).toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'sky_skiff_mooring@t=1.4');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 5. `siege_sun_ballista` & `rift_anchor_winch` Live War-Engine & Capstan Animations
// ----------------------------------------------------------------------------

test('siege_sun_ballista tracks/elevates turret & advances solar bolt shader uTime (rotDelta + shaderTimeDelta > 0.12, <= 1.79 HDR) and rift_anchor_winch turns 6-spoke capstan, hoists/sways rift-anchor & advances abyssal arc shader uTime (posDelta + rotDelta + shaderTimeDelta > 0.15, <= 1.79 HDR) across t = 0.2 -> 1.4', () => {
  const groundY = 64.0;
  const farPlayer = new THREE.Vector3(30.0, groundY, 0.0);

  // Part A: siege_sun_ballista
  {
    const view = new SkyDocksView();
    view.setSlots([
      makeSlot('anim-ballista', 'siege_sun_ballista', 0, groundY, 0, {
        active: true,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farPlayer);

    assertCraftStandards(view.group, 'siege_sun_ballista@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_BALLISTA_HDR + HDR_EPS,
      `siege_sun_ballista@t=0.2 peak HDR must stay <= ${MAX_BALLISTA_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `siege_sun_ballista must expose >= 1 visible solar bolt shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farPlayer);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_BALLISTA_HDR + HDR_EPS,
        `siege_sun_ballista@step-${step} peak HDR must stay <= ${MAX_BALLISTA_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `siege_sun_ballista@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'siege_sun_ballista shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `siege_sun_ballista solar bolt shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);
    assert.ok(
      rotDelta > 0.02,
      `siege_sun_ballista turret & winch must rotate/elevate visibly across t = 0.2 -> 1.4 (rotDelta=${rotDelta.toFixed(5)})`,
    );
    assert.ok(
      rotDelta + shaderTimeDelta > 0.12,
      `siege_sun_ballista rotDelta + shaderTimeDelta must exceed 0.12 (rotDelta=${rotDelta.toFixed(5)}, shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'siege_sun_ballista@t=1.4');
    view.dispose();
  }

  // Part B: rift_anchor_winch
  {
    const view = new SkyDocksView();
    view.setSlots([
      makeSlot('anim-winch', 'rift_anchor_winch', 0, groundY, 0, {
        active: true,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farPlayer);

    assertCraftStandards(view.group, 'rift_anchor_winch@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_WINCH_HDR + HDR_EPS,
      `rift_anchor_winch@t=0.2 peak HDR must stay <= ${MAX_WINCH_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `rift_anchor_winch must expose >= 1 visible abyssal arc shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let prevSnap = snapA;
    let worldPosDelta = 0;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farPlayer);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      worldPosDelta += l1Diff(prevSnap.worldPositions, currSnap.worldPositions);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_WINCH_HDR + HDR_EPS,
        `rift_anchor_winch@step-${step} peak HDR must stay <= ${MAX_WINCH_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `rift_anchor_winch@step-${step}`);
      prevSnap = currSnap;
    }

    const snapB = prevSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'rift_anchor_winch shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `rift_anchor_winch abyssal arc shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const localPosDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accPosDelta, 0);
    const posDelta = Math.max(localPosDelta, worldPosDelta);
    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);

    assert.ok(
      posDelta + rotDelta > 0.02,
      `rift_anchor_winch 6-spoke capstan & suspended obsidian rift-anchor must animate visibly across t = 0.2 -> 1.4 (posDelta=${posDelta.toFixed(5)}, rotDelta=${rotDelta.toFixed(5)})`,
    );
    assert.ok(
      posDelta + rotDelta + shaderTimeDelta > 0.15,
      `rift_anchor_winch posDelta + rotDelta + shaderTimeDelta must exceed 0.15 (posDelta=${posDelta.toFixed(5)}, rotDelta=${rotDelta.toFixed(5)}, shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'rift_anchor_winch@t=1.4');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 6. Smooth Proximity & `setSlotActive` Activation (`activeBlend` 0 -> 1) Audit
// ----------------------------------------------------------------------------

test('SkyDocksView smoothly ramps activeBlend monotonically via setSlotActive(id, true) with HDR brightening (activeHdrSum > idleHdrSum, <= 1.805 HDR) and activates via playerPos proximity (FAR x=30m < 0.05 -> CLOSE x=2m > 0.65 within 10.0m radius)', () => {
  const groundY = 64.0;
  const farPlayer = new THREE.Vector3(30.0, groundY, 0.0);
  const closePlayer = new THREE.Vector3(2.0, groundY, 0.0);

  // Part A: Smooth monotonic setSlotActive(id, true) ramp without snap across 20 frames + HDR glow brightening
  {
    const id = 'dock-ramp-ballista';
    const view = new SkyDocksView();
    view.setSlots([
      makeSlot(id, 'siege_sun_ballista', 0, groundY, 0, {
        active: false,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.1, farPlayer);

    const idleBlend = view.getActiveBlend(id);
    assert.ok(
      idleBlend < 0.05,
      `initial snapped idle getActiveBlend(${id}) must be < 0.05 (got ${idleBlend.toFixed(5)})`,
    );
    const idleSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      idleSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `idle dock peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${idleSnap.hdrPeakChannel.toFixed(4)})`,
    );

    // Activate via setSlotActive(id, true) WITHOUT snap and tick 20 frames
    assert.equal(
      view.setSlotActive(id, true),
      true,
      `setSlotActive(${id}, true) must return true for an active slot`,
    );

    let prevBlend = view.getActiveBlend(id);
    let sawIntermediate = false;
    const rampFrames = 20;
    const rampDt = 1 / 30;
    for (let frame = 1; frame <= rampFrames; frame++) {
      view.update(rampDt, 0.1 + frame * rampDt, farPlayer);
      const curBlend = view.getActiveBlend(id);
      assert.ok(
        Number.isFinite(curBlend) && curBlend >= 0 && curBlend <= 1,
        `frame ${frame}: getActiveBlend must stay finite in [0, 1] (got ${curBlend})`,
      );
      assert.ok(
        curBlend >= prevBlend - 1e-6,
        `frame ${frame}: activeBlend ramp must be monotonically non-decreasing (${prevBlend.toFixed(5)} -> ${curBlend.toFixed(5)})`,
      );
      if (frame === 1) {
        assert.ok(
          curBlend > 0.0 && curBlend < 0.95,
          `frame 1: setSlotActive without snap must ramp smoothly instead of teleporting to 1.0 (got ${curBlend.toFixed(5)})`,
        );
      }
      if (curBlend > 0.05 && curBlend < 0.95) {
        sawIntermediate = true;
      }

      const snap = captureVisibleSnapshot(view.group);
      assert.ok(
        snap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `frame ${frame}: active ramp peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `dock-ramp-frame-${frame}`);
      prevBlend = curBlend;
    }

    assert.equal(
      sawIntermediate,
      true,
      'smooth setSlotActive(id, true) ramp must pass through intermediate values in (0.05, 0.95)',
    );
    assert.ok(
      prevBlend > idleBlend + 0.25,
      `after ${rampFrames} frames, getActiveBlend must ramp upward substantially toward 1 (${idleBlend.toFixed(5)} -> ${prevBlend.toFixed(5)})`,
    );

    // Continue ticking to settle near 1.0 and confirm active HDR glow brightening
    for (let frame = rampFrames + 1; frame <= 60; frame++) {
      view.update(rampDt, 0.1 + frame * rampDt, farPlayer);
      const curBlend = view.getActiveBlend(id);
      assert.ok(
        curBlend >= prevBlend - 1e-6 && curBlend <= 1,
        `settle frame ${frame}: activeBlend must stay monotonic in [0, 1] (${prevBlend.toFixed(5)} -> ${curBlend.toFixed(5)})`,
      );
      prevBlend = curBlend;
    }
    assert.ok(
      prevBlend > 0.85,
      `settled activeBlend must approach 1.0 (got ${prevBlend.toFixed(5)})`,
    );

    const activeSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      activeSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `active dock peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${activeSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      activeSnap.hdrBrightnessSum > idleSnap.hdrBrightnessSum,
      `active dock HDR glow sum must brighten over idle (idle=${idleSnap.hdrBrightnessSum.toFixed(4)}, active=${activeSnap.hdrBrightnessSum.toFixed(4)})`,
    );
    assertCraftStandards(view.group, 'dock-ramp-active');
    view.dispose();
  }

  // Part B: Phase-matched idle vs active HDR glow comparison across all 4 dock kinds
  for (const kind of EXPECTED_KINDS) {
    const idleView = new SkyDocksView();
    idleView.setSlots([
      makeSlot(`cmp-idle-${kind}`, kind, 0, groundY, 0, {
        active: false,
        snapActive: true,
      }),
    ]);
    idleView.update(1 / 60, 1.0, farPlayer);
    const idleSnap = captureVisibleSnapshot(idleView.group);
    assert.ok(
      idleSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `${kind}@idle peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${idleSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertCraftStandards(idleView.group, `${kind}@idle`);
    idleView.dispose();

    const activeView = new SkyDocksView();
    activeView.setSlots([
      makeSlot(`cmp-active-${kind}`, kind, 0, groundY, 0, {
        active: true,
        snapActive: true,
      }),
    ]);
    activeView.update(1 / 60, 1.0, farPlayer);
    const activeSnap = captureVisibleSnapshot(activeView.group);
    assert.ok(
      activeSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `${kind}@active peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${activeSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertCraftStandards(activeView.group, `${kind}@active`);
    activeView.dispose();

    assert.ok(
      activeSnap.hdrBrightnessSum > idleSnap.hdrBrightnessSum,
      `${kind}: active sky dock must brighten HDR glow over idle (idle=${idleSnap.hdrBrightnessSum.toFixed(4)}, active=${activeSnap.hdrBrightnessSum.toFixed(4)})`,
    );
  }

  // Part C: playerPos proximity activation (FAR x = 30m holds < 0.05, CLOSE x = 2m raises > 0.65)
  {
    const id = 'dock-prox-winch';
    const view = new SkyDocksView();
    view.setSlots([
      makeSlot(id, 'rift_anchor_winch', 0, groundY, 0, {
        active: false,
        snapActive: true,
      }),
    ]);

    // Player FAR (x = 30m, well outside SKY_DOCKS_PROXIMITY_RADIUS === 10.0m)
    for (let tick = 1; tick <= 20; tick++) {
      view.update(1 / 30, tick * (1 / 30), farPlayer);
      const snap = captureVisibleSnapshot(view.group);
      assert.ok(
        snap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `proximity@FAR tick ${tick} peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
    }
    const farBlend = view.getActiveBlend(id);
    assert.ok(
      farBlend < 0.05,
      `playerPos FAR (x=30m > 10.0m) must keep activeBlend < 0.05 (got ${farBlend.toFixed(5)})`,
    );

    // Player CLOSE (x = 2.0m, well inside SKY_DOCKS_PROXIMITY_RADIUS === 10.0m)
    let prevBlend = farBlend;
    let sawIntermediate = false;
    for (let tick = 1; tick <= 60; tick++) {
      view.update(1 / 30, 1.0 + tick * (1 / 30), closePlayer);
      const curBlend = view.getActiveBlend(id);
      assert.ok(
        Number.isFinite(curBlend) && curBlend >= 0 && curBlend <= 1,
        `proximity@CLOSE tick ${tick}: activeBlend must stay finite in [0, 1] (got ${curBlend})`,
      );
      assert.ok(
        curBlend >= prevBlend - 1e-6,
        `proximity@CLOSE tick ${tick}: proximity activation must rise monotonically (${prevBlend.toFixed(5)} -> ${curBlend.toFixed(5)})`,
      );
      if (curBlend > 0.05 && curBlend < 0.65) {
        sawIntermediate = true;
      }
      const snap = captureVisibleSnapshot(view.group);
      assert.ok(
        snap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `proximity@CLOSE tick ${tick} peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
      prevBlend = curBlend;
    }

    assert.equal(
      sawIntermediate,
      true,
      'playerPos proximity activation must ramp smoothly rather than snapping instantaneously',
    );
    assert.ok(
      prevBlend > 0.65,
      `playerPos CLOSE (x=2.0m inside 10.0m radius) must smoothly raise activeBlend > 0.65 (got ${prevBlend.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'proximity@CLOSE');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 7. Zero-Allocation 16-Slot Pooling Capacity & Lifecycle Audit (`setSlots`, `setSlotActive`, `clear`)
// ----------------------------------------------------------------------------

test('SkyDocksView allocates a 16-slot pool by default, mounts 16 simultaneous slots, cleanly ignores a 17th, handles setSlots upserts/kind-swaps/drops, setSlotActive return codes, and clear()', () => {
  const scene = new THREE.Scene();
  const view = new SkyDocksView(scene);
  const farPlayer = new THREE.Vector3(60, 64, 60);

  assert.equal(
    view.maxSlots,
    16,
    `default SkyDocksView pool size must be 16 (got ${view.maxSlots})`,
  );
  assert.equal(view.activeCount(), 0, 'fresh SkyDocksView must start with activeCount() === 0');
  assert.deepEqual(
    [...view.getActiveIds()],
    [],
    'fresh SkyDocksView must start with empty getActiveIds()',
  );
  assert.equal(
    view.getActiveBlend('missing-dock'),
    0,
    'getActiveBlend for unknown id must safely return 0',
  );
  assert.equal(
    view.setSlotActive('missing-dock', true),
    false,
    'setSlotActive for unknown id must safely return false',
  );

  // Mount 16 simultaneous slots filling the full default pool
  const sixteenSlots: SkyDockSlot[] = [];
  const fullPoolIds: string[] = [];
  for (let i = 0; i < 16; i++) {
    const id = `pool-dock-${String(i).padStart(2, '0')}`;
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    fullPoolIds.push(id);
    sixteenSlots.push(
      makeSlot(id, kind, (i % 4) * 14 - 21, 64.0, Math.floor(i / 4) * 14 - 21, {
        active: i % 2 === 0,
        snapActive: true,
      }),
    );
  }

  view.setSlots(sixteenSlots);
  view.update(1 / 60, 0.5, farPlayer);

  assert.equal(view.activeCount(), 16, 'mounting 16 slots must set activeCount() === 16');
  assert.equal(view.getActiveIds().length, 16, 'getActiveIds().length must be 16');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [...fullPoolIds].sort(),
    'getActiveIds() must contain all 16 mounted slot IDs',
  );
  assertAllTransformsFinite(view.group, '16-slot-full-pool');

  // 17th slot beyond capacity must be cleanly ignored without throwing
  const seventeenSlots: SkyDockSlot[] = [
    ...sixteenSlots,
    makeSlot('pool-dock-overflow-17', 'rift_anchor_winch', 120, 64, 120, {
      active: true,
      snapActive: true,
    }),
  ];
  assert.doesNotThrow(
    () => view.setSlots(seventeenSlots),
    'mounting a 17th slot beyond 16-slot capacity must not throw',
  );
  view.update(1 / 60, 0.6, farPlayer);
  assert.equal(view.activeCount(), 16, '17th slot must not inflate activeCount() beyond 16');
  assert.equal(view.getActiveIds().length, 16, '17th slot must not expand getActiveIds() beyond 16');
  assert.equal(
    view.getActiveIds().includes('pool-dock-overflow-17'),
    false,
    '17th overflow slot must not be inserted into active IDs',
  );

  // clear() resets activeCount() to 0, clears getActiveIds(), and hides all meshes
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  assert.deepEqual([...view.getActiveIds()], [], 'clear() must empty getActiveIds()');
  assert.equal(
    captureVisibleSnapshot(view.group).visibleMeshCount,
    0,
    'clear() must hide all sky dock meshes',
  );

  // setSlots upserts, kind-swaps & drops (hiding dropped slots)
  const fourDocks = makeAllFourDocks(64.0, { active: true, snapActive: true });
  view.setSlots(fourDocks);
  view.update(1 / 60, 0.7, farPlayer);
  assert.equal(view.activeCount(), 4, 'setSlots with 4 entries must set activeCount() === 4');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    fourDocks.map((d) => d.id).sort(),
    'getActiveIds() must match all 4 mounted docks',
  );
  const snapFour = captureVisibleSnapshot(view.group);
  assert.ok(snapFour.visibleMeshCount >= 24, 'all 4 mounted docks must be visible');

  // Upsert coords/yaw/scale and kind-swap dock-crane-1 -> sky_skiff_mooring
  const swappedDocks: SkyDockSlot[] = [
    makeSlot(fourDocks[0].id, 'sky_skiff_mooring', -18, 64.0, -10, {
      yaw: 0.9,
      scale: 1.05,
      active: true,
      snapActive: true,
    }),
    fourDocks[1],
    fourDocks[2],
    fourDocks[3],
  ];
  view.setSlots(swappedDocks);
  view.update(1 / 60, 0.8, farPlayer);
  assert.equal(view.activeCount(), 4, 'upserts & kind-swaps must keep activeCount() === 4');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    fourDocks.map((d) => d.id).sort(),
    'kind-swap on existing slot must keep active IDs intact',
  );
  assertAllTransformsFinite(view.group, 'upsert-and-kind-swap');

  // setSlotActive returns true for active IDs & false for missing IDs
  assert.equal(
    view.setSlotActive(fourDocks[0].id, false),
    true,
    'setSlotActive must return true for an active slot ID',
  );
  assert.equal(
    view.setSlotActive('non-existent-dock-id', true),
    false,
    'setSlotActive must return false for a missing slot ID',
  );

  // Drop 2 docks -> dropped slots must be hidden and excluded from getActiveIds()
  view.setSlots([swappedDocks[0], swappedDocks[2]]);
  view.update(1 / 60, 0.9, farPlayer);
  assert.equal(view.activeCount(), 2, 'setSlots dropping 2 entries must set activeCount() === 2');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [swappedDocks[0].id, swappedDocks[2].id].sort(),
    'getActiveIds() must reflect the 2 remaining docks',
  );
  const snapTwo = captureVisibleSnapshot(view.group);
  assert.ok(
    snapTwo.visibleMeshCount < snapFour.visibleMeshCount,
    `dropped dock slots must be hidden (${snapTwo.visibleMeshCount} < ${snapFour.visibleMeshCount})`,
  );
  assert.equal(
    view.setSlotActive(fourDocks[1].id, true),
    false,
    'setSlotActive must return false for a dropped slot ID',
  );

  // Final clear() resets to 0 and hides all meshes
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  assert.equal(
    captureVisibleSnapshot(view.group).visibleMeshCount,
    0,
    'clear() must hide all sky dock meshes',
  );

  view.dispose();
});

// ----------------------------------------------------------------------------
// 8. 120-Frame Performance Budget, Bad-Input Resilience & Idempotent dispose()
// ----------------------------------------------------------------------------

test('SkyDocksView meets 120-frame budget across 8 active docks (< 300ms), resists bad inputs with clean recovery, and disposes idempotently', () => {
  const scene = new THREE.Scene();
  const view = new SkyDocksView(scene);
  const playerPos = new THREE.Vector3(0, 64, 0);

  const eightDocks = makeEightDocks(64.0);
  view.setSlots(eightDocks);
  view.update(1 / 60, 1.0, playerPos);
  assert.equal(view.activeCount(), 8, 'all 8 benchmark docks must be active');

  // Warm up 5 frames
  for (let i = 0; i < 5; i++) {
    playerPos.set(Math.sin(i) * 18, 64, Math.cos(i) * 18);
    view.update(1 / 60, 1.0 + i * (1 / 60), playerPos);
  }

  // 120-frame zero-hitch budget across 8 active sky docks
  const t0 = performance.now();
  for (let frame = 0; frame < 120; frame++) {
    const t = 2.0 + frame * (1 / 60);
    playerPos.set(Math.sin(t) * 20, 64, Math.cos(t) * 18);
    view.update(1 / 60, t, playerPos);
  }
  const elapsedMs = performance.now() - t0;
  assert.ok(
    elapsedMs < 300,
    `120-frame SkyDocksView budget (8 active docks) exceeded: total=${elapsedMs.toFixed(2)}ms (limit < 300ms)`,
  );
  assertAllTransformsFinite(view.group, '120-frame-benchmark');
  assertCraftStandards(view.group, '120-frame-benchmark');

  // NaN / Infinity / negative / huge dt, timeSec, coords, yaw, scale, activeBlend, playerPos & unknown kind resilience
  const badUpdates: Array<[number, number, THREE.Vector3 | undefined]> = [
    [Number.NaN, 5.0, new THREE.Vector3(0, 64, 0)],
    [-0.5, 5.1, new THREE.Vector3(Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY)],
    [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, new THREE.Vector3(1e12, -1e12, Number.NaN)],
    [9999, Number.NaN, undefined],
    [1 / 60, 1e12, null as unknown as THREE.Vector3],
  ];
  for (let i = 0; i < badUpdates.length; i++) {
    const [dt, timeSec, badPlayer] = badUpdates[i];
    assert.doesNotThrow(
      () => view.update(dt, timeSec, badPlayer),
      `bad update #${i} must not throw`,
    );
    assertAllTransformsFinite(view.group, `bad update #${i}`);
    for (const d of eightDocks) {
      const ab = view.getActiveBlend(d.id);
      assert.ok(
        Number.isFinite(ab) && ab >= 0 && ab <= 1,
        `bad update #${i}: getActiveBlend(${d.id}) must remain finite in [0, 1] (got ${ab})`,
      );
    }
  }

  const badEntries: SkyDockSlot[] = [
    makeSlot(
      'bad-coords',
      'harbor_gondola_crane',
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
    ),
    makeSlot('bad-yaw-scale', 'sky_skiff_mooring', 0, 64, 0, {
      yaw: Number.NaN,
      scale: Number.POSITIVE_INFINITY,
    }),
    makeSlot('bad-scale-neg', 'siege_sun_ballista', 0, 64, 0, {
      yaw: Number.POSITIVE_INFINITY,
      scale: -3.5,
    }),
    makeSlot('bad-scale-zero', 'rift_anchor_winch', 0, 64, 0, { scale: 0 }),
    makeSlot('bad-scale-huge', 'rift_anchor_winch', 0, 64, 0, { scale: 1e9 }),
    makeSlot('bad-blend-nan', 'harbor_gondola_crane', 0, 64, 0, {
      activeBlend: Number.NaN,
      snapActive: true,
    } as unknown as Partial<SkyDockSlot>),
    makeSlot('bad-blend-inf', 'sky_skiff_mooring', 0, 64, 0, {
      activeBlend: Number.POSITIVE_INFINITY,
      snapActive: true,
    } as unknown as Partial<SkyDockSlot>),
    makeSlot('bad-blend-neginf', 'siege_sun_ballista', 0, 64, 0, {
      activeBlend: Number.NEGATIVE_INFINITY,
      snapActive: true,
    } as unknown as Partial<SkyDockSlot>),
    makeSlot('bad-blend-neg', 'rift_anchor_winch', 0, 64, 0, {
      activeBlend: -4.2,
      snapActive: true,
    } as unknown as Partial<SkyDockSlot>),
    makeSlot('bad-blend-huge', 'sky_skiff_mooring', 0, 64, 0, {
      activeBlend: 1e6,
      snapActive: true,
    } as unknown as Partial<SkyDockSlot>),
    makeSlot('bad-kind', 'unknown_sky_dock' as unknown as SkyDockKind, 0, 64, 0),
  ];

  const badPlayerPos = new THREE.Vector3(
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  );
  assert.doesNotThrow(
    () => view.setSlots(badEntries),
    'setSlots with bad coordinates/yaw/scale/activeBlend/unknown kind must not throw',
  );
  assert.doesNotThrow(
    () => view.update(Number.NaN, Number.POSITIVE_INFINITY, badPlayerPos),
    'update after bad setSlots must not throw',
  );
  assertAllTransformsFinite(view.group, 'bad setSlots & update');

  // Post-bad-input recovery
  playerPos.set(0, 64, 0);
  view.setSlots(eightDocks);
  view.update(1 / 60, 6.0, playerPos);
  assert.equal(
    view.activeCount(),
    8,
    'view must recover cleanly to 8 active docks after NaN/bad inputs',
  );
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    eightDocks.map((d) => d.id).sort(),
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
    () => view.setSlots(eightDocks),
    'setSlots() after dispose() must be a safe no-op',
  );
  assert.equal(
    view.setSlotActive(eightDocks[0].id, true),
    false,
    'setSlotActive() after dispose() must safely return false',
  );
  assert.doesNotThrow(
    () => view.update(1 / 60, 7.1, playerPos),
    'update() after dispose() must be a safe no-op',
  );
  assert.equal(
    view.getActiveBlend(eightDocks[0].id),
    0,
    'getActiveBlend() after dispose() must safely return 0',
  );
  assert.equal(view.activeCount(), 0, 'post-dispose calls must keep activeCount() === 0');
  assert.deepEqual(
    [...view.getActiveIds()],
    [],
    'post-dispose calls must keep getActiveIds() empty',
  );
  assert.equal(view.group.parent, null, 'post-dispose calls must not re-attach group to scene');
});
