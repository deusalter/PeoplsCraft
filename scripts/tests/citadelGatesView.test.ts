// Unit & Craft Audit tests for Sculpted 3D Citadel Gates & Triumphal Arches
// (`CitadelGatesView` & `createCitadelGateModel`) — Milestone A34: verifies strict
// zero-BoxGeometry, zero-AdditiveBlending (NormalBlending only including every ShaderMaterial),
// sRGB-to-linear decoding (Math.pow(..., 2.2)), horizontal top-cap rim attenuation (ny * ny),
// ZERO unnamed THREE.Mesh or THREE.Group objects across ALL 8 pool slots (`slot_0`..`slot_7`)
// AND all 4 standalone `createCitadelGateModel(kind)` builds, WebGL2 ShaderMaterial `color`
// attribute guard (comment-stripped `vertexShader` check + `vertexColors === true` paired with
// matching `geometry.attributes.color`), non-null defined ShaderMaterial uniforms, clamped HDR
// (`CITADEL_GATE_MAX_HDR === 1.8`, effective `vertexColor * materialColor <= 1.85`, material
// colors, `emissive * emissiveIntensity` & shader Color uniforms `<= 1.805`, fragment shader
// `vec3(1.8)` + `min`/`clamp`), `CITADEL_GATE_PROXIMITY_RADIUS === 14.0`,
// `CITADEL_GATE_DEFAULT_POOL_SIZE === 8`, `CITADEL_GATE_TOP_CAP_MAX_LINEAR_LUMA === 0.65`,
// `CITADEL_GATE_MAX_VERT_COLOR === 0.9`, exact 4 `CITADEL_GATE_KINDS`
// (`dawn_triumphal_arch`, `frost_iron_portcullis`, `tempest_aether_pylon_gate`,
// `nightlord_obsidian_gate`) & complete `CITADEL_GATE_SPECS` metadata, mandatory WORLD-SPACE
// top-cap linear luminance (`<= 0.655`) & max-vert-color (`<= 0.905`) audit across 3 distinct
// animation timestamps (`t = 0.0, 0.8, 1.7`) for all 4 open gates AND closed
// `dawn_triumphal_arch` & `frost_iron_portcullis` with `>= 80` world-upward vertices per gate,
// strict flush grounding (`|minY - 64.0| <= 0.005`) & monumental gate proportions (solid height
// in `[4.00, 5.60]`, horizontal span along X in `[4.40, 7.20]`) across BOTH closed and open
// animated frames, live open/close articulation & shader updates for `dawn_triumphal_arch`
// (twin bronze doors swing outward `rotDelta > 1.8` rad + dawn brazier shader `uTime`,
// `<= 1.77` HDR), `frost_iron_portcullis` (lattice portcullis vertical lift `posDelta > 1.2` m
// + windlass rotation + cryo brazier shader `uTime`, `<= 1.77` HDR),
// `tempest_aether_pylon_gate` (aether barrier halves part `posDelta > 0.6` m + spinning
// wind-vane crowns & lightning arc / barrier shader `uTime`, `<= 1.77` HDR), and
// `nightlord_obsidian_gate` (Dark-Sun eclipse seal halves split & ascend `posDelta > 1.5` m +
// counter-rotating eclipse ring & threshold wisp shader `uTime`, `<= 1.79` HDR), smooth
// monotonic `setGateOpen` ramp (`0 -> 1` over 20 frames), open vs closed HDR brightening across
// all 4 kinds, `active: true` alias on `setGate`/`syncGates`, `camPos` proximity boost (FAR
// `(36, 64, 0)` `< 0.05` -> CLOSE `(2, 64, 0)` `> 0.65` within `14.0m`), 8-slot pooling capacity
// & lifecycle, 120-frame performance budget across 8 open gates (`< 300ms`), full `NaN`/`Infinity`
// sanitization with zero non-finite `matrixWorld` entries, clean recovery, and idempotent
// `dispose()`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import {
  CITADEL_GATE_DEFAULT_POOL_SIZE,
  CITADEL_GATE_KINDS,
  CITADEL_GATE_MAX_HDR,
  CITADEL_GATE_MAX_VERT_COLOR,
  CITADEL_GATE_PROXIMITY_RADIUS,
  CITADEL_GATE_SPECS,
  CITADEL_GATE_TOP_CAP_MAX_LINEAR_LUMA,
  CitadelGatesView,
  createCitadelGateModel,
  type CitadelGateKind,
  type CitadelGateModelHandle,
  type CitadelGateSlot,
} from '../../src/render/citadelGatesView';

const CITADEL_GATES_SRC = path.resolve(process.cwd(), 'src/render/citadelGatesView.ts');
const MAX_EFFECTIVE_HDR = 1.85;
const MAX_HDR_UNIFORM = 1.805;
const MAX_PALETTE_HDR = 1.8;
const MAX_DAWN_ARCH_HDR = 1.77;
const MAX_FROST_PORTCULLIS_HDR = 1.77;
const MAX_TEMPEST_PYLON_HDR = 1.77;
const MAX_NIGHTLORD_GATE_HDR = 1.79;
const TOP_CAP_MAX_LINEAR_LUMA = 0.65;
const TOP_CAP_LUMA_TOLERANCE = 0.005;
const MAX_VERT_COLOR_TOLERANCE = 0.005;
const FLUSH_GROUND_TOLERANCE = 0.005;
const HDR_EPS = 1e-4;

const EXPECTED_KINDS: readonly CitadelGateKind[] = [
  'dawn_triumphal_arch',
  'frost_iron_portcullis',
  'tempest_aether_pylon_gate',
  'nightlord_obsidian_gate',
];

function makeGate(
  id: string,
  kind: CitadelGateKind,
  x: number,
  y: number,
  z: number,
  overrides: Partial<CitadelGateSlot> = {},
): CitadelGateSlot {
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

function makeAllFourGates(
  baseY = 64.0,
  overrides: Partial<CitadelGateSlot> = {},
): CitadelGateSlot[] {
  return [
    makeGate('gate-dawn-1', 'dawn_triumphal_arch', -18, baseY, -16, {
      yaw: 0.2,
      ...overrides,
    }),
    makeGate('gate-frost-1', 'frost_iron_portcullis', 18, baseY, -16, {
      yaw: -0.35,
      ...overrides,
    }),
    makeGate('gate-tempest-1', 'tempest_aether_pylon_gate', -18, baseY, 16, {
      yaw: 0.45,
      ...overrides,
    }),
    makeGate('gate-nightlord-1', 'nightlord_obsidian_gate', 18, baseY, 16, {
      yaw: -0.25,
      ...overrides,
    }),
  ];
}

function makeEightGates(baseY = 64.0): CitadelGateSlot[] {
  const entries: CitadelGateSlot[] = [];
  for (let i = 0; i < 8; i++) {
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    const angle = (i / 8) * Math.PI * 2;
    const radius = 26;
    entries.push(
      makeGate(
        `gate-bench-${i}`,
        kind,
        Math.cos(angle) * radius,
        baseY,
        Math.sin(angle) * radius,
        {
          yaw: angle * 0.5,
          scale: 0.95 + (i % 3) * 0.05,
          open: true,
          snapActive: true,
        },
      ),
    );
  }
  return entries;
}

function stepToTime(
  view: CitadelGatesView,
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
    `${label}: createCitadelGateModel() must return a THREE.Object3D or CitadelGateModelHandle with .group/.root`,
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
// 1. Static Source, 3D Craft, Zero Unnamed Meshes/Groups Across All 8 Slots & createCitadelGateModel, WebGL2 Shader Safety & Non-Null Uniforms
// ----------------------------------------------------------------------------

test('CitadelGatesView & createCitadelGateModel enforce zero BoxGeometry, zero AdditiveBlending, sRGB-to-linear decoding, horizontal top-cap rim attenuation, ZERO unnamed meshes/groups across all 8 pool slots and all 4 standalone models, WebGL2 color-attribute safety & non-null uniforms, exact constants/kinds/specs, clamped HDR <= 1.8, and vec3(1.8) shader clamps', () => {
  const src = fs.readFileSync(CITADEL_GATES_SRC, 'utf8');
  assert.equal(
    /\bBoxGeometry\b/.test(src),
    false,
    'src/render/citadelGatesView.ts must contain ZERO BoxGeometry',
  );
  assert.equal(
    /\bBoxBufferGeometry\b/.test(src),
    false,
    'src/render/citadelGatesView.ts must contain ZERO BoxBufferGeometry',
  );
  assert.equal(
    /\bAdditiveBlending\b/.test(src),
    false,
    'src/render/citadelGatesView.ts must contain ZERO AdditiveBlending',
  );
  assert.ok(
    /Math\.pow\s*\([^)]*,\s*2\.2\s*\)/.test(src),
    'src/render/citadelGatesView.ts must include sRGB-to-linear decoding via Math.pow(..., 2.2)',
  );
  assert.ok(
    /\bny\s*\*\s*ny\b/.test(src),
    'src/render/citadelGatesView.ts vertex baker must include horizontal top-cap rim attenuation (ny * ny)',
  );

  assert.equal(
    CITADEL_GATE_MAX_HDR,
    1.8,
    `CITADEL_GATE_MAX_HDR must be strictly 1.8 (got ${CITADEL_GATE_MAX_HDR})`,
  );
  assert.equal(
    CITADEL_GATE_PROXIMITY_RADIUS,
    14.0,
    `CITADEL_GATE_PROXIMITY_RADIUS must be strictly 14.0 (got ${CITADEL_GATE_PROXIMITY_RADIUS})`,
  );
  assert.equal(
    CITADEL_GATE_DEFAULT_POOL_SIZE,
    8,
    `CITADEL_GATE_DEFAULT_POOL_SIZE must be strictly 8 (got ${CITADEL_GATE_DEFAULT_POOL_SIZE})`,
  );
  assert.equal(
    CITADEL_GATE_TOP_CAP_MAX_LINEAR_LUMA,
    0.65,
    `CITADEL_GATE_TOP_CAP_MAX_LINEAR_LUMA must be strictly 0.65 (got ${CITADEL_GATE_TOP_CAP_MAX_LINEAR_LUMA})`,
  );
  assert.equal(
    CITADEL_GATE_MAX_VERT_COLOR,
    0.9,
    `CITADEL_GATE_MAX_VERT_COLOR must be strictly 0.9 (got ${CITADEL_GATE_MAX_VERT_COLOR})`,
  );

  assert.equal(
    CITADEL_GATE_KINDS.length,
    EXPECTED_KINDS.length,
    `CITADEL_GATE_KINDS must contain exactly ${EXPECTED_KINDS.length} citadel gate kinds`,
  );
  assert.deepEqual(
    [...CITADEL_GATE_KINDS],
    [...EXPECTED_KINDS],
    'CITADEL_GATE_KINDS must contain the exact 4 sculpted citadel gate kinds',
  );

  for (const kind of EXPECTED_KINDS) {
    const spec = CITADEL_GATE_SPECS[kind];
    assert.ok(spec, `CITADEL_GATE_SPECS.${kind} must be defined`);
    assert.equal(spec.kind, kind, `CITADEL_GATE_SPECS.${kind}.kind must match key`);
    assert.ok(
      typeof spec.label === 'string' && spec.label.trim().length > 0,
      `CITADEL_GATE_SPECS.${kind}.label must be a non-empty string`,
    );

    const specRec = spec as unknown as Record<string, unknown>;
    assert.ok(
      Object.keys(specRec).length >= 3,
      `CITADEL_GATE_SPECS.${kind} must provide complete structured metadata`,
    );
    if ('approxHeight' in specRec && specRec.approxHeight !== undefined) {
      assert.ok(
        typeof specRec.approxHeight === 'number' &&
          Number.isFinite(specRec.approxHeight) &&
          specRec.approxHeight >= 4.0 &&
          specRec.approxHeight <= 5.6,
        `CITADEL_GATE_SPECS.${kind}.approxHeight must be finite in [4.00, 5.60] (got ${String(specRec.approxHeight)})`,
      );
    }
    for (const spanKey of ['approxSpan', 'approxWidth', 'approxSpanX', 'spanWidth'] as const) {
      if (spanKey in specRec && specRec[spanKey] !== undefined) {
        assert.ok(
          typeof specRec[spanKey] === 'number' &&
            Number.isFinite(specRec[spanKey] as number) &&
            (specRec[spanKey] as number) >= 4.4 &&
            (specRec[spanKey] as number) <= 7.2,
          `CITADEL_GATE_SPECS.${kind}.${spanKey} must be finite in [4.40, 7.20] (got ${String(specRec[spanKey])})`,
        );
      }
    }
    for (const dimKey of [
      'approxDepth',
      'approxRadius',
      'footprintRadius',
      'defaultScale',
      'passageWidth',
      'passageHeight',
      'clearanceHeight',
    ] as const) {
      if (dimKey in specRec && specRec[dimKey] !== undefined) {
        assert.ok(
          typeof specRec[dimKey] === 'number' &&
            Number.isFinite(specRec[dimKey] as number) &&
            (specRec[dimKey] as number) > 0,
          `CITADEL_GATE_SPECS.${kind}.${dimKey} must be finite > 0 (got ${String(specRec[dimKey])})`,
        );
      }
    }
    if ('accentHex' in specRec && specRec.accentHex !== undefined) {
      assert.ok(
        typeof specRec.accentHex === 'number' &&
          Number.isFinite(specRec.accentHex) &&
          specRec.accentHex >= 0 &&
          specRec.accentHex <= 0xffffff,
        `CITADEL_GATE_SPECS.${kind}.accentHex must be a valid 24-bit RGB hex integer (got ${String(specRec.accentHex)})`,
      );
    }
    if ('maxHdr' in specRec && specRec.maxHdr !== undefined) {
      assert.ok(
        typeof specRec.maxHdr === 'number' &&
          Number.isFinite(specRec.maxHdr) &&
          specRec.maxHdr > 0 &&
          specRec.maxHdr <= MAX_PALETTE_HDR,
        `CITADEL_GATE_SPECS.${kind}.maxHdr must be in (0, ${MAX_PALETTE_HDR}] (got ${String(specRec.maxHdr)})`,
      );
    }
    for (const textKey of [
      'gateTheme',
      'citadelTheme',
      'archTheme',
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
          `CITADEL_GATE_SPECS.${kind}.${textKey} must be a non-empty string`,
        );
      }
    }
  }

  // Mount ALL 4 kinds across ALL 8 pool slots (`slot_0`..`slot_7`, open: true, snapActive: true)
  const scene = new THREE.Scene();
  const view = new CitadelGatesView(scene);
  assert.equal(
    view.group.parent,
    scene,
    'CitadelGatesView must mount its group into the supplied scene',
  );
  assert.equal(view.root, view.group, 'CitadelGatesView.root must alias CitadelGatesView.group');
  assert.equal(
    view.maxSlots,
    CITADEL_GATE_DEFAULT_POOL_SIZE,
    `CitadelGatesView must allocate ${CITADEL_GATE_DEFAULT_POOL_SIZE} pool slots by default`,
  );

  for (let i = 0; i < CITADEL_GATE_DEFAULT_POOL_SIZE; i++) {
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    const mounted = view.setGate(
      makeGate(`slot_${i}`, kind, (i % 4) * 18 - 27, 64.0, Math.floor(i / 4) * 18 - 9, {
        yaw: i * 0.25,
        open: true,
        snapActive: true,
      }),
    );
    assert.equal(mounted, true, `setGate('slot_${i}') must mount cleanly into the 8-slot pool`);
  }
  view.update(1 / 60, 1.0);
  assert.equal(view.activeCount(), 8, 'all 8 citadel gate slots must be active simultaneously');

  // Traverse EVERY THREE.Mesh and THREE.Group across ALL 8 pool slots
  const stats = assertCraftStandards(view.group, 'CitadelGatesView(all-8-slots@open=true)');
  assertAllTransformsFinite(view.group, 'CitadelGatesView(all-8-slots@open=true)');

  assert.ok(
    stats.totalGroups >= 8,
    `expected structured named THREE.Group hierarchy across all 8 pool slots (got ${stats.totalGroups})`,
  );
  assert.ok(
    stats.totalMeshes >= 32,
    `expected richly sculpted multi-part citadel gates across 8 slots with >= 32 meshes (got ${stats.totalMeshes})`,
  );
  assert.ok(
    stats.visibleMeshes >= 32,
    `expected >= 32 visible sculpted meshes across all 8 open citadel gates (got ${stats.visibleMeshes})`,
  );
  assert.ok(
    stats.visibleVertices >= 2400,
    `expected rich sculpted vertex budget across all 8 citadel gates (got ${stats.visibleVertices})`,
  );
  assert.ok(
    stats.visibleShaderMaterials >= 8,
    `expected >= 8 active ShaderMaterials across all 8 open citadel gates (got ${stats.visibleShaderMaterials})`,
  );

  // Instantiate every kind via standalone createCitadelGateModel(kind), audit craft & dispose cleanly
  for (const kind of EXPECTED_KINDS) {
    const standalone: CitadelGateModelHandle = createCitadelGateModel(kind);
    const modelRoot = extractStandaloneModelRoot(standalone, `createCitadelGateModel(${kind})`);
    const modelStats = assertCraftStandards(modelRoot, `createCitadelGateModel(${kind})`);
    assertAllTransformsFinite(modelRoot, `createCitadelGateModel(${kind})`);
    assert.ok(
      modelStats.totalMeshes >= 4,
      `createCitadelGateModel(${kind}) must contain >= 4 sculpted meshes (got ${modelStats.totalMeshes})`,
    );
    assert.ok(
      modelStats.totalVertices >= 150,
      `createCitadelGateModel(${kind}) must contain >= 150 sculpted vertices (got ${modelStats.totalVertices})`,
    );
    assert.ok(
      modelStats.shaderMaterials >= 1,
      `createCitadelGateModel(${kind}) must contain >= 1 ShaderMaterial (got ${modelStats.shaderMaterials})`,
    );
    disposeStandaloneModel(standalone, `createCitadelGateModel(${kind})`);
  }

  view.dispose();
  assert.equal(view.group.parent, null, 'dispose() must detach group from scene');
});

// ----------------------------------------------------------------------------
// 2. World-Space Top-Cap Linear Luminance (<= 0.655) & Max-Vert-Color (<= 0.905) Audit Across 3 Timestamps
// ----------------------------------------------------------------------------

test('All 4 open CitadelGatesView gates AND closed dawn_triumphal_arch & frost_iron_portcullis satisfy max-vert-color (<= 0.905) and WORLD-SPACE top-cap linear luminance guard (worldNormal.y > 0.5 => luma <= 0.655) across t = 0.0, 0.8, 1.7 with >= 80 world-upward vertices per gate', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(36.0, groundY, 0.0);
  const maxAllowedVertChannel = CITADEL_GATE_MAX_VERT_COLOR + MAX_VERT_COLOR_TOLERANCE;
  const maxAllowedLuma = TOP_CAP_MAX_LINEAR_LUMA + TOP_CAP_LUMA_TOLERANCE;
  const timestamps = [0.0, 0.8, 1.7] as const;
  const view = new CitadelGatesView();
  const normalMatrix = new THREE.Matrix3();
  const worldNormal = new THREE.Vector3();

  const auditCases: Array<{
    label: string;
    id: string;
    kind: CitadelGateKind;
    open: boolean;
  }> = [
    ...EXPECTED_KINDS.map((kind) => ({
      label: `${kind}[open]`,
      id: `topcap-open-${kind}`,
      kind,
      open: true,
    })),
    {
      label: 'dawn_triumphal_arch[closed]',
      id: 'topcap-closed-dawn_triumphal_arch',
      kind: 'dawn_triumphal_arch',
      open: false,
    },
    {
      label: 'frost_iron_portcullis[closed]',
      id: 'topcap-closed-frost_iron_portcullis',
      kind: 'frost_iron_portcullis',
      open: false,
    },
  ];

  for (const auditCase of auditCases) {
    view.clear();
    view.syncGates(
      [
        makeGate(auditCase.id, auditCase.kind, 0, groundY, 0, {
          open: auditCase.open,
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
      if (auditCase.open) {
        assert.ok(
          view.getGateFactor(auditCase.id) > 0.95,
          `${auditCase.label}@t=${targetTime}: expected snapped open gate factor > 0.95 (got ${view.getGateFactor(auditCase.id).toFixed(4)})`,
        );
      } else {
        assert.ok(
          view.getGateFactor(auditCase.id) < 0.05,
          `${auditCase.label}@t=${targetTime}: expected snapped closed gate factor < 0.05 (got ${view.getGateFactor(auditCase.id).toFixed(4)})`,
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
// 3. Strict Flush Grounding (|minY - 64.0| <= 0.005) & Monumental Gate Proportions
// ----------------------------------------------------------------------------

test('All 4 CitadelGatesView gates seat strictly flush on ground (|minY - 64.0| <= 0.005) with solid height in [4.00, 5.60] and horizontal span along X in [4.40, 7.20] across BOTH closed and open animated frames', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(36.0, groundY, 0.0);
  const view = new CitadelGatesView();

  for (const kind of EXPECTED_KINDS) {
    // State A: Closed (open: false, snapActive: true) at t = 0.2
    view.clear();
    view.syncGates([
      makeGate(`ground-closed-${kind}`, kind, 0, groundY, 0, {
        open: false,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);
    view.group.updateMatrixWorld(true);
    assert.equal(view.activeCount(), 1, `${kind}@closed: expected activeCount() === 1`);

    const closedBounds = computeVisibleStructuralWorldBounds(view.group);
    assert.ok(
      closedBounds.structuralMeshCount >= 1,
      `${kind}@closed: expected >= 1 visible opaque structural mesh (got ${closedBounds.structuralMeshCount})`,
    );
    assert.equal(
      closedBounds.box.isEmpty(),
      false,
      `${kind}@closed: structural bounding box must be non-empty`,
    );
    assert.ok(
      Number.isFinite(closedBounds.box.min.x) &&
        Number.isFinite(closedBounds.box.min.y) &&
        Number.isFinite(closedBounds.box.min.z) &&
        Number.isFinite(closedBounds.box.max.x) &&
        Number.isFinite(closedBounds.box.max.y) &&
        Number.isFinite(closedBounds.box.max.z),
      `${kind}@closed: structural bounding box extents must be finite`,
    );

    const closedMinYDelta = closedBounds.box.min.y - groundY;
    const closedSolidHeight = closedBounds.box.max.y - groundY;
    const closedSpanX = closedBounds.box.max.x - closedBounds.box.min.x;
    const closedSpanZ = closedBounds.box.max.z - closedBounds.box.min.z;

    assert.ok(
      Math.abs(closedMinYDelta) <= FLUSH_GROUND_TOLERANCE,
      `${kind}@closed: gate plinth must seat strictly flush on ground (minY - ${groundY} = ${closedMinYDelta.toFixed(6)}, required in [-0.005, 0.005])`,
    );
    assert.ok(
      closedSolidHeight >= 4.0 && closedSolidHeight <= 5.6,
      `${kind}@closed: solid height must be in [4.00, 5.60] (maxY - ${groundY} = ${closedSolidHeight.toFixed(4)})`,
    );
    assert.ok(
      closedSpanX >= 4.4 && closedSpanX <= 7.2,
      `${kind}@closed: horizontal span along X must be in [4.40, 7.20] (spanX=${closedSpanX.toFixed(4)}, spanZ=${closedSpanZ.toFixed(4)})`,
    );
    assert.ok(
      Number.isFinite(closedSpanZ) && closedSpanZ > 0.6 && closedSpanZ <= 7.2,
      `${kind}@closed: depth along Z must be finite, substantial (> 0.6), and <= 7.20 (spanZ=${closedSpanZ.toFixed(4)})`,
    );
    assertCraftStandards(view.group, `grounding(${kind}@closed)`);
    assertAllTransformsFinite(view.group, `grounding(${kind}@closed)`);

    // State B: Open animated frames (open: true, snapActive: true) at t = 0.2 and t = 1.4
    view.clear();
    view.syncGates([
      makeGate(`ground-open-${kind}`, kind, 0, groundY, 0, {
        open: true,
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
        `${kind}@open@t=${targetTime}: expected activeCount() === 1`,
      );

      const openBounds = computeVisibleStructuralWorldBounds(view.group);
      assert.ok(
        openBounds.structuralMeshCount >= 1,
        `${kind}@open@t=${targetTime}: expected >= 1 visible opaque structural mesh (got ${openBounds.structuralMeshCount})`,
      );
      assert.equal(
        openBounds.box.isEmpty(),
        false,
        `${kind}@open@t=${targetTime}: structural bounding box must be non-empty`,
      );
      assert.ok(
        Number.isFinite(openBounds.box.min.x) &&
          Number.isFinite(openBounds.box.min.y) &&
          Number.isFinite(openBounds.box.min.z) &&
          Number.isFinite(openBounds.box.max.x) &&
          Number.isFinite(openBounds.box.max.y) &&
          Number.isFinite(openBounds.box.max.z),
        `${kind}@open@t=${targetTime}: structural bounding box extents must be finite`,
      );

      const openMinYDelta = openBounds.box.min.y - groundY;
      const openSolidHeight = openBounds.box.max.y - groundY;
      const openSpanX = openBounds.box.max.x - openBounds.box.min.x;
      const openSpanZ = openBounds.box.max.z - openBounds.box.min.z;

      assert.ok(
        Math.abs(openMinYDelta) <= FLUSH_GROUND_TOLERANCE,
        `${kind}@open@t=${targetTime}: gate plinth must seat strictly flush on ground (minY - ${groundY} = ${openMinYDelta.toFixed(6)}, required in [-0.005, 0.005])`,
      );
      assert.ok(
        openSolidHeight >= 4.0 && openSolidHeight <= 5.6,
        `${kind}@open@t=${targetTime}: solid height must be in [4.00, 5.60] (maxY - ${groundY} = ${openSolidHeight.toFixed(4)})`,
      );
      assert.ok(
        openSpanX >= 4.4 && openSpanX <= 7.2,
        `${kind}@open@t=${targetTime}: horizontal span along X must be in [4.40, 7.20] (spanX=${openSpanX.toFixed(4)}, spanZ=${openSpanZ.toFixed(4)})`,
      );
      assert.ok(
        Number.isFinite(openSpanZ) && openSpanZ > 0.6 && openSpanZ <= 7.2,
        `${kind}@open@t=${targetTime}: depth along Z must be finite, substantial (> 0.6), and <= 7.20 (spanZ=${openSpanZ.toFixed(4)})`,
      );

      assertCraftStandards(view.group, `grounding(${kind}@open@t=${targetTime})`);
      assertAllTransformsFinite(view.group, `grounding(${kind}@open@t=${targetTime})`);
    }
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 4. `dawn_triumphal_arch` & `frost_iron_portcullis` Open/Close Articulation & Live Brazier Shaders
// ----------------------------------------------------------------------------

test('dawn_triumphal_arch swings twin bronze doors outward between closed and open (rotDelta > 1.8 rad) + advances dawn brazier shader uTime (<= 1.77 HDR), and frost_iron_portcullis lifts lattice portcullis vertically (posDelta > 1.2 m) + rotates windlass + advances cryo brazier shader uTime (<= 1.77 HDR)', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(36.0, groundY, 0.0);

  // Part A: dawn_triumphal_arch (twin bronze doors swing outward + dawn brazier shader uTime)
  {
    const id = 'anim-dawn-arch';
    const view = new CitadelGatesView();
    view.syncGates([
      makeGate(id, 'dawn_triumphal_arch', 0, groundY, 0, {
        open: false,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'dawn_triumphal_arch@closed@t=0.2');
    assert.ok(
      view.getGateFactor(id) < 0.05,
      `closed dawn_triumphal_arch must start with gate factor < 0.05 (got ${view.getGateFactor(id).toFixed(4)})`,
    );
    const closedSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      closedSnap.hdrPeakChannel <= MAX_DAWN_ARCH_HDR + HDR_EPS,
      `dawn_triumphal_arch@closed peak HDR must stay <= ${MAX_DAWN_ARCH_HDR} (got ${closedSnap.hdrPeakChannel.toFixed(4)})`,
    );

    const closedRotations = new Map<THREE.Object3D, { x: number; y: number; z: number }>();
    view.group.traverse((obj: THREE.Object3D) => {
      if (obj === view.group || !isEffectivelyVisible(obj, view.group)) return;
      closedRotations.set(obj, {
        x: obj.rotation.x,
        y: obj.rotation.y,
        z: obj.rotation.z,
      });
    });

    assert.equal(
      view.setGateOpen(id, true, true),
      true,
      'setGateOpen(id, true, true) must open dawn_triumphal_arch',
    );
    view.update(1 / 60, 0.2, farCam);
    assert.ok(
      view.getGateFactor(id) > 0.95,
      `open dawn_triumphal_arch must reach factor > 0.95 (got ${view.getGateFactor(id).toFixed(4)})`,
    );

    let doorSwingRotDelta = 0;
    let swungDoorParts = 0;
    for (const [obj, r0] of closedRotations) {
      if (!isEffectivelyVisible(obj, view.group)) continue;
      const d =
        Math.abs(angularDelta(r0.x, obj.rotation.x)) +
        Math.abs(angularDelta(r0.y, obj.rotation.y)) +
        Math.abs(angularDelta(r0.z, obj.rotation.z));
      doorSwingRotDelta += d;
      if (d > 0.5) swungDoorParts++;
    }
    assert.ok(
      swungDoorParts >= 2,
      `dawn_triumphal_arch must swing both twin bronze doors outward (parts with >0.5 rad swing: ${swungDoorParts})`,
    );
    assert.ok(
      doorSwingRotDelta > 1.8,
      `dawn_triumphal_arch closed vs open twin door swing must produce rotDelta > 1.8 rad total (got ${doorSwingRotDelta.toFixed(5)} rad)`,
    );

    // Live dawn brazier shader uTime across t = 0.2 -> 1.4
    assertCraftStandards(view.group, 'dawn_triumphal_arch@open@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_DAWN_ARCH_HDR + HDR_EPS,
      `dawn_triumphal_arch@t=0.2 peak HDR must stay <= ${MAX_DAWN_ARCH_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `dawn_triumphal_arch must expose >= 1 visible dawn brazier shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_DAWN_ARCH_HDR + HDR_EPS,
        `dawn_triumphal_arch@step-${step} peak HDR must stay <= ${MAX_DAWN_ARCH_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `dawn_triumphal_arch@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'dawn_triumphal_arch shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `dawn_triumphal_arch dawn brazier shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }
    assert.ok(
      shaderTimeDelta > 0.1,
      `dawn_triumphal_arch dawn brazier shader uTime must advance visibly (shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'dawn_triumphal_arch@t=1.4');
    view.dispose();
  }

  // Part B: frost_iron_portcullis (vertical portcullis lift + windlass rotation + cryo brazier shader uTime)
  {
    const id = 'anim-frost-portcullis';
    const view = new CitadelGatesView();
    view.syncGates([
      makeGate(id, 'frost_iron_portcullis', 0, groundY, 0, {
        open: false,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'frost_iron_portcullis@closed@t=0.2');
    assert.ok(
      view.getGateFactor(id) < 0.05,
      `closed frost_iron_portcullis must start with gate factor < 0.05 (got ${view.getGateFactor(id).toFixed(4)})`,
    );
    const closedSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      closedSnap.hdrPeakChannel <= MAX_FROST_PORTCULLIS_HDR + HDR_EPS,
      `frost_iron_portcullis@closed peak HDR must stay <= ${MAX_FROST_PORTCULLIS_HDR} (got ${closedSnap.hdrPeakChannel.toFixed(4)})`,
    );

    const closedState = new Map<
      THREE.Object3D,
      { px: number; py: number; pz: number; rx: number; ry: number; rz: number }
    >();
    view.group.traverse((obj: THREE.Object3D) => {
      if (obj === view.group || !isEffectivelyVisible(obj, view.group)) return;
      closedState.set(obj, {
        px: obj.position.x,
        py: obj.position.y,
        pz: obj.position.z,
        rx: obj.rotation.x,
        ry: obj.rotation.y,
        rz: obj.rotation.z,
      });
    });

    // Smoothly ramp closed -> open first to capture windlass rotation even if final open angle is a 2*PI multiple
    const rampTracks = beginMotionTracking(view.group);
    assert.equal(
      view.setGateOpen(id, true, false),
      true,
      'setGateOpen(id, true, false) must initiate frost_iron_portcullis lift',
    );
    for (let step = 1; step <= 40; step++) {
      view.update(0.05, 0.2 + step * 0.05, farCam);
      sampleMotionTracking(view.group, rampTracks);
      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_FROST_PORTCULLIS_HDR + HDR_EPS,
        `frost_iron_portcullis@ramp-${step} peak HDR must stay <= ${MAX_FROST_PORTCULLIS_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
    }
    const rampWindlassRot = [...rampTracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);

    // Snap fully open at t = 0.2 to measure exact vertical portcullis lift & windlass angle delta
    assert.equal(
      view.setGateOpen(id, true, true),
      true,
      'setGateOpen(id, true, true) must snap frost_iron_portcullis open',
    );
    view.update(1 / 60, 0.2, farCam);
    assert.ok(
      view.getGateFactor(id) > 0.95,
      `open frost_iron_portcullis must reach factor > 0.95 (got ${view.getGateFactor(id).toFixed(4)})`,
    );

    let verticalLiftPosDelta = 0;
    let rawWindlassRotDelta = 0;
    for (const [obj, s0] of closedState) {
      if (!isEffectivelyVisible(obj, view.group)) continue;
      verticalLiftPosDelta += Math.abs(obj.position.y - s0.py);
      rawWindlassRotDelta +=
        Math.abs(obj.rotation.x - s0.rx) +
        Math.abs(obj.rotation.y - s0.ry) +
        Math.abs(obj.rotation.z - s0.rz);
    }
    const effectiveWindlassRot = Math.max(rawWindlassRotDelta, rampWindlassRot);

    assert.ok(
      verticalLiftPosDelta > 1.2,
      `frost_iron_portcullis closed vs open must lift the lattice portcullis vertically (posDelta > 1.2 m, got ${verticalLiftPosDelta.toFixed(5)} m)`,
    );
    assert.ok(
      effectiveWindlassRot > 0.2,
      `frost_iron_portcullis must rotate windlass while lifting portcullis (rotDelta=${effectiveWindlassRot.toFixed(5)} rad)`,
    );

    // Live cryo brazier shader uTime across t = 0.2 -> 1.4
    assertCraftStandards(view.group, 'frost_iron_portcullis@open@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_FROST_PORTCULLIS_HDR + HDR_EPS,
      `frost_iron_portcullis@t=0.2 peak HDR must stay <= ${MAX_FROST_PORTCULLIS_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `frost_iron_portcullis must expose >= 1 visible cryo brazier shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_FROST_PORTCULLIS_HDR + HDR_EPS,
        `frost_iron_portcullis@step-${step} peak HDR must stay <= ${MAX_FROST_PORTCULLIS_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `frost_iron_portcullis@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'frost_iron_portcullis shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `frost_iron_portcullis cryo brazier shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }
    assert.ok(
      shaderTimeDelta > 0.1,
      `frost_iron_portcullis cryo brazier shader uTime must advance visibly (shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'frost_iron_portcullis@t=1.4');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 5. `tempest_aether_pylon_gate` & `nightlord_obsidian_gate` Barrier Parting, Seal Splitting & Live Animations
// ----------------------------------------------------------------------------

test('tempest_aether_pylon_gate parts aether barrier halves (posDelta > 0.6 m) + spins wind-vane crowns & advances lightning arc/barrier shader uTime (<= 1.77 HDR), and nightlord_obsidian_gate splits & ascends Dark-Sun eclipse seal halves (posDelta > 1.5 m) + counter-rotates eclipse ring & advances threshold wisp shader uTime (<= 1.79 HDR)', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(36.0, groundY, 0.0);

  // Part A: tempest_aether_pylon_gate
  {
    const id = 'anim-tempest-gate';
    const view = new CitadelGatesView();
    view.syncGates([
      makeGate(id, 'tempest_aether_pylon_gate', 0, groundY, 0, {
        open: false,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'tempest_aether_pylon_gate@closed@t=0.2');
    assert.ok(
      view.getGateFactor(id) < 0.05,
      `closed tempest_aether_pylon_gate must start with gate factor < 0.05 (got ${view.getGateFactor(id).toFixed(4)})`,
    );
    const closedSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      closedSnap.hdrPeakChannel <= MAX_TEMPEST_PYLON_HDR + HDR_EPS,
      `tempest_aether_pylon_gate@closed peak HDR must stay <= ${MAX_TEMPEST_PYLON_HDR} (got ${closedSnap.hdrPeakChannel.toFixed(4)})`,
    );

    const closedPositions = new Map<THREE.Object3D, { x: number; y: number; z: number }>();
    view.group.traverse((obj: THREE.Object3D) => {
      if (obj === view.group || !isEffectivelyVisible(obj, view.group)) return;
      closedPositions.set(obj, {
        x: obj.position.x,
        y: obj.position.y,
        z: obj.position.z,
      });
    });

    assert.equal(
      view.setGateOpen(id, true, true),
      true,
      'setGateOpen(id, true, true) must open tempest_aether_pylon_gate',
    );
    view.update(1 / 60, 0.2, farCam);
    assert.ok(
      view.getGateFactor(id) > 0.95,
      `open tempest_aether_pylon_gate must reach factor > 0.95 (got ${view.getGateFactor(id).toFixed(4)})`,
    );

    let barrierPartPosDelta = 0;
    for (const [obj, p0] of closedPositions) {
      barrierPartPosDelta += Math.hypot(
        obj.position.x - p0.x,
        obj.position.y - p0.y,
        obj.position.z - p0.z,
      );
    }
    assert.ok(
      barrierPartPosDelta > 0.6,
      `tempest_aether_pylon_gate closed vs open must part the aether barrier halves (posDelta > 0.6 m, got ${barrierPartPosDelta.toFixed(5)} m)`,
    );

    // Live spinning wind-vane crowns & lightning arc / barrier shader uTime across t = 0.2 -> 1.4
    assertCraftStandards(view.group, 'tempest_aether_pylon_gate@open@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_TEMPEST_PYLON_HDR + HDR_EPS,
      `tempest_aether_pylon_gate@t=0.2 peak HDR must stay <= ${MAX_TEMPEST_PYLON_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `tempest_aether_pylon_gate must expose >= 1 visible lightning arc / barrier shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_TEMPEST_PYLON_HDR + HDR_EPS,
        `tempest_aether_pylon_gate@step-${step} peak HDR must stay <= ${MAX_TEMPEST_PYLON_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `tempest_aether_pylon_gate@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'tempest_aether_pylon_gate shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `tempest_aether_pylon_gate shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const liveRotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);
    assert.ok(
      liveRotDelta > 0.1,
      `tempest_aether_pylon_gate wind-vane crowns must spin briskly across t = 0.2 -> 1.4 (liveRotDelta=${liveRotDelta.toFixed(5)} rad)`,
    );
    assert.ok(
      shaderTimeDelta > 0.1,
      `tempest_aether_pylon_gate lightning arc / barrier shader uTime must advance visibly (shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'tempest_aether_pylon_gate@t=1.4');
    view.dispose();
  }

  // Part B: nightlord_obsidian_gate
  {
    const id = 'anim-nightlord-gate';
    const view = new CitadelGatesView();
    view.syncGates([
      makeGate(id, 'nightlord_obsidian_gate', 0, groundY, 0, {
        open: false,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'nightlord_obsidian_gate@closed@t=0.2');
    assert.ok(
      view.getGateFactor(id) < 0.05,
      `closed nightlord_obsidian_gate must start with gate factor < 0.05 (got ${view.getGateFactor(id).toFixed(4)})`,
    );
    const closedSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      closedSnap.hdrPeakChannel <= MAX_NIGHTLORD_GATE_HDR + HDR_EPS,
      `nightlord_obsidian_gate@closed peak HDR must stay <= ${MAX_NIGHTLORD_GATE_HDR} (got ${closedSnap.hdrPeakChannel.toFixed(4)})`,
    );

    const closedPositions = new Map<THREE.Object3D, { x: number; y: number; z: number }>();
    view.group.traverse((obj: THREE.Object3D) => {
      if (obj === view.group || !isEffectivelyVisible(obj, view.group)) return;
      closedPositions.set(obj, {
        x: obj.position.x,
        y: obj.position.y,
        z: obj.position.z,
      });
    });

    assert.equal(
      view.setGateOpen(id, true, true),
      true,
      'setGateOpen(id, true, true) must open nightlord_obsidian_gate',
    );
    view.update(1 / 60, 0.2, farCam);
    assert.ok(
      view.getGateFactor(id) > 0.95,
      `open nightlord_obsidian_gate must reach factor > 0.95 (got ${view.getGateFactor(id).toFixed(4)})`,
    );

    let sealSplitPosDelta = 0;
    for (const [obj, p0] of closedPositions) {
      sealSplitPosDelta += Math.hypot(
        obj.position.x - p0.x,
        obj.position.y - p0.y,
        obj.position.z - p0.z,
      );
    }
    assert.ok(
      sealSplitPosDelta > 1.5,
      `nightlord_obsidian_gate closed vs open must split & ascend Dark-Sun eclipse seal halves (posDelta > 1.5 m, got ${sealSplitPosDelta.toFixed(5)} m)`,
    );

    // Live counter-rotating eclipse ring & threshold wisp shader uTime across t = 0.2 -> 1.4
    assertCraftStandards(view.group, 'nightlord_obsidian_gate@open@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_NIGHTLORD_GATE_HDR + HDR_EPS,
      `nightlord_obsidian_gate@t=0.2 peak HDR must stay <= ${MAX_NIGHTLORD_GATE_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `nightlord_obsidian_gate must expose >= 1 visible threshold wisp / eclipse shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_NIGHTLORD_GATE_HDR + HDR_EPS,
        `nightlord_obsidian_gate@step-${step} peak HDR must stay <= ${MAX_NIGHTLORD_GATE_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `nightlord_obsidian_gate@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'nightlord_obsidian_gate shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `nightlord_obsidian_gate threshold wisp shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const liveRotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);
    assert.ok(
      liveRotDelta > 0.05,
      `nightlord_obsidian_gate eclipse ring must rotate visibly across t = 0.2 -> 1.4 (liveRotDelta=${liveRotDelta.toFixed(5)} rad)`,
    );
    assert.ok(
      shaderTimeDelta > 0.1,
      `nightlord_obsidian_gate threshold wisp shader uTime must advance visibly (shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'nightlord_obsidian_gate@t=1.4');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 6. Smooth Open Ramp (`setGateOpen`), `active: true` Alias & `<= 14m` Proximity Boost (`camPos`)
// ----------------------------------------------------------------------------

test('CitadelGatesView smoothly ramps getGateFactor monotonically via setGateOpen(id, true) with open vs closed HDR brightening (peak HDR <= 1.805) across all 4 kinds, supports active: true alias on setGate/syncGates, and boosts gate factor via camPos proximity (FAR (36,64,0) < 0.05 -> CLOSE (2,64,0) > 0.65 within 14.0m)', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(36.0, groundY, 0.0);
  const closeCam = new THREE.Vector3(2.0, groundY, 0.0);

  // Part A: Smooth monotonic 20-frame setGateOpen(id, true) ramp without snap + HDR brightening
  {
    const id = 'gate-ramp-dawn';
    const view = new CitadelGatesView();
    view.syncGates([
      makeGate(id, 'dawn_triumphal_arch', 0, groundY, 0, {
        open: false,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.1, farCam);

    const closedFactor = view.getGateFactor(id);
    assert.ok(
      closedFactor < 0.05,
      `initial snapped closed getGateFactor(${id}) must be < 0.05 (got ${closedFactor.toFixed(5)})`,
    );
    const closedSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      closedSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `closed gate peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${closedSnap.hdrPeakChannel.toFixed(4)})`,
    );

    // Open via setGateOpen(id, true) WITHOUT snap and tick 20 frames
    assert.equal(
      view.setGateOpen(id, true),
      true,
      `setGateOpen(${id}, true) must return true for a mounted gate`,
    );

    let prevFactor = view.getGateFactor(id);
    let sawIntermediate = false;
    const rampFrames = 20;
    const rampDt = 1 / 30;
    for (let frame = 1; frame <= rampFrames; frame++) {
      view.update(rampDt, 0.1 + frame * rampDt, farCam);
      const curFactor = view.getGateFactor(id);
      assert.ok(
        Number.isFinite(curFactor) && curFactor >= 0 && curFactor <= 1,
        `frame ${frame}: getGateFactor must stay finite in [0, 1] (got ${curFactor})`,
      );
      assert.ok(
        curFactor >= prevFactor - 1e-6,
        `frame ${frame}: gate open ramp must be monotonically non-decreasing (${prevFactor.toFixed(5)} -> ${curFactor.toFixed(5)})`,
      );
      if (frame === 1) {
        assert.ok(
          curFactor > 0.0 && curFactor < 0.95,
          `frame 1: setGateOpen without snap must ramp smoothly instead of teleporting to 1.0 (got ${curFactor.toFixed(5)})`,
        );
      }
      if (curFactor > 0.05 && curFactor < 0.95) {
        sawIntermediate = true;
      }

      const snap = captureVisibleSnapshot(view.group);
      assert.ok(
        snap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `frame ${frame}: gate open ramp peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `gate-ramp-frame-${frame}`);
      prevFactor = curFactor;
    }

    assert.equal(
      sawIntermediate,
      true,
      'smooth setGateOpen(id, true) ramp must pass through intermediate values in (0.05, 0.95)',
    );
    assert.ok(
      prevFactor > closedFactor + 0.25,
      `after ${rampFrames} frames, getGateFactor must ramp upward substantially toward 1 (${closedFactor.toFixed(5)} -> ${prevFactor.toFixed(5)})`,
    );

    // Continue ticking to settle near 1.0 and confirm open HDR brightening
    for (let frame = rampFrames + 1; frame <= 60; frame++) {
      view.update(rampDt, 0.1 + frame * rampDt, farCam);
      const curFactor = view.getGateFactor(id);
      assert.ok(
        curFactor >= prevFactor - 1e-6 && curFactor <= 1,
        `settle frame ${frame}: getGateFactor must stay monotonic in [0, 1] (${prevFactor.toFixed(5)} -> ${curFactor.toFixed(5)})`,
      );
      prevFactor = curFactor;
    }
    assert.ok(
      prevFactor > 0.85,
      `settled gate open factor must approach 1.0 (got ${prevFactor.toFixed(5)})`,
    );

    const openSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      openSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `open gate peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${openSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      openSnap.hdrBrightnessSum > closedSnap.hdrBrightnessSum,
      `open dawn_triumphal_arch HDR sum must brighten over closed (closed=${closedSnap.hdrBrightnessSum.toFixed(4)}, open=${openSnap.hdrBrightnessSum.toFixed(4)})`,
    );
    assertCraftStandards(view.group, 'gate-ramp-open');
    view.dispose();
  }

  // Part B: Phase-matched closed vs open HDR comparison across all 4 gate kinds
  for (const kind of EXPECTED_KINDS) {
    const closedView = new CitadelGatesView();
    closedView.syncGates([
      makeGate(`cmp-closed-${kind}`, kind, 0, groundY, 0, {
        open: false,
        snapActive: true,
      }),
    ]);
    closedView.update(1 / 60, 1.0, farCam);
    const closedSnap = captureVisibleSnapshot(closedView.group);
    assert.ok(
      closedSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `${kind}@closed peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${closedSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertCraftStandards(closedView.group, `${kind}@closed`);
    closedView.dispose();

    const openView = new CitadelGatesView();
    openView.syncGates([
      makeGate(`cmp-open-${kind}`, kind, 0, groundY, 0, {
        open: true,
        snapActive: true,
      }),
    ]);
    openView.update(1 / 60, 1.0, farCam);
    const openSnap = captureVisibleSnapshot(openView.group);
    assert.ok(
      openSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `${kind}@open peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${openSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertCraftStandards(openView.group, `${kind}@open`);
    openView.dispose();

    if (kind === 'tempest_aether_pylon_gate') {
      assert.ok(
        openSnap.hdrBrightnessSum > 0 &&
          (openSnap.hdrBrightnessSum >= closedSnap.hdrBrightnessSum - 1e-4 ||
            openSnap.visibleMeshCount < closedSnap.visibleMeshCount),
        `${kind}: open gate must preserve active HDR glow >= closed (unless barrier hides on parting) (closed=${closedSnap.hdrBrightnessSum.toFixed(4)}, open=${openSnap.hdrBrightnessSum.toFixed(4)})`,
      );
    } else {
      assert.ok(
        openSnap.hdrBrightnessSum > closedSnap.hdrBrightnessSum,
        `${kind}: open citadel gate must brighten HDR glow over closed (closed=${closedSnap.hdrBrightnessSum.toFixed(4)}, open=${openSnap.hdrBrightnessSum.toFixed(4)})`,
      );
    }
  }

  // Part C: `active: true` alias on both setGate and syncGates
  {
    const view = new CitadelGatesView();
    const setOk = view.setGate(
      makeGate('alias-active-set', 'dawn_triumphal_arch', -14, groundY, 0, {
        active: true,
        snapActive: true,
      }),
    );
    assert.equal(setOk, true, 'setGate with active: true alias must mount cleanly');
    view.update(1 / 60, 0.5, farCam);
    assert.ok(
      view.getGateFactor('alias-active-set') > 0.95,
      `setGate({ active: true, snapActive: true }) must open gate factor > 0.95 (got ${view.getGateFactor('alias-active-set').toFixed(5)})`,
    );

    view.syncGates(
      [
        makeGate('alias-active-sync', 'tempest_aether_pylon_gate', 14, groundY, 0, {
          active: true,
          snapActive: true,
        }),
        makeGate('alias-inactive-sync', 'frost_iron_portcullis', -14, groundY, 0, {
          active: false,
          snapActive: true,
        }),
      ],
      1 / 60,
      0.6,
      farCam,
    );
    assert.ok(
      view.getGateFactor('alias-active-sync') > 0.95,
      `syncGates({ active: true, snapActive: true }) must open gate factor > 0.95 (got ${view.getGateFactor('alias-active-sync').toFixed(5)})`,
    );
    assert.ok(
      view.getGateFactor('alias-inactive-sync') < 0.05,
      `syncGates({ active: false, snapActive: true }) must keep gate closed < 0.05 (got ${view.getGateFactor('alias-inactive-sync').toFixed(5)})`,
    );
    view.dispose();
  }

  // Part D: camPos proximity boost (FAR (36, 64, 0) holds < 0.05 -> CLOSE (2, 64, 0) raises > 0.65 within 14.0m)
  {
    const id = 'gate-prox-dawn';
    const view = new CitadelGatesView();
    view.syncGates([
      makeGate(id, 'dawn_triumphal_arch', 0, groundY, 0, {
        open: false,
        snapActive: true,
      }),
    ]);

    // Camera FAR at (36, 64, 0) — outside CITADEL_GATE_PROXIMITY_RADIUS === 14.0m
    for (let tick = 1; tick <= 20; tick++) {
      view.update(1 / 30, tick * (1 / 30), farCam);
      const snap = captureVisibleSnapshot(view.group);
      assert.ok(
        snap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `proximity@FAR tick ${tick} peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
    }
    const farFactor = view.getGateFactor(id);
    assert.ok(
      farFactor < 0.05,
      `camPos FAR (36, 64, 0) > 14.0m must keep getGateFactor < 0.05 (got ${farFactor.toFixed(5)})`,
    );

    // Camera CLOSE at (2, 64, 0) — well inside CITADEL_GATE_PROXIMITY_RADIUS === 14.0m
    let prevFactor = farFactor;
    let sawIntermediate = false;
    for (let tick = 1; tick <= 60; tick++) {
      // Alternate Vector3 and plain { x, y, z } literal to verify both accepted camPos shapes
      const camArg = tick % 2 === 0 ? { x: 2.0, y: groundY, z: 0.0 } : closeCam;
      view.update(1 / 30, 1.0 + tick * (1 / 30), camArg);
      const curFactor = view.getGateFactor(id);
      assert.ok(
        Number.isFinite(curFactor) && curFactor >= 0 && curFactor <= 1,
        `proximity@CLOSE tick ${tick}: getGateFactor must stay finite in [0, 1] (got ${curFactor})`,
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
      `camPos CLOSE (2, 64, 0) within 14.0m must smoothly raise getGateFactor > 0.65 (got ${prevFactor.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'proximity@CLOSE');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 7. 8-Slot Pooling Capacity & Lifecycle (`setGate`, `removeGate`, `syncGates`, `setGateOpen`, `clear`)
// ----------------------------------------------------------------------------

test('CitadelGatesView allocates an 8-slot pool by default, mounts 8 simultaneous gates via setGate, returns false on a 9th, handles syncGates upserts/kind-swaps/drops, removeGate & setGateOpen return codes, and clear()', () => {
  const scene = new THREE.Scene();
  const view = new CitadelGatesView(scene);
  const farCam = new THREE.Vector3(80, 64, 80);

  assert.equal(
    view.maxSlots,
    8,
    `default CitadelGatesView pool size must be 8 (got ${view.maxSlots})`,
  );
  assert.equal(view.activeCount(), 0, 'fresh CitadelGatesView must start with activeCount() === 0');
  assert.deepEqual(
    [...view.getActiveIds()],
    [],
    'fresh CitadelGatesView must start with empty getActiveIds()',
  );
  assert.equal(
    view.getGateFactor('missing-gate'),
    0,
    'getGateFactor for unknown id must safely return 0',
  );
  assert.equal(
    view.setGateOpen('missing-gate', true),
    false,
    'setGateOpen for unknown id must safely return false',
  );
  assert.equal(
    view.removeGate('missing-gate'),
    false,
    'removeGate for unknown id must safely return false',
  );

  // Mount 8 simultaneous gates via setGate filling the full default pool
  const eightGates: CitadelGateSlot[] = [];
  const fullPoolIds: string[] = [];
  for (let i = 0; i < 8; i++) {
    const id = `pool-gate-${String(i).padStart(2, '0')}`;
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    fullPoolIds.push(id);
    const entry = makeGate(id, kind, (i % 4) * 18 - 27, 64.0, Math.floor(i / 4) * 18 - 9, {
      open: i % 2 === 0,
      snapActive: true,
    });
    eightGates.push(entry);
    assert.equal(
      view.setGate(entry),
      true,
      `setGate(${id}) must return true while pool has capacity`,
    );
  }
  view.update(1 / 60, 0.5, farCam);

  assert.equal(view.activeCount(), 8, 'mounting 8 gates must set activeCount() === 8');
  assert.equal(view.getActiveIds().length, 8, 'getActiveIds().length must be 8');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [...fullPoolIds].sort(),
    'getActiveIds() must contain all 8 mounted gate IDs',
  );
  assertAllTransformsFinite(view.group, '8-slot-full-pool');

  // 9th gate beyond 8-slot capacity must cleanly return false without throwing
  const overflowGate = makeGate(
    'pool-gate-overflow-09',
    'nightlord_obsidian_gate',
    120,
    64,
    120,
    {
      open: true,
      snapActive: true,
    },
  );
  let overflowResult = true;
  assert.doesNotThrow(() => {
    overflowResult = view.setGate(overflowGate);
  }, 'mounting a 9th gate beyond 8-slot capacity must not throw');
  assert.equal(overflowResult, false, '9th gate via setGate must cleanly return false');
  view.update(1 / 60, 0.6, farCam);
  assert.equal(view.activeCount(), 8, '9th gate must not inflate activeCount() beyond 8');
  assert.equal(view.getActiveIds().length, 8, '9th gate must not expand getActiveIds() beyond 8');
  assert.equal(
    view.getActiveIds().includes('pool-gate-overflow-09'),
    false,
    '9th overflow gate must not be inserted into active IDs',
  );

  // Updating an existing mounted gate while pool is full must succeed
  assert.equal(
    view.setGate({ ...eightGates[0], yaw: 1.25 }),
    true,
    'upserting an existing gate ID via setGate when pool is full must return true',
  );
  assert.equal(view.activeCount(), 8, 'in-place upsert must preserve activeCount() === 8');

  // removeGate return codes & hiding
  const beforeRemoveVisible = captureVisibleSnapshot(view.group).visibleMeshCount;
  assert.equal(
    view.removeGate(eightGates[0].id),
    true,
    'removeGate must return true for a mounted gate ID',
  );
  assert.equal(view.activeCount(), 7, 'removeGate must decrement activeCount() to 7');
  assert.equal(
    view.getActiveIds().includes(eightGates[0].id),
    false,
    'removed gate ID must be excluded from getActiveIds()',
  );
  assert.ok(
    captureVisibleSnapshot(view.group).visibleMeshCount < beforeRemoveVisible,
    'removeGate must hide meshes of the removed slot',
  );
  assert.equal(
    view.removeGate(eightGates[0].id),
    false,
    'second removeGate on already-removed ID must return false',
  );

  // clear() resets activeCount() to 0, clears getActiveIds(), and hides all meshes
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  assert.deepEqual([...view.getActiveIds()], [], 'clear() must empty getActiveIds()');
  assert.equal(
    captureVisibleSnapshot(view.group).visibleMeshCount,
    0,
    'clear() must hide all citadel gate meshes',
  );

  // syncGates upserts, kind-swaps & drops (hiding dropped slots)
  const fourGates = makeAllFourGates(64.0, { open: true, snapActive: true });
  view.syncGates(fourGates, 1 / 60, 0.7, farCam);
  assert.equal(view.activeCount(), 4, 'syncGates with 4 entries must set activeCount() === 4');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    fourGates.map((g) => g.id).sort(),
    'getActiveIds() must match all 4 mounted gates',
  );
  const snapFour = captureVisibleSnapshot(view.group);
  assert.ok(snapFour.visibleMeshCount >= 16, 'all 4 mounted gates must be visible');

  // Upsert coords/yaw/scale and kind-swap gate-dawn-1 -> frost_iron_portcullis
  const swappedGates: CitadelGateSlot[] = [
    makeGate(fourGates[0].id, 'frost_iron_portcullis', -22, 64.0, -14, {
      yaw: 0.9,
      scale: 1.05,
      open: true,
      snapActive: true,
    }),
    fourGates[1],
    fourGates[2],
    fourGates[3],
  ];
  view.syncGates(swappedGates, 1 / 60, 0.8, farCam);
  assert.equal(view.activeCount(), 4, 'upserts & kind-swaps must keep activeCount() === 4');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    fourGates.map((g) => g.id).sort(),
    'kind-swap on existing slot must keep active IDs intact',
  );
  assertAllTransformsFinite(view.group, 'upsert-and-kind-swap');

  // setGateOpen return codes (including snap flag)
  assert.equal(
    view.setGateOpen(fourGates[0].id, false, true),
    true,
    'setGateOpen must return true for an active gate ID',
  );
  view.update(1 / 60, 0.82, farCam);
  assert.ok(
    view.getGateFactor(fourGates[0].id) < 0.05,
    'setGateOpen(id, false, true) must snap gate factor to closed (< 0.05)',
  );
  assert.equal(
    view.setGateOpen(fourGates[0].id, true, true),
    true,
    'setGateOpen(id, true, true) must return true for an active gate ID',
  );
  view.update(1 / 60, 0.84, farCam);
  assert.ok(
    view.getGateFactor(fourGates[0].id) > 0.95,
    'setGateOpen(id, true, true) must snap gate factor to open (> 0.95)',
  );
  assert.equal(
    view.setGateOpen('non-existent-gate-id', true),
    false,
    'setGateOpen must return false for a missing gate ID',
  );

  // Drop 2 gates via syncGates -> dropped slots must be hidden and excluded from getActiveIds()
  view.syncGates([swappedGates[0], swappedGates[2]], 1 / 60, 0.9, farCam);
  assert.equal(
    view.activeCount(),
    2,
    'syncGates dropping 2 entries must set activeCount() === 2',
  );
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [swappedGates[0].id, swappedGates[2].id].sort(),
    'getActiveIds() must reflect the 2 remaining gates',
  );
  const snapTwo = captureVisibleSnapshot(view.group);
  assert.ok(
    snapTwo.visibleMeshCount < snapFour.visibleMeshCount,
    `dropped gate slots must be hidden (${snapTwo.visibleMeshCount} < ${snapFour.visibleMeshCount})`,
  );
  assert.equal(
    view.setGateOpen(fourGates[1].id, true),
    false,
    'setGateOpen must return false for a dropped gate ID',
  );
  assert.equal(
    view.removeGate(fourGates[1].id),
    false,
    'removeGate must return false for a dropped gate ID',
  );

  // syncGates with 9 entries must cleanly cap at 8 without throwing
  assert.doesNotThrow(
    () => view.syncGates([...eightGates, overflowGate], 1 / 60, 1.0, farCam),
    'syncGates with 9 entries beyond 8-slot capacity must not throw',
  );
  assert.equal(view.activeCount(), 8, 'syncGates must cap activeCount() at 8');
  assert.equal(
    view.getActiveIds().includes('pool-gate-overflow-09'),
    false,
    'syncGates must ignore 9th overflow gate',
  );

  // Final clear() resets to 0 and hides all meshes
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  assert.equal(
    captureVisibleSnapshot(view.group).visibleMeshCount,
    0,
    'clear() must hide all citadel gate meshes',
  );

  view.dispose();
});

// ----------------------------------------------------------------------------
// 8. 120-Frame Performance Budget, Full NaN/Infinity Sanitization (Zero Non-Finite Matrix Entries!) & Idempotent dispose()
// ----------------------------------------------------------------------------

test('CitadelGatesView meets 120-frame budget across 8 open gates (< 300ms), sanitizes NaN/Infinity/negative/huge bad inputs & unknown kind with 0 non-finite matrixWorld entries and clean recovery, and disposes idempotently', () => {
  const scene = new THREE.Scene();
  const view = new CitadelGatesView(scene);
  const camPos = new THREE.Vector3(0, 64, 0);

  const eightGates = makeEightGates(64.0);
  view.syncGates(eightGates, 1 / 60, 1.0, camPos);
  assert.equal(view.activeCount(), 8, 'all 8 benchmark gates must be active');

  // Warm up 5 frames
  for (let i = 0; i < 5; i++) {
    camPos.set(Math.sin(i) * 24, 64, Math.cos(i) * 24);
    view.update(1 / 60, 1.0 + i * (1 / 60), camPos);
  }

  // 120-frame zero-hitch budget across 8 open citadel gates
  const t0 = performance.now();
  for (let frame = 0; frame < 120; frame++) {
    const t = 2.0 + frame * (1 / 60);
    camPos.set(Math.sin(t) * 26, 64, Math.cos(t) * 24);
    view.update(1 / 60, t, camPos);
  }
  const elapsedMs = performance.now() - t0;
  assert.ok(
    elapsedMs < 300,
    `120-frame CitadelGatesView budget (8 open gates) exceeded: total=${elapsedMs.toFixed(2)}ms (limit < 300ms)`,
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
    for (const gate of eightGates) {
      const gf = view.getGateFactor(gate.id);
      assert.ok(
        Number.isFinite(gf) && gf >= 0 && gf <= 1,
        `bad update #${i}: getGateFactor(${gate.id}) must remain finite in [0, 1] (got ${gf})`,
      );
    }
  }

  // Batch 1 & Batch 2 (<= 8 entries each so every bad input including unknown kind hits the 8-slot pool)
  const badCamPos = new THREE.Vector3(
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  );
  const badBatches: CitadelGateSlot[][] = [
    [
      makeGate(
        'bad-coords',
        'dawn_triumphal_arch',
        Number.NaN,
        Number.POSITIVE_INFINITY,
        Number.NEGATIVE_INFINITY,
      ),
      makeGate('bad-yaw-scale', 'frost_iron_portcullis', 0, 64, 0, {
        yaw: Number.NaN,
        scale: Number.POSITIVE_INFINITY,
      }),
      makeGate('bad-scale-neg', 'tempest_aether_pylon_gate', 0, 64, 0, {
        yaw: Number.POSITIVE_INFINITY,
        scale: -3.5,
      }),
      makeGate('bad-scale-zero', 'nightlord_obsidian_gate', 0, 64, 0, { scale: 0 }),
      makeGate('bad-scale-huge', 'nightlord_obsidian_gate', 0, 64, 0, { scale: 1e9 }),
      makeGate('bad-blend-nan', 'dawn_triumphal_arch', 0, 64, 0, {
        activeBlend: Number.NaN,
        snapActive: true,
      } as unknown as Partial<CitadelGateSlot>),
      makeGate('bad-blend-inf', 'frost_iron_portcullis', 0, 64, 0, {
        activeBlend: Number.POSITIVE_INFINITY,
        snapActive: true,
      } as unknown as Partial<CitadelGateSlot>),
      makeGate(
        'bad-kind',
        'unknown_citadel_gate' as unknown as CitadelGateKind,
        0,
        64,
        0,
      ),
    ],
    [
      makeGate('bad-blend-neginf', 'tempest_aether_pylon_gate', 0, 64, 0, {
        activeBlend: Number.NEGATIVE_INFINITY,
        snapActive: true,
      } as unknown as Partial<CitadelGateSlot>),
      makeGate('bad-blend-neg', 'nightlord_obsidian_gate', 0, 64, 0, {
        activeBlend: -4.2,
        snapActive: true,
      } as unknown as Partial<CitadelGateSlot>),
      makeGate('bad-blend-huge', 'frost_iron_portcullis', 0, 64, 0, {
        activeBlend: 1e6,
        snapActive: true,
      } as unknown as Partial<CitadelGateSlot>),
      makeGate(
        'bad-kind-2',
        'invalid_triumphal_arch' as unknown as CitadelGateKind,
        Number.NaN,
        Number.NaN,
        Number.NaN,
      ),
    ],
  ];

  for (let bIdx = 0; bIdx < badBatches.length; bIdx++) {
    const batch = badBatches[bIdx];
    assert.doesNotThrow(
      () => view.syncGates(batch, Number.NaN, Number.POSITIVE_INFINITY, badCamPos),
      `syncGates bad batch #${bIdx} (coords/yaw/scale/activeBlend/unknown kind) must not throw`,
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
  view.syncGates(eightGates, 1 / 60, 6.0, camPos);
  assert.equal(
    view.activeCount(),
    8,
    'view must recover cleanly to 8 active gates after NaN/bad inputs',
  );
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    eightGates.map((g) => g.id).sort(),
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
    view.setGate(eightGates[0]),
    false,
    'setGate() after dispose() must safely return false',
  );
  assert.equal(
    view.removeGate(eightGates[0].id),
    false,
    'removeGate() after dispose() must safely return false',
  );
  assert.doesNotThrow(
    () => view.syncGates(eightGates, 1 / 60, 7.0, camPos),
    'syncGates() after dispose() must be a safe no-op',
  );
  assert.equal(
    view.setGateOpen(eightGates[0].id, true),
    false,
    'setGateOpen() after dispose() must safely return false',
  );
  assert.doesNotThrow(
    () => view.update(1 / 60, 7.1, camPos),
    'update() after dispose() must be a safe no-op',
  );
  assert.equal(
    view.getGateFactor(eightGates[0].id),
    0,
    'getGateFactor() after dispose() must safely return 0',
  );
  assert.equal(view.activeCount(), 0, 'post-dispose calls must keep activeCount() === 0');
  assert.deepEqual(
    [...view.getActiveIds()],
    [],
    'post-dispose calls must keep getActiveIds() empty',
  );
  assert.equal(view.group.parent, null, 'post-dispose calls must not re-attach group to scene');
});
