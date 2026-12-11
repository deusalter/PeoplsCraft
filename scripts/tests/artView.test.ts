// Unit tests for WuWa / Anime Dark-Core Shader 3D Combat Arts, Heavy Attacks,
// Elemental Reactions, and Quick-Swap Intro VFX (`ArtVfxView`).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ACTIVE_SKILLS } from '../../src/data/activeSkills';
import {
  ArtVfxView,
  resolveArtCategory,
  makeDarkCoreSlashMat,
  makeRuneFieldMat,
  makeCrystalShardMat,
  makeBeamPlasmaMat,
} from '../../src/render/artView';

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

const NEW_12_ACTIVE_SKILL_KEYS: readonly string[] = [
  'glacial_lance',
  'aurora_shroud',
  'volcanic_spire',
  'thunder_step',
  'gravity_well',
  'crimson_blossom',
  'jade_tempest',
  'mirror_aegis',
  'solar_pillar',
  'void_rift_cut',
  'comet_barrage',
  'abyssal_crown',
];

function collectMeshes(root: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) out.push(obj);
  });
  return out;
}

function assertStylizedShaderMeshes(key: string, meshes: THREE.Mesh[]): void {
  assert.ok(meshes.length >= 3, `${key} must spawn >= 3 geometric 3D meshes (got ${meshes.length})`);
  let shaderMeshCount = 0;

  for (const mesh of meshes) {
    assert.equal(mesh.frustumCulled, false, `${key} mesh disables frustum culling`);
    const mat = mesh.material;

    if (mat instanceof THREE.ShaderMaterial) {
      shaderMeshCount++;
      assert.equal(mat.toneMapped, false, `${key} shader disables toneMapping`);
      assert.equal(mat.transparent, true, `${key} shader is transparent`);
      assert.ok(mat.vertexShader.includes('gl_Position'), `${key} vertexShader sets gl_Position`);
      assert.ok(mat.fragmentShader.includes('gl_FragColor'), `${key} fragmentShader writes gl_FragColor`);
      assert.ok(mat.uniforms.uTime && mat.uniforms.uProgress && mat.uniforms.uOpacity, `${key} shader defines uTime/uProgress/uOpacity`);

      // Ensure geometries provide required attributes for the shader
      assert.ok(mesh.geometry.getAttribute('uv'), `${key} shader geometry has uv attribute`);

      const kind = mat.userData.shaderKind as string | undefined;
      if (kind === 'crystal_shard') {
        assert.equal(mat.blending, THREE.NormalBlending, `${key} crystal_shard uses NormalBlending`);
        assert.equal(mat.depthWrite, true, `${key} crystal_shard enables depthWrite`);
        assert.ok(mesh.geometry.getAttribute('normal'), `${key} crystal_shard geometry has normals`);
      } else if (kind === 'dark_core_slash' || kind === 'rune_field') {
        assert.equal(mat.blending, THREE.NormalBlending, `${key} ${kind} uses NormalBlending (no blown-out white glare)`);
        assert.equal(mat.depthWrite, false, `${key} ${kind} disables depthWrite`);
        assert.equal(mat.side, THREE.DoubleSide, `${key} ${kind} is DoubleSide`);
      } else if (kind === 'beam_plasma') {
        assert.equal(mat.depthWrite, false, `${key} beam_plasma disables depthWrite`);
        assert.ok(mesh.geometry.getAttribute('normal'), `${key} beam_plasma geometry has normals`);
        if (mat.blending === THREE.AdditiveBlending) {
          assert.ok(
            (mat.uniforms.uPeakCap.value as number) <= 1.15,
            `${key} additive plasma filament must cap intensity <= 1.15 (got ${mat.uniforms.uPeakCap.value})`,
          );
        }
      }
    } else if (mat instanceof THREE.MeshBasicMaterial) {
      // Only pitch-black void cores (0x000000) may remain MeshBasicMaterial — zero flat glowing blobs!
      assert.equal(
        mat.color.getHex(),
        0x000000,
        `${key} must not use glowing MeshBasicMaterial (got #${mat.color.getHexString()})`,
      );
      assert.equal(mat.blending, THREE.NormalBlending, `${key} void core uses NormalBlending`);
    } else {
      assert.fail(`${key} unexpected material type`);
    }
  }

  assert.ok(shaderMeshCount >= 2, `${key} must contain multiple custom GLSL ShaderMaterial meshes (got ${shaderMeshCount})`);
}

test('Custom WuWa GLSL ShaderMaterial factories configure dark-core blending, uniforms, and peak caps', () => {
  const slash = makeDarkCoreSlashMat(0x9966ff, 0x090414);
  assert.equal(slash.blending, THREE.NormalBlending);
  assert.equal(slash.transparent, true);
  assert.equal(slash.depthWrite, false);
  assert.equal(slash.side, THREE.DoubleSide);
  assert.equal(slash.userData.shaderKind, 'dark_core_slash');
  assert.ok(slash.fragmentShader.includes('uEdgeColor') && slash.fragmentShader.includes('uCoreColor'));
  slash.dispose();

  const rune = makeRuneFieldMat(0xcc2266, 0x0a0410);
  assert.equal(rune.blending, THREE.NormalBlending);
  assert.equal(rune.transparent, true);
  assert.equal(rune.depthWrite, false);
  assert.equal(rune.side, THREE.DoubleSide);
  assert.equal(rune.userData.shaderKind, 'rune_field');
  assert.ok(rune.fragmentShader.includes('hexDist') && rune.fragmentShader.includes('uRingColor'));
  rune.dispose();

  const crystal = makeCrystalShardMat(0x162436, 0x55eeff);
  assert.equal(crystal.blending, THREE.NormalBlending);
  assert.equal(crystal.transparent, true);
  assert.equal(crystal.depthWrite, true);
  assert.equal(crystal.userData.shaderKind, 'crystal_shard');
  assert.ok(crystal.fragmentShader.includes('pow(max(1.0 - ndv, 0.0001), 2.2)'));
  crystal.dispose();

  const beamNorm = makeBeamPlasmaMat(0x55eeff, 0x1a2844);
  assert.equal(beamNorm.blending, THREE.NormalBlending);
  assert.equal(beamNorm.depthWrite, false);
  assert.equal(beamNorm.userData.shaderKind, 'beam_plasma');
  beamNorm.dispose();

  const beamAdd = makeBeamPlasmaMat(0xffffff, 0x44eeff, { additive: true });
  assert.equal(beamAdd.blending, THREE.AdditiveBlending);
  assert.equal(beamAdd.depthWrite, false);
  assert.ok((beamAdd.uniforms.uPeakCap.value as number) <= 1.15);
  beamAdd.dispose();
});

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
  attached.spawnReaction('shatter', 0, 0, 0, 0x55eeff);
  attached.spawnIntro('slash', 0, 0, 0, 0, 0, -1, 0xcc44ff);
  assert.equal(attached.activeCount(), 0);
  attached.dispose();
});

test('ArtVfxView builds stylized dark-core ShaderMaterial 3D spectacles for every combat art key and expires cleanly', () => {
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
    assertStylizedShaderMeshes(key, meshes);

    // Verify shader uniforms advance cleanly on update(dt)
    view.update(0.15);
    const shaderMesh = meshes.find((m) => m.material instanceof THREE.ShaderMaterial)!;
    const smat = shaderMesh.material as THREE.ShaderMaterial;
    assert.ok((smat.uniforms.uTime.value as number) > 0.1, `${key} advances shader uTime`);

    // Step across full animation lifetime without NaN transforms
    for (let step = 0; step < 65; step++) {
      view.update(0.05);
      if (view.activeCount() > 0) {
        assert.ok(Number.isFinite(fxRoot.position.x) && Number.isFinite(fxRoot.position.y) && Number.isFinite(fxRoot.position.z));
      }
    }
    assert.equal(view.activeCount(), 0, `${key} expires and cleans up within 3.4s`);
    assert.equal(view.group.children.length, 0, `${key} removes root group on expiry`);
  }

  view.dispose();
});

test('ArtVfxView animates bespoke choreography and shader archetypes across signature categories', () => {
  const view = new ArtVfxView();

  // 1. Dimension Sheath: hangs shimmering before 0.35s, then violently widens & flashes dark-core rim on detonation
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
  const mat = slashMesh.material as THREE.ShaderMaterial;
  assert.equal(mat.userData.shaderKind, 'dark_core_slash', 'dim_sheath uses dark_core_slash shader');
  assert.ok((mat.uniforms.uFlash.value as number) > 0.5, 'dim_sheath triggers sharp rim flash on detonation');

  // 2. Prism Rail-Beam: 20-block helical plasma core + prism sheath + 4 shock rings + 2 refracted side-beams
  view.clear();
  view.spawnHeavy('prism_rail', 0, 10, 0, 0, 0, -1, 0x33ddff, 1.0);
  const railRoot = view.group.children[0];
  const coreBeam = railRoot.getObjectByName('railCoreBeam') as THREE.Mesh | undefined;
  const sideL = railRoot.getObjectByName('railRefractBeamL');
  const sideR = railRoot.getObjectByName('railRefractBeamR');
  const ring3 = railRoot.getObjectByName('railShockRing3');
  assert.ok(coreBeam && sideL && sideR && ring3, 'prism_rail builds core, refracted side-beams, and 4 shock-rings');
  assert.equal((coreBeam.material as THREE.ShaderMaterial).userData.shaderKind, 'beam_plasma');
  view.update(0.18);
  assert.ok(coreBeam.scale.z > 16, `prism_rail core stretches toward 20 blocks (got ${coreBeam.scale.z.toFixed(2)})`);

  // 3. Constellation Sigil Array: hovers 6.5 blocks above target with procedural rune field + 6 orbital plasma beams
  view.clear();
  view.spawnSkill('constellation', 5, 10, 5, 0, 0, -1, 0x66aaff);
  const constRoot = view.group.children[0];
  const sigil = constRoot.getObjectByName('constellationSigil');
  const beam5 = constRoot.getObjectByName('constellationBeam5');
  assert.ok(sigil && beam5, 'constellation creates elevated sigil and 6 orbital beams');
  assert.equal(sigil.position.y, 6.5, 'constellation sigil hovers 6.5 blocks above target');
  assert.ok(
    collectMeshes(constRoot).some((m) => (m.material as THREE.ShaderMaterial).userData?.shaderKind === 'rune_field'),
    'constellation uses procedural rune_field magic circle',
  );

  // 4. Crescent Sundering: vertical dark-core moon wave travels forward 16 blocks + ground rift stretches underneath
  view.clear();
  view.spawnHeavy('crescent_sunder', 0, 10, 0, 0, 0, -1, 0xcc44ff, 1.0);
  const sunderRoot = view.group.children[0];
  const wave = sunderRoot.getObjectByName('crescentSunderWave');
  const rift = sunderRoot.getObjectByName('crescentGroundRift');
  assert.ok(wave && rift, 'crescent_sunder builds vertical moon wave and ground rift');
  view.update(0.85);
  assert.ok(wave.position.z < -12, `crescent_sunder wave travels far forward toward 16 blocks (z=${wave.position.z.toFixed(2)})`);
  assert.ok(rift.scale.z > 12, `crescent_sunder ground rift elongates behind wave (scaleZ=${rift.scale.z.toFixed(2)})`);

  // 5. Astral Gravity Well: pitch-black void core + rune_field seal pulls inward for ~2.0s then implodes outward
  view.clear();
  view.spawnSkill('astral_well', 0, 10, 0, 0, 0, -1, 0x8833ff);
  const wellRoot = view.group.children[0];
  const voidCore = wellRoot.getObjectByName('gravityVoidCore') as THREE.Mesh | undefined;
  const accRing0 = wellRoot.getObjectByName('gravityAccretionRing0');
  assert.ok(voidCore && accRing0, 'astral_well spawns pitch-black void core and tilted accretion rings');
  assert.equal((voidCore.material as THREE.MeshBasicMaterial).color.getHex(), 0x000000, 'void core is pitch-black');
  assert.ok(
    collectMeshes(wellRoot).some((m) => (m.material as THREE.ShaderMaterial).userData?.shaderKind === 'rune_field'),
    'astral_well includes procedural rune_field floor & accretion seal',
  );

  view.update(0.4);
  assert.equal(voidCore.visible, true, 'void core visible during 2.0s gravity pull');
  const earlyRingRad = accRing0.scale.x;
  view.update(1.4); // age = 1.8s (near collapse)
  assert.ok(accRing0.scale.x < earlyRingRad, 'accretion rings pull inward toward the void core');
  view.update(0.35); // age = 2.15s (post-2.0s flash-implode detonation)
  assert.equal(voidCore.visible, false, 'void core collapses and flashes outward after ~2.0s');

  // 6. Prism Mirage Clone: faceted Fresnel crystal silhouette shatters into flying shards after 0.52s
  view.clear();
  view.spawnSkill('prism_clone', 0, 10, 0, 0, 0, -1, 0x55eeff);
  const mirageRoot = view.group.children[0];
  const clone = mirageRoot.getObjectByName('prismSilhouetteClone') as THREE.Mesh | undefined;
  const shard0 = mirageRoot.getObjectByName('prismShard0') as THREE.Mesh | undefined;
  assert.ok(clone && shard0);
  assert.equal((clone.material as THREE.ShaderMaterial).userData.shaderKind, 'crystal_shard', 'prism_clone uses crystal_shard Fresnel shader');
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

test('ArtVfxView builds stylized ShaderMaterial 3D spectacles for all 16 discoverable active skills', () => {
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
    assertStylizedShaderMeshes(key, meshes);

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

test('ArtVfxView animates bespoke choreography and timings for all 16 discoverable active skills', () => {
  const view = new ArtVfxView();

  // 1. Gale Vault
  view.spawnSkill('gale_vault', 0, 10, 0, 0, 0, -1, 0x33eeff);
  const galeRoot = view.group.children[0];
  const galeRing0 = galeRoot.getObjectByName('galeSpiralRing0');
  const galeRing1 = galeRoot.getObjectByName('galeSpiralRing1');
  const galeJet2 = galeRoot.getObjectByName('galeJetCrescent2');
  assert.ok(galeRing0 && galeRing1 && galeJet2, 'gale_vault spawns twin spiral rings and upward crescent jets');
  const galeStartY = galeRing0.position.y;
  view.update(0.35);
  assert.ok(galeRing0.position.y > galeStartY + 2.0, 'gale_vault wind-rings climb steeply upward');

  // 2. Stone Bulwark: 7 faceted crystal_shard basalt spires + golden fortify ring
  view.clear();
  view.spawnSkill('stone_bulwark', 0, 10, 0, 0, 0, -1, 0xcc9944);
  const bulwarkRoot = view.group.children[0];
  for (let k = 0; k < 7; k++) {
    const spire = bulwarkRoot.getObjectByName(`bulwarkSpire${k}`) as THREE.Mesh | undefined;
    assert.ok(spire, `stone_bulwark spawns spire ${k}`);
    assert.equal((spire.material as THREE.ShaderMaterial).userData.shaderKind, 'crystal_shard');
  }
  const fortifyRing = bulwarkRoot.getObjectByName('bulwarkFortifyRing');
  assert.ok(fortifyRing, 'stone_bulwark spawns golden fortify ring');
  view.update(0.4);
  assert.ok(fortifyRing.scale.x > 2.5, 'stone_bulwark golden fortify ring expands around caster');

  // 3. Ember Brand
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

  // 4. Briar Whip
  view.clear();
  view.spawnSkill('briar_whip', 0, 10, 0, 0, 0, -1, 0x22ee66);
  const briarRoot = view.group.children[0];
  const briarBeam = briarRoot.getObjectByName('briarWhipBeam') as THREE.Mesh | undefined;
  const vineRing0 = briarRoot.getObjectByName('briarVineRing0');
  const vineRing2 = briarRoot.getObjectByName('briarVineRing2');
  assert.ok(briarBeam && vineRing0 && vineRing2, 'briar_whip spawns tether beam and 3 snapping vine rings');
  assert.equal((briarBeam.material as THREE.ShaderMaterial).userData.shaderKind, 'beam_plasma');
  view.update(0.22);
  const farZ = vineRing0.position.z;
  view.update(0.48); // age = 0.70s (pulling back)
  assert.ok(vineRing0.position.z > farZ + 4.0, `briar_whip vine rings pull backward toward caster (${farZ.toFixed(2)} -> ${vineRing0.position.z.toFixed(2)})`);

  // 5. Frost Ring: 12 Fresnel crystal_shard icicle spires + procedural rune_field floor
  view.clear();
  view.spawnSkill('frost_ring', 0, 10, 0, 0, 0, -1, 0x66eeff);
  const frostRoot = view.group.children[0];
  const hexHalo = frostRoot.getObjectByName('frostHexHalo');
  const frostFloor = frostRoot.getObjectByName('frostRuneFloor') as THREE.Mesh | undefined;
  const spire11 = frostRoot.getObjectByName('frostIcicleSpire11') as THREE.Mesh | undefined;
  assert.ok(hexHalo && frostFloor && spire11, 'frost_ring spawns rune floor hex-halo and 12 crystalline icicle spires');
  assert.equal((frostFloor.material as THREE.ShaderMaterial).userData.shaderKind, 'rune_field');
  assert.equal((spire11.material as THREE.ShaderMaterial).userData.shaderKind, 'crystal_shard');
  view.update(0.65);
  assert.ok(hexHalo.scale.x > 6.5, `frost_ring hex-halo expands toward 8 blocks (r=${hexHalo.scale.x.toFixed(2)})`);
  assert.ok(Math.hypot(spire11.position.x, spire11.position.z) > 6.5, 'frost_ring icicle spires expand toward 8 blocks');

  // 6. Quicksand Sink
  view.clear();
  view.spawnSkill('quicksand_sink', 0, 10, 0, 0, 0, -1, 0xeebb44);
  const sandRoot = view.group.children[0];
  const qOuter = sandRoot.getObjectByName('quicksandFunnelOuter');
  const qInner = sandRoot.getObjectByName('quicksandFunnelInner');
  const qSink = sandRoot.getObjectByName('quicksandSinkDisc') as THREE.Mesh | undefined;
  const gritRing3 = sandRoot.getObjectByName('quicksandGritRing3');
  assert.ok(qOuter && qInner && qSink && gritRing3, 'quicksand_sink spawns counter-rotating funnels, rune sinkhole, and rising grit rings');
  assert.equal((qSink.material as THREE.ShaderMaterial).userData.shaderKind, 'rune_field');
  view.update(0.25);
  assert.ok(qOuter.rotation.y > 0 && qInner.rotation.y < 0, 'quicksand_sink funnels counter-rotate');
  view.update(2.55); // age = 2.80s
  assert.equal(view.activeCount(), 1, 'quicksand_sink stays active near 3.0s');
  view.update(0.3); // age = 3.10s
  assert.equal(view.activeCount(), 0, 'quicksand_sink expires after 3.0s');

  // 7. Tidal Surge
  view.clear();
  view.spawnSkill('tidal_surge', 0, 10, 0, 0, 0, -1, 0x2299ff);
  const tidalRoot = view.group.children[0];
  const tidalWave = tidalRoot.getObjectByName('tidalWaveGroup');
  const foamArc2 = tidalRoot.getObjectByName('tidalFoamArc2');
  assert.ok(tidalWave && foamArc2, 'tidal_surge spawns rolling wave crest and foam arcs');
  view.update(0.95);
  assert.ok(tidalWave.position.z < -11.0, `tidal_surge wave sweeps forward toward 14 blocks (z=${tidalWave.position.z.toFixed(2)})`);

  // 8. Bog Miasma
  view.clear();
  view.spawnSkill('bog_miasma', 0, 10, 0, 0, 0, -1, 0x33dd44);
  const bogRoot = view.group.children[0];
  const bogOuter = bogRoot.getObjectByName('bogMiasmaDomeOuter');
  const bogInner = bogRoot.getObjectByName('bogMiasmaDomeInner');
  const bogPool = bogRoot.getObjectByName('bogFloorPool') as THREE.Mesh | undefined;
  const acidMote13 = bogRoot.getObjectByName('bogAcidMote13');
  assert.ok(bogOuter && bogInner && bogPool && acidMote13, 'bog_miasma spawns double dome, rune pool, and rising acid motes');
  assert.equal((bogPool.material as THREE.ShaderMaterial).userData.shaderKind, 'rune_field');
  view.update(3.8);
  assert.equal(view.activeCount(), 1, 'bog_miasma persists through 3.8s of its 4.0s duration');
  assert.ok(bogOuter.scale.x > 4.5, 'bog_miasma outer dome expands wide');
  view.update(0.3); // age = 4.1s
  assert.equal(view.activeCount(), 0, 'bog_miasma expires cleanly at 4.0s');

  // 9. Iron Meteor
  view.clear();
  view.spawnSkill('iron_meteor', 0, 10, 0, 0, 0, -1, 0xffbb33);
  const meteorRoot = view.group.children[0];
  const monolith = meteorRoot.getObjectByName('ironMeteorMonolith');
  const meteorShock = meteorRoot.getObjectByName('ironImpactShockRing');
  assert.ok(monolith && meteorShock, 'iron_meteor spawns monolith prism and impact shock-ring');
  assert.ok(
    collectMeshes(monolith).some((m) => (m.material as THREE.ShaderMaterial).userData?.shaderKind === 'crystal_shard'),
    'iron_meteor monolith uses crystal_shard Fresnel shader',
  );
  assert.ok(monolith.position.y > 18, `iron_meteor begins at high altitude (y=${monolith.position.y.toFixed(2)})`);
  assert.equal(meteorShock.visible, false, 'iron_meteor shock-ring waits for impact');
  view.update(0.65); // post-impact
  assert.equal(meteorShock.visible, true, 'iron_meteor triggers massive impact shock-ring on slam');
  assert.ok(meteorShock.scale.x > 4.5, 'iron_meteor impact shock-ring expands widely');

  // 10. Shadow Swap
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

  // 11. Gloom Chains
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

  // 12. Moth Swarm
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

  // 13. Prism Beam
  view.clear();
  view.spawnSkill('prism_beam', 0, 10, 0, 0, 0, -1, 0xff44ee);
  const prismRoot = view.group.children[0];
  const prismCore = prismRoot.getObjectByName('prismBeamCore') as THREE.Mesh | undefined;
  const prismSheath = prismRoot.getObjectByName('prismBeamHexSheath');
  const forkL = prismRoot.getObjectByName('prismForkL');
  const forkR = prismRoot.getObjectByName('prismForkR');
  assert.ok(prismCore && prismSheath && forkL && forkR, 'prism_beam spawns 24-block core, hex sheath, and forked side beams');
  assert.equal((prismCore.material as THREE.ShaderMaterial).userData.shaderKind, 'beam_plasma');
  view.update(0.2);
  assert.ok(prismCore.scale.z > 21.0, `prism_beam core stretches to ~24 blocks (got ${prismCore.scale.z.toFixed(2)})`);

  // 14. Sky Breaker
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

  // 15. Star Chorus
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

  // 16. Eclipse Domain: procedural rune_field floor + periodic dark_core_slash vertical slashes
  view.clear();
  view.spawnSkill('eclipse_domain', 0, 10, 0, 0, 0, -1, 0xcc2266);
  const eclipseRoot = view.group.children[0];
  const floorRing = eclipseRoot.getObjectByName('eclipseFloorRing');
  const runeField = eclipseRoot.getObjectByName('eclipseRuneField') as THREE.Mesh | undefined;
  const moonGlyph = eclipseRoot.getObjectByName('eclipseMoonGlyph');
  assert.ok(floorRing && runeField && moonGlyph, 'eclipse_domain spawns 9-block rune field and moon-glyph floor ring');
  assert.equal((runeField.material as THREE.ShaderMaterial).userData.shaderKind, 'rune_field');
  view.update(0.4);
  assert.ok(floorRing.scale.x > 8.5, `eclipse_domain floor ring expands to ~9 blocks (got ${floorRing.scale.x.toFixed(2)})`);
  let visibleSlashCount = 0;
  for (let k = 0; k < 8; k++) {
    const sl = eclipseRoot.getObjectByName(`eclipseSlash${k}`);
    assert.ok(sl, `eclipse_domain creates crisscrossing slash ${k}`);
    if (sl.visible) visibleSlashCount++;
  }
  assert.ok(visibleSlashCount >= 1, 'eclipse_domain periodically fires crisscrossing vertical dark-core slashes inside ring');
  view.update(2.9); // age = 3.3s
  assert.equal(view.activeCount(), 1, 'eclipse_domain sustains for ~3.5s');
  view.update(0.3); // age = 3.6s
  assert.equal(view.activeCount(), 0, 'eclipse_domain expires cleanly after 3.5s');

  view.dispose();
});

test('ArtVfxView spawnReaction and spawnIntro create stylized dark-core anime shatter/slash/rune VFX and expire cleanly', () => {
  const view = new ArtVfxView();

  // Elemental Reactions
  for (const reactionKind of ['shatter', 'melt', 'overload', 'swirl', 'havoc_rift']) {
    view.clear();
    view.spawnReaction(reactionKind, 3, 10, -4, 0x66ddff);
    assert.equal(view.activeCount(), 1, `spawnReaction(${reactionKind}) adds active effect`);
    const root = view.group.children[0];
    assert.equal(root.userData.source, 'reaction');

    const rune = root.getObjectByName('reactionRuneRing') as THREE.Mesh | undefined;
    const cross0 = root.getObjectByName('reactionSlashCross0') as THREE.Mesh | undefined;
    const shard0 = root.getObjectByName('reactionShard0') as THREE.Mesh | undefined;
    assert.ok(rune && cross0 && shard0, `${reactionKind} builds rune ring, X-slash, and crystal shards`);
    assert.equal((rune.material as THREE.ShaderMaterial).userData.shaderKind, 'rune_field');
    assert.equal((cross0.material as THREE.ShaderMaterial).userData.shaderKind, 'dark_core_slash');
    assert.equal((shard0.material as THREE.ShaderMaterial).userData.shaderKind, 'crystal_shard');

    const meshes = collectMeshes(root);
    assertStylizedShaderMeshes(`reaction:${reactionKind}`, meshes);

    view.update(0.3);
    assert.ok(Math.hypot(shard0.position.x, shard0.position.z) > 1.0, `${reactionKind} shards burst outward`);
    assert.ok(rune.scale.x > 2.5, `${reactionKind} rune ring expands`);

    for (let s = 0; s < 25; s++) view.update(0.05);
    assert.equal(view.activeCount(), 0, `${reactionKind} expires cleanly`);
  }

  // Quick-Swap Intro Skills
  for (const introStyle of ['slash', 'plunge', 'blink', 'beam']) {
    view.clear();
    view.spawnIntro(introStyle, 1, 10, 2, 0.5, -0.2, -0.8, 0xcc55ff);
    assert.equal(view.activeCount(), 1, `spawnIntro(${introStyle}) adds active effect`);
    const root = view.group.children[0];
    assert.equal(root.userData.source, 'intro');

    const rune = root.getObjectByName('introGroundRune') as THREE.Mesh | undefined;
    const arc0 = root.getObjectByName('introSweepArc0') as THREE.Mesh | undefined;
    const beam = root.getObjectByName('introFlashBeam') as THREE.Mesh | undefined;
    const crystal0 = root.getObjectByName('introCrystal0') as THREE.Mesh | undefined;
    assert.ok(rune && arc0 && beam && crystal0, `intro:${introStyle} spawns rune, crescent slash, beam, and crystals`);
    assert.equal((rune.material as THREE.ShaderMaterial).userData.shaderKind, 'rune_field');
    assert.equal((arc0.material as THREE.ShaderMaterial).userData.shaderKind, 'dark_core_slash');
    assert.equal((beam.material as THREE.ShaderMaterial).userData.shaderKind, 'beam_plasma');
    assert.equal((crystal0.material as THREE.ShaderMaterial).userData.shaderKind, 'crystal_shard');

    const meshes = collectMeshes(root);
    assertStylizedShaderMeshes(`intro:${introStyle}`, meshes);

    view.update(0.25);
    assert.ok(Math.hypot(crystal0.position.x, crystal0.position.z) > 1.5, `intro:${introStyle} crystals burst outward`);

    for (let s = 0; s < 25; s++) view.update(0.05);
    assert.equal(view.activeCount(), 0, `intro:${introStyle} expires cleanly`);
  }

  // NaN / zero-dir safety for spawnReaction & spawnIntro
  view.spawnReaction('', Number.NaN, 0, 0, Number.NaN);
  view.spawnIntro('', 0, Number.NaN, 0, 0, 0, 0, Number.NaN);
  view.update(0.05);
  assert.equal(view.activeCount(), 2);

  view.dispose();
});

test('ArtVfxView spawns all 36 ACTIVE_SKILLS with bespoke dark-core ShaderMaterials and disposes cleanly with zero leaks', () => {
  assert.equal(ACTIVE_SKILLS.length, 36, 'expected 36 discoverable active skills');
  const view = new ArtVfxView();

  for (const sk of ACTIVE_SKILLS) {
    view.clear();
    const cat = resolveArtCategory(sk.key);
    assert.notEqual(cat, 'fallback', `${sk.key} must resolve to a bespoke category (not fallback)`);

    view.spawnSkill(sk.key, 2, 10, -4, 0.8, 0.05, -0.6, sk.color);
    assert.equal(view.activeCount(), 1, `spawned ${sk.key}`);
    assert.equal(view.group.children.length, 1);

    const fxRoot = view.group.children[0];
    assert.equal(fxRoot.userData.category, cat, `${sk.key} routed cleanly`);
    const meshes = collectMeshes(fxRoot);
    assertStylizedShaderMeshes(sk.key, meshes);

    // Track every unique material to verify dispose() is called on expiry with zero leaks
    const mats = new Set<THREE.Material>();
    let disposedCount = 0;
    for (const m of meshes) {
      const mat = m.material as THREE.Material;
      if (!mats.has(mat)) {
        mats.add(mat);
        const origDispose = mat.dispose.bind(mat);
        mat.dispose = () => {
          disposedCount++;
          origDispose();
        };
      }
    }

    // Step up to 6.0s to ensure every sustained skill expires cleanly
    for (let step = 0; step < 120; step++) {
      view.update(0.05);
      if (view.activeCount() > 0) {
        assert.ok(
          Number.isFinite(fxRoot.position.x) && Number.isFinite(fxRoot.position.y) && Number.isFinite(fxRoot.position.z),
          `${sk.key} root transforms stay finite`,
        );
      }
    }
    assert.equal(view.activeCount(), 0, `${sk.key} expires cleanly within 6.0s`);
    assert.equal(view.group.children.length, 0, `${sk.key} removes root group on expiry`);
    assert.equal(disposedCount, mats.size, `${sk.key} disposes all ${mats.size} GPU materials with zero leaks`);
  }

  view.dispose();
  assert.equal(view.activeCount(), 0);
});

test('ArtVfxView animates bespoke choreography and shader archetypes for all 12 new Tier 2-6 active skills', () => {
  const view = new ArtVfxView();

  for (const key of NEW_12_ACTIVE_SKILL_KEYS) {
    assert.equal(resolveArtCategory(key), key, `${key} resolves to its own dedicated ArtCategory`);
  }

  // 25. Glacial Lance
  view.spawnSkill('glacial_lance', 0, 10, 0, 0, 0, -14, 0x70e8ff);
  const lanceRoot = view.group.children[0];
  const lanceCore = lanceRoot.getObjectByName('glacialLanceCore') as THREE.Mesh | undefined;
  const permafrostGroup = lanceRoot.getObjectByName('glacialPermafrostGroup');
  const icicle7 = lanceRoot.getObjectByName('glacialIcicle7') as THREE.Mesh | undefined;
  assert.ok(lanceCore && permafrostGroup && icicle7, 'glacial_lance builds lance core, permafrost shatter, and 8 icicles');
  assert.equal(permafrostGroup.visible, false, 'permafrost ring waits for shatterAt');
  view.update(0.3);
  assert.equal(permafrostGroup.visible, true, 'permafrost ring shatters after 0.22s');

  // 26. Aurora Shroud
  view.clear();
  view.spawnSkill('aurora_shroud', 0, 10, 0, 0, 0, -1, 0x64f4e8);
  const shroudRoot = view.group.children[0];
  const shroudDome = shroudRoot.getObjectByName('auroraVeilDome');
  const thorn5 = shroudRoot.getObjectByName('auroraThorn5');
  assert.ok(shroudDome && thorn5, 'aurora_shroud spawns veil dome and 6 orbiting crystal thorns');
  view.update(3.8);
  assert.equal(view.activeCount(), 1, 'aurora_shroud persists through 3.8s of 4.0s');
  view.update(0.3);
  assert.equal(view.activeCount(), 0, 'aurora_shroud expires cleanly after 4.0s');

  // 27. Volcanic Spire
  view.clear();
  view.spawnSkill('volcanic_spire', 0, 10, 0, 0, 0, -1, 0xff5a24);
  const volcRoot = view.group.children[0];
  const sp0 = volcRoot.getObjectByName('volcanicSpire0');
  const sp1 = volcRoot.getObjectByName('volcanicSpire1');
  const sp2 = volcRoot.getObjectByName('volcanicSpire2');
  assert.ok(sp0 && sp1 && sp2, 'volcanic_spire creates 3 staggered basalt-magma spires');
  view.update(0.1);
  assert.equal(sp0.visible, true);
  assert.equal(sp1.visible, false);
  view.update(0.4); // age = 0.5s -> all 3 erupted
  assert.equal(sp1.visible, true);
  assert.equal(sp2.visible, true);

  // 28. Thunder Step
  view.clear();
  view.spawnSkill('thunder_step', 0, 10, 0, 11, 0, 0, 0x58d8ff);
  const thunderRoot = view.group.children[0];
  const destPortal = thunderRoot.getObjectByName('thunderDestPortal');
  const chainCore = thunderRoot.getObjectByName('thunderChainCore');
  const arc2 = thunderRoot.getObjectByName('thunderArc2');
  assert.ok(destPortal && chainCore && arc2, 'thunder_step spawns twin portals, chain core, and cross-arcs');
  assert.ok(Math.abs(destPortal.position.x - 11) < 0.05, 'thunder_step places destination portal at 11-block vector');

  // 29. Gravity Well
  view.clear();
  view.spawnSkill('gravity_well', 0, 10, 0, 0, 0, -1, 0x8c4eff);
  const gravRoot = view.group.children[0];
  const gCore = gravRoot.getObjectByName('gravityWellVoidCore') as THREE.Mesh | undefined;
  const gPulse = gravRoot.getObjectByName('gravityWellPulseRing');
  assert.ok(gCore && gPulse, 'gravity_well spawns pitch-black void core and 0.6s collapse pulse ring');
  assert.equal((gCore.material as THREE.MeshBasicMaterial).color.getHex(), 0x000000);
  view.update(3.3);
  assert.equal(view.activeCount(), 1, 'gravity_well sustains through 3.3s of 3.5s');
  view.update(0.3);
  assert.equal(view.activeCount(), 0, 'gravity_well expires cleanly after 3.5s');

  // 30. Crimson Blossom
  view.clear();
  view.spawnSkill('crimson_blossom', 0, 10, 0, 0, 0, -1, 0xff3868);
  const crimsonRoot = view.group.children[0];
  const petal5 = crimsonRoot.getObjectByName('crimsonPetal5');
  const lotus = crimsonRoot.getObjectByName('crimsonLotusFloor');
  assert.ok(petal5 && lotus, 'crimson_blossom spawns 6 razor petals and crimson lotus floor');
  view.update(0.35);
  assert.ok(lotus.scale.x > 5.0, 'crimson_blossom blooms outward toward 7.5 blocks');

  // 31. Jade Tempest
  view.clear();
  view.spawnSkill('jade_tempest', 0, 10, 0, 0, 0, -1, 0x34f0a8);
  const jadeRoot = view.group.children[0];
  const twin = jadeRoot.getObjectByName('jadeTempestTwinGroup');
  const slip = jadeRoot.getObjectByName('jadeSlipstream');
  assert.ok(twin && slip, 'jade_tempest spawns twin cyclones and gale slipstream');
  view.update(0.9);
  assert.ok(twin.position.z < -10.0, 'jade_tempest twin cyclones race forward toward 16 blocks');

  // 32. Mirror Aegis
  view.clear();
  view.spawnSkill('mirror_aegis', 0, 10, 0, 0, 0, -1, 0x90f2ff);
  const mirrorRoot = view.group.children[0];
  const plate4 = mirrorRoot.getObjectByName('mirrorPlate4') as THREE.Mesh | undefined;
  const dart4 = mirrorRoot.getObjectByName('mirrorCounterDart4');
  assert.ok(plate4 && dart4, 'mirror_aegis spawns 5 prism plates and 5 counter-darts');
  assert.equal((plate4.material as THREE.ShaderMaterial).userData.shaderKind, 'crystal_shard');
  view.update(3.0);
  assert.equal(view.activeCount(), 1, 'mirror_aegis sustains through 3.0s of 3.2s');
  view.update(0.3);
  assert.equal(view.activeCount(), 0, 'mirror_aegis expires cleanly after 3.2s');

  // 33. Solar Pillar
  view.clear();
  view.spawnSkill('solar_pillar', 0, 10, 0, 0, 0, -1, 0xff9424);
  const solarRoot = view.group.children[0];
  const sCore = solarRoot.getObjectByName('solarPillarCore');
  const sFloor = solarRoot.getObjectByName('solarPillarFloorRune');
  const sRing2 = solarRoot.getObjectByName('solarHeatRing2');
  assert.ok(sCore && sFloor && sRing2, 'solar_pillar builds sun-forge core, 5.5-block rune floor, and 3 heat rings');
  view.update(0.4);
  assert.ok(sFloor.scale.x > 5.0, 'solar_pillar floor rune expands to 5.5 blocks');

  // 34. Void Rift Cut
  view.clear();
  view.spawnSkill('void_rift_cut', 0, 10, 0, 0, 0, -1, 0xc83cff);
  const riftRoot = view.group.children[0];
  const seam = riftRoot.getObjectByName('voidRiftSeam');
  const rup3 = riftRoot.getObjectByName('voidRiftRupture3');
  assert.ok(seam && rup3, 'void_rift_cut spawns 18-block seam and 4 rupture cross-slashes');
  view.update(0.25);
  assert.equal(rup3.visible, false, 'void_rift_cut holds rupture before 0.45s');
  view.update(0.25); // age = 0.50s
  assert.equal(rup3.visible, true, 'void_rift_cut explodes open after 0.45s');

  // 35. Comet Barrage
  view.clear();
  view.spawnSkill('comet_barrage', 0, 10, 0, 0, 0, -1, 0x5cc8ff);
  const cometRoot = view.group.children[0];
  const astro = cometRoot.getObjectByName('cometAstrolabe');
  const shot0 = cometRoot.getObjectByName('cometShot0');
  const shot5 = cometRoot.getObjectByName('cometShot5');
  assert.ok(astro && shot0 && shot5, 'comet_barrage spawns astrolabe and 6 staggered star-comets');
  view.update(0.1);
  assert.equal(shot0.visible, true);
  assert.equal(shot5.visible, false);
  view.update(0.35); // age = 0.45s -> salvo 3 active
  assert.equal(shot5.visible, true);

  // 36. Abyssal Crown
  view.clear();
  view.spawnSkill('abyssal_crown', 0, 10, 0, 0, 0, -1, 0xe02858);
  const crownRoot = view.group.children[0];
  const halo = crownRoot.getObjectByName('abyssalCrownHalo');
  const blade3 = crownRoot.getObjectByName('abyssalBlade3');
  assert.ok(halo && blade3, 'abyssal_crown spawns sovereign crown halo and 4 orbiting crimson blades');
  view.update(4.8);
  assert.equal(view.activeCount(), 1, 'abyssal_crown sustains through 4.8s of 5.0s');
  view.update(0.3);
  assert.equal(view.activeCount(), 0, 'abyssal_crown expires cleanly after 5.0s');

  view.dispose();
});
