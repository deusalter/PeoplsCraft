// Unit & Craft Audit tests for Sculpted 3D Sanctuary Bridges & Realm Crossings
// (`SanctuaryBridgesView` & `createSanctuaryBridgeModel`) — Milestone A32: verifies strict
// zero-BoxGeometry, zero-AdditiveBlending (NormalBlending only including every ShaderMaterial),
// sRGB-to-linear decoding (Math.pow(..., 2.2)), horizontal top-cap rim attenuation (ny * ny),
// ZERO unnamed THREE.Mesh or THREE.Group objects across ALL 8 pool slots (`slot_0`..`slot_7`)
// AND all 4 standalone `createSanctuaryBridgeModel(kind)` builds, WebGL2 ShaderMaterial `color`
// attribute guard (comment-stripped `vertexShader` check + `vertexColors === true` paired with
// matching `geometry.attributes.color`), non-null defined ShaderMaterial uniforms, clamped HDR
// (`SANCTUARY_BRIDGE_MAX_HDR === 1.8`, effective `vertexColor * materialColor <= 1.85`, material
// colors, `emissive * emissiveIntensity` & shader Color uniforms `<= 1.805`, fragment shader
// `vec3(1.8)` + `min`/`clamp`), `SANCTUARY_BRIDGE_PROXIMITY_RADIUS === 14.0`,
// `SANCTUARY_BRIDGE_DEFAULT_POOL_SIZE === 8`, `SANCTUARY_BRIDGE_TOP_CAP_MAX_LINEAR_LUMA === 0.65`,
// `SANCTUARY_BRIDGE_MAX_VERT_COLOR === 0.9`, exact 4 `SANCTUARY_BRIDGE_KINDS`
// (`dawn_arch_viaduct`, `frost_suspension_span`, `sky_aether_causeway`,
// `abyssal_chain_drawbridge`) & complete `SANCTUARY_BRIDGE_SPECS` metadata, mandatory WORLD-SPACE
// top-cap linear luminance (`<= 0.655`) & max-vert-color (`<= 0.905`) audit across 3 distinct
// animation timestamps (`t = 0.0, 0.8, 1.7`) for all 4 active bridges AND the raised dormant
// drawbridge with `>= 80` world-upward vertices per bridge, strict flush grounding
// (`|minY - 64.0| <= 0.005`) & monumental crossing proportions (solid height in `[2.80, 5.40]`,
// horizontal span along X in `[4.80, 8.80]`) across BOTH dormant and active animated frames,
// live animations for `dawn_arch_viaduct` (dawn lantern halo shader `uTime` & swaying banner,
// `rotDelta + shaderTimeDelta > 0.12`, `<= 1.77` HDR), `frost_suspension_span` (swaying
// suspended deck & cryo-brazier flame shader `uTime`, `posDelta + rotDelta + shaderTimeDelta > 0.15`,
// `<= 1.77` HDR), `sky_aether_causeway` (orbiting/bobbing aether prisms, feathering wind-vane
// wings & wind-stream ribbon shader `uTime`, `posDelta + rotDelta + shaderTimeDelta > 0.20`,
// `<= 1.77` HDR), `abyssal_chain_drawbridge` (raised guard vs locked horizontal leaf deployment
// `rotDelta > 0.45` rad + winch/chain rotation & ward lantern shader `uTime`, `<= 1.79` HDR),
// smooth monotonic `setBridgeActive` ramp (`0 -> 1` over 20 frames), active vs dormant HDR
// brightening across all 4 kinds, `open: true` alias on `setBridge`/`syncBridges`, `camPos`
// proximity boost (FAR `(36, 64, 0)` `< 0.05` -> CLOSE `(2, 64, 0)` `> 0.65` within `14.0m`),
// 8-slot pooling capacity & lifecycle, 120-frame performance budget across 8 active bridges
// (`< 300ms`), full `NaN`/`Infinity` sanitization with zero non-finite `matrixWorld` entries,
// clean recovery, and idempotent `dispose()`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import {
  SANCTUARY_BRIDGE_DEFAULT_POOL_SIZE,
  SANCTUARY_BRIDGE_KINDS,
  SANCTUARY_BRIDGE_MAX_HDR,
  SANCTUARY_BRIDGE_MAX_VERT_COLOR,
  SANCTUARY_BRIDGE_PROXIMITY_RADIUS,
  SANCTUARY_BRIDGE_SPECS,
  SANCTUARY_BRIDGE_TOP_CAP_MAX_LINEAR_LUMA,
  SanctuaryBridgesView,
  createSanctuaryBridgeModel,
  type SanctuaryBridgeKind,
  type SanctuaryBridgeModelHandle,
  type SanctuaryBridgeSlot,
} from '../../src/render/sanctuaryBridgesView';

const SANCTUARY_BRIDGES_SRC = path.resolve(process.cwd(), 'src/render/sanctuaryBridgesView.ts');
const MAX_EFFECTIVE_HDR = 1.85;
const MAX_HDR_UNIFORM = 1.805;
const MAX_PALETTE_HDR = 1.8;
const MAX_DAWN_VIADUCT_HDR = 1.77;
const MAX_FROST_SPAN_HDR = 1.77;
const MAX_SKY_CAUSEWAY_HDR = 1.77;
const MAX_ABYSSAL_DRAWBRIDGE_HDR = 1.79;
const TOP_CAP_MAX_LINEAR_LUMA = 0.65;
const TOP_CAP_LUMA_TOLERANCE = 0.005;
const MAX_VERT_COLOR_TOLERANCE = 0.005;
const FLUSH_GROUND_TOLERANCE = 0.005;
const HDR_EPS = 1e-4;

const EXPECTED_KINDS: readonly SanctuaryBridgeKind[] = [
  'dawn_arch_viaduct',
  'frost_suspension_span',
  'sky_aether_causeway',
  'abyssal_chain_drawbridge',
];

function makeBridge(
  id: string,
  kind: SanctuaryBridgeKind,
  x: number,
  y: number,
  z: number,
  overrides: Partial<SanctuaryBridgeSlot> = {},
): SanctuaryBridgeSlot {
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

function makeAllFourBridges(
  baseY = 64.0,
  overrides: Partial<SanctuaryBridgeSlot> = {},
): SanctuaryBridgeSlot[] {
  return [
    makeBridge('bridge-dawn-1', 'dawn_arch_viaduct', -18, baseY, -16, {
      yaw: 0.2,
      ...overrides,
    }),
    makeBridge('bridge-frost-1', 'frost_suspension_span', 18, baseY, -16, {
      yaw: -0.35,
      ...overrides,
    }),
    makeBridge('bridge-sky-1', 'sky_aether_causeway', -18, baseY, 16, {
      yaw: 0.45,
      ...overrides,
    }),
    makeBridge('bridge-abyssal-1', 'abyssal_chain_drawbridge', 18, baseY, 16, {
      yaw: -0.25,
      ...overrides,
    }),
  ];
}

function makeEightBridges(baseY = 64.0): SanctuaryBridgeSlot[] {
  const entries: SanctuaryBridgeSlot[] = [];
  for (let i = 0; i < 8; i++) {
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    const angle = (i / 8) * Math.PI * 2;
    const radius = 24;
    entries.push(
      makeBridge(
        `bridge-bench-${i}`,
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
  view: SanctuaryBridgesView,
  fromTime: number,
  toTime: number,
  camPos?: THREE.Vector3 | { x: number; y: number; z: number } | null,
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

function extractStandaloneModelRoot(model: unknown, label: string): THREE.Object3D {
  if (model instanceof THREE.Object3D) return model;
  if (model && typeof model === 'object') {
    const rec = model as { group?: unknown; root?: unknown };
    if (rec.group instanceof THREE.Object3D) return rec.group;
    if (rec.root instanceof THREE.Object3D) return rec.root;
  }
  assert.fail(
    `${label}: createSanctuaryBridgeModel() must return a THREE.Object3D or SanctuaryBridgeModelHandle with .group/.root`,
  );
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
        Number.isFinite(pos.getX(i)) &&
          Number.isFinite(pos.getY(i)) &&
          Number.isFinite(pos.getZ(i)),
        `${label} (${obj.name}): vertex positions must be finite`,
      );
      assert.ok(
        Number.isFinite(nrm.getX(i)) &&
          Number.isFinite(nrm.getY(i)) &&
          Number.isFinite(nrm.getZ(i)),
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
        assert.ok(
          Number.isFinite(intensity),
          `${label} (${obj.name}): emissiveIntensity must be finite`,
        );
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

        // WebGL2 ShaderMaterial attribute guard: any comment-stripped vertexShader reading `color`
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
            assert.ok(
              Number.isFinite(val),
              `${label} (${obj.name}): shader uniform ${uName} must be finite`,
            );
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

function assertAllTransformsFinite(root: THREE.Object3D, label: string): number {
  root.updateMatrixWorld(true);
  let auditedObjects = 0;
  let nonFiniteMatrixEntries = 0;
  root.traverse((obj) => {
    auditedObjects++;
    assert.ok(
      Number.isFinite(obj.position.x) &&
        Number.isFinite(obj.position.y) &&
        Number.isFinite(obj.position.z),
      `${label} (${obj.name || obj.type}): position must be finite`,
    );
    assert.ok(
      Number.isFinite(obj.rotation.x) &&
        Number.isFinite(obj.rotation.y) &&
        Number.isFinite(obj.rotation.z),
      `${label} (${obj.name || obj.type}): rotation must be finite`,
    );
    assert.ok(
      Number.isFinite(obj.scale.x) &&
        Number.isFinite(obj.scale.y) &&
        Number.isFinite(obj.scale.z),
      `${label} (${obj.name || obj.type}): scale must be finite`,
    );
    assert.equal(
      obj.matrixWorld.elements.length,
      16,
      `${label} (${obj.name || obj.type}): matrixWorld must have 16 elements`,
    );
    for (let idx = 0; idx < 16; idx++) {
      if (!Number.isFinite(obj.matrixWorld.elements[idx])) {
        nonFiniteMatrixEntries++;
      }
    }
  });
  assert.equal(
    nonFiniteMatrixEntries,
    0,
    `${label}: expected 0 non-finite matrixWorld entries across ${auditedObjects} Object3D nodes (found ${nonFiniteMatrixEntries})`,
  );
  return auditedObjects;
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
// 1. Static Source, 3D Craft, Zero Unnamed Meshes/Groups Across All 8 Slots & createSanctuaryBridgeModel, WebGL2 Shader Safety & Non-Null Uniforms
// ----------------------------------------------------------------------------

test('SanctuaryBridgesView & createSanctuaryBridgeModel enforce zero BoxGeometry, zero AdditiveBlending, sRGB-to-linear decoding, horizontal top-cap rim attenuation, ZERO unnamed meshes/groups across all 8 pool slots and all 4 standalone models, WebGL2 color-attribute safety & non-null uniforms, exact constants/kinds/specs, clamped HDR <= 1.8, and vec3(1.8) shader clamps', () => {
  const src = fs.readFileSync(SANCTUARY_BRIDGES_SRC, 'utf8');
  assert.equal(
    /\bBoxGeometry\b/.test(src),
    false,
    'src/render/sanctuaryBridgesView.ts must contain ZERO BoxGeometry',
  );
  assert.equal(
    /\bBoxBufferGeometry\b/.test(src),
    false,
    'src/render/sanctuaryBridgesView.ts must contain ZERO BoxBufferGeometry',
  );
  assert.equal(
    /\bAdditiveBlending\b/.test(src),
    false,
    'src/render/sanctuaryBridgesView.ts must contain ZERO AdditiveBlending',
  );
  assert.ok(
    /Math\.pow\s*\([^)]*,\s*2\.2\s*\)/.test(src),
    'src/render/sanctuaryBridgesView.ts must include sRGB-to-linear decoding via Math.pow(..., 2.2)',
  );
  assert.ok(
    /\bny\s*\*\s*ny\b/.test(src),
    'src/render/sanctuaryBridgesView.ts vertex baker must include horizontal top-cap rim attenuation (ny * ny)',
  );

  assert.equal(
    SANCTUARY_BRIDGE_MAX_HDR,
    1.8,
    `SANCTUARY_BRIDGE_MAX_HDR must be strictly 1.8 (got ${SANCTUARY_BRIDGE_MAX_HDR})`,
  );
  assert.equal(
    SANCTUARY_BRIDGE_PROXIMITY_RADIUS,
    14.0,
    `SANCTUARY_BRIDGE_PROXIMITY_RADIUS must be strictly 14.0 (got ${SANCTUARY_BRIDGE_PROXIMITY_RADIUS})`,
  );
  assert.equal(
    SANCTUARY_BRIDGE_DEFAULT_POOL_SIZE,
    8,
    `SANCTUARY_BRIDGE_DEFAULT_POOL_SIZE must be strictly 8 (got ${SANCTUARY_BRIDGE_DEFAULT_POOL_SIZE})`,
  );
  assert.equal(
    SANCTUARY_BRIDGE_TOP_CAP_MAX_LINEAR_LUMA,
    0.65,
    `SANCTUARY_BRIDGE_TOP_CAP_MAX_LINEAR_LUMA must be strictly 0.65 (got ${SANCTUARY_BRIDGE_TOP_CAP_MAX_LINEAR_LUMA})`,
  );
  assert.equal(
    SANCTUARY_BRIDGE_MAX_VERT_COLOR,
    0.9,
    `SANCTUARY_BRIDGE_MAX_VERT_COLOR must be strictly 0.9 (got ${SANCTUARY_BRIDGE_MAX_VERT_COLOR})`,
  );

  assert.equal(
    SANCTUARY_BRIDGE_KINDS.length,
    EXPECTED_KINDS.length,
    `SANCTUARY_BRIDGE_KINDS must contain exactly ${EXPECTED_KINDS.length} sanctuary bridge kinds`,
  );
  assert.deepEqual(
    [...SANCTUARY_BRIDGE_KINDS],
    [...EXPECTED_KINDS],
    'SANCTUARY_BRIDGE_KINDS must contain the exact 4 sculpted sanctuary bridge kinds',
  );

  for (const kind of EXPECTED_KINDS) {
    const spec = SANCTUARY_BRIDGE_SPECS[kind];
    assert.ok(spec, `SANCTUARY_BRIDGE_SPECS.${kind} must be defined`);
    assert.equal(spec.kind, kind, `SANCTUARY_BRIDGE_SPECS.${kind}.kind must match key`);
    assert.ok(
      typeof spec.label === 'string' && spec.label.trim().length > 0,
      `SANCTUARY_BRIDGE_SPECS.${kind}.label must be a non-empty string`,
    );

    const specRec = spec as unknown as Record<string, unknown>;
    assert.ok(
      Object.keys(specRec).length >= 3,
      `SANCTUARY_BRIDGE_SPECS.${kind} must provide complete structured metadata`,
    );
    if ('approxHeight' in specRec && specRec.approxHeight !== undefined) {
      assert.ok(
        typeof specRec.approxHeight === 'number' &&
          Number.isFinite(specRec.approxHeight) &&
          specRec.approxHeight >= 2.8 &&
          specRec.approxHeight <= 5.4,
        `SANCTUARY_BRIDGE_SPECS.${kind}.approxHeight must be finite in [2.80, 5.40] (got ${String(specRec.approxHeight)})`,
      );
    }
    for (const spanKey of ['approxSpan', 'approxSpanX', 'spanLength', 'spanX'] as const) {
      if (spanKey in specRec && specRec[spanKey] !== undefined) {
        assert.ok(
          typeof specRec[spanKey] === 'number' &&
            Number.isFinite(specRec[spanKey] as number) &&
            (specRec[spanKey] as number) >= 4.8 &&
            (specRec[spanKey] as number) <= 8.8,
          `SANCTUARY_BRIDGE_SPECS.${kind}.${spanKey} must be finite in [4.80, 8.80] (got ${String(specRec[spanKey])})`,
        );
      }
    }
    for (const dimKey of [
      'approxWidth',
      'approxDepth',
      'deckWidth',
      'footprintRadius',
      'defaultScale',
    ] as const) {
      if (dimKey in specRec && specRec[dimKey] !== undefined) {
        assert.ok(
          typeof specRec[dimKey] === 'number' &&
            Number.isFinite(specRec[dimKey] as number) &&
            (specRec[dimKey] as number) > 0,
          `SANCTUARY_BRIDGE_SPECS.${kind}.${dimKey} must be finite > 0 (got ${String(specRec[dimKey])})`,
        );
      }
    }
    if ('maxHdr' in specRec && specRec.maxHdr !== undefined) {
      assert.ok(
        typeof specRec.maxHdr === 'number' &&
          Number.isFinite(specRec.maxHdr) &&
          specRec.maxHdr > 0 &&
          specRec.maxHdr <= MAX_PALETTE_HDR,
        `SANCTUARY_BRIDGE_SPECS.${kind}.maxHdr must be in (0, ${MAX_PALETTE_HDR}] (got ${String(specRec.maxHdr)})`,
      );
    }
    for (const textKey of [
      'bridgeTheme',
      'sanctuaryTheme',
      'crossingTheme',
      'roleTheme',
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
          `SANCTUARY_BRIDGE_SPECS.${kind}.${textKey} must be a non-empty string`,
        );
      }
    }
  }

  // Mount ALL 4 kinds across ALL 8 pool slots (`slot_0`..`slot_7`, active: true, snapActive: true)
  const scene = new THREE.Scene();
  const view = new SanctuaryBridgesView(scene);
  assert.equal(
    view.group.parent,
    scene,
    'SanctuaryBridgesView must mount its group into the supplied scene',
  );
  assert.equal(
    view.root,
    view.group,
    'SanctuaryBridgesView.root must alias SanctuaryBridgesView.group',
  );
  assert.equal(
    view.maxSlots,
    SANCTUARY_BRIDGE_DEFAULT_POOL_SIZE,
    `SanctuaryBridgesView must allocate ${SANCTUARY_BRIDGE_DEFAULT_POOL_SIZE} pool slots by default`,
  );

  for (let i = 0; i < SANCTUARY_BRIDGE_DEFAULT_POOL_SIZE; i++) {
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    const mounted = view.setBridge(
      makeBridge(`slot_${i}`, kind, (i % 4) * 18 - 27, 64.0, Math.floor(i / 4) * 18 - 9, {
        yaw: i * 0.25,
        active: true,
        snapActive: true,
      }),
    );
    assert.equal(mounted, true, `setBridge('slot_${i}') must mount cleanly into the 8-slot pool`);
  }
  view.update(1 / 60, 1.0);
  assert.equal(view.activeCount(), 8, 'all 8 sanctuary bridge slots must be active simultaneously');

  // Traverse EVERY THREE.Mesh and THREE.Group across ALL 8 pool slots
  const stats = assertCraftStandards(view.group, 'SanctuaryBridgesView(all-8-slots@active=true)');
  assertAllTransformsFinite(view.group, 'SanctuaryBridgesView(all-8-slots@active=true)');

  assert.ok(
    stats.totalGroups >= 8,
    `expected structured named THREE.Group hierarchy across all 8 pool slots (got ${stats.totalGroups})`,
  );
  assert.ok(
    stats.totalMeshes >= 32,
    `expected richly sculpted multi-part sanctuary bridges across 8 slots with >= 32 meshes (got ${stats.totalMeshes})`,
  );
  assert.ok(
    stats.visibleMeshes >= 32,
    `expected >= 32 visible sculpted meshes across all 8 active sanctuary bridges (got ${stats.visibleMeshes})`,
  );
  assert.ok(
    stats.visibleVertices >= 2400,
    `expected rich sculpted vertex budget across all 8 sanctuary bridges (got ${stats.visibleVertices})`,
  );
  assert.ok(
    stats.visibleShaderMaterials >= 8,
    `expected >= 8 active ShaderMaterials across all 8 active sanctuary bridges (got ${stats.visibleShaderMaterials})`,
  );

  // Instantiate every kind via standalone createSanctuaryBridgeModel(kind), audit craft & dispose cleanly
  for (const kind of EXPECTED_KINDS) {
    const standalone: SanctuaryBridgeModelHandle = createSanctuaryBridgeModel(kind);
    const modelRoot = extractStandaloneModelRoot(
      standalone,
      `createSanctuaryBridgeModel(${kind})`,
    );
    const modelStats = assertCraftStandards(modelRoot, `createSanctuaryBridgeModel(${kind})`);
    assertAllTransformsFinite(modelRoot, `createSanctuaryBridgeModel(${kind})`);
    assert.ok(
      modelStats.totalMeshes >= 4,
      `createSanctuaryBridgeModel(${kind}) must contain >= 4 sculpted meshes (got ${modelStats.totalMeshes})`,
    );
    assert.ok(
      modelStats.totalVertices >= 150,
      `createSanctuaryBridgeModel(${kind}) must contain >= 150 sculpted vertices (got ${modelStats.totalVertices})`,
    );
    assert.ok(
      modelStats.shaderMaterials >= 1,
      `createSanctuaryBridgeModel(${kind}) must contain >= 1 ShaderMaterial (got ${modelStats.shaderMaterials})`,
    );
    disposeStandaloneModel(standalone, `createSanctuaryBridgeModel(${kind})`);
  }

  view.dispose();
  assert.equal(view.group.parent, null, 'dispose() must detach group from scene');
});

// ----------------------------------------------------------------------------
// 2. World-Space Top-Cap Linear Luminance (<= 0.655) & Max-Vert-Color (<= 0.905) Audit Across 3 Timestamps
// ----------------------------------------------------------------------------

test('All 4 active SanctuaryBridgesView bridges AND the raised dormant abyssal_chain_drawbridge satisfy max-vert-color (<= 0.905) and WORLD-SPACE top-cap linear luminance guard (worldNormal.y > 0.5 => luma <= 0.655) across t = 0.0, 0.8, 1.7 with >= 80 world-upward vertices per bridge', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(36.0, groundY, 0.0);
  const maxAllowedVertChannel = SANCTUARY_BRIDGE_MAX_VERT_COLOR + MAX_VERT_COLOR_TOLERANCE;
  const maxAllowedLuma = TOP_CAP_MAX_LINEAR_LUMA + TOP_CAP_LUMA_TOLERANCE;
  const timestamps = [0.0, 0.8, 1.7] as const;
  const view = new SanctuaryBridgesView();
  const normalMatrix = new THREE.Matrix3();
  const worldNormal = new THREE.Vector3();

  const auditCases: Array<{
    label: string;
    id: string;
    kind: SanctuaryBridgeKind;
    active: boolean;
  }> = [
    ...EXPECTED_KINDS.map((kind) => ({
      label: `${kind}[active]`,
      id: `topcap-active-${kind}`,
      kind,
      active: true,
    })),
    {
      label: 'abyssal_chain_drawbridge[dormant-raised]',
      id: 'topcap-dormant-abyssal_chain_drawbridge',
      kind: 'abyssal_chain_drawbridge',
      active: false,
    },
  ];

  for (const auditCase of auditCases) {
    view.clear();
    view.syncBridges(
      [
        makeBridge(auditCase.id, auditCase.kind, 0, groundY, 0, {
          active: auditCase.active,
          snapActive: true,
        }),
      ],
      1 / 60,
      0.0,
      farCam,
    );

    let prevTime = 0.0;
    for (let tIdx = 0; tIdx < timestamps.length; tIdx++) {
      const targetTime = timestamps[tIdx];
      if (tIdx === 0) {
        view.update(1 / 60, targetTime, farCam);
      } else {
        stepToTime(view, prevTime, targetTime, farCam);
      }
      prevTime = targetTime;
      view.group.updateMatrixWorld(true);

      assert.equal(
        view.activeCount(),
        1,
        `${auditCase.label}@t=${targetTime}: expected activeCount() === 1 when mounted individually`,
      );
      if (auditCase.active) {
        assert.ok(
          view.getBridgeFactor(auditCase.id) > 0.95,
          `${auditCase.label}@t=${targetTime}: expected snapped active bridge factor > 0.95 (got ${view.getBridgeFactor(auditCase.id).toFixed(4)})`,
        );
      } else {
        assert.ok(
          view.getBridgeFactor(auditCase.id) < 0.05,
          `${auditCase.label}@t=${targetTime}: expected snapped dormant drawbridge factor < 0.05 (got ${view.getBridgeFactor(auditCase.id).toFixed(4)})`,
        );
      }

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
          if (mat instanceof THREE.ShaderMaterial) continue;
          if (!('vertexColors' in mat) || (mat as { vertexColors?: boolean }).vertexColors !== true)
            continue;
          if (mat.toneMapped === false) continue;
          if (mat.transparent === true || mat.depthWrite === false) continue;
          if (!('color' in mat) || !((mat as { color?: unknown }).color instanceof THREE.Color))
            continue;
          if ('emissive' in mat && (mat as { emissive?: unknown }).emissive instanceof THREE.Color) {
            const e = (mat as { emissive: THREE.Color }).emissive;
            const ei =
              'emissiveIntensity' in mat &&
              typeof (mat as { emissiveIntensity?: unknown }).emissiveIntensity === 'number'
                ? (mat as { emissiveIntensity: number }).emissiveIntensity
                : 1;
            if ((e.r + e.g + e.b) * ei > 1e-4) continue;
          }

          const matColor = (mat as { color: THREE.Color }).color;
          auditedMeshCount++;
          normalMatrix.getNormalMatrix(obj.matrixWorld);
          const mr = matColor.r;
          const mg = matColor.g;
          const mb = matColor.b;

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
              `${auditCase.label}@t=${targetTime} (${obj.name}): vertex #${i} exceeded max-vert-color cap (${maxAllowedVertChannel.toFixed(4)}): raw=(${vr.toFixed(4)},${vg.toFixed(4)},${vb.toFixed(4)}), eff=(${r.toFixed(4)},${g.toFixed(4)},${b.toFixed(4)})`,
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
              `${auditCase.label}@t=${targetTime} (${obj.name}): world-space top-cap vertex #${i} (worldNormal.y=${worldNormal.y.toFixed(3)}) exceeded linear luminance cap: luma=${luma.toFixed(4)} > ${maxAllowedLuma.toFixed(4)} (rgb=${r.toFixed(3)},${g.toFixed(3)},${b.toFixed(3)})`,
            );
          }
        }
      });

      assert.ok(
        auditedMeshCount >= 1,
        `${auditCase.label}@t=${targetTime}: expected >= 1 visible opaque non-emissive vertex-colored mesh (got ${auditedMeshCount})`,
      );
      assert.ok(
        totalAuditedVerts >= 80,
        `${auditCase.label}@t=${targetTime}: expected >= 80 audited vertices (got ${totalAuditedVerts})`,
      );
      assert.ok(
        worldUpwardVertexCount >= 80,
        `${auditCase.label}@t=${targetTime}: expected >= 80 world-upward-facing vertices (worldNormal.y > 0.5) audited (got ${worldUpwardVertexCount})`,
      );
      assert.ok(
        peakVertChannel <= maxAllowedVertChannel,
        `${auditCase.label}@t=${targetTime}: peak vertex channel ${peakVertChannel.toFixed(4)} exceeded ${maxAllowedVertChannel.toFixed(4)}`,
      );
      assert.ok(
        peakTopCapLuma <= maxAllowedLuma,
        `${auditCase.label}@t=${targetTime}: peak world-space top-cap linear luma ${peakTopCapLuma.toFixed(4)} exceeded ${maxAllowedLuma.toFixed(4)}`,
      );
    }
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 3. Strict Flush Grounding (|minY - 64.0| <= 0.005) & Monumental Crossing Proportions
// ----------------------------------------------------------------------------

test('All 4 SanctuaryBridgesView bridges seat strictly flush on ground (|minY - 64.0| <= 0.005) with monumental solid height in [2.80, 5.40] and horizontal span along X in [4.80, 8.80] across BOTH dormant and active animated frames', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(36.0, groundY, 0.0);
  const view = new SanctuaryBridgesView();

  for (const kind of EXPECTED_KINDS) {
    // State A: Dormant (active: false, snapActive: true) at t = 0.2
    view.clear();
    view.syncBridges([
      makeBridge(`ground-dormant-${kind}`, kind, 0, groundY, 0, {
        active: false,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);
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
    const dormantSolidHeight = dormantBounds.box.max.y - groundY;
    const dormantSpanX = dormantBounds.box.max.x - dormantBounds.box.min.x;
    const dormantSpanZ = dormantBounds.box.max.z - dormantBounds.box.min.z;

    assert.ok(
      Math.abs(dormantMinYDelta) <= FLUSH_GROUND_TOLERANCE,
      `${kind}@dormant: bridge piers must seat strictly flush on ground (minY - ${groundY} = ${dormantMinYDelta.toFixed(6)}, required in [-0.005, 0.005])`,
    );
    assert.ok(
      dormantSolidHeight >= 2.8 && dormantSolidHeight <= 5.4,
      `${kind}@dormant: solid height must be in [2.80, 5.40] (maxY - ${groundY} = ${dormantSolidHeight.toFixed(4)})`,
    );
    assert.ok(
      dormantSpanX >= 4.8 && dormantSpanX <= 8.8,
      `${kind}@dormant: horizontal span along X must be in [4.80, 8.80] (spanX=${dormantSpanX.toFixed(4)}, spanZ=${dormantSpanZ.toFixed(4)})`,
    );
    assert.ok(
      Number.isFinite(dormantSpanZ) && dormantSpanZ > 0.5,
      `${kind}@dormant: bridge depth along Z must be finite and positive (spanZ=${dormantSpanZ.toFixed(4)})`,
    );
    assertCraftStandards(view.group, `grounding(${kind}@dormant)`);
    assertAllTransformsFinite(view.group, `grounding(${kind}@dormant)`);

    // State B: Active animated frames (active: true, snapActive: true) at t = 0.2 and t = 1.4
    view.clear();
    view.syncBridges([
      makeBridge(`ground-active-${kind}`, kind, 0, groundY, 0, {
        active: true,
        snapActive: true,
      }),
    ]);

    let prevTime = 0.0;
    for (const targetTime of [0.2, 1.4] as const) {
      stepToTime(view, prevTime, targetTime, farCam);
      prevTime = targetTime;
      view.group.updateMatrixWorld(true);
      assert.equal(
        view.activeCount(),
        1,
        `${kind}@active@t=${targetTime}: expected activeCount() === 1`,
      );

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

      assert.ok(
        Math.abs(activeMinYDelta) <= FLUSH_GROUND_TOLERANCE,
        `${kind}@active@t=${targetTime}: bridge piers must seat strictly flush on ground (minY - ${groundY} = ${activeMinYDelta.toFixed(6)}, required in [-0.005, 0.005])`,
      );
      assert.ok(
        activeSolidHeight >= 2.8 && activeSolidHeight <= 5.4,
        `${kind}@active@t=${targetTime}: solid height must be in [2.80, 5.40] (maxY - ${groundY} = ${activeSolidHeight.toFixed(4)})`,
      );
      assert.ok(
        activeSpanX >= 4.8 && activeSpanX <= 8.8,
        `${kind}@active@t=${targetTime}: horizontal span along X must be in [4.80, 8.80] (spanX=${activeSpanX.toFixed(4)}, spanZ=${activeSpanZ.toFixed(4)})`,
      );
      assert.ok(
        Number.isFinite(activeSpanZ) && activeSpanZ > 0.5,
        `${kind}@active@t=${targetTime}: bridge depth along Z must be finite and positive (spanZ=${activeSpanZ.toFixed(4)})`,
      );

      assertCraftStandards(view.group, `grounding(${kind}@active@t=${targetTime})`);
      assertAllTransformsFinite(view.group, `grounding(${kind}@active@t=${targetTime})`);
    }
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 4. `dawn_arch_viaduct` & `frost_suspension_span` Live Animations (t = 0.2 -> 1.4)
// ----------------------------------------------------------------------------

test('dawn_arch_viaduct advances dawn lantern halo shader uTime & sways banner (rotDelta + shaderTimeDelta > 0.12, <= 1.77 HDR) and frost_suspension_span sways suspended deck & advances cryo-brazier flame shader uTime (posDelta + rotDelta + shaderTimeDelta > 0.15, <= 1.77 HDR) across t = 0.2 -> 1.4', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(36.0, groundY, 0.0);

  // Part A: dawn_arch_viaduct
  {
    const view = new SanctuaryBridgesView();
    view.syncBridges([
      makeBridge('anim-dawn-viaduct', 'dawn_arch_viaduct', 0, groundY, 0, {
        active: true,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'dawn_arch_viaduct@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_DAWN_VIADUCT_HDR + HDR_EPS,
      `dawn_arch_viaduct@t=0.2 peak HDR must stay <= ${MAX_DAWN_VIADUCT_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `dawn_arch_viaduct must expose >= 1 visible dawn lantern halo shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_DAWN_VIADUCT_HDR + HDR_EPS,
        `dawn_arch_viaduct@step-${step} peak HDR must stay <= ${MAX_DAWN_VIADUCT_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `dawn_arch_viaduct@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'dawn_arch_viaduct shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `dawn_arch_viaduct dawn lantern halo shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);
    assert.ok(
      rotDelta > 0.01,
      `dawn_arch_viaduct banner must sway visibly across t = 0.2 -> 1.4 (rotDelta=${rotDelta.toFixed(5)})`,
    );
    assert.ok(
      rotDelta + shaderTimeDelta > 0.12,
      `dawn_arch_viaduct rotDelta + shaderTimeDelta must exceed 0.12 (rotDelta=${rotDelta.toFixed(5)}, shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'dawn_arch_viaduct@t=1.4');
    view.dispose();
  }

  // Part B: frost_suspension_span
  {
    const view = new SanctuaryBridgesView();
    view.syncBridges([
      makeBridge('anim-frost-span', 'frost_suspension_span', 0, groundY, 0, {
        active: true,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'frost_suspension_span@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_FROST_SPAN_HDR + HDR_EPS,
      `frost_suspension_span@t=0.2 peak HDR must stay <= ${MAX_FROST_SPAN_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `frost_suspension_span must expose >= 1 visible cryo-brazier flame shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let prevSnap = snapA;
    let worldPosDelta = 0;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      worldPosDelta += l1Diff(prevSnap.worldPositions, currSnap.worldPositions);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_FROST_SPAN_HDR + HDR_EPS,
        `frost_suspension_span@step-${step} peak HDR must stay <= ${MAX_FROST_SPAN_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `frost_suspension_span@step-${step}`);
      prevSnap = currSnap;
    }

    const snapB = prevSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'frost_suspension_span shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `frost_suspension_span cryo-brazier flame shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const localPosDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accPosDelta, 0);
    const posDelta = Math.max(localPosDelta, worldPosDelta);
    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);

    assert.ok(
      posDelta + rotDelta > 0.01,
      `frost_suspension_span suspended deck must sway visibly in wind across t = 0.2 -> 1.4 (posDelta=${posDelta.toFixed(5)}, rotDelta=${rotDelta.toFixed(5)})`,
    );
    assert.ok(
      posDelta + rotDelta + shaderTimeDelta > 0.15,
      `frost_suspension_span posDelta + rotDelta + shaderTimeDelta must exceed 0.15 (posDelta=${posDelta.toFixed(5)}, rotDelta=${rotDelta.toFixed(5)}, shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'frost_suspension_span@t=1.4');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 5. `sky_aether_causeway` & `abyssal_chain_drawbridge` Live Articulation & Drawbridge Deployment
// ----------------------------------------------------------------------------

test('sky_aether_causeway orbits/bobs aether prisms, feathers wind-vane wings & advances wind-stream ribbon shader uTime (posDelta + rotDelta + shaderTimeDelta > 0.20, <= 1.77 HDR) and abyssal_chain_drawbridge deploys from raised guard angle to locked horizontal crossing (rotDelta > 0.45 rad) with live winch/chain rotation & ward lantern shader uTime (<= 1.79 HDR)', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(36.0, groundY, 0.0);

  // Part A: sky_aether_causeway
  {
    const view = new SanctuaryBridgesView();
    view.syncBridges([
      makeBridge('anim-sky-causeway', 'sky_aether_causeway', 0, groundY, 0, {
        active: true,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'sky_aether_causeway@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_SKY_CAUSEWAY_HDR + HDR_EPS,
      `sky_aether_causeway@t=0.2 peak HDR must stay <= ${MAX_SKY_CAUSEWAY_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `sky_aether_causeway must expose >= 1 visible wind-stream ribbon shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let prevSnap = snapA;
    let worldPosDelta = 0;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      worldPosDelta += l1Diff(prevSnap.worldPositions, currSnap.worldPositions);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_SKY_CAUSEWAY_HDR + HDR_EPS,
        `sky_aether_causeway@step-${step} peak HDR must stay <= ${MAX_SKY_CAUSEWAY_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `sky_aether_causeway@step-${step}`);
      prevSnap = currSnap;
    }

    const snapB = prevSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'sky_aether_causeway shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `sky_aether_causeway wind-stream ribbon shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const localPosDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accPosDelta, 0);
    const posDelta = Math.max(localPosDelta, worldPosDelta);
    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);

    assert.ok(
      posDelta + rotDelta > 0.02,
      `sky_aether_causeway aether prisms & wind-vane wings must animate visibly across t = 0.2 -> 1.4 (posDelta=${posDelta.toFixed(5)}, rotDelta=${rotDelta.toFixed(5)})`,
    );
    assert.ok(
      posDelta + rotDelta + shaderTimeDelta > 0.2,
      `sky_aether_causeway posDelta + rotDelta + shaderTimeDelta must exceed 0.20 (posDelta=${posDelta.toFixed(5)}, rotDelta=${rotDelta.toFixed(5)}, shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'sky_aether_causeway@t=1.4');
    view.dispose();
  }

  // Part B: abyssal_chain_drawbridge (raised guard vs locked horizontal deployment + live winch/chain/lantern animation)
  {
    const id = 'anim-abyssal-drawbridge';
    const view = new SanctuaryBridgesView();
    view.syncBridges([
      makeBridge(id, 'abyssal_chain_drawbridge', 0, groundY, 0, {
        active: false,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'abyssal_chain_drawbridge@dormant-raised@t=0.2');
    assert.ok(
      view.getBridgeFactor(id) < 0.05,
      `dormant abyssal_chain_drawbridge must start at raised guard angle with factor < 0.05 (got ${view.getBridgeFactor(id).toFixed(4)})`,
    );
    const raisedSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      raisedSnap.hdrPeakChannel <= MAX_ABYSSAL_DRAWBRIDGE_HDR + HDR_EPS,
      `abyssal_chain_drawbridge@raised peak HDR must stay <= ${MAX_ABYSSAL_DRAWBRIDGE_HDR} (got ${raisedSnap.hdrPeakChannel.toFixed(4)})`,
    );

    // Record exact local Euler rotations of every visible node at raised guard angle (t = 0.2)
    const raisedRotations = new Map<THREE.Object3D, { x: number; y: number; z: number }>();
    view.group.traverse((obj: THREE.Object3D) => {
      if (obj === view.group || !isEffectivelyVisible(obj, view.group)) return;
      raisedRotations.set(obj, {
        x: obj.rotation.x,
        y: obj.rotation.y,
        z: obj.rotation.z,
      });
    });

    // Deploy drawbridge to locked horizontal crossing at the exact same timestamp t = 0.2
    assert.equal(
      view.setBridgeActive(id, true, true),
      true,
      'setBridgeActive(id, true, true) must deploy abyssal_chain_drawbridge',
    );
    view.update(1 / 60, 0.2, farCam);
    assert.ok(
      view.getBridgeFactor(id) > 0.95,
      `deployed abyssal_chain_drawbridge must reach factor > 0.95 (got ${view.getBridgeFactor(id).toFixed(4)})`,
    );

    let deployRotDelta = 0;
    for (const [obj, r0] of raisedRotations) {
      if (!isEffectivelyVisible(obj, view.group)) continue;
      deployRotDelta +=
        Math.abs(angularDelta(r0.x, obj.rotation.x)) +
        Math.abs(angularDelta(r0.y, obj.rotation.y)) +
        Math.abs(angularDelta(r0.z, obj.rotation.z));
    }
    assert.ok(
      deployRotDelta > 0.45,
      `abyssal_chain_drawbridge raised (active:false) vs locked horizontal (active:true) leaf deployment must produce rotDelta > 0.45 rad (got ${deployRotDelta.toFixed(5)} rad)`,
    );

    // Live animation across t = 0.2 -> 1.4: winch/chain rotation & ward lantern shader uTime
    assertCraftStandards(view.group, 'abyssal_chain_drawbridge@deployed@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_ABYSSAL_DRAWBRIDGE_HDR + HDR_EPS,
      `abyssal_chain_drawbridge@t=0.2 peak HDR must stay <= ${MAX_ABYSSAL_DRAWBRIDGE_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `abyssal_chain_drawbridge must expose >= 1 visible ward lantern shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_ABYSSAL_DRAWBRIDGE_HDR + HDR_EPS,
        `abyssal_chain_drawbridge@step-${step} peak HDR must stay <= ${MAX_ABYSSAL_DRAWBRIDGE_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `abyssal_chain_drawbridge@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'abyssal_chain_drawbridge shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `abyssal_chain_drawbridge ward lantern shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const liveRotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);
    assert.ok(
      liveRotDelta > 0.01,
      `abyssal_chain_drawbridge winch/chains must rotate visibly across t = 0.2 -> 1.4 (liveRotDelta=${liveRotDelta.toFixed(5)})`,
    );
    assert.ok(
      shaderTimeDelta > 0.1,
      `abyssal_chain_drawbridge ward lantern shader uTime must advance visibly (shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'abyssal_chain_drawbridge@t=1.4');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 6. Smooth Activation Ramp (`setBridgeActive`), `open: true` Alias & `<= 14m` Proximity Boost (`camPos`)
// ----------------------------------------------------------------------------

test('SanctuaryBridgesView smoothly ramps getBridgeFactor monotonically via setBridgeActive(id, true) with active HDR brightening (activeHdrSum > idleHdrSum, <= 1.805 HDR) across all 4 kinds, supports open: true alias on setBridge/syncBridges, and boosts bridge factor via camPos proximity (FAR (36,64,0) < 0.05 -> CLOSE (2,64,0) > 0.65 within 14.0m)', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(36.0, groundY, 0.0);
  const closeCam = new THREE.Vector3(2.0, groundY, 0.0);

  // Part A: Smooth monotonic 20-frame setBridgeActive(id, true) ramp without snap + HDR brightening
  {
    const id = 'bridge-ramp-dawn';
    const view = new SanctuaryBridgesView();
    view.syncBridges([
      makeBridge(id, 'dawn_arch_viaduct', 0, groundY, 0, {
        active: false,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.1, farCam);

    const idleFactor = view.getBridgeFactor(id);
    assert.ok(
      idleFactor < 0.05,
      `initial snapped dormant getBridgeFactor(${id}) must be < 0.05 (got ${idleFactor.toFixed(5)})`,
    );
    const idleSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      idleSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `dormant bridge peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${idleSnap.hdrPeakChannel.toFixed(4)})`,
    );

    // Activate via setBridgeActive(id, true) WITHOUT snap and tick 20 frames
    assert.equal(
      view.setBridgeActive(id, true),
      true,
      `setBridgeActive(${id}, true) must return true for a mounted bridge`,
    );

    let prevFactor = view.getBridgeFactor(id);
    let sawIntermediate = false;
    const rampFrames = 20;
    const rampDt = 1 / 30;
    for (let frame = 1; frame <= rampFrames; frame++) {
      view.update(rampDt, 0.1 + frame * rampDt, farCam);
      const curFactor = view.getBridgeFactor(id);
      assert.ok(
        Number.isFinite(curFactor) && curFactor >= 0 && curFactor <= 1,
        `frame ${frame}: getBridgeFactor must stay finite in [0, 1] (got ${curFactor})`,
      );
      assert.ok(
        curFactor >= prevFactor - 1e-6,
        `frame ${frame}: activation ramp must be monotonically non-decreasing (${prevFactor.toFixed(5)} -> ${curFactor.toFixed(5)})`,
      );
      if (frame === 1) {
        assert.ok(
          curFactor > 0.0 && curFactor < 0.95,
          `frame 1: setBridgeActive without snap must ramp smoothly instead of teleporting to 1.0 (got ${curFactor.toFixed(5)})`,
        );
      }
      if (curFactor > 0.05 && curFactor < 0.95) {
        sawIntermediate = true;
      }

      const snap = captureVisibleSnapshot(view.group);
      assert.ok(
        snap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `frame ${frame}: active ramp peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `bridge-ramp-frame-${frame}`);
      prevFactor = curFactor;
    }

    assert.equal(
      sawIntermediate,
      true,
      'smooth setBridgeActive(id, true) ramp must pass through intermediate values in (0.05, 0.95)',
    );
    assert.ok(
      prevFactor > idleFactor + 0.25,
      `after ${rampFrames} frames, getBridgeFactor must ramp upward substantially toward 1 (${idleFactor.toFixed(5)} -> ${prevFactor.toFixed(5)})`,
    );

    // Continue ticking to settle near 1.0 and confirm active HDR brightening
    for (let frame = rampFrames + 1; frame <= 60; frame++) {
      view.update(rampDt, 0.1 + frame * rampDt, farCam);
      const curFactor = view.getBridgeFactor(id);
      assert.ok(
        curFactor >= prevFactor - 1e-6 && curFactor <= 1,
        `settle frame ${frame}: getBridgeFactor must stay monotonic in [0, 1] (${prevFactor.toFixed(5)} -> ${curFactor.toFixed(5)})`,
      );
      prevFactor = curFactor;
    }
    assert.ok(
      prevFactor > 0.85,
      `settled bridge activation factor must approach 1.0 (got ${prevFactor.toFixed(5)})`,
    );

    const activeSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      activeSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `active bridge peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${activeSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      activeSnap.hdrBrightnessSum > idleSnap.hdrBrightnessSum,
      `active bridge HDR sum must brighten over dormant (idle=${idleSnap.hdrBrightnessSum.toFixed(4)}, active=${activeSnap.hdrBrightnessSum.toFixed(4)})`,
    );
    assertCraftStandards(view.group, 'bridge-ramp-active');
    view.dispose();
  }

  // Part B: Phase-matched dormant vs active HDR glow comparison across all 4 bridge kinds
  for (const kind of EXPECTED_KINDS) {
    const idleView = new SanctuaryBridgesView();
    idleView.syncBridges([
      makeBridge(`cmp-idle-${kind}`, kind, 0, groundY, 0, {
        active: false,
        snapActive: true,
      }),
    ]);
    idleView.update(1 / 60, 1.0, farCam);
    const idleSnap = captureVisibleSnapshot(idleView.group);
    assert.ok(
      idleSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `${kind}@dormant peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${idleSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertCraftStandards(idleView.group, `${kind}@dormant`);
    idleView.dispose();

    const activeView = new SanctuaryBridgesView();
    activeView.syncBridges([
      makeBridge(`cmp-active-${kind}`, kind, 0, groundY, 0, {
        active: true,
        snapActive: true,
      }),
    ]);
    activeView.update(1 / 60, 1.0, farCam);
    const activeSnap = captureVisibleSnapshot(activeView.group);
    assert.ok(
      activeSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `${kind}@active peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${activeSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertCraftStandards(activeView.group, `${kind}@active`);
    activeView.dispose();

    assert.ok(
      activeSnap.hdrBrightnessSum > idleSnap.hdrBrightnessSum,
      `${kind}: active sanctuary bridge must brighten HDR glow over dormant (idle=${idleSnap.hdrBrightnessSum.toFixed(4)}, active=${activeSnap.hdrBrightnessSum.toFixed(4)})`,
    );
  }

  // Part C: `open: true` alias on both setBridge and syncBridges
  {
    const view = new SanctuaryBridgesView();
    const setOk = view.setBridge(
      makeBridge('alias-open-set', 'abyssal_chain_drawbridge', -12, groundY, 0, {
        open: true,
        snapActive: true,
      }),
    );
    assert.equal(setOk, true, 'setBridge with open: true alias must mount cleanly');
    view.update(1 / 60, 0.5, farCam);
    assert.ok(
      view.getBridgeFactor('alias-open-set') > 0.95,
      `setBridge({ open: true, snapActive: true }) must activate bridge factor > 0.95 (got ${view.getBridgeFactor('alias-open-set').toFixed(5)})`,
    );

    view.syncBridges(
      [
        makeBridge('alias-open-sync', 'sky_aether_causeway', 12, groundY, 0, {
          open: true,
          snapActive: true,
        }),
        makeBridge('alias-closed-sync', 'frost_suspension_span', -12, groundY, 0, {
          open: false,
          snapActive: true,
        }),
      ],
      1 / 60,
      0.6,
      farCam,
    );
    assert.ok(
      view.getBridgeFactor('alias-open-sync') > 0.95,
      `syncBridges({ open: true, snapActive: true }) must activate bridge factor > 0.95 (got ${view.getBridgeFactor('alias-open-sync').toFixed(5)})`,
    );
    assert.ok(
      view.getBridgeFactor('alias-closed-sync') < 0.05,
      `syncBridges({ open: false, snapActive: true }) must keep bridge dormant < 0.05 (got ${view.getBridgeFactor('alias-closed-sync').toFixed(5)})`,
    );
    view.dispose();
  }

  // Part D: camPos proximity boost (FAR (36, 64, 0) holds < 0.05 -> CLOSE (2, 64, 0) raises > 0.65 within 14.0m)
  {
    const id = 'bridge-prox-drawbridge';
    const view = new SanctuaryBridgesView();
    view.syncBridges([
      makeBridge(id, 'abyssal_chain_drawbridge', 0, groundY, 0, {
        active: false,
        snapActive: true,
      }),
    ]);

    // Camera FAR at (36, 64, 0) — outside SANCTUARY_BRIDGE_PROXIMITY_RADIUS === 14.0m
    for (let tick = 1; tick <= 20; tick++) {
      view.update(1 / 30, tick * (1 / 30), farCam);
      const snap = captureVisibleSnapshot(view.group);
      assert.ok(
        snap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `proximity@FAR tick ${tick} peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
    }
    const farFactor = view.getBridgeFactor(id);
    assert.ok(
      farFactor < 0.05,
      `camPos FAR (36, 64, 0) > 14.0m must keep getBridgeFactor < 0.05 (got ${farFactor.toFixed(5)})`,
    );

    // Camera CLOSE at (2, 64, 0) — well inside SANCTUARY_BRIDGE_PROXIMITY_RADIUS === 14.0m
    let prevFactor = farFactor;
    let sawIntermediate = false;
    for (let tick = 1; tick <= 60; tick++) {
      // Alternate Vector3 and plain { x, y, z } literal to verify both accepted camPos shapes
      const camArg = tick % 2 === 0 ? { x: 2.0, y: groundY, z: 0.0 } : closeCam;
      view.update(1 / 30, 1.0 + tick * (1 / 30), camArg);
      const curFactor = view.getBridgeFactor(id);
      assert.ok(
        Number.isFinite(curFactor) && curFactor >= 0 && curFactor <= 1,
        `proximity@CLOSE tick ${tick}: getBridgeFactor must stay finite in [0, 1] (got ${curFactor})`,
      );
      assert.ok(
        curFactor >= prevFactor - 1e-6,
        `proximity@CLOSE tick ${tick}: proximity boost must rise monotonically (${prevFactor.toFixed(5)} -> ${curFactor.toFixed(5)})`,
      );
      if (curFactor > 0.05 && curFactor < 0.65) {
        sawIntermediate = true;
      }
      const snap = captureVisibleSnapshot(view.group);
      assert.ok(
        snap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `proximity@CLOSE tick ${tick} peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
      prevFactor = curFactor;
    }

    assert.equal(
      sawIntermediate,
      true,
      'camPos proximity boost must ramp smoothly rather than snapping instantaneously',
    );
    assert.ok(
      prevFactor > 0.65,
      `camPos CLOSE (2, 64, 0) within 14.0m must smoothly raise getBridgeFactor > 0.65 (got ${prevFactor.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'proximity@CLOSE');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 7. 8-Slot Pooling Capacity & Lifecycle (`setBridge`, `removeBridge`, `syncBridges`, `setBridgeActive`, `clear`)
// ----------------------------------------------------------------------------

test('SanctuaryBridgesView allocates an 8-slot pool by default, mounts 8 simultaneous bridges via setBridge, returns false on a 9th, handles syncBridges upserts/kind-swaps/drops, removeBridge & setBridgeActive return codes, and clear()', () => {
  const scene = new THREE.Scene();
  const view = new SanctuaryBridgesView(scene);
  const farCam = new THREE.Vector3(80, 64, 80);

  assert.equal(
    view.maxSlots,
    8,
    `default SanctuaryBridgesView pool size must be 8 (got ${view.maxSlots})`,
  );
  assert.equal(
    view.activeCount(),
    0,
    'fresh SanctuaryBridgesView must start with activeCount() === 0',
  );
  assert.deepEqual(
    [...view.getActiveIds()],
    [],
    'fresh SanctuaryBridgesView must start with empty getActiveIds()',
  );
  assert.equal(
    view.getBridgeFactor('missing-bridge'),
    0,
    'getBridgeFactor for unknown id must safely return 0',
  );
  assert.equal(
    view.setBridgeActive('missing-bridge', true),
    false,
    'setBridgeActive for unknown id must safely return false',
  );
  assert.equal(
    view.removeBridge('missing-bridge'),
    false,
    'removeBridge for unknown id must safely return false',
  );

  // Mount 8 simultaneous bridges via setBridge filling the full default pool
  const eightBridges: SanctuaryBridgeSlot[] = [];
  const fullPoolIds: string[] = [];
  for (let i = 0; i < 8; i++) {
    const id = `pool-bridge-${String(i).padStart(2, '0')}`;
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    fullPoolIds.push(id);
    const entry = makeBridge(id, kind, (i % 4) * 18 - 27, 64.0, Math.floor(i / 4) * 18 - 9, {
      active: i % 2 === 0,
      snapActive: true,
    });
    eightBridges.push(entry);
    assert.equal(
      view.setBridge(entry),
      true,
      `setBridge(${id}) must return true while pool has capacity`,
    );
  }
  view.update(1 / 60, 0.5, farCam);

  assert.equal(view.activeCount(), 8, 'mounting 8 bridges must set activeCount() === 8');
  assert.equal(view.getActiveIds().length, 8, 'getActiveIds().length must be 8');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [...fullPoolIds].sort(),
    'getActiveIds() must contain all 8 mounted bridge IDs',
  );
  assertAllTransformsFinite(view.group, '8-slot-full-pool');

  // 9th bridge beyond 8-slot capacity must cleanly return false without throwing
  const overflowBridge = makeBridge(
    'pool-bridge-overflow-09',
    'abyssal_chain_drawbridge',
    120,
    64,
    120,
    {
      active: true,
      snapActive: true,
    },
  );
  let overflowResult = true;
  assert.doesNotThrow(() => {
    overflowResult = view.setBridge(overflowBridge);
  }, 'mounting a 9th bridge beyond 8-slot capacity must not throw');
  assert.equal(overflowResult, false, '9th bridge via setBridge must cleanly return false');
  view.update(1 / 60, 0.6, farCam);
  assert.equal(view.activeCount(), 8, '9th bridge must not inflate activeCount() beyond 8');
  assert.equal(view.getActiveIds().length, 8, '9th bridge must not expand getActiveIds() beyond 8');
  assert.equal(
    view.getActiveIds().includes('pool-bridge-overflow-09'),
    false,
    '9th overflow bridge must not be inserted into active IDs',
  );

  // Updating an existing mounted bridge while pool is full must succeed
  assert.equal(
    view.setBridge({ ...eightBridges[0], yaw: 1.25 }),
    true,
    'upserting an existing bridge ID via setBridge when pool is full must return true',
  );
  assert.equal(view.activeCount(), 8, 'in-place upsert must preserve activeCount() === 8');

  // removeBridge return codes & hiding
  const beforeRemoveVisible = captureVisibleSnapshot(view.group).visibleMeshCount;
  assert.equal(
    view.removeBridge(eightBridges[0].id),
    true,
    'removeBridge must return true for a mounted bridge ID',
  );
  assert.equal(view.activeCount(), 7, 'removeBridge must decrement activeCount() to 7');
  assert.equal(
    view.getActiveIds().includes(eightBridges[0].id),
    false,
    'removed bridge ID must be excluded from getActiveIds()',
  );
  assert.ok(
    captureVisibleSnapshot(view.group).visibleMeshCount < beforeRemoveVisible,
    'removeBridge must hide meshes of the removed slot',
  );
  assert.equal(
    view.removeBridge(eightBridges[0].id),
    false,
    'second removeBridge on already-removed ID must return false',
  );

  // clear() resets activeCount() to 0, clears getActiveIds(), and hides all meshes
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  assert.deepEqual([...view.getActiveIds()], [], 'clear() must empty getActiveIds()');
  assert.equal(
    captureVisibleSnapshot(view.group).visibleMeshCount,
    0,
    'clear() must hide all sanctuary bridge meshes',
  );

  // syncBridges upserts, kind-swaps & drops (hiding dropped slots)
  const fourBridges = makeAllFourBridges(64.0, { active: true, snapActive: true });
  view.syncBridges(fourBridges, 1 / 60, 0.7, farCam);
  assert.equal(view.activeCount(), 4, 'syncBridges with 4 entries must set activeCount() === 4');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    fourBridges.map((b) => b.id).sort(),
    'getActiveIds() must match all 4 mounted bridges',
  );
  const snapFour = captureVisibleSnapshot(view.group);
  assert.ok(snapFour.visibleMeshCount >= 16, 'all 4 mounted bridges must be visible');

  // Upsert coords/yaw/scale and kind-swap bridge-dawn-1 -> frost_suspension_span
  const swappedBridges: SanctuaryBridgeSlot[] = [
    makeBridge(fourBridges[0].id, 'frost_suspension_span', -20, 64.0, -12, {
      yaw: 0.9,
      scale: 1.05,
      active: true,
      snapActive: true,
    }),
    fourBridges[1],
    fourBridges[2],
    fourBridges[3],
  ];
  view.syncBridges(swappedBridges, 1 / 60, 0.8, farCam);
  assert.equal(view.activeCount(), 4, 'upserts & kind-swaps must keep activeCount() === 4');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    fourBridges.map((b) => b.id).sort(),
    'kind-swap on existing slot must keep active IDs intact',
  );
  assertAllTransformsFinite(view.group, 'upsert-and-kind-swap');

  // setBridgeActive return codes (including snap flag)
  assert.equal(
    view.setBridgeActive(fourBridges[0].id, false, true),
    true,
    'setBridgeActive must return true for an active bridge ID',
  );
  view.update(1 / 60, 0.82, farCam);
  assert.ok(
    view.getBridgeFactor(fourBridges[0].id) < 0.05,
    'setBridgeActive(id, false, true) must snap bridge factor to dormant (< 0.05)',
  );
  assert.equal(
    view.setBridgeActive(fourBridges[0].id, true, true),
    true,
    'setBridgeActive(id, true, true) must return true for an active bridge ID',
  );
  view.update(1 / 60, 0.84, farCam);
  assert.ok(
    view.getBridgeFactor(fourBridges[0].id) > 0.95,
    'setBridgeActive(id, true, true) must snap bridge factor to active (> 0.95)',
  );
  assert.equal(
    view.setBridgeActive('non-existent-bridge-id', true),
    false,
    'setBridgeActive must return false for a missing bridge ID',
  );

  // Drop 2 bridges via syncBridges -> dropped slots must be hidden and excluded from getActiveIds()
  view.syncBridges([swappedBridges[0], swappedBridges[2]], 1 / 60, 0.9, farCam);
  assert.equal(
    view.activeCount(),
    2,
    'syncBridges dropping 2 entries must set activeCount() === 2',
  );
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [swappedBridges[0].id, swappedBridges[2].id].sort(),
    'getActiveIds() must reflect the 2 remaining bridges',
  );
  const snapTwo = captureVisibleSnapshot(view.group);
  assert.ok(
    snapTwo.visibleMeshCount < snapFour.visibleMeshCount,
    `dropped bridge slots must be hidden (${snapTwo.visibleMeshCount} < ${snapFour.visibleMeshCount})`,
  );
  assert.equal(
    view.setBridgeActive(fourBridges[1].id, true),
    false,
    'setBridgeActive must return false for a dropped bridge ID',
  );
  assert.equal(
    view.removeBridge(fourBridges[1].id),
    false,
    'removeBridge must return false for a dropped bridge ID',
  );

  // syncBridges with 9 entries must cleanly cap at 8 without throwing
  assert.doesNotThrow(
    () => view.syncBridges([...eightBridges, overflowBridge], 1 / 60, 1.0, farCam),
    'syncBridges with 9 entries beyond 8-slot capacity must not throw',
  );
  assert.equal(view.activeCount(), 8, 'syncBridges must cap activeCount() at 8');
  assert.equal(
    view.getActiveIds().includes('pool-bridge-overflow-09'),
    false,
    'syncBridges must ignore 9th overflow bridge',
  );

  // Final clear() resets to 0 and hides all meshes
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  assert.equal(
    captureVisibleSnapshot(view.group).visibleMeshCount,
    0,
    'clear() must hide all sanctuary bridge meshes',
  );

  view.dispose();
});

// ----------------------------------------------------------------------------
// 8. 120-Frame Performance Budget, Full NaN/Infinity Sanitization (Zero Non-Finite Matrix Entries!) & Idempotent dispose()
// ----------------------------------------------------------------------------

test('SanctuaryBridgesView meets 120-frame budget across 8 active bridges (< 300ms), sanitizes NaN/Infinity/negative/huge bad inputs & unknown kind with 0 non-finite matrixWorld entries and clean recovery, and disposes idempotently', () => {
  const scene = new THREE.Scene();
  const view = new SanctuaryBridgesView(scene);
  const camPos = new THREE.Vector3(0, 64, 0);

  const eightBridges = makeEightBridges(64.0);
  view.syncBridges(eightBridges, 1 / 60, 1.0, camPos);
  assert.equal(view.activeCount(), 8, 'all 8 benchmark bridges must be active');

  // Warm up 5 frames
  for (let i = 0; i < 5; i++) {
    camPos.set(Math.sin(i) * 20, 64, Math.cos(i) * 20);
    view.update(1 / 60, 1.0 + i * (1 / 60), camPos);
  }

  // 120-frame zero-hitch budget across 8 active sanctuary bridges
  const t0 = performance.now();
  for (let frame = 0; frame < 120; frame++) {
    const t = 2.0 + frame * (1 / 60);
    camPos.set(Math.sin(t) * 22, 64, Math.cos(t) * 20);
    view.update(1 / 60, t, camPos);
  }
  const elapsedMs = performance.now() - t0;
  assert.ok(
    elapsedMs < 300,
    `120-frame SanctuaryBridgesView budget (8 active bridges) exceeded: total=${elapsedMs.toFixed(2)}ms (limit < 300ms)`,
  );
  const benchNodeCount = assertAllTransformsFinite(view.group, '120-frame-benchmark');
  assert.ok(benchNodeCount > 0, '120-frame benchmark must traverse mounted Object3D nodes');
  assertCraftStandards(view.group, '120-frame-benchmark');

  // NaN / Infinity / negative / huge dt, time, camPos resilience
  const badUpdates: Array<[number, number, THREE.Vector3 | null | undefined]> = [
    [Number.NaN, 5.0, new THREE.Vector3(0, 64, 0)],
    [-0.5, 5.1, new THREE.Vector3(Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY)],
    [
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      new THREE.Vector3(1e12, -1e12, Number.NaN),
    ],
    [9999, Number.NaN, undefined],
    [1 / 60, 1e12, null],
  ];
  for (let i = 0; i < badUpdates.length; i++) {
    const [dt, timeSec, badCam] = badUpdates[i];
    assert.doesNotThrow(
      () => view.update(dt, timeSec, badCam),
      `bad update #${i} must not throw`,
    );
    const auditedCount = assertAllTransformsFinite(view.group, `bad update #${i}`);
    assert.ok(auditedCount > 0, `bad update #${i} must audit live Object3D hierarchy`);
    for (const b of eightBridges) {
      const bf = view.getBridgeFactor(b.id);
      assert.ok(
        Number.isFinite(bf) && bf >= 0 && bf <= 1,
        `bad update #${i}: getBridgeFactor(${b.id}) must remain finite in [0, 1] (got ${bf})`,
      );
    }
  }

  // Batch 1 & Batch 2 (<= 8 entries each so every bad input including unknown kind hits the 8-slot pool)
  const badCamPos = new THREE.Vector3(
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  );
  const badBatches: SanctuaryBridgeSlot[][] = [
    [
      makeBridge(
        'bad-coords',
        'dawn_arch_viaduct',
        Number.NaN,
        Number.POSITIVE_INFINITY,
        Number.NEGATIVE_INFINITY,
      ),
      makeBridge('bad-yaw-scale', 'frost_suspension_span', 0, 64, 0, {
        yaw: Number.NaN,
        scale: Number.POSITIVE_INFINITY,
      }),
      makeBridge('bad-scale-neg', 'sky_aether_causeway', 0, 64, 0, {
        yaw: Number.POSITIVE_INFINITY,
        scale: -3.5,
      }),
      makeBridge('bad-scale-zero', 'abyssal_chain_drawbridge', 0, 64, 0, { scale: 0 }),
      makeBridge('bad-scale-huge', 'abyssal_chain_drawbridge', 0, 64, 0, { scale: 1e9 }),
      makeBridge('bad-blend-nan', 'dawn_arch_viaduct', 0, 64, 0, {
        activeBlend: Number.NaN,
        snapActive: true,
      } as unknown as Partial<SanctuaryBridgeSlot>),
      makeBridge('bad-blend-inf', 'frost_suspension_span', 0, 64, 0, {
        activeBlend: Number.POSITIVE_INFINITY,
        snapActive: true,
      } as unknown as Partial<SanctuaryBridgeSlot>),
      makeBridge('bad-kind', 'unknown_sanctuary_bridge' as unknown as SanctuaryBridgeKind, 0, 64, 0),
    ],
    [
      makeBridge('bad-blend-neginf', 'sky_aether_causeway', 0, 64, 0, {
        activeBlend: Number.NEGATIVE_INFINITY,
        snapActive: true,
      } as unknown as Partial<SanctuaryBridgeSlot>),
      makeBridge('bad-blend-neg', 'abyssal_chain_drawbridge', 0, 64, 0, {
        activeBlend: -4.2,
        snapActive: true,
      } as unknown as Partial<SanctuaryBridgeSlot>),
      makeBridge('bad-blend-huge', 'frost_suspension_span', 0, 64, 0, {
        activeBlend: 1e6,
        snapActive: true,
      } as unknown as Partial<SanctuaryBridgeSlot>),
      makeBridge('bad-kind-2', 'invalid_crossing_type' as unknown as SanctuaryBridgeKind, Number.NaN, Number.NaN, Number.NaN),
    ],
  ];

  for (let bIdx = 0; bIdx < badBatches.length; bIdx++) {
    const batch = badBatches[bIdx];
    assert.doesNotThrow(
      () => view.syncBridges(batch, Number.NaN, Number.POSITIVE_INFINITY, badCamPos),
      `syncBridges bad batch #${bIdx} (coords/yaw/scale/activeBlend/unknown kind) must not throw`,
    );
    assert.doesNotThrow(
      () => view.update(Number.NaN, Number.POSITIVE_INFINITY, badCamPos),
      `update after bad batch #${bIdx} must not throw`,
    );
    const auditedCount = assertAllTransformsFinite(view.group, `bad batch #${bIdx}`);
    assert.ok(auditedCount > 0, `bad batch #${bIdx} must audit full view.group Object3D hierarchy`);
  }

  // Post-bad-input recovery
  camPos.set(0, 64, 0);
  view.syncBridges(eightBridges, 1 / 60, 6.0, camPos);
  assert.equal(
    view.activeCount(),
    8,
    'view must recover cleanly to 8 active bridges after NaN/bad inputs',
  );
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    eightBridges.map((b) => b.id).sort(),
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
  assert.equal(
    view.setBridge(eightBridges[0]),
    false,
    'setBridge() after dispose() must safely return false',
  );
  assert.equal(
    view.removeBridge(eightBridges[0].id),
    false,
    'removeBridge() after dispose() must safely return false',
  );
  assert.doesNotThrow(
    () => view.syncBridges(eightBridges, 1 / 60, 7.0, camPos),
    'syncBridges() after dispose() must be a safe no-op',
  );
  assert.equal(
    view.setBridgeActive(eightBridges[0].id, true),
    false,
    'setBridgeActive() after dispose() must safely return false',
  );
  assert.doesNotThrow(
    () => view.update(1 / 60, 7.1, camPos),
    'update() after dispose() must be a safe no-op',
  );
  assert.equal(
    view.getBridgeFactor(eightBridges[0].id),
    0,
    'getBridgeFactor() after dispose() must safely return 0',
  );
  assert.equal(view.activeCount(), 0, 'post-dispose calls must keep activeCount() === 0');
  assert.deepEqual(
    [...view.getActiveIds()],
    [],
    'post-dispose calls must keep getActiveIds() empty',
  );
  assert.equal(view.group.parent, null, 'post-dispose calls must not re-attach group to scene');
});
