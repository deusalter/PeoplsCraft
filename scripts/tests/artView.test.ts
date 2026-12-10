// Unit tests for 3D HDR Combat Arts & Heavy Weapon Attacks VFX (`ArtVfxView`).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ArtVfxView, resolveArtCategory } from '../../src/render/artView';

const ALL_HEAVY_AND_SKILL_KEYS: readonly string[] = [
  // 1. Dimension Sheath / Lunar Rift
  'dim_sheath',
  'lunar_rift',
  'ember_draw',
  // 2. Reaper Scythe Vortex / Shrapnel Spiral
  'spore_throw',
  'soul_guillotine',
  'shrapnel_spiral',
  // 3. Prism Rail-Beam / Tempest Rail-Spear
  'prism_rail',
  'tempest_spear',
  // 4. Constellation Sigil Array
  'constellation',
  'arrow_rain',
  'comet_barrage',
  // 5. Crescent Sundering
  'crescent_sunder',
  // 6. Tectonic Shatter / Briar Eruption / Root Snare
  'tectonic_shatter',
  'briar_eruption',
  'root_snare',
  // 7. Solar Whirlwind / Meteor Joust / Solar Aegis
  'solar_whirl',
  'meteor_joust',
  'solar_aegis',
  // 8. Astral Gravity Well / Nova Collapse / Spore Nova
  'astral_well',
  'nova_collapse',
  'spore_nova',
  // 9. Mirage / Mobility / Tactical Arts + Fallback
  'prism_clone',
  'mirror_ambush',
  'sand_step',
  'abyssal_reel',
  'vine_vault',
  'tailwind_jump',
  'bloom_ring',
  'cinder_cluster',
  'pack_execute',
  'guard_lunge',
  'pierce_shot',
  'arcane_pulse',
  'unknown_mystery_art',
];

function collectMeshes(root: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) out.push(obj);
  });
  return out;
}

test('ArtVfxView constructs standalone or attached to a scene and manages lifecycle cleanly', () => {
  const standalone = new ArtVfxView();
  assert.ok(standalone.group instanceof THREE.Group);
  assert.equal(standalone.group.frustumCulled, false);
  assert.equal(standalone.activeCount(), 0);
  standalone.dispose();

  const scene = new THREE.Scene();
  const attached = new ArtVfxView(scene);
  assert.equal(scene.children.includes(attached.group), true, 'attached ArtVfxView adds group to scene');
  assert.equal(attached.activeCount(), 0);

  attached.spawnHeavy('dim_sheath', 0, 10, 0, 0, 0, -1, 0x9966ff, 1.2);
  attached.spawnSkill('prism_rail', 2, 10, 0, 1, 0.1, 0, 0x44eeff);
  assert.equal(attached.activeCount(), 2);
  assert.equal(attached.group.children.length, 2);

  attached.clear();
  assert.equal(attached.activeCount(), 0, 'clear() removes all active effects');
  assert.equal(attached.group.children.length, 0, 'clear() empties group children');

  // Still usable after clear()
  attached.spawnSkill('solar_whirl', 0, 10, 0, 0, 0, -1, 0xffaa22);
  assert.equal(attached.activeCount(), 1);

  attached.dispose();
  assert.equal(attached.activeCount(), 0);
  assert.equal(scene.children.includes(attached.group), false, 'dispose() detaches group from scene');
  // Post-dispose spawns and second dispose are safe no-ops
  attached.spawnHeavy('crescent_sunder', 0, 0, 0, 0, 0, -1, 0xff44cc, 1);
  assert.equal(attached.activeCount(), 0);
  attached.dispose();
});

test('ArtVfxView builds multi-mesh HDR-blooming 3D spectacles for every combat art key and expires cleanly', () => {
  const view = new ArtVfxView();

  for (const key of ALL_HEAVY_AND_SKILL_KEYS) {
    view.clear();
    const isHeavy = key === 'dim_sheath' || key === 'lunar_rift' || key === 'crescent_sunder' || key === 'tectonic_shatter';
    if (isHeavy) {
      view.spawnHeavy(key, 4, 12, -6, 0.6, 0.1, -0.8, 0x66ccff, 1.15);
    } else {
      view.spawnSkill(key, 4, 12, -6, 0.6, 0.1, -0.8, 0xff7744);
    }

    assert.equal(view.activeCount(), 1, `spawned ${key}`);
    assert.equal(view.group.children.length, 1);

    const fxRoot = view.group.children[0];
    assert.equal(fxRoot.userData.category, resolveArtCategory(key), `${key} routes to expected category`);

    const meshes = collectMeshes(fxRoot);
    assert.ok(meshes.length >= 3, `${key} must spawn >= 3 geometric 3D meshes (got ${meshes.length})`);

    let hdrAdditiveCount = 0;
    for (const mesh of meshes) {
      assert.equal(mesh.frustumCulled, false, `${key} mesh disables frustum culling`);
      assert.ok(mesh.material instanceof THREE.MeshBasicMaterial, `${key} uses MeshBasicMaterial`);
      assert.equal(mesh.material.toneMapped, false, `${key} disables toneMapping for linear HDR bloom`);
      if (mesh.material.blending === THREE.AdditiveBlending) {
        assert.equal(mesh.material.depthWrite, false, `${key} additive mesh disables depthWrite`);
        const maxChan = Math.max(mesh.material.color.r, mesh.material.color.g, mesh.material.color.b);
        assert.ok(maxChan > 1.0, `${key} additive HDR color must exceed 1.0 for bloom (got ${maxChan.toFixed(2)})`);
        hdrAdditiveCount++;
      }
    }
    assert.ok(hdrAdditiveCount >= 2, `${key} must contain multiple HDR additive bloom meshes`);

    // Step across full animation lifetime without NaN transforms
    for (let step = 0; step < 65; step++) {
      view.update(0.05);
      if (view.activeCount() > 0) {
        assert.ok(Number.isFinite(fxRoot.position.x) && Number.isFinite(fxRoot.position.y) && Number.isFinite(fxRoot.position.z));
      }
    }
    assert.equal(view.activeCount(), 0, `${key} expires and cleans up within 3.25s`);
    assert.equal(view.group.children.length, 0, `${key} removes root group on expiry`);
  }

  view.dispose();
});

test('ArtVfxView animates bespoke choreography across signature categories', () => {
  const view = new ArtVfxView();

  // 1. Dimension Sheath: hangs shimmering before 0.35s, then violently widens & flashes white on detonation
  view.spawnHeavy('dim_sheath', 0, 10, 0, 0, 0, -1, 0x8855ff, 1.0);
  const sheathRoot = view.group.children[0];
  const slash0 = sheathRoot.getObjectByName('sheathSlash0');
  const glint = sheathRoot.getObjectByName('sheathGlintStar');
  assert.ok(slash0 && glint, 'dim_sheath spawns angled slash planes and 4-point cross-glint star');

  view.update(0.2);
  const preDetScaleY = slash0.scale.y;
  view.update(0.22); // age = 0.42s (shortly after 0.35s detonation)
  const postDetScaleY = slash0.scale.y;
  assert.ok(postDetScaleY > preDetScaleY * 2.0, `dim_sheath widens violently on detonation (${preDetScaleY.toFixed(2)} -> ${postDetScaleY.toFixed(2)})`);
  const slashMesh = collectMeshes(slash0)[0];
  const mat = slashMesh.material as THREE.MeshBasicMaterial;
  assert.ok(mat.color.r > 3.5 && mat.color.g > 3.0 && mat.color.b > 3.5, 'dim_sheath flashes white-hot on detonation');

  // 2. Prism Rail-Beam: 20-block core beam + prism sheath + 4 shock rings + 2 refracted side-beams
  view.clear();
  view.spawnHeavy('prism_rail', 0, 10, 0, 0, 0, -1, 0x33ddff, 1.0);
  const railRoot = view.group.children[0];
  const coreBeam = railRoot.getObjectByName('railCoreBeam');
  const sideL = railRoot.getObjectByName('railRefractBeamL');
  const sideR = railRoot.getObjectByName('railRefractBeamR');
  const ring3 = railRoot.getObjectByName('railShockRing3');
  assert.ok(coreBeam && sideL && sideR && ring3, 'prism_rail builds core, refracted side-beams, and 4 shock-rings');
  view.update(0.18);
  assert.ok(coreBeam.scale.z > 16, `prism_rail core stretches toward 20 blocks (got ${coreBeam.scale.z.toFixed(2)})`);

  // 3. Constellation Sigil Array: hovers 6.5 blocks above target and drops 6 orbital beams
  view.clear();
  view.spawnSkill('constellation', 5, 10, 5, 0, 0, -1, 0x66aaff);
  const constRoot = view.group.children[0];
  const sigil = constRoot.getObjectByName('constellationSigil');
  const beam5 = constRoot.getObjectByName('constellationBeam5');
  assert.ok(sigil && beam5, 'constellation creates elevated sigil and 6 orbital beams');
  assert.equal(sigil.position.y, 6.5, 'constellation sigil hovers 6.5 blocks above target');

  // 4. Crescent Sundering: vertical moon wave travels forward 16 blocks + ground rift stretches underneath
  view.clear();
  view.spawnHeavy('crescent_sunder', 0, 10, 0, 0, 0, -1, 0xcc44ff, 1.0);
  const sunderRoot = view.group.children[0];
  const wave = sunderRoot.getObjectByName('crescentSunderWave');
  const rift = sunderRoot.getObjectByName('crescentGroundRift');
  assert.ok(wave && rift, 'crescent_sunder builds vertical moon wave and ground rift');
  view.update(0.85);
  assert.ok(wave.position.z < -12, `crescent_sunder wave travels far forward toward 16 blocks (z=${wave.position.z.toFixed(2)})`);
  assert.ok(rift.scale.z > 12, `crescent_sunder ground rift elongates behind wave (scaleZ=${rift.scale.z.toFixed(2)})`);

  // 5. Astral Gravity Well: pitch-black void core pulls inward for ~2.0s then flash-implodes outward
  view.clear();
  view.spawnSkill('astral_well', 0, 10, 0, 0, 0, -1, 0x8833ff);
  const wellRoot = view.group.children[0];
  const voidCore = wellRoot.getObjectByName('gravityVoidCore') as THREE.Mesh | undefined;
  const accRing0 = wellRoot.getObjectByName('gravityAccretionRing0');
  assert.ok(voidCore && accRing0, 'astral_well spawns pitch-black void core and tilted accretion rings');
  assert.equal((voidCore.material as THREE.MeshBasicMaterial).color.getHex(), 0x000000, 'void core is pitch-black');

  view.update(0.4);
  assert.equal(voidCore.visible, true, 'void core visible during 2.0s gravity pull');
  const earlyRingRad = accRing0.scale.x;
  view.update(1.4); // age = 1.8s (near collapse)
  assert.ok(accRing0.scale.x < earlyRingRad, 'accretion rings pull inward toward the void core');
  view.update(0.35); // age = 2.15s (post-2.0s flash-implode detonation)
  assert.equal(voidCore.visible, false, 'void core collapses and flashes outward after ~2.0s');

  // 6. Prism Mirage Clone: silhouette shatters into flying prism shards after 0.52s
  view.clear();
  view.spawnSkill('prism_clone', 0, 10, 0, 0, 0, -1, 0x55eeff);
  const mirageRoot = view.group.children[0];
  const clone = mirageRoot.getObjectByName('prismSilhouetteClone');
  const shard0 = mirageRoot.getObjectByName('prismShard0');
  assert.ok(clone && shard0);
  view.update(0.25);
  assert.equal(clone.visible, true);
  assert.equal(shard0.visible, false);
  view.update(0.5); // age = 0.75s (shattered)
  assert.equal(clone.visible, false);
  assert.equal(shard0.visible, true);
  assert.ok(Math.hypot(shard0.position.x, shard0.position.z) > 1.0, 'prism shards fly outward on shatter');

  view.dispose();
});

test('ArtVfxView handles zero direction, invalid dt/scale, and concurrent spawn cap safely', () => {
  const view = new ArtVfxView();

  // Zero direction & degenerate values must never throw or create NaNs
  view.spawnHeavy('prism_rail', 0, 0, 0, 0, 0, 0, 0x000000, Number.NaN);
  view.update(Number.NaN);
  view.update(-1);
  view.update(0.05);
  assert.equal(view.activeCount(), 1);

  // Exceeding cap (48) evicts oldest cleanly instead of growing unbounded
  for (let i = 0; i < 60; i++) {
    view.spawnSkill('sand_step', i, 10, 0, 1, 0, 0, 0xffcc55);
    view.update(0.01);
  }
  assert.ok(view.activeCount() <= 48, `activeCount stays capped at <= 48 (got ${view.activeCount()})`);
  assert.equal(view.group.children.length, view.activeCount());

  view.clear();
  assert.equal(view.activeCount(), 0);
  view.dispose();
});
