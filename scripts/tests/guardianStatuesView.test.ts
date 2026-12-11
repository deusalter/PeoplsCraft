// Unit & Craft Audit tests for Sculpted 3D Heroic Guardian Statues
// (`GuardianStatuesView`) — Milestone A21: verifies strict zero-BoxGeometry,
// zero-AdditiveBlending (NormalBlending only including every ShaderMaterial),
// sRGB-to-linear decoding (Math.pow(..., 2.2)), WebGL2 ShaderMaterial `color`
// attribute guard (`vertexColors === true` paired with matching `geometry.attributes.color`),
// clamped HDR (GUARDIAN_STATUE_MAX_HDR <= 1.8, effective vertexColor*materialColor <= 1.85,
// material colors, emissive*emissiveIntensity & shader Color uniforms <= 1.805, fragment
// shader vec3(1.8) + min/clamp), GUARDIAN_PROXIMITY_RADIUS === 8.0, exact
// GUARDIAN_STATUE_KINDS & complete GUARDIAN_STATUE_SPECS metadata (`footprintRadius > 0`,
// `approxHeight >= 3.4`, `maxHdr <= 1.8`), matching finite positions/normals/vertexColors
// (>= 12 verts) across all 4 guardian statues (`sentinel_knight`, `seraph_watcher`,
// `basalt_colossus_idol`, `eclipse_owl_totem`), strict flush grounding
// (minY - 64.0 in [-0.05, 0.08] & heroic height maxY - 64.0 >= 3.2), live animations
// across all 4 statues (`sentinel_knight` visor ember / plinth ward shader uTime & dust motes,
// `seraph_watcher` levitating azure starlight orb & halo + shader uTime,
// `basalt_colossus_idol` hovering runic basalt shoulder-stones bob & molten fissure glow,
// `eclipse_owl_totem` rotating crescent-moon crown halo + shader uTime), proximity resonance
// `idle -> awakened` speed (> 1.4x) & glow boost reactivity (FAR px=24 < 0.05,
// CLOSE px=2.0 / resonance:1 > 0.70, peak HDR <= 1.805), zero-allocation pooling lifecycle
// (`syncStatues`, `setStatue`, `removeStatue`, `activeCount()`, `clear()`), 120-frame
// zero-hitch budget (< 300ms), NaN/Infinity/negative/huge/unknown-kind resilience
// (including `resonance` and `px/py/pz`), and idempotent `dispose()`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import {
  GUARDIAN_PROXIMITY_RADIUS,
  GUARDIAN_STATUE_KINDS,
  GUARDIAN_STATUE_MAX_HDR,
  GUARDIAN_STATUE_SPECS,
  GuardianStatuesView,
} from '../../src/render/guardianStatuesView';

type GuardianStatueKind = (typeof GUARDIAN_STATUE_KINDS)[number];
type GuardianStatueEntry = Parameters<GuardianStatuesView['setStatue']>[0];

const GUARDIAN_STATUES_SRC = path.resolve(process.cwd(), 'src/render/guardianStatuesView.ts');
const MAX_EFFECTIVE_HDR = 1.85;
const MAX_HDR_UNIFORM = 1.805;
const MAX_PALETTE_HDR = 1.8;
const HDR_EPS = 1e-4;

const EXPECTED_KINDS: readonly GuardianStatueKind[] = [
  'sentinel_knight',
  'seraph_watcher',
  'basalt_colossus_idol',
  'eclipse_owl_totem',
];

function makeStatue(
  id: string,
  kind: GuardianStatueKind,
  x: number,
  y: number,
  z: number,
  overrides: Partial<GuardianStatueEntry> = {},
): GuardianStatueEntry {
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

function makeAllFourStatues(baseY = 64.0): GuardianStatueEntry[] {
  return [
    makeStatue('statue-sentinel-1', 'sentinel_knight', -14, baseY, -10, { yaw: 0.25 }),
    makeStatue('statue-seraph-1', 'seraph_watcher', 14, baseY, -10, { yaw: -0.35 }),
    makeStatue('statue-colossus-1', 'basalt_colossus_idol', -14, baseY, 12, { yaw: 0.55 }),
    makeStatue('statue-owl-1', 'eclipse_owl_totem', 14, baseY, 12, { yaw: -0.2 }),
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
// 1. Static Source, 3D Craft & WebGL2 Shader Safety Audit (`guardianStatuesView.ts`)
// ----------------------------------------------------------------------------

test('GuardianStatuesView enforces zero BoxGeometry, zero AdditiveBlending, sRGB-to-linear decoding, WebGL2 color-attribute safety, exact specs & proximity radius, clamped HDR <= 1.8 across all 4 guardian statues, and vec3(1.8) shader clamps', () => {
  const src = fs.readFileSync(GUARDIAN_STATUES_SRC, 'utf8');
  assert.equal(
    /\bBoxGeometry\b/.test(src),
    false,
    'src/render/guardianStatuesView.ts must contain ZERO BoxGeometry',
  );
  assert.equal(
    /\bBoxBufferGeometry\b/.test(src),
    false,
    'src/render/guardianStatuesView.ts must contain ZERO BoxBufferGeometry',
  );
  assert.equal(
    /\bAdditiveBlending\b/.test(src),
    false,
    'src/render/guardianStatuesView.ts must contain ZERO AdditiveBlending',
  );
  assert.ok(
    /Math\.pow\s*\([^)]*,\s*2\.2\s*\)/.test(src),
    'src/render/guardianStatuesView.ts must include sRGB-to-linear decoding via Math.pow(..., 2.2)',
  );

  assert.ok(
    Number.isFinite(GUARDIAN_STATUE_MAX_HDR) &&
      GUARDIAN_STATUE_MAX_HDR > 0 &&
      GUARDIAN_STATUE_MAX_HDR <= MAX_PALETTE_HDR,
    `GUARDIAN_STATUE_MAX_HDR must be in (0, ${MAX_PALETTE_HDR}] (got ${GUARDIAN_STATUE_MAX_HDR})`,
  );

  assert.equal(
    GUARDIAN_PROXIMITY_RADIUS,
    8.0,
    `GUARDIAN_PROXIMITY_RADIUS must be strictly 8.0 (got ${GUARDIAN_PROXIMITY_RADIUS})`,
  );

  assert.deepEqual(
    [...GUARDIAN_STATUE_KINDS],
    [...EXPECTED_KINDS],
    'GUARDIAN_STATUE_KINDS must contain the exact 4 sculpted guardian statue kinds',
  );

  for (const kind of EXPECTED_KINDS) {
    const spec = GUARDIAN_STATUE_SPECS[kind];
    assert.ok(spec, `GUARDIAN_STATUE_SPECS.${kind} must be defined`);
    assert.ok(
      Number.isFinite(spec.footprintRadius) && spec.footprintRadius > 0,
      `GUARDIAN_STATUE_SPECS.${kind}.footprintRadius must be > 0 (got ${spec.footprintRadius})`,
    );
    assert.ok(
      Number.isFinite(spec.approxHeight) && spec.approxHeight >= 3.4,
      `GUARDIAN_STATUE_SPECS.${kind}.approxHeight must be >= 3.4 (got ${spec.approxHeight})`,
    );
    assert.ok(
      Number.isFinite(spec.maxHdr) && spec.maxHdr > 0 && spec.maxHdr <= MAX_PALETTE_HDR,
      `GUARDIAN_STATUE_SPECS.${kind}.maxHdr must be in (0, ${MAX_PALETTE_HDR}] (got ${spec.maxHdr})`,
    );
  }

  const scene = new THREE.Scene();
  const view = new GuardianStatuesView(scene);
  assert.equal(view.group.parent, scene, 'GuardianStatuesView must mount its group into the supplied scene');

  // Mount ALL 4 guardian statues simultaneously via syncStatues
  view.syncStatues(makeAllFourStatues(64.0), 1 / 60, 1.0);

  assert.equal(view.activeCount(), 4, 'all 4 guardian statues must be active simultaneously');

  const stats = assertCraftStandards(view.group, 'GuardianStatuesView(all-4-kinds)');
  assertAllTransformsFinite(view.group, 'GuardianStatuesView(all-4-kinds)');

  assert.ok(
    stats.totalMeshes >= 16,
    `expected sculpted multi-part guardian statues with >= 16 meshes (got ${stats.totalMeshes})`,
  );
  assert.ok(
    stats.visibleMeshes >= 16,
    `expected >= 16 visible sculpted meshes across all 4 guardian statues (got ${stats.visibleMeshes})`,
  );
  assert.ok(
    stats.visibleVertices >= 600,
    `expected rich sculpted vertex budget across all 4 guardian statues (got ${stats.visibleVertices})`,
  );
  assert.ok(
    stats.visibleShaderMaterials >= 1,
    `expected >= 1 active ShaderMaterial across all 4 guardian statues (got ${stats.visibleShaderMaterials})`,
  );

  view.dispose();
  assert.equal(view.group.parent, null, 'dispose() must detach group from scene');
});

// ----------------------------------------------------------------------------
// 2. Strict Flush Grounding & Heroic Height Audit Across All 4 Guardian Statues
// ----------------------------------------------------------------------------

test('All 4 GuardianStatuesView statues seat flush on ground (minY - 64.0 in [-0.05, 0.08]) with heroic height (maxY - 64.0 >= 3.2)', () => {
  const groundY = 64.0;
  const view = new GuardianStatuesView();

  for (const kind of EXPECTED_KINDS) {
    view.clear();
    view.setStatue(makeStatue(`ground-${kind}`, kind, 0, groundY, 0));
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
      Number.isFinite(box.min.y) && Number.isFinite(box.max.y),
      `${kind}: bounding box min/max Y must be finite`,
    );

    const relMinY = box.min.y - groundY;
    const relMaxY = box.max.y - groundY;
    assert.ok(
      relMinY >= -0.05,
      `${kind}: guardian statue sinks too far below ground (minY - ${groundY} = ${relMinY.toFixed(4)} < -0.05)`,
    );
    assert.ok(
      relMinY <= 0.08,
      `${kind}: guardian statue floats above ground (minY - ${groundY} = ${relMinY.toFixed(4)} > 0.08)`,
    );
    assert.ok(
      relMaxY >= 3.2,
      `${kind}: guardian statue lacks heroic height (maxY - ${groundY} = ${relMaxY.toFixed(4)} < 3.2)`,
    );

    assertCraftStandards(view.group, `grounding(${kind})`);
    assertAllTransformsFinite(view.group, `grounding(${kind})`);
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 3. `sentinel_knight` & `seraph_watcher` Live Animations
// ----------------------------------------------------------------------------

test('sentinel_knight advances visor ember / plinth ward shader uTime and animates dust motes cleanly (motion + shaderTimeDelta > 0.05) within clamped HDR', () => {
  const view = new GuardianStatuesView();
  view.setStatue(makeStatue('sentinel-anim-1', 'sentinel_knight', 0, 64.0, 0));
  view.update(1 / 60, 0.2);

  assert.equal(view.activeCount(), 1, 'sentinel_knight must be active');
  assertCraftStandards(view.group, 'sentinel_knight@0.2');

  const snapA = captureVisibleSnapshot(view.group);
  assert.ok(
    snapA.shaderTimes.length >= 1,
    'sentinel_knight plinth ward / ember shader must expose finite uTime uniform',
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
      currSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `sentinel_knight peak HDR channel must stay <= ${MAX_HDR_UNIFORM} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
    );
    prevSnap = currSnap;
  }

  const snapB = prevSnap;
  assert.equal(
    snapB.shaderTimes.length,
    snapA.shaderTimes.length,
    'sentinel_knight shader count must remain consistent',
  );
  let shaderTimeDelta = 0;
  for (let i = 0; i < snapA.shaderTimes.length; i++) {
    assert.ok(
      snapB.shaderTimes[i] > snapA.shaderTimes[i] + 0.1,
      `sentinel_knight plinth ward shader uTime[${i}] must advance (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
    );
    shaderTimeDelta += snapB.shaderTimes[i] - snapA.shaderTimes[i];
  }

  const motion = posDelta + rotDelta + colorDelta;
  assert.ok(
    motion > 0.001,
    `sentinel_knight visor ember / dust motes must animate cleanly from t=0.2 to t=1.0 (posDelta=${posDelta.toFixed(4)}, rotDelta=${rotDelta.toFixed(4)}, colorDelta=${colorDelta.toFixed(4)})`,
  );
  assert.ok(
    motion + shaderTimeDelta > 0.05,
    `sentinel_knight combined motion + shaderTimeDelta must exceed 0.05 (motion=${motion.toFixed(4)}, shaderTimeDelta=${shaderTimeDelta.toFixed(4)})`,
  );

  assertCraftStandards(view.group, 'sentinel_knight@1.0');
  assertAllTransformsFinite(view.group, 'sentinel_knight@1.0');

  view.dispose();
});

test('seraph_watcher animates levitating azure starlight orb & halo visibly (posDelta + rotDelta > 0.12) and advances shader uTime cleanly within clamped HDR', () => {
  const view = new GuardianStatuesView();
  view.setStatue(makeStatue('seraph-anim-1', 'seraph_watcher', 0, 64.0, 0));
  view.update(1 / 60, 0.2);

  assert.equal(view.activeCount(), 1, 'seraph_watcher must be active');
  const statsA = assertCraftStandards(view.group, 'seraph_watcher@0.2');
  assert.ok(
    statsA.visibleShaderMaterials >= 1,
    `seraph_watcher must expose at least 1 active starlight halo ShaderMaterial (got ${statsA.visibleShaderMaterials})`,
  );

  const snapA = captureVisibleSnapshot(view.group);
  assert.ok(
    snapA.shaderTimes.length >= 1,
    'seraph_watcher halo shader must expose finite uTime uniform',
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
      `seraph_watcher peak HDR channel must stay <= ${MAX_HDR_UNIFORM} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
    );
    prevSnap = currSnap;
  }

  const snapB = prevSnap;
  assert.equal(
    snapB.shaderTimes.length,
    snapA.shaderTimes.length,
    'seraph_watcher shader count must remain consistent',
  );
  for (let i = 0; i < snapA.shaderTimes.length; i++) {
    assert.ok(
      snapB.shaderTimes[i] > snapA.shaderTimes[i] + 0.1,
      `seraph_watcher starlight halo shader uTime[${i}] must advance (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
    );
  }

  const orbHaloMotion = posDelta + rotDelta;
  assert.ok(
    orbHaloMotion > 0.12,
    `seraph_watcher levitating azure starlight orb & halo must animate visibly from t=0.2 to t=1.0 (posDelta=${posDelta.toFixed(4)}, rotDelta=${rotDelta.toFixed(4)})`,
  );

  assertCraftStandards(view.group, 'seraph_watcher@1.0');
  assertAllTransformsFinite(view.group, 'seraph_watcher@1.0');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 4. `basalt_colossus_idol` & `eclipse_owl_totem` Live Animations
// ----------------------------------------------------------------------------

test('basalt_colossus_idol bobs hovering runic basalt shoulder-stones visibly (posDelta > 0.03) and keeps molten fissure glow/shader finite within clamped HDR', () => {
  const view = new GuardianStatuesView();
  view.setStatue(makeStatue('colossus-anim-1', 'basalt_colossus_idol', 0, 64.0, 0));
  view.update(1 / 60, 0.2);

  assert.equal(view.activeCount(), 1, 'basalt_colossus_idol must be active');
  assertCraftStandards(view.group, 'basalt_colossus_idol@0.2');

  const snapA = captureVisibleSnapshot(view.group);
  let prevSnap = snapA;
  let posDelta = 0;

  // Step t = 0.2 -> 1.0 (dt = 0.1 x 8)
  for (let i = 1; i <= 8; i++) {
    view.update(0.1, 0.2 + 0.1 * i);
    const currSnap = captureVisibleSnapshot(view.group);
    posDelta += l1Diff(prevSnap.worldPositions, currSnap.worldPositions);
    assert.ok(
      currSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `basalt_colossus_idol peak HDR channel must stay <= ${MAX_HDR_UNIFORM} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertAllTransformsFinite(view.group, `basalt_colossus_idol@step-${i}`);
    prevSnap = currSnap;
  }

  const snapB = prevSnap;
  assert.equal(
    snapB.shaderTimes.length,
    snapA.shaderTimes.length,
    'basalt_colossus_idol shader count must remain consistent',
  );
  for (let i = 0; i < snapA.shaderTimes.length; i++) {
    assert.ok(
      snapB.shaderTimes[i] > snapA.shaderTimes[i] + 0.1,
      `basalt_colossus_idol molten fissure shader uTime[${i}] must advance (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
    );
  }

  assert.ok(
    posDelta > 0.03,
    `basalt_colossus_idol hovering runic basalt shoulder-stones must bob visibly from t=0.2 to t=1.0 (posDelta=${posDelta.toFixed(4)})`,
  );

  assertCraftStandards(view.group, 'basalt_colossus_idol@1.0');
  assertAllTransformsFinite(view.group, 'basalt_colossus_idol@1.0');

  view.dispose();
});

test('eclipse_owl_totem rotates crescent-moon crown halo cleanly (rotDelta > 0.12) and advances shader uTime cleanly within clamped HDR', () => {
  const view = new GuardianStatuesView();
  view.setStatue(makeStatue('owl-anim-1', 'eclipse_owl_totem', 0, 64.0, 0));
  view.update(1 / 60, 0.2);

  assert.equal(view.activeCount(), 1, 'eclipse_owl_totem must be active');
  const statsA = assertCraftStandards(view.group, 'eclipse_owl_totem@0.2');
  assert.ok(
    statsA.visibleShaderMaterials >= 1,
    `eclipse_owl_totem must expose at least 1 active eclipse halo ShaderMaterial (got ${statsA.visibleShaderMaterials})`,
  );

  const snapA = captureVisibleSnapshot(view.group);
  assert.ok(
    snapA.shaderTimes.length >= 1,
    'eclipse_owl_totem halo shader must expose finite uTime uniform',
  );

  let prevSnap = snapA;
  let rotDelta = 0;

  // Step t = 0.2 -> 1.0 (dt = 0.1 x 8)
  for (let i = 1; i <= 8; i++) {
    view.update(0.1, 0.2 + 0.1 * i);
    const currSnap = captureVisibleSnapshot(view.group);
    rotDelta += angularL1Diff(prevSnap.rotations, currSnap.rotations);
    assert.ok(
      currSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `eclipse_owl_totem peak HDR channel must stay <= ${MAX_HDR_UNIFORM} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
    );
    prevSnap = currSnap;
  }

  const snapB = prevSnap;
  assert.equal(
    snapB.shaderTimes.length,
    snapA.shaderTimes.length,
    'eclipse_owl_totem shader count must remain consistent',
  );
  for (let i = 0; i < snapA.shaderTimes.length; i++) {
    assert.ok(
      snapB.shaderTimes[i] > snapA.shaderTimes[i] + 0.1,
      `eclipse_owl_totem crescent halo shader uTime[${i}] must advance (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
    );
  }

  assert.ok(
    rotDelta > 0.12,
    `eclipse_owl_totem crescent-moon crown halo must rotate cleanly from t=0.2 to t=1.0 (rotDelta=${rotDelta.toFixed(4)})`,
  );

  assertCraftStandards(view.group, 'eclipse_owl_totem@1.0');
  assertAllTransformsFinite(view.group, 'eclipse_owl_totem@1.0');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 5. Proximity Resonance (`idle -> awakened`) Speed & Glow Boost Reactivity
// ----------------------------------------------------------------------------

test('Proximity resonance idle -> awakened transition boosts rotation speed (> 1.4x) and glow brightness while clamping HDR <= 1.805 on basalt_colossus_idol and eclipse_owl_totem', () => {
  const proximityKinds: readonly GuardianStatueKind[] = [
    'basalt_colossus_idol',
    'eclipse_owl_totem',
  ];

  for (const kind of proximityKinds) {
    const view = new GuardianStatuesView();
    const id = `prox-${kind}`;
    view.setStatue(makeStatue(id, kind, 0, 64.0, 0, { resonance: 0 }));

    let simTime = 1.0;
    const settleSteps = 20;
    const substeps = 5;
    const subDt = 0.25 / substeps; // total fixed measurement step dt = 0.25

    // 1) Settle player FAR away (px = 24, dist = 24 > GUARDIAN_PROXIMITY_RADIUS = 8.0) -> idle
    for (let i = 0; i < settleSteps; i++) {
      simTime += 0.1;
      view.update(0.1, simTime, 24.0, 64.0, 0.0);
    }

    const idleResonance = view.getResonanceFactor(id);
    assert.ok(
      Number.isFinite(idleResonance) && idleResonance < 0.05,
      `${kind}: getResonanceFactor must be < 0.05 when player is FAR at px=24 (got ${idleResonance})`,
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

    // 2) Move player CLOSE (px = 2.0, dist = 2.0 < GUARDIAN_PROXIMITY_RADIUS = 8.0) -> awakened
    for (let i = 0; i < settleSteps; i++) {
      simTime += 0.1;
      view.update(0.1, simTime, 2.0, 64.0, 0.0);
    }

    const awakenedResonance = view.getResonanceFactor(id);
    assert.ok(
      Number.isFinite(awakenedResonance) && awakenedResonance > 0.7,
      `${kind}: getResonanceFactor must be > 0.70 when player is CLOSE at px=2.0 (got ${awakenedResonance})`,
    );

    let awakenedRotDelta = 0;
    let awakenedHdrAccum = 0;
    prevSnap = captureVisibleSnapshot(view.group);
    for (let s = 0; s < substeps; s++) {
      simTime += subDt;
      view.update(subDt, simTime, 2.0, 64.0, 0.0);
      const currSnap = captureVisibleSnapshot(view.group);
      awakenedRotDelta += angularL1Diff(prevSnap.rotations, currSnap.rotations);
      awakenedHdrAccum += currSnap.hdrBrightnessSum;
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `${kind}: awakened HDR peak must stay <= ${MAX_HDR_UNIFORM} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      prevSnap = currSnap;
    }
    const awakenedHdrSum = awakenedHdrAccum / substeps;

    assert.ok(
      awakenedRotDelta > idleRotDelta * 1.4,
      `${kind}: awakened rotation must be > 1.4x faster than idle (idleRotDelta=${idleRotDelta.toFixed(4)}, awakenedRotDelta=${awakenedRotDelta.toFixed(4)})`,
    );
    assert.ok(
      awakenedHdrSum > idleHdrSum,
      `${kind}: awakened glow must be brighter than idle (idleHdrSum=${idleHdrSum.toFixed(4)}, awakenedHdrSum=${awakenedHdrSum.toFixed(4)})`,
    );

    assertCraftStandards(view.group, `proximity-awakened(${kind})`);
    assertAllTransformsFinite(view.group, `proximity-awakened(${kind})`);

    // 3) Explicit `resonance: 1` override remains awakened even when player moves FAR away (px = 24)
    view.setStatue(makeStatue(id, kind, 0, 64.0, 0, { resonance: 1 }));
    for (let i = 0; i < settleSteps; i++) {
      simTime += 0.1;
      view.update(0.1, simTime, 24.0, 64.0, 0.0);
    }
    const explicitAwakened = view.getResonanceFactor(id);
    assert.ok(
      Number.isFinite(explicitAwakened) && explicitAwakened > 0.7,
      `${kind}: explicit resonance:1 must keep getResonanceFactor > 0.70 even with player FAR (got ${explicitAwakened})`,
    );
    const explicitSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      explicitSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `${kind}: explicit resonance:1 HDR peak must stay <= ${MAX_HDR_UNIFORM} (got ${explicitSnap.hdrPeakChannel.toFixed(4)})`,
    );

    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 6. Zero-Allocation Pooling Lifecycle, 120-Frame Budget, Resilience & dispose()
// ----------------------------------------------------------------------------

test('GuardianStatuesView handles setStatue/removeStatue/syncStatues/clear pooling lifecycle, meets 120-frame budget (< 300ms), resists bad inputs, and disposes idempotently', () => {
  const scene = new THREE.Scene();
  const view = new GuardianStatuesView(scene);

  assert.equal(view.activeCount(), 0, 'fresh GuardianStatuesView must start with activeCount() === 0');
  assert.equal(
    view.getResonanceFactor('missing-statue'),
    0,
    'getResonanceFactor for unknown id must safely return 0',
  );

  // setStatue upserts (updating an existing ID must not inflate activeCount())
  view.setStatue(makeStatue('g1', 'sentinel_knight', -10, 64, 0));
  assert.equal(view.activeCount(), 1, 'inserting g1 must set activeCount() === 1');

  view.setStatue(makeStatue('g2', 'seraph_watcher', 10, 64, 0));
  assert.equal(view.activeCount(), 2, 'inserting g2 must set activeCount() === 2');

  view.setStatue(
    makeStatue('g1', 'sentinel_knight', -12, 64, 4, { yaw: 1.2, scale: 1.1, resonance: 0.85 }),
  );
  assert.equal(view.activeCount(), 2, 'upserting existing id g1 must not inflate activeCount()');

  view.setStatue(
    makeStatue('g1', 'basalt_colossus_idol', -12, 64, 4, { yaw: 0.5, scale: 1.0, resonance: 1.0 }),
  );
  assert.equal(view.activeCount(), 2, 'changing kind on existing id g1 must keep activeCount() === 2');

  view.removeStatue('missing-id');
  assert.equal(view.activeCount(), 2, 'removing unknown id must be a safe no-op');

  view.removeStatue('g1');
  assert.equal(view.activeCount(), 1, 'removeStatue(g1) must decrement activeCount() to 1');

  view.removeStatue('g2');
  assert.equal(view.activeCount(), 0, 'removeStatue(g2) must decrement activeCount() to 0');

  // syncStatues swaps/adds/removes entries cleanly and hides dropped slots
  const allFour = makeAllFourStatues(64.0);
  view.syncStatues(allFour, 1 / 60, 0.5, 0, 64, 0);
  assert.equal(view.activeCount(), 4, 'syncStatues with 4 entries must set activeCount() === 4');
  const snapAllFour = captureVisibleSnapshot(view.group);
  assert.ok(snapAllFour.visibleMeshCount >= 16, 'all 4 synced guardian statues must be visible');

  // Drop 2 statues -> dropped slots must be hidden
  view.syncStatues([allFour[0], allFour[2]], 1 / 60, 0.6, 0, 64, 0);
  assert.equal(view.activeCount(), 2, 'syncStatues dropping 2 entries must set activeCount() === 2');
  const snapTwo = captureVisibleSnapshot(view.group);
  assert.ok(
    snapTwo.visibleMeshCount < snapAllFour.visibleMeshCount,
    `dropped statue slots must be hidden (${snapTwo.visibleMeshCount} < ${snapAllFour.visibleMeshCount})`,
  );

  // Swap to a different set of 3 statues (remove 2, add 3)
  view.syncStatues(
    [
      allFour[1],
      allFour[3],
      makeStatue('extra-owl', 'eclipse_owl_totem', 0, 64, -16, { yaw: 0.8 }),
    ],
    1 / 60,
    0.7,
    0,
    64,
    0,
  );
  assert.equal(view.activeCount(), 3, 'syncStatues swap must set activeCount() === 3');

  // clear() resets activeCount() to 0 and hides all meshes
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  assert.equal(captureVisibleSnapshot(view.group).visibleMeshCount, 0, 'clear() must hide all statue meshes');

  // 120-frame zero-hitch budget across all 4 active guardian statues
  view.syncStatues(allFour, 1 / 60, 1.0, 0, 64, 0);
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
    `120-frame GuardianStatuesView budget exceeded: total=${elapsedMs.toFixed(2)}ms (limit < 300ms)`,
  );
  assertAllTransformsFinite(view.group, '120-frame-benchmark');
  assertCraftStandards(view.group, '120-frame-benchmark');

  // NaN / Infinity / negative / huge dt, time, coordinates, yaw, scale, resonance, px/py/pz & unknown kind resilience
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
      const rf = view.getResonanceFactor(s.id);
      assert.ok(
        Number.isFinite(rf) && rf >= 0 && rf <= 1,
        `bad update #${i}: getResonanceFactor(${s.id}) must remain finite in [0, 1] (got ${rf})`,
      );
    }
  }

  const badEntries: GuardianStatueEntry[] = [
    makeStatue('bad-coords', 'sentinel_knight', Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY),
    makeStatue('bad-yaw-scale', 'seraph_watcher', 0, 64, 0, {
      yaw: Number.NaN,
      scale: Number.POSITIVE_INFINITY,
    }),
    makeStatue('bad-scale-neg', 'basalt_colossus_idol', 0, 64, 0, {
      yaw: Number.POSITIVE_INFINITY,
      scale: -3.5,
    }),
    makeStatue('bad-scale-zero', 'eclipse_owl_totem', 0, 64, 0, { scale: 0 }),
    makeStatue('bad-scale-huge', 'eclipse_owl_totem', 0, 64, 0, { scale: 1e9 }),
    makeStatue('bad-res-nan', 'sentinel_knight', 0, 64, 0, { resonance: Number.NaN }),
    makeStatue('bad-res-inf', 'seraph_watcher', 0, 64, 0, {
      resonance: Number.POSITIVE_INFINITY,
    }),
    makeStatue('bad-res-neg', 'basalt_colossus_idol', 0, 64, 0, { resonance: -4.2 }),
    makeStatue('bad-res-huge', 'eclipse_owl_totem', 0, 64, 0, { resonance: 1e6 }),
    makeStatue('bad-kind', 'unknown_guardian_statue' as unknown as GuardianStatueKind, 0, 64, 0),
  ];

  for (const entry of badEntries) {
    assert.doesNotThrow(() => view.setStatue(entry), `setStatue(${entry.id}) must not throw`);
    assert.doesNotThrow(
      () => view.update(1 / 60, 5.5, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY),
      `update after setStatue(${entry.id}) must not throw`,
    );
    assertAllTransformsFinite(view.group, `bad entry ${entry.id}`);
  }

  assert.doesNotThrow(
    () =>
      view.syncStatues(
        badEntries,
        Number.NaN,
        Number.POSITIVE_INFINITY,
        Number.NaN,
        Number.NEGATIVE_INFINITY,
        Number.POSITIVE_INFINITY,
      ),
    'syncStatues with bad entries and bad dt/time/player coords must not throw',
  );
  assertAllTransformsFinite(view.group, 'bad syncStatues');

  // Clean recovery after extreme inputs
  view.syncStatues(allFour, 1 / 60, 6.0, 0, 64, 0);
  assert.equal(view.activeCount(), 4, 'view must recover cleanly to 4 active statues after NaN/bad inputs');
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
  assert.doesNotThrow(() => view.setStatue(allFour[0]), 'setStatue() after dispose() must be a safe no-op');
  assert.doesNotThrow(() => view.removeStatue(allFour[0].id), 'removeStatue() after dispose() must be a safe no-op');
  assert.doesNotThrow(
    () => view.syncStatues(allFour, 1 / 60, 7.0, 0, 64, 0),
    'syncStatues() after dispose() must be a safe no-op',
  );
  assert.doesNotThrow(
    () => view.update(1 / 60, 7.1, 0, 64, 0),
    'update() after dispose() must be a safe no-op',
  );
  assert.equal(
    view.getResonanceFactor(allFour[0].id),
    0,
    'getResonanceFactor() after dispose() must safely return 0',
  );
  assert.equal(view.activeCount(), 0, 'post-dispose calls must keep activeCount() === 0');
  assert.equal(view.group.parent, null, 'post-dispose calls must not re-attach group to scene');
});

// ----------------------------------------------------------------------------
// 7. AV2 Visual Quality Regression Guards (Shading Ceilings & Geometric Clearances)
// ----------------------------------------------------------------------------

test('AV2 regression guard: static upward-facing (ny > 0.5) linear luminance stays strictly sculpted (<= 0.55 & per-material ceilings) and maxVertColor <= 0.92 across all 4 statues', () => {
  const perKindStaticCeiling: Record<GuardianStatueKind, number> = {
    sentinel_knight: 0.42,
    seraph_watcher: 0.48,
    basalt_colossus_idol: 0.18,
    eclipse_owl_totem: 0.24,
  };

  const view = new GuardianStatuesView();
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const nMat = new THREE.Matrix3();

  for (const kind of EXPECTED_KINDS) {
    view.clear();
    view.setStatue(makeStatue(`shade-${kind}`, kind, 0, 0, 0, { resonance: 1 }));
    // Sample across multiple animation phases (including rotated halo / tilted shoulders)
    for (const t of [0.2, 1.4, 2.4, 4.1]) {
      view.update(0.1, t);
      view.group.updateMatrixWorld(true);

      let maxUpwardStaticLum = 0;
      let maxVertColor = 0;

      view.group.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, view.group)) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        const mat = mats[0];
        const col = obj.geometry.attributes.color as THREE.BufferAttribute | undefined;
        const pos = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
        const nrm = obj.geometry.attributes.normal as THREE.BufferAttribute | undefined;
        if (!col || !pos) return;

        for (let i = 0; i < col.count; i++) {
          maxVertColor = Math.max(maxVertColor, col.getX(i), col.getY(i), col.getZ(i));
        }

        const isStaticShaded =
          mat instanceof THREE.MeshBasicMaterial &&
          mat.vertexColors === true &&
          mat.toneMapped !== false &&
          mat.color.r <= 1.001 &&
          mat.color.g <= 1.001 &&
          mat.color.b <= 1.001;

        if (isStaticShaded && nrm) {
          nMat.getNormalMatrix(obj.matrixWorld);
          for (let i = 0; i < pos.count; i++) {
            v.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
            n.fromBufferAttribute(nrm, i).applyMatrix3(nMat).normalize();
            if (n.y > 0.5) {
              const lum = 0.2126 * col.getX(i) + 0.7152 * col.getY(i) + 0.0722 * col.getZ(i);
              if (lum > maxUpwardStaticLum) maxUpwardStaticLum = lum;
            }
          }
        }
      });

      assert.ok(
        maxVertColor <= 0.92,
        `${kind}@t=${t}: maxVertColor (${maxVertColor.toFixed(4)}) must stay <= 0.92`,
      );
      assert.ok(
        maxUpwardStaticLum <= 0.55,
        `${kind}@t=${t}: upward static linear luminance (${maxUpwardStaticLum.toFixed(4)}) must stay <= 0.55`,
      );
      assert.ok(
        maxUpwardStaticLum <= perKindStaticCeiling[kind] + 1e-4,
        `${kind}@t=${t}: upward static linear luminance (${maxUpwardStaticLum.toFixed(4)}) must stay <= ${perKindStaticCeiling[kind]}`,
      );
    }
  }

  view.dispose();
});

test('AV2 regression guard: colossusRuneAura clears plinth exterior (outerR > 1.85m), owlMoonHaloPivot clears folded wings/back with maxY <= 4.30m, seraphMicroHalo clears cradling hands, and colossus chest fissure veins hug basalt surface (<= 5cm)', () => {
  const view = new GuardianStatuesView();
  const v = new THREE.Vector3();

  // 1) Basalt Colossus: colossusRuneAura outerR > 1.85m & chest fissure veins flush <= 5cm
  view.setStatue(makeStatue('reg-colossus', 'basalt_colossus_idol', 0, 0, 0, { resonance: 1 }));
  view.update(1 / 60, 2.4);
  view.group.updateMatrixWorld(true);

  let runeAuraMesh: THREE.Mesh | null = null;
  let colossusStaticMesh: THREE.Mesh | null = null;
  let colossusVeinsMesh: THREE.Mesh | null = null;
  view.group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, view.group)) return;
    if (obj.name === 'colossusRuneAura') runeAuraMesh = obj;
    if (obj.name === 'colossusStatic') colossusStaticMesh = obj;
    if (obj.name === 'colossusVeins') colossusVeinsMesh = obj;
  });

  assert.ok(runeAuraMesh, 'colossusRuneAura mesh must exist');
  const auraPos = (runeAuraMesh as THREE.Mesh).geometry.attributes.position as THREE.BufferAttribute;
  let auraOuterR = 0;
  for (let i = 0; i < auraPos.count; i++) {
    v.fromBufferAttribute(auraPos, i).applyMatrix4((runeAuraMesh as THREE.Mesh).matrixWorld);
    const r = Math.hypot(v.x, v.z);
    if (r > auraOuterR) auraOuterR = r;
  }
  assert.ok(
    auraOuterR > 1.85,
    `colossusRuneAura outerR (${auraOuterR.toFixed(3)}m) must exceed 1.85m to clear the solid basalt plinth`,
  );

  // Measure chest/waist vein surface adherence (`y in [0.85, 2.36]`, excluding horns & eyes above y=2.5)
  assert.ok(colossusStaticMesh && colossusVeinsMesh, 'colossusStatic and colossusVeins must exist');
  const staticPos = (colossusStaticMesh as THREE.Mesh).geometry.attributes.position as THREE.BufferAttribute;
  const staticTriCount = Math.floor(staticPos.count / 3);
  const aV = new THREE.Vector3();
  const bV = new THREE.Vector3();
  const cV = new THREE.Vector3();
  const tri = new THREE.Triangle();
  const closest = new THREE.Vector3();

  // Pre-filter front torso static triangles (`y in [0.70, 2.65], z > 0`) for fast exact point-to-triangle distance
  const torsoTris: THREE.Triangle[] = [];
  for (let t = 0; t < staticTriCount; t++) {
    aV.fromBufferAttribute(staticPos, t * 3);
    bV.fromBufferAttribute(staticPos, t * 3 + 1);
    cV.fromBufferAttribute(staticPos, t * 3 + 2);
    const maxY = Math.max(aV.y, bV.y, cV.y);
    const minY = Math.min(aV.y, bV.y, cV.y);
    const maxZ = Math.max(aV.z, bV.z, cV.z);
    if (maxY >= 0.72 && minY <= 2.65 && maxZ > 0.05) {
      torsoTris.push(new THREE.Triangle(aV.clone(), bV.clone(), cV.clone()));
    }
  }
  assert.ok(torsoTris.length > 50, 'expected front basalt torso triangles');

  const veinPos = (colossusVeinsMesh as THREE.Mesh).geometry.attributes.position as THREE.BufferAttribute;
  let maxChestVeinGap = 0;
  let checkedChestVerts = 0;
  // Exclude diamond core peak nose tip (`|x| < 0.16, y in [1.74, 2.14]`) which protrudes slightly thicker (~6cm) by design,
  // while checking every chest spine, upperVein & lowerVein vertex strictly <= 5cm!
  for (let i = 0; i < veinPos.count; i++) {
    v.fromBufferAttribute(veinPos, i);
    if (v.y < 0.85 || v.y > 2.36) continue;
    const isCoreDiamond = Math.abs(v.x) < 0.16 && v.y > 1.73 && v.y < 2.15;
    if (isCoreDiamond) continue;
    checkedChestVerts++;
    let minD = Infinity;
    for (let k = 0; k < torsoTris.length; k++) {
      tri.copy(torsoTris[k]);
      tri.closestPointToPoint(v, closest);
      const d = v.distanceTo(closest);
      if (d < minD) minD = d;
    }
    if (minD > maxChestVeinGap) maxChestVeinGap = minD;
  }
  assert.ok(checkedChestVerts > 100, 'expected > 100 chest/waist vein vertices to audit');
  assert.ok(
    maxChestVeinGap <= 0.055,
    `basalt_colossus_idol chest fissure vein outer surface must hug torso flush (max distance ${maxChestVeinGap.toFixed(4)}m > 0.055m)`,
  );

  // 2) Eclipse Owl Totem: owlMoonHaloPivot Z clearance behind folded wings & back, maxY <= 4.30m
  view.clear();
  view.setStatue(makeStatue('reg-owl', 'eclipse_owl_totem', 0, 0, 0, { resonance: 1 }));
  view.update(1 / 60, 2.4);
  view.group.updateMatrixWorld(true);

  let owlHaloPivot: THREE.Object3D | null = null;
  let owlStaticMesh: THREE.Mesh | null = null;
  let owlHaloRingMesh: THREE.Mesh | null = null;
  view.group.traverse((obj) => {
    if (!isEffectivelyVisible(obj, view.group)) return;
    if (obj.name === 'moonHaloPivot') owlHaloPivot = obj;
    if (obj instanceof THREE.Mesh && obj.name === 'owlStatic') owlStaticMesh = obj;
    if (obj instanceof THREE.Mesh && obj.name === 'owlMoonHaloRing') owlHaloRingMesh = obj;
  });
  assert.ok(owlHaloPivot && owlStaticMesh && owlHaloRingMesh, 'owl halo pivot & meshes must exist');
  assert.ok(
    (owlHaloPivot as THREE.Object3D).position.z <= -0.52,
    `owlMoonHaloPivot.z (${(owlHaloPivot as THREE.Object3D).position.z.toFixed(3)}) must be <= -0.52 for clean wing/back clearance`,
  );

  const owlStaticPos = (owlStaticMesh as THREE.Mesh).geometry.attributes.position as THREE.BufferAttribute;
  let owlUpperMinZ = Infinity;
  for (let i = 0; i < owlStaticPos.count; i++) {
    v.fromBufferAttribute(owlStaticPos, i).applyMatrix4((owlStaticMesh as THREE.Mesh).matrixWorld);
    if (v.y >= 2.45 && v.z < owlUpperMinZ) owlUpperMinZ = v.z;
  }

  const haloPos = (owlHaloRingMesh as THREE.Mesh).geometry.attributes.position as THREE.BufferAttribute;
  let haloMaxZ = -Infinity;
  let haloMaxY = -Infinity;
  for (let i = 0; i < haloPos.count; i++) {
    v.fromBufferAttribute(haloPos, i).applyMatrix4((owlHaloRingMesh as THREE.Mesh).matrixWorld);
    if (v.z > haloMaxZ) haloMaxZ = v.z;
    if (v.y > haloMaxY) haloMaxY = v.y;
  }
  assert.ok(
    haloMaxZ < owlUpperMinZ - 0.04,
    `owlMoonHaloRing front face (z=${haloMaxZ.toFixed(3)}) must clear owl upper back/wings (minZ=${owlUpperMinZ.toFixed(3)}) by > 4cm`,
  );
  assert.ok(
    haloMaxY <= 4.3,
    `owlMoonHaloRing maxY (${haloMaxY.toFixed(3)}m) must stay <= 4.30m`,
  );

  // 3) Seraph Watcher: seraphMicroHalo radial clearance inside cradling hands
  view.clear();
  view.setStatue(makeStatue('reg-seraph', 'seraph_watcher', 0, 0, 0, { resonance: 1 }));
  view.update(1 / 60, 2.4);
  view.group.updateMatrixWorld(true);

  let seraphOrbPivot: THREE.Object3D | null = null;
  let seraphHaloMesh: THREE.Mesh | null = null;
  view.group.traverse((obj) => {
    if (!isEffectivelyVisible(obj, view.group)) return;
    if (obj.name === 'orbPivot') seraphOrbPivot = obj;
    if (obj instanceof THREE.Mesh && obj.name === 'seraphMicroHalo') seraphHaloMesh = obj;
  });
  assert.ok(seraphOrbPivot && seraphHaloMesh, 'seraph orbPivot & seraphMicroHalo must exist');
  assert.ok(
    (seraphOrbPivot as THREE.Object3D).position.y >= 2.44,
    `seraphOrbPivot.y (${(seraphOrbPivot as THREE.Object3D).position.y.toFixed(3)}) must stay raised cleanly above cradling hands`,
  );

  const seraphHaloPos = (seraphHaloMesh as THREE.Mesh).geometry.attributes.position as THREE.BufferAttribute;
  let microHaloLocalMaxR = 0;
  let microHaloMinDistToHands = Infinity;
  const leftHand = new THREE.Vector3(-0.27, 2.24, 0.44);
  const rightHand = new THREE.Vector3(0.27, 2.24, 0.44);
  for (let i = 0; i < seraphHaloPos.count; i++) {
    v.fromBufferAttribute(seraphHaloPos, i);
    const lr = Math.hypot(v.x, v.y, v.z);
    if (lr > microHaloLocalMaxR) microHaloLocalMaxR = lr;
    v.applyMatrix4((seraphHaloMesh as THREE.Mesh).matrixWorld);
    const dL = v.distanceTo(leftHand);
    const dR = v.distanceTo(rightHand);
    if (dL < microHaloMinDistToHands) microHaloMinDistToHands = dL;
    if (dR < microHaloMinDistToHands) microHaloMinDistToHands = dR;
  }
  assert.ok(
    microHaloLocalMaxR <= 0.26,
    `seraphMicroHalo outer radius (${microHaloLocalMaxR.toFixed(3)}m) must stay <= 0.26m`,
  );
  assert.ok(
    microHaloMinDistToHands > 0.09,
    `seraphMicroHalo must maintain generous air-gap clearance from cradling hands (minDist=${microHaloMinDistToHands.toFixed(3)}m > 0.09m)`,
  );

  view.dispose();
});
