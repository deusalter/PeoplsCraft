// Unit tests for Diegetic Legendary Loot Pillars & Astrolabe Ground Rune Rings (`DropRender` / `DropView`).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { item } from '../../src/data/items';
import {
  DropRender,
  DropView,
  LOOT_PILLAR_SPECS,
  MAX_PILLAR_HDR,
  getLootPillarSpec,
} from '../../src/render/dropView';
import type { ItemModels } from '../../src/render/itemModel';

function createMockModels(): ItemModels {
  const sharedItemGeo = new THREE.BufferGeometry();
  sharedItemGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  sharedItemGeo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  sharedItemGeo.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 1, 1, 1], 3));
  return {
    isCube: (key: string) => item(key).block !== undefined,
    get: () => sharedItemGeo,
  } as unknown as ItemModels;
}

function assertClampedDarkCoreShader(mat: THREE.Material, label: string): THREE.ShaderMaterial {
  assert.ok(mat instanceof THREE.ShaderMaterial, `${label} must use THREE.ShaderMaterial`);
  assert.equal(mat.blending, THREE.NormalBlending, `${label} must use NormalBlending (no additive white blowout)`);
  assert.equal(mat.transparent, true, `${label} must be transparent`);
  assert.equal(mat.depthWrite, false, `${label} must disable depthWrite`);
  assert.equal(mat.toneMapped, false, `${label} must disable toneMapped for controlled HDR`);
  assert.ok(mat.vertexShader.includes('gl_Position'), `${label} vertex shader writes gl_Position`);
  assert.ok(mat.fragmentShader.includes('gl_FragColor'), `${label} fragment shader writes gl_FragColor`);
  assert.ok(mat.fragmentShader.includes('vec3(2.2)'), `${label} fragment shader clamps HDR <= 2.2`);

  for (const key of ['uCoreColor', 'uRimColor', 'uAccentColor'] as const) {
    assert.ok(mat.uniforms[key], `${label} must define ${key}`);
    const c = mat.uniforms[key].value as THREE.Color;
    assert.ok(c instanceof THREE.Color, `${label}.${key} must be THREE.Color`);
    assert.ok(
      c.r >= 0 && c.r <= MAX_PILLAR_HDR &&
      c.g >= 0 && c.g <= MAX_PILLAR_HDR &&
      c.b >= 0 && c.b <= MAX_PILLAR_HDR,
      `${label}.${key} RGB (${c.r}, ${c.g}, ${c.b}) must be strictly clamped <= ${MAX_PILLAR_HDR}`,
    );
  }

  const core = mat.uniforms.uCoreColor.value as THREE.Color;
  assert.ok(
    Math.max(core.r, core.g, core.b) <= 0.35,
    `${label} uCoreColor must be a dark obsidian core (got max=${Math.max(core.r, core.g, core.b)})`,
  );
  assert.ok(mat.uniforms.uTime, `${label} must define uTime uniform`);
  return mat;
}

test('Mythic Ascension Scaling spawns exact pillar heights and rune rings across rarities 0..6', () => {
  const renderer = new DropRender(createMockModels());

  const cases: readonly { key: string; expectedRar: number; expectedH: number; hasBeam: boolean; hasRing: boolean; hasOuter: boolean }[] = [
    { key: 'stick', expectedRar: 0, expectedH: 0, hasBeam: false, hasRing: false, hasOuter: false },
    { key: 'gold_bar', expectedRar: 1, expectedH: 0, hasBeam: false, hasRing: false, hasOuter: false },
    { key: 'lumenite', expectedRar: 2, expectedH: 2.0, hasBeam: true, hasRing: false, hasOuter: false },
    { key: 'umbrite_bar', expectedRar: 3, expectedH: 3.0, hasBeam: true, hasRing: true, hasOuter: false },
    { key: 'aether_bar', expectedRar: 4, expectedH: 4.2, hasBeam: true, hasRing: true, hasOuter: false },
    { key: 'prism_heart', expectedRar: 5, expectedH: 5.4, hasBeam: true, hasRing: true, hasOuter: false },
    { key: 'cairn_heart', expectedRar: 6, expectedH: 6.8, hasBeam: true, hasRing: true, hasOuter: true },
    { key: 'abyssal_heart', expectedRar: 6, expectedH: 6.8, hasBeam: true, hasRing: true, hasOuter: true },
    { key: 'solar_pinion', expectedRar: 6, expectedH: 6.8, hasBeam: true, hasRing: true, hasOuter: true },
  ];

  const views: DropView[] = [];
  for (let i = 0; i < cases.length; i++) {
    const c = cases[i];
    assert.equal(item(c.key).rarity, c.expectedRar, `sanity check: ${c.key} has rarity ${c.expectedRar}`);

    const v = new DropView();
    v.active = true;
    v.id = i + 1;
    renderer.show(v, c.key);
    views.push(v);

    assert.ok(v.mesh, `${c.key} spawns item mesh`);
    assert.equal(v.beamH, c.expectedH, `${c.key} (r${c.expectedRar}) beamH === ${c.expectedH}`);
    assert.equal(v.beam !== null, c.hasBeam, `${c.key} beam presence`);
    assert.equal(v.runeRing !== null, c.hasRing, `${c.key} ground runeRing presence`);
    assert.equal(v.outerRuneRing !== null, c.hasOuter, `${c.key} outer counter-rotating runeRing presence`);

    if (v.beam) {
      assert.equal(v.beam.scale.y, c.expectedH, `${c.key} beam.scale.y matches height ${c.expectedH}`);
    }
  }

  // Strictly ascending heights & radii from Rarity 2 to 6
  for (let rar = 2; rar < 6; rar++) {
    assert.ok(
      LOOT_PILLAR_SPECS[rar + 1].height > LOOT_PILLAR_SPECS[rar].height,
      `rarity ${rar + 1} pillar must be taller than rarity ${rar}`,
    );
    assert.ok(
      LOOT_PILLAR_SPECS[rar + 1].radius > LOOT_PILLAR_SPECS[rar].radius,
      `rarity ${rar + 1} pillar must be wider than rarity ${rar}`,
    );
  }
  assert.equal(getLootPillarSpec(0), null);
  assert.equal(getLootPillarSpec(1), null);
  assert.equal(getLootPillarSpec(6)?.height, 6.8);

  for (const v of views) renderer.hide(v);
  assert.equal(renderer.group.children.length, 0, 'all meshes removed cleanly from group on hide');
  renderer.dispose();
});

test('Sky-pillar geometry is a tapered 6-sided faceted BufferGeometry (zero BoxGeometry) with clamped HDR dark-core shaders', () => {
  const renderer = new DropRender(createMockModels());
  const v = new DropView();
  v.active = true;
  v.id = 42;
  renderer.show(v, 'cairn_heart');

  assert.ok(v.beam, 'Mythic drop creates pillar mesh');
  assert.ok(v.runeRing, 'Mythic drop creates inner rune ring');
  assert.ok(v.outerRuneRing, 'Mythic drop creates outer rune ring');

  // Verify pillar geometry is NOT BoxGeometry and is genuinely tapered 6-sided faceted geometry
  const geo = v.beam.geometry;
  assert.equal(geo instanceof THREE.BoxGeometry, false, 'pillar must NEVER use BoxGeometry');
  assert.ok(geo.attributes.position, 'pillar has position attribute');
  assert.ok(geo.attributes.normal, 'pillar has normal attribute');
  assert.ok(geo.attributes.uv, 'pillar has uv attribute');

  const pos = geo.attributes.position as THREE.BufferAttribute;
  // 6 rings x (6 + 1) vertices = 42 vertices
  assert.equal(pos.count, 42, '6-sided multi-ring tapered sky-pillar has 6 rings x 7 seam vertices');

  let minY = Infinity;
  let maxY = -Infinity;
  let maxLowerR = 0;
  let maxTopR = 0;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (y < 0.2) maxLowerR = Math.max(maxLowerR, r);
    if (y > 0.95) maxTopR = Math.max(maxTopR, r);
  }
  assert.ok(Math.abs(minY) < 1e-5 && Math.abs(maxY - 1.0) < 1e-5, 'pillar spans y = 0..1');
  assert.ok(maxTopR < maxLowerR * 0.35, `pillar tapers sharply toward sky tip (topR=${maxTopR}, lowerR=${maxLowerR})`);

  // Verify rune ring geometry is NOT BoxGeometry and lies in XZ plane with UVs
  const runeGeo = v.runeRing.geometry;
  assert.equal(runeGeo instanceof THREE.BoxGeometry, false, 'rune ring must NEVER use BoxGeometry');
  assert.ok(runeGeo.attributes.position && runeGeo.attributes.uv, 'rune ring has position + uv');

  // Verify dark-core clamped HDR ShaderMaterials on pillar, inner ring, and outer ring
  const pillarMat = assertClampedDarkCoreShader(v.beam.material as THREE.Material, 'Mythic pillar');
  assert.ok(pillarMat.fragmentShader.includes('vUv.y'), 'pillar shader uses vertical vUv.y for fade & scrolling shimmer');
  assert.ok(pillarMat.fragmentShader.includes('fresnel'), 'pillar shader uses Fresnel dark-core rim framing');

  // Verify Rarity 6 golden-crimson celestial duality (gold rim + crimson accent)
  const rimCol = pillarMat.uniforms.uRimColor.value as THREE.Color;
  const accCol = pillarMat.uniforms.uAccentColor.value as THREE.Color;
  assert.ok(rimCol.r > rimCol.b && rimCol.g > rimCol.b, 'Rarity 6 rim is luminous solar gold');
  assert.ok(accCol.r > accCol.g * 2.0, 'Rarity 6 accent is royal crimson');

  assertClampedDarkCoreShader(v.runeRing.material as THREE.Material, 'Mythic inner rune ring');
  assertClampedDarkCoreShader(v.outerRuneRing.material as THREE.Material, 'Mythic outer rune ring');

  renderer.hide(v);
  renderer.dispose();
});

test('render() animates pillar shimmer, counter-rotating Mythic rune rings, and hides VFX when flying to player', () => {
  const renderer = new DropRender(createMockModels());
  const mythic = new DropView();
  mythic.active = true;
  mythic.id = 7;
  mythic.px = 10; mythic.py = 5; mythic.pz = -4;
  mythic.x = 12; mythic.y = 5; mythic.z = -2;
  mythic.age = 1.0;
  renderer.show(mythic, 'solar_pinion');

  renderer.render([mythic], 0.5);

  assert.ok(mythic.mesh && mythic.beam && mythic.runeRing && mythic.outerRuneRing);
  // Interpolated XZ position at alpha = 0.5 -> (11, 5, -3)
  assert.ok(Math.abs(mythic.mesh.position.x - 11) < 1e-5);
  assert.ok(Math.abs(mythic.mesh.position.z - (-3)) < 1e-5);
  assert.ok(Math.abs(mythic.beam.position.x - 11) < 1e-5);
  assert.ok(Math.abs(mythic.beam.position.y - 5.04) < 1e-5);
  assert.ok(Math.abs(mythic.runeRing.position.y - 5.035) < 1e-5);
  assert.ok(Math.abs(mythic.outerRuneRing.position.y - 5.048) < 1e-5);
  assert.ok(mythic.outerRuneRing.position.y > mythic.runeRing.position.y, 'outer ring offset avoids Z-fighting');

  const innerRot0 = mythic.runeRing.rotation.y;
  const outerRot0 = mythic.outerRuneRing.rotation.y;
  const beamRot0 = mythic.beam.rotation.y;
  const uTime0 = (mythic.beam.material as THREE.ShaderMaterial).uniforms.uTime.value as number;

  mythic.age = 2.5;
  renderer.render([mythic], 1.0);

  const innerRot1 = mythic.runeRing.rotation.y;
  const outerRot1 = mythic.outerRuneRing.rotation.y;
  const beamRot1 = mythic.beam.rotation.y;
  const uTime1 = (mythic.beam.material as THREE.ShaderMaterial).uniforms.uTime.value as number;

  assert.ok(uTime1 > uTime0, 'pillar shader uTime advances with drop age');
  assert.notEqual(beamRot1, beamRot0, 'sky-pillar rotates continuously');
  assert.ok(innerRot1 > innerRot0, 'Mythic inner rune ring rotates clockwise');
  assert.ok(outerRot1 < outerRot0, 'Mythic outer rune ring counter-rotates opposite to inner ring');

  // When picked up (`fly > 0`), sky-pillar and ground rune rings hide while item flies to player
  mythic.fly = 1;
  renderer.render([mythic], 1.0);
  assert.equal(mythic.beam.visible, false, 'pillar hides when drop is flying');
  assert.equal(mythic.runeRing.visible, false, 'inner rune ring hides when drop is flying');
  assert.equal(mythic.outerRuneRing.visible, false, 'outer rune ring hides when drop is flying');

  renderer.hide(mythic);
  assert.equal(mythic.active, false);
  assert.equal(mythic.mesh, null);
  assert.equal(mythic.beam, null);
  assert.equal(mythic.runeRing, null);
  assert.equal(mythic.outerRuneRing, null);
  assert.equal(mythic.beamH, 0);
  assert.equal(renderer.group.children.length, 0);

  // Re-showing a recycled DropView twice without hide does not leak orphaned meshes
  renderer.show(mythic, 'cairn_heart');
  assert.equal(renderer.group.children.length, 4, 'Mythic drop adds 4 meshes (item + pillar + 2 rune rings)');
  renderer.show(mythic, 'stick');
  assert.equal(renderer.group.children.length, 1, 're-showing as common item cleanly detaches previous pillar & rings');
  assert.equal(mythic.beam, null);
  assert.equal(mythic.runeRing, null);
  assert.equal(mythic.outerRuneRing, null);

  renderer.dispose();
  renderer.dispose(); // idempotent
  assert.equal(renderer.group.children.length, 0, 'dispose() clears group cleanly');
});
