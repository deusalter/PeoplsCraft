// Comprehensive unit tests for Sculpted 3D Combat VFX (`CombatVfxPool` — Wave R2).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  COMBAT_VFX_MAX_HDR,
  CombatVfxPool,
  DEFAULT_MAX_CRESCENT_SHARDS,
  DEFAULT_MAX_DODGE_VORTICES,
  DEFAULT_MAX_GROUND_SLAMS,
  DEFAULT_MAX_HIT_IMPACTS,
  DEFAULT_MAX_HIT_SHARDS,
  DEFAULT_MAX_PARRY_CLASHES,
  DEFAULT_MAX_ROCK_SPIKES,
  DEFAULT_MAX_SPARK_NEEDLES,
  DODGE_CRESCENT_COUNT,
  PARRY_SPARK_COUNT,
  SLAM_ROCK_SPIKE_COUNT,
  type CombatHitStyle,
  type CombatVfxStats,
} from '../../src/render/combatVfx';

const ALL_HIT_STYLES: readonly CombatHitStyle[] = [
  'melee',
  'crit',
  'void',
  'solar',
  'frost',
  'lightning',
];

function assertAllMaterialsAndBuffersValid(pool: CombatVfxPool, label: string): void {
  pool.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      assert.equal(obj.geometry instanceof THREE.BoxGeometry, false, `${label}: zero BoxGeometry`);
      assert.ok(
        Number.isFinite(obj.position.x) &&
          Number.isFinite(obj.position.y) &&
          Number.isFinite(obj.position.z),
        `${label}: mesh position must be finite`,
      );
      assert.ok(
        Number.isFinite(obj.scale.x) &&
          Number.isFinite(obj.scale.y) &&
          Number.isFinite(obj.scale.z),
        `${label}: mesh scale must be finite`,
      );
      assert.ok(
        Number.isFinite(obj.quaternion.x) &&
          Number.isFinite(obj.quaternion.y) &&
          Number.isFinite(obj.quaternion.z) &&
          Number.isFinite(obj.quaternion.w),
        `${label}: mesh quaternion must be finite`,
      );

      const mat = obj.material as THREE.Material;
      assert.equal(mat.blending, THREE.NormalBlending, `${label}: must use NormalBlending`);
      assert.notEqual(mat.blending, THREE.AdditiveBlending, `${label}: zero AdditiveBlending`);
      assert.equal(mat.toneMapped, false, `${label}: toneMapped must be false`);

      if (mat instanceof THREE.ShaderMaterial) {
        const u = mat.uniforms;
        for (const key of ['uCoreColor', 'uRimColor', 'uHotColor']) {
          if (u[key]?.value instanceof THREE.Color) {
            const c = u[key].value as THREE.Color;
            assert.ok(
              Number.isFinite(c.r) && Number.isFinite(c.g) && Number.isFinite(c.b),
              `${label}: uniform ${key} must be finite`,
            );
            assert.ok(
              c.r >= 0 &&
                c.g >= 0 &&
                c.b >= 0 &&
                c.r <= COMBAT_VFX_MAX_HDR + 1e-6 &&
                c.g <= COMBAT_VFX_MAX_HDR + 1e-6 &&
                c.b <= COMBAT_VFX_MAX_HDR + 1e-6,
              `${label}: uniform ${key} exceeded HDR ${COMBAT_VFX_MAX_HDR} (${c.r}, ${c.g}, ${c.b})`,
            );
          }
        }
        if (u.uCoreColor?.value instanceof THREE.Color) {
          const core = u.uCoreColor.value as THREE.Color;
          assert.ok(
            core.r <= 0.25 && core.g <= 0.25 && core.b <= 0.25,
            `${label}: dark-core uniform must remain obsidian dark (${core.r}, ${core.g}, ${core.b})`,
          );
        }
      }
    }
  });

  // Verify every instanced buffer across all 4 instanced pools stays finite and HDR <= 1.8
  const instancedMeshes = [
    { name: 'sparkNeedleMesh', mesh: pool.sparkNeedleMesh },
    { name: 'hitShardMesh', mesh: pool.hitShardMesh },
    { name: 'crescentShardMesh', mesh: pool.crescentShardMesh },
    { name: 'rockSpikeMesh', mesh: pool.rockSpikeMesh },
  ];
  for (const { name, mesh } of instancedMeshes) {
    const geo = mesh.geometry as THREE.InstancedBufferGeometry;
    const posArr = (geo.getAttribute('aPos') as THREE.InstancedBufferAttribute).array as Float32Array;
    const dirArr = (geo.getAttribute('aDir') as THREE.InstancedBufferAttribute).array as Float32Array;
    const scaleArr = (geo.getAttribute('aScale') as THREE.InstancedBufferAttribute).array as Float32Array;
    const colArr = (geo.getAttribute('aColor') as THREE.InstancedBufferAttribute).array as Float32Array;
    const coreArr = (geo.getAttribute('aCoreColor') as THREE.InstancedBufferAttribute).array as Float32Array;
    const lifeArr = (geo.getAttribute('aLife') as THREE.InstancedBufferAttribute).array as Float32Array;

    for (let i = 0; i < posArr.length; i++) {
      assert.ok(Number.isFinite(posArr[i]), `${label}: ${name} aPos[${i}] non-finite`);
      assert.ok(Number.isFinite(dirArr[i]), `${label}: ${name} aDir[${i}] non-finite`);
      assert.ok(
        Number.isFinite(colArr[i]) && colArr[i] >= 0 && colArr[i] <= COMBAT_VFX_MAX_HDR + 1e-6,
        `${label}: ${name} aColor[${i}] exceeded HDR ${COMBAT_VFX_MAX_HDR} (${colArr[i]})`,
      );
      assert.ok(
        Number.isFinite(coreArr[i]) && coreArr[i] >= 0 && coreArr[i] <= 0.25,
        `${label}: ${name} aCoreColor[${i}] must remain dark core (${coreArr[i]})`,
      );
    }
    for (let i = 0; i < scaleArr.length; i++) {
      assert.ok(Number.isFinite(scaleArr[i]), `${label}: ${name} aScale[${i}] non-finite`);
      assert.ok(Number.isFinite(lifeArr[i]), `${label}: ${name} aLife[${i}] non-finite`);
    }
  }
}

test('CombatVfxPool scene-graph craft audit: ZERO BoxGeometry, ZERO AdditiveBlending, NormalBlending & GLSL HDR <= 1.8', () => {
  const scene = new THREE.Scene();
  const pool = new CombatVfxPool(scene);

  assert.equal(scene.children.includes(pool.group), true);
  assert.equal(pool.activeCount(), 0);
  assert.equal(pool.isDisposed, false);

  let meshCount = 0;
  let boxGeoCount = 0;
  let additiveCount = 0;
  const uniqueGeos = new Set<THREE.BufferGeometry>();

  pool.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      meshCount++;
      uniqueGeos.add(obj.geometry);
      if (
        obj.geometry instanceof THREE.BoxGeometry ||
        obj.geometry instanceof THREE.SphereGeometry ||
        obj.geometry instanceof THREE.CylinderGeometry ||
        obj.geometry instanceof THREE.ConeGeometry
      ) {
        boxGeoCount++;
      }
      const mat = obj.material as THREE.Material;
      if (mat.blending === THREE.AdditiveBlending) additiveCount++;
      assert.equal(mat.blending, THREE.NormalBlending);
      assert.equal(mat.toneMapped, false);
      assert.ok(mat instanceof THREE.ShaderMaterial, 'all combat VFX meshes must use custom dark-core HDR ShaderMaterial');
      assert.ok(
        mat.fragmentShader.includes('vec3(1.8)'),
        'every GLSL fragment shader must strictly clamp HDR output to <= 1.8',
      );
    }
  });

  const expectedMeshes =
    4 + // 4 instanced pools
    DEFAULT_MAX_PARRY_CLASHES * 3 +
    DEFAULT_MAX_HIT_IMPACTS * 2 +
    DEFAULT_MAX_DODGE_VORTICES * 1 +
    DEFAULT_MAX_GROUND_SLAMS * 2;
  assert.equal(meshCount, expectedMeshes, `expected ${expectedMeshes} pre-pooled meshes`);
  assert.equal(boxGeoCount, 0, 'must contain ZERO raw Box/Sphere/Cylinder/Cone primitives');
  assert.equal(additiveCount, 0, 'must contain ZERO AdditiveBlending materials');
  assert.ok(uniqueGeos.size >= 10, `expected >= 10 distinct sculpted geometries (got ${uniqueGeos.size})`);

  for (const geo of uniqueGeos) {
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    assert.ok(pos && pos.count >= 12, 'each sculpted geometry must have rich vertex count');
    const triCount = geo.index ? geo.index.count / 3 : pos.count / 3;
    assert.ok(triCount >= 24, `sculpted geometry should have >= 24 tris (got ${triCount})`);
  }

  assertAllMaterialsAndBuffersValid(pool, 'initial');
  pool.dispose();
});

test('CombatVfxPool.spawnParryClash: 8-point starburst, counter-rotating twin rings, 10 radial spark needles & exponential decel', () => {
  const scene = new THREE.Scene();
  const pool = new CombatVfxPool(scene);

  // Spawn with pure white accentHex to stress-test HDR <= 1.8 clamping
  pool.spawnParryClash({ x: 2, y: 65, z: -4 }, { x: 0.6, y: 0.2, z: 0.8 }, 0xffffff);
  assert.equal(pool.activeParryCount(), 1);
  assert.equal(pool.activeSparkNeedleCount(), PARRY_SPARK_COUNT);
  assertAllMaterialsAndBuffersValid(pool, 'parry-spawn');

  // Identify the 3 visible parry meshes (starburst + outer ring + inner ring)
  const visibleParryMeshes = pool.group.children.filter(
    (c): c is THREE.Mesh =>
      c instanceof THREE.Mesh &&
      c !== pool.sparkNeedleMesh &&
      c !== pool.hitShardMesh &&
      c !== pool.crescentShardMesh &&
      c !== pool.rockSpikeMesh &&
      c.visible,
  );
  assert.equal(visibleParryMeshes.length, 3, 'parry clash must activate starburst + twin metallic shock rings');
  const [starMesh, outerRing, innerRing] = visibleParryMeshes;
  const qOuter0 = outerRing.quaternion.clone();
  const qInner0 = innerRing.quaternion.clone();

  // Track spark 0 displacement across two equal timesteps to verify exponential snap -> decel
  const sparkGeo = pool.sparkNeedleMesh.geometry as THREE.InstancedBufferGeometry;
  const posArr = (sparkGeo.getAttribute('aPos') as THREE.InstancedBufferAttribute).array as Float32Array;
  const p0 = new THREE.Vector3(posArr[0], posArr[1], posArr[2]);

  pool.update(0.05);
  const p1 = new THREE.Vector3(posArr[0], posArr[1], posArr[2]);
  const d1 = p1.distanceTo(p0);
  const starScalePeak = starMesh.scale.x;
  assert.ok(starScalePeak > 0.8, `starburst must snap open rapidly (got scale=${starScalePeak.toFixed(2)})`);
  assert.ok(outerRing.scale.x > 0.8, 'outer shock ring must expand rapidly');
  assert.ok(innerRing.scale.x > 0.5, 'inner shock ring must expand rapidly');

  // Verify outer and inner rings counter-rotated around their local Z axes
  const dqOuter = qOuter0.clone().invert().multiply(outerRing.quaternion);
  const dqInner = qInner0.clone().invert().multiply(innerRing.quaternion);
  const outerLocalZSpin = 2 * Math.atan2(dqOuter.z, dqOuter.w);
  const innerLocalZSpin = 2 * Math.atan2(dqInner.z, dqInner.w);
  assert.ok(
    outerLocalZSpin * innerLocalZSpin < 0,
    `twin metallic rings must counter-rotate (outer=${outerLocalZSpin.toFixed(3)}, inner=${innerLocalZSpin.toFixed(3)})`,
  );

  pool.update(0.05);
  const p2 = new THREE.Vector3(posArr[0], posArr[1], posArr[2]);
  const d2 = p2.distanceTo(p1);
  assert.ok(d1 > 0.25, `spark needle must burst rapidly on initial snap (d1=${d1.toFixed(3)})`);
  assert.ok(d2 < d1, `spark needle must decelerate exponentially under drag (d1=${d1.toFixed(3)} -> d2=${d2.toFixed(3)})`);
  assertAllMaterialsAndBuffersValid(pool, 'parry-mid');

  // Tick full lifecycle -> HDR <= 1.8 every tick, drains cleanly to 0
  for (let i = 0; i < 15; i++) {
    pool.update(0.04);
    assertAllMaterialsAndBuffersValid(pool, `parry-tick-${i}`);
  }
  assert.equal(pool.activeParryCount(), 0);
  assert.equal(pool.activeSparkNeedleCount(), 0);
  assert.equal(pool.activeCount(), 0);

  pool.dispose();
});

test('CombatVfxPool.spawnHitImpact: all 6 hit styles, directional shards, fracture ring & style-distinct silhouettes', () => {
  const scene = new THREE.Scene();
  const pool = new CombatVfxPool(scene);
  const dir = { x: 1, y: 0.25, z: -0.5 };
  const dirUnit = new THREE.Vector3(dir.x, dir.y, dir.z).normalize();

  for (const style of ALL_HIT_STYLES) {
    pool.clear();
    pool.spawnHitImpact({ x: -3, y: 64.5, z: 7 }, dir, style);
    assert.equal(pool.activeHitImpactCount(), 1, `${style}: expected 1 active hit impact`);
    assert.ok(pool.activeHitShardCount() >= 8, `${style}: expected >= 8 directional shards`);

    // Verify shards travel predominantly along strike direction `dir`
    const shardGeo = pool.hitShardMesh.geometry as THREE.InstancedBufferGeometry;
    const dirArr = (shardGeo.getAttribute('aDir') as THREE.InstancedBufferAttribute).array as Float32Array;
    const lifeArr = (shardGeo.getAttribute('aLife') as THREE.InstancedBufferAttribute).array as Float32Array;
    let dotSum = 0;
    let activeSeen = 0;
    for (let i = 0; i < DEFAULT_MAX_HIT_SHARDS; i++) {
      if (lifeArr[i * 2 + 1] > 0.01) {
        activeSeen++;
        dotSum += dirArr[i * 3] * dirUnit.x + dirArr[i * 3 + 1] * dirUnit.y + dirArr[i * 3 + 2] * dirUnit.z;
      }
    }
    assert.equal(activeSeen, pool.activeHitShardCount());
    assert.ok(
      dotSum / activeSeen > 0.45,
      `${style}: average shard velocity must align with strike dir (got avgDot=${(dotSum / activeSeen).toFixed(3)})`,
    );

    // Verify style-specific accent mesh visibility
    const visibleHitMeshes = pool.group.children.filter(
      (c): c is THREE.Mesh =>
        c instanceof THREE.Mesh &&
        c !== pool.sparkNeedleMesh &&
        c !== pool.hitShardMesh &&
        c !== pool.crescentShardMesh &&
        c !== pool.rockSpikeMesh &&
        c.visible,
    );
    if (style === 'crit' || style === 'solar' || style === 'lightning') {
      assert.equal(visibleHitMeshes.length, 2, `${style}: must show fracture ring + style 3D accent mesh`);
    } else {
      assert.equal(visibleHitMeshes.length, 1, `${style}: must show fracture ring`);
    }

    // Tick through complete lifecycle verifying HDR <= 1.8 at every step
    for (let t = 0; t < 14; t++) {
      pool.update(0.035);
      assertAllMaterialsAndBuffersValid(pool, `hit-${style}-${t}`);
    }
    assert.equal(pool.activeHitImpactCount(), 0, `${style}: hit impact must expire cleanly`);
    assert.equal(pool.activeHitShardCount(), 0, `${style}: shards must expire cleanly`);
  }

  pool.dispose();
});

test('CombatVfxPool.spawnDodgeVortex: swept aerodynamic wind-ribbon torus & 8 trailing slipstream crescent shards', () => {
  const scene = new THREE.Scene();
  const pool = new CombatVfxPool(scene);
  const startPos = { x: 10, y: 65, z: -10 };
  const moveDir = { x: 0, y: 0, z: -1 };

  pool.spawnDodgeVortex(startPos, moveDir, 0x7ce8ff);
  assert.equal(pool.activeDodgeVortexCount(), 1);
  assert.equal(pool.activeCrescentShardCount(), DODGE_CRESCENT_COUNT);
  assertAllMaterialsAndBuffersValid(pool, 'dodge-spawn');

  const vortexMesh = pool.group.children.find(
    (c): c is THREE.Mesh =>
      c instanceof THREE.Mesh &&
      c !== pool.sparkNeedleMesh &&
      c !== pool.hitShardMesh &&
      c !== pool.crescentShardMesh &&
      c !== pool.rockSpikeMesh &&
      c.visible,
  );
  assert.ok(vortexMesh, 'dodge vortex must reveal swept wind-ribbon torus mesh');
  const r0 = vortexMesh.scale.x;

  pool.update(0.08);
  assert.ok(vortexMesh.scale.x > r0 * 2.0, 'wind-ribbon torus must expand rapidly');
  // Since moveDir is -Z, trailing slipstream drifts toward +Z
  assert.ok(vortexMesh.position.z > startPos.z + 0.1, 'vortex must drift subtly backward along -moveDir');

  // Verify slipstream crescents travel backward along -moveDir (+Z)
  const cresGeo = pool.crescentShardMesh.geometry as THREE.InstancedBufferGeometry;
  const dirArr = (cresGeo.getAttribute('aDir') as THREE.InstancedBufferAttribute).array as Float32Array;
  let backwardCount = 0;
  for (let i = 0; i < DODGE_CRESCENT_COUNT; i++) {
    if (dirArr[i * 3 + 2] > 0.2) backwardCount++;
  }
  assert.equal(backwardCount, DODGE_CRESCENT_COUNT, 'all slipstream crescents must trail backward along -moveDir');

  for (let t = 0; t < 15; t++) {
    pool.update(0.04);
    assertAllMaterialsAndBuffersValid(pool, `dodge-tick-${t}`);
  }
  assert.equal(pool.activeDodgeVortexCount(), 0);
  assert.equal(pool.activeCrescentShardCount(), 0);

  pool.dispose();
});

test('CombatVfxPool.spawnGroundSlam: radial ring of 12 tilted rock-spike wedges + rising concentric shockwave dome', () => {
  const scene = new THREE.Scene();
  const pool = new CombatVfxPool(scene);
  const center = { x: -12, y: 64, z: 18 };
  const radius = 4.5;

  pool.spawnGroundSlam(center, radius, 0xff8438);
  assert.equal(pool.activeGroundSlamCount(), 1);
  assert.equal(pool.activeRockSpikeCount(), SLAM_ROCK_SPIKE_COUNT);
  assertAllMaterialsAndBuffersValid(pool, 'slam-spawn');

  // Verify 12 rock-spike wedges are positioned around the perimeter ring and tilted outward
  const rockGeo = pool.rockSpikeMesh.geometry as THREE.InstancedBufferGeometry;
  const posArr = (rockGeo.getAttribute('aPos') as THREE.InstancedBufferAttribute).array as Float32Array;
  const dirArr = (rockGeo.getAttribute('aDir') as THREE.InstancedBufferAttribute).array as Float32Array;
  const scaleArr = (rockGeo.getAttribute('aScale') as THREE.InstancedBufferAttribute).array as Float32Array;

  for (let i = 0; i < SLAM_ROCK_SPIKE_COUNT; i++) {
    const rx = posArr[i * 3] - center.x;
    const rz = posArr[i * 3 + 2] - center.z;
    const dist = Math.hypot(rx, rz);
    assert.ok(
      dist >= radius * 0.65 && dist <= radius * 1.15,
      `rock spike ${i} must sit on slam perimeter (dist=${dist.toFixed(2)}, radius=${radius})`,
    );
    // Outward tilt dot radial vector > 0 and pointing upward (dy > 0.75)
    const radialDot = (rx * dirArr[i * 3] + rz * dirArr[i * 3 + 2]) / Math.max(1e-5, dist);
    assert.ok(radialDot > 0.15, `rock spike ${i} must tilt outward away from center (dot=${radialDot.toFixed(3)})`);
    assert.ok(dirArr[i * 3 + 1] > 0.75, `rock spike ${i} must point predominantly upward`);
  }

  const hInitial = scaleArr[0];
  pool.update(0.11); // Peak eruption phase
  const hPeak = scaleArr[0];
  assert.ok(hPeak > hInitial * 4.0, `rock spikes must erupt dramatically upward (${hInitial.toFixed(2)} -> ${hPeak.toFixed(2)})`);

  // Verify dome + ground fracture ring are visible and expanding
  const visibleSlamMeshes = pool.group.children.filter(
    (c): c is THREE.Mesh =>
      c instanceof THREE.Mesh &&
      c !== pool.sparkNeedleMesh &&
      c !== pool.hitShardMesh &&
      c !== pool.crescentShardMesh &&
      c !== pool.rockSpikeMesh &&
      c.visible,
  );
  assert.equal(visibleSlamMeshes.length, 2, 'ground slam must display shockwave dome + perimeter fracture ring');
  assert.ok(visibleSlamMeshes[0].scale.x > radius * 0.5, 'shockwave dome must expand outward toward radius');

  // Tick full lifecycle through hold & subsidence -> drains cleanly to 0
  for (let t = 0; t < 24; t++) {
    pool.update(0.04);
    assertAllMaterialsAndBuffersValid(pool, `slam-tick-${t}`);
  }
  assert.equal(pool.activeGroundSlamCount(), 0);
  assert.equal(pool.activeRockSpikeCount(), 0);
  assert.equal(pool.activeCount(), 0);

  // Invalid / extreme radius values clamp safely
  pool.spawnGroundSlam(center, NaN);
  pool.spawnGroundSlam(center, -10);
  pool.spawnGroundSlam(center, 999);
  assert.equal(pool.activeGroundSlamCount(), 3);
  pool.update(0.05);
  assertAllMaterialsAndBuffersValid(pool, 'slam-clamped-radius');

  pool.dispose();
});

test('CombatVfxPool heavy combat stress test (240+ spawns): strict pool caps, zero mesh leaks, bounded memory & clean drain', () => {
  const scene = new THREE.Scene();
  const pool = new CombatVfxPool(scene);
  const initialChildCount = pool.group.children.length;

  const stats: CombatVfxStats = {
    parryClashes: 0,
    hitImpacts: 0,
    dodgeVortices: 0,
    groundSlams: 0,
    sparkNeedles: 0,
    hitShards: 0,
    crescentShards: 0,
    rockSpikes: 0,
    totalActive: 0,
  };

  // 240 rapid mixed combat spawns across all 4 spawners + all 6 hit styles
  for (let i = 0; i < 60; i++) {
    const p = { x: (i % 9) - 4, y: 64 + (i % 3) * 0.5, z: -i * 0.4 };
    const dir = { x: Math.cos(i), y: 0.2, z: Math.sin(i) };
    pool.spawnParryClash(p, dir, 0xffd45c);
    pool.spawnHitImpact(p, dir, ALL_HIT_STYLES[i % ALL_HIT_STYLES.length]);
    pool.spawnDodgeVortex(p, dir, 0x7ce8ff);
    pool.spawnGroundSlam(p, 2.5 + (i % 4), 0xff6633);
    pool.update(0.012);

    // Zero-allocation getStats reuse
    const returned = pool.getStats(stats);
    assert.equal(returned, stats);
    assert.ok(stats.parryClashes <= DEFAULT_MAX_PARRY_CLASHES);
    assert.ok(stats.hitImpacts <= DEFAULT_MAX_HIT_IMPACTS);
    assert.ok(stats.dodgeVortices <= DEFAULT_MAX_DODGE_VORTICES);
    assert.ok(stats.groundSlams <= DEFAULT_MAX_GROUND_SLAMS);
    assert.ok(stats.sparkNeedles <= DEFAULT_MAX_SPARK_NEEDLES);
    assert.ok(stats.hitShards <= DEFAULT_MAX_HIT_SHARDS);
    assert.ok(stats.crescentShards <= DEFAULT_MAX_CRESCENT_SHARDS);
    assert.ok(stats.rockSpikes <= DEFAULT_MAX_ROCK_SPIKES);
  }

  assert.equal(pool.group.children.length, initialChildCount, 'pool must never allocate extra scene-graph meshes under heavy load');
  assertAllMaterialsAndBuffersValid(pool, 'heavy-load-peak');

  // Drain all effects cleanly
  for (let t = 0; t < 25; t++) {
    pool.update(0.05);
  }
  assert.equal(pool.activeCount(), 0, 'all pooled effects must expire cleanly after heavy load');
  assertAllMaterialsAndBuffersValid(pool, 'heavy-load-drained');

  pool.dispose();
});

test('CombatVfxPool NaN-safety, clear() reuse & idempotent dispose()', () => {
  const scene = new THREE.Scene();
  const pool = new CombatVfxPool(scene);

  // Invalid positions are ignored without throwing or spawning
  pool.spawnParryClash({ x: NaN, y: 64, z: 0 });
  pool.spawnHitImpact({ x: 0, y: Infinity, z: 0 }, { x: 1, y: 0, z: 0 }, 'crit');
  pool.spawnDodgeVortex({ x: 0, y: 64, z: -Infinity }, { x: 0, y: 0, z: 1 });
  pool.spawnGroundSlam({ x: NaN, y: NaN, z: NaN }, 3);
  assert.equal(pool.activeCount(), 0);

  // Zero-length / NaN direction & accentHex gracefully fall back to valid defaults
  pool.spawnParryClash({ x: 0, y: 64, z: 0 }, { x: 0, y: 0, z: 0 }, NaN);
  pool.spawnHitImpact({ x: 1, y: 64, z: 0 }, { x: NaN, y: 0, z: 0 }, 'lightning');
  pool.spawnDodgeVortex({ x: 2, y: 64, z: 0 }, { x: 0, y: 0, z: 0 }, Infinity);
  pool.spawnGroundSlam({ x: 3, y: 64, z: 0 }, 3.0, NaN);
  assert.ok(pool.activeCount() > 0);

  // Invalid dt values are safely ignored without corrupting any buffers or transforms
  pool.update(NaN);
  pool.update(Infinity);
  pool.update(-Infinity);
  pool.update(-0.5);
  pool.update(0);
  assertAllMaterialsAndBuffersValid(pool, 'invalid-dt');

  // Advance normally, then verify clear() resets immediately and allows reuse
  pool.update(0.04);
  pool.clear();
  assert.equal(pool.activeCount(), 0);
  assertAllMaterialsAndBuffersValid(pool, 'after-clear');

  pool.spawnParryClash({ x: 0, y: 65, z: 0 }, { x: 0, y: 1, z: 0 });
  assert.equal(pool.activeParryCount(), 1);
  assert.equal(pool.activeSparkNeedleCount(), PARRY_SPARK_COUNT);

  // Idempotent dispose removes group from scene and blocks subsequent spawns/updates
  pool.dispose();
  assert.equal(pool.isDisposed, true);
  assert.equal(scene.children.includes(pool.group), false);
  assert.equal(pool.activeCount(), 0);

  pool.spawnParryClash({ x: 0, y: 65, z: 0 });
  pool.spawnHitImpact({ x: 0, y: 65, z: 0 }, { x: 1, y: 0, z: 0 }, 'crit');
  pool.spawnDodgeVortex({ x: 0, y: 65, z: 0 }, { x: 0, y: 0, z: 1 });
  pool.spawnGroundSlam({ x: 0, y: 65, z: 0 }, 4);
  pool.update(0.05);
  assert.equal(pool.activeCount(), 0);

  // Duplicate dispose is a safe no-op
  pool.dispose();
  assert.equal(pool.isDisposed, true);
});
