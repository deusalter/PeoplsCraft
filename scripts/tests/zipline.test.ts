// Unit tests for Pure 3D Sky-Cable Zipline Sim (`src/sim/zipline.ts`)
// and 3D Glowing Sky-Cable Network Renderer (`src/render/ziplineView.ts`).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  ZIPLINE_MAX_DIST,
  ZIPLINE_SPEED,
  ziplinePlaced,
  ziplineBroken,
  findZiplinePartner,
  ziplineLinks,
  startZiplineRide,
  stepZiplineRide,
  type ZiplinePost,
} from '../../src/sim/zipline';
import { ZiplineView } from '../../src/render/ziplineView';

test('ziplinePlaced, ziplineBroken, findZiplinePartner, and ziplineLinks deduplication', () => {
  const posts: ZiplinePost[] = [];

  // Place & deduplicate posts
  assert.equal(ziplinePlaced(posts, 0, 0, 64, 0), true);
  assert.equal(ziplinePlaced(posts, 0, 0, 64, 0), false, 'duplicate post rejected');
  assert.equal(ziplinePlaced(posts, 0, 20, 64, 0), true);   // East (+X), dist 20
  assert.equal(ziplinePlaced(posts, 0, 0, 64, 15), true);   // South (+Z), dist 15
  assert.equal(ziplinePlaced(posts, 0, -10, 64, 0), true);  // West (-X), dist 10
  assert.equal(ziplinePlaced(posts, 0, 60, 64, 0), true);   // Too far from origin (60 > 48), within 40 of East post
  assert.equal(ziplinePlaced(posts, 0, 1, 64, 0), true);    // Too close to origin (dist 1 < 3)
  assert.equal(ziplinePlaced(posts, 1, 5, 64, 0), true);    // Other realm (dim 1)

  // Looking East (+X) from origin picks (20, 64, 0), ignoring (1, 64, 0) < 3 and (60, 64, 0) > 48
  const east = findZiplinePartner(posts, 0, 0, 64, 0, 1, 0);
  assert.deepEqual(east, [0, 20, 64, 0], 'picks East partner aligned with look vector');

  // Looking South (+Z) from origin picks (0, 64, 15)
  const south = findZiplinePartner(posts, 0, 0, 64, 0, 0, 1);
  assert.deepEqual(south, [0, 0, 64, 15], 'picks South partner aligned with look vector');

  // Looking North (-Z) from origin: no partner in front -> falls back to nearest valid partner (-10, 64, 0)
  const fallback = findZiplinePartner(posts, 0, 0, 64, 0, 0, -1);
  assert.deepEqual(fallback, [0, -10, 64, 0], 'falls back to nearest valid partner when none in front');

  // Out-of-range check: isolated post > ZIPLINE_MAX_DIST away has no partner
  const farOrigin = findZiplinePartner(posts, 0, 200, 64, 200, 1, 0);
  assert.equal(farOrigin, null, 'returns null when all posts exceed ZIPLINE_MAX_DIST');
  assert.equal(ZIPLINE_MAX_DIST, 48);

  // Realm isolation: single post in dim 1 has no partner
  assert.equal(findZiplinePartner(posts, 1, 5, 64, 0, 1, 0), null, 'ignores posts in other dims');

  // Remove the too-close dummy post so we can verify ziplineLinks cleanly
  assert.equal(ziplineBroken(posts, 0, 1, 64, 0), true);
  assert.equal(ziplineBroken(posts, 0, 1, 64, 0), false, 'breaking missing post returns false');

  // Build links in dim 0: verify deduplication, distance bounds, and determinism
  const links = ziplineLinks(posts, 0);
  assert.ok(links.length >= 3, `expected at least 3 links in dim 0, got ${links.length}`);
  const pairKeys = new Set<string>();
  for (const [a, b] of links) {
    assert.equal(a[0], 0);
    assert.equal(b[0], 0);
    const d = Math.hypot(b[1] - a[1], b[2] - a[2], b[3] - a[3]);
    assert.ok(d >= 3 && d <= ZIPLINE_MAX_DIST, `link distance ${d} must be in [3, ${ZIPLINE_MAX_DIST}]`);
    const k1 = `${a.join(',')}|${b.join(',')}`;
    const k2 = `${b.join(',')}|${a.join(',')}`;
    assert.equal(pairKeys.has(k1), false, `duplicate link ${k1}`);
    assert.equal(pairKeys.has(k2), false, `reversed duplicate link ${k2}`);
    pairKeys.add(k1);
  }

  // Reversed input order produces identical deterministic link set
  const reversedLinks = ziplineLinks([...posts].reverse(), 0);
  assert.deepEqual(reversedLinks, links, 'ziplineLinks is deterministic regardless of post insertion order');

  // Triangle of 3 posts -> exactly 3 deduplicated links (each connects to 2 nearest)
  const tri: ZiplinePost[] = [
    [0, 0, 70, 0],
    [0, 12, 70, 0],
    [0, 6, 70, 10],
  ];
  assert.equal(ziplineLinks(tri, 0).length, 3, 'triangle produces exactly 3 deduplicated cables');
});

test('startZiplineRide and stepZiplineRide traverse smoothly from A to B with catenary sag', () => {
  const posts: ZiplinePost[] = [];
  ziplinePlaced(posts, 0, 10, 80, 10);
  ziplinePlaced(posts, 0, 32, 86, 10); // dx = 22, dy = 6, dz = 0

  const ride = startZiplineRide(posts, 0, 10, 80, 10, 1, 0);
  assert.ok(ride, 'expected valid zipline ride');
  assert.equal(ride.dim, 0);
  assert.equal(ride.ax, 10.5);
  assert.equal(ride.ay, 81.35);
  assert.equal(ride.az, 10.5);
  assert.equal(ride.bx, 32.5);
  assert.equal(ride.by, 87.35);
  assert.equal(ride.bz, 10.5);
  assert.ok(Math.abs(ride.len - Math.hypot(22, 6, 0)) < 1e-6);

  // Step halfway along the cable and verify catenary sag dips below straight-line interpolation
  const halfTime = (ride.len * 0.5) / ZIPLINE_SPEED;
  const mid = stepZiplineRide(ride, halfTime);
  assert.equal(mid.done, false);
  assert.ok(Math.abs(ride.t - 0.5) < 1e-6);
  const linearY = ride.ay + (ride.by - ride.ay) * ride.t;
  const expectedSag = -Math.sin(ride.t * Math.PI) * Math.min(1.6, ride.len * 0.04);
  assert.ok(mid.y < linearY - 0.5, `expected noticeable catenary sag at midpoint (y=${mid.y}, linearY=${linearY})`);
  assert.ok(Math.abs((mid.y - linearY) - expectedSag) < 1e-6, 'sag matches exact catenary formula');

  // Step cleanly to completion in small ticks
  let last = mid;
  let guard = 0;
  while (!last.done && guard < 100) {
    const prevX = last.x;
    last = stepZiplineRide(ride, 0.05);
    assert.ok(last.x >= prevX, 'monotonic progress toward destination X');
    guard++;
  }
  assert.equal(last.done, true, 'ride finishes cleanly');
  assert.equal(ride.t, 1);
  assert.ok(Math.abs(last.x - ride.bx) < 1e-6);
  assert.ok(Math.abs(last.y - ride.by) < 1e-6);
  assert.ok(Math.abs(last.z - ride.bz) < 1e-6);

  // Returns null if no valid partner exists
  assert.equal(startZiplineRide(posts, 2, 10, 80, 10, 1, 0), null);
});

test('ZiplineView renders linked cables for active dim, animates HDR beads, switches dims, and disposes cleanly', () => {
  const scene = new THREE.Scene();
  const view = new ZiplineView(scene);

  assert.equal(scene.children.includes(view.group), true, 'view.group added to scene');
  assert.equal(view.group.frustumCulled, false, 'view.group has frustumCulled = false');
  assert.equal(view.cableCount(), 0, 'starts with 0 active cables');

  const posts: ZiplinePost[] = [
    [0, 0, 70, 0],
    [0, 24, 74, 0],
    [0, 24, 72, 24],
    [1, -10, 50, -10],
    [1, 10, 50, -10],
  ];

  // Dim 0 has 3 posts -> 3 cables
  view.setPosts(posts, 0);
  assert.equal(view.cableCount(), 3, 'dim 0 renders 3 linked cables');

  const cable0 = view.group.getObjectByName('zipline_cable_0');
  const cable3 = view.group.getObjectByName('zipline_cable_3');
  const bead0 = view.group.getObjectByName('zipline_bead_0') as THREE.Mesh | undefined;
  assert.ok(cable0 && cable3 && bead0, 'pooled cable groups and HDR beads exist');
  assert.equal(cable0.visible, true);
  assert.equal(cable3.visible, false, 'unused cable slots remain hidden');

  // Verify clamped HDR bead material properties (rich cyan <= 2.2 RGB, toneMapped: false)
  const beadMat = bead0.material as THREE.MeshBasicMaterial;
  assert.equal(beadMat.toneMapped, false, 'bead material has toneMapped = false');
  assert.ok(beadMat.color.b > 1.8 && beadMat.color.b <= 2.21, `bead blue clamped HDR (${beadMat.color.b})`);
  assert.ok(beadMat.color.g > 1.4 && beadMat.color.g <= 2.21, `bead green clamped HDR (${beadMat.color.g})`);
  assert.ok(beadMat.color.r > 0.5 && beadMat.color.r < beadMat.color.b, `bead red cyan-balanced (${beadMat.color.r})`);

  // Animate beads across time and confirm bead position moves along the cable
  view.update(0.0);
  const posT0 = bead0.position.clone();
  view.update(0.35);
  const posT1 = bead0.position.clone();
  assert.ok(posT0.distanceTo(posT1) > 1.0, `HDR energy bead must slide along cable (moved ${posT0.distanceTo(posT1).toFixed(2)})`);

  // Switch active realm to dim 1 -> only 1 cable visible
  view.setPosts(posts, 1);
  assert.equal(view.cableCount(), 1, 'dim 1 renders 1 linked cable');
  assert.equal(cable0.visible, true);
  assert.equal(view.group.getObjectByName('zipline_cable_1')?.visible, false);

  // Empty dim -> 0 cables
  view.setPosts(posts, 99);
  assert.equal(view.cableCount(), 0);
  assert.equal(cable0.visible, false);

  // Dispose removes group from scene cleanly
  view.dispose();
  assert.equal(scene.children.includes(view.group), false, 'view.group removed from scene on dispose');
});
