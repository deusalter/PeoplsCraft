// Unit & Craft Audit tests for Sculpted 3D Covenant Oath-Obelisks & Realm Pylon Monoliths
// (`CovenantObelisksView` & `createCovenantObeliskModel`) — Milestone A42: verifies strict
// zero-BoxGeometry, zero-AdditiveBlending (NormalBlending only including every ShaderMaterial),
// sRGB-to-linear decoding (Math.pow), horizontal top-cap rim attenuation (ny * ny), `'ZYX'`
// Euler order, exact C41 `COVENANT_OBELISK_SPECS[k].auraRadiusM` parity
// (`solar_covenant_obelisk: 22`, `glacial_oath_pillar: 18`, `tempest_gale_monolith: 24`,
// `nightlord_eclipse_stele: 20`), high-craft triangle floor (`>= 4,000` tris per obelisk),
// ZERO unnamed THREE.Object3D / THREE.Mesh / THREE.Group nodes across ALL 8 pool slots AND
// all 4 standalone `createCovenantObeliskModel` builds (sworn & dormant), WebGL2 ShaderMaterial
// `color`-attribute safety & non-null uniforms, clamped HDR (`COVENANT_OBELISK_MAX_HDR === 1.8`,
// effective `<= 1.85`, material/emissive/shader Color uniforms `<= 1.805`, fragment shader
// `vec3(1.8)` + `min`/`clamp`), `COVENANT_OBELISK_PROXIMITY_RADIUS === 18.0`,
// `COVENANT_OBELISK_DEFAULT_POOL_SIZE === 8`, `COVENANT_OBELISK_TOP_CAP_MAX_LINEAR_LUMA === 0.65`,
// `COVENANT_OBELISK_MAX_VERT_COLOR === 0.9`, mandatory WORLD-SPACE top-cap linear luminance
// (`<= 0.655`) & max-vert-color (`<= 0.905`) guard across `t = 0.0, 0.8, 1.7` for all 4 sworn
// obelisks AND dormant `solar_covenant_obelisk` (`>= 80` upward-facing vertices per obelisk),
// strict flush grounding (`|minY - 64.0| <= 0.002`) with solid height in `[4.40, 5.80]` and
// horizontal span in `[2.00, 3.60]` across BOTH dormant and sworn animated frames, live
// animations + shader `uTime` + alpha/edge-feather/clearance guards for all 4 obelisk archetypes
// (including Nightlord orbiting obsidian shards `R >= 1.38m` strictly outside buttresses across
// 360 deg), sworn vs dormant transitions & `<= 18.0m` proximity boost (`camPos`), 8-slot pool
// lifecycle & zero-leak idempotent `dispose()`, 120-frame zero-hitch performance budget
// (`< 300ms`), and full `NaN`/`Infinity` input sanitization across world matrices, shader
// uniforms, and `getSwornFactor()`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import {
  COVENANT_OBELISK_DEFAULT_POOL_SIZE,
  COVENANT_OBELISK_KINDS,
  COVENANT_OBELISK_MAX_HDR,
  COVENANT_OBELISK_MAX_VERT_COLOR,
  COVENANT_OBELISK_PROXIMITY_RADIUS,
  COVENANT_OBELISK_SPECS,
  COVENANT_OBELISK_TOP_CAP_MAX_LINEAR_LUMA,
  CovenantObelisksView,
  createCovenantObeliskModel,
} from '../../src/render/covenantObelisksView';

type CovenantObeliskKind = (typeof COVENANT_OBELISK_KINDS)[number];
type CovenantObeliskInput = Parameters<CovenantObelisksView['setObelisk']>[0];
type CovenantObeliskSpec = (typeof COVENANT_OBELISK_SPECS)[CovenantObeliskKind];
type CovenantObeliskModel = ReturnType<typeof createCovenantObeliskModel>;

const COVENANT_OBELISKS_SRC = path.resolve(process.cwd(), 'src/render/covenantObelisksView.ts');
const MAX_EFFECTIVE_HDR = 1.85;
const MAX_HDR_UNIFORM = 1.805;
const MAX_PALETTE_HDR = 1.8;
const MAX_OBELISK_ACTIVE_HDR = 1.79;
const MAX_SHEER_SHADER_ALPHA = 0.24;
const TOP_CAP_MAX_LINEAR_LUMA = 0.65;
const TOP_CAP_LUMA_TOLERANCE = 0.005;
const MAX_VERT_COLOR_TOLERANCE = 0.005;
const FLUSH_GROUND_TOLERANCE = 0.002;
const MIN_OBELISK_TRIS = 4000;
const MIN_SOLID_HEIGHT = 4.4;
const MAX_SOLID_HEIGHT = 5.8;
const MIN_HORIZONTAL_SPAN = 2.0;
const MAX_HORIZONTAL_SPAN = 3.6;
const NIGHTLORD_SHARD_MIN_R = 1.38;
const HDR_EPS = 1e-4;

const EXPECTED_KINDS: readonly CovenantObeliskKind[] = [
  'solar_covenant_obelisk',
  'glacial_oath_pillar',
  'tempest_gale_monolith',
  'nightlord_eclipse_stele',
];

const EXPECTED_C41_AURA_RADIUS_M: Readonly<Record<CovenantObeliskKind, number>> = {
  solar_covenant_obelisk: 22,
  glacial_oath_pillar: 18,
  tempest_gale_monolith: 24,
  nightlord_eclipse_stele: 20,
};

function makeObelisk(
  id: string,
  kind: CovenantObeliskKind,
  x: number,
  y: number,
  z: number,
  overrides: Partial<CovenantObeliskInput> = {},
): CovenantObeliskInput {
  return {
    id,
    kind,
    x,
    y,
    z,
    yaw: 0,
    scale: 1,
    ...overrides,
  } as CovenantObeliskInput;
}

function makeAllFourObelisks(
  baseY = 64.0,
  overrides: Partial<CovenantObeliskInput> = {},
): CovenantObeliskInput[] {
  return [
    makeObelisk('obelisk-solar-1', 'solar_covenant_obelisk', -22, baseY, -18, {
      yaw: 0.2,
      ...overrides,
    }),
    makeObelisk('obelisk-glacial-1', 'glacial_oath_pillar', 22, baseY, -18, {
      yaw: -0.35,
      ...overrides,
    }),
    makeObelisk('obelisk-tempest-1', 'tempest_gale_monolith', -22, baseY, 18, {
      yaw: 0.45,
      ...overrides,
    }),
    makeObelisk('obelisk-nightlord-1', 'nightlord_eclipse_stele', 22, baseY, 18, {
      yaw: -0.25,
      ...overrides,
    }),
  ];
}

function makeEightObelisks(baseY = 64.0): CovenantObeliskInput[] {
  const entries: CovenantObeliskInput[] = [];
  for (let i = 0; i < 8; i++) {
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    const angle = (i / 8) * Math.PI * 2;
    const radius = 32;
    entries.push(
      makeObelisk(
        `obelisk-bench-${i}`,
        kind,
        Math.cos(angle) * radius,
        baseY,
        Math.sin(angle) * radius,
        {
          yaw: angle * 0.5,
          scale: 0.95 + (i % 3) * 0.05,
          sworn: true,
        },
      ),
    );
  }
  return entries;
}

function stepToTime(
  view: CovenantObelisksView,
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
 * Advances `swornFactor` to its settled target (> 0.95 for sworn, < 0.05 for dormant)
 * at a fixed simulation timestamp `atTime`, handling both snap-on-mount and smooth-ramp implementations.
 */
function settleObeliskStateAtTime(
  view: CovenantObelisksView,
  id: string,
  expectedSworn: boolean,
  atTime: number,
  camPos?: THREE.Vector3 | { x: number; y: number; z: number } | null,
): number {
  view.update(1 / 60, atTime, camPos);
  for (let step = 0; step < 80; step++) {
    const f = view.getSwornFactor(id);
    if (expectedSworn ? f > 0.95 : f < 0.05) {
      return f;
    }
    view.update(0.05, atTime, camPos);
  }
  return view.getSwornFactor(id);
}

function extractStandaloneModelRoot(model: unknown, label: string): THREE.Object3D {
  if (model instanceof THREE.Object3D) return model;
  if (model && typeof model === 'object') {
    const rec = model as { root?: unknown; group?: unknown };
    if (rec.root instanceof THREE.Object3D) return rec.root;
    if (rec.group instanceof THREE.Object3D) return rec.group;
  }
  assert.fail(
    `${label}: createCovenantObeliskModel() must return a handle with .root (THREE.Object3D)`,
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
    if (obj instanceof THREE.InstancedMesh) {
      const arr = obj.instanceMatrix.array;
      const len = Math.min(arr.length, obj.count * 16);
      for (let idx = 0; idx < len; idx++) {
        if (!Number.isFinite(arr[idx])) {
          nonFiniteMatrixEntries++;
        }
      }
    }
  });
  assert.equal(
    nonFiniteMatrixEntries,
    0,
    `${label}: expected 0 non-finite matrixWorld/instanceMatrix entries across ${auditedObjects} Object3D nodes (found ${nonFiniteMatrixEntries})`,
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
  if (mesh instanceof THREE.InstancedMesh) {
    const instMat = new THREE.Matrix4();
    const instWorld = new THREE.Matrix4();
    for (let c = 0; c < mesh.count; c++) {
      mesh.getMatrixAt(c, instMat);
      instWorld.multiplyMatrices(mesh.matrixWorld, instMat);
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(instWorld);
        outBox.expandByPoint(v);
      }
    }
    return outBox;
  }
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
  netRotX: number;
  netRotY: number;
  netRotZ: number;
  accRotAbsDelta: number;
  prevPosX: number;
  prevPosY: number;
  prevPosZ: number;
  accPosDelta: number;
  prevWorldQuat: THREE.Quaternion;
  accWorldQuatAngle: number;
  prevInstTranslations: number[] | null;
  accInstPosDelta: number;
}

function readInstanceTranslations(mesh: THREE.InstancedMesh): number[] {
  const out: number[] = [];
  const arr = mesh.instanceMatrix.array;
  for (let i = 0; i < mesh.count; i++) {
    const o = i * 16;
    out.push(arr[o + 12], arr[o + 13], arr[o + 14]);
  }
  return out;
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
      netRotX: 0,
      netRotY: 0,
      netRotZ: 0,
      accRotAbsDelta: 0,
      prevPosX: obj.position.x,
      prevPosY: obj.position.y,
      prevPosZ: obj.position.z,
      accPosDelta: 0,
      prevWorldQuat,
      accWorldQuatAngle: 0,
      prevInstTranslations:
        obj instanceof THREE.InstancedMesh ? readInstanceTranslations(obj) : null,
      accInstPosDelta: 0,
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
    tr.netRotX += drx;
    tr.netRotY += dry;
    tr.netRotZ += drz;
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

    if (obj instanceof THREE.InstancedMesh && tr.prevInstTranslations) {
      const curInst = readInstanceTranslations(obj);
      const count = Math.min(curInst.length, tr.prevInstTranslations.length);
      for (let i = 0; i + 2 < count; i += 3) {
        tr.accInstPosDelta += Math.hypot(
          curInst[i] - tr.prevInstTranslations[i],
          curInst[i + 1] - tr.prevInstTranslations[i + 1],
          curInst[i + 2] - tr.prevInstTranslations[i + 2],
        );
      }
      tr.prevInstTranslations = curInst;
    }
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
// 1. Static & Structural Craft Invariants (C41 auraRadiusM Parity, Triangle Floor,
//    Zero Unnamed Object3Ds Across All 8 Slots & Standalone Models, WebGL2 & HDR Guards)
// ----------------------------------------------------------------------------

test('CovenantObelisksView & createCovenantObeliskModel enforce zero BoxGeometry, zero AdditiveBlending (NormalBlending strictly), sRGB-to-linear decoding (Math.pow), horizontal top-cap rim attenuation (ny * ny), ZYX Euler order, exact C41 auraRadiusM parity (22, 18, 24, 20), high-craft triangle floor (>= 4,000 tris/obelisk), ZERO unnamed Object3Ds/Meshes/Groups across all 8 pool slots and all 4 standalone models (sworn & dormant), WebGL2 color-attribute safety & non-null uniforms, clamped HDR <= 1.80, and vec3(1.8) GLSL clamps', () => {
  const src = fs.readFileSync(COVENANT_OBELISKS_SRC, 'utf8');
  assert.equal(
    /\bBoxGeometry\b/.test(src),
    false,
    'src/render/covenantObelisksView.ts must contain ZERO BoxGeometry',
  );
  assert.equal(
    /\bBoxBufferGeometry\b/.test(src),
    false,
    'src/render/covenantObelisksView.ts must contain ZERO BoxBufferGeometry',
  );
  assert.equal(
    /\bAdditiveBlending\b/.test(src),
    false,
    'src/render/covenantObelisksView.ts must contain ZERO AdditiveBlending',
  );
  assert.ok(
    /Math\.pow\s*\([^)]*,\s*(?:2\.2|[A-Z_]*GAMMA[A-Z_]*)\s*\)/.test(src),
    'src/render/covenantObelisksView.ts must include sRGB-to-linear decoding via Math.pow(..., 2.2)',
  );
  assert.ok(
    /(?:\bny\s*\*\s*ny\b|Math\.pow\s*\(\s*(?:Math\.abs\s*\(\s*)?ny\b)/.test(src),
    'src/render/covenantObelisksView.ts vertex baker must include horizontal top-cap rim attenuation (ny * ny)',
  );
  assert.ok(
    /['"]ZYX['"]/.test(src),
    'src/render/covenantObelisksView.ts must configure ZYX Euler order for angled/articulated pivots',
  );

  // Locked contract constants
  assert.equal(
    COVENANT_OBELISK_MAX_HDR,
    1.8,
    `COVENANT_OBELISK_MAX_HDR must be strictly 1.8 (got ${COVENANT_OBELISK_MAX_HDR})`,
  );
  assert.equal(
    COVENANT_OBELISK_PROXIMITY_RADIUS,
    18.0,
    `COVENANT_OBELISK_PROXIMITY_RADIUS must be strictly 18.0 (got ${COVENANT_OBELISK_PROXIMITY_RADIUS})`,
  );
  assert.equal(
    COVENANT_OBELISK_DEFAULT_POOL_SIZE,
    8,
    `COVENANT_OBELISK_DEFAULT_POOL_SIZE must be strictly 8 (got ${COVENANT_OBELISK_DEFAULT_POOL_SIZE})`,
  );
  assert.equal(
    COVENANT_OBELISK_TOP_CAP_MAX_LINEAR_LUMA,
    0.65,
    `COVENANT_OBELISK_TOP_CAP_MAX_LINEAR_LUMA must be strictly 0.65 (got ${COVENANT_OBELISK_TOP_CAP_MAX_LINEAR_LUMA})`,
  );
  assert.equal(
    COVENANT_OBELISK_MAX_VERT_COLOR,
    0.9,
    `COVENANT_OBELISK_MAX_VERT_COLOR must be strictly 0.9 (got ${COVENANT_OBELISK_MAX_VERT_COLOR})`,
  );

  assert.equal(
    COVENANT_OBELISK_KINDS.length,
    EXPECTED_KINDS.length,
    `COVENANT_OBELISK_KINDS must contain exactly ${EXPECTED_KINDS.length} obelisk kinds`,
  );
  assert.deepEqual(
    [...COVENANT_OBELISK_KINDS],
    [...EXPECTED_KINDS],
    'COVENANT_OBELISK_KINDS must contain the exact 4 sculpted covenant obelisk kinds',
  );

  // COVENANT_OBELISK_SPECS exact C41 auraRadiusM parity & metadata
  for (const kind of EXPECTED_KINDS) {
    const spec: CovenantObeliskSpec = COVENANT_OBELISK_SPECS[kind];
    assert.ok(spec, `COVENANT_OBELISK_SPECS.${kind} must be defined`);
    const specRec = spec as unknown as Record<string, unknown>;
    if ('kind' in specRec && specRec.kind !== undefined) {
      assert.equal(specRec.kind, kind, `COVENANT_OBELISK_SPECS.${kind}.kind must match key`);
    }
    if ('label' in specRec && specRec.label !== undefined) {
      assert.ok(
        typeof specRec.label === 'string' && specRec.label.trim().length > 0,
        `COVENANT_OBELISK_SPECS.${kind}.label must be a non-empty string`,
      );
    }
    assert.equal(
      spec.auraRadiusM,
      EXPECTED_C41_AURA_RADIUS_M[kind],
      `COVENANT_OBELISK_SPECS.${kind}.auraRadiusM must match exact C41 parity (${EXPECTED_C41_AURA_RADIUS_M[kind]}m, got ${String(spec.auraRadiusM)})`,
    );
    if ('maxHdr' in specRec && specRec.maxHdr !== undefined) {
      assert.ok(
        typeof specRec.maxHdr === 'number' &&
          Number.isFinite(specRec.maxHdr) &&
          specRec.maxHdr > 0 &&
          specRec.maxHdr <= MAX_PALETTE_HDR,
        `COVENANT_OBELISK_SPECS.${kind}.maxHdr must stay in (0, ${MAX_PALETTE_HDR}]`,
      );
    }
    if ('accentHex' in specRec && specRec.accentHex !== undefined) {
      assert.ok(
        typeof specRec.accentHex === 'number' &&
          Number.isFinite(specRec.accentHex) &&
          specRec.accentHex >= 0 &&
          specRec.accentHex <= 0xffffff,
        `COVENANT_OBELISK_SPECS.${kind}.accentHex must be a valid 24-bit RGB hex integer`,
      );
    }
  }

  // Mount ALL 4 kinds across ALL 8 pool slots and audit every Object3D / Mesh / Group
  const view = new CovenantObelisksView();
  assert.ok(
    view.group instanceof THREE.Group,
    'CovenantObelisksView.group must be a THREE.Group instance',
  );

  for (let i = 0; i < COVENANT_OBELISK_DEFAULT_POOL_SIZE; i++) {
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    const mounted = view.setObelisk(
      makeObelisk(`slot_${i}`, kind, (i % 4) * 20 - 30, 64.0, Math.floor(i / 4) * 20 - 10, {
        yaw: i * 0.25,
        sworn: true,
      }),
    );
    assert.equal(
      mounted,
      true,
      `setObelisk('slot_${i}') must mount cleanly into the 8-slot pool`,
    );
  }
  for (let i = 0; i < COVENANT_OBELISK_DEFAULT_POOL_SIZE; i++) {
    settleObeliskStateAtTime(view, `slot_${i}`, true, 1.0);
  }
  view.update(1 / 60, 1.0);

  assert.equal(
    view.getActiveCount(),
    8,
    'all 8 covenant obelisk slots must be active simultaneously (getActiveCount)',
  );
  assert.equal(
    view.activeCount(),
    8,
    'all 8 covenant obelisk slots must be active simultaneously (activeCount)',
  );
  assert.equal(
    view.isWorldPropPoolVisible(),
    true,
    'isWorldPropPoolVisible() must be true when all 8 obelisk slots are mounted',
  );

  const stats = assertCraftStandards(
    view.group,
    'CovenantObelisksView(all-8-slots@sworn=true)',
  );
  assertAllTransformsFinite(view.group, 'CovenantObelisksView(all-8-slots@sworn=true)');

  assert.ok(
    stats.totalGroups >= 8,
    `expected structured named THREE.Group hierarchy across all 8 pool slots (got ${stats.totalGroups})`,
  );
  assert.ok(
    stats.totalMeshes >= 32,
    `expected richly sculpted multi-part covenant obelisks across 8 slots with >= 32 meshes (got ${stats.totalMeshes})`,
  );
  assert.ok(
    stats.visibleMeshes >= 32,
    `expected >= 32 visible sculpted meshes across all 8 sworn obelisks (got ${stats.visibleMeshes})`,
  );
  assert.ok(
    stats.visibleTriangles >= 8 * MIN_OBELISK_TRIS,
    `expected high-craft visible triangle floor across all 8 sworn obelisks >= ${8 * MIN_OBELISK_TRIS} (got ${stats.visibleTriangles})`,
  );
  assert.ok(
    stats.visibleShaderMaterials >= 6,
    `expected >= 6 active ShaderMaterials across all 8 sworn obelisks (got ${stats.visibleShaderMaterials})`,
  );
  assert.ok(
    stats.visibleZyxOrderCount >= 2,
    `expected >= 2 visible 'ZYX' Euler-ordered pivots across all 8 sworn obelisks (got ${stats.visibleZyxOrderCount})`,
  );

  // Audit all 4 standalone createCovenantObeliskModel builds (sworn, dormant, and active: true alias)
  for (const kind of EXPECTED_KINDS) {
    const swornModel: CovenantObeliskModel = createCovenantObeliskModel(kind, {
      sworn: true,
      seed: 0.37,
    });
    assert.equal(
      swornModel.kind,
      kind,
      `createCovenantObeliskModel(${kind}) must expose matching .kind`,
    );
    assert.equal(
      typeof swornModel.update,
      'function',
      `createCovenantObeliskModel(${kind}) must expose .update(dt, time, swornBlend?)`,
    );
    assert.equal(
      typeof swornModel.dispose,
      'function',
      `createCovenantObeliskModel(${kind}) must expose .dispose()`,
    );
    swornModel.update(1 / 60, 0.75, 1.0);
    const swornRoot = extractStandaloneModelRoot(
      swornModel,
      `createCovenantObeliskModel(${kind}, { sworn: true })`,
    );
    const swornStats = assertCraftStandards(
      swornRoot,
      `createCovenantObeliskModel(${kind}, { sworn: true })`,
    );
    assertAllTransformsFinite(
      swornRoot,
      `createCovenantObeliskModel(${kind}, { sworn: true })`,
    );
    assert.ok(
      swornStats.totalMeshes >= 4,
      `createCovenantObeliskModel(${kind}, { sworn: true }) must contain >= 4 sculpted meshes (got ${swornStats.totalMeshes})`,
    );
    assert.ok(
      swornStats.totalTriangles >= MIN_OBELISK_TRIS,
      `createCovenantObeliskModel(${kind}, { sworn: true }) total triangles must be >= ${MIN_OBELISK_TRIS} (got ${swornStats.totalTriangles})`,
    );
    assert.ok(
      swornStats.visibleTriangles >= MIN_OBELISK_TRIS,
      `createCovenantObeliskModel(${kind}, { sworn: true }) visible triangles must be >= ${MIN_OBELISK_TRIS} (got ${swornStats.visibleTriangles})`,
    );
    disposeStandaloneModel(
      swornModel,
      `createCovenantObeliskModel(${kind}, { sworn: true })`,
    );

    const dormantModel: CovenantObeliskModel = createCovenantObeliskModel(kind, {
      sworn: false,
      seed: 0.61,
    });
    dormantModel.update(1 / 60, 0.75, 0.0);
    const dormantRoot = extractStandaloneModelRoot(
      dormantModel,
      `createCovenantObeliskModel(${kind}, { sworn: false })`,
    );
    const dormantStats = assertCraftStandards(
      dormantRoot,
      `createCovenantObeliskModel(${kind}, { sworn: false })`,
    );
    assertAllTransformsFinite(
      dormantRoot,
      `createCovenantObeliskModel(${kind}, { sworn: false })`,
    );
    assert.ok(
      dormantStats.totalTriangles >= MIN_OBELISK_TRIS,
      `createCovenantObeliskModel(${kind}, { sworn: false }) total triangles must be >= ${MIN_OBELISK_TRIS} (got ${dormantStats.totalTriangles})`,
    );
    disposeStandaloneModel(
      dormantModel,
      `createCovenantObeliskModel(${kind}, { sworn: false })`,
    );

    // Verify `active: true` option alias on standalone createCovenantObeliskModel
    const activeAliasModel: CovenantObeliskModel = createCovenantObeliskModel(kind, {
      active: true,
    });
    activeAliasModel.update(1 / 60, 0.5);
    const activeAliasRoot = extractStandaloneModelRoot(
      activeAliasModel,
      `createCovenantObeliskModel(${kind}, { active: true })`,
    );
    assertCraftStandards(
      activeAliasRoot,
      `createCovenantObeliskModel(${kind}, { active: true })`,
    );
    disposeStandaloneModel(
      activeAliasModel,
      `createCovenantObeliskModel(${kind}, { active: true })`,
    );
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 2. World-Space Top-Cap Linear Luminance (<= 0.655) & Max-Vert-Color (<= 0.905)
//    Guard Across t = 0.0, 0.8, 1.7
// ----------------------------------------------------------------------------

test('All 4 sworn CovenantObelisksView obelisks AND dormant solar_covenant_obelisk satisfy max-vert-color (<= 0.905) and WORLD-SPACE top-cap linear luminance guard (worldNormal.y > 0.5 => luma <= 0.655) across t = 0.0, 0.8, 1.7 with >= 80 world-upward vertices per obelisk', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(45.0, groundY, 0.0);
  const maxAllowedVertChannel = COVENANT_OBELISK_MAX_VERT_COLOR + MAX_VERT_COLOR_TOLERANCE;
  const maxAllowedLuma = TOP_CAP_MAX_LINEAR_LUMA + TOP_CAP_LUMA_TOLERANCE;
  const timestamps = [0.0, 0.8, 1.7] as const;
  const view = new CovenantObelisksView();
  const normalMatrix = new THREE.Matrix3();
  const worldNormal = new THREE.Vector3();

  const auditCases: Array<{
    label: string;
    id: string;
    kind: CovenantObeliskKind;
    sworn: boolean;
  }> = [
    ...EXPECTED_KINDS.map((kind) => ({
      label: `${kind}[sworn]`,
      id: `topcap-sworn-${kind}`,
      kind,
      sworn: true,
    })),
    {
      label: 'solar_covenant_obelisk[dormant]',
      id: 'topcap-dormant-solar_covenant_obelisk',
      kind: 'solar_covenant_obelisk',
      sworn: false,
    },
  ];

  for (const auditCase of auditCases) {
    view.clear();
    view.syncObelisks([
      makeObelisk(auditCase.id, auditCase.kind, 0, groundY, 0, {
        sworn: auditCase.sworn,
      }),
    ]);

    const settled0 = settleObeliskStateAtTime(
      view,
      auditCase.id,
      auditCase.sworn,
      0.0,
      farCam,
    );
    if (auditCase.sworn) {
      assert.ok(
        settled0 > 0.95,
        `${auditCase.label}@t=0.0: expected settled sworn factor > 0.95 (got ${settled0.toFixed(4)})`,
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
// 3. Flush Grounding (|minY - 64.0| <= 0.002) & Silhouette Envelope Bounds
// ----------------------------------------------------------------------------

test('All 4 CovenantObelisksView obelisks seat strictly flush on ground (|minY - 64.0| <= 0.002) with solid height in [4.40, 5.80] and horizontal span in [2.00, 3.60] across BOTH dormant and sworn animated frames', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(45.0, groundY, 0.0);
  const view = new CovenantObelisksView();

  for (const kind of EXPECTED_KINDS) {
    // State A: Dormant (sworn: false) at t = 0.2
    view.clear();
    const dormantId = `ground-dormant-${kind}`;
    view.syncObelisks([
      makeObelisk(dormantId, kind, 0, groundY, 0, {
        sworn: false,
      }),
    ]);
    settleObeliskStateAtTime(view, dormantId, false, 0.2, farCam);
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
      `${kind}@dormant: obelisk plinth must seat strictly flush on ground (minY - ${groundY} = ${dormantMinYDelta.toFixed(6)}, required in [-0.002, 0.002])`,
    );
    assert.ok(
      dormantSolidHeight >= MIN_SOLID_HEIGHT && dormantSolidHeight <= MAX_SOLID_HEIGHT,
      `${kind}@dormant: solid height must be in [${MIN_SOLID_HEIGHT.toFixed(2)}, ${MAX_SOLID_HEIGHT.toFixed(2)}] (maxY - ${groundY} = ${dormantSolidHeight.toFixed(4)})`,
    );
    assert.ok(
      dormantSpanX >= MIN_HORIZONTAL_SPAN && dormantSpanX <= MAX_HORIZONTAL_SPAN,
      `${kind}@dormant: horizontal spanX must be in [${MIN_HORIZONTAL_SPAN.toFixed(2)}, ${MAX_HORIZONTAL_SPAN.toFixed(2)}] (spanX=${dormantSpanX.toFixed(4)}, spanZ=${dormantSpanZ.toFixed(4)})`,
    );
    assert.ok(
      dormantSpanZ >= MIN_HORIZONTAL_SPAN && dormantSpanZ <= MAX_HORIZONTAL_SPAN,
      `${kind}@dormant: horizontal spanZ must be in [${MIN_HORIZONTAL_SPAN.toFixed(2)}, ${MAX_HORIZONTAL_SPAN.toFixed(2)}] (spanX=${dormantSpanX.toFixed(4)}, spanZ=${dormantSpanZ.toFixed(4)})`,
    );
    assertCraftStandards(view.group, `grounding(${kind}@dormant)`);
    assertAllTransformsFinite(view.group, `grounding(${kind}@dormant)`);

    // State B: Sworn animated frames at t = 0.2 and t = 1.4
    view.clear();
    const swornId = `ground-sworn-${kind}`;
    view.syncObelisks([
      makeObelisk(swornId, kind, 0, groundY, 0, {
        sworn: true,
      }),
    ]);
    settleObeliskStateAtTime(view, swornId, true, 0.2, farCam);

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
        `${kind}@sworn@t=${targetTime}: expected activeCount() === 1`,
      );

      const bounds = computeVisibleStructuralWorldBounds(view.group);
      assert.ok(
        bounds.structuralMeshCount >= 1,
        `${kind}@sworn@t=${targetTime}: expected >= 1 visible opaque structural mesh (got ${bounds.structuralMeshCount})`,
      );
      assert.equal(
        bounds.box.isEmpty(),
        false,
        `${kind}@sworn@t=${targetTime}: structural bounding box must be non-empty`,
      );

      const minYDelta = bounds.box.min.y - groundY;
      const solidHeight = bounds.box.max.y - groundY;
      const spanX = bounds.box.max.x - bounds.box.min.x;
      const spanZ = bounds.box.max.z - bounds.box.min.z;

      assert.ok(
        Math.abs(minYDelta) <= FLUSH_GROUND_TOLERANCE,
        `${kind}@sworn@t=${targetTime}: obelisk plinth must seat strictly flush on ground (minY - ${groundY} = ${minYDelta.toFixed(6)}, required in [-0.002, 0.002])`,
      );
      assert.ok(
        solidHeight >= MIN_SOLID_HEIGHT && solidHeight <= MAX_SOLID_HEIGHT,
        `${kind}@sworn@t=${targetTime}: solid height must be in [${MIN_SOLID_HEIGHT.toFixed(2)}, ${MAX_SOLID_HEIGHT.toFixed(2)}] (maxY - ${groundY} = ${solidHeight.toFixed(4)})`,
      );
      assert.ok(
        spanX >= MIN_HORIZONTAL_SPAN && spanX <= MAX_HORIZONTAL_SPAN,
        `${kind}@sworn@t=${targetTime}: horizontal spanX must be in [${MIN_HORIZONTAL_SPAN.toFixed(2)}, ${MAX_HORIZONTAL_SPAN.toFixed(2)}] (spanX=${spanX.toFixed(4)}, spanZ=${spanZ.toFixed(4)})`,
      );
      assert.ok(
        spanZ >= MIN_HORIZONTAL_SPAN && spanZ <= MAX_HORIZONTAL_SPAN,
        `${kind}@sworn@t=${targetTime}: horizontal spanZ must be in [${MIN_HORIZONTAL_SPAN.toFixed(2)}, ${MAX_HORIZONTAL_SPAN.toFixed(2)}] (spanX=${spanX.toFixed(4)}, spanZ=${spanZ.toFixed(4)})`,
      );

      const craft = assertCraftStandards(
        view.group,
        `grounding(${kind}@sworn@t=${targetTime})`,
      );
      assert.ok(
        craft.visibleTriangles >= MIN_OBELISK_TRIS,
        `${kind}@sworn@t=${targetTime}: single mounted obelisk visible triangles must be >= ${MIN_OBELISK_TRIS} (got ${craft.visibleTriangles})`,
      );
      assertAllTransformsFinite(view.group, `grounding(${kind}@sworn@t=${targetTime})`);
    }
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 4. Solar Covenant & Glacial Oath Live Animations + Shaders (t = 0.2 -> 1.4)
// ----------------------------------------------------------------------------

test('solar_covenant_obelisk animates counter-rotating armillary halo rings & ember motes (HDR <= 1.79), and glacial_oath_pillar animates levitating sapphire oath-prism & diamond frost motes (HDR <= 1.79, soft mist alpha <= 0.24, uTime advancing)', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(45.0, groundY, 0.0);

  // Part A: solar_covenant_obelisk
  {
    const id = 'anim-solar-obelisk';
    const view = new CovenantObelisksView();
    view.syncObelisks([
      makeObelisk(id, 'solar_covenant_obelisk', 0, groundY, 0, {
        sworn: true,
      }),
    ]);
    const settled = settleObeliskStateAtTime(view, id, true, 0.2, farCam);
    assert.ok(
      settled > 0.95,
      `sworn solar_covenant_obelisk must settle sworn factor > 0.95 (got ${settled.toFixed(4)})`,
    );

    assertCraftStandards(view.group, 'solar_covenant_obelisk@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_OBELISK_ACTIVE_HDR + HDR_EPS,
      `solar_covenant_obelisk@t=0.2 peak HDR must stay <= ${MAX_OBELISK_ACTIVE_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_OBELISK_ACTIVE_HDR + HDR_EPS,
        `solar_covenant_obelisk@step-${step} peak HDR must stay <= ${MAX_OBELISK_ACTIVE_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `solar_covenant_obelisk@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'solar_covenant_obelisk shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `solar_covenant_obelisk shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    let totalPosDelta = 0;
    let totalInstPosDelta = 0;
    let totalRotDelta = 0;
    const rotatingTracks: MotionTrack[] = [];
    for (const tr of tracks.values()) {
      totalPosDelta += tr.accPosDelta;
      totalInstPosDelta += tr.accInstPosDelta;
      totalRotDelta += tr.accRotAbsDelta;
      if (tr.accRotAbsDelta > 0.05) {
        rotatingTracks.push(tr);
      }
    }

    assert.ok(
      rotatingTracks.length >= 2,
      `solar_covenant_obelisk must animate >= 2 rotating armillary halo ring pivots (found ${rotatingTracks.length})`,
    );

    // Verify counter-rotation between at least one pair of rotating armillary/halo pivots
    const ringCandidates = rotatingTracks.filter((tr) =>
      /(armillary|halo|ring|band|gyro|wheel|crown|orbit)/i.test(tr.obj.name),
    );
    const pairPool = ringCandidates.length >= 2 ? ringCandidates : rotatingTracks;
    let foundCounterRotatingPair = false;
    for (let i = 0; i < pairPool.length && !foundCounterRotatingPair; i++) {
      for (let j = i + 1; j < pairPool.length; j++) {
        const a = pairPool[i];
        const b = pairPool[j];
        if (
          a.netRotX * b.netRotX < -1e-4 ||
          a.netRotY * b.netRotY < -1e-4 ||
          a.netRotZ * b.netRotZ < -1e-4 ||
          a.netRotX * b.netRotX + a.netRotY * b.netRotY + a.netRotZ * b.netRotZ < -1e-4
        ) {
          foundCounterRotatingPair = true;
          break;
        }
      }
    }
    assert.equal(
      foundCounterRotatingPair,
      true,
      `solar_covenant_obelisk armillary halo rings must counter-rotate across t = 0.2 -> 1.4 (checked ${pairPool.length} rotating pivots)`,
    );
    assert.ok(
      totalPosDelta + totalInstPosDelta > 0.02,
      `solar_covenant_obelisk rising/orbiting ember motes must animate live (posDelta=${totalPosDelta.toFixed(5)}, instPosDelta=${totalInstPosDelta.toFixed(5)})`,
    );
    assert.ok(
      totalPosDelta + totalInstPosDelta + totalRotDelta + shaderTimeDelta > 0.25,
      `solar_covenant_obelisk total motion + shaderTimeDelta must exceed 0.25 (pos=${(totalPosDelta + totalInstPosDelta).toFixed(5)}, rot=${totalRotDelta.toFixed(5)}, uTime=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'solar_covenant_obelisk@t=1.4');
    view.dispose();
  }

  // Part B: glacial_oath_pillar
  {
    const id = 'anim-glacial-obelisk';
    const view = new CovenantObelisksView();
    view.syncObelisks([
      makeObelisk(id, 'glacial_oath_pillar', 0, groundY, 0, {
        sworn: true,
      }),
    ]);
    const settled = settleObeliskStateAtTime(view, id, true, 0.2, farCam);
    assert.ok(
      settled > 0.95,
      `sworn glacial_oath_pillar must settle sworn factor > 0.95 (got ${settled.toFixed(4)})`,
    );

    assertCraftStandards(view.group, 'glacial_oath_pillar@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_OBELISK_ACTIVE_HDR + HDR_EPS,
      `glacial_oath_pillar@t=0.2 peak HDR must stay <= ${MAX_OBELISK_ACTIVE_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `glacial_oath_pillar must expose >= 1 visible soft mist shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    // Soft frost mist sheer alpha guard (alpha <= 0.24)
    const shaderEntries = collectVisibleShaderMeshes(view.group);
    assert.ok(
      shaderEntries.length >= 1,
      'glacial_oath_pillar must contain >= 1 visible ShaderMaterial mesh',
    );
    const mistCandidates = shaderEntries.filter(
      ({ mesh }) =>
        /(mist|frost|veil|shimmer|haze|aura|fog|cold|wisp)/i.test(mesh.name) ||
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
          `glacial_oath_pillar (${mesh.name}): soft mist shader must be transparent`,
        );
        assert.equal(
          mat.depthWrite,
          false,
          `glacial_oath_pillar (${mesh.name}): soft mist shader must disable depthWrite`,
        );
        assert.ok(
          alphaCap !== null && alphaCap <= MAX_SHEER_SHADER_ALPHA + HDR_EPS,
          `glacial_oath_pillar (${mesh.name}): soft mist shader must clamp alpha <= ${MAX_SHEER_SHADER_ALPHA} (detected cap=${String(alphaCap)})`,
        );
      }
    }
    assert.equal(
      verifiedSheerMistCap,
      true,
      `glacial_oath_pillar must expose a sheer soft mist ShaderMaterial with alpha <= ${MAX_SHEER_SHADER_ALPHA}`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_OBELISK_ACTIVE_HDR + HDR_EPS,
        `glacial_oath_pillar@step-${step} peak HDR must stay <= ${MAX_OBELISK_ACTIVE_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `glacial_oath_pillar@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'glacial_oath_pillar shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `glacial_oath_pillar soft mist shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    let totalPosDelta = 0;
    let totalInstPosDelta = 0;
    let totalRotDelta = 0;
    for (const tr of tracks.values()) {
      totalPosDelta += tr.accPosDelta;
      totalInstPosDelta += tr.accInstPosDelta;
      totalRotDelta += tr.accRotAbsDelta;
    }

    assert.ok(
      totalPosDelta + totalInstPosDelta > 0.015,
      `glacial_oath_pillar levitating sapphire oath-prism & diamond frost motes must translate live (posDelta=${totalPosDelta.toFixed(5)}, instPosDelta=${totalInstPosDelta.toFixed(5)})`,
    );
    assert.ok(
      totalRotDelta > 0.05,
      `glacial_oath_pillar levitating sapphire oath-prism must rotate live (rotDelta=${totalRotDelta.toFixed(5)})`,
    );
    assert.ok(
      totalPosDelta + totalInstPosDelta + totalRotDelta + shaderTimeDelta > 0.25,
      `glacial_oath_pillar total motion + shaderTimeDelta must exceed 0.25 (pos=${(totalPosDelta + totalInstPosDelta).toFixed(5)}, rot=${totalRotDelta.toFixed(5)}, uTime=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'glacial_oath_pillar@t=1.4');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 5. Tempest Gale Monolith & Nightlord Eclipse Stele Animation + Clearances
// ----------------------------------------------------------------------------

test('tempest_gale_monolith animates twin-gyro storm-orb & curved plasma arcs (uTime, HDR <= 1.79), and nightlord_eclipse_stele animates levitating eclipse core, edgeFeather-gated wispy dusk trails (uTime, alpha <= 0.24), and orbiting obsidian shards staying cleanly outside buttresses (R >= 1.38m across 360 deg)', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(45.0, groundY, 0.0);

  // Part A: tempest_gale_monolith
  {
    const id = 'anim-tempest-obelisk';
    const view = new CovenantObelisksView();
    view.syncObelisks([
      makeObelisk(id, 'tempest_gale_monolith', 0, groundY, 0, {
        sworn: true,
      }),
    ]);
    const settled = settleObeliskStateAtTime(view, id, true, 0.2, farCam);
    assert.ok(
      settled > 0.95,
      `sworn tempest_gale_monolith must settle sworn factor > 0.95 (got ${settled.toFixed(4)})`,
    );

    assertCraftStandards(view.group, 'tempest_gale_monolith@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_OBELISK_ACTIVE_HDR + HDR_EPS,
      `tempest_gale_monolith@t=0.2 peak HDR must stay <= ${MAX_OBELISK_ACTIVE_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `tempest_gale_monolith must expose >= 1 visible curved plasma arc shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const allShaders = collectVisibleShaderMeshes(view.group);
    assert.ok(
      allShaders.length >= 1,
      'tempest_gale_monolith must contain >= 1 visible plasma arc ShaderMaterial mesh',
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_OBELISK_ACTIVE_HDR + HDR_EPS,
        `tempest_gale_monolith@step-${step} peak HDR must stay <= ${MAX_OBELISK_ACTIVE_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `tempest_gale_monolith@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'tempest_gale_monolith shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `tempest_gale_monolith plasma arc shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    let maxSinglePivotRot = 0;
    let totalPosDelta = 0;
    let totalInstPosDelta = 0;
    let totalRotDelta = 0;
    let rotatingPivotCount = 0;
    for (const tr of tracks.values()) {
      totalPosDelta += tr.accPosDelta;
      totalInstPosDelta += tr.accInstPosDelta;
      totalRotDelta += tr.accRotAbsDelta;
      if (tr.accRotAbsDelta > maxSinglePivotRot) maxSinglePivotRot = tr.accRotAbsDelta;
      if (tr.accRotAbsDelta > 0.05) rotatingPivotCount++;
    }

    assert.ok(
      rotatingPivotCount >= 2,
      `tempest_gale_monolith must animate >= 2 twin-gyro / storm-orb rotating pivots (found ${rotatingPivotCount})`,
    );
    assert.ok(
      maxSinglePivotRot > 0.15,
      `tempest_gale_monolith twin-gyro storm-orb must spin briskly across t = 0.2 -> 1.4 (maxSinglePivotRot=${maxSinglePivotRot.toFixed(5)} rad)`,
    );
    assert.ok(
      totalPosDelta + totalInstPosDelta + totalRotDelta + shaderTimeDelta > 0.35,
      `tempest_gale_monolith total motion + shaderTimeDelta must exceed 0.35 (pos=${(totalPosDelta + totalInstPosDelta).toFixed(5)}, rot=${totalRotDelta.toFixed(5)}, uTime=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'tempest_gale_monolith@t=1.4');
    view.dispose();
  }

  // Part B: nightlord_eclipse_stele
  {
    const id = 'anim-nightlord-obelisk';
    const view = new CovenantObelisksView();
    view.syncObelisks([
      makeObelisk(id, 'nightlord_eclipse_stele', 0, groundY, 0, {
        sworn: true,
      }),
    ]);
    const settled = settleObeliskStateAtTime(view, id, true, 0.2, farCam);
    assert.ok(
      settled > 0.95,
      `sworn nightlord_eclipse_stele must settle sworn factor > 0.95 (got ${settled.toFixed(4)})`,
    );

    assertCraftStandards(view.group, 'nightlord_eclipse_stele@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_OBELISK_ACTIVE_HDR + HDR_EPS,
      `nightlord_eclipse_stele@t=0.2 peak HDR must stay <= ${MAX_OBELISK_ACTIVE_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `nightlord_eclipse_stele must expose >= 1 visible wispy dusk trail shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    // Dusk trails sheer alpha (alpha <= 0.24) + edgeFeather gate guard
    const shaderEntries = collectVisibleShaderMeshes(view.group);
    assert.ok(
      shaderEntries.length >= 1,
      'nightlord_eclipse_stele must contain >= 1 visible ShaderMaterial mesh',
    );
    const duskCandidates = shaderEntries.filter(
      ({ mesh }) =>
        /(dusk|wisp|trail|veil|shimmer|mist|haze|aura|eclipse)/i.test(mesh.name) ||
        shaderEntries.length === 1,
    );
    const auditedDuskShaders = duskCandidates.length > 0 ? duskCandidates : shaderEntries;
    let verifiedSheerDuskCap = false;
    let verifiedEdgeFeather = false;
    for (const { mesh, mat } of auditedDuskShaders) {
      const cleanFs = stripGlslComments(mat.fragmentShader);
      const alphaCap = extractShaderAlphaCap(mat);
      if (alphaCap !== null && alphaCap <= MAX_SHEER_SHADER_ALPHA + HDR_EPS) {
        verifiedSheerDuskCap = true;
      }
      if (
        /\bedgeFeather\b/i.test(cleanFs) ||
        (/smoothstep\s*\([^)]*vUv/i.test(cleanFs) && /1\.0\s*-\s*vUv/i.test(cleanFs))
      ) {
        verifiedEdgeFeather = true;
      }
      if (/(dusk|wisp|trail|veil|shimmer|mist)/i.test(mesh.name) || shaderEntries.length === 1) {
        assert.equal(
          mat.transparent,
          true,
          `nightlord_eclipse_stele (${mesh.name}): wispy dusk trail shader must be transparent`,
        );
        assert.equal(
          mat.depthWrite,
          false,
          `nightlord_eclipse_stele (${mesh.name}): wispy dusk trail shader must disable depthWrite`,
        );
        assert.ok(
          alphaCap !== null && alphaCap <= MAX_SHEER_SHADER_ALPHA + HDR_EPS,
          `nightlord_eclipse_stele (${mesh.name}): wispy dusk trail shader must clamp alpha <= ${MAX_SHEER_SHADER_ALPHA} (detected cap=${String(alphaCap)})`,
        );
      }
    }
    assert.equal(
      verifiedSheerDuskCap,
      true,
      `nightlord_eclipse_stele must expose a sheer wispy dusk trail ShaderMaterial with alpha <= ${MAX_SHEER_SHADER_ALPHA}`,
    );
    assert.equal(
      verifiedEdgeFeather,
      true,
      'nightlord_eclipse_stele wispy dusk trail fragmentShader must include edgeFeather UV edge gating',
    );

    // Identify orbiting obsidian shard meshes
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
          !hasAncestorMatching(
            obj,
            view.group,
            /(dusk|wisp|trail|veil|shimmer|mist|core|halo|crescent|buttress|plinth|shaft|stele)/i,
          )
        ) {
          shardMeshes.push(obj);
        }
      });
    }
    assert.ok(
      shardMeshes.length >= 1,
      'nightlord_eclipse_stele must contain >= 1 visible orbiting obsidian shard mesh',
    );
    const shardMeshSet = new Set<THREE.Mesh>(shardMeshes);

    const checkOrbitingShardsClearance = (stepLabel: string): void => {
      view.group.updateMatrixWorld(true);
      const v = new THREE.Vector3();
      const instMat = new THREE.Matrix4();
      const instWorld = new THREE.Matrix4();
      const box = new THREE.Box3();
      const center = new THREE.Vector3();

      let minShardR = Infinity;
      let minShardCenterR = Infinity;
      let sumShardR = 0;
      let shardVertCount = 0;
      let minShardLocalY = Infinity;
      let maxShardLocalY = -Infinity;

      for (const mesh of shardMeshes) {
        const pos = mesh.geometry.attributes.position as THREE.BufferAttribute | undefined;
        if (!pos) continue;

        if (mesh instanceof THREE.InstancedMesh) {
          for (let c = 0; c < mesh.count; c++) {
            mesh.getMatrixAt(c, instMat);
            instWorld.multiplyMatrices(mesh.matrixWorld, instMat);
            box.makeEmpty();
            for (let i = 0; i < pos.count; i++) {
              v.fromBufferAttribute(pos, i).applyMatrix4(instWorld);
              box.expandByPoint(v);
              const r = Math.hypot(v.x, v.z);
              const ly = v.y - groundY;
              if (r < minShardR) minShardR = r;
              sumShardR += r;
              shardVertCount++;
              if (ly < minShardLocalY) minShardLocalY = ly;
              if (ly > maxShardLocalY) maxShardLocalY = ly;
            }
            if (!box.isEmpty()) {
              box.getCenter(center);
              const cr = Math.hypot(center.x, center.z);
              if (cr < minShardCenterR) minShardCenterR = cr;
            }
          }
        } else {
          box.makeEmpty();
          for (let i = 0; i < pos.count; i++) {
            v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
            box.expandByPoint(v);
            const r = Math.hypot(v.x, v.z);
            const ly = v.y - groundY;
            if (r < minShardR) minShardR = r;
            sumShardR += r;
            shardVertCount++;
            if (ly < minShardLocalY) minShardLocalY = ly;
            if (ly > maxShardLocalY) maxShardLocalY = ly;
          }
          if (!box.isEmpty()) {
            box.getCenter(center);
            const cr = Math.hypot(center.x, center.z);
            if (cr < minShardCenterR) minShardCenterR = cr;
          }
        }
      }

      assert.ok(shardVertCount >= 12, `${stepLabel}: expected >= 12 orbiting obsidian shard vertices`);
      const avgShardR = sumShardR / shardVertCount;

      // Measure outer buttress/stele structural radius in the exact elevation band of the orbiting shards
      let buttressMaxRAtShardY = 0;
      view.group.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, view.group)) return;
        if (shardMeshSet.has(obj) || !isOpaqueStructuralMesh(obj)) return;
        const pos = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
        if (!pos) return;
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
          const ly = v.y - groundY;
          if (ly >= minShardLocalY - 0.15 && ly <= maxShardLocalY + 0.15) {
            const r = Math.hypot(v.x, v.z);
            if (r > buttressMaxRAtShardY) buttressMaxRAtShardY = r;
          }
        }
      });

      assert.ok(
        avgShardR >= NIGHTLORD_SHARD_MIN_R - 1e-4,
        `${stepLabel}: orbiting obsidian shards average orbit radius must be >= ${NIGHTLORD_SHARD_MIN_R}m (got avgR=${avgShardR.toFixed(4)}m, minR=${minShardR.toFixed(4)}m)`,
      );
      assert.ok(
        minShardCenterR >= NIGHTLORD_SHARD_MIN_R - 1e-4,
        `${stepLabel}: every orbiting obsidian shard center radius must be >= ${NIGHTLORD_SHARD_MIN_R}m across 360 deg (got minCenterR=${minShardCenterR.toFixed(4)}m, buttressMaxR=${buttressMaxRAtShardY.toFixed(4)}m)`,
      );
      assert.ok(
        minShardR >= NIGHTLORD_SHARD_MIN_R - 0.12 && minShardR > buttressMaxRAtShardY,
        `${stepLabel}: orbiting obsidian shards must stay strictly outside stele buttresses across 360 deg (minShardR=${minShardR.toFixed(4)}m, buttressMaxRAtShardY=${buttressMaxRAtShardY.toFixed(4)}m)`,
      );
    };
    checkOrbitingShardsClearance('nightlord_eclipse_stele@t=0.2');

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);
      checkOrbitingShardsClearance(`nightlord_eclipse_stele@step-${step}`);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_OBELISK_ACTIVE_HDR + HDR_EPS,
        `nightlord_eclipse_stele@step-${step} peak HDR must stay <= ${MAX_OBELISK_ACTIVE_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `nightlord_eclipse_stele@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'nightlord_eclipse_stele shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `nightlord_eclipse_stele wispy dusk trail shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    let shardMotion = 0;
    let totalPosDelta = 0;
    let totalInstPosDelta = 0;
    let totalRotDelta = 0;
    for (const tr of tracks.values()) {
      totalPosDelta += tr.accPosDelta;
      totalInstPosDelta += tr.accInstPosDelta;
      totalRotDelta += tr.accRotAbsDelta;
      if (
        hasAncestorMatching(tr.obj, view.group, /(shard|orbit)/i) ||
        shardMeshSet.has(tr.obj as THREE.Mesh)
      ) {
        shardMotion +=
          tr.accPosDelta + tr.accInstPosDelta + tr.accRotAbsDelta + tr.accWorldQuatAngle;
      }
    }

    assert.ok(
      shardMotion > 0.05,
      `nightlord_eclipse_stele orbiting obsidian shards must animate live across t = 0.2 -> 1.4 (shardMotion=${shardMotion.toFixed(5)})`,
    );
    assert.ok(
      totalPosDelta + totalInstPosDelta > 0.008,
      `nightlord_eclipse_stele levitating eclipse core must bob/levitate live across t = 0.2 -> 1.4 (posDelta=${(totalPosDelta + totalInstPosDelta).toFixed(5)})`,
    );
    assert.ok(
      totalPosDelta + totalInstPosDelta + totalRotDelta + shaderTimeDelta > 0.25,
      `nightlord_eclipse_stele total motion + shaderTimeDelta must exceed 0.25 (pos=${(totalPosDelta + totalInstPosDelta).toFixed(5)}, rot=${totalRotDelta.toFixed(5)}, uTime=${shaderTimeDelta.toFixed(5)})`,
    );

    // Sweep an additional 24 wide time steps (t = 1.9 -> 13.4s) to audit full 360-degree shard clearance
    for (let sweep = 1; sweep <= 24; sweep++) {
      const simTime = 1.4 + sweep * 0.5;
      view.update(0.05, simTime, farCam);
      checkOrbitingShardsClearance(`nightlord_eclipse_stele@360sweep-${sweep}@t=${simTime.toFixed(1)}`);
      const sweepSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        sweepSnap.hdrPeakChannel <= MAX_OBELISK_ACTIVE_HDR + HDR_EPS,
        `nightlord_eclipse_stele@360sweep-${sweep} peak HDR must stay <= ${MAX_OBELISK_ACTIVE_HDR} (got ${sweepSnap.hdrPeakChannel.toFixed(4)})`,
      );
    }

    assertCraftStandards(view.group, 'nightlord_eclipse_stele@t=13.4');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 6. Sworn vs Dormant Transitions, Smooth 20-Frame Ramp, `active` Alias & Proximity Boost
// ----------------------------------------------------------------------------

test('CovenantObelisksView smoothly ramps getSwornFactor monotonically over 20 frames via setObeliskSworn(id, true), brightens sworn HDR sum over dormant (peak <= 1.805) across all 4 kinds, supports active: true alias on setObelisk/syncObelisks, and boosts sworn factor via camPos proximity (FAR (45,64,0) < 0.05 -> CLOSE (2,64,0) > 0.65 within 18.0m)', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(45.0, groundY, 0.0);
  const closeCam = new THREE.Vector3(2.0, groundY, 0.0);

  // Part A: Smooth monotonic 20-frame setObeliskSworn(id, true) ramp + HDR brightening
  {
    const id = 'obelisk-ramp-solar';
    const view = new CovenantObelisksView();
    view.syncObelisks([
      makeObelisk(id, 'solar_covenant_obelisk', 0, groundY, 0, {
        sworn: false,
      }),
    ]);
    const dormantFactor = settleObeliskStateAtTime(view, id, false, 0.1, farCam);
    assert.ok(
      dormantFactor < 0.05,
      `initial dormant getSwornFactor(${id}) must be < 0.05 (got ${dormantFactor.toFixed(5)})`,
    );
    const dormantSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      dormantSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `dormant obelisk peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${dormantSnap.hdrPeakChannel.toFixed(4)})`,
    );

    // Swear oath without snap and tick 20 frames
    const toggled: unknown = view.setObeliskSworn(id, true);
    if (typeof toggled === 'boolean') {
      assert.equal(toggled, true, `setObeliskSworn(${id}, true) must return true for a mounted obelisk`);
    }

    let prevFactor = view.getSwornFactor(id);
    let sawIntermediate = false;
    const rampFrames = 20;
    const rampDt = 1 / 30;
    for (let frame = 1; frame <= rampFrames; frame++) {
      view.update(rampDt, 0.1 + frame * rampDt, farCam);
      const curFactor = view.getSwornFactor(id);
      assert.ok(
        Number.isFinite(curFactor) && curFactor >= 0 && curFactor <= 1,
        `frame ${frame}: getSwornFactor must stay finite in [0, 1] (got ${curFactor})`,
      );
      assert.ok(
        curFactor >= prevFactor - 1e-6,
        `frame ${frame}: obelisk sworn ramp must be monotonically non-decreasing (${prevFactor.toFixed(5)} -> ${curFactor.toFixed(5)})`,
      );
      if (frame === 1) {
        assert.ok(
          curFactor > 0.0 && curFactor < 0.95,
          `frame 1: setObeliskSworn must ramp smoothly instead of teleporting to 1.0 (got ${curFactor.toFixed(5)})`,
        );
      }
      if (curFactor > 0.05 && curFactor < 0.95) {
        sawIntermediate = true;
      }

      const snap = captureVisibleSnapshot(view.group);
      assert.ok(
        snap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `frame ${frame}: sworn ramp peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `obelisk-ramp-frame-${frame}`);
      prevFactor = curFactor;
    }

    assert.equal(
      sawIntermediate,
      true,
      'smooth setObeliskSworn(id, true) ramp must pass through intermediate values in (0.05, 0.95)',
    );
    assert.ok(
      prevFactor > dormantFactor + 0.25,
      `after ${rampFrames} frames, getSwornFactor must ramp upward substantially toward 1 (${dormantFactor.toFixed(5)} -> ${prevFactor.toFixed(5)})`,
    );

    // Continue ticking to settle near 1.0 and confirm sworn HDR brightening
    for (let frame = rampFrames + 1; frame <= 80; frame++) {
      view.update(rampDt, 0.1 + frame * rampDt, farCam);
      const curFactor = view.getSwornFactor(id);
      assert.ok(
        curFactor >= prevFactor - 1e-6 && curFactor <= 1,
        `settle frame ${frame}: getSwornFactor must stay monotonic in [0, 1] (${prevFactor.toFixed(5)} -> ${curFactor.toFixed(5)})`,
      );
      prevFactor = curFactor;
    }
    assert.ok(
      prevFactor > 0.85,
      `settled obelisk sworn factor must approach 1.0 (got ${prevFactor.toFixed(5)})`,
    );

    const swornSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      swornSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `sworn obelisk peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${swornSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      swornSnap.hdrBrightnessSum > dormantSnap.hdrBrightnessSum,
      `sworn solar_covenant_obelisk must brighten HDR over dormant (dormantHdr=${dormantSnap.hdrBrightnessSum.toFixed(4)}, swornHdr=${swornSnap.hdrBrightnessSum.toFixed(4)})`,
    );
    assertCraftStandards(view.group, 'obelisk-ramp-sworn');
    view.dispose();
  }

  // Part B: Phase-matched dormant vs sworn HDR brightening across all 4 obelisk kinds
  for (const kind of EXPECTED_KINDS) {
    const dormantView = new CovenantObelisksView();
    const dId = `cmp-dormant-${kind}`;
    dormantView.syncObelisks([
      makeObelisk(dId, kind, 0, groundY, 0, {
        sworn: false,
      }),
    ]);
    const dFactor = settleObeliskStateAtTime(dormantView, dId, false, 1.0, farCam);
    assert.ok(dFactor < 0.05, `${kind}@dormant factor must settle < 0.05 (got ${dFactor.toFixed(4)})`);
    const dormantSnap = captureVisibleSnapshot(dormantView.group);
    assert.ok(
      dormantSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `${kind}@dormant peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${dormantSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertCraftStandards(dormantView.group, `${kind}@dormant`);
    dormantView.dispose();

    const swornView = new CovenantObelisksView();
    const sId = `cmp-sworn-${kind}`;
    swornView.syncObelisks([
      makeObelisk(sId, kind, 0, groundY, 0, {
        sworn: true,
      }),
    ]);
    const sFactor = settleObeliskStateAtTime(swornView, sId, true, 1.0, farCam);
    assert.ok(
      sFactor > 0.95,
      `${kind}@sworn factor must settle > 0.95 (got ${sFactor.toFixed(4)})`,
    );
    const swornSnap = captureVisibleSnapshot(swornView.group);
    assert.ok(
      swornSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `${kind}@sworn peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${swornSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertCraftStandards(swornView.group, `${kind}@sworn`);
    swornView.dispose();

    assert.ok(
      swornSnap.hdrBrightnessSum > dormantSnap.hdrBrightnessSum,
      `${kind}: sworn obelisk HDR sum must strictly exceed dormant while staying <= ${MAX_HDR_UNIFORM} (dormant=${dormantSnap.hdrBrightnessSum.toFixed(4)}, sworn=${swornSnap.hdrBrightnessSum.toFixed(4)})`,
    );
  }

  // Part C: `active: true` alias on both setObelisk and syncObelisks
  {
    const view = new CovenantObelisksView();
    const mountedOk = view.setObelisk(
      makeObelisk('alias-active-setobelisk', 'solar_covenant_obelisk', -20, groundY, 0, {
        active: true,
      } as Partial<CovenantObeliskInput>),
    );
    assert.equal(mountedOk, true, 'setObelisk with active: true alias must mount cleanly');
    const setFactor = settleObeliskStateAtTime(view, 'alias-active-setobelisk', true, 0.5, farCam);
    assert.ok(
      setFactor > 0.95,
      `setObelisk({ active: true }) must swear obelisk > 0.95 (got ${setFactor.toFixed(5)})`,
    );

    view.syncObelisks([
      makeObelisk('alias-active-sync', 'tempest_gale_monolith', 20, groundY, 0, {
        active: true,
      } as Partial<CovenantObeliskInput>),
      makeObelisk('alias-inactive-sync', 'glacial_oath_pillar', -20, groundY, 0, {
        active: false,
      } as Partial<CovenantObeliskInput>),
    ]);
    const syncActiveFactor = settleObeliskStateAtTime(view, 'alias-active-sync', true, 0.6, farCam);
    const syncInactiveFactor = settleObeliskStateAtTime(
      view,
      'alias-inactive-sync',
      false,
      0.6,
      farCam,
    );
    assert.ok(
      syncActiveFactor > 0.95,
      `syncObelisks({ active: true }) must swear obelisk > 0.95 (got ${syncActiveFactor.toFixed(5)})`,
    );
    assert.ok(
      syncInactiveFactor < 0.05,
      `syncObelisks({ active: false }) must keep obelisk dormant < 0.05 (got ${syncInactiveFactor.toFixed(5)})`,
    );
    view.dispose();
  }

  // Part D: camPos proximity boost (FAR (45, 64, 0) < 0.05 -> CLOSE (2, 64, 0) > 0.65 within 18.0m)
  {
    const id = 'obelisk-prox-solar';
    const view = new CovenantObelisksView();
    view.syncObelisks([
      makeObelisk(id, 'solar_covenant_obelisk', 0, groundY, 0, {
        sworn: false,
      }),
    ]);
    settleObeliskStateAtTime(view, id, false, 0.0, farCam);

    // Camera FAR at (45, 64, 0) — strictly outside COVENANT_OBELISK_PROXIMITY_RADIUS === 18.0m
    for (let tick = 1; tick <= 20; tick++) {
      view.update(1 / 30, tick * (1 / 30), farCam);
      const snap = captureVisibleSnapshot(view.group);
      assert.ok(
        snap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `proximity@FAR tick ${tick} peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
    }
    const farFactor = view.getSwornFactor(id);
    assert.ok(
      farFactor < 0.05,
      `camPos FAR (45, 64, 0) > 18.0m must keep getSwornFactor < 0.05 (got ${farFactor.toFixed(5)})`,
    );

    // Camera CLOSE at (2, 64, 0) — well inside COVENANT_OBELISK_PROXIMITY_RADIUS === 18.0m
    let prevFactor = farFactor;
    let sawIntermediate = false;
    for (let tick = 1; tick <= 60; tick++) {
      const camArg = tick % 2 === 0 ? { x: 2.0, y: groundY, z: 0.0 } : closeCam;
      view.update(1 / 30, 1.0 + tick * (1 / 30), camArg);
      const curFactor = view.getSwornFactor(id);
      assert.ok(
        Number.isFinite(curFactor) && curFactor >= 0 && curFactor <= 1,
        `proximity@CLOSE tick ${tick}: getSwornFactor must stay finite in [0, 1] (got ${curFactor})`,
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
      `camPos CLOSE (2, 64, 0) within 18.0m must smoothly raise getSwornFactor > 0.65 (got ${prevFactor.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'proximity@CLOSE');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 7. 8-Slot Pool Lifecycle & Zero-Leak Idempotent Disposal
// ----------------------------------------------------------------------------

test('CovenantObelisksView allocates an 8-slot pool by default, reports isWorldPropPoolVisible() accurately, mounts 8 simultaneous obelisks, returns false on a 9th, handles place/syncObelisks upserts/kind-swaps/drops, removeObelisk, getActiveIds(out), clear(), custom poolSize, and idempotent zero-leak dispose() (2x safe)', () => {
  const scene = new THREE.Scene();
  const view = new CovenantObelisksView();
  scene.add(view.group);
  const farCam = new THREE.Vector3(80, 64, 80);

  assert.equal(
    view.isWorldPropPoolVisible(),
    false,
    'fresh empty CovenantObelisksView must report isWorldPropPoolVisible() === false',
  );
  assert.equal(
    view.getActiveCount(),
    0,
    'fresh CovenantObelisksView must start with getActiveCount() === 0',
  );
  assert.equal(
    view.activeCount(),
    0,
    'fresh CovenantObelisksView must start with activeCount() === 0',
  );
  assert.deepEqual(
    [...view.getActiveIds()],
    [],
    'fresh CovenantObelisksView must start with empty getActiveIds()',
  );
  assert.equal(
    view.getSwornFactor('missing-obelisk'),
    0,
    'getSwornFactor for unknown id must safely return 0',
  );
  const missingToggle: unknown = view.setObeliskSworn('missing-obelisk', true);
  if (typeof missingToggle === 'boolean') {
    assert.equal(
      missingToggle,
      false,
      'setObeliskSworn for unknown id must safely return false',
    );
  }
  const missingRemove: unknown = view.removeObelisk('missing-obelisk');
  if (typeof missingRemove === 'boolean') {
    assert.equal(missingRemove, false, 'removeObelisk for unknown id must safely return false');
  }

  // Mount 8 simultaneous obelisks via setObelisk filling the full default 8-slot pool
  const eightObelisks: CovenantObeliskInput[] = [];
  const fullPoolIds: string[] = [];
  for (let i = 0; i < 8; i++) {
    const id = `pool-obelisk-${String(i).padStart(2, '0')}`;
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    fullPoolIds.push(id);
    const entry = makeObelisk(id, kind, (i % 4) * 20 - 30, 64.0, Math.floor(i / 4) * 20 - 10, {
      sworn: i % 2 === 0,
    });
    eightObelisks.push(entry);
    assert.equal(
      view.setObelisk(entry),
      true,
      `setObelisk(${id}) must return true while 8-slot pool has capacity`,
    );
  }
  view.update(1 / 60, 0.5, farCam);

  assert.equal(
    view.isWorldPropPoolVisible(),
    true,
    'populated CovenantObelisksView must report isWorldPropPoolVisible() === true',
  );
  assert.equal(view.getActiveCount(), 8, 'mounting 8 obelisks must set getActiveCount() === 8');
  assert.equal(view.activeCount(), 8, 'mounting 8 obelisks must set activeCount() === 8');
  assert.equal(
    view.getActiveCount(),
    view.activeCount(),
    'getActiveCount() must strictly equal activeCount()',
  );
  assert.equal(view.getActiveIds().length, 8, 'getActiveIds().length must be 8');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [...fullPoolIds].sort(),
    'getActiveIds() must contain all 8 mounted obelisk IDs',
  );
  const outIds: string[] = [];
  const filledIds = view.getActiveIds(outIds);
  assert.deepEqual(
    [...filledIds].sort(),
    [...fullPoolIds].sort(),
    'getActiveIds(out) must return all 8 mounted obelisk IDs',
  );
  assertAllTransformsFinite(view.group, '8-slot-full-pool');

  // 9th obelisk beyond 8-slot capacity must cleanly return false without throwing
  const overflowObelisk = makeObelisk(
    'pool-obelisk-overflow-09',
    'nightlord_eclipse_stele',
    120,
    64,
    120,
    { sworn: true },
  );
  let overflowResult = true;
  assert.doesNotThrow(() => {
    overflowResult = view.setObelisk(overflowObelisk);
  }, 'mounting a 9th obelisk beyond 8-slot capacity must not throw');
  assert.equal(overflowResult, false, '9th obelisk via setObelisk must cleanly return false');
  view.update(1 / 60, 0.6, farCam);
  assert.equal(view.getActiveCount(), 8, '9th obelisk must not inflate getActiveCount() beyond 8');
  assert.equal(view.activeCount(), 8, '9th obelisk must not inflate activeCount() beyond 8');
  assert.equal(
    view.getActiveIds().includes('pool-obelisk-overflow-09'),
    false,
    '9th overflow obelisk must not be inserted into active IDs',
  );

  // Updating existing mounted obelisks while pool is full via setObelisk and positional place()
  assert.equal(
    view.setObelisk({ ...eightObelisks[0], yaw: 1.25 }),
    true,
    'upserting an existing obelisk ID via setObelisk when pool is full must return true',
  );
  const placeRes: unknown = view.place(
    eightObelisks[1].id,
    eightObelisks[1].kind,
    eightObelisks[1].x,
    eightObelisks[1].y,
    eightObelisks[1].z,
    -1.1,
    1.05,
    true,
  );
  if (typeof placeRes === 'boolean') {
    assert.equal(
      placeRes,
      true,
      'upserting an existing obelisk ID via place(id, kind, x, y, z, yaw, scale, sworn) when pool is full must return true',
    );
  }
  assert.equal(view.getActiveCount(), 8, 'in-place upsert must preserve getActiveCount() === 8');
  assert.equal(view.activeCount(), 8, 'in-place upsert must preserve activeCount() === 8');

  // removeObelisk return codes & mesh hiding
  const beforeRemoveVisible = captureVisibleSnapshot(view.group).visibleMeshCount;
  const removedFirst: unknown = view.removeObelisk(eightObelisks[0].id);
  if (typeof removedFirst === 'boolean') {
    assert.equal(removedFirst, true, 'removeObelisk must return true for a mounted obelisk ID');
  }
  assert.equal(view.getActiveCount(), 7, 'removeObelisk must decrement getActiveCount() to 7');
  assert.equal(view.activeCount(), 7, 'removeObelisk must decrement activeCount() to 7');
  assert.equal(
    view.isWorldPropPoolVisible(),
    true,
    'isWorldPropPoolVisible() must remain true while 7 obelisks remain mounted',
  );
  assert.equal(
    view.getActiveIds().includes(eightObelisks[0].id),
    false,
    'removed obelisk ID must be excluded from getActiveIds()',
  );
  assert.ok(
    captureVisibleSnapshot(view.group).visibleMeshCount < beforeRemoveVisible,
    'removeObelisk must hide meshes of the removed slot',
  );
  const removedAgain: unknown = view.removeObelisk(eightObelisks[0].id);
  if (typeof removedAgain === 'boolean') {
    assert.equal(
      removedAgain,
      false,
      'second removeObelisk on already-removed ID must return false',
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
    'clear() must hide all covenant obelisk meshes',
  );

  // syncObelisks upserts, kind-swaps & drops
  const fourObelisks = makeAllFourObelisks(64.0, { sworn: true });
  view.syncObelisks(fourObelisks);
  view.update(1 / 60, 0.7, farCam);
  assert.equal(view.getActiveCount(), 4, 'syncObelisks with 4 entries must set getActiveCount() === 4');
  assert.equal(view.activeCount(), 4, 'syncObelisks with 4 entries must set activeCount() === 4');
  assert.equal(
    view.isWorldPropPoolVisible(),
    true,
    'syncObelisks with 4 entries must set isWorldPropPoolVisible() === true',
  );
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    fourObelisks.map((o) => o.id).sort(),
    'getActiveIds() must match all 4 mounted obelisks',
  );
  const snapFour = captureVisibleSnapshot(view.group);
  assert.ok(snapFour.visibleMeshCount >= 16, 'all 4 mounted obelisks must be visible');

  // Upsert coords/yaw/scale and kind-swap obelisk-solar-1 -> glacial_oath_pillar
  const swappedObelisks: CovenantObeliskInput[] = [
    makeObelisk(fourObelisks[0].id, 'glacial_oath_pillar', -26, 64.0, -14, {
      yaw: 0.9,
      scale: 1.05,
      sworn: true,
    }),
    fourObelisks[1],
    fourObelisks[2],
    fourObelisks[3],
  ];
  view.syncObelisks(swappedObelisks);
  view.update(1 / 60, 0.8, farCam);
  assert.equal(view.getActiveCount(), 4, 'upserts & kind-swaps must keep getActiveCount() === 4');
  assert.equal(view.activeCount(), 4, 'upserts & kind-swaps must keep activeCount() === 4');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    fourObelisks.map((o) => o.id).sort(),
    'kind-swap on existing slot must keep active IDs intact',
  );
  assertAllTransformsFinite(view.group, 'upsert-and-kind-swap');

  // Drop 2 obelisks via syncObelisks -> dropped slots must be hidden and excluded from getActiveIds()
  view.syncObelisks([swappedObelisks[0], swappedObelisks[2]]);
  view.update(1 / 60, 0.9, farCam);
  assert.equal(view.getActiveCount(), 2, 'syncObelisks dropping 2 entries must set getActiveCount() === 2');
  assert.equal(view.activeCount(), 2, 'syncObelisks dropping 2 entries must set activeCount() === 2');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [swappedObelisks[0].id, swappedObelisks[2].id].sort(),
    'getActiveIds() must reflect the 2 remaining obelisks',
  );
  const snapTwo = captureVisibleSnapshot(view.group);
  assert.ok(
    snapTwo.visibleMeshCount < snapFour.visibleMeshCount,
    `dropped obelisk slots must be hidden (${snapTwo.visibleMeshCount} < ${snapFour.visibleMeshCount})`,
  );
  const droppedToggle: unknown = view.setObeliskSworn(fourObelisks[1].id, true);
  if (typeof droppedToggle === 'boolean') {
    assert.equal(droppedToggle, false, 'setObeliskSworn must return false for a dropped obelisk ID');
  }
  const droppedRemove: unknown = view.removeObelisk(fourObelisks[1].id);
  if (typeof droppedRemove === 'boolean') {
    assert.equal(droppedRemove, false, 'removeObelisk must return false for a dropped obelisk ID');
  }

  // syncObelisks with 9 entries must cleanly cap at 8 without throwing
  assert.doesNotThrow(
    () => view.syncObelisks([...eightObelisks, overflowObelisk]),
    'syncObelisks with 9 entries beyond 8-slot capacity must not throw',
  );
  view.update(1 / 60, 1.0, farCam);
  assert.equal(view.getActiveCount(), 8, 'syncObelisks must cap getActiveCount() at 8');
  assert.equal(view.activeCount(), 8, 'syncObelisks must cap activeCount() at 8');
  assert.equal(
    view.getActiveIds().includes('pool-obelisk-overflow-09'),
    false,
    'syncObelisks must ignore 9th overflow obelisk',
  );

  // Custom poolSize constructor verification (e.g. 3 slots)
  {
    const smallView = new CovenantObelisksView(3);
    assert.equal(smallView.setObelisk(eightObelisks[0]), true, 'custom 3-slot pool mounts slot 1');
    assert.equal(smallView.setObelisk(eightObelisks[1]), true, 'custom 3-slot pool mounts slot 2');
    assert.equal(smallView.setObelisk(eightObelisks[2]), true, 'custom 3-slot pool mounts slot 3');
    assert.equal(smallView.setObelisk(eightObelisks[3]), false, 'custom 3-slot pool rejects slot 4');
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
    view.setObelisk(eightObelisks[0]),
    false,
    'setObelisk() after dispose() must safely return false',
  );
  const postDisposePlace: unknown = view.place(
    eightObelisks[0].id,
    eightObelisks[0].kind,
    0,
    64,
    0,
  );
  if (typeof postDisposePlace === 'boolean') {
    assert.equal(postDisposePlace, false, 'place() after dispose() must safely return false');
  }
  const postDisposeRemove: unknown = view.removeObelisk(eightObelisks[0].id);
  if (typeof postDisposeRemove === 'boolean') {
    assert.equal(
      postDisposeRemove,
      false,
      'removeObelisk() after dispose() must safely return false',
    );
  }
  assert.doesNotThrow(
    () => view.syncObelisks(eightObelisks),
    'syncObelisks() after dispose() must be a safe no-op',
  );
  const postDisposeSworn: unknown = view.setObeliskSworn(eightObelisks[0].id, true);
  if (typeof postDisposeSworn === 'boolean') {
    assert.equal(
      postDisposeSworn,
      false,
      'setObeliskSworn() after dispose() must safely return false',
    );
  }
  assert.doesNotThrow(
    () => view.update(1 / 60, 7.1, farCam),
    'update() after dispose() must be a safe no-op',
  );
  assert.equal(
    view.getSwornFactor(eightObelisks[0].id),
    0,
    'getSwornFactor() after dispose() must safely return 0',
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

test('CovenantObelisksView sanitizes NaN/Infinity/negative/huge x, y, z, yaw, scale, dt, time, camPos & unknown kind with 0 non-finite entries across all world matrices, shader uniforms, and getSwornFactor(), meets 120-frame budget across 8 sworn obelisks (< 300ms), and recovers cleanly', () => {
  const view = new CovenantObelisksView();
  const camPos = new THREE.Vector3(0, 64, 0);

  const eightObelisks = makeEightObelisks(64.0);
  view.syncObelisks(eightObelisks);
  for (const obelisk of eightObelisks) {
    settleObeliskStateAtTime(view, obelisk.id, true, 1.0, camPos);
  }
  assert.equal(view.getActiveCount(), 8, 'all 8 benchmark obelisks must be active');
  assert.equal(view.activeCount(), 8, 'all 8 benchmark obelisks must be active (activeCount)');

  // Warm up 5 frames
  for (let i = 0; i < 5; i++) {
    camPos.set(Math.sin(i) * 30, 64, Math.cos(i) * 30);
    view.update(1 / 60, 1.0 + i * (1 / 60), camPos);
  }

  // 120-frame zero-hitch budget across 8 sworn covenant obelisks
  const t0 = performance.now();
  for (let frame = 0; frame < 120; frame++) {
    const t = 2.0 + frame * (1 / 60);
    camPos.set(Math.sin(t) * 30, 64, Math.cos(t) * 28);
    view.update(1 / 60, t, camPos);
  }
  const elapsedMs = performance.now() - t0;
  assert.ok(
    elapsedMs < 300,
    `120-frame CovenantObelisksView budget (8 sworn obelisks) exceeded: total=${elapsedMs.toFixed(2)}ms (limit < 300ms)`,
  );
  assertAllTransformsFinite(view.group, '120-frame-benchmark');
  assertAllShaderUniformsFinite(view.group, '120-frame-benchmark');
  assertCraftStandards(view.group, '120-frame-benchmark');

  // Non-finite / negative / huge dt, time, camPos resilience
  const badUpdates: Array<
    [number, number, THREE.Vector3 | { x: number; y: number; z: number } | null | undefined]
  > = [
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
    for (const obelisk of eightObelisks) {
      const sf = view.getSwornFactor(obelisk.id);
      assert.ok(
        Number.isFinite(sf) && sf >= 0 && sf <= 1,
        `bad update #${i}: getSwornFactor(${obelisk.id}) must remain finite in [0, 1] (got ${sf})`,
      );
    }
  }

  // Non-finite x, y, z, yaw, scale & unknown kind via syncObelisks and place()
  const badCamPos = new THREE.Vector3(
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  );
  const badBatch: CovenantObeliskInput[] = [
    makeObelisk(
      'bad-coords',
      'solar_covenant_obelisk',
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
    ),
    makeObelisk('bad-yaw-scale', 'glacial_oath_pillar', 0, 64, 0, {
      yaw: Number.NaN,
      scale: Number.POSITIVE_INFINITY,
    }),
    makeObelisk('bad-scale-neg', 'tempest_gale_monolith', 0, 64, 0, {
      yaw: Number.POSITIVE_INFINITY,
      scale: -3.5,
    }),
    makeObelisk('bad-scale-zero', 'nightlord_eclipse_stele', 0, 64, 0, { scale: 0 }),
    makeObelisk('bad-scale-huge', 'nightlord_eclipse_stele', 0, 64, 0, { scale: 1e9 }),
    makeObelisk('bad-scale-nan', 'solar_covenant_obelisk', Number.NEGATIVE_INFINITY, Number.NaN, 0, {
      yaw: Number.NEGATIVE_INFINITY,
      scale: Number.NaN,
    }),
    makeObelisk(
      'bad-kind',
      'unknown_covenant_obelisk' as unknown as CovenantObeliskKind,
      0,
      64,
      0,
    ),
  ];

  assert.doesNotThrow(
    () => view.syncObelisks(badBatch),
    'syncObelisks with NaN/Infinity coords/yaw/scale & unknown kind must not throw',
  );
  assert.doesNotThrow(
    () =>
      view.place(
        'bad-place-args',
        'tempest_gale_monolith',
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
    'update() after bad syncObelisks/place batch must not throw',
  );

  assertAllTransformsFinite(view.group, 'bad-batch-transforms');
  assertAllShaderUniformsFinite(view.group, 'bad-batch-uniforms');
  for (const activeId of view.getActiveIds()) {
    const sf = view.getSwornFactor(activeId);
    assert.ok(
      Number.isFinite(sf) && sf >= 0 && sf <= 1,
      `bad batch: getSwornFactor(${activeId}) must remain finite in [0, 1] (got ${sf})`,
    );
  }

  // Standalone createCovenantObeliskModel NaN/Infinity update resilience
  for (const kind of EXPECTED_KINDS) {
    const model = createCovenantObeliskModel(kind, {
      sworn: true,
      seed: Number.NaN,
    });
    assert.doesNotThrow(
      () => model.update(Number.NaN, Number.POSITIVE_INFINITY, Number.NaN),
      `createCovenantObeliskModel(${kind}).update(NaN, Inf, NaN) must not throw`,
    );
    const root = extractStandaloneModelRoot(model, `bad-standalone-${kind}`);
    assertAllTransformsFinite(root, `bad-standalone-${kind}`);
    assertAllShaderUniformsFinite(root, `bad-standalone-${kind}`);
    disposeStandaloneModel(model, `bad-standalone-${kind}`);
  }

  // Clean recovery after bad inputs
  camPos.set(0, 64, 0);
  view.syncObelisks(eightObelisks);
  view.update(1 / 60, 6.0, camPos);
  assert.equal(
    view.getActiveCount(),
    8,
    'view must recover cleanly to 8 active obelisks after NaN/Infinity inputs',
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
    eightObelisks.map((o) => o.id).sort(),
    'getActiveIds() must recover cleanly after NaN/Infinity inputs',
  );
  assertAllTransformsFinite(view.group, 'post-NaN-recovery');
  assertAllShaderUniformsFinite(view.group, 'post-NaN-recovery');
  assertCraftStandards(view.group, 'post-NaN-recovery');

  view.dispose();
});
