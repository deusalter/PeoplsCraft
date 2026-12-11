// Comprehensive unit tests for the Action-RPG Combat Feel & Feedback Engine (`CombatJuice`).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  CLASH_STAR_POOL,
  COMBAT_JUICE_MAX_HDR,
  CombatJuice,
  HITSTOP_COOLDOWN_MS,
  HITSTOP_MAX_MS,
  HITSTOP_MIN_MS,
  POPUP_POOL,
  SHOCK_RING_POOL,
  SPARK_NEEDLE_POOL,
} from '../../src/render/combatJuice';

test('CombatJuice Micro Hit-Stop Manager: 24-58ms clamping, exact sub-frame consumption, and anti-stutter cooldown guard', () => {
  const scene = new THREE.Scene();
  const juice = new CombatJuice(scene);

  assert.equal(juice.hitStopActive, false);
  assert.equal(juice.hitStopRemainingMs, 0);
  assert.equal(juice.scaleDt(0.016), 0.016);

  // Invalid inputs are ignored cleanly
  assert.equal(juice.triggerHitStop(0), false);
  assert.equal(juice.triggerHitStop(-30), false);
  assert.equal(juice.triggerHitStop(NaN), false);
  assert.equal(juice.triggerHitStop(Infinity), false);
  assert.equal(juice.scaleDt(-0.016), 0);
  assert.equal(juice.scaleDt(NaN), 0);

  // Below-minimum request clamps up to HITSTOP_MIN_MS (24ms)
  assert.equal(juice.triggerHitStop(8), true);
  assert.equal(juice.hitStopActive, true);
  assert.equal(juice.hitStopRemainingMs, HITSTOP_MIN_MS);
  assert.equal(juice.hitStopCooldownRemainingMs, HITSTOP_COOLDOWN_MS);

  // Rapid multihit triggers during active freeze must be rejected
  assert.equal(juice.triggerHitStop(50), false);
  assert.equal(juice.hitStopRemainingMs, HITSTOP_MIN_MS);

  // Frame 1 (16ms): completely frozen inside the 24ms window
  assert.equal(juice.scaleDt(0.016), 0);
  assert.ok(Math.abs(juice.hitStopRemainingMs - 8) < 1e-6);

  // Frame 2 (16ms): consumes remaining 8ms freeze and resumes with exact 8ms unfrozen dt
  const resumedDt = juice.scaleDt(0.016);
  assert.ok(Math.abs(resumedDt - 0.008) < 1e-6, `expected exact 0.008s unfrozen remainder (got ${resumedDt})`);
  assert.equal(juice.hitStopActive, false);
  assert.equal(juice.hitStopRemainingMs, 0);

  // Cooldown guard still blocks rapid follow-up multihits until cooldown elapses
  for (let i = 0; i < 6; i++) {
    assert.equal(juice.triggerHitStop(45), false, 'multihit spam during cooldown must not re-freeze');
    const out = juice.scaleDt(0.016);
    assert.equal(out, 0.016, 'simulation dt must stay 100% full speed during cooldown');
  }

  // Finish remaining cooldown (~36ms left)
  juice.scaleDt(0.05);
  assert.equal(juice.hitStopCooldownRemainingMs, 0);

  // Above-maximum request clamps down to HITSTOP_MAX_MS (58ms)
  assert.equal(juice.triggerHitStop(250), true);
  assert.equal(juice.hitStopRemainingMs, HITSTOP_MAX_MS);

  // Huge dt spike (100ms) consumes 58ms freeze and yields 42ms without locking
  const afterSpike = juice.scaleDt(0.1);
  assert.ok(Math.abs(afterSpike - 0.042) < 1e-6, `expected 0.042s after 58ms freeze on 100ms frame (got ${afterSpike})`);
  assert.equal(juice.hitStopActive, false);

  juice.dispose();
});

test('CombatJuice 3D Parry Clash & Crit Spark Bursts: zero BoxGeometry, NormalBlending, strictly clamped HDR <= 2.2, and clean pool recycling', () => {
  const scene = new THREE.Scene();
  const juice = new CombatJuice(scene);

  assert.equal(scene.children.includes(juice.group), true);
  assert.equal(juice.activeCount(), 0);

  // Inspect scene graph craft invariants (zero BoxGeometry, zero AdditiveBlending, toneMapped: false)
  let boxGeoCount = 0;
  let additiveCount = 0;
  let meshCount = 0;
  let spriteCount = 0;
  juice.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      meshCount++;
      if (obj.geometry instanceof THREE.BoxGeometry) boxGeoCount++;
      const mat = obj.material as THREE.Material;
      if (mat.blending === THREE.AdditiveBlending) additiveCount++;
      assert.equal(mat.blending, THREE.NormalBlending, 'mesh VFX must use NormalBlending');
      assert.equal(mat.depthWrite, false, 'transparent impact VFX must disable depthWrite');
      assert.equal(mat.toneMapped, false, 'HDR VFX must disable Three.js toneMapped');
      if (mat instanceof THREE.ShaderMaterial) {
        assert.ok(mat.fragmentShader.includes('2.2'), 'GLSL fragment shader must clamp HDR <= 2.2');
      }
    } else if (obj instanceof THREE.Sprite) {
      spriteCount++;
      assert.equal(obj.material.blending, THREE.NormalBlending, 'callout sprites must use NormalBlending');
      assert.equal(obj.material.toneMapped, false, 'callout sprites must disable Three.js toneMapped');
    }
  });
  assert.equal(boxGeoCount, 0, 'CombatJuice must contain zero BoxGeometry');
  assert.equal(additiveCount, 0, 'CombatJuice must contain zero AdditiveBlending');
  assert.equal(meshCount, 1 + SHOCK_RING_POOL + CLASH_STAR_POOL, 'expected 1 instanced spark mesh + ring & star pools');
  assert.equal(spriteCount, POPUP_POOL, `expected ${POPUP_POOL} pooled world-space sprites`);

  // Non-finite spawn coordinates are safely ignored
  juice.spawnParryClash(NaN, 1, 0, 0xffd252);
  juice.spawnCritBurst(0, Infinity, 0, 0xff5a36);
  assert.equal(juice.activeCount(), 0);

  // Spawn Parry Clash: 2 shock-rings + 1 clash star + 18 faceted spark needles
  juice.spawnParryClash(4, 65, -8, 0xffffff);
  assert.equal(juice.activeBurstCount(), 3, 'parry clash spawns twin shock-rings + radial clash star');
  assert.equal(juice.activeSparkCount(), 18, 'parry clash spawns 18 faceted spark needles');

  // Spawn Crit Burst: +1 shock-ring + 1 clash star + 12 faceted spark needles
  juice.spawnCritBurst(6, 66, -7, 0xffffff);
  assert.equal(juice.activeBurstCount(), 5);
  assert.equal(juice.activeSparkCount(), 30);

  // Verify every single HDR color uniform and instanced spark color channel stays strictly <= 2.2
  const assertAllHdrClamped = (label: string): void => {
    juice.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.ShaderMaterial) {
        const u = obj.material.uniforms;
        for (const key of ['uCoreColor', 'uRimColor', 'uHotColor']) {
          if (u[key]?.value instanceof THREE.Color) {
            const c = u[key].value as THREE.Color;
            assert.ok(
              c.r <= COMBAT_JUICE_MAX_HDR + 1e-6 &&
              c.g <= COMBAT_JUICE_MAX_HDR + 1e-6 &&
              c.b <= COMBAT_JUICE_MAX_HDR + 1e-6,
              `${label}: uniform ${key} exceeded HDR ${COMBAT_JUICE_MAX_HDR} (${c.r}, ${c.g}, ${c.b})`,
            );
          }
        }
      }
    });
    const sparkGeo = juice.sparkMesh.geometry as THREE.InstancedBufferGeometry;
    const colArr = (sparkGeo.getAttribute('aColor') as THREE.InstancedBufferAttribute).array as Float32Array;
    const coreArr = (sparkGeo.getAttribute('aCoreColor') as THREE.InstancedBufferAttribute).array as Float32Array;
    const posArr = (sparkGeo.getAttribute('aPos') as THREE.InstancedBufferAttribute).array as Float32Array;
    for (let i = 0; i < SPARK_NEEDLE_POOL * 3; i++) {
      assert.ok(Number.isFinite(posArr[i]), `${label}: spark position must remain finite`);
      assert.ok(colArr[i] <= COMBAT_JUICE_MAX_HDR + 1e-6, `${label}: spark rim color exceeded 2.2 (${colArr[i]})`);
      assert.ok(coreArr[i] <= 0.3, `${label}: spark dark-core must remain dark obsidian (${coreArr[i]})`);
    }
  };

  assertAllHdrClamped('white-input parry+crit');

  // Record spark 0 initial position and verify ballistic travel + eventual clean expiry
  const sparkGeo = juice.sparkMesh.geometry as THREE.InstancedBufferGeometry;
  const posArr = (sparkGeo.getAttribute('aPos') as THREE.InstancedBufferAttribute).array as Float32Array;
  const x0 = posArr[0];
  const y0 = posArr[1];
  const z0 = posArr[2];

  juice.update(0.08);
  assert.ok(
    Math.hypot(posArr[0] - x0, posArr[1] - y0, posArr[2] - z0) > 0.15,
    'spark needles must travel ballistically from impact point',
  );
  assertAllHdrClamped('mid-flight');

  // Advance past max duration -> all bursts and sparks cleanly deactivate
  for (let i = 0; i < 12; i++) juice.update(0.05);
  assert.equal(juice.activeBurstCount(), 0);
  assert.equal(juice.activeSparkCount(), 0);

  // Pool saturation stress test: 30 rapid spawns recycle oldest slots cleanly without overflow
  for (let i = 0; i < 30; i++) {
    juice.spawnParryClash(i, 64, -i, 0xffd252);
    juice.spawnCritBurst(-i, 64, i, 0xff4488);
    juice.update(0.01);
  }
  assert.ok(juice.activeSparkCount() <= SPARK_NEEDLE_POOL);
  assert.ok(juice.activeBurstCount() <= SHOCK_RING_POOL + CLASH_STAR_POOL);
  assertAllHdrClamped('pool saturation');

  for (let i = 0; i < 15; i++) juice.update(0.05);
  assert.equal(juice.activeCount(), 0);

  juice.dispose();
});

test('CombatJuice Camera Micro-Punch & FOV Kick: spring recoil, zoom-punch, clamping, and smooth decay to exact zero', () => {
  const scene = new THREE.Scene();
  const juice = new CombatJuice(scene);

  // Rest state starts at exact zero and returns the same object reference (zero heap allocations)
  const rest = juice.sampleCameraOffset(0.016);
  assert.deepEqual({ ...rest }, { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0, fov: 0 });
  assert.equal(juice.sampleCameraOffset(0.016), rest, 'sampleCameraOffset must reuse output object');

  // Trigger directional heavy punch + outward FOV kick
  juice.triggerCamPunch(0.9, 1.0, -0.6, 5.5);
  const immediate = { ...juice.sampleCameraOffset(0) };
  assert.ok(immediate.x > 0, 'positive dirX kicks camera +x');
  assert.ok(immediate.y < 0, 'negative dirY kicks camera -y');
  assert.ok(immediate.z > 0, 'recoil kicks camera backward +z');
  assert.ok(immediate.fov > 1.5, 'positive fovKick widens FOV immediately');

  // Peak displacement after one frame remains finite and surges with spring momentum
  const peak = { ...juice.sampleCameraOffset(0.025) };
  assert.ok(peak.fov > immediate.fov, `spring momentum surges FOV kick (${immediate.fov.toFixed(2)} -> ${peak.fov.toFixed(2)})`);
  assert.ok(Math.abs(peak.x) <= 0.281 && Math.abs(peak.y) <= 0.281 && Math.abs(peak.z) <= 0.281);

  // Smoothly decays back to exact zero within 1.2s
  for (let i = 0; i < 75; i++) juice.sampleCameraOffset(0.016);
  const settled = juice.sampleCameraOffset(0.016);
  assert.deepEqual({ ...settled }, { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0, fov: 0 });

  // Negative FOV zoom-in kick (e.g. parry/charge anticipation)
  juice.triggerCamPunch(0.6, -0.5, 0.5, -5.0);
  const zoomIn = juice.sampleCameraOffset(0.02);
  assert.ok(zoomIn.fov < -2.0, `negative fovKick must narrow FOV (got ${zoomIn.fov})`);
  assert.ok(zoomIn.x < 0 && zoomIn.y > 0);

  // Extreme stacked impulses & large dt spikes never diverge or produce NaNs
  for (let i = 0; i < 20; i++) {
    juice.triggerCamPunch(50, 10, -10, 100);
  }
  const clamped = juice.sampleCameraOffset(0.5);
  for (const k of ['x', 'y', 'z', 'pitch', 'yaw', 'roll', 'fov'] as const) {
    assert.ok(Number.isFinite(clamped[k]), `clamped.${k} must remain finite`);
  }
  assert.ok(clamped.fov <= 12.001 && clamped.fov >= -8.001, `FOV kick must stay clamped (got ${clamped.fov})`);
  assert.ok(Math.abs(clamped.x) <= 0.281 && Math.abs(clamped.z) <= 0.281);

  for (let i = 0; i < 90; i++) juice.sampleCameraOffset(0.016);
  assert.deepEqual({ ...juice.sampleCameraOffset(0.016) }, { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0, fov: 0 });

  juice.dispose();
});

test('CombatJuice 3D World-Space Stylized Combat Callout Pool: spring-pop scale, upward arc fade, pooling & clean disposal', () => {
  const scene = new THREE.Scene();
  const juice = new CombatJuice(scene);

  // Empty/invalid inputs are rejected cleanly
  assert.equal(juice.spawnPopup(0, 64, 0, ''), false);
  assert.equal(juice.spawnPopup(0, 64, 0, '   '), false);
  assert.equal(juice.spawnPopup(NaN, 64, 0, 'CRIT 420'), false);
  assert.equal(juice.activePopupCount(), 0);

  // Spawn caller-supplied combat callouts
  assert.equal(juice.spawnPopup(10, 65, -12, 'PARRY!', 0xffd252, 1.25), true);
  assert.equal(juice.activePopupCount(), 1);

  const sprites = juice.group.children.filter((c): c is THREE.Sprite => c instanceof THREE.Sprite);
  const activeSprite = sprites.find((s) => s.visible);
  assert.ok(activeSprite, 'spawned popup must reveal a pooled THREE.Sprite');

  const yStart = activeSprite.position.y;
  const sxStart = activeSprite.scale.x;

  // Early spring-pop overshoot (~12% of lifetime = 0.10s)
  juice.update(0.05);
  juice.update(0.05);
  const yEarly = activeSprite.position.y;
  const sxPeak = activeSprite.scale.x;
  assert.ok(sxPeak > sxStart * 2.5, `popup should spring-pop cleanly outward (${sxStart.toFixed(2)} -> ${sxPeak.toFixed(2)})`);
  assert.ok(yEarly > yStart + 0.1, 'popup must arc upward');

  // Settled hold (~43% of lifetime = 0.35s): scale settles below peak overshoot while staying readable
  for (let i = 0; i < 5; i++) juice.update(0.05);
  const sxMid = activeSprite.scale.x;
  const yMid = activeSprite.position.y;
  assert.ok(sxMid < sxPeak, `popup scale should settle after overshoot (${sxPeak.toFixed(2)} -> ${sxMid.toFixed(2)})`);
  assert.ok(yMid > yEarly, 'popup continues gentle upward arc');
  assert.ok(activeSprite.material.opacity > 0.9, 'popup stays crisp during mid-life hold');

  // Late fade (~86% of lifetime = 0.70s): opacity fades smoothly toward zero
  for (let i = 0; i < 7; i++) juice.update(0.05);
  assert.ok(
    activeSprite.material.opacity < 0.55 && activeSprite.material.opacity > 0,
    `popup fades smoothly near end (got opacity=${activeSprite.material.opacity.toFixed(3)})`,
  );

  // Expiry (> 0.85s): hides sprite and returns slot to pool
  for (let i = 0; i < 6; i++) juice.update(0.05);
  assert.equal(juice.activePopupCount(), 0);
  assert.equal(activeSprite.visible, false);
  assert.equal(activeSprite.material.opacity, 0);

  // Pool recycling stress test: spawn 40 mixed combat callouts (> POPUP_POOL = 24)
  const samples = ['PARRY!', 'CRIT 420', 'ECLIPSE!', 'STAGGER!'];
  for (let i = 0; i < 40; i++) {
    assert.equal(juice.spawnPopup(i, 64, -i, samples[i % samples.length], 0x88d8ff, 1.0), true);
    juice.update(0.01);
  }
  assert.equal(juice.activePopupCount(), POPUP_POOL, `active popups must cap cleanly at ${POPUP_POOL}`);

  for (let i = 0; i < 25; i++) juice.update(0.05);
  assert.equal(juice.activePopupCount(), 0);

  // Clean dispose removes root from scene and blocks subsequent operations
  juice.triggerHitStop(40);
  juice.triggerCamPunch(1, 1, 1, 5);
  juice.dispose();
  assert.equal(scene.children.includes(juice.group), false, 'dispose must remove group from scene');
  assert.equal(juice.hitStopActive, false);
  assert.equal(juice.triggerHitStop(40), false);
  assert.equal(juice.spawnPopup(0, 64, 0, 'AFTER_DISPOSE'), false);
  juice.spawnParryClash(0, 64, 0);
  juice.spawnCritBurst(0, 64, 0);
  assert.equal(juice.activeCount(), 0);
  assert.deepEqual({ ...juice.sampleCameraOffset(0.016) }, { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0, fov: 0 });
  // Duplicate dispose and post-dispose update are safe no-ops
  juice.update(0.05);
  juice.dispose();
});
