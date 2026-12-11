// Unit & Craft Audit tests for Sculpted 3D Astral Observatories & Celestial Instruments
// (`AstralObservatoriesView` & `createAstralObservatoryModel`) — Milestone A33: verifies strict
// zero-BoxGeometry, zero-AdditiveBlending (NormalBlending only including every ShaderMaterial),
// sRGB-to-linear decoding (Math.pow(..., 2.2)), horizontal top-cap rim attenuation (ny * ny),
// ZERO unnamed THREE.Mesh or THREE.Group objects across ALL 8 pool slots (`slot_0`..`slot_7`)
// AND all 4 standalone `createAstralObservatoryModel(kind)` builds, WebGL2 ShaderMaterial `color`
// attribute guard (comment-stripped `vertexShader` check + `vertexColors === true` paired with
// matching `geometry.attributes.color`), non-null defined ShaderMaterial uniforms, clamped HDR
// (`ASTRAL_OBSERVATORY_MAX_HDR === 1.8`, effective `vertexColor * materialColor <= 1.85`, material
// colors, `emissive * emissiveIntensity` & shader Color uniforms `<= 1.805`, fragment shader
// `vec3(1.8)` + `min`/`clamp`), `ASTRAL_OBSERVATORY_PROXIMITY_RADIUS === 12.0`,
// `ASTRAL_OBSERVATORY_DEFAULT_POOL_SIZE === 8`,
// `ASTRAL_OBSERVATORY_TOP_CAP_MAX_LINEAR_LUMA === 0.65`,
// `ASTRAL_OBSERVATORY_MAX_VERT_COLOR === 0.9`, exact 4 `ASTRAL_OBSERVATORY_KINDS`
// (`solar_heliostat_dome`, `glacial_star_sextant`, `tempest_barometer_spire`,
// `nightlord_eclipse_orrery`) & complete `ASTRAL_OBSERVATORY_SPECS` metadata, mandatory
// WORLD-SPACE top-cap linear luminance (`<= 0.655`) & max-vert-color (`<= 0.905`) audit across
// 3 distinct animation timestamps (`t = 0.0, 0.8, 1.7`) for all 4 aligned observatories AND the
// dormant closed heliostat dome with `>= 60` world-upward vertices per observatory, strict flush
// grounding (`|minY - 64.0| <= 0.005`) & observatory proportions (solid height in `[3.20, 5.20]`,
// horizontal span in `[2.20, 4.40]`) across BOTH dormant and aligned animated frames, live
// articulation & shader updates for `solar_heliostat_dome` (dormant vs aligned split dome shutter
// parting & heliostat slew `rotDelta > 0.35` rad + live rotation & solar ray shader `uTime`,
// `<= 1.77` HDR), `glacial_star_sextant` (pivoting telescope arm across graduated silver meridian
// arcs & cryo-lens shader `uTime`, `rotDelta + shaderTimeDelta > 0.15`, `<= 1.77` HDR),
// `tempest_barometer_spire` (brisk 3-cup anemometer & dragon-arrow weathervane rotation + storm
// arc filament shader `uTime`, `rotDelta + shaderTimeDelta > 0.35`, `<= 1.77` HDR), and
// `nightlord_eclipse_orrery` (counter-rotating dual astrolabe rings & orbiting Dark-Sun prism +
// eclipse corona shader `uTime`, `rotDelta + shaderTimeDelta > 0.25`, `<= 1.79` HDR), smooth
// monotonic `setObservatoryAligned` ramp (`0 -> 1` over 20 frames), aligned vs dormant HDR
// brightening across all 4 kinds, `active: true` alias on `setObservatory`/`syncObservatories`,
// `camPos` proximity boost (FAR `(32, 64, 0)` `< 0.05` -> CLOSE `(2, 64, 0)` `> 0.65` within
// `12.0m`), 8-slot pooling capacity & lifecycle, 120-frame performance budget across 8 aligned
// observatories (`< 300ms`), full `NaN`/`Infinity` sanitization with zero non-finite `matrixWorld`
// entries, clean recovery, and idempotent `dispose()`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import {
  ASTRAL_OBSERVATORY_DEFAULT_POOL_SIZE,
  ASTRAL_OBSERVATORY_KINDS,
  ASTRAL_OBSERVATORY_MAX_HDR,
  ASTRAL_OBSERVATORY_MAX_VERT_COLOR,
  ASTRAL_OBSERVATORY_PROXIMITY_RADIUS,
  ASTRAL_OBSERVATORY_SPECS,
  ASTRAL_OBSERVATORY_TOP_CAP_MAX_LINEAR_LUMA,
  AstralObservatoriesView,
  createAstralObservatoryModel,
  type AstralObservatoryKind,
  type AstralObservatoryModelHandle,
  type AstralObservatorySlot,
} from '../../src/render/astralObservatoriesView';

const ASTRAL_OBSERVATORIES_SRC = path.resolve(
  process.cwd(),
  'src/render/astralObservatoriesView.ts',
);
const MAX_EFFECTIVE_HDR = 1.85;
const MAX_HDR_UNIFORM = 1.805;
const MAX_PALETTE_HDR = 1.8;
const MAX_SOLAR_DOME_HDR = 1.77;
const MAX_GLACIAL_SEXTANT_HDR = 1.77;
const MAX_TEMPEST_SPIRE_HDR = 1.77;
const MAX_NIGHTLORD_ORRERY_HDR = 1.79;
const TOP_CAP_MAX_LINEAR_LUMA = 0.65;
const TOP_CAP_LUMA_TOLERANCE = 0.005;
const MAX_VERT_COLOR_TOLERANCE = 0.005;
const FLUSH_GROUND_TOLERANCE = 0.005;
const HDR_EPS = 1e-4;

const EXPECTED_KINDS: readonly AstralObservatoryKind[] = [
  'solar_heliostat_dome',
  'glacial_star_sextant',
  'tempest_barometer_spire',
  'nightlord_eclipse_orrery',
];

function makeObservatory(
  id: string,
  kind: AstralObservatoryKind,
  x: number,
  y: number,
  z: number,
  overrides: Partial<AstralObservatorySlot> = {},
): AstralObservatorySlot {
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

function makeAllFourObservatories(
  baseY = 64.0,
  overrides: Partial<AstralObservatorySlot> = {},
): AstralObservatorySlot[] {
  return [
    makeObservatory('obs-solar-1', 'solar_heliostat_dome', -16, baseY, -14, {
      yaw: 0.2,
      ...overrides,
    }),
    makeObservatory('obs-glacial-1', 'glacial_star_sextant', 16, baseY, -14, {
      yaw: -0.35,
      ...overrides,
    }),
    makeObservatory('obs-tempest-1', 'tempest_barometer_spire', -16, baseY, 14, {
      yaw: 0.45,
      ...overrides,
    }),
    makeObservatory('obs-nightlord-1', 'nightlord_eclipse_orrery', 16, baseY, 14, {
      yaw: -0.25,
      ...overrides,
    }),
  ];
}

function makeEightObservatories(baseY = 64.0): AstralObservatorySlot[] {
  const entries: AstralObservatorySlot[] = [];
  for (let i = 0; i < 8; i++) {
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    const angle = (i / 8) * Math.PI * 2;
    const radius = 22;
    entries.push(
      makeObservatory(
        `obs-bench-${i}`,
        kind,
        Math.cos(angle) * radius,
        baseY,
        Math.sin(angle) * radius,
        {
          yaw: angle * 0.5,
          scale: 0.95 + (i % 3) * 0.05,
          aligned: true,
          snapActive: true,
        },
      ),
    );
  }
  return entries;
}

function stepToTime(
  view: AstralObservatoriesView,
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
    `${label}: createAstralObservatoryModel() must return a THREE.Object3D or AstralObservatoryModelHandle with .group/.root`,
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
// 1. Static Source, 3D Craft, Zero Unnamed Meshes/Groups Across All 8 Slots & createAstralObservatoryModel, WebGL2 Shader Safety & Non-Null Uniforms
// ----------------------------------------------------------------------------

test('AstralObservatoriesView & createAstralObservatoryModel enforce zero BoxGeometry, zero AdditiveBlending, sRGB-to-linear decoding, horizontal top-cap rim attenuation, ZERO unnamed meshes/groups across all 8 pool slots and all 4 standalone models, WebGL2 color-attribute safety & non-null uniforms, exact constants/kinds/specs, clamped HDR <= 1.8, and vec3(1.8) shader clamps', () => {
  const src = fs.readFileSync(ASTRAL_OBSERVATORIES_SRC, 'utf8');
  assert.equal(
    /\bBoxGeometry\b/.test(src),
    false,
    'src/render/astralObservatoriesView.ts must contain ZERO BoxGeometry',
  );
  assert.equal(
    /\bBoxBufferGeometry\b/.test(src),
    false,
    'src/render/astralObservatoriesView.ts must contain ZERO BoxBufferGeometry',
  );
  assert.equal(
    /\bAdditiveBlending\b/.test(src),
    false,
    'src/render/astralObservatoriesView.ts must contain ZERO AdditiveBlending',
  );
  assert.ok(
    /Math\.pow\s*\([^)]*,\s*2\.2\s*\)/.test(src),
    'src/render/astralObservatoriesView.ts must include sRGB-to-linear decoding via Math.pow(..., 2.2)',
  );
  assert.ok(
    /\bny\s*\*\s*ny\b/.test(src),
    'src/render/astralObservatoriesView.ts vertex baker must include horizontal top-cap rim attenuation (ny * ny)',
  );

  assert.equal(
    ASTRAL_OBSERVATORY_MAX_HDR,
    1.8,
    `ASTRAL_OBSERVATORY_MAX_HDR must be strictly 1.8 (got ${ASTRAL_OBSERVATORY_MAX_HDR})`,
  );
  assert.equal(
    ASTRAL_OBSERVATORY_PROXIMITY_RADIUS,
    12.0,
    `ASTRAL_OBSERVATORY_PROXIMITY_RADIUS must be strictly 12.0 (got ${ASTRAL_OBSERVATORY_PROXIMITY_RADIUS})`,
  );
  assert.equal(
    ASTRAL_OBSERVATORY_DEFAULT_POOL_SIZE,
    8,
    `ASTRAL_OBSERVATORY_DEFAULT_POOL_SIZE must be strictly 8 (got ${ASTRAL_OBSERVATORY_DEFAULT_POOL_SIZE})`,
  );
  assert.equal(
    ASTRAL_OBSERVATORY_TOP_CAP_MAX_LINEAR_LUMA,
    0.65,
    `ASTRAL_OBSERVATORY_TOP_CAP_MAX_LINEAR_LUMA must be strictly 0.65 (got ${ASTRAL_OBSERVATORY_TOP_CAP_MAX_LINEAR_LUMA})`,
  );
  assert.equal(
    ASTRAL_OBSERVATORY_MAX_VERT_COLOR,
    0.9,
    `ASTRAL_OBSERVATORY_MAX_VERT_COLOR must be strictly 0.9 (got ${ASTRAL_OBSERVATORY_MAX_VERT_COLOR})`,
  );

  assert.equal(
    ASTRAL_OBSERVATORY_KINDS.length,
    EXPECTED_KINDS.length,
    `ASTRAL_OBSERVATORY_KINDS must contain exactly ${EXPECTED_KINDS.length} astral observatory kinds`,
  );
  assert.deepEqual(
    [...ASTRAL_OBSERVATORY_KINDS],
    [...EXPECTED_KINDS],
    'ASTRAL_OBSERVATORY_KINDS must contain the exact 4 sculpted astral observatory kinds',
  );

  for (const kind of EXPECTED_KINDS) {
    const spec = ASTRAL_OBSERVATORY_SPECS[kind];
    assert.ok(spec, `ASTRAL_OBSERVATORY_SPECS.${kind} must be defined`);
    assert.equal(spec.kind, kind, `ASTRAL_OBSERVATORY_SPECS.${kind}.kind must match key`);
    assert.ok(
      typeof spec.label === 'string' && spec.label.trim().length > 0,
      `ASTRAL_OBSERVATORY_SPECS.${kind}.label must be a non-empty string`,
    );

    const specRec = spec as unknown as Record<string, unknown>;
    assert.ok(
      Object.keys(specRec).length >= 3,
      `ASTRAL_OBSERVATORY_SPECS.${kind} must provide complete structured metadata`,
    );
    if ('approxHeight' in specRec && specRec.approxHeight !== undefined) {
      assert.ok(
        typeof specRec.approxHeight === 'number' &&
          Number.isFinite(specRec.approxHeight) &&
          specRec.approxHeight >= 3.2 &&
          specRec.approxHeight <= 5.2,
        `ASTRAL_OBSERVATORY_SPECS.${kind}.approxHeight must be finite in [3.20, 5.20] (got ${String(specRec.approxHeight)})`,
      );
    }
    for (const spanKey of ['approxSpan', 'approxWidth', 'approxDepth', 'approxDiameter'] as const) {
      if (spanKey in specRec && specRec[spanKey] !== undefined) {
        assert.ok(
          typeof specRec[spanKey] === 'number' &&
            Number.isFinite(specRec[spanKey] as number) &&
            (specRec[spanKey] as number) >= 2.2 &&
            (specRec[spanKey] as number) <= 4.4,
          `ASTRAL_OBSERVATORY_SPECS.${kind}.${spanKey} must be finite in [2.20, 4.40] (got ${String(specRec[spanKey])})`,
        );
      }
    }
    for (const dimKey of ['approxRadius', 'footprintRadius', 'defaultScale'] as const) {
      if (dimKey in specRec && specRec[dimKey] !== undefined) {
        assert.ok(
          typeof specRec[dimKey] === 'number' &&
            Number.isFinite(specRec[dimKey] as number) &&
            (specRec[dimKey] as number) > 0,
          `ASTRAL_OBSERVATORY_SPECS.${kind}.${dimKey} must be finite > 0 (got ${String(specRec[dimKey])})`,
        );
      }
    }
    if ('maxHdr' in specRec && specRec.maxHdr !== undefined) {
      assert.ok(
        typeof specRec.maxHdr === 'number' &&
          Number.isFinite(specRec.maxHdr) &&
          specRec.maxHdr > 0 &&
          specRec.maxHdr <= MAX_PALETTE_HDR,
        `ASTRAL_OBSERVATORY_SPECS.${kind}.maxHdr must be in (0, ${MAX_PALETTE_HDR}] (got ${String(specRec.maxHdr)})`,
      );
    }
    for (const textKey of [
      'observatoryTheme',
      'celestialTheme',
      'instrumentTheme',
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
          `ASTRAL_OBSERVATORY_SPECS.${kind}.${textKey} must be a non-empty string`,
        );
      }
    }
  }

  // Mount ALL 4 kinds across ALL 8 pool slots (`slot_0`..`slot_7`, aligned: true, snapActive: true)
  const scene = new THREE.Scene();
  const view = new AstralObservatoriesView(scene);
  assert.equal(
    view.group.parent,
    scene,
    'AstralObservatoriesView must mount its group into the supplied scene',
  );
  assert.equal(
    view.root,
    view.group,
    'AstralObservatoriesView.root must alias AstralObservatoriesView.group',
  );
  assert.equal(
    view.maxSlots,
    ASTRAL_OBSERVATORY_DEFAULT_POOL_SIZE,
    `AstralObservatoriesView must allocate ${ASTRAL_OBSERVATORY_DEFAULT_POOL_SIZE} pool slots by default`,
  );

  for (let i = 0; i < ASTRAL_OBSERVATORY_DEFAULT_POOL_SIZE; i++) {
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    const mounted = view.setObservatory(
      makeObservatory(`slot_${i}`, kind, (i % 4) * 16 - 24, 64.0, Math.floor(i / 4) * 16 - 8, {
        yaw: i * 0.25,
        aligned: true,
        snapActive: true,
      }),
    );
    assert.equal(
      mounted,
      true,
      `setObservatory('slot_${i}') must mount cleanly into the 8-slot pool`,
    );
  }
  view.update(1 / 60, 1.0);
  assert.equal(
    view.activeCount(),
    8,
    'all 8 astral observatory slots must be active simultaneously',
  );

  // Traverse EVERY THREE.Mesh and THREE.Group across ALL 8 pool slots
  const stats = assertCraftStandards(
    view.group,
    'AstralObservatoriesView(all-8-slots@aligned=true)',
  );
  assertAllTransformsFinite(view.group, 'AstralObservatoriesView(all-8-slots@aligned=true)');

  assert.ok(
    stats.totalGroups >= 8,
    `expected structured named THREE.Group hierarchy across all 8 pool slots (got ${stats.totalGroups})`,
  );
  assert.ok(
    stats.totalMeshes >= 32,
    `expected richly sculpted multi-part astral observatories across 8 slots with >= 32 meshes (got ${stats.totalMeshes})`,
  );
  assert.ok(
    stats.visibleMeshes >= 32,
    `expected >= 32 visible sculpted meshes across all 8 aligned astral observatories (got ${stats.visibleMeshes})`,
  );
  assert.ok(
    stats.visibleVertices >= 2400,
    `expected rich sculpted vertex budget across all 8 astral observatories (got ${stats.visibleVertices})`,
  );
  assert.ok(
    stats.visibleShaderMaterials >= 8,
    `expected >= 8 active ShaderMaterials across all 8 aligned astral observatories (got ${stats.visibleShaderMaterials})`,
  );

  // Instantiate every kind via standalone createAstralObservatoryModel(kind), audit craft & dispose cleanly
  for (const kind of EXPECTED_KINDS) {
    const standalone: AstralObservatoryModelHandle = createAstralObservatoryModel(kind);
    const modelRoot = extractStandaloneModelRoot(
      standalone,
      `createAstralObservatoryModel(${kind})`,
    );
    const modelStats = assertCraftStandards(
      modelRoot,
      `createAstralObservatoryModel(${kind})`,
    );
    assertAllTransformsFinite(modelRoot, `createAstralObservatoryModel(${kind})`);
    assert.ok(
      modelStats.totalMeshes >= 4,
      `createAstralObservatoryModel(${kind}) must contain >= 4 sculpted meshes (got ${modelStats.totalMeshes})`,
    );
    assert.ok(
      modelStats.totalVertices >= 150,
      `createAstralObservatoryModel(${kind}) must contain >= 150 sculpted vertices (got ${modelStats.totalVertices})`,
    );
    assert.ok(
      modelStats.shaderMaterials >= 1,
      `createAstralObservatoryModel(${kind}) must contain >= 1 ShaderMaterial (got ${modelStats.shaderMaterials})`,
    );
    disposeStandaloneModel(standalone, `createAstralObservatoryModel(${kind})`);
  }

  view.dispose();
  assert.equal(view.group.parent, null, 'dispose() must detach group from scene');
});

// ----------------------------------------------------------------------------
// 2. World-Space Top-Cap Linear Luminance (<= 0.655) & Max-Vert-Color (<= 0.905) Audit Across 3 Timestamps
// ----------------------------------------------------------------------------

test('All 4 aligned AstralObservatoriesView observatories AND the dormant closed solar_heliostat_dome satisfy max-vert-color (<= 0.905) and WORLD-SPACE top-cap linear luminance guard (worldNormal.y > 0.5 => luma <= 0.655) across t = 0.0, 0.8, 1.7 with >= 60 world-upward vertices per observatory', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(32.0, groundY, 0.0);
  const maxAllowedVertChannel = ASTRAL_OBSERVATORY_MAX_VERT_COLOR + MAX_VERT_COLOR_TOLERANCE;
  const maxAllowedLuma = TOP_CAP_MAX_LINEAR_LUMA + TOP_CAP_LUMA_TOLERANCE;
  const timestamps = [0.0, 0.8, 1.7] as const;
  const view = new AstralObservatoriesView();
  const normalMatrix = new THREE.Matrix3();
  const worldNormal = new THREE.Vector3();

  const auditCases: Array<{
    label: string;
    id: string;
    kind: AstralObservatoryKind;
    aligned: boolean;
  }> = [
    ...EXPECTED_KINDS.map((kind) => ({
      label: `${kind}[aligned]`,
      id: `topcap-aligned-${kind}`,
      kind,
      aligned: true,
    })),
    {
      label: 'solar_heliostat_dome[dormant-closed]',
      id: 'topcap-dormant-solar_heliostat_dome',
      kind: 'solar_heliostat_dome',
      aligned: false,
    },
  ];

  for (const auditCase of auditCases) {
    view.clear();
    view.syncObservatories(
      [
        makeObservatory(auditCase.id, auditCase.kind, 0, groundY, 0, {
          aligned: auditCase.aligned,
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
      if (auditCase.aligned) {
        assert.ok(
          view.getAlignmentFactor(auditCase.id) > 0.95,
          `${auditCase.label}@t=${targetTime}: expected snapped aligned factor > 0.95 (got ${view.getAlignmentFactor(auditCase.id).toFixed(4)})`,
        );
      } else {
        assert.ok(
          view.getAlignmentFactor(auditCase.id) < 0.05,
          `${auditCase.label}@t=${targetTime}: expected snapped dormant dome factor < 0.05 (got ${view.getAlignmentFactor(auditCase.id).toFixed(4)})`,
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
        totalAuditedVerts >= 60,
        `${auditCase.label}@t=${targetTime}: expected >= 60 audited vertices (got ${totalAuditedVerts})`,
      );
      assert.ok(
        worldUpwardVertexCount >= 60,
        `${auditCase.label}@t=${targetTime}: expected >= 60 world-upward-facing vertices (worldNormal.y > 0.5) audited (got ${worldUpwardVertexCount})`,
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
// 3. Strict Flush Grounding (|minY - 64.0| <= 0.005) & Observatory Proportions
// ----------------------------------------------------------------------------

test('All 4 AstralObservatoriesView observatories seat strictly flush on ground (|minY - 64.0| <= 0.005) with solid height in [3.20, 5.20] and horizontal span in [2.20, 4.40] across BOTH dormant and aligned animated frames', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(32.0, groundY, 0.0);
  const view = new AstralObservatoriesView();

  for (const kind of EXPECTED_KINDS) {
    // State A: Dormant (aligned: false, snapActive: true) at t = 0.2
    view.clear();
    view.syncObservatories([
      makeObservatory(`ground-dormant-${kind}`, kind, 0, groundY, 0, {
        aligned: false,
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
    const dormantHorizSpan = Math.max(dormantSpanX, dormantSpanZ);

    assert.ok(
      Math.abs(dormantMinYDelta) <= FLUSH_GROUND_TOLERANCE,
      `${kind}@dormant: observatory plinth must seat strictly flush on ground (minY - ${groundY} = ${dormantMinYDelta.toFixed(6)}, required in [-0.005, 0.005])`,
    );
    assert.ok(
      dormantSolidHeight >= 3.2 && dormantSolidHeight <= 5.2,
      `${kind}@dormant: solid height must be in [3.20, 5.20] (maxY - ${groundY} = ${dormantSolidHeight.toFixed(4)})`,
    );
    assert.ok(
      dormantHorizSpan >= 2.2 && dormantHorizSpan <= 4.4,
      `${kind}@dormant: horizontal span must be in [2.20, 4.40] (spanX=${dormantSpanX.toFixed(4)}, spanZ=${dormantSpanZ.toFixed(4)})`,
    );
    assert.ok(
      Number.isFinite(dormantSpanX) &&
        Number.isFinite(dormantSpanZ) &&
        dormantSpanX > 1.0 &&
        dormantSpanZ > 1.0 &&
        dormantSpanX <= 4.4 &&
        dormantSpanZ <= 4.4,
      `${kind}@dormant: both horizontal axes must stay finite, substantial (> 1.0), and <= 4.40 (spanX=${dormantSpanX.toFixed(4)}, spanZ=${dormantSpanZ.toFixed(4)})`,
    );
    assertCraftStandards(view.group, `grounding(${kind}@dormant)`);
    assertAllTransformsFinite(view.group, `grounding(${kind}@dormant)`);

    // State B: Aligned animated frames (aligned: true, snapActive: true) at t = 0.2 and t = 1.4
    view.clear();
    view.syncObservatories([
      makeObservatory(`ground-aligned-${kind}`, kind, 0, groundY, 0, {
        aligned: true,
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
        `${kind}@aligned@t=${targetTime}: expected activeCount() === 1`,
      );

      const alignedBounds = computeVisibleStructuralWorldBounds(view.group);
      assert.ok(
        alignedBounds.structuralMeshCount >= 1,
        `${kind}@aligned@t=${targetTime}: expected >= 1 visible opaque structural mesh (got ${alignedBounds.structuralMeshCount})`,
      );
      assert.equal(
        alignedBounds.box.isEmpty(),
        false,
        `${kind}@aligned@t=${targetTime}: structural bounding box must be non-empty`,
      );
      assert.ok(
        Number.isFinite(alignedBounds.box.min.x) &&
          Number.isFinite(alignedBounds.box.min.y) &&
          Number.isFinite(alignedBounds.box.min.z) &&
          Number.isFinite(alignedBounds.box.max.x) &&
          Number.isFinite(alignedBounds.box.max.y) &&
          Number.isFinite(alignedBounds.box.max.z),
        `${kind}@aligned@t=${targetTime}: structural bounding box extents must be finite`,
      );

      const alignedMinYDelta = alignedBounds.box.min.y - groundY;
      const alignedSolidHeight = alignedBounds.box.max.y - groundY;
      const alignedSpanX = alignedBounds.box.max.x - alignedBounds.box.min.x;
      const alignedSpanZ = alignedBounds.box.max.z - alignedBounds.box.min.z;
      const alignedHorizSpan = Math.max(alignedSpanX, alignedSpanZ);

      assert.ok(
        Math.abs(alignedMinYDelta) <= FLUSH_GROUND_TOLERANCE,
        `${kind}@aligned@t=${targetTime}: observatory plinth must seat strictly flush on ground (minY - ${groundY} = ${alignedMinYDelta.toFixed(6)}, required in [-0.005, 0.005])`,
      );
      assert.ok(
        alignedSolidHeight >= 3.2 && alignedSolidHeight <= 5.2,
        `${kind}@aligned@t=${targetTime}: solid height must be in [3.20, 5.20] (maxY - ${groundY} = ${alignedSolidHeight.toFixed(4)})`,
      );
      assert.ok(
        alignedHorizSpan >= 2.2 && alignedHorizSpan <= 4.4,
        `${kind}@aligned@t=${targetTime}: horizontal span must be in [2.20, 4.40] (spanX=${alignedSpanX.toFixed(4)}, spanZ=${alignedSpanZ.toFixed(4)})`,
      );
      assert.ok(
        Number.isFinite(alignedSpanX) &&
          Number.isFinite(alignedSpanZ) &&
          alignedSpanX > 1.0 &&
          alignedSpanZ > 1.0 &&
          alignedSpanX <= 4.4 &&
          alignedSpanZ <= 4.4,
        `${kind}@aligned@t=${targetTime}: both horizontal axes must stay finite, substantial (> 1.0), and <= 4.40 (spanX=${alignedSpanX.toFixed(4)}, spanZ=${alignedSpanZ.toFixed(4)})`,
      );

      assertCraftStandards(view.group, `grounding(${kind}@aligned@t=${targetTime})`);
      assertAllTransformsFinite(view.group, `grounding(${kind}@aligned@t=${targetTime})`);
    }
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 4. `solar_heliostat_dome` & `glacial_star_sextant` Live Articulation & Shutter Opening
// ----------------------------------------------------------------------------

test('solar_heliostat_dome parts split dome shutters & slews heliostat between dormant and aligned (rotDelta > 0.35 rad) with live rotation & solar ray shader uTime (<= 1.77 HDR), and glacial_star_sextant smoothly pivots telescope arm across graduated silver meridian arcs & advances cryo-lens shader uTime (rotDelta + shaderTimeDelta > 0.15, <= 1.77 HDR)', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(32.0, groundY, 0.0);

  // Part A: solar_heliostat_dome (dormant closed vs aligned open shutters + live slew & solar ray shader uTime)
  {
    const id = 'anim-solar-dome';
    const view = new AstralObservatoriesView();
    view.syncObservatories([
      makeObservatory(id, 'solar_heliostat_dome', 0, groundY, 0, {
        aligned: false,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'solar_heliostat_dome@dormant-closed@t=0.2');
    assert.ok(
      view.getAlignmentFactor(id) < 0.05,
      `dormant solar_heliostat_dome must start closed with alignment factor < 0.05 (got ${view.getAlignmentFactor(id).toFixed(4)})`,
    );
    const closedSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      closedSnap.hdrPeakChannel <= MAX_SOLAR_DOME_HDR + HDR_EPS,
      `solar_heliostat_dome@closed peak HDR must stay <= ${MAX_SOLAR_DOME_HDR} (got ${closedSnap.hdrPeakChannel.toFixed(4)})`,
    );

    // Record exact local Euler rotations of every visible node while shutters are closed (t = 0.2)
    const closedRotations = new Map<THREE.Object3D, { x: number; y: number; z: number }>();
    view.group.traverse((obj: THREE.Object3D) => {
      if (obj === view.group || !isEffectivelyVisible(obj, view.group)) return;
      closedRotations.set(obj, {
        x: obj.rotation.x,
        y: obj.rotation.y,
        z: obj.rotation.z,
      });
    });

    // Align observatory at the exact same timestamp t = 0.2 to measure shutter parting & heliostat slew
    assert.equal(
      view.setObservatoryAligned(id, true, true),
      true,
      'setObservatoryAligned(id, true, true) must open solar_heliostat_dome',
    );
    view.update(1 / 60, 0.2, farCam);
    assert.ok(
      view.getAlignmentFactor(id) > 0.95,
      `aligned solar_heliostat_dome must reach factor > 0.95 (got ${view.getAlignmentFactor(id).toFixed(4)})`,
    );

    let shutterSlewRotDelta = 0;
    for (const [obj, r0] of closedRotations) {
      if (!isEffectivelyVisible(obj, view.group)) continue;
      shutterSlewRotDelta +=
        Math.abs(angularDelta(r0.x, obj.rotation.x)) +
        Math.abs(angularDelta(r0.y, obj.rotation.y)) +
        Math.abs(angularDelta(r0.z, obj.rotation.z));
    }
    assert.ok(
      shutterSlewRotDelta > 0.35,
      `solar_heliostat_dome dormant (aligned:false) vs aligned (aligned:true) shutter parting & heliostat slew must produce rotDelta > 0.35 rad (got ${shutterSlewRotDelta.toFixed(5)} rad)`,
    );

    // Live rotation & solar ray shader uTime across t = 0.2 -> 1.4
    assertCraftStandards(view.group, 'solar_heliostat_dome@aligned@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_SOLAR_DOME_HDR + HDR_EPS,
      `solar_heliostat_dome@t=0.2 peak HDR must stay <= ${MAX_SOLAR_DOME_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `solar_heliostat_dome must expose >= 1 visible solar ray shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_SOLAR_DOME_HDR + HDR_EPS,
        `solar_heliostat_dome@step-${step} peak HDR must stay <= ${MAX_SOLAR_DOME_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `solar_heliostat_dome@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'solar_heliostat_dome shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `solar_heliostat_dome solar ray shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const liveRotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);
    assert.ok(
      liveRotDelta > 0.01,
      `solar_heliostat_dome heliostat assembly must rotate live across t = 0.2 -> 1.4 (liveRotDelta=${liveRotDelta.toFixed(5)})`,
    );
    assert.ok(
      shaderTimeDelta > 0.1,
      `solar_heliostat_dome solar ray shader uTime must advance visibly (shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'solar_heliostat_dome@t=1.4');
    view.dispose();
  }

  // Part B: glacial_star_sextant (telescope arm pivot across graduated silver meridian arcs & cryo-lens shader uTime)
  {
    const view = new AstralObservatoriesView();
    view.syncObservatories([
      makeObservatory('anim-glacial-sextant', 'glacial_star_sextant', 0, groundY, 0, {
        aligned: true,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'glacial_star_sextant@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_GLACIAL_SEXTANT_HDR + HDR_EPS,
      `glacial_star_sextant@t=0.2 peak HDR must stay <= ${MAX_GLACIAL_SEXTANT_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `glacial_star_sextant must expose >= 1 visible cryo-lens shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_GLACIAL_SEXTANT_HDR + HDR_EPS,
        `glacial_star_sextant@step-${step} peak HDR must stay <= ${MAX_GLACIAL_SEXTANT_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `glacial_star_sextant@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'glacial_star_sextant shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `glacial_star_sextant cryo-lens shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);
    assert.ok(
      rotDelta > 0.01,
      `glacial_star_sextant telescope arm must pivot smoothly across t = 0.2 -> 1.4 (rotDelta=${rotDelta.toFixed(5)})`,
    );
    assert.ok(
      rotDelta + shaderTimeDelta > 0.15,
      `glacial_star_sextant rotDelta + shaderTimeDelta must exceed 0.15 (rotDelta=${rotDelta.toFixed(5)}, shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'glacial_star_sextant@t=1.4');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 5. `tempest_barometer_spire` & `nightlord_eclipse_orrery` Live Spin & Counter-Rotation (t = 0.2 -> 1.4)
// ----------------------------------------------------------------------------

test('tempest_barometer_spire briskly rotates 3-cup anemometer & dragon-arrow weathervane + advances storm arc filament shader uTime (rotDelta + shaderTimeDelta > 0.35, <= 1.77 HDR) and nightlord_eclipse_orrery counter-rotates dual astrolabe rings & orbits Dark-Sun prism + advances eclipse corona shader uTime (rotDelta + shaderTimeDelta > 0.25, <= 1.79 HDR)', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(32.0, groundY, 0.0);

  // Part A: tempest_barometer_spire
  {
    const view = new AstralObservatoriesView();
    view.syncObservatories([
      makeObservatory('anim-tempest-spire', 'tempest_barometer_spire', 0, groundY, 0, {
        aligned: true,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'tempest_barometer_spire@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_TEMPEST_SPIRE_HDR + HDR_EPS,
      `tempest_barometer_spire@t=0.2 peak HDR must stay <= ${MAX_TEMPEST_SPIRE_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `tempest_barometer_spire must expose >= 1 visible storm arc filament shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_TEMPEST_SPIRE_HDR + HDR_EPS,
        `tempest_barometer_spire@step-${step} peak HDR must stay <= ${MAX_TEMPEST_SPIRE_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `tempest_barometer_spire@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'tempest_barometer_spire shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `tempest_barometer_spire storm arc filament shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);
    assert.ok(
      rotDelta > 0.05,
      `tempest_barometer_spire anemometer & weathervane must rotate briskly across t = 0.2 -> 1.4 (rotDelta=${rotDelta.toFixed(5)})`,
    );
    assert.ok(
      rotDelta + shaderTimeDelta > 0.35,
      `tempest_barometer_spire rotDelta + shaderTimeDelta must exceed 0.35 (rotDelta=${rotDelta.toFixed(5)}, shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'tempest_barometer_spire@t=1.4');
    view.dispose();
  }

  // Part B: nightlord_eclipse_orrery
  {
    const view = new AstralObservatoriesView();
    view.syncObservatories([
      makeObservatory('anim-nightlord-orrery', 'nightlord_eclipse_orrery', 0, groundY, 0, {
        aligned: true,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'nightlord_eclipse_orrery@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_NIGHTLORD_ORRERY_HDR + HDR_EPS,
      `nightlord_eclipse_orrery@t=0.2 peak HDR must stay <= ${MAX_NIGHTLORD_ORRERY_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `nightlord_eclipse_orrery must expose >= 1 visible eclipse corona shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_NIGHTLORD_ORRERY_HDR + HDR_EPS,
        `nightlord_eclipse_orrery@step-${step} peak HDR must stay <= ${MAX_NIGHTLORD_ORRERY_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `nightlord_eclipse_orrery@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'nightlord_eclipse_orrery shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `nightlord_eclipse_orrery eclipse corona shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);
    const rotatingParts = [...tracks.values()].filter((tr) => tr.accRotAbsDelta > 0.01).length;
    assert.ok(
      rotatingParts >= 2,
      `nightlord_eclipse_orrery must articulate >= 2 distinct rotating rings/prism parts (got ${rotatingParts})`,
    );
    assert.ok(
      rotDelta > 0.05,
      `nightlord_eclipse_orrery dual astrolabe rings & Dark-Sun prism must rotate visibly across t = 0.2 -> 1.4 (rotDelta=${rotDelta.toFixed(5)})`,
    );
    assert.ok(
      rotDelta + shaderTimeDelta > 0.25,
      `nightlord_eclipse_orrery rotDelta + shaderTimeDelta must exceed 0.25 (rotDelta=${rotDelta.toFixed(5)}, shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'nightlord_eclipse_orrery@t=1.4');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 6. Smooth Alignment Ramp (`setObservatoryAligned`), `active: true` Alias & `<= 12m` Proximity Boost (`camPos`)
// ----------------------------------------------------------------------------

test('AstralObservatoriesView smoothly ramps getAlignmentFactor monotonically via setObservatoryAligned(id, true) with aligned HDR brightening (activeHdrSum > idleHdrSum, <= 1.805 HDR) across all 4 kinds, supports active: true alias on setObservatory/syncObservatories, and boosts alignment factor via camPos proximity (FAR (32,64,0) < 0.05 -> CLOSE (2,64,0) > 0.65 within 12.0m)', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(32.0, groundY, 0.0);
  const closeCam = new THREE.Vector3(2.0, groundY, 0.0);

  // Part A: Smooth monotonic 20-frame setObservatoryAligned(id, true) ramp without snap + HDR brightening
  {
    const id = 'obs-ramp-solar';
    const view = new AstralObservatoriesView();
    view.syncObservatories([
      makeObservatory(id, 'solar_heliostat_dome', 0, groundY, 0, {
        aligned: false,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.1, farCam);

    const idleFactor = view.getAlignmentFactor(id);
    assert.ok(
      idleFactor < 0.05,
      `initial snapped dormant getAlignmentFactor(${id}) must be < 0.05 (got ${idleFactor.toFixed(5)})`,
    );
    const idleSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      idleSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `dormant observatory peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${idleSnap.hdrPeakChannel.toFixed(4)})`,
    );

    // Align via setObservatoryAligned(id, true) WITHOUT snap and tick 20 frames
    assert.equal(
      view.setObservatoryAligned(id, true),
      true,
      `setObservatoryAligned(${id}, true) must return true for a mounted observatory`,
    );

    let prevFactor = view.getAlignmentFactor(id);
    let sawIntermediate = false;
    const rampFrames = 20;
    const rampDt = 1 / 30;
    for (let frame = 1; frame <= rampFrames; frame++) {
      view.update(rampDt, 0.1 + frame * rampDt, farCam);
      const curFactor = view.getAlignmentFactor(id);
      assert.ok(
        Number.isFinite(curFactor) && curFactor >= 0 && curFactor <= 1,
        `frame ${frame}: getAlignmentFactor must stay finite in [0, 1] (got ${curFactor})`,
      );
      assert.ok(
        curFactor >= prevFactor - 1e-6,
        `frame ${frame}: alignment ramp must be monotonically non-decreasing (${prevFactor.toFixed(5)} -> ${curFactor.toFixed(5)})`,
      );
      if (frame === 1) {
        assert.ok(
          curFactor > 0.0 && curFactor < 0.95,
          `frame 1: setObservatoryAligned without snap must ramp smoothly instead of teleporting to 1.0 (got ${curFactor.toFixed(5)})`,
        );
      }
      if (curFactor > 0.05 && curFactor < 0.95) {
        sawIntermediate = true;
      }

      const snap = captureVisibleSnapshot(view.group);
      assert.ok(
        snap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `frame ${frame}: alignment ramp peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `obs-ramp-frame-${frame}`);
      prevFactor = curFactor;
    }

    assert.equal(
      sawIntermediate,
      true,
      'smooth setObservatoryAligned(id, true) ramp must pass through intermediate values in (0.05, 0.95)',
    );
    assert.ok(
      prevFactor > idleFactor + 0.25,
      `after ${rampFrames} frames, getAlignmentFactor must ramp upward substantially toward 1 (${idleFactor.toFixed(5)} -> ${prevFactor.toFixed(5)})`,
    );

    // Continue ticking to settle near 1.0 and confirm aligned HDR brightening
    for (let frame = rampFrames + 1; frame <= 60; frame++) {
      view.update(rampDt, 0.1 + frame * rampDt, farCam);
      const curFactor = view.getAlignmentFactor(id);
      assert.ok(
        curFactor >= prevFactor - 1e-6 && curFactor <= 1,
        `settle frame ${frame}: getAlignmentFactor must stay monotonic in [0, 1] (${prevFactor.toFixed(5)} -> ${curFactor.toFixed(5)})`,
      );
      prevFactor = curFactor;
    }
    assert.ok(
      prevFactor > 0.85,
      `settled observatory alignment factor must approach 1.0 (got ${prevFactor.toFixed(5)})`,
    );

    const activeSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      activeSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `aligned observatory peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${activeSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      activeSnap.hdrBrightnessSum > idleSnap.hdrBrightnessSum,
      `aligned observatory HDR sum must brighten over dormant (idle=${idleSnap.hdrBrightnessSum.toFixed(4)}, active=${activeSnap.hdrBrightnessSum.toFixed(4)})`,
    );
    assertCraftStandards(view.group, 'obs-ramp-aligned');
    view.dispose();
  }

  // Part B: Phase-matched dormant vs aligned HDR glow comparison across all 4 observatory kinds
  for (const kind of EXPECTED_KINDS) {
    const idleView = new AstralObservatoriesView();
    idleView.syncObservatories([
      makeObservatory(`cmp-idle-${kind}`, kind, 0, groundY, 0, {
        aligned: false,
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

    const activeView = new AstralObservatoriesView();
    activeView.syncObservatories([
      makeObservatory(`cmp-aligned-${kind}`, kind, 0, groundY, 0, {
        aligned: true,
        snapActive: true,
      }),
    ]);
    activeView.update(1 / 60, 1.0, farCam);
    const activeSnap = captureVisibleSnapshot(activeView.group);
    assert.ok(
      activeSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `${kind}@aligned peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${activeSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertCraftStandards(activeView.group, `${kind}@aligned`);
    activeView.dispose();

    assert.ok(
      activeSnap.hdrBrightnessSum > idleSnap.hdrBrightnessSum,
      `${kind}: aligned astral observatory must brighten HDR glow over dormant (idle=${idleSnap.hdrBrightnessSum.toFixed(4)}, active=${activeSnap.hdrBrightnessSum.toFixed(4)})`,
    );
  }

  // Part C: `active: true` alias on both setObservatory and syncObservatories
  {
    const view = new AstralObservatoriesView();
    const setOk = view.setObservatory(
      makeObservatory('alias-active-set', 'solar_heliostat_dome', -12, groundY, 0, {
        active: true,
        snapActive: true,
      }),
    );
    assert.equal(setOk, true, 'setObservatory with active: true alias must mount cleanly');
    view.update(1 / 60, 0.5, farCam);
    assert.ok(
      view.getAlignmentFactor('alias-active-set') > 0.95,
      `setObservatory({ active: true, snapActive: true }) must align observatory factor > 0.95 (got ${view.getAlignmentFactor('alias-active-set').toFixed(5)})`,
    );

    view.syncObservatories(
      [
        makeObservatory('alias-active-sync', 'tempest_barometer_spire', 12, groundY, 0, {
          active: true,
          snapActive: true,
        }),
        makeObservatory('alias-inactive-sync', 'glacial_star_sextant', -12, groundY, 0, {
          active: false,
          snapActive: true,
        }),
      ],
      1 / 60,
      0.6,
      farCam,
    );
    assert.ok(
      view.getAlignmentFactor('alias-active-sync') > 0.95,
      `syncObservatories({ active: true, snapActive: true }) must align observatory factor > 0.95 (got ${view.getAlignmentFactor('alias-active-sync').toFixed(5)})`,
    );
    assert.ok(
      view.getAlignmentFactor('alias-inactive-sync') < 0.05,
      `syncObservatories({ active: false, snapActive: true }) must keep observatory dormant < 0.05 (got ${view.getAlignmentFactor('alias-inactive-sync').toFixed(5)})`,
    );
    view.dispose();
  }

  // Part D: camPos proximity boost (FAR (32, 64, 0) holds < 0.05 -> CLOSE (2, 64, 0) raises > 0.65 within 12.0m)
  {
    const id = 'obs-prox-dome';
    const view = new AstralObservatoriesView();
    view.syncObservatories([
      makeObservatory(id, 'solar_heliostat_dome', 0, groundY, 0, {
        aligned: false,
        snapActive: true,
      }),
    ]);

    // Camera FAR at (32, 64, 0) — outside ASTRAL_OBSERVATORY_PROXIMITY_RADIUS === 12.0m
    for (let tick = 1; tick <= 20; tick++) {
      view.update(1 / 30, tick * (1 / 30), farCam);
      const snap = captureVisibleSnapshot(view.group);
      assert.ok(
        snap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `proximity@FAR tick ${tick} peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
    }
    const farFactor = view.getAlignmentFactor(id);
    assert.ok(
      farFactor < 0.05,
      `camPos FAR (32, 64, 0) > 12.0m must keep getAlignmentFactor < 0.05 (got ${farFactor.toFixed(5)})`,
    );

    // Camera CLOSE at (2, 64, 0) — well inside ASTRAL_OBSERVATORY_PROXIMITY_RADIUS === 12.0m
    let prevFactor = farFactor;
    let sawIntermediate = false;
    for (let tick = 1; tick <= 60; tick++) {
      // Alternate Vector3 and plain { x, y, z } literal to verify both accepted camPos shapes
      const camArg = tick % 2 === 0 ? { x: 2.0, y: groundY, z: 0.0 } : closeCam;
      view.update(1 / 30, 1.0 + tick * (1 / 30), camArg);
      const curFactor = view.getAlignmentFactor(id);
      assert.ok(
        Number.isFinite(curFactor) && curFactor >= 0 && curFactor <= 1,
        `proximity@CLOSE tick ${tick}: getAlignmentFactor must stay finite in [0, 1] (got ${curFactor})`,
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
      `camPos CLOSE (2, 64, 0) within 12.0m must smoothly raise getAlignmentFactor > 0.65 (got ${prevFactor.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'proximity@CLOSE');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 7. 8-Slot Pooling Capacity & Lifecycle (`setObservatory`, `removeObservatory`, `syncObservatories`, `setObservatoryAligned`, `clear`)
// ----------------------------------------------------------------------------

test('AstralObservatoriesView allocates an 8-slot pool by default, mounts 8 simultaneous observatories via setObservatory, returns false on a 9th, handles syncObservatories upserts/kind-swaps/drops, removeObservatory & setObservatoryAligned return codes, and clear()', () => {
  const scene = new THREE.Scene();
  const view = new AstralObservatoriesView(scene);
  const farCam = new THREE.Vector3(80, 64, 80);

  assert.equal(
    view.maxSlots,
    8,
    `default AstralObservatoriesView pool size must be 8 (got ${view.maxSlots})`,
  );
  assert.equal(
    view.activeCount(),
    0,
    'fresh AstralObservatoriesView must start with activeCount() === 0',
  );
  assert.deepEqual(
    [...view.getActiveIds()],
    [],
    'fresh AstralObservatoriesView must start with empty getActiveIds()',
  );
  assert.equal(
    view.getAlignmentFactor('missing-observatory'),
    0,
    'getAlignmentFactor for unknown id must safely return 0',
  );
  assert.equal(
    view.setObservatoryAligned('missing-observatory', true),
    false,
    'setObservatoryAligned for unknown id must safely return false',
  );
  assert.equal(
    view.removeObservatory('missing-observatory'),
    false,
    'removeObservatory for unknown id must safely return false',
  );

  // Mount 8 simultaneous observatories via setObservatory filling the full default pool
  const eightObservatories: AstralObservatorySlot[] = [];
  const fullPoolIds: string[] = [];
  for (let i = 0; i < 8; i++) {
    const id = `pool-obs-${String(i).padStart(2, '0')}`;
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    fullPoolIds.push(id);
    const entry = makeObservatory(id, kind, (i % 4) * 16 - 24, 64.0, Math.floor(i / 4) * 16 - 8, {
      aligned: i % 2 === 0,
      snapActive: true,
    });
    eightObservatories.push(entry);
    assert.equal(
      view.setObservatory(entry),
      true,
      `setObservatory(${id}) must return true while pool has capacity`,
    );
  }
  view.update(1 / 60, 0.5, farCam);

  assert.equal(view.activeCount(), 8, 'mounting 8 observatories must set activeCount() === 8');
  assert.equal(view.getActiveIds().length, 8, 'getActiveIds().length must be 8');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [...fullPoolIds].sort(),
    'getActiveIds() must contain all 8 mounted observatory IDs',
  );
  assertAllTransformsFinite(view.group, '8-slot-full-pool');

  // 9th observatory beyond 8-slot capacity must cleanly return false without throwing
  const overflowObservatory = makeObservatory(
    'pool-obs-overflow-09',
    'nightlord_eclipse_orrery',
    120,
    64,
    120,
    {
      aligned: true,
      snapActive: true,
    },
  );
  let overflowResult = true;
  assert.doesNotThrow(() => {
    overflowResult = view.setObservatory(overflowObservatory);
  }, 'mounting a 9th observatory beyond 8-slot capacity must not throw');
  assert.equal(overflowResult, false, '9th observatory via setObservatory must cleanly return false');
  view.update(1 / 60, 0.6, farCam);
  assert.equal(view.activeCount(), 8, '9th observatory must not inflate activeCount() beyond 8');
  assert.equal(view.getActiveIds().length, 8, '9th observatory must not expand getActiveIds() beyond 8');
  assert.equal(
    view.getActiveIds().includes('pool-obs-overflow-09'),
    false,
    '9th overflow observatory must not be inserted into active IDs',
  );

  // Updating an existing mounted observatory while pool is full must succeed
  assert.equal(
    view.setObservatory({ ...eightObservatories[0], yaw: 1.25 }),
    true,
    'upserting an existing observatory ID via setObservatory when pool is full must return true',
  );
  assert.equal(view.activeCount(), 8, 'in-place upsert must preserve activeCount() === 8');

  // removeObservatory return codes & hiding
  const beforeRemoveVisible = captureVisibleSnapshot(view.group).visibleMeshCount;
  assert.equal(
    view.removeObservatory(eightObservatories[0].id),
    true,
    'removeObservatory must return true for a mounted observatory ID',
  );
  assert.equal(view.activeCount(), 7, 'removeObservatory must decrement activeCount() to 7');
  assert.equal(
    view.getActiveIds().includes(eightObservatories[0].id),
    false,
    'removed observatory ID must be excluded from getActiveIds()',
  );
  assert.ok(
    captureVisibleSnapshot(view.group).visibleMeshCount < beforeRemoveVisible,
    'removeObservatory must hide meshes of the removed slot',
  );
  assert.equal(
    view.removeObservatory(eightObservatories[0].id),
    false,
    'second removeObservatory on already-removed ID must return false',
  );

  // clear() resets activeCount() to 0, clears getActiveIds(), and hides all meshes
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  assert.deepEqual([...view.getActiveIds()], [], 'clear() must empty getActiveIds()');
  assert.equal(
    captureVisibleSnapshot(view.group).visibleMeshCount,
    0,
    'clear() must hide all astral observatory meshes',
  );

  // syncObservatories upserts, kind-swaps & drops (hiding dropped slots)
  const fourObservatories = makeAllFourObservatories(64.0, { aligned: true, snapActive: true });
  view.syncObservatories(fourObservatories, 1 / 60, 0.7, farCam);
  assert.equal(view.activeCount(), 4, 'syncObservatories with 4 entries must set activeCount() === 4');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    fourObservatories.map((o) => o.id).sort(),
    'getActiveIds() must match all 4 mounted observatories',
  );
  const snapFour = captureVisibleSnapshot(view.group);
  assert.ok(snapFour.visibleMeshCount >= 16, 'all 4 mounted observatories must be visible');

  // Upsert coords/yaw/scale and kind-swap obs-solar-1 -> glacial_star_sextant
  const swappedObservatories: AstralObservatorySlot[] = [
    makeObservatory(fourObservatories[0].id, 'glacial_star_sextant', -20, 64.0, -12, {
      yaw: 0.9,
      scale: 1.05,
      aligned: true,
      snapActive: true,
    }),
    fourObservatories[1],
    fourObservatories[2],
    fourObservatories[3],
  ];
  view.syncObservatories(swappedObservatories, 1 / 60, 0.8, farCam);
  assert.equal(view.activeCount(), 4, 'upserts & kind-swaps must keep activeCount() === 4');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    fourObservatories.map((o) => o.id).sort(),
    'kind-swap on existing slot must keep active IDs intact',
  );
  assertAllTransformsFinite(view.group, 'upsert-and-kind-swap');

  // setObservatoryAligned return codes (including snap flag)
  assert.equal(
    view.setObservatoryAligned(fourObservatories[0].id, false, true),
    true,
    'setObservatoryAligned must return true for an active observatory ID',
  );
  view.update(1 / 60, 0.82, farCam);
  assert.ok(
    view.getAlignmentFactor(fourObservatories[0].id) < 0.05,
    'setObservatoryAligned(id, false, true) must snap alignment factor to dormant (< 0.05)',
  );
  assert.equal(
    view.setObservatoryAligned(fourObservatories[0].id, true, true),
    true,
    'setObservatoryAligned(id, true, true) must return true for an active observatory ID',
  );
  view.update(1 / 60, 0.84, farCam);
  assert.ok(
    view.getAlignmentFactor(fourObservatories[0].id) > 0.95,
    'setObservatoryAligned(id, true, true) must snap alignment factor to aligned (> 0.95)',
  );
  assert.equal(
    view.setObservatoryAligned('non-existent-observatory-id', true),
    false,
    'setObservatoryAligned must return false for a missing observatory ID',
  );

  // Drop 2 observatories via syncObservatories -> dropped slots must be hidden and excluded from getActiveIds()
  view.syncObservatories([swappedObservatories[0], swappedObservatories[2]], 1 / 60, 0.9, farCam);
  assert.equal(
    view.activeCount(),
    2,
    'syncObservatories dropping 2 entries must set activeCount() === 2',
  );
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [swappedObservatories[0].id, swappedObservatories[2].id].sort(),
    'getActiveIds() must reflect the 2 remaining observatories',
  );
  const snapTwo = captureVisibleSnapshot(view.group);
  assert.ok(
    snapTwo.visibleMeshCount < snapFour.visibleMeshCount,
    `dropped observatory slots must be hidden (${snapTwo.visibleMeshCount} < ${snapFour.visibleMeshCount})`,
  );
  assert.equal(
    view.setObservatoryAligned(fourObservatories[1].id, true),
    false,
    'setObservatoryAligned must return false for a dropped observatory ID',
  );
  assert.equal(
    view.removeObservatory(fourObservatories[1].id),
    false,
    'removeObservatory must return false for a dropped observatory ID',
  );

  // syncObservatories with 9 entries must cleanly cap at 8 without throwing
  assert.doesNotThrow(
    () => view.syncObservatories([...eightObservatories, overflowObservatory], 1 / 60, 1.0, farCam),
    'syncObservatories with 9 entries beyond 8-slot capacity must not throw',
  );
  assert.equal(view.activeCount(), 8, 'syncObservatories must cap activeCount() at 8');
  assert.equal(
    view.getActiveIds().includes('pool-obs-overflow-09'),
    false,
    'syncObservatories must ignore 9th overflow observatory',
  );

  // Final clear() resets to 0 and hides all meshes
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  assert.equal(
    captureVisibleSnapshot(view.group).visibleMeshCount,
    0,
    'clear() must hide all astral observatory meshes',
  );

  view.dispose();
});

// ----------------------------------------------------------------------------
// 8. 120-Frame Performance Budget, Full NaN/Infinity Sanitization (Zero Non-Finite Matrix Entries!) & Idempotent dispose()
// ----------------------------------------------------------------------------

test('AstralObservatoriesView meets 120-frame budget across 8 aligned observatories (< 300ms), sanitizes NaN/Infinity/negative/huge bad inputs & unknown kind with 0 non-finite matrixWorld entries and clean recovery, and disposes idempotently', () => {
  const scene = new THREE.Scene();
  const view = new AstralObservatoriesView(scene);
  const camPos = new THREE.Vector3(0, 64, 0);

  const eightObservatories = makeEightObservatories(64.0);
  view.syncObservatories(eightObservatories, 1 / 60, 1.0, camPos);
  assert.equal(view.activeCount(), 8, 'all 8 benchmark observatories must be active');

  // Warm up 5 frames
  for (let i = 0; i < 5; i++) {
    camPos.set(Math.sin(i) * 20, 64, Math.cos(i) * 20);
    view.update(1 / 60, 1.0 + i * (1 / 60), camPos);
  }

  // 120-frame zero-hitch budget across 8 aligned astral observatories
  const t0 = performance.now();
  for (let frame = 0; frame < 120; frame++) {
    const t = 2.0 + frame * (1 / 60);
    camPos.set(Math.sin(t) * 22, 64, Math.cos(t) * 20);
    view.update(1 / 60, t, camPos);
  }
  const elapsedMs = performance.now() - t0;
  assert.ok(
    elapsedMs < 300,
    `120-frame AstralObservatoriesView budget (8 aligned observatories) exceeded: total=${elapsedMs.toFixed(2)}ms (limit < 300ms)`,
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
    for (const obs of eightObservatories) {
      const af = view.getAlignmentFactor(obs.id);
      assert.ok(
        Number.isFinite(af) && af >= 0 && af <= 1,
        `bad update #${i}: getAlignmentFactor(${obs.id}) must remain finite in [0, 1] (got ${af})`,
      );
    }
  }

  // Batch 1 & Batch 2 (<= 8 entries each so every bad input including unknown kind hits the 8-slot pool)
  const badCamPos = new THREE.Vector3(
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  );
  const badBatches: AstralObservatorySlot[][] = [
    [
      makeObservatory(
        'bad-coords',
        'solar_heliostat_dome',
        Number.NaN,
        Number.POSITIVE_INFINITY,
        Number.NEGATIVE_INFINITY,
      ),
      makeObservatory('bad-yaw-scale', 'glacial_star_sextant', 0, 64, 0, {
        yaw: Number.NaN,
        scale: Number.POSITIVE_INFINITY,
      }),
      makeObservatory('bad-scale-neg', 'tempest_barometer_spire', 0, 64, 0, {
        yaw: Number.POSITIVE_INFINITY,
        scale: -3.5,
      }),
      makeObservatory('bad-scale-zero', 'nightlord_eclipse_orrery', 0, 64, 0, { scale: 0 }),
      makeObservatory('bad-scale-huge', 'nightlord_eclipse_orrery', 0, 64, 0, { scale: 1e9 }),
      makeObservatory('bad-blend-nan', 'solar_heliostat_dome', 0, 64, 0, {
        activeBlend: Number.NaN,
        snapActive: true,
      } as unknown as Partial<AstralObservatorySlot>),
      makeObservatory('bad-blend-inf', 'glacial_star_sextant', 0, 64, 0, {
        activeBlend: Number.POSITIVE_INFINITY,
        snapActive: true,
      } as unknown as Partial<AstralObservatorySlot>),
      makeObservatory(
        'bad-kind',
        'unknown_astral_observatory' as unknown as AstralObservatoryKind,
        0,
        64,
        0,
      ),
    ],
    [
      makeObservatory('bad-blend-neginf', 'tempest_barometer_spire', 0, 64, 0, {
        activeBlend: Number.NEGATIVE_INFINITY,
        snapActive: true,
      } as unknown as Partial<AstralObservatorySlot>),
      makeObservatory('bad-blend-neg', 'nightlord_eclipse_orrery', 0, 64, 0, {
        activeBlend: -4.2,
        snapActive: true,
      } as unknown as Partial<AstralObservatorySlot>),
      makeObservatory('bad-blend-huge', 'glacial_star_sextant', 0, 64, 0, {
        activeBlend: 1e6,
        snapActive: true,
      } as unknown as Partial<AstralObservatorySlot>),
      makeObservatory(
        'bad-kind-2',
        'invalid_celestial_instrument' as unknown as AstralObservatoryKind,
        Number.NaN,
        Number.NaN,
        Number.NaN,
      ),
    ],
  ];

  for (let bIdx = 0; bIdx < badBatches.length; bIdx++) {
    const batch = badBatches[bIdx];
    assert.doesNotThrow(
      () => view.syncObservatories(batch, Number.NaN, Number.POSITIVE_INFINITY, badCamPos),
      `syncObservatories bad batch #${bIdx} (coords/yaw/scale/activeBlend/unknown kind) must not throw`,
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
  view.syncObservatories(eightObservatories, 1 / 60, 6.0, camPos);
  assert.equal(
    view.activeCount(),
    8,
    'view must recover cleanly to 8 active observatories after NaN/bad inputs',
  );
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    eightObservatories.map((o) => o.id).sort(),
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
    view.setObservatory(eightObservatories[0]),
    false,
    'setObservatory() after dispose() must safely return false',
  );
  assert.equal(
    view.removeObservatory(eightObservatories[0].id),
    false,
    'removeObservatory() after dispose() must safely return false',
  );
  assert.doesNotThrow(
    () => view.syncObservatories(eightObservatories, 1 / 60, 7.0, camPos),
    'syncObservatories() after dispose() must be a safe no-op',
  );
  assert.equal(
    view.setObservatoryAligned(eightObservatories[0].id, true),
    false,
    'setObservatoryAligned() after dispose() must safely return false',
  );
  assert.doesNotThrow(
    () => view.update(1 / 60, 7.1, camPos),
    'update() after dispose() must be a safe no-op',
  );
  assert.equal(
    view.getAlignmentFactor(eightObservatories[0].id),
    0,
    'getAlignmentFactor() after dispose() must safely return 0',
  );
  assert.equal(view.activeCount(), 0, 'post-dispose calls must keep activeCount() === 0');
  assert.deepEqual(
    [...view.getActiveIds()],
    [],
    'post-dispose calls must keep getActiveIds() empty',
  );
  assert.equal(view.group.parent, null, 'post-dispose calls must not re-attach group to scene');
});
