// Unit tests for multi-part 3D sculpted hero weapon geometries (`weaponModels.ts`)
// and their integration hook in `ItemModels` (`itemModel.ts`).
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  SCULPTED_WEAPON_KEYS,
  buildSculptedWeapon,
  hasSculptedWeapon,
  weaponGlow,
} from '../../src/render/weaponModels';
import { ItemModels } from '../../src/render/itemModel';
import type { Atlas } from '../../src/render/atlas';
import type { Icons } from '../../src/render/icons';

const EXPECTED_WEAPONS = [
  'eclipse_cleaver',
  'ashen_katana',
  'veil_odachi',
  'hollow_scythe',
  'seam_reaper',
  'thorn_fangs',
  'eclipse_fangs',
  'spore_grimoire',
  'astral_codex',
  'prism_raillance',
  'solstice_lance',
  'world_breaker',
  'solstice_halberd',
  'sky_weaver_bow',
  'comet_bow',
  'nova_conduit',
  'halo_scepter',
  'void_harpoon',
  'splitter_glaive',
  'tempest_halberd',
  // 6 Mythic Endgame Boss Signature Weapons
  'glacial_halberd',
  'crucible_maul',
  'vajra_stormspear',
  'seraph_prismbow',
  'abyssal_twinblades',
  'arbiter_greatsword',
  // 2 Mythic Nightlord / Void-Rift Sovereign Relics (Kāla-Nāsa)
  'nightlord_greatsword',
  'night_tear_orb',
  'cairn_edge',
  'cairn_bow',
  'cairn_staff',
  'cairn_totem',
  'starfall_blade',
  'lunar_longbow',
  'prism_crossbow',
  'prism_star_focus',
  'sovereign_lash',
  'seam_breaker',
  'long_pike',
  'ember_flail',
] as const;

const MYTHIC_BOSS_WEAPONS = new Set<string>([
  'glacial_halberd',
  'crucible_maul',
  'vajra_stormspear',
  'seraph_prismbow',
  'abyssal_twinblades',
  'arbiter_greatsword',
  'nightlord_greatsword',
  'night_tear_orb',
]);

test('registry exposes all 28 signature hero & mythic boss weapons with valid glow metadata', () => {
  assert.equal(SCULPTED_WEAPON_KEYS.length, EXPECTED_WEAPONS.length);
  for (const key of EXPECTED_WEAPONS) {
    assert.ok(SCULPTED_WEAPON_KEYS.includes(key), `missing ${key} in SCULPTED_WEAPON_KEYS`);
    assert.equal(hasSculptedWeapon(key), true, `hasSculptedWeapon(${key}) must be true`);
    const glow = weaponGlow(key);
    assert.ok(glow !== null, `weaponGlow(${key}) must be non-null`);
    assert.ok(glow.color > 0 && glow.color <= 0xffffff, `valid hex color for ${key}`);
    assert.ok(glow.strength >= 0.5 && glow.strength <= 1.5, `reasonable glow strength for ${key}`);
    // Returned object should be a defensive copy
    glow.strength = 999;
    assert.notEqual(weaponGlow(key)!.strength, 999, `weaponGlow(${key}) must not leak mutable internal state`);
  }

  // Non-sculpted / unknown / prototype keys must cleanly return false / null
  for (const bad of ['', 'wood_sword', 'iron_pickaxe', 'dirt', 'unknown_weapon', 'toString', 'constructor']) {
    assert.equal(hasSculptedWeapon(bad), false, `hasSculptedWeapon(${bad}) must be false`);
    assert.equal(weaponGlow(bad), null, `weaponGlow(${bad}) must be null`);
    assert.equal(buildSculptedWeapon(bad), null, `buildSculptedWeapon(${bad}) must be null`);
  }
});

test('every sculpted weapon builds valid multi-part 3D BufferGeometry with unit normals, 3D depth, and HDR glow', () => {
  const signatures = new Set<string>();

  for (const key of SCULPTED_WEAPON_KEYS) {
    const geo = buildSculptedWeapon(key);
    assert.ok(geo instanceof THREE.BufferGeometry, `${key} must return THREE.BufferGeometry`);

    const pos = geo.getAttribute('position');
    const nor = geo.getAttribute('normal');
    const col = geo.getAttribute('color');
    const idx = geo.getIndex();

    assert.ok(pos && pos.itemSize === 3, `${key}: position attribute missing or wrong itemSize`);
    assert.ok(nor && nor.itemSize === 3, `${key}: normal attribute missing or wrong itemSize`);
    assert.ok(col && col.itemSize === 3, `${key}: color attribute missing or wrong itemSize`);
    assert.ok(idx, `${key}: geometry must be indexed`);

    assert.equal(pos.count, nor.count, `${key}: position/normal vertex count mismatch`);
    assert.equal(pos.count, col.count, `${key}: position/color vertex count mismatch`);
    assert.equal(idx.count % 3, 0, `${key}: index count must be a multiple of 3`);

    const triCount = idx.count / 3;
    assert.ok(triCount >= 120, `${key}: expected rich multi-part geometry (>=120 tris, got ${triCount})`);

    // Validate indices are in bounds
    for (let i = 0; i < idx.count; i++) {
      const v = idx.getX(i);
      assert.ok(Number.isInteger(v) && v >= 0 && v < pos.count, `${key}: index ${v} out of bounds [0, ${pos.count})`);
    }

    // Validate finite positions, unit normals, and HDR/matte color split
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    let minZ = Infinity, maxZ = -Infinity;
    let matteVerts = 0;
    let hdrGlowVerts = 0;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z), `${key}: non-finite vertex position`);
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;

      const nx = nor.getX(i), ny = nor.getY(i), nz = nor.getZ(i);
      const nLen = Math.hypot(nx, ny, nz);
      assert.ok(Number.isFinite(nLen) && Math.abs(nLen - 1) < 1e-4, `${key}: non-unit normal len=${nLen}`);

      const r = col.getX(i), g = col.getY(i), b = col.getZ(i);
      assert.ok(Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b), `${key}: non-finite vertex color`);
      assert.ok(r >= 0 && g >= 0 && b >= 0, `${key}: negative vertex color`);
      const peak = Math.max(r, g, b);
      if (MYTHIC_BOSS_WEAPONS.has(key)) {
        assert.ok(peak <= 2.2001, `${key}: mythic boss weapon HDR must be strictly clamped <= 2.2 (got ${peak.toFixed(3)})`);
      }
      if (peak > 1.3) hdrGlowVerts++;
      else matteVerts++;
    }

    const spanX = maxX - minX;
    const spanY = maxY - minY;
    const spanZ = maxZ - minZ;

    assert.ok(spanX > 0.35 && spanX < 1.85, `${key}: X span out of held-item range (${spanX.toFixed(3)})`);
    assert.ok(spanY > 0.35 && spanY < 1.85, `${key}: Y span out of held-item range (${spanY.toFixed(3)})`);
    // Flat extruded sprites are only 0.0625 thick in Z; every 3D sculpted weapon must have genuine 3D depth!
    assert.ok(spanZ > 0.09 && spanZ < 0.95, `${key}: Z depth must exceed flat sprite thickness (${spanZ.toFixed(3)})`);
    if (MYTHIC_BOSS_WEAPONS.has(key)) {
      assert.ok(triCount >= 240, `${key}: mythic boss weapon expected super-detailed geometry (>=240 tris, got ${triCount})`);
      assert.ok(spanZ > 0.14, `${key}: mythic boss weapon expected rich 3D depth (>0.14, got ${spanZ.toFixed(3)})`);
    }

    assert.ok(matteVerts > 0, `${key}: must contain non-emissive matte/metal body vertices`);
    assert.ok(hdrGlowVerts > 0, `${key}: must contain HDR-bright glowing edge/core vertices`);

    assert.ok(geo.boundingBox && !geo.boundingBox.isEmpty(), `${key}: boundingBox must be computed`);
    assert.ok(geo.boundingSphere && geo.boundingSphere.radius > 0.2, `${key}: boundingSphere must be computed`);

    // Signature verifies distinct silhouettes across all 26 weapons
    const sig = `${pos.count}:${spanX.toFixed(3)}:${spanY.toFixed(3)}:${spanZ.toFixed(3)}`;
    assert.ok(!signatures.has(sig), `${key}: duplicate geometry signature ${sig}`);
    signatures.add(sig);

    geo.dispose();
  }
});

test('ItemModels hooks sculpted weapons via get(), isSculpted(), and glowColor() with caching', () => {
  const stubAtlas = { tiles: [] } as unknown as Atlas;
  const stubIcons = { pixels: new Map() } as unknown as Icons;
  const models = new ItemModels(stubAtlas, stubIcons);

  assert.equal(models.isSculpted('eclipse_cleaver'), true);
  assert.equal(models.isSculpted('astral_codex'), true);
  assert.equal(models.isSculpted('wood_sword'), false);

  assert.deepEqual(models.glowColor('eclipse_cleaver'), weaponGlow('eclipse_cleaver'));
  assert.equal(models.glowColor('wood_sword'), null);

  const g1 = models.get('eclipse_cleaver');
  const g2 = models.get('eclipse_cleaver');
  assert.equal(g1, g2, 'ItemModels.get() must cache sculpted weapon BufferGeometry');
  assert.ok(g1.getAttribute('position').count > 100);

  // Also works for new hero & mythic boss weapons even before icon pixels are generated
  const gKatana = models.get('ashen_katana');
  assert.ok(gKatana instanceof THREE.BufferGeometry);
  assert.equal(models.get('ashen_katana'), gKatana);

  for (const key of MYTHIC_BOSS_WEAPONS) {
    assert.equal(models.isSculpted(key), true, `ItemModels.isSculpted(${key}) must be true`);
    assert.deepEqual(models.glowColor(key), weaponGlow(key), `ItemModels.glowColor(${key}) must match`);
    const gm1 = models.get(key);
    const gm2 = models.get(key);
    assert.ok(gm1 instanceof THREE.BufferGeometry, `ItemModels.get(${key}) must return BufferGeometry`);
    assert.equal(gm1, gm2, `ItemModels.get(${key}) must cache BufferGeometry`);
    assert.ok(gm1.getAttribute('position').count > 200, `ItemModels.get(${key}) must have rich vertex count`);
    gm1.dispose();
  }

  g1.dispose();
  gKatana.dispose();
});
