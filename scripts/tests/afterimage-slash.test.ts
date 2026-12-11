import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AfterimageView } from '../../src/render/afterimage';
import { SlashView } from '../../src/render/slashView';

test('AfterimageView uses zero BoxGeometry, zero AdditiveBlending, and sculpted multi-joint dash/dive rigs', () => {
  const view = new AfterimageView();
  let meshCount = 0;
  let boxCount = 0;
  let additiveCount = 0;

  view.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      meshCount++;
      if (obj.geometry instanceof THREE.BoxGeometry) boxCount++;
      const mat = obj.material;
      if (mat instanceof THREE.Material && mat.blending === THREE.AdditiveBlending) additiveCount++;
    }
  });

  assert.ok(meshCount >= 12 * 20, `expected rich sculpted pool meshes, got ${meshCount}`);
  assert.equal(boxCount, 0, 'AfterimageView must contain zero BoxGeometry meshes');
  assert.equal(additiveCount, 0, 'AfterimageView must contain zero AdditiveBlending materials');

  // Horizontal dash without wings
  view.spawn(1, 2, 3, 0.5, 0x6ad8ff, false, -1.2, 0.15, 0.4, 0.30);
  // Horizontal dash with sculpted wings (alternating stride)
  view.spawn(2, 2, 3, 0.5, 0xc77dff, true, -1.2, 0.15, 0.4, 0.30);
  // Meteor dive-slam pose (vy > 0.85)
  view.spawn(3, 5, 3, 0.5, 0xff9f43, true, 0, 1.5, 0, 0.24);
  assert.equal(view.activeCount, 3);

  const g0 = view.group.children[0] as THREE.Group;
  const g1 = view.group.children[1] as THREE.Group;
  const g2 = view.group.children[2] as THREE.Group;
  assert.equal(g0.visible, true);
  assert.equal(g1.visible, true);
  assert.equal(g2.visible, true);

  // Pelvis -> chest -> wing visibility check (wingL/wingR are last 2 children of chest)
  const chest0 = g0.children[0].children[0] as THREE.Group;
  const chest1 = g1.children[0].children[0] as THREE.Group;
  assert.equal(chest0.children[chest0.children.length - 1].visible, false, 'wings hidden when wings=false');
  assert.equal(chest1.children[chest1.children.length - 1].visible, true, 'wings visible when wings=true');

  // Verify dive pose pitches pelvis steeper than horizontal dash
  const pelvisDash = g0.children[0] as THREE.Group;
  const pelvisDive = g2.children[0] as THREE.Group;
  assert.ok(pelvisDive.rotation.x > pelvisDash.rotation.x, 'dive pose pitches pelvis forward more aggressively');

  // Advance until all phantoms dissolve cleanly
  for (let i = 0; i < 24; i++) view.update(1 / 60);
  assert.equal(view.activeCount, 0, 'all phantoms expire after maxLife');

  view.spawn(0, 0, 0, 0, 0xffffff, true);
  assert.equal(view.activeCount, 1);
  view.clear();
  assert.equal(view.activeCount, 0);
  view.dispose();
  assert.equal(view.group.children.length, 0);
});

test('SlashView renders dark-core NormalBlending combo crescents and shockwave rings with clean disposal', () => {
  const view = new SlashView();
  let additiveCount = 0;
  let shaderCount = 0;

  view.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      assert.ok(obj.material instanceof THREE.ShaderMaterial);
      shaderCount++;
      if (obj.material.blending === THREE.AdditiveBlending) additiveCount++;
    }
  });

  assert.equal(shaderCount, 10, 'pre-allocated 10-slot slash pool');
  assert.equal(additiveCount, 0, 'SlashView must use NormalBlending dark-core instead of AdditiveBlending');

  // Beat 0 (single diagonal slash)
  view.spawnSlash(0, 1.6, 0, 0, 0, 0, 0x7ce8ff, 0x3b6cff, 1.0);
  assert.equal(view.activeCount, 1);

  // Beat 2 (finisher spawns primary + secondary cross-arc)
  view.spawnSlash(0, 1.6, 0, 0, 0, 2, 0xffd166, 0xff5b5b, 1.15);
  assert.equal(view.activeCount, 3);

  // Expanding dark-core shockwave ring
  view.spawnRing(0, 0.2, 0, 0xc77dff, 0x4b248a, 0.8, 7.5, 0.45);
  assert.equal(view.activeCount, 4);

  // Ensure every active slot keeps uIntensity clamped <= 2.0
  for (const ch of view.group.children) {
    const m = ch as THREE.Mesh;
    const mat = m.material as THREE.ShaderMaterial;
    assert.ok(mat.uniforms.uIntensity.value <= 2.0, 'HDR intensity must stay clamped <= 2.0');
  }

  // Advance partway: slashes animate uProgress and expand scale
  view.update(0.12);
  assert.ok(view.activeCount > 0);

  // Advance past longest ring duration: all expire cleanly
  for (let i = 0; i < 30; i++) view.update(1 / 30);
  assert.equal(view.activeCount, 0);

  view.dispose();
  assert.equal(view.group.children.length, 0);
});
