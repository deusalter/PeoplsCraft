// Unit & Craft Audit tests for Sculpted 3D Living-Town Market Stalls & Merchant Kiosks
// (`TownMarketView`) — Milestone A22: verifies strict zero-BoxGeometry, zero-AdditiveBlending
// (NormalBlending only including every ShaderMaterial), sRGB-to-linear decoding
// (Math.pow(..., 2.2)), architectural horizontal top-cap rim attenuation (ny * ny / top-cap
// rim clamp), WebGL2 ShaderMaterial `color` attribute guard (`vertexColors === true` paired
// with matching `geometry.attributes.color`), clamped HDR (TOWN_MARKET_MAX_HDR <= 1.8,
// effective vertexColor*materialColor <= 1.85, material colors, emissive*emissiveIntensity &
// shader Color uniforms <= 1.805, fragment shader vec3(1.8) + min/clamp),
// TOWN_MARKET_PROXIMITY_RADIUS === 8.0, exact TOWN_MARKET_KINDS & complete TOWN_MARKET_SPECS
// metadata (`footprintRadius > 0`, `approxWidth >= 2.2`, `approxHeight >= 2.7`,
// `maxHdr <= 1.8`), matching finite positions/normals/vertexColors (>= 12 verts) across all
// 4 living-town stalls (`blacksmith_stall`, `apothecary_cart`, `cartographer_kiosk`,
// `relic_curio_stand`), strict flush grounding (minY - 64.0 in [-0.05, 0.08]), merchant stall
// proportions (maxY - 64.0 in [2.55, 3.65], horizontal span in [1.9, 3.8]), live animations
// across all 4 stalls (`blacksmith_stall` hearth shader uTime, rising sparks & lantern sway
// within <= 1.75 HDR, `apothecary_cart` brass oil lantern sway & potion shimmer,
// `cartographer_kiosk` rotating brass armillary globe & desk lantern, `relic_curio_stand`
// hanging crescent lantern, hovering relic & translucent crystal bell-jar check), proximity /
// activity warmth `idle -> active` speed (> 1.35x) & glow boost reactivity (FAR px=24 < 0.05,
// CLOSE px=2.0 / activity:1 > 0.70, peak HDR <= 1.805), zero-allocation pooling lifecycle
// (`syncStalls`, `setStall`, `removeStall`, `activeCount()`, `getActiveIds()`, `clear()`),
// 120-frame zero-hitch budget (< 300ms), NaN/Infinity/negative/huge/unknown-kind resilience
// (including `activity` and `px/py/pz`), and idempotent `dispose()`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import {
  TOWN_MARKET_KINDS,
  TOWN_MARKET_MAX_HDR,
  TOWN_MARKET_PROXIMITY_RADIUS,
  TOWN_MARKET_SPECS,
  TOWN_MARKET_TOP_CAP_MAX_LINEAR_LUMA,
  TownMarketView,
  type TownMarketEntry,
  type TownMarketKind,
} from '../../src/render/townMarketView';

const TOWN_MARKET_SRC = path.resolve(process.cwd(), 'src/render/townMarketView.ts');
const MAX_EFFECTIVE_HDR = 1.85;
const MAX_HDR_UNIFORM = 1.805;
const MAX_PALETTE_HDR = 1.8;
const MAX_BLACKSMITH_HDR = 1.75;
const HDR_EPS = 1e-4;

const EXPECTED_KINDS: readonly TownMarketKind[] = [
  'blacksmith_stall',
  'apothecary_cart',
  'cartographer_kiosk',
  'relic_curio_stand',
];

function makeStall(
  id: string,
  kind: TownMarketKind,
  x: number,
  y: number,
  z: number,
  overrides: Partial<TownMarketEntry> = {},
): TownMarketEntry {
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

function makeAllFourStalls(baseY = 64.0): TownMarketEntry[] {
  return [
    makeStall('stall-blacksmith-1', 'blacksmith_stall', -12, baseY, -8, { yaw: 0.2 }),
    makeStall('stall-apothecary-1', 'apothecary_cart', 12, baseY, -8, { yaw: -0.35 }),
    makeStall('stall-cartographer-1', 'cartographer_kiosk', -12, baseY, 10, { yaw: 0.5 }),
    makeStall('stall-relic-1', 'relic_curio_stand', 12, baseY, 10, { yaw: -0.25 }),
  ];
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
  totalMeshes: number;
  visibleMeshes: number;
  totalVertices: number;
  visibleVertices: number;
  shaderMaterials: number;
  visibleShaderMaterials: number;
  hdrMeshes: number;
}

function assertCraftStandards(root: THREE.Object3D, label: string): CraftAuditStats {
  let totalMeshes = 0;
  let visibleMeshes = 0;
  let totalVertices = 0;
  let visibleVertices = 0;
  let shaderMaterials = 0;
  let visibleShaderMaterials = 0;
  let hdrMeshes = 0;

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    totalMeshes++;
    const vis = isEffectivelyVisible(obj, root);
    if (vis) visibleMeshes++;

    assert.equal(
      obj.geometry instanceof THREE.BoxGeometry || obj.geometry.type === 'BoxGeometry',
      false,
      `${label}: BoxGeometry is strictly forbidden`,
    );

    const pos = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
    const nrm = obj.geometry.attributes.normal as THREE.BufferAttribute | undefined;
    assert.ok(
      pos && pos.count >= 12,
      `${label}: sculpted mesh must have >= 12 vertices (got ${pos?.count ?? 0})`,
    );
    assert.ok(
      nrm && nrm.count === pos.count,
      `${label}: sculpted mesh must have matching normal attribute`,
    );
    totalVertices += pos.count;
    if (vis) visibleVertices += pos.count;

    for (let i = 0; i < pos.count; i++) {
      assert.ok(
        Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)),
        `${label}: vertex positions must be finite`,
      );
      assert.ok(
        Number.isFinite(nrm.getX(i)) && Number.isFinite(nrm.getY(i)) && Number.isFinite(nrm.getZ(i)),
        `${label}: vertex normals must be finite`,
      );
    }

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      assert.equal(
        mat.blending,
        THREE.NormalBlending,
        `${label}: every material (including every ShaderMaterial) must use THREE.NormalBlending`,
      );
      assert.notEqual(
        mat.blending,
        THREE.AdditiveBlending,
        `${label}: AdditiveBlending is strictly forbidden`,
      );

      let maxVertR = 1;
      let maxVertG = 1;
      let maxVertB = 1;
      if ('vertexColors' in mat && (mat as { vertexColors?: boolean }).vertexColors === true) {
        const colAttr = obj.geometry.attributes.color as THREE.BufferAttribute | undefined;
        assert.ok(
          colAttr && colAttr.count === pos.count,
          `${label}: vertexColors material must pair with matching geometry color attribute`,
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
            `${label}: vertex colors must be finite and non-negative`,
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
          `${label}: material color must be finite`,
        );
        assert.ok(
          c.r >= -HDR_EPS &&
            c.g >= -HDR_EPS &&
            c.b >= -HDR_EPS &&
            c.r <= MAX_HDR_UNIFORM &&
            c.g <= MAX_HDR_UNIFORM &&
            c.b <= MAX_HDR_UNIFORM,
          `${label}: material color (${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)}) must stay in [0, ${MAX_HDR_UNIFORM}]`,
        );

        const effR = c.r * maxVertR;
        const effG = c.g * maxVertG;
        const effB = c.b * maxVertB;
        assert.ok(
          effR <= MAX_EFFECTIVE_HDR + HDR_EPS &&
            effG <= MAX_EFFECTIVE_HDR + HDR_EPS &&
            effB <= MAX_EFFECTIVE_HDR + HDR_EPS,
          `${label}: effective vertexColor*materialColor HDR (${effR.toFixed(3)}, ${effG.toFixed(3)}, ${effB.toFixed(3)}) must stay <= ${MAX_EFFECTIVE_HDR}`,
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
        assert.ok(Number.isFinite(intensity), `${label}: emissiveIntensity must be finite`);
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
          `${label}: emissive HDR (${er.toFixed(3)}, ${eg.toFixed(3)}, ${eb.toFixed(3)}) must stay <= ${MAX_HDR_UNIFORM}`,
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
            `${label}: ShaderMaterial.vertexShader references 'color' without mat.vertexColors === true (WebGL2 compile guard)`,
          );
          const colAttr = obj.geometry.attributes.color as THREE.BufferAttribute | undefined;
          assert.ok(
            colAttr && colAttr.count === pos.count,
            `${label}: ShaderMaterial.vertexShader references 'color' without matching geometry.attributes.color (got ${colAttr?.count ?? 0} vs ${pos.count})`,
          );
        }

        const fsSrc = mat.fragmentShader;
        assert.ok(
          /vec3\s*\(\s*1\.80*(?:\s*,\s*1\.80*\s*,\s*1\.80*)?\s*\)/.test(fsSrc),
          `${label}: ShaderMaterial fragmentShader must include vec3(1.8) HDR clamp`,
        );
        assert.ok(
          /\b(?:min|clamp)\s*\(/.test(fsSrc),
          `${label}: ShaderMaterial fragmentShader must clamp/min output color`,
        );

        for (const [uName, uniform] of Object.entries(mat.uniforms)) {
          const val = uniform?.value;
          if (typeof val === 'number') {
            assert.ok(Number.isFinite(val), `${label}: shader uniform ${uName} must be finite`);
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
              `${label}: shader Color uniform ${uName} (${val.r.toFixed(3)}, ${val.g.toFixed(3)}, ${val.b.toFixed(3)}) must stay in [0, ${MAX_HDR_UNIFORM}]`,
            );
            if (val.r > 1.02 || val.g > 1.02 || val.b > 1.02) hdrMeshes++;
          } else if (val instanceof THREE.Vector2) {
            assert.ok(
              Number.isFinite(val.x) && Number.isFinite(val.y),
              `${label}: shader vec2 ${uName} must be finite`,
            );
          } else if (val instanceof THREE.Vector3) {
            assert.ok(
              Number.isFinite(val.x) && Number.isFinite(val.y) && Number.isFinite(val.z),
              `${label}: shader vec3 ${uName} must be finite`,
            );
          } else if (val instanceof THREE.Vector4) {
            assert.ok(
              Number.isFinite(val.x) &&
                Number.isFinite(val.y) &&
                Number.isFinite(val.z) &&
                Number.isFinite(val.w),
              `${label}: shader vec4 ${uName} must be finite`,
            );
          }
        }
      }
    }
  });

  return {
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
    if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
    if (!obj.geometry.boundingBox) return;
    meshBox.copy(obj.geometry.boundingBox).applyMatrix4(obj.matrixWorld);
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
          if (typeof val === 'number') {
            if (uName === 'uTime') shaderTimes.push(val);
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
    colors,
    hdrBrightnessSum,
    hdrPeakChannel,
  };
}

function l1Diff(a: readonly number[], b: readonly number[]): number {
  const n = Math.min(a.length, b.length);
  let sum = Math.abs(a.length - b.length);
  for (let i = 0; i < n; i++) sum += Math.abs(a[i] - b[i]);
  return sum;
}

function angularL1Diff(a: readonly number[], b: readonly number[]): number {
  const n = Math.min(a.length, b.length);
  let sum = Math.abs(a.length - b.length);
  for (let i = 0; i < n; i++) {
    const delta = Math.atan2(Math.sin(b[i] - a[i]), Math.cos(b[i] - a[i]));
    sum += Math.abs(delta);
  }
  return sum;
}

// ----------------------------------------------------------------------------
// 1. Static Source, 3D Craft, Architectural Vertex-Baker & WebGL2 Shader Audit
// ----------------------------------------------------------------------------

test('TownMarketView enforces zero BoxGeometry, zero AdditiveBlending, sRGB-to-linear decoding, horizontal top-cap rim attenuation, WebGL2 color-attribute safety, exact specs & proximity radius, clamped HDR <= 1.8 across all 4 market stalls, and vec3(1.8) shader clamps', () => {
  const src = fs.readFileSync(TOWN_MARKET_SRC, 'utf8');
  assert.equal(
    /\bBoxGeometry\b/.test(src),
    false,
    'src/render/townMarketView.ts must contain ZERO BoxGeometry',
  );
  assert.equal(
    /\bBoxBufferGeometry\b/.test(src),
    false,
    'src/render/townMarketView.ts must contain ZERO BoxBufferGeometry',
  );
  assert.equal(
    /\bAdditiveBlending\b/.test(src),
    false,
    'src/render/townMarketView.ts must contain ZERO AdditiveBlending',
  );
  assert.ok(
    /Math\.pow\s*\([^)]*,\s*2\.2\s*\)/.test(src),
    'src/render/townMarketView.ts must include sRGB-to-linear decoding via Math.pow(..., 2.2)',
  );
  assert.ok(
    /(?:\bny\s*\*\s*ny\b|Math\.pow\s*\(\s*(?:Math\.abs\s*\(\s*)?ny(?:\s*\))?\s*,\s*2\s*\)|1(?:\.0)?\s*-\s*Math\.abs\s*\(\s*ny\s*\)|topCapRim|top_cap_rim)/i.test(
      src,
    ),
    'src/render/townMarketView.ts architectural vertex baker must include horizontal top-cap rim attenuation (ny * ny / top-cap rim clamp)',
  );

  assert.ok(
    Number.isFinite(TOWN_MARKET_MAX_HDR) &&
      TOWN_MARKET_MAX_HDR > 0 &&
      TOWN_MARKET_MAX_HDR <= MAX_PALETTE_HDR,
    `TOWN_MARKET_MAX_HDR must be in (0, ${MAX_PALETTE_HDR}] (got ${TOWN_MARKET_MAX_HDR})`,
  );

  assert.equal(
    TOWN_MARKET_PROXIMITY_RADIUS,
    8.0,
    `TOWN_MARKET_PROXIMITY_RADIUS must be strictly 8.0 (got ${TOWN_MARKET_PROXIMITY_RADIUS})`,
  );

  assert.deepEqual(
    [...TOWN_MARKET_KINDS],
    [...EXPECTED_KINDS],
    'TOWN_MARKET_KINDS must contain the exact 4 sculpted living-town market stall kinds',
  );

  for (const kind of EXPECTED_KINDS) {
    const spec = TOWN_MARKET_SPECS[kind];
    assert.ok(spec, `TOWN_MARKET_SPECS.${kind} must be defined`);
    assert.ok(
      Number.isFinite(spec.footprintRadius) && spec.footprintRadius > 0,
      `TOWN_MARKET_SPECS.${kind}.footprintRadius must be > 0 (got ${spec.footprintRadius})`,
    );
    assert.ok(
      Number.isFinite(spec.approxWidth) && spec.approxWidth >= 2.2,
      `TOWN_MARKET_SPECS.${kind}.approxWidth must be >= 2.2 (got ${spec.approxWidth})`,
    );
    assert.ok(
      Number.isFinite(spec.approxHeight) && spec.approxHeight >= 2.7,
      `TOWN_MARKET_SPECS.${kind}.approxHeight must be >= 2.7 (got ${spec.approxHeight})`,
    );
    assert.ok(
      Number.isFinite(spec.maxHdr) && spec.maxHdr > 0 && spec.maxHdr <= MAX_PALETTE_HDR,
      `TOWN_MARKET_SPECS.${kind}.maxHdr must be in (0, ${MAX_PALETTE_HDR}] (got ${spec.maxHdr})`,
    );
  }

  const scene = new THREE.Scene();
  const view = new TownMarketView(scene);
  assert.equal(view.group.parent, scene, 'TownMarketView must mount its group into the supplied scene');

  // Mount ALL 4 living-town market stalls simultaneously via syncStalls
  view.syncStalls(makeAllFourStalls(64.0), 1 / 60, 1.0);

  assert.equal(view.activeCount(), 4, 'all 4 market stalls must be active simultaneously');

  const stats = assertCraftStandards(view.group, 'TownMarketView(all-4-kinds)');
  assertAllTransformsFinite(view.group, 'TownMarketView(all-4-kinds)');

  assert.ok(
    stats.totalMeshes >= 16,
    `expected sculpted multi-part market stalls with >= 16 meshes (got ${stats.totalMeshes})`,
  );
  assert.ok(
    stats.visibleMeshes >= 16,
    `expected >= 16 visible sculpted meshes across all 4 market stalls (got ${stats.visibleMeshes})`,
  );
  assert.ok(
    stats.visibleVertices >= 600,
    `expected rich sculpted vertex budget across all 4 market stalls (got ${stats.visibleVertices})`,
  );
  assert.ok(
    stats.visibleShaderMaterials >= 1,
    `expected >= 1 active ShaderMaterial across all 4 market stalls (got ${stats.visibleShaderMaterials})`,
  );

  view.dispose();
  assert.equal(view.group.parent, null, 'dispose() must detach group from scene');
});

// ----------------------------------------------------------------------------
// 2. Strict Flush Grounding & Merchant Stall Proportions Audit
// ----------------------------------------------------------------------------

test('All 4 TownMarketView stalls seat flush on ground (minY - 64.0 in [-0.05, 0.08]) with merchant stall proportions (maxY - 64.0 in [2.55, 3.65], horizontal span in [1.9, 3.8])', () => {
  const groundY = 64.0;
  const view = new TownMarketView();

  for (const kind of EXPECTED_KINDS) {
    view.clear();
    view.setStall(makeStall(`ground-${kind}`, kind, 0, groundY, 0));
    view.update(1 / 60, 1.0);
    view.group.updateMatrixWorld(true);

    assert.equal(view.activeCount(), 1, `${kind}: expected activeCount() === 1 when mounted individually`);

    const { box, structuralMeshCount } = computeVisibleStructuralWorldBounds(view.group);
    assert.ok(
      structuralMeshCount >= 1,
      `${kind}: expected >= 1 visible opaque structural mesh (got ${structuralMeshCount})`,
    );
    assert.equal(box.isEmpty(), false, `${kind}: structural world bounding box must be non-empty`);
    assert.ok(
      Number.isFinite(box.min.x) &&
        Number.isFinite(box.max.x) &&
        Number.isFinite(box.min.y) &&
        Number.isFinite(box.max.y) &&
        Number.isFinite(box.min.z) &&
        Number.isFinite(box.max.z),
      `${kind}: bounding box extents must be finite`,
    );

    const relMinY = box.min.y - groundY;
    const relMaxY = box.max.y - groundY;
    const sizeX = box.max.x - box.min.x;
    const sizeZ = box.max.z - box.min.z;
    const horizSpan = Math.max(sizeX, sizeZ);

    assert.ok(
      relMinY >= -0.05,
      `${kind}: market stall sinks too far below ground (minY - ${groundY} = ${relMinY.toFixed(4)} < -0.05)`,
    );
    assert.ok(
      relMinY <= 0.08,
      `${kind}: market stall floats above ground (minY - ${groundY} = ${relMinY.toFixed(4)} > 0.08)`,
    );
    assert.ok(
      relMaxY >= 2.55 && relMaxY <= 3.65,
      `${kind}: market stall height must be in [2.55, 3.65] (maxY - ${groundY} = ${relMaxY.toFixed(4)})`,
    );
    assert.ok(
      horizSpan >= 1.9 && horizSpan <= 3.8,
      `${kind}: market stall horizontal span must be in [1.9, 3.8] (sizeX=${sizeX.toFixed(4)}, sizeZ=${sizeZ.toFixed(4)}, max=${horizSpan.toFixed(4)})`,
    );

    assertCraftStandards(view.group, `grounding(${kind})`);
    assertAllTransformsFinite(view.group, `grounding(${kind})`);
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 3. `blacksmith_stall` Live Forge Hearth, Rising Sparks & Lantern Sway
// ----------------------------------------------------------------------------

test('blacksmith_stall advances forge hearth shader uTime and animates rising sparks & swaying forge lantern (motion + shaderTimeDelta > 0.08) within <= 1.75 HDR', () => {
  const view = new TownMarketView();
  view.setStall(makeStall('blacksmith-anim-1', 'blacksmith_stall', 0, 64.0, 0));
  view.update(1 / 60, 0.2);

  assert.equal(view.activeCount(), 1, 'blacksmith_stall must be active');
  assertCraftStandards(view.group, 'blacksmith_stall@0.2');

  const snapA = captureVisibleSnapshot(view.group);
  assert.ok(
    snapA.shaderTimes.length >= 1,
    'blacksmith_stall forge hearth shader must expose finite uTime uniform',
  );
  assert.ok(
    snapA.hdrPeakChannel <= MAX_BLACKSMITH_HDR + HDR_EPS,
    `blacksmith_stall initial peak HDR channel must stay <= ${MAX_BLACKSMITH_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
  );

  let prevSnap = snapA;
  let posDelta = 0;
  let rotDelta = 0;
  let colorDelta = 0;

  // Step t = 0.2 -> 1.0 (dt = 0.1 x 8)
  for (let i = 1; i <= 8; i++) {
    view.update(0.1, 0.2 + 0.1 * i);
    const currSnap = captureVisibleSnapshot(view.group);
    posDelta += l1Diff(prevSnap.worldPositions, currSnap.worldPositions);
    rotDelta += angularL1Diff(prevSnap.rotations, currSnap.rotations);
    colorDelta += l1Diff(prevSnap.colors, currSnap.colors);
    assert.ok(
      currSnap.hdrPeakChannel <= MAX_BLACKSMITH_HDR + HDR_EPS,
      `blacksmith_stall peak HDR channel must stay <= ${MAX_BLACKSMITH_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertAllTransformsFinite(view.group, `blacksmith_stall@step-${i}`);
    prevSnap = currSnap;
  }

  const snapB = prevSnap;
  assert.equal(
    snapB.shaderTimes.length,
    snapA.shaderTimes.length,
    'blacksmith_stall shader count must remain consistent',
  );
  let shaderTimeDelta = 0;
  for (let i = 0; i < snapA.shaderTimes.length; i++) {
    assert.ok(
      snapB.shaderTimes[i] > snapA.shaderTimes[i] + 0.1,
      `blacksmith_stall forge hearth shader uTime[${i}] must advance (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
    );
    shaderTimeDelta += snapB.shaderTimes[i] - snapA.shaderTimes[i];
  }

  const motion = posDelta + rotDelta + colorDelta;
  assert.ok(
    motion > 0.001,
    `blacksmith_stall rising sparks & swaying forge lantern must animate cleanly from t=0.2 to t=1.0 (posDelta=${posDelta.toFixed(4)}, rotDelta=${rotDelta.toFixed(4)}, colorDelta=${colorDelta.toFixed(4)})`,
  );
  assert.ok(
    motion + shaderTimeDelta > 0.08,
    `blacksmith_stall combined motion + shaderTimeDelta must exceed 0.08 (motion=${motion.toFixed(4)}, shaderTimeDelta=${shaderTimeDelta.toFixed(4)})`,
  );

  assertCraftStandards(view.group, 'blacksmith_stall@1.0');
  assertAllTransformsFinite(view.group, 'blacksmith_stall@1.0');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 4. `apothecary_cart` Live Lantern Sway & Luminous Potion Flasks Animation
// ----------------------------------------------------------------------------

test('apothecary_cart animates swaying brass oil lantern & potion shimmer visibly (posDelta + rotDelta + shaderTimeDelta > 0.08) within clamped HDR <= 1.805', () => {
  const view = new TownMarketView();
  view.setStall(makeStall('apothecary-anim-1', 'apothecary_cart', 0, 64.0, 0));
  view.update(1 / 60, 0.2);

  assert.equal(view.activeCount(), 1, 'apothecary_cart must be active');
  assertCraftStandards(view.group, 'apothecary_cart@0.2');

  const snapA = captureVisibleSnapshot(view.group);
  let prevSnap = snapA;
  let posDelta = 0;
  let rotDelta = 0;

  // Step t = 0.2 -> 1.0 (dt = 0.1 x 8)
  for (let i = 1; i <= 8; i++) {
    view.update(0.1, 0.2 + 0.1 * i);
    const currSnap = captureVisibleSnapshot(view.group);
    posDelta += l1Diff(prevSnap.worldPositions, currSnap.worldPositions);
    rotDelta += angularL1Diff(prevSnap.rotations, currSnap.rotations);
    assert.ok(
      currSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `apothecary_cart peak HDR channel must stay <= ${MAX_HDR_UNIFORM} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertAllTransformsFinite(view.group, `apothecary_cart@step-${i}`);
    prevSnap = currSnap;
  }

  const snapB = prevSnap;
  assert.equal(
    snapB.shaderTimes.length,
    snapA.shaderTimes.length,
    'apothecary_cart shader count must remain consistent',
  );
  let shaderTimeDelta = 0;
  for (let i = 0; i < snapA.shaderTimes.length; i++) {
    assert.ok(
      snapB.shaderTimes[i] > snapA.shaderTimes[i] + 0.1,
      `apothecary_cart shader uTime[${i}] must advance (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
    );
    shaderTimeDelta += snapB.shaderTimes[i] - snapA.shaderTimes[i];
  }

  assert.ok(
    posDelta + rotDelta + shaderTimeDelta > 0.08,
    `apothecary_cart lantern sway + potion shimmer must produce measurable motion (posDelta=${posDelta.toFixed(4)}, rotDelta=${rotDelta.toFixed(4)}, shaderTimeDelta=${shaderTimeDelta.toFixed(4)})`,
  );

  assertCraftStandards(view.group, 'apothecary_cart@1.0');
  assertAllTransformsFinite(view.group, 'apothecary_cart@1.0');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 5. `cartographer_kiosk` Live Rotating Brass Armillary Globe & Desk Lantern
// ----------------------------------------------------------------------------

test('cartographer_kiosk rotates miniature brass armillary globe cleanly (rotDelta > 0.12) and keeps warm desk lantern finite within clamped HDR <= 1.805', () => {
  const view = new TownMarketView();
  view.setStall(makeStall('cartographer-anim-1', 'cartographer_kiosk', 0, 64.0, 0));
  view.update(1 / 60, 0.2);

  assert.equal(view.activeCount(), 1, 'cartographer_kiosk must be active');
  assertCraftStandards(view.group, 'cartographer_kiosk@0.2');

  const snapA = captureVisibleSnapshot(view.group);
  let prevSnap = snapA;
  let rotDelta = 0;

  // Step t = 0.2 -> 1.0 (dt = 0.1 x 8)
  for (let i = 1; i <= 8; i++) {
    view.update(0.1, 0.2 + 0.1 * i);
    const currSnap = captureVisibleSnapshot(view.group);
    rotDelta += angularL1Diff(prevSnap.rotations, currSnap.rotations);
    assert.ok(
      currSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `cartographer_kiosk peak HDR channel must stay <= ${MAX_HDR_UNIFORM} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertAllTransformsFinite(view.group, `cartographer_kiosk@step-${i}`);
    prevSnap = currSnap;
  }

  const snapB = prevSnap;
  assert.equal(
    snapB.shaderTimes.length,
    snapA.shaderTimes.length,
    'cartographer_kiosk shader count must remain consistent',
  );
  for (let i = 0; i < snapA.shaderTimes.length; i++) {
    assert.ok(
      snapB.shaderTimes[i] > snapA.shaderTimes[i] + 0.1,
      `cartographer_kiosk shader uTime[${i}] must advance (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
    );
  }

  assert.ok(
    rotDelta > 0.12,
    `cartographer_kiosk brass armillary globe must rotate cleanly from t=0.2 to t=1.0 (rotDelta=${rotDelta.toFixed(4)})`,
  );

  assertCraftStandards(view.group, 'cartographer_kiosk@1.0');
  assertAllTransformsFinite(view.group, 'cartographer_kiosk@1.0');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 6. `relic_curio_stand` Live Hanging Crescent Lantern, Bell-Jar Relics & Glass
// ----------------------------------------------------------------------------

test('relic_curio_stand animates hanging crescent lantern & hovering center relic (posDelta + rotDelta + shaderTimeDelta > 0.08), includes translucent NormalBlending bell-jar glass (transparent: true, depthWrite: false), and stays within <= 1.805 HDR', () => {
  const view = new TownMarketView();
  view.setStall(makeStall('relic-anim-1', 'relic_curio_stand', 0, 64.0, 0));
  view.update(1 / 60, 0.2);

  assert.equal(view.activeCount(), 1, 'relic_curio_stand must be active');
  assertCraftStandards(view.group, 'relic_curio_stand@0.2');

  // Verify at least one visible translucent crystal bell-jar material exists
  let translucentBellJarCount = 0;
  view.group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, view.group)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (
        mat.transparent === true &&
        mat.depthWrite === false &&
        mat.blending === THREE.NormalBlending
      ) {
        translucentBellJarCount++;
      }
    }
  });
  assert.ok(
    translucentBellJarCount >= 1,
    `relic_curio_stand must include at least 1 visible crystal bell-jar material with transparent: true, depthWrite: false, NormalBlending (got ${translucentBellJarCount})`,
  );

  const snapA = captureVisibleSnapshot(view.group);
  let prevSnap = snapA;
  let posDelta = 0;
  let rotDelta = 0;

  // Step t = 0.2 -> 1.0 (dt = 0.1 x 8)
  for (let i = 1; i <= 8; i++) {
    view.update(0.1, 0.2 + 0.1 * i);
    const currSnap = captureVisibleSnapshot(view.group);
    posDelta += l1Diff(prevSnap.worldPositions, currSnap.worldPositions);
    rotDelta += angularL1Diff(prevSnap.rotations, currSnap.rotations);
    assert.ok(
      currSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `relic_curio_stand peak HDR channel must stay <= ${MAX_HDR_UNIFORM} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertAllTransformsFinite(view.group, `relic_curio_stand@step-${i}`);
    prevSnap = currSnap;
  }

  const snapB = prevSnap;
  assert.equal(
    snapB.shaderTimes.length,
    snapA.shaderTimes.length,
    'relic_curio_stand shader count must remain consistent',
  );
  let shaderTimeDelta = 0;
  for (let i = 0; i < snapA.shaderTimes.length; i++) {
    assert.ok(
      snapB.shaderTimes[i] > snapA.shaderTimes[i] + 0.1,
      `relic_curio_stand shader uTime[${i}] must advance (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
    );
    shaderTimeDelta += snapB.shaderTimes[i] - snapA.shaderTimes[i];
  }

  assert.ok(
    posDelta + rotDelta + shaderTimeDelta > 0.08,
    `relic_curio_stand hanging crescent lantern & hovering relic must animate cleanly (posDelta=${posDelta.toFixed(4)}, rotDelta=${rotDelta.toFixed(4)}, shaderTimeDelta=${shaderTimeDelta.toFixed(4)})`,
  );

  assertCraftStandards(view.group, 'relic_curio_stand@1.0');
  assertAllTransformsFinite(view.group, 'relic_curio_stand@1.0');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 7. Proximity / Activity Warmth (`idle -> active`) Speed & Glow Boost
// ----------------------------------------------------------------------------

test('Proximity / activity warmth idle -> active transition boosts rotation speed (> 1.35x) and glow brightness while clamping HDR <= 1.805 on cartographer_kiosk and relic_curio_stand', () => {
  const proximityKinds: readonly TownMarketKind[] = [
    'cartographer_kiosk',
    'relic_curio_stand',
  ];

  for (const kind of proximityKinds) {
    const view = new TownMarketView();
    const id = `prox-${kind}`;
    view.setStall(makeStall(id, kind, 0, 64.0, 0, { activity: 0 }));

    let simTime = 1.0;
    const settleSteps = 20;
    const substeps = 5;
    const subDt = 0.25 / substeps; // total fixed measurement step dt = 0.25

    // 1) Settle player FAR away (px = 24, dist = 24 > TOWN_MARKET_PROXIMITY_RADIUS = 8.0) -> idle
    for (let i = 0; i < settleSteps; i++) {
      simTime += 0.1;
      view.update(0.1, simTime, 24.0, 64.0, 0.0);
    }

    const idleActivity = view.getActivityFactor(id);
    assert.ok(
      Number.isFinite(idleActivity) && idleActivity < 0.05,
      `${kind}: getActivityFactor must be < 0.05 when player is FAR at px=24 (got ${idleActivity})`,
    );

    let idleRotDelta = 0;
    let idleHdrAccum = 0;
    let prevSnap = captureVisibleSnapshot(view.group);
    for (let s = 0; s < substeps; s++) {
      simTime += subDt;
      view.update(subDt, simTime, 24.0, 64.0, 0.0);
      const currSnap = captureVisibleSnapshot(view.group);
      idleRotDelta += angularL1Diff(prevSnap.rotations, currSnap.rotations);
      idleHdrAccum += currSnap.hdrBrightnessSum;
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `${kind}: idle HDR peak must stay <= ${MAX_HDR_UNIFORM} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      prevSnap = currSnap;
    }
    const idleHdrSum = idleHdrAccum / substeps;
    assert.ok(
      idleRotDelta > 0.005,
      `${kind}: expected non-zero idle rotation during dt=0.25 (got ${idleRotDelta.toFixed(4)})`,
    );

    // 2) Move player CLOSE (px = 2.0, dist = 2.0 < TOWN_MARKET_PROXIMITY_RADIUS = 8.0) -> active
    for (let i = 0; i < settleSteps; i++) {
      simTime += 0.1;
      view.update(0.1, simTime, 2.0, 64.0, 0.0);
    }

    const activeActivity = view.getActivityFactor(id);
    assert.ok(
      Number.isFinite(activeActivity) && activeActivity > 0.7,
      `${kind}: getActivityFactor must be > 0.70 when player is CLOSE at px=2.0 (got ${activeActivity})`,
    );

    let activeRotDelta = 0;
    let activeHdrAccum = 0;
    prevSnap = captureVisibleSnapshot(view.group);
    for (let s = 0; s < substeps; s++) {
      simTime += subDt;
      view.update(subDt, simTime, 2.0, 64.0, 0.0);
      const currSnap = captureVisibleSnapshot(view.group);
      activeRotDelta += angularL1Diff(prevSnap.rotations, currSnap.rotations);
      activeHdrAccum += currSnap.hdrBrightnessSum;
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `${kind}: active HDR peak must stay <= ${MAX_HDR_UNIFORM} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      prevSnap = currSnap;
    }
    const activeHdrSum = activeHdrAccum / substeps;

    assert.ok(
      activeRotDelta > idleRotDelta * 1.35,
      `${kind}: active rotation must be > 1.35x faster than idle (idleRotDelta=${idleRotDelta.toFixed(4)}, activeRotDelta=${activeRotDelta.toFixed(4)})`,
    );
    assert.ok(
      activeHdrSum > idleHdrSum,
      `${kind}: active glow must be brighter than idle (idleHdrSum=${idleHdrSum.toFixed(4)}, activeHdrSum=${activeHdrSum.toFixed(4)})`,
    );

    assertCraftStandards(view.group, `proximity-active(${kind})`);
    assertAllTransformsFinite(view.group, `proximity-active(${kind})`);

    // 3) Explicit `activity: 1` override holds active even when player moves FAR away (px = 24)
    view.setStall(makeStall(id, kind, 0, 64.0, 0, { activity: 1 }));
    for (let i = 0; i < settleSteps; i++) {
      simTime += 0.1;
      view.update(0.1, simTime, 24.0, 64.0, 0.0);
    }
    const explicitActive = view.getActivityFactor(id);
    assert.ok(
      Number.isFinite(explicitActive) && explicitActive > 0.7,
      `${kind}: explicit activity:1 must keep getActivityFactor > 0.70 even with player FAR (got ${explicitActive})`,
    );
    const explicitSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      explicitSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `${kind}: explicit activity:1 HDR peak must stay <= ${MAX_HDR_UNIFORM} (got ${explicitSnap.hdrPeakChannel.toFixed(4)})`,
    );

    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 8. Zero-Allocation Pooling Lifecycle, 120-Frame Budget, Resilience & dispose()
// ----------------------------------------------------------------------------

test('TownMarketView handles setStall/removeStall/syncStalls/activeCount/getActiveIds/clear pooling lifecycle, meets 120-frame budget (< 300ms), resists bad inputs, and disposes idempotently', () => {
  const scene = new THREE.Scene();
  const view = new TownMarketView(scene);

  assert.equal(view.activeCount(), 0, 'fresh TownMarketView must start with activeCount() === 0');
  assert.deepEqual([...view.getActiveIds()], [], 'fresh TownMarketView must start with empty getActiveIds()');
  assert.equal(
    view.getActivityFactor('missing-stall'),
    0,
    'getActivityFactor for unknown id must safely return 0',
  );

  // setStall upserts & kind-swaps (updating an existing ID must not inflate activeCount())
  view.setStall(makeStall('m1', 'blacksmith_stall', -10, 64, 0));
  assert.equal(view.activeCount(), 1, 'inserting m1 must set activeCount() === 1');
  assert.deepEqual([...view.getActiveIds()], ['m1'], 'getActiveIds() must contain m1');

  view.setStall(makeStall('m2', 'apothecary_cart', 10, 64, 0));
  assert.equal(view.activeCount(), 2, 'inserting m2 must set activeCount() === 2');
  assert.deepEqual([...view.getActiveIds()].sort(), ['m1', 'm2'], 'getActiveIds() must contain m1 and m2');

  view.setStall(
    makeStall('m1', 'blacksmith_stall', -12, 64, 4, { yaw: 1.2, scale: 1.1, activity: 0.85 }),
  );
  assert.equal(view.activeCount(), 2, 'upserting existing id m1 must not inflate activeCount()');

  view.setStall(
    makeStall('m1', 'cartographer_kiosk', -12, 64, 4, { yaw: 0.5, scale: 1.0, activity: 1.0 }),
  );
  assert.equal(view.activeCount(), 2, 'changing kind on existing id m1 must keep activeCount() === 2');
  assert.deepEqual([...view.getActiveIds()].sort(), ['m1', 'm2'], 'kind-swap on m1 must keep active IDs intact');

  view.removeStall('missing-id');
  assert.equal(view.activeCount(), 2, 'removing unknown id must be a safe no-op');

  view.removeStall('m1');
  assert.equal(view.activeCount(), 1, 'removeStall(m1) must decrement activeCount() to 1');
  assert.deepEqual([...view.getActiveIds()], ['m2'], 'getActiveIds() after removeStall(m1) must contain only m2');

  view.removeStall('m2');
  assert.equal(view.activeCount(), 0, 'removeStall(m2) must decrement activeCount() to 0');
  assert.deepEqual([...view.getActiveIds()], [], 'getActiveIds() after removing all must be empty');

  // syncStalls adds/drops/swaps entries cleanly and hides dropped slots
  const allFour = makeAllFourStalls(64.0);
  view.syncStalls(allFour, 1 / 60, 0.5, 0, 64, 0);
  assert.equal(view.activeCount(), 4, 'syncStalls with 4 entries must set activeCount() === 4');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    allFour.map((s) => s.id).sort(),
    'getActiveIds() must match all 4 synced stalls',
  );
  const snapAllFour = captureVisibleSnapshot(view.group);
  assert.ok(snapAllFour.visibleMeshCount >= 16, 'all 4 synced market stalls must be visible');

  // Drop 2 stalls -> dropped slots must be hidden
  view.syncStalls([allFour[0], allFour[2]], 1 / 60, 0.6, 0, 64, 0);
  assert.equal(view.activeCount(), 2, 'syncStalls dropping 2 entries must set activeCount() === 2');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [allFour[0].id, allFour[2].id].sort(),
    'getActiveIds() must reflect the 2 remaining stalls',
  );
  const snapTwo = captureVisibleSnapshot(view.group);
  assert.ok(
    snapTwo.visibleMeshCount < snapAllFour.visibleMeshCount,
    `dropped stall slots must be hidden (${snapTwo.visibleMeshCount} < ${snapAllFour.visibleMeshCount})`,
  );

  // Swap to a different set of 3 stalls (drop 2, add 3)
  view.syncStalls(
    [
      allFour[1],
      allFour[3],
      makeStall('extra-relic', 'relic_curio_stand', 0, 64, -14, { yaw: 0.8 }),
    ],
    1 / 60,
    0.7,
    0,
    64,
    0,
  );
  assert.equal(view.activeCount(), 3, 'syncStalls swap must set activeCount() === 3');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [allFour[1].id, allFour[3].id, 'extra-relic'].sort(),
    'getActiveIds() must match the swapped set of 3 stalls',
  );

  // clear() resets activeCount() to 0, clears getActiveIds(), and hides all meshes
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  assert.deepEqual([...view.getActiveIds()], [], 'clear() must empty getActiveIds()');
  assert.equal(captureVisibleSnapshot(view.group).visibleMeshCount, 0, 'clear() must hide all stall meshes');

  // 120-frame zero-hitch budget across all 4 active market stalls
  view.syncStalls(allFour, 1 / 60, 1.0, 0, 64, 0);
  for (let i = 0; i < 5; i++) {
    view.update(1 / 60, 1.0 + i * (1 / 60), Math.sin(i) * 10, 64, Math.cos(i) * 10);
  }

  const t0 = performance.now();
  for (let frame = 0; frame < 120; frame++) {
    const t = 2.0 + frame * (1 / 60);
    view.update(1 / 60, t, Math.sin(t) * 14, 64, Math.cos(t) * 12);
  }
  const elapsedMs = performance.now() - t0;
  assert.ok(
    elapsedMs < 300,
    `120-frame TownMarketView budget exceeded: total=${elapsedMs.toFixed(2)}ms (limit < 300ms)`,
  );
  assertAllTransformsFinite(view.group, '120-frame-benchmark');
  assertCraftStandards(view.group, '120-frame-benchmark');

  // NaN / Infinity / negative / huge dt, time, coords, yaw, scale, activity, px/py/pz & unknown kind resilience
  const badUpdates: Array<[number, number, number | undefined, number | undefined, number | undefined]> = [
    [Number.NaN, 5.0, 0, 64, 0],
    [-0.5, 5.1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY],
    [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 1e12, -1e12, Number.NaN],
    [9999, Number.NaN, undefined, undefined, undefined],
  ];
  for (let i = 0; i < badUpdates.length; i++) {
    const [dt, time, px, py, pz] = badUpdates[i];
    assert.doesNotThrow(
      () => view.update(dt, time, px, py, pz),
      `bad update #${i} must not throw`,
    );
    assertAllTransformsFinite(view.group, `bad update #${i}`);
    for (const s of allFour) {
      const af = view.getActivityFactor(s.id);
      assert.ok(
        Number.isFinite(af) && af >= 0 && af <= 1,
        `bad update #${i}: getActivityFactor(${s.id}) must remain finite in [0, 1] (got ${af})`,
      );
    }
  }

  const badEntries: TownMarketEntry[] = [
    makeStall('bad-coords', 'blacksmith_stall', Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY),
    makeStall('bad-yaw-scale', 'apothecary_cart', 0, 64, 0, {
      yaw: Number.NaN,
      scale: Number.POSITIVE_INFINITY,
    }),
    makeStall('bad-scale-neg', 'cartographer_kiosk', 0, 64, 0, {
      yaw: Number.POSITIVE_INFINITY,
      scale: -3.5,
    }),
    makeStall('bad-scale-zero', 'relic_curio_stand', 0, 64, 0, { scale: 0 }),
    makeStall('bad-scale-huge', 'relic_curio_stand', 0, 64, 0, { scale: 1e9 }),
    makeStall('bad-act-nan', 'blacksmith_stall', 0, 64, 0, { activity: Number.NaN }),
    makeStall('bad-act-inf', 'apothecary_cart', 0, 64, 0, {
      activity: Number.POSITIVE_INFINITY,
    }),
    makeStall('bad-act-neg', 'cartographer_kiosk', 0, 64, 0, { activity: -4.2 }),
    makeStall('bad-act-huge', 'relic_curio_stand', 0, 64, 0, { activity: 1e6 }),
    makeStall('bad-kind', 'unknown_market_stall' as unknown as TownMarketKind, 0, 64, 0),
  ];

  for (const entry of badEntries) {
    assert.doesNotThrow(() => view.setStall(entry), `setStall(${entry.id}) must not throw`);
    assert.doesNotThrow(
      () => view.update(1 / 60, 5.5, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY),
      `update after setStall(${entry.id}) must not throw`,
    );
    assertAllTransformsFinite(view.group, `bad entry ${entry.id}`);
  }

  assert.doesNotThrow(
    () =>
      view.syncStalls(
        badEntries,
        Number.NaN,
        Number.POSITIVE_INFINITY,
        Number.NaN,
        Number.NEGATIVE_INFINITY,
        Number.POSITIVE_INFINITY,
      ),
    'syncStalls with bad entries and bad dt/time/player coords must not throw',
  );
  assertAllTransformsFinite(view.group, 'bad syncStalls');

  // Post-bad-input recovery
  view.syncStalls(allFour, 1 / 60, 6.0, 0, 64, 0);
  assert.equal(view.activeCount(), 4, 'view must recover cleanly to 4 active stalls after NaN/bad inputs');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    allFour.map((s) => s.id).sort(),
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
  assert.doesNotThrow(() => view.setStall(allFour[0]), 'setStall() after dispose() must be a safe no-op');
  assert.doesNotThrow(() => view.removeStall(allFour[0].id), 'removeStall() after dispose() must be a safe no-op');
  assert.doesNotThrow(
    () => view.syncStalls(allFour, 1 / 60, 7.0, 0, 64, 0),
    'syncStalls() after dispose() must be a safe no-op',
  );
  assert.doesNotThrow(
    () => view.update(1 / 60, 7.1, 0, 64, 0),
    'update() after dispose() must be a safe no-op',
  );
  assert.equal(
    view.getActivityFactor(allFour[0].id),
    0,
    'getActivityFactor() after dispose() must safely return 0',
  );
  assert.equal(view.activeCount(), 0, 'post-dispose calls must keep activeCount() === 0');
  assert.deepEqual([...view.getActiveIds()], [], 'post-dispose calls must keep getActiveIds() empty');
  assert.equal(view.group.parent, null, 'post-dispose calls must not re-attach group to scene');
});

// ----------------------------------------------------------------------------
// 9. Regression Tests (AY1): Top-Cap Linear Luminance Guard, Deck vs Trim Height
//    Ordering, Armillary Pedestal & Desk Lantern Support, Velvet Fringe Miter
// ----------------------------------------------------------------------------

test('All 4 TownMarketView stalls enforce static ny > 0.5 linear luminance <= 0.66 and static maxVertColor <= 0.90 via enforceTopCapLuminanceGuard', () => {
  const src = fs.readFileSync(TOWN_MARKET_SRC, 'utf8');
  assert.ok(
    /\benforceTopCapLuminanceGuard\b/.test(src),
    'src/render/townMarketView.ts must define and apply enforceTopCapLuminanceGuard',
  );
  assert.ok(
    Number.isFinite(TOWN_MARKET_TOP_CAP_MAX_LINEAR_LUMA) &&
      TOWN_MARKET_TOP_CAP_MAX_LINEAR_LUMA > 0 &&
      TOWN_MARKET_TOP_CAP_MAX_LINEAR_LUMA <= 0.65 + 1e-6,
    `TOWN_MARKET_TOP_CAP_MAX_LINEAR_LUMA must be <= 0.65 (got ${TOWN_MARKET_TOP_CAP_MAX_LINEAR_LUMA})`,
  );

  const view = new TownMarketView();
  for (const kind of EXPECTED_KINDS) {
    view.clear();
    view.setStall(makeStall(`luma-${kind}`, kind, 0, 0, 0));
    view.update(1 / 60, 1.0);
    view.group.updateMatrixWorld(true);

    let checkedStaticVerts = 0;
    let checkedTopCapVerts = 0;
    let maxTopCapLuma = 0;
    let maxStaticChannel = 0;

    view.group.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, view.group)) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      // Static opaque architectural meshes (vertexColors === true, toneMapped !== false, non-shader)
      const isStaticArch = mats.some(
        (m) =>
          !(m instanceof THREE.ShaderMaterial) &&
          m.transparent !== true &&
          m.toneMapped !== false &&
          'vertexColors' in m &&
          (m as { vertexColors?: boolean }).vertexColors === true,
      );
      if (!isStaticArch) return;

      const nrm = obj.geometry.attributes.normal as THREE.BufferAttribute;
      const col = obj.geometry.attributes.color as THREE.BufferAttribute;
      assert.ok(nrm && col && nrm.count === col.count, `${kind}: static mesh must have matching normal & color`);

      for (let i = 0; i < col.count; i++) {
        checkedStaticVerts++;
        const r = col.getX(i);
        const g = col.getY(i);
        const b = col.getZ(i);
        const peak = Math.max(r, g, b);
        if (peak > maxStaticChannel) maxStaticChannel = peak;
        assert.ok(
          peak <= 0.9005,
          `${kind} (${obj.name}): static vertex color channel ${peak.toFixed(4)} exceeds 0.90 guard`,
        );

        const ny = nrm.getY(i);
        if (ny > 0.5) {
          checkedTopCapVerts++;
          const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          if (luma > maxTopCapLuma) maxTopCapLuma = luma;
          assert.ok(
            luma <= 0.66,
            `${kind} (${obj.name}): upward-facing (ny=${ny.toFixed(3)}) static linear luminance ${luma.toFixed(4)} exceeds 0.66 cap`,
          );
        }
      }
    });

    assert.ok(checkedStaticVerts >= 100, `${kind}: expected >= 100 static vertices audited (got ${checkedStaticVerts})`);
    assert.ok(checkedTopCapVerts >= 20, `${kind}: expected >= 20 upward-facing static vertices audited (got ${checkedTopCapVerts})`);
    assert.ok(
      maxTopCapLuma <= 0.66,
      `${kind}: peak ny > 0.5 linear luminance must stay <= 0.66 (got ${maxTopCapLuma.toFixed(4)})`,
    );
    assert.ok(
      maxStaticChannel <= 0.9005,
      `${kind}: peak static vertex color channel must stay <= 0.90 (got ${maxStaticChannel.toFixed(4)})`,
    );
  }

  view.dispose();
});

test('cartographer_kiosk & relic_curio_stand keep oak/ebony deck & cornice tops strictly above their brass/gilt perimeter trim lips, and align velvet drape fringes seamlessly', () => {
  const view = new TownMarketView();

  // 1) cartographer_kiosk: oak deck top (~0.180) strictly above brass perimeter trim lip (~0.165)
  view.setStall(makeStall('deck-carto', 'cartographer_kiosk', 0, 0, 0));
  view.update(1 / 60, 0.5);
  view.group.updateMatrixWorld(true);

  const cartoStatic = view.group.getObjectByName('cartographerStatic') as THREE.Mesh | undefined;
  assert.ok(cartoStatic instanceof THREE.Mesh, 'cartographerStatic mesh must exist');
  {
    const pos = cartoStatic.geometry.attributes.position as THREE.BufferAttribute;
    const nrm = cartoStatic.geometry.attributes.normal as THREE.BufferAttribute;
    const col = cartoStatic.geometry.attributes.color as THREE.BufferAttribute;

    let maxOakDeckTopY = -Infinity;
    let maxBrassTrimLipY = -Infinity;
    let oakTopCapVertCount = 0;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const ny = nrm.getY(i);
      const r = col.getX(i);
      const g = col.getY(i);
      const b = col.getZ(i);

      // Central oak floor deck upward surface (y in [0.15, 0.195], strictly inside oak footprint)
      if (y >= 0.15 && y <= 0.195 && ny > 0.9 && Math.abs(x) <= 1.12 && Math.abs(z) <= 0.84) {
        if (y > maxOakDeckTopY) maxOakDeckTopY = y;
        if (y >= 0.175) {
          oakTopCapVertCount++;
          // Verify topmost deck surface is warm oak (not bright yellow-gold brass burying it)
          const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          assert.ok(
            luma < 0.28,
            `cartographer_kiosk deck top at y=${y.toFixed(4)} must remain warm oak, not buried by bright brass (luma=${luma.toFixed(4)})`,
          );
        }
      }

      // Outer perimeter brass trim lip (protrudes beyond oak 1.14 / 0.86 half-extents at deck level y in [0.11, 0.195])
      if (
        y >= 0.11 &&
        y <= 0.195 &&
        ((Math.abs(x) > 1.145 && Math.abs(x) <= 1.18) || (Math.abs(z) > 0.865 && Math.abs(z) <= 0.9))
      ) {
        if (y > maxBrassTrimLipY) maxBrassTrimLipY = y;
      }
    }

    assert.ok(oakTopCapVertCount >= 4, `cartographer_kiosk must have exposed oak top-cap vertices at y≈0.18 (got ${oakTopCapVertCount})`);
    assert.ok(Number.isFinite(maxBrassTrimLipY), 'cartographer_kiosk brass perimeter trim lip must be present');
    assert.ok(
      maxBrassTrimLipY < maxOakDeckTopY - 0.01,
      `cartographer_kiosk brass deck trim lip (${maxBrassTrimLipY.toFixed(4)}) must sit strictly below oak deck top (${maxOakDeckTopY.toFixed(4)})`,
    );
  }

  // 2) relic_curio_stand: both ebony plinths (0.090, 0.160) & canopy cornice (2.370) strictly above their gilt lips, plus aligned velvet fringe
  view.clear();
  view.setStall(makeStall('deck-relic', 'relic_curio_stand', 0, 0, 0));
  view.update(1 / 60, 0.5);
  view.group.updateMatrixWorld(true);

  const relicStatic = view.group.getObjectByName('relicCurioStatic') as THREE.Mesh | undefined;
  assert.ok(relicStatic instanceof THREE.Mesh, 'relicCurioStatic mesh must exist');
  {
    const pos = relicStatic.geometry.attributes.position as THREE.BufferAttribute;
    const nrm = relicStatic.geometry.attributes.normal as THREE.BufferAttribute;
    const col = relicStatic.geometry.attributes.color as THREE.BufferAttribute;

    let maxLowerEbonyY = -Infinity;
    let maxLowerGiltLipY = -Infinity;
    let maxUpperEbonyY = -Infinity;
    let maxUpperGiltLipY = -Infinity;
    let maxCorniceEbonyY = -Infinity;
    let maxCorniceGiltLipY = -Infinity;
    let frontFringeMinY = Infinity;
    let frontFringeMaxY = -Infinity;
    let sideFringeMinY = Infinity;
    let sideFringeMaxY = -Infinity;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const ny = nrm.getY(i);
      const r = col.getX(i);
      const g = col.getY(i);
      const b = col.getZ(i);
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;

      // Lower ebony plinth step top (y in [0.08, 0.096], inside lower 1.25x0.86 outside upper 1.18x0.79)
      if (
        y >= 0.08 &&
        y <= 0.096 &&
        ny > 0.9 &&
        Math.abs(x) <= 1.245 &&
        Math.abs(z) <= 0.855 &&
        (Math.abs(x) >= 1.19 || Math.abs(z) >= 0.8)
      ) {
        if (y > maxLowerEbonyY) maxLowerEbonyY = y;
        assert.ok(
          luma < 0.08,
          `relic_curio_stand lower ebony plinth top at y=${y.toFixed(4)} must remain dark ebony, not buried by gilt gold (luma=${luma.toFixed(4)})`,
        );
      }
      // Lower plinth gilt perimeter lip (protrudes beyond 1.25 / 0.86 at y in [0.04, 0.10])
      if (y >= 0.04 && y <= 0.1 && (Math.abs(x) > 1.252 || Math.abs(z) > 0.862)) {
        if (y > maxLowerGiltLipY) maxLowerGiltLipY = y;
      }

      // Upper ebony plinth top (y in [0.15, 0.168], inside upper 1.17x0.78)
      if (y >= 0.15 && y <= 0.168 && ny > 0.9 && Math.abs(x) <= 1.15 && Math.abs(z) <= 0.76) {
        if (y > maxUpperEbonyY) maxUpperEbonyY = y;
        assert.ok(
          luma < 0.08,
          `relic_curio_stand upper ebony plinth top at y=${y.toFixed(4)} must remain dark ebony, not buried by gilt gold (luma=${luma.toFixed(4)})`,
        );
      }
      // Upper plinth gilt perimeter lip (protrudes beyond 1.17 / 0.78 at y in [0.11, 0.17], inside lower plinth)
      if (
        y >= 0.11 &&
        y <= 0.17 &&
        ((Math.abs(x) > 1.172 && Math.abs(x) <= 1.2) || (Math.abs(z) > 0.782 && Math.abs(z) <= 0.81))
      ) {
        if (y > maxUpperGiltLipY) maxUpperGiltLipY = y;
      }

      // Canopy cornice ebony top at exposed corners outside dome ellipse (y in [2.36, 2.38], inside 1.27x0.86)
      if (
        y >= 2.36 &&
        y <= 2.38 &&
        ny > 0.9 &&
        Math.abs(x) >= 1.05 &&
        Math.abs(x) <= 1.26 &&
        Math.abs(z) >= 0.64 &&
        Math.abs(z) <= 0.85
      ) {
        if (y > maxCorniceEbonyY) maxCorniceEbonyY = y;
        assert.ok(
          luma < 0.08,
          `relic_curio_stand canopy cornice corner top at y=${y.toFixed(4)} must remain dark ebony, not buried by gilt gold (luma=${luma.toFixed(4)})`,
        );
      }
      // Canopy cornice gilt perimeter lip at exposed corners outside dome ellipse (protrudes beyond 1.27/0.86 at y in [2.30, 2.39])
      if (
        y >= 2.3 &&
        y <= 2.39 &&
        ((Math.abs(x) > 1.275 && Math.abs(x) <= 1.31 && Math.abs(z) >= 0.6 && Math.abs(z) <= 0.895) ||
          (Math.abs(z) > 0.865 && Math.abs(z) <= 0.895 && Math.abs(x) >= 0.95 && Math.abs(x) <= 1.31))
      ) {
        if (y > maxCorniceGiltLipY) maxCorniceGiltLipY = y;
      }

      // Velvet fringe bars: front (|x| <= 0.85, z in [0.54, 0.62], y in [0.35, 0.46]) vs side (|x| in [0.97, 1.04], z in [-0.35, 0.45], y in [0.35, 0.46])
      if (y >= 0.35 && y <= 0.46 && Math.abs(x) <= 0.85 && z >= 0.54 && z <= 0.62 && luma > 0.15) {
        if (y < frontFringeMinY) frontFringeMinY = y;
        if (y > frontFringeMaxY) frontFringeMaxY = y;
      }
      if (y >= 0.35 && y <= 0.46 && Math.abs(x) >= 0.97 && Math.abs(x) <= 1.04 && z >= -0.35 && z <= 0.45 && luma > 0.15) {
        if (y < sideFringeMinY) sideFringeMinY = y;
        if (y > sideFringeMaxY) sideFringeMaxY = y;
      }
    }

    assert.ok(
      maxLowerGiltLipY < maxLowerEbonyY - 0.008,
      `relic_curio_stand lower gilt plinth lip (${maxLowerGiltLipY.toFixed(4)}) must be strictly below lower ebony deck top (${maxLowerEbonyY.toFixed(4)})`,
    );
    assert.ok(
      maxUpperGiltLipY < maxUpperEbonyY - 0.008,
      `relic_curio_stand upper gilt plinth lip (${maxUpperGiltLipY.toFixed(4)}) must be strictly below upper ebony deck top (${maxUpperEbonyY.toFixed(4)})`,
    );
    assert.ok(
      maxCorniceGiltLipY < maxCorniceEbonyY - 0.015,
      `relic_curio_stand cornice gilt lip (${maxCorniceGiltLipY.toFixed(4)}) must be strictly below ebony cornice top (${maxCorniceEbonyY.toFixed(4)})`,
    );
    assert.ok(
      Math.abs(frontFringeMinY - sideFringeMinY) <= 0.005 && Math.abs(frontFringeMaxY - sideFringeMaxY) <= 0.005,
      `relic_curio_stand velvet fringe bars must align cleanly around corners (front=[${frontFringeMinY.toFixed(4)}, ${frontFringeMaxY.toFixed(4)}], side=[${sideFringeMinY.toFixed(4)}, ${sideFringeMaxY.toFixed(4)}])`,
    );
  }

  view.dispose();
});

test('cartographer_kiosk armillary pedestal base and brass desk lantern are 100% supported by solid level underlying wood with zero overhang or slanted-table clipping', () => {
  const view = new TownMarketView();
  view.setStall(makeStall('support-carto', 'cartographer_kiosk', 0, 0, 0));
  view.update(1 / 60, 0.5);
  view.group.updateMatrixWorld(true);

  const cartoStatic = view.group.getObjectByName('cartographerStatic') as THREE.Mesh | undefined;
  assert.ok(cartoStatic instanceof THREE.Mesh, 'cartographerStatic mesh must exist');

  const pos = cartoStatic.geometry.attributes.position as THREE.BufferAttribute;
  const nrm = cartoStatic.geometry.attributes.normal as THREE.BufferAttribute;

  // 1) Armillary pedestal base at (0.62, 1.00, 0.18) with radius 0.14 -> footprint x in [0.48, 0.76], z in [0.04, 0.32]
  let armTopMinX = Infinity;
  let armTopMaxX = -Infinity;
  let armTopMinZ = Infinity;
  let armTopMaxZ = -Infinity;
  let armColumnVerts = 0;

  // 2) Desk lantern base at (-0.82, 1.095, 0.14) with radius 0.095 -> footprint x in [-0.915, -0.725], z in [0.045, 0.235]
  let lanTopMinX = Infinity;
  let lanTopMaxX = -Infinity;
  let lanTopMinZ = Infinity;
  let lanTopMaxZ = -Infinity;
  let slantedClipVerts = 0;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ny = nrm.getY(i);
    const nz = nrm.getZ(i);

    // Level wood cap directly beneath armillary base (y in [0.99, 1.012], ny > 0.98)
    if (y >= 0.99 && y <= 1.012 && ny > 0.98 && x >= 0.4 && x <= 0.85 && z >= -0.05 && z <= 0.42) {
      if (x < armTopMinX) armTopMinX = x;
      if (x > armTopMaxX) armTopMaxX = x;
      if (z < armTopMinZ) armTopMinZ = z;
      if (z > armTopMaxZ) armTopMaxZ = z;
    }
    // Solid underlying pedestal column descending from oak deck (y = 0.18..0.95) beneath armillary
    if (y >= 0.22 && y <= 0.92 && x >= 0.44 && x <= 0.8 && z >= 0.0 && z <= 0.36) {
      armColumnVerts++;
    }

    // Level shelf cap directly beneath desk lantern (y in [1.085, 1.102], ny > 0.98)
    if (y >= 1.085 && y <= 1.102 && ny > 0.98 && x >= -1.04 && x <= -0.65 && z >= -0.02 && z <= 0.35) {
      if (x < lanTopMinX) lanTopMinX = x;
      if (x > lanTopMaxX) lanTopMaxX = x;
      if (z < lanTopMinZ) lanTopMinZ = z;
      if (z > lanTopMaxZ) lanTopMaxZ = z;
    }
    // Guard: zero slanted drafting-tabletop surfaces (0.12 < |nz| < 0.38, ny > 0.8) intruding into lantern footprint
    if (
      y >= 1.02 &&
      y <= 1.38 &&
      ny > 0.8 &&
      Math.abs(nz) > 0.12 &&
      Math.abs(nz) < 0.38 &&
      x >= -0.92 &&
      x <= -0.72 &&
      z >= 0.04 &&
      z <= 0.24
    ) {
      slantedClipVerts++;
    }
  }

  assert.ok(
    armTopMinX <= 0.48 && armTopMaxX >= 0.76 && armTopMinZ <= 0.04 && armTopMaxZ >= 0.32,
    `cartographer_kiosk armillary pedestal base [0.48..0.76]x[0.04..0.32] must be 100% supported by level wood cap (got [${armTopMinX.toFixed(3)}..${armTopMaxX.toFixed(3)}]x[${armTopMinZ.toFixed(3)}..${armTopMaxZ.toFixed(3)}])`,
  );
  assert.ok(
    armColumnVerts >= 24,
    `cartographer_kiosk armillary pedestal stand must have solid supporting column geometry down to deck (got ${armColumnVerts} verts)`,
  );

  assert.ok(
    lanTopMinX <= -0.915 && lanTopMaxX >= -0.725 && lanTopMinZ <= 0.045 && lanTopMaxZ >= 0.235,
    `cartographer_kiosk brass desk lantern base [-0.915..-0.725]x[0.045..0.235] must rest 100% on level shelf (got [${lanTopMinX.toFixed(3)}..${lanTopMaxX.toFixed(3)}]x[${lanTopMinZ.toFixed(3)}..${lanTopMaxZ.toFixed(3)}])`,
  );
  assert.equal(
    slantedClipVerts,
    0,
    `cartographer_kiosk brass desk lantern must have zero slanted tabletop vertices clipping its footprint (got ${slantedClipVerts})`,
  );

  view.dispose();
});
