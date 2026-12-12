// Unit & Craft Audit tests for Sculpted 3D Celestial Spire Landmarks & Elemental Belfries
// (`CelestialSpiresView` & `createCelestialSpireModel`) — Milestone A39: verifies strict
// zero-BoxGeometry, zero-AdditiveBlending (NormalBlending only including every ShaderMaterial),
// sRGB-to-linear decoding (Math.pow(..., 2.2)), horizontal top-cap rim attenuation (ny * ny),
// `'ZYX'` Euler order presence, exact C38 `CELESTIAL_SPIRE_SPECS[k].auraRadiusM` parity
// (`solar_lantern_spire: 20`, `glacial_bell_shrine: 18`, `tempest_beacon_minaret: 22`,
// `nightlord_eclipse_belfry: 24`), high-craft triangle floor (`>= 4,500` tris per spire),
// ZERO unnamed THREE.Object3D / THREE.Mesh / THREE.Group nodes across ALL 8 pool slots
// (`slot_0`..`slot_7`) AND all 4 standalone `createCelestialSpireModel(kind, { lit })`
// builds (both lit and unlit), WebGL2 ShaderMaterial `color`-attribute safety
// (comment-stripped `vertexShader` check + `vertexColors === true` paired with matching
// `geometry.attributes.color`), non-null defined ShaderMaterial uniforms, clamped HDR
// (`CELESTIAL_SPIRE_MAX_HDR === 1.8`, effective `vertexColor * materialColor <= 1.85`,
// material colors, `emissive * emissiveIntensity` & shader Color uniforms `<= 1.805`, fragment
// shader `vec3(1.8)` + `min`/`clamp`), `CELESTIAL_SPIRE_PROXIMITY_RADIUS === 16.0`,
// `CELESTIAL_SPIRE_DEFAULT_POOL_SIZE === 8`, `CELESTIAL_SPIRE_TOP_CAP_MAX_LINEAR_LUMA === 0.65`,
// `CELESTIAL_SPIRE_MAX_VERT_COLOR === 0.9`, mandatory WORLD-SPACE top-cap linear luminance
// (`<= 0.655`) & max-vert-color (`<= 0.905`) audit across 3 distinct timestamps (`t = 0.0, 0.8, 1.7`)
// for all 4 lit spires AND unlit `solar_lantern_spire` with `>= 80` world-upward vertices per
// spire, strict flush grounding (`|minY - 64.0| <= 0.002`) & towering spire proportions
// (solid height in `[4.30, 5.80]`, horizontal span in `[2.20, 4.00]`) across BOTH unlit and lit
// animated frames, live animations across `t = 0.2 -> 1.4` for `solar_lantern_spire`
// (`posDelta + rotDelta + shaderTimeDelta > 0.25`, `<= 1.77` HDR), `glacial_bell_shrine`
// (`rotDelta + shaderTimeDelta > 0.25`, `<= 1.77` HDR), `tempest_beacon_minaret`
// (`rotDelta + shaderTimeDelta > 0.35`, `<= 1.77` HDR), and `nightlord_eclipse_belfry`
// (`rotDelta + shaderTimeDelta > 0.25`, `<= 1.79` HDR), unlit vs lit HDR brightening
// (`litHdrSum > unlitHdrSum`, peak HDR `<= 1.805`), smooth monotonic 20-frame
// `setSpireLit(id, true)` ramp, `active: true` alias on `setSpire`/`syncSpires`, `camPos`
// proximity boost (FAR `(40, 64, 0)` `< 0.05` -> CLOSE `(2, 64, 0)` `> 0.65` within `16.0m`),
// 8-slot pooling capacity, `isWorldPropPoolVisible()`, full lifecycle (`setSpire`, `place`,
// `syncSpires`, `removeSpire`, `setSpireLit`, `clear`), 120-frame performance budget across
// 8 lit spires (`< 300ms`), full `NaN`/`Infinity` sanitization with zero non-finite
// `matrixWorld` entries, clean recovery, and idempotent `dispose()`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import {
  CELESTIAL_SPIRE_DEFAULT_POOL_SIZE,
  CELESTIAL_SPIRE_KINDS,
  CELESTIAL_SPIRE_MAX_HDR,
  CELESTIAL_SPIRE_MAX_VERT_COLOR,
  CELESTIAL_SPIRE_PROXIMITY_RADIUS,
  CELESTIAL_SPIRE_SPECS,
  CELESTIAL_SPIRE_TOP_CAP_MAX_LINEAR_LUMA,
  CelestialSpiresView,
  createCelestialSpireModel,
  type CelestialSpireKind,
  type CelestialSpireModelHandle,
  type CelestialSpireSlot,
  type CelestialSpireSpec,
} from '../../src/render/celestialSpiresView';

const CELESTIAL_SPIRES_SRC = path.resolve(process.cwd(), 'src/render/celestialSpiresView.ts');
const MAX_EFFECTIVE_HDR = 1.85;
const MAX_HDR_UNIFORM = 1.805;
const MAX_PALETTE_HDR = 1.8;
const MAX_SOLAR_SPIRE_HDR = 1.77;
const MAX_GLACIAL_SHRINE_HDR = 1.77;
const MAX_TEMPEST_MINARET_HDR = 1.77;
const MAX_NIGHTLORD_BELFRY_HDR = 1.79;
const TOP_CAP_MAX_LINEAR_LUMA = 0.65;
const TOP_CAP_LUMA_TOLERANCE = 0.005;
const MAX_VERT_COLOR_TOLERANCE = 0.005;
const FLUSH_GROUND_TOLERANCE = 0.002;
const MIN_SPIRE_TRIS = 4500;
const HDR_EPS = 1e-4;

const EXPECTED_KINDS: readonly CelestialSpireKind[] = [
  'solar_lantern_spire',
  'glacial_bell_shrine',
  'tempest_beacon_minaret',
  'nightlord_eclipse_belfry',
];

const EXPECTED_C38_AURA_RADIUS_M: Readonly<Record<CelestialSpireKind, number>> = {
  solar_lantern_spire: 20,
  glacial_bell_shrine: 18,
  tempest_beacon_minaret: 22,
  nightlord_eclipse_belfry: 24,
};

function makeSpire(
  id: string,
  kind: CelestialSpireKind,
  x: number,
  y: number,
  z: number,
  overrides: Partial<CelestialSpireSlot> = {},
): CelestialSpireSlot {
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

function makeAllFourSpires(
  baseY = 64.0,
  overrides: Partial<CelestialSpireSlot> = {},
): CelestialSpireSlot[] {
  return [
    makeSpire('spire-solar-1', 'solar_lantern_spire', -18, baseY, -16, {
      yaw: 0.2,
      ...overrides,
    }),
    makeSpire('spire-glacial-1', 'glacial_bell_shrine', 18, baseY, -16, {
      yaw: -0.35,
      ...overrides,
    }),
    makeSpire('spire-tempest-1', 'tempest_beacon_minaret', -18, baseY, 16, {
      yaw: 0.45,
      ...overrides,
    }),
    makeSpire('spire-nightlord-1', 'nightlord_eclipse_belfry', 18, baseY, 16, {
      yaw: -0.25,
      ...overrides,
    }),
  ];
}

function makeEightSpires(baseY = 64.0): CelestialSpireSlot[] {
  const entries: CelestialSpireSlot[] = [];
  for (let i = 0; i < 8; i++) {
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    const angle = (i / 8) * Math.PI * 2;
    const radius = 26;
    entries.push(
      makeSpire(
        `spire-bench-${i}`,
        kind,
        Math.cos(angle) * radius,
        baseY,
        Math.sin(angle) * radius,
        {
          yaw: angle * 0.5,
          scale: 0.95 + (i % 3) * 0.05,
          lit: true,
          snapActive: true,
        },
      ),
    );
  }
  return entries;
}

function stepToTime(
  view: CelestialSpiresView,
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
    `${label}: createCelestialSpireModel() must return a THREE.Object3D or CelestialSpireModelHandle with .group/.root`,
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

function countMeshTriangles(mesh: THREE.Mesh): number {
  const geo = mesh.geometry;
  if (!geo) return 0;
  let baseTris = 0;
  if (geo.index) {
    baseTris = Math.floor(geo.index.count / 3);
  } else {
    const pos = geo.attributes.position as THREE.BufferAttribute | undefined;
    baseTris = pos ? Math.floor(pos.count / 3) : 0;
  }
  if (mesh instanceof THREE.InstancedMesh) {
    return baseTris * Math.max(0, mesh.count);
  }
  return baseTris;
}

interface CraftAuditStats {
  totalObjects: number;
  totalGroups: number;
  totalMeshes: number;
  visibleMeshes: number;
  totalVertices: number;
  visibleVertices: number;
  totalTriangles: number;
  visibleTriangles: number;
  shaderMaterials: number;
  visibleShaderMaterials: number;
  hdrMeshes: number;
}

function assertCraftStandards(root: THREE.Object3D, label: string): CraftAuditStats {
  let totalObjects = 0;
  let totalGroups = 0;
  let totalMeshes = 0;
  let visibleMeshes = 0;
  let totalVertices = 0;
  let visibleVertices = 0;
  let totalTriangles = 0;
  let visibleTriangles = 0;
  let shaderMaterials = 0;
  let visibleShaderMaterials = 0;
  let hdrMeshes = 0;

  root.traverse((obj) => {
    totalObjects++;
    assert.ok(
      typeof obj.name === 'string' && obj.name.trim().length > 0,
      `${label}: every THREE.Object3D (${obj.type}) must have a non-empty name (parent=${obj.parent?.name || '<root>'})`,
    );

    if (obj instanceof THREE.Group) {
      totalGroups++;
      return;
    }

    if (!(obj instanceof THREE.Mesh)) return;
    totalMeshes++;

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
    const meshTris = countMeshTriangles(obj);
    totalVertices += pos.count;
    totalTriangles += meshTris;
    if (vis) {
      visibleVertices += pos.count;
      visibleTriangles += meshTris;
    }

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
    totalObjects,
    totalGroups,
    totalMeshes,
    visibleMeshes,
    totalVertices,
    visibleVertices,
    totalTriangles,
    visibleTriangles,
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
// 1. Static Source, C38 auraRadiusM Parity (20, 18, 22, 24), 3D Craft, Zero Unnamed Object3Ds Across All 8 Slots & createCelestialSpireModel, WebGL2 Shader Safety & Non-Null Uniforms
// ----------------------------------------------------------------------------

test('CelestialSpiresView & createCelestialSpireModel enforce zero BoxGeometry, zero AdditiveBlending, sRGB-to-linear decoding, horizontal top-cap rim attenuation, ZYX Euler order, exact C38 auraRadiusM parity (20, 18, 22, 24), high-craft triangle floor (>= 4,500 tris/spire), ZERO unnamed Object3Ds/Meshes/Groups across all 8 pool slots and all 4 standalone models (lit & unlit), WebGL2 color-attribute safety & non-null uniforms, clamped HDR <= 1.8, and vec3(1.8) shader clamps', () => {
  const src = fs.readFileSync(CELESTIAL_SPIRES_SRC, 'utf8');
  assert.equal(
    /\bBoxGeometry\b/.test(src),
    false,
    'src/render/celestialSpiresView.ts must contain ZERO BoxGeometry',
  );
  assert.equal(
    /\bBoxBufferGeometry\b/.test(src),
    false,
    'src/render/celestialSpiresView.ts must contain ZERO BoxBufferGeometry',
  );
  assert.equal(
    /\bAdditiveBlending\b/.test(src),
    false,
    'src/render/celestialSpiresView.ts must contain ZERO AdditiveBlending',
  );
  assert.ok(
    /Math\.pow\s*\([^)]*,\s*2\.2\s*\)/.test(src),
    'src/render/celestialSpiresView.ts must include sRGB-to-linear decoding via Math.pow(..., 2.2)',
  );
  assert.ok(
    /\bny\s*\*\s*ny\b/.test(src),
    'src/render/celestialSpiresView.ts vertex baker must include horizontal top-cap rim attenuation (ny * ny)',
  );
  assert.ok(
    /['"]ZYX['"]/.test(src),
    'src/render/celestialSpiresView.ts must configure ZYX Euler order for sculpted/articulated spire rigs',
  );

  assert.equal(
    CELESTIAL_SPIRE_MAX_HDR,
    1.8,
    `CELESTIAL_SPIRE_MAX_HDR must be strictly 1.8 (got ${CELESTIAL_SPIRE_MAX_HDR})`,
  );
  assert.equal(
    CELESTIAL_SPIRE_PROXIMITY_RADIUS,
    16.0,
    `CELESTIAL_SPIRE_PROXIMITY_RADIUS must be strictly 16.0 (got ${CELESTIAL_SPIRE_PROXIMITY_RADIUS})`,
  );
  assert.equal(
    CELESTIAL_SPIRE_DEFAULT_POOL_SIZE,
    8,
    `CELESTIAL_SPIRE_DEFAULT_POOL_SIZE must be strictly 8 (got ${CELESTIAL_SPIRE_DEFAULT_POOL_SIZE})`,
  );
  assert.equal(
    CELESTIAL_SPIRE_TOP_CAP_MAX_LINEAR_LUMA,
    0.65,
    `CELESTIAL_SPIRE_TOP_CAP_MAX_LINEAR_LUMA must be strictly 0.65 (got ${CELESTIAL_SPIRE_TOP_CAP_MAX_LINEAR_LUMA})`,
  );
  assert.equal(
    CELESTIAL_SPIRE_MAX_VERT_COLOR,
    0.9,
    `CELESTIAL_SPIRE_MAX_VERT_COLOR must be strictly 0.9 (got ${CELESTIAL_SPIRE_MAX_VERT_COLOR})`,
  );

  assert.equal(
    CELESTIAL_SPIRE_KINDS.length,
    EXPECTED_KINDS.length,
    `CELESTIAL_SPIRE_KINDS must contain exactly ${EXPECTED_KINDS.length} celestial spire kinds`,
  );
  assert.deepEqual(
    [...CELESTIAL_SPIRE_KINDS],
    [...EXPECTED_KINDS],
    'CELESTIAL_SPIRE_KINDS must contain the exact 4 sculpted celestial spire kinds',
  );

  for (const kind of EXPECTED_KINDS) {
    const spec: CelestialSpireSpec = CELESTIAL_SPIRE_SPECS[kind];
    assert.ok(spec, `CELESTIAL_SPIRE_SPECS.${kind} must be defined`);
    assert.equal(spec.kind, kind, `CELESTIAL_SPIRE_SPECS.${kind}.kind must match key`);
    assert.ok(
      typeof spec.label === 'string' && spec.label.trim().length > 0,
      `CELESTIAL_SPIRE_SPECS.${kind}.label must be a non-empty string`,
    );
    assert.equal(
      spec.auraRadiusM,
      EXPECTED_C38_AURA_RADIUS_M[kind],
      `CELESTIAL_SPIRE_SPECS.${kind}.auraRadiusM must match exact C38 parity (${EXPECTED_C38_AURA_RADIUS_M[kind]}m, got ${String(spec.auraRadiusM)})`,
    );

    const specRec = spec as unknown as Record<string, unknown>;
    assert.ok(
      Object.keys(specRec).length >= 3,
      `CELESTIAL_SPIRE_SPECS.${kind} must provide complete structured metadata`,
    );
    if ('approxHeight' in specRec && specRec.approxHeight !== undefined) {
      assert.ok(
        typeof specRec.approxHeight === 'number' &&
          Number.isFinite(specRec.approxHeight) &&
          specRec.approxHeight >= 4.3 &&
          specRec.approxHeight <= 5.8,
        `CELESTIAL_SPIRE_SPECS.${kind}.approxHeight must be finite in [4.30, 5.80] (got ${String(specRec.approxHeight)})`,
      );
    }
    for (const spanKey of [
      'approxSpan',
      'approxWidth',
      'approxDepth',
      'approxDiameter',
      'baseWidth',
      'spanWidth',
    ] as const) {
      if (spanKey in specRec && specRec[spanKey] !== undefined) {
        assert.ok(
          typeof specRec[spanKey] === 'number' &&
            Number.isFinite(specRec[spanKey] as number) &&
            (specRec[spanKey] as number) >= 2.2 &&
            (specRec[spanKey] as number) <= 4.0,
          `CELESTIAL_SPIRE_SPECS.${kind}.${spanKey} must be finite in [2.20, 4.00] (got ${String(specRec[spanKey])})`,
        );
      }
    }
    for (const dimKey of [
      'approxRadius',
      'baseRadius',
      'plinthRadius',
      'footprintRadius',
      'defaultScale',
      'columnCount',
    ] as const) {
      if (dimKey in specRec && specRec[dimKey] !== undefined) {
        assert.ok(
          typeof specRec[dimKey] === 'number' &&
            Number.isFinite(specRec[dimKey] as number) &&
            (specRec[dimKey] as number) > 0,
          `CELESTIAL_SPIRE_SPECS.${kind}.${dimKey} must be finite > 0 (got ${String(specRec[dimKey])})`,
        );
      }
    }
    if ('accentHex' in specRec && specRec.accentHex !== undefined) {
      assert.ok(
        typeof specRec.accentHex === 'number' &&
          Number.isFinite(specRec.accentHex) &&
          specRec.accentHex >= 0 &&
          specRec.accentHex <= 0xffffff,
        `CELESTIAL_SPIRE_SPECS.${kind}.accentHex must be a valid 24-bit RGB hex integer (got ${String(specRec.accentHex)})`,
      );
    }
    if ('maxHdr' in specRec && specRec.maxHdr !== undefined) {
      assert.ok(
        typeof specRec.maxHdr === 'number' &&
          Number.isFinite(specRec.maxHdr) &&
          specRec.maxHdr > 0 &&
          specRec.maxHdr <= MAX_PALETTE_HDR,
        `CELESTIAL_SPIRE_SPECS.${kind}.maxHdr must be in (0, ${MAX_PALETTE_HDR}] (got ${String(specRec.maxHdr)})`,
      );
    }
    for (const textKey of [
      'spireTheme',
      'roleTheme',
      'realmTheme',
      'biomeTheme',
      'landmarkTheme',
      'factionTheme',
      'theme',
      'role',
      'description',
    ] as const) {
      if (textKey in specRec && specRec[textKey] !== undefined) {
        assert.ok(
          typeof specRec[textKey] === 'string' && (specRec[textKey] as string).trim().length > 0,
          `CELESTIAL_SPIRE_SPECS.${kind}.${textKey} must be a non-empty string`,
        );
      }
    }
  }

  // Mount ALL 4 kinds across ALL 8 pool slots (`slot_0`..`slot_7`, lit: true, snapActive: true)
  const scene = new THREE.Scene();
  const view = new CelestialSpiresView(scene);
  assert.equal(
    view.group.parent,
    scene,
    'CelestialSpiresView must mount its group into the supplied scene',
  );
  assert.equal(
    view.root,
    view.group,
    'CelestialSpiresView.root must alias CelestialSpiresView.group',
  );
  assert.equal(
    view.maxSlots,
    CELESTIAL_SPIRE_DEFAULT_POOL_SIZE,
    `CelestialSpiresView must allocate ${CELESTIAL_SPIRE_DEFAULT_POOL_SIZE} pool slots by default`,
  );

  for (let i = 0; i < CELESTIAL_SPIRE_DEFAULT_POOL_SIZE; i++) {
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    const mounted = view.setSpire(
      makeSpire(`slot_${i}`, kind, (i % 4) * 18 - 27, 64.0, Math.floor(i / 4) * 18 - 9, {
        yaw: i * 0.25,
        lit: true,
        snapActive: true,
      }),
    );
    assert.equal(
      mounted,
      true,
      `setSpire('slot_${i}') must mount cleanly into the 8-slot pool`,
    );
  }
  view.update(1 / 60, 1.0);
  assert.equal(
    view.getActiveCount(),
    8,
    'all 8 celestial spire slots must be active simultaneously (getActiveCount)',
  );
  assert.equal(
    view.activeCount(),
    8,
    'all 8 celestial spire slots must be active simultaneously (activeCount)',
  );
  assert.equal(
    view.isWorldPropPoolVisible(),
    true,
    'isWorldPropPoolVisible() must be true when all 8 spire slots are mounted',
  );

  // Traverse EVERY THREE.Object3D (Mesh / Group / Object3D) across ALL 8 pool slots
  const stats = assertCraftStandards(
    view.group,
    'CelestialSpiresView(all-8-slots@lit=true)',
  );
  assertAllTransformsFinite(view.group, 'CelestialSpiresView(all-8-slots@lit=true)');

  assert.ok(
    stats.totalGroups >= 8,
    `expected structured named THREE.Group hierarchy across all 8 pool slots (got ${stats.totalGroups})`,
  );
  assert.ok(
    stats.totalMeshes >= 32,
    `expected richly sculpted multi-part celestial spires across 8 slots with >= 32 meshes (got ${stats.totalMeshes})`,
  );
  assert.ok(
    stats.visibleMeshes >= 32,
    `expected >= 32 visible sculpted meshes across all 8 lit celestial spires (got ${stats.visibleMeshes})`,
  );
  assert.ok(
    stats.visibleTriangles >= 8 * MIN_SPIRE_TRIS,
    `expected high-craft visible triangle floor across all 8 lit spires >= ${8 * MIN_SPIRE_TRIS} (got ${stats.visibleTriangles})`,
  );
  assert.ok(
    stats.visibleShaderMaterials >= 8,
    `expected >= 8 active ShaderMaterials across all 8 lit celestial spires (got ${stats.visibleShaderMaterials})`,
  );

  // Instantiate every kind via standalone createCelestialSpireModel(kind, { lit: true }) AND { lit: false }
  for (const kind of EXPECTED_KINDS) {
    const litStandalone: CelestialSpireModelHandle = createCelestialSpireModel(kind, {
      lit: true,
    });
    const litRoot = extractStandaloneModelRoot(
      litStandalone,
      `createCelestialSpireModel(${kind}, { lit: true })`,
    );
    const litStats = assertCraftStandards(
      litRoot,
      `createCelestialSpireModel(${kind}, { lit: true })`,
    );
    assertAllTransformsFinite(
      litRoot,
      `createCelestialSpireModel(${kind}, { lit: true })`,
    );
    assert.ok(
      litStats.totalMeshes >= 4,
      `createCelestialSpireModel(${kind}, { lit: true }) must contain >= 4 sculpted meshes (got ${litStats.totalMeshes})`,
    );
    assert.ok(
      litStats.totalTriangles >= MIN_SPIRE_TRIS,
      `createCelestialSpireModel(${kind}, { lit: true }) total triangles must be >= ${MIN_SPIRE_TRIS} (got ${litStats.totalTriangles})`,
    );
    assert.ok(
      litStats.visibleTriangles >= MIN_SPIRE_TRIS,
      `createCelestialSpireModel(${kind}, { lit: true }) visible triangles must be >= ${MIN_SPIRE_TRIS} (got ${litStats.visibleTriangles})`,
    );
    assert.ok(
      litStats.shaderMaterials >= 1,
      `createCelestialSpireModel(${kind}, { lit: true }) must contain >= 1 ShaderMaterial (got ${litStats.shaderMaterials})`,
    );
    disposeStandaloneModel(
      litStandalone,
      `createCelestialSpireModel(${kind}, { lit: true })`,
    );

    const unlitStandalone: CelestialSpireModelHandle = createCelestialSpireModel(kind, {
      lit: false,
    });
    const unlitRoot = extractStandaloneModelRoot(
      unlitStandalone,
      `createCelestialSpireModel(${kind}, { lit: false })`,
    );
    const unlitStats = assertCraftStandards(
      unlitRoot,
      `createCelestialSpireModel(${kind}, { lit: false })`,
    );
    assertAllTransformsFinite(
      unlitRoot,
      `createCelestialSpireModel(${kind}, { lit: false })`,
    );
    assert.ok(
      unlitStats.totalTriangles >= MIN_SPIRE_TRIS,
      `createCelestialSpireModel(${kind}, { lit: false }) total triangles must be >= ${MIN_SPIRE_TRIS} (got ${unlitStats.totalTriangles})`,
    );
    disposeStandaloneModel(
      unlitStandalone,
      `createCelestialSpireModel(${kind}, { lit: false })`,
    );
  }

  view.dispose();
  assert.equal(view.group.parent, null, 'dispose() must detach group from scene');
});

// ----------------------------------------------------------------------------
// 2. World-Space Top-Cap Linear Luminance (<= 0.655) & Max-Vert-Color (<= 0.905) Audit Across 3 Timestamps
// ----------------------------------------------------------------------------

test('All 4 lit CelestialSpiresView spires AND unlit solar_lantern_spire satisfy max-vert-color (<= 0.905) and WORLD-SPACE top-cap linear luminance guard (worldNormal.y > 0.5 => luma <= 0.655) across t = 0.0, 0.8, 1.7 with >= 80 world-upward vertices per spire', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(40.0, groundY, 0.0);
  const maxAllowedVertChannel = CELESTIAL_SPIRE_MAX_VERT_COLOR + MAX_VERT_COLOR_TOLERANCE;
  const maxAllowedLuma = TOP_CAP_MAX_LINEAR_LUMA + TOP_CAP_LUMA_TOLERANCE;
  const timestamps = [0.0, 0.8, 1.7] as const;
  const view = new CelestialSpiresView();
  const normalMatrix = new THREE.Matrix3();
  const worldNormal = new THREE.Vector3();

  const auditCases: Array<{
    label: string;
    id: string;
    kind: CelestialSpireKind;
    lit: boolean;
  }> = [
    ...EXPECTED_KINDS.map((kind) => ({
      label: `${kind}[lit]`,
      id: `topcap-lit-${kind}`,
      kind,
      lit: true,
    })),
    {
      label: 'solar_lantern_spire[unlit]',
      id: 'topcap-unlit-solar_lantern_spire',
      kind: 'solar_lantern_spire',
      lit: false,
    },
  ];

  for (const auditCase of auditCases) {
    view.clear();
    view.syncSpires(
      [
        makeSpire(auditCase.id, auditCase.kind, 0, groundY, 0, {
          lit: auditCase.lit,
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
      if (auditCase.lit) {
        assert.ok(
          view.getLitFactor(auditCase.id) > 0.95,
          `${auditCase.label}@t=${targetTime}: expected snapped lit factor > 0.95 (got ${view.getLitFactor(auditCase.id).toFixed(4)})`,
        );
      } else {
        assert.ok(
          view.getLitFactor(auditCase.id) < 0.05,
          `${auditCase.label}@t=${targetTime}: expected snapped unlit factor < 0.05 (got ${view.getLitFactor(auditCase.id).toFixed(4)})`,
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
// 3. Strict Flush Grounding (|minY - 64.0| <= 0.002) & Towering Spire Proportions
// ----------------------------------------------------------------------------

test('All 4 CelestialSpiresView spires seat strictly flush on ground (|minY - 64.0| <= 0.002) with solid height in [4.30, 5.80] and horizontal span in [2.20, 4.00] across BOTH unlit and lit animated frames', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(40.0, groundY, 0.0);
  const view = new CelestialSpiresView();

  for (const kind of EXPECTED_KINDS) {
    // State A: Unlit (lit: false, snapActive: true) at t = 0.2
    view.clear();
    view.syncSpires([
      makeSpire(`ground-unlit-${kind}`, kind, 0, groundY, 0, {
        lit: false,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);
    view.group.updateMatrixWorld(true);
    assert.equal(view.activeCount(), 1, `${kind}@unlit: expected activeCount() === 1`);

    const unlitBounds = computeVisibleStructuralWorldBounds(view.group);
    assert.ok(
      unlitBounds.structuralMeshCount >= 1,
      `${kind}@unlit: expected >= 1 visible opaque structural mesh (got ${unlitBounds.structuralMeshCount})`,
    );
    assert.equal(
      unlitBounds.box.isEmpty(),
      false,
      `${kind}@unlit: structural bounding box must be non-empty`,
    );
    assert.ok(
      Number.isFinite(unlitBounds.box.min.x) &&
        Number.isFinite(unlitBounds.box.min.y) &&
        Number.isFinite(unlitBounds.box.min.z) &&
        Number.isFinite(unlitBounds.box.max.x) &&
        Number.isFinite(unlitBounds.box.max.y) &&
        Number.isFinite(unlitBounds.box.max.z),
      `${kind}@unlit: structural bounding box extents must be finite`,
    );

    const unlitMinYDelta = unlitBounds.box.min.y - groundY;
    const unlitSolidHeight = unlitBounds.box.max.y - groundY;
    const unlitSpanX = unlitBounds.box.max.x - unlitBounds.box.min.x;
    const unlitSpanZ = unlitBounds.box.max.z - unlitBounds.box.min.z;
    const unlitHorizSpan = Math.max(unlitSpanX, unlitSpanZ);

    assert.ok(
      Math.abs(unlitMinYDelta) <= FLUSH_GROUND_TOLERANCE,
      `${kind}@unlit: spire plinth must seat strictly flush on ground (minY - ${groundY} = ${unlitMinYDelta.toFixed(6)}, required in [-0.002, 0.002])`,
    );
    assert.ok(
      unlitSolidHeight >= 4.3 && unlitSolidHeight <= 5.8,
      `${kind}@unlit: solid height must be in [4.30, 5.80] (maxY - ${groundY} = ${unlitSolidHeight.toFixed(4)})`,
    );
    assert.ok(
      unlitHorizSpan >= 2.2 && unlitHorizSpan <= 4.0,
      `${kind}@unlit: horizontal span must be in [2.20, 4.00] (spanX=${unlitSpanX.toFixed(4)}, spanZ=${unlitSpanZ.toFixed(4)})`,
    );
    assert.ok(
      Number.isFinite(unlitSpanX) &&
        Number.isFinite(unlitSpanZ) &&
        unlitSpanX > 1.2 &&
        unlitSpanZ > 1.2 &&
        unlitSpanX <= 4.0 &&
        unlitSpanZ <= 4.0,
      `${kind}@unlit: both horizontal axes must stay finite, monumental scale (> 1.2), and <= 4.00 (spanX=${unlitSpanX.toFixed(4)}, spanZ=${unlitSpanZ.toFixed(4)})`,
    );
    assertCraftStandards(view.group, `grounding(${kind}@unlit)`);
    assertAllTransformsFinite(view.group, `grounding(${kind}@unlit)`);

    // State B: Lit animated frames (lit: true, snapActive: true) at t = 0.2 and t = 1.4
    view.clear();
    view.syncSpires([
      makeSpire(`ground-lit-${kind}`, kind, 0, groundY, 0, {
        lit: true,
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
        `${kind}@lit@t=${targetTime}: expected activeCount() === 1`,
      );

      const litBounds = computeVisibleStructuralWorldBounds(view.group);
      assert.ok(
        litBounds.structuralMeshCount >= 1,
        `${kind}@lit@t=${targetTime}: expected >= 1 visible opaque structural mesh (got ${litBounds.structuralMeshCount})`,
      );
      assert.equal(
        litBounds.box.isEmpty(),
        false,
        `${kind}@lit@t=${targetTime}: structural bounding box must be non-empty`,
      );
      assert.ok(
        Number.isFinite(litBounds.box.min.x) &&
          Number.isFinite(litBounds.box.min.y) &&
          Number.isFinite(litBounds.box.min.z) &&
          Number.isFinite(litBounds.box.max.x) &&
          Number.isFinite(litBounds.box.max.y) &&
          Number.isFinite(litBounds.box.max.z),
        `${kind}@lit@t=${targetTime}: structural bounding box extents must be finite`,
      );

      const litMinYDelta = litBounds.box.min.y - groundY;
      const litSolidHeight = litBounds.box.max.y - groundY;
      const litSpanX = litBounds.box.max.x - litBounds.box.min.x;
      const litSpanZ = litBounds.box.max.z - litBounds.box.min.z;
      const litHorizSpan = Math.max(litSpanX, litSpanZ);

      assert.ok(
        Math.abs(litMinYDelta) <= FLUSH_GROUND_TOLERANCE,
        `${kind}@lit@t=${targetTime}: spire plinth must seat strictly flush on ground (minY - ${groundY} = ${litMinYDelta.toFixed(6)}, required in [-0.002, 0.002])`,
      );
      assert.ok(
        litSolidHeight >= 4.3 && litSolidHeight <= 5.8,
        `${kind}@lit@t=${targetTime}: solid height must be in [4.30, 5.80] (maxY - ${groundY} = ${litSolidHeight.toFixed(4)})`,
      );
      assert.ok(
        litHorizSpan >= 2.2 && litHorizSpan <= 4.0,
        `${kind}@lit@t=${targetTime}: horizontal span must be in [2.20, 4.00] (spanX=${litSpanX.toFixed(4)}, spanZ=${litSpanZ.toFixed(4)})`,
      );
      assert.ok(
        Number.isFinite(litSpanX) &&
          Number.isFinite(litSpanZ) &&
          litSpanX > 1.2 &&
          litSpanZ > 1.2 &&
          litSpanX <= 4.0 &&
          litSpanZ <= 4.0,
        `${kind}@lit@t=${targetTime}: both horizontal axes must stay finite, monumental scale (> 1.2), and <= 4.00 (spanX=${litSpanX.toFixed(4)}, spanZ=${litSpanZ.toFixed(4)})`,
      );

      const litCraft = assertCraftStandards(
        view.group,
        `grounding(${kind}@lit@t=${targetTime})`,
      );
      assert.ok(
        litCraft.visibleTriangles >= MIN_SPIRE_TRIS,
        `${kind}@lit@t=${targetTime}: single mounted spire visible triangles must be >= ${MIN_SPIRE_TRIS} (got ${litCraft.visibleTriangles})`,
      );
      assertAllTransformsFinite(view.group, `grounding(${kind}@lit@t=${targetTime})`);
    }
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 4. `solar_lantern_spire` & `glacial_bell_shrine` Live Animations (t = 0.2 -> 1.4)
// ----------------------------------------------------------------------------

test('solar_lantern_spire animates rotating sun-core flame & warm gold embers + advances flame shader uTime (posDelta + rotDelta + shaderTimeDelta > 0.25, <= 1.77 HDR), and glacial_bell_shrine animates swinging crystalline cathedral bell & frost clapper + advances cold mist ring shader uTime (rotDelta + shaderTimeDelta > 0.25, <= 1.77 HDR)', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(40.0, groundY, 0.0);

  // Part A: solar_lantern_spire (rotating sun-core flame + warm gold embers + flame shader uTime)
  {
    const id = 'anim-solar-spire';
    const view = new CelestialSpiresView();
    view.syncSpires([
      makeSpire(id, 'solar_lantern_spire', 0, groundY, 0, {
        lit: true,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'solar_lantern_spire@t=0.2');
    assert.ok(
      view.getLitFactor(id) > 0.95,
      `lit solar_lantern_spire must start with lit factor > 0.95 (got ${view.getLitFactor(id).toFixed(4)})`,
    );
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_SOLAR_SPIRE_HDR + HDR_EPS,
      `solar_lantern_spire@t=0.2 peak HDR must stay <= ${MAX_SOLAR_SPIRE_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `solar_lantern_spire must expose >= 1 visible flame shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_SOLAR_SPIRE_HDR + HDR_EPS,
        `solar_lantern_spire@step-${step} peak HDR must stay <= ${MAX_SOLAR_SPIRE_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `solar_lantern_spire@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'solar_lantern_spire shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `solar_lantern_spire flame shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const posDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accPosDelta, 0);
    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);
    assert.ok(
      posDelta + rotDelta > 0.01,
      `solar_lantern_spire rotating sun-core flame & warm gold embers must animate live across t = 0.2 -> 1.4 (posDelta=${posDelta.toFixed(5)}, rotDelta=${rotDelta.toFixed(5)})`,
    );
    assert.ok(
      posDelta + rotDelta + shaderTimeDelta > 0.25,
      `solar_lantern_spire posDelta + rotDelta + shaderTimeDelta must exceed 0.25 (posDelta=${posDelta.toFixed(5)}, rotDelta=${rotDelta.toFixed(5)}, shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'solar_lantern_spire@t=1.4');
    view.dispose();
  }

  // Part B: glacial_bell_shrine (swinging crystalline cathedral bell + frost clapper + cold mist ring shader uTime)
  {
    const id = 'anim-glacial-shrine';
    const view = new CelestialSpiresView();
    view.syncSpires([
      makeSpire(id, 'glacial_bell_shrine', 0, groundY, 0, {
        lit: true,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'glacial_bell_shrine@t=0.2');
    assert.ok(
      view.getLitFactor(id) > 0.95,
      `lit glacial_bell_shrine must start with lit factor > 0.95 (got ${view.getLitFactor(id).toFixed(4)})`,
    );
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_GLACIAL_SHRINE_HDR + HDR_EPS,
      `glacial_bell_shrine@t=0.2 peak HDR must stay <= ${MAX_GLACIAL_SHRINE_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `glacial_bell_shrine must expose >= 1 visible cold mist ring shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_GLACIAL_SHRINE_HDR + HDR_EPS,
        `glacial_bell_shrine@step-${step} peak HDR must stay <= ${MAX_GLACIAL_SHRINE_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `glacial_bell_shrine@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'glacial_bell_shrine shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `glacial_bell_shrine cold mist ring shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);
    assert.ok(
      rotDelta > 0.01,
      `glacial_bell_shrine swinging crystalline cathedral bell & frost clapper must animate live across t = 0.2 -> 1.4 (rotDelta=${rotDelta.toFixed(5)} rad)`,
    );
    assert.ok(
      rotDelta + shaderTimeDelta > 0.25,
      `glacial_bell_shrine rotDelta + shaderTimeDelta must exceed 0.25 (rotDelta=${rotDelta.toFixed(5)}, shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'glacial_bell_shrine@t=1.4');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 5. `tempest_beacon_minaret` & `nightlord_eclipse_belfry` Live Articulation (t = 0.2 -> 1.4)
// ----------------------------------------------------------------------------

test('tempest_beacon_minaret animates rotating triple-ring magnetic compass crown & offset storm-vanes + advances storm wisp shader uTime (rotDelta + shaderTimeDelta > 0.35, <= 1.77 HDR), and nightlord_eclipse_belfry animates swaying dark-bronze eclipse bell, rotating golden crescent corona & orbiting obsidian shards + advances inner mist veil shader uTime (rotDelta + shaderTimeDelta > 0.25, <= 1.79 HDR)', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(40.0, groundY, 0.0);

  // Part A: tempest_beacon_minaret
  {
    const id = 'anim-tempest-minaret';
    const view = new CelestialSpiresView();
    view.syncSpires([
      makeSpire(id, 'tempest_beacon_minaret', 0, groundY, 0, {
        lit: true,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'tempest_beacon_minaret@t=0.2');
    assert.ok(
      view.getLitFactor(id) > 0.95,
      `lit tempest_beacon_minaret must start with lit factor > 0.95 (got ${view.getLitFactor(id).toFixed(4)})`,
    );
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_TEMPEST_MINARET_HDR + HDR_EPS,
      `tempest_beacon_minaret@t=0.2 peak HDR must stay <= ${MAX_TEMPEST_MINARET_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `tempest_beacon_minaret must expose >= 1 visible storm wisp shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_TEMPEST_MINARET_HDR + HDR_EPS,
        `tempest_beacon_minaret@step-${step} peak HDR must stay <= ${MAX_TEMPEST_MINARET_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `tempest_beacon_minaret@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'tempest_beacon_minaret shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `tempest_beacon_minaret storm wisp shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);
    assert.ok(
      rotDelta > 0.02,
      `tempest_beacon_minaret rotating triple-ring magnetic compass crown & offset storm-vanes must animate live across t = 0.2 -> 1.4 (rotDelta=${rotDelta.toFixed(5)} rad)`,
    );
    assert.ok(
      rotDelta + shaderTimeDelta > 0.35,
      `tempest_beacon_minaret rotDelta + shaderTimeDelta must exceed 0.35 (rotDelta=${rotDelta.toFixed(5)}, shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'tempest_beacon_minaret@t=1.4');
    view.dispose();
  }

  // Part B: nightlord_eclipse_belfry
  {
    const id = 'anim-nightlord-belfry';
    const view = new CelestialSpiresView();
    view.syncSpires([
      makeSpire(id, 'nightlord_eclipse_belfry', 0, groundY, 0, {
        lit: true,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'nightlord_eclipse_belfry@t=0.2');
    assert.ok(
      view.getLitFactor(id) > 0.95,
      `lit nightlord_eclipse_belfry must start with lit factor > 0.95 (got ${view.getLitFactor(id).toFixed(4)})`,
    );
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_NIGHTLORD_BELFRY_HDR + HDR_EPS,
      `nightlord_eclipse_belfry@t=0.2 peak HDR must stay <= ${MAX_NIGHTLORD_BELFRY_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `nightlord_eclipse_belfry must expose >= 1 visible inner mist veil shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_NIGHTLORD_BELFRY_HDR + HDR_EPS,
        `nightlord_eclipse_belfry@step-${step} peak HDR must stay <= ${MAX_NIGHTLORD_BELFRY_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `nightlord_eclipse_belfry@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'nightlord_eclipse_belfry shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `nightlord_eclipse_belfry inner mist veil shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);
    assert.ok(
      rotDelta > 0.01,
      `nightlord_eclipse_belfry swaying dark-bronze eclipse bell, rotating golden crescent corona & orbiting obsidian shards must animate live across t = 0.2 -> 1.4 (rotDelta=${rotDelta.toFixed(5)} rad)`,
    );
    assert.ok(
      rotDelta + shaderTimeDelta > 0.25,
      `nightlord_eclipse_belfry rotDelta + shaderTimeDelta must exceed 0.25 (rotDelta=${rotDelta.toFixed(5)}, shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'nightlord_eclipse_belfry@t=1.4');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 6. Lit vs Unlit Visual Distinction, Smooth `setSpireLit` Ramp, `active` Alias & `<= 16m` Proximity Boost (`camPos`)
// ----------------------------------------------------------------------------

test('CelestialSpiresView smoothly ramps getLitFactor monotonically over 20 frames via setSpireLit(id, true) with lit vs unlit HDR brightening (litHdrSum > unlitHdrSum, peak HDR <= 1.805) across all 4 kinds, supports active: true alias on setSpire/syncSpires, and boosts lit factor via camPos proximity (FAR (40,64,0) < 0.05 -> CLOSE (2,64,0) > 0.65 within 16.0m)', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(40.0, groundY, 0.0);
  const closeCam = new THREE.Vector3(2.0, groundY, 0.0);

  // Part A: Smooth monotonic 20-frame setSpireLit(id, true) ramp without snap + HDR brightening
  {
    const id = 'spire-ramp-solar';
    const view = new CelestialSpiresView();
    view.syncSpires([
      makeSpire(id, 'solar_lantern_spire', 0, groundY, 0, {
        lit: false,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.1, farCam);

    const unlitFactor = view.getLitFactor(id);
    assert.ok(
      unlitFactor < 0.05,
      `initial snapped unlit getLitFactor(${id}) must be < 0.05 (got ${unlitFactor.toFixed(5)})`,
    );
    const unlitSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      unlitSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `unlit spire peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${unlitSnap.hdrPeakChannel.toFixed(4)})`,
    );

    // Enable lit state via setSpireLit(id, true) WITHOUT snap and tick 20 frames
    assert.equal(
      view.setSpireLit(id, true),
      true,
      `setSpireLit(${id}, true) must return true for a mounted spire`,
    );

    let prevFactor = view.getLitFactor(id);
    let sawIntermediate = false;
    const rampFrames = 20;
    const rampDt = 1 / 30;
    for (let frame = 1; frame <= rampFrames; frame++) {
      view.update(rampDt, 0.1 + frame * rampDt, farCam);
      const curFactor = view.getLitFactor(id);
      assert.ok(
        Number.isFinite(curFactor) && curFactor >= 0 && curFactor <= 1,
        `frame ${frame}: getLitFactor must stay finite in [0, 1] (got ${curFactor})`,
      );
      assert.ok(
        curFactor >= prevFactor - 1e-6,
        `frame ${frame}: spire lit ramp must be monotonically non-decreasing (${prevFactor.toFixed(5)} -> ${curFactor.toFixed(5)})`,
      );
      if (frame === 1) {
        assert.ok(
          curFactor > 0.0 && curFactor < 0.95,
          `frame 1: setSpireLit without snap must ramp smoothly instead of teleporting to 1.0 (got ${curFactor.toFixed(5)})`,
        );
      }
      if (curFactor > 0.05 && curFactor < 0.95) {
        sawIntermediate = true;
      }

      const snap = captureVisibleSnapshot(view.group);
      assert.ok(
        snap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `frame ${frame}: spire lit ramp peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `spire-ramp-frame-${frame}`);
      prevFactor = curFactor;
    }

    assert.equal(
      sawIntermediate,
      true,
      'smooth setSpireLit(id, true) ramp must pass through intermediate values in (0.05, 0.95)',
    );
    assert.ok(
      prevFactor > unlitFactor + 0.25,
      `after ${rampFrames} frames, getLitFactor must ramp upward substantially toward 1 (${unlitFactor.toFixed(5)} -> ${prevFactor.toFixed(5)})`,
    );

    // Continue ticking to settle near 1.0 and confirm lit HDR brightening
    for (let frame = rampFrames + 1; frame <= 60; frame++) {
      view.update(rampDt, 0.1 + frame * rampDt, farCam);
      const curFactor = view.getLitFactor(id);
      assert.ok(
        curFactor >= prevFactor - 1e-6 && curFactor <= 1,
        `settle frame ${frame}: getLitFactor must stay monotonic in [0, 1] (${prevFactor.toFixed(5)} -> ${curFactor.toFixed(5)})`,
      );
      prevFactor = curFactor;
    }
    assert.ok(
      prevFactor > 0.85,
      `settled spire lit factor must approach 1.0 (got ${prevFactor.toFixed(5)})`,
    );

    const litSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      litSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `lit spire peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${litSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      litSnap.hdrBrightnessSum > unlitSnap.hdrBrightnessSum,
      `lit solar_lantern_spire must brighten HDR over unlit (unlitHdr=${unlitSnap.hdrBrightnessSum.toFixed(4)}, litHdr=${litSnap.hdrBrightnessSum.toFixed(4)})`,
    );
    assertCraftStandards(view.group, 'spire-ramp-lit');
    view.dispose();
  }

  // Part B: Phase-matched unlit vs lit HDR brightening across all 4 spire kinds
  for (const kind of EXPECTED_KINDS) {
    const unlitView = new CelestialSpiresView();
    unlitView.syncSpires([
      makeSpire(`cmp-unlit-${kind}`, kind, 0, groundY, 0, {
        lit: false,
        snapActive: true,
      }),
    ]);
    unlitView.update(1 / 60, 1.0, farCam);
    const unlitSnap = captureVisibleSnapshot(unlitView.group);
    assert.ok(
      unlitSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `${kind}@unlit peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${unlitSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertCraftStandards(unlitView.group, `${kind}@unlit`);
    unlitView.dispose();

    const litView = new CelestialSpiresView();
    litView.syncSpires([
      makeSpire(`cmp-lit-${kind}`, kind, 0, groundY, 0, {
        lit: true,
        snapActive: true,
      }),
    ]);
    litView.update(1 / 60, 1.0, farCam);
    const litSnap = captureVisibleSnapshot(litView.group);
    assert.ok(
      litSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `${kind}@lit peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${litSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertCraftStandards(litView.group, `${kind}@lit`);
    litView.dispose();

    assert.ok(
      litSnap.hdrBrightnessSum > unlitSnap.hdrBrightnessSum,
      `${kind}: lit spire HDR sum must strictly exceed unlit while staying <= ${MAX_HDR_UNIFORM} (unlit=${unlitSnap.hdrBrightnessSum.toFixed(4)}, lit=${litSnap.hdrBrightnessSum.toFixed(4)})`,
    );
  }

  // Part C: `active: true` alias on both setSpire and syncSpires
  {
    const view = new CelestialSpiresView();
    const placedOk = view.setSpire(
      makeSpire('alias-active-setspire', 'solar_lantern_spire', -16, groundY, 0, {
        active: true,
        snapActive: true,
      }),
    );
    assert.equal(placedOk, true, 'setSpire with active: true alias must mount cleanly');
    view.update(1 / 60, 0.5, farCam);
    assert.ok(
      view.getLitFactor('alias-active-setspire') > 0.95,
      `setSpire({ active: true, snapActive: true }) must raise lit factor > 0.95 (got ${view.getLitFactor('alias-active-setspire').toFixed(5)})`,
    );

    view.syncSpires(
      [
        makeSpire('alias-active-sync', 'tempest_beacon_minaret', 16, groundY, 0, {
          active: true,
          snapActive: true,
        }),
        makeSpire('alias-inactive-sync', 'glacial_bell_shrine', -16, groundY, 0, {
          active: false,
          snapActive: true,
        }),
      ],
      1 / 60,
      0.6,
      farCam,
    );
    assert.ok(
      view.getLitFactor('alias-active-sync') > 0.95,
      `syncSpires({ active: true, snapActive: true }) must raise lit factor > 0.95 (got ${view.getLitFactor('alias-active-sync').toFixed(5)})`,
    );
    assert.ok(
      view.getLitFactor('alias-inactive-sync') < 0.05,
      `syncSpires({ active: false, snapActive: true }) must keep spire unlit < 0.05 (got ${view.getLitFactor('alias-inactive-sync').toFixed(5)})`,
    );
    view.dispose();
  }

  // Part D: camPos proximity boost (FAR (40, 64, 0) holds < 0.05 -> CLOSE (2, 64, 0) raises > 0.65 within 16.0m)
  {
    const id = 'spire-prox-solar';
    const view = new CelestialSpiresView();
    view.syncSpires([
      makeSpire(id, 'solar_lantern_spire', 0, groundY, 0, {
        lit: false,
        snapActive: true,
      }),
    ]);

    // Camera FAR at (40, 64, 0) — outside CELESTIAL_SPIRE_PROXIMITY_RADIUS === 16.0m
    for (let tick = 1; tick <= 20; tick++) {
      view.update(1 / 30, tick * (1 / 30), farCam);
      const snap = captureVisibleSnapshot(view.group);
      assert.ok(
        snap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `proximity@FAR tick ${tick} peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
    }
    const farFactor = view.getLitFactor(id);
    assert.ok(
      farFactor < 0.05,
      `camPos FAR (40, 64, 0) > 16.0m must keep getLitFactor < 0.05 (got ${farFactor.toFixed(5)})`,
    );

    // Camera CLOSE at (2, 64, 0) — well inside CELESTIAL_SPIRE_PROXIMITY_RADIUS === 16.0m
    let prevFactor = farFactor;
    let sawIntermediate = false;
    for (let tick = 1; tick <= 60; tick++) {
      // Alternate Vector3 and plain { x, y, z } literal to verify both accepted camPos shapes
      const camArg = tick % 2 === 0 ? { x: 2.0, y: groundY, z: 0.0 } : closeCam;
      view.update(1 / 30, 1.0 + tick * (1 / 30), camArg);
      const curFactor = view.getLitFactor(id);
      assert.ok(
        Number.isFinite(curFactor) && curFactor >= 0 && curFactor <= 1,
        `proximity@CLOSE tick ${tick}: getLitFactor must stay finite in [0, 1] (got ${curFactor})`,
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
      `camPos CLOSE (2, 64, 0) within 16.0m must smoothly raise getLitFactor > 0.65 (got ${prevFactor.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'proximity@CLOSE');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 7. 8-Slot Pooling Capacity, `isWorldPropPoolVisible()`, `setSpire`/`syncSpires`/`removeSpire`/`clear` Lifecycle
// ----------------------------------------------------------------------------

test('CelestialSpiresView allocates an 8-slot pool by default, reports isWorldPropPoolVisible() accurately, mounts 8 simultaneous spires via setSpire, returns false on a 9th, handles syncSpires upserts/kind-swaps/drops, removeSpire & setSpireLit return codes, and clear()', () => {
  const scene = new THREE.Scene();
  const view = new CelestialSpiresView(scene);
  const farCam = new THREE.Vector3(80, 64, 80);

  assert.equal(
    view.maxSlots,
    8,
    `default CelestialSpiresView pool size must be 8 (got ${view.maxSlots})`,
  );
  assert.equal(
    view.isWorldPropPoolVisible(),
    false,
    'fresh empty CelestialSpiresView must report isWorldPropPoolVisible() === false',
  );
  assert.equal(
    view.getActiveCount(),
    0,
    'fresh CelestialSpiresView must start with getActiveCount() === 0',
  );
  assert.equal(
    view.activeCount(),
    0,
    'fresh CelestialSpiresView must start with activeCount() === 0',
  );
  assert.deepEqual(
    [...view.getActiveIds()],
    [],
    'fresh CelestialSpiresView must start with empty getActiveIds()',
  );
  assert.equal(
    view.getLitFactor('missing-spire'),
    0,
    'getLitFactor for unknown id must safely return 0',
  );
  assert.equal(
    view.setSpireLit('missing-spire', true),
    false,
    'setSpireLit for unknown id must safely return false',
  );
  assert.equal(
    view.removeSpire('missing-spire'),
    false,
    'removeSpire for unknown id must safely return false',
  );

  // Mount 8 simultaneous spires via setSpire filling the full default pool
  const eightSpires: CelestialSpireSlot[] = [];
  const fullPoolIds: string[] = [];
  for (let i = 0; i < 8; i++) {
    const id = `pool-spire-${String(i).padStart(2, '0')}`;
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    fullPoolIds.push(id);
    const entry = makeSpire(id, kind, (i % 4) * 18 - 27, 64.0, Math.floor(i / 4) * 18 - 9, {
      lit: i % 2 === 0,
      snapActive: true,
    });
    eightSpires.push(entry);
    assert.equal(
      view.setSpire(entry),
      true,
      `setSpire(${id}) must return true while pool has capacity`,
    );
  }
  view.update(1 / 60, 0.5, farCam);

  assert.equal(
    view.isWorldPropPoolVisible(),
    true,
    'populated CelestialSpiresView must report isWorldPropPoolVisible() === true',
  );
  assert.equal(view.getActiveCount(), 8, 'mounting 8 spires must set getActiveCount() === 8');
  assert.equal(view.activeCount(), 8, 'mounting 8 spires must set activeCount() === 8');
  assert.equal(
    view.getActiveCount(),
    view.activeCount(),
    'getActiveCount() must strictly equal activeCount()',
  );
  assert.equal(view.getActiveIds().length, 8, 'getActiveIds().length must be 8');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [...fullPoolIds].sort(),
    'getActiveIds() must contain all 8 mounted spire IDs',
  );
  assertAllTransformsFinite(view.group, '8-slot-full-pool');

  // 9th spire beyond 8-slot capacity must cleanly return false without throwing
  const overflowSpire = makeSpire(
    'pool-spire-overflow-09',
    'nightlord_eclipse_belfry',
    120,
    64,
    120,
    {
      lit: true,
      snapActive: true,
    },
  );
  let overflowResult = true;
  assert.doesNotThrow(() => {
    overflowResult = view.setSpire(overflowSpire);
  }, 'mounting a 9th spire beyond 8-slot capacity must not throw');
  assert.equal(overflowResult, false, '9th spire via setSpire must cleanly return false');
  view.update(1 / 60, 0.6, farCam);
  assert.equal(view.getActiveCount(), 8, '9th spire must not inflate getActiveCount() beyond 8');
  assert.equal(view.activeCount(), 8, '9th spire must not inflate activeCount() beyond 8');
  assert.equal(
    view.getActiveIds().length,
    8,
    '9th spire must not expand getActiveIds() beyond 8',
  );
  assert.equal(
    view.getActiveIds().includes('pool-spire-overflow-09'),
    false,
    '9th overflow spire must not be inserted into active IDs',
  );

  // Updating an existing mounted spire while pool is full must succeed via setSpire and place alias
  assert.equal(
    view.setSpire({ ...eightSpires[0], yaw: 1.25 }),
    true,
    'upserting an existing spire ID via setSpire when pool is full must return true',
  );
  assert.equal(
    view.place({ ...eightSpires[1], yaw: -1.1 }),
    true,
    'upserting an existing spire ID via place alias when pool is full must return true',
  );
  assert.equal(view.getActiveCount(), 8, 'in-place upsert must preserve getActiveCount() === 8');
  assert.equal(view.activeCount(), 8, 'in-place upsert must preserve activeCount() === 8');

  // removeSpire return codes & hiding
  const beforeRemoveVisible = captureVisibleSnapshot(view.group).visibleMeshCount;
  assert.equal(
    view.removeSpire(eightSpires[0].id),
    true,
    'removeSpire must return true for a mounted spire ID',
  );
  assert.equal(view.getActiveCount(), 7, 'removeSpire must decrement getActiveCount() to 7');
  assert.equal(view.activeCount(), 7, 'removeSpire must decrement activeCount() to 7');
  assert.equal(
    view.isWorldPropPoolVisible(),
    true,
    'isWorldPropPoolVisible() must remain true while 7 spires remain mounted',
  );
  assert.equal(
    view.getActiveIds().includes(eightSpires[0].id),
    false,
    'removed spire ID must be excluded from getActiveIds()',
  );
  assert.ok(
    captureVisibleSnapshot(view.group).visibleMeshCount < beforeRemoveVisible,
    'removeSpire must hide meshes of the removed slot',
  );
  assert.equal(
    view.removeSpire(eightSpires[0].id),
    false,
    'second removeSpire on already-removed ID must return false',
  );

  // clear() resets counts to 0, empties getActiveIds(), hides all meshes, and sets isWorldPropPoolVisible() === false
  view.clear();
  assert.equal(view.getActiveCount(), 0, 'clear() must reset getActiveCount() to 0');
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  assert.equal(
    view.isWorldPropPoolVisible(),
    false,
    'clear() must set isWorldPropPoolVisible() === false',
  );
  assert.deepEqual([...view.getActiveIds()], [], 'clear() must empty getActiveIds()');
  assert.equal(
    captureVisibleSnapshot(view.group).visibleMeshCount,
    0,
    'clear() must hide all celestial spire meshes',
  );

  // syncSpires upserts, kind-swaps & drops (hiding dropped slots)
  const fourSpires = makeAllFourSpires(64.0, { lit: true, snapActive: true });
  view.syncSpires(fourSpires, 1 / 60, 0.7, farCam);
  assert.equal(
    view.getActiveCount(),
    4,
    'syncSpires with 4 entries must set getActiveCount() === 4',
  );
  assert.equal(view.activeCount(), 4, 'syncSpires with 4 entries must set activeCount() === 4');
  assert.equal(
    view.isWorldPropPoolVisible(),
    true,
    'syncSpires with 4 entries must set isWorldPropPoolVisible() === true',
  );
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    fourSpires.map((s) => s.id).sort(),
    'getActiveIds() must match all 4 mounted spires',
  );
  const snapFour = captureVisibleSnapshot(view.group);
  assert.ok(snapFour.visibleMeshCount >= 16, 'all 4 mounted spires must be visible');

  // Upsert coords/yaw/scale and kind-swap spire-solar-1 -> glacial_bell_shrine
  const swappedSpires: CelestialSpireSlot[] = [
    makeSpire(fourSpires[0].id, 'glacial_bell_shrine', -22, 64.0, -14, {
      yaw: 0.9,
      scale: 1.05,
      lit: true,
      snapActive: true,
    }),
    fourSpires[1],
    fourSpires[2],
    fourSpires[3],
  ];
  view.syncSpires(swappedSpires, 1 / 60, 0.8, farCam);
  assert.equal(view.getActiveCount(), 4, 'upserts & kind-swaps must keep getActiveCount() === 4');
  assert.equal(view.activeCount(), 4, 'upserts & kind-swaps must keep activeCount() === 4');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    fourSpires.map((s) => s.id).sort(),
    'kind-swap on existing slot must keep active IDs intact',
  );
  assertAllTransformsFinite(view.group, 'upsert-and-kind-swap');

  // setSpireLit return codes (including snap flag)
  assert.equal(
    view.setSpireLit(fourSpires[0].id, false, true),
    true,
    'setSpireLit must return true for an active spire ID',
  );
  view.update(1 / 60, 0.82, farCam);
  assert.ok(
    view.getLitFactor(fourSpires[0].id) < 0.05,
    'setSpireLit(id, false, true) must snap lit factor to unlit (< 0.05)',
  );
  assert.equal(
    view.setSpireLit(fourSpires[0].id, true, true),
    true,
    'setSpireLit(id, true, true) must return true for an active spire ID',
  );
  view.update(1 / 60, 0.84, farCam);
  assert.ok(
    view.getLitFactor(fourSpires[0].id) > 0.95,
    'setSpireLit(id, true, true) must snap lit factor to lit (> 0.95)',
  );
  assert.equal(
    view.setSpireLit('non-existent-spire-id', true),
    false,
    'setSpireLit must return false for a missing spire ID',
  );

  // Drop 2 spires via syncSpires -> dropped slots must be hidden and excluded from getActiveIds()
  view.syncSpires([swappedSpires[0], swappedSpires[2]], 1 / 60, 0.9, farCam);
  assert.equal(
    view.getActiveCount(),
    2,
    'syncSpires dropping 2 entries must set getActiveCount() === 2',
  );
  assert.equal(
    view.activeCount(),
    2,
    'syncSpires dropping 2 entries must set activeCount() === 2',
  );
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [swappedSpires[0].id, swappedSpires[2].id].sort(),
    'getActiveIds() must reflect the 2 remaining spires',
  );
  const snapTwo = captureVisibleSnapshot(view.group);
  assert.ok(
    snapTwo.visibleMeshCount < snapFour.visibleMeshCount,
    `dropped spire slots must be hidden (${snapTwo.visibleMeshCount} < ${snapFour.visibleMeshCount})`,
  );
  assert.equal(
    view.setSpireLit(fourSpires[1].id, true),
    false,
    'setSpireLit must return false for a dropped spire ID',
  );
  assert.equal(
    view.removeSpire(fourSpires[1].id),
    false,
    'removeSpire must return false for a dropped spire ID',
  );

  // syncSpires with 9 entries must cleanly cap at 8 without throwing
  assert.doesNotThrow(
    () => view.syncSpires([...eightSpires, overflowSpire], 1 / 60, 1.0, farCam),
    'syncSpires with 9 entries beyond 8-slot capacity must not throw',
  );
  assert.equal(view.getActiveCount(), 8, 'syncSpires must cap getActiveCount() at 8');
  assert.equal(view.activeCount(), 8, 'syncSpires must cap activeCount() at 8');
  assert.equal(
    view.isWorldPropPoolVisible(),
    true,
    'syncSpires with active entries must set isWorldPropPoolVisible() === true',
  );
  assert.equal(
    view.getActiveIds().includes('pool-spire-overflow-09'),
    false,
    'syncSpires must ignore 9th overflow spire',
  );

  // Final clear() resets to 0, hides all meshes, and sets isWorldPropPoolVisible() === false
  view.clear();
  assert.equal(view.getActiveCount(), 0, 'clear() must reset getActiveCount() to 0');
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  assert.equal(
    view.isWorldPropPoolVisible(),
    false,
    'clear() must set isWorldPropPoolVisible() === false',
  );
  assert.equal(
    captureVisibleSnapshot(view.group).visibleMeshCount,
    0,
    'clear() must hide all celestial spire meshes',
  );

  view.dispose();
});

// ----------------------------------------------------------------------------
// 8. 120-Frame Performance Budget, Full NaN/Infinity Sanitization (Zero Non-Finite Matrix Entries!) & Idempotent dispose()
// ----------------------------------------------------------------------------

test('CelestialSpiresView meets 120-frame budget across 8 lit spires (< 300ms), sanitizes NaN/Infinity/negative/huge bad inputs & unknown kind with 0 non-finite matrixWorld entries and clean recovery, and disposes idempotently with isWorldPropPoolVisible() === false', () => {
  const scene = new THREE.Scene();
  const view = new CelestialSpiresView(scene);
  const camPos = new THREE.Vector3(0, 64, 0);

  const eightSpires = makeEightSpires(64.0);
  view.syncSpires(eightSpires, 1 / 60, 1.0, camPos);
  assert.equal(view.getActiveCount(), 8, 'all 8 benchmark spires must be active');
  assert.equal(view.activeCount(), 8, 'all 8 benchmark spires must be active (activeCount)');

  // Warm up 5 frames
  for (let i = 0; i < 5; i++) {
    camPos.set(Math.sin(i) * 24, 64, Math.cos(i) * 24);
    view.update(1 / 60, 1.0 + i * (1 / 60), camPos);
  }

  // 120-frame zero-hitch budget across 8 lit celestial spires
  const t0 = performance.now();
  for (let frame = 0; frame < 120; frame++) {
    const t = 2.0 + frame * (1 / 60);
    camPos.set(Math.sin(t) * 26, 64, Math.cos(t) * 24);
    view.update(1 / 60, t, camPos);
  }
  const elapsedMs = performance.now() - t0;
  assert.ok(
    elapsedMs < 300,
    `120-frame CelestialSpiresView budget (8 lit spires) exceeded: total=${elapsedMs.toFixed(2)}ms (limit < 300ms)`,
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
    for (const spire of eightSpires) {
      const lf = view.getLitFactor(spire.id);
      assert.ok(
        Number.isFinite(lf) && lf >= 0 && lf <= 1,
        `bad update #${i}: getLitFactor(${spire.id}) must remain finite in [0, 1] (got ${lf})`,
      );
    }
  }

  // Batch 1 & Batch 2 (<= 8 entries each so every bad input including unknown kind hits the 8-slot pool)
  const badCamPos = new THREE.Vector3(
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  );
  const badBatches: CelestialSpireSlot[][] = [
    [
      makeSpire(
        'bad-coords',
        'solar_lantern_spire',
        Number.NaN,
        Number.POSITIVE_INFINITY,
        Number.NEGATIVE_INFINITY,
      ),
      makeSpire('bad-yaw-scale', 'glacial_bell_shrine', 0, 64, 0, {
        yaw: Number.NaN,
        scale: Number.POSITIVE_INFINITY,
      }),
      makeSpire('bad-scale-neg', 'tempest_beacon_minaret', 0, 64, 0, {
        yaw: Number.POSITIVE_INFINITY,
        scale: -3.5,
      }),
      makeSpire('bad-scale-zero', 'nightlord_eclipse_belfry', 0, 64, 0, { scale: 0 }),
      makeSpire('bad-scale-huge', 'nightlord_eclipse_belfry', 0, 64, 0, { scale: 1e9 }),
      makeSpire('bad-blend-nan', 'solar_lantern_spire', 0, 64, 0, {
        activeBlend: Number.NaN,
        snapActive: true,
      } as unknown as Partial<CelestialSpireSlot>),
      makeSpire('bad-blend-inf', 'glacial_bell_shrine', 0, 64, 0, {
        activeBlend: Number.POSITIVE_INFINITY,
        snapActive: true,
      } as unknown as Partial<CelestialSpireSlot>),
      makeSpire(
        'bad-kind',
        'unknown_celestial_spire' as unknown as CelestialSpireKind,
        0,
        64,
        0,
      ),
    ],
    [
      makeSpire('bad-blend-neginf', 'tempest_beacon_minaret', 0, 64, 0, {
        activeBlend: Number.NEGATIVE_INFINITY,
        snapActive: true,
      } as unknown as Partial<CelestialSpireSlot>),
      makeSpire('bad-blend-neg', 'nightlord_eclipse_belfry', 0, 64, 0, {
        activeBlend: -4.2,
        snapActive: true,
      } as unknown as Partial<CelestialSpireSlot>),
      makeSpire('bad-blend-huge', 'glacial_bell_shrine', 0, 64, 0, {
        activeBlend: 1e6,
        snapActive: true,
      } as unknown as Partial<CelestialSpireSlot>),
      makeSpire(
        'bad-kind-2',
        'invalid_eclipse_belfry' as unknown as CelestialSpireKind,
        Number.NaN,
        Number.NaN,
        Number.NaN,
      ),
    ],
  ];

  for (let bIdx = 0; bIdx < badBatches.length; bIdx++) {
    const batch = badBatches[bIdx];
    assert.doesNotThrow(
      () => view.syncSpires(batch, Number.NaN, Number.POSITIVE_INFINITY, badCamPos),
      `syncSpires bad batch #${bIdx} (coords/yaw/scale/activeBlend/unknown kind) must not throw`,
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
  view.syncSpires(eightSpires, 1 / 60, 6.0, camPos);
  assert.equal(
    view.getActiveCount(),
    8,
    'view must recover cleanly to 8 active spires after NaN/bad inputs',
  );
  assert.equal(
    view.activeCount(),
    8,
    'activeCount() must recover cleanly to 8 after NaN/bad inputs',
  );
  assert.equal(
    view.isWorldPropPoolVisible(),
    true,
    'isWorldPropPoolVisible() must recover cleanly to true after NaN/bad inputs',
  );
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    eightSpires.map((s) => s.id).sort(),
    'getActiveIds() must recover cleanly after bad inputs',
  );
  assertAllTransformsFinite(view.group, 'post-NaN recovery');
  assertCraftStandards(view.group, 'post-NaN recovery');

  // clear() & idempotent dispose()
  view.clear();
  assert.equal(view.getActiveCount(), 0, 'clear() before dispose() must reset getActiveCount() to 0');
  assert.equal(view.activeCount(), 0, 'clear() before dispose() must reset activeCount() to 0');
  assert.equal(
    view.isWorldPropPoolVisible(),
    false,
    'clear() before dispose() must set isWorldPropPoolVisible() === false',
  );
  assert.equal(view.group.parent, scene, 'group must remain attached to scene before dispose()');

  view.dispose();
  assert.equal(view.group.parent, null, 'dispose() must detach group from parent scene');
  assert.equal(view.getActiveCount(), 0, 'getActiveCount() after dispose() must be 0');
  assert.equal(view.activeCount(), 0, 'activeCount() after dispose() must be 0');
  assert.equal(
    view.isWorldPropPoolVisible(),
    false,
    'isWorldPropPoolVisible() after dispose() must be false',
  );
  assert.deepEqual([...view.getActiveIds()], [], 'getActiveIds() after dispose() must be empty');
  assert.doesNotThrow(() => view.dispose(), 'second dispose() must be idempotent');

  // Post-dispose calls must be safe no-ops keeping counts === 0 and isWorldPropPoolVisible() === false
  assert.doesNotThrow(() => view.clear(), 'clear() after dispose() must be a safe no-op');
  assert.equal(
    view.setSpire(eightSpires[0]),
    false,
    'setSpire() after dispose() must safely return false',
  );
  assert.equal(
    view.place(eightSpires[0]),
    false,
    'place() after dispose() must safely return false',
  );
  assert.equal(
    view.removeSpire(eightSpires[0].id),
    false,
    'removeSpire() after dispose() must safely return false',
  );
  assert.doesNotThrow(
    () => view.syncSpires(eightSpires, 1 / 60, 7.0, camPos),
    'syncSpires() after dispose() must be a safe no-op',
  );
  assert.equal(
    view.setSpireLit(eightSpires[0].id, true),
    false,
    'setSpireLit() after dispose() must safely return false',
  );
  assert.doesNotThrow(
    () => view.update(1 / 60, 7.1, camPos),
    'update() after dispose() must be a safe no-op',
  );
  assert.equal(
    view.getLitFactor(eightSpires[0].id),
    0,
    'getLitFactor() after dispose() must safely return 0',
  );
  assert.equal(
    view.isWorldPropPoolVisible(),
    false,
    'post-dispose calls must keep isWorldPropPoolVisible() === false',
  );
  assert.equal(view.getActiveCount(), 0, 'post-dispose calls must keep getActiveCount() === 0');
  assert.equal(view.activeCount(), 0, 'post-dispose calls must keep activeCount() === 0');
  assert.deepEqual(
    [...view.getActiveIds()],
    [],
    'post-dispose calls must keep getActiveIds() empty',
  );
  assert.equal(view.group.parent, null, 'post-dispose calls must not re-attach group to scene');
});
