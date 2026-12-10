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

const NEW_16_ACTIVE_SKILL_KEYS: readonly string[] = [
  'gale_vault',
  'stone_bulwark',
  'ember_brand',
  'briar_whip',
  'frost_ring',
  'quicksand_sink',
  'tidal_surge',
  'bog_miasma',
  'iron_meteor',
  'shadow_swap',
  'gloom_chains',
  'moth_swarm',
  'prism_beam',
  'sky_breaker',
  'star_chorus',
  'eclipse_domain',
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

test('ArtVfxView builds multi-mesh HDR-blooming 3D spectacles for all 16 new discoverable active skills', () => {
  const view = new ArtVfxView();

  for (const key of NEW_16_ACTIVE_SKILL_KEYS) {
    view.clear();
    assert.equal(resolveArtCategory(key), key, `${key} resolves to its own dedicated ArtCategory`);
    assert.notEqual(resolveArtCategory(key), 'fallback', `${key} must not fall back`);

    view.spawnSkill(key, 4, 12, -6, 0.6, 0.1, -0.8, 0x55ddff);
    assert.equal(view.activeCount(), 1, `spawned ${key}`);
    assert.equal(view.group.children.length, 1);

    const fxRoot = view.group.children[0];
    assert.equal(fxRoot.userData.category, key, `${key} routes to expected bespoke category`);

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

    // Step across up to 6.0s (covers 5.5s star_chorus, 4.0s bog_miasma, 3.5s eclipse_domain, 3.0s quicksand_sink)
    for (let step = 0; step < 120; step++) {
      view.update(0.05);
      if (view.activeCount() > 0) {
        assert.ok(
          Number.isFinite(fxRoot.position.x) && Number.isFinite(fxRoot.position.y) && Number.isFinite(fxRoot.position.z),
          `${key} root transforms stay finite`,
        );
      }
    }
    assert.equal(view.activeCount(), 0, `${key} expires and cleans up within 6.0s`);
    assert.equal(view.group.children.length, 0, `${key} removes root group on expiry`);
  }

  view.dispose();
});

test('ArtVfxView animates bespoke choreography and timings for all 16 new discoverable active skills', () => {
  const view = new ArtVfxView();

  // 1. Gale Vault: rising twin cyan spiral wind-rings + 3 upward crescent jet streams
  view.spawnSkill('gale_vault', 0, 10, 0, 0, 0, -1, 0x33eeff);
  const galeRoot = view.group.children[0];
  const galeRing0 = galeRoot.getObjectByName('galeSpiralRing0');
  const galeRing1 = galeRoot.getObjectByName('galeSpiralRing1');
  const galeJet2 = galeRoot.getObjectByName('galeJetCrescent2');
  assert.ok(galeRing0 && galeRing1 && galeJet2, 'gale_vault spawns twin spiral rings and upward crescent jets');
  const galeStartY = galeRing0.position.y;
  view.update(0.35);
  assert.ok(galeRing0.position.y > galeStartY + 2.0, 'gale_vault wind-rings climb steeply upward');

  // 2. Stone Bulwark: semicircular wall of 7 jagged basalt spires + golden fortify ring
  view.clear();
  view.spawnSkill('stone_bulwark', 0, 10, 0, 0, 0, -1, 0xcc9944);
  const bulwarkRoot = view.group.children[0];
  for (let k = 0; k < 7; k++) {
    assert.ok(bulwarkRoot.getObjectByName(`bulwarkSpire${k}`), `stone_bulwark spawns spire ${k}`);
  }
  const fortifyRing = bulwarkRoot.getObjectByName('bulwarkFortifyRing');
  assert.ok(fortifyRing, 'stone_bulwark spawns golden fortify ring');
  view.update(0.4);
  assert.ok(fortifyRing.scale.x > 2.5, 'stone_bulwark golden fortify ring expands around caster');

  // 3. Ember Brand: hovering fiery diamond-star brand pulses until ~2.0s then violently expands in ember shockwave
  view.clear();
  view.spawnSkill('ember_brand', 0, 10, 0, 0, 0, -1, 0xff6622);
  const emberRoot = view.group.children[0];
  const emberBrand = emberRoot.getObjectByName('emberBrandStar');
  const emberShock = emberRoot.getObjectByName('emberShockRing0');
  const emberDome = emberRoot.getObjectByName('emberBlastDome');
  assert.ok(emberBrand && emberShock && emberDome, 'ember_brand spawns hovering brand, shockwave ring, and blast dome');
  view.update(1.5);
  assert.equal(emberShock.visible, false, 'ember_brand holds shockwave before 2.0s');
  const preBrandScale = emberBrand.scale.x;
  view.update(0.65); // age = 2.15s
  assert.equal(emberShock.visible, true, 'ember_brand detonates into ember shockwave at ~2.0s');
  assert.equal(emberDome.visible, true, 'ember_brand unleashes blast dome at ~2.0s');
  assert.ok(emberBrand.scale.x > preBrandScale * 1.5, 'ember_brand violently expands on detonation');

  // 4. Briar Whip: lashing emerald thorny tether beam + 3 snapping vine rings pulling backward toward caster
  view.clear();
  view.spawnSkill('briar_whip', 0, 10, 0, 0, 0, -1, 0x22ee66);
  const briarRoot = view.group.children[0];
  const briarBeam = briarRoot.getObjectByName('briarWhipBeam');
  const vineRing0 = briarRoot.getObjectByName('briarVineRing0');
  const vineRing2 = briarRoot.getObjectByName('briarVineRing2');
  assert.ok(briarBeam && vineRing0 && vineRing2, 'briar_whip spawns tether beam and 3 snapping vine rings');
  view.update(0.22);
  const farZ = vineRing0.position.z;
  view.update(0.48); // age = 0.70s (pulling back)
  assert.ok(vineRing0.position.z > farZ + 4.0, `briar_whip vine rings pull backward toward caster (${farZ.toFixed(2)} -> ${vineRing0.position.z.toFixed(2)})`);

  // 5. Frost Ring: expanding 8-block crystalline icicle spire ring + frozen floor hex-halo
  view.clear();
  view.spawnSkill('frost_ring', 0, 10, 0, 0, 0, -1, 0x66eeff);
  const frostRoot = view.group.children[0];
  const hexHalo = frostRoot.getObjectByName('frostHexHalo');
  const spire11 = frostRoot.getObjectByName('frostIcicleSpire11');
  assert.ok(hexHalo && spire11, 'frost_ring spawns floor hex-halo and 12 crystalline icicle spires');
  view.update(0.65);
  assert.ok(hexHalo.scale.x > 6.5, `frost_ring hex-halo expands toward 8 blocks (r=${hexHalo.scale.x.toFixed(2)})`);
  assert.ok(Math.hypot(spire11.position.x, spire11.position.z) > 6.5, 'frost_ring icicle spires expand toward 8 blocks');

  // 6. Quicksand Sink: 3.0s counter-rotating desert vortex funnels + rising grit rings
  view.clear();
  view.spawnSkill('quicksand_sink', 0, 10, 0, 0, 0, -1, 0xeebb44);
  const sandRoot = view.group.children[0];
  const qOuter = sandRoot.getObjectByName('quicksandFunnelOuter');
  const qInner = sandRoot.getObjectByName('quicksandFunnelInner');
  const gritRing3 = sandRoot.getObjectByName('quicksandGritRing3');
  assert.ok(qOuter && qInner && gritRing3, 'quicksand_sink spawns counter-rotating funnels and rising grit rings');
  view.update(0.25);
  assert.ok(qOuter.rotation.y > 0 && qInner.rotation.y < 0, 'quicksand_sink funnels counter-rotate');
  view.update(2.55); // age = 2.80s
  assert.equal(view.activeCount(), 1, 'quicksand_sink stays active near 3.0s');
  view.update(0.3); // age = 3.10s
  assert.equal(view.activeCount(), 0, 'quicksand_sink expires after 3.0s');

  // 7. Tidal Surge: rolling 14-block bioluminescent azure crescent wave advancing forward with foam arcs
  view.clear();
  view.spawnSkill('tidal_surge', 0, 10, 0, 0, 0, -1, 0x2299ff);
  const tidalRoot = view.group.children[0];
  const tidalWave = tidalRoot.getObjectByName('tidalWaveGroup');
  const foamArc2 = tidalRoot.getObjectByName('tidalFoamArc2');
  assert.ok(tidalWave && foamArc2, 'tidal_surge spawns rolling wave crest and foam arcs');
  view.update(0.95);
  assert.ok(tidalWave.position.z < -11.0, `tidal_surge wave sweeps forward toward 14 blocks (z=${tidalWave.position.z.toFixed(2)})`);

  // 8. Bog Miasma: 4.0s expanding billowing emerald-toxic double dome + rising acid motes
  view.clear();
  view.spawnSkill('bog_miasma', 0, 10, 0, 0, 0, -1, 0x33dd44);
  const bogRoot = view.group.children[0];
  const bogOuter = bogRoot.getObjectByName('bogMiasmaDomeOuter');
  const bogInner = bogRoot.getObjectByName('bogMiasmaDomeInner');
  const acidMote13 = bogRoot.getObjectByName('bogAcidMote13');
  assert.ok(bogOuter && bogInner && acidMote13, 'bog_miasma spawns double dome and rising acid motes');
  view.update(3.8);
  assert.equal(view.activeCount(), 1, 'bog_miasma persists through 3.8s of its 4.0s duration');
  assert.ok(bogOuter.scale.x > 4.5, 'bog_miasma outer dome expands wide');
  view.update(0.3); // age = 4.1s
  assert.equal(view.activeCount(), 0, 'bog_miasma expires cleanly at 4.0s');

  // 9. Iron Meteor: high-altitude golden-iron monolith prism plunging into metallic impact shock-ring
  view.clear();
  view.spawnSkill('iron_meteor', 0, 10, 0, 0, 0, -1, 0xffbb33);
  const meteorRoot = view.group.children[0];
  const monolith = meteorRoot.getObjectByName('ironMeteorMonolith');
  const meteorShock = meteorRoot.getObjectByName('ironImpactShockRing');
  assert.ok(monolith && meteorShock, 'iron_meteor spawns monolith prism and impact shock-ring');
  assert.ok(monolith.position.y > 18, `iron_meteor begins at high altitude (y=${monolith.position.y.toFixed(2)})`);
  assert.equal(meteorShock.visible, false, 'iron_meteor shock-ring waits for impact');
  view.update(0.65); // post-impact
  assert.equal(meteorShock.visible, true, 'iron_meteor triggers massive impact shock-ring on slam');
  assert.ok(meteorShock.scale.x > 4.5, 'iron_meteor impact shock-ring expands widely');

  // 10. Shadow Swap: twin linked violet-black vertical portal rings + connecting dark flash-beam
  view.clear();
  view.spawnSkill('shadow_swap', 0, 10, 0, 12, 0, 0, 0x9933ff);
  const swapRoot = view.group.children[0];
  const portalA = swapRoot.getObjectByName('shadowPortalOrigin');
  const portalB = swapRoot.getObjectByName('shadowPortalDest');
  const portalVoid = swapRoot.getObjectByName('shadowPortalOriginVoid') as THREE.Mesh | undefined;
  const flashBeam = swapRoot.getObjectByName('shadowFlashBeam');
  assert.ok(portalA && portalB && portalVoid && flashBeam, 'shadow_swap spawns twin portals, void disc, and flash-beam');
  assert.equal((portalVoid.material as THREE.MeshBasicMaterial).color.getHex(), 0x000000, 'shadow_swap portal core is pitch-black');
  assert.ok(Math.abs(portalB.position.x - 12) < 0.01, `shadow_swap places destination portal at displacement vector (x=${portalB.position.x.toFixed(2)})`);

  // 11. Gloom Chains: pale-blue hexagonal binding cage + 4 taut energy chains snapping inward
  view.clear();
  view.spawnSkill('gloom_chains', 0, 10, 0, 0, 0, -1, 0x88ccff);
  const gloomRoot = view.group.children[0];
  const hexCage = gloomRoot.getObjectByName('gloomHexCage');
  const chainHook0 = gloomRoot.getObjectByName('gloomChainHook0');
  const chain3 = gloomRoot.getObjectByName('gloomChain3');
  assert.ok(hexCage && chainHook0 && chain3, 'gloom_chains spawns hex cage and 4 snapping energy chains');
  const initHookDist = Math.abs(chainHook0.position.z);
  view.update(0.45);
  assert.ok(Math.abs(chainHook0.position.z) < initHookDist * 0.5, 'gloom_chains snap violently inward');

  // 12. Moth Swarm: burst of 8 orbiting glowing teal-white winged diamond moths spiraling outward
  view.clear();
  view.spawnSkill('moth_swarm', 0, 10, 0, 0, 0, -1, 0x44ffee);
  const mothRoot = view.group.children[0];
  const moth0 = mothRoot.getObjectByName('moth0');
  const moth7 = mothRoot.getObjectByName('moth7');
  assert.ok(moth0 && moth7, 'moth_swarm spawns 8 winged diamond moths');
  const earlyMothR = Math.hypot(moth0.position.x, moth0.position.z);
  view.update(0.85);
  const lateMothR = Math.hypot(moth0.position.x, moth0.position.z);
  assert.ok(lateMothR > earlyMothR + 3.0, `moth_swarm spirals outward (${earlyMothR.toFixed(2)} -> ${lateMothR.toFixed(2)})`);

  // 13. Prism Beam: 24-block blinding cylindrical magenta-cyan crystal rail laser + hex sheath + forked side beams
  view.clear();
  view.spawnSkill('prism_beam', 0, 10, 0, 0, 0, -1, 0xff44ee);
  const prismRoot = view.group.children[0];
  const prismCore = prismRoot.getObjectByName('prismBeamCore');
  const prismSheath = prismRoot.getObjectByName('prismBeamHexSheath');
  const forkL = prismRoot.getObjectByName('prismForkL');
  const forkR = prismRoot.getObjectByName('prismForkR');
  assert.ok(prismCore && prismSheath && forkL && forkR, 'prism_beam spawns 24-block core, hex sheath, and forked side beams');
  view.update(0.2);
  assert.ok(prismCore.scale.z > 21.0, `prism_beam core stretches to ~24 blocks (got ${prismCore.scale.z.toFixed(2)})`);

  // 14. Sky Breaker: high-altitude glowing descent trail + vertical thunderous slam pillar + double impact rings
  view.clear();
  view.spawnSkill('sky_breaker', 0, 10, 0, 0, 0, -1, 0x66ccff);
  const skyRoot = view.group.children[0];
  const skyTrail = skyRoot.getObjectByName('skyBreakerDescentTrail');
  const skyPillar = skyRoot.getObjectByName('skyBreakerPillar');
  const skyRing0 = skyRoot.getObjectByName('skyBreakerImpactRing0');
  const skyRing1 = skyRoot.getObjectByName('skyBreakerImpactRing1');
  assert.ok(skyTrail && skyPillar && skyRing0 && skyRing1, 'sky_breaker spawns descent trail, slam pillar, and double impact rings');
  assert.equal(skyPillar.visible, false, 'sky_breaker pillar erupts after descent');
  view.update(0.4);
  assert.equal(skyPillar.visible, true, 'sky_breaker erupts vertical slam pillar on impact');
  assert.equal(skyRing0.visible, true);
  assert.equal(skyRing1.visible, true);

  // 15. Star Chorus: 5 orbiting glowing golden HDR 4-point star-blades revolving smoothly for ~5.5s
  view.clear();
  view.spawnSkill('star_chorus', 0, 10, 0, 0, 0, -1, 0xffdd55);
  const chorusRoot = view.group.children[0];
  const blade0 = chorusRoot.getObjectByName('starChorusBlade0');
  const blade4 = chorusRoot.getObjectByName('starChorusBlade4');
  assert.ok(blade0 && blade4, 'star_chorus spawns 5 orbiting golden 4-point star-blades');
  view.update(0.5);
  const angA = Math.atan2(blade0.position.z, blade0.position.x);
  view.update(0.5);
  const angB = Math.atan2(blade0.position.z, blade0.position.x);
  assert.notEqual(angA, angB, 'star_chorus blades revolve smoothly around caster');
  view.update(4.2); // age = 5.2s
  assert.equal(view.activeCount(), 1, 'star_chorus sustains for ~5.5s');
  view.update(0.4); // age = 5.6s
  assert.equal(view.activeCount(), 0, 'star_chorus expires cleanly after 5.5s');

  // 16. Eclipse Domain: 3.5s huge 9-block crimson-violet moon-glyph floor ring + periodic crisscrossing vertical slashes
  view.clear();
  view.spawnSkill('eclipse_domain', 0, 10, 0, 0, 0, -1, 0xcc2266);
  const eclipseRoot = view.group.children[0];
  const floorRing = eclipseRoot.getObjectByName('eclipseFloorRing');
  const moonGlyph = eclipseRoot.getObjectByName('eclipseMoonGlyph');
  assert.ok(floorRing && moonGlyph, 'eclipse_domain spawns 9-block moon-glyph floor ring');
  view.update(0.4);
  assert.ok(floorRing.scale.x > 8.5, `eclipse_domain floor ring expands to ~9 blocks (got ${floorRing.scale.x.toFixed(2)})`);
  let visibleSlashCount = 0;
  for (let k = 0; k < 8; k++) {
    const sl = eclipseRoot.getObjectByName(`eclipseSlash${k}`);
    assert.ok(sl, `eclipse_domain creates crisscrossing slash ${k}`);
    if (sl.visible) visibleSlashCount++;
  }
  assert.ok(visibleSlashCount >= 1, 'eclipse_domain periodically fires crisscrossing vertical HDR slashes inside ring');
  view.update(2.9); // age = 3.3s
  assert.equal(view.activeCount(), 1, 'eclipse_domain sustains for ~3.5s');
  view.update(0.3); // age = 3.6s
  assert.equal(view.activeCount(), 0, 'eclipse_domain expires cleanly after 3.5s');

  view.dispose();
});
