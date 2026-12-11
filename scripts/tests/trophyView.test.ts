// Unit tests for Sculpted 3D Boss Trophy Pedestals & Sanctuary Trophies
// (`src/data/trophies.ts` + `src/render/trophyView.ts`):
// verifies all 13 boss trophies (8 Story Bosses + 5 Endgame Domain Bosses), zero BoxGeometry,
// rich sculpted mesh/triangle counts (>= 10 meshes & >= 300 triangles each), NormalBlending only,
// strictly clamped HDR <= 1.85, smooth counter-rotating & proximity-shimmer animation without NaN,
// dimension/distance culling, and complete geometry/material disposal.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { BOSSES } from '../../src/data/mobs';
import {
  BOSS_TROPHIES,
  BOSS_TROPHY_BY_ID,
  BOSS_TROPHY_BY_MOB,
  DOMAIN_BOSS_TROPHIES,
  STORY_BOSS_TROPHIES,
  TROPHY_ARCHETYPES,
  resolveBossTrophy,
  type TrophyArchetype,
} from '../../src/data/trophies';
import {
  BossTrophyGallery,
  TROPHY_MAX_HDR,
  buildBossTrophyMesh,
  disposeBossTrophyMesh,
  type TrophyPlacement,
  type TrophyRigData,
} from '../../src/render/trophyView';

const TROPHY_VIEW_SRC = path.resolve(process.cwd(), 'src/render/trophyView.ts');

const EXPECTED_DOMAIN_BOSS_KEYS = [
  'b_eclipse',
  'b_tempest',
  'b_glacies',
  'b_ignis',
  'b_void',
] as const;

const EXPECTED_ARCHETYPES: readonly TrophyArchetype[] = [
  'antler_crown',
  'serpent_fang',
  'obsidian_blade',
  'tempest_halberd',
  'frost_spire',
  'solar_halo',
  'shattered_night_crown',
  'iron_horn',
  'bone_crest',
  'tidal_trident',
  'prism_shard',
  'mire_skull',
  'ember_mask',
] as const;

function countGeometryTriangles(geo: THREE.BufferGeometry): number {
  if (geo.index) return Math.floor(geo.index.count / 3);
  const pos = geo.attributes.position as THREE.BufferAttribute | undefined;
  return pos ? Math.floor(pos.count / 3) : 0;
}

function inspectTrophyMesh(root: THREE.Object3D, label: string): {
  meshes: number;
  triangles: number;
  hdrMeshes: number;
  maxHdrChannel: number;
} {
  let meshes = 0;
  let triangles = 0;
  let hdrMeshes = 0;
  let maxHdrChannel = 0;

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    meshes++;

    assert.equal(
      obj.geometry instanceof THREE.BoxGeometry || obj.geometry.type === 'BoxGeometry',
      false,
      `${label}: BoxGeometry is strictly forbidden`,
    );

    const pos = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
    const nrm = obj.geometry.attributes.normal as THREE.BufferAttribute | undefined;
    assert.ok(pos && pos.count >= 9, `${label}: mesh "${obj.name}" must have valid vertices`);
    assert.ok(nrm && nrm.count === pos.count, `${label}: mesh "${obj.name}" must have matching normals`);

    for (let i = 0; i < pos.count; i++) {
      assert.ok(
        Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)),
        `${label}: mesh "${obj.name}" has non-finite vertex position`,
      );
    }

    triangles += countGeometryTriangles(obj.geometry);

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      assert.equal(
        mat.blending,
        THREE.NormalBlending,
        `${label}: material on "${obj.name}" must use THREE.NormalBlending`,
      );
      assert.notEqual(
        mat.blending,
        THREE.AdditiveBlending,
        `${label}: AdditiveBlending is forbidden`,
      );

      if (mat instanceof THREE.MeshBasicMaterial) {
        const c = mat.color;
        assert.ok(
          Number.isFinite(c.r) && Number.isFinite(c.g) && Number.isFinite(c.b),
          `${label}: material color must be finite`,
        );
        assert.ok(
          c.r <= 1.85 && c.g <= 1.85 && c.b <= 1.85,
          `${label}: material RGB (${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)}) must stay <= 1.85`,
        );

        let maxVertR = 1;
        let maxVertG = 1;
        let maxVertB = 1;
        if (mat.vertexColors) {
          const colAttr = obj.geometry.attributes.color as THREE.BufferAttribute | undefined;
          assert.ok(
            colAttr && colAttr.count === pos.count,
            `${label}: vertexColors material on "${obj.name}" must pair with geometry color attribute`,
          );
          maxVertR = 0;
          maxVertG = 0;
          maxVertB = 0;
          for (let i = 0; i < colAttr.count; i++) {
            const vr = colAttr.getX(i);
            const vg = colAttr.getY(i);
            const vb = colAttr.getZ(i);
            assert.ok(
              Number.isFinite(vr) && Number.isFinite(vg) && Number.isFinite(vb),
              `${label}: vertex colors must be finite`,
            );
            if (vr > maxVertR) maxVertR = vr;
            if (vg > maxVertG) maxVertG = vg;
            if (vb > maxVertB) maxVertB = vb;
          }
        }

        if (mat.toneMapped === false) {
          hdrMeshes++;
          const effR = c.r * maxVertR;
          const effG = c.g * maxVertG;
          const effB = c.b * maxVertB;
          maxHdrChannel = Math.max(maxHdrChannel, effR, effG, effB);
          assert.ok(
            effR <= 1.85 && effG <= 1.85 && effB <= 1.85,
            `${label}: effective HDR RGB (${effR.toFixed(3)}, ${effG.toFixed(3)}, ${effB.toFixed(3)}) must stay <= 1.85`,
          );
        }
      }
    }
  });

  return { meshes, triangles, hdrMeshes, maxHdrChannel };
}

test('catalog defines all 13 major bosses (8 Story + 5 Endgame Domain) with clean lookups', () => {
  assert.equal(BOSS_TROPHIES.length, 13, 'must define exactly 13 boss trophies');
  assert.equal(STORY_BOSS_TROPHIES.length, 8, 'must define all 8 Story Bosses');
  assert.equal(DOMAIN_BOSS_TROPHIES.length, 5, 'must define all 5 Endgame Domain Bosses');
  assert.equal(BOSS_TROPHY_BY_ID.size, 13);
  assert.equal(BOSS_TROPHY_BY_MOB.size, 13);

  // Every Story Boss from src/data/mobs.ts (`BOSSES`) must map 1-to-1 with matching lore name
  assert.equal(BOSSES.length, 8);
  for (const b of BOSSES) {
    const trophy = BOSS_TROPHY_BY_MOB.get(b.key);
    assert.ok(trophy, `story boss "${b.key}" must have a trophy entry`);
    assert.equal(trophy.title, b.name, `trophy title for "${b.key}" must match lore name "${b.name}"`);
    assert.equal(trophy.category, 'story');
    assert.equal(BOSS_TROPHY_BY_ID.get(trophy.id), trophy);
  }

  // Every Endgame Domain Boss must exist in BOSS_TROPHY_BY_MOB
  for (const key of EXPECTED_DOMAIN_BOSS_KEYS) {
    const trophy = BOSS_TROPHY_BY_MOB.get(key);
    assert.ok(trophy, `domain boss "${key}" must have a trophy entry`);
    assert.equal(trophy.category, 'domain');
    assert.ok(trophy.tier >= 5 && trophy.tier <= 6, `domain boss "${key}" must be tier 5..6`);
  }

  // Alias lookups for sim encounter keys
  assert.equal(resolveBossTrophy('b_moonsword')?.mobKey, 'b_eclipse');
  assert.equal(resolveBossTrophy('b_void_sovereign')?.mobKey, 'b_void');
  assert.equal(resolveBossTrophy('void_sovereign')?.mobKey, 'b_void');

  // All 13 archetypes covered 1-to-1 with valid tiers, colors, and numeric aura stats
  const seenArchetypes = new Set<TrophyArchetype>();
  for (const t of BOSS_TROPHIES) {
    assert.ok(t.tier >= 1 && t.tier <= 6, `${t.id}: tier must be in 1..6`);
    assert.ok(t.accentHex > 0 && t.accentHex <= 0xffffff, `${t.id}: valid accentHex`);
    assert.ok(t.coreHex > 0 && t.coreHex <= 0xffffff, `${t.id}: valid coreHex`);
    assert.ok(t.auraStat.value > 0 && Number.isFinite(t.auraStat.value), `${t.id}: positive numeric auraStat`);
    assert.ok(t.auraStat.unit === 'flat' || t.auraStat.unit === 'pct', `${t.id}: valid auraStat unit`);
    assert.match(t.auraStat.stat, /^[a-z_]+$/, `${t.id}: machine-keyed auraStat key`);
    seenArchetypes.add(t.archetype);
  }
  assert.equal(seenArchetypes.size, 13, 'all 13 boss trophies must use distinct archetypes');
  for (const arch of EXPECTED_ARCHETYPES) {
    assert.ok(seenArchetypes.has(arch), `archetype "${arch}" must be assigned to a boss trophy`);
    assert.ok(TROPHY_ARCHETYPES.includes(arch), `TROPHY_ARCHETYPES must include "${arch}"`);
  }
});

test('src/render/trophyView.ts contains zero BoxGeometry and zero AdditiveBlending references', () => {
  const src = fs.readFileSync(TROPHY_VIEW_SRC, 'utf8');
  assert.equal(/\bBoxGeometry\b/.test(src), false, 'trophyView.ts must never reference BoxGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(src), false, 'trophyView.ts must never use AdditiveBlending');
  assert.ok(TROPHY_MAX_HDR <= 1.7001, 'TROPHY_MAX_HDR must stay clamped <= 1.70');
});

test('all 13 buildBossTrophyMesh() instances meet sculpted geometry, NormalBlending, and HDR <= 1.85 standards', () => {
  for (const def of BOSS_TROPHIES) {
    const group = buildBossTrophyMesh(def.id);
    const stats = inspectTrophyMesh(group, `${def.id} (${def.archetype})`);

    assert.ok(
      stats.meshes >= 10,
      `${def.id}: expected >= 10 sculpted meshes, got ${stats.meshes}`,
    );
    assert.ok(
      stats.triangles >= 300,
      `${def.id}: expected >= 300 triangles, got ${stats.triangles}`,
    );
    assert.ok(
      stats.hdrMeshes >= 2,
      `${def.id}: expected clamped HDR accent & halo meshes, got ${stats.hdrMeshes}`,
    );
    assert.ok(
      stats.maxHdrChannel <= 1.85,
      `${def.id}: max effective HDR channel ${stats.maxHdrChannel.toFixed(3)} exceeded 1.85`,
    );

    const rig = group.userData.trophyRig as TrophyRigData | undefined;
    assert.ok(rig, `${def.id}: must expose TrophyRigData on userData.trophyRig`);
    assert.equal(rig.trophyId, def.id);
    assert.equal(rig.archetype, def.archetype);

    disposeBossTrophyMesh(group);
  }

  // Also verify building by mobKey works and unknown IDs throw cleanly
  const byMob = buildBossTrophyMesh('b_void');
  assert.equal((byMob.userData.trophyRig as TrophyRigData).trophyId, 'trophy_void');
  disposeBossTrophyMesh(byMob);

  assert.throws(() => buildBossTrophyMesh('trophy_nonexistent'), /Unknown boss trophy/);
});

test('BossTrophyGallery animates smoothly with proximity resonance without NaN and disposes cleanly', () => {
  const scene = new THREE.Scene();
  const gallery = new BossTrophyGallery(scene, { maxDistance: 24, resonanceRadius: 5.0 });

  const placements: TrophyPlacement[] = BOSS_TROPHIES.map((t, i) => ({
    id: `slot_${t.id}`,
    trophyId: t.id,
    x: i * 2.5,
    y: 0,
    z: 0,
    yaw: (i * Math.PI) / 6,
    dim: i < 11 ? 0 : 1,
  }));

  gallery.sync(placements, 0);
  assert.equal(gallery.getCount(), 13);
  assert.equal(gallery.getActiveCount(), 11, 'only dim 0 trophies should be active initially');
  assert.equal(scene.children.includes(gallery.group), true);

  // Track every unique geometry and material mounted in the gallery
  const trackedGeos = new Set<THREE.BufferGeometry>();
  const trackedMats = new Set<THREE.Material>();
  gallery.group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    trackedGeos.add(obj.geometry);
    if (Array.isArray(obj.material)) {
      for (const m of obj.material) trackedMats.add(m);
    } else {
      trackedMats.add(obj.material);
    }
  });
  assert.ok(trackedGeos.size > 50, 'gallery must contain rich unique sculpted geometries');
  assert.ok(trackedMats.size > 30, 'gallery must contain per-trophy materials');

  // Capture initial pose of the first trophy (at x=0, y=0, z=0)
  const firstTrophy = gallery.group.children[0] as THREE.Group;
  const firstRig = firstTrophy.userData.trophyRig as TrophyRigData;
  const initialCoreYaw = firstRig.innerCore.rotation.y;
  const initialOrbitYaw = firstRig.outerOrbit.rotation.y;

  // Step frames while player stands far away (no resonance), then step while approaching trophy 0
  for (let f = 0; f < 30; f++) {
    gallery.update(1 / 60, { x: 10, y: 1.6, z: 10 });
  }
  const farResOpacity = firstRig.resonanceMat.opacity;

  // Approach right next to trophy 0 -> proximity resonance shimmer should rise smoothly
  for (let f = 0; f < 45; f++) {
    gallery.update(1 / 60, { x: 0.4, y: 1.0, z: 0.8 });
  }
  const nearResOpacity = firstRig.resonanceMat.opacity;

  assert.ok(
    firstRig.innerCore.rotation.y > initialCoreYaw,
    'inner crest must rotate smoothly over time',
  );
  assert.ok(
    firstRig.outerOrbit.rotation.y < initialOrbitYaw,
    'outer orbit must counter-rotate smoothly over time',
  );
  assert.ok(
    nearResOpacity > farResOpacity + 0.15,
    `proximity resonance shimmer should brighten near player (far=${farResOpacity.toFixed(3)}, near=${nearResOpacity.toFixed(3)})`,
  );

  // Edge-case dt values (0, negative, huge, NaN) must never produce NaN anywhere
  gallery.update(0);
  gallery.update(-0.5);
  gallery.update(50);
  gallery.update(Number.NaN);

  gallery.group.traverse((obj) => {
    assert.ok(
      Number.isFinite(obj.position.x) &&
        Number.isFinite(obj.position.y) &&
        Number.isFinite(obj.position.z),
      `object "${obj.name}" position must stay finite`,
    );
    assert.ok(
      Number.isFinite(obj.rotation.x) &&
        Number.isFinite(obj.rotation.y) &&
        Number.isFinite(obj.rotation.z),
      `object "${obj.name}" rotation must stay finite`,
    );
    assert.ok(
      Number.isFinite(obj.scale.x) &&
        Number.isFinite(obj.scale.y) &&
        Number.isFinite(obj.scale.z),
      `object "${obj.name}" scale must stay finite`,
    );
    if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshBasicMaterial) {
      const c = obj.material.color;
      assert.ok(
        Number.isFinite(c.r) && Number.isFinite(c.g) && Number.isFinite(c.b),
        `material color on "${obj.name}" must stay finite`,
      );
      assert.ok(
        c.r <= 1.85 && c.g <= 1.85 && c.b <= 1.85,
        `animated HDR color on "${obj.name}" must stay <= 1.85`,
      );
    }
  });

  // Switch dimension to 1 -> only the 2 dim-1 trophies should be visible
  gallery.setDim(1);
  gallery.update(1 / 60, { x: 28, y: 1, z: 0 });
  assert.equal(gallery.getActiveCount(), 2);

  // Spy on dispose() across every tracked geometry & material
  let disposedGeos = 0;
  let disposedMats = 0;
  for (const g of trackedGeos) {
    const orig = g.dispose.bind(g);
    g.dispose = () => {
      disposedGeos++;
      orig();
    };
  }
  for (const m of trackedMats) {
    const orig = m.dispose.bind(m);
    m.dispose = () => {
      disposedMats++;
      orig();
    };
  }

  gallery.dispose();
  assert.equal(disposedGeos, trackedGeos.size, 'dispose() must free every geometry');
  assert.equal(disposedMats, trackedMats.size, 'dispose() must free every material');
  assert.equal(gallery.getCount(), 0);
  assert.equal(scene.children.includes(gallery.group), false);

  // Repeated dispose() and update() after dispose must be safe no-ops
  gallery.dispose();
  gallery.update(1 / 60);
  assert.equal(disposedGeos, trackedGeos.size, 'repeated dispose() must be idempotent');
});
