// Unit & Craft Audit tests for Sculpted 3D Wayfarer Architectural Landmarks & Setpieces
// (`WayfarerStructuresView`) — Milestone A18: verifies strict zero-BoxGeometry, zero-AdditiveBlending
// (NormalBlending only), sRGB-to-linear decoding (Math.pow(..., 2.2)), clamped HDR
// (WAYFARER_STRUCTURE_MAX_HDR <= 1.8, effective vertexColor*materialColor <= 1.85, material colors,
// emissive*emissiveIntensity & shader Color uniforms <= 1.805, fragment shader vec3(1.8) + min/clamp),
// complete WAYFARER_STRUCTURE_SPECS metadata (footprintRadius > 0, approxHeight >= 2.0, maxHdr <= 1.8),
// matching finite positions/normals/vertexColors (>= 12 verts) across all 4 monumental setpieces
// (`coastal_lighthouse`, `sky_mooring_pylon`, `lantern_bridge_arch`, `wayfarer_camp_pavilion`),
// strict flush grounding (minY - 64.0 in [-0.05, 0.08] & monumental height maxY - 64.0 >= 2.2),
// rotating Fresnel beacon & sweep beams (`rotDelta > 0.2`, shader `uTime`), sky mooring pylon
// waving pennants & rotating azure leyline docking halo (`rotDelta > 0.15`, shader `uTime`),
// swinging twin bronze-amber festival lanterns (`rotDelta > 0.04`), campfire ember tongues & rising
// sparks (`posDelta + scaleDelta > 0.05`), zero-allocation pooling lifecycle (`syncStructures`,
// `setStructure`, `removeStructure`, `activeCount()`, `clear()`), 120-frame zero-hitch budget
// (< 300ms), NaN/Infinity/negative/huge/unknown-kind resilience, and idempotent `dispose()`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import {
  WAYFARER_STRUCTURE_KINDS,
  WAYFARER_STRUCTURE_MAX_HDR,
  WAYFARER_STRUCTURE_SPECS,
  WayfarerStructuresView,
} from '../../src/render/wayfarerStructuresView';

type WayfarerStructureKind = (typeof WAYFARER_STRUCTURE_KINDS)[number];
type WayfarerStructureEntry = Parameters<WayfarerStructuresView['setStructure']>[0];

const WAYFARER_STRUCTURES_SRC = path.resolve(process.cwd(), 'src/render/wayfarerStructuresView.ts');
const MAX_EFFECTIVE_HDR = 1.85;
const MAX_HDR_UNIFORM = 1.805;
const MAX_PALETTE_HDR = 1.8;
const HDR_EPS = 1e-4;

const EXPECTED_KINDS: readonly WayfarerStructureKind[] = [
  'coastal_lighthouse',
  'sky_mooring_pylon',
  'lantern_bridge_arch',
  'wayfarer_camp_pavilion',
];

function makeStructure(
  id: string,
  kind: WayfarerStructureKind,
  x: number,
  y: number,
  z: number,
  overrides: Partial<WayfarerStructureEntry> = {},
): WayfarerStructureEntry {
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

function makeAllFourStructures(baseY = 64.0): WayfarerStructureEntry[] {
  return [
    makeStructure('wayfarer-lighthouse', 'coastal_lighthouse', -12, baseY, -8, { yaw: 0.25 }),
    makeStructure('wayfarer-pylon', 'sky_mooring_pylon', 12, baseY + 18, -8, { yaw: -0.4 }),
    makeStructure('wayfarer-bridge', 'lantern_bridge_arch', -12, baseY, 10, { yaw: 0.6 }),
    makeStructure('wayfarer-camp', 'wayfarer_camp_pavilion', 12, baseY, 10, { yaw: -0.2 }),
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
        `${label}: every material must use THREE.NormalBlending`,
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
  warmGlowMaxRed: number;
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
  let warmGlowMaxRed = 0;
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
          if (c.r > c.b) warmGlowMaxRed = Math.max(warmGlowMaxRed, c.r);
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
        if (er > eb) warmGlowMaxRed = Math.max(warmGlowMaxRed, er);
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
            if (val.r > val.b) warmGlowMaxRed = Math.max(warmGlowMaxRed, val.r);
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
    warmGlowMaxRed,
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
// 1. Static Source & 3D Craft Audit (`src/render/wayfarerStructuresView.ts`)
// ----------------------------------------------------------------------------

test('WayfarerStructuresView enforces zero BoxGeometry, zero AdditiveBlending, sRGB-to-linear decoding, complete specs, clamped HDR <= 1.8 across all 4 architectural setpieces, and vec3(1.8) shader clamps', () => {
  const src = fs.readFileSync(WAYFARER_STRUCTURES_SRC, 'utf8');
  assert.equal(
    /\bBoxGeometry\b/.test(src),
    false,
    'src/render/wayfarerStructuresView.ts must contain ZERO BoxGeometry',
  );
  assert.equal(
    /\bBoxBufferGeometry\b/.test(src),
    false,
    'src/render/wayfarerStructuresView.ts must contain ZERO BoxBufferGeometry',
  );
  assert.equal(
    /\bAdditiveBlending\b/.test(src),
    false,
    'src/render/wayfarerStructuresView.ts must contain ZERO AdditiveBlending',
  );
  assert.ok(
    /Math\.pow\s*\([^)]*,\s*2\.2\s*\)/.test(src),
    'src/render/wayfarerStructuresView.ts must include sRGB-to-linear decoding via Math.pow(..., 2.2)',
  );

  assert.ok(
    Number.isFinite(WAYFARER_STRUCTURE_MAX_HDR) &&
      WAYFARER_STRUCTURE_MAX_HDR > 0 &&
      WAYFARER_STRUCTURE_MAX_HDR <= MAX_PALETTE_HDR,
    `WAYFARER_STRUCTURE_MAX_HDR must be in (0, ${MAX_PALETTE_HDR}] (got ${WAYFARER_STRUCTURE_MAX_HDR})`,
  );

  assert.deepEqual(
    [...WAYFARER_STRUCTURE_KINDS],
    [...EXPECTED_KINDS],
    'WAYFARER_STRUCTURE_KINDS must contain the exact 4 sculpted architectural setpiece kinds',
  );

  for (const kind of EXPECTED_KINDS) {
    const spec = WAYFARER_STRUCTURE_SPECS[kind];
    assert.ok(spec, `WAYFARER_STRUCTURE_SPECS.${kind} must be defined`);
    assert.ok(
      Number.isFinite(spec.footprintRadius) && spec.footprintRadius > 0,
      `WAYFARER_STRUCTURE_SPECS.${kind}.footprintRadius must be > 0 (got ${spec.footprintRadius})`,
    );
    assert.ok(
      Number.isFinite(spec.approxHeight) && spec.approxHeight >= 2.0,
      `WAYFARER_STRUCTURE_SPECS.${kind}.approxHeight must be >= 2.0 (got ${spec.approxHeight})`,
    );
    assert.ok(
      Number.isFinite(spec.maxHdr) && spec.maxHdr > 0 && spec.maxHdr <= MAX_PALETTE_HDR,
      `WAYFARER_STRUCTURE_SPECS.${kind}.maxHdr must be in (0, ${MAX_PALETTE_HDR}] (got ${spec.maxHdr})`,
    );
  }

  const scene = new THREE.Scene();
  const view = new WayfarerStructuresView(scene);
  assert.equal(view.group.parent, scene, 'WayfarerStructuresView must mount its group into the supplied scene');

  // Mount ALL 4 architectural setpieces simultaneously via syncStructures
  view.syncStructures(makeAllFourStructures(64.0), 1 / 60, 1.0);

  assert.equal(view.activeCount(), 4, 'all 4 architectural setpieces must be active simultaneously');

  const stats = assertCraftStandards(view.group, 'WayfarerStructuresView(all-4-kinds)');
  assertAllTransformsFinite(view.group, 'WayfarerStructuresView(all-4-kinds)');

  assert.ok(stats.totalMeshes >= 16, `expected sculpted multi-part setpieces with >= 16 meshes (got ${stats.totalMeshes})`);
  assert.ok(stats.visibleMeshes >= 16, `expected >= 16 visible sculpted meshes (got ${stats.visibleMeshes})`);
  assert.ok(stats.visibleVertices >= 600, `expected rich sculpted vertex budget (got ${stats.visibleVertices})`);
  assert.ok(
    stats.visibleShaderMaterials >= 2,
    `expected >= 2 active ShaderMaterials across lighthouse beams / pylon pennant & leyline halo (got ${stats.visibleShaderMaterials})`,
  );

  view.dispose();
  assert.equal(view.group.parent, null, 'dispose() must detach group from scene');
});

// ----------------------------------------------------------------------------
// 2. Strict Flush Grounding Audit (`minY in [-0.05, 0.08]`) Across All 4 Kinds
// ----------------------------------------------------------------------------

test('All 4 WayfarerStructuresView architectural setpieces seat flush on ground (minY - 64.0 in [-0.05, 0.08]) with monumental height (maxY - 64.0 >= 2.2)', () => {
  const groundY = 64.0;
  const view = new WayfarerStructuresView();

  for (const kind of EXPECTED_KINDS) {
    view.clear();
    view.setStructure(makeStructure(`ground-${kind}`, kind, 0, groundY, 0));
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
      `${kind}: structure sinks too far below ground (minY - ${groundY} = ${relMinY.toFixed(4)} < -0.05)`,
    );
    assert.ok(
      relMinY <= 0.08,
      `${kind}: structure floats above ground (minY - ${groundY} = ${relMinY.toFixed(4)} > 0.08)`,
    );
    assert.ok(
      relMaxY >= 2.2,
      `${kind}: structure lacks monumental architectural height (maxY - ${groundY} = ${relMaxY.toFixed(4)} < 2.2)`,
    );

    assertCraftStandards(view.group, `grounding(${kind})`);
    assertAllTransformsFinite(view.group, `grounding(${kind})`);
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 3. `coastal_lighthouse` Rotating Fresnel Beacon & Twin Sweep Beams
// ----------------------------------------------------------------------------

test('coastal_lighthouse animates rotating Fresnel beacon and twin sweep beams (rotDelta > 0.2), advances sweep beam shader uTime, and stays <= 1.805 HDR', () => {
  const view = new WayfarerStructuresView();
  view.setStructure(makeStructure('lighthouse-1', 'coastal_lighthouse', 0, 64.0, 0));
  view.update(1 / 60, 0.2);

  assert.equal(view.activeCount(), 1, 'coastal_lighthouse must be active');
  const statsA = assertCraftStandards(view.group, 'coastal_lighthouse@0.2');
  assert.ok(
    statsA.visibleShaderMaterials >= 1,
    `coastal_lighthouse must expose at least 1 active sweep beam ShaderMaterial (got ${statsA.visibleShaderMaterials})`,
  );

  const snapA = captureVisibleSnapshot(view.group);
  assert.ok(snapA.shaderTimes.length >= 1, 'coastal_lighthouse sweep beam shader must expose finite uTime uniform');

  // Step t = 0.2 -> 1.0 (dt = 0.1 x 8)
  for (let i = 1; i <= 8; i++) {
    view.update(0.1, 0.2 + 0.1 * i);
  }

  const snapB = captureVisibleSnapshot(view.group);
  const rotDelta = angularL1Diff(snapA.rotations, snapB.rotations);
  assert.ok(
    rotDelta > 0.2,
    `coastal_lighthouse Fresnel beacon & twin sweep beams must rotate visibly from t=0.2 to t=1.0 (rotDelta=${rotDelta.toFixed(4)})`,
  );

  assert.equal(snapB.shaderTimes.length, snapA.shaderTimes.length, 'lighthouse shader count must remain consistent');
  for (let i = 0; i < snapA.shaderTimes.length; i++) {
    assert.ok(
      snapB.shaderTimes[i] > snapA.shaderTimes[i] + 0.1,
      `coastal_lighthouse sweep beam shader uTime[${i}] must advance (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
    );
  }

  assert.ok(
    snapB.hdrPeakChannel <= MAX_HDR_UNIFORM,
    `coastal_lighthouse peak HDR channel must stay <= ${MAX_HDR_UNIFORM} (got ${snapB.hdrPeakChannel.toFixed(4)})`,
  );
  assertCraftStandards(view.group, 'coastal_lighthouse@1.0');
  assertAllTransformsFinite(view.group, 'coastal_lighthouse@1.0');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 4. `sky_mooring_pylon` Wind-Vanes, Waving Pennants & Rotating Azure Leyline Halo
// ----------------------------------------------------------------------------

test('sky_mooring_pylon advances pennant & leyline shader uTime and spins docking halo / wind-vanes (rotDelta > 0.15) within clamped HDR', () => {
  const view = new WayfarerStructuresView();
  view.setStructure(makeStructure('pylon-1', 'sky_mooring_pylon', 0, 112.0, 0));
  view.update(1 / 60, 0.2);

  assert.equal(view.activeCount(), 1, 'sky_mooring_pylon must be active');
  const statsA = assertCraftStandards(view.group, 'sky_mooring_pylon@0.2');
  assert.ok(
    statsA.visibleShaderMaterials >= 1,
    `sky_mooring_pylon must expose active pennant/leyline ShaderMaterial(s) (got ${statsA.visibleShaderMaterials})`,
  );

  const snapA = captureVisibleSnapshot(view.group);
  assert.ok(snapA.shaderTimes.length >= 1, 'sky_mooring_pylon shaders must expose finite uTime uniforms');

  // Step t = 0.2 -> 1.0 (dt = 0.1 x 8)
  for (let i = 1; i <= 8; i++) {
    view.update(0.1, 0.2 + 0.1 * i);
  }

  const snapB = captureVisibleSnapshot(view.group);
  assert.equal(snapB.shaderTimes.length, snapA.shaderTimes.length, 'sky_mooring_pylon shader count must remain consistent');
  for (let i = 0; i < snapA.shaderTimes.length; i++) {
    assert.ok(
      snapB.shaderTimes[i] > snapA.shaderTimes[i] + 0.1,
      `sky_mooring_pylon pennant/leyline shader uTime[${i}] must advance (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
    );
  }

  const rotDelta = angularL1Diff(snapA.rotations, snapB.rotations);
  assert.ok(
    rotDelta > 0.15,
    `sky_mooring_pylon docking halo & wind-vanes must rotate visibly from t=0.2 to t=1.0 (rotDelta=${rotDelta.toFixed(4)})`,
  );

  assert.ok(
    snapB.hdrPeakChannel <= MAX_HDR_UNIFORM,
    `sky_mooring_pylon peak HDR channel must stay <= ${MAX_HDR_UNIFORM} (got ${snapB.hdrPeakChannel.toFixed(4)})`,
  );
  assertCraftStandards(view.group, 'sky_mooring_pylon@1.0');
  assertAllTransformsFinite(view.group, 'sky_mooring_pylon@1.0');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 5. `lantern_bridge_arch` Twin Swinging Bronze-Amber Festival Lanterns
// ----------------------------------------------------------------------------

test('lantern_bridge_arch animates twin swinging bronze-amber festival lanterns (rotDelta > 0.04) with finite transforms and warm clamped HDR glow', () => {
  const view = new WayfarerStructuresView();
  view.setStructure(makeStructure('bridge-arch-1', 'lantern_bridge_arch', 0, 64.0, 0));
  view.update(1 / 60, 0.2);

  assert.equal(view.activeCount(), 1, 'lantern_bridge_arch must be active');
  const statsA = assertCraftStandards(view.group, 'lantern_bridge_arch@0.2');
  const snapA = captureVisibleSnapshot(view.group);
  assert.ok(snapA.visibleMeshCount >= 4, 'lantern_bridge_arch must render multi-part arch and twin lantern meshes');

  // Step smoothly from t = 0.2 to t = 0.85
  const steps = 13;
  for (let i = 1; i <= steps; i++) {
    const t = 0.2 + (0.65 * i) / steps;
    view.update(0.65 / steps, t);
  }

  const snapB = captureVisibleSnapshot(view.group);
  const rotDelta = angularL1Diff(snapA.rotations, snapB.rotations);
  assert.ok(
    rotDelta > 0.04,
    `lantern_bridge_arch twin festival lanterns must swing visibly between t=0.2 and t=0.85 (rotDelta=${rotDelta.toFixed(4)})`,
  );

  assert.ok(
    statsA.hdrMeshes >= 1 || snapB.hdrBrightnessSum > 0.1,
    'lantern_bridge_arch must emit warm clamped HDR festival lantern glow',
  );
  assert.ok(
    snapB.warmGlowMaxRed > 0.4,
    `lantern_bridge_arch lantern glow must be warm amber/bronze (warmGlowMaxRed=${snapB.warmGlowMaxRed.toFixed(3)})`,
  );
  assert.ok(
    snapB.hdrPeakChannel <= MAX_HDR_UNIFORM,
    `lantern_bridge_arch peak HDR channel must stay <= ${MAX_HDR_UNIFORM} (got ${snapB.hdrPeakChannel.toFixed(4)})`,
  );

  assertCraftStandards(view.group, 'lantern_bridge_arch@0.85');
  assertAllTransformsFinite(view.group, 'lantern_bridge_arch@0.85');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 6. `wayfarer_camp_pavilion` Campfire Ember Tongues & Rising Sparks
// ----------------------------------------------------------------------------

test('wayfarer_camp_pavilion animates hearth campfire ember tongues and rising sparks (posDelta + scaleDelta > 0.05) within clamped HDR', () => {
  const view = new WayfarerStructuresView();
  view.setStructure(makeStructure('camp-pavilion-1', 'wayfarer_camp_pavilion', 0, 64.0, 0));
  view.update(1 / 60, 0.2);

  assert.equal(view.activeCount(), 1, 'wayfarer_camp_pavilion must be active');
  assertCraftStandards(view.group, 'wayfarer_camp_pavilion@0.2');
  const snapA = captureVisibleSnapshot(view.group);
  assert.ok(snapA.visibleMeshCount >= 6, 'wayfarer_camp_pavilion must render sculpted pavilion, hearth flames & rising embers');

  // Step smoothly from t = 0.2 to t = 0.85
  const steps = 13;
  for (let i = 1; i <= steps; i++) {
    const t = 0.2 + (0.65 * i) / steps;
    view.update(0.65 / steps, t);
  }

  const snapB = captureVisibleSnapshot(view.group);
  const posDelta = l1Diff(snapA.worldPositions, snapB.worldPositions);
  const scaleDelta = l1Diff(snapA.scales, snapB.scales);
  const combinedMotion = posDelta + scaleDelta;
  assert.ok(
    combinedMotion > 0.05,
    `wayfarer_camp_pavilion campfire flames & rising sparks must visibly animate (posDelta=${posDelta.toFixed(4)}, scaleDelta=${scaleDelta.toFixed(4)})`,
  );
  assert.ok(
    snapB.hdrPeakChannel <= MAX_HDR_UNIFORM,
    `wayfarer_camp_pavilion peak HDR channel must stay <= ${MAX_HDR_UNIFORM} (got ${snapB.hdrPeakChannel.toFixed(4)})`,
  );

  assertCraftStandards(view.group, 'wayfarer_camp_pavilion@0.85');
  assertAllTransformsFinite(view.group, 'wayfarer_camp_pavilion@0.85');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 7. Zero-Allocation Pooling Lifecycle, 120-Frame Budget, Resilience & dispose()
// ----------------------------------------------------------------------------

test('WayfarerStructuresView handles setStructure/removeStructure/syncStructures/clear pooling lifecycle, meets 120-frame budget (< 300ms), resists bad inputs, and disposes idempotently', () => {
  const scene = new THREE.Scene();
  const view = new WayfarerStructuresView(scene);

  assert.equal(view.activeCount(), 0, 'fresh WayfarerStructuresView must start with activeCount() === 0');

  // setStructure upserts (updating an existing ID must not inflate activeCount())
  view.setStructure(makeStructure('s1', 'coastal_lighthouse', -8, 64, 0));
  assert.equal(view.activeCount(), 1, 'inserting s1 must set activeCount() === 1');

  view.setStructure(makeStructure('s2', 'sky_mooring_pylon', 8, 82, 0));
  assert.equal(view.activeCount(), 2, 'inserting s2 must set activeCount() === 2');

  view.setStructure(makeStructure('s1', 'coastal_lighthouse', -10, 64, 4, { yaw: 1.2, scale: 1.1 }));
  assert.equal(view.activeCount(), 2, 'upserting existing id s1 must not inflate activeCount()');

  view.setStructure(makeStructure('s1', 'lantern_bridge_arch', -10, 64, 4, { yaw: 0.5, scale: 1.0 }));
  assert.equal(view.activeCount(), 2, 'changing kind on existing id s1 must keep activeCount() === 2');

  view.removeStructure('missing-id');
  assert.equal(view.activeCount(), 2, 'removing unknown id must be a safe no-op');

  view.removeStructure('s1');
  assert.equal(view.activeCount(), 1, 'removeStructure(s1) must decrement activeCount() to 1');

  view.removeStructure('s2');
  assert.equal(view.activeCount(), 0, 'removeStructure(s2) must decrement activeCount() to 0');

  // syncStructures swaps/adds/removes entries cleanly and hides dropped slots
  const allFour = makeAllFourStructures(64.0);
  view.syncStructures(allFour, 1 / 60, 0.5);
  assert.equal(view.activeCount(), 4, 'syncStructures with 4 entries must set activeCount() === 4');
  const snapAllFour = captureVisibleSnapshot(view.group);
  assert.ok(snapAllFour.visibleMeshCount >= 16, 'all 4 synced structures must be visible');

  // Drop 2 structures -> dropped slots must be hidden
  view.syncStructures([allFour[0], allFour[2]], 1 / 60, 0.6);
  assert.equal(view.activeCount(), 2, 'syncStructures dropping 2 entries must set activeCount() === 2');
  const snapTwo = captureVisibleSnapshot(view.group);
  assert.ok(
    snapTwo.visibleMeshCount < snapAllFour.visibleMeshCount,
    `dropped structure slots must be hidden (${snapTwo.visibleMeshCount} < ${snapAllFour.visibleMeshCount})`,
  );

  // Swap to a different set of 3 structures (remove 2, add 3)
  view.syncStructures(
    [
      allFour[1],
      allFour[3],
      makeStructure('extra-bridge', 'lantern_bridge_arch', 0, 64, -14, { yaw: 0.8 }),
    ],
    1 / 60,
    0.7,
  );
  assert.equal(view.activeCount(), 3, 'syncStructures swap must set activeCount() === 3');

  // clear() resets activeCount() to 0 and hides all meshes
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  assert.equal(captureVisibleSnapshot(view.group).visibleMeshCount, 0, 'clear() must hide all structure meshes');

  // 120-frame zero-hitch budget across all 4 active structures
  view.syncStructures(allFour, 1 / 60, 1.0);
  for (let i = 0; i < 5; i++) {
    view.update(1 / 60, 1.0 + i * (1 / 60));
  }

  const t0 = performance.now();
  for (let frame = 0; frame < 120; frame++) {
    view.update(1 / 60, 2.0 + frame * (1 / 60));
  }
  const elapsedMs = performance.now() - t0;
  assert.ok(
    elapsedMs < 300,
    `120-frame WayfarerStructuresView budget exceeded: total=${elapsedMs.toFixed(2)}ms (limit < 300ms)`,
  );
  assertAllTransformsFinite(view.group, '120-frame-benchmark');
  assertCraftStandards(view.group, '120-frame-benchmark');

  // NaN / Infinity / negative / huge dt, time, coordinates, yaw, scale & unknown kind resilience
  const badUpdates: Array<[number, number]> = [
    [Number.NaN, 5.0],
    [-0.5, 5.1],
    [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY],
    [9999, Number.NaN],
  ];
  for (let i = 0; i < badUpdates.length; i++) {
    const [dt, time] = badUpdates[i];
    assert.doesNotThrow(() => view.update(dt, time), `bad update #${i} must not throw`);
    assertAllTransformsFinite(view.group, `bad update #${i}`);
  }

  const badEntries: WayfarerStructureEntry[] = [
    makeStructure('bad-coords', 'coastal_lighthouse', Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY),
    makeStructure('bad-yaw', 'sky_mooring_pylon', 0, 64, 0, { yaw: Number.NaN, scale: Number.POSITIVE_INFINITY }),
    makeStructure('bad-scale-neg', 'lantern_bridge_arch', 0, 64, 0, { yaw: Number.POSITIVE_INFINITY, scale: -3.5 }),
    makeStructure('bad-scale-zero', 'wayfarer_camp_pavilion', 0, 64, 0, { scale: 0 }),
    makeStructure('bad-scale-huge', 'wayfarer_camp_pavilion', 0, 64, 0, { scale: 1e9 }),
    makeStructure('bad-kind', 'unknown_monument' as unknown as WayfarerStructureKind, 0, 64, 0),
  ];

  for (const entry of badEntries) {
    assert.doesNotThrow(() => view.setStructure(entry), `setStructure(${entry.id}) must not throw`);
    assert.doesNotThrow(() => view.update(1 / 60, 5.5), `update after setStructure(${entry.id}) must not throw`);
    assertAllTransformsFinite(view.group, `bad entry ${entry.id}`);
  }

  assert.doesNotThrow(
    () => view.syncStructures(badEntries, Number.NaN, Number.POSITIVE_INFINITY),
    'syncStructures with bad entries and bad dt/time must not throw',
  );
  assertAllTransformsFinite(view.group, 'bad syncStructures');

  // Clean recovery after extreme inputs
  view.syncStructures(allFour, 1 / 60, 6.0);
  assert.equal(view.activeCount(), 4, 'view must recover cleanly to 4 active structures after NaN/bad inputs');
  assertAllTransformsFinite(view.group, 'post-NaN recovery');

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
  assert.doesNotThrow(() => view.setStructure(allFour[0]), 'setStructure() after dispose() must be a safe no-op');
  assert.doesNotThrow(() => view.removeStructure(allFour[0].id), 'removeStructure() after dispose() must be a safe no-op');
  assert.doesNotThrow(() => view.syncStructures(allFour, 1 / 60, 7.0), 'syncStructures() after dispose() must be a safe no-op');
  assert.doesNotThrow(() => view.update(1 / 60, 7.1), 'update() after dispose() must be a safe no-op');
  assert.equal(view.activeCount(), 0, 'post-dispose calls must keep activeCount() === 0');
  assert.equal(view.group.parent, null, 'post-dispose calls must not re-attach group to scene');
});

// ----------------------------------------------------------------------------
// 8. Wave AO3 P2 Visual Polish Refinements Audit
// ----------------------------------------------------------------------------

test('WayfarerStructuresView P2 visual polish: interlocking bridge voussoirs & timber braces/king-post, fiery amber-orange flameTongue_0 (<= 1.72 HDR), and seamless lighthouse beam outer tip fade', () => {
  const view = new WayfarerStructuresView();

  // 1 & 2. `lantern_bridge_arch`: interlocking voussoirs + central king-post + twin diagonal oak knee-braces + flush minY === 0.000
  view.setStructure(makeStructure('p2-bridge', 'lantern_bridge_arch', 0, 0, 0));
  view.update(1 / 60, 0.5);
  view.group.updateMatrixWorld(true);

  let bridgeStaticMesh: THREE.Mesh | null = null;
  view.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.name === 'bridgeStatic' && isEffectivelyVisible(obj, view.group)) {
      bridgeStaticMesh = obj;
    }
  });
  assert.ok(bridgeStaticMesh, 'lantern_bridge_arch must render visible bridgeStatic mesh');
  const bPos = (bridgeStaticMesh as THREE.Mesh).geometry.attributes.position as THREE.BufferAttribute;
  let bMinY = Infinity;
  let kingPostVerts = 0;
  let leftBraceVerts = 0;
  let rightBraceVerts = 0;
  for (let i = 0; i < bPos.count; i++) {
    const x = bPos.getX(i);
    const y = bPos.getY(i);
    const z = bPos.getZ(i);
    if (y < bMinY) bMinY = y;
    // Central carved king-post connecting keystone crown to rooflet ridge underside
    if (Math.abs(x) <= 0.16 && y >= 3.04 && y <= 3.22 && Math.abs(z) <= 0.14) kingPostVerts++;
    // Twin diagonal oak knee-braces spanning arch haunches -> rooflet underside
    if (x <= -1.05 && x >= -1.36 && y >= 2.68 && y <= 3.08 && Math.abs(z) <= 0.12) leftBraceVerts++;
    if (x >= 1.05 && x <= 1.36 && y >= 2.68 && y <= 3.08 && Math.abs(z) <= 0.12) rightBraceVerts++;
  }
  assert.ok(Math.abs(bMinY) < 1e-5, `lantern_bridge_arch local minY must be exactly 0.000 (got ${bMinY})`);
  assert.ok(
    kingPostVerts >= 24,
    `lantern_bridge_arch must include carved central king-post connecting keystone to rooflet (got ${kingPostVerts} verts)`,
  );
  assert.ok(
    leftBraceVerts >= 24 && rightBraceVerts >= 24,
    `lantern_bridge_arch must include twin sculpted diagonal oak knee-braces (L=${leftBraceVerts}, R=${rightBraceVerts})`,
  );

  // 3. `wayfarer_camp_pavilion`: warmer fiery amber-orange flameTongue_0 strictly <= 1.72 HDR
  view.clear();
  view.setStructure(makeStructure('p2-camp', 'wayfarer_camp_pavilion', 0, 0, 0));
  view.update(1 / 60, 0.2);

  let flame0: THREE.Mesh | null = null;
  view.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.name === 'flameTongue_0' && isEffectivelyVisible(obj, view.group)) {
      flame0 = obj;
    }
  });
  assert.ok(flame0, 'wayfarer_camp_pavilion must render visible flameTongue_0');
  const f0Mesh = flame0 as THREE.Mesh;
  const f0Mat = f0Mesh.material as THREE.MeshBasicMaterial;
  const f0Pos = f0Mesh.geometry.attributes.position as THREE.BufferAttribute;
  const f0Col = f0Mesh.geometry.attributes.color as THREE.BufferAttribute;

  // Verify flameTongue_0 upper body vertex colors warm toward rich amber-orange (lower G & B than base)
  let baseGSum = 0;
  let baseN = 0;
  let upperGSum = 0;
  let upperBSum = 0;
  let upperN = 0;
  for (let i = 0; i < f0Pos.count; i++) {
    const y = f0Pos.getY(i);
    if (y <= 0.16) {
      baseGSum += f0Col.getY(i);
      baseN++;
    } else if (y >= 0.34) {
      upperGSum += f0Col.getY(i);
      upperBSum += f0Col.getZ(i);
      upperN++;
    }
  }
  assert.ok(baseN > 0 && upperN > 0, 'flameTongue_0 must span base and upper body vertices');
  assert.ok(
    upperGSum / upperN < baseGSum / baseN - 0.12,
    `flameTongue_0 upper body must shift warmer/amber-orange vs base (baseG=${(baseGSum / baseN).toFixed(3)}, upperG=${(upperGSum / upperN).toFixed(3)})`,
  );
  assert.ok(
    upperBSum / upperN < 0.42,
    `flameTongue_0 upper body blue must stay low to prevent pale cream-yellow washout (upperB=${(upperBSum / upperN).toFixed(3)})`,
  );

  // Step across flicker cycle and assert strict <= 1.72 HDR and fiery amber-orange ratios
  for (let step = 0; step < 24; step++) {
    view.update(1 / 30, 0.2 + step * 0.08);
    const c = f0Mat.color;
    assert.ok(
      c.r <= 1.72 + HDR_EPS && c.g <= 1.72 + HDR_EPS && c.b <= 1.72 + HDR_EPS,
      `flameTongue_0 HDR must stay strictly <= 1.72 (got ${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)})`,
    );
    assert.ok(
      c.r > c.g * 1.55 && c.g > c.b * 3.5,
      `flameTongue_0 must read as rich fiery amber-orange (got ${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)})`,
    );
  }

  // 4. `coastal_lighthouse`: steepened outer Fresnel beam tip fade in BEACON_BEAM_FRAG + flush minY === 0.000
  view.clear();
  view.setStructure(makeStructure('p2-lh', 'coastal_lighthouse', 0, 0, 0));
  view.update(1 / 60, 0.5);

  let beamMat: THREE.ShaderMaterial | null = null;
  let lhStatic: THREE.Mesh | null = null;
  view.group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, view.group)) return;
    if (obj.name === 'beaconBeamA' && obj.material instanceof THREE.ShaderMaterial) {
      beamMat = obj.material;
    } else if (obj.name === 'lighthouseStatic') {
      lhStatic = obj;
    }
  });
  assert.ok(beamMat, 'coastal_lighthouse must expose active beaconBeamA ShaderMaterial');
  assert.ok(lhStatic, 'coastal_lighthouse must expose visible lighthouseStatic mesh');
  const lhPos = (lhStatic as THREE.Mesh).geometry.attributes.position as THREE.BufferAttribute;
  let lhMinY = Infinity;
  for (let i = 0; i < lhPos.count; i++) {
    const y = lhPos.getY(i);
    if (y < lhMinY) lhMinY = y;
  }
  assert.ok(Math.abs(lhMinY) < 1e-5, `coastal_lighthouse local minY must be exactly 0.000 (got ${lhMinY})`);

  const beamFrag = (beamMat as THREE.ShaderMaterial).fragmentShader;
  assert.ok(/tipFade/.test(beamFrag), 'BEACON_BEAM_FRAG must apply steepened outer tipFade roll-off');
  assert.ok(/tipGlow/.test(beamFrag), 'BEACON_BEAM_FRAG must attenuate outer tipGlow energy alongside alpha');
  assert.ok(
    /if\s*\(\s*alpha\s*<\s*0\.00[12]\s*\)\s*discard/.test(beamFrag),
    'BEACON_BEAM_FRAG must use a sub-quantization discard epsilon (< 0.002) for zero cap rim',
  );

  assertCraftStandards(view.group, 'p2-polish-audit');
  view.dispose();
});
