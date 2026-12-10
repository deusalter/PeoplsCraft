// Unit tests for 3D HDR Weapon Resonance Ultimate VFX (`UltView`)
// and Articulated 3D Rideable Mount Models (`MountView`).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { UltView } from '../../src/render/ultView';
import { MountView, type MountKey } from '../../src/render/mountView';

test('UltView triggers all 4 ultimate kinds (0..3), drives Liberation camera whip, and cleans up after expiry', () => {
  const scene = new THREE.Scene();
  const ult = new UltView(scene);
  const cam = new THREE.PerspectiveCamera(75, 16 / 9, 0.08, 1200);
  const baseFov = 75;

  assert.equal(scene.children.includes(ult.group), true, 'ult.group added to scene');
  assert.equal(ult.group.frustumCulled, false, 'ult.group has frustumCulled = false');
  assert.equal(ult.activeCount(), 0, 'starts with 0 active ultimates');

  // Idle camera call returns zeros and leaves FOV untouched
  const idleFx = ult.applyCamera(cam, baseFov);
  assert.deepEqual(idleFx, { letterbox: 0, flash: 0, bloomBoost: 0 });
  assert.equal(cam.fov, baseFov);

  // Trigger all 4 ultimate kinds: 0=judgment, 1=starfall, 2=singularity, 3=stampede
  ult.trigger(0, 0, 10, -6, 0, -1, 0xff4466, false);
  ult.trigger(1, 8, 10, -8, 1, 0, 0x44ccff, false);
  ult.trigger(2, -8, 10, -8, -1, 0, 0xaa44ff, false);
  // Non-local triggers must NOT start camera whip
  const nonLocalFx = ult.applyCamera(cam, baseFov);
  assert.equal(nonLocalFx.letterbox, 0);
  assert.equal(nonLocalFx.flash, 0);
  assert.equal(nonLocalFx.bloomBoost, 0);

  // Trigger kind 3 as local player -> starts 0.85s WuWa Liberation camera whip
  ult.trigger(3, 0, 10, 6, 0, 1, 0x55ee88, true);
  assert.equal(ult.activeCount(), 4, 'all 4 ultimate kinds simultaneously active');

  // Phase 1 (0.00 - 0.28s): tight FOV zoom-in (-10 deg), dutch-tilt roll, letterbox peek
  let t = 0;
  for (let i = 0; i < 4; i++) {
    t += 0.05;
    ult.update(0.05, t);
  }
  // t = 0.20s
  const zoomFx = ult.applyCamera(cam, baseFov);
  assert.ok(cam.fov < baseFov - 4, `expected FOV zoom-in during 0..0.28s (got ${cam.fov.toFixed(2)})`);
  assert.ok(cam.rotation.z > 0.02, `expected positive dutch-tilt roll (got ${cam.rotation.z.toFixed(4)})`);
  assert.ok(zoomFx.letterbox > 0.03, `expected cinema letterbox > 0.03 (got ${zoomFx.letterbox.toFixed(4)})`);
  assert.ok(zoomFx.bloomBoost > 0.1, `expected bloomBoost > 0.1 (got ${zoomFx.bloomBoost.toFixed(4)})`);

  // Phase 2 (0.28 - 0.46s): impact FOV punch (+11 deg), flash pulse, roll snap
  for (let i = 0; i < 3; i++) {
    t += 0.04;
    ult.update(0.04, t);
  }
  // t = 0.32s
  const punchFx = ult.applyCamera(cam, baseFov);
  assert.ok(cam.fov > baseFov + 3, `expected impact FOV punch > baseFov+3 (got ${cam.fov.toFixed(2)})`);
  assert.ok(punchFx.flash > 0.05, `expected impact flash pulse > 0.05 (got ${punchFx.flash.toFixed(4)})`);
  assert.ok(punchFx.letterbox > 0, `expected letterbox still active at impact (got ${punchFx.letterbox.toFixed(4)})`);
  assert.ok(punchFx.bloomBoost > 0.2, `expected elevated bloomBoost at impact (got ${punchFx.bloomBoost.toFixed(4)})`);

  // Advance across judgment detonation (0.42s), singularity inversion (0.72s), and camera whip end (0.85s)
  for (let i = 0; i < 12; i++) {
    t += 0.05;
    ult.update(0.05, t);
    ult.applyCamera(cam, baseFov);
  }
  // t = 0.92s: camera whip finished, ultimates still finishing
  const settledFx = ult.applyCamera(cam, baseFov);
  assert.deepEqual(settledFx, { letterbox: 0, flash: 0, bloomBoost: 0 });
  assert.equal(cam.fov, baseFov, 'FOV restored to baseFov after 0.85s whip');
  assert.equal(cam.rotation.z, 0, 'roll restored to 0 after 0.85s whip');
  assert.ok(ult.activeCount() > 0, 'longer ultimates still active around 0.92s');

  // Step past max duration (1.35s) -> all ultimates expire cleanly
  for (let i = 0; i < 12; i++) {
    t += 0.05;
    ult.update(0.05, t);
  }
  assert.equal(ult.activeCount(), 0, 'all ultimates cleaned up after expiry');

  ult.dispose();
  assert.equal(scene.children.includes(ult.group), false, 'ult.group removed from scene on dispose');
});

test('MountView switches cleanly between all 3 mounts, animates gallop/flapping/thruster flare, and hides on null', () => {
  const scene = new THREE.Scene();
  const mount = new MountView(scene);

  assert.equal(scene.children.includes(mount.group), true, 'mount.group added to scene');
  assert.equal(mount.activeMount, null, 'starts with no active mount');
  assert.equal(mount.group.visible, false, 'starts hidden');

  const mountKeys: MountKey[] = ['ash_hound_whistle', 'cloud_strider_bridle', 'astral_hoverboard'];
  const getSubGroup = (k: MountKey): THREE.Object3D => {
    const found = mount.group.getObjectByName(k);
    assert.ok(found, `expected sub-group named "${k}"`);
    return found;
  };

  let t = 0;

  // 1. Cinder Hound: ground gallop + turn banking + first-person shift
  for (let i = 0; i < 10; i++) {
    t += 0.05;
    mount.update(0.05, t, 'ash_hound_whistle', 10 + i * 0.4, 64, -5, 0.3 + i * 0.08, 8.0, 0, 0, true, false);
  }
  assert.equal(mount.activeMount, 'ash_hound_whistle');
  assert.equal(mount.group.visible, true);
  assert.equal(getSubGroup('ash_hound_whistle').visible, true);
  assert.equal(getSubGroup('cloud_strider_bridle').visible, false);
  assert.equal(getSubGroup('astral_hoverboard').visible, false);

  const legFL = mount.group.getObjectByName('legFL');
  const legBL = mount.group.getObjectByName('legBL');
  assert.ok(legFL && legBL, 'Cinder Hound articulated legs exist');
  assert.ok(
    Math.abs(legFL.rotation.x) > 0.01 || Math.abs(legBL.rotation.x) > 0.01,
    'Cinder Hound legs articulate during ground gallop',
  );

  // First-person mode shifts mount slightly forward/downward without errors
  mount.update(0.05, (t += 0.05), 'ash_hound_whistle', 14, 64, -5, 1.1, 6.0, 0, 0, true, true);
  const rigPivot = mount.group.children[0];
  assert.ok(rigPivot.position.y < 0 && rigPivot.position.z < 0, 'firstPerson shifts mount slightly downward and forward');

  // 2. Sky-Strider: ground sprint vs midair wing flare & flapping
  for (let i = 0; i < 6; i++) {
    t += 0.05;
    mount.update(0.05, t, 'cloud_strider_bridle', 20, 64, 0, 0.0, 5.0, 0, -5.0, true, false);
  }
  assert.equal(mount.activeMount, 'cloud_strider_bridle');
  assert.equal(getSubGroup('ash_hound_whistle').visible, false);
  assert.equal(getSubGroup('cloud_strider_bridle').visible, true);
  assert.equal(getSubGroup('astral_hoverboard').visible, false);

  const wingL = mount.group.getObjectByName('wingL');
  const wingR = mount.group.getObjectByName('wingR');
  assert.ok(wingL && wingR, 'Sky-Strider wings exist');
  const groundWingY = wingL.rotation.y;

  // Transition airborne: wings flare open (smaller sweepY) and flap across frames
  const wingZSamples: number[] = [];
  for (let i = 0; i < 10; i++) {
    t += 0.05;
    mount.update(0.05, t, 'cloud_strider_bridle', 20, 67 + i * 0.2, -i * 0.4, 0.0, 0, 4.5 - i * 0.8, -8.0, false, false);
    wingZSamples.push(wingL.rotation.z);
  }
  assert.ok(
    wingL.rotation.y < groundWingY - 0.3,
    `Sky-Strider wings must flare open midair (groundY=${groundWingY.toFixed(2)}, airY=${wingL.rotation.y.toFixed(2)})`,
  );
  const wingSpread = Math.max(...wingZSamples) - Math.min(...wingZSamples);
  assert.ok(wingSpread > 0.3, `Sky-Strider wings must flap midair (spread=${wingSpread.toFixed(2)})`);

  // 3. Astral Hoverboard: levitation bob + sprint thruster cone elongation
  mount.update(0.05, (t += 0.05), 'astral_hoverboard', 30, 65, 10, -0.5, 0, 0, 0, true, false);
  assert.equal(mount.activeMount, 'astral_hoverboard');
  for (const k of mountKeys) {
    assert.equal(getSubGroup(k).visible, k === 'astral_hoverboard');
  }

  const thrusterL = mount.group.getObjectByName('thrusterL');
  const thrusterR = mount.group.getObjectByName('thrusterR');
  assert.ok(thrusterL && thrusterR, 'Astral Hoverboard plasma thrusters exist');
  const idleThrustZ = thrusterL.scale.z;

  // High-speed sprint elongates thruster cones clearly
  for (let i = 0; i < 6; i++) {
    t += 0.05;
    mount.update(0.05, t, 'astral_hoverboard', 30, 65.5, 10 - i * 0.7, -0.5 + i * 0.06, 0, 0.5, -13.0, false, false);
  }
  const sprintThrustZ = thrusterL.scale.z;
  assert.ok(
    sprintThrustZ > idleThrustZ * 1.8,
    `hoverboard plasma thrusters must elongate while sprinting (idle=${idleThrustZ.toFixed(2)}, sprint=${sprintThrustZ.toFixed(2)})`,
  );

  // Hides cleanly when mountKey === null
  mount.update(0.05, (t += 0.05), null, 30, 65, 6, 0, 0, 0, 0, true, false);
  assert.equal(mount.activeMount, null);
  assert.equal(mount.group.visible, false);
  for (const k of mountKeys) {
    assert.equal(getSubGroup(k).visible, false);
  }

  mount.dispose();
  assert.equal(scene.children.includes(mount.group), false, 'mount.group removed from scene on dispose');
});
