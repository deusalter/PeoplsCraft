// Unit & Craft Audit tests for Sculpted 3D Sanctuary Braziers & Elemental Hearths
// (`SanctuaryBraziersView` & `createSanctuaryBrazierModel`) — Milestone A40: verifies strict
// zero-BoxGeometry, zero-AdditiveBlending (NormalBlending only including every ShaderMaterial),
// sRGB-to-linear decoding (Math.pow(..., 2.2)), horizontal top-cap rim attenuation (ny * ny),
// `'ZYX'` Euler order presence, exact C39 `SANCTUARY_BRAZIER_SPECS[k].auraRadiusM` parity
// (`solar_hearth_brazier: 18`, `glacial_cairn_brazier: 16`, `tempest_arc_brazier: 20`,
// `nightlord_censer_brazier: 22`), high-craft triangle floor (`>= 4,000` tris per brazier),
// ZERO unnamed THREE.Object3D / THREE.Mesh / THREE.Group nodes across ALL 8 pool slots
// (`slot_0`..`slot_7`) AND all 4 standalone `createSanctuaryBrazierModel(kind, { kindled })`
// builds (both kindled and unlit), WebGL2 ShaderMaterial `color`-attribute safety
// (comment-stripped `vertexShader` check + `vertexColors === true` paired with matching
// `geometry.attributes.color`), non-null defined ShaderMaterial uniforms, clamped HDR
// (`SANCTUARY_BRAZIER_MAX_HDR === 1.8`, effective `vertexColor * materialColor <= 1.85`,
// material colors, `emissive * emissiveIntensity` & shader Color uniforms `<= 1.805`, fragment
// shader `vec3(1.8)` + `min`/`clamp`), `SANCTUARY_BRAZIER_PROXIMITY_RADIUS === 16.0`,
// `SANCTUARY_BRAZIER_DEFAULT_POOL_SIZE === 8`, `SANCTUARY_BRAZIER_TOP_CAP_MAX_LINEAR_LUMA === 0.65`,
// `SANCTUARY_BRAZIER_MAX_VERT_COLOR === 0.9`, mandatory WORLD-SPACE top-cap linear luminance
// (`<= 0.655`) & max-vert-color (`<= 0.905`) audit across 3 distinct timestamps (`t = 0.0, 0.8, 1.7`)
// for all 4 kindled braziers AND unlit `solar_hearth_brazier` with `>= 80` world-upward vertices per
// brazier, strict flush grounding (`|minY - 64.0| <= 0.002`) & grand hearth proportions
// (solid height in `[2.00, 4.20]`, horizontal span in `[2.00, 3.60]`) across BOTH unlit and kindled
// animated frames, live animations across `t = 0.2 -> 1.4` for `solar_hearth_brazier`
// (`posDelta + rotDelta + shaderTimeDelta > 0.25`, `<= 1.79` HDR), `glacial_cairn_brazier`
// (`posDelta + rotDelta + shaderTimeDelta > 0.25`, `<= 1.77` HDR), `tempest_arc_brazier`
// (`posDelta + rotDelta + shaderTimeDelta > 0.35`, `<= 1.79` HDR), and `nightlord_censer_brazier`
// (`posDelta + rotDelta + shaderTimeDelta > 0.25`, `<= 1.79` HDR), unlit vs kindled HDR brightening
// (`kindledHdrSum > unlitHdrSum`, peak HDR `<= 1.805`), smooth monotonic 20-frame
// `setBrazierKindled(id, true)` ramp, `active: true` alias on `setBrazier`/`syncBraziers`, `camPos`
// proximity boost (FAR `(40, 64, 0)` `< 0.05` -> CLOSE `(2, 64, 0)` `> 0.65` within `16.0m`),
// 8-slot pooling capacity, `isWorldPropPoolVisible()`, full lifecycle (`setBrazier`, `place`,
// `syncBraziers`, `removeBrazier`, `setBrazierKindled`, `clear`), 120-frame performance budget across
// 8 kindled braziers (`< 300ms`), full `NaN`/`Infinity` sanitization with zero non-finite
// `matrixWorld` entries, clean recovery, and idempotent `dispose()`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import {
  SANCTUARY_BRAZIER_DEFAULT_POOL_SIZE,
  SANCTUARY_BRAZIER_KINDS,
  SANCTUARY_BRAZIER_MAX_HDR,
  SANCTUARY_BRAZIER_MAX_VERT_COLOR,
  SANCTUARY_BRAZIER_PROXIMITY_RADIUS,
  SANCTUARY_BRAZIER_SPECS,
  SANCTUARY_BRAZIER_TOP_CAP_MAX_LINEAR_LUMA,
  SanctuaryBraziersView,
  createSanctuaryBrazierModel,
  type SanctuaryBrazierKind,
  type SanctuaryBrazierModelHandle,
  type SanctuaryBrazierSlot,
  type SanctuaryBrazierSpec,
} from '../../src/render/sanctuaryBraziersView';

const SANCTUARY_BRAZIERS_SRC = path.resolve(process.cwd(), 'src/render/sanctuaryBraziersView.ts');
const MAX_EFFECTIVE_HDR = 1.85;
const MAX_HDR_UNIFORM = 1.805;
const MAX_PALETTE_HDR = 1.8;
const MAX_SOLAR_BRAZIER_HDR = 1.79;
const MAX_GLACIAL_BRAZIER_HDR = 1.77;
const MAX_TEMPEST_BRAZIER_HDR = 1.79;
const MAX_NIGHTLORD_BRAZIER_HDR = 1.79;
const TOP_CAP_MAX_LINEAR_LUMA = 0.65;
const TOP_CAP_LUMA_TOLERANCE = 0.005;
const MAX_VERT_COLOR_TOLERANCE = 0.005;
const FLUSH_GROUND_TOLERANCE = 0.002;
const MIN_BRAZIER_TRIS = 4000;
const HDR_EPS = 1e-4;

const EXPECTED_KINDS: readonly SanctuaryBrazierKind[] = [
  'solar_hearth_brazier',
  'glacial_cairn_brazier',
  'tempest_arc_brazier',
  'nightlord_censer_brazier',
];

const EXPECTED_C39_AURA_RADIUS_M: Readonly<Record<SanctuaryBrazierKind, number>> = {
  solar_hearth_brazier: 18,
  glacial_cairn_brazier: 16,
  tempest_arc_brazier: 20,
  nightlord_censer_brazier: 22,
};

function makeBrazier(
  id: string,
  kind: SanctuaryBrazierKind,
  x: number,
  y: number,
  z: number,
  overrides: Partial<SanctuaryBrazierSlot> = {},
): SanctuaryBrazierSlot {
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

function makeAllFourBraziers(
  baseY = 64.0,
  overrides: Partial<SanctuaryBrazierSlot> = {},
): SanctuaryBrazierSlot[] {
  return [
    makeBrazier('brazier-solar-1', 'solar_hearth_brazier', -18, baseY, -16, {
      yaw: 0.2,
      ...overrides,
    }),
    makeBrazier('brazier-glacial-1', 'glacial_cairn_brazier', 18, baseY, -16, {
      yaw: -0.35,
      ...overrides,
    }),
    makeBrazier('brazier-tempest-1', 'tempest_arc_brazier', -18, baseY, 16, {
      yaw: 0.45,
      ...overrides,
    }),
    makeBrazier('brazier-nightlord-1', 'nightlord_censer_brazier', 18, baseY, 16, {
      yaw: -0.25,
      ...overrides,
    }),
  ];
}

function makeEightBraziers(baseY = 64.0): SanctuaryBrazierSlot[] {
  const entries: SanctuaryBrazierSlot[] = [];
  for (let i = 0; i < 8; i++) {
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    const angle = (i / 8) * Math.PI * 2;
    const radius = 26;
    entries.push(
      makeBrazier(
        `brazier-bench-${i}`,
        kind,
        Math.cos(angle) * radius,
        baseY,
        Math.sin(angle) * radius,
        {
          yaw: angle * 0.5,
          scale: 0.95 + (i % 3) * 0.05,
          kindled: true,
          snapActive: true,
        },
      ),
    );
  }
  return entries;
}

function stepToTime(
  view: SanctuaryBraziersView,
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
    `${label}: createSanctuaryBrazierModel() must return a THREE.Object3D or SanctuaryBrazierModelHandle with .group/.root`,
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
// 1. Static Source, C39 auraRadiusM Parity (18, 16, 20, 22), 3D Craft, Zero Unnamed Object3Ds Across All 8 Slots & createSanctuaryBrazierModel, WebGL2 Shader Safety & Non-Null Uniforms
// ----------------------------------------------------------------------------

test('SanctuaryBraziersView & createSanctuaryBrazierModel enforce zero BoxGeometry, zero AdditiveBlending, sRGB-to-linear decoding, horizontal top-cap rim attenuation, ZYX Euler order, exact C39 auraRadiusM parity (18, 16, 20, 22), high-craft triangle floor (>= 4,000 tris/brazier), ZERO unnamed Object3Ds/Meshes/Groups across all 8 pool slots and all 4 standalone models (kindled & unlit), WebGL2 color-attribute safety & non-null uniforms, clamped HDR <= 1.8, and vec3(1.8) shader clamps', () => {
  const src = fs.readFileSync(SANCTUARY_BRAZIERS_SRC, 'utf8');
  assert.equal(
    /\bBoxGeometry\b/.test(src),
    false,
    'src/render/sanctuaryBraziersView.ts must contain ZERO BoxGeometry',
  );
  assert.equal(
    /\bBoxBufferGeometry\b/.test(src),
    false,
    'src/render/sanctuaryBraziersView.ts must contain ZERO BoxBufferGeometry',
  );
  assert.equal(
    /\bAdditiveBlending\b/.test(src),
    false,
    'src/render/sanctuaryBraziersView.ts must contain ZERO AdditiveBlending',
  );
  assert.ok(
    /Math\.pow\s*\([^)]*,\s*2\.2\s*\)/.test(src),
    'src/render/sanctuaryBraziersView.ts must include sRGB-to-linear decoding via Math.pow(..., 2.2)',
  );
  assert.ok(
    /\bny\s*\*\s*ny\b/.test(src),
    'src/render/sanctuaryBraziersView.ts vertex baker must include horizontal top-cap rim attenuation (ny * ny)',
  );
  assert.ok(
    /['"]ZYX['"]/.test(src),
    'src/render/sanctuaryBraziersView.ts must configure ZYX Euler order for sculpted/articulated brazier rigs',
  );

  assert.equal(
    SANCTUARY_BRAZIER_MAX_HDR,
    1.8,
    `SANCTUARY_BRAZIER_MAX_HDR must be strictly 1.8 (got ${SANCTUARY_BRAZIER_MAX_HDR})`,
  );
  assert.equal(
    SANCTUARY_BRAZIER_PROXIMITY_RADIUS,
    16.0,
    `SANCTUARY_BRAZIER_PROXIMITY_RADIUS must be strictly 16.0 (got ${SANCTUARY_BRAZIER_PROXIMITY_RADIUS})`,
  );
  assert.equal(
    SANCTUARY_BRAZIER_DEFAULT_POOL_SIZE,
    8,
    `SANCTUARY_BRAZIER_DEFAULT_POOL_SIZE must be strictly 8 (got ${SANCTUARY_BRAZIER_DEFAULT_POOL_SIZE})`,
  );
  assert.equal(
    SANCTUARY_BRAZIER_TOP_CAP_MAX_LINEAR_LUMA,
    0.65,
    `SANCTUARY_BRAZIER_TOP_CAP_MAX_LINEAR_LUMA must be strictly 0.65 (got ${SANCTUARY_BRAZIER_TOP_CAP_MAX_LINEAR_LUMA})`,
  );
  assert.equal(
    SANCTUARY_BRAZIER_MAX_VERT_COLOR,
    0.9,
    `SANCTUARY_BRAZIER_MAX_VERT_COLOR must be strictly 0.9 (got ${SANCTUARY_BRAZIER_MAX_VERT_COLOR})`,
  );

  assert.equal(
    SANCTUARY_BRAZIER_KINDS.length,
    EXPECTED_KINDS.length,
    `SANCTUARY_BRAZIER_KINDS must contain exactly ${EXPECTED_KINDS.length} sanctuary brazier kinds`,
  );
  assert.deepEqual(
    [...SANCTUARY_BRAZIER_KINDS],
    [...EXPECTED_KINDS],
    'SANCTUARY_BRAZIER_KINDS must contain the exact 4 sculpted sanctuary brazier kinds',
  );

  for (const kind of EXPECTED_KINDS) {
    const spec: SanctuaryBrazierSpec = SANCTUARY_BRAZIER_SPECS[kind];
    assert.ok(spec, `SANCTUARY_BRAZIER_SPECS.${kind} must be defined`);
    assert.equal(spec.kind, kind, `SANCTUARY_BRAZIER_SPECS.${kind}.kind must match key`);
    assert.ok(
      typeof spec.label === 'string' && spec.label.trim().length > 0,
      `SANCTUARY_BRAZIER_SPECS.${kind}.label must be a non-empty string`,
    );
    assert.equal(
      spec.auraRadiusM,
      EXPECTED_C39_AURA_RADIUS_M[kind],
      `SANCTUARY_BRAZIER_SPECS.${kind}.auraRadiusM must match exact C39 parity (${EXPECTED_C39_AURA_RADIUS_M[kind]}m, got ${String(spec.auraRadiusM)})`,
    );

    const specRec = spec as unknown as Record<string, unknown>;
    assert.ok(
      Object.keys(specRec).length >= 3,
      `SANCTUARY_BRAZIER_SPECS.${kind} must provide complete structured metadata`,
    );
    if ('approxHeight' in specRec && specRec.approxHeight !== undefined) {
      assert.ok(
        typeof specRec.approxHeight === 'number' &&
          Number.isFinite(specRec.approxHeight) &&
          specRec.approxHeight >= 2.0 &&
          specRec.approxHeight <= 4.2,
        `SANCTUARY_BRAZIER_SPECS.${kind}.approxHeight must be finite in [2.00, 4.20] (got ${String(specRec.approxHeight)})`,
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
            (specRec[spanKey] as number) >= 2.0 &&
            (specRec[spanKey] as number) <= 3.6,
          `SANCTUARY_BRAZIER_SPECS.${kind}.${spanKey} must be finite in [2.00, 3.60] (got ${String(specRec[spanKey])})`,
        );
      }
    }
    for (const dimKey of [
      'approxRadius',
      'baseRadius',
      'plinthRadius',
      'footprintRadius',
      'defaultScale',
      'basinRadius',
    ] as const) {
      if (dimKey in specRec && specRec[dimKey] !== undefined) {
        assert.ok(
          typeof specRec[dimKey] === 'number' &&
            Number.isFinite(specRec[dimKey] as number) &&
            (specRec[dimKey] as number) > 0,
          `SANCTUARY_BRAZIER_SPECS.${kind}.${dimKey} must be finite > 0 (got ${String(specRec[dimKey])})`,
        );
      }
    }
    if ('accentHex' in specRec && specRec.accentHex !== undefined) {
      assert.ok(
        typeof specRec.accentHex === 'number' &&
          Number.isFinite(specRec.accentHex) &&
          specRec.accentHex >= 0 &&
          specRec.accentHex <= 0xffffff,
        `SANCTUARY_BRAZIER_SPECS.${kind}.accentHex must be a valid 24-bit RGB hex integer (got ${String(specRec.accentHex)})`,
      );
    }
    if ('maxHdr' in specRec && specRec.maxHdr !== undefined) {
      assert.ok(
        typeof specRec.maxHdr === 'number' &&
          Number.isFinite(specRec.maxHdr) &&
          specRec.maxHdr > 0 &&
          specRec.maxHdr <= MAX_PALETTE_HDR,
        `SANCTUARY_BRAZIER_SPECS.${kind}.maxHdr must be in (0, ${MAX_PALETTE_HDR}] (got ${String(specRec.maxHdr)})`,
      );
    }
    for (const textKey of [
      'brazierTheme',
      'hearthTheme',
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
          `SANCTUARY_BRAZIER_SPECS.${kind}.${textKey} must be a non-empty string`,
        );
      }
    }
  }

  // Mount ALL 4 kinds across ALL 8 pool slots (`slot_0`..`slot_7`, kindled: true, snapActive: true)
  const scene = new THREE.Scene();
  const view = new SanctuaryBraziersView(scene);
  assert.equal(
    view.group.parent,
    scene,
    'SanctuaryBraziersView must mount its group into the supplied scene',
  );
  assert.equal(
    view.root,
    view.group,
    'SanctuaryBraziersView.root must alias SanctuaryBraziersView.group',
  );
  assert.equal(
    view.maxSlots,
    SANCTUARY_BRAZIER_DEFAULT_POOL_SIZE,
    `SanctuaryBraziersView must allocate ${SANCTUARY_BRAZIER_DEFAULT_POOL_SIZE} pool slots by default`,
  );

  for (let i = 0; i < SANCTUARY_BRAZIER_DEFAULT_POOL_SIZE; i++) {
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    const mounted = view.setBrazier(
      makeBrazier(`slot_${i}`, kind, (i % 4) * 18 - 27, 64.0, Math.floor(i / 4) * 18 - 9, {
        yaw: i * 0.25,
        kindled: true,
        snapActive: true,
      }),
    );
    assert.equal(
      mounted,
      true,
      `setBrazier('slot_${i}') must mount cleanly into the 8-slot pool`,
    );
  }
  view.update(1 / 60, 1.0);
  assert.equal(
    view.getActiveCount(),
    8,
    'all 8 sanctuary brazier slots must be active simultaneously (getActiveCount)',
  );
  assert.equal(
    view.activeCount(),
    8,
    'all 8 sanctuary brazier slots must be active simultaneously (activeCount)',
  );
  assert.equal(
    view.isWorldPropPoolVisible(),
    true,
    'isWorldPropPoolVisible() must be true when all 8 brazier slots are mounted',
  );

  // Traverse EVERY THREE.Object3D (Mesh / Group / Object3D) across ALL 8 pool slots
  const stats = assertCraftStandards(
    view.group,
    'SanctuaryBraziersView(all-8-slots@kindled=true)',
  );
  assertAllTransformsFinite(view.group, 'SanctuaryBraziersView(all-8-slots@kindled=true)');

  assert.ok(
    stats.totalGroups >= 8,
    `expected structured named THREE.Group hierarchy across all 8 pool slots (got ${stats.totalGroups})`,
  );
  assert.ok(
    stats.totalMeshes >= 32,
    `expected richly sculpted multi-part sanctuary braziers across 8 slots with >= 32 meshes (got ${stats.totalMeshes})`,
  );
  assert.ok(
    stats.visibleMeshes >= 32,
    `expected >= 32 visible sculpted meshes across all 8 kindled sanctuary braziers (got ${stats.visibleMeshes})`,
  );
  assert.ok(
    stats.visibleTriangles >= 8 * MIN_BRAZIER_TRIS,
    `expected high-craft visible triangle floor across all 8 kindled braziers >= ${8 * MIN_BRAZIER_TRIS} (got ${stats.visibleTriangles})`,
  );
  assert.ok(
    stats.visibleShaderMaterials >= 8,
    `expected >= 8 active ShaderMaterials across all 8 kindled sanctuary braziers (got ${stats.visibleShaderMaterials})`,
  );

  // Instantiate every kind via standalone createSanctuaryBrazierModel(kind, { kindled: true }) AND { kindled: false }
  for (const kind of EXPECTED_KINDS) {
    const kindledStandalone: SanctuaryBrazierModelHandle = createSanctuaryBrazierModel(kind, {
      kindled: true,
    });
    const kindledRoot = extractStandaloneModelRoot(
      kindledStandalone,
      `createSanctuaryBrazierModel(${kind}, { kindled: true })`,
    );
    const kindledStats = assertCraftStandards(
      kindledRoot,
      `createSanctuaryBrazierModel(${kind}, { kindled: true })`,
    );
    assertAllTransformsFinite(
      kindledRoot,
      `createSanctuaryBrazierModel(${kind}, { kindled: true })`,
    );
    assert.ok(
      kindledStats.totalMeshes >= 4,
      `createSanctuaryBrazierModel(${kind}, { kindled: true }) must contain >= 4 sculpted meshes (got ${kindledStats.totalMeshes})`,
    );
    assert.ok(
      kindledStats.totalTriangles >= MIN_BRAZIER_TRIS,
      `createSanctuaryBrazierModel(${kind}, { kindled: true }) total triangles must be >= ${MIN_BRAZIER_TRIS} (got ${kindledStats.totalTriangles})`,
    );
    assert.ok(
      kindledStats.visibleTriangles >= MIN_BRAZIER_TRIS,
      `createSanctuaryBrazierModel(${kind}, { kindled: true }) visible triangles must be >= ${MIN_BRAZIER_TRIS} (got ${kindledStats.visibleTriangles})`,
    );
    assert.ok(
      kindledStats.shaderMaterials >= 1,
      `createSanctuaryBrazierModel(${kind}, { kindled: true }) must contain >= 1 ShaderMaterial (got ${kindledStats.shaderMaterials})`,
    );
    disposeStandaloneModel(
      kindledStandalone,
      `createSanctuaryBrazierModel(${kind}, { kindled: true })`,
    );

    const unlitStandalone: SanctuaryBrazierModelHandle = createSanctuaryBrazierModel(kind, {
      kindled: false,
    });
    const unlitRoot = extractStandaloneModelRoot(
      unlitStandalone,
      `createSanctuaryBrazierModel(${kind}, { kindled: false })`,
    );
    const unlitStats = assertCraftStandards(
      unlitRoot,
      `createSanctuaryBrazierModel(${kind}, { kindled: false })`,
    );
    assertAllTransformsFinite(
      unlitRoot,
      `createSanctuaryBrazierModel(${kind}, { kindled: false })`,
    );
    assert.ok(
      unlitStats.totalTriangles >= MIN_BRAZIER_TRIS,
      `createSanctuaryBrazierModel(${kind}, { kindled: false }) total triangles must be >= ${MIN_BRAZIER_TRIS} (got ${unlitStats.totalTriangles})`,
    );
    disposeStandaloneModel(
      unlitStandalone,
      `createSanctuaryBrazierModel(${kind}, { kindled: false })`,
    );
  }

  view.dispose();
  assert.equal(view.group.parent, null, 'dispose() must detach group from scene');
});

// ----------------------------------------------------------------------------
// 2. World-Space Top-Cap Linear Luminance (<= 0.655) & Max-Vert-Color (<= 0.905) Audit Across 3 Timestamps
// ----------------------------------------------------------------------------

test('All 4 kindled SanctuaryBraziersView braziers AND unlit solar_hearth_brazier satisfy max-vert-color (<= 0.905) and WORLD-SPACE top-cap linear luminance guard (worldNormal.y > 0.5 => luma <= 0.655) across t = 0.0, 0.8, 1.7 with >= 80 world-upward vertices per brazier', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(40.0, groundY, 0.0);
  const maxAllowedVertChannel = SANCTUARY_BRAZIER_MAX_VERT_COLOR + MAX_VERT_COLOR_TOLERANCE;
  const maxAllowedLuma = TOP_CAP_MAX_LINEAR_LUMA + TOP_CAP_LUMA_TOLERANCE;
  const timestamps = [0.0, 0.8, 1.7] as const;
  const view = new SanctuaryBraziersView();
  const normalMatrix = new THREE.Matrix3();
  const worldNormal = new THREE.Vector3();

  const auditCases: Array<{
    label: string;
    id: string;
    kind: SanctuaryBrazierKind;
    kindled: boolean;
  }> = [
    ...EXPECTED_KINDS.map((kind) => ({
      label: `${kind}[kindled]`,
      id: `topcap-kindled-${kind}`,
      kind,
      kindled: true,
    })),
    {
      label: 'solar_hearth_brazier[unlit]',
      id: 'topcap-unlit-solar_hearth_brazier',
      kind: 'solar_hearth_brazier',
      kindled: false,
    },
  ];

  for (const auditCase of auditCases) {
    view.clear();
    view.syncBraziers(
      [
        makeBrazier(auditCase.id, auditCase.kind, 0, groundY, 0, {
          kindled: auditCase.kindled,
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
      if (auditCase.kindled) {
        assert.ok(
          view.getKindledFactor(auditCase.id) > 0.95,
          `${auditCase.label}@t=${targetTime}: expected snapped kindled factor > 0.95 (got ${view.getKindledFactor(auditCase.id).toFixed(4)})`,
        );
      } else {
        assert.ok(
          view.getKindledFactor(auditCase.id) < 0.05,
          `${auditCase.label}@t=${targetTime}: expected snapped unlit factor < 0.05 (got ${view.getKindledFactor(auditCase.id).toFixed(4)})`,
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
// 3. Strict Flush Grounding (|minY - 64.0| <= 0.002) & Grand Hearth Proportions
// ----------------------------------------------------------------------------

test('All 4 SanctuaryBraziersView braziers seat strictly flush on ground (|minY - 64.0| <= 0.002) with solid height in [2.00, 4.20] and horizontal span in [2.00, 3.60] across BOTH unlit and kindled animated frames', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(40.0, groundY, 0.0);
  const view = new SanctuaryBraziersView();

  for (const kind of EXPECTED_KINDS) {
    // State A: Unlit (kindled: false, snapActive: true) at t = 0.2
    view.clear();
    view.syncBraziers([
      makeBrazier(`ground-unlit-${kind}`, kind, 0, groundY, 0, {
        kindled: false,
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
      `${kind}@unlit: brazier plinth must seat strictly flush on ground (minY - ${groundY} = ${unlitMinYDelta.toFixed(6)}, required in [-0.002, 0.002])`,
    );
    assert.ok(
      unlitSolidHeight >= 2.0 && unlitSolidHeight <= 4.2,
      `${kind}@unlit: solid height must be in [2.00, 4.20] (maxY - ${groundY} = ${unlitSolidHeight.toFixed(4)})`,
    );
    assert.ok(
      unlitHorizSpan >= 2.0 && unlitHorizSpan <= 3.6,
      `${kind}@unlit: horizontal span must be in [2.00, 3.60] (spanX=${unlitSpanX.toFixed(4)}, spanZ=${unlitSpanZ.toFixed(4)})`,
    );
    assert.ok(
      Number.isFinite(unlitSpanX) &&
        Number.isFinite(unlitSpanZ) &&
        unlitSpanX > 1.2 &&
        unlitSpanZ > 1.2 &&
        unlitSpanX <= 3.6 &&
        unlitSpanZ <= 3.6,
      `${kind}@unlit: both horizontal axes must stay finite, grand hearth scale (> 1.2), and <= 3.60 (spanX=${unlitSpanX.toFixed(4)}, spanZ=${unlitSpanZ.toFixed(4)})`,
    );
    assertCraftStandards(view.group, `grounding(${kind}@unlit)`);
    assertAllTransformsFinite(view.group, `grounding(${kind}@unlit)`);

    // State B: Kindled animated frames (kindled: true, snapActive: true) at t = 0.2 and t = 1.4
    view.clear();
    view.syncBraziers([
      makeBrazier(`ground-kindled-${kind}`, kind, 0, groundY, 0, {
        kindled: true,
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
        `${kind}@kindled@t=${targetTime}: expected activeCount() === 1`,
      );

      const kindledBounds = computeVisibleStructuralWorldBounds(view.group);
      assert.ok(
        kindledBounds.structuralMeshCount >= 1,
        `${kind}@kindled@t=${targetTime}: expected >= 1 visible opaque structural mesh (got ${kindledBounds.structuralMeshCount})`,
      );
      assert.equal(
        kindledBounds.box.isEmpty(),
        false,
        `${kind}@kindled@t=${targetTime}: structural bounding box must be non-empty`,
      );
      assert.ok(
        Number.isFinite(kindledBounds.box.min.x) &&
          Number.isFinite(kindledBounds.box.min.y) &&
          Number.isFinite(kindledBounds.box.min.z) &&
          Number.isFinite(kindledBounds.box.max.x) &&
          Number.isFinite(kindledBounds.box.max.y) &&
          Number.isFinite(kindledBounds.box.max.z),
        `${kind}@kindled@t=${targetTime}: structural bounding box extents must be finite`,
      );

      const kindledMinYDelta = kindledBounds.box.min.y - groundY;
      const kindledSolidHeight = kindledBounds.box.max.y - groundY;
      const kindledSpanX = kindledBounds.box.max.x - kindledBounds.box.min.x;
      const kindledSpanZ = kindledBounds.box.max.z - kindledBounds.box.min.z;
      const kindledHorizSpan = Math.max(kindledSpanX, kindledSpanZ);

      assert.ok(
        Math.abs(kindledMinYDelta) <= FLUSH_GROUND_TOLERANCE,
        `${kind}@kindled@t=${targetTime}: brazier plinth must seat strictly flush on ground (minY - ${groundY} = ${kindledMinYDelta.toFixed(6)}, required in [-0.002, 0.002])`,
      );
      assert.ok(
        kindledSolidHeight >= 2.0 && kindledSolidHeight <= 4.2,
        `${kind}@kindled@t=${targetTime}: solid height must be in [2.00, 4.20] (maxY - ${groundY} = ${kindledSolidHeight.toFixed(4)})`,
      );
      assert.ok(
        kindledHorizSpan >= 2.0 && kindledHorizSpan <= 3.6,
        `${kind}@kindled@t=${targetTime}: horizontal span must be in [2.00, 3.60] (spanX=${kindledSpanX.toFixed(4)}, spanZ=${kindledSpanZ.toFixed(4)})`,
      );
      assert.ok(
        Number.isFinite(kindledSpanX) &&
          Number.isFinite(kindledSpanZ) &&
          kindledSpanX > 1.2 &&
          kindledSpanZ > 1.2 &&
          kindledSpanX <= 3.6 &&
          kindledSpanZ <= 3.6,
        `${kind}@kindled@t=${targetTime}: both horizontal axes must stay finite, grand hearth scale (> 1.2), and <= 3.60 (spanX=${kindledSpanX.toFixed(4)}, spanZ=${kindledSpanZ.toFixed(4)})`,
      );

      const kindledCraft = assertCraftStandards(
        view.group,
        `grounding(${kind}@kindled@t=${targetTime})`,
      );
      assert.ok(
        kindledCraft.visibleTriangles >= MIN_BRAZIER_TRIS,
        `${kind}@kindled@t=${targetTime}: single mounted brazier visible triangles must be >= ${MIN_BRAZIER_TRIS} (got ${kindledCraft.visibleTriangles})`,
      );
      assertAllTransformsFinite(view.group, `grounding(${kind}@kindled@t=${targetTime})`);
    }
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 4. `solar_hearth_brazier` & `glacial_cairn_brazier` Live Flame-Tongue & Spark Animations (t = 0.2 -> 1.4)
// ----------------------------------------------------------------------------

test('solar_hearth_brazier animates ember sparks & flame ribbons + advances flame shader uTime (posDelta + rotDelta + shaderTimeDelta > 0.25, <= 1.79 HDR), and glacial_cairn_brazier animates orbiting frost-spark motes & cryo-fire tongues + advances cryo-flame/mist shader uTime (posDelta + rotDelta + shaderTimeDelta > 0.25, <= 1.77 HDR)', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(40.0, groundY, 0.0);

  // Part A: solar_hearth_brazier (ember sparks & flame ribbons + flame shader uTime)
  {
    const id = 'anim-solar-brazier';
    const view = new SanctuaryBraziersView();
    view.syncBraziers([
      makeBrazier(id, 'solar_hearth_brazier', 0, groundY, 0, {
        kindled: true,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'solar_hearth_brazier@t=0.2');
    assert.ok(
      view.getKindledFactor(id) > 0.95,
      `kindled solar_hearth_brazier must start with kindled factor > 0.95 (got ${view.getKindledFactor(id).toFixed(4)})`,
    );
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_SOLAR_BRAZIER_HDR + HDR_EPS,
      `solar_hearth_brazier@t=0.2 peak HDR must stay <= ${MAX_SOLAR_BRAZIER_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `solar_hearth_brazier must expose >= 1 visible flame shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_SOLAR_BRAZIER_HDR + HDR_EPS,
        `solar_hearth_brazier@step-${step} peak HDR must stay <= ${MAX_SOLAR_BRAZIER_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `solar_hearth_brazier@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'solar_hearth_brazier shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `solar_hearth_brazier flame shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const posDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accPosDelta, 0);
    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);
    assert.ok(
      posDelta + rotDelta > 0.01,
      `solar_hearth_brazier ember sparks & flame ribbons must animate live across t = 0.2 -> 1.4 (posDelta=${posDelta.toFixed(5)}, rotDelta=${rotDelta.toFixed(5)})`,
    );
    assert.ok(
      posDelta + rotDelta + shaderTimeDelta > 0.25,
      `solar_hearth_brazier posDelta + rotDelta + shaderTimeDelta must exceed 0.25 (posDelta=${posDelta.toFixed(5)}, rotDelta=${rotDelta.toFixed(5)}, shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'solar_hearth_brazier@t=1.4');
    view.dispose();
  }

  // Part B: glacial_cairn_brazier (orbiting frost-spark motes & cryo-fire tongues + cryo-flame/mist shader uTime)
  {
    const id = 'anim-glacial-brazier';
    const view = new SanctuaryBraziersView();
    view.syncBraziers([
      makeBrazier(id, 'glacial_cairn_brazier', 0, groundY, 0, {
        kindled: true,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'glacial_cairn_brazier@t=0.2');
    assert.ok(
      view.getKindledFactor(id) > 0.95,
      `kindled glacial_cairn_brazier must start with kindled factor > 0.95 (got ${view.getKindledFactor(id).toFixed(4)})`,
    );
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_GLACIAL_BRAZIER_HDR + HDR_EPS,
      `glacial_cairn_brazier@t=0.2 peak HDR must stay <= ${MAX_GLACIAL_BRAZIER_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `glacial_cairn_brazier must expose >= 1 visible cryo-flame/mist shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_GLACIAL_BRAZIER_HDR + HDR_EPS,
        `glacial_cairn_brazier@step-${step} peak HDR must stay <= ${MAX_GLACIAL_BRAZIER_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `glacial_cairn_brazier@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'glacial_cairn_brazier shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `glacial_cairn_brazier cryo-flame/mist shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const posDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accPosDelta, 0);
    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);
    assert.ok(
      posDelta + rotDelta > 0.01,
      `glacial_cairn_brazier orbiting frost-spark motes & cryo-fire tongues must animate live across t = 0.2 -> 1.4 (posDelta=${posDelta.toFixed(5)}, rotDelta=${rotDelta.toFixed(5)})`,
    );
    assert.ok(
      posDelta + rotDelta + shaderTimeDelta > 0.25,
      `glacial_cairn_brazier posDelta + rotDelta + shaderTimeDelta must exceed 0.25 (posDelta=${posDelta.toFixed(5)}, rotDelta=${rotDelta.toFixed(5)}, shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'glacial_cairn_brazier@t=1.4');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 5. `tempest_arc_brazier` & `nightlord_censer_brazier` Live Tesla Core, Lightning Arcs, Incense Plumes & Ash Motes (t = 0.2 -> 1.4)
// ----------------------------------------------------------------------------

test('tempest_arc_brazier animates levitating Tesla hearth core & gale sparks + advances curved lightning filament shader uTime (posDelta + rotDelta + shaderTimeDelta > 0.35, <= 1.79 HDR), and nightlord_censer_brazier animates slow-orbiting obsidian ash motes + advances dusk incense plume shader uTime (posDelta + rotDelta + shaderTimeDelta > 0.25, <= 1.79 HDR)', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(40.0, groundY, 0.0);

  // Part A: tempest_arc_brazier (levitating Tesla hearth core & gale sparks + curved lightning filament shader uTime)
  {
    const id = 'anim-tempest-brazier';
    const view = new SanctuaryBraziersView();
    view.syncBraziers([
      makeBrazier(id, 'tempest_arc_brazier', 0, groundY, 0, {
        kindled: true,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'tempest_arc_brazier@t=0.2');
    assert.ok(
      view.getKindledFactor(id) > 0.95,
      `kindled tempest_arc_brazier must start with kindled factor > 0.95 (got ${view.getKindledFactor(id).toFixed(4)})`,
    );
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_TEMPEST_BRAZIER_HDR + HDR_EPS,
      `tempest_arc_brazier@t=0.2 peak HDR must stay <= ${MAX_TEMPEST_BRAZIER_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `tempest_arc_brazier must expose >= 1 visible curved lightning filament shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_TEMPEST_BRAZIER_HDR + HDR_EPS,
        `tempest_arc_brazier@step-${step} peak HDR must stay <= ${MAX_TEMPEST_BRAZIER_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `tempest_arc_brazier@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'tempest_arc_brazier shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `tempest_arc_brazier curved lightning filament shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const posDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accPosDelta, 0);
    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);
    assert.ok(
      posDelta + rotDelta > 0.02,
      `tempest_arc_brazier levitating Tesla hearth core & gale sparks must animate live across t = 0.2 -> 1.4 (posDelta=${posDelta.toFixed(5)}, rotDelta=${rotDelta.toFixed(5)})`,
    );
    assert.ok(
      posDelta + rotDelta + shaderTimeDelta > 0.35,
      `tempest_arc_brazier posDelta + rotDelta + shaderTimeDelta must exceed 0.35 (posDelta=${posDelta.toFixed(5)}, rotDelta=${rotDelta.toFixed(5)}, shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'tempest_arc_brazier@t=1.4');
    view.dispose();
  }

  // Part B: nightlord_censer_brazier (slow-orbiting obsidian ash motes + dusk incense plume shader uTime)
  {
    const id = 'anim-nightlord-brazier';
    const view = new SanctuaryBraziersView();
    view.syncBraziers([
      makeBrazier(id, 'nightlord_censer_brazier', 0, groundY, 0, {
        kindled: true,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'nightlord_censer_brazier@t=0.2');
    assert.ok(
      view.getKindledFactor(id) > 0.95,
      `kindled nightlord_censer_brazier must start with kindled factor > 0.95 (got ${view.getKindledFactor(id).toFixed(4)})`,
    );
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_NIGHTLORD_BRAZIER_HDR + HDR_EPS,
      `nightlord_censer_brazier@t=0.2 peak HDR must stay <= ${MAX_NIGHTLORD_BRAZIER_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `nightlord_censer_brazier must expose >= 1 visible dusk incense plume shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_NIGHTLORD_BRAZIER_HDR + HDR_EPS,
        `nightlord_censer_brazier@step-${step} peak HDR must stay <= ${MAX_NIGHTLORD_BRAZIER_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `nightlord_censer_brazier@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'nightlord_censer_brazier shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `nightlord_censer_brazier dusk incense plume shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const posDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accPosDelta, 0);
    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);
    assert.ok(
      posDelta + rotDelta > 0.01,
      `nightlord_censer_brazier slow-orbiting obsidian ash motes must animate live across t = 0.2 -> 1.4 (posDelta=${posDelta.toFixed(5)}, rotDelta=${rotDelta.toFixed(5)})`,
    );
    assert.ok(
      posDelta + rotDelta + shaderTimeDelta > 0.25,
      `nightlord_censer_brazier posDelta + rotDelta + shaderTimeDelta must exceed 0.25 (posDelta=${posDelta.toFixed(5)}, rotDelta=${rotDelta.toFixed(5)}, shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'nightlord_censer_brazier@t=1.4');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 6. Kindled vs Unlit Visual Distinction, Smooth `setBrazierKindled` Ramp, `active` Alias & `<= 16m` Proximity Boost (`camPos`)
// ----------------------------------------------------------------------------

test('SanctuaryBraziersView smoothly ramps getKindledFactor monotonically over 20 frames via setBrazierKindled(id, true) with kindled vs unlit HDR brightening (kindledHdrSum > unlitHdrSum, peak HDR <= 1.805) across all 4 kinds, supports active: true alias on setBrazier/syncBraziers, and boosts kindled factor via camPos proximity (FAR (40,64,0) < 0.05 -> CLOSE (2,64,0) > 0.65 within 16.0m)', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(40.0, groundY, 0.0);
  const closeCam = new THREE.Vector3(2.0, groundY, 0.0);

  // Part A: Smooth monotonic 20-frame setBrazierKindled(id, true) ramp without snap + HDR brightening
  {
    const id = 'brazier-ramp-solar';
    const view = new SanctuaryBraziersView();
    view.syncBraziers([
      makeBrazier(id, 'solar_hearth_brazier', 0, groundY, 0, {
        kindled: false,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.1, farCam);

    const unlitFactor = view.getKindledFactor(id);
    assert.ok(
      unlitFactor < 0.05,
      `initial snapped unlit getKindledFactor(${id}) must be < 0.05 (got ${unlitFactor.toFixed(5)})`,
    );
    const unlitSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      unlitSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `unlit brazier peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${unlitSnap.hdrPeakChannel.toFixed(4)})`,
    );

    // Enable kindled state via setBrazierKindled(id, true) WITHOUT snap and tick 20 frames
    assert.equal(
      view.setBrazierKindled(id, true),
      true,
      `setBrazierKindled(${id}, true) must return true for a mounted brazier`,
    );

    let prevFactor = view.getKindledFactor(id);
    let sawIntermediate = false;
    const rampFrames = 20;
    const rampDt = 1 / 30;
    for (let frame = 1; frame <= rampFrames; frame++) {
      view.update(rampDt, 0.1 + frame * rampDt, farCam);
      const curFactor = view.getKindledFactor(id);
      assert.ok(
        Number.isFinite(curFactor) && curFactor >= 0 && curFactor <= 1,
        `frame ${frame}: getKindledFactor must stay finite in [0, 1] (got ${curFactor})`,
      );
      assert.ok(
        curFactor >= prevFactor - 1e-6,
        `frame ${frame}: brazier kindled ramp must be monotonically non-decreasing (${prevFactor.toFixed(5)} -> ${curFactor.toFixed(5)})`,
      );
      if (frame === 1) {
        assert.ok(
          curFactor > 0.0 && curFactor < 0.95,
          `frame 1: setBrazierKindled without snap must ramp smoothly instead of teleporting to 1.0 (got ${curFactor.toFixed(5)})`,
        );
      }
      if (curFactor > 0.05 && curFactor < 0.95) {
        sawIntermediate = true;
      }

      const snap = captureVisibleSnapshot(view.group);
      assert.ok(
        snap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `frame ${frame}: brazier kindled ramp peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `brazier-ramp-frame-${frame}`);
      prevFactor = curFactor;
    }

    assert.equal(
      sawIntermediate,
      true,
      'smooth setBrazierKindled(id, true) ramp must pass through intermediate values in (0.05, 0.95)',
    );
    assert.ok(
      prevFactor > unlitFactor + 0.25,
      `after ${rampFrames} frames, getKindledFactor must ramp upward substantially toward 1 (${unlitFactor.toFixed(5)} -> ${prevFactor.toFixed(5)})`,
    );

    // Continue ticking to settle near 1.0 and confirm kindled HDR brightening
    for (let frame = rampFrames + 1; frame <= 60; frame++) {
      view.update(rampDt, 0.1 + frame * rampDt, farCam);
      const curFactor = view.getKindledFactor(id);
      assert.ok(
        curFactor >= prevFactor - 1e-6 && curFactor <= 1,
        `settle frame ${frame}: getKindledFactor must stay monotonic in [0, 1] (${prevFactor.toFixed(5)} -> ${curFactor.toFixed(5)})`,
      );
      prevFactor = curFactor;
    }
    assert.ok(
      prevFactor > 0.85,
      `settled brazier kindled factor must approach 1.0 (got ${prevFactor.toFixed(5)})`,
    );

    const kindledSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      kindledSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `kindled brazier peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${kindledSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      kindledSnap.hdrBrightnessSum > unlitSnap.hdrBrightnessSum,
      `kindled solar_hearth_brazier must brighten HDR over unlit (unlitHdr=${unlitSnap.hdrBrightnessSum.toFixed(4)}, kindledHdr=${kindledSnap.hdrBrightnessSum.toFixed(4)})`,
    );
    assertCraftStandards(view.group, 'brazier-ramp-kindled');
    view.dispose();
  }

  // Part B: Phase-matched unlit vs kindled HDR brightening across all 4 brazier kinds
  for (const kind of EXPECTED_KINDS) {
    const unlitView = new SanctuaryBraziersView();
    unlitView.syncBraziers([
      makeBrazier(`cmp-unlit-${kind}`, kind, 0, groundY, 0, {
        kindled: false,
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

    const kindledView = new SanctuaryBraziersView();
    kindledView.syncBraziers([
      makeBrazier(`cmp-kindled-${kind}`, kind, 0, groundY, 0, {
        kindled: true,
        snapActive: true,
      }),
    ]);
    kindledView.update(1 / 60, 1.0, farCam);
    const kindledSnap = captureVisibleSnapshot(kindledView.group);
    assert.ok(
      kindledSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `${kind}@kindled peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${kindledSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertCraftStandards(kindledView.group, `${kind}@kindled`);
    kindledView.dispose();

    assert.ok(
      kindledSnap.hdrBrightnessSum > unlitSnap.hdrBrightnessSum,
      `${kind}: kindled brazier HDR sum must strictly exceed unlit while staying <= ${MAX_HDR_UNIFORM} (unlit=${unlitSnap.hdrBrightnessSum.toFixed(4)}, kindled=${kindledSnap.hdrBrightnessSum.toFixed(4)})`,
    );
  }

  // Part C: `active: true` alias on both setBrazier and syncBraziers
  {
    const view = new SanctuaryBraziersView();
    const placedOk = view.setBrazier(
      makeBrazier('alias-active-setbrazier', 'solar_hearth_brazier', -16, groundY, 0, {
        active: true,
        snapActive: true,
      }),
    );
    assert.equal(placedOk, true, 'setBrazier with active: true alias must mount cleanly');
    view.update(1 / 60, 0.5, farCam);
    assert.ok(
      view.getKindledFactor('alias-active-setbrazier') > 0.95,
      `setBrazier({ active: true, snapActive: true }) must raise kindled factor > 0.95 (got ${view.getKindledFactor('alias-active-setbrazier').toFixed(5)})`,
    );

    view.syncBraziers(
      [
        makeBrazier('alias-active-sync', 'tempest_arc_brazier', 16, groundY, 0, {
          active: true,
          snapActive: true,
        }),
        makeBrazier('alias-inactive-sync', 'glacial_cairn_brazier', -16, groundY, 0, {
          active: false,
          snapActive: true,
        }),
      ],
      1 / 60,
      0.6,
      farCam,
    );
    assert.ok(
      view.getKindledFactor('alias-active-sync') > 0.95,
      `syncBraziers({ active: true, snapActive: true }) must raise kindled factor > 0.95 (got ${view.getKindledFactor('alias-active-sync').toFixed(5)})`,
    );
    assert.ok(
      view.getKindledFactor('alias-inactive-sync') < 0.05,
      `syncBraziers({ active: false, snapActive: true }) must keep brazier unlit < 0.05 (got ${view.getKindledFactor('alias-inactive-sync').toFixed(5)})`,
    );
    view.dispose();
  }

  // Part D: camPos proximity boost (FAR (40, 64, 0) holds < 0.05 -> CLOSE (2, 64, 0) raises > 0.65 within 16.0m)
  {
    const id = 'brazier-prox-solar';
    const view = new SanctuaryBraziersView();
    view.syncBraziers([
      makeBrazier(id, 'solar_hearth_brazier', 0, groundY, 0, {
        kindled: false,
        snapActive: true,
      }),
    ]);

    // Camera FAR at (40, 64, 0) — outside SANCTUARY_BRAZIER_PROXIMITY_RADIUS === 16.0m
    for (let tick = 1; tick <= 20; tick++) {
      view.update(1 / 30, tick * (1 / 30), farCam);
      const snap = captureVisibleSnapshot(view.group);
      assert.ok(
        snap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `proximity@FAR tick ${tick} peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
    }
    const farFactor = view.getKindledFactor(id);
    assert.ok(
      farFactor < 0.05,
      `camPos FAR (40, 64, 0) > 16.0m must keep getKindledFactor < 0.05 (got ${farFactor.toFixed(5)})`,
    );

    // Camera CLOSE at (2, 64, 0) — well inside SANCTUARY_BRAZIER_PROXIMITY_RADIUS === 16.0m
    let prevFactor = farFactor;
    let sawIntermediate = false;
    for (let tick = 1; tick <= 60; tick++) {
      // Alternate Vector3 and plain { x, y, z } literal to verify both accepted camPos shapes
      const camArg = tick % 2 === 0 ? { x: 2.0, y: groundY, z: 0.0 } : closeCam;
      view.update(1 / 30, 1.0 + tick * (1 / 30), camArg);
      const curFactor = view.getKindledFactor(id);
      assert.ok(
        Number.isFinite(curFactor) && curFactor >= 0 && curFactor <= 1,
        `proximity@CLOSE tick ${tick}: getKindledFactor must stay finite in [0, 1] (got ${curFactor})`,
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
      `camPos CLOSE (2, 64, 0) within 16.0m must smoothly raise getKindledFactor > 0.65 (got ${prevFactor.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'proximity@CLOSE');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 7. 8-Slot Pooling Capacity, `isWorldPropPoolVisible()`, `setBrazier`/`syncBraziers`/`removeBrazier`/`clear` Lifecycle
// ----------------------------------------------------------------------------

test('SanctuaryBraziersView allocates an 8-slot pool by default, reports isWorldPropPoolVisible() accurately, mounts 8 simultaneous braziers via setBrazier, returns false on a 9th, handles syncBraziers upserts/kind-swaps/drops, removeBrazier & setBrazierKindled return codes, and clear()', () => {
  const scene = new THREE.Scene();
  const view = new SanctuaryBraziersView(scene);
  const farCam = new THREE.Vector3(80, 64, 80);

  assert.equal(
    view.maxSlots,
    8,
    `default SanctuaryBraziersView pool size must be 8 (got ${view.maxSlots})`,
  );
  assert.equal(
    view.isWorldPropPoolVisible(),
    false,
    'fresh empty SanctuaryBraziersView must report isWorldPropPoolVisible() === false',
  );
  assert.equal(
    view.getActiveCount(),
    0,
    'fresh SanctuaryBraziersView must start with getActiveCount() === 0',
  );
  assert.equal(
    view.activeCount(),
    0,
    'fresh SanctuaryBraziersView must start with activeCount() === 0',
  );
  assert.deepEqual(
    [...view.getActiveIds()],
    [],
    'fresh SanctuaryBraziersView must start with empty getActiveIds()',
  );
  assert.equal(
    view.getKindledFactor('missing-brazier'),
    0,
    'getKindledFactor for unknown id must safely return 0',
  );
  assert.equal(
    view.setBrazierKindled('missing-brazier', true),
    false,
    'setBrazierKindled for unknown id must safely return false',
  );
  assert.equal(
    view.removeBrazier('missing-brazier'),
    false,
    'removeBrazier for unknown id must safely return false',
  );

  // Mount 8 simultaneous braziers via setBrazier filling the full default pool
  const eightBraziers: SanctuaryBrazierSlot[] = [];
  const fullPoolIds: string[] = [];
  for (let i = 0; i < 8; i++) {
    const id = `pool-brazier-${String(i).padStart(2, '0')}`;
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    fullPoolIds.push(id);
    const entry = makeBrazier(id, kind, (i % 4) * 18 - 27, 64.0, Math.floor(i / 4) * 18 - 9, {
      kindled: i % 2 === 0,
      snapActive: true,
    });
    eightBraziers.push(entry);
    assert.equal(
      view.setBrazier(entry),
      true,
      `setBrazier(${id}) must return true while pool has capacity`,
    );
  }
  view.update(1 / 60, 0.5, farCam);

  assert.equal(
    view.isWorldPropPoolVisible(),
    true,
    'populated SanctuaryBraziersView must report isWorldPropPoolVisible() === true',
  );
  assert.equal(view.getActiveCount(), 8, 'mounting 8 braziers must set getActiveCount() === 8');
  assert.equal(view.activeCount(), 8, 'mounting 8 braziers must set activeCount() === 8');
  assert.equal(
    view.getActiveCount(),
    view.activeCount(),
    'getActiveCount() must strictly equal activeCount()',
  );
  assert.equal(view.getActiveIds().length, 8, 'getActiveIds().length must be 8');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [...fullPoolIds].sort(),
    'getActiveIds() must contain all 8 mounted brazier IDs',
  );
  assertAllTransformsFinite(view.group, '8-slot-full-pool');

  // 9th brazier beyond 8-slot capacity must cleanly return false without throwing
  const overflowBrazier = makeBrazier(
    'pool-brazier-overflow-09',
    'nightlord_censer_brazier',
    120,
    64,
    120,
    {
      kindled: true,
      snapActive: true,
    },
  );
  let overflowResult = true;
  assert.doesNotThrow(() => {
    overflowResult = view.setBrazier(overflowBrazier);
  }, 'mounting a 9th brazier beyond 8-slot capacity must not throw');
  assert.equal(overflowResult, false, '9th brazier via setBrazier must cleanly return false');
  view.update(1 / 60, 0.6, farCam);
  assert.equal(view.getActiveCount(), 8, '9th brazier must not inflate getActiveCount() beyond 8');
  assert.equal(view.activeCount(), 8, '9th brazier must not inflate activeCount() beyond 8');
  assert.equal(
    view.getActiveIds().length,
    8,
    '9th brazier must not expand getActiveIds() beyond 8',
  );
  assert.equal(
    view.getActiveIds().includes('pool-brazier-overflow-09'),
    false,
    '9th overflow brazier must not be inserted into active IDs',
  );

  // Updating an existing mounted brazier while pool is full must succeed via setBrazier and place alias
  assert.equal(
    view.setBrazier({ ...eightBraziers[0], yaw: 1.25 }),
    true,
    'upserting an existing brazier ID via setBrazier when pool is full must return true',
  );
  assert.equal(
    view.place({ ...eightBraziers[1], yaw: -1.1 }),
    true,
    'upserting an existing brazier ID via place alias when pool is full must return true',
  );
  assert.equal(view.getActiveCount(), 8, 'in-place upsert must preserve getActiveCount() === 8');
  assert.equal(view.activeCount(), 8, 'in-place upsert must preserve activeCount() === 8');

  // removeBrazier return codes & hiding
  const beforeRemoveVisible = captureVisibleSnapshot(view.group).visibleMeshCount;
  assert.equal(
    view.removeBrazier(eightBraziers[0].id),
    true,
    'removeBrazier must return true for a mounted brazier ID',
  );
  assert.equal(view.getActiveCount(), 7, 'removeBrazier must decrement getActiveCount() to 7');
  assert.equal(view.activeCount(), 7, 'removeBrazier must decrement activeCount() to 7');
  assert.equal(
    view.isWorldPropPoolVisible(),
    true,
    'isWorldPropPoolVisible() must remain true while 7 braziers remain mounted',
  );
  assert.equal(
    view.getActiveIds().includes(eightBraziers[0].id),
    false,
    'removed brazier ID must be excluded from getActiveIds()',
  );
  assert.ok(
    captureVisibleSnapshot(view.group).visibleMeshCount < beforeRemoveVisible,
    'removeBrazier must hide meshes of the removed slot',
  );
  assert.equal(
    view.removeBrazier(eightBraziers[0].id),
    false,
    'second removeBrazier on already-removed ID must return false',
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
    'clear() must hide all sanctuary brazier meshes',
  );

  // syncBraziers upserts, kind-swaps & drops (hiding dropped slots)
  const fourBraziers = makeAllFourBraziers(64.0, { kindled: true, snapActive: true });
  view.syncBraziers(fourBraziers, 1 / 60, 0.7, farCam);
  assert.equal(
    view.getActiveCount(),
    4,
    'syncBraziers with 4 entries must set getActiveCount() === 4',
  );
  assert.equal(view.activeCount(), 4, 'syncBraziers with 4 entries must set activeCount() === 4');
  assert.equal(
    view.isWorldPropPoolVisible(),
    true,
    'syncBraziers with 4 entries must set isWorldPropPoolVisible() === true',
  );
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    fourBraziers.map((b) => b.id).sort(),
    'getActiveIds() must match all 4 mounted braziers',
  );
  const snapFour = captureVisibleSnapshot(view.group);
  assert.ok(snapFour.visibleMeshCount >= 16, 'all 4 mounted braziers must be visible');

  // Upsert coords/yaw/scale and kind-swap brazier-solar-1 -> glacial_cairn_brazier
  const swappedBraziers: SanctuaryBrazierSlot[] = [
    makeBrazier(fourBraziers[0].id, 'glacial_cairn_brazier', -22, 64.0, -14, {
      yaw: 0.9,
      scale: 1.05,
      kindled: true,
      snapActive: true,
    }),
    fourBraziers[1],
    fourBraziers[2],
    fourBraziers[3],
  ];
  view.syncBraziers(swappedBraziers, 1 / 60, 0.8, farCam);
  assert.equal(view.getActiveCount(), 4, 'upserts & kind-swaps must keep getActiveCount() === 4');
  assert.equal(view.activeCount(), 4, 'upserts & kind-swaps must keep activeCount() === 4');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    fourBraziers.map((b) => b.id).sort(),
    'kind-swap on existing slot must keep active IDs intact',
  );
  assertAllTransformsFinite(view.group, 'upsert-and-kind-swap');

  // setBrazierKindled return codes (including snap flag)
  assert.equal(
    view.setBrazierKindled(fourBraziers[0].id, false, true),
    true,
    'setBrazierKindled must return true for an active brazier ID',
  );
  view.update(1 / 60, 0.82, farCam);
  assert.ok(
    view.getKindledFactor(fourBraziers[0].id) < 0.05,
    'setBrazierKindled(id, false, true) must snap kindled factor to unlit (< 0.05)',
  );
  assert.equal(
    view.setBrazierKindled(fourBraziers[0].id, true, true),
    true,
    'setBrazierKindled(id, true, true) must return true for an active brazier ID',
  );
  view.update(1 / 60, 0.84, farCam);
  assert.ok(
    view.getKindledFactor(fourBraziers[0].id) > 0.95,
    'setBrazierKindled(id, true, true) must snap kindled factor to kindled (> 0.95)',
  );
  assert.equal(
    view.setBrazierKindled('non-existent-brazier-id', true),
    false,
    'setBrazierKindled must return false for a missing brazier ID',
  );

  // Drop 2 braziers via syncBraziers -> dropped slots must be hidden and excluded from getActiveIds()
  view.syncBraziers([swappedBraziers[0], swappedBraziers[2]], 1 / 60, 0.9, farCam);
  assert.equal(
    view.getActiveCount(),
    2,
    'syncBraziers dropping 2 entries must set getActiveCount() === 2',
  );
  assert.equal(
    view.activeCount(),
    2,
    'syncBraziers dropping 2 entries must set activeCount() === 2',
  );
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [swappedBraziers[0].id, swappedBraziers[2].id].sort(),
    'getActiveIds() must reflect the 2 remaining braziers',
  );
  const snapTwo = captureVisibleSnapshot(view.group);
  assert.ok(
    snapTwo.visibleMeshCount < snapFour.visibleMeshCount,
    `dropped brazier slots must be hidden (${snapTwo.visibleMeshCount} < ${snapFour.visibleMeshCount})`,
  );
  assert.equal(
    view.setBrazierKindled(fourBraziers[1].id, true),
    false,
    'setBrazierKindled must return false for a dropped brazier ID',
  );
  assert.equal(
    view.removeBrazier(fourBraziers[1].id),
    false,
    'removeBrazier must return false for a dropped brazier ID',
  );

  // syncBraziers with 9 entries must cleanly cap at 8 without throwing
  assert.doesNotThrow(
    () => view.syncBraziers([...eightBraziers, overflowBrazier], 1 / 60, 1.0, farCam),
    'syncBraziers with 9 entries beyond 8-slot capacity must not throw',
  );
  assert.equal(view.getActiveCount(), 8, 'syncBraziers must cap getActiveCount() at 8');
  assert.equal(view.activeCount(), 8, 'syncBraziers must cap activeCount() at 8');
  assert.equal(
    view.isWorldPropPoolVisible(),
    true,
    'syncBraziers with active entries must set isWorldPropPoolVisible() === true',
  );
  assert.equal(
    view.getActiveIds().includes('pool-brazier-overflow-09'),
    false,
    'syncBraziers must ignore 9th overflow brazier',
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
    'clear() must hide all sanctuary brazier meshes',
  );

  view.dispose();
});

// ----------------------------------------------------------------------------
// 8. 120-Frame Performance Budget, Full NaN/Infinity Sanitization (Zero Non-Finite Matrix Entries!) & Idempotent dispose()
// ----------------------------------------------------------------------------

test('SanctuaryBraziersView meets 120-frame budget across 8 kindled braziers (< 300ms), sanitizes NaN/Infinity/negative/huge bad inputs & unknown kind with 0 non-finite matrixWorld entries and clean recovery, and disposes idempotently with isWorldPropPoolVisible() === false', () => {
  const scene = new THREE.Scene();
  const view = new SanctuaryBraziersView(scene);
  const camPos = new THREE.Vector3(0, 64, 0);

  const eightBraziers = makeEightBraziers(64.0);
  view.syncBraziers(eightBraziers, 1 / 60, 1.0, camPos);
  assert.equal(view.getActiveCount(), 8, 'all 8 benchmark braziers must be active');
  assert.equal(view.activeCount(), 8, 'all 8 benchmark braziers must be active (activeCount)');

  // Warm up 5 frames
  for (let i = 0; i < 5; i++) {
    camPos.set(Math.sin(i) * 24, 64, Math.cos(i) * 24);
    view.update(1 / 60, 1.0 + i * (1 / 60), camPos);
  }

  // 120-frame zero-hitch budget across 8 kindled sanctuary braziers
  const t0 = performance.now();
  for (let frame = 0; frame < 120; frame++) {
    const t = 2.0 + frame * (1 / 60);
    camPos.set(Math.sin(t) * 26, 64, Math.cos(t) * 24);
    view.update(1 / 60, t, camPos);
  }
  const elapsedMs = performance.now() - t0;
  assert.ok(
    elapsedMs < 300,
    `120-frame SanctuaryBraziersView budget (8 kindled braziers) exceeded: total=${elapsedMs.toFixed(2)}ms (limit < 300ms)`,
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
    for (const brazier of eightBraziers) {
      const kf = view.getKindledFactor(brazier.id);
      assert.ok(
        Number.isFinite(kf) && kf >= 0 && kf <= 1,
        `bad update #${i}: getKindledFactor(${brazier.id}) must remain finite in [0, 1] (got ${kf})`,
      );
    }
  }

  // Batch 1 & Batch 2 (<= 8 entries each so every bad input including unknown kind hits the 8-slot pool)
  const badCamPos = new THREE.Vector3(
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  );
  const badBatches: SanctuaryBrazierSlot[][] = [
    [
      makeBrazier(
        'bad-coords',
        'solar_hearth_brazier',
        Number.NaN,
        Number.POSITIVE_INFINITY,
        Number.NEGATIVE_INFINITY,
      ),
      makeBrazier('bad-yaw-scale', 'glacial_cairn_brazier', 0, 64, 0, {
        yaw: Number.NaN,
        scale: Number.POSITIVE_INFINITY,
      }),
      makeBrazier('bad-scale-neg', 'tempest_arc_brazier', 0, 64, 0, {
        yaw: Number.POSITIVE_INFINITY,
        scale: -3.5,
      }),
      makeBrazier('bad-scale-zero', 'nightlord_censer_brazier', 0, 64, 0, { scale: 0 }),
      makeBrazier('bad-scale-huge', 'nightlord_censer_brazier', 0, 64, 0, { scale: 1e9 }),
      makeBrazier('bad-blend-nan', 'solar_hearth_brazier', 0, 64, 0, {
        activeBlend: Number.NaN,
        snapActive: true,
      } as unknown as Partial<SanctuaryBrazierSlot>),
      makeBrazier('bad-blend-inf', 'glacial_cairn_brazier', 0, 64, 0, {
        activeBlend: Number.POSITIVE_INFINITY,
        snapActive: true,
      } as unknown as Partial<SanctuaryBrazierSlot>),
      makeBrazier(
        'bad-kind',
        'unknown_sanctuary_brazier' as unknown as SanctuaryBrazierKind,
        0,
        64,
        0,
      ),
    ],
    [
      makeBrazier('bad-blend-neginf', 'tempest_arc_brazier', 0, 64, 0, {
        activeBlend: Number.NEGATIVE_INFINITY,
        snapActive: true,
      } as unknown as Partial<SanctuaryBrazierSlot>),
      makeBrazier('bad-blend-neg', 'nightlord_censer_brazier', 0, 64, 0, {
        activeBlend: -4.2,
        snapActive: true,
      } as unknown as Partial<SanctuaryBrazierSlot>),
      makeBrazier('bad-blend-huge', 'glacial_cairn_brazier', 0, 64, 0, {
        activeBlend: 1e6,
        snapActive: true,
      } as unknown as Partial<SanctuaryBrazierSlot>),
      makeBrazier(
        'bad-kind-2',
        'invalid_censer_brazier' as unknown as SanctuaryBrazierKind,
        Number.NaN,
        Number.NaN,
        Number.NaN,
      ),
    ],
  ];

  for (let bIdx = 0; bIdx < badBatches.length; bIdx++) {
    const batch = badBatches[bIdx];
    assert.doesNotThrow(
      () => view.syncBraziers(batch, Number.NaN, Number.POSITIVE_INFINITY, badCamPos),
      `syncBraziers bad batch #${bIdx} (coords/yaw/scale/activeBlend/unknown kind) must not throw`,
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
  view.syncBraziers(eightBraziers, 1 / 60, 6.0, camPos);
  assert.equal(
    view.getActiveCount(),
    8,
    'view must recover cleanly to 8 active braziers after NaN/bad inputs',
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
    eightBraziers.map((b) => b.id).sort(),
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
    view.setBrazier(eightBraziers[0]),
    false,
    'setBrazier() after dispose() must safely return false',
  );
  assert.equal(
    view.place(eightBraziers[0]),
    false,
    'place() after dispose() must safely return false',
  );
  assert.equal(
    view.removeBrazier(eightBraziers[0].id),
    false,
    'removeBrazier() after dispose() must safely return false',
  );
  assert.doesNotThrow(
    () => view.syncBraziers(eightBraziers, 1 / 60, 7.0, camPos),
    'syncBraziers() after dispose() must be a safe no-op',
  );
  assert.equal(
    view.setBrazierKindled(eightBraziers[0].id, true),
    false,
    'setBrazierKindled() after dispose() must safely return false',
  );
  assert.doesNotThrow(
    () => view.update(1 / 60, 7.1, camPos),
    'update() after dispose() must be a safe no-op',
  );
  assert.equal(
    view.getKindledFactor(eightBraziers[0].id),
    0,
    'getKindledFactor() after dispose() must safely return 0',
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
