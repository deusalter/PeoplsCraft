// Unit & Craft Audit tests for Sculpted 3D Grand Citadel Relics & Sanctum Centerpieces
// (`CitadelRelicsView` & `createCitadelRelicModel`) — Milestone A31: verifies strict zero-BoxGeometry,
// zero-AdditiveBlending (NormalBlending only including every ShaderMaterial), sRGB-to-linear
// decoding (Math.pow(..., 2.2)), horizontal top-cap rim attenuation (ny * ny), ZERO unnamed
// THREE.Mesh or THREE.Group objects across ALL 12 pool slots (`slot_0`..`slot_11`) AND all 4
// standalone `createCitadelRelicModel(kind)` builds, WebGL2 ShaderMaterial `color` attribute guard
// (comment-stripped `vertexShader` check + `vertexColors === true` paired with matching
// `geometry.attributes.color`), non-null defined ShaderMaterial uniforms, clamped HDR
// (`CITADEL_RELIC_MAX_HDR === 1.8`, effective `vertexColor * materialColor <= 1.85`, material
// colors, `emissive * emissiveIntensity` & shader Color uniforms `<= 1.805`, fragment shader
// `vec3(1.8)` + `min`/`clamp`), `CITADEL_RELIC_PROXIMITY_RADIUS === 10.0`,
// `CITADEL_RELIC_DEFAULT_POOL_SIZE === 12`, `CITADEL_RELIC_TOP_CAP_MAX_LINEAR_LUMA === 0.65`,
// `CITADEL_RELIC_MAX_VERT_COLOR === 0.9`, exact 4 `CITADEL_RELIC_KINDS`
// (`sunforged_sovereign_throne`, `glacial_astrolabe_lectern`, `tempest_spire_belltower`,
// `nightlord_eclipse_cenotaph`) & complete `CITADEL_RELIC_SPECS` metadata, mandatory WORLD-SPACE
// top-cap linear luminance (`<= 0.655`) & max-vert-color (`<= 0.905`) audit across 3 distinct
// animation timestamps (`t = 0.0, 0.8, 1.7`) and `>= 50` world-upward-facing vertices per relic,
// strict flush grounding (`|minY - 64.0| <= 0.005`) & monumental proportions (height in
// `[2.80, 5.20]`, horizontal span in `[1.80, 4.40]`) across BOTH dormant (`active: false`) and
// active (`active: true` at `t = 0.2, 1.4`) frames, live articulated animations for
// `sunforged_sovereign_throne` (rotating sunburst halo & dawn-ember shader `uTime`,
// `rotDelta + shaderTimeDelta > 0.15`, `<= 1.77` HDR), `glacial_astrolabe_lectern`
// (counter-rotating silver armillary rings, hovering cryo-star prism & frost-aura shader `uTime`,
// `posDelta + rotDelta + shaderTimeDelta > 0.20`, `<= 1.77` HDR), `tempest_spire_belltower`
// (swinging bronze resonance bell & articulated clapper + gale shockwave shader `uTime`,
// `rotDelta + shaderTimeDelta > 0.12`, `<= 1.77` HDR), `nightlord_eclipse_cenotaph` (orbiting/
// levitating Dark-Sun reliquary urn & twin rune tablets + eclipse filament shader `uTime`,
// `posDelta + rotDelta + shaderTimeDelta > 0.15`, `<= 1.79` HDR), smooth monotonic
// `setRelicActive` resonance ramp (`0 -> 1` over 20 frames) & `camPos` proximity boost
// (FAR `(30, 64, 0)` `< 0.05` -> CLOSE `(2, 64, 0)` `> 0.65` within `10.0m`, active vs dormant
// HDR brightening `<= 1.805`), 12-slot pooling capacity & lifecycle (`maxSlots === 12`, 12
// simultaneous relics via `setRelic`, 13th returns `false`, `syncRelics` upserts/kind-swaps/drops,
// `removeRelic`/`setRelicActive` return codes, `clear()`), 120-frame performance budget across 8
// active relics (`< 300ms`), bad-input resilience & clean recovery, and idempotent `dispose()`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import {
  CITADEL_RELIC_DEFAULT_POOL_SIZE,
  CITADEL_RELIC_KINDS,
  CITADEL_RELIC_MAX_HDR,
  CITADEL_RELIC_MAX_VERT_COLOR,
  CITADEL_RELIC_PROXIMITY_RADIUS,
  CITADEL_RELIC_SPECS,
  CITADEL_RELIC_TOP_CAP_MAX_LINEAR_LUMA,
  CitadelRelicsView,
  createCitadelRelicModel,
  type CitadelRelicKind,
  type CitadelRelicModelHandle,
  type CitadelRelicSlot,
} from '../../src/render/citadelRelicsView';

const CITADEL_RELICS_SRC = path.resolve(process.cwd(), 'src/render/citadelRelicsView.ts');
const MAX_EFFECTIVE_HDR = 1.85;
const MAX_HDR_UNIFORM = 1.805;
const MAX_PALETTE_HDR = 1.8;
const MAX_THRONE_HDR = 1.77;
const MAX_LECTERN_HDR = 1.77;
const MAX_BELLTOWER_HDR = 1.77;
const MAX_CENOTAPH_HDR = 1.79;
const TOP_CAP_MAX_LINEAR_LUMA = 0.65;
const TOP_CAP_LUMA_TOLERANCE = 0.005;
const MAX_VERT_COLOR_TOLERANCE = 0.005;
const FLUSH_GROUND_TOLERANCE = 0.005;
const HDR_EPS = 1e-4;

const EXPECTED_KINDS: readonly CitadelRelicKind[] = [
  'sunforged_sovereign_throne',
  'glacial_astrolabe_lectern',
  'tempest_spire_belltower',
  'nightlord_eclipse_cenotaph',
];

function makeRelic(
  id: string,
  kind: CitadelRelicKind,
  x: number,
  y: number,
  z: number,
  overrides: Partial<CitadelRelicSlot> = {},
): CitadelRelicSlot {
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

function makeAllFourRelics(
  baseY = 64.0,
  overrides: Partial<CitadelRelicSlot> = {},
): CitadelRelicSlot[] {
  return [
    makeRelic('relic-throne-1', 'sunforged_sovereign_throne', -16, baseY, -14, {
      yaw: 0.2,
      ...overrides,
    }),
    makeRelic('relic-lectern-1', 'glacial_astrolabe_lectern', 16, baseY, -14, {
      yaw: -0.35,
      ...overrides,
    }),
    makeRelic('relic-belltower-1', 'tempest_spire_belltower', -16, baseY, 14, {
      yaw: 0.45,
      ...overrides,
    }),
    makeRelic('relic-cenotaph-1', 'nightlord_eclipse_cenotaph', 16, baseY, 14, {
      yaw: -0.25,
      ...overrides,
    }),
  ];
}

function makeEightRelics(baseY = 64.0): CitadelRelicSlot[] {
  const entries: CitadelRelicSlot[] = [];
  for (let i = 0; i < 8; i++) {
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    const angle = (i / 8) * Math.PI * 2;
    const radius = 20;
    entries.push(
      makeRelic(
        `relic-bench-${i}`,
        kind,
        Math.cos(angle) * radius,
        baseY,
        Math.sin(angle) * radius,
        {
          yaw: angle * 0.5,
          scale: 0.95 + (i % 3) * 0.05,
          active: true,
          snapActive: true,
        },
      ),
    );
  }
  return entries;
}

function stepToTime(
  view: CitadelRelicsView,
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
    `${label}: createCitadelRelicModel() must return a THREE.Object3D or CitadelRelicModelHandle with .group/.root`,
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

interface CraftAuditStats {
  totalGroups: number;
  totalMeshes: number;
  visibleMeshes: number;
  totalVertices: number;
  visibleVertices: number;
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
    totalVertices += pos.count;
    if (vis) visibleVertices += pos.count;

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
    shaderMaterials,
    visibleShaderMaterials,
    hdrMeshes,
  };
}

function assertAllTransformsFinite(root: THREE.Object3D, label: string): void {
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    assert.ok(
      Number.isFinite(obj.position.x) &&
        Number.isFinite(obj.position.y) &&
        Number.isFinite(obj.position.z),
      `${label}: position must be finite`,
    );
    assert.ok(
      Number.isFinite(obj.rotation.x) &&
        Number.isFinite(obj.rotation.y) &&
        Number.isFinite(obj.rotation.z),
      `${label}: rotation must be finite`,
    );
    assert.ok(
      Number.isFinite(obj.scale.x) &&
        Number.isFinite(obj.scale.y) &&
        Number.isFinite(obj.scale.z),
      `${label}: scale must be finite`,
    );
    for (const el of obj.matrixWorld.elements) {
      assert.ok(Number.isFinite(el), `${label}: matrixWorld elements must be finite`);
    }
  });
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

function l1Diff(a: readonly number[], b: readonly number[]): number {
  const n = Math.min(a.length, b.length);
  let sum = Math.abs(a.length - b.length);
  for (let i = 0; i < n; i++) {
    sum += Math.abs(b[i] - a[i]);
  }
  return sum;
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
// 1. Static Source, 3D Craft, Zero Unnamed Meshes/Groups Across All 12 Slots & createCitadelRelicModel, WebGL2 Shader Safety & Non-Null Uniforms
// ----------------------------------------------------------------------------

test('CitadelRelicsView & createCitadelRelicModel enforce zero BoxGeometry, zero AdditiveBlending, sRGB-to-linear decoding, horizontal top-cap rim attenuation, ZERO unnamed meshes/groups across all 12 pool slots and all 4 standalone models, WebGL2 color-attribute safety & non-null uniforms, exact constants/kinds/specs, clamped HDR <= 1.8, and vec3(1.8) shader clamps', () => {
  const src = fs.readFileSync(CITADEL_RELICS_SRC, 'utf8');
  assert.equal(
    /\bBoxGeometry\b/.test(src),
    false,
    'src/render/citadelRelicsView.ts must contain ZERO BoxGeometry',
  );
  assert.equal(
    /\bBoxBufferGeometry\b/.test(src),
    false,
    'src/render/citadelRelicsView.ts must contain ZERO BoxBufferGeometry',
  );
  assert.equal(
    /\bAdditiveBlending\b/.test(src),
    false,
    'src/render/citadelRelicsView.ts must contain ZERO AdditiveBlending',
  );
  assert.ok(
    /Math\.pow\s*\([^)]*,\s*2\.2\s*\)/.test(src),
    'src/render/citadelRelicsView.ts must include sRGB-to-linear decoding via Math.pow(..., 2.2)',
  );
  assert.ok(
    /\bny\s*\*\s*ny\b/.test(src),
    'src/render/citadelRelicsView.ts vertex baker must include horizontal top-cap rim attenuation (ny * ny)',
  );

  assert.equal(
    CITADEL_RELIC_MAX_HDR,
    1.8,
    `CITADEL_RELIC_MAX_HDR must be strictly 1.8 (got ${CITADEL_RELIC_MAX_HDR})`,
  );
  assert.equal(
    CITADEL_RELIC_PROXIMITY_RADIUS,
    10.0,
    `CITADEL_RELIC_PROXIMITY_RADIUS must be strictly 10.0 (got ${CITADEL_RELIC_PROXIMITY_RADIUS})`,
  );
  assert.equal(
    CITADEL_RELIC_DEFAULT_POOL_SIZE,
    12,
    `CITADEL_RELIC_DEFAULT_POOL_SIZE must be strictly 12 (got ${CITADEL_RELIC_DEFAULT_POOL_SIZE})`,
  );
  assert.equal(
    CITADEL_RELIC_TOP_CAP_MAX_LINEAR_LUMA,
    0.65,
    `CITADEL_RELIC_TOP_CAP_MAX_LINEAR_LUMA must be strictly 0.65 (got ${CITADEL_RELIC_TOP_CAP_MAX_LINEAR_LUMA})`,
  );
  assert.equal(
    CITADEL_RELIC_MAX_VERT_COLOR,
    0.9,
    `CITADEL_RELIC_MAX_VERT_COLOR must be strictly 0.9 (got ${CITADEL_RELIC_MAX_VERT_COLOR})`,
  );

  assert.equal(
    CITADEL_RELIC_KINDS.length,
    EXPECTED_KINDS.length,
    `CITADEL_RELIC_KINDS must contain exactly ${EXPECTED_KINDS.length} citadel relic kinds`,
  );
  assert.deepEqual(
    [...CITADEL_RELIC_KINDS],
    [...EXPECTED_KINDS],
    'CITADEL_RELIC_KINDS must contain the exact 4 sculpted citadel relic kinds',
  );

  for (const kind of EXPECTED_KINDS) {
    const spec = CITADEL_RELIC_SPECS[kind];
    assert.ok(spec, `CITADEL_RELIC_SPECS.${kind} must be defined`);
    assert.equal(spec.kind, kind, `CITADEL_RELIC_SPECS.${kind}.kind must match key`);
    assert.ok(
      typeof spec.label === 'string' && spec.label.trim().length > 0,
      `CITADEL_RELIC_SPECS.${kind}.label must be a non-empty string`,
    );

    const specRec = spec as unknown as Record<string, unknown>;
    assert.ok(
      Object.keys(specRec).length >= 3,
      `CITADEL_RELIC_SPECS.${kind} must provide complete structured metadata`,
    );
    if ('approxHeight' in specRec && specRec.approxHeight !== undefined) {
      assert.ok(
        typeof specRec.approxHeight === 'number' &&
          Number.isFinite(specRec.approxHeight) &&
          specRec.approxHeight >= 2.8 &&
          specRec.approxHeight <= 5.2,
        `CITADEL_RELIC_SPECS.${kind}.approxHeight must be finite in [2.80, 5.20] (got ${String(specRec.approxHeight)})`,
      );
    }
    if ('approxWidth' in specRec && specRec.approxWidth !== undefined) {
      assert.ok(
        typeof specRec.approxWidth === 'number' &&
          Number.isFinite(specRec.approxWidth) &&
          specRec.approxWidth > 0,
        `CITADEL_RELIC_SPECS.${kind}.approxWidth must be finite > 0 (got ${String(specRec.approxWidth)})`,
      );
    }
    if ('footprintRadius' in specRec && specRec.footprintRadius !== undefined) {
      assert.ok(
        typeof specRec.footprintRadius === 'number' &&
          Number.isFinite(specRec.footprintRadius) &&
          specRec.footprintRadius > 0,
        `CITADEL_RELIC_SPECS.${kind}.footprintRadius must be finite > 0 (got ${String(specRec.footprintRadius)})`,
      );
    }
    if ('maxHdr' in specRec && specRec.maxHdr !== undefined) {
      assert.ok(
        typeof specRec.maxHdr === 'number' &&
          Number.isFinite(specRec.maxHdr) &&
          specRec.maxHdr > 0 &&
          specRec.maxHdr <= MAX_PALETTE_HDR,
        `CITADEL_RELIC_SPECS.${kind}.maxHdr must be in (0, ${MAX_PALETTE_HDR}] (got ${String(specRec.maxHdr)})`,
      );
    }
    if ('defaultScale' in specRec && specRec.defaultScale !== undefined) {
      assert.ok(
        typeof specRec.defaultScale === 'number' &&
          Number.isFinite(specRec.defaultScale) &&
          specRec.defaultScale > 0,
        `CITADEL_RELIC_SPECS.${kind}.defaultScale must be finite > 0`,
      );
    }
    for (const textKey of [
      'relicTheme',
      'citadelTheme',
      'roleTheme',
      'realmTheme',
      'biomeTheme',
      'landmarkTheme',
      'theme',
      'role',
      'description',
    ] as const) {
      if (textKey in specRec && specRec[textKey] !== undefined) {
        assert.ok(
          typeof specRec[textKey] === 'string' && (specRec[textKey] as string).trim().length > 0,
          `CITADEL_RELIC_SPECS.${kind}.${textKey} must be a non-empty string`,
        );
      }
    }
  }

  // Mount ALL 4 kinds across ALL 12 pool slots (`slot_0`..`slot_11`, active: true, snapActive: true)
  const scene = new THREE.Scene();
  const view = new CitadelRelicsView(scene);
  assert.equal(
    view.group.parent,
    scene,
    'CitadelRelicsView must mount its group into the supplied scene',
  );
  assert.equal(view.root, view.group, 'CitadelRelicsView.root must alias CitadelRelicsView.group');
  assert.equal(
    view.maxSlots,
    CITADEL_RELIC_DEFAULT_POOL_SIZE,
    `CitadelRelicsView must allocate ${CITADEL_RELIC_DEFAULT_POOL_SIZE} pool slots by default`,
  );

  for (let i = 0; i < CITADEL_RELIC_DEFAULT_POOL_SIZE; i++) {
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    const mounted = view.setRelic(
      makeRelic(`slot_${i}`, kind, (i % 4) * 14 - 21, 64.0, Math.floor(i / 4) * 14 - 14, {
        yaw: i * 0.25,
        active: true,
        snapActive: true,
      }),
    );
    assert.equal(mounted, true, `setRelic('slot_${i}') must mount cleanly into the 12-slot pool`);
  }
  view.update(1 / 60, 1.0);
  assert.equal(view.activeCount(), 12, 'all 12 citadel relic slots must be active simultaneously');

  // Traverse EVERY THREE.Mesh and THREE.Group across ALL 12 pool slots
  const stats = assertCraftStandards(view.group, 'CitadelRelicsView(all-12-slots@active=true)');
  assertAllTransformsFinite(view.group, 'CitadelRelicsView(all-12-slots@active=true)');

  assert.ok(
    stats.totalGroups >= 12,
    `expected structured named THREE.Group hierarchy across all 12 pool slots (got ${stats.totalGroups})`,
  );
  assert.ok(
    stats.totalMeshes >= 48,
    `expected richly sculpted multi-part citadel relics across 12 slots with >= 48 meshes (got ${stats.totalMeshes})`,
  );
  assert.ok(
    stats.visibleMeshes >= 48,
    `expected >= 48 visible sculpted meshes across all 12 active citadel relics (got ${stats.visibleMeshes})`,
  );
  assert.ok(
    stats.visibleVertices >= 3000,
    `expected rich sculpted vertex budget across all 12 citadel relics (got ${stats.visibleVertices})`,
  );
  assert.ok(
    stats.visibleShaderMaterials >= 12,
    `expected >= 12 active ShaderMaterials across all 12 active citadel relics (got ${stats.visibleShaderMaterials})`,
  );

  // Instantiate every kind via standalone createCitadelRelicModel(kind), audit craft & dispose cleanly
  for (const kind of EXPECTED_KINDS) {
    const standalone: CitadelRelicModelHandle = createCitadelRelicModel(kind);
    const modelRoot = extractStandaloneModelRoot(standalone, `createCitadelRelicModel(${kind})`);
    const modelStats = assertCraftStandards(modelRoot, `createCitadelRelicModel(${kind})`);
    assertAllTransformsFinite(modelRoot, `createCitadelRelicModel(${kind})`);
    assert.ok(
      modelStats.totalMeshes >= 4,
      `createCitadelRelicModel(${kind}) must contain >= 4 sculpted meshes (got ${modelStats.totalMeshes})`,
    );
    assert.ok(
      modelStats.totalVertices >= 150,
      `createCitadelRelicModel(${kind}) must contain >= 150 sculpted vertices (got ${modelStats.totalVertices})`,
    );
    assert.ok(
      modelStats.shaderMaterials >= 1,
      `createCitadelRelicModel(${kind}) must contain >= 1 ShaderMaterial (got ${modelStats.shaderMaterials})`,
    );
    disposeStandaloneModel(standalone, `createCitadelRelicModel(${kind})`);
  }

  view.dispose();
  assert.equal(view.group.parent, null, 'dispose() must detach group from scene');
});

// ----------------------------------------------------------------------------
// 2. World-Space Top-Cap Linear Luminance (<= 0.655) & Max-Vert-Color (<= 0.905) Audit Across 3 Timestamps
// ----------------------------------------------------------------------------

test('All 4 CitadelRelicsView relics satisfy max-vert-color (<= 0.905) and WORLD-SPACE top-cap linear luminance guard (worldNormal.y > 0.5 => luma <= 0.655) across t = 0.0, 0.8, 1.7 with >= 50 world-upward vertices per relic', () => {
  const groundY = 64.0;
  const maxAllowedVertChannel = CITADEL_RELIC_MAX_VERT_COLOR + MAX_VERT_COLOR_TOLERANCE;
  const maxAllowedLuma = TOP_CAP_MAX_LINEAR_LUMA + TOP_CAP_LUMA_TOLERANCE;
  const timestamps = [0.0, 0.8, 1.7] as const;
  const view = new CitadelRelicsView();
  const normalMatrix = new THREE.Matrix3();
  const worldNormal = new THREE.Vector3();

  for (const kind of EXPECTED_KINDS) {
    view.clear();
    view.syncRelics([
      makeRelic(`topcap-${kind}`, kind, 0, groundY, 0, {
        active: true,
        snapActive: true,
      }),
    ]);

    let prevTime = 0.0;
    for (let tIdx = 0; tIdx < timestamps.length; tIdx++) {
      const targetTime = timestamps[tIdx];
      if (tIdx === 0) {
        view.update(1 / 60, targetTime);
      } else {
        stepToTime(view, prevTime, targetTime);
      }
      prevTime = targetTime;
      view.group.updateMatrixWorld(true);

      assert.equal(
        view.activeCount(),
        1,
        `${kind}@t=${targetTime}: expected activeCount() === 1 when mounted individually`,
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
              `${kind}@t=${targetTime} (${obj.name}): vertex #${i} exceeded max-vert-color cap (${maxAllowedVertChannel.toFixed(4)}): raw=(${vr.toFixed(4)},${vg.toFixed(4)},${vb.toFixed(4)}), eff=(${r.toFixed(4)},${g.toFixed(4)},${b.toFixed(4)})`,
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
              `${kind}@t=${targetTime} (${obj.name}): world-space top-cap vertex #${i} (worldNormal.y=${worldNormal.y.toFixed(3)}) exceeded linear luminance cap: luma=${luma.toFixed(4)} > ${maxAllowedLuma.toFixed(4)} (rgb=${r.toFixed(3)},${g.toFixed(3)},${b.toFixed(3)})`,
            );
          }
        }
      });

      assert.ok(
        auditedMeshCount >= 1,
        `${kind}@t=${targetTime}: expected >= 1 visible opaque non-emissive vertex-colored mesh (got ${auditedMeshCount})`,
      );
      assert.ok(
        totalAuditedVerts >= 50,
        `${kind}@t=${targetTime}: expected >= 50 audited vertices (got ${totalAuditedVerts})`,
      );
      assert.ok(
        worldUpwardVertexCount >= 50,
        `${kind}@t=${targetTime}: expected >= 50 world-upward-facing vertices (worldNormal.y > 0.5) audited (got ${worldUpwardVertexCount})`,
      );
      assert.ok(
        peakVertChannel <= maxAllowedVertChannel,
        `${kind}@t=${targetTime}: peak vertex channel ${peakVertChannel.toFixed(4)} exceeded ${maxAllowedVertChannel.toFixed(4)}`,
      );
      assert.ok(
        peakTopCapLuma <= maxAllowedLuma,
        `${kind}@t=${targetTime}: peak world-space top-cap linear luma ${peakTopCapLuma.toFixed(4)} exceeded ${maxAllowedLuma.toFixed(4)}`,
      );
    }
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 3. Strict Flush Grounding (|minY - 64.0| <= 0.005) & Monumental Proportions
// ----------------------------------------------------------------------------

test('All 4 CitadelRelicsView relics seat strictly flush on ground (|minY - 64.0| <= 0.005) with monumental height in [2.80, 5.20] and horizontal span in [1.80, 4.40] across BOTH dormant and active animated frames', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(30.0, groundY, 0.0);
  const view = new CitadelRelicsView();

  for (const kind of EXPECTED_KINDS) {
    // State A: Dormant (active: false, snapActive: true) at t = 0.2
    view.clear();
    view.syncRelics([
      makeRelic(`ground-dormant-${kind}`, kind, 0, groundY, 0, {
        active: false,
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
    const dormantMaxHorizSpan = Math.max(dormantSpanX, dormantSpanZ);

    assert.ok(
      Math.abs(dormantMinYDelta) <= FLUSH_GROUND_TOLERANCE,
      `${kind}@dormant: relic base must seat strictly flush on ground (minY - ${groundY} = ${dormantMinYDelta.toFixed(6)}, required in [-0.005, 0.005])`,
    );
    assert.ok(
      dormantSolidHeight >= 2.8 && dormantSolidHeight <= 5.2,
      `${kind}@dormant: solid height must be in [2.80, 5.20] (maxY - ${groundY} = ${dormantSolidHeight.toFixed(4)})`,
    );
    assert.ok(
      dormantMaxHorizSpan >= 1.8 &&
        dormantMaxHorizSpan <= 4.4 &&
        dormantSpanX <= 4.4 &&
        dormantSpanZ <= 4.4,
      `${kind}@dormant: horizontal span must be in [1.80, 4.40] (spanX=${dormantSpanX.toFixed(4)}, spanZ=${dormantSpanZ.toFixed(4)}, maxSpan=${dormantMaxHorizSpan.toFixed(4)})`,
    );
    assertCraftStandards(view.group, `grounding(${kind}@dormant)`);
    assertAllTransformsFinite(view.group, `grounding(${kind}@dormant)`);

    // State B: Active animated frames (active: true, snapActive: true) at t = 0.2 and t = 1.4
    view.clear();
    view.syncRelics([
      makeRelic(`ground-active-${kind}`, kind, 0, groundY, 0, {
        active: true,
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
        `${kind}@active@t=${targetTime}: expected activeCount() === 1`,
      );

      const activeBounds = computeVisibleStructuralWorldBounds(view.group);
      assert.ok(
        activeBounds.structuralMeshCount >= 1,
        `${kind}@active@t=${targetTime}: expected >= 1 visible opaque structural mesh (got ${activeBounds.structuralMeshCount})`,
      );
      assert.equal(
        activeBounds.box.isEmpty(),
        false,
        `${kind}@active@t=${targetTime}: structural bounding box must be non-empty`,
      );
      assert.ok(
        Number.isFinite(activeBounds.box.min.x) &&
          Number.isFinite(activeBounds.box.min.y) &&
          Number.isFinite(activeBounds.box.min.z) &&
          Number.isFinite(activeBounds.box.max.x) &&
          Number.isFinite(activeBounds.box.max.y) &&
          Number.isFinite(activeBounds.box.max.z),
        `${kind}@active@t=${targetTime}: structural bounding box extents must be finite`,
      );

      const activeMinYDelta = activeBounds.box.min.y - groundY;
      const activeSolidHeight = activeBounds.box.max.y - groundY;
      const activeSpanX = activeBounds.box.max.x - activeBounds.box.min.x;
      const activeSpanZ = activeBounds.box.max.z - activeBounds.box.min.z;
      const activeMaxHorizSpan = Math.max(activeSpanX, activeSpanZ);

      assert.ok(
        Math.abs(activeMinYDelta) <= FLUSH_GROUND_TOLERANCE,
        `${kind}@active@t=${targetTime}: relic base must seat strictly flush on ground (minY - ${groundY} = ${activeMinYDelta.toFixed(6)}, required in [-0.005, 0.005])`,
      );
      assert.ok(
        activeSolidHeight >= 2.8 && activeSolidHeight <= 5.2,
        `${kind}@active@t=${targetTime}: solid height must be in [2.80, 5.20] (maxY - ${groundY} = ${activeSolidHeight.toFixed(4)})`,
      );
      assert.ok(
        activeMaxHorizSpan >= 1.8 &&
          activeMaxHorizSpan <= 4.4 &&
          activeSpanX <= 4.4 &&
          activeSpanZ <= 4.4,
        `${kind}@active@t=${targetTime}: horizontal span must be in [1.80, 4.40] (spanX=${activeSpanX.toFixed(4)}, spanZ=${activeSpanZ.toFixed(4)}, maxSpan=${activeMaxHorizSpan.toFixed(4)})`,
      );

      assertCraftStandards(view.group, `grounding(${kind}@active@t=${targetTime})`);
      assertAllTransformsFinite(view.group, `grounding(${kind}@active@t=${targetTime})`);
    }
  }

  view.dispose();
});

// ----------------------------------------------------------------------------
// 4. `sunforged_sovereign_throne` & `glacial_astrolabe_lectern` Live Articulated Animations
// ----------------------------------------------------------------------------

test('sunforged_sovereign_throne rotates sunburst halo & advances dawn-ember shader uTime (rotDelta + shaderTimeDelta > 0.15, <= 1.77 HDR) and glacial_astrolabe_lectern animates counter-rotating armillary rings, hovering cryo-star prism & frost-aura shader uTime (posDelta + rotDelta + shaderTimeDelta > 0.20, <= 1.77 HDR) across t = 0.2 -> 1.4', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(30.0, groundY, 0.0);

  // Part A: sunforged_sovereign_throne
  {
    const view = new CitadelRelicsView();
    view.syncRelics([
      makeRelic('anim-throne', 'sunforged_sovereign_throne', 0, groundY, 0, {
        active: true,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'sunforged_sovereign_throne@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_THRONE_HDR + HDR_EPS,
      `sunforged_sovereign_throne@t=0.2 peak HDR must stay <= ${MAX_THRONE_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `sunforged_sovereign_throne must expose >= 1 visible dawn-ember shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_THRONE_HDR + HDR_EPS,
        `sunforged_sovereign_throne@step-${step} peak HDR must stay <= ${MAX_THRONE_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `sunforged_sovereign_throne@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'sunforged_sovereign_throne shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `sunforged_sovereign_throne dawn-ember shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);
    assert.ok(
      rotDelta > 0.02,
      `sunforged_sovereign_throne sunburst halo must rotate visibly across t = 0.2 -> 1.4 (rotDelta=${rotDelta.toFixed(5)})`,
    );
    assert.ok(
      rotDelta + shaderTimeDelta > 0.15,
      `sunforged_sovereign_throne rotDelta + shaderTimeDelta must exceed 0.15 (rotDelta=${rotDelta.toFixed(5)}, shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'sunforged_sovereign_throne@t=1.4');
    view.dispose();
  }

  // Part B: glacial_astrolabe_lectern
  {
    const view = new CitadelRelicsView();
    view.syncRelics([
      makeRelic('anim-lectern', 'glacial_astrolabe_lectern', 0, groundY, 0, {
        active: true,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'glacial_astrolabe_lectern@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_LECTERN_HDR + HDR_EPS,
      `glacial_astrolabe_lectern@t=0.2 peak HDR must stay <= ${MAX_LECTERN_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `glacial_astrolabe_lectern must expose >= 1 visible frost-aura shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let prevSnap = snapA;
    let worldPosDelta = 0;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      worldPosDelta += l1Diff(prevSnap.worldPositions, currSnap.worldPositions);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_LECTERN_HDR + HDR_EPS,
        `glacial_astrolabe_lectern@step-${step} peak HDR must stay <= ${MAX_LECTERN_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `glacial_astrolabe_lectern@step-${step}`);
      prevSnap = currSnap;
    }

    const snapB = prevSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'glacial_astrolabe_lectern shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `glacial_astrolabe_lectern frost-aura shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const localPosDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accPosDelta, 0);
    const posDelta = Math.max(localPosDelta, worldPosDelta);
    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);

    assert.ok(
      posDelta + rotDelta > 0.02,
      `glacial_astrolabe_lectern counter-rotating armillary rings & hovering cryo-star prism must animate visibly across t = 0.2 -> 1.4 (posDelta=${posDelta.toFixed(5)}, rotDelta=${rotDelta.toFixed(5)})`,
    );
    assert.ok(
      posDelta + rotDelta + shaderTimeDelta > 0.2,
      `glacial_astrolabe_lectern posDelta + rotDelta + shaderTimeDelta must exceed 0.20 (posDelta=${posDelta.toFixed(5)}, rotDelta=${rotDelta.toFixed(5)}, shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'glacial_astrolabe_lectern@t=1.4');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 5. `tempest_spire_belltower` & `nightlord_eclipse_cenotaph` Live Articulated Animations
// ----------------------------------------------------------------------------

test('tempest_spire_belltower swings bronze resonance bell & clapper + advances gale shockwave shader uTime (rotDelta + shaderTimeDelta > 0.12, <= 1.77 HDR) and nightlord_eclipse_cenotaph orbits/levitates Dark-Sun urn & twin rune tablets + advances eclipse filament shader uTime (posDelta + rotDelta + shaderTimeDelta > 0.15, <= 1.79 HDR) across t = 0.2 -> 1.4', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(30.0, groundY, 0.0);

  // Part A: tempest_spire_belltower
  {
    const view = new CitadelRelicsView();
    view.syncRelics([
      makeRelic('anim-belltower', 'tempest_spire_belltower', 0, groundY, 0, {
        active: true,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'tempest_spire_belltower@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_BELLTOWER_HDR + HDR_EPS,
      `tempest_spire_belltower@t=0.2 peak HDR must stay <= ${MAX_BELLTOWER_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `tempest_spire_belltower must expose >= 1 visible gale shockwave shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let lastSnap = snapA;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_BELLTOWER_HDR + HDR_EPS,
        `tempest_spire_belltower@step-${step} peak HDR must stay <= ${MAX_BELLTOWER_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `tempest_spire_belltower@step-${step}`);
      lastSnap = currSnap;
    }

    const snapB = lastSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'tempest_spire_belltower shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `tempest_spire_belltower gale shockwave shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);
    assert.ok(
      rotDelta > 0.02,
      `tempest_spire_belltower bronze resonance bell & articulated clapper must swing visibly across t = 0.2 -> 1.4 (rotDelta=${rotDelta.toFixed(5)})`,
    );
    assert.ok(
      rotDelta + shaderTimeDelta > 0.12,
      `tempest_spire_belltower rotDelta + shaderTimeDelta must exceed 0.12 (rotDelta=${rotDelta.toFixed(5)}, shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'tempest_spire_belltower@t=1.4');
    view.dispose();
  }

  // Part B: nightlord_eclipse_cenotaph
  {
    const view = new CitadelRelicsView();
    view.syncRelics([
      makeRelic('anim-cenotaph', 'nightlord_eclipse_cenotaph', 0, groundY, 0, {
        active: true,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.2, farCam);

    assertCraftStandards(view.group, 'nightlord_eclipse_cenotaph@t=0.2');
    const snapA = captureVisibleSnapshot(view.group);
    assert.ok(
      snapA.hdrPeakChannel <= MAX_CENOTAPH_HDR + HDR_EPS,
      `nightlord_eclipse_cenotaph@t=0.2 peak HDR must stay <= ${MAX_CENOTAPH_HDR} (got ${snapA.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      snapA.shaderTimes.length >= 1,
      `nightlord_eclipse_cenotaph must expose >= 1 visible eclipse filament shader with uTime (got ${snapA.shaderTimes.length})`,
    );

    const tracks = beginMotionTracking(view.group);
    let prevSnap = snapA;
    let worldPosDelta = 0;
    for (let step = 1; step <= 24; step++) {
      const simTime = 0.2 + step * 0.05;
      view.update(0.05, simTime, farCam);
      sampleMotionTracking(view.group, tracks);

      const currSnap = captureVisibleSnapshot(view.group);
      worldPosDelta += l1Diff(prevSnap.worldPositions, currSnap.worldPositions);
      assert.ok(
        currSnap.hdrPeakChannel <= MAX_CENOTAPH_HDR + HDR_EPS,
        `nightlord_eclipse_cenotaph@step-${step} peak HDR must stay <= ${MAX_CENOTAPH_HDR} (got ${currSnap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `nightlord_eclipse_cenotaph@step-${step}`);
      prevSnap = currSnap;
    }

    const snapB = prevSnap;
    assert.equal(
      snapB.shaderTimes.length,
      snapA.shaderTimes.length,
      'nightlord_eclipse_cenotaph shader count must remain consistent across t = 0.2 -> 1.4',
    );
    let shaderTimeDelta = 0;
    for (let i = 0; i < snapA.shaderTimes.length; i++) {
      const dtUniform = snapB.shaderTimes[i] - snapA.shaderTimes[i];
      assert.ok(
        dtUniform > 0.1,
        `nightlord_eclipse_cenotaph eclipse filament shader uTime[${i}] must advance cleanly (${snapA.shaderTimes[i]} -> ${snapB.shaderTimes[i]})`,
      );
      shaderTimeDelta += dtUniform;
    }

    const localPosDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accPosDelta, 0);
    const posDelta = Math.max(localPosDelta, worldPosDelta);
    const rotDelta = [...tracks.values()].reduce((sum, tr) => sum + tr.accRotAbsDelta, 0);

    assert.ok(
      posDelta + rotDelta > 0.02,
      `nightlord_eclipse_cenotaph Dark-Sun reliquary urn & twin rune tablets must orbit/levitate visibly across t = 0.2 -> 1.4 (posDelta=${posDelta.toFixed(5)}, rotDelta=${rotDelta.toFixed(5)})`,
    );
    assert.ok(
      posDelta + rotDelta + shaderTimeDelta > 0.15,
      `nightlord_eclipse_cenotaph posDelta + rotDelta + shaderTimeDelta must exceed 0.15 (posDelta=${posDelta.toFixed(5)}, rotDelta=${rotDelta.toFixed(5)}, shaderTimeDelta=${shaderTimeDelta.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'nightlord_eclipse_cenotaph@t=1.4');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 6. Smooth Resonance Ramp (`setRelicActive`) & Proximity Boost (`camPos` within 10.0m)
// ----------------------------------------------------------------------------

test('CitadelRelicsView smoothly ramps getResonanceFactor monotonically via setRelicActive(id, true) with active HDR brightening (activeHdrSum > idleHdrSum, <= 1.805 HDR) across all 4 kinds and boosts resonance via camPos proximity (FAR (30,64,0) < 0.05 -> CLOSE (2,64,0) > 0.65 within 10.0m)', () => {
  const groundY = 64.0;
  const farCam = new THREE.Vector3(30.0, groundY, 0.0);
  const closeCam = new THREE.Vector3(2.0, groundY, 0.0);

  // Part A: Smooth monotonic 20-frame setRelicActive(id, true) ramp without snap + HDR brightening
  {
    const id = 'relic-ramp-throne';
    const view = new CitadelRelicsView();
    view.syncRelics([
      makeRelic(id, 'sunforged_sovereign_throne', 0, groundY, 0, {
        active: false,
        snapActive: true,
      }),
    ]);
    view.update(1 / 60, 0.1, farCam);

    const idleResonance = view.getResonanceFactor(id);
    assert.ok(
      idleResonance < 0.05,
      `initial snapped dormant getResonanceFactor(${id}) must be < 0.05 (got ${idleResonance.toFixed(5)})`,
    );
    const idleSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      idleSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `dormant relic peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${idleSnap.hdrPeakChannel.toFixed(4)})`,
    );

    // Activate via setRelicActive(id, true) WITHOUT snap and tick 20 frames
    assert.equal(
      view.setRelicActive(id, true),
      true,
      `setRelicActive(${id}, true) must return true for a mounted relic`,
    );

    let prevResonance = view.getResonanceFactor(id);
    let sawIntermediate = false;
    const rampFrames = 20;
    const rampDt = 1 / 30;
    for (let frame = 1; frame <= rampFrames; frame++) {
      view.update(rampDt, 0.1 + frame * rampDt, farCam);
      const curResonance = view.getResonanceFactor(id);
      assert.ok(
        Number.isFinite(curResonance) && curResonance >= 0 && curResonance <= 1,
        `frame ${frame}: getResonanceFactor must stay finite in [0, 1] (got ${curResonance})`,
      );
      assert.ok(
        curResonance >= prevResonance - 1e-6,
        `frame ${frame}: resonance ramp must be monotonically non-decreasing (${prevResonance.toFixed(5)} -> ${curResonance.toFixed(5)})`,
      );
      if (frame === 1) {
        assert.ok(
          curResonance > 0.0 && curResonance < 0.95,
          `frame 1: setRelicActive without snap must ramp smoothly instead of teleporting to 1.0 (got ${curResonance.toFixed(5)})`,
        );
      }
      if (curResonance > 0.05 && curResonance < 0.95) {
        sawIntermediate = true;
      }

      const snap = captureVisibleSnapshot(view.group);
      assert.ok(
        snap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `frame ${frame}: active ramp peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
      assertAllTransformsFinite(view.group, `relic-ramp-frame-${frame}`);
      prevResonance = curResonance;
    }

    assert.equal(
      sawIntermediate,
      true,
      'smooth setRelicActive(id, true) ramp must pass through intermediate values in (0.05, 0.95)',
    );
    assert.ok(
      prevResonance > idleResonance + 0.25,
      `after ${rampFrames} frames, getResonanceFactor must ramp upward substantially toward 1 (${idleResonance.toFixed(5)} -> ${prevResonance.toFixed(5)})`,
    );

    // Continue ticking to settle near 1.0 and confirm active HDR brightening
    for (let frame = rampFrames + 1; frame <= 60; frame++) {
      view.update(rampDt, 0.1 + frame * rampDt, farCam);
      const curResonance = view.getResonanceFactor(id);
      assert.ok(
        curResonance >= prevResonance - 1e-6 && curResonance <= 1,
        `settle frame ${frame}: getResonanceFactor must stay monotonic in [0, 1] (${prevResonance.toFixed(5)} -> ${curResonance.toFixed(5)})`,
      );
      prevResonance = curResonance;
    }
    assert.ok(
      prevResonance > 0.85,
      `settled resonance factor must approach 1.0 (got ${prevResonance.toFixed(5)})`,
    );

    const activeSnap = captureVisibleSnapshot(view.group);
    assert.ok(
      activeSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `active relic peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${activeSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assert.ok(
      activeSnap.hdrBrightnessSum > idleSnap.hdrBrightnessSum,
      `active relic HDR sum must brighten over dormant (idle=${idleSnap.hdrBrightnessSum.toFixed(4)}, active=${activeSnap.hdrBrightnessSum.toFixed(4)})`,
    );
    assertCraftStandards(view.group, 'relic-ramp-active');
    view.dispose();
  }

  // Part B: Phase-matched dormant vs active HDR glow comparison across all 4 relic kinds
  for (const kind of EXPECTED_KINDS) {
    const idleView = new CitadelRelicsView();
    idleView.syncRelics([
      makeRelic(`cmp-idle-${kind}`, kind, 0, groundY, 0, {
        active: false,
        snapActive: true,
      }),
    ]);
    idleView.update(1 / 60, 1.0, farCam);
    const idleSnap = captureVisibleSnapshot(idleView.group);
    assert.ok(
      idleSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `${kind}@dormant peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${idleSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertCraftStandards(idleView.group, `${kind}@dormant`);
    idleView.dispose();

    const activeView = new CitadelRelicsView();
    activeView.syncRelics([
      makeRelic(`cmp-active-${kind}`, kind, 0, groundY, 0, {
        active: true,
        snapActive: true,
      }),
    ]);
    activeView.update(1 / 60, 1.0, farCam);
    const activeSnap = captureVisibleSnapshot(activeView.group);
    assert.ok(
      activeSnap.hdrPeakChannel <= MAX_HDR_UNIFORM,
      `${kind}@active peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${activeSnap.hdrPeakChannel.toFixed(4)})`,
    );
    assertCraftStandards(activeView.group, `${kind}@active`);
    activeView.dispose();

    assert.ok(
      activeSnap.hdrBrightnessSum > idleSnap.hdrBrightnessSum,
      `${kind}: active citadel relic must brighten HDR glow over dormant (idle=${idleSnap.hdrBrightnessSum.toFixed(4)}, active=${activeSnap.hdrBrightnessSum.toFixed(4)})`,
    );
  }

  // Part C: camPos proximity boost (FAR (30, 64, 0) holds < 0.05 -> CLOSE (2, 64, 0) raises > 0.65)
  {
    const id = 'relic-prox-cenotaph';
    const view = new CitadelRelicsView();
    view.syncRelics([
      makeRelic(id, 'nightlord_eclipse_cenotaph', 0, groundY, 0, {
        active: false,
        snapActive: true,
      }),
    ]);

    // Camera FAR at (30, 64, 0) — outside CITADEL_RELIC_PROXIMITY_RADIUS === 10.0m
    for (let tick = 1; tick <= 20; tick++) {
      view.update(1 / 30, tick * (1 / 30), farCam);
      const snap = captureVisibleSnapshot(view.group);
      assert.ok(
        snap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `proximity@FAR tick ${tick} peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
    }
    const farResonance = view.getResonanceFactor(id);
    assert.ok(
      farResonance < 0.05,
      `camPos FAR (30, 64, 0) > 10.0m must keep getResonanceFactor < 0.05 (got ${farResonance.toFixed(5)})`,
    );

    // Camera CLOSE at (2, 64, 0) — well inside CITADEL_RELIC_PROXIMITY_RADIUS === 10.0m
    let prevResonance = farResonance;
    let sawIntermediate = false;
    for (let tick = 1; tick <= 60; tick++) {
      // Alternate Vector3 and plain { x, y, z } literal to verify both accepted camPos shapes
      const camArg = tick % 2 === 0 ? { x: 2.0, y: groundY, z: 0.0 } : closeCam;
      view.update(1 / 30, 1.0 + tick * (1 / 30), camArg);
      const curResonance = view.getResonanceFactor(id);
      assert.ok(
        Number.isFinite(curResonance) && curResonance >= 0 && curResonance <= 1,
        `proximity@CLOSE tick ${tick}: getResonanceFactor must stay finite in [0, 1] (got ${curResonance})`,
      );
      assert.ok(
        curResonance >= prevResonance - 1e-6,
        `proximity@CLOSE tick ${tick}: proximity resonance boost must rise monotonically (${prevResonance.toFixed(5)} -> ${curResonance.toFixed(5)})`,
      );
      if (curResonance > 0.05 && curResonance < 0.65) {
        sawIntermediate = true;
      }
      const snap = captureVisibleSnapshot(view.group);
      assert.ok(
        snap.hdrPeakChannel <= MAX_HDR_UNIFORM,
        `proximity@CLOSE tick ${tick} peak HDR must stay <= ${MAX_HDR_UNIFORM} (got ${snap.hdrPeakChannel.toFixed(4)})`,
      );
      prevResonance = curResonance;
    }

    assert.equal(
      sawIntermediate,
      true,
      'camPos proximity boost must ramp smoothly rather than snapping instantaneously',
    );
    assert.ok(
      prevResonance > 0.65,
      `camPos CLOSE (2, 64, 0) within 10.0m must smoothly raise getResonanceFactor > 0.65 (got ${prevResonance.toFixed(5)})`,
    );

    assertCraftStandards(view.group, 'proximity@CLOSE');
    view.dispose();
  }
});

// ----------------------------------------------------------------------------
// 7. 12-Slot Pooling Capacity & Lifecycle (`setRelic`, `removeRelic`, `syncRelics`, `setRelicActive`, `clear`)
// ----------------------------------------------------------------------------

test('CitadelRelicsView allocates a 12-slot pool by default, mounts 12 simultaneous relics via setRelic, returns false on a 13th, handles syncRelics upserts/kind-swaps/drops, removeRelic & setRelicActive return codes, and clear()', () => {
  const scene = new THREE.Scene();
  const view = new CitadelRelicsView(scene);
  const farCam = new THREE.Vector3(60, 64, 60);

  assert.equal(
    view.maxSlots,
    12,
    `default CitadelRelicsView pool size must be 12 (got ${view.maxSlots})`,
  );
  assert.equal(view.activeCount(), 0, 'fresh CitadelRelicsView must start with activeCount() === 0');
  assert.deepEqual(
    [...view.getActiveIds()],
    [],
    'fresh CitadelRelicsView must start with empty getActiveIds()',
  );
  assert.equal(
    view.getResonanceFactor('missing-relic'),
    0,
    'getResonanceFactor for unknown id must safely return 0',
  );
  assert.equal(
    view.setRelicActive('missing-relic', true),
    false,
    'setRelicActive for unknown id must safely return false',
  );
  assert.equal(
    view.removeRelic('missing-relic'),
    false,
    'removeRelic for unknown id must safely return false',
  );

  // Mount 12 simultaneous relics via setRelic filling the full default pool
  const twelveRelics: CitadelRelicSlot[] = [];
  const fullPoolIds: string[] = [];
  for (let i = 0; i < 12; i++) {
    const id = `pool-relic-${String(i).padStart(2, '0')}`;
    const kind = EXPECTED_KINDS[i % EXPECTED_KINDS.length];
    fullPoolIds.push(id);
    const entry = makeRelic(id, kind, (i % 4) * 14 - 21, 64.0, Math.floor(i / 4) * 14 - 14, {
      active: i % 2 === 0,
      snapActive: true,
    });
    twelveRelics.push(entry);
    assert.equal(
      view.setRelic(entry),
      true,
      `setRelic(${id}) must return true while pool has capacity`,
    );
  }
  view.update(1 / 60, 0.5, farCam);

  assert.equal(view.activeCount(), 12, 'mounting 12 relics must set activeCount() === 12');
  assert.equal(view.getActiveIds().length, 12, 'getActiveIds().length must be 12');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [...fullPoolIds].sort(),
    'getActiveIds() must contain all 12 mounted relic IDs',
  );
  assertAllTransformsFinite(view.group, '12-slot-full-pool');

  // 13th relic beyond 12-slot capacity must cleanly return false without throwing
  const overflowRelic = makeRelic(
    'pool-relic-overflow-13',
    'nightlord_eclipse_cenotaph',
    120,
    64,
    120,
    {
      active: true,
      snapActive: true,
    },
  );
  let overflowResult = true;
  assert.doesNotThrow(() => {
    overflowResult = view.setRelic(overflowRelic);
  }, 'mounting a 13th relic beyond 12-slot capacity must not throw');
  assert.equal(overflowResult, false, '13th relic via setRelic must cleanly return false');
  view.update(1 / 60, 0.6, farCam);
  assert.equal(view.activeCount(), 12, '13th relic must not inflate activeCount() beyond 12');
  assert.equal(view.getActiveIds().length, 12, '13th relic must not expand getActiveIds() beyond 12');
  assert.equal(
    view.getActiveIds().includes('pool-relic-overflow-13'),
    false,
    '13th overflow relic must not be inserted into active IDs',
  );

  // Updating an existing mounted relic while pool is full must succeed
  assert.equal(
    view.setRelic({ ...twelveRelics[0], yaw: 1.25 }),
    true,
    'upserting an existing relic ID via setRelic when pool is full must return true',
  );
  assert.equal(view.activeCount(), 12, 'in-place upsert must preserve activeCount() === 12');

  // removeRelic return codes & hiding
  const beforeRemoveVisible = captureVisibleSnapshot(view.group).visibleMeshCount;
  assert.equal(
    view.removeRelic(twelveRelics[0].id),
    true,
    'removeRelic must return true for a mounted relic ID',
  );
  assert.equal(view.activeCount(), 11, 'removeRelic must decrement activeCount() to 11');
  assert.equal(
    view.getActiveIds().includes(twelveRelics[0].id),
    false,
    'removed relic ID must be excluded from getActiveIds()',
  );
  assert.ok(
    captureVisibleSnapshot(view.group).visibleMeshCount < beforeRemoveVisible,
    'removeRelic must hide meshes of the removed slot',
  );
  assert.equal(
    view.removeRelic(twelveRelics[0].id),
    false,
    'second removeRelic on already-removed ID must return false',
  );

  // clear() resets activeCount() to 0, clears getActiveIds(), and hides all meshes
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  assert.deepEqual([...view.getActiveIds()], [], 'clear() must empty getActiveIds()');
  assert.equal(
    captureVisibleSnapshot(view.group).visibleMeshCount,
    0,
    'clear() must hide all citadel relic meshes',
  );

  // syncRelics upserts, kind-swaps & drops (hiding dropped slots)
  const fourRelics = makeAllFourRelics(64.0, { active: true, snapActive: true });
  view.syncRelics(fourRelics, 1 / 60, 0.7, farCam);
  assert.equal(view.activeCount(), 4, 'syncRelics with 4 entries must set activeCount() === 4');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    fourRelics.map((r) => r.id).sort(),
    'getActiveIds() must match all 4 mounted relics',
  );
  const snapFour = captureVisibleSnapshot(view.group);
  assert.ok(snapFour.visibleMeshCount >= 16, 'all 4 mounted relics must be visible');

  // Upsert coords/yaw/scale and kind-swap relic-throne-1 -> glacial_astrolabe_lectern
  const swappedRelics: CitadelRelicSlot[] = [
    makeRelic(fourRelics[0].id, 'glacial_astrolabe_lectern', -18, 64.0, -10, {
      yaw: 0.9,
      scale: 1.05,
      active: true,
      snapActive: true,
    }),
    fourRelics[1],
    fourRelics[2],
    fourRelics[3],
  ];
  view.syncRelics(swappedRelics, 1 / 60, 0.8, farCam);
  assert.equal(view.activeCount(), 4, 'upserts & kind-swaps must keep activeCount() === 4');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    fourRelics.map((r) => r.id).sort(),
    'kind-swap on existing slot must keep active IDs intact',
  );
  assertAllTransformsFinite(view.group, 'upsert-and-kind-swap');

  // setRelicActive return codes (including snap flag)
  assert.equal(
    view.setRelicActive(fourRelics[0].id, false, true),
    true,
    'setRelicActive must return true for an active relic ID',
  );
  view.update(1 / 60, 0.82, farCam);
  assert.ok(
    view.getResonanceFactor(fourRelics[0].id) < 0.05,
    'setRelicActive(id, false, true) must snap resonance factor to dormant (< 0.05)',
  );
  assert.equal(
    view.setRelicActive(fourRelics[0].id, true, true),
    true,
    'setRelicActive(id, true, true) must return true for an active relic ID',
  );
  view.update(1 / 60, 0.84, farCam);
  assert.ok(
    view.getResonanceFactor(fourRelics[0].id) > 0.95,
    'setRelicActive(id, true, true) must snap resonance factor to active (> 0.95)',
  );
  assert.equal(
    view.setRelicActive('non-existent-relic-id', true),
    false,
    'setRelicActive must return false for a missing relic ID',
  );

  // Drop 2 relics via syncRelics -> dropped slots must be hidden and excluded from getActiveIds()
  view.syncRelics([swappedRelics[0], swappedRelics[2]], 1 / 60, 0.9, farCam);
  assert.equal(view.activeCount(), 2, 'syncRelics dropping 2 entries must set activeCount() === 2');
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    [swappedRelics[0].id, swappedRelics[2].id].sort(),
    'getActiveIds() must reflect the 2 remaining relics',
  );
  const snapTwo = captureVisibleSnapshot(view.group);
  assert.ok(
    snapTwo.visibleMeshCount < snapFour.visibleMeshCount,
    `dropped relic slots must be hidden (${snapTwo.visibleMeshCount} < ${snapFour.visibleMeshCount})`,
  );
  assert.equal(
    view.setRelicActive(fourRelics[1].id, true),
    false,
    'setRelicActive must return false for a dropped relic ID',
  );
  assert.equal(
    view.removeRelic(fourRelics[1].id),
    false,
    'removeRelic must return false for a dropped relic ID',
  );

  // syncRelics with 13 entries must cleanly cap at 12 without throwing
  assert.doesNotThrow(
    () => view.syncRelics([...twelveRelics, overflowRelic], 1 / 60, 1.0, farCam),
    'syncRelics with 13 entries beyond 12-slot capacity must not throw',
  );
  assert.equal(view.activeCount(), 12, 'syncRelics must cap activeCount() at 12');
  assert.equal(
    view.getActiveIds().includes('pool-relic-overflow-13'),
    false,
    'syncRelics must ignore 13th overflow relic',
  );

  // Final clear() resets to 0 and hides all meshes
  view.clear();
  assert.equal(view.activeCount(), 0, 'clear() must reset activeCount() to 0');
  assert.equal(
    captureVisibleSnapshot(view.group).visibleMeshCount,
    0,
    'clear() must hide all citadel relic meshes',
  );

  view.dispose();
});

// ----------------------------------------------------------------------------
// 8. 120-Frame Performance Budget, Bad-Input Resilience & Idempotent dispose()
// ----------------------------------------------------------------------------

test('CitadelRelicsView meets 120-frame budget across 8 active relics (< 300ms), resists NaN/Infinity/negative/huge bad inputs & unknown kind with clean recovery, and disposes idempotently', () => {
  const scene = new THREE.Scene();
  const view = new CitadelRelicsView(scene);
  const camPos = new THREE.Vector3(0, 64, 0);

  const eightRelics = makeEightRelics(64.0);
  view.syncRelics(eightRelics, 1 / 60, 1.0, camPos);
  assert.equal(view.activeCount(), 8, 'all 8 benchmark relics must be active');

  // Warm up 5 frames
  for (let i = 0; i < 5; i++) {
    camPos.set(Math.sin(i) * 18, 64, Math.cos(i) * 18);
    view.update(1 / 60, 1.0 + i * (1 / 60), camPos);
  }

  // 120-frame zero-hitch budget across 8 active citadel relics
  const t0 = performance.now();
  for (let frame = 0; frame < 120; frame++) {
    const t = 2.0 + frame * (1 / 60);
    camPos.set(Math.sin(t) * 20, 64, Math.cos(t) * 18);
    view.update(1 / 60, t, camPos);
  }
  const elapsedMs = performance.now() - t0;
  assert.ok(
    elapsedMs < 300,
    `120-frame CitadelRelicsView budget (8 active relics) exceeded: total=${elapsedMs.toFixed(2)}ms (limit < 300ms)`,
  );
  assertAllTransformsFinite(view.group, '120-frame-benchmark');
  assertCraftStandards(view.group, '120-frame-benchmark');

  // NaN / Infinity / negative / huge dt, time, coords, yaw, scale, activeBlend, camPos & unknown kind resilience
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
    assertAllTransformsFinite(view.group, `bad update #${i}`);
    for (const r of eightRelics) {
      const rf = view.getResonanceFactor(r.id);
      assert.ok(
        Number.isFinite(rf) && rf >= 0 && rf <= 1,
        `bad update #${i}: getResonanceFactor(${r.id}) must remain finite in [0, 1] (got ${rf})`,
      );
    }
  }

  const badEntries: CitadelRelicSlot[] = [
    makeRelic(
      'bad-coords',
      'sunforged_sovereign_throne',
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
    ),
    makeRelic('bad-yaw-scale', 'glacial_astrolabe_lectern', 0, 64, 0, {
      yaw: Number.NaN,
      scale: Number.POSITIVE_INFINITY,
    }),
    makeRelic('bad-scale-neg', 'tempest_spire_belltower', 0, 64, 0, {
      yaw: Number.POSITIVE_INFINITY,
      scale: -3.5,
    }),
    makeRelic('bad-scale-zero', 'nightlord_eclipse_cenotaph', 0, 64, 0, { scale: 0 }),
    makeRelic('bad-scale-huge', 'nightlord_eclipse_cenotaph', 0, 64, 0, { scale: 1e9 }),
    makeRelic('bad-blend-nan', 'sunforged_sovereign_throne', 0, 64, 0, {
      activeBlend: Number.NaN,
      snapActive: true,
    } as unknown as Partial<CitadelRelicSlot>),
    makeRelic('bad-blend-inf', 'glacial_astrolabe_lectern', 0, 64, 0, {
      activeBlend: Number.POSITIVE_INFINITY,
      snapActive: true,
    } as unknown as Partial<CitadelRelicSlot>),
    makeRelic('bad-blend-neginf', 'tempest_spire_belltower', 0, 64, 0, {
      activeBlend: Number.NEGATIVE_INFINITY,
      snapActive: true,
    } as unknown as Partial<CitadelRelicSlot>),
    makeRelic('bad-blend-neg', 'nightlord_eclipse_cenotaph', 0, 64, 0, {
      activeBlend: -4.2,
      snapActive: true,
    } as unknown as Partial<CitadelRelicSlot>),
    makeRelic('bad-blend-huge', 'glacial_astrolabe_lectern', 0, 64, 0, {
      activeBlend: 1e6,
      snapActive: true,
    } as unknown as Partial<CitadelRelicSlot>),
    makeRelic('bad-kind', 'unknown_citadel_relic' as unknown as CitadelRelicKind, 0, 64, 0),
  ];

  const badCamPos = new THREE.Vector3(
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  );
  assert.doesNotThrow(
    () => view.syncRelics(badEntries, Number.NaN, Number.POSITIVE_INFINITY, badCamPos),
    'syncRelics with bad coordinates/yaw/scale/activeBlend/unknown kind must not throw',
  );
  assert.doesNotThrow(
    () => view.update(Number.NaN, Number.POSITIVE_INFINITY, badCamPos),
    'update after bad syncRelics must not throw',
  );
  assertAllTransformsFinite(view.group, 'bad syncRelics & update');

  // Post-bad-input recovery
  camPos.set(0, 64, 0);
  view.syncRelics(eightRelics, 1 / 60, 6.0, camPos);
  assert.equal(
    view.activeCount(),
    8,
    'view must recover cleanly to 8 active relics after NaN/bad inputs',
  );
  assert.deepEqual(
    [...view.getActiveIds()].sort(),
    eightRelics.map((r) => r.id).sort(),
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
  assert.equal(
    view.setRelic(eightRelics[0]),
    false,
    'setRelic() after dispose() must safely return false',
  );
  assert.equal(
    view.removeRelic(eightRelics[0].id),
    false,
    'removeRelic() after dispose() must safely return false',
  );
  assert.doesNotThrow(
    () => view.syncRelics(eightRelics, 1 / 60, 7.0, camPos),
    'syncRelics() after dispose() must be a safe no-op',
  );
  assert.equal(
    view.setRelicActive(eightRelics[0].id, true),
    false,
    'setRelicActive() after dispose() must safely return false',
  );
  assert.doesNotThrow(
    () => view.update(1 / 60, 7.1, camPos),
    'update() after dispose() must be a safe no-op',
  );
  assert.equal(
    view.getResonanceFactor(eightRelics[0].id),
    0,
    'getResonanceFactor() after dispose() must safely return 0',
  );
  assert.equal(view.activeCount(), 0, 'post-dispose calls must keep activeCount() === 0');
  assert.deepEqual(
    [...view.getActiveIds()],
    [],
    'post-dispose calls must keep getActiveIds() empty',
  );
  assert.equal(view.group.parent, null, 'post-dispose calls must not re-attach group to scene');
});
