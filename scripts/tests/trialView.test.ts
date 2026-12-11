// Unit tests for Sculpted 3D Crucible Trial & Boss Rush View (`TrialView`):
// verifies strict zero-BoxGeometry / zero-AdditiveBlending / clamped-HDR craft rules,
// active gate sync, diegetic wave pillars, modifier crests, dark-core bursts,
// dissolve transitions, world altar scanner, clear(), and clean disposal.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { B } from '../../src/data/blocks';
import { TrialView, type TrialWorldReader } from '../../src/render/trialView';

const TRIAL_VIEW_SRC = path.resolve(process.cwd(), 'src/render/trialView.ts');

function assertClampedMaterialColors(root: THREE.Object3D, label: string): void {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      assert.notEqual(
        mat.blending,
        THREE.AdditiveBlending,
        `${label}: AdditiveBlending is forbidden on TrialView materials`,
      );
      if (mat instanceof THREE.MeshBasicMaterial) {
        const c = mat.color;
        assert.ok(
          Number.isFinite(c.r) && Number.isFinite(c.g) && Number.isFinite(c.b),
          `${label}: MeshBasicMaterial color must be finite`,
        );
        assert.ok(
          c.r <= 2.2001 && c.g <= 2.2001 && c.b <= 2.2001,
          `${label}: MeshBasicMaterial color (${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)}) must be <= 2.2`,
        );
      } else if (mat instanceof THREE.ShaderMaterial) {
        for (const [uName, uniform] of Object.entries(mat.uniforms)) {
          if (uniform?.value instanceof THREE.Color) {
            const c = uniform.value;
            assert.ok(
              Number.isFinite(c.r) && Number.isFinite(c.g) && Number.isFinite(c.b),
              `${label}: ShaderMaterial uniform ${uName} must be finite`,
            );
            assert.ok(
              c.r <= 2.2001 && c.g <= 2.2001 && c.b <= 2.2001,
              `${label}: ShaderMaterial uniform ${uName} (${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)}) must be <= 2.2`,
            );
          }
        }
      }
    }
  });
}

function getInternals(view: TrialView) {
  const v = view as unknown as {
    pedestals: Array<{
      active: boolean;
      x: number;
      y: number;
      z: number;
      group: THREE.Group;
      keystone: THREE.Group;
      collar: THREE.Group;
    }>;
    gateRoot: THREE.Group;
    portalMat: THREE.ShaderMaterial;
    gyroRings: THREE.Group[];
    modCrests: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }>;
    wavePillars: Array<{
      root: THREE.Group;
      crystal: THREE.Mesh;
      beam: THREE.Mesh;
      ring: THREE.Mesh;
      crystalMat: THREE.MeshBasicMaterial;
      beamMat: THREE.ShaderMaterial;
      ignited: boolean;
      igniteLerp: number;
    }>;
    arenaRing: THREE.Mesh;
    bursts: Array<{
      active: boolean;
      age: number;
      duration: number;
      group: THREE.Group;
      ring: THREE.Mesh;
      sheath: THREE.Mesh;
      shards: Array<{ mesh: THREE.Mesh }>;
    }>;
  };
  return v;
}

// ----------------------------------------------------------------------------
// 1. Strict Sculpted 3D Craft Rules (Source Audit + Runtime Scene Graph Audit)
// ----------------------------------------------------------------------------

test('TrialView enforces zero BoxGeometry, zero AdditiveBlending, sculpted geometry density, and clamped <= 2.2 HDR', () => {
  const src = fs.readFileSync(TRIAL_VIEW_SRC, 'utf8');
  assert.equal(/\bBoxGeometry\b/.test(src), false, 'src/render/trialView.ts must contain ZERO BoxGeometry');
  assert.equal(/\bBoxBufferGeometry\b/.test(src), false, 'src/render/trialView.ts must contain ZERO BoxBufferGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(src), false, 'src/render/trialView.ts must contain ZERO AdditiveBlending');

  const scene = new THREE.Scene();
  const view = new TrialView(scene);

  let meshCount = 0;
  let totalVerts = 0;
  let boxCount = 0;
  view.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      meshCount++;
      if (obj.geometry instanceof THREE.BoxGeometry || obj.geometry.type === 'BoxGeometry') {
        boxCount++;
      }
      const pos = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
      assert.ok(pos && pos.count > 0, 'every sculpted mesh must have a non-empty position attribute');
      totalVerts += pos!.count;
      for (let i = 0; i < pos!.count; i++) {
        assert.ok(
          Number.isFinite(pos!.getX(i)) && Number.isFinite(pos!.getY(i)) && Number.isFinite(pos!.getZ(i)),
          'every vertex coordinate must be finite',
        );
      }
    }
  });

  assert.equal(boxCount, 0, 'TrialView must have zero BoxGeometry instances at runtime');
  assert.ok(meshCount >= 100, `TrialView must build rich sculpted scene meshes (got ${meshCount})`);
  assert.ok(totalVerts >= 5000, `TrialView must have high-detail sculpted vertices (got ${totalVerts})`);
  assertClampedMaterialColors(view.group, 'initial');

  // Verify clamped HDR across every tier palette, full modifier mask, and active burst
  const tierColors = [0x5ee88a, 0xc86aff, 0x58e4ff, 0xffc448, 0xff5a6a];
  let t = 0;
  for (let tierIdx = 0; tierIdx < tierColors.length; tierIdx++) {
    view.sync(2, tierIdx, 3, 4, 0, 64, 0, 18, 0b1111, tierColors[tierIdx]);
    for (let step = 0; step < 5; step++) {
      t += 0.05;
      view.update(0.05, t);
    }
    assertClampedMaterialColors(view.group, `tier_${tierIdx}`);
  }

  view.dispose();
  assert.equal(scene.children.includes(view.group), false);
});

// ----------------------------------------------------------------------------
// 2. Interactive Sync, Wave Pillars, Modifier Crest Crystals & sync(0) Hide
// ----------------------------------------------------------------------------

test('TrialView sync(1) activates gate, arena ring, gyro rings, exact wave pillars, and modifier crests; sync(0) hides immediately', () => {
  const scene = new THREE.Scene();
  const view = new TrialView(scene);
  const internal = getInternals(view);

  assert.equal(scene.children.includes(view.group), true);
  assert.equal(view.getState().active, false);
  assert.equal(internal.gateRoot.visible, false);

  // Activate Rift trial at Wave 2 of 4 with all 4 modifiers enabled (modMask = 0b1111)
  view.sync(1, 2, 2, 4, 12, 64, -8, 18, 0b1111, 0x58e4ff);
  const st = view.getState();
  assert.equal(st.active, true);
  assert.equal(st.tierIdx, 2);
  assert.equal(st.wave, 2);
  assert.equal(st.totalWaves, 4);
  assert.equal(st.radius, 18);
  assert.equal(st.modMask, 0b1111);
  assert.equal(internal.gateRoot.visible, true);
  assert.deepEqual(internal.gateRoot.position.toArray(), [12, 64, -8]);

  // Animate so emerge & wave-pillar ignition lerps settle and gyro rings spin
  const gyroRotBefore = internal.gyroRings.map((r) => r.rotation.y);
  let t = 0;
  for (let i = 0; i < 12; i++) {
    t += 0.08;
    view.update(0.08, t);
  }

  // Arena boundary ring scales with arena radius
  assert.ok(internal.arenaRing.scale.x > 18 * 2.0, `arena ring must span arena diameter (got ${internal.arenaRing.scale.x})`);

  // All 3 gyroscopic rune rings animate cleanly
  assert.equal(internal.gyroRings.length, 3);
  for (let i = 0; i < 3; i++) {
    assert.notEqual(internal.gyroRings[i].rotation.y, gyroRotBefore[i], `gyro ring ${i} must rotate on update`);
    assert.ok(Number.isFinite(internal.gyroRings[i].rotation.y));
  }

  // Exactly 4 of 6 wave pillars are visible, and exactly 2 (wave=2) are lit with active energy beams
  const visiblePillars = internal.wavePillars.filter((wp) => wp.root.visible);
  const ignitedPillars = visiblePillars.filter((wp) => wp.ignited);
  const litBeams = visiblePillars.filter((wp) => wp.beam.visible);
  assert.equal(visiblePillars.length, 4, 'must display exactly totalWaves (4) wave pillars');
  assert.equal(ignitedPillars.length, 2, 'must ignite exactly wave (2) pillars');
  assert.equal(litBeams.length, 2, 'exactly 2 ignited pillars must show active vertical energy beams');
  for (let i = 0; i < 4; i++) {
    const c = internal.wavePillars[i].crystalMat.color;
    const peak = Math.max(c.r, c.g, c.b);
    if (i < 2) assert.ok(peak > 1.0, `ignited pillar ${i} crystal must glow HDR (got ${peak.toFixed(2)})`);
    else assert.ok(peak < 0.35, `standby pillar ${i} crystal must stay dark obsidian (got ${peak.toFixed(2)})`);
  }

  // All 4 modifier crest crystals lit when modMask = 0b1111
  assert.equal(internal.modCrests.length, 4);
  for (let m = 0; m < 4; m++) {
    const c = internal.modCrests[m].mat.color;
    assert.ok(Math.max(c.r, c.g, c.b) > 1.0, `mod crest ${m} must be lit for modMask=0b1111`);
    assert.ok(internal.modCrests[m].mesh.scale.x > 0.98, `lit mod crest ${m} must scale up`);
  }

  // Advance to Wave 3 with partial modMask = 0b0101 (bits 0 and 2 active)
  view.sync(1, 2, 3, 4, 12, 64, -8, 18, 0b0101, 0x58e4ff);
  for (let i = 0; i < 12; i++) {
    t += 0.08;
    view.update(0.08, t);
  }
  assert.equal(internal.wavePillars.filter((wp) => wp.root.visible && wp.beam.visible).length, 3);
  for (let m = 0; m < 4; m++) {
    const c = internal.modCrests[m].mat.color;
    const expectedLit = (0b0101 & (1 << m)) !== 0;
    if (expectedLit) assert.ok(Math.max(c.r, c.g, c.b) > 1.0, `mod crest ${m} should be lit`);
    else assert.ok(Math.max(c.r, c.g, c.b) < 0.35, `mod crest ${m} should be dark`);
  }

  // sync(0) hides the active gate immediately
  view.sync(0, 2, 0, 4, 12, 64, -8, 18, 0, 0x58e4ff);
  assert.equal(view.getState().active, false);
  assert.equal(internal.gateRoot.visible, false);

  view.dispose();
});

// ----------------------------------------------------------------------------
// 3. Dark-Core Activation Burst (sync 2) & Clear Dissolve (sync 3)
// ----------------------------------------------------------------------------

test('TrialView sync(2) fires dark-core activation burst and sync(3) celebrates and dissolves gate cleanly after ~2.6s', () => {
  const scene = new THREE.Scene();
  const view = new TrialView(scene);
  const internal = getInternals(view);

  // State 2: activation burst
  view.sync(2, 1, 1, 3, 20, 64, 10, 16, 0b0011, 0xc86aff);
  assert.equal(internal.gateRoot.visible, true);
  const activeBursts = internal.bursts.filter((b) => b.active && b.group.visible);
  assert.equal(activeBursts.length, 1, 'sync(2) must fire an active dark-core burst');
  const burst = activeBursts[0];
  const initialRingScale = burst.ring.scale.x;

  let t = 0;
  for (let i = 0; i < 4; i++) {
    t += 0.1;
    view.update(0.1, t);
  }
  assert.ok(burst.ring.scale.x > initialRingScale * 3, 'burst shockwave ring must expand radially over update(dt, t)');
  for (const sh of burst.shards) {
    assert.ok(
      Number.isFinite(sh.mesh.position.x) &&
        Number.isFinite(sh.mesh.position.y) &&
        Number.isFinite(sh.mesh.position.z),
      'burst shard positions must remain finite',
    );
  }

  // Complete activation burst (~1.15s duration)
  for (let i = 0; i < 10; i++) {
    t += 0.1;
    view.update(0.1, t);
  }
  assert.equal(burst.active, false, 'activation burst must complete and deactivate after its duration');
  assert.equal(burst.group.visible, false);

  // State 3: clear celebration burst + ~2.5s graceful gate dissolve
  view.sync(3, 1, 3, 3, 20, 64, 10, 16, 0b0011, 0xc86aff);
  assert.equal(view.getState().active, false);
  assert.equal(internal.gateRoot.visible, true, 'gate must remain visible while dissolving');
  assert.equal(
    internal.bursts.filter((b) => b.active && b.group.visible).length,
    1,
    'sync(3) must fire a clear celebration burst',
  );

  // Mid-dissolve (~1.0s): still visible with dissolve progress advancing
  for (let i = 0; i < 10; i++) {
    t += 0.1;
    view.update(0.1, t);
  }
  assert.equal(internal.gateRoot.visible, true, 'gate should still be dissolving at 1.0s');
  const midProgress = internal.portalMat.uniforms.uProgress.value as number;
  assert.ok(midProgress > 0.25 && midProgress < 0.75, `dissolve progress at 1.0s should be mid-range (got ${midProgress.toFixed(2)})`);

  // Finish dissolve (~2.6s total)
  for (let i = 0; i < 17; i++) {
    t += 0.1;
    view.update(0.1, t);
  }
  assert.equal(internal.gateRoot.visible, false, 'gate must hide back to idle after ~2.6s dissolve');
  assert.equal(internal.bursts.some((b) => b.active), false, 'celebration burst must finish cleanly');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 4. World Scanner Pedestals, clear(), and dispose()
// ----------------------------------------------------------------------------

test('TrialView world scanner detects B.trial_altar voxels, animates sculpted pedestals, and clear()/dispose() clean up', () => {
  const scene = new THREE.Scene();
  const view = new TrialView(scene);
  const internal = getInternals(view);

  const mockWorld: TrialWorldReader = {
    getBlock(x, y, z) {
      return x === 5 && y === 64 && z === -3 ? B.trial_altar : 0;
    },
  };

  view.update(0.05, 0.2, mockWorld, 5, 64, -3, 0);
  const visiblePedestals = internal.pedestals.filter((p) => p.active && p.group.visible);
  assert.equal(visiblePedestals.length, 1, 'world scanner must display 1 sculpted pedestal for the nearby trial_altar');
  assert.deepEqual(visiblePedestals[0].group.position.toArray(), [5.5, 64, -2.5]);

  const keystoneRot0 = visiblePedestals[0].keystone.rotation.y;
  view.update(0.1, 0.8, mockWorld, 5, 64, -3, 0);
  assert.notEqual(
    visiblePedestals[0].keystone.rotation.y,
    keystoneRot0,
    'hovering keystone on sculpted pedestal must rotate smoothly',
  );

  // Activate gate + burst simultaneously, then verify clear() resets all active visual state
  view.sync(2, 0, 1, 3, 5.5, 64, -2.5, 16, 0b1111, 0x5ee88a);
  assert.equal(internal.gateRoot.visible, true);
  assert.equal(internal.bursts.some((b) => b.active), true);

  view.clear();
  assert.equal(view.getState().active, false);
  assert.equal(internal.gateRoot.visible, false);
  assert.equal(internal.bursts.some((b) => b.active || b.group.visible), false);
  assert.equal(internal.pedestals.some((p) => p.active || p.group.visible), false);

  // dispose() cleanly removes view.group from scene without throwing
  assert.doesNotThrow(() => view.dispose());
  assert.equal(scene.children.includes(view.group), false);
  assert.equal(scene.children.length, 0);
});
