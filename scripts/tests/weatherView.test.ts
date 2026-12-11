// Unit tests for the Deterministic Biome Weather Cycle (`src/data/weather.ts`)
// and the Sculpted 3D Weather & Distant Waystone Leyline View (`src/render/weatherView.ts`):
// verifies deterministic zero-allocation weather sampling, biome/dimension mapping, override aliases,
// strict zero-BoxGeometry / zero-AdditiveBlending / NormalBlending / clamped-HDR <= 1.8 craft rules,
// instanced squall streaks & wind lean, forked 3D lightning bolts + scorch rings without whiteout,
// distant waystone leyline sky-ribbons, command parsing, clear(), and idempotent dispose().
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import * as THREE from 'three';
import { BIOME } from '../../src/data/biomes';
import {
  WEATHER_KINDS,
  WEATHER_OVERRIDE_MODES,
  type WeatherKind,
  type WeatherState,
  biomeWeatherProfile,
  createWeatherState,
  isWeatherKind,
  parseWeatherOverride,
  sampleWeatherState,
} from '../../src/data/weather';
import {
  LEYLINE_POOL_SIZE,
  LIGHTNING_POOL_SIZE,
  SQUALL_INSTANCE_COUNT,
  WEATHER_MAX_HDR,
  WeatherView,
  type WaystoneAnchor,
} from '../../src/render/weatherView';

const WEATHER_VIEW_SRC = path.resolve(process.cwd(), 'src/render/weatherView.ts');
const HDR_CAP = 1.8 + 1e-3;

function isEffectivelyVisible(obj: THREE.Object3D, stopAt: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (!cur.visible) return false;
    if (cur === stopAt) return true;
    cur = cur.parent;
  }
  return true;
}

function assertClampedRgb(r: number, g: number, b: number, ctx: string): void {
  assert.ok(
    Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b),
    `${ctx}: RGB (${r}, ${g}, ${b}) must be finite`,
  );
  assert.ok(
    r >= -1e-6 && g >= -1e-6 && b >= -1e-6 && r <= HDR_CAP && g <= HDR_CAP && b <= HDR_CAP,
    `${ctx}: RGB (${r.toFixed(3)}, ${g.toFixed(3)}, ${b.toFixed(3)}) must stay in [0, 1.8]`,
  );
}

function assertFiniteWeatherState(s: WeatherState, ctx: string): void {
  assert.ok(isWeatherKind(s.kind), `${ctx}: kind '${s.kind}' must be a valid WeatherKind`);
  assert.ok(
    Number.isFinite(s.intensity) && s.intensity >= 0 && s.intensity <= 1,
    `${ctx}: intensity (${s.intensity}) must be finite in [0, 1]`,
  );
  assert.ok(
    Number.isFinite(s.skyDarkening) && s.skyDarkening >= 0 && s.skyDarkening <= 1,
    `${ctx}: skyDarkening (${s.skyDarkening}) must be finite in [0, 1]`,
  );
  assert.ok(
    Number.isFinite(s.wx) && Number.isFinite(s.wz) && Number.isFinite(s.windSpeed),
    `${ctx}: wind (${s.wx}, ${s.wz}, ${s.windSpeed}) must be finite`,
  );
  assert.ok(
    Math.abs(s.windSpeed - Math.hypot(s.wx, s.wz)) < 1e-5,
    `${ctx}: windSpeed (${s.windSpeed}) must match hypot(wx, wz) (${Math.hypot(s.wx, s.wz)})`,
  );
  assert.ok(
    Number.isFinite(s.lightningCadence) && s.lightningCadence >= 0,
    `${ctx}: lightningCadence (${s.lightningCadence}) must be finite and >= 0`,
  );
  assert.ok(
    Number.isFinite(s.phase) && s.phase >= 0 && s.phase <= 1,
    `${ctx}: phase (${s.phase}) must be finite in [0, 1]`,
  );
}

function auditWeatherGraph(
  root: THREE.Object3D,
  label: string,
): { totalMeshes: number; visibleMeshes: number } {
  let totalMeshes = 0;
  let visibleMeshes = 0;

  root.traverse((obj) => {
    // Every transform on every object must stay finite
    assert.ok(
      Number.isFinite(obj.position.x) && Number.isFinite(obj.position.y) && Number.isFinite(obj.position.z) &&
      Number.isFinite(obj.rotation.x) && Number.isFinite(obj.rotation.y) && Number.isFinite(obj.rotation.z) &&
      Number.isFinite(obj.scale.x) && Number.isFinite(obj.scale.y) && Number.isFinite(obj.scale.z),
      `${label}: object transform must remain finite`,
    );

    if (!(obj instanceof THREE.Mesh)) return;
    totalMeshes++;
    if (isEffectivelyVisible(obj, root)) visibleMeshes++;

    // Zero BoxGeometry
    assert.equal(
      obj.geometry instanceof THREE.BoxGeometry || obj.geometry.type === 'BoxGeometry',
      false,
      `${label}: BoxGeometry is forbidden on WeatherView meshes`,
    );

    // Finite vertex positions
    const pos = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
    assert.ok(pos && pos.count > 0, `${label}: mesh must have a non-empty position attribute`);
    for (let i = 0; i < pos.count; i++) {
      assert.ok(
        Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)),
        `${label}: every vertex position must be finite`,
      );
    }

    // Vertex colors clamped <= 1.8
    const vCol = obj.geometry.attributes.color as THREE.BufferAttribute | undefined;
    if (vCol) {
      for (let i = 0; i < vCol.count; i++) {
        assertClampedRgb(vCol.getX(i), vCol.getY(i), vCol.getZ(i), `${label}: vertex color[${i}]`);
      }
    }

    // InstancedMesh matrices must be finite
    if (obj instanceof THREE.InstancedMesh) {
      const arr = obj.instanceMatrix.array as Float32Array;
      for (let i = 0; i < arr.length; i++) {
        assert.ok(Number.isFinite(arr[i]), `${label}: InstancedMesh matrix entry [${i}] must be finite`);
      }
      if (obj.instanceColor) {
        const cArr = obj.instanceColor.array as Float32Array;
        for (let i = 0; i < obj.count; i++) {
          assertClampedRgb(cArr[i * 3], cArr[i * 3 + 1], cArr[i * 3 + 2], `${label}: instanceColor[${i}]`);
        }
      }
    }

    // Materials: NormalBlending only, zero AdditiveBlending, finite & clamped <= 1.8 HDR
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      assert.notEqual(
        mat.blending,
        THREE.AdditiveBlending,
        `${label}: AdditiveBlending is forbidden on WeatherView materials`,
      );
      assert.equal(
        mat.blending,
        THREE.NormalBlending,
        `${label}: every WeatherView material must use THREE.NormalBlending`,
      );

      const mAny = mat as unknown as { color?: unknown; emissive?: unknown };
      if (mAny.color instanceof THREE.Color) {
        assertClampedRgb(mAny.color.r, mAny.color.g, mAny.color.b, `${label}: material.color`);
      }
      if (mAny.emissive instanceof THREE.Color) {
        assertClampedRgb(mAny.emissive.r, mAny.emissive.g, mAny.emissive.b, `${label}: material.emissive`);
      }

      if (mat instanceof THREE.ShaderMaterial) {
        for (const [uName, uniform] of Object.entries(mat.uniforms)) {
          const val = uniform?.value;
          if (typeof val === 'number') {
            assert.ok(Number.isFinite(val), `${label}: ShaderMaterial numeric uniform ${uName} must be finite`);
          } else if (val instanceof THREE.Color) {
            assertClampedRgb(val.r, val.g, val.b, `${label}: ShaderMaterial Color uniform ${uName}`);
          } else if (val instanceof THREE.Vector3) {
            assert.ok(
              Number.isFinite(val.x) && Number.isFinite(val.y) && Number.isFinite(val.z),
              `${label}: ShaderMaterial Vector3 uniform ${uName} must be finite`,
            );
            if (!/^(u)?(pos|center|origin|dir|lightDir|sunDir|axis|normal|offset|cam|wind|vel|scale|size|bounds|halfBox|box|extent)/i.test(uName)) {
              assertClampedRgb(val.x, val.y, val.z, `${label}: ShaderMaterial Vector3 uniform ${uName}`);
            }
          }
        }
      }
    }
  });

  return { totalMeshes, visibleMeshes };
}

function collectVisibleUTimes(root: THREE.Object3D): Map<string, number> {
  const times = new Map<string, number>();
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (!isEffectivelyVisible(obj, root)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (mat instanceof THREE.ShaderMaterial && mat.uniforms.uTime) {
        const val = mat.uniforms.uTime.value;
        if (typeof val === 'number') times.set(mat.uuid, val);
      }
    }
  });
  return times;
}

// ----------------------------------------------------------------------------
// 1. Deterministic Weather Cycle Tests (`src/data/weather.ts`)
// ----------------------------------------------------------------------------

test('sampleWeatherState is bit-deterministic, finite, zero-allocation with out, and resilient to edge-case inputs', () => {
  const seed = 1337;
  const clocks = [0, 0.12, 0.35, 1.47, 3.88, 7.21, 11.95];
  const combos: Array<[number, number]> = [
    [0, BIOME.plains],
    [0, BIOME.taiga],
    [0, BIOME.desert],
    [0, BIOME.bloomvale],
    [1, BIOME.hollows],
    [2, BIOME.rift],
  ];

  const reused = createWeatherState();
  for (const [dim, biomeId] of combos) {
    for (const clock of clocks) {
      const a = sampleWeatherState(seed, clock, dim, biomeId);
      const b = sampleWeatherState(seed, clock, dim, biomeId, null, reused);
      assert.strictEqual(b, reused, 'passing out returns the exact same WeatherState reference');
      assert.deepStrictEqual(a, b, `bit-identical weather for dim=${dim} biome=${biomeId} clock=${clock}`);
      assertFiniteWeatherState(a, `dim=${dim} biome=${biomeId} clock=${clock}`);
    }
  }

  // Edge cases: negative, NaN, and extreme clocks/seeds never produce NaN
  const edgeCases: Array<[number, number, number, number]> = [
    [seed, -4.75, 0, BIOME.plains],
    [seed, -1000.25, 0, BIOME.tundra],
    [seed, Number.NaN, 0, BIOME.forest],
    [seed, Number.POSITIVE_INFINITY, 1, BIOME.hollows],
    [seed, Number.NEGATIVE_INFINITY, 2, BIOME.rift],
    [Number.NaN, 1.5, Number.NaN, Number.NaN],
  ];
  for (const [s, c, d, b] of edgeCases) {
    const st = sampleWeatherState(s, c, d, b);
    assertFiniteWeatherState(st, `edge(${s},${c},${d},${b})`);
  }
});

test('biomeWeatherProfile and multi-day sampling cover all biome/dimension weather profiles, calm & storm windows', () => {
  // Cold Overworld biomes -> blizzard
  for (const b of [BIOME.taiga, BIOME.tundra, BIOME.peaks]) {
    const p = biomeWeatherProfile(0, b);
    assert.equal(p.primary, 'blizzard');
    assert.equal(p.severe, 'blizzard');
  }
  // Arid Overworld biomes -> dust_squall
  for (const b of [BIOME.desert, BIOME.savanna]) {
    const p = biomeWeatherProfile(0, b);
    assert.equal(p.primary, 'dust_squall');
    assert.equal(p.severe, 'dust_squall');
  }
  // Bloomvale -> petal_drift / rain
  const bloom = biomeWeatherProfile(0, BIOME.bloomvale);
  assert.equal(bloom.primary, 'petal_drift');
  assert.equal(bloom.severe, 'rain');
  // Temperate & wet Overworld biomes -> rain / storm
  for (const b of [BIOME.forest, BIOME.plains, BIOME.swamp, BIOME.ocean]) {
    const p = biomeWeatherProfile(0, b);
    assert.equal(p.primary, 'rain');
    assert.equal(p.severe, 'storm');
  }
  // Hollow (dim 1) -> ashfall
  assert.equal(biomeWeatherProfile(1, BIOME.hollows).primary, 'ashfall');
  assert.equal(biomeWeatherProfile(1, BIOME.plains).primary, 'ashfall');
  // Rift (dim 2) -> rift_squall
  assert.equal(biomeWeatherProfile(2, BIOME.rift).primary, 'rift_squall');
  assert.equal(biomeWeatherProfile(2, BIOME.plains).primary, 'rift_squall');

  // Multi-day sampling across clock = 0..12 in small steps
  const observedPlains = new Set<WeatherKind>();
  let plainsLightningSeen = false;
  const out = createWeatherState();
  for (let i = 0; i <= 240; i++) {
    const clock = i * 0.05;
    sampleWeatherState(42, clock, 0, BIOME.plains, null, out);
    assertFiniteWeatherState(out, `plains clock=${clock}`);
    observedPlains.add(out.kind);
    if (out.kind === 'storm' && out.lightningCadence > 0) plainsLightningSeen = true;
  }
  assert.ok(observedPlains.has('clear'), 'multi-day plains sampling includes calm clear windows');
  assert.ok(observedPlains.has('rain') || observedPlains.has('storm'), 'multi-day plains sampling includes active weather');
  assert.ok(observedPlains.has('storm'), 'multi-day plains sampling includes thunderstorm windows');
  assert.ok(plainsLightningSeen, 'thunderstorm windows produce lightningCadence > 0');

  // Verify biome-specific active kinds appear in multi-day sampling
  const checkBiomeKinds = (dim: number, biomeId: number, expected: WeatherKind[], label: string): void => {
    const seen = new Set<WeatherKind>();
    for (let i = 0; i <= 240; i++) {
      sampleWeatherState(42, i * 0.05, dim, biomeId, null, out);
      seen.add(out.kind);
    }
    for (const k of expected) {
      assert.ok(seen.has(k), `${label}: expected weather '${k}' across clock 0..12 (saw ${[...seen].join(', ')})`);
    }
  };
  checkBiomeKinds(0, BIOME.tundra, ['clear', 'blizzard'], 'Overworld tundra');
  checkBiomeKinds(0, BIOME.desert, ['clear', 'dust_squall'], 'Overworld desert');
  checkBiomeKinds(0, BIOME.bloomvale, ['clear', 'petal_drift'], 'Overworld bloomvale');
  checkBiomeKinds(1, BIOME.hollows, ['clear', 'ashfall'], 'Hollow dim=1');
  checkBiomeKinds(2, BIOME.rift, ['clear', 'rift_squall'], 'Rift dim=2');
});

test('all explicit weather overrides and parseWeatherOverride aliases resolve accurately', () => {
  const expectedKinds: WeatherKind[] = [
    'clear',
    'rain',
    'storm',
    'blizzard',
    'ashfall',
    'rift_squall',
    'dust_squall',
    'petal_drift',
  ];
  assert.deepStrictEqual([...WEATHER_KINDS], expectedKinds);
  assert.deepStrictEqual([...WEATHER_OVERRIDE_MODES], expectedKinds);

  for (const kind of expectedKinds) {
    assert.equal(isWeatherKind(kind), true, `isWeatherKind('${kind}') === true`);
    const parsed = parseWeatherOverride(kind);
    assert.equal(parsed.valid, true, `parseWeatherOverride('${kind}') valid`);
    assert.equal(parsed.override, kind);

    const st = sampleWeatherState(7, 1.23, 0, BIOME.plains, kind);
    assertFiniteWeatherState(st, `override:${kind}`);
    assert.equal(st.kind, kind);
    assert.equal(st.overridden, true);
    if (kind === 'clear') {
      assert.equal(st.intensity, 0);
      assert.equal(st.skyDarkening, 0);
      assert.equal(st.lightningCadence, 0);
    } else {
      assert.ok(st.intensity > 0.5, `override '${kind}' drives visible intensity (${st.intensity})`);
    }
  }
  assert.equal(isWeatherKind('not_a_weather'), false);

  // Aliases & auto/off/invalid handling
  assert.deepStrictEqual(parseWeatherOverride('auto'), { valid: true, override: null, label: 'auto' });
  assert.deepStrictEqual(parseWeatherOverride('off'), { valid: true, override: null, label: 'auto' });
  assert.deepStrictEqual(parseWeatherOverride('  AUTO  '), { valid: true, override: null, label: 'auto' });
  assert.deepStrictEqual(parseWeatherOverride('thunderstorm'), { valid: true, override: 'storm', label: 'storm' });
  assert.deepStrictEqual(parseWeatherOverride('snow'), { valid: true, override: 'blizzard', label: 'blizzard' });
  assert.deepStrictEqual(parseWeatherOverride('ash'), { valid: true, override: 'ashfall', label: 'ashfall' });

  for (const bad of ['', '   ', 'tornado', 'hurricane', 'invalid123', undefined]) {
    const res = parseWeatherOverride(bad);
    assert.equal(res.valid, false, `parseWeatherOverride(${JSON.stringify(bad)}) must be invalid`);
    assert.equal(res.override, null);
  }
});

// ----------------------------------------------------------------------------
// 2. Static Source & Runtime Scene Graph Craft Audit (`src/render/weatherView.ts`)
// ----------------------------------------------------------------------------

test('WeatherView source & runtime graph enforce zero BoxGeometry, zero AdditiveBlending, NormalBlending, and <= 1.8 HDR cap', () => {
  const src = fs.readFileSync(WEATHER_VIEW_SRC, 'utf8');
  assert.equal(/\bBoxGeometry\b/.test(src), false, 'src/render/weatherView.ts must contain ZERO BoxGeometry');
  assert.equal(/\bBoxBufferGeometry\b/.test(src), false, 'src/render/weatherView.ts must contain ZERO BoxBufferGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(src), false, 'src/render/weatherView.ts must contain ZERO AdditiveBlending');
  assert.equal(/\bNormalBlending\b/.test(src), true, 'src/render/weatherView.ts must explicitly use NormalBlending');
  assert.ok(/\b1\.8\b/.test(src), 'src/render/weatherView.ts must enforce the 1.8 HDR cap');

  assert.equal(WEATHER_MAX_HDR, 1.8, 'WEATHER_MAX_HDR === 1.8');
  assert.equal(SQUALL_INSTANCE_COUNT, 260, 'SQUALL_INSTANCE_COUNT === 260');
  assert.equal(LIGHTNING_POOL_SIZE, 4, 'LIGHTNING_POOL_SIZE === 4');
  assert.equal(LEYLINE_POOL_SIZE, 8, 'LEYLINE_POOL_SIZE === 8');

  const scene = new THREE.Scene();
  const view = new WeatherView(scene);
  assert.equal(scene.children.includes(view.group), true, 'WeatherView attaches view.group to scene');
  assert.ok(view.squallMesh instanceof THREE.InstancedMesh, 'view.squallMesh is an InstancedMesh');
  assert.equal(view.squallMesh.count, SQUALL_INSTANCE_COUNT, `squallMesh.count === ${SQUALL_INSTANCE_COUNT}`);

  // Activate storm + lightning + all 3 leyline variants simultaneously and audit the entire live scene graph
  const anchors: WaystoneAnchor[] = [
    { x: 55, y: 64, z: 12, kind: 'hearth' },
    { x: -88, y: 66, z: 24, kind: 'waystone' },
    { x: 120, y: 72, z: -48, kind: 'astral' },
  ];
  view.setOverride('storm');
  view.update(0.05, 1.0, 42, 0.5, 0, 64, 0, 0, BIOME.plains, anchors, 62);
  view.triggerLightning(24, 62, -18, 'storm');
  view.triggerLightning(-32, 62, 22, 'rift');
  view.update(0.03, 1.03, 42, 0.501, 0, 64, 0, 0, BIOME.plains, anchors, 62);

  const stats = auditWeatherGraph(view.group, 'full_active_weather');
  assert.ok(stats.totalMeshes >= 4, `expected rich sculpted WeatherView meshes (got ${stats.totalMeshes})`);
  assert.ok(stats.visibleMeshes >= 4, `expected active visible WeatherView meshes (got ${stats.visibleMeshes})`);

  view.dispose();
});

// ----------------------------------------------------------------------------
// 3. Dynamic Squall Streaks & Wind Lean Test
// ----------------------------------------------------------------------------

test('WeatherView updates squall streaks across all weather modes, hides in clear, and leans with wind', () => {
  const scene = new THREE.Scene();
  const view = new WeatherView(scene);
  let t = 0;

  // Clear weather hides squallMesh and drops skyDarkening to 0
  view.setOverride('clear');
  for (let i = 0; i < 4; i++) {
    t += 0.05;
    view.update(0.05, t, 42, 0.4 + t * 0.001, 0, 64, 0, 0, BIOME.plains, [], 62);
  }
  assert.equal(view.squallMesh.visible, false, 'squallMesh.visible must be false in clear weather');
  assert.equal(view.skyDarkening, 0, 'skyDarkening must be 0 in clear weather');

  const activeKinds: WeatherKind[] = ['storm', 'blizzard', 'ashfall', 'rift_squall', 'dust_squall', 'petal_drift'];
  const snapshots = new Map<WeatherKind, Float32Array>();

  for (const kind of activeKinds) {
    view.setOverride(kind);
    t += 0.05;
    view.update(0.05, t, 42, 0.5 + t * 0.002, 10, 64, -10, 0, BIOME.plains, [], 62);
    assert.equal(view.squallMesh.visible, true, `squallMesh.visible must be true in ${kind}`);
    assert.equal(view.state.kind, kind);

    const before = new Float32Array(view.squallMesh.instanceMatrix.array as Float32Array);
    for (let i = 0; i < 6; i++) {
      t += 0.05;
      view.update(0.05, t, 42, 0.5 + t * 0.002, 10, 64, -10, 0, BIOME.plains, [], 62);
    }
    const after = new Float32Array(view.squallMesh.instanceMatrix.array as Float32Array);
    snapshots.set(kind, after);

    let movedCount = 0;
    for (let i = 0; i < SQUALL_INSTANCE_COUNT; i++) {
      let diff = 0;
      for (let k = 0; k < 16; k++) {
        const a = after[i * 16 + k];
        assert.ok(Number.isFinite(a), `${kind}: squall instance[${i}] matrix[${k}] must be finite`);
        diff += Math.abs(a - before[i * 16 + k]);
      }
      if (diff > 1e-4) movedCount++;
    }
    assert.ok(
      movedCount > SQUALL_INSTANCE_COUNT * 0.5,
      `${kind}: squall instances must move across frames (moved ${movedCount}/${SQUALL_INSTANCE_COUNT})`,
    );

    auditWeatherGraph(view.group, `squall_${kind}`);
  }

  // Verify wind/mode change produces distinct orientations/scales (e.g. storm vs petal_drift)
  const stormMat = snapshots.get('storm')!;
  const petalMat = snapshots.get('petal_drift')!;
  let orientDiff = 0;
  for (let i = 0; i < SQUALL_INSTANCE_COUNT; i++) {
    // Compare upper 3x3 basis columns (rotation + scale / wind lean)
    for (const idx of [0, 1, 2, 4, 5, 6, 8, 9, 10]) {
      orientDiff += Math.abs(stormMat[i * 16 + idx] - petalMat[i * 16 + idx]);
    }
  }
  assert.ok(orientDiff > 1.0, `squall orientation/lean must visibly differ between storm and petal_drift (diff=${orientDiff.toFixed(3)})`);

  view.dispose();
});

// ----------------------------------------------------------------------------
// 4. Forked 3D Lightning Bolts & Scorch Ring Decay Test
// ----------------------------------------------------------------------------

test('WeatherView triggers storm & rift lightning bolts with bounded flash <= 0.35, decays cleanly, and auto-fires during storms', () => {
  const scene = new THREE.Scene();
  const view = new WeatherView(scene);

  // Start in clear so automatic storm cadence doesn't interfere with manual decay timing
  view.setOverride('clear');
  view.update(0.05, 1.0, 42, 0.2, 0, 64, 0, 0, BIOME.plains, [], 62);
  assert.equal(view.activeLightningCount, 0);
  assert.equal(view.lightningFlash, 0);

  // Manual trigger: storm & rift bolts
  view.triggerLightning(26, 62, -20, 'storm');
  view.triggerLightning(-38, 62, 18, 'rift');
  assert.equal(view.activeLightningCount, 2, 'triggerLightning increments activeLightningCount for storm + rift bolts');

  let t = 1.0;
  let peakFlash = view.lightningFlash;
  // Step a short frame so peak flash & active bolt meshes are populated
  t += 0.03;
  view.update(0.03, t, 42, 0.2, 0, 64, 0, 0, BIOME.plains, [], 62);
  peakFlash = Math.max(peakFlash, view.lightningFlash);
  assert.ok(view.activeLightningCount >= 1, 'bolts remain active shortly after strike');
  assert.ok(peakFlash > 0 && peakFlash <= 0.35 + 1e-6, `lightningFlash (${peakFlash}) must spike within (0, 0.35] (no whiteout)`);
  auditWeatherGraph(view.group, 'lightning_mid_strike');

  // Decay over ~1.2s in small steps, checking finite transforms and bounded flash throughout
  for (let i = 0; i < 24; i++) {
    t += 0.05;
    view.update(0.05, t, 42, 0.2, 0, 64, 0, 0, BIOME.plains, [], 62);
    assert.ok(
      Number.isFinite(view.lightningFlash) && view.lightningFlash >= 0 && view.lightningFlash <= 0.35 + 1e-6,
      `lightningFlash (${view.lightningFlash}) stays finite and <= 0.35 during decay`,
    );
  }
  assert.equal(view.activeLightningCount, 0, 'activeLightningCount decays cleanly to 0 after ~1.2s');
  assert.equal(view.lightningFlash, 0, 'lightningFlash decays cleanly to 0 after ~1.2s');

  // Automatic storm cadence triggers >= 1 bolt over several seconds of storm
  view.setOverride('storm');
  let autoBoltsObserved = 0;
  let maxAutoFlash = 0;
  for (let i = 0; i < 300; i++) {
    t += 0.05;
    view.update(0.05, t, 42, 0.5 + i * 0.0005, 0, 64, 0, 0, BIOME.plains, [], 62);
    if (view.activeLightningCount > 0) autoBoltsObserved++;
    maxAutoFlash = Math.max(maxAutoFlash, view.lightningFlash);
    assert.ok(view.lightningFlash <= 0.35 + 1e-6, 'auto storm lightningFlash never exceeds 0.35');
  }
  assert.ok(autoBoltsObserved >= 1, 'automatic storm cadence triggers at least 1 lightning bolt over 15s');
  assert.ok(maxAutoFlash > 0 && maxAutoFlash <= 0.35 + 1e-6, 'auto storm strike produces bounded flash');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 5. Distant Waystone Leyline Sky-Ribbons Test
// ----------------------------------------------------------------------------

test('WeatherView renders distant Waystone leyline sky-ribbons for hearth, waystone, and astral anchors and hides when empty', () => {
  const scene = new THREE.Scene();
  const view = new WeatherView(scene);
  view.setOverride('clear');

  const anchors: WaystoneAnchor[] = [
    { x: 58, y: 64, z: 0, kind: 'hearth' },
    { x: -72, y: 66, z: 58, kind: 'waystone' },
    { x: 112, y: 74, z: -86, kind: 'astral' },
  ];

  let t = 1.0;
  view.update(0.05, t, 42, 0.3, 0, 64, 0, 0, BIOME.plains, anchors, 62);
  assert.equal(view.activeLeylineCount, 3, 'all 3 distant anchors (45-160 blocks) activate leyline ribbons');

  auditWeatherGraph(view.group, 'leyline_ribbons_t1');
  const uTimesBefore = collectVisibleUTimes(view.group);
  assert.ok(uTimesBefore.size > 0, 'leyline shader materials expose uTime uniform');

  for (let i = 0; i < 10; i++) {
    t += 0.08;
    view.update(0.08, t, 42, 0.3, 0, 64, 0, 0, BIOME.plains, anchors, 62);
  }
  auditWeatherGraph(view.group, 'leyline_ribbons_t2');
  const uTimesAfter = collectVisibleUTimes(view.group);
  for (const [uuid, beforeVal] of uTimesBefore) {
    const afterVal = uTimesAfter.get(uuid);
    assert.ok(afterVal !== undefined && Number.isFinite(afterVal), 'leyline shader uTime stays finite');
    assert.ok(afterVal > beforeVal, `leyline shader uTime advances cleanly (${beforeVal} -> ${afterVal})`);
  }

  // Empty anchors hide all leylines
  t += 0.05;
  view.update(0.05, t, 42, 0.3, 0, 64, 0, 0, BIOME.plains, [], 62);
  assert.equal(view.activeLeylineCount, 0, 'empty anchors list hides all leylines');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 6. handleCommand(), clear(), and idempotent dispose() Test
// ----------------------------------------------------------------------------

test('WeatherView handleCommand(), clear(), and dispose() manage overrides, pools, and scene lifecycle cleanly', () => {
  const scene = new THREE.Scene();
  const view = new WeatherView(scene);

  // Command handling
  const rStorm = view.handleCommand('/weather storm');
  assert.ok(typeof rStorm === 'string' && rStorm.length > 0, '/weather storm returns confirmation text');
  assert.equal(view.getOverride(), 'storm');

  const rBliz = view.handleCommand('weather blizzard');
  assert.ok(typeof rBliz === 'string' && rBliz.length > 0, 'weather blizzard returns confirmation text');
  assert.equal(view.getOverride(), 'blizzard');

  const rAuto = view.handleCommand('weather auto');
  assert.ok(typeof rAuto === 'string' && rAuto.length > 0, 'weather auto returns confirmation text');
  assert.equal(view.getOverride(), null);

  assert.equal(view.handleCommand('other'), null, 'non-weather command returns null');
  assert.equal(view.handleCommand('/cutscene boss1'), null, 'unrelated slash command returns null');

  // Populate active lightning + leylines, then clear()
  const anchors: WaystoneAnchor[] = [
    { x: 65, y: 64, z: 20, kind: 'hearth' },
    { x: -100, y: 66, z: -40, kind: 'waystone' },
  ];
  view.setOverride('storm');
  view.update(0.05, 1.0, 42, 0.5, 0, 64, 0, 0, BIOME.plains, anchors, 62);
  view.triggerLightning(22, 62, -16, 'storm');
  view.update(0.02, 1.02, 42, 0.5, 0, 64, 0, 0, BIOME.plains, anchors, 62);
  assert.ok(view.activeLightningCount >= 1);
  assert.equal(view.activeLeylineCount, 2);

  view.clear();
  assert.equal(view.activeLightningCount, 0, 'clear() resets active lightning count to 0');
  assert.equal(view.activeLeylineCount, 0, 'clear() hides active leylines');
  assert.equal(view.lightningFlash, 0, 'clear() resets lightningFlash to 0');

  // dispose() removes group from scene and is idempotent
  assert.doesNotThrow(() => view.dispose());
  assert.equal(scene.children.includes(view.group), false, 'dispose() detaches view.group from scene');
  assert.equal(scene.children.length, 0);
  assert.doesNotThrow(() => view.dispose(), 'second dispose() call is a safe no-op');
});
