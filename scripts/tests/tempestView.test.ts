// Unit tests for Vajra-Jīmūt (`TempestView`) 3D articulated boss view
// and Multi-Domain `DomainShift` Tempest Eye (`domainId = 2`) cutscene, skybox, camera, & atmosphere.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { TempestView } from '../../src/render/tempestView';
import { DomainShift, type DomainAudio } from '../../src/render/domainShift';

function mockAudio(): { audio: DomainAudio; played: Array<{ name: string; vol?: number; pitch?: number }> } {
  const played: Array<{ name: string; vol?: number; pitch?: number }> = [];
  return {
    played,
    audio: {
      play(name: string, vol?: number, pitch?: number) {
        played.push({ name, vol, pitch });
      },
    },
  };
}

test('TempestView activates on sync, animates all 6 atkState stances (0..5) & Phase-2 storm overdrive, and hides/disposes cleanly', () => {
  const scene = new THREE.Scene();
  const view = new TempestView(scene);

  assert.equal(view.active, false);
  assert.equal(view.mobId, -1);
  assert.equal(view.group.visible, false);
  assert.equal(scene.children.includes(view.group), true);

  // Activate in Phase 1 floating hover-stance (atkState = 0)
  view.sync(true, 99, 1, 0, 10, 64, -12, 0.4, 800, 800);
  assert.equal(view.active, true);
  assert.equal(view.mobId, 99);
  assert.equal(view.phase, 1);
  assert.equal(view.atkState, 0);
  assert.equal(view.group.visible, true);

  let time = 0;
  view.update(0.05, (time += 0.05), { x: 14, y: 64, z: -10, yaw: 0.7 });
  assert.ok(view.group.position.x > 10, 'update must smoothly interpolate toward follow transform');

  // Verify 3.6-block sovereign silhouette & 5.2-block halberd exist in scene graph with HDR materials
  let meshCount = 0;
  let hdrMatCount = 0;
  const seenMats = new Set<THREE.Material>();
  view.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      meshCount++;
      if (obj.material instanceof THREE.MeshBasicMaterial && obj.material.toneMapped === false && !seenMats.has(obj.material)) {
        seenMats.add(obj.material);
        hdrMatCount++;
      }
    }
  });
  assert.ok(meshCount >= 40, `TempestView rig should have rich sculpted geometry (got ${meshCount} meshes)`);
  assert.ok(hdrMatCount >= 6, `TempestView must include multiple HDR bloom materials (got ${hdrMatCount})`);

  // Exercise all 6 stances (0..5) and capture key articulation signatures
  const rig = view.group.children[0] as THREE.Group;
  const stateY: Record<number, number> = {};
  let spinDelta = 0;

  for (let atk = 0; atk <= 5; atk++) {
    const phase = atk >= 4 ? 2 : 1;
    const hp = phase === 2 ? 320 : 720;
    view.sync(true, 99, phase, atk, 14, 64, -10, 0.7, hp, 800);
    const startSpin = rig.rotation.y;
    for (let step = 0; step < 10; step++) {
      time += 0.05;
      view.update(0.05, time, { x: 14 + step * 0.15, y: 64, z: -10 - step * 0.15, yaw: 0.7 });
    }
    stateY[atk] = rig.position.y;
    if (atk === 2) spinDelta = Math.abs(rig.rotation.y - startSpin);
    assert.ok(Number.isFinite(rig.position.y), `atkState ${atk} rig.position.y must be finite`);
    assert.ok(Number.isFinite(rig.rotation.y), `atkState ${atk} rig.rotation.y must be finite`);
  }

  // Distinct animated pose assertions
  assert.ok(spinDelta > 4.0, `atkState 2 spinning halberd sweep must spin rig continuously (got delta=${spinDelta.toFixed(2)})`);
  assert.ok(
    stateY[3] > stateY[0] + 0.6,
    `atkState 3 skyward spear-throw windup (y=${stateY[3].toFixed(2)}) must vault above hover (y=${stateY[0].toFixed(2)})`,
  );
  assert.ok(
    stateY[4] > stateY[0] + 0.8,
    `atkState 4 Phase-2 cutscene skyward raise (y=${stateY[4].toFixed(2)}) must ascend markedly above hover (y=${stateY[0].toFixed(2)})`,
  );
  assert.ok(
    stateY[5] > stateY[0] + 0.4,
    `atkState 5 storm-eye channeling (y=${stateY[5].toFixed(2)}) must levitate above hover (y=${stateY[0].toFixed(2)})`,
  );

  // Verify Phase-2 cyan-gold electric HDR overdrive (rich emissive clamped <= 2.15 so bloom stays crisp)
  view.sync(true, 99, 2, 4, 14, 64, -10, 0.7, 200, 800);
  for (let i = 0; i < 12; i++) {
    time += 0.05;
    view.update(0.05, time);
  }
  let foundCyanOverdrive = false;
  let foundGoldCore = false;
  let maxEmissive = 0;
  view.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshBasicMaterial && obj.material.toneMapped === false) {
      const c = obj.material.color;
      maxEmissive = Math.max(maxEmissive, c.r, c.g, c.b);
      if (c.b > 1.5 && c.g > 1.2 && c.b > c.r) foundCyanOverdrive = true;
      if (c.r > 1.5 && c.g > 1.1 && c.r > c.b) foundGoldCore = true;
    }
  });
  assert.equal(foundCyanOverdrive, true, 'Phase 2 must drive cyan-white visor/prong HDR materials into high intensity');
  assert.equal(foundGoldCore, true, 'Phase 2 must drive golden vajra spear core/halo materials into high intensity');
  assert.ok(maxEmissive <= 2.2, `Phase 2 HDR emissives must stay clamped <= 2.2 to prevent bloom white-out (got ${maxEmissive.toFixed(2)})`);

  // Explicit hide() cleanly deactivates and hides the rig
  view.hide();
  assert.equal(view.active, false);
  assert.equal(view.mobId, -1);
  assert.equal(view.group.visible, false);
  view.update(0.05, (time += 0.05));
  assert.equal(view.group.visible, false);

  view.dispose();
  assert.equal(scene.children.includes(view.group), false);
  assert.equal(scene.children.length, 0, 'dispose() must also remove WeaponTrailRibbon mesh from scene');
});

test('TempestView uses sculpted non-box geometry, true multi-joint knee/elbow articulation, and live WeaponTrailRibbon', () => {
  const scene = new THREE.Scene();
  const view = new TempestView(scene);

  // Scene should hold boss group + world-space WeaponTrailRibbon mesh
  assert.equal(scene.children.length, 2, 'scene should hold TempestView group and WeaponTrailRibbon mesh');
  const trailMesh = scene.children.find((c) => c !== view.group) as THREE.Mesh;
  assert.ok(trailMesh instanceof THREE.Mesh, 'WeaponTrailRibbon mesh must be attached to scene');
  assert.equal(trailMesh.visible, false, 'WeaponTrailRibbon starts hidden');

  // Verify zero BoxGeometry usage and finite vertex positions across all meshes
  let boxCount = 0;
  let totalVerts = 0;
  view.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (obj.geometry instanceof THREE.BoxGeometry) boxCount++;
      const pos = obj.geometry.attributes.position as THREE.BufferAttribute;
      assert.ok(pos && pos.count > 0, 'every mesh must have non-empty position attribute');
      totalVerts += pos.count;
      for (let i = 0; i < pos.count; i++) {
        assert.ok(
          Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)),
          'every sculpted vertex must be finite',
        );
      }
    }
  });
  assert.equal(boxCount, 0, 'TempestView must use zero raw BoxGeometry blocks');
  assert.ok(totalVerts >= 3000, `TempestView should have high-detail sculpted vertices (got ${totalVerts})`);

  // Verify full multi-joint skeletal hierarchy exists
  const requiredJoints = [
    'pelvis', 'spine', 'chest', 'neck', 'head',
    'pauldronL', 'pauldronR',
    'shoulderL', 'elbowL', 'wristL',
    'shoulderR', 'elbowR', 'wristR', 'weaponMount',
    'hipL', 'kneeL', 'ankleL',
    'hipR', 'kneeR', 'ankleR',
    'tassetL', 'tassetR', 'tassetFront',
    'cape1', 'cape2', 'cape3',
  ];
  for (const name of requiredJoints) {
    assert.ok(view.group.getObjectByName(name), `missing articulated joint "${name}"`);
  }

  const kneeL = view.group.getObjectByName('kneeL')!;
  const kneeR = view.group.getObjectByName('kneeR')!;
  const elbowL = view.group.getObjectByName('elbowL')!;
  const elbowR = view.group.getObjectByName('elbowR')!;
  const cape3 = view.group.getObjectByName('cape3')!;

  // Settle into idle predatory crouched spear-guard (atkState = 0)
  view.sync(true, 101, 1, 0, 0, 0, 0, 0, 6800, 6800);
  let t = 0;
  for (let i = 0; i < 20; i++) {
    t += 0.05;
    view.update(0.05, t);
  }
  assert.ok(kneeL.rotation.x > 0.30, `idle stance must visibly bend left knee (got ${kneeL.rotation.x.toFixed(3)})`);
  assert.ok(kneeR.rotation.x > 0.22, `idle stance must visibly bend right knee (got ${kneeR.rotation.x.toFixed(3)})`);
  assert.ok(elbowR.rotation.x < -0.60, `idle stance must bend weapon elbow in spear guard (got ${elbowR.rotation.x.toFixed(3)})`);
  assert.ok(elbowL.rotation.x < -0.60, `idle stance must bend off-hand elbow (got ${elbowL.rotation.x.toFixed(3)})`);
  assert.ok(cape3.rotation.x > 0.01, `3-segment storm cape must articulate dynamically (got ${cape3.rotation.x.toFixed(3)})`);

  // Verify live WeaponTrailRibbon emits during spinning halberd sweep (atkState = 2)
  view.sync(true, 101, 1, 2, 0, 0, 0, 0, 6800, 6800);
  for (let i = 0; i < 8; i++) {
    t += 0.04;
    view.update(0.04, t);
  }
  assert.equal(trailMesh.visible, true, 'WeaponTrailRibbon must become visible during active halberd sweep');
  assert.ok(trailMesh.geometry.drawRange.count > 0, 'WeaponTrailRibbon drawRange must be populated during active swing');

  // Verify Phase-2 Ascension (atkState = 4) iconic asymmetric hovering pose (tucked left knee vs extended right leg)
  view.sync(true, 101, 2, 4, 0, 0, 0, 0, 3000, 6800);
  for (let i = 0; i < 20; i++) {
    t += 0.05;
    view.update(0.05, t);
  }
  assert.ok(
    kneeL.rotation.x > 1.0 && kneeL.rotation.x > kneeR.rotation.x + 0.6,
    `Phase-2 ascension must tuck left knee sharply high vs right leg (kneeL=${kneeL.rotation.x.toFixed(2)}, kneeR=${kneeR.rotation.x.toFixed(2)})`,
  );

  // Verify hide() clears trail ribbon and dispose() frees scene resources cleanly
  view.hide();
  assert.equal(trailMesh.visible, false, 'hide() must clear and hide WeaponTrailRibbon');
  assert.equal(trailMesh.geometry.drawRange.count, 0, 'hide() must reset WeaponTrailRibbon drawRange to 0');

  view.dispose();
  assert.equal(scene.children.length, 0, 'dispose() must remove both TempestView group and WeaponTrailRibbon from scene');
});

test('DomainShift domainId = 2 (Tempest Eye) 5.2s cutscene, skyward throw, persistent vortex, camera, & atmosphere', () => {
  const scene = new THREE.Scene();
  const domain = new DomainShift(scene);
  const { audio, played } = mockAudio();
  const cam = new THREE.PerspectiveCamera(75, 16 / 9, 0.08, 1400);
  const camPos = { x: 8, y: 68, z: -14 };
  const baseYaw = 0.15;
  const basePitch = 0.0;
  const baseFov = 75;

  // Trigger bespoke Domain ID 2 (Tempest Eye)
  const ok = domain.trigger({ x: 8, y: 68, z: -44 }, 0, 'tempest_preview', audio, undefined, 2);
  assert.equal(ok, true);
  assert.equal(domain.domainId, 2);
  assert.equal(domain.phase, 'cutscene');
  assert.equal(domain.root.visible, true);
  assert.equal(played.length, 1);
  assert.equal(played[0].name, 'moon_charge');

  // Advance to pre-throw windup (t = 1.80s): letterbox active, splitAmt still 0, camera looks skyward & zooms in
  let t = 0;
  for (let i = 0; i < 18; i++) {
    t += 0.1;
    domain.update(0.1, t, camPos, null, audio);
  }
  assert.equal(domain.phase, 'cutscene');
  assert.equal(domain.splitAmt, 0);
  assert.ok(domain.letterbox > 0.1, `letterbox bars must glide in during Tempest Eye cutscene (got ${domain.letterbox})`);
  assert.equal(domain.applyCamera(cam, camPos, baseYaw, basePitch, baseFov), true);
  assert.ok(cam.rotation.x > 0.35, `Tempest Eye camera must tilt skyward (got pitch=${cam.rotation.x.toFixed(3)})`);
  assert.ok(cam.fov < baseFov - 4, `Tempest Eye camera must tighten FOV during halberd windup (got fov=${cam.fov.toFixed(1)})`);

  // Cross skyward halberd impact (~2.20s -> 2.30s): flash spikes, FOV punches wide, impact audio fires once
  for (let i = 0; i < 5; i++) {
    t += 0.1;
    domain.update(0.1, t, camPos, null, audio);
  }
  assert.equal(played.filter((s) => s.name === 'moon_cleave').length, 1, 'Tempest Eye impact audio must fire once at ~2.20s');
  assert.ok(domain.flash > 0, `Tempest Eye sky fracture impact must trigger flash spike (got ${domain.flash})`);
  assert.ok(domain.swordProgress >= 0.99, `halberd skyward hurl must complete by 2.30s (got ${domain.swordProgress})`);
  assert.equal(domain.applyCamera(cam, camPos, baseYaw, basePitch, baseFov), true);
  assert.ok(cam.fov > baseFov + 5, `Tempest Eye sky fracture impact must burst FOV outward (got fov=${cam.fov.toFixed(1)})`);

  // Advance past 5.2s cutscene -> enters persistent 'active' Tempest Eye Phase-2 domain
  for (let i = 0; i < 30; i++) {
    t += 0.1;
    domain.update(0.1, t, camPos, null, audio);
  }
  assert.equal(domain.phase, 'active');
  assert.equal(domain.domainId, 2);
  assert.equal(domain.intensity, 1);
  assert.equal(domain.splitAmt, 1);
  assert.equal(domain.letterbox, 0);
  assert.equal(domain.applyCamera(cam, camPos, baseYaw, basePitch, baseFov), false);

  // Verify Tempest Eye atmosphere override: stormy midnight-indigo zenith, slate-cyan horizon, controlled bloom (0.38)
  const atm2 = domain.getAtmosphere();
  assert.deepEqual(atm2.zenith, [0.015, 0.028, 0.085]);
  assert.deepEqual(atm2.horizon, [0.055, 0.14, 0.24]);
  assert.ok(Math.abs(atm2.bloomBoost - 0.38) < 1e-6, `Tempest Eye active bloomBoost must be 0.38 (got ${atm2.bloomBoost})`);
  assert.ok(atm2.tint[0] <= 1.0 && atm2.tint[1] <= 1.0, 'Tempest Eye tint must keep rich contrast, never washed-out white');

  // Dissolve Tempest Eye cleanly back to idle
  domain.endDomain(audio);
  assert.equal(domain.phase, 'dissolving');
  for (let i = 0; i < 16; i++) {
    t += 0.1;
    domain.update(0.1, t, camPos, null, audio);
  }
  assert.equal(domain.phase, 'idle');
  assert.equal(domain.root.visible, false);

  // Re-trigger default Domain ID 1 (Sundered Moon) to confirm 100% isolation & untouched Domain 1 atmosphere
  assert.equal(domain.trigger({ x: 8, y: 68, z: -44 }, 0, 'moon_after_tempest', audio), true);
  assert.equal(domain.domainId, 1);
  for (let i = 0; i < 55; i++) {
    t += 0.1;
    domain.update(0.1, t, camPos, null, audio);
  }
  assert.equal(domain.phase, 'active');
  const atm1 = domain.getAtmosphere();
  assert.deepEqual(atm1.zenith, [0.025, 0.008, 0.065]);
  assert.deepEqual(atm1.horizon, [0.22, 0.045, 0.14]);
  assert.ok(Math.abs(atm1.bloomBoost - 0.28) < 1e-6, `Domain 1 active bloomBoost must stay 0.28 (got ${atm1.bloomBoost})`);

  domain.dispose();
  assert.equal(scene.children.includes(domain.root), false);
});
