// Unit & Craft Audit tests for Sculpted 3D Sanctuary Archways & Elemental Gateways
// (`SanctuaryArchwaysView` & `createSanctuaryArchwayModel`) — Milestone A41: verifies strict
// zero-BoxGeometry, zero-AdditiveBlending (NormalBlending only including every ShaderMaterial),
// sRGB-to-linear decoding (Math.pow), horizontal top-cap rim attenuation (ny * ny), `'ZYX'`
// Euler order on angled/swaying pivots, exact C40 `SANCTUARY_ARCHWAY_SPECS[k].auraRadiusM`
// parity (`solar_triumph_archway: 20`, `glacial_vault_archway: 18`, `tempest_gale_archway: 22`,
// `nightlord_omen_archway: 24`) plus `clearSpanM >= 2.2` & `clearHeightM >= 3.0`, high-craft
// triangle floor (`>= 4,500` tris per archway), ZERO unnamed THREE.Object3D / THREE.Mesh /
// THREE.Group nodes across ALL 8 pool slots AND all 4 standalone `createSanctuaryArchwayModel`
// builds (consecrated & dormant), WebGL2 ShaderMaterial `color`-attribute safety & non-null
// uniforms, clamped HDR (`SANCTUARY_ARCHWAY_MAX_HDR === 1.8`, effective `<= 1.85`, material/
// emissive/shader Color uniforms `<= 1.805`, fragment shader `vec3(1.8)` + `min`/`clamp`),
// `SANCTUARY_ARCHWAY_PROXIMITY_RADIUS === 18.0`, `SANCTUARY_ARCHWAY_DEFAULT_POOL_SIZE === 8`,
// `SANCTUARY_ARCHWAY_TOP_CAP_MAX_LINEAR_LUMA === 0.65`, `SANCTUARY_ARCHWAY_MAX_VERT_COLOR === 0.9`,
// mandatory WORLD-SPACE top-cap linear luminance (`<= 0.655`) & max-vert-color (`<= 0.905`)
// guard across `t = 0.0, 0.8, 1.7` for all 4 consecrated archways AND dormant
// `solar_triumph_archway` (`>= 80` upward-facing vertices per archway), strict flush grounding
// (`|minY - 64.0| <= 0.002`) with solid height in `[4.20, 5.90]`, horizontal width in
// `[3.60, 5.60]`, and walkable passage clearance (`|x| < 1.05`, `y ∈ [0.15, 2.50]`, `|z| < 0.35`
// free of opaque structural pier vertices) across BOTH dormant and consecrated animated frames,
// live animations + shader `uTime` + alpha/clearance guards for all 4 archway archetypes,
// consecrated vs dormant transitions & `<= 18.0m` proximity boost (`camPos`), 8-slot pool
// lifecycle & zero-leak idempotent `dispose()`, 120-frame zero-hitch performance budget, and
// full `NaN`/`Infinity` input sanitization across world matrices, shader uniforms, and
// `getConsecratedFactor()`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import {
  SANCTUARY_ARCHWAY_DEFAULT_POOL_SIZE,
  SANCTUARY_ARCHWAY_KINDS,
  SANCTUARY_ARCHWAY_MAX_HDR,
  SANCTUARY_ARCHWAY_MAX_VERT_COLOR,
  SANCTUARY_ARCHWAY_PROXIMITY_RADIUS,
  SANCTUARY_ARCHWAY_SPECS,
  SANCTUARY_ARCHWAY_TOP_CAP_MAX_LINEAR_LUMA,
  SanctuaryArchwaysView,
  createSanctuaryArchwayModel,
} from '../../src/render/sanctuaryArchwaysView';

type SanctuaryArchwayKind = (typeof SANCTUARY_ARCHWAY_KINDS)[number];
type SanctuaryArchwayInput = Parameters<SanctuaryArchwaysView['setArchway']>[0];
type SanctuaryArchwaySpec = (typeof SANCTUARY_ARCHWAY_SPECS)[SanctuaryArchwayKind];
type SanctuaryArchwayModel = ReturnType<typeof createSanctuaryArchwayModel>;

const SANCTUARY_ARCHWAYS_SRC = path.resolve(process.cwd(), 'src/render/sanctuaryArchwaysView.ts');
const MAX_EFFECTIVE_HDR = 1.85;
const MAX_HDR_UNIFORM = 1.805;
const MAX_PALETTE_HDR = 1.8;
const MAX_ARCHWAY_ACTIVE_HDR = 1.79;
const MAX_SHEER_SHADER_ALPHA = 0.24;
const TOP_CAP_MAX_LINEAR_LUMA = 0.65;
const TOP_CAP_LUMA_TOLERANCE = 0.005;
const MAX_VERT_COLOR_TOLERANCE = 0.005;
const FLUSH_GROUND_TOLERANCE = 0.002;
const MIN_ARCHWAY_TRIS = 4500;
const PASSAGE_CLEAR_HALF_X = 1.05;
const PASSAGE_CLEAR_MIN_Y = 0.15;
const PASSAGE_CLEAR_MAX_Y = 2.5;
const PASSAGE_CLEAR_HALF_Z = 0.35;
const TEMPEST_RIBBON_MIN_Y = 3.2;
const NIGHTLORD_SHARD_MIN_AVG_R = 2.4;
const HDR_EPS = 1e-4;

const EXPECTED_KINDS: readonly SanctuaryArchwayKind[] = [
  'solar_triumph_archway',
  'glacial_vault_archway',
  'tempest_gale_archway',
  'nightlord_omen_archway',
];

const EXPECTED_C40_AURA_RADIUS_M: Readonly<Record<SanctuaryArchwayKind, number>> = {
  solar_triumph_archway: 20,
  glacial_vault_archway: 18,
  tempest_gale_archway: 22,
  nightlord_omen_archway: 24,
};

function makeArchway(
  id: string,
  kind: SanctuaryArchwayKind,
  x: number,
  y: number,
  z: number,
  overrides: Partial<SanctuaryArchwayInput> = {},
): SanctuaryArchwayInput {
  return {
    id,
    kind,
    x,
    y,
    z,
    yaw: 0,
    scale: 1,
    ...overrides,
  } as SanctuaryArchwayInput;
}

function makeAllFourArchways(
  baseY = 64.0,
  overrides: Partial<SanctuaryArchwayInput> = {},
): SanctuaryArchwayInput[] {
  return [
    makeArchway('archway-solar-1', 'solar_triumph_archway', -22, baseY, -18, {
      yaw: 0.2,
      ...overrides,
    }),
    makeArchway('archway-glacial-1', 'glacial_vault_archway', 22, baseY, -18, {
      yaw: -0.35,
      ...overrides,
    }),
    makeArchway('archway-tempest-1', 'tempest_gale_archway', -22, baseY, 18, {
      yaw: 0.45,
      ...overrides,
    }),
    makeArchway('archway-nightlord-1', 'nightlord_omen_archway', 22, baseY, 18, {
      yaw: -0.25,
      ...overrides,
    }),
  ];
}

function makeEightArchways(baseY = 64.0): SanctuaryArchwayInput[] {
  const entries: SanctuaryArchwayInput[] = [];
  for (let i = 0; i < 8; i++) {
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    const angle = (i / 8) * Math.PI * 2;
    const radius = 32;
    entries.push(
      makeArchway(
        `archway-bench-${i}`,
        kind,
        Math.cos(angle) * radius,
        baseY,
        Math.sin(angle) * radius,
        {
          yaw: angle * 0.5,
          scale: 0.95 + (i % 3) * 0.05,
          consecrated: true,
        },
      ),
    );
  }
  return entries;
}

function stepToTime(
  view: SanctuaryArchwaysView,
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

/**
 * Advances `consecratedFactor` to its settled target (> 0.95 for consecrated, < 0.05 for dormant)
 * at a fixed simulation timestamp `atTime`, handling both snap-on-mount and smooth-ramp implementations.
 */
function settleArchwayStateAtTime(
  view: SanctuaryArchwaysView,
  id: string,
  expectedConsecrated: boolean,
  atTime: number,
  camPos?: THREE.Vector3 | { x: number; y: number; z: number } | null,
): number {
  view.update(1 / 60, atTime, camPos);
  for (let step = 0; step < 80; step++) {
    const f = view.getConsecratedFactor(id);
    if (expectedConsecrated ? f > 0.95 : f < 0.05) {
      return f;
    }
    view.update(0.05, atTime, camPos);
  }
  return view.getConsecratedFactor(id);
}

function extractStandaloneModelRoot(model: unknown, label: string): THREE.Object3D {
  if (model instanceof THREE.Object3D) return model;
  if (model && typeof model === 'object') {
    const rec = model as { root?: unknown; group?: unknown };
    if (rec.root instanceof THREE.Object3D) return rec.root;
    if (rec.group instanceof THREE.Object3D) return rec.group;
  }
  assert.fail(
    `${label}: createSanctuaryArchwayModel() must return a handle with .root (THREE.Object3D)`,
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
      assert.doesNotThrow(
        () => (disposable.dispose as () => void)(),
        `${label}: standalone model second dispose() must be idempotent`,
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

function extractShaderAlphaCap(mat: THREE.ShaderMaterial): number | null {
  const cleanFs = stripGlslComments(mat.fragmentShader);
  const caps: number[] = [];

  for (const line of cleanFs.split('\n')) {
    if (!/\balpha\b|\bgl_FragColor\b/.test(line)) continue;

    const clampRe = /clamp\s*\([^;]*,\s*0*(?:\.0*)?\s*,\s*((?:\d+\.?\d*|\.\d+))\s*\)/g;
    let m: RegExpExecArray | null;
    while ((m = clampRe.exec(line)) !== null) {
      const val = Number.parseFloat(m[1]);
      if (Number.isFinite(val) && val > 0 && val <= 1.0) caps.push(val);
    }

    const minRe = /min\s*\([^;]*,\s*((?:\d+\.?\d*|\.\d+))\s*\)/g;
    while ((m = minRe.exec(line)) !== null) {
      const val = Number.parseFloat(m[1]);
      if (Number.isFinite(val) && val > 0 && val <= 1.0) caps.push(val);
    }
  }

  for (const [uName, uniform] of Object.entries(mat.uniforms)) {
    if (!/(alpha|opacity)/i.test(uName)) continue;
    const val = uniform?.value;
    if (typeof val === 'number' && Number.isFinite(val) && val > 0 && val <= 1.0) {
      caps.push(val);
    }
  }

  if (caps.length === 0) return null;
  return Math.min(...caps);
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
  zyxOrderCount: number;
  visibleZyxOrderCount: number;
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
  let zyxOrderCount = 0;
  let visibleZyxOrderCount = 0;

  root.traverse((obj) => {
    totalObjects++;
    assert.ok(
      typeof obj.name === 'string' && obj.name.trim().length > 0,
      `${label}: every THREE.Object3D (${obj.type}) must have a non-empty name (parent=${obj.parent?.name || '<root>'})`,
    );

    const vis = isEffectivelyVisible(obj, root);
    if (obj.rotation.order === 'ZYX') {
      zyxOrderCount++;
      if (vis) visibleZyxOrderCount++;
    }

    if (obj instanceof THREE.Group) {
      totalGroups++;
      return;
    }

    if (!(obj instanceof THREE.Mesh)) return;
    totalMeshes++;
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
    zyxOrderCount,
    visibleZyxOrderCount,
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

function assertAllShaderUniformsFinite(root: THREE.Object3D, label: string): number {
  let auditedUniforms = 0;
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!(mat instanceof THREE.ShaderMaterial)) continue;
      for (const [uName, uniform] of Object.entries(mat.uniforms)) {
        auditedUniforms++;
        const val = uniform?.value;
        assert.ok(
          val !== undefined && val !== null,
          `${label} (${obj.name}): shader uniform ${uName} must be defined and non-null`,
        );
        if (typeof val === 'number') {
          assert.ok(
            Number.isFinite(val),
            `${label} (${obj.name}): shader uniform ${uName} must be finite (got ${val})`,
          );
        } else if (val instanceof THREE.Color) {
          assert.ok(
            Number.isFinite(val.r) && Number.isFinite(val.g) && Number.isFinite(val.b),
            `${label} (${obj.name}): shader Color uniform ${uName} must be finite`,
          );
        } else if (val instanceof THREE.Vector2) {
          assert.ok(
            Number.isFinite(val.x) && Number.isFinite(val.y),
            `${label} (${obj.name}): shader Vector2 uniform ${uName} must be finite`,
          );
        } else if (val instanceof THREE.Vector3) {
          assert.ok(
            Number.isFinite(val.x) && Number.isFinite(val.y) && Number.isFinite(val.z),
            `${label} (${obj.name}): shader Vector3 uniform ${uName} must be finite`,
          );
        } else if (val instanceof THREE.Vector4) {
          assert.ok(
            Number.isFinite(val.x) &&
              Number.isFinite(val.y) &&
              Number.isFinite(val.z) &&
              Number.isFinite(val.w),
            `${label} (${obj.name}): shader Vector4 uniform ${uName} must be finite`,
          );
        }
      }
    }
  });
  return auditedUniforms;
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

function assertWalkablePassageClearance(
  root: THREE.Object3D,
  groundY: number,
  label: string,
): void {
  root.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  let leftPierVerts = 0;
  let rightPierVerts = 0;
  let overheadArchVerts = 0;
  let intrudingVerts = 0;
  let firstIntrusion = '';

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, root)) return;
    if (!isOpaqueStructuralMesh(obj)) return;
    const pos = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
    if (!pos) return;

    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
      const lx = v.x;
      const ly = v.y - groundY;
      const lz = v.z;

      if (lx <= -PASSAGE_CLEAR_HALF_X && ly >= PASSAGE_CLEAR_MIN_Y && ly <= PASSAGE_CLEAR_MAX_Y) {
        leftPierVerts++;
      } else if (
        lx >= PASSAGE_CLEAR_HALF_X &&
        ly >= PASSAGE_CLEAR_MIN_Y &&
        ly <= PASSAGE_CLEAR_MAX_Y
      ) {
        rightPierVerts++;
      }
      if (Math.abs(lx) < PASSAGE_CLEAR_HALF_X && ly > PASSAGE_CLEAR_MAX_Y) {
        overheadArchVerts++;
      }

      if (
        Math.abs(lx) < PASSAGE_CLEAR_HALF_X &&
        ly >= PASSAGE_CLEAR_MIN_Y &&
        ly <= PASSAGE_CLEAR_MAX_Y &&
        Math.abs(lz) < PASSAGE_CLEAR_HALF_Z
      ) {
        intrudingVerts++;
        if (!firstIntrusion) {
          firstIntrusion = `${obj.name} vertex #${i} at local (${lx.toFixed(3)}, ${ly.toFixed(3)}, ${lz.toFixed(3)})`;
        }
      }
    }
  });

  assert.ok(
    leftPierVerts >= 12 && rightPierVerts >= 12,
    `${label}: archway must have sculpted opaque piers framing both sides of the walkable passage (left=${leftPierVerts}, right=${rightPierVerts})`,
  );
  assert.ok(
    overheadArchVerts >= 12,
    `${label}: archway must span overhead above y=${PASSAGE_CLEAR_MAX_Y}m (overheadVerts=${overheadArchVerts})`,
  );
  assert.equal(
    intrudingVerts,
    0,
    `${label}: walkable passage center (|x| < ${PASSAGE_CLEAR_HALF_X}, y in [${PASSAGE_CLEAR_MIN_Y}, ${PASSAGE_CLEAR_MAX_Y}], |z| < ${PASSAGE_CLEAR_HALF_Z}) must be FREE of opaque structural pier vertices (found ${intrudingVerts}, first: ${firstIntrusion})`,
  );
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

function hasAncestorMatching(
  obj: THREE.Object3D,
  stopAt: THREE.Object3D,
  pattern: RegExp,
): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur && cur !== stopAt) {
    if (pattern.test(cur.name)) return true;
    cur = cur.parent;
  }
  return false;
}

function collectVisibleShaderMeshes(root: THREE.Object3D): Array<{
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
}> {
  const out: Array<{ mesh: THREE.Mesh; mat: THREE.ShaderMaterial }> = [];
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, root)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (mat instanceof THREE.ShaderMaterial) {
        out.push({ mesh: obj, mat });
      }
    }
  });
  return out;
}

// ----------------------------------------------------------------------------
// 1. Static & Structural Craft Invariants (C40 auraRadiusM Parity, Triangle Floor,
//    Zero Unnamed Object3Ds Across All 8 Slots & Standalone Models, WebGL2 & HDR Guards)
// ----------------------------------------------------------------------------

test('SanctuaryArchwaysView & createSanctuaryArchwayModel enforce zero BoxGeometry, zero AdditiveBlending (NormalBlending strictly), sRGB-to-linear decoding (Math.pow), horizontal top-cap rim attenuation, ZYX Euler order on angled/swaying pivots, exact C40 auraRadiusM parity (20, 18, 22, 24) & clearSpanM >= 2.2 / clearHeightM >= 3.0, high-craft triangle floor (>= 4,500 tris/archway), ZERO unnamed Object3Ds/Meshes/Groups across all 8 pool slots and all 4 standalone models (consecrated & dormant), WebGL2 color-attribute safety & non-null uniforms, clamped HDR <= 1.80, and vec3(1.8) GLSL clamps', () => {
  const src = fs.readFileSync(SANCTUARY_ARCHWAYS_SRC, 'utf8');
  assert.equal(
    /\bBoxGeometry\b/.test(src),
    false,
    'src/render/sanctuaryArchwaysView.ts must contain ZERO BoxGeometry',
  );
  assert.equal(
    /\bBoxBufferGeometry\b/.test(src),
    false,
    'src/render/sanctuaryArchwaysView.ts must contain ZERO BoxBufferGeometry',
  );
  assert.equal(
    /\bAdditiveBlending\b/.test(src),
    false,
    'src/render/sanctuaryArchwaysView.ts must contain ZERO AdditiveBlending',
  );
  assert.ok(
    /Math\.pow\s*\([^)]*,\s*(?:2\.2|[A-Z_]*GAMMA[A-Z_]*)\s*\)/.test(src),
    'src/render/sanctuaryArchwaysView.ts must include sRGB-to-linear decoding via Math.pow(..., 2.2)',
  );
  assert.ok(
    /(?:\bny\s*\*\s*ny\b|Math\.pow\s*\(\s*(?:Math\.abs\s*\(\s*)?ny\b)/.test(src),
    'src/render/sanctuaryArchwaysView.ts vertex baker must include horizontal top-cap rim attenuation (ny * ny)',
  );
  assert.ok(
    /['"]ZYX['"]/.test(src),
    'src/render/sanctuaryArchwaysView.ts must configure ZYX Euler order for angled/swaying pivots',
  );

  // Locked contract constants
  assert.equal(
    SANCTUARY_ARCHWAY_MAX_HDR,
    1.8,
    `SANCTUARY_ARCHWAY_MAX_HDR must be strictly 1.8 (got ${SANCTUARY_ARCHWAY_MAX_HDR})`,
  );
  assert.equal(
    SANCTUARY_ARCHWAY_PROXIMITY_RADIUS,
    18.0,
    `SANCTUARY_ARCHWAY_PROXIMITY_RADIUS must be strictly 18.0 (got ${SANCTUARY_ARCHWAY_PROXIMITY_RADIUS})`,
  );
  assert.equal(
    SANCTUARY_ARCHWAY_DEFAULT_POOL_SIZE,
    8,
    `SANCTUARY_ARCHWAY_DEFAULT_POOL_SIZE must be strictly 8 (got ${SANCTUARY_ARCHWAY_DEFAULT_POOL_SIZE})`,
  );
  assert.equal(
    SANCTUARY_ARCHWAY_TOP_CAP_MAX_LINEAR_LUMA,
    0.65,
    `SANCTUARY_ARCHWAY_TOP_CAP_MAX_LINEAR_LUMA must be strictly 0.65 (got ${SANCTUARY_ARCHWAY_TOP_CAP_MAX_LINEAR_LUMA})`,
  );
  assert.equal(
    SANCTUARY_ARCHWAY_MAX_VERT_COLOR,
    0.9,
    `SANCTUARY_ARCHWAY_MAX_VERT_COLOR must be strictly 0.9 (got ${SANCTUARY_ARCHWAY_MAX_VERT_COLOR})`,
  );

  assert.equal(
    SANCTUARY_ARCHWAY_KINDS.length,
    EXPECTED_KINDS.length,
    `SANCTUARY_ARCHWAY_KINDS must contain exactly ${EXPECTED_KINDS.length} archway kinds`,
  );
  assert.deepEqual(
    [...SANCTUARY_ARCHWAY_KINDS],
    [...EXPECTED_KINDS],
    'SANCTUARY_ARCHWAY_KINDS must contain the exact 4 sculpted sanctuary archway kinds',
  );

  // SANCTUARY_ARCHWAY_SPECS C40 auraRadiusM parity & walkable clearance metadata
  for (const kind of EXPECTED_KINDS) {
    const spec: SanctuaryArchwaySpec = SANCTUARY_ARCHWAY_SPECS[kind];
    assert.ok(spec, `SANCTUARY_ARCHWAY_SPECS.${kind} must be defined`);
    const specRec = spec as unknown as Record<string, unknown>;
    if ('kind' in specRec && specRec.kind !== undefined) {
      assert.equal(specRec.kind, kind, `SANCTUARY_ARCHWAY_SPECS.${kind}.kind must match key`);
    }
    if ('label' in specRec && specRec.label !== undefined) {
      assert.ok(
        typeof specRec.label === 'string' && specRec.label.trim().length > 0,
        `SANCTUARY_ARCHWAY_SPECS.${kind}.label must be a non-empty string`,
      );
    }
    assert.equal(
      spec.auraRadiusM,
      EXPECTED_C40_AURA_RADIUS_M[kind],
      `SANCTUARY_ARCHWAY_SPECS.${kind}.auraRadiusM must match exact C40 parity (${EXPECTED_C40_AURA_RADIUS_M[kind]}m, got ${String(spec.auraRadiusM)})`,
    );
    assert.ok(
      typeof spec.clearSpanM === 'number' &&
        Number.isFinite(spec.clearSpanM) &&
        spec.clearSpanM >= 2.2,
      `SANCTUARY_ARCHWAY_SPECS.${kind}.clearSpanM must be finite and >= 2.2m (got ${String(spec.clearSpanM)})`,
    );
    assert.ok(
      typeof spec.clearHeightM === 'number' &&
        Number.isFinite(spec.clearHeightM) &&
        spec.clearHeightM >= 3.0,
      `SANCTUARY_ARCHWAY_SPECS.${kind}.clearHeightM must be finite and >= 3.0m (got ${String(spec.clearHeightM)})`,
    );
    if ('maxHdr' in specRec && specRec.maxHdr !== undefined) {
      assert.ok(
        typeof specRec.maxHdr === 'number' &&
          Number.isFinite(specRec.maxHdr) &&
          specRec.maxHdr > 0 &&
          specRec.maxHdr <= MAX_PALETTE_HDR,
        `SANCTUARY_ARCHWAY_SPECS.${kind}.maxHdr must stay in (0, ${MAX_PALETTE_HDR}]`,
      );
    }
    if ('accentHex' in specRec && specRec.accentHex !== undefined) {
      assert.ok(
        typeof specRec.accentHex === 'number' &&
          Number.isFinite(specRec.accentHex) &&
          specRec.accentHex >= 0 &&
          specRec.accentHex <= 0xffffff,
        `SANCTUARY_ARCHWAY_SPECS.${kind}.accentHex must be a valid 24-bit RGB hex integer`,
      );
    }
  }

  // Mount ALL 4 kinds across ALL 8 pool slots and audit every Object3D / Mesh / Group
  const view = new SanctuaryArchwaysView();
  assert.ok(
    view.group instanceof THREE.Group,
    'SanctuaryArchwaysView.group must be a THREE.Group instance',
  );

  for (let i = 0; i < SANCTUARY_ARCHWAY_DEFAULT_POOL_SIZE; i++) {
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    const mounted = view.setArchway(
      makeArchway(`slot_${i}`, kind, (i % 4) * 20 - 30, 64.0, Math.floor(i / 4) * 20 - 10, {
        yaw: i * 0.25,
        consecrated: true,
      }),
    );
    assert.equal(
      mounted,
      true,
      `setArchway('slot_${i}') must mount cleanly into the 8-slot pool`,
    );
  }
  for (let i = 0; i < SANCTUARY_ARCHWAY_DEFAULT_POOL_SIZE; i++) {
    settleArchwayStateAtTime(view, `slot_${i}`, true, 1.0);
  }
  view.update(1 / 60, 1.0);

  assert.equal(
    view.getActiveCount(),
    8,
    'all 8 sanctuary archway slots must be active simultaneously (getActiveCount)',
  );
  assert.equal(
    view.activeCount(),
    8,
    'all 8 sanctuary archway slots must be active simultaneously (activeCount)',
  );
  assert.equal(
    view.isWorldPropPoolVisible(),
    true,
    'isWorldPropPoolVisible() must be true when all 8 archway slots are mounted',
  );

  const stats = assertCraftStandards(
    view.group,
    'SanctuaryArchwaysView(all-8-slots@consecrated=true)',
  );
  assertAllTransformsFinite(view.group, 'SanctuaryArchwaysView(all-8-slots@consecrated=true)');

  assert.ok(
    stats.totalGroups >= 8,
    `expected structured named THREE.Group hierarchy across all 8 pool slots (got ${stats.totalGroups})`,
  );
  assert.ok(
    stats.totalMeshes >= 32,
    `expected richly sculpted multi-part sanctuary archways across 8 slots with >= 32 meshes (got ${stats.totalMeshes})`,
  );
  assert.ok(
    stats.visibleMeshes >= 32,
    `expected >= 32 visible sculpted meshes across all 8 consecrated archways (got ${stats.visibleMeshes})`,
  );
  assert.ok(
    stats.visibleTriangles >= 8 * MIN_ARCHWAY_TRIS,
    `expected high-craft visible triangle floor across all 8 consecrated archways >= ${8 * MIN_ARCHWAY_TRIS} (got ${stats.visibleTriangles})`,
  );
  assert.ok(
    stats.visibleShaderMaterials >= 8,
    `expected >= 8 active ShaderMaterials across all 8 consecrated archways (got ${stats.visibleShaderMaterials})`,
  );
  assert.ok(
    stats.visibleZyxOrderCount >= 8,
    `expected >= 8 visible 'ZYX' Euler-ordered swaying/angled pivots across all 8 archways (got ${stats.visibleZyxOrderCount})`,
  );

  // Audit all 4 standalone createSanctuaryArchwayModel builds (consecrated AND dormant)
  for (const kind of EXPECTED_KINDS) {
    const consecratedModel: SanctuaryArchwayModel = createSanctuaryArchwayModel(kind, {
      consecrated: true,
      seed: 0.37,
    });
    assert.equal(
      consecratedModel.kind,
      kind,
      `createSanctuaryArchwayModel(${kind}) must expose matching .kind`,
    );
    assert.equal(
      typeof consecratedModel.update,
      'function',
      `createSanctuaryArchwayModel(${kind}) must expose .update(dt, time, consecratedBlend?)`,
    );
    assert.equal(
      typeof consecratedModel.dispose,
      'function',
      `createSanctuaryArchwayModel(${kind}) must expose .dispose()`,
    );
    consecratedModel.update(1 / 60, 0.75, 1.0);
    const consecratedRoot = extractStandaloneModelRoot(
      consecratedModel,
      `createSanctuaryArchwayModel(${kind}, { consecrated: true })`,
    );
    const consecratedStats = assertCraftStandards(
      consecratedRoot,
      `createSanctuaryArchwayModel(${kind}, { consecrated: true })`,
    );
    assertAllTransformsFinite(
      consecratedRoot,
      `createSanctuaryArchwayModel(${kind}, { consecrated: true })`,
    );
    assert.ok(
      consecratedStats.totalMeshes >= 4,
      `createSanctuaryArchwayModel(${kind}, { consecrated: true }) must contain >= 4 sculpted meshes (got ${consecratedStats.totalMeshes})`,
    );
    assert.ok(
      consecratedStats.totalTriangles >= MIN_ARCHWAY_TRIS,
      `createSanctuaryArchwayModel(${kind}, { consecrated: true }) total triangles must be >= ${MIN_ARCHWAY_TRIS} (got ${consecratedStats.totalTriangles})`,
    );
    assert.ok(
      consecratedStats.visibleTriangles >= MIN_ARCHWAY_TRIS,
      `createSanctuaryArchwayModel(${kind}, { consecrated: true }) visible triangles must be >= ${MIN_ARCHWAY_TRIS} (got ${consecratedStats.visibleTriangles})`,
    );
    assert.ok(
      consecratedStats.shaderMaterials >= 1,
      `createSanctuaryArchwayModel(${kind}, { consecrated: true }) must contain >= 1 ShaderMaterial (got ${consecratedStats.shaderMaterials})`,
    );
    assert.ok(
      consecratedStats.zyxOrderCount >= 1,
      `createSanctuaryArchwayModel(${kind}, { consecrated: true }) must contain >= 1 'ZYX' Euler-ordered pivot (got ${consecratedStats.zyxOrderCount})`,
    );
    disposeStandaloneModel(
      consecratedModel,
      `createSanctuaryArchwayModel(${kind}, { consecrated: true })`,
    );

    const dormantModel: SanctuaryArchwayModel = createSanctuaryArchwayModel(kind, {
      consecrated: false,
      seed: 0.61,
    });
    dormantModel.update(1 / 60, 0.75, 0.0);
    const dormantRoot = extractStandaloneModelRoot(
      dormantModel,
      `createSanctuaryArchwayModel(${kind}, { consecrated: false })`,
    );
    const dormantStats = assertCraftStandards(
      dormantRoot,
      `createSanctuaryArchwayModel(${kind}, { consecrated: false })`,
    );
    assertAllTransformsFinite(
      dormantRoot,
      `createSanctuaryArchwayModel(${kind}, { consecrated: false })`,
    );
    assert.ok(
      dormantStats.totalTriangles >= MIN_ARCHWAY_TRIS,
      `createSanctuaryArchwayModel(${kind}, { consecrated: false }) total triangles must be >= ${MIN_ARCHWAY_TRIS} (got ${dormantStats.totalTriangles})`,
    );
    disposeStandaloneModel(
      dormantModel,
      `createSanctuaryArchwayModel(${kind}, { consecrated: false })`,
    );

    // Verify `active: true` option alias on standalone createSanctuaryArchwayModel
    const activeAliasModel: SanctuaryArchwayModel = createSanctuaryArchwayModel(kind, {
      active: true,
    });
    activeAliasModel.update(1 / 60, 0.5);
    const activeAliasRoot = extractStandaloneModelRoot(
      activeAliasModel,
      `createSanctuaryArchwayModel(${kind}, { active: true })`,
    );
    assertCraftStandards(
      activeAliasRoot,
      `createSanctuaryArchwayModel(${kind}, { active: true })`,
    );
    disposeStandaloneModel(
      activeAliasModel,
      `createSanctuaryArchwayModel(${kind}, { active: true })`,
    );
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 2. World-Space Top-Cap Linear Luminance (<= 0.655) & Max-Vert-Color (<= 0.905)
//    Guard Across t = 0.0, 0.8, 1.7
// ----------------------------------------------------------------------------

test('All 4 consecrated SanctuaryArchwaysView archways AND dormant solar_triumph_archway satisfy max-vert-color (<= 0.905) and WORLD-SPACE top-cap linear luminance guard (worldNormal.y > 0.5 => luma <= 0.655) across t = 0.0, 0.8, 1.7 with >= 80 world-upward vertices per archway', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(45.0, groundY, 0.0);
  const maxAllowedVertChannel = SANCTUARY_ARCHWAY_MAX_VERT_COLOR + MAX_VERT_COLOR_TOLERANCE;
  const maxAllowedLuma = TOP_CAP_MAX_LINEAR_LUMA + TOP_CAP_LUMA_TOLERANCE;
  const timestamps = [0.0, 0.8, 1.7] as const;
  const view = new SanctuaryArchwaysView();
  const normalMatrix = new THREE.Matrix3();
  const worldNormal = new THREE.Vector3();

  const auditCases: Array<{
    label: string;
    id: string;
    kind: SanctuaryArchwayKind;
    consecrated: boolean;
  }> = [
    ...EXPECTED_KINDS.map((kind) => ({
      label: `${kind}[consecrated]`,
      id: `topcap-consecrated-${kind}`,
      kind,
      consecrated: true,
    })),
    {
      label: 'solar_triumph_archway[dormant]',
      id: 'topcap-dormant-solar_triumph_archway',
      kind: 'solar_triumph_archway',
      consecrated: false,
    },
  ];

  for (const auditCase of auditCases) {
    view.clear();
    view.syncArchways([
      makeArchway(auditCase.id, auditCase.kind, 0, groundY, 0, {
        consecrated: auditCase.consecrated,
      }),
    ]);

    const settled0 = settleArchwayStateAtTime(
      view,
      auditCase.id,
      auditCase.consecrated,
      0.0,
      farCam,
    );
    if (auditCase.consecrated) {
      assert.ok(
        settled0 > 0.95,
        `${auditCase.label}@t=0.0: expected settled consecrated factor > 0.95 (got ${settled0.toFixed(4)})`,
      );
    } else {
      assert.ok(
        settled0 < 0.05,
        `${auditCase.label}@t=0.0: expected settled dormant factor < 0.05 (got ${settled0.toFixed(4)})`,
      );
    }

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
// 3. Flush Grounding (|minY - 64.0| <= 0.002) & Walkable Passage Clearance Bounds
// ----------------------------------------------------------------------------

test('All 4 SanctuaryArchwaysView archways seat strictly flush on ground (|minY - 64.0| <= 0.002) with solid height in [4.20, 5.90], horizontal width in [3.60, 5.60], and walkable passage center (|x| < 1.05, y in [0.15, 2.50], |z| < 0.35) FREE of opaque structural pier vertices across BOTH dormant and consecrated animated frames', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(45.0, groundY, 0.0);
  const view = new SanctuaryArchwaysView();

  for (const kind of EXPECTED_KINDS) {
    // State A: Dormant (consecrated: false) at t = 0.2
    view.clear();
    const dormantId = `ground-dormant-${kind}`;
    view.syncArchways([
      makeArchway(dormantId, kind, 0, groundY, 0, {
        consecrated: false,
      }),
    ]);
    settleArchwayStateAtTime(view, dormantId, false, 0.2, farCam);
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

    const dormantMinYDelta = dormantBounds.box.min.y - groundY;
    const dormantSolidHeight = dormantBounds.box.max.y - groundY;
    const dormantSpanX = dormantBounds.box.max.x - dormantBounds.box.min.x;
    const dormantSpanZ = dormantBounds.box.max.z - dormantBounds.box.min.z;

    assert.ok(
      Math.abs(dormantMinYDelta) <= FLUSH_GROUND_TOLERANCE,
      `${kind}@dormant: archway plinths must seat strictly flush on ground (minY - ${groundY} = ${dormantMinYDelta.toFixed(6)}, required in [-0.002, 0.002])`,
    );
    assert.ok(
      dormantSolidHeight >= 4.2 && dormantSolidHeight <= 5.9,
      `${kind}@dormant: solid height must be in [4.20, 5.90] (maxY - ${groundY} = ${dormantSolidHeight.toFixed(4)})`,
    );
    assert.ok(
      dormantSpanX >= 3.6 && dormantSpanX <= 5.6,
      `${kind}@dormant: horizontal archway width (spanX) must be in [3.60, 5.60] (spanX=${dormantSpanX.toFixed(4)}, spanZ=${dormantSpanZ.toFixed(4)})`,
    );
    assert.ok(
      Number.isFinite(dormantSpanZ) && dormantSpanZ >= 0.45 && dormantSpanZ <= 5.6,
      `${kind}@dormant: archway depth (spanZ) must be finite in [0.45, 5.60] (spanZ=${dormantSpanZ.toFixed(4)})`,
    );
    assertWalkablePassageClearance(view.group, groundY, `${kind}@dormant@t=0.2`);
    assertCraftStandards(view.group, `grounding(${kind}@dormant)`);
    assertAllTransformsFinite(view.group, `grounding(${kind}@dormant)`);

    // State B: Consecrated animated frames at t = 0.2 and t = 1.4
    view.clear();
    const consecratedId = `ground-consecrated-${kind}`;
    view.syncArchways([
      makeArchway(consecratedId, kind, 0, groundY, 0, {
        consecrated: true,
      }),
    ]);
    settleArchwayStateAtTime(view, consecratedId, true, 0.2, farCam);

    let prevTime = 0.2;
    for (const targetTime of [0.2, 1.4] as const) {
      if (targetTime > prevTime) {
        stepToTime(view, prevTime, targetTime, farCam);
      } else {
        view.update(1 / 60, targetTime, farCam);
      }
      prevTime = targetTime;
      view.group.updateMatrixWorld(true);
      assert.equal(
        view.activeCount(),
        1,
        `${kind}@consecrated@t=${targetTime}: expected activeCount() === 1`,
      );

      const bounds = computeVisibleStructuralWorldBounds(view.group);
      assert.ok(
        bounds.structuralMeshCount >= 1,
        `${kind}@consecrated@t=${targetTime}: expected >= 1 visible opaque structural mesh (got ${bounds.structuralMeshCount})`,
      );
      assert.equal(
        bounds.box.isEmpty(),
        false,
        `${kind}@consecrated@t=${targetTime}: structural bounding box must be non-empty`,
      );

      const minYDelta = bounds.box.min.y - groundY;
      const solidHeight = bounds.box.max.y - groundY;
      const spanX = bounds.box.max.x - bounds.box.min.x;
      const spanZ = bounds.box.max.z - bounds.box.min.z;

      assert.ok(
        Math.abs(minYDelta) <= FLUSH_GROUND_TOLERANCE,
        `${kind}@consecrated@t=${targetTime}: archway plinths must seat strictly flush on ground (minY - ${groundY} = ${minYDelta.toFixed(6)}, required in [-0.002, 0.002])`,
      );
      assert.ok(
        solidHeight >= 4.2 && solidHeight <= 5.9,
        `${kind}@consecrated@t=${targetTime}: solid height must be in [4.20, 5.90] (maxY - ${groundY} = ${solidHeight.toFixed(4)})`,
      );
      assert.ok(
        spanX >= 3.6 && spanX <= 5.6,
        `${kind}@consecrated@t=${targetTime}: horizontal archway width (spanX) must be in [3.60, 5.60] (spanX=${spanX.toFixed(4)}, spanZ=${spanZ.toFixed(4)})`,
      );
      assert.ok(
        Number.isFinite(spanZ) && spanZ >= 0.45 && spanZ <= 5.6,
        `${kind}@consecrated@t=${targetTime}: archway depth (spanZ) must be finite in [0.45, 5.60] (spanZ=${spanZ.toFixed(4)})`,
      );

      assertWalkablePassageClearance(view.group, groundY, `${kind}@consecrated@t=${targetTime}`);
      const craft = assertCraftStandards(
        view.group,
        `grounding(${kind}@consecrated@t=${targetTime})`,
      );
      assert.ok(
        craft.visibleTriangles >= MIN_ARCHWAY_TRIS,
        `${kind}@consecrated@t=${targetTime}: single mounted archway visible triangles must be >= ${MIN_ARCHWAY_TRIS} (got ${craft.visibleTriangles})`,
      );
      assertAllTransformsFinite(view.group, `grounding(${kind}@consecrated@t=${targetTime})`);
    }
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 4. Solar Triumph & Glacial Vault Live Animations + Shaders (t = 0.2 -> 1.4)
// ----------------------------------------------------------------------------

test('solar_triumph_archway animates pennants (ZYX Euler order) & dawn ember motes + advances shader uTime (HDR <= 1.79), and glacial_vault_archway animates hanging chandelier (ZYX Euler order) & frost motes + advances cold mist shader uTime (alpha <= 0.24, HDR <= 1.79)', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(45.0, groundY, 0.0);

  // Part A: solar_triumph_archway
  {
    const id = 'anim-solar-archway';
    const view = new SanctuaryArchwaysView();
    view.syncArchways([
      makeArchway(id, 'solar_triumph_archway', 0, groundY, 0, {
        consecrated: true,
      }),
    ]);
    const settled = settleArchwayStateAtTime(view, id, true, 0.2, farCam);
    assert.ok(
      settled > 0.95,
      `consecrated solar_triumph_archway must settle consecrated factor > 0.95 (got ${settled.toFixed(4)})`,
    );

    const startStats = assertCraftStandards(view.group, 'solar_triumph_archway@t=0.2');
    assert.ok(
      startStats.visibleZyxOrderCount >= 1,
      `solar_triumph_archway must expose >= 1 visible 'ZYX' Euler-ordered pennant pivot (got ${startStats.visibleZyxOrderCount})`,
    );
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_ARCHWAY_ACTIVE_HDR + HDR_EPS,
      `solar_triumph_archway@t=0.2 peak HDR must stay <= ${MAX_ARCHWAY_ACTIVE_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `solar_triumph_archway must expose >= 1 visible shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_ARCHWAY_ACTIVE_HDR + HDR_EPS,
        `solar_triumph_archway@step-${step} peak HDR must stay <= ${MAX_ARCHWAY_ACTIVE_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `solar_triumph_archway@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'solar_triumph_archway shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `solar_triumph_archway shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    let zyxRotDelta = 0;
    let totalPosDelta = 0;
    let totalRotDelta = 0;
    for (const tr of tracks.values()) {
      totalPosDelta += tr.accPosDelta;
      totalRotDelta += tr.accRotAbsDelta;
      if (tr.obj.rotation.order === 'ZYX') {
        zyxRotDelta += tr.accRotAbsDelta;
      }
    }

    assert.ok(
      zyxRotDelta > 0.005,
      `solar_triumph_archway 'ZYX' pennant pivots must animate live across t = 0.2 -> 1.4 (zyxRotDelta=${zyxRotDelta.toFixed(5)})`,
    );
    assert.ok(
      totalPosDelta + totalRotDelta > 0.02,
      `solar_triumph_archway pennants & dawn ember motes must animate live (posDelta=${totalPosDelta.toFixed(5)}, rotDelta=${totalRotDelta.toFixed(5)})`,
    );
    assert.ok(
      totalPosDelta + totalRotDelta + shaderTimeDelta > 0.25,
      `solar_triumph_archway total motion + shaderTimeDelta must exceed 0.25 (pos=${totalPosDelta.toFixed(5)}, rot=${totalRotDelta.toFixed(5)}, uTime=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'solar_triumph_archway@t=1.4');
    view.dispose();
  }

  // Part B: glacial_vault_archway
  {
    const id = 'anim-glacial-archway';
    const view = new SanctuaryArchwaysView();
    view.syncArchways([
      makeArchway(id, 'glacial_vault_archway', 0, groundY, 0, {
        consecrated: true,
      }),
    ]);
    const settled = settleArchwayStateAtTime(view, id, true, 0.2, farCam);
    assert.ok(
      settled > 0.95,
      `consecrated glacial_vault_archway must settle consecrated factor > 0.95 (got ${settled.toFixed(4)})`,
    );

    const startStats = assertCraftStandards(view.group, 'glacial_vault_archway@t=0.2');
    assert.ok(
      startStats.visibleZyxOrderCount >= 1,
      `glacial_vault_archway must expose >= 1 visible 'ZYX' Euler-ordered chandelier pivot (got ${startStats.visibleZyxOrderCount})`,
    );
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_ARCHWAY_ACTIVE_HDR + HDR_EPS,
      `glacial_vault_archway@t=0.2 peak HDR must stay <= ${MAX_ARCHWAY_ACTIVE_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `glacial_vault_archway must expose >= 1 visible cold mist shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    // Cold mist sheer alpha guard (alpha <= 0.24)
    const shaderEntries = collectVisibleShaderMeshes(view.group);
    assert.ok(
      shaderEntries.length >= 1,
      'glacial_vault_archway must contain >= 1 visible ShaderMaterial mesh',
    );
    const mistCandidates = shaderEntries.filter(
      ({ mesh }) =>
        /(mist|frost|veil|shimmer|haze|aura|fog|cold)/i.test(mesh.name) ||
        shaderEntries.length === 1,
    );
    const auditedMistShaders = mistCandidates.length > 0 ? mistCandidates : shaderEntries;
    let verifiedSheerMistCap = false;
    for (const { mesh, mat } of auditedMistShaders) {
      const alphaCap = extractShaderAlphaCap(mat);
      if (alphaCap !== null && alphaCap <= MAX_SHEER_SHADER_ALPHA + HDR_EPS) {
        verifiedSheerMistCap = true;
      }
      if (/(mist|veil|haze|fog)/i.test(mesh.name) || shaderEntries.length === 1) {
        assert.equal(
          mat.transparent,
          true,
          `glacial_vault_archway (${mesh.name}): cold mist shader must be transparent`,
        );
        assert.equal(
          mat.depthWrite,
          false,
          `glacial_vault_archway (${mesh.name}): cold mist shader must disable depthWrite`,
        );
        assert.ok(
          alphaCap !== null && alphaCap <= MAX_SHEER_SHADER_ALPHA + HDR_EPS,
          `glacial_vault_archway (${mesh.name}): cold mist shader must clamp alpha <= ${MAX_SHEER_SHADER_ALPHA} (detected cap=${String(alphaCap)})`,
        );
      }
    }
    assert.equal(
      verifiedSheerMistCap,
      true,
      `glacial_vault_archway must expose a sheer cold mist ShaderMaterial with alpha <= ${MAX_SHEER_SHADER_ALPHA}`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_ARCHWAY_ACTIVE_HDR + HDR_EPS,
        `glacial_vault_archway@step-${step} peak HDR must stay <= ${MAX_ARCHWAY_ACTIVE_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `glacial_vault_archway@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'glacial_vault_archway shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `glacial_vault_archway cold mist shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    let zyxRotDelta = 0;
    let totalPosDelta = 0;
    let totalRotDelta = 0;
    for (const tr of tracks.values()) {
      totalPosDelta += tr.accPosDelta;
      totalRotDelta += tr.accRotAbsDelta;
      if (tr.obj.rotation.order === 'ZYX') {
        zyxRotDelta += tr.accRotAbsDelta;
      }
    }

    assert.ok(
      zyxRotDelta > 0.003,
      `glacial_vault_archway 'ZYX' hanging chandelier pivot must animate live across t = 0.2 -> 1.4 (zyxRotDelta=${zyxRotDelta.toFixed(5)})`,
    );
    assert.ok(
      totalPosDelta + totalRotDelta > 0.015,
      `glacial_vault_archway chandelier & frost motes must animate live (posDelta=${totalPosDelta.toFixed(5)}, rotDelta=${totalRotDelta.toFixed(5)})`,
    );
    assert.ok(
      totalPosDelta + totalRotDelta + shaderTimeDelta > 0.25,
      `glacial_vault_archway total motion + shaderTimeDelta must exceed 0.25 (pos=${totalPosDelta.toFixed(5)}, rot=${totalRotDelta.toFixed(5)}, uTime=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'glacial_vault_archway@t=1.4');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 5. Tempest Gale & Nightlord Omen Animation + Strict Spatial Clearance Guards
// ----------------------------------------------------------------------------

test('tempest_gale_archway animates anemometer rotor, ZYX wind-chimes, and strictly overhead gale ribbons (uTime, minY >= 3.2m), and nightlord_omen_archway animates ZYX dusk-vow lantern, orbiting obsidian rune shards (R >= 2.40m strictly outside outer piers), and dusk shimmer (uTime, alpha <= 0.24, HDR <= 1.79)', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(45.0, groundY, 0.0);

  // Part A: tempest_gale_archway
  {
    const id = 'anim-tempest-archway';
    const view = new SanctuaryArchwaysView();
    view.syncArchways([
      makeArchway(id, 'tempest_gale_archway', 0, groundY, 0, {
        consecrated: true,
      }),
    ]);
    const settled = settleArchwayStateAtTime(view, id, true, 0.2, farCam);
    assert.ok(
      settled > 0.95,
      `consecrated tempest_gale_archway must settle consecrated factor > 0.95 (got ${settled.toFixed(4)})`,
    );

    const startStats = assertCraftStandards(view.group, 'tempest_gale_archway@t=0.2');
    assert.ok(
      startStats.visibleZyxOrderCount >= 1,
      `tempest_gale_archway must expose >= 1 visible 'ZYX' Euler-ordered wind-chime pivot (got ${startStats.visibleZyxOrderCount})`,
    );
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_ARCHWAY_ACTIVE_HDR + HDR_EPS,
      `tempest_gale_archway@t=0.2 peak HDR must stay <= ${MAX_ARCHWAY_ACTIVE_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `tempest_gale_archway must expose >= 1 visible gale ribbon shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const allShaders = collectVisibleShaderMeshes(view.group);
    const namedRibbons = allShaders.filter(({ mesh }) =>
      /(ribbon|gale|wind|stream|gust|arc|whirl)/i.test(mesh.name),
    );
    const galeRibbonEntries = namedRibbons.length > 0 ? namedRibbons : allShaders;
    assert.ok(
      galeRibbonEntries.length >= 1,
      'tempest_gale_archway must contain >= 1 visible gale ribbon ShaderMaterial mesh',
    );

    const checkRibbonsOverhead = (stepLabel: string): void => {
      view.group.updateMatrixWorld(true);
      const box = new THREE.Box3();
      for (const { mesh } of galeRibbonEntries) {
        computeMeshExactWorldBox(mesh, box);
        assert.equal(box.isEmpty(), false, `${stepLabel} (${mesh.name}): ribbon box must be non-empty`);
        const localMinY = box.min.y - groundY;
        assert.ok(
          localMinY >= TEMPEST_RIBBON_MIN_Y - 1e-4,
          `${stepLabel} (${mesh.name}): tempest gale ribbons must stay strictly overhead with minY >= ${TEMPEST_RIBBON_MIN_Y}m (got ${localMinY.toFixed(4)}m)`,
        );
      }
    };
    checkRibbonsOverhead('tempest_gale_archway@t=0.2');

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);
      checkRibbonsOverhead(`tempest_gale_archway@step-${step}`);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_ARCHWAY_ACTIVE_HDR + HDR_EPS,
        `tempest_gale_archway@step-${step} peak HDR must stay <= ${MAX_ARCHWAY_ACTIVE_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `tempest_gale_archway@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'tempest_gale_archway shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `tempest_gale_archway gale ribbon shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    let zyxRotDelta = 0;
    let maxSinglePivotRot = 0;
    let totalPosDelta = 0;
    let totalRotDelta = 0;
    for (const tr of tracks.values()) {
      totalPosDelta += tr.accPosDelta;
      totalRotDelta += tr.accRotAbsDelta;
      if (tr.accRotAbsDelta > maxSinglePivotRot) maxSinglePivotRot = tr.accRotAbsDelta;
      if (tr.obj.rotation.order === 'ZYX') {
        zyxRotDelta += tr.accRotAbsDelta;
      }
    }

    assert.ok(
      zyxRotDelta > 0.003,
      `tempest_gale_archway 'ZYX' wind-chime pivots must sway live across t = 0.2 -> 1.4 (zyxRotDelta=${zyxRotDelta.toFixed(5)})`,
    );
    assert.ok(
      maxSinglePivotRot > 0.15,
      `tempest_gale_archway anemometer rotor must spin briskly across t = 0.2 -> 1.4 (maxSinglePivotRot=${maxSinglePivotRot.toFixed(5)} rad)`,
    );
    assert.ok(
      totalPosDelta + totalRotDelta + shaderTimeDelta > 0.35,
      `tempest_gale_archway total motion + shaderTimeDelta must exceed 0.35 (pos=${totalPosDelta.toFixed(5)}, rot=${totalRotDelta.toFixed(5)}, uTime=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'tempest_gale_archway@t=1.4');
    view.dispose();
  }

  // Part B: nightlord_omen_archway
  {
    const id = 'anim-nightlord-archway';
    const view = new SanctuaryArchwaysView();
    view.syncArchways([
      makeArchway(id, 'nightlord_omen_archway', 0, groundY, 0, {
        consecrated: true,
      }),
    ]);
    const settled = settleArchwayStateAtTime(view, id, true, 0.2, farCam);
    assert.ok(
      settled > 0.95,
      `consecrated nightlord_omen_archway must settle consecrated factor > 0.95 (got ${settled.toFixed(4)})`,
    );

    const startStats = assertCraftStandards(view.group, 'nightlord_omen_archway@t=0.2');
    assert.ok(
      startStats.visibleZyxOrderCount >= 1,
      `nightlord_omen_archway must expose >= 1 visible 'ZYX' Euler-ordered dusk-vow lantern pivot (got ${startStats.visibleZyxOrderCount})`,
    );
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_ARCHWAY_ACTIVE_HDR + HDR_EPS,
      `nightlord_omen_archway@t=0.2 peak HDR must stay <= ${MAX_ARCHWAY_ACTIVE_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `nightlord_omen_archway must expose >= 1 visible dusk shimmer shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    // Dusk shimmer sheer alpha guard (alpha <= 0.24)
    const shaderEntries = collectVisibleShaderMeshes(view.group);
    assert.ok(
      shaderEntries.length >= 1,
      'nightlord_omen_archway must contain >= 1 visible ShaderMaterial mesh',
    );
    const shimmerCandidates = shaderEntries.filter(
      ({ mesh }) =>
        /(shimmer|dusk|veil|mist|wisp|haze|aura|omen)/i.test(mesh.name) ||
        shaderEntries.length === 1,
    );
    const auditedShimmerShaders = shimmerCandidates.length > 0 ? shimmerCandidates : shaderEntries;
    let verifiedSheerShimmerCap = false;
    for (const { mesh, mat } of auditedShimmerShaders) {
      const alphaCap = extractShaderAlphaCap(mat);
      if (alphaCap !== null && alphaCap <= MAX_SHEER_SHADER_ALPHA + HDR_EPS) {
        verifiedSheerShimmerCap = true;
      }
      if (/(shimmer|veil|mist|haze)/i.test(mesh.name) || shaderEntries.length === 1) {
        assert.equal(
          mat.transparent,
          true,
          `nightlord_omen_archway (${mesh.name}): dusk shimmer shader must be transparent`,
        );
        assert.equal(
          mat.depthWrite,
          false,
          `nightlord_omen_archway (${mesh.name}): dusk shimmer shader must disable depthWrite`,
        );
        assert.ok(
          alphaCap !== null && alphaCap <= MAX_SHEER_SHADER_ALPHA + HDR_EPS,
          `nightlord_omen_archway (${mesh.name}): dusk shimmer shader must clamp alpha <= ${MAX_SHEER_SHADER_ALPHA} (detected cap=${String(alphaCap)})`,
        );
      }
    }
    assert.equal(
      verifiedSheerShimmerCap,
      true,
      `nightlord_omen_archway must expose a sheer dusk shimmer ShaderMaterial with alpha <= ${MAX_SHEER_SHADER_ALPHA}`,
    );

    // Identify orbiting obsidian rune shard meshes
    const shardMeshes: THREE.Mesh[] = [];
    view.group.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, view.group)) return;
      if (hasAncestorMatching(obj, view.group, /shard/i)) {
        shardMeshes.push(obj);
      }
    });
    if (shardMeshes.length === 0) {
      view.group.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, view.group)) return;
        if (
          hasAncestorMatching(obj, view.group, /orbit/i) &&
          !hasAncestorMatching(obj, view.group, /(shimmer|veil|mist|lantern|pier|plinth)/i)
        ) {
          shardMeshes.push(obj);
        }
      });
    }
    assert.ok(
      shardMeshes.length >= 1,
      'nightlord_omen_archway must contain >= 1 visible orbiting obsidian rune shard mesh',
    );
    const shardMeshSet = new Set<THREE.Mesh>(shardMeshes);

    const checkRuneShardsClearance = (stepLabel: string): void => {
      view.group.updateMatrixWorld(true);
      const v = new THREE.Vector3();
      let minShardR = Infinity;
      let sumShardR = 0;
      let shardVertCount = 0;
      let minShardLocalY = Infinity;
      let maxShardLocalY = -Infinity;

      for (const mesh of shardMeshes) {
        const pos = mesh.geometry.attributes.position as THREE.BufferAttribute | undefined;
        if (!pos) continue;
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
          const r = Math.hypot(v.x, v.z);
          const ly = v.y - groundY;
          if (r < minShardR) minShardR = r;
          sumShardR += r;
          shardVertCount++;
          if (ly < minShardLocalY) minShardLocalY = ly;
          if (ly > maxShardLocalY) maxShardLocalY = ly;
        }
      }

      assert.ok(shardVertCount >= 12, `${stepLabel}: expected >= 12 orbiting rune shard vertices`);
      const avgShardR = sumShardR / shardVertCount;

      // Measure outer pier radius in the exact elevation band of the orbiting shards
      let pierMaxAbsXAtShardY = 0;
      view.group.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, view.group)) return;
        if (shardMeshSet.has(obj) || !isOpaqueStructuralMesh(obj)) return;
        const pos = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
        if (!pos) return;
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
          const ly = v.y - groundY;
          if (ly >= minShardLocalY - 0.15 && ly <= maxShardLocalY + 0.15) {
            const absX = Math.abs(v.x);
            if (absX > pierMaxAbsXAtShardY) pierMaxAbsXAtShardY = absX;
          }
        }
      });

      assert.ok(
        avgShardR >= NIGHTLORD_SHARD_MIN_AVG_R - 1e-4,
        `${stepLabel}: orbiting obsidian rune shards average orbit radius must be >= ${NIGHTLORD_SHARD_MIN_AVG_R}m (got avgR=${avgShardR.toFixed(4)}m, minR=${minShardR.toFixed(4)}m)`,
      );
      assert.ok(
        minShardR >= NIGHTLORD_SHARD_MIN_AVG_R - 0.12 && minShardR > pierMaxAbsXAtShardY,
        `${stepLabel}: orbiting obsidian rune shards must stay strictly outside outer piers (minShardR=${minShardR.toFixed(4)}m, pierMaxAbsXAtShardY=${pierMaxAbsXAtShardY.toFixed(4)}m)`,
      );
    };
    checkRuneShardsClearance('nightlord_omen_archway@t=0.2');

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);
      checkRuneShardsClearance(`nightlord_omen_archway@step-${step}`);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_ARCHWAY_ACTIVE_HDR + HDR_EPS,
        `nightlord_omen_archway@step-${step} peak HDR must stay <= ${MAX_ARCHWAY_ACTIVE_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `nightlord_omen_archway@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'nightlord_omen_archway shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `nightlord_omen_archway dusk shimmer shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    let zyxRotDelta = 0;
    let shardMotion = 0;
    let totalPosDelta = 0;
    let totalRotDelta = 0;
    for (const tr of tracks.values()) {
      totalPosDelta += tr.accPosDelta;
      totalRotDelta += tr.accRotAbsDelta;
      if (tr.obj.rotation.order === 'ZYX') {
        zyxRotDelta += tr.accRotAbsDelta;
      }
      if (
        hasAncestorMatching(tr.obj, view.group, /(shard|orbit)/i) ||
        shardMeshSet.has(tr.obj as THREE.Mesh)
      ) {
        shardMotion += tr.accPosDelta + tr.accRotAbsDelta + tr.accWorldQuatAngle;
      }
    }

    assert.ok(
      zyxRotDelta > 0.003,
      `nightlord_omen_archway 'ZYX' dusk-vow lantern pivot must sway live across t = 0.2 -> 1.4 (zyxRotDelta=${zyxRotDelta.toFixed(5)})`,
    );
    assert.ok(
      shardMotion > 0.05,
      `nightlord_omen_archway orbiting obsidian rune shards must animate live across t = 0.2 -> 1.4 (shardMotion=${shardMotion.toFixed(5)})`,
    );
    assert.ok(
      totalPosDelta + totalRotDelta + shaderTimeDelta > 0.25,
      `nightlord_omen_archway total motion + shaderTimeDelta must exceed 0.25 (pos=${totalPosDelta.toFixed(5)}, rot=${totalRotDelta.toFixed(5)}, uTime=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'nightlord_omen_archway@t=1.4');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 6. Consecrated vs Dormant Transitions, Smooth 20-Frame Ramp, `active` Alias & Proximity Boost
// ----------------------------------------------------------------------------

test('SanctuaryArchwaysView smoothly ramps getConsecratedFactor monotonically over 20 frames via setArchwayConsecrated(id, true), brightens consecrated HDR sum over dormant (peak <= 1.805) across all 4 kinds, supports active: true alias on setArchway/syncArchways, and boosts consecrated factor via camPos proximity (FAR (45,64,0) < 0.05 -> CLOSE (2,64,0) > 0.65 within 18.0m)', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(45.0, groundY, 0.0);
  const closeCam = new THREE.Vector3(2.0, groundY, 0.0);

  // Part A: Smooth monotonic 20-frame setArchwayConsecrated(id, true) ramp + HDR brightening
  {
    const id = 'archway-ramp-solar';
    const view = new SanctuaryArchwaysView();
    view.syncArchways([
      makeArchway(id, 'solar_triumph_archway', 0, groundY, 0, {
        consecrated: false,
      }),
    ]);
    const dormantFactor = settleArchwayStateAtTime(view, id, false, 0.1, farCam);
    assert.ok(
      dormantFactor < 0.05,
      `initial dormant getConsecratedFactor(${id}) must be < 0.05 (got ${dormantFactor.toFixed(5)})`,
    );
    const dormantSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      dormantSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `dormant archway peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${dormantSnap.hdrPeakChannel.toFixed(4)})`,
    );

    // Consecrate without snap and tick 20 frames
    const toggled: unknown = view.setArchwayConsecrated(id, true);
    if (typeof toggled === 'boolean') {
      assert.equal(toggled, true, `setArchwayConsecrated(${id}, true) must return true for a mounted archway`);
    }

    let prevFactor = view.getConsecratedFactor(id);
    let sawIntermediate = false;
    const rampFrames = 20;
    const rampDt = 1 / 30;
    for (let frame = 1; frame <= rampFrames; frame++) {
      view.update(rampDt, 0.1 + frame * rampDt, farCam);
      const curFactor = view.getConsecratedFactor(id);
      assert.ok(
        Number.isFinite(curFactor) && curFactor >= 0 && curFactor <= 1,
        `frame ${frame}: getConsecratedFactor must stay finite in [0, 1] (got ${curFactor})`,
      );
      assert.ok(
        curFactor >= prevFactor - 1e-6,
        `frame ${frame}: archway consecrated ramp must be monotonically non-decreasing (${prevFactor.toFixed(5)} -> ${curFactor.toFixed(5)})`,
      );
      if (frame === 1) {
        assert.ok(
          curFactor > 0.0 && curFactor < 0.95,
          `frame 1: setArchwayConsecrated must ramp smoothly instead of teleporting to 1.0 (got ${curFactor.toFixed(5)})`,
        );
      }
      if (curFactor > 0.05 && curFactor < 0.95) {
        sawIntermediate = true;
      }

      const snap = captureVisibleSnapshot(view.group);
      assert.ok(
        snap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `frame ${frame}: consecrated ramp peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `archway-ramp-frame-${frame}`);
      prevFactor = curFactor;
    }

    assert.equal(
      sawIntermediate,
      true,
      'smooth setArchwayConsecrated(id, true) ramp must pass through intermediate values in (0.05, 0.95)',
    );
    assert.ok(
      prevFactor > dormantFactor + 0.25,
      `after ${rampFrames} frames, getConsecratedFactor must ramp upward substantially toward 1 (${dormantFactor.toFixed(5)} -> ${prevFactor.toFixed(5)})`,
    );

    // Continue ticking to settle near 1.0 and confirm consecrated HDR brightening
    for (let frame = rampFrames + 1; frame <= 80; frame++) {
      view.update(rampDt, 0.1 + frame * rampDt, farCam);
      const curFactor = view.getConsecratedFactor(id);
      assert.ok(
        curFactor >= prevFactor - 1e-6 && curFactor <= 1,
        `settle frame ${frame}: getConsecratedFactor must stay monotonic in [0, 1] (${prevFactor.toFixed(5)} -> ${curFactor.toFixed(5)})`,
      );
      prevFactor = curFactor;
    }
    assert.ok(
      prevFactor > 0.85,
      `settled archway consecrated factor must approach 1.0 (got ${prevFactor.toFixed(5)})`,
    );

    const consecratedSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      consecratedSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `consecrated archway peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${consecratedSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      consecratedSnap.hdrBrightnessSum > dormantSnap.hdrBrightnessSum,
      `consecrated solar_triumph_archway must brighten HDR over dormant (dormantHdr=${dormantSnap.hdrBrightnessSum.toFixed(4)}, consecratedHdr=${consecratedSnap.hdrBrightnessSum.toFixed(4)})`,
    );
    assertCraftStandards(view.group, 'archway-ramp-consecrated');
    view.dispose();
  }

  // Part B: Phase-matched dormant vs consecrated HDR brightening across all 4 archway kinds
  for (const kind of EXPECTED_KINDS) {
    const dormantView = new SanctuaryArchwaysView();
    const dId = `cmp-dormant-${kind}`;
    dormantView.syncArchways([
      makeArchway(dId, kind, 0, groundY, 0, {
        consecrated: false,
      }),
    ]);
    const dFactor = settleArchwayStateAtTime(dormantView, dId, false, 1.0, farCam);
    assert.ok(dFactor < 0.05, `${kind}@dormant factor must settle < 0.05 (got ${dFactor.toFixed(4)})`);
    const dormantSnap = captureVisibleSnapshot(dormantView.group);
    assert.ok(
      dormantSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `${kind}@dormant peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${dormantSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertCraftStandards(dormantView.group, `${kind}@dormant`);
    dormantView.dispose();

    const consecratedView = new SanctuaryArchwaysView();
    const cId = `cmp-consecrated-${kind}`;
    consecratedView.syncArchways([
      makeArchway(cId, kind, 0, groundY, 0, {
        consecrated: true,
      }),
    ]);
    const cFactor = settleArchwayStateAtTime(consecratedView, cId, true, 1.0, farCam);
    assert.ok(
      cFactor > 0.95,
      `${kind}@consecrated factor must settle > 0.95 (got ${cFactor.toFixed(4)})`,
    );
    const consecratedSnap = captureVisibleSnapshot(consecratedView.group);
    assert.ok(
      consecratedSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `${kind}@consecrated peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${consecratedSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertCraftStandards(consecratedView.group, `${kind}@consecrated`);
    consecratedView.dispose();

    assert.ok(
      consecratedSnap.hdrBrightnessSum > dormantSnap.hdrBrightnessSum,
      `${kind}: consecrated archway HDR sum must strictly exceed dormant while staying <= ${MAX_HDR_UNIFORM} (dormant=${dormantSnap.hdrBrightnessSum.toFixed(4)}, consecrated=${consecratedSnap.hdrBrightnessSum.toFixed(4)})`,
    );
  }

  // Part C: `active: true` alias on both setArchway and syncArchways
  {
    const view = new SanctuaryArchwaysView();
    const mountedOk = view.setArchway(
      makeArchway('alias-active-setarchway', 'solar_triumph_archway', -20, groundY, 0, {
        active: true,
      } as Partial<SanctuaryArchwayInput>),
    );
    assert.equal(mountedOk, true, 'setArchway with active: true alias must mount cleanly');
    const setFactor = settleArchwayStateAtTime(view, 'alias-active-setarchway', true, 0.5, farCam);
    assert.ok(
      setFactor > 0.95,
      `setArchway({ active: true }) must consecrate archway > 0.95 (got ${setFactor.toFixed(5)})`,
    );

    view.syncArchways([
      makeArchway('alias-active-sync', 'tempest_gale_archway', 20, groundY, 0, {
        active: true,
      } as Partial<SanctuaryArchwayInput>),
      makeArchway('alias-inactive-sync', 'glacial_vault_archway', -20, groundY, 0, {
        active: false,
      } as Partial<SanctuaryArchwayInput>),
    ]);
    const syncActiveFactor = settleArchwayStateAtTime(view, 'alias-active-sync', true, 0.6, farCam);
    const syncInactiveFactor = settleArchwayStateAtTime(
      view,
      'alias-inactive-sync',
      false,
      0.6,
      farCam,
    );
    assert.ok(
      syncActiveFactor > 0.95,
      `syncArchways({ active: true }) must consecrate archway > 0.95 (got ${syncActiveFactor.toFixed(5)})`,
    );
    assert.ok(
      syncInactiveFactor < 0.05,
      `syncArchways({ active: false }) must keep archway dormant < 0.05 (got ${syncInactiveFactor.toFixed(5)})`,
    );
    view.dispose();
  }

  // Part D: camPos proximity boost (FAR (45, 64, 0) < 0.05 -> CLOSE (2, 64, 0) > 0.65 within 18.0m)
  {
    const id = 'archway-prox-solar';
    const view = new SanctuaryArchwaysView();
    view.syncArchways([
      makeArchway(id, 'solar_triumph_archway', 0, groundY, 0, {
        consecrated: false,
      }),
    ]);
    settleArchwayStateAtTime(view, id, false, 0.0, farCam);

    // Camera FAR at (45, 64, 0) — strictly outside SANCTUARY_ARCHWAY_PROXIMITY_RADIUS === 18.0m
    for (let tick = 1; tick <= 20; tick++) {
      view.update(1 / 30, tick * (1 / 30), farCam);
      const snap = captureVisibleSnapshot(view.group);
      assert.ok(
        snap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `proximity@FAR tick ${tick} peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
    }
    const farFactor = view.getConsecratedFactor(id);
    assert.ok(
      farFactor < 0.05,
      `camPos FAR (45, 64, 0) > 18.0m must keep getConsecratedFactor < 0.05 (got ${farFactor.toFixed(5)})`,
    );

    // Camera CLOSE at (2, 64, 0) — well inside SANCTUARY_ARCHWAY_PROXIMITY_RADIUS === 18.0m
    let prevFactor = farFactor;
    let sawIntermediate = false;
    for (let tick = 1; tick <= 60; tick++) {
      const camArg = tick % 2 === 0 ? { x: 2.0, y: groundY, z: 0.0 } : closeCam;
      view.update(1 / 30, 1.0 + tick * (1 / 30), camArg);
      const curFactor = view.getConsecratedFactor(id);
      assert.ok(
        Number.isFinite(curFactor) && curFactor >= 0 && curFactor <= 1,
        `proximity@CLOSE tick ${tick}: getConsecratedFactor must stay finite in [0, 1] (got ${curFactor})`,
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
      `camPos CLOSE (2, 64, 0) within 18.0m must smoothly raise getConsecratedFactor > 0.65 (got ${prevFactor.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'proximity@CLOSE');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 7. 8-Slot Pool Lifecycle & Zero-Leak Idempotent Disposal
// ----------------------------------------------------------------------------

test('SanctuaryArchwaysView allocates an 8-slot pool by default, reports isWorldPropPoolVisible() accurately, mounts 8 simultaneous archways, returns false on a 9th, handles place/syncArchways upserts/kind-swaps/drops, removeArchway, clear(), custom poolSize, and idempotent zero-leak dispose() (2x safe)', () => {
  const scene = new THREE.Scene();
  const view = new SanctuaryArchwaysView();
  scene.add(view.group);
  const farCam = new THREE.Vector3(80, 64, 80);

  assert.equal(
    view.isWorldPropPoolVisible(),
    false,
    'fresh empty SanctuaryArchwaysView must report isWorldPropPoolVisible() === false',
  );
  assert.equal(
    view.getActiveCount(),
    0,
    'fresh SanctuaryArchwaysView must start with getActiveCount() === 0',
  );
  assert.equal(
    view.activeCount(),
    0,
    'fresh SanctuaryArchwaysView must start with activeCount() === 0',
  );
  assert.deepEqual(
    [...view.getActiveIds()],
    [],
    'fresh SanctuaryArchwaysView must start with empty getActiveIds()',
  );
  assert.equal(
    view.getConsecratedFactor('missing-archway'),
    0,
    'getConsecratedFactor for unknown id must safely return 0',
  );
  const missingToggle: unknown = view.setArchwayConsecrated('missing-archway', true);
  if (typeof missingToggle === 'boolean') {
    assert.equal(
      missingToggle,
      false,
      'setArchwayConsecrated for unknown id must safely return false',
    );
  }
  const missingRemove: unknown = view.removeArchway('missing-archway');
  if (typeof missingRemove === 'boolean') {
    assert.equal(missingRemove, false, 'removeArchway for unknown id must safely return false');
  }

  // Mount 8 simultaneous archways via setArchway filling the full default 8-slot pool
  const eightArchways: SanctuaryArchwayInput[] = [];
  const fullPoolIds: string[] = [];
  for (let i = 0; i < 8; i++) {
    const id = `pool-archway-${String(i).padStart(2, '0')}`;
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    fullPoolIds.push(id);
    const entry = makeArchway(id, kind, (i % 4) * 20 - 30, 64.0, Math.floor(i / 4) * 20 - 10, {
      consecrated: i % 2 === 0,
    });
    eightArchways.push(entry);
    assert.equal(
      view.setArchway(entry),
      true,
      `setArchway(${id}) must return true while 8-slot pool has capacity`,
    );
  }
  view.update(1 / 60, 0.5, farCam);

  assert.equal(
    view.isWorldPropPoolVisible(),
    true,
    'populated SanctuaryArchwaysView must report isWorldPropPoolVisible() === true',
  );
  assert.equal(view.getActiveCount(), 8, 'mounting 8 archways must set getActiveCount() === 8');
  assert.equal(view.activeCount(), 8, 'mounting 8 archways must set activeCount() === 8');
  assert.equal(
    view.getActiveCount(),
    view.activeCount(),
    'getActiveCount() must strictly equal activeCount()',
  );
  assert.equal(view.getActiveIds().length, 8, 'getActiveIds().length must be 8');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [...fullPoolIds].sort(),
    'getActiveIds() must contain all 8 mounted archway IDs',
  );
  const outIds: string[] = [];
  const filledIds = view.getActiveIds(outIds);
  assert.deepEqual(
    [...filledIds].sort(),
    [...fullPoolIds].sort(),
    'getActiveIds(out) must return all 8 mounted archway IDs',
  );
  assertAllTransformsFinite(view.group, '8-slot-full-pool');

  // 9th archway beyond 8-slot capacity must cleanly return false without throwing
  const overflowArchway = makeArchway(
    'pool-archway-overflow-09',
    'nightlord_omen_archway',
    120,
    64,
    120,
    { consecrated: true },
  );
  let overflowResult = true;
  assert.doesNotThrow(() => {
    overflowResult = view.setArchway(overflowArchway);
  }, 'mounting a 9th archway beyond 8-slot capacity must not throw');
  assert.equal(overflowResult, false, '9th archway via setArchway must cleanly return false');
  view.update(1 / 60, 0.6, farCam);
  assert.equal(view.getActiveCount(), 8, '9th archway must not inflate getActiveCount() beyond 8');
  assert.equal(view.activeCount(), 8, '9th archway must not inflate activeCount() beyond 8');
  assert.equal(
    view.getActiveIds().includes('pool-archway-overflow-09'),
    false,
    '9th overflow archway must not be inserted into active IDs',
  );

  // Updating existing mounted archways while pool is full via setArchway and positional place()
  assert.equal(
    view.setArchway({ ...eightArchways[0], yaw: 1.25 }),
    true,
    'upserting an existing archway ID via setArchway when pool is full must return true',
  );
  const placeRes: unknown = view.place(
    eightArchways[1].id,
    eightArchways[1].kind,
    eightArchways[1].x,
    eightArchways[1].y,
    eightArchways[1].z,
    -1.1,
    1.05,
    true,
  );
  if (typeof placeRes === 'boolean') {
    assert.equal(
      placeRes,
      true,
      'upserting an existing archway ID via place(id, kind, x, y, z, yaw, scale, consecrated) when pool is full must return true',
    );
  }
  assert.equal(view.getActiveCount(), 8, 'in-place upsert must preserve getActiveCount() === 8');
  assert.equal(view.activeCount(), 8, 'in-place upsert must preserve activeCount() === 8');

  // removeArchway return codes & mesh hiding
  const beforeRemoveVisible = captureVisibleSnapshot(view.group).visibleMeshCount;
  const removedFirst: unknown = view.removeArchway(eightArchways[0].id);
  if (typeof removedFirst === 'boolean') {
    assert.equal(removedFirst, true, 'removeArchway must return true for a mounted archway ID');
  }
  assert.equal(view.getActiveCount(), 7, 'removeArchway must decrement getActiveCount() to 7');
  assert.equal(view.activeCount(), 7, 'removeArchway must decrement activeCount() to 7');
  assert.equal(
    view.isWorldPropPoolVisible(),
    true,
    'isWorldPropPoolVisible() must remain true while 7 archways remain mounted',
  );
  assert.equal(
    view.getActiveIds().includes(eightArchways[0].id),
    false,
    'removed archway ID must be excluded from getActiveIds()',
  );
  assert.ok(
    captureVisibleSnapshot(view.group).visibleMeshCount < beforeRemoveVisible,
    'removeArchway must hide meshes of the removed slot',
  );
  const removedAgain: unknown = view.removeArchway(eightArchways[0].id);
  if (typeof removedAgain === 'boolean') {
    assert.equal(
      removedAgain,
      false,
      'second removeArchway on already-removed ID must return false',
    );
  }

  // clear() resets counts to 0, hides all meshes, sets isWorldPropPoolVisible() === false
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
    'clear() must hide all sanctuary archway meshes',
  );

  // syncArchways upserts, kind-swaps & drops
  const fourArchways = makeAllFourArchways(64.0, { consecrated: true });
  view.syncArchways(fourArchways);
  view.update(1 / 60, 0.7, farCam);
  assert.equal(view.getActiveCount(), 4, 'syncArchways with 4 entries must set getActiveCount() === 4');
  assert.equal(view.activeCount(), 4, 'syncArchways with 4 entries must set activeCount() === 4');
  assert.equal(
    view.isWorldPropPoolVisible(),
    true,
    'syncArchways with 4 entries must set isWorldPropPoolVisible() === true',
  );
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    fourArchways.map((a) => a.id).sort(),
    'getActiveIds() must match all 4 mounted archways',
  );
  const snapFour = captureVisibleSnapshot(view.group);
  assert.ok(snapFour.visibleMeshCount >= 16, 'all 4 mounted archways must be visible');

  // Upsert coords/yaw/scale and kind-swap archway-solar-1 -> glacial_vault_archway
  const swappedArchways: SanctuaryArchwayInput[] = [
    makeArchway(fourArchways[0].id, 'glacial_vault_archway', -26, 64.0, -14, {
      yaw: 0.9,
      scale: 1.05,
      consecrated: true,
    }),
    fourArchways[1],
    fourArchways[2],
    fourArchways[3],
  ];
  view.syncArchways(swappedArchways);
  view.update(1 / 60, 0.8, farCam);
  assert.equal(view.getActiveCount(), 4, 'upserts & kind-swaps must keep getActiveCount() === 4');
  assert.equal(view.activeCount(), 4, 'upserts & kind-swaps must keep activeCount() === 4');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    fourArchways.map((a) => a.id).sort(),
    'kind-swap on existing slot must keep active IDs intact',
  );
  assertAllTransformsFinite(view.group, 'upsert-and-kind-swap');

  // Drop 2 archways via syncArchways -> dropped slots must be hidden and excluded from getActiveIds()
  view.syncArchways([swappedArchways[0], swappedArchways[2]]);
  view.update(1 / 60, 0.9, farCam);
  assert.equal(view.getActiveCount(), 2, 'syncArchways dropping 2 entries must set getActiveCount() === 2');
  assert.equal(view.activeCount(), 2, 'syncArchways dropping 2 entries must set activeCount() === 2');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [swappedArchways[0].id, swappedArchways[2].id].sort(),
    'getActiveIds() must reflect the 2 remaining archways',
  );
  const snapTwo = captureVisibleSnapshot(view.group);
  assert.ok(
    snapTwo.visibleMeshCount < snapFour.visibleMeshCount,
    `dropped archway slots must be hidden (${snapTwo.visibleMeshCount} < ${snapFour.visibleMeshCount})`,
  );
  const droppedToggle: unknown = view.setArchwayConsecrated(fourArchways[1].id, true);
  if (typeof droppedToggle === 'boolean') {
    assert.equal(droppedToggle, false, 'setArchwayConsecrated must return false for a dropped archway ID');
  }
  const droppedRemove: unknown = view.removeArchway(fourArchways[1].id);
  if (typeof droppedRemove === 'boolean') {
    assert.equal(droppedRemove, false, 'removeArchway must return false for a dropped archway ID');
  }

  // syncArchways with 9 entries must cleanly cap at 8 without throwing
  assert.doesNotThrow(
    () => view.syncArchways([...eightArchways, overflowArchway]),
    'syncArchways with 9 entries beyond 8-slot capacity must not throw',
  );
  view.update(1 / 60, 1.0, farCam);
  assert.equal(view.getActiveCount(), 8, 'syncArchways must cap getActiveCount() at 8');
  assert.equal(view.activeCount(), 8, 'syncArchways must cap activeCount() at 8');
  assert.equal(
    view.getActiveIds().includes('pool-archway-overflow-09'),
    false,
    'syncArchways must ignore 9th overflow archway',
  );

  // Custom poolSize constructor verification (e.g. 3 slots)
  {
    const smallView = new SanctuaryArchwaysView(3);
    assert.equal(smallView.setArchway(eightArchways[0]), true, 'custom 3-slot pool mounts slot 1');
    assert.equal(smallView.setArchway(eightArchways[1]), true, 'custom 3-slot pool mounts slot 2');
    assert.equal(smallView.setArchway(eightArchways[2]), true, 'custom 3-slot pool mounts slot 3');
    assert.equal(smallView.setArchway(eightArchways[3]), false, 'custom 3-slot pool rejects slot 4');
    assert.equal(smallView.activeCount(), 3, 'custom 3-slot pool caps activeCount() at 3');
    smallView.dispose();
    assert.doesNotThrow(() => smallView.dispose(), 'custom pool second dispose() must be idempotent');
  }

  // Zero-leak idempotent dispose() (2x safe) & safe post-dispose no-ops
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() before dispose() must reset activeCount() to 0');
  assert.equal(
    view.isWorldPropPoolVisible(),
    false,
    'clear() before dispose() must set isWorldPropPoolVisible() === false',
  );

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

  assert.doesNotThrow(() => view.clear(), 'clear() after dispose() must be a safe no-op');
  assert.equal(
    view.setArchway(eightArchways[0]),
    false,
    'setArchway() after dispose() must safely return false',
  );
  const postDisposePlace: unknown = view.place(
    eightArchways[0].id,
    eightArchways[0].kind,
    0,
    64,
    0,
  );
  if (typeof postDisposePlace === 'boolean') {
    assert.equal(postDisposePlace, false, 'place() after dispose() must safely return false');
  }
  const postDisposeRemove: unknown = view.removeArchway(eightArchways[0].id);
  if (typeof postDisposeRemove === 'boolean') {
    assert.equal(
      postDisposeRemove,
      false,
      'removeArchway() after dispose() must safely return false',
    );
  }
  assert.doesNotThrow(
    () => view.syncArchways(eightArchways),
    'syncArchways() after dispose() must be a safe no-op',
  );
  const postDisposeConsecrate: unknown = view.setArchwayConsecrated(eightArchways[0].id, true);
  if (typeof postDisposeConsecrate === 'boolean') {
    assert.equal(
      postDisposeConsecrate,
      false,
      'setArchwayConsecrated() after dispose() must safely return false',
    );
  }
  assert.doesNotThrow(
    () => view.update(1 / 60, 7.1, farCam),
    'update() after dispose() must be a safe no-op',
  );
  assert.equal(
    view.getConsecratedFactor(eightArchways[0].id),
    0,
    'getConsecratedFactor() after dispose() must safely return 0',
  );
  assert.equal(
    view.isWorldPropPoolVisible(),
    false,
    'post-dispose calls must keep isWorldPropPoolVisible() === false',
  );
  assert.equal(view.getActiveCount(), 0, 'post-dispose calls must keep getActiveCount() === 0');
  assert.equal(view.activeCount(), 0, 'post-dispose calls must keep activeCount() === 0');
});

// ----------------------------------------------------------------------------
// 8. NaN / Infinity Input Sanitization & 120-Frame Performance Budget
// ----------------------------------------------------------------------------

test('SanctuaryArchwaysView sanitizes NaN/Infinity/negative/huge x, y, z, yaw, scale, dt, time, camPos & unknown kind with 0 non-finite entries across all world matrices, shader uniforms, and getConsecratedFactor(), meets 120-frame budget across 8 consecrated archways (< 300ms), and recovers cleanly', () => {
  const view = new SanctuaryArchwaysView();
  const camPos = new THREE.Vector3(0, 64, 0);

  const eightArchways = makeEightArchways(64.0);
  view.syncArchways(eightArchways);
  for (const arch of eightArchways) {
    settleArchwayStateAtTime(view, arch.id, true, 1.0, camPos);
  }
  assert.equal(view.getActiveCount(), 8, 'all 8 benchmark archways must be active');
  assert.equal(view.activeCount(), 8, 'all 8 benchmark archways must be active (activeCount)');

  // Warm up 5 frames
  for (let i = 0; i < 5; i++) {
    camPos.set(Math.sin(i) * 30, 64, Math.cos(i) * 30);
    view.update(1 / 60, 1.0 + i * (1 / 60), camPos);
  }

  // 120-frame zero-hitch budget across 8 consecrated sanctuary archways
  const t0 = performance.now();
  for (let frame = 0; frame < 120; frame++) {
    const t = 2.0 + frame * (1 / 60);
    camPos.set(Math.sin(t) * 30, 64, Math.cos(t) * 28);
    view.update(1 / 60, t, camPos);
  }
  const elapsedMs = performance.now() - t0;
  assert.ok(
    elapsedMs < 300,
    `120-frame SanctuaryArchwaysView budget (8 consecrated archways) exceeded: total=${elapsedMs.toFixed(2)}ms (limit < 300ms)`,
  );
  assertAllTransformsFinite(view.group, '120-frame-benchmark');
  assertAllShaderUniformsFinite(view.group, '120-frame-benchmark');
  assertCraftStandards(view.group, '120-frame-benchmark');

  // Non-finite / negative / huge dt, time, camPos resilience
  const badUpdates: Array<[number, number, THREE.Vector3 | { x: number; y: number; z: number } | null | undefined]> = [
    [Number.NaN, 5.0, new THREE.Vector3(0, 64, 0)],
    [-0.5, 5.1, new THREE.Vector3(Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY)],
    [
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      new THREE.Vector3(1e12, -1e12, Number.NaN),
    ],
    [9999, Number.NaN, { x: Number.NaN, y: Number.NaN, z: Number.POSITIVE_INFINITY }],
    [1 / 60, 1e12, null],
    [Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY, undefined],
  ];

  for (let i = 0; i < badUpdates.length; i++) {
    const [dt, timeSec, badCam] = badUpdates[i];
    assert.doesNotThrow(
      () => view.update(dt, timeSec, badCam),
      `bad update #${i} must not throw`,
    );
    const auditedNodes = assertAllTransformsFinite(view.group, `bad update #${i}`);
    assert.ok(auditedNodes > 0, `bad update #${i} must audit live Object3D hierarchy`);
    const auditedUniforms = assertAllShaderUniformsFinite(view.group, `bad update #${i}`);
    assert.ok(auditedUniforms > 0, `bad update #${i} must audit live ShaderMaterial uniforms`);
    for (const archway of eightArchways) {
      const cf = view.getConsecratedFactor(archway.id);
      assert.ok(
        Number.isFinite(cf) && cf >= 0 && cf <= 1,
        `bad update #${i}: getConsecratedFactor(${archway.id}) must remain finite in [0, 1] (got ${cf})`,
      );
    }
  }

  // Non-finite x, y, z, yaw, scale & unknown kind via syncArchways and place()
  const badCamPos = new THREE.Vector3(
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  );
  const badBatch: SanctuaryArchwayInput[] = [
    makeArchway(
      'bad-coords',
      'solar_triumph_archway',
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
    ),
    makeArchway('bad-yaw-scale', 'glacial_vault_archway', 0, 64, 0, {
      yaw: Number.NaN,
      scale: Number.POSITIVE_INFINITY,
    }),
    makeArchway('bad-scale-neg', 'tempest_gale_archway', 0, 64, 0, {
      yaw: Number.POSITIVE_INFINITY,
      scale: -3.5,
    }),
    makeArchway('bad-scale-zero', 'nightlord_omen_archway', 0, 64, 0, { scale: 0 }),
    makeArchway('bad-scale-huge', 'nightlord_omen_archway', 0, 64, 0, { scale: 1e9 }),
    makeArchway('bad-scale-nan', 'solar_triumph_archway', Number.NEGATIVE_INFINITY, Number.NaN, 0, {
      yaw: Number.NEGATIVE_INFINITY,
      scale: Number.NaN,
    }),
    makeArchway(
      'bad-kind',
      'unknown_sanctuary_archway' as unknown as SanctuaryArchwayKind,
      0,
      64,
      0,
    ),
  ];

  assert.doesNotThrow(
    () => view.syncArchways(badBatch),
    'syncArchways with NaN/Infinity coords/yaw/scale & unknown kind must not throw',
  );
  assert.doesNotThrow(
    () =>
      view.place(
        'bad-place-args',
        'tempest_gale_archway',
        Number.NaN,
        Number.POSITIVE_INFINITY,
        Number.NEGATIVE_INFINITY,
        Number.NaN,
        Number.NEGATIVE_INFINITY,
        true,
      ),
    'place() with NaN/Infinity positional args must not throw',
  );
  assert.doesNotThrow(
    () => view.update(Number.NaN, Number.POSITIVE_INFINITY, badCamPos),
    'update() after bad syncArchways/place batch must not throw',
  );

  assertAllTransformsFinite(view.group, 'bad-batch-transforms');
  assertAllShaderUniformsFinite(view.group, 'bad-batch-uniforms');
  for (const activeId of view.getActiveIds()) {
    const cf = view.getConsecratedFactor(activeId);
    assert.ok(
      Number.isFinite(cf) && cf >= 0 && cf <= 1,
      `bad batch: getConsecratedFactor(${activeId}) must remain finite in [0, 1] (got ${cf})`,
    );
  }

  // Standalone createSanctuaryArchwayModel NaN/Infinity update resilience
  for (const kind of EXPECTED_KINDS) {
    const model = createSanctuaryArchwayModel(kind, {
      consecrated: true,
      seed: Number.NaN,
    });
    assert.doesNotThrow(
      () => model.update(Number.NaN, Number.POSITIVE_INFINITY, Number.NaN),
      `createSanctuaryArchwayModel(${kind}).update(NaN, Inf, NaN) must not throw`,
    );
    const root = extractStandaloneModelRoot(model, `bad-standalone-${kind}`);
    assertAllTransformsFinite(root, `bad-standalone-${kind}`);
    assertAllShaderUniformsFinite(root, `bad-standalone-${kind}`);
    disposeStandaloneModel(model, `bad-standalone-${kind}`);
  }

  // Clean recovery after bad inputs
  camPos.set(0, 64, 0);
  view.syncArchways(eightArchways);
  view.update(1 / 60, 6.0, camPos);
  assert.equal(
    view.getActiveCount(),
    8,
    'view must recover cleanly to 8 active archways after NaN/Infinity inputs',
  );
  assert.equal(
    view.activeCount(),
    8,
    'activeCount() must recover cleanly to 8 after NaN/Infinity inputs',
  );
  assert.equal(
    view.isWorldPropPoolVisible(),
    true,
    'isWorldPropPoolVisible() must recover cleanly to true after NaN/Infinity inputs',
  );
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    eightArchways.map((a) => a.id).sort(),
    'getActiveIds() must recover cleanly after NaN/Infinity inputs',
  );
  assertAllTransformsFinite(view.group, 'post-NaN-recovery');
  assertAllShaderUniformsFinite(view.group, 'post-NaN-recovery');
  assertCraftStandards(view.group, 'post-NaN-recovery');

  view.dispose();
});
