// Unit tests for the Pooled 3D Ambient Biome, Realm & Boss-Domain Weather Particle System (`AmbientFxView`).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BIOME, BIOMES } from '../../src/data/biomes';
import {
  AMBIENT_BOX_X,
  AMBIENT_BOX_Y,
  AMBIENT_BOX_Z,
  AMBIENT_MAX_HDR,
  AMBIENT_MIN_RADIUS,
  AMBIENT_PARTICLE_COUNT,
  AmbientFxView,
  resolveAmbientPresetId,
} from '../../src/render/ambientFx';

function assertBoxAndRadiusInvariants(
  fx: AmbientFxView,
  px: number,
  py: number,
  pz: number,
  label: string,
): void {
  const geo = fx.mesh.geometry as THREE.InstancedBufferGeometry;
  const off = geo.getAttribute('aOffset') as THREE.InstancedBufferAttribute;
  const vel = geo.getAttribute('aVel') as THREE.InstancedBufferAttribute;
  const arr = off.array as Float32Array;
  const vArr = vel.array as Float32Array;
  const hx = AMBIENT_BOX_X * 0.5 + 1e-4;
  const hy = AMBIENT_BOX_Y * 0.5 + 1e-4;
  const hz = AMBIENT_BOX_Z * 0.5 + 1e-4;

  assert.equal(off.count, AMBIENT_PARTICLE_COUNT, `${label}: expected ${AMBIENT_PARTICLE_COUNT} offsets`);
  for (let i = 0; i < AMBIENT_PARTICLE_COUNT; i++) {
    const x = arr[i * 3];
    const y = arr[i * 3 + 1];
    const z = arr[i * 3 + 2];
    const vx = vArr[i * 3];
    const vy = vArr[i * 3 + 1];
    const vz = vArr[i * 3 + 2];
    assert.ok(
      Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z) &&
      Number.isFinite(vx) && Number.isFinite(vy) && Number.isFinite(vz),
      `${label}: particle ${i} has non-finite position/velocity`,
    );
    const dx = x - px;
    const dy = y - py;
    const dz = z - pz;
    assert.ok(Math.abs(dx) <= hx, `${label}: particle ${i} |dx|=${Math.abs(dx).toFixed(3)} exceeds ${hx}`);
    assert.ok(Math.abs(dy) <= hy, `${label}: particle ${i} |dy|=${Math.abs(dy).toFixed(3)} exceeds ${hy}`);
    assert.ok(Math.abs(dz) <= hz, `${label}: particle ${i} |dz|=${Math.abs(dz).toFixed(3)} exceeds ${hz}`);
    const dist = Math.hypot(dx, dy, dz);
    assert.ok(
      dist >= AMBIENT_MIN_RADIUS - 1e-4,
      `${label}: particle ${i} dist=${dist.toFixed(4)} breached min camera radius ${AMBIENT_MIN_RADIUS}`,
    );
  }
}

function averageVelocity(fx: AmbientFxView): { vx: number; vy: number; vz: number } {
  const geo = fx.mesh.geometry as THREE.InstancedBufferGeometry;
  const vel = (geo.getAttribute('aVel') as THREE.InstancedBufferAttribute).array as Float32Array;
  let sx = 0;
  let sy = 0;
  let sz = 0;
  for (let i = 0; i < AMBIENT_PARTICLE_COUNT; i++) {
    sx += vel[i * 3];
    sy += vel[i * 3 + 1];
    sz += vel[i * 3 + 2];
  }
  return {
    vx: sx / AMBIENT_PARTICLE_COUNT,
    vy: sy / AMBIENT_PARTICLE_COUNT,
    vz: sz / AMBIENT_PARTICLE_COUNT,
  };
}

function maxUniformHdr(fx: AmbientFxView): number {
  const mat = fx.mesh.material as THREE.ShaderMaterial;
  const cols = [
    mat.uniforms.uColorA.value as THREE.Color,
    mat.uniforms.uColorB.value as THREE.Color,
    mat.uniforms.uDarkRim.value as THREE.Color,
  ];
  let m = 0;
  for (const c of cols) {
    m = Math.max(m, c.r, c.g, c.b);
  }
  return m;
}

test('resolveAmbientPresetId maps all biomes, day/night, dims 0/1/2, and overriding domains 1..4', () => {
  // Overworld meadows/forests day -> golden pollen, night -> fireflies
  for (const key of ['ocean', 'beach', 'plains', 'forest', 'palewood', 'bloomvale', 'jungle', 'crags']) {
    assert.equal(resolveAmbientPresetId(0, BIOME[key], false, 0), 'meadow_day', `${key} day`);
    assert.equal(resolveAmbientPresetId(0, BIOME[key], true, 0), 'meadow_night', `${key} night`);
  }

  // Desert & Savanna
  assert.equal(resolveAmbientPresetId(0, BIOME.desert, false, 0), 'desert');
  assert.equal(resolveAmbientPresetId(0, BIOME.savanna, true, 0), 'desert');

  // Snow / Frost / Peaks
  assert.equal(resolveAmbientPresetId(0, BIOME.taiga, false, 0), 'snow');
  assert.equal(resolveAmbientPresetId(0, BIOME.tundra, false, 0), 'snow');
  assert.equal(resolveAmbientPresetId(0, BIOME.peaks, true, 0), 'snow');

  // Swamp
  assert.equal(resolveAmbientPresetId(0, BIOME.swamp, false, 0), 'swamp');
  assert.equal(resolveAmbientPresetId(0, BIOME.swamp, true, 0), 'swamp');

  // The Hollow (Dim 1 or hollow biome IDs)
  assert.equal(resolveAmbientPresetId(1, BIOME.hollows, false, 0), 'hollow');
  assert.equal(resolveAmbientPresetId(1, BIOME.hollows_crystal, true, 0), 'hollow');
  assert.equal(resolveAmbientPresetId(1, BIOME.plains, false, 0), 'hollow');

  // The Islands / Rift (Dim 2 or rift biome IDs)
  assert.equal(resolveAmbientPresetId(2, BIOME.rift, false, 0), 'rift');
  assert.equal(resolveAmbientPresetId(2, BIOME.rift_shards, true, 0), 'rift');
  assert.equal(resolveAmbientPresetId(2, BIOME.plains, true, 0), 'rift');

  // Boss Domains 1..4 ALWAYS override dim, biome, and time of day
  for (const dim of [0, 1, 2]) {
    for (const biome of [BIOME.plains, BIOME.desert, BIOME.tundra, BIOME.swamp, BIOME.hollows, BIOME.rift]) {
      assert.equal(resolveAmbientPresetId(dim, biome, false, 1), 'domain_moon');
      assert.equal(resolveAmbientPresetId(dim, biome, true, 2), 'domain_tempest');
      assert.equal(resolveAmbientPresetId(dim, biome, false, 3), 'domain_solar');
      assert.equal(resolveAmbientPresetId(dim, biome, true, 4), 'domain_glacial');
    }
  }

  // Every biome in BIOMES resolves cleanly
  for (const b of BIOMES) {
    const id = resolveAmbientPresetId(0, b.id, false, 0);
    assert.ok(typeof id === 'string' && id.length > 0, `biome ${b.key} resolved`);
  }
});

test('AmbientFxView builds a single instanced draw call, maintains 36x20x36 wrap & >= 2.2 camera clearance', () => {
  const scene = new THREE.Scene();
  const fx = new AmbientFxView(scene);

  assert.equal(scene.children.includes(fx.group), true, 'group added to scene');
  assert.equal(fx.group.frustumCulled, false, 'group disables frustum culling');
  assert.equal(fx.group.children.length, 1, 'single draw call (exactly 1 mesh child)');
  assert.equal(fx.particleCount, 160, '160 pooled particles');

  const geo = fx.mesh.geometry as THREE.InstancedBufferGeometry;
  assert.ok(geo instanceof THREE.InstancedBufferGeometry, 'uses InstancedBufferGeometry');
  assert.equal(geo.instanceCount, 160, 'instanceCount is 160');

  const mat = fx.mesh.material as THREE.ShaderMaterial;
  assert.ok(mat instanceof THREE.ShaderMaterial, 'uses custom ShaderMaterial');
  assert.equal(mat.toneMapped, false, 'HDR shader disables Three.js tone mapping');
  assert.equal(mat.blending, THREE.NormalBlending, 'uses NormalBlending to avoid additive whiteout');
  assert.equal(mat.depthWrite, false, 'depthWrite disabled for transparent motes');
  assert.ok(mat.vertexShader.includes('2.5'), 'vertex shader includes radius 2.5 proximity fade');
  assert.ok(mat.fragmentShader.includes('1.8'), 'fragment shader enforces <= 1.8 HDR clamp');

  // Initial update around (10, 64, -20)
  let t = 0;
  fx.update(0.016, (t += 0.016), 10, 64, -20, 0, BIOME.plains, false, 0);
  assertBoxAndRadiusInvariants(fx, 10, 64, -20, 'initial');

  // Record particle 0 position and verify particles actually drift over time
  const offArr = (geo.getAttribute('aOffset') as THREE.InstancedBufferAttribute).array as Float32Array;
  const x0 = offArr[0];
  const y0 = offArr[1];
  const z0 = offArr[2];
  for (let i = 0; i < 30; i++) {
    fx.update(0.05, (t += 0.05), 10, 64, -20, 0, BIOME.plains, false, 0);
  }
  assert.ok(Math.hypot(offArr[0] - x0, offArr[1] - y0, offArr[2] - z0) > 0.1, 'particles drift smoothly over time');
  assertBoxAndRadiusInvariants(fx, 10, 64, -20, 'after drift');

  // Teleport player straight onto an existing particle's exact coordinates: clearance >= 2.2 must still hold!
  const targetPx = offArr[15];
  const targetPy = offArr[16];
  const targetPz = offArr[17];
  fx.update(0.016, (t += 0.016), targetPx, targetPy, targetPz, 0, BIOME.forest, true, 0);
  assertBoxAndRadiusInvariants(fx, targetPx, targetPy, targetPz, 'direct overlap push-out');

  // Massive teleport (+5200, -140, +8800) wraps all 160 motes immediately inside new 36x20x36 box
  fx.update(0.016, (t += 0.016), 5200, -140, 8800, 2, BIOME.rift, false, 0);
  assertBoxAndRadiusInvariants(fx, 5200, -140, 8800, 'huge teleport');

  // Handle bad / extreme inputs without NaNs
  fx.update(NaN, NaN, 5200, -140, 8800, 0, BIOME.plains, false, 0);
  fx.update(-1.0, (t += 0.05), 5200, -140, 8800, 0, BIOME.plains, false, 0);
  fx.update(10.0, (t += 10.0), 5200, -140, 8800, 0, BIOME.plains, false, 0);
  assertBoxAndRadiusInvariants(fx, 5200, -140, 8800, 'sanitized dt');

  fx.dispose();
  assert.equal(scene.children.includes(fx.group), false, 'dispose removes group from scene');
  // Post-dispose updates and duplicate dispose are safe no-ops
  fx.update(0.05, (t += 0.05), 0, 0, 0, 0, BIOME.plains, false, 1);
  fx.dispose();
});

test('AmbientFxView smoothly adapts kinematics & strictly clamped <= 1.8 HDR palettes across biomes, realms, and domains 1..4', () => {
  const scene = new THREE.Scene();
  const fx = new AmbientFxView(scene);
  const mat = fx.mesh.material as THREE.ShaderMaterial;
  let t = 0;

  const stepToSettle = (dim: number, biomeId: number, isNight: boolean, domainId: number, steps = 50): void => {
    for (let i = 0; i < steps; i++) {
      fx.update(0.05, (t += 0.05), 0, 64, 0, dim, biomeId, isNight, domainId);
      const hdr = maxUniformHdr(fx);
      assert.ok(hdr <= AMBIENT_MAX_HDR + 1e-6, `HDR exceeded ${AMBIENT_MAX_HDR} (got ${hdr.toFixed(4)})`);
    }
    assertBoxAndRadiusInvariants(fx, 0, 64, 0, `settle dim=${dim} biome=${biomeId} night=${isNight} dom=${domainId}`);
  };

  // Start in daytime meadow (snaps immediately on first update)
  fx.update(0.05, (t += 0.05), 0, 64, 0, 0, BIOME.plains, false, 0);
  assert.equal(fx.presetId, 'meadow_day');
  const dayColorA = (mat.uniforms.uColorA.value as THREE.Color).clone();

  // Switch to night fireflies: single small step should blend gradually (not hard snap!)
  fx.update(0.05, (t += 0.05), 0, 64, 0, 0, BIOME.plains, true, 0);
  assert.equal(fx.presetId, 'meadow_night');
  const midColorA = (mat.uniforms.uColorA.value as THREE.Color).clone();
  assert.ok(
    midColorA.g > dayColorA.g + 0.01 && midColorA.g < 1.50,
    `smooth cross-fade expected between day pollen (g=${dayColorA.g.toFixed(3)}) and night fireflies (mid g=${midColorA.g.toFixed(3)})`,
  );
  stepToSettle(0, BIOME.plains, true, 0);
  const nightColorA = mat.uniforms.uColorA.value as THREE.Color;
  assert.ok(nightColorA.g > nightColorA.b * 2.5, 'night fireflies glow warm chartreuse-gold');

  // Snowfall (tundra): gentle downward drift
  stepToSettle(0, BIOME.tundra, false, 0);
  assert.equal(fx.presetId, 'snow');
  assert.ok(averageVelocity(fx).vy < -0.9, 'snowflakes drift downward');

  // Desert: sweeping horizontal wind + slight upward heat-haze
  stepToSettle(0, BIOME.desert, false, 0);
  assert.equal(fx.presetId, 'desert');
  const desertVel = averageVelocity(fx);
  assert.ok(desertVel.vx > 2.5 && desertVel.vy > 0.1, 'desert sweeps windblown dust horizontally with heat rise');

  // Swamp: rising emerald-teal wisps
  stepToSettle(0, BIOME.swamp, false, 0);
  assert.equal(fx.presetId, 'swamp');
  assert.ok(averageVelocity(fx).vy > 0.35, 'swamp marsh wisps rise');
  const swampCol = mat.uniforms.uColorA.value as THREE.Color;
  assert.ok(swampCol.g > swampCol.r * 2.0, 'swamp wisps are emerald-teal');

  // The Hollow (Dim 1): rising violet-teal fungal spores
  stepToSettle(1, BIOME.hollows, false, 0);
  assert.equal(fx.presetId, 'hollow');
  assert.ok(averageVelocity(fx).vy > 0.45, 'hollow spores rise');
  const hollowColA = mat.uniforms.uColorA.value as THREE.Color;
  const hollowColB = mat.uniforms.uColorB.value as THREE.Color;
  assert.ok(hollowColA.b > hollowColA.g * 2.0, 'hollow primary spores are bioluminescent violet');
  assert.ok(hollowColB.g > hollowColB.r * 2.5, 'hollow secondary motes are glowing teal');

  // The Islands / Rift (Dim 2): ascending prismatic astral star-shards & golden stardust
  stepToSettle(2, BIOME.rift, false, 0);
  assert.equal(fx.presetId, 'rift');
  assert.ok(averageVelocity(fx).vy > 0.65, 'rift star-shards ascend');
  assert.ok((mat.uniforms.uPrismatic.value as number) > 0.2, 'rift enables prismatic astral shimmer');

  // Domain 1 — Sundered Moon: crimson-violet swirling petals & embers
  stepToSettle(0, BIOME.plains, false, 1);
  assert.equal(fx.presetId, 'domain_moon');
  const moonColA = mat.uniforms.uColorA.value as THREE.Color;
  const moonColB = mat.uniforms.uColorB.value as THREE.Color;
  assert.ok(moonColA.r > moonColA.g * 3.0, 'domain 1 primary is crimson');
  assert.ok(moonColB.b > moonColB.g * 3.0, 'domain 1 secondary is eclipse violet');

  // Domain 2 — Tempest Eye: fast slanted storm rain-streaks & electric cyan sparks
  stepToSettle(0, BIOME.desert, false, 2);
  assert.equal(fx.presetId, 'domain_tempest');
  const tempestVel = averageVelocity(fx);
  assert.ok(tempestVel.vy < -9.0 && tempestVel.vx > 3.5, 'domain 2 drives fast slanted storm rain');
  assert.ok((mat.uniforms.uStretch.value as THREE.Vector2).x > 5.0, 'domain 2 stretches rain streaks');
  assert.ok((mat.uniforms.uVelAlign.value as number) > 0.9, 'domain 2 aligns streaks along velocity');

  // Domain 3 — Solar Crucible: rising volcanic cinder-ash & molten gold embers
  stepToSettle(0, BIOME.tundra, false, 3);
  assert.equal(fx.presetId, 'domain_solar');
  assert.ok(averageVelocity(fx).vy > 2.0, 'domain 3 drives strong volcanic updraft');
  assert.ok((mat.uniforms.uAshMix.value as number) > 0.2, 'domain 3 mixes charred volcanic cinder-ash');
  const solarColA = mat.uniforms.uColorA.value as THREE.Color;
  assert.ok(solarColA.r > 1.5 && solarColA.r > solarColA.b * 4.0, 'domain 3 glows molten orange-gold');

  // Domain 4 — Glacial Spire: swirling horizontal blizzard ice-needles & frost diamonds
  stepToSettle(0, BIOME.desert, false, 4);
  assert.equal(fx.presetId, 'domain_glacial');
  const glacialVel = averageVelocity(fx);
  assert.ok(glacialVel.vx > 6.5 && glacialVel.vy < -1.0, 'domain 4 drives horizontal blizzard squall');
  assert.ok((mat.uniforms.uStretch.value as THREE.Vector2).x > 4.5, 'domain 4 elongates ice-needles');
  const glacialColB = mat.uniforms.uColorB.value as THREE.Color;
  assert.ok(glacialColB.b > 1.5 && glacialColB.b <= AMBIENT_MAX_HDR, 'domain 4 frost diamonds stay clamped <= 1.8 HDR');

  fx.dispose();
});
