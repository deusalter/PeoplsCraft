// Unit tests for Wave O1: Live Sanctuary Boss Trophy Gallery World Integration
// Verifies `collectOwnedTrophyIds`, `buildSanctuaryTrophyPlacements`, and
// `BossTrophyGallery` live sync transitions (0 -> 3 -> 13 -> 0) without leaks or NaN.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BOSS_TROPHIES } from '../../src/data/trophies';
import {
  BossTrophyGallery,
  SANCTUARY_ARC_RADIUS,
  buildSanctuaryTrophyPlacements,
  collectOwnedTrophyIds,
  type TrophyInventorySlot,
} from '../../src/render/trophyView';

const CANONICAL_IDS = BOSS_TROPHIES.map((t) => t.id);

function collectMeshResources(root: THREE.Object3D): {
  geos: Set<THREE.BufferGeometry>;
  mats: Set<THREE.Material>;
} {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    geos.add(obj.geometry);
    if (Array.isArray(obj.material)) {
      for (const m of obj.material) mats.add(m);
    } else {
      mats.add(obj.material);
    }
  });
  return { geos, mats };
}

function assertAllFinite(root: THREE.Object3D, label: string): void {
  root.traverse((obj) => {
    assert.ok(
      Number.isFinite(obj.position.x) &&
        Number.isFinite(obj.position.y) &&
        Number.isFinite(obj.position.z),
      `${label}: object "${obj.name}" position must stay finite`,
    );
    assert.ok(
      Number.isFinite(obj.rotation.x) &&
        Number.isFinite(obj.rotation.y) &&
        Number.isFinite(obj.rotation.z),
      `${label}: object "${obj.name}" rotation must stay finite`,
    );
    assert.ok(
      Number.isFinite(obj.scale.x) &&
        Number.isFinite(obj.scale.y) &&
        Number.isFinite(obj.scale.z),
      `${label}: object "${obj.name}" scale must stay finite`,
    );
    if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshBasicMaterial) {
      const c = obj.material.color;
      assert.ok(
        Number.isFinite(c.r) && Number.isFinite(c.g) && Number.isFinite(c.b),
        `${label}: material color on "${obj.name}" must stay finite`,
      );
    }
  });
}

test('collectOwnedTrophyIds handles empty inventory, deduplication, canonical ordering, flags, and full /kit trophies', () => {
  // Empty and non-trophy inventories
  assert.deepEqual(collectOwnedTrophyIds([]), []);
  assert.deepEqual(
    collectOwnedTrophyIds([null, undefined, { id: 'wood_sword' }, { k: 'cobble', n: 64 }, { k: 'trophy_colossus', n: 0 }]),
    [],
  );

  // Scrambled duplicates mixing `{ id }` and PeoplsCraft native `{ k, n }` slots -> canonical catalog order
  const scrambled: TrophyInventorySlot[] = [
    { id: 'trophy_void' },
    null,
    { k: 'trophy_colossus', n: 1 },
    { id: 'trophy_void' },
    { k: 'trophy_regent', n: 2 },
    { k: 'trophy_colossus', n: 1 },
    { id: 'not_a_trophy' },
    { id: 'trophy_eclipse' },
  ];
  assert.deepEqual(collectOwnedTrophyIds(scrambled), [
    'trophy_colossus',
    'trophy_regent',
    'trophy_eclipse',
    'trophy_void',
  ]);

  // Merging with defeated boss flags (story `boss:N`, domain `domain:*`, and boss mobKey/alias flags)
  const flags = new Set<string>([
    'boss:2', // trophy_maw
    'boss:8', // trophy_sovereign
    'domain:moonsword', // trophy_eclipse (duplicate of inventory)
    'domain:frost', // trophy_glacies
    'void_sovereign', // alias -> trophy_void (duplicate of inventory)
    'unrelated_world_flag',
  ]);
  assert.deepEqual(collectOwnedTrophyIds(scrambled, flags), [
    'trophy_colossus',
    'trophy_maw',
    'trophy_regent',
    'trophy_sovereign',
    'trophy_eclipse',
    'trophy_glacies',
    'trophy_void',
  ]);

  // Full 13-trophy `/kit trophies` inventory (reversed order in pack) -> exact 13 canonical IDs
  const kitTrophiesSlots: TrophyInventorySlot[] = [...BOSS_TROPHIES]
    .reverse()
    .map((t) => ({ k: t.id, n: 1 }));
  const full = collectOwnedTrophyIds(kitTrophiesSlots);
  assert.equal(full.length, 13);
  assert.deepEqual(full, CANONICAL_IDS);
});

test('buildSanctuaryTrophyPlacements builds a regal inward-facing grounded semicircular arc with deterministic keys', () => {
  assert.deepEqual(
    buildSanctuaryTrophyPlacements([], 0, 0, () => 64),
    [],
  );

  assert.ok(
    SANCTUARY_ARC_RADIUS >= 5.5 && SANCTUARY_ARC_RADIUS <= 6.5,
    `SANCTUARY_ARC_RADIUS (${SANCTUARY_ARC_RADIUS}) must sit within 5.5..6.5 blocks`,
  );

  const anchorX = 12;
  const anchorZ = -8;
  const slopedGroundY = (x: number, z: number): number => 62 + Math.round((x - anchorX) * 0.25 - (z - anchorZ) * 0.5);

  // Single trophy sits dead center due north of anchor, facing straight inward (+Z)
  const single = buildSanctuaryTrophyPlacements(['trophy_colossus'], anchorX, anchorZ, slopedGroundY, 0);
  assert.equal(single.length, 1);
  assert.equal(single[0].id, 'sanctuary_trophy_trophy_colossus');
  assert.equal(single[0].trophyId, 'trophy_colossus');
  assert.equal(single[0].dim, 0);
  assert.ok(Math.abs(single[0].x - anchorX) < 1e-9);
  assert.ok(Math.abs(single[0].z - (anchorZ - SANCTUARY_ARC_RADIUS)) < 1e-9);
  assert.equal(single[0].y, slopedGroundY(single[0].x, single[0].z));
  assert.ok(Math.abs((single[0].yaw ?? 99) - 0) < 1e-9);

  // Full 13-trophy Sanctuary Arc geometry, grounding, inward-facing yaw, clearance, and stability
  const placementsA = buildSanctuaryTrophyPlacements(CANONICAL_IDS, anchorX, anchorZ, slopedGroundY, 0);
  const placementsB = buildSanctuaryTrophyPlacements(CANONICAL_IDS, anchorX, anchorZ, slopedGroundY, 0);
  assert.equal(placementsA.length, 13);
  assert.deepEqual(placementsA, placementsB, 'repeated builds must be byte-for-byte deterministic');

  for (let i = 0; i < placementsA.length; i++) {
    const p = placementsA[i];
    const expectedId = CANONICAL_IDS[i];
    assert.equal(p.id, `sanctuary_trophy_${expectedId}`);
    assert.equal(p.trophyId, expectedId);
    assert.equal(p.dim, 0);

    // Exact radius on semicircular arc around anchor
    const dx = p.x - anchorX;
    const dz = p.z - anchorZ;
    const dist = Math.hypot(dx, dz);
    assert.ok(
      Math.abs(dist - SANCTUARY_ARC_RADIUS) < 1e-9,
      `${p.id}: expected radius ${SANCTUARY_ARC_RADIUS}, got ${dist}`,
    );
    assert.ok(dz <= 1e-9, `${p.id}: must sit on northern semicircle (dz=${dz})`);

    // Exact groundYAt snapping
    assert.equal(p.y, slopedGroundY(p.x, p.z), `${p.id}: y must match groundYAt(x, z) exactly`);

    // Inward-facing yaw: local +Z forward vector (sin(yaw), cos(yaw)) points straight toward anchor
    const yaw = p.yaw ?? 0;
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const toAnchorX = (anchorX - p.x) / dist;
    const toAnchorZ = (anchorZ - p.z) / dist;
    const dot = fx * toAnchorX + fz * toAnchorZ;
    assert.ok(
      dot > 0.999999,
      `${p.id}: yaw ${yaw.toFixed(4)} must face inward toward anchor (dot=${dot.toFixed(6)})`,
    );

    // Monotonic left-to-right arc order and non-overlapping plinth spacing
    if (i > 0) {
      const prev = placementsA[i - 1];
      assert.ok(p.x > prev.x, `${p.id}: arc x must advance monotonically left-to-right`);
      const chord = Math.hypot(p.x - prev.x, p.z - prev.z);
      assert.ok(chord > 1.25, `${p.id}: adjacent pedestals must keep clean clearance (chord=${chord.toFixed(3)})`);
    }
  }

  // Semicircle endpoints span full 180° (-R..+R on X, Z == anchorZ)
  assert.ok(Math.abs(placementsA[0].x - (anchorX - SANCTUARY_ARC_RADIUS)) < 1e-9);
  assert.ok(Math.abs(placementsA[12].x - (anchorX + SANCTUARY_ARC_RADIUS)) < 1e-9);
  assert.ok(Math.abs(placementsA[0].z - anchorZ) < 1e-9);
  assert.ok(Math.abs(placementsA[12].z - anchorZ) < 1e-9);

  // Explicit dim parameter is preserved
  const dim2 = buildSanctuaryTrophyPlacements(['trophy_void', 'trophy_void'], 0, 0, () => 90, 2);
  assert.equal(dim2.length, 1, 'duplicate ids must be deduplicated');
  assert.equal(dim2[0].dim, 2);
  assert.equal(dim2[0].y, 90);
});

test('BossTrophyGallery handles live sync transitions (0 -> 3 -> 13 -> 0) without scene leaks or NaN', () => {
  const scene = new THREE.Scene();
  const gallery = new BossTrophyGallery(scene, { maxDistance: 36, resonanceRadius: 5.5 });
  const flatGround = (x: number, z: number): number => 64 + Math.floor(Math.sin(x * 0.2 + z * 0.2));

  const spiedGeos = new Set<THREE.BufferGeometry>();
  const spiedMats = new Set<THREE.Material>();
  let disposedGeos = 0;
  let disposedMats = 0;

  const spyCurrentResources = (): void => {
    const { geos, mats } = collectMeshResources(gallery.group);
    for (const g of geos) {
      if (spiedGeos.has(g)) continue;
      spiedGeos.add(g);
      const orig = g.dispose.bind(g);
      g.dispose = () => {
        disposedGeos++;
        orig();
      };
    }
    for (const m of mats) {
      if (spiedMats.has(m)) continue;
      spiedMats.add(m);
      const orig = m.dispose.bind(m);
      m.dispose = () => {
        disposedMats++;
        orig();
      };
    }
  };

  // Stage 1: 0 trophies
  gallery.sync(buildSanctuaryTrophyPlacements([], 0, 0, flatGround, 0), 0);
  gallery.setPlayerPos(0, 64, 0);
  gallery.update(1 / 60);
  assert.equal(gallery.getCount(), 0);
  assert.equal(gallery.getActiveCount(), 0);
  assert.equal(gallery.group.children.length, 0);
  assertAllFinite(gallery.group, 'stage 0');

  // Stage 2: 0 -> 3 trophies
  const threeIds = collectOwnedTrophyIds([
    { k: 'trophy_colossus', n: 1 },
    { k: 'trophy_warden', n: 1 },
    { k: 'trophy_eclipse', n: 1 },
  ]);
  const threePlacements = buildSanctuaryTrophyPlacements(threeIds, 0, 0, flatGround, 0);
  gallery.sync(threePlacements, 0);
  spyCurrentResources();

  assert.equal(gallery.getCount(), 3);
  assert.equal(gallery.getActiveCount(), 3);
  assert.equal(gallery.group.children.length, 3);
  const retainedRoots = new Set<THREE.Object3D>(gallery.group.children);

  for (let i = 0; i < 15; i++) {
    gallery.setPlayerPos(0, 64, -3.5);
    gallery.update(1 / 60);
  }
  assertAllFinite(gallery.group, 'stage 3');

  // Stage 3: 3 -> 13 trophies (existing 3 meshes must be reused in-place, zero premature disposals)
  const thirteenIds = collectOwnedTrophyIds(BOSS_TROPHIES.map((t) => ({ k: t.id, n: 1 })));
  const thirteenPlacements = buildSanctuaryTrophyPlacements(thirteenIds, 0, 0, flatGround, 0);
  gallery.sync(thirteenPlacements, 0);
  spyCurrentResources();

  assert.equal(gallery.getCount(), 13);
  assert.equal(gallery.getActiveCount(), 13);
  assert.equal(gallery.group.children.length, 13);
  assert.equal(disposedGeos, 0, 'expanding 3 -> 13 must reuse existing 3 trophy geometries');
  assert.equal(disposedMats, 0, 'expanding 3 -> 13 must reuse existing 3 trophy materials');
  for (const prevRoot of retainedRoots) {
    assert.ok(
      gallery.group.children.includes(prevRoot),
      'existing trophy root Object3D should be reused across 3 -> 13 expansion',
    );
  }

  for (let i = 0; i < 20; i++) {
    gallery.setPlayerPos(0, 64, -4.0);
    gallery.update(1 / 60);
  }
  assertAllFinite(gallery.group, 'stage 13');

  // Dimension toggle hides & restores all 13 trophies cleanly
  gallery.setDim(1);
  assert.equal(gallery.getActiveCount(), 0);
  gallery.setDim(0);
  gallery.update(1 / 60);
  assert.equal(gallery.getActiveCount(), 13);

  // Stage 4: 13 -> 0 trophies (must dispose every single geometry and material without scene leaks)
  gallery.sync(buildSanctuaryTrophyPlacements([], 0, 0, flatGround, 0), 0);
  gallery.update(1 / 60);

  assert.equal(gallery.getCount(), 0);
  assert.equal(gallery.getActiveCount(), 0);
  assert.equal(gallery.group.children.length, 0);
  assert.equal(disposedGeos, spiedGeos.size, '13 -> 0 transition must dispose every geometry');
  assert.equal(disposedMats, spiedMats.size, '13 -> 0 transition must dispose every material');
  assertAllFinite(gallery.group, 'stage 0 after clear');

  // Final cleanup
  gallery.dispose();
  assert.equal(scene.children.includes(gallery.group), false);
});
