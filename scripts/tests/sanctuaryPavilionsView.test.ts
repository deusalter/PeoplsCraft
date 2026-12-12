// Unit & Craft Audit tests for Sculpted 3D Sanctuary Rest Pavilions & Colonnade Gazebos
// (`SanctuaryPavilionsView` & `createSanctuaryPavilionModel`) — Milestone A38: verifies strict
// zero-BoxGeometry, zero-AdditiveBlending (NormalBlending only including every ShaderMaterial),
// sRGB-to-linear decoding (Math.pow(..., 2.2)), horizontal top-cap rim attenuation (ny * ny),
// `'ZYX'` Euler order presence, exact C37 `SANCTUARY_PAVILION_SPECS[k].auraRadiusM` parity
// (`dawn_colonnade_gazebo: 18`, `glacial_crystal_arbor: 16`, `tempest_wind_pavilion: 20`,
// `nightlord_veil_rotunda: 18`), high-craft triangle floor (`>= 4,500` tris per pavilion),
// ZERO unnamed THREE.Object3D / THREE.Mesh / THREE.Group nodes across ALL 8 pool slots
// (`slot_0`..`slot_7`) AND all 4 standalone `createSanctuaryPavilionModel(kind, { warmed })`
// builds (both warmed and sheltered), WebGL2 ShaderMaterial `color`-attribute safety
// (comment-stripped `vertexShader` check + `vertexColors === true` paired with matching
// `geometry.attributes.color`), non-null defined ShaderMaterial uniforms, clamped HDR
// (`SANCTUARY_PAVILION_MAX_HDR === 1.8`, effective `vertexColor * materialColor <= 1.85`,
// material colors, `emissive * emissiveIntensity` & shader Color uniforms `<= 1.805`, fragment
// shader `vec3(1.8)` + `min`/`clamp`), `SANCTUARY_PAVILION_PROXIMITY_RADIUS === 16.0`,
// `SANCTUARY_PAVILION_DEFAULT_POOL_SIZE === 8`, `SANCTUARY_PAVILION_TOP_CAP_MAX_LINEAR_LUMA === 0.65`,
// `SANCTUARY_PAVILION_MAX_VERT_COLOR === 0.9`, mandatory WORLD-SPACE top-cap linear luminance
// (`<= 0.655`) & max-vert-color (`<= 0.905`) audit across 3 distinct timestamps (`t = 0.0, 0.8, 1.7`)
// for all 4 warmed pavilions AND sheltered `dawn_colonnade_gazebo` with `>= 80` world-upward
// vertices per pavilion, strict flush grounding (`|minY - 64.0| <= 0.002`) & walk-in rotunda
// proportions (solid height in `[4.10, 5.60]`, horizontal span in `[3.20, 5.00]`) across BOTH
// sheltered and warmed animated frames, live animations across `t = 0.2 -> 1.4` for
// `dawn_colonnade_gazebo` (`posDelta + rotDelta + shaderTimeDelta > 0.25`, `<= 1.77` HDR),
// `glacial_crystal_arbor` (`posDelta + rotDelta + shaderTimeDelta > 0.25`, `<= 1.77` HDR),
// `tempest_wind_pavilion` (`rotDelta + shaderTimeDelta > 0.35`, `<= 1.77` HDR), and
// `nightlord_veil_rotunda` (`rotDelta + shaderTimeDelta > 0.25`, `<= 1.79` HDR), sheltered vs
// warmed HDR brightening (`warmedHdrSum > shelteredHdrSum`, peak HDR `<= 1.805`), smooth
// monotonic 20-frame `setPavilionWarmed(id, true)` ramp, `active: true` alias on
// `setPavilion`/`syncPavilions`, `camPos` proximity boost (FAR `(40, 64, 0)` `< 0.05` -> CLOSE
// `(2, 64, 0)` `> 0.65` within `16.0m`), 8-slot pooling capacity, `isWorldPropPoolVisible()`,
// full lifecycle (`setPavilion`, `place`, `syncPavilions`, `removePavilion`, `setPavilionWarmed`,
// `clear`), 120-frame performance budget across 8 warmed pavilions (`< 300ms`), full
// `NaN`/`Infinity` sanitization with zero non-finite `matrixWorld` entries, clean recovery,
// and idempotent `dispose()`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import {
  SANCTUARY_PAVILION_DEFAULT_POOL_SIZE,
  SANCTUARY_PAVILION_KINDS,
  SANCTUARY_PAVILION_MAX_HDR,
  SANCTUARY_PAVILION_MAX_VERT_COLOR,
  SANCTUARY_PAVILION_PROXIMITY_RADIUS,
  SANCTUARY_PAVILION_SPECS,
  SANCTUARY_PAVILION_TOP_CAP_MAX_LINEAR_LUMA,
  SanctuaryPavilionsView,
  createSanctuaryPavilionModel,
  type SanctuaryPavilionKind,
  type SanctuaryPavilionModelHandle,
  type SanctuaryPavilionSlot,
  type SanctuaryPavilionSpec,
} from '../../src/render/sanctuaryPavilionsView';

const SANCTUARY_PAVILIONS_SRC = path.resolve(process.cwd(), 'src/render/sanctuaryPavilionsView.ts');
const MAX_EFFECTIVE_HDR = 1.85;
const MAX_HDR_UNIFORM = 1.805;
const MAX_PALETTE_HDR = 1.8;
const MAX_DAWN_COLONNADE_HDR = 1.77;
const MAX_GLACIAL_ARBOR_HDR = 1.77;
const MAX_TEMPEST_PAVILION_HDR = 1.77;
const MAX_NIGHTLORD_ROTUNDA_HDR = 1.79;
const TOP_CAP_MAX_LINEAR_LUMA = 0.65;
const TOP_CAP_LUMA_TOLERANCE = 0.005;
const MAX_VERT_COLOR_TOLERANCE = 0.005;
const FLUSH_GROUND_TOLERANCE = 0.002;
const MIN_PAVILION_TRIS = 4500;
const HDR_EPS = 1e-4;

const EXPECTED_KINDS: readonly SanctuaryPavilionKind[] = [
  'dawn_colonnade_gazebo',
  'glacial_crystal_arbor',
  'tempest_wind_pavilion',
  'nightlord_veil_rotunda',
];

const EXPECTED_C37_AURA_RADIUS_M: Readonly<Record<SanctuaryPavilionKind, number>> = {
  dawn_colonnade_gazebo: 18,
  glacial_crystal_arbor: 16,
  tempest_wind_pavilion: 20,
  nightlord_veil_rotunda: 18,
};

function makePavilion(
  id: string,
  kind: SanctuaryPavilionKind,
  x: number,
  y: number,
  z: number,
  overrides: Partial<SanctuaryPavilionSlot> = {},
): SanctuaryPavilionSlot {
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

function makeAllFourPavilions(
  baseY = 64.0,
  overrides: Partial<SanctuaryPavilionSlot> = {},
): SanctuaryPavilionSlot[] {
  return [
    makePavilion('pavilion-dawn-1', 'dawn_colonnade_gazebo', -18, baseY, -16, {
      yaw: 0.2,
      ...overrides,
    }),
    makePavilion('pavilion-glacial-1', 'glacial_crystal_arbor', 18, baseY, -16, {
      yaw: -0.35,
      ...overrides,
    }),
    makePavilion('pavilion-tempest-1', 'tempest_wind_pavilion', -18, baseY, 16, {
      yaw: 0.45,
      ...overrides,
    }),
    makePavilion('pavilion-nightlord-1', 'nightlord_veil_rotunda', 18, baseY, 16, {
      yaw: -0.25,
      ...overrides,
    }),
  ];
}

function makeEightPavilions(baseY = 64.0): SanctuaryPavilionSlot[] {
  const entries: SanctuaryPavilionSlot[] = [];
  for (let i = 0; i < 8; i++) {
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    const angle = (i / 8) * Math.PI * 2;
    const radius = 26;
    entries.push(
      makePavilion(
        `pavilion-bench-${i}`,
        kind,
        Math.cos(angle) * radius,
        baseY,
        Math.sin(angle) * radius,
        {
          yaw: angle * 0.5,
          scale: 0.95 + (i % 3) * 0.05,
          warmed: true,
          snapActive: true,
        },
      ),
    );
  }
  return entries;
}

function stepToTime(
  view: SanctuaryPavilionsView,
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
    `${label}: createSanctuaryPavilionModel() must return a THREE.Object3D or SanctuaryPavilionModelHandle with .group/.root`,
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
// 1. Static Source, C37 auraRadiusM Parity (18, 16, 20, 18), 3D Craft, Zero Unnamed Meshes/Object3Ds Across All 8 Slots & createSanctuaryPavilionModel, WebGL2 Shader Safety & Non-Null Uniforms
// ----------------------------------------------------------------------------

test('SanctuaryPavilionsView & createSanctuaryPavilionModel enforce zero BoxGeometry, zero AdditiveBlending, sRGB-to-linear decoding, horizontal top-cap rim attenuation, ZYX Euler order, exact C37 auraRadiusM parity (18, 16, 20, 18), high-craft triangle floor (>= 4,500 tris/pavilion), ZERO unnamed Object3Ds/Meshes/Groups across all 8 pool slots and all 4 standalone models (warmed & sheltered), WebGL2 color-attribute safety & non-null uniforms, clamped HDR <= 1.8, and vec3(1.8) shader clamps', () => {
  const src = fs.readFileSync(SANCTUARY_PAVILIONS_SRC, 'utf8');
  assert.equal(
    /\bBoxGeometry\b/.test(src),
    false,
    'src/render/sanctuaryPavilionsView.ts must contain ZERO BoxGeometry',
  );
  assert.equal(
    /\bBoxBufferGeometry\b/.test(src),
    false,
    'src/render/sanctuaryPavilionsView.ts must contain ZERO BoxBufferGeometry',
  );
  assert.equal(
    /\bAdditiveBlending\b/.test(src),
    false,
    'src/render/sanctuaryPavilionsView.ts must contain ZERO AdditiveBlending',
  );
  assert.ok(
    /Math\.pow\s*\([^)]*,\s*2\.2\s*\)/.test(src),
    'src/render/sanctuaryPavilionsView.ts must include sRGB-to-linear decoding via Math.pow(..., 2.2)',
  );
  assert.ok(
    /\bny\s*\*\s*ny\b/.test(src),
    'src/render/sanctuaryPavilionsView.ts vertex baker must include horizontal top-cap rim attenuation (ny * ny)',
  );
  assert.ok(
    /['"]ZYX['"]/.test(src),
    'src/render/sanctuaryPavilionsView.ts must configure ZYX Euler order for sculpted/articulated pavilion rigs',
  );

  assert.equal(
    SANCTUARY_PAVILION_MAX_HDR,
    1.8,
    `SANCTUARY_PAVILION_MAX_HDR must be strictly 1.8 (got ${SANCTUARY_PAVILION_MAX_HDR})`,
  );
  assert.equal(
    SANCTUARY_PAVILION_PROXIMITY_RADIUS,
    16.0,
    `SANCTUARY_PAVILION_PROXIMITY_RADIUS must be strictly 16.0 (got ${SANCTUARY_PAVILION_PROXIMITY_RADIUS})`,
  );
  assert.equal(
    SANCTUARY_PAVILION_DEFAULT_POOL_SIZE,
    8,
    `SANCTUARY_PAVILION_DEFAULT_POOL_SIZE must be strictly 8 (got ${SANCTUARY_PAVILION_DEFAULT_POOL_SIZE})`,
  );
  assert.equal(
    SANCTUARY_PAVILION_TOP_CAP_MAX_LINEAR_LUMA,
    0.65,
    `SANCTUARY_PAVILION_TOP_CAP_MAX_LINEAR_LUMA must be strictly 0.65 (got ${SANCTUARY_PAVILION_TOP_CAP_MAX_LINEAR_LUMA})`,
  );
  assert.equal(
    SANCTUARY_PAVILION_MAX_VERT_COLOR,
    0.9,
    `SANCTUARY_PAVILION_MAX_VERT_COLOR must be strictly 0.9 (got ${SANCTUARY_PAVILION_MAX_VERT_COLOR})`,
  );

  assert.equal(
    SANCTUARY_PAVILION_KINDS.length,
    EXPECTED_KINDS.length,
    `SANCTUARY_PAVILION_KINDS must contain exactly ${EXPECTED_KINDS.length} sanctuary pavilion kinds`,
  );
  assert.deepEqual(
    [...SANCTUARY_PAVILION_KINDS],
    [...EXPECTED_KINDS],
    'SANCTUARY_PAVILION_KINDS must contain the exact 4 sculpted sanctuary pavilion kinds',
  );

  for (const kind of EXPECTED_KINDS) {
    const spec: SanctuaryPavilionSpec = SANCTUARY_PAVILION_SPECS[kind];
    assert.ok(spec, `SANCTUARY_PAVILION_SPECS.${kind} must be defined`);
    assert.equal(spec.kind, kind, `SANCTUARY_PAVILION_SPECS.${kind}.kind must match key`);
    assert.ok(
      typeof spec.label === 'string' && spec.label.trim().length > 0,
      `SANCTUARY_PAVILION_SPECS.${kind}.label must be a non-empty string`,
    );
    assert.equal(
      spec.auraRadiusM,
      EXPECTED_C37_AURA_RADIUS_M[kind],
      `SANCTUARY_PAVILION_SPECS.${kind}.auraRadiusM must match exact C37 parity (${EXPECTED_C37_AURA_RADIUS_M[kind]}m, got ${String(spec.auraRadiusM)})`,
    );

    const specRec = spec as unknown as Record<string, unknown>;
    assert.ok(
      Object.keys(specRec).length >= 3,
      `SANCTUARY_PAVILION_SPECS.${kind} must provide complete structured metadata`,
    );
    if ('approxHeight' in specRec && specRec.approxHeight !== undefined) {
      assert.ok(
        typeof specRec.approxHeight === 'number' &&
          Number.isFinite(specRec.approxHeight) &&
          specRec.approxHeight >= 4.1 &&
          specRec.approxHeight <= 5.6,
        `SANCTUARY_PAVILION_SPECS.${kind}.approxHeight must be finite in [4.10, 5.60] (got ${String(specRec.approxHeight)})`,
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
            (specRec[spanKey] as number) >= 3.2 &&
            (specRec[spanKey] as number) <= 5.0,
          `SANCTUARY_PAVILION_SPECS.${kind}.${spanKey} must be finite in [3.20, 5.00] (got ${String(specRec[spanKey])})`,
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
          `SANCTUARY_PAVILION_SPECS.${kind}.${dimKey} must be finite > 0 (got ${String(specRec[dimKey])})`,
        );
      }
    }
    if ('accentHex' in specRec && specRec.accentHex !== undefined) {
      assert.ok(
        typeof specRec.accentHex === 'number' &&
          Number.isFinite(specRec.accentHex) &&
          specRec.accentHex >= 0 &&
          specRec.accentHex <= 0xffffff,
        `SANCTUARY_PAVILION_SPECS.${kind}.accentHex must be a valid 24-bit RGB hex integer (got ${String(specRec.accentHex)})`,
      );
    }
    if ('maxHdr' in specRec && specRec.maxHdr !== undefined) {
      assert.ok(
        typeof specRec.maxHdr === 'number' &&
          Number.isFinite(specRec.maxHdr) &&
          specRec.maxHdr > 0 &&
          specRec.maxHdr <= MAX_PALETTE_HDR,
        `SANCTUARY_PAVILION_SPECS.${kind}.maxHdr must be in (0, ${MAX_PALETTE_HDR}] (got ${String(specRec.maxHdr)})`,
      );
    }
    for (const textKey of [
      'pavilionTheme',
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
          `SANCTUARY_PAVILION_SPECS.${kind}.${textKey} must be a non-empty string`,
        );
      }
    }
  }

  // Mount ALL 4 kinds across ALL 8 pool slots (`slot_0`..`slot_7`, warmed: true, snapActive: true)
  const scene = new THREE.Scene();
  const view = new SanctuaryPavilionsView(scene);
  assert.equal(
    view.group.parent,
    scene,
    'SanctuaryPavilionsView must mount its group into the supplied scene',
  );
  assert.equal(
    view.root,
    view.group,
    'SanctuaryPavilionsView.root must alias SanctuaryPavilionsView.group',
  );
  assert.equal(
    view.maxSlots,
    SANCTUARY_PAVILION_DEFAULT_POOL_SIZE,
    `SanctuaryPavilionsView must allocate ${SANCTUARY_PAVILION_DEFAULT_POOL_SIZE} pool slots by default`,
  );

  for (let i = 0; i < SANCTUARY_PAVILION_DEFAULT_POOL_SIZE; i++) {
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    const mounted = view.setPavilion(
      makePavilion(`slot_${i}`, kind, (i % 4) * 18 - 27, 64.0, Math.floor(i / 4) * 18 - 9, {
        yaw: i * 0.25,
        warmed: true,
        snapActive: true,
      }),
    );
    assert.equal(
      mounted,
      true,
      `setPavilion('slot_${i}') must mount cleanly into the 8-slot pool`,
    );
  }
  view.update(1 / 60, 1.0);
  assert.equal(
    view.getActiveCount(),
    8,
    'all 8 sanctuary pavilion slots must be active simultaneously (getActiveCount)',
  );
  assert.equal(
    view.activeCount(),
    8,
    'all 8 sanctuary pavilion slots must be active simultaneously (activeCount)',
  );
  assert.equal(
    view.isWorldPropPoolVisible(),
    true,
    'isWorldPropPoolVisible() must be true when all 8 pavilion slots are mounted',
  );

  // Traverse EVERY THREE.Object3D (Mesh / Group / Object3D) across ALL 8 pool slots
  const stats = assertCraftStandards(
    view.group,
    'SanctuaryPavilionsView(all-8-slots@warmed=true)',
  );
  assertAllTransformsFinite(view.group, 'SanctuaryPavilionsView(all-8-slots@warmed=true)');

  assert.ok(
    stats.totalGroups >= 8,
    `expected structured named THREE.Group hierarchy across all 8 pool slots (got ${stats.totalGroups})`,
  );
  assert.ok(
    stats.totalMeshes >= 32,
    `expected richly sculpted multi-part sanctuary pavilions across 8 slots with >= 32 meshes (got ${stats.totalMeshes})`,
  );
  assert.ok(
    stats.visibleMeshes >= 32,
    `expected >= 32 visible sculpted meshes across all 8 warmed sanctuary pavilions (got ${stats.visibleMeshes})`,
  );
  assert.ok(
    stats.visibleTriangles >= 8 * MIN_PAVILION_TRIS,
    `expected high-craft visible triangle floor across all 8 warmed pavilions >= ${8 * MIN_PAVILION_TRIS} (got ${stats.visibleTriangles})`,
  );
  assert.ok(
    stats.visibleShaderMaterials >= 8,
    `expected >= 8 active ShaderMaterials across all 8 warmed sanctuary pavilions (got ${stats.visibleShaderMaterials})`,
  );

  // Instantiate every kind via standalone createSanctuaryPavilionModel(kind, { warmed: true }) AND { warmed: false }
  for (const kind of EXPECTED_KINDS) {
    const warmedStandalone: SanctuaryPavilionModelHandle = createSanctuaryPavilionModel(kind, {
      warmed: true,
    });
    const warmedRoot = extractStandaloneModelRoot(
      warmedStandalone,
      `createSanctuaryPavilionModel(${kind}, { warmed: true })`,
    );
    const warmedStats = assertCraftStandards(
      warmedRoot,
      `createSanctuaryPavilionModel(${kind}, { warmed: true })`,
    );
    assertAllTransformsFinite(
      warmedRoot,
      `createSanctuaryPavilionModel(${kind}, { warmed: true })`,
    );
    assert.ok(
      warmedStats.totalMeshes >= 4,
      `createSanctuaryPavilionModel(${kind}, { warmed: true }) must contain >= 4 sculpted meshes (got ${warmedStats.totalMeshes})`,
    );
    assert.ok(
      warmedStats.totalTriangles >= MIN_PAVILION_TRIS,
      `createSanctuaryPavilionModel(${kind}, { warmed: true }) total triangles must be >= ${MIN_PAVILION_TRIS} (got ${warmedStats.totalTriangles})`,
    );
    assert.ok(
      warmedStats.visibleTriangles >= MIN_PAVILION_TRIS,
      `createSanctuaryPavilionModel(${kind}, { warmed: true }) visible triangles must be >= ${MIN_PAVILION_TRIS} (got ${warmedStats.visibleTriangles})`,
    );
    assert.ok(
      warmedStats.shaderMaterials >= 1,
      `createSanctuaryPavilionModel(${kind}, { warmed: true }) must contain >= 1 ShaderMaterial (got ${warmedStats.shaderMaterials})`,
    );
    disposeStandaloneModel(
      warmedStandalone,
      `createSanctuaryPavilionModel(${kind}, { warmed: true })`,
    );

    const shelteredStandalone: SanctuaryPavilionModelHandle = createSanctuaryPavilionModel(kind, {
      warmed: false,
    });
    const shelteredRoot = extractStandaloneModelRoot(
      shelteredStandalone,
      `createSanctuaryPavilionModel(${kind}, { warmed: false })`,
    );
    const shelteredStats = assertCraftStandards(
      shelteredRoot,
      `createSanctuaryPavilionModel(${kind}, { warmed: false })`,
    );
    assertAllTransformsFinite(
      shelteredRoot,
      `createSanctuaryPavilionModel(${kind}, { warmed: false })`,
    );
    assert.ok(
      shelteredStats.totalTriangles >= MIN_PAVILION_TRIS,
      `createSanctuaryPavilionModel(${kind}, { warmed: false }) total triangles must be >= ${MIN_PAVILION_TRIS} (got ${shelteredStats.totalTriangles})`,
    );
    disposeStandaloneModel(
      shelteredStandalone,
      `createSanctuaryPavilionModel(${kind}, { warmed: false })`,
    );
  }

  view.dispose();
  assert.equal(view.group.parent, null, 'dispose() must detach group from scene');
});

// ----------------------------------------------------------------------------
// 2. World-Space Top-Cap Linear Luminance (<= 0.655) & Max-Vert-Color (<= 0.905) Audit Across 3 Timestamps
// ----------------------------------------------------------------------------

test('All 4 warmed SanctuaryPavilionsView pavilions AND sheltered dawn_colonnade_gazebo satisfy max-vert-color (<= 0.905) and WORLD-SPACE top-cap linear luminance guard (worldNormal.y > 0.5 => luma <= 0.655) across t = 0.0, 0.8, 1.7 with >= 80 world-upward vertices per pavilion', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(40.0, groundY, 0.0);
  const maxAllowedVertChannel = SANCTUARY_PAVILION_MAX_VERT_COLOR + MAX_VERT_COLOR_TOLERANCE;
  const maxAllowedLuma = TOP_CAP_MAX_LINEAR_LUMA + TOP_CAP_LUMA_TOLERANCE;
  const timestamps = [0.0, 0.8, 1.7] as const;
  const view = new SanctuaryPavilionsView();
  const normalMatrix = new THREE.Matrix3();
  const worldNormal = new THREE.Vector3();

  const auditCases: Array<{
    label: string;
    id: string;
    kind: SanctuaryPavilionKind;
    warmed: boolean;
  }> = [
    ...EXPECTED_KINDS.map((kind) => ({
      label: `${kind}[warmed]`,
      id: `topcap-warmed-${kind}`,
      kind,
      warmed: true,
    })),
    {
      label: 'dawn_colonnade_gazebo[sheltered]',
      id: 'topcap-sheltered-dawn_colonnade_gazebo',
      kind: 'dawn_colonnade_gazebo',
      warmed: false,
    },
  ];

  for (const auditCase of auditCases) {
    view.clear();
    view.syncPavilions(
      [
        makePavilion(auditCase.id, auditCase.kind, 0, groundY, 0, {
          warmed: auditCase.warmed,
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
      if (auditCase.warmed) {
        assert.ok(
          view.getWarmFactor(auditCase.id) > 0.95,
          `${auditCase.label}@t=${targetTime}: expected snapped warm factor > 0.95 (got ${view.getWarmFactor(auditCase.id).toFixed(4)})`,
        );
      } else {
        assert.ok(
          view.getWarmFactor(auditCase.id) < 0.05,
          `${auditCase.label}@t=${targetTime}: expected snapped sheltered factor < 0.05 (got ${view.getWarmFactor(auditCase.id).toFixed(4)})`,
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
// 3. Strict Flush Grounding (|minY - 64.0| <= 0.002) & Walk-In Rotunda Proportions
// ----------------------------------------------------------------------------

test('All 4 SanctuaryPavilionsView pavilions seat strictly flush on ground (|minY - 64.0| <= 0.002) with solid height in [4.10, 5.60] and horizontal span in [3.20, 5.00] across BOTH sheltered and warmed animated frames', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(40.0, groundY, 0.0);
  const view = new SanctuaryPavilionsView();

  for (const kind of EXPECTED_KINDS) {
    // State A: Sheltered (warmed: false, snapActive: true) at t = 0.2
    view.clear();
    view.syncPavilions([
      makePavilion(`ground-sheltered-${kind}`, kind, 0, groundY, 0, {
        warmed: false,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);
    view.group.updateMatrixWorld(true);
    assert.equal(view.activeCount(), 1, `${kind}@sheltered: expected activeCount() === 1`);

    const shelteredBounds = computeVisibleStructuralWorldBounds(view.group);
    assert.ok(
      shelteredBounds.structuralMeshCount >= 1,
      `${kind}@sheltered: expected >= 1 visible opaque structural mesh (got ${shelteredBounds.structuralMeshCount})`,
    );
    assert.equal(
      shelteredBounds.box.isEmpty(),
      false,
      `${kind}@sheltered: structural bounding box must be non-empty`,
    );
    assert.ok(
      Number.isFinite(shelteredBounds.box.min.x) &&
        Number.isFinite(shelteredBounds.box.min.y) &&
        Number.isFinite(shelteredBounds.box.min.z) &&
        Number.isFinite(shelteredBounds.box.max.x) &&
        Number.isFinite(shelteredBounds.box.max.y) &&
        Number.isFinite(shelteredBounds.box.max.z),
      `${kind}@sheltered: structural bounding box extents must be finite`,
    );

    const shelteredMinYDelta = shelteredBounds.box.min.y - groundY;
    const shelteredSolidHeight = shelteredBounds.box.max.y - groundY;
    const shelteredSpanX = shelteredBounds.box.max.x - shelteredBounds.box.min.x;
    const shelteredSpanZ = shelteredBounds.box.max.z - shelteredBounds.box.min.z;
    const shelteredHorizSpan = Math.max(shelteredSpanX, shelteredSpanZ);

    assert.ok(
      Math.abs(shelteredMinYDelta) <= FLUSH_GROUND_TOLERANCE,
      `${kind}@sheltered: pavilion plinth must seat strictly flush on ground (minY - ${groundY} = ${shelteredMinYDelta.toFixed(6)}, required in [-0.002, 0.002])`,
    );
    assert.ok(
      shelteredSolidHeight >= 4.1 && shelteredSolidHeight <= 5.6,
      `${kind}@sheltered: solid height must be in [4.10, 5.60] (maxY - ${groundY} = ${shelteredSolidHeight.toFixed(4)})`,
    );
    assert.ok(
      shelteredHorizSpan >= 3.2 && shelteredHorizSpan <= 5.0,
      `${kind}@sheltered: horizontal span must be in [3.20, 5.00] (spanX=${shelteredSpanX.toFixed(4)}, spanZ=${shelteredSpanZ.toFixed(4)})`,
    );
    assert.ok(
      Number.isFinite(shelteredSpanX) &&
        Number.isFinite(shelteredSpanZ) &&
        shelteredSpanX > 1.5 &&
        shelteredSpanZ > 1.5 &&
        shelteredSpanX <= 5.0 &&
        shelteredSpanZ <= 5.0,
      `${kind}@sheltered: both horizontal axes must stay finite, walk-in scale (> 1.5), and <= 5.00 (spanX=${shelteredSpanX.toFixed(4)}, spanZ=${shelteredSpanZ.toFixed(4)})`,
    );
    assertCraftStandards(view.group, `grounding(${kind}@sheltered)`);
    assertAllTransformsFinite(view.group, `grounding(${kind}@sheltered)`);

    // State B: Warmed animated frames (warmed: true, snapActive: true) at t = 0.2 and t = 1.4
    view.clear();
    view.syncPavilions([
      makePavilion(`ground-warmed-${kind}`, kind, 0, groundY, 0, {
        warmed: true,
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
        `${kind}@warmed@t=${targetTime}: expected activeCount() === 1`,
      );

      const warmedBounds = computeVisibleStructuralWorldBounds(view.group);
      assert.ok(
        warmedBounds.structuralMeshCount >= 1,
        `${kind}@warmed@t=${targetTime}: expected >= 1 visible opaque structural mesh (got ${warmedBounds.structuralMeshCount})`,
      );
      assert.equal(
        warmedBounds.box.isEmpty(),
        false,
        `${kind}@warmed@t=${targetTime}: structural bounding box must be non-empty`,
      );
      assert.ok(
        Number.isFinite(warmedBounds.box.min.x) &&
          Number.isFinite(warmedBounds.box.min.y) &&
          Number.isFinite(warmedBounds.box.min.z) &&
          Number.isFinite(warmedBounds.box.max.x) &&
          Number.isFinite(warmedBounds.box.max.y) &&
          Number.isFinite(warmedBounds.box.max.z),
        `${kind}@warmed@t=${targetTime}: structural bounding box extents must be finite`,
      );

      const warmedMinYDelta = warmedBounds.box.min.y - groundY;
      const warmedSolidHeight = warmedBounds.box.max.y - groundY;
      const warmedSpanX = warmedBounds.box.max.x - warmedBounds.box.min.x;
      const warmedSpanZ = warmedBounds.box.max.z - warmedBounds.box.min.z;
      const warmedHorizSpan = Math.max(warmedSpanX, warmedSpanZ);

      assert.ok(
        Math.abs(warmedMinYDelta) <= FLUSH_GROUND_TOLERANCE,
        `${kind}@warmed@t=${targetTime}: pavilion plinth must seat strictly flush on ground (minY - ${groundY} = ${warmedMinYDelta.toFixed(6)}, required in [-0.002, 0.002])`,
      );
      assert.ok(
        warmedSolidHeight >= 4.1 && warmedSolidHeight <= 5.6,
        `${kind}@warmed@t=${targetTime}: solid height must be in [4.10, 5.60] (maxY - ${groundY} = ${warmedSolidHeight.toFixed(4)})`,
      );
      assert.ok(
        warmedHorizSpan >= 3.2 && warmedHorizSpan <= 5.0,
        `${kind}@warmed@t=${targetTime}: horizontal span must be in [3.20, 5.00] (spanX=${warmedSpanX.toFixed(4)}, spanZ=${warmedSpanZ.toFixed(4)})`,
      );
      assert.ok(
        Number.isFinite(warmedSpanX) &&
          Number.isFinite(warmedSpanZ) &&
          warmedSpanX > 1.5 &&
          warmedSpanZ > 1.5 &&
          warmedSpanX <= 5.0 &&
          warmedSpanZ <= 5.0,
        `${kind}@warmed@t=${targetTime}: both horizontal axes must stay finite, walk-in scale (> 1.5), and <= 5.00 (spanX=${warmedSpanX.toFixed(4)}, spanZ=${warmedSpanZ.toFixed(4)})`,
      );

      const warmedCraft = assertCraftStandards(
        view.group,
        `grounding(${kind}@warmed@t=${targetTime})`,
      );
      assert.ok(
        warmedCraft.visibleTriangles >= MIN_PAVILION_TRIS,
        `${kind}@warmed@t=${targetTime}: single mounted pavilion visible triangles must be >= ${MIN_PAVILION_TRIS} (got ${warmedCraft.visibleTriangles})`,
      );
      assertAllTransformsFinite(view.group, `grounding(${kind}@warmed@t=${targetTime})`);
    }
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 4. `dawn_colonnade_gazebo` & `glacial_crystal_arbor` Live Animations (t = 0.2 -> 1.4)
// ----------------------------------------------------------------------------

test('dawn_colonnade_gazebo animates orbiting golden rest-aura motes & sunburst crest + advances hearth/veil shader uTime (posDelta + rotDelta + shaderTimeDelta > 0.25, <= 1.77 HDR), and glacial_crystal_arbor animates rotating clarity prism & falling crystal motes + advances oculus/clarity veil shader uTime (posDelta + rotDelta + shaderTimeDelta > 0.25, <= 1.77 HDR)', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(40.0, groundY, 0.0);

  // Part A: dawn_colonnade_gazebo (orbiting golden rest-aura motes + sunburst crest + hearth/veil shader uTime)
  {
    const id = 'anim-dawn-colonnade';
    const view = new SanctuaryPavilionsView();
    view.syncPavilions([
      makePavilion(id, 'dawn_colonnade_gazebo', 0, groundY, 0, {
        warmed: true,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'dawn_colonnade_gazebo@t=0.2');
    assert.ok(
      view.getWarmFactor(id) > 0.95,
      `warmed dawn_colonnade_gazebo must start with warm factor > 0.95 (got ${view.getWarmFactor(id).toFixed(4)})`,
    );
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_DAWN_COLONNADE_HDR + HDR_EPS,
      `dawn_colonnade_gazebo@t=0.2 peak HDR must stay <= ${MAX_DAWN_COLONNADE_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `dawn_colonnade_gazebo must expose >= 1 visible hearth/veil shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_DAWN_COLONNADE_HDR + HDR_EPS,
        `dawn_colonnade_gazebo@step-${step} peak HDR must stay <= ${MAX_DAWN_COLONNADE_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `dawn_colonnade_gazebo@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'dawn_colonnade_gazebo shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `dawn_colonnade_gazebo hearth/veil shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const posDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accPosDelta, 0);
    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);
    assert.ok(
      posDelta + rotDelta > 0.01,
      `dawn_colonnade_gazebo orbiting golden rest-aura motes & sunburst crest must animate live across t = 0.2 -> 1.4 (posDelta=${posDelta.toFixed(5)}, rotDelta=${rotDelta.toFixed(5)})`,
    );
    assert.ok(
      posDelta + rotDelta + shaderTimeDelta > 0.25,
      `dawn_colonnade_gazebo posDelta + rotDelta + shaderTimeDelta must exceed 0.25 (posDelta=${posDelta.toFixed(5)}, rotDelta=${rotDelta.toFixed(5)}, shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'dawn_colonnade_gazebo@t=1.4');
    view.dispose();
  }

  // Part B: glacial_crystal_arbor (rotating clarity prism + falling crystal motes + oculus/clarity veil shader uTime)
  {
    const id = 'anim-glacial-arbor';
    const view = new SanctuaryPavilionsView();
    view.syncPavilions([
      makePavilion(id, 'glacial_crystal_arbor', 0, groundY, 0, {
        warmed: true,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'glacial_crystal_arbor@t=0.2');
    assert.ok(
      view.getWarmFactor(id) > 0.95,
      `warmed glacial_crystal_arbor must start with warm factor > 0.95 (got ${view.getWarmFactor(id).toFixed(4)})`,
    );
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_GLACIAL_ARBOR_HDR + HDR_EPS,
      `glacial_crystal_arbor@t=0.2 peak HDR must stay <= ${MAX_GLACIAL_ARBOR_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `glacial_crystal_arbor must expose >= 1 visible oculus/clarity veil shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_GLACIAL_ARBOR_HDR + HDR_EPS,
        `glacial_crystal_arbor@step-${step} peak HDR must stay <= ${MAX_GLACIAL_ARBOR_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `glacial_crystal_arbor@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'glacial_crystal_arbor shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `glacial_crystal_arbor oculus/clarity veil shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const posDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accPosDelta, 0);
    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);
    assert.ok(
      posDelta + rotDelta > 0.01,
      `glacial_crystal_arbor rotating clarity prism & falling crystal motes must animate live across t = 0.2 -> 1.4 (posDelta=${posDelta.toFixed(5)}, rotDelta=${rotDelta.toFixed(5)})`,
    );
    assert.ok(
      posDelta + rotDelta + shaderTimeDelta > 0.25,
      `glacial_crystal_arbor posDelta + rotDelta + shaderTimeDelta must exceed 0.25 (posDelta=${posDelta.toFixed(5)}, rotDelta=${rotDelta.toFixed(5)}, shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'glacial_crystal_arbor@t=1.4');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 5. `tempest_wind_pavilion` & `nightlord_veil_rotunda` Live Articulation (t = 0.2 -> 1.4)
// ----------------------------------------------------------------------------

test('tempest_wind_pavilion animates spinning anemometer wind-vane & swaying 8 offset brass chimes + advances gale ribbon shader uTime (rotDelta + shaderTimeDelta > 0.35, <= 1.77 HDR), and nightlord_veil_rotunda animates swaying suspended dark-gold censer & orbiting dusk rings + advances shade calm veil shader uTime (rotDelta + shaderTimeDelta > 0.25, <= 1.79 HDR)', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(40.0, groundY, 0.0);

  // Part A: tempest_wind_pavilion
  {
    const id = 'anim-tempest-pavilion';
    const view = new SanctuaryPavilionsView();
    view.syncPavilions([
      makePavilion(id, 'tempest_wind_pavilion', 0, groundY, 0, {
        warmed: true,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'tempest_wind_pavilion@t=0.2');
    assert.ok(
      view.getWarmFactor(id) > 0.95,
      `warmed tempest_wind_pavilion must start with warm factor > 0.95 (got ${view.getWarmFactor(id).toFixed(4)})`,
    );
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_TEMPEST_PAVILION_HDR + HDR_EPS,
      `tempest_wind_pavilion@t=0.2 peak HDR must stay <= ${MAX_TEMPEST_PAVILION_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `tempest_wind_pavilion must expose >= 1 visible gale ribbon shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_TEMPEST_PAVILION_HDR + HDR_EPS,
        `tempest_wind_pavilion@step-${step} peak HDR must stay <= ${MAX_TEMPEST_PAVILION_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `tempest_wind_pavilion@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'tempest_wind_pavilion shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `tempest_wind_pavilion gale ribbon shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);
    assert.ok(
      rotDelta > 0.02,
      `tempest_wind_pavilion spinning anemometer wind-vane & swaying 8 brass chimes must animate live across t = 0.2 -> 1.4 (rotDelta=${rotDelta.toFixed(5)} rad)`,
    );
    assert.ok(
      rotDelta + shaderTimeDelta > 0.35,
      `tempest_wind_pavilion rotDelta + shaderTimeDelta must exceed 0.35 (rotDelta=${rotDelta.toFixed(5)}, shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'tempest_wind_pavilion@t=1.4');
    view.dispose();
  }

  // Part B: nightlord_veil_rotunda
  {
    const id = 'anim-nightlord-rotunda';
    const view = new SanctuaryPavilionsView();
    view.syncPavilions([
      makePavilion(id, 'nightlord_veil_rotunda', 0, groundY, 0, {
        warmed: true,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'nightlord_veil_rotunda@t=0.2');
    assert.ok(
      view.getWarmFactor(id) > 0.95,
      `warmed nightlord_veil_rotunda must start with warm factor > 0.95 (got ${view.getWarmFactor(id).toFixed(4)})`,
    );
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_NIGHTLORD_ROTUNDA_HDR + HDR_EPS,
      `nightlord_veil_rotunda@t=0.2 peak HDR must stay <= ${MAX_NIGHTLORD_ROTUNDA_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `nightlord_veil_rotunda must expose >= 1 visible shade calm veil shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_NIGHTLORD_ROTUNDA_HDR + HDR_EPS,
        `nightlord_veil_rotunda@step-${step} peak HDR must stay <= ${MAX_NIGHTLORD_ROTUNDA_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `nightlord_veil_rotunda@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'nightlord_veil_rotunda shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `nightlord_veil_rotunda shade calm veil shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);
    assert.ok(
      rotDelta > 0.01,
      `nightlord_veil_rotunda swaying suspended dark-gold censer & orbiting dusk rings must animate live across t = 0.2 -> 1.4 (rotDelta=${rotDelta.toFixed(5)} rad)`,
    );
    assert.ok(
      rotDelta + shaderTimeDelta > 0.25,
      `nightlord_veil_rotunda rotDelta + shaderTimeDelta must exceed 0.25 (rotDelta=${rotDelta.toFixed(5)}, shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'nightlord_veil_rotunda@t=1.4');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 6. Warmed vs Sheltered Visual Distinction, Smooth `setPavilionWarmed` Ramp, `active` Alias & `<= 16m` Proximity Boost (`camPos`)
// ----------------------------------------------------------------------------

test('SanctuaryPavilionsView smoothly ramps getWarmFactor monotonically over 20 frames via setPavilionWarmed(id, true) with warmed vs sheltered HDR brightening (warmedHdrSum > shelteredHdrSum, peak HDR <= 1.805) across all 4 kinds, supports active: true alias on setPavilion/syncPavilions, and boosts warm factor via camPos proximity (FAR (40,64,0) < 0.05 -> CLOSE (2,64,0) > 0.65 within 16.0m)', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(40.0, groundY, 0.0);
  const closeCam = new THREE.Vector3(2.0, groundY, 0.0);

  // Part A: Smooth monotonic 20-frame setPavilionWarmed(id, true) ramp without snap + HDR brightening
  {
    const id = 'pavilion-ramp-dawn';
    const view = new SanctuaryPavilionsView();
    view.syncPavilions([
      makePavilion(id, 'dawn_colonnade_gazebo', 0, groundY, 0, {
        warmed: false,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.1, farCam);

    const shelteredFactor = view.getWarmFactor(id);
    assert.ok(
      shelteredFactor < 0.05,
      `initial snapped sheltered getWarmFactor(${id}) must be < 0.05 (got ${shelteredFactor.toFixed(5)})`,
    );
    const shelteredSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      shelteredSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `sheltered pavilion peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${shelteredSnap.hdrPeakChannel.toFixed(4)})`,
    );

    // Enable warmed state via setPavilionWarmed(id, true) WITHOUT snap and tick 20 frames
    assert.equal(
      view.setPavilionWarmed(id, true),
      true,
      `setPavilionWarmed(${id}, true) must return true for a mounted pavilion`,
    );

    let prevFactor = view.getWarmFactor(id);
    let sawIntermediate = false;
    const rampFrames = 20;
    const rampDt = 1 / 30;
    for (let frame = 1; frame <= rampFrames; frame++) {
      view.update(rampDt, 0.1 + frame * rampDt, farCam);
      const curFactor = view.getWarmFactor(id);
      assert.ok(
        Number.isFinite(curFactor) && curFactor >= 0 && curFactor <= 1,
        `frame ${frame}: getWarmFactor must stay finite in [0, 1] (got ${curFactor})`,
      );
      assert.ok(
        curFactor >= prevFactor - 1e-6,
        `frame ${frame}: pavilion warm ramp must be monotonically non-decreasing (${prevFactor.toFixed(5)} -> ${curFactor.toFixed(5)})`,
      );
      if (frame === 1) {
        assert.ok(
          curFactor > 0.0 && curFactor < 0.95,
          `frame 1: setPavilionWarmed without snap must ramp smoothly instead of teleporting to 1.0 (got ${curFactor.toFixed(5)})`,
        );
      }
      if (curFactor > 0.05 && curFactor < 0.95) {
        sawIntermediate = true;
      }

      const snap = captureVisibleSnapshot(view.group);
      assert.ok(
        snap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `frame ${frame}: pavilion warm ramp peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `pavilion-ramp-frame-${frame}`);
      prevFactor = curFactor;
    }

    assert.equal(
      sawIntermediate,
      true,
      'smooth setPavilionWarmed(id, true) ramp must pass through intermediate values in (0.05, 0.95)',
    );
    assert.ok(
      prevFactor > shelteredFactor + 0.25,
      `after ${rampFrames} frames, getWarmFactor must ramp upward substantially toward 1 (${shelteredFactor.toFixed(5)} -> ${prevFactor.toFixed(5)})`,
    );

    // Continue ticking to settle near 1.0 and confirm warmed HDR brightening
    for (let frame = rampFrames + 1; frame <= 60; frame++) {
      view.update(rampDt, 0.1 + frame * rampDt, farCam);
      const curFactor = view.getWarmFactor(id);
      assert.ok(
        curFactor >= prevFactor - 1e-6 && curFactor <= 1,
        `settle frame ${frame}: getWarmFactor must stay monotonic in [0, 1] (${prevFactor.toFixed(5)} -> ${curFactor.toFixed(5)})`,
      );
      prevFactor = curFactor;
    }
    assert.ok(
      prevFactor > 0.85,
      `settled pavilion warm factor must approach 1.0 (got ${prevFactor.toFixed(5)})`,
    );

    const warmedSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      warmedSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `warmed pavilion peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${warmedSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      warmedSnap.hdrBrightnessSum > shelteredSnap.hdrBrightnessSum,
      `warmed dawn_colonnade_gazebo must brighten HDR over sheltered (shelteredHdr=${shelteredSnap.hdrBrightnessSum.toFixed(4)}, warmedHdr=${warmedSnap.hdrBrightnessSum.toFixed(4)})`,
    );
    assertCraftStandards(view.group, 'pavilion-ramp-warmed');
    view.dispose();
  }

  // Part B: Phase-matched sheltered vs warmed HDR brightening across all 4 pavilion kinds
  for (const kind of EXPECTED_KINDS) {
    const shelteredView = new SanctuaryPavilionsView();
    shelteredView.syncPavilions([
      makePavilion(`cmp-sheltered-${kind}`, kind, 0, groundY, 0, {
        warmed: false,
        snapActive: true,
      }),
    ]);
    shelteredView.update(1 / 60, 1.0, farCam);
    const shelteredSnap = captureVisibleSnapshot(shelteredView.group);
    assert.ok(
      shelteredSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `${kind}@sheltered peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${shelteredSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertCraftStandards(shelteredView.group, `${kind}@sheltered`);
    shelteredView.dispose();

    const warmedView = new SanctuaryPavilionsView();
    warmedView.syncPavilions([
      makePavilion(`cmp-warmed-${kind}`, kind, 0, groundY, 0, {
        warmed: true,
        snapActive: true,
      }),
    ]);
    warmedView.update(1 / 60, 1.0, farCam);
    const warmedSnap = captureVisibleSnapshot(warmedView.group);
    assert.ok(
      warmedSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `${kind}@warmed peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${warmedSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertCraftStandards(warmedView.group, `${kind}@warmed`);
    warmedView.dispose();

    assert.ok(
      warmedSnap.hdrBrightnessSum > shelteredSnap.hdrBrightnessSum,
      `${kind}: warmed pavilion HDR sum must strictly exceed sheltered while staying <= ${MAX_HDR_UNIFORM} (sheltered=${shelteredSnap.hdrBrightnessSum.toFixed(4)}, warmed=${warmedSnap.hdrBrightnessSum.toFixed(4)})`,
    );
  }

  // Part C: `active: true` alias on both setPavilion and syncPavilions
  {
    const view = new SanctuaryPavilionsView();
    const placedOk = view.setPavilion(
      makePavilion('alias-active-setpav', 'dawn_colonnade_gazebo', -16, groundY, 0, {
        active: true,
        snapActive: true,
      }),
    );
    assert.equal(placedOk, true, 'setPavilion with active: true alias must mount cleanly');
    view.update(1 / 60, 0.5, farCam);
    assert.ok(
      view.getWarmFactor('alias-active-setpav') > 0.95,
      `setPavilion({ active: true, snapActive: true }) must raise warm factor > 0.95 (got ${view.getWarmFactor('alias-active-setpav').toFixed(5)})`,
    );

    view.syncPavilions(
      [
        makePavilion('alias-active-sync', 'tempest_wind_pavilion', 16, groundY, 0, {
          active: true,
          snapActive: true,
        }),
        makePavilion('alias-inactive-sync', 'glacial_crystal_arbor', -16, groundY, 0, {
          active: false,
          snapActive: true,
        }),
      ],
      1 / 60,
      0.6,
      farCam,
    );
    assert.ok(
      view.getWarmFactor('alias-active-sync') > 0.95,
      `syncPavilions({ active: true, snapActive: true }) must raise warm factor > 0.95 (got ${view.getWarmFactor('alias-active-sync').toFixed(5)})`,
    );
    assert.ok(
      view.getWarmFactor('alias-inactive-sync') < 0.05,
      `syncPavilions({ active: false, snapActive: true }) must keep pavilion sheltered < 0.05 (got ${view.getWarmFactor('alias-inactive-sync').toFixed(5)})`,
    );
    view.dispose();
  }

  // Part D: camPos proximity boost (FAR (40, 64, 0) holds < 0.05 -> CLOSE (2, 64, 0) raises > 0.65 within 16.0m)
  {
    const id = 'pavilion-prox-dawn';
    const view = new SanctuaryPavilionsView();
    view.syncPavilions([
      makePavilion(id, 'dawn_colonnade_gazebo', 0, groundY, 0, {
        warmed: false,
        snapActive: true,
      }),
    ]);

    // Camera FAR at (40, 64, 0) — outside SANCTUARY_PAVILION_PROXIMITY_RADIUS === 16.0m
    for (let tick = 1; tick <= 20; tick++) {
      view.update(1 / 30, tick * (1 / 30), farCam);
      const snap = captureVisibleSnapshot(view.group);
      assert.ok(
        snap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `proximity@FAR tick ${tick} peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
    }
    const farFactor = view.getWarmFactor(id);
    assert.ok(
      farFactor < 0.05,
      `camPos FAR (40, 64, 0) > 16.0m must keep getWarmFactor < 0.05 (got ${farFactor.toFixed(5)})`,
    );

    // Camera CLOSE at (2, 64, 0) — well inside SANCTUARY_PAVILION_PROXIMITY_RADIUS === 16.0m
    let prevFactor = farFactor;
    let sawIntermediate = false;
    for (let tick = 1; tick <= 60; tick++) {
      // Alternate Vector3 and plain { x, y, z } literal to verify both accepted camPos shapes
      const camArg = tick % 2 === 0 ? { x: 2.0, y: groundY, z: 0.0 } : closeCam;
      view.update(1 / 30, 1.0 + tick * (1 / 30), camArg);
      const curFactor = view.getWarmFactor(id);
      assert.ok(
        Number.isFinite(curFactor) && curFactor >= 0 && curFactor <= 1,
        `proximity@CLOSE tick ${tick}: getWarmFactor must stay finite in [0, 1] (got ${curFactor})`,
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
      `camPos CLOSE (2, 64, 0) within 16.0m must smoothly raise getWarmFactor > 0.65 (got ${prevFactor.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'proximity@CLOSE');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 7. 8-Slot Pooling Capacity, `isWorldPropPoolVisible()`, `setPavilion`/`syncPavilions`/`removePavilion`/`clear` Lifecycle
// ----------------------------------------------------------------------------

test('SanctuaryPavilionsView allocates an 8-slot pool by default, reports isWorldPropPoolVisible() accurately, mounts 8 simultaneous pavilions via setPavilion, returns false on a 9th, handles syncPavilions upserts/kind-swaps/drops, removePavilion & setPavilionWarmed return codes, and clear()', () => {
  const scene = new THREE.Scene();
  const view = new SanctuaryPavilionsView(scene);
  const farCam = new THREE.Vector3(80, 64, 80);

  assert.equal(
    view.maxSlots,
    8,
    `default SanctuaryPavilionsView pool size must be 8 (got ${view.maxSlots})`,
  );
  assert.equal(
    view.isWorldPropPoolVisible(),
    false,
    'fresh empty SanctuaryPavilionsView must report isWorldPropPoolVisible() === false',
  );
  assert.equal(
    view.getActiveCount(),
    0,
    'fresh SanctuaryPavilionsView must start with getActiveCount() === 0',
  );
  assert.equal(
    view.activeCount(),
    0,
    'fresh SanctuaryPavilionsView must start with activeCount() === 0',
  );
  assert.deepEqual(
    [...view.getActiveIds()],
    [],
    'fresh SanctuaryPavilionsView must start with empty getActiveIds()',
  );
  assert.equal(
    view.getWarmFactor('missing-pavilion'),
    0,
    'getWarmFactor for unknown id must safely return 0',
  );
  assert.equal(
    view.setPavilionWarmed('missing-pavilion', true),
    false,
    'setPavilionWarmed for unknown id must safely return false',
  );
  assert.equal(
    view.removePavilion('missing-pavilion'),
    false,
    'removePavilion for unknown id must safely return false',
  );

  // Mount 8 simultaneous pavilions via setPavilion filling the full default pool
  const eightPavilions: SanctuaryPavilionSlot[] = [];
  const fullPoolIds: string[] = [];
  for (let i = 0; i < 8; i++) {
    const id = `pool-pavilion-${String(i).padStart(2, '0')}`;
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    fullPoolIds.push(id);
    const entry = makePavilion(id, kind, (i % 4) * 18 - 27, 64.0, Math.floor(i / 4) * 18 - 9, {
      warmed: i % 2 === 0,
      snapActive: true,
    });
    eightPavilions.push(entry);
    assert.equal(
      view.setPavilion(entry),
      true,
      `setPavilion(${id}) must return true while pool has capacity`,
    );
  }
  view.update(1 / 60, 0.5, farCam);

  assert.equal(
    view.isWorldPropPoolVisible(),
    true,
    'populated SanctuaryPavilionsView must report isWorldPropPoolVisible() === true',
  );
  assert.equal(view.getActiveCount(), 8, 'mounting 8 pavilions must set getActiveCount() === 8');
  assert.equal(view.activeCount(), 8, 'mounting 8 pavilions must set activeCount() === 8');
  assert.equal(
    view.getActiveCount(),
    view.activeCount(),
    'getActiveCount() must strictly equal activeCount()',
  );
  assert.equal(view.getActiveIds().length, 8, 'getActiveIds().length must be 8');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [...fullPoolIds].sort(),
    'getActiveIds() must contain all 8 mounted pavilion IDs',
  );
  assertAllTransformsFinite(view.group, '8-slot-full-pool');

  // 9th pavilion beyond 8-slot capacity must cleanly return false without throwing
  const overflowPavilion = makePavilion(
    'pool-pavilion-overflow-09',
    'nightlord_veil_rotunda',
    120,
    64,
    120,
    {
      warmed: true,
      snapActive: true,
    },
  );
  let overflowResult = true;
  assert.doesNotThrow(() => {
    overflowResult = view.setPavilion(overflowPavilion);
  }, 'mounting a 9th pavilion beyond 8-slot capacity must not throw');
  assert.equal(overflowResult, false, '9th pavilion via setPavilion must cleanly return false');
  view.update(1 / 60, 0.6, farCam);
  assert.equal(view.getActiveCount(), 8, '9th pavilion must not inflate getActiveCount() beyond 8');
  assert.equal(view.activeCount(), 8, '9th pavilion must not inflate activeCount() beyond 8');
  assert.equal(
    view.getActiveIds().length,
    8,
    '9th pavilion must not expand getActiveIds() beyond 8',
  );
  assert.equal(
    view.getActiveIds().includes('pool-pavilion-overflow-09'),
    false,
    '9th overflow pavilion must not be inserted into active IDs',
  );

  // Updating an existing mounted pavilion while pool is full must succeed via setPavilion and place alias
  assert.equal(
    view.setPavilion({ ...eightPavilions[0], yaw: 1.25 }),
    true,
    'upserting an existing pavilion ID via setPavilion when pool is full must return true',
  );
  assert.equal(
    view.place({ ...eightPavilions[1], yaw: -1.1 }),
    true,
    'upserting an existing pavilion ID via place alias when pool is full must return true',
  );
  assert.equal(view.getActiveCount(), 8, 'in-place upsert must preserve getActiveCount() === 8');
  assert.equal(view.activeCount(), 8, 'in-place upsert must preserve activeCount() === 8');

  // removePavilion return codes & hiding
  const beforeRemoveVisible = captureVisibleSnapshot(view.group).visibleMeshCount;
  assert.equal(
    view.removePavilion(eightPavilions[0].id),
    true,
    'removePavilion must return true for a mounted pavilion ID',
  );
  assert.equal(view.getActiveCount(), 7, 'removePavilion must decrement getActiveCount() to 7');
  assert.equal(view.activeCount(), 7, 'removePavilion must decrement activeCount() to 7');
  assert.equal(
    view.isWorldPropPoolVisible(),
    true,
    'isWorldPropPoolVisible() must remain true while 7 pavilions remain mounted',
  );
  assert.equal(
    view.getActiveIds().includes(eightPavilions[0].id),
    false,
    'removed pavilion ID must be excluded from getActiveIds()',
  );
  assert.ok(
    captureVisibleSnapshot(view.group).visibleMeshCount < beforeRemoveVisible,
    'removePavilion must hide meshes of the removed slot',
  );
  assert.equal(
    view.removePavilion(eightPavilions[0].id),
    false,
    'second removePavilion on already-removed ID must return false',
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
    'clear() must hide all sanctuary pavilion meshes',
  );

  // syncPavilions upserts, kind-swaps & drops (hiding dropped slots)
  const fourPavilions = makeAllFourPavilions(64.0, { warmed: true, snapActive: true });
  view.syncPavilions(fourPavilions, 1 / 60, 0.7, farCam);
  assert.equal(
    view.getActiveCount(),
    4,
    'syncPavilions with 4 entries must set getActiveCount() === 4',
  );
  assert.equal(view.activeCount(), 4, 'syncPavilions with 4 entries must set activeCount() === 4');
  assert.equal(
    view.isWorldPropPoolVisible(),
    true,
    'syncPavilions with 4 entries must set isWorldPropPoolVisible() === true',
  );
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    fourPavilions.map((p) => p.id).sort(),
    'getActiveIds() must match all 4 mounted pavilions',
  );
  const snapFour = captureVisibleSnapshot(view.group);
  assert.ok(snapFour.visibleMeshCount >= 16, 'all 4 mounted pavilions must be visible');

  // Upsert coords/yaw/scale and kind-swap pavilion-dawn-1 -> glacial_crystal_arbor
  const swappedPavilions: SanctuaryPavilionSlot[] = [
    makePavilion(fourPavilions[0].id, 'glacial_crystal_arbor', -22, 64.0, -14, {
      yaw: 0.9,
      scale: 1.05,
      warmed: true,
      snapActive: true,
    }),
    fourPavilions[1],
    fourPavilions[2],
    fourPavilions[3],
  ];
  view.syncPavilions(swappedPavilions, 1 / 60, 0.8, farCam);
  assert.equal(view.getActiveCount(), 4, 'upserts & kind-swaps must keep getActiveCount() === 4');
  assert.equal(view.activeCount(), 4, 'upserts & kind-swaps must keep activeCount() === 4');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    fourPavilions.map((p) => p.id).sort(),
    'kind-swap on existing slot must keep active IDs intact',
  );
  assertAllTransformsFinite(view.group, 'upsert-and-kind-swap');

  // setPavilionWarmed return codes (including snap flag)
  assert.equal(
    view.setPavilionWarmed(fourPavilions[0].id, false, true),
    true,
    'setPavilionWarmed must return true for an active pavilion ID',
  );
  view.update(1 / 60, 0.82, farCam);
  assert.ok(
    view.getWarmFactor(fourPavilions[0].id) < 0.05,
    'setPavilionWarmed(id, false, true) must snap warm factor to sheltered (< 0.05)',
  );
  assert.equal(
    view.setPavilionWarmed(fourPavilions[0].id, true, true),
    true,
    'setPavilionWarmed(id, true, true) must return true for an active pavilion ID',
  );
  view.update(1 / 60, 0.84, farCam);
  assert.ok(
    view.getWarmFactor(fourPavilions[0].id) > 0.95,
    'setPavilionWarmed(id, true, true) must snap warm factor to warmed (> 0.95)',
  );
  assert.equal(
    view.setPavilionWarmed('non-existent-pavilion-id', true),
    false,
    'setPavilionWarmed must return false for a missing pavilion ID',
  );

  // Drop 2 pavilions via syncPavilions -> dropped slots must be hidden and excluded from getActiveIds()
  view.syncPavilions([swappedPavilions[0], swappedPavilions[2]], 1 / 60, 0.9, farCam);
  assert.equal(
    view.getActiveCount(),
    2,
    'syncPavilions dropping 2 entries must set getActiveCount() === 2',
  );
  assert.equal(
    view.activeCount(),
    2,
    'syncPavilions dropping 2 entries must set activeCount() === 2',
  );
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [swappedPavilions[0].id, swappedPavilions[2].id].sort(),
    'getActiveIds() must reflect the 2 remaining pavilions',
  );
  const snapTwo = captureVisibleSnapshot(view.group);
  assert.ok(
    snapTwo.visibleMeshCount < snapFour.visibleMeshCount,
    `dropped pavilion slots must be hidden (${snapTwo.visibleMeshCount} < ${snapFour.visibleMeshCount})`,
  );
  assert.equal(
    view.setPavilionWarmed(fourPavilions[1].id, true),
    false,
    'setPavilionWarmed must return false for a dropped pavilion ID',
  );
  assert.equal(
    view.removePavilion(fourPavilions[1].id),
    false,
    'removePavilion must return false for a dropped pavilion ID',
  );

  // syncPavilions with 9 entries must cleanly cap at 8 without throwing
  assert.doesNotThrow(
    () => view.syncPavilions([...eightPavilions, overflowPavilion], 1 / 60, 1.0, farCam),
    'syncPavilions with 9 entries beyond 8-slot capacity must not throw',
  );
  assert.equal(view.getActiveCount(), 8, 'syncPavilions must cap getActiveCount() at 8');
  assert.equal(view.activeCount(), 8, 'syncPavilions must cap activeCount() at 8');
  assert.equal(
    view.isWorldPropPoolVisible(),
    true,
    'syncPavilions with active entries must set isWorldPropPoolVisible() === true',
  );
  assert.equal(
    view.getActiveIds().includes('pool-pavilion-overflow-09'),
    false,
    'syncPavilions must ignore 9th overflow pavilion',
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
    'clear() must hide all sanctuary pavilion meshes',
  );

  view.dispose();
});

// ----------------------------------------------------------------------------
// 8. 120-Frame Performance Budget, Full NaN/Infinity Sanitization (Zero Non-Finite Matrix Entries!) & Idempotent dispose()
// ----------------------------------------------------------------------------

test('SanctuaryPavilionsView meets 120-frame budget across 8 warmed pavilions (< 300ms), sanitizes NaN/Infinity/negative/huge bad inputs & unknown kind with 0 non-finite matrixWorld entries and clean recovery, and disposes idempotently with isWorldPropPoolVisible() === false', () => {
  const scene = new THREE.Scene();
  const view = new SanctuaryPavilionsView(scene);
  const camPos = new THREE.Vector3(0, 64, 0);

  const eightPavilions = makeEightPavilions(64.0);
  view.syncPavilions(eightPavilions, 1 / 60, 1.0, camPos);
  assert.equal(view.getActiveCount(), 8, 'all 8 benchmark pavilions must be active');
  assert.equal(view.activeCount(), 8, 'all 8 benchmark pavilions must be active (activeCount)');

  // Warm up 5 frames
  for (let i = 0; i < 5; i++) {
    camPos.set(Math.sin(i) * 24, 64, Math.cos(i) * 24);
    view.update(1 / 60, 1.0 + i * (1 / 60), camPos);
  }

  // 120-frame zero-hitch budget across 8 warmed sanctuary pavilions
  const t0 = performance.now();
  for (let frame = 0; frame < 120; frame++) {
    const t = 2.0 + frame * (1 / 60);
    camPos.set(Math.sin(t) * 26, 64, Math.cos(t) * 24);
    view.update(1 / 60, t, camPos);
  }
  const elapsedMs = performance.now() - t0;
  assert.ok(
    elapsedMs < 300,
    `120-frame SanctuaryPavilionsView budget (8 warmed pavilions) exceeded: total=${elapsedMs.toFixed(2)}ms (limit < 300ms)`,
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
    for (const pavilion of eightPavilions) {
      const wf = view.getWarmFactor(pavilion.id);
      assert.ok(
        Number.isFinite(wf) && wf >= 0 && wf <= 1,
        `bad update #${i}: getWarmFactor(${pavilion.id}) must remain finite in [0, 1] (got ${wf})`,
      );
    }
  }

  // Batch 1 & Batch 2 (<= 8 entries each so every bad input including unknown kind hits the 8-slot pool)
  const badCamPos = new THREE.Vector3(
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  );
  const badBatches: SanctuaryPavilionSlot[][] = [
    [
      makePavilion(
        'bad-coords',
        'dawn_colonnade_gazebo',
        Number.NaN,
        Number.POSITIVE_INFINITY,
        Number.NEGATIVE_INFINITY,
      ),
      makePavilion('bad-yaw-scale', 'glacial_crystal_arbor', 0, 64, 0, {
        yaw: Number.NaN,
        scale: Number.POSITIVE_INFINITY,
      }),
      makePavilion('bad-scale-neg', 'tempest_wind_pavilion', 0, 64, 0, {
        yaw: Number.POSITIVE_INFINITY,
        scale: -3.5,
      }),
      makePavilion('bad-scale-zero', 'nightlord_veil_rotunda', 0, 64, 0, { scale: 0 }),
      makePavilion('bad-scale-huge', 'nightlord_veil_rotunda', 0, 64, 0, { scale: 1e9 }),
      makePavilion('bad-blend-nan', 'dawn_colonnade_gazebo', 0, 64, 0, {
        activeBlend: Number.NaN,
        snapActive: true,
      } as unknown as Partial<SanctuaryPavilionSlot>),
      makePavilion('bad-blend-inf', 'glacial_crystal_arbor', 0, 64, 0, {
        activeBlend: Number.POSITIVE_INFINITY,
        snapActive: true,
      } as unknown as Partial<SanctuaryPavilionSlot>),
      makePavilion(
        'bad-kind',
        'unknown_sanctuary_pavilion' as unknown as SanctuaryPavilionKind,
        0,
        64,
        0,
      ),
    ],
    [
      makePavilion('bad-blend-neginf', 'tempest_wind_pavilion', 0, 64, 0, {
        activeBlend: Number.NEGATIVE_INFINITY,
        snapActive: true,
      } as unknown as Partial<SanctuaryPavilionSlot>),
      makePavilion('bad-blend-neg', 'nightlord_veil_rotunda', 0, 64, 0, {
        activeBlend: -4.2,
        snapActive: true,
      } as unknown as Partial<SanctuaryPavilionSlot>),
      makePavilion('bad-blend-huge', 'glacial_crystal_arbor', 0, 64, 0, {
        activeBlend: 1e6,
        snapActive: true,
      } as unknown as Partial<SanctuaryPavilionSlot>),
      makePavilion(
        'bad-kind-2',
        'invalid_colonnade_gazebo' as unknown as SanctuaryPavilionKind,
        Number.NaN,
        Number.NaN,
        Number.NaN,
      ),
    ],
  ];

  for (let bIdx = 0; bIdx < badBatches.length; bIdx++) {
    const batch = badBatches[bIdx];
    assert.doesNotThrow(
      () => view.syncPavilions(batch, Number.NaN, Number.POSITIVE_INFINITY, badCamPos),
      `syncPavilions bad batch #${bIdx} (coords/yaw/scale/activeBlend/unknown kind) must not throw`,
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
  view.syncPavilions(eightPavilions, 1 / 60, 6.0, camPos);
  assert.equal(
    view.getActiveCount(),
    8,
    'view must recover cleanly to 8 active pavilions after NaN/bad inputs',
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
    eightPavilions.map((p) => p.id).sort(),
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
    view.setPavilion(eightPavilions[0]),
    false,
    'setPavilion() after dispose() must safely return false',
  );
  assert.equal(
    view.place(eightPavilions[0]),
    false,
    'place() after dispose() must safely return false',
  );
  assert.equal(
    view.removePavilion(eightPavilions[0].id),
    false,
    'removePavilion() after dispose() must safely return false',
  );
  assert.doesNotThrow(
    () => view.syncPavilions(eightPavilions, 1 / 60, 7.0, camPos),
    'syncPavilions() after dispose() must be a safe no-op',
  );
  assert.equal(
    view.setPavilionWarmed(eightPavilions[0].id, true),
    false,
    'setPavilionWarmed() after dispose() must safely return false',
  );
  assert.doesNotThrow(
    () => view.update(1 / 60, 7.1, camPos),
    'update() after dispose() must be a safe no-op',
  );
  assert.equal(
    view.getWarmFactor(eightPavilions[0].id),
    0,
    'getWarmFactor() after dispose() must safely return 0',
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
