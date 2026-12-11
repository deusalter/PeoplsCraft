// Unit & Craft Audit tests for Sculpted 3D Heroic War Monuments & Cenotaph Spires
// (`WarMonumentsView` & `createWarMonumentModel`) — Milestone A37: verifies strict
// zero-BoxGeometry, zero-AdditiveBlending (NormalBlending only including every ShaderMaterial),
// sRGB-to-linear decoding (Math.pow(..., 2.2)), horizontal top-cap rim attenuation (ny * ny),
// `'ZYX'` Euler order presence, exact C36 `WAR_MONUMENT_SPECS[k].auraRadiusM` parity
// (`dawn_paladin_cenotaph: 22`, `glacial_vanguard_stele: 18`, `tempest_valkyrie_obelisk: 24`,
// `nightlord_requiem_spire: 20`), high-craft triangle floor (`>= 5,500` and `<= 18,000` tris
// per monument), ZERO unnamed THREE.Mesh or THREE.Group objects across ALL 8 pool slots
// (`slot_0`..`slot_7`) AND all 4 standalone `createWarMonumentModel(kind, { honored })` builds
// (both honored and dormant), WebGL2 ShaderMaterial `color`-attribute safety (comment-stripped
// `vertexShader` check + `vertexColors === true` paired with matching `geometry.attributes.color`),
// non-null defined ShaderMaterial uniforms, clamped HDR (`WAR_MONUMENT_MAX_HDR === 1.8`,
// effective `vertexColor * materialColor <= 1.85`, material colors, `emissive * emissiveIntensity`
// & shader Color uniforms `<= 1.805`, fragment shader `vec3(1.8)` + `min`/`clamp`),
// `WAR_MONUMENT_PROXIMITY_RADIUS === 16.0`, `WAR_MONUMENT_DEFAULT_POOL_SIZE === 8`,
// `WAR_MONUMENT_TOP_CAP_MAX_LINEAR_LUMA === 0.65`, `WAR_MONUMENT_MAX_VERT_COLOR === 0.9`,
// mandatory WORLD-SPACE top-cap linear luminance (`<= 0.655`) & max-vert-color (`<= 0.905`)
// audit across 3 distinct timestamps (`t = 0.0, 0.8, 1.7`) for all 4 honored monuments AND
// dormant `dawn_paladin_cenotaph` with `>= 80` world-upward vertices per monument, strict flush
// grounding (`|minY - 64.0| <= 0.002`) & monumental proportions (solid height in `[4.20, 5.60]`,
// horizontal span in `[2.40, 4.40]`) across BOTH dormant and honored animated frames, live
// animations across `t = 0.2 -> 1.4` for `dawn_paladin_cenotaph` (`rotDelta + shaderTimeDelta > 0.25`,
// `<= 1.77` HDR), `glacial_vanguard_stele` (`rotDelta + shaderTimeDelta > 0.25`, `<= 1.77` HDR),
// `tempest_valkyrie_obelisk` (`rotDelta + shaderTimeDelta > 0.35`, `<= 1.77` HDR), and
// `nightlord_requiem_spire` (`posDelta + rotDelta + shaderTimeDelta > 0.25`, `<= 1.79` HDR),
// dormant vs honored HDR brightening (`honoredHdrSum > dormantHdrSum`, peak HDR `<= 1.805`),
// smooth monotonic 20-frame `setHonored(id, true)` ramp, `active: true` alias on
// `place`/`setMonuments`, `camPos` proximity boost (FAR `(40, 64, 0)` `< 0.05` -> CLOSE
// `(2, 64, 0)` `> 0.65` within `16.0m`), 8-slot pooling capacity, `isWorldPropPoolVisible()`,
// full lifecycle (`place`, `setMonument`, `setMonuments`, `syncMonuments`, `removeMonument`,
// `setHonored`, `clear`), 120-frame performance budget across 8 honored monuments (`< 300ms`),
// full `NaN`/`Infinity` sanitization with zero non-finite `matrixWorld` entries, clean recovery,
// and idempotent `dispose()`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import {
  WAR_MONUMENT_DEFAULT_POOL_SIZE,
  WAR_MONUMENT_KINDS,
  WAR_MONUMENT_MAX_HDR,
  WAR_MONUMENT_MAX_VERT_COLOR,
  WAR_MONUMENT_PROXIMITY_RADIUS,
  WAR_MONUMENT_SPECS,
  WAR_MONUMENT_TOP_CAP_MAX_LINEAR_LUMA,
  WarMonumentsView,
  createWarMonumentModel,
  type WarMonumentKind,
  type WarMonumentModelHandle,
  type WarMonumentSlot,
  type WarMonumentSpec,
} from '../../src/render/warMonumentsView';

const WAR_MONUMENTS_SRC = path.resolve(process.cwd(), 'src/render/warMonumentsView.ts');
const MAX_EFFECTIVE_HDR = 1.85;
const MAX_HDR_UNIFORM = 1.805;
const MAX_PALETTE_HDR = 1.8;
const MAX_DAWN_PALADIN_HDR = 1.77;
const MAX_GLACIAL_VANGUARD_HDR = 1.77;
const MAX_TEMPEST_VALKYRIE_HDR = 1.77;
const MAX_NIGHTLORD_REQUIEM_HDR = 1.79;
const TOP_CAP_MAX_LINEAR_LUMA = 0.65;
const TOP_CAP_LUMA_TOLERANCE = 0.005;
const MAX_VERT_COLOR_TOLERANCE = 0.005;
const FLUSH_GROUND_TOLERANCE = 0.002;
const MIN_MONUMENT_TRIS = 5500;
const MAX_MONUMENT_TRIS = 18000;
const HDR_EPS = 1e-4;

const EXPECTED_KINDS: readonly WarMonumentKind[] = [
  'dawn_paladin_cenotaph',
  'glacial_vanguard_stele',
  'tempest_valkyrie_obelisk',
  'nightlord_requiem_spire',
];

const EXPECTED_C36_AURA_RADIUS_M: Readonly<Record<WarMonumentKind, number>> = {
  dawn_paladin_cenotaph: 22,
  glacial_vanguard_stele: 18,
  tempest_valkyrie_obelisk: 24,
  nightlord_requiem_spire: 20,
};

function makeMonument(
  id: string,
  kind: WarMonumentKind,
  x: number,
  y: number,
  z: number,
  overrides: Partial<WarMonumentSlot> = {},
): WarMonumentSlot {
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

function makeAllFourMonuments(
  baseY = 64.0,
  overrides: Partial<WarMonumentSlot> = {},
): WarMonumentSlot[] {
  return [
    makeMonument('monument-dawn-1', 'dawn_paladin_cenotaph', -18, baseY, -16, {
      yaw: 0.2,
      ...overrides,
    }),
    makeMonument('monument-glacial-1', 'glacial_vanguard_stele', 18, baseY, -16, {
      yaw: -0.35,
      ...overrides,
    }),
    makeMonument('monument-tempest-1', 'tempest_valkyrie_obelisk', -18, baseY, 16, {
      yaw: 0.45,
      ...overrides,
    }),
    makeMonument('monument-nightlord-1', 'nightlord_requiem_spire', 18, baseY, 16, {
      yaw: -0.25,
      ...overrides,
    }),
  ];
}

function makeEightMonuments(baseY = 64.0): WarMonumentSlot[] {
  const entries: WarMonumentSlot[] = [];
  for (let i = 0; i < 8; i++) {
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    const angle = (i / 8) * Math.PI * 2;
    const radius = 26;
    entries.push(
      makeMonument(
        `monument-bench-${i}`,
        kind,
        Math.cos(angle) * radius,
        baseY,
        Math.sin(angle) * radius,
        {
          yaw: angle * 0.5,
          scale: 0.95 + (i % 3) * 0.05,
          honored: true,
          snapActive: true,
        },
      ),
    );
  }
  return entries;
}

function stepToTime(
  view: WarMonumentsView,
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
    `${label}: createWarMonumentModel() must return a THREE.Object3D or WarMonumentModelHandle with .group/.root`,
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
// 1. Static Source, C36 auraRadiusM Parity (22, 18, 24, 20), 3D Craft, High-Craft Tri Floor (>= 5,500 tris), Zero Unnamed Meshes/Groups Across All 8 Slots & createWarMonumentModel, WebGL2 Shader Safety & Non-Null Uniforms
// ----------------------------------------------------------------------------

test('WarMonumentsView & createWarMonumentModel enforce zero BoxGeometry, zero AdditiveBlending, sRGB-to-linear decoding, horizontal top-cap rim attenuation, ZYX Euler order, exact C36 auraRadiusM parity (22, 18, 24, 20), high-craft triangle floor ([5500, 18000] tris/monument), ZERO unnamed meshes/groups across all 8 pool slots and all 4 standalone models (honored & dormant), WebGL2 color-attribute safety & non-null uniforms, clamped HDR <= 1.8, and vec3(1.8) shader clamps', () => {
  const src = fs.readFileSync(WAR_MONUMENTS_SRC, 'utf8');
  assert.equal(
    /\bBoxGeometry\b/.test(src),
    false,
    'src/render/warMonumentsView.ts must contain ZERO BoxGeometry',
  );
  assert.equal(
    /\bBoxBufferGeometry\b/.test(src),
    false,
    'src/render/warMonumentsView.ts must contain ZERO BoxBufferGeometry',
  );
  assert.equal(
    /\bAdditiveBlending\b/.test(src),
    false,
    'src/render/warMonumentsView.ts must contain ZERO AdditiveBlending',
  );
  assert.ok(
    /Math\.pow\s*\([^)]*,\s*2\.2\s*\)/.test(src),
    'src/render/warMonumentsView.ts must include sRGB-to-linear decoding via Math.pow(..., 2.2)',
  );
  assert.ok(
    /\bny\s*\*\s*ny\b/.test(src),
    'src/render/warMonumentsView.ts vertex baker must include horizontal top-cap rim attenuation (ny * ny)',
  );
  assert.ok(
    /['"]ZYX['"]/.test(src),
    'src/render/warMonumentsView.ts must configure ZYX Euler order for sculpted/articulated monument rigs',
  );

  assert.equal(
    WAR_MONUMENT_MAX_HDR,
    1.8,
    `WAR_MONUMENT_MAX_HDR must be strictly 1.8 (got ${WAR_MONUMENT_MAX_HDR})`,
  );
  assert.equal(
    WAR_MONUMENT_PROXIMITY_RADIUS,
    16.0,
    `WAR_MONUMENT_PROXIMITY_RADIUS must be strictly 16.0 (got ${WAR_MONUMENT_PROXIMITY_RADIUS})`,
  );
  assert.equal(
    WAR_MONUMENT_DEFAULT_POOL_SIZE,
    8,
    `WAR_MONUMENT_DEFAULT_POOL_SIZE must be strictly 8 (got ${WAR_MONUMENT_DEFAULT_POOL_SIZE})`,
  );
  assert.equal(
    WAR_MONUMENT_TOP_CAP_MAX_LINEAR_LUMA,
    0.65,
    `WAR_MONUMENT_TOP_CAP_MAX_LINEAR_LUMA must be strictly 0.65 (got ${WAR_MONUMENT_TOP_CAP_MAX_LINEAR_LUMA})`,
  );
  assert.equal(
    WAR_MONUMENT_MAX_VERT_COLOR,
    0.9,
    `WAR_MONUMENT_MAX_VERT_COLOR must be strictly 0.9 (got ${WAR_MONUMENT_MAX_VERT_COLOR})`,
  );

  assert.equal(
    WAR_MONUMENT_KINDS.length,
    EXPECTED_KINDS.length,
    `WAR_MONUMENT_KINDS must contain exactly ${EXPECTED_KINDS.length} war monument kinds`,
  );
  assert.deepEqual(
    [...WAR_MONUMENT_KINDS],
    [...EXPECTED_KINDS],
    'WAR_MONUMENT_KINDS must contain the exact 4 sculpted war monument kinds',
  );

  for (const kind of EXPECTED_KINDS) {
    const spec: WarMonumentSpec = WAR_MONUMENT_SPECS[kind];
    assert.ok(spec, `WAR_MONUMENT_SPECS.${kind} must be defined`);
    assert.equal(spec.kind, kind, `WAR_MONUMENT_SPECS.${kind}.kind must match key`);
    assert.ok(
      typeof spec.label === 'string' && spec.label.trim().length > 0,
      `WAR_MONUMENT_SPECS.${kind}.label must be a non-empty string`,
    );
    assert.equal(
      spec.auraRadiusM,
      EXPECTED_C36_AURA_RADIUS_M[kind],
      `WAR_MONUMENT_SPECS.${kind}.auraRadiusM must match exact C36 parity (${EXPECTED_C36_AURA_RADIUS_M[kind]}m, got ${String(spec.auraRadiusM)})`,
    );

    const specRec = spec as unknown as Record<string, unknown>;
    assert.ok(
      Object.keys(specRec).length >= 3,
      `WAR_MONUMENT_SPECS.${kind} must provide complete structured metadata`,
    );
    if ('approxHeight' in specRec && specRec.approxHeight !== undefined) {
      assert.ok(
        typeof specRec.approxHeight === 'number' &&
          Number.isFinite(specRec.approxHeight) &&
          specRec.approxHeight >= 4.2 &&
          specRec.approxHeight <= 5.6,
        `WAR_MONUMENT_SPECS.${kind}.approxHeight must be finite in [4.20, 5.60] (got ${String(specRec.approxHeight)})`,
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
            (specRec[spanKey] as number) >= 2.4 &&
            (specRec[spanKey] as number) <= 4.4,
          `WAR_MONUMENT_SPECS.${kind}.${spanKey} must be finite in [2.40, 4.40] (got ${String(specRec[spanKey])})`,
        );
      }
    }
    for (const dimKey of [
      'approxRadius',
      'baseRadius',
      'plinthRadius',
      'footprintRadius',
      'defaultScale',
      'tierCount',
    ] as const) {
      if (dimKey in specRec && specRec[dimKey] !== undefined) {
        assert.ok(
          typeof specRec[dimKey] === 'number' &&
            Number.isFinite(specRec[dimKey] as number) &&
            (specRec[dimKey] as number) > 0,
          `WAR_MONUMENT_SPECS.${kind}.${dimKey} must be finite > 0 (got ${String(specRec[dimKey])})`,
        );
      }
    }
    if ('accentHex' in specRec && specRec.accentHex !== undefined) {
      assert.ok(
        typeof specRec.accentHex === 'number' &&
          Number.isFinite(specRec.accentHex) &&
          specRec.accentHex >= 0 &&
          specRec.accentHex <= 0xffffff,
        `WAR_MONUMENT_SPECS.${kind}.accentHex must be a valid 24-bit RGB hex integer (got ${String(specRec.accentHex)})`,
      );
    }
    if ('maxHdr' in specRec && specRec.maxHdr !== undefined) {
      assert.ok(
        typeof specRec.maxHdr === 'number' &&
          Number.isFinite(specRec.maxHdr) &&
          specRec.maxHdr > 0 &&
          specRec.maxHdr <= MAX_PALETTE_HDR,
        `WAR_MONUMENT_SPECS.${kind}.maxHdr must be in (0, ${MAX_PALETTE_HDR}] (got ${String(specRec.maxHdr)})`,
      );
    }
    for (const textKey of [
      'monumentTheme',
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
          `WAR_MONUMENT_SPECS.${kind}.${textKey} must be a non-empty string`,
        );
      }
    }
  }

  // Mount ALL 4 kinds across ALL 8 pool slots (`slot_0`..`slot_7`, honored: true, snapActive: true)
  const scene = new THREE.Scene();
  const view = new WarMonumentsView(scene);
  assert.equal(
    view.group.parent,
    scene,
    'WarMonumentsView must mount its group into the supplied scene',
  );
  assert.equal(
    view.root,
    view.group,
    'WarMonumentsView.root must alias WarMonumentsView.group',
  );
  assert.equal(
    view.maxSlots,
    WAR_MONUMENT_DEFAULT_POOL_SIZE,
    `WarMonumentsView must allocate ${WAR_MONUMENT_DEFAULT_POOL_SIZE} pool slots by default`,
  );

  for (let i = 0; i < WAR_MONUMENT_DEFAULT_POOL_SIZE; i++) {
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    const mounted = view.place(
      makeMonument(`slot_${i}`, kind, (i % 4) * 18 - 27, 64.0, Math.floor(i / 4) * 18 - 9, {
        yaw: i * 0.25,
        honored: true,
        snapActive: true,
      }),
    );
    assert.equal(
      mounted,
      true,
      `place('slot_${i}') must mount cleanly into the 8-slot pool`,
    );
  }
  view.update(1 / 60, 1.0);
  assert.equal(
    view.getActiveCount(),
    8,
    'all 8 war monument slots must be active simultaneously (getActiveCount)',
  );
  assert.equal(
    view.activeCount(),
    8,
    'all 8 war monument slots must be active simultaneously (activeCount)',
  );
  assert.equal(
    view.isWorldPropPoolVisible(),
    true,
    'isWorldPropPoolVisible() must be true when all 8 monument slots are mounted',
  );

  // Traverse EVERY THREE.Mesh and THREE.Group across ALL 8 pool slots
  const stats = assertCraftStandards(
    view.group,
    'WarMonumentsView(all-8-slots@honored=true)',
  );
  assertAllTransformsFinite(view.group, 'WarMonumentsView(all-8-slots@honored=true)');

  assert.ok(
    stats.totalGroups >= 8,
    `expected structured named THREE.Group hierarchy across all 8 pool slots (got ${stats.totalGroups})`,
  );
  assert.ok(
    stats.totalMeshes >= 32,
    `expected richly sculpted multi-part war monuments across 8 slots with >= 32 meshes (got ${stats.totalMeshes})`,
  );
  assert.ok(
    stats.visibleMeshes >= 32,
    `expected >= 32 visible sculpted meshes across all 8 honored war monuments (got ${stats.visibleMeshes})`,
  );
  assert.ok(
    stats.visibleTriangles >= 8 * MIN_MONUMENT_TRIS &&
      stats.visibleTriangles <= 8 * MAX_MONUMENT_TRIS,
    `expected high-craft visible triangle budget across all 8 honored war monuments in [${8 * MIN_MONUMENT_TRIS}, ${8 * MAX_MONUMENT_TRIS}] (got ${stats.visibleTriangles})`,
  );
  assert.ok(
    stats.visibleShaderMaterials >= 8,
    `expected >= 8 active ShaderMaterials across all 8 honored war monuments (got ${stats.visibleShaderMaterials})`,
  );

  // Instantiate every kind via standalone createWarMonumentModel(kind, { honored: true }) AND { honored: false }
  for (const kind of EXPECTED_KINDS) {
    const honoredStandalone: WarMonumentModelHandle = createWarMonumentModel(kind, {
      honored: true,
    });
    const honoredRoot = extractStandaloneModelRoot(
      honoredStandalone,
      `createWarMonumentModel(${kind}, { honored: true })`,
    );
    const honoredStats = assertCraftStandards(
      honoredRoot,
      `createWarMonumentModel(${kind}, { honored: true })`,
    );
    assertAllTransformsFinite(
      honoredRoot,
      `createWarMonumentModel(${kind}, { honored: true })`,
    );
    assert.ok(
      honoredStats.totalMeshes >= 4,
      `createWarMonumentModel(${kind}, { honored: true }) must contain >= 4 sculpted meshes (got ${honoredStats.totalMeshes})`,
    );
    assert.ok(
      honoredStats.totalTriangles >= MIN_MONUMENT_TRIS &&
        honoredStats.totalTriangles <= MAX_MONUMENT_TRIS,
      `createWarMonumentModel(${kind}, { honored: true }) total triangles must be in [${MIN_MONUMENT_TRIS}, ${MAX_MONUMENT_TRIS}] (got ${honoredStats.totalTriangles})`,
    );
    assert.ok(
      honoredStats.visibleTriangles >= MIN_MONUMENT_TRIS &&
        honoredStats.visibleTriangles <= MAX_MONUMENT_TRIS,
      `createWarMonumentModel(${kind}, { honored: true }) visible triangles must be in [${MIN_MONUMENT_TRIS}, ${MAX_MONUMENT_TRIS}] (got ${honoredStats.visibleTriangles})`,
    );
    assert.ok(
      honoredStats.shaderMaterials >= 1,
      `createWarMonumentModel(${kind}, { honored: true }) must contain >= 1 ShaderMaterial (got ${honoredStats.shaderMaterials})`,
    );
    disposeStandaloneModel(
      honoredStandalone,
      `createWarMonumentModel(${kind}, { honored: true })`,
    );

    const dormantStandalone: WarMonumentModelHandle = createWarMonumentModel(kind, {
      honored: false,
    });
    const dormantRoot = extractStandaloneModelRoot(
      dormantStandalone,
      `createWarMonumentModel(${kind}, { honored: false })`,
    );
    const dormantStats = assertCraftStandards(
      dormantRoot,
      `createWarMonumentModel(${kind}, { honored: false })`,
    );
    assertAllTransformsFinite(
      dormantRoot,
      `createWarMonumentModel(${kind}, { honored: false })`,
    );
    assert.ok(
      dormantStats.totalTriangles >= MIN_MONUMENT_TRIS &&
        dormantStats.totalTriangles <= MAX_MONUMENT_TRIS,
      `createWarMonumentModel(${kind}, { honored: false }) total triangles must be in [${MIN_MONUMENT_TRIS}, ${MAX_MONUMENT_TRIS}] (got ${dormantStats.totalTriangles})`,
    );
    disposeStandaloneModel(
      dormantStandalone,
      `createWarMonumentModel(${kind}, { honored: false })`,
    );
  }

  view.dispose();
  assert.equal(view.group.parent, null, 'dispose() must detach group from scene');
});

// ----------------------------------------------------------------------------
// 2. World-Space Top-Cap Linear Luminance (<= 0.655) & Max-Vert-Color (<= 0.905) Audit Across 3 Timestamps
// ----------------------------------------------------------------------------

test('All 4 honored WarMonumentsView monuments AND dormant dawn_paladin_cenotaph satisfy max-vert-color (<= 0.905) and WORLD-SPACE top-cap linear luminance guard (worldNormal.y > 0.5 => luma <= 0.655) across t = 0.0, 0.8, 1.7 with >= 80 world-upward vertices per monument', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(40.0, groundY, 0.0);
  const maxAllowedVertChannel = WAR_MONUMENT_MAX_VERT_COLOR + MAX_VERT_COLOR_TOLERANCE;
  const maxAllowedLuma = TOP_CAP_MAX_LINEAR_LUMA + TOP_CAP_LUMA_TOLERANCE;
  const timestamps = [0.0, 0.8, 1.7] as const;
  const view = new WarMonumentsView();
  const normalMatrix = new THREE.Matrix3();
  const worldNormal = new THREE.Vector3();

  const auditCases: Array<{
    label: string;
    id: string;
    kind: WarMonumentKind;
    honored: boolean;
  }> = [
    ...EXPECTED_KINDS.map((kind) => ({
      label: `${kind}[honored]`,
      id: `topcap-honored-${kind}`,
      kind,
      honored: true,
    })),
    {
      label: 'dawn_paladin_cenotaph[dormant]',
      id: 'topcap-dormant-dawn_paladin_cenotaph',
      kind: 'dawn_paladin_cenotaph',
      honored: false,
    },
  ];

  for (const auditCase of auditCases) {
    view.clear();
    view.setMonuments(
      [
        makeMonument(auditCase.id, auditCase.kind, 0, groundY, 0, {
          honored: auditCase.honored,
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
      if (auditCase.honored) {
        assert.ok(
          view.getHonoredFactor(auditCase.id) > 0.95,
          `${auditCase.label}@t=${targetTime}: expected snapped honored factor > 0.95 (got ${view.getHonoredFactor(auditCase.id).toFixed(4)})`,
        );
      } else {
        assert.ok(
          view.getHonoredFactor(auditCase.id) < 0.05,
          `${auditCase.label}@t=${targetTime}: expected snapped dormant factor < 0.05 (got ${view.getHonoredFactor(auditCase.id).toFixed(4)})`,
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
// 3. Strict Flush Grounding (|minY - 64.0| <= 0.002) & Monumental Proportions
// ----------------------------------------------------------------------------

test('All 4 WarMonumentsView monuments seat strictly flush on ground (|minY - 64.0| <= 0.002) with solid height in [4.20, 5.60] and horizontal span in [2.40, 4.40] across BOTH dormant and honored animated frames', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(40.0, groundY, 0.0);
  const view = new WarMonumentsView();

  for (const kind of EXPECTED_KINDS) {
    // State A: Dormant (honored: false, snapActive: true) at t = 0.2
    view.clear();
    view.setMonuments([
      makeMonument(`ground-dormant-${kind}`, kind, 0, groundY, 0, {
        honored: false,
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
      `${kind}@dormant: monument plinth must seat strictly flush on ground (minY - ${groundY} = ${dormantMinYDelta.toFixed(6)}, required in [-0.002, 0.002])`,
    );
    assert.ok(
      dormantSolidHeight >= 4.2 && dormantSolidHeight <= 5.6,
      `${kind}@dormant: solid height must be in [4.20, 5.60] (maxY - ${groundY} = ${dormantSolidHeight.toFixed(4)})`,
    );
    assert.ok(
      dormantHorizSpan >= 2.4 && dormantHorizSpan <= 4.4,
      `${kind}@dormant: horizontal span must be in [2.40, 4.40] (spanX=${dormantSpanX.toFixed(4)}, spanZ=${dormantSpanZ.toFixed(4)})`,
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

    // State B: Honored animated frames (honored: true, snapActive: true) at t = 0.2 and t = 1.4
    view.clear();
    view.setMonuments([
      makeMonument(`ground-honored-${kind}`, kind, 0, groundY, 0, {
        honored: true,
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
        `${kind}@honored@t=${targetTime}: expected activeCount() === 1`,
      );

      const honoredBounds = computeVisibleStructuralWorldBounds(view.group);
      assert.ok(
        honoredBounds.structuralMeshCount >= 1,
        `${kind}@honored@t=${targetTime}: expected >= 1 visible opaque structural mesh (got ${honoredBounds.structuralMeshCount})`,
      );
      assert.equal(
        honoredBounds.box.isEmpty(),
        false,
        `${kind}@honored@t=${targetTime}: structural bounding box must be non-empty`,
      );
      assert.ok(
        Number.isFinite(honoredBounds.box.min.x) &&
          Number.isFinite(honoredBounds.box.min.y) &&
          Number.isFinite(honoredBounds.box.min.z) &&
          Number.isFinite(honoredBounds.box.max.x) &&
          Number.isFinite(honoredBounds.box.max.y) &&
          Number.isFinite(honoredBounds.box.max.z),
        `${kind}@honored@t=${targetTime}: structural bounding box extents must be finite`,
      );

      const honoredMinYDelta = honoredBounds.box.min.y - groundY;
      const honoredSolidHeight = honoredBounds.box.max.y - groundY;
      const honoredSpanX = honoredBounds.box.max.x - honoredBounds.box.min.x;
      const honoredSpanZ = honoredBounds.box.max.z - honoredBounds.box.min.z;
      const honoredHorizSpan = Math.max(honoredSpanX, honoredSpanZ);

      assert.ok(
        Math.abs(honoredMinYDelta) <= FLUSH_GROUND_TOLERANCE,
        `${kind}@honored@t=${targetTime}: monument plinth must seat strictly flush on ground (minY - ${groundY} = ${honoredMinYDelta.toFixed(6)}, required in [-0.002, 0.002])`,
      );
      assert.ok(
        honoredSolidHeight >= 4.2 && honoredSolidHeight <= 5.6,
        `${kind}@honored@t=${targetTime}: solid height must be in [4.20, 5.60] (maxY - ${groundY} = ${honoredSolidHeight.toFixed(4)})`,
      );
      assert.ok(
        honoredHorizSpan >= 2.4 && honoredHorizSpan <= 4.4,
        `${kind}@honored@t=${targetTime}: horizontal span must be in [2.40, 4.40] (spanX=${honoredSpanX.toFixed(4)}, spanZ=${honoredSpanZ.toFixed(4)})`,
      );
      assert.ok(
        Number.isFinite(honoredSpanX) &&
          Number.isFinite(honoredSpanZ) &&
          honoredSpanX > 1.0 &&
          honoredSpanZ > 1.0 &&
          honoredSpanX <= 4.4 &&
          honoredSpanZ <= 4.4,
        `${kind}@honored@t=${targetTime}: both horizontal axes must stay finite, substantial (> 1.0), and <= 4.40 (spanX=${honoredSpanX.toFixed(4)}, spanZ=${honoredSpanZ.toFixed(4)})`,
      );

      const honoredCraft = assertCraftStandards(
        view.group,
        `grounding(${kind}@honored@t=${targetTime})`,
      );
      assert.ok(
        honoredCraft.visibleTriangles >= MIN_MONUMENT_TRIS &&
          honoredCraft.visibleTriangles <= MAX_MONUMENT_TRIS,
        `${kind}@honored@t=${targetTime}: single mounted monument visible triangles must be in [${MIN_MONUMENT_TRIS}, ${MAX_MONUMENT_TRIS}] (got ${honoredCraft.visibleTriangles})`,
      );
      assertAllTransformsFinite(view.group, `grounding(${kind}@honored@t=${targetTime})`);
    }
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 4. `dawn_paladin_cenotaph` & `glacial_vanguard_stele` Live Animations (t = 0.2 -> 1.4)
// ----------------------------------------------------------------------------

test('dawn_paladin_cenotaph rotates solar sunburst halo & sways war pennants + advances oath brazier shader uTime (rotDelta + shaderTimeDelta > 0.25, <= 1.77 HDR), and glacial_vanguard_stele rotates hexagonal ice-ward halo ring + advances ice-ward veil shader uTime (rotDelta + shaderTimeDelta > 0.25, <= 1.77 HDR)', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(40.0, groundY, 0.0);

  // Part A: dawn_paladin_cenotaph (solar sunburst halo + swaying war pennants + oath brazier shader uTime)
  {
    const id = 'anim-dawn-paladin';
    const view = new WarMonumentsView();
    view.setMonuments([
      makeMonument(id, 'dawn_paladin_cenotaph', 0, groundY, 0, {
        honored: true,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'dawn_paladin_cenotaph@t=0.2');
    assert.ok(
      view.getHonoredFactor(id) > 0.95,
      `honored dawn_paladin_cenotaph must start with honored factor > 0.95 (got ${view.getHonoredFactor(id).toFixed(4)})`,
    );
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_DAWN_PALADIN_HDR + HDR_EPS,
      `dawn_paladin_cenotaph@t=0.2 peak HDR must stay <= ${MAX_DAWN_PALADIN_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `dawn_paladin_cenotaph must expose >= 1 visible oath brazier shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_DAWN_PALADIN_HDR + HDR_EPS,
        `dawn_paladin_cenotaph@step-${step} peak HDR must stay <= ${MAX_DAWN_PALADIN_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `dawn_paladin_cenotaph@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'dawn_paladin_cenotaph shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `dawn_paladin_cenotaph oath brazier shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);
    assert.ok(
      rotDelta > 0.01,
      `dawn_paladin_cenotaph solar sunburst halo & war pennants must rotate/sway live across t = 0.2 -> 1.4 (rotDelta=${rotDelta.toFixed(5)} rad)`,
    );
    assert.ok(
      rotDelta + shaderTimeDelta > 0.25,
      `dawn_paladin_cenotaph rotDelta + shaderTimeDelta must exceed 0.25 (rotDelta=${rotDelta.toFixed(5)}, shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'dawn_paladin_cenotaph@t=1.4');
    view.dispose();
  }

  // Part B: glacial_vanguard_stele (hexagonal ice-ward halo ring + ice-ward veil shader uTime)
  {
    const id = 'anim-glacial-vanguard';
    const view = new WarMonumentsView();
    view.setMonuments([
      makeMonument(id, 'glacial_vanguard_stele', 0, groundY, 0, {
        honored: true,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'glacial_vanguard_stele@t=0.2');
    assert.ok(
      view.getHonoredFactor(id) > 0.95,
      `honored glacial_vanguard_stele must start with honored factor > 0.95 (got ${view.getHonoredFactor(id).toFixed(4)})`,
    );
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_GLACIAL_VANGUARD_HDR + HDR_EPS,
      `glacial_vanguard_stele@t=0.2 peak HDR must stay <= ${MAX_GLACIAL_VANGUARD_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `glacial_vanguard_stele must expose >= 1 visible ice-ward veil shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_GLACIAL_VANGUARD_HDR + HDR_EPS,
        `glacial_vanguard_stele@step-${step} peak HDR must stay <= ${MAX_GLACIAL_VANGUARD_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `glacial_vanguard_stele@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'glacial_vanguard_stele shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `glacial_vanguard_stele ice-ward veil shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);
    assert.ok(
      rotDelta > 0.01,
      `glacial_vanguard_stele hexagonal ice-ward halo ring must rotate live across t = 0.2 -> 1.4 (rotDelta=${rotDelta.toFixed(5)} rad)`,
    );
    assert.ok(
      rotDelta + shaderTimeDelta > 0.25,
      `glacial_vanguard_stele rotDelta + shaderTimeDelta must exceed 0.25 (rotDelta=${rotDelta.toFixed(5)}, shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'glacial_vanguard_stele@t=1.4');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 5. `tempest_valkyrie_obelisk` & `nightlord_requiem_spire` Live Articulation (t = 0.2 -> 1.4)
// ----------------------------------------------------------------------------

test('tempest_valkyrie_obelisk animates counter-rotating storm-conductor astrolabe rings & breathing wings + advances gale-oath ribbon shader uTime (rotDelta + shaderTimeDelta > 0.35, <= 1.77 HDR), and nightlord_requiem_spire animates orbiting obsidian rune shards, eclipsed crescent halo & levitating requiem sword + advances violet mist corona shader uTime (posDelta + rotDelta + shaderTimeDelta > 0.25, <= 1.79 HDR)', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(40.0, groundY, 0.0);

  // Part A: tempest_valkyrie_obelisk
  {
    const id = 'anim-tempest-valkyrie';
    const view = new WarMonumentsView();
    view.setMonuments([
      makeMonument(id, 'tempest_valkyrie_obelisk', 0, groundY, 0, {
        honored: true,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'tempest_valkyrie_obelisk@t=0.2');
    assert.ok(
      view.getHonoredFactor(id) > 0.95,
      `honored tempest_valkyrie_obelisk must start with honored factor > 0.95 (got ${view.getHonoredFactor(id).toFixed(4)})`,
    );
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_TEMPEST_VALKYRIE_HDR + HDR_EPS,
      `tempest_valkyrie_obelisk@t=0.2 peak HDR must stay <= ${MAX_TEMPEST_VALKYRIE_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `tempest_valkyrie_obelisk must expose >= 1 visible gale-oath ribbon shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_TEMPEST_VALKYRIE_HDR + HDR_EPS,
        `tempest_valkyrie_obelisk@step-${step} peak HDR must stay <= ${MAX_TEMPEST_VALKYRIE_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `tempest_valkyrie_obelisk@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'tempest_valkyrie_obelisk shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `tempest_valkyrie_obelisk gale-oath ribbon shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);
    assert.ok(
      rotDelta > 0.02,
      `tempest_valkyrie_obelisk counter-rotating astrolabe rings & breathing wings must animate live across t = 0.2 -> 1.4 (rotDelta=${rotDelta.toFixed(5)} rad)`,
    );
    assert.ok(
      rotDelta + shaderTimeDelta > 0.35,
      `tempest_valkyrie_obelisk rotDelta + shaderTimeDelta must exceed 0.35 (rotDelta=${rotDelta.toFixed(5)}, shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'tempest_valkyrie_obelisk@t=1.4');
    view.dispose();
  }

  // Part B: nightlord_requiem_spire
  {
    const id = 'anim-nightlord-requiem';
    const view = new WarMonumentsView();
    view.setMonuments([
      makeMonument(id, 'nightlord_requiem_spire', 0, groundY, 0, {
        honored: true,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'nightlord_requiem_spire@t=0.2');
    assert.ok(
      view.getHonoredFactor(id) > 0.95,
      `honored nightlord_requiem_spire must start with honored factor > 0.95 (got ${view.getHonoredFactor(id).toFixed(4)})`,
    );
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_NIGHTLORD_REQUIEM_HDR + HDR_EPS,
      `nightlord_requiem_spire@t=0.2 peak HDR must stay <= ${MAX_NIGHTLORD_REQUIEM_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `nightlord_requiem_spire must expose >= 1 visible violet mist corona shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_NIGHTLORD_REQUIEM_HDR + HDR_EPS,
        `nightlord_requiem_spire@step-${step} peak HDR must stay <= ${MAX_NIGHTLORD_REQUIEM_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `nightlord_requiem_spire@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'nightlord_requiem_spire shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `nightlord_requiem_spire violet mist corona shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const posDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accPosDelta, 0);
    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);
    assert.ok(
      posDelta + rotDelta > 0.01,
      `nightlord_requiem_spire orbiting obsidian rune shards, crescent halo & levitating sword must animate across t = 0.2 -> 1.4 (posDelta=${posDelta.toFixed(5)}, rotDelta=${rotDelta.toFixed(5)})`,
    );
    assert.ok(
      posDelta + rotDelta + shaderTimeDelta > 0.25,
      `nightlord_requiem_spire posDelta + rotDelta + shaderTimeDelta must exceed 0.25 (posDelta=${posDelta.toFixed(5)}, rotDelta=${rotDelta.toFixed(5)}, shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'nightlord_requiem_spire@t=1.4');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 6. Dormant vs Honored Visual Distinction, Smooth `setHonored` Ramp, `active` Alias & `<= 16m` Proximity Boost (`camPos`)
// ----------------------------------------------------------------------------

test('WarMonumentsView smoothly ramps getHonoredFactor monotonically over 20 frames via setHonored(id, true) with honored vs dormant HDR brightening (honoredHdrSum > dormantHdrSum, peak HDR <= 1.805) across all 4 kinds, supports active: true alias on place/setMonuments, and boosts honored factor via camPos proximity (FAR (40,64,0) < 0.05 -> CLOSE (2,64,0) > 0.65 within 16.0m)', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(40.0, groundY, 0.0);
  const closeCam = new THREE.Vector3(2.0, groundY, 0.0);

  // Part A: Smooth monotonic 20-frame setHonored(id, true) ramp without snap + HDR brightening
  {
    const id = 'monument-ramp-dawn';
    const view = new WarMonumentsView();
    view.setMonuments([
      makeMonument(id, 'dawn_paladin_cenotaph', 0, groundY, 0, {
        honored: false,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.1, farCam);

    const dormantFactor = view.getHonoredFactor(id);
    assert.ok(
      dormantFactor < 0.05,
      `initial snapped dormant getHonoredFactor(${id}) must be < 0.05 (got ${dormantFactor.toFixed(5)})`,
    );
    const dormantSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      dormantSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `dormant monument peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${dormantSnap.hdrPeakChannel.toFixed(4)})`,
    );

    // Enable honored state via setHonored(id, true) WITHOUT snap and tick 20 frames
    assert.equal(
      view.setHonored(id, true),
      true,
      `setHonored(${id}, true) must return true for a mounted monument`,
    );

    let prevFactor = view.getHonoredFactor(id);
    let sawIntermediate = false;
    const rampFrames = 20;
    const rampDt = 1 / 30;
    for (let frame = 1; frame <= rampFrames; frame++) {
      view.update(rampDt, 0.1 + frame * rampDt, farCam);
      const curFactor = view.getHonoredFactor(id);
      assert.ok(
        Number.isFinite(curFactor) && curFactor >= 0 && curFactor <= 1,
        `frame ${frame}: getHonoredFactor must stay finite in [0, 1] (got ${curFactor})`,
      );
      assert.ok(
        curFactor >= prevFactor - 1e-6,
        `frame ${frame}: monument honored ramp must be monotonically non-decreasing (${prevFactor.toFixed(5)} -> ${curFactor.toFixed(5)})`,
      );
      if (frame === 1) {
        assert.ok(
          curFactor > 0.0 && curFactor < 0.95,
          `frame 1: setHonored without snap must ramp smoothly instead of teleporting to 1.0 (got ${curFactor.toFixed(5)})`,
        );
      }
      if (curFactor > 0.05 && curFactor < 0.95) {
        sawIntermediate = true;
      }

      const snap = captureVisibleSnapshot(view.group);
      assert.ok(
        snap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `frame ${frame}: monument honored ramp peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `monument-ramp-frame-${frame}`);
      prevFactor = curFactor;
    }

    assert.equal(
      sawIntermediate,
      true,
      'smooth setHonored(id, true) ramp must pass through intermediate values in (0.05, 0.95)',
    );
    assert.ok(
      prevFactor > dormantFactor + 0.25,
      `after ${rampFrames} frames, getHonoredFactor must ramp upward substantially toward 1 (${dormantFactor.toFixed(5)} -> ${prevFactor.toFixed(5)})`,
    );

    // Continue ticking to settle near 1.0 and confirm honored HDR brightening
    for (let frame = rampFrames + 1; frame <= 60; frame++) {
      view.update(rampDt, 0.1 + frame * rampDt, farCam);
      const curFactor = view.getHonoredFactor(id);
      assert.ok(
        curFactor >= prevFactor - 1e-6 && curFactor <= 1,
        `settle frame ${frame}: getHonoredFactor must stay monotonic in [0, 1] (${prevFactor.toFixed(5)} -> ${curFactor.toFixed(5)})`,
      );
      prevFactor = curFactor;
    }
    assert.ok(
      prevFactor > 0.85,
      `settled monument honored factor must approach 1.0 (got ${prevFactor.toFixed(5)})`,
    );

    const honoredSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      honoredSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `honored monument peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${honoredSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      honoredSnap.hdrBrightnessSum > dormantSnap.hdrBrightnessSum,
      `honored dawn_paladin_cenotaph must brighten HDR over dormant (dormantHdr=${dormantSnap.hdrBrightnessSum.toFixed(4)}, honoredHdr=${honoredSnap.hdrBrightnessSum.toFixed(4)})`,
    );
    assertCraftStandards(view.group, 'monument-ramp-honored');
    view.dispose();
  }

  // Part B: Phase-matched dormant vs honored HDR brightening across all 4 monument kinds
  for (const kind of EXPECTED_KINDS) {
    const dormantView = new WarMonumentsView();
    dormantView.setMonuments([
      makeMonument(`cmp-dormant-${kind}`, kind, 0, groundY, 0, {
        honored: false,
        snapActive: true,
      }),
    ]);
    dormantView.update(1 / 60, 1.0, farCam);
    const dormantSnap = captureVisibleSnapshot(dormantView.group);
    assert.ok(
      dormantSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `${kind}@dormant peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${dormantSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertCraftStandards(dormantView.group, `${kind}@dormant`);
    dormantView.dispose();

    const honoredView = new WarMonumentsView();
    honoredView.setMonuments([
      makeMonument(`cmp-honored-${kind}`, kind, 0, groundY, 0, {
        honored: true,
        snapActive: true,
      }),
    ]);
    honoredView.update(1 / 60, 1.0, farCam);
    const honoredSnap = captureVisibleSnapshot(honoredView.group);
    assert.ok(
      honoredSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `${kind}@honored peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${honoredSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertCraftStandards(honoredView.group, `${kind}@honored`);
    honoredView.dispose();

    assert.ok(
      honoredSnap.hdrBrightnessSum > dormantSnap.hdrBrightnessSum,
      `${kind}: honored monument HDR sum must strictly exceed dormant while staying <= ${MAX_HDR_UNIFORM} (dormant=${dormantSnap.hdrBrightnessSum.toFixed(4)}, honored=${honoredSnap.hdrBrightnessSum.toFixed(4)})`,
    );
  }

  // Part C: `active: true` alias on both place and setMonuments
  {
    const view = new WarMonumentsView();
    const placedOk = view.place(
      makeMonument('alias-active-place', 'dawn_paladin_cenotaph', -16, groundY, 0, {
        active: true,
        snapActive: true,
      }),
    );
    assert.equal(placedOk, true, 'place with active: true alias must mount cleanly');
    view.update(1 / 60, 0.5, farCam);
    assert.ok(
      view.getHonoredFactor('alias-active-place') > 0.95,
      `place({ active: true, snapActive: true }) must raise honored factor > 0.95 (got ${view.getHonoredFactor('alias-active-place').toFixed(5)})`,
    );

    view.setMonuments(
      [
        makeMonument('alias-active-setm', 'tempest_valkyrie_obelisk', 16, groundY, 0, {
          active: true,
          snapActive: true,
        }),
        makeMonument('alias-inactive-setm', 'glacial_vanguard_stele', -16, groundY, 0, {
          active: false,
          snapActive: true,
        }),
      ],
      1 / 60,
      0.6,
      farCam,
    );
    assert.ok(
      view.getHonoredFactor('alias-active-setm') > 0.95,
      `setMonuments({ active: true, snapActive: true }) must raise honored factor > 0.95 (got ${view.getHonoredFactor('alias-active-setm').toFixed(5)})`,
    );
    assert.ok(
      view.getHonoredFactor('alias-inactive-setm') < 0.05,
      `setMonuments({ active: false, snapActive: true }) must keep monument dormant < 0.05 (got ${view.getHonoredFactor('alias-inactive-setm').toFixed(5)})`,
    );
    view.dispose();
  }

  // Part D: camPos proximity boost (FAR (40, 64, 0) holds < 0.05 -> CLOSE (2, 64, 0) raises > 0.65 within 16.0m)
  {
    const id = 'monument-prox-dawn';
    const view = new WarMonumentsView();
    view.setMonuments([
      makeMonument(id, 'dawn_paladin_cenotaph', 0, groundY, 0, {
        honored: false,
        snapActive: true,
      }),
    ]);

    // Camera FAR at (40, 64, 0) — outside WAR_MONUMENT_PROXIMITY_RADIUS === 16.0m
    for (let tick = 1; tick <= 20; tick++) {
      view.update(1 / 30, tick * (1 / 30), farCam);
      const snap = captureVisibleSnapshot(view.group);
      assert.ok(
        snap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `proximity@FAR tick ${tick} peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
    }
    const farFactor = view.getHonoredFactor(id);
    assert.ok(
      farFactor < 0.05,
      `camPos FAR (40, 64, 0) > 16.0m must keep getHonoredFactor < 0.05 (got ${farFactor.toFixed(5)})`,
    );

    // Camera CLOSE at (2, 64, 0) — well inside WAR_MONUMENT_PROXIMITY_RADIUS === 16.0m
    let prevFactor = farFactor;
    let sawIntermediate = false;
    for (let tick = 1; tick <= 60; tick++) {
      // Alternate Vector3 and plain { x, y, z } literal to verify both accepted camPos shapes
      const camArg = tick % 2 === 0 ? { x: 2.0, y: groundY, z: 0.0 } : closeCam;
      view.update(1 / 30, 1.0 + tick * (1 / 30), camArg);
      const curFactor = view.getHonoredFactor(id);
      assert.ok(
        Number.isFinite(curFactor) && curFactor >= 0 && curFactor <= 1,
        `proximity@CLOSE tick ${tick}: getHonoredFactor must stay finite in [0, 1] (got ${curFactor})`,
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
      `camPos CLOSE (2, 64, 0) within 16.0m must smoothly raise getHonoredFactor > 0.65 (got ${prevFactor.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'proximity@CLOSE');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 7. 8-Slot Pooling Capacity, `isWorldPropPoolVisible()`, `place`/`setMonuments`/`removeMonument`/`clear` Lifecycle
// ----------------------------------------------------------------------------

test('WarMonumentsView allocates an 8-slot pool by default, reports isWorldPropPoolVisible() accurately, mounts 8 simultaneous monuments via place, returns false on a 9th, handles setMonuments/syncMonuments upserts/kind-swaps/drops, removeMonument & setHonored return codes, and clear()', () => {
  const scene = new THREE.Scene();
  const view = new WarMonumentsView(scene);
  const farCam = new THREE.Vector3(80, 64, 80);

  assert.equal(
    view.maxSlots,
    8,
    `default WarMonumentsView pool size must be 8 (got ${view.maxSlots})`,
  );
  assert.equal(
    view.isWorldPropPoolVisible(),
    false,
    'fresh empty WarMonumentsView must report isWorldPropPoolVisible() === false',
  );
  assert.equal(
    view.getActiveCount(),
    0,
    'fresh WarMonumentsView must start with getActiveCount() === 0',
  );
  assert.equal(
    view.activeCount(),
    0,
    'fresh WarMonumentsView must start with activeCount() === 0',
  );
  assert.deepEqual(
    [...view.getActiveIds()],
    [],
    'fresh WarMonumentsView must start with empty getActiveIds()',
  );
  assert.equal(
    view.getHonoredFactor('missing-monument'),
    0,
    'getHonoredFactor for unknown id must safely return 0',
  );
  assert.equal(
    view.setHonored('missing-monument', true),
    false,
    'setHonored for unknown id must safely return false',
  );
  assert.equal(
    view.removeMonument('missing-monument'),
    false,
    'removeMonument for unknown id must safely return false',
  );

  // Mount 8 simultaneous monuments via place filling the full default pool
  const eightMonuments: WarMonumentSlot[] = [];
  const fullPoolIds: string[] = [];
  for (let i = 0; i < 8; i++) {
    const id = `pool-monument-${String(i).padStart(2, '0')}`;
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    fullPoolIds.push(id);
    const entry = makeMonument(id, kind, (i % 4) * 18 - 27, 64.0, Math.floor(i / 4) * 18 - 9, {
      honored: i % 2 === 0,
      snapActive: true,
    });
    eightMonuments.push(entry);
    assert.equal(
      view.place(entry),
      true,
      `place(${id}) must return true while pool has capacity`,
    );
  }
  view.update(1 / 60, 0.5, farCam);

  assert.equal(
    view.isWorldPropPoolVisible(),
    true,
    'populated WarMonumentsView must report isWorldPropPoolVisible() === true',
  );
  assert.equal(view.getActiveCount(), 8, 'mounting 8 monuments must set getActiveCount() === 8');
  assert.equal(view.activeCount(), 8, 'mounting 8 monuments must set activeCount() === 8');
  assert.equal(
    view.getActiveCount(),
    view.activeCount(),
    'getActiveCount() must strictly equal activeCount()',
  );
  assert.equal(view.getActiveIds().length, 8, 'getActiveIds().length must be 8');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [...fullPoolIds].sort(),
    'getActiveIds() must contain all 8 mounted monument IDs',
  );
  assertAllTransformsFinite(view.group, '8-slot-full-pool');

  // 9th monument beyond 8-slot capacity must cleanly return false without throwing
  const overflowMonument = makeMonument(
    'pool-monument-overflow-09',
    'nightlord_requiem_spire',
    120,
    64,
    120,
    {
      honored: true,
      snapActive: true,
    },
  );
  let overflowResult = true;
  assert.doesNotThrow(() => {
    overflowResult = view.place(overflowMonument);
  }, 'mounting a 9th monument beyond 8-slot capacity must not throw');
  assert.equal(overflowResult, false, '9th monument via place must cleanly return false');
  view.update(1 / 60, 0.6, farCam);
  assert.equal(view.getActiveCount(), 8, '9th monument must not inflate getActiveCount() beyond 8');
  assert.equal(view.activeCount(), 8, '9th monument must not inflate activeCount() beyond 8');
  assert.equal(
    view.getActiveIds().length,
    8,
    '9th monument must not expand getActiveIds() beyond 8',
  );
  assert.equal(
    view.getActiveIds().includes('pool-monument-overflow-09'),
    false,
    '9th overflow monument must not be inserted into active IDs',
  );

  // Updating an existing mounted monument while pool is full must succeed via place and setMonument
  assert.equal(
    view.place({ ...eightMonuments[0], yaw: 1.25 }),
    true,
    'upserting an existing monument ID via place when pool is full must return true',
  );
  assert.equal(
    view.setMonument({ ...eightMonuments[1], yaw: -1.1 }),
    true,
    'upserting an existing monument ID via setMonument alias when pool is full must return true',
  );
  assert.equal(view.getActiveCount(), 8, 'in-place upsert must preserve getActiveCount() === 8');
  assert.equal(view.activeCount(), 8, 'in-place upsert must preserve activeCount() === 8');

  // removeMonument return codes & hiding
  const beforeRemoveVisible = captureVisibleSnapshot(view.group).visibleMeshCount;
  assert.equal(
    view.removeMonument(eightMonuments[0].id),
    true,
    'removeMonument must return true for a mounted monument ID',
  );
  assert.equal(view.getActiveCount(), 7, 'removeMonument must decrement getActiveCount() to 7');
  assert.equal(view.activeCount(), 7, 'removeMonument must decrement activeCount() to 7');
  assert.equal(
    view.isWorldPropPoolVisible(),
    true,
    'isWorldPropPoolVisible() must remain true while 7 monuments remain mounted',
  );
  assert.equal(
    view.getActiveIds().includes(eightMonuments[0].id),
    false,
    'removed monument ID must be excluded from getActiveIds()',
  );
  assert.ok(
    captureVisibleSnapshot(view.group).visibleMeshCount < beforeRemoveVisible,
    'removeMonument must hide meshes of the removed slot',
  );
  assert.equal(
    view.removeMonument(eightMonuments[0].id),
    false,
    'second removeMonument on already-removed ID must return false',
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
    'clear() must hide all war monument meshes',
  );

  // setMonuments upserts, kind-swaps & drops (hiding dropped slots)
  const fourMonuments = makeAllFourMonuments(64.0, { honored: true, snapActive: true });
  view.setMonuments(fourMonuments, 1 / 60, 0.7, farCam);
  assert.equal(view.getActiveCount(), 4, 'setMonuments with 4 entries must set getActiveCount() === 4');
  assert.equal(view.activeCount(), 4, 'setMonuments with 4 entries must set activeCount() === 4');
  assert.equal(
    view.isWorldPropPoolVisible(),
    true,
    'setMonuments with 4 entries must set isWorldPropPoolVisible() === true',
  );
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    fourMonuments.map((m) => m.id).sort(),
    'getActiveIds() must match all 4 mounted monuments',
  );
  const snapFour = captureVisibleSnapshot(view.group);
  assert.ok(snapFour.visibleMeshCount >= 16, 'all 4 mounted monuments must be visible');

  // Upsert coords/yaw/scale and kind-swap monument-dawn-1 -> glacial_vanguard_stele
  const swappedMonuments: WarMonumentSlot[] = [
    makeMonument(fourMonuments[0].id, 'glacial_vanguard_stele', -22, 64.0, -14, {
      yaw: 0.9,
      scale: 1.05,
      honored: true,
      snapActive: true,
    }),
    fourMonuments[1],
    fourMonuments[2],
    fourMonuments[3],
  ];
  view.setMonuments(swappedMonuments, 1 / 60, 0.8, farCam);
  assert.equal(view.getActiveCount(), 4, 'upserts & kind-swaps must keep getActiveCount() === 4');
  assert.equal(view.activeCount(), 4, 'upserts & kind-swaps must keep activeCount() === 4');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    fourMonuments.map((m) => m.id).sort(),
    'kind-swap on existing slot must keep active IDs intact',
  );
  assertAllTransformsFinite(view.group, 'upsert-and-kind-swap');

  // setHonored return codes (including snap flag)
  assert.equal(
    view.setHonored(fourMonuments[0].id, false, true),
    true,
    'setHonored must return true for an active monument ID',
  );
  view.update(1 / 60, 0.82, farCam);
  assert.ok(
    view.getHonoredFactor(fourMonuments[0].id) < 0.05,
    'setHonored(id, false, true) must snap honored factor to dormant (< 0.05)',
  );
  assert.equal(
    view.setHonored(fourMonuments[0].id, true, true),
    true,
    'setHonored(id, true, true) must return true for an active monument ID',
  );
  view.update(1 / 60, 0.84, farCam);
  assert.ok(
    view.getHonoredFactor(fourMonuments[0].id) > 0.95,
    'setHonored(id, true, true) must snap honored factor to honored (> 0.95)',
  );
  assert.equal(
    view.setHonored('non-existent-monument-id', true),
    false,
    'setHonored must return false for a missing monument ID',
  );

  // Drop 2 monuments via setMonuments -> dropped slots must be hidden and excluded from getActiveIds()
  view.setMonuments([swappedMonuments[0], swappedMonuments[2]], 1 / 60, 0.9, farCam);
  assert.equal(
    view.getActiveCount(),
    2,
    'setMonuments dropping 2 entries must set getActiveCount() === 2',
  );
  assert.equal(
    view.activeCount(),
    2,
    'setMonuments dropping 2 entries must set activeCount() === 2',
  );
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [swappedMonuments[0].id, swappedMonuments[2].id].sort(),
    'getActiveIds() must reflect the 2 remaining monuments',
  );
  const snapTwo = captureVisibleSnapshot(view.group);
  assert.ok(
    snapTwo.visibleMeshCount < snapFour.visibleMeshCount,
    `dropped monument slots must be hidden (${snapTwo.visibleMeshCount} < ${snapFour.visibleMeshCount})`,
  );
  assert.equal(
    view.setHonored(fourMonuments[1].id, true),
    false,
    'setHonored must return false for a dropped monument ID',
  );
  assert.equal(
    view.removeMonument(fourMonuments[1].id),
    false,
    'removeMonument must return false for a dropped monument ID',
  );

  // syncMonuments alias with 9 entries must cleanly cap at 8 without throwing
  assert.doesNotThrow(
    () => view.syncMonuments([...eightMonuments, overflowMonument], 1 / 60, 1.0, farCam),
    'syncMonuments with 9 entries beyond 8-slot capacity must not throw',
  );
  assert.equal(view.getActiveCount(), 8, 'syncMonuments must cap getActiveCount() at 8');
  assert.equal(view.activeCount(), 8, 'syncMonuments must cap activeCount() at 8');
  assert.equal(
    view.isWorldPropPoolVisible(),
    true,
    'syncMonuments with active entries must set isWorldPropPoolVisible() === true',
  );
  assert.equal(
    view.getActiveIds().includes('pool-monument-overflow-09'),
    false,
    'syncMonuments must ignore 9th overflow monument',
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
    'clear() must hide all war monument meshes',
  );

  view.dispose();
});

// ----------------------------------------------------------------------------
// 8. 120-Frame Performance Budget, Full NaN/Infinity Sanitization (Zero Non-Finite Matrix Entries!) & Idempotent dispose()
// ----------------------------------------------------------------------------

test('WarMonumentsView meets 120-frame budget across 8 honored monuments (< 300ms), sanitizes NaN/Infinity/negative/huge bad inputs & unknown kind with 0 non-finite matrixWorld entries and clean recovery, and disposes idempotently with isWorldPropPoolVisible() === false', () => {
  const scene = new THREE.Scene();
  const view = new WarMonumentsView(scene);
  const camPos = new THREE.Vector3(0, 64, 0);

  const eightMonuments = makeEightMonuments(64.0);
  view.setMonuments(eightMonuments, 1 / 60, 1.0, camPos);
  assert.equal(view.getActiveCount(), 8, 'all 8 benchmark monuments must be active');
  assert.equal(view.activeCount(), 8, 'all 8 benchmark monuments must be active (activeCount)');

  // Warm up 5 frames
  for (let i = 0; i < 5; i++) {
    camPos.set(Math.sin(i) * 24, 64, Math.cos(i) * 24);
    view.update(1 / 60, 1.0 + i * (1 / 60), camPos);
  }

  // 120-frame zero-hitch budget across 8 honored war monuments
  const t0 = performance.now();
  for (let frame = 0; frame < 120; frame++) {
    const t = 2.0 + frame * (1 / 60);
    camPos.set(Math.sin(t) * 26, 64, Math.cos(t) * 24);
    view.update(1 / 60, t, camPos);
  }
  const elapsedMs = performance.now() - t0;
  assert.ok(
    elapsedMs < 300,
    `120-frame WarMonumentsView budget (8 honored monuments) exceeded: total=${elapsedMs.toFixed(2)}ms (limit < 300ms)`,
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
    for (const monument of eightMonuments) {
      const hf = view.getHonoredFactor(monument.id);
      assert.ok(
        Number.isFinite(hf) && hf >= 0 && hf <= 1,
        `bad update #${i}: getHonoredFactor(${monument.id}) must remain finite in [0, 1] (got ${hf})`,
      );
    }
  }

  // Batch 1 & Batch 2 (<= 8 entries each so every bad input including unknown kind hits the 8-slot pool)
  const badCamPos = new THREE.Vector3(
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  );
  const badBatches: WarMonumentSlot[][] = [
    [
      makeMonument(
        'bad-coords',
        'dawn_paladin_cenotaph',
        Number.NaN,
        Number.POSITIVE_INFINITY,
        Number.NEGATIVE_INFINITY,
      ),
      makeMonument('bad-yaw-scale', 'glacial_vanguard_stele', 0, 64, 0, {
        yaw: Number.NaN,
        scale: Number.POSITIVE_INFINITY,
      }),
      makeMonument('bad-scale-neg', 'tempest_valkyrie_obelisk', 0, 64, 0, {
        yaw: Number.POSITIVE_INFINITY,
        scale: -3.5,
      }),
      makeMonument('bad-scale-zero', 'nightlord_requiem_spire', 0, 64, 0, { scale: 0 }),
      makeMonument('bad-scale-huge', 'nightlord_requiem_spire', 0, 64, 0, { scale: 1e9 }),
      makeMonument('bad-blend-nan', 'dawn_paladin_cenotaph', 0, 64, 0, {
        activeBlend: Number.NaN,
        snapActive: true,
      } as unknown as Partial<WarMonumentSlot>),
      makeMonument('bad-blend-inf', 'glacial_vanguard_stele', 0, 64, 0, {
        activeBlend: Number.POSITIVE_INFINITY,
        snapActive: true,
      } as unknown as Partial<WarMonumentSlot>),
      makeMonument(
        'bad-kind',
        'unknown_war_monument' as unknown as WarMonumentKind,
        0,
        64,
        0,
      ),
    ],
    [
      makeMonument('bad-blend-neginf', 'tempest_valkyrie_obelisk', 0, 64, 0, {
        activeBlend: Number.NEGATIVE_INFINITY,
        snapActive: true,
      } as unknown as Partial<WarMonumentSlot>),
      makeMonument('bad-blend-neg', 'nightlord_requiem_spire', 0, 64, 0, {
        activeBlend: -4.2,
        snapActive: true,
      } as unknown as Partial<WarMonumentSlot>),
      makeMonument('bad-blend-huge', 'glacial_vanguard_stele', 0, 64, 0, {
        activeBlend: 1e6,
        snapActive: true,
      } as unknown as Partial<WarMonumentSlot>),
      makeMonument(
        'bad-kind-2',
        'invalid_cenotaph_spire' as unknown as WarMonumentKind,
        Number.NaN,
        Number.NaN,
        Number.NaN,
      ),
    ],
  ];

  for (let bIdx = 0; bIdx < badBatches.length; bIdx++) {
    const batch = badBatches[bIdx];
    assert.doesNotThrow(
      () => view.setMonuments(batch, Number.NaN, Number.POSITIVE_INFINITY, badCamPos),
      `setMonuments bad batch #${bIdx} (coords/yaw/scale/activeBlend/unknown kind) must not throw`,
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
  view.setMonuments(eightMonuments, 1 / 60, 6.0, camPos);
  assert.equal(
    view.getActiveCount(),
    8,
    'view must recover cleanly to 8 active monuments after NaN/bad inputs',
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
    eightMonuments.map((m) => m.id).sort(),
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
    view.place(eightMonuments[0]),
    false,
    'place() after dispose() must safely return false',
  );
  assert.equal(
    view.setMonument(eightMonuments[0]),
    false,
    'setMonument() after dispose() must safely return false',
  );
  assert.equal(
    view.removeMonument(eightMonuments[0].id),
    false,
    'removeMonument() after dispose() must safely return false',
  );
  assert.doesNotThrow(
    () => view.setMonuments(eightMonuments, 1 / 60, 7.0, camPos),
    'setMonuments() after dispose() must be a safe no-op',
  );
  assert.doesNotThrow(
    () => view.syncMonuments(eightMonuments, 1 / 60, 7.05, camPos),
    'syncMonuments() after dispose() must be a safe no-op',
  );
  assert.equal(
    view.setHonored(eightMonuments[0].id, true),
    false,
    'setHonored() after dispose() must safely return false',
  );
  assert.doesNotThrow(
    () => view.update(1 / 60, 7.1, camPos),
    'update() after dispose() must be a safe no-op',
  );
  assert.equal(
    view.getHonoredFactor(eightMonuments[0].id),
    0,
    'getHonoredFactor() after dispose() must safely return 0',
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
