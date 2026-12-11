// Unit & Craft Audit tests for Sculpted 3D Monumental Elemental Shrines
// (`ShrineMonumentsView`) — Milestone A20: verifies strict zero-BoxGeometry,
// zero-AdditiveBlending (NormalBlending only including every ShaderMaterial),
// sRGB-to-linear decoding (Math.pow(..., 2.2)), WebGL2 ShaderMaterial `color`
// attribute guard (`vertexColors === true` paired with matching `geometry.attributes.color`),
// clamped HDR (SHRINE_MONUMENT_MAX_HDR <= 1.8, effective vertexColor*materialColor <= 1.85,
// material colors, emissive*emissiveIntensity & shader Color uniforms <= 1.805, fragment
// shader vec3(1.8) + min/clamp), SHRINE_PROXIMITY_RADIUS === 8.0, exact
// SHRINE_MONUMENT_KINDS & complete SHRINE_MONUMENT_SPECS metadata (`footprintRadius > 0`,
// `approxHeight >= 2.8`, `maxHdr <= 1.8`), matching finite positions/normals/vertexColors
// (>= 12 verts) across all 4 elemental shrines (`shrine_sunfire`, `shrine_tideglass`,
// `shrine_gale`, `shrine_starfall`), strict flush grounding (minY - 64.0 in [-0.05, 0.08]
// & monumental height maxY - 64.0 >= 2.6), live animations across all 4 shrines
// (sunfire azimuth rings & solar prism bob, tideglass GLSL tide surface uTime & hovering
// droplet/sea-pearl motes, gale bronze anemometer vane spin & finite harp-strings,
// starfall articulated 3-ring armillary counter-rotation & starlight crystal/halo),
// proximity-reactive `idle -> blessed` glow & spin boost reactivity (FAR px=24 < 0.05,
// CLOSE px=2.0 / blessed:1 > 0.70, blessedRotDelta > idleRotDelta * 1.5,
// blessedHdrSum > idleHdrSum, peak HDR <= 1.805), zero-allocation pooling lifecycle
// (`syncShrines`, `setShrine`, `removeShrine`, `activeCount()`, `clear()`), 120-frame
// zero-hitch budget (< 300ms), NaN/Infinity/negative/huge/unknown-kind resilience
// (including `blessed` and `px/py/pz`), and idempotent `dispose()`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import {
  SHRINE_MONUMENT_KINDS,
  SHRINE_MONUMENT_MAX_HDR,
  SHRINE_MONUMENT_SPECS,
  SHRINE_PROXIMITY_RADIUS,
  ShrineMonumentsView,
} from '../../src/render/shrineMonumentsView';

type ShrineMonumentKind = (typeof SHRINE_MONUMENT_KINDS)[number];
type ShrineMonumentEntry = Parameters<ShrineMonumentsView['setShrine']>[0];

const SHRINE_MONUMENTS_SRC = path.resolve(process.cwd(), 'src/render/shrineMonumentsView.ts');
const MAX_EFFECTIVE_HDR = 1.85;
const MAX_HDR_UNIFORM = 1.805;
const MAX_PALETTE_HDR = 1.8;
const HDR_EPS = 1e-4;

const EXPECTED_KINDS: readonly ShrineMonumentKind[] = [
  'shrine_sunfire',
  'shrine_tideglass',
  'shrine_gale',
  'shrine_starfall',
];

function makeShrine(
  id: string,
  kind: ShrineMonumentKind,
  x: number,
  y: number,
  z: number,
  overrides: Partial<ShrineMonumentEntry> = {},
): ShrineMonumentEntry {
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

function makeAllFourShrines(baseY = 64.0): ShrineMonumentEntry[] {
  return [
    makeShrine('shrine-sunfire-1', 'shrine_sunfire', -14, baseY, -10, { yaw: 0.25 }),
    makeShrine('shrine-tideglass-1', 'shrine_tideglass', 14, baseY, -10, { yaw: -0.35 }),
    makeShrine('shrine-gale-1', 'shrine_gale', -14, baseY, 12, { yaw: 0.55 }),
    makeShrine('shrine-starfall-1', 'shrine_starfall', 14, baseY, 12, { yaw: -0.2 }),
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
// 1. Static Source, 3D Craft & WebGL2 Shader Safety Audit (`shrineMonumentsView.ts`)
// ----------------------------------------------------------------------------

test('ShrineMonumentsView enforces zero BoxGeometry, zero AdditiveBlending, sRGB-to-linear decoding, WebGL2 color-attribute safety, exact specs & proximity radius, clamped HDR <= 1.8 across all 4 shrines, and vec3(1.8) shader clamps', () => {
  const src = fs.readFileSync(SHRINE_MONUMENTS_SRC, 'utf8');
  assert.equal(
    /\bBoxGeometry\b/.test(src),
    false,
    'src/render/shrineMonumentsView.ts must contain ZERO BoxGeometry',
  );
  assert.equal(
    /\bBoxBufferGeometry\b/.test(src),
    false,
    'src/render/shrineMonumentsView.ts must contain ZERO BoxBufferGeometry',
  );
  assert.equal(
    /\bAdditiveBlending\b/.test(src),
    false,
    'src/render/shrineMonumentsView.ts must contain ZERO AdditiveBlending',
  );
  assert.ok(
    /Math\.pow\s*\([^)]*,\s*2\.2\s*\)/.test(src),
    'src/render/shrineMonumentsView.ts must include sRGB-to-linear decoding via Math.pow(..., 2.2)',
  );

  assert.ok(
    Number.isFinite(SHRINE_MONUMENT_MAX_HDR) &&
      SHRINE_MONUMENT_MAX_HDR > 0 &&
      SHRINE_MONUMENT_MAX_HDR <= MAX_PALETTE_HDR,
    `SHRINE_MONUMENT_MAX_HDR must be in (0, ${MAX_PALETTE_HDR}] (got ${SHRINE_MONUMENT_MAX_HDR})`,
  );

  assert.equal(
    SHRINE_PROXIMITY_RADIUS,
    8.0,
    `SHRINE_PROXIMITY_RADIUS must be strictly 8.0 (got ${SHRINE_PROXIMITY_RADIUS})`,
  );

  assert.deepEqual(
    [...SHRINE_MONUMENT_KINDS],
    [...EXPECTED_KINDS],
    'SHRINE_MONUMENT_KINDS must contain the exact 4 sculpted elemental shrine kinds',
  );

  for (const kind of EXPECTED_KINDS) {
    const spec = SHRINE_MONUMENT_SPECS[kind];
    assert.ok(spec, `SHRINE_MONUMENT_SPECS.${kind} must be defined`);
    assert.ok(
      Number.isFinite(spec.footprintRadius) && spec.footprintRadius > 0,
      `SHRINE_MONUMENT_SPECS.${kind}.footprintRadius must be > 0 (got ${spec.footprintRadius})`,
    );
    assert.ok(
      Number.isFinite(spec.approxHeight) && spec.approxHeight >= 2.8,
      `SHRINE_MONUMENT_SPECS.${kind}.approxHeight must be >= 2.8 (got ${spec.approxHeight})`,
    );
    assert.ok(
      Number.isFinite(spec.maxHdr) && spec.maxHdr > 0 && spec.maxHdr <= MAX_PALETTE_HDR,
      `SHRINE_MONUMENT_SPECS.${kind}.maxHdr must be in (0, ${MAX_PALETTE_HDR}] (got ${spec.maxHdr})`,
    );
  }

  const scene = new THREE.Scene();
  const view = new ShrineMonumentsView(scene);
  assert.equal(view.group.parent, scene, 'ShrineMonumentsView must mount its group into the supplied scene');

  // Mount ALL 4 elemental shrines simultaneously via syncShrines
  view.syncShrines(makeAllFourShrines(64.0), 1 / 60, 1.0);

  assert.equal(view.activeCount(), 4, 'all 4 elemental shrines must be active simultaneously');

  const stats = assertCraftStandards(view.group, 'ShrineMonumentsView(all-4-kinds)');
  assertAllTransformsFinite(view.group, 'ShrineMonumentsView(all-4-kinds)');

  assert.ok(
    stats.totalMeshes >= 16,
    `expected sculpted multi-part elemental shrines with >= 16 meshes (got ${stats.totalMeshes})`,
  );
  assert.ok(
    stats.visibleMeshes >= 16,
    `expected >= 16 visible sculpted meshes across all 4 shrines (got ${stats.visibleMeshes})`,
  );
  assert.ok(
    stats.visibleVertices >= 600,
    `expected rich sculpted vertex budget across all 4 shrines (got ${stats.visibleVertices})`,
  );
  assert.ok(
    stats.visibleShaderMaterials >= 1,
    `expected >= 1 active ShaderMaterial across all 4 shrines (got ${stats.visibleShaderMaterials})`,
  );

  view.dispose();
  assert.equal(view.group.parent, null, 'dispose() must detach group from scene');
});

// ----------------------------------------------------------------------------
// 2. Strict Flush Grounding & Monumental Height Audit Across All 4 Shrines
// ----------------------------------------------------------------------------

test('All 4 ShrineMonumentsView elemental shrines seat flush on ground (minY - 64.0 in [-0.05, 0.08]) with monumental height (maxY - 64.0 >= 2.6)', () => {
  const groundY = 64.0;
  const view = new ShrineMonumentsView();

  for (const kind of EXPECTED_KINDS) {
    view.clear();
    view.setShrine(makeShrine(`ground-${kind}`, kind, 0, groundY, 0));
    view.update(1 / 60, 1.0);
    view.group.updateMatrixWorld(true);

    assert.equal(view.activeCount(), 1, `${kind}: expected activeCount() === 1 when mounted individually`);

    const { box, structuralMeshCount } = computeVisibleStructuralWorldBounds(view.group);
    assert.ok(
      structuralMeshCount >= 2,
      `${kind}: expected >= 2 visible opaque structural meshes (got ${structuralMeshCount})`,
    );
    assert.equal(box.isEmpty(), false, `${kind}: structural world bounding box must be non-empty`);
    assert.ok(
      Number.isFinite(box.min.y) && Number.isFinite(box.max.y),
      `${kind}: bounding box min/max Y must be finite`,
    );

    const relMinY = box.min.y - groundY;
    const relMaxY = box.max.y - groundY;
    assert.ok(
      relMinY >= -0.05,
      `${kind}: shrine sinks too far below ground (minY - ${groundY} = ${relMinY.toFixed(4)} < -0.05)`,
    );
    assert.ok(
      relMinY <= 0.08,
      `${kind}: shrine floats above ground (minY - ${groundY} = ${relMinY.toFixed(4)} > 0.08)`,
    );
    assert.ok(
      relMaxY >= 2.6,
      `${kind}: shrine lacks monumental height (maxY - ${groundY} = ${relMaxY.toFixed(4)} < 2.6)`,
    );

    assertCraftStandards(view.group, `grounding(${kind})`);
    assertAllTransformsFinite(view.group, `grounding(${kind})`);
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 3. `shrine_sunfire` & `shrine_tideglass` Live Animations
// ----------------------------------------------------------------------------

test('shrine_sunfire counter-rotates gilded azimuth rings (rotDelta > 0.15) and bobs levitating molten-amber solar prism (posDelta > 0.01) within clamped HDR', () => {
  const view = new ShrineMonumentsView();
  view.setShrine(makeShrine('sunfire-anim-1', 'shrine_sunfire', 0, 64.0, 0));
  view.update(1 / 60, 0.2);

  assert.equal(view.activeCount(), 1, 'shrine_sunfire must be active');
  assertCraftStandards(view.group, 'shrine_sunfire@0.2');

  let prevSnap = captureVisibleSnapshot(view.group);
  let rotDelta = 0;
  let posDelta = 0;

  // Step t = 0.2 -> 1.0 (dt = 0.1 x 8)
  for (let i = 1; i <= 8; i++) {
    view.update(0.1, 0.2 + 0.1 * i);
    const currSnap = captureVisibleSnapshot(view.group);
    rotDelta += angularL1Diff(prevSnap.rotations, currSnap.rotations);
    posDelta += l1Diff(prevSnap.worldPositions, currSnap.worldPositions);
    assert.ok(
      currSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `shrine_sunfire peak HDR channel must stay <= ${MAX_HDR_UNIFORM} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
    );
    prevSnap = currSnap;
  }

  assert.ok(
    rotDelta > 0.15,
    `shrine_sunfire counter-rotating gilded azimuth rings must rotate visibly from t=0.2 to t=1.0 (rotDelta=${rotDelta.toFixed(4)})`,
  );
  assert.ok(
    posDelta > 0.01,
    `shrine_sunfire levitating molten-amber solar prism must bob visibly from t=0.2 to t=1.0 (posDelta=${posDelta.toFixed(4)})`,
  );

  assertCraftStandards(view.group, 'shrine_sunfire@1.0');
  assertAllTransformsFinite(view.group, 'shrine_sunfire@1.0');

  view.dispose();
});

test('shrine_tideglass advances GLSL tide surface shader uTime and animates hovering aquamarine droplet / sea-pearl motes (posDelta + rotDelta > 0.10) within clamped HDR', () => {
  const view = new ShrineMonumentsView();
  view.setShrine(makeShrine('tideglass-anim-1', 'shrine_tideglass', 0, 64.0, 0));
  view.update(1 / 60, 0.2);

  assert.equal(view.activeCount(), 1, 'shrine_tideglass must be active');
  const statsA = assertCraftStandards(view.group, 'shrine_tideglass@0.2');
  assert.ok(
    statsA.visibleShaderMaterials >= 1,
    `shrine_tideglass must expose at least 1 active GLSL tide surface ShaderMaterial (got ${statsA.visibleShaderMaterials})`,
  );

  const snapA = captureVisibleSnapshot(view.group);
  assert.ok(
    snapA.shaderTimes.length >= 1,
    'shrine_tideglass GLSL tide surface shader must expose finite uTime uniform',
  );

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
      `shrine_tideglass peak HDR channel must stay <= ${MAX_HDR_UNIFORM} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
    );
    prevSnap = currSnap;
  }

  const snapB = prevSnap;
  assert.equal(
    snapB.shaderTimes.length,
    snapA.shaderTimes.length,
    'shrine_tideglass shader count must remain consistent',
  );
  for (let i = 0; i < snapA.shaderTimes.length; i++) {
    assert.ok(
      snapB.shaderTimes[i] > snapA.shaderTimes[i] + 0.1,
      `shrine_tideglass tide surface shader uTime[${i}] must advance (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
    );
  }

  const moteMotion = posDelta + rotDelta;
  assert.ok(
    moteMotion > 0.1,
    `shrine_tideglass hovering aquamarine droplet / sea-pearl motes must animate visibly (posDelta=${posDelta.toFixed(4)}, rotDelta=${rotDelta.toFixed(4)})`,
  );

  assertCraftStandards(view.group, 'shrine_tideglass@1.0');
  assertAllTransformsFinite(view.group, 'shrine_tideglass@1.0');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 4. `shrine_gale` & `shrine_starfall` Live Animations
// ----------------------------------------------------------------------------

test('shrine_gale spins antique-bronze anemometer vane (rotDelta > 0.20) and keeps resonance harp-strings finite within clamped HDR', () => {
  const view = new ShrineMonumentsView();
  view.setShrine(makeShrine('gale-anim-1', 'shrine_gale', 0, 64.0, 0));
  view.update(1 / 60, 0.2);

  assert.equal(view.activeCount(), 1, 'shrine_gale must be active');
  assertCraftStandards(view.group, 'shrine_gale@0.2');

  let prevSnap = captureVisibleSnapshot(view.group);
  let rotDelta = 0;

  // Step t = 0.2 -> 1.0 (dt = 0.1 x 8)
  for (let i = 1; i <= 8; i++) {
    view.update(0.1, 0.2 + 0.1 * i);
    const currSnap = captureVisibleSnapshot(view.group);
    rotDelta += angularL1Diff(prevSnap.rotations, currSnap.rotations);
    assert.ok(
      currSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `shrine_gale peak HDR channel must stay <= ${MAX_HDR_UNIFORM} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertAllTransformsFinite(view.group, `shrine_gale@step-${i}`);
    prevSnap = currSnap;
  }

  assert.ok(
    rotDelta > 0.2,
    `shrine_gale antique-bronze anemometer vane must spin visibly from t=0.2 to t=1.0 (rotDelta=${rotDelta.toFixed(4)})`,
  );

  assertCraftStandards(view.group, 'shrine_gale@1.0');
  assertAllTransformsFinite(view.group, 'shrine_gale@1.0');

  view.dispose();
});

test('shrine_starfall counter-rotates articulated 3-ring armillary sphere (rotDelta > 0.25) and advances starlight crystal & halo cleanly within clamped HDR', () => {
  const view = new ShrineMonumentsView();
  view.setShrine(makeShrine('starfall-anim-1', 'shrine_starfall', 0, 64.0, 0));
  view.update(1 / 60, 0.2);

  assert.equal(view.activeCount(), 1, 'shrine_starfall must be active');
  assertCraftStandards(view.group, 'shrine_starfall@0.2');

  const snapA = captureVisibleSnapshot(view.group);
  let prevSnap = snapA;
  let rotDelta = 0;
  let posDelta = 0;
  let scaleDelta = 0;
  let colorDelta = 0;

  // Step t = 0.2 -> 1.0 (dt = 0.1 x 8)
  for (let i = 1; i <= 8; i++) {
    view.update(0.1, 0.2 + 0.1 * i);
    const currSnap = captureVisibleSnapshot(view.group);
    rotDelta += angularL1Diff(prevSnap.rotations, currSnap.rotations);
    posDelta += l1Diff(prevSnap.worldPositions, currSnap.worldPositions);
    scaleDelta += l1Diff(prevSnap.scales, currSnap.scales);
    colorDelta += l1Diff(prevSnap.colors, currSnap.colors);
    assert.ok(
      currSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `shrine_starfall peak HDR channel must stay <= ${MAX_HDR_UNIFORM} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
    );
    prevSnap = currSnap;
  }

  const snapB = prevSnap;
  assert.ok(
    rotDelta > 0.25,
    `shrine_starfall articulated 3-ring armillary sphere must counter-rotate visibly from t=0.2 to t=1.0 (rotDelta=${rotDelta.toFixed(4)})`,
  );

  assert.equal(
    snapB.shaderTimes.length,
    snapA.shaderTimes.length,
    'shrine_starfall shader count must remain consistent',
  );
  let shaderTimeDelta = 0;
  for (let i = 0; i < snapA.shaderTimes.length; i++) {
    assert.ok(
      snapB.shaderTimes[i] > snapA.shaderTimes[i] + 0.1,
      `shrine_starfall halo/starlight shader uTime[${i}] must advance (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
    );
    shaderTimeDelta += snapB.shaderTimes[i] - snapA.shaderTimes[i];
  }

  const crystalHaloDelta = posDelta + scaleDelta + colorDelta + shaderTimeDelta;
  assert.ok(
    crystalHaloDelta > 0.01,
    `shrine_starfall starlight crystal & halo must advance cleanly (posDelta=${posDelta.toFixed(4)}, scaleDelta=${scaleDelta.toFixed(4)}, colorDelta=${colorDelta.toFixed(4)}, shaderTimeDelta=${shaderTimeDelta.toFixed(4)})`,
  );

  assertCraftStandards(view.group, 'shrine_starfall@1.0');
  assertAllTransformsFinite(view.group, 'shrine_starfall@1.0');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 5. Proximity-Reactive `idle -> blessed` Glow & Spin Boost Reactivity
// ----------------------------------------------------------------------------

test('Proximity-reactive idle -> blessed transition boosts spin speed (> 1.5x) and glow brightness while clamping HDR <= 1.805 on shrine_sunfire and shrine_gale', () => {
  const proximityKinds: readonly ShrineMonumentKind[] = ['shrine_sunfire', 'shrine_gale'];

  for (const kind of proximityKinds) {
    const view = new ShrineMonumentsView();
    const id = `prox-${kind}`;
    view.setShrine(makeShrine(id, kind, 0, 64.0, 0, { blessed: 0 }));

    let simTime = 1.0;
    const settleSteps = 20;
    const substeps = 5;
    const subDt = 0.25 / substeps; // total fixed measurement step dt = 0.25

    // 1) Settle player FAR away (px = 24, dist = 24 > SHRINE_PROXIMITY_RADIUS = 8.0) -> idle
    for (let i = 0; i < settleSteps; i++) {
      simTime += 0.1;
      view.update(0.1, simTime, 24.0, 64.0, 0.0);
    }

    const idleBlessing = view.getBlessingFactor(id);
    assert.ok(
      Number.isFinite(idleBlessing) && idleBlessing < 0.05,
      `${kind}: getBlessingFactor must be < 0.05 when player is FAR at px=24 (got ${idleBlessing})`,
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
      idleRotDelta > 0.01,
      `${kind}: expected non-zero idle rotation during dt=0.25 (got ${idleRotDelta.toFixed(4)})`,
    );

    // 2) Move player CLOSE (px = 2.0, dist = 2.0 < SHRINE_PROXIMITY_RADIUS = 8.0) -> blessed
    for (let i = 0; i < settleSteps; i++) {
      simTime += 0.1;
      view.update(0.1, simTime, 2.0, 64.0, 0.0);
    }

    const blessedFactor = view.getBlessingFactor(id);
    assert.ok(
      Number.isFinite(blessedFactor) && blessedFactor > 0.7,
      `${kind}: getBlessingFactor must be > 0.70 when player is CLOSE at px=2.0 (got ${blessedFactor})`,
    );

    let blessedRotDelta = 0;
    let blessedHdrAccum = 0;
    prevSnap = captureVisibleSnapshot(view.group);
    for (let s = 0; s < substeps; s++) {
      simTime += subDt;
      view.update(subDt, simTime, 2.0, 64.0, 0.0);
      const currSnap = captureVisibleSnapshot(view.group);
      blessedRotDelta += angularL1Diff(prevSnap.rotations, currSnap.rotations);
      blessedHdrAccum += currSnap.hdrBrightnessSum;
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `${kind}: blessed HDR peak must stay <= ${MAX_HDR_UNIFORM} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      prevSnap = currSnap;
    }
    const blessedHdrSum = blessedHdrAccum / substeps;

    assert.ok(
      blessedRotDelta > idleRotDelta * 1.5,
      `${kind}: blessed spin must be > 1.5x faster than idle (idleRotDelta=${idleRotDelta.toFixed(4)}, blessedRotDelta=${blessedRotDelta.toFixed(4)})`,
    );
    assert.ok(
      blessedHdrSum > idleHdrSum,
      `${kind}: blessed glow must be brighter than idle (idleHdrSum=${idleHdrSum.toFixed(4)}, blessedHdrSum=${blessedHdrSum.toFixed(4)})`,
    );

    assertCraftStandards(view.group, `proximity-blessed(${kind})`);
    assertAllTransformsFinite(view.group, `proximity-blessed(${kind})`);

    // 3) Explicit `blessed: 1` override remains blessed even when player moves FAR away (px = 24)
    view.setShrine(makeShrine(id, kind, 0, 64.0, 0, { blessed: 1 }));
    for (let i = 0; i < settleSteps; i++) {
      simTime += 0.1;
      view.update(0.1, simTime, 24.0, 64.0, 0.0);
    }
    const explicitBlessed = view.getBlessingFactor(id);
    assert.ok(
      Number.isFinite(explicitBlessed) && explicitBlessed > 0.7,
      `${kind}: explicit blessed:1 must keep getBlessingFactor > 0.70 even with player FAR (got ${explicitBlessed})`,
    );
    const explicitSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      explicitSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `${kind}: explicit blessed:1 HDR peak must stay <= ${MAX_HDR_UNIFORM} (got ${explicitSnap.hdrPeakChannel.toFixed(4)})`,
    );

    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 6. Zero-Allocation Pooling Lifecycle, 120-Frame Budget, Resilience & dispose()
// ----------------------------------------------------------------------------

test('ShrineMonumentsView handles setShrine/removeShrine/syncShrines/clear pooling lifecycle, meets 120-frame budget (< 300ms), resists bad inputs, and disposes idempotently', () => {
  const scene = new THREE.Scene();
  const view = new ShrineMonumentsView(scene);

  assert.equal(view.activeCount(), 0, 'fresh ShrineMonumentsView must start with activeCount() === 0');
  assert.equal(
    view.getBlessingFactor('missing-shrine'),
    0,
    'getBlessingFactor for unknown id must safely return 0',
  );

  // setShrine upserts (updating an existing ID must not inflate activeCount())
  view.setShrine(makeShrine('s1', 'shrine_sunfire', -10, 64, 0));
  assert.equal(view.activeCount(), 1, 'inserting s1 must set activeCount() === 1');

  view.setShrine(makeShrine('s2', 'shrine_tideglass', 10, 64, 0));
  assert.equal(view.activeCount(), 2, 'inserting s2 must set activeCount() === 2');

  view.setShrine(
    makeShrine('s1', 'shrine_sunfire', -12, 64, 4, { yaw: 1.2, scale: 1.1, blessed: 0.85 }),
  );
  assert.equal(view.activeCount(), 2, 'upserting existing id s1 must not inflate activeCount()');

  view.setShrine(
    makeShrine('s1', 'shrine_gale', -12, 64, 4, { yaw: 0.5, scale: 1.0, blessed: 1.0 }),
  );
  assert.equal(view.activeCount(), 2, 'changing kind on existing id s1 must keep activeCount() === 2');

  view.removeShrine('missing-id');
  assert.equal(view.activeCount(), 2, 'removing unknown id must be a safe no-op');

  view.removeShrine('s1');
  assert.equal(view.activeCount(), 1, 'removeShrine(s1) must decrement activeCount() to 1');

  view.removeShrine('s2');
  assert.equal(view.activeCount(), 0, 'removeShrine(s2) must decrement activeCount() to 0');

  // syncShrines swaps/adds/removes entries cleanly and hides dropped slots
  const allFour = makeAllFourShrines(64.0);
  view.syncShrines(allFour, 1 / 60, 0.5, 0, 64, 0);
  assert.equal(view.activeCount(), 4, 'syncShrines with 4 entries must set activeCount() === 4');
  const snapAllFour = captureVisibleSnapshot(view.group);
  assert.ok(snapAllFour.visibleMeshCount >= 16, 'all 4 synced shrines must be visible');

  // Drop 2 shrines -> dropped slots must be hidden
  view.syncShrines([allFour[0], allFour[2]], 1 / 60, 0.6, 0, 64, 0);
  assert.equal(view.activeCount(), 2, 'syncShrines dropping 2 entries must set activeCount() === 2');
  const snapTwo = captureVisibleSnapshot(view.group);
  assert.ok(
    snapTwo.visibleMeshCount < snapAllFour.visibleMeshCount,
    `dropped shrine slots must be hidden (${snapTwo.visibleMeshCount} < ${snapAllFour.visibleMeshCount})`,
  );

  // Swap to a different set of 3 shrines (remove 2, add 3)
  view.syncShrines(
    [
      allFour[1],
      allFour[3],
      makeShrine('extra-starfall', 'shrine_starfall', 0, 64, -16, { yaw: 0.8 }),
    ],
    1 / 60,
    0.7,
    0,
    64,
    0,
  );
  assert.equal(view.activeCount(), 3, 'syncShrines swap must set activeCount() === 3');

  // clear() resets activeCount() to 0 and hides all meshes
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  assert.equal(captureVisibleSnapshot(view.group).visibleMeshCount, 0, 'clear() must hide all shrine meshes');

  // 120-frame zero-hitch budget across all 4 active shrines
  view.syncShrines(allFour, 1 / 60, 1.0, 0, 64, 0);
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
    `120-frame ShrineMonumentsView budget exceeded: total=${elapsedMs.toFixed(2)}ms (limit < 300ms)`,
  );
  assertAllTransformsFinite(view.group, '120-frame-benchmark');
  assertCraftStandards(view.group, '120-frame-benchmark');

  // NaN / Infinity / negative / huge dt, time, coordinates, yaw, scale, blessed, px/py/pz & unknown kind resilience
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
      const bf = view.getBlessingFactor(s.id);
      assert.ok(
        Number.isFinite(bf) && bf >= 0 && bf <= 1,
        `bad update #${i}: getBlessingFactor(${s.id}) must remain finite in [0, 1] (got ${bf})`,
      );
    }
  }

  const badEntries: ShrineMonumentEntry[] = [
    makeShrine('bad-coords', 'shrine_sunfire', Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY),
    makeShrine('bad-yaw-scale', 'shrine_tideglass', 0, 64, 0, {
      yaw: Number.NaN,
      scale: Number.POSITIVE_INFINITY,
    }),
    makeShrine('bad-scale-neg', 'shrine_gale', 0, 64, 0, {
      yaw: Number.POSITIVE_INFINITY,
      scale: -3.5,
    }),
    makeShrine('bad-scale-zero', 'shrine_starfall', 0, 64, 0, { scale: 0 }),
    makeShrine('bad-scale-huge', 'shrine_starfall', 0, 64, 0, { scale: 1e9 }),
    makeShrine('bad-blessed-nan', 'shrine_sunfire', 0, 64, 0, { blessed: Number.NaN }),
    makeShrine('bad-blessed-inf', 'shrine_tideglass', 0, 64, 0, {
      blessed: Number.POSITIVE_INFINITY,
    }),
    makeShrine('bad-blessed-neg', 'shrine_gale', 0, 64, 0, { blessed: -4.2 }),
    makeShrine('bad-blessed-huge', 'shrine_starfall', 0, 64, 0, { blessed: 1e6 }),
    makeShrine('bad-kind', 'unknown_element_shrine' as unknown as ShrineMonumentKind, 0, 64, 0),
  ];

  for (const entry of badEntries) {
    assert.doesNotThrow(() => view.setShrine(entry), `setShrine(${entry.id}) must not throw`);
    assert.doesNotThrow(
      () => view.update(1 / 60, 5.5, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY),
      `update after setShrine(${entry.id}) must not throw`,
    );
    assertAllTransformsFinite(view.group, `bad entry ${entry.id}`);
  }

  assert.doesNotThrow(
    () =>
      view.syncShrines(
        badEntries,
        Number.NaN,
        Number.POSITIVE_INFINITY,
        Number.NaN,
        Number.NEGATIVE_INFINITY,
        Number.POSITIVE_INFINITY,
      ),
    'syncShrines with bad entries and bad dt/time/player coords must not throw',
  );
  assertAllTransformsFinite(view.group, 'bad syncShrines');

  // Clean recovery after extreme inputs
  view.syncShrines(allFour, 1 / 60, 6.0, 0, 64, 0);
  assert.equal(view.activeCount(), 4, 'view must recover cleanly to 4 active shrines after NaN/bad inputs');
  assertAllTransformsFinite(view.group, 'post-NaN recovery');
  assertCraftStandards(view.group, 'post-NaN recovery');

  // clear() & idempotent dispose()
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() before dispose() must reset activeCount() to 0');
  assert.equal(view.group.parent, scene, 'group must remain attached to scene before dispose()');

  view.dispose();
  assert.equal(view.group.parent, null, 'dispose() must detach group from parent scene');
  assert.equal(view.activeCount(), 0, 'activeCount() after dispose() must be 0');
  assert.doesNotThrow(() => view.dispose(), 'second dispose() must be idempotent');

  // Post-dispose calls must be safe no-ops keeping activeCount() === 0
  assert.doesNotThrow(() => view.clear(), 'clear() after dispose() must be a safe no-op');
  assert.doesNotThrow(() => view.setShrine(allFour[0]), 'setShrine() after dispose() must be a safe no-op');
  assert.doesNotThrow(() => view.removeShrine(allFour[0].id), 'removeShrine() after dispose() must be a safe no-op');
  assert.doesNotThrow(
    () => view.syncShrines(allFour, 1 / 60, 7.0, 0, 64, 0),
    'syncShrines() after dispose() must be a safe no-op',
  );
  assert.doesNotThrow(
    () => view.update(1 / 60, 7.1, 0, 64, 0),
    'update() after dispose() must be a safe no-op',
  );
  assert.equal(
    view.getBlessingFactor(allFour[0].id),
    0,
    'getBlessingFactor() after dispose() must safely return 0',
  );
  assert.equal(view.activeCount(), 0, 'post-dispose calls must keep activeCount() === 0');
  assert.equal(view.group.parent, null, 'post-dispose calls must not re-attach group to scene');
});

// ----------------------------------------------------------------------------
// 7. Wave AS2 Geometry & Shading Regression Guards (P0/P1 Lockdowns)
// ----------------------------------------------------------------------------

test('Wave AS2 regressions: horizontal plinth caps resist whiteout (meanLuma < 0.72), sunfireAura clears Step-1 plinth corners, armillaryA maintains vertical span >= 0.80m at t=2.0s, and galeWhirl clears bronze compass spokes', () => {
  const view = new ShrineMonumentsView();
  const staticMeshNames: Record<ShrineMonumentKind, string> = {
    shrine_sunfire: 'sunfireStatic',
    shrine_tideglass: 'tideglassStatic',
    shrine_gale: 'galeStatic',
    shrine_starfall: 'starfallStatic',
  };

  // (a) Top-face plinth vertex color non-whiteout across all 4 elemental shrines
  for (const kind of EXPECTED_KINDS) {
    view.clear();
    view.setShrine(makeShrine(`cap-${kind}`, kind, 0, 0, 0, { blessed: 1 }));
    view.update(1 / 60, 1.0);
    view.group.updateMatrixWorld(true);

    let staticMesh: THREE.Mesh | null = null;
    view.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.name === staticMeshNames[kind] && isEffectivelyVisible(obj, view.group)) {
        staticMesh = obj;
      }
    });
    assert.ok(staticMesh, `${kind}: expected visible static mesh ${staticMeshNames[kind]}`);

    const geo = (staticMesh as THREE.Mesh).geometry;
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const nrm = geo.attributes.normal as THREE.BufferAttribute;
    const col = geo.attributes.color as THREE.BufferAttribute;

    let capCount = 0;
    let linearLumaSum = 0;
    let maxSrgbLuma = 0;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const ny = nrm.getY(i);
      if (ny > 0.9 && y > 0.1 && y <= 0.52) {
        const r = col.getX(i);
        const g = col.getY(i);
        const b = col.getZ(i);
        const linLuma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        const srgbLuma =
          0.2126 * Math.pow(Math.max(0, r), 1 / 2.2) +
          0.7152 * Math.pow(Math.max(0, g), 1 / 2.2) +
          0.0722 * Math.pow(Math.max(0, b), 1 / 2.2);
        linearLumaSum += linLuma;
        if (srgbLuma > maxSrgbLuma) maxSrgbLuma = srgbLuma;
        capCount++;
      }
    }
    assert.ok(capCount >= 24, `${kind}: expected >= 24 horizontal plinth cap vertices (got ${capCount})`);
    const meanLuma = linearLumaSum / capCount;
    assert.ok(
      meanLuma < 0.72,
      `${kind}: horizontal plinth cap mean linear luma must stay < 0.72 (got ${meanLuma.toFixed(4)})`,
    );
    assert.ok(
      maxSrgbLuma <= 0.845,
      `${kind}: horizontal plinth cap pre-decode sRGB luma must stay <= 0.84 (got ${maxSrgbLuma.toFixed(4)})`,
    );
  }

  // (b) sunfireAura innerR strictly outside Step-1 octagonal plinth corner radius
  view.clear();
  view.setShrine(makeShrine('as2-sunfire', 'shrine_sunfire', 0, 0, 0, { blessed: 1 }));
  view.update(1 / 60, 2.0);
  view.group.updateMatrixWorld(true);

  let sunStatic: THREE.Mesh | null = null;
  let sunAura: THREE.Mesh | null = null;
  view.group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, view.group)) return;
    if (obj.name === 'sunfireStatic') sunStatic = obj;
    if (obj.name === 'sunfireAura') sunAura = obj;
  });
  assert.ok(sunStatic && sunAura, 'shrine_sunfire: expected visible sunfireStatic and sunfireAura meshes');

  const sunStaticPos = (sunStatic as THREE.Mesh).geometry.attributes.position as THREE.BufferAttribute;
  let step1MaxR = 0;
  for (let i = 0; i < sunStaticPos.count; i++) {
    if (sunStaticPos.getY(i) <= 0.22) {
      const r = Math.hypot(sunStaticPos.getX(i), sunStaticPos.getZ(i));
      if (r > step1MaxR) step1MaxR = r;
    }
  }
  const sunAuraPos = (sunAura as THREE.Mesh).geometry.attributes.position as THREE.BufferAttribute;
  let auraInnerR = Infinity;
  let auraOuterR = 0;
  for (let i = 0; i < sunAuraPos.count; i++) {
    const r = Math.hypot(sunAuraPos.getX(i), sunAuraPos.getZ(i));
    if (r < auraInnerR) auraInnerR = r;
    if (r > auraOuterR) auraOuterR = r;
  }
  assert.ok(
    auraInnerR > step1MaxR + 0.01,
    `shrine_sunfire: sunfireAura innerR (${auraInnerR.toFixed(3)}) must be strictly outside Step-1 plinth corner radius (${step1MaxR.toFixed(3)})`,
  );
  assert.ok(
    auraOuterR > auraInnerR + 0.35,
    `shrine_sunfire: sunfireAura must form a visible ring outside plinth (${auraInnerR.toFixed(3)}..${auraOuterR.toFixed(3)})`,
  );

  // (c) shrine_starfall armillaryA vertical span >= 0.80m at t = 2.0s (and across timestamps)
  view.clear();
  view.setShrine(makeShrine('as2-starfall', 'shrine_starfall', 0, 0, 0, { seed: 0.58, blessed: 1 }));
  const dtStar = 2.0 / 60;
  for (let s = 0; s < 60; s++) {
    view.update(dtStar, (s + 1) * dtStar);
  }
  view.group.updateMatrixWorld(true);

  let armillaryAMesh: THREE.Mesh | null = null;
  view.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.name === 'armillaryMeridianRing' && isEffectivelyVisible(obj, view.group)) {
      armillaryAMesh = obj;
    }
  });
  assert.ok(armillaryAMesh, 'shrine_starfall: expected visible armillaryMeridianRing mesh');
  const armPos = (armillaryAMesh as THREE.Mesh).geometry.attributes.position as THREE.BufferAttribute;
  const tmpV = new THREE.Vector3();
  let armMinY = Infinity;
  let armMaxY = -Infinity;
  for (let i = 0; i < armPos.count; i++) {
    tmpV.fromBufferAttribute(armPos, i).applyMatrix4((armillaryAMesh as THREE.Mesh).matrixWorld);
    if (tmpV.y < armMinY) armMinY = tmpV.y;
    if (tmpV.y > armMaxY) armMaxY = tmpV.y;
  }
  const armSpanY = armMaxY - armMinY;
  assert.ok(
    armSpanY >= 0.8,
    `shrine_starfall: armillaryA vertical span at t=2.0s must be >= 0.80m (got ${armSpanY.toFixed(4)}m)`,
  );

  // (d) shrine_gale galeWhirl clearance cleanly above bronze compass spokes
  view.clear();
  view.setShrine(makeShrine('as2-gale', 'shrine_gale', 0, 0, 0, { blessed: 1 }));
  view.update(1 / 60, 2.0);
  view.group.updateMatrixWorld(true);

  let galeStatic: THREE.Mesh | null = null;
  let galeWhirl: THREE.Mesh | null = null;
  view.group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, view.group)) return;
    if (obj.name === 'galeStatic') galeStatic = obj;
    if (obj.name === 'galeWhirl') galeWhirl = obj;
  });
  assert.ok(galeStatic && galeWhirl, 'shrine_gale: expected visible galeStatic and galeWhirl meshes');

  const galeStaticPos = (galeStatic as THREE.Mesh).geometry.attributes.position as THREE.BufferAttribute;
  let spokeMaxY = 0;
  for (let i = 0; i < galeStaticPos.count; i++) {
    const x = galeStaticPos.getX(i);
    const y = galeStaticPos.getY(i);
    const z = galeStaticPos.getZ(i);
    // Sample North/South cardinal bronze compass spokes cleanly away from the East/West granite wings
    if (Math.abs(x) < 0.14 && Math.abs(z) > 0.3 && Math.abs(z) < 1.15 && y > 0.42 && y < 0.5) {
      if (y > spokeMaxY) spokeMaxY = y;
    }
  }
  assert.ok(spokeMaxY > 0.44, `shrine_gale: expected bronze compass spokes above dais (got ${spokeMaxY.toFixed(4)}m)`);

  const galeWhirlPos = (galeWhirl as THREE.Mesh).geometry.attributes.position as THREE.BufferAttribute;
  let whirlMinY = Infinity;
  for (let i = 0; i < galeWhirlPos.count; i++) {
    tmpV.fromBufferAttribute(galeWhirlPos, i).applyMatrix4((galeWhirl as THREE.Mesh).matrixWorld);
    if (tmpV.y < whirlMinY) whirlMinY = tmpV.y;
  }
  assert.ok(
    whirlMinY > spokeMaxY + 0.005,
    `shrine_gale: galeWhirl minY (${whirlMinY.toFixed(4)}m) must clear bronze compass spokes maxY (${spokeMaxY.toFixed(4)}m) by > 0.005m`,
  );

  view.dispose();
});
