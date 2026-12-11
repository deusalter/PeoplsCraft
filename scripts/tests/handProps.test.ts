// Unit tests for sculpted 3D first-person held props (`src/render/handProps.ts`)
// and their clean delegation hook in `ItemModels` (`src/render/itemModel.ts`).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import * as THREE from 'three';
import {
  BOSS_TROPHY_KEYS,
  COMBAT_FLASK_KEYS,
  HAND_PROP_MAX_HDR,
  animateHandProp,
  buildHandPropMesh,
  buildSculptedHandProp,
  disposeHandProp,
  handPropGlow,
  hasSculptedHandProp,
  resolveHandPropKind,
  type HandPropKind,
} from '../../src/render/handProps';
import { ItemModels } from '../../src/render/itemModel';
import { SCULPTED_WEAPON_KEYS, weaponGlow } from '../../src/render/weaponModels';
import type { Atlas } from '../../src/render/atlas';
import type { Icons } from '../../src/render/icons';

function inspectGroup(group: THREE.Group, label: string): { meshes: number; tris: number; maxHdr: number } {
  let meshes = 0;
  let tris = 0;
  let maxHdr = 0;
  group.updateMatrixWorld(true);

  group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    meshes++;
    const geo = obj.geometry;
    assert.ok(geo instanceof THREE.BufferGeometry, `${label}: mesh geometry must be BufferGeometry`);
    assert.ok(!(geo instanceof THREE.BoxGeometry) && geo.type !== 'BoxGeometry', `${label}: BoxGeometry is forbidden`);

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      assert.equal(mat.blending, THREE.NormalBlending, `${label}: AdditiveBlending is forbidden; expected NormalBlending`);
      assert.notEqual(mat.blending, THREE.AdditiveBlending, `${label}: AdditiveBlending is forbidden`);
      if ('color' in mat && mat.color instanceof THREE.Color) {
        assert.ok(
          mat.color.r <= HAND_PROP_MAX_HDR + 1e-4 &&
            mat.color.g <= HAND_PROP_MAX_HDR + 1e-4 &&
            mat.color.b <= HAND_PROP_MAX_HDR + 1e-4,
          `${label}: material color exceeds HDR <= 1.8`,
        );
      }
    }

    const pos = geo.getAttribute('position');
    const nor = geo.getAttribute('normal');
    const col = geo.getAttribute('color');
    assert.ok(pos && pos.count > 0, `${label}: missing/empty position attribute`);
    assert.ok(nor && nor.count === pos.count, `${label}: normal count mismatch`);
    assert.ok(col && col.count === pos.count, `${label}: color count mismatch`);

    const idx = geo.getIndex();
    tris += idx ? idx.count / 3 : pos.count / 3;

    for (let i = 0; i < pos.count; i++) {
      assert.ok(
        Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)),
        `${label}: non-finite position`,
      );
      const nLen = Math.hypot(nor.getX(i), nor.getY(i), nor.getZ(i));
      assert.ok(Number.isFinite(nLen) && Math.abs(nLen - 1) < 1e-3, `${label}: non-unit normal (${nLen})`);

      const r = col.getX(i), g = col.getY(i), b = col.getZ(i);
      assert.ok(Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b), `${label}: non-finite vertex color`);
      assert.ok(r >= 0 && g >= 0 && b >= 0, `${label}: negative vertex color`);
      const peak = Math.max(r, g, b);
      if (peak > maxHdr) maxHdr = peak;
      assert.ok(peak <= HAND_PROP_MAX_HDR + 1e-4, `${label}: vertex HDR ${peak.toFixed(3)} exceeds <= ${HAND_PROP_MAX_HDR}`);
    }
  });

  return { meshes, tris, maxHdr };
}

test('source craft audit: handProps.ts uses zero BoxGeometry and zero AdditiveBlending', () => {
  const src = fs.readFileSync(path.resolve('src/render/handProps.ts'), 'utf8');
  assert.equal(/new\s+THREE\.BoxGeometry|BoxGeometry\s*\(/.test(src), false, 'BoxGeometry construction must not appear');
  assert.equal(/THREE\.AdditiveBlending/.test(src), false, 'AdditiveBlending must not appear');
  assert.equal(HAND_PROP_MAX_HDR, 1.8);
});

test('resolveHandPropKind covers all 6 combat flasks, tonics, pickaxes, axes, torches, lanterns, baits, and trophies', () => {
  const cases: readonly [string, HandPropKind][] = [
    // 6 combat flasks + tonics/potions/elixirs
    ['flask_resonance', 'flask'],
    ['flask_gale', 'flask'],
    ['flask_aegis', 'flask'],
    ['flask_crit', 'flask'],
    ['flask_starlight', 'flask'],
    ['flask_voidward', 'flask'],
    ['tonic', 'flask'],
    ['greater_tonic', 'flask'],
    ['salve', 'flask'],
    ['seam_elixir', 'flask'],
    ['healing_potion', 'flask'],
    ['mana_elixir', 'flask'],
    // Pickaxes across tiers
    ['wood_pickaxe', 'pickaxe'],
    ['stone_pickaxe', 'pickaxe'],
    ['iron_pickaxe', 'pickaxe'],
    ['gold_pickaxe', 'pickaxe'],
    ['prism_pickaxe', 'pickaxe'],
    ['aether_pickaxe', 'pickaxe'],
    ['void_pickaxe', 'pickaxe'],
    ['eclipse_pickaxe', 'pickaxe'],
    // Axes & hatchets across tiers
    ['wood_axe', 'axe'],
    ['stone_axe', 'axe'],
    ['iron_axe', 'axe'],
    ['gold_axe', 'axe'],
    ['prism_axe', 'axe'],
    ['aether_axe', 'axe'],
    ['void_axe', 'axe'],
    ['iron_hatchet', 'axe'],
    ['cutter_saw', 'axe'],
    // Torches & lanterns
    ['torch', 'torch'],
    ['wall_torch', 'torch'],
    ['glow_torch', 'torch'],
    ['glowshroom', 'torch'],
    ['lantern', 'lantern'],
    ['glow_lantern', 'lantern'],
    // Boss baits & summoning relics
    ['warden_bell', 'bait'],
    ['storm_kite', 'bait'],
    ['verdant_idol', 'bait'],
    ['sunken_lure', 'bait'],
    ['spore_censer', 'bait'],
    ['prism_lens', 'bait'],
    ['eclipse_mask', 'bait'],
    ['cairn_key', 'bait'],
    ['void_seal', 'bait'],
    ['boss_bait', 'bait'],
    ['ancient_relic', 'bait'],
    // Boss trophies
    ...BOSS_TROPHY_KEYS.map((k): [string, HandPropKind] => [k, 'trophy']),
    ['custom_boss_trophy', 'trophy'],
  ];

  for (const [key, expected] of cases) {
    assert.equal(resolveHandPropKind(key), expected, `resolveHandPropKind(${key}) should be ${expected}`);
    assert.equal(hasSculptedHandProp(key), true, `hasSculptedHandProp(${key}) should be true`);
  }

  // Sculpted weapons must NEVER be hijacked by handProps.ts
  for (const weaponKey of SCULPTED_WEAPON_KEYS) {
    assert.equal(resolveHandPropKind(weaponKey), null, `weapon ${weaponKey} must stay owned by weaponModels.ts`);
    assert.equal(buildHandPropMesh(weaponKey), null, `buildHandPropMesh(${weaponKey}) must return null`);
  }

  // Non-prop / invalid / prototype keys cleanly return null
  for (const bad of ['', 'wood_sword', 'dirt', 'stone', 'apple', 'oak_planks', 'toString', 'constructor']) {
    assert.equal(resolveHandPropKind(bad), null, `resolveHandPropKind(${bad}) should be null`);
    assert.equal(buildHandPropMesh(bad), null, `buildHandPropMesh(${bad}) should be null`);
    assert.equal(buildSculptedHandProp(bad), null, `buildSculptedHandProp(${bad}) should be null`);
  }
});

test('every archetype builds finite sculpted 3D geometry with HDR <= 1.8, animates cleanly, and disposes cleanly', () => {
  const sampleKeys = [
    ...COMBAT_FLASK_KEYS,
    'tonic',
    'wood_pickaxe',
    'iron_pickaxe',
    'prism_pickaxe',
    'void_pickaxe',
    'wood_axe',
    'aether_axe',
    'iron_hatchet',
    'torch',
    'wall_torch',
    'glow_torch',
    'lantern',
    'warden_bell',
    'storm_kite',
    'void_seal',
    'trophy_colossus',
    'trophy_tempest',
    'trophy_luminarch',
    'trophy_void',
  ];

  for (const key of sampleKeys) {
    const group = buildHandPropMesh(key);
    assert.ok(group instanceof THREE.Group, `${key}: expected THREE.Group`);

    const stats = inspectGroup(group, key);
    assert.ok(stats.meshes >= 4, `${key}: expected multi-part sculpted group (>=4 meshes, got ${stats.meshes})`);
    assert.ok(stats.tris >= 80, `${key}: expected rich sculpted detail (>=80 tris, got ${stats.tris})`);
    assert.ok(stats.maxHdr <= HAND_PROP_MAX_HDR + 1e-4, `${key}: maxHdr ${stats.maxHdr} must be <= ${HAND_PROP_MAX_HDR}`);

    // Bounding box must have genuine 3D depth across all axes
    const box = new THREE.Box3().setFromObject(group);
    const size = new THREE.Vector3();
    box.getSize(size);
    assert.ok(size.x > 0.12 && size.y > 0.30 && size.z > 0.06, `${key}: degenerate 3D bounds ${size.toArray().join(',')}`);

    // Animation must keep transforms finite and visibly move animated archetypes
    const pivots = (group.userData.animPivots as { pivot: THREE.Object3D }[]) ?? [];
    animateHandProp(group, 0.0);
    const snap0 = pivots.map((p) => [
      p.pivot.position.y,
      p.pivot.rotation.x,
      p.pivot.rotation.y,
      p.pivot.rotation.z,
      p.pivot.scale.y,
    ]);
    animateHandProp(group, 1.37);
    let moved = false;
    pivots.forEach((p, i) => {
      const cur = [p.pivot.position.y, p.pivot.rotation.x, p.pivot.rotation.y, p.pivot.rotation.z, p.pivot.scale.y];
      for (let c = 0; c < cur.length; c++) {
        assert.ok(Number.isFinite(cur[c]), `${key}: non-finite animated transform`);
        if (Math.abs(cur[c] - snap0[i][c]) > 1e-4) moved = true;
      }
    });
    const kind = resolveHandPropKind(key);
    if (kind === 'flask' || kind === 'torch' || kind === 'lantern' || kind === 'bait' || kind === 'trophy') {
      assert.ok(pivots.length > 0 && moved, `${key}: animated archetype (${kind}) must move under animateHandProp`);
    }

    // Verify clean deterministic disposal of all geometries & materials
    let disposedGeos = 0;
    let disposedMats = 0;
    const seenG = new Set<THREE.BufferGeometry>();
    const seenM = new Set<THREE.Material>();
    group.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (!seenG.has(obj.geometry)) {
        seenG.add(obj.geometry);
        const orig = obj.geometry.dispose.bind(obj.geometry);
        obj.geometry.dispose = () => { disposedGeos++; orig(); };
      }
      const m = obj.material as THREE.Material;
      if (!seenM.has(m)) {
        seenM.add(m);
        const orig = m.dispose.bind(m);
        m.dispose = () => { disposedMats++; orig(); };
      }
    });
    disposeHandProp(group);
    assert.equal(disposedGeos, seenG.size, `${key}: every geometry must be disposed`);
    assert.equal(disposedMats, seenM.size, `${key}: every material must be disposed`);
    assert.equal(group.children.length, 0, `${key}: group must be cleared after disposeHandProp`);
  }
});

test('buildSculptedHandProp and ItemModels delegate cleanly while preserving 100% of sculpted weapons', () => {
  const stubAtlas = { tiles: [] } as unknown as Atlas;
  const stubIcons = { pixels: new Map() } as unknown as Icons;
  const models = new ItemModels(stubAtlas, stubIcons);

  // Existing sculpted weapons remain 100% intact and take priority
  assert.equal(models.isSculpted('eclipse_cleaver'), true);
  assert.deepEqual(models.glowColor('eclipse_cleaver'), weaponGlow('eclipse_cleaver'));
  assert.equal(models.createHandProp('eclipse_cleaver'), null);
  const wGeo = models.get('eclipse_cleaver');
  assert.ok(wGeo instanceof THREE.BufferGeometry && wGeo.getAttribute('position').count > 100);
  wGeo.dispose();

  // Held props hook cleanly into ItemModels with caching and strictly clamped HDR <= 1.8
  for (const key of ['flask_resonance', 'flask_voidward', 'prism_pickaxe', 'aether_axe', 'torch', 'lantern', 'warden_bell', 'trophy_void']) {
    assert.equal(models.isSculpted(key), true, `ItemModels.isSculpted(${key}) should be true`);
    assert.deepEqual(models.glowColor(key), handPropGlow(key), `ItemModels.glowColor(${key}) should match handPropGlow`);

    const g1 = models.get(key);
    const g2 = models.get(key);
    assert.equal(g1, g2, `ItemModels.get(${key}) must cache BufferGeometry`);
    const pos = g1.getAttribute('position');
    const nor = g1.getAttribute('normal');
    const col = g1.getAttribute('color');
    const idx = g1.getIndex();
    assert.ok(pos && nor && col && idx && idx.count >= 180, `${key}: merged BufferGeometry must be rich and indexed`);
    for (let i = 0; i < pos.count; i++) {
      const peak = Math.max(col.getX(i), col.getY(i), col.getZ(i));
      assert.ok(peak <= HAND_PROP_MAX_HDR + 1e-4, `${key}: merged HDR ${peak.toFixed(3)} exceeds <= ${HAND_PROP_MAX_HDR}`);
    }
    assert.ok(g1.boundingBox && !g1.boundingBox.isEmpty(), `${key}: boundingBox computed`);
    assert.ok(g1.boundingSphere && g1.boundingSphere.radius > 0.15, `${key}: boundingSphere computed`);

    const liveGroup = models.createHandProp(key);
    assert.ok(liveGroup instanceof THREE.Group, `ItemModels.createHandProp(${key}) should return animated Group`);
    disposeHandProp(liveGroup);
    g1.dispose();
  }
});
