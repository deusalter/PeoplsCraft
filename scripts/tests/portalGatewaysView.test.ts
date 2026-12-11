// Unit & Craft Audit tests for Sculpted 3D Monumental Dimensional Portal Gateways
// (`PortalGatewaysView`) — Milestone A19: verifies strict zero-BoxGeometry, zero-AdditiveBlending
// (NormalBlending only including every ShaderMaterial portal veil), sRGB-to-linear decoding
// (Math.pow(..., 2.2)), WebGL2 ShaderMaterial `color` attribute guard (`vertexColors === true`
// paired with matching `geometry.attributes.color`), clamped HDR (PORTAL_GATEWAY_MAX_HDR <= 1.8,
// effective vertexColor*materialColor <= 1.85, material colors, emissive*emissiveIntensity &
// shader Color uniforms <= 1.805, fragment shader vec3(1.8) + min/clamp), complete
// PORTAL_GATEWAY_SPECS metadata (`footprintRadius > 0`, `archwayWidth >= 1.8`,
// `archwayHeight >= 2.5`, `approxHeight >= 3.8`, `maxHdr <= 1.8`), matching finite
// positions/normals/vertexColors (>= 12 verts) across all 4 monumental dimensional gateways
// (`hollow_caldera_gate`, `skyrift_citadel_gate`, `crucible_trial_gate`, `nightlord_void_rift`),
// strict flush grounding (minY - 64.0 in [-0.05, 0.08] & towering height maxY - 64.0 >= 3.6),
// crimson-ember membrane & horned magma braziers (`uTime`, `posDelta + scaleDelta + rotDelta > 0.05`),
// counter-rotating astrolabe crests (`rotDelta > 0.15`), bobbing perimeter keystone shards
// (`posDelta > 0.04`) & starlight veil (`uTime`), battle-seal curtain (`uTime`) & swaying halberd
// standard tassels / battle-seal glow, orbiting sundered-stone fragments (`posDelta + rotDelta > 0.15`)
// & spatial rift veil (`uTime`), zero-allocation pooling lifecycle (`syncGateways`, `setGateway`,
// `removeGateway`, `activeCount()`, `clear()`), 120-frame zero-hitch budget (< 300ms),
// NaN/Infinity/negative/huge/unknown-kind resilience (including `activation`), and idempotent `dispose()`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import {
  PORTAL_GATEWAY_KINDS,
  PORTAL_GATEWAY_MAX_HDR,
  PORTAL_GATEWAY_SPECS,
  PortalGatewaysView,
} from '../../src/render/portalGatewaysView';

type PortalGatewayKind = (typeof PORTAL_GATEWAY_KINDS)[number];
type PortalGatewayEntry = Parameters<PortalGatewaysView['setGateway']>[0];

const PORTAL_GATEWAYS_SRC = path.resolve(process.cwd(), 'src/render/portalGatewaysView.ts');
const MAX_EFFECTIVE_HDR = 1.85;
const MAX_HDR_UNIFORM = 1.805;
const MAX_PALETTE_HDR = 1.8;
const HDR_EPS = 1e-4;

const EXPECTED_KINDS: readonly PortalGatewayKind[] = [
  'hollow_caldera_gate',
  'skyrift_citadel_gate',
  'crucible_trial_gate',
  'nightlord_void_rift',
];

function makeGateway(
  id: string,
  kind: PortalGatewayKind,
  x: number,
  y: number,
  z: number,
  overrides: Partial<PortalGatewayEntry> = {},
): PortalGatewayEntry {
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

function makeAllFourGateways(baseY = 64.0): PortalGatewayEntry[] {
  return [
    makeGateway('portal-hollow-caldera', 'hollow_caldera_gate', -14, baseY, -10, { yaw: 0.25 }),
    makeGateway('portal-skyrift-citadel', 'skyrift_citadel_gate', 14, baseY + 12, -10, { yaw: -0.35 }),
    makeGateway('portal-crucible-trial', 'crucible_trial_gate', -14, baseY, 12, { yaw: 0.55 }),
    makeGateway('portal-nightlord-rift', 'nightlord_void_rift', 14, baseY, 12, { yaw: -0.2 }),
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
        `${label}: every material (including ShaderMaterial portal veils) must use THREE.NormalBlending`,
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
// 1. Static Source, 3D Craft & WebGL2 Shader Safety Audit (`portalGatewaysView.ts`)
// ----------------------------------------------------------------------------

test('PortalGatewaysView enforces zero BoxGeometry, zero AdditiveBlending, sRGB-to-linear decoding, WebGL2 color-attribute safety, complete specs, clamped HDR <= 1.8 across all 4 gateways, and vec3(1.8) shader clamps', () => {
  const src = fs.readFileSync(PORTAL_GATEWAYS_SRC, 'utf8');
  assert.equal(
    /\bBoxGeometry\b/.test(src),
    false,
    'src/render/portalGatewaysView.ts must contain ZERO BoxGeometry',
  );
  assert.equal(
    /\bBoxBufferGeometry\b/.test(src),
    false,
    'src/render/portalGatewaysView.ts must contain ZERO BoxBufferGeometry',
  );
  assert.equal(
    /\bAdditiveBlending\b/.test(src),
    false,
    'src/render/portalGatewaysView.ts must contain ZERO AdditiveBlending',
  );
  assert.ok(
    /Math\.pow\s*\([^)]*,\s*2\.2\s*\)/.test(src),
    'src/render/portalGatewaysView.ts must include sRGB-to-linear decoding via Math.pow(..., 2.2)',
  );

  assert.ok(
    Number.isFinite(PORTAL_GATEWAY_MAX_HDR) &&
      PORTAL_GATEWAY_MAX_HDR > 0 &&
      PORTAL_GATEWAY_MAX_HDR <= MAX_PALETTE_HDR,
    `PORTAL_GATEWAY_MAX_HDR must be in (0, ${MAX_PALETTE_HDR}] (got ${PORTAL_GATEWAY_MAX_HDR})`,
  );

  assert.deepEqual(
    [...PORTAL_GATEWAY_KINDS],
    [...EXPECTED_KINDS],
    'PORTAL_GATEWAY_KINDS must contain the exact 4 sculpted dimensional gateway kinds',
  );

  for (const kind of EXPECTED_KINDS) {
    const spec = PORTAL_GATEWAY_SPECS[kind];
    assert.ok(spec, `PORTAL_GATEWAY_SPECS.${kind} must be defined`);
    assert.ok(
      Number.isFinite(spec.footprintRadius) && spec.footprintRadius > 0,
      `PORTAL_GATEWAY_SPECS.${kind}.footprintRadius must be > 0 (got ${spec.footprintRadius})`,
    );
    assert.ok(
      Number.isFinite(spec.archwayWidth) && spec.archwayWidth >= 1.8,
      `PORTAL_GATEWAY_SPECS.${kind}.archwayWidth must be >= 1.8 (got ${spec.archwayWidth})`,
    );
    assert.ok(
      Number.isFinite(spec.archwayHeight) && spec.archwayHeight >= 2.5,
      `PORTAL_GATEWAY_SPECS.${kind}.archwayHeight must be >= 2.5 (got ${spec.archwayHeight})`,
    );
    assert.ok(
      Number.isFinite(spec.approxHeight) && spec.approxHeight >= 3.8,
      `PORTAL_GATEWAY_SPECS.${kind}.approxHeight must be >= 3.8 (got ${spec.approxHeight})`,
    );
    assert.ok(
      Number.isFinite(spec.maxHdr) && spec.maxHdr > 0 && spec.maxHdr <= MAX_PALETTE_HDR,
      `PORTAL_GATEWAY_SPECS.${kind}.maxHdr must be in (0, ${MAX_PALETTE_HDR}] (got ${spec.maxHdr})`,
    );
  }

  const scene = new THREE.Scene();
  const view = new PortalGatewaysView(scene);
  assert.equal(view.group.parent, scene, 'PortalGatewaysView must mount its group into the supplied scene');

  // Mount ALL 4 dimensional gateways simultaneously via syncGateways
  view.syncGateways(makeAllFourGateways(64.0), 1 / 60, 1.0);

  assert.equal(view.activeCount(), 4, 'all 4 dimensional gateways must be active simultaneously');

  const stats = assertCraftStandards(view.group, 'PortalGatewaysView(all-4-kinds)');
  assertAllTransformsFinite(view.group, 'PortalGatewaysView(all-4-kinds)');

  assert.ok(
    stats.totalMeshes >= 16,
    `expected sculpted multi-part portal gateways with >= 16 meshes (got ${stats.totalMeshes})`,
  );
  assert.ok(
    stats.visibleMeshes >= 16,
    `expected >= 16 visible sculpted meshes across all 4 gateways (got ${stats.visibleMeshes})`,
  );
  assert.ok(
    stats.visibleVertices >= 600,
    `expected rich sculpted vertex budget across all 4 gateways (got ${stats.visibleVertices})`,
  );
  assert.ok(
    stats.visibleShaderMaterials >= 4,
    `expected >= 4 active ShaderMaterial portal veils across all 4 gateways (got ${stats.visibleShaderMaterials})`,
  );

  view.dispose();
  assert.equal(view.group.parent, null, 'dispose() must detach group from scene');
});

// ----------------------------------------------------------------------------
// 2. Strict Flush Grounding & Monumental Height Audit Across All 4 Portals
// ----------------------------------------------------------------------------

test('All 4 PortalGatewaysView dimensional gateways seat flush on ground (minY - 64.0 in [-0.05, 0.08]) with towering height (maxY - 64.0 >= 3.6)', () => {
  const groundY = 64.0;
  const view = new PortalGatewaysView();

  for (const kind of EXPECTED_KINDS) {
    view.clear();
    view.setGateway(makeGateway(`ground-${kind}`, kind, 0, groundY, 0));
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
      `${kind}: gateway sinks too far below ground (minY - ${groundY} = ${relMinY.toFixed(4)} < -0.05)`,
    );
    assert.ok(
      relMinY <= 0.08,
      `${kind}: gateway floats above ground (minY - ${groundY} = ${relMinY.toFixed(4)} > 0.08)`,
    );
    assert.ok(
      relMaxY >= 3.6,
      `${kind}: gateway lacks towering monumental height (maxY - ${groundY} = ${relMaxY.toFixed(4)} < 3.6)`,
    );

    assertCraftStandards(view.group, `grounding(${kind})`);
    assertAllTransformsFinite(view.group, `grounding(${kind})`);
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 3. `hollow_caldera_gate` Swirling Crimson-Ember Membrane & Horned Magma Braziers
// ----------------------------------------------------------------------------

test('hollow_caldera_gate advances crimson-ember portal veil uTime and animates horned magma brazier flame tongues (posDelta + scaleDelta + rotDelta > 0.05) within clamped HDR', () => {
  const view = new PortalGatewaysView();
  view.setGateway(makeGateway('hollow-caldera-1', 'hollow_caldera_gate', 0, 64.0, 0));
  view.update(1 / 60, 0.2);

  assert.equal(view.activeCount(), 1, 'hollow_caldera_gate must be active');
  const statsA = assertCraftStandards(view.group, 'hollow_caldera_gate@0.2');
  assert.ok(
    statsA.visibleShaderMaterials >= 1,
    `hollow_caldera_gate must expose at least 1 active portal veil ShaderMaterial (got ${statsA.visibleShaderMaterials})`,
  );

  const snapA = captureVisibleSnapshot(view.group);
  assert.ok(snapA.shaderTimes.length >= 1, 'hollow_caldera_gate portal veil shader must expose finite uTime uniform');

  // Step t = 0.2 -> 1.0 (dt = 0.1 x 8)
  for (let i = 1; i <= 8; i++) {
    view.update(0.1, 0.2 + 0.1 * i);
  }

  const snapB = captureVisibleSnapshot(view.group);
  assert.equal(snapB.shaderTimes.length, snapA.shaderTimes.length, 'hollow_caldera_gate shader count must remain consistent');
  for (let i = 0; i < snapA.shaderTimes.length; i++) {
    assert.ok(
      snapB.shaderTimes[i] > snapA.shaderTimes[i] + 0.1,
      `hollow_caldera_gate portal veil shader uTime[${i}] must advance (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
    );
  }

  const posDelta = l1Diff(snapA.worldPositions, snapB.worldPositions);
  const scaleDelta = l1Diff(snapA.scales, snapB.scales);
  const rotDelta = angularL1Diff(snapA.rotations, snapB.rotations);
  const combinedFlameMotion = posDelta + scaleDelta + rotDelta;
  assert.ok(
    combinedFlameMotion > 0.05,
    `hollow_caldera_gate horned magma brazier flame tongues must visibly animate (posDelta=${posDelta.toFixed(4)}, scaleDelta=${scaleDelta.toFixed(4)}, rotDelta=${rotDelta.toFixed(4)})`,
  );

  assert.ok(
    snapB.hdrPeakChannel <= MAX_HDR_UNIFORM,
    `hollow_caldera_gate peak HDR channel must stay <= ${MAX_HDR_UNIFORM} (got ${snapB.hdrPeakChannel.toFixed(4)})`,
  );
  assertCraftStandards(view.group, 'hollow_caldera_gate@1.0');
  assertAllTransformsFinite(view.group, 'hollow_caldera_gate@1.0');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 4. `skyrift_citadel_gate` Interlocking Astrolabe Ring-Crests, Bobbing Keystones & Starlight Veil
// ----------------------------------------------------------------------------

test('skyrift_citadel_gate advances starlight veil uTime, rotates interlocking astrolabe crests (rotDelta > 0.15), and bobs levitating keystone shards (posDelta > 0.04) within clamped HDR', () => {
  const view = new PortalGatewaysView();
  view.setGateway(makeGateway('skyrift-citadel-1', 'skyrift_citadel_gate', 0, 96.0, 0));
  view.update(1 / 60, 0.2);

  assert.equal(view.activeCount(), 1, 'skyrift_citadel_gate must be active');
  const statsA = assertCraftStandards(view.group, 'skyrift_citadel_gate@0.2');
  assert.ok(
    statsA.visibleShaderMaterials >= 1,
    `skyrift_citadel_gate must expose at least 1 active starlight veil ShaderMaterial (got ${statsA.visibleShaderMaterials})`,
  );

  const snapA = captureVisibleSnapshot(view.group);
  assert.ok(snapA.shaderTimes.length >= 1, 'skyrift_citadel_gate starlight veil shader must expose finite uTime uniform');

  // Step t = 0.2 -> 1.0 (dt = 0.1 x 8)
  for (let i = 1; i <= 8; i++) {
    view.update(0.1, 0.2 + 0.1 * i);
  }

  const snapB = captureVisibleSnapshot(view.group);
  assert.equal(snapB.shaderTimes.length, snapA.shaderTimes.length, 'skyrift_citadel_gate shader count must remain consistent');
  for (let i = 0; i < snapA.shaderTimes.length; i++) {
    assert.ok(
      snapB.shaderTimes[i] > snapA.shaderTimes[i] + 0.1,
      `skyrift_citadel_gate starlight veil shader uTime[${i}] must advance (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
    );
  }

  const rotDelta = angularL1Diff(snapA.rotations, snapB.rotations);
  assert.ok(
    rotDelta > 0.15,
    `skyrift_citadel_gate counter-rotating astrolabe crests must rotate visibly from t=0.2 to t=1.0 (rotDelta=${rotDelta.toFixed(4)})`,
  );

  const posDelta = l1Diff(snapA.worldPositions, snapB.worldPositions);
  assert.ok(
    posDelta > 0.04,
    `skyrift_citadel_gate levitating perimeter keystone shards must bob visibly from t=0.2 to t=1.0 (posDelta=${posDelta.toFixed(4)})`,
  );

  assert.ok(
    snapB.hdrPeakChannel <= MAX_HDR_UNIFORM,
    `skyrift_citadel_gate peak HDR channel must stay <= ${MAX_HDR_UNIFORM} (got ${snapB.hdrPeakChannel.toFixed(4)})`,
  );
  assertCraftStandards(view.group, 'skyrift_citadel_gate@1.0');
  assertAllTransformsFinite(view.group, 'skyrift_citadel_gate@1.0');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 5. `crucible_trial_gate` Battle-Seal Curtain & Swaying Halberd Standard Tassels
// ----------------------------------------------------------------------------

test('crucible_trial_gate advances battle-seal curtain uTime and smoothly animates halberd standard tassels & battle-seal glow within clamped HDR', () => {
  const view = new PortalGatewaysView();
  view.setGateway(makeGateway('crucible-trial-1', 'crucible_trial_gate', 0, 64.0, 0));
  view.update(1 / 60, 0.2);

  assert.equal(view.activeCount(), 1, 'crucible_trial_gate must be active');
  const statsA = assertCraftStandards(view.group, 'crucible_trial_gate@0.2');
  assert.ok(
    statsA.visibleShaderMaterials >= 1,
    `crucible_trial_gate must expose at least 1 active battle-seal curtain ShaderMaterial (got ${statsA.visibleShaderMaterials})`,
  );

  const snapA = captureVisibleSnapshot(view.group);
  assert.ok(snapA.shaderTimes.length >= 1, 'crucible_trial_gate battle-seal curtain shader must expose finite uTime uniform');

  // Step t = 0.2 -> 1.0 (dt = 0.1 x 8)
  for (let i = 1; i <= 8; i++) {
    view.update(0.1, 0.2 + 0.1 * i);
  }

  const snapB = captureVisibleSnapshot(view.group);
  assert.equal(snapB.shaderTimes.length, snapA.shaderTimes.length, 'crucible_trial_gate shader count must remain consistent');
  for (let i = 0; i < snapA.shaderTimes.length; i++) {
    assert.ok(
      snapB.shaderTimes[i] > snapA.shaderTimes[i] + 0.1,
      `crucible_trial_gate battle-seal curtain shader uTime[${i}] must advance (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
    );
  }

  const rotDelta = angularL1Diff(snapA.rotations, snapB.rotations);
  const posDelta = l1Diff(snapA.worldPositions, snapB.worldPositions);
  const scaleDelta = l1Diff(snapA.scales, snapB.scales);
  const colorDelta = l1Diff(snapA.colors, snapB.colors);
  const combinedAnim = rotDelta + posDelta + scaleDelta + colorDelta;
  assert.ok(
    combinedAnim > 0.04,
    `crucible_trial_gate halberd standard tassels & battle-seal glow must animate smoothly (rotDelta=${rotDelta.toFixed(4)}, posDelta=${posDelta.toFixed(4)}, scaleDelta=${scaleDelta.toFixed(4)}, colorDelta=${colorDelta.toFixed(4)})`,
  );

  assert.ok(
    statsA.hdrMeshes >= 1 || snapB.hdrBrightnessSum > 0.1,
    'crucible_trial_gate must emit clamped HDR battle-seal glow',
  );
  assert.ok(
    snapB.hdrPeakChannel <= MAX_HDR_UNIFORM,
    `crucible_trial_gate peak HDR channel must stay <= ${MAX_HDR_UNIFORM} (got ${snapB.hdrPeakChannel.toFixed(4)})`,
  );
  assertCraftStandards(view.group, 'crucible_trial_gate@1.0');
  assertAllTransformsFinite(view.group, 'crucible_trial_gate@1.0');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 6. `nightlord_void_rift` Orbiting Sundered-Stone Fragments & Spatial Rift Veil
// ----------------------------------------------------------------------------

test('nightlord_void_rift advances void-rift veil uTime and orbits/tumbles sundered-stone fragments (posDelta + rotDelta > 0.15) within clamped HDR', () => {
  const view = new PortalGatewaysView();
  view.setGateway(makeGateway('nightlord-rift-1', 'nightlord_void_rift', 0, 64.0, 0));
  view.update(1 / 60, 0.2);

  assert.equal(view.activeCount(), 1, 'nightlord_void_rift must be active');
  const statsA = assertCraftStandards(view.group, 'nightlord_void_rift@0.2');
  assert.ok(
    statsA.visibleShaderMaterials >= 1,
    `nightlord_void_rift must expose at least 1 active void-rift veil ShaderMaterial (got ${statsA.visibleShaderMaterials})`,
  );

  const snapA = captureVisibleSnapshot(view.group);
  assert.ok(snapA.shaderTimes.length >= 1, 'nightlord_void_rift void-rift veil shader must expose finite uTime uniform');

  // Step t = 0.2 -> 1.0 (dt = 0.1 x 8)
  for (let i = 1; i <= 8; i++) {
    view.update(0.1, 0.2 + 0.1 * i);
  }

  const snapB = captureVisibleSnapshot(view.group);
  assert.equal(snapB.shaderTimes.length, snapA.shaderTimes.length, 'nightlord_void_rift shader count must remain consistent');
  for (let i = 0; i < snapA.shaderTimes.length; i++) {
    assert.ok(
      snapB.shaderTimes[i] > snapA.shaderTimes[i] + 0.1,
      `nightlord_void_rift void-rift veil shader uTime[${i}] must advance (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
    );
  }

  const posDelta = l1Diff(snapA.worldPositions, snapB.worldPositions);
  const rotDelta = angularL1Diff(snapA.rotations, snapB.rotations);
  const orbitAndTumble = posDelta + rotDelta;
  assert.ok(
    orbitAndTumble > 0.15,
    `nightlord_void_rift orbiting sundered-stone fragments must move & tumble visibly (posDelta=${posDelta.toFixed(4)}, rotDelta=${rotDelta.toFixed(4)})`,
  );

  assert.ok(
    snapB.hdrPeakChannel <= MAX_HDR_UNIFORM,
    `nightlord_void_rift peak HDR channel must stay <= ${MAX_HDR_UNIFORM} (got ${snapB.hdrPeakChannel.toFixed(4)})`,
  );
  assertCraftStandards(view.group, 'nightlord_void_rift@1.0');
  assertAllTransformsFinite(view.group, 'nightlord_void_rift@1.0');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 7. Zero-Allocation Pooling Lifecycle, 120-Frame Budget, Resilience & dispose()
// ----------------------------------------------------------------------------

test('PortalGatewaysView handles setGateway/removeGateway/syncGateways/clear pooling lifecycle, meets 120-frame budget (< 300ms), resists bad inputs, and disposes idempotently', () => {
  const scene = new THREE.Scene();
  const view = new PortalGatewaysView(scene);

  assert.equal(view.activeCount(), 0, 'fresh PortalGatewaysView must start with activeCount() === 0');

  // setGateway upserts (updating an existing ID must not inflate activeCount())
  view.setGateway(makeGateway('g1', 'hollow_caldera_gate', -10, 64, 0));
  assert.equal(view.activeCount(), 1, 'inserting g1 must set activeCount() === 1');

  view.setGateway(makeGateway('g2', 'skyrift_citadel_gate', 10, 82, 0));
  assert.equal(view.activeCount(), 2, 'inserting g2 must set activeCount() === 2');

  view.setGateway(
    makeGateway('g1', 'hollow_caldera_gate', -12, 64, 4, { yaw: 1.2, scale: 1.1, activation: 0.85 }),
  );
  assert.equal(view.activeCount(), 2, 'upserting existing id g1 must not inflate activeCount()');

  view.setGateway(
    makeGateway('g1', 'crucible_trial_gate', -12, 64, 4, { yaw: 0.5, scale: 1.0, activation: 1.0 }),
  );
  assert.equal(view.activeCount(), 2, 'changing kind on existing id g1 must keep activeCount() === 2');

  view.removeGateway('missing-id');
  assert.equal(view.activeCount(), 2, 'removing unknown id must be a safe no-op');

  view.removeGateway('g1');
  assert.equal(view.activeCount(), 1, 'removeGateway(g1) must decrement activeCount() to 1');

  view.removeGateway('g2');
  assert.equal(view.activeCount(), 0, 'removeGateway(g2) must decrement activeCount() to 0');

  // syncGateways swaps/adds/removes entries cleanly and hides dropped slots
  const allFour = makeAllFourGateways(64.0);
  view.syncGateways(allFour, 1 / 60, 0.5);
  assert.equal(view.activeCount(), 4, 'syncGateways with 4 entries must set activeCount() === 4');
  const snapAllFour = captureVisibleSnapshot(view.group);
  assert.ok(snapAllFour.visibleMeshCount >= 16, 'all 4 synced gateways must be visible');

  // Drop 2 gateways -> dropped slots must be hidden
  view.syncGateways([allFour[0], allFour[2]], 1 / 60, 0.6);
  assert.equal(view.activeCount(), 2, 'syncGateways dropping 2 entries must set activeCount() === 2');
  const snapTwo = captureVisibleSnapshot(view.group);
  assert.ok(
    snapTwo.visibleMeshCount < snapAllFour.visibleMeshCount,
    `dropped gateway slots must be hidden (${snapTwo.visibleMeshCount} < ${snapAllFour.visibleMeshCount})`,
  );

  // Swap to a different set of 3 gateways (remove 2, add 3)
  view.syncGateways(
    [
      allFour[1],
      allFour[3],
      makeGateway('extra-crucible', 'crucible_trial_gate', 0, 64, -16, { yaw: 0.8 }),
    ],
    1 / 60,
    0.7,
  );
  assert.equal(view.activeCount(), 3, 'syncGateways swap must set activeCount() === 3');

  // clear() resets activeCount() to 0 and hides all meshes
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  assert.equal(captureVisibleSnapshot(view.group).visibleMeshCount, 0, 'clear() must hide all gateway meshes');

  // 120-frame zero-hitch budget across all 4 active gateways
  view.syncGateways(allFour, 1 / 60, 1.0);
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
    `120-frame PortalGatewaysView budget exceeded: total=${elapsedMs.toFixed(2)}ms (limit < 300ms)`,
  );
  assertAllTransformsFinite(view.group, '120-frame-benchmark');
  assertCraftStandards(view.group, '120-frame-benchmark');

  // NaN / Infinity / negative / huge dt, time, coordinates, yaw, scale, activation & unknown kind resilience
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

  const badEntries: PortalGatewayEntry[] = [
    makeGateway('bad-coords', 'hollow_caldera_gate', Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY),
    makeGateway('bad-yaw-scale', 'skyrift_citadel_gate', 0, 64, 0, {
      yaw: Number.NaN,
      scale: Number.POSITIVE_INFINITY,
    }),
    makeGateway('bad-scale-neg', 'crucible_trial_gate', 0, 64, 0, {
      yaw: Number.POSITIVE_INFINITY,
      scale: -3.5,
    }),
    makeGateway('bad-scale-zero', 'nightlord_void_rift', 0, 64, 0, { scale: 0 }),
    makeGateway('bad-scale-huge', 'nightlord_void_rift', 0, 64, 0, { scale: 1e9 }),
    makeGateway('bad-activation-nan', 'hollow_caldera_gate', 0, 64, 0, { activation: Number.NaN }),
    makeGateway('bad-activation-inf', 'skyrift_citadel_gate', 0, 64, 0, {
      activation: Number.POSITIVE_INFINITY,
    }),
    makeGateway('bad-activation-neg', 'crucible_trial_gate', 0, 64, 0, { activation: -4.2 }),
    makeGateway('bad-activation-huge', 'nightlord_void_rift', 0, 64, 0, { activation: 1e6 }),
    makeGateway('bad-kind', 'unknown_dimension_gate' as unknown as PortalGatewayKind, 0, 64, 0),
  ];

  for (const entry of badEntries) {
    assert.doesNotThrow(() => view.setGateway(entry), `setGateway(${entry.id}) must not throw`);
    assert.doesNotThrow(() => view.update(1 / 60, 5.5), `update after setGateway(${entry.id}) must not throw`);
    assertAllTransformsFinite(view.group, `bad entry ${entry.id}`);
  }

  assert.doesNotThrow(
    () => view.syncGateways(badEntries, Number.NaN, Number.POSITIVE_INFINITY),
    'syncGateways with bad entries and bad dt/time must not throw',
  );
  assertAllTransformsFinite(view.group, 'bad syncGateways');

  // Clean recovery after extreme inputs
  view.syncGateways(allFour, 1 / 60, 6.0);
  assert.equal(view.activeCount(), 4, 'view must recover cleanly to 4 active gateways after NaN/bad inputs');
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
  assert.doesNotThrow(() => view.setGateway(allFour[0]), 'setGateway() after dispose() must be a safe no-op');
  assert.doesNotThrow(() => view.removeGateway(allFour[0].id), 'removeGateway() after dispose() must be a safe no-op');
  assert.doesNotThrow(() => view.syncGateways(allFour, 1 / 60, 7.0), 'syncGateways() after dispose() must be a safe no-op');
  assert.doesNotThrow(() => view.update(1 / 60, 7.1), 'update() after dispose() must be a safe no-op');
  assert.equal(view.activeCount(), 0, 'post-dispose calls must keep activeCount() === 0');
  assert.equal(view.group.parent, null, 'post-dispose calls must not re-attach group to scene');
});

// ----------------------------------------------------------------------------
// 8. Wave AQ1 Geometry & Material Invariants (Crossed Halberds, Astrolabe Clearance,
//    Preserved Nightlord Gold Bands & Zero Obelisk-Fragment Intersection)
// ----------------------------------------------------------------------------

test('crucible_trial_gate flanking halberds genuinely cross into an X with outward-facing axe blades on both sides', () => {
  const view = new PortalGatewaysView();
  view.setGateway(makeGateway('crucible-x-check', 'crucible_trial_gate', 0, 0, 0));
  view.update(1 / 60, 1.0);
  view.group.updateMatrixWorld(true);

  let crucibleStatic: THREE.Mesh | null = null;
  view.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.name === 'crucibleStatic' && isEffectivelyVisible(obj, view.group)) {
      crucibleStatic = obj;
    }
  });
  assert.ok(crucibleStatic, 'crucibleStatic mesh must be present and visible');

  const pos = (crucibleStatic as THREE.Mesh).geometry.attributes.position as THREE.BufferAttribute;
  const standardZ = 0.56;

  for (const side of [-1, 1] as const) {
    const sx = side * 2.08;
    let frontTipSumX = 0;
    let frontTipCount = 0;
    let backTipSumX = 0;
    let backTipCount = 0;
    let frontBotSumX = 0;
    let frontBotCount = 0;
    let backBotSumX = 0;
    let backBotCount = 0;
    let frontMaxX = -Infinity;
    let backMinX = Infinity;

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const dx = vx - sx;
      if (Math.abs(dx) > 0.62 || vz < 0.505) continue;

      const isFront = vz > standardZ;
      if (vy > 2.52) {
        if (isFront) {
          frontTipSumX += dx;
          frontTipCount++;
        } else {
          backTipSumX += dx;
          backTipCount++;
        }
      } else if (vy > 0.78 && vy < 1.04 && Math.abs(dx) < 0.24) {
        if (isFront) {
          frontBotSumX += dx;
          frontBotCount++;
        } else {
          backBotSumX += dx;
          backBotCount++;
        }
      }
      if (vy > 1.85 && vy < 2.48) {
        if (isFront && dx > frontMaxX) frontMaxX = dx;
        if (!isFront && dx < backMinX) backMinX = dx;
      }
    }

    assert.ok(frontTipCount > 0 && backTipCount > 0, `side=${side}: both crossed halberd spear tips must exist`);
    assert.ok(frontBotCount > 0 && backBotCount > 0, `side=${side}: both crossed halberd lower hafts must exist`);

    const frontTipMeanX = frontTipSumX / frontTipCount;
    const backTipMeanX = backTipSumX / backTipCount;
    const frontBotMeanX = frontBotSumX / frontBotCount;
    const backBotMeanX = backBotSumX / backBotCount;

    assert.ok(
      frontTipMeanX > 0.18 && backTipMeanX < -0.18,
      `side=${side}: upper halberd shafts must lean in opposite X directions (front=${frontTipMeanX.toFixed(3)}, back=${backTipMeanX.toFixed(3)})`,
    );
    assert.ok(
      frontBotMeanX < -0.06 && backBotMeanX > 0.06,
      `side=${side}: lower halberd hafts must cross to opposite X signs (front=${frontBotMeanX.toFixed(3)}, back=${backBotMeanX.toFixed(3)})`,
    );
    assert.ok(
      frontMaxX > 0.34 && backMinX < -0.34,
      `side=${side}: crescent axe blades must face outward on both sides of the X (frontMaxX=${frontMaxX.toFixed(3)}, backMinX=${backMinX.toFixed(3)})`,
    );
  }

  view.dispose();
});

test('skyrift_citadel_gate rotating astrolabe rings maintain positive vertical clearance above the marble arch crown across full rotation', () => {
  const view = new PortalGatewaysView();
  view.setGateway(makeGateway('skyrift-clearance-check', 'skyrift_citadel_gate', 0, 0, 0));
  view.update(1 / 60, 0);
  view.group.updateMatrixWorld(true);

  let skyriftStatic: THREE.Mesh | null = null;
  let outerRing: THREE.Mesh | null = null;
  let innerRing: THREE.Mesh | null = null;
  view.group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, view.group)) return;
    if (obj.name === 'skyriftStatic') skyriftStatic = obj;
    else if (obj.name === 'astrolabeOuterRing') outerRing = obj;
    else if (obj.name === 'astrolabeInnerRing') innerRing = obj;
  });

  assert.ok(skyriftStatic && outerRing && innerRing, 'skyriftStatic, astrolabeOuterRing, and astrolabeInnerRing must be visible');

  const staticBox = new THREE.Box3().setFromObject(skyriftStatic as THREE.Mesh);
  const archCrownMaxY = staticBox.max.y;

  const v = new THREE.Vector3();
  let minOuterClearance = Infinity;
  let minInnerClearance = Infinity;

  for (let step = 0; step < 48; step++) {
    view.update(0.2, step * 0.2);
    view.group.updateMatrixWorld(true);

    for (const [mesh, isOuter] of [
      [outerRing as THREE.Mesh, true],
      [innerRing as THREE.Mesh, false],
    ] as const) {
      const pos = mesh.geometry.attributes.position as THREE.BufferAttribute;
      let minY = Infinity;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
        if (v.y < minY) minY = v.y;
      }
      const clearance = minY - archCrownMaxY;
      if (isOuter) minOuterClearance = Math.min(minOuterClearance, clearance);
      else minInnerClearance = Math.min(minInnerClearance, clearance);
    }
  }

  assert.ok(
    minOuterClearance > 0.04,
    `skyrift outer astrolabe ring must clear arch crown (archMaxY=${archCrownMaxY.toFixed(3)}, minClearance=${minOuterClearance.toFixed(4)})`,
  );
  assert.ok(
    minInnerClearance > 0.12,
    `skyrift inner astrolabe ring must clear arch crown (archMaxY=${archCrownMaxY.toFixed(3)}, minClearance=${minInnerClearance.toFixed(4)})`,
  );

  view.dispose();
});

test('nightlord_void_rift preserves distinct obelisk gold-band vertex colors, readable obsidian albedo, and zero obelisk-fragment intersection across full orbit', () => {
  const view = new PortalGatewaysView();
  view.setGateway(makeGateway('nightlord-audit-check', 'nightlord_void_rift', 0, 0, 0));
  view.update(1 / 60, 0);
  view.group.updateMatrixWorld(true);

  let nightlordStatic: THREE.Mesh | null = null;
  const fragments: THREE.Mesh[] = [];
  view.group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, view.group)) return;
    if (obj.name === 'nightlordStatic') nightlordStatic = obj;
    else if (obj.name.startsWith('fragment_')) fragments.push(obj);
  });

  assert.ok(nightlordStatic, 'nightlordStatic must be visible');
  assert.equal(fragments.length, 8, 'nightlord_void_rift must expose all 8 orbiting stone fragments');

  // 1. Check preserved distinct gold-band vertex colors & readable obsidian/slate albedo on the obelisks
  const staticGeo = (nightlordStatic as THREE.Mesh).geometry;
  const posAttr = staticGeo.attributes.position as THREE.BufferAttribute;
  const colAttr = staticGeo.attributes.color as THREE.BufferAttribute;
  let obeliskGoldVerts = 0;
  let obeliskStoneVerts = 0;
  let maxStoneBlue = 0;

  const obeliskVerts: Array<{ x: number; y: number; z: number }> = [];
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    if (vy > 0.45) {
      obeliskVerts.push({ x: vx, y: vy, z: vz });
    }
    if (vy > 1.0 && vy < 3.3 && Math.abs(vx) > 0.85) {
      const r = colAttr.getX(i);
      const g = colAttr.getY(i);
      const b = colAttr.getZ(i);
      if (r > 0.16 && g > 0.08 && r > b * 2.4) {
        obeliskGoldVerts++;
      } else if (b > r && b > 0.015) {
        obeliskStoneVerts++;
        if (b > maxStoneBlue) maxStoneBlue = b;
      }
    }
  }

  assert.ok(
    obeliskGoldVerts >= 120,
    `nightlord obelisk gold bands must preserve warm gold linear vertex colors (got ${obeliskGoldVerts} gold verts)`,
  );
  assert.ok(
    obeliskStoneVerts >= 120 && maxStoneBlue >= 0.04,
    `nightlord obsidian/slate obelisks must preserve lifted readable violet-slate shading (verts=${obeliskStoneVerts}, maxBlue=${maxStoneBlue.toFixed(4)})`,
  );

  // 2. Check zero obelisk-fragment intersection across > 2 full orbits (72 frames x 8 fragments)
  const v = new THREE.Vector3();
  const fragBox = new THREE.Box3();
  const obeliskBandBoxL = new THREE.Box3();
  const obeliskBandBoxR = new THREE.Box3();
  let minSeparation = Infinity;

  for (let step = 0; step < 72; step++) {
    view.update(0.25, step * 0.25);
    view.group.updateMatrixWorld(true);

    for (const frag of fragments) {
      fragBox.makeEmpty();
      const fPos = frag.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < fPos.count; i++) {
        v.fromBufferAttribute(fPos, i).applyMatrix4(frag.matrixWorld);
        fragBox.expandByPoint(v);
      }

      // Compute tight obelisk cross-section AABBs within the fragment's Y span
      obeliskBandBoxL.makeEmpty();
      obeliskBandBoxR.makeEmpty();
      for (let i = 0; i < obeliskVerts.length; i++) {
        const ov = obeliskVerts[i];
        if (ov.y < fragBox.min.y - 0.08 || ov.y > fragBox.max.y + 0.08) continue;
        v.set(ov.x, ov.y, ov.z);
        if (ov.x < 0) obeliskBandBoxL.expandByPoint(v);
        else obeliskBandBoxR.expandByPoint(v);
      }

      for (const obBox of [obeliskBandBoxL, obeliskBandBoxR]) {
        if (obBox.isEmpty()) continue;
        const dx = Math.max(0, obBox.min.x - fragBox.max.x, fragBox.min.x - obBox.max.x);
        const dy = Math.max(0, obBox.min.y - fragBox.max.y, fragBox.min.y - obBox.max.y);
        const dz = Math.max(0, obBox.min.z - fragBox.max.z, fragBox.min.z - obBox.max.z);
        const sep = Math.hypot(dx, dy, dz);
        if (sep < minSeparation) minSeparation = sep;
        assert.ok(
          sep > 0.04,
          `nightlord orbiting ${frag.name} intersected canted obelisk at step=${step} (sep=${sep.toFixed(4)}m)`,
        );
      }
    }
  }

  assert.ok(
    minSeparation > 0.04,
    `nightlord orbiting stone shards must maintain positive clearance from obelisks (minSep=${minSeparation.toFixed(4)}m)`,
  );

  view.dispose();
});
