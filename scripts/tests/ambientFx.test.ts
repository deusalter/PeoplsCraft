// Unit tests for the Pooled 3D Ambient Biome, Realm, Starfall, Turning & 5-Domain Weather Particle System (`AmbientFxView`).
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

/** Average horizontal tangential (counter-clockwise) orbital velocity around `(px, pz)`. */
function averageTangentialOrbit(fx: AmbientFxView, px: number, pz: number): number {
  const geo = fx.mesh.geometry as THREE.InstancedBufferGeometry;
  const off = (geo.getAttribute('aOffset') as THREE.InstancedBufferAttribute).array as Float32Array;
  const vel = (geo.getAttribute('aVel') as THREE.InstancedBufferAttribute).array as Float32Array;
  let sum = 0;
  let count = 0;
  for (let i = 0; i < AMBIENT_PARTICLE_COUNT; i++) {
    const dx = off[i * 3] - px;
    const dz = off[i * 3 + 2] - pz;
    const r = Math.hypot(dx, dz);
    if (r > 0.5) {
      const tx = -dz / r;
      const tz = dx / r;
      sum += vel[i * 3] * tx + vel[i * 3 + 2] * tz;
      count++;
    }
  }
  return count > 0 ? sum / count : 0;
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

test('resolveAmbientPresetId maps all biomes, day/night, dims 0/1/2, starfall, turning, and overriding domains 1..5', () => {
  // Overworld meadows/forests day -> golden pollen & petals, night -> fireflies
  for (const key of ['ocean', 'beach', 'plains', 'forest', 'palewood', 'bloomvale', 'jungle', 'crags']) {
    assert.equal(resolveAmbientPresetId(0, BIOME[key], false, 0), 'meadow_day', `${key} day`);
    assert.equal(resolveAmbientPresetId(0, BIOME[key], true, 0), 'meadow_night', `${key} night`);
  }

  // Desert & Savanna (Sand Country)
  assert.equal(resolveAmbientPresetId(0, BIOME.desert, false, 0), 'desert');
  assert.equal(resolveAmbientPresetId(0, BIOME.savanna, true, 0), 'desert');

  // Snow / Frost / Peaks
  assert.equal(resolveAmbientPresetId(0, BIOME.taiga, false, 0), 'snow');
  assert.equal(resolveAmbientPresetId(0, BIOME.tundra, false, 0), 'snow');
  assert.equal(resolveAmbientPresetId(0, BIOME.peaks, true, 0), 'snow');

  // Swamp / Marsh
  assert.equal(resolveAmbientPresetId(0, BIOME.swamp, false, 0), 'swamp');
  assert.equal(resolveAmbientPresetId(0, BIOME.swamp, true, 0), 'swamp');

  // The Hollows (Dim 1 or hollow biome IDs)
  assert.equal(resolveAmbientPresetId(1, BIOME.hollows, false, 0), 'hollow');
  assert.equal(resolveAmbientPresetId(1, BIOME.hollows_crystal, true, 0), 'hollow');
  assert.equal(resolveAmbientPresetId(1, BIOME.plains, false, 0), 'hollow');

  // Sky Islands / The Rift (Dim 2 or rift biome IDs)
  assert.equal(resolveAmbientPresetId(2, BIOME.rift, false, 0), 'rift');
  assert.equal(resolveAmbientPresetId(2, BIOME.rift_shards, true, 0), 'rift');
  assert.equal(resolveAmbientPresetId(2, BIOME.plains, true, 0), 'rift');

  // Nighttime Starfall Meteor Shower overrides Overworld biomes & Turning, only at night
  assert.equal(resolveAmbientPresetId(0, BIOME.plains, true, 0, false, true), 'starfall');
  assert.equal(resolveAmbientPresetId(0, BIOME.desert, true, 0, true, true), 'starfall');
  assert.equal(resolveAmbientPresetId(0, BIOME.plains, false, 0, false, true), 'meadow_day');
  // Realms 1 & 2 take precedence over Overworld starfall/turning
  assert.equal(resolveAmbientPresetId(1, BIOME.hollows, true, 0, true, true), 'hollow');
  assert.equal(resolveAmbientPresetId(2, BIOME.rift, true, 0, true, true), 'rift');

  // The Turning overrides Overworld biomes when not in Starfall / Realms / Boss Domains
  assert.equal(resolveAmbientPresetId(0, BIOME.plains, false, 0, true, false), 'turning');
  assert.equal(resolveAmbientPresetId(0, BIOME.tundra, true, 0, true, false), 'turning');

  // Boss Domains 1..5 ALWAYS override dim, biome, time of day, turning, and starfall
  for (const dim of [0, 1, 2]) {
    for (const biome of [BIOME.plains, BIOME.desert, BIOME.tundra, BIOME.swamp, BIOME.hollows, BIOME.rift]) {
      assert.equal(resolveAmbientPresetId(dim, biome, false, 1, true, true), 'domain_moon');
      assert.equal(resolveAmbientPresetId(dim, biome, true, 2, true, true), 'domain_tempest');
      assert.equal(resolveAmbientPresetId(dim, biome, false, 3, true, true), 'domain_solar');
      assert.equal(resolveAmbientPresetId(dim, biome, true, 4, true, true), 'domain_glacial');
      assert.equal(resolveAmbientPresetId(dim, biome, true, 5, true, true), 'domain_void');
      assert.equal(resolveAmbientPresetId(dim, biome, false, 5, false, false), 'domain_void');
    }
  }

  // Every biome in BIOMES resolves cleanly
  for (const b of BIOMES) {
    const id = resolveAmbientPresetId(0, b.id, false, 0);
    assert.ok(typeof id === 'string' && id.length > 0, `biome ${b.key} resolved`);
  }
});

test('AmbientFxView builds a single instanced draw call (zero BoxGeometry, NormalBlending), maintains 36x20x36 wrap & >= 2.2 camera clearance', () => {
  const scene = new THREE.Scene();
  const fx = new AmbientFxView(scene);

  assert.equal(scene.children.includes(fx.group), true, 'group added to scene');
  assert.equal(fx.group.frustumCulled, false, 'group disables frustum culling');
  assert.equal(fx.group.children.length, 1, 'single draw call (exactly 1 mesh child)');
  assert.equal(fx.particleCount, 160, '160 pooled particles');

  // Verify zero BoxGeometry anywhere in AmbientFxView hierarchy
  let meshCount = 0;
  fx.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      meshCount++;
      assert.equal(obj.geometry instanceof THREE.BoxGeometry, false, 'zero BoxGeometry allowed');
    }
  });
  assert.equal(meshCount, 1, 'exactly 1 mesh draw call');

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
  assert.ok(mat.fragmentShader.includes('vDarkCore'), 'fragment shader supports dark-core rift embers');

  // Backward-compatible 9-arg update around (10, 64, -20)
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
  fx.update(0.05, (t += 0.05), 0, 0, 0, 0, BIOME.plains, false, 5);
  fx.dispose();
});

test('AmbientFxView smoothly adapts kinematics & strictly clamped <= 1.8 HDR palettes across all biomes, realms, starfall, turning, and domains 1..5', () => {
  const scene = new THREE.Scene();
  const fx = new AmbientFxView(scene);
  const mat = fx.mesh.material as THREE.ShaderMaterial;
  let t = 0;

  const stepToSettle = (
    dim: number,
    biomeId: number,
    isNight: boolean,
    domainId: number,
    turning = false,
    starfall = false,
    steps = 55,
  ): void => {
    for (let i = 0; i < steps; i++) {
      fx.update(0.05, (t += 0.05), 0, 64, 0, dim, biomeId, isNight, domainId, turning, starfall);
      const hdr = maxUniformHdr(fx);
      assert.ok(hdr <= AMBIENT_MAX_HDR + 1e-6, `HDR exceeded ${AMBIENT_MAX_HDR} (got ${hdr.toFixed(4)})`);
      assert.ok(hdr <= 2.2, `HDR exceeded 2.2 safety cap (got ${hdr.toFixed(4)})`);
    }
    assertBoxAndRadiusInvariants(
      fx,
      0,
      64,
      0,
      `settle dim=${dim} biome=${biomeId} night=${isNight} dom=${domainId} turn=${turning} sf=${starfall}`,
    );
  };

  // Start in daytime meadow (snaps immediately on first update): golden pollen + fluttering petals
  fx.update(0.05, (t += 0.05), 0, 64, 0, 0, BIOME.plains, false, 0);
  assert.equal(fx.presetId, 'meadow_day');
  assert.ok((mat.uniforms.uStretch.value as THREE.Vector2).y > 1.3, 'meadow day stretches secondary floating petals');
  assert.ok((mat.uniforms.uShapeB.value as THREE.Vector4).y > 0.7, 'meadow day uses faceted petal silhouette on variant B');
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

  // Snow / Tundra: diagonal wind-slanted 6-point crystal snow
  stepToSettle(0, BIOME.tundra, false, 0);
  assert.equal(fx.presetId, 'snow');
  const snowVel = averageVelocity(fx);
  assert.ok(snowVel.vy < -1.1 && snowVel.vx > 0.9, 'snowflakes fall diagonally on mountain wind');
  assert.ok((mat.uniforms.uShapeA.value as THREE.Vector4).w > 0.8, 'snow uses 6-point crystal snowflake mask');

  // Sand Country (Desert): sweeping horizontal heat-sand dust ribbons + slight upward mirage rise
  stepToSettle(0, BIOME.desert, false, 0);
  assert.equal(fx.presetId, 'desert');
  const desertVel = averageVelocity(fx);
  assert.ok(desertVel.vx > 2.8 && desertVel.vy > 0.15, 'desert sweeps windblown dust horizontally with heat rise');
  assert.ok((mat.uniforms.uStretch.value as THREE.Vector2).x > 3.0, 'desert stretches sweeping dust ribbons');

  // Marsh (Swamp): rising bioluminescent emerald-teal spores
  stepToSettle(0, BIOME.swamp, false, 0);
  assert.equal(fx.presetId, 'swamp');
  assert.ok(averageVelocity(fx).vy > 0.35, 'swamp marsh spores rise');
  const swampCol = mat.uniforms.uColorA.value as THREE.Color;
  assert.ok(swampCol.g > swampCol.r * 2.0, 'swamp spores are bioluminescent emerald-teal');

  // The Hollows (Dim 1): rising cavern ash-embers + bioluminescent violet-teal fungal spores
  stepToSettle(1, BIOME.hollows, false, 0);
  assert.equal(fx.presetId, 'hollow');
  assert.ok(averageVelocity(fx).vy > 0.5, 'hollow ash-embers and spores rise');
  assert.ok((mat.uniforms.uAshMix.value as number) > 0.15, 'hollow blends rising cavern ash-embers');
  const hollowColA = mat.uniforms.uColorA.value as THREE.Color;
  const hollowColB = mat.uniforms.uColorB.value as THREE.Color;
  assert.ok(hollowColA.b > hollowColA.g * 2.0, 'hollow primary spores are bioluminescent violet');
  assert.ok(hollowColB.g > hollowColB.r * 2.5, 'hollow secondary motes are glowing teal');

  // Sky Islands / The Rift (Dim 2): ascending drifting prism-motes & golden stardust
  stepToSettle(2, BIOME.rift, false, 0);
  assert.equal(fx.presetId, 'rift');
  assert.ok(averageVelocity(fx).vy > 0.7, 'rift prism-motes ascend');
  assert.ok((mat.uniforms.uPrismatic.value as number) > 0.35, 'rift enables rich prismatic astral shimmer');
  assert.ok((mat.uniforms.uShapeA.value as THREE.Vector4).y > 0.85, 'rift shapes primary prism-motes as faceted diamonds');

  // Nighttime Starfall Meteor Shower: fast diagonal meteor streaks & twinkling star-motes
  stepToSettle(0, BIOME.plains, true, 0, false, true);
  assert.equal(fx.presetId, 'starfall');
  const starfallVel = averageVelocity(fx);
  assert.ok(starfallVel.vy < -4.0 && starfallVel.vx > 2.5, 'starfall drives diagonal descending meteor streaks');
  assert.ok((mat.uniforms.uStretch.value as THREE.Vector2).x > 4.5, 'starfall elongates meteor streaks');
  assert.ok((mat.uniforms.uVelAlign.value as number) > 0.85, 'starfall aligns meteor streaks to fall vector');
  assert.ok((mat.uniforms.uPrismatic.value as number) > 0.15, 'starfall shimmers with astral prism-tint');
  const sfColA = mat.uniforms.uColorA.value as THREE.Color;
  const sfColB = mat.uniforms.uColorB.value as THREE.Color;
  assert.ok(sfColA.r > 1.4 && sfColA.g > 1.2, 'starfall primary streaks glow warm celestial gold');
  assert.ok(sfColB.b > 1.5 && sfColB.g > 1.2, 'starfall secondary star-motes glow aether-cyan');

  // The Turning (post-fracture Overworld): rising smoldering ash & pale-violet seam sparks
  stepToSettle(0, BIOME.plains, false, 0, true, false);
  assert.equal(fx.presetId, 'turning');
  assert.ok(averageVelocity(fx).vy > 0.35, 'turning ash & seam sparks rise');
  assert.ok((mat.uniforms.uAshMix.value as number) > 0.2, 'turning mixes fractured dark ash');
  assert.ok((mat.uniforms.uDarkCore.value as number) > 0.2, 'turning adds dark-core seam contrast');

  // Domain 1 — Sundered Moon: swirling crimson-violet eclipse petals & embers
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

  // Domain 5 — The Astral Singularity: swirling dark-core violet-crimson rift embers + twinkling pale moonlight star-motes
  stepToSettle(0, BIOME.plains, true, 5, true, true);
  assert.equal(fx.presetId, 'domain_void');
  const voidVel = averageVelocity(fx);
  const voidOrbit = averageTangentialOrbit(fx, 0, 0);
  assert.ok(voidVel.vy > 0.45 && voidVel.vy < 1.35, `domain 5 rises gently around player (vy=${voidVel.vy.toFixed(3)})`);
  assert.ok(voidOrbit > 0.25, `domain 5 swirls orbitally around player (tangential=${voidOrbit.toFixed(3)})`);
  assert.ok((mat.uniforms.uDarkCore.value as number) > 0.75, 'domain 5 activates dark-core violet-crimson rift embers');
  assert.ok((mat.uniforms.uPulse.value as THREE.Vector2).x > 0.55, 'domain 5 drives vivid star-mote twinkle');
  const voidColA = mat.uniforms.uColorA.value as THREE.Color;
  const voidColB = mat.uniforms.uColorB.value as THREE.Color;
  assert.ok(voidColA.b > 1.5 && voidColA.r > 1.2 && voidColA.g < 0.4, 'domain 5 primary rift embers are rich astral violet-crimson');
  assert.ok(
    voidColB.r > 1.1 && voidColB.g > 1.3 && voidColB.b > 1.5 && voidColB.b <= AMBIENT_MAX_HDR,
    'domain 5 secondary motes are pale moonlight star-motes clamped <= 1.8 HDR',
  );

  fx.dispose();
});
