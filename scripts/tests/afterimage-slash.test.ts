import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { AfterimageView } from '../../src/render/afterimage';
import { SlashView } from '../../src/render/slashView';

test('AfterimageView enforces <= 1.80 HDR clamp, depth prepass, contralateral sprint swing, grounded minY, DoubleSide slipstream, zero BoxGeometry & zero AdditiveBlending', () => {
  const src = fs.readFileSync(path.resolve('src/render/afterimage.ts'), 'utf8');
  assert.match(src, /min\(col,\s*vec3\(1\.80\)\)/, 'AfterimageView fragment shaders must strictly clamp HDR to vec3(1.80)');
  assert.doesNotMatch(src, /vec3\(1\.85\)|vec3\(2\.0\)/, 'AfterimageView must not contain 1.85 or 2.0 HDR clamps');

  const view = new AfterimageView();
  let meshCount = 0;
  let boxCount = 0;
  let additiveCount = 0;
  let depthPrepassCount = 0;
  let fresnelLessEqualCount = 0;
  let doubleSideSlipstreamCount = 0;

  view.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      meshCount++;
      if (obj.geometry instanceof THREE.BoxGeometry) boxCount++;
      const mat = obj.material;
      if (mat instanceof THREE.Material) {
        if (mat.blending === THREE.AdditiveBlending) additiveCount++;
        if (mat.colorWrite === false && mat.depthWrite === true) depthPrepassCount++;
        if (obj.name !== 'slipstream' && mat.colorWrite === true && mat.depthFunc === THREE.LessEqualDepth && mat.depthWrite === false) {
          fresnelLessEqualCount++;
        }
        if (obj.name === 'slipstream' && mat.side === THREE.DoubleSide && mat.blending === THREE.NormalBlending) {
          doubleSideSlipstreamCount++;
        }
      }
      if (mat instanceof THREE.ShaderMaterial && mat.colorWrite) {
        assert.match(mat.fragmentShader, /vec3\(1\.80\)/, 'every visible AfterimageView shader must clamp <= 1.80');
      }
    }
  });

  assert.ok(meshCount >= 12 * 24, `expected rich sculpted pool meshes with depth prepass, got ${meshCount}`);
  assert.equal(boxCount, 0, 'AfterimageView must contain zero BoxGeometry meshes');
  assert.equal(additiveCount, 0, 'AfterimageView must contain zero AdditiveBlending materials');
  assert.ok(depthPrepassCount >= 12 * 20, 'AfterimageView must run a depth-only prepass to eliminate internal joint X-ray rings');
  assert.equal(fresnelLessEqualCount, depthPrepassCount, 'every depth-prepassed mesh must pair with a LessEqualDepth Fresnel pass');
  assert.equal(doubleSideSlipstreamCount, 12, 'every ghost must have a DoubleSide NormalBlending slipstream ribbon');

  // Horizontal dash without wings (stride = +1)
  view.spawn(0, 0, 0, 0, 0x6ad8ff, false, -1.2, 0.15, 0.4, 0.30);
  // Horizontal dash with sculpted wings (alternating stride = -1)
  view.spawn(2, 0, 3, 0.5, 0xc77dff, true, -1.2, 0.15, 0.4, 0.30);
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

  // Verify contralateral sprint arm-leg counter-swing across BOTH alternating stride frames
  for (const [label, g] of [['stride+1', g0], ['stride-1', g1]] as const) {
    const hipL = g.getObjectByName('hipL') as THREE.Group;
    const hipR = g.getObjectByName('hipR') as THREE.Group;
    const armL = g.getObjectByName('armL') as THREE.Group;
    const armR = g.getObjectByName('armR') as THREE.Group;
    const capeUpper = g.getObjectByName('capeUpper') as THREE.Group;
    const capeLower = g.getObjectByName('capeLower') as THREE.Group;
    assert.ok(hipL && hipR && armL && armR && capeUpper && capeLower, `${label}: articulated joints must exist`);
    assert.ok(
      hipL.rotation.x * armL.rotation.x < 0,
      `${label}: left arm (${armL.rotation.x.toFixed(2)}) must counter-swing opposite left leg (${hipL.rotation.x.toFixed(2)})`,
    );
    assert.ok(
      hipR.rotation.x * armR.rotation.x < 0,
      `${label}: right arm (${armR.rotation.x.toFixed(2)}) must counter-swing opposite right leg (${hipR.rotation.x.toFixed(2)})`,
    );
    assert.ok(capeUpper.rotation.x >= 0.25 && capeUpper.rotation.x <= 0.38, `${label}: capeUpper sweep should drape organically`);
    assert.ok(capeLower.rotation.x >= 0.15 && capeLower.rotation.x <= 0.28, `${label}: capeLower sweep should drape organically`);

    // Grounded Dash Stride clearance check: minY >= -0.005 (zero floor clip!)
    g.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(g);
    assert.ok(box.min.y >= -0.005, `${label}: Dash Stride minY (${box.min.y.toFixed(4)}) must not clip into floor`);
  }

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

test('SlashView enforces <= 1.80 HDR clamp, smooth harmonic streaks, deep dark-core rings, NormalBlending, and clean disposal', () => {
  const src = fs.readFileSync(path.resolve('src/render/slashView.ts'), 'utf8');
  assert.match(src, /min\(col,\s*vec3\(1\.80\)\)/, 'SlashView fragment shader must strictly clamp HDR to vec3(1.80)');
  assert.doesNotMatch(src, /vec3\(2\.0\)|vec3\(1\.85\)/, 'SlashView must not contain 2.0 or 1.85 HDR clamps');
  assert.doesNotMatch(src, /hash\(floor\(/, 'SlashView must use smooth harmonic streaks instead of blocky floor grain');

  const view = new SlashView();
  let additiveCount = 0;
  let shaderCount = 0;

  view.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      assert.ok(obj.material instanceof THREE.ShaderMaterial);
      shaderCount++;
      if (obj.material.blending === THREE.AdditiveBlending) additiveCount++;
      const clamps = obj.material.fragmentShader.match(/min\(col,\s*vec3\(1\.80\)\)/g) ?? [];
      assert.equal(clamps.length, 2, 'both shockwave ring and slash branches must clamp output to vec3(1.80)');
    }
  });

  assert.equal(shaderCount, 10, 'pre-allocated 10-slot slash pool');
  assert.equal(additiveCount, 0, 'SlashView must use NormalBlending dark-core instead of AdditiveBlending');

  // Beat 0 (single diagonal slash)
  view.spawnSlash(0, 1.6, 0, 0, 0, 0, 0x7ce8ff, 0x3b6cff, 1.0);
  assert.equal(view.activeCount, 1);

  // Beat 2 (finisher spawns primary + secondary cross-arc, including white-hot 0xffffff test)
  view.spawnSlash(0, 1.6, 0, 0, 0, 2, 0xffffff, 0xffe27a, 1.15);
  assert.equal(view.activeCount, 3);

  // Expanding dark-core shockwave ring on white-hot hit
  view.spawnRing(0, 0.2, 0, 0xffffff, 0xffe27a, 0.8, 7.5, 0.45);
  assert.equal(view.activeCount, 4);

  // Ensure every active slot keeps uIntensity strictly clamped <= 1.65 (peak HDR <= 1.78 <= 1.80)
  for (const ch of view.group.children) {
    const m = ch as THREE.Mesh;
    const mat = m.material as THREE.ShaderMaterial;
    assert.ok(mat.uniforms.uIntensity.value <= 1.65, `HDR intensity (${mat.uniforms.uIntensity.value}) must stay <= 1.65`);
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
