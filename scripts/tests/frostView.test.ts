// Unit tests for Nāga-Śīta, The Frost-Reign Sovereign (`FrostView`) 3D articulated boss view.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FrostView } from '../../src/render/frostView';

test('FrostView activates on sync, animates all 6 atkState stances (0..5) & Phase-2 overdrive, and hides/disposes cleanly', () => {
  const scene = new THREE.Scene();
  const view = new FrostView(scene);

  assert.equal(view.active, false);
  assert.equal(view.mobId, -1);
  assert.equal(view.group.visible, false);
  assert.equal(scene.children.includes(view.group), true);

  // Activate in Phase 1 idle combat poise (atkState = 0)
  view.sync(true, 77, 1, 0, 12, 64, -18, 0.35, 900, 900);
  assert.equal(view.active, true);
  assert.equal(view.mobId, 77);
  assert.equal(view.phase, 1);
  assert.equal(view.atkState, 0);
  assert.equal(view.group.visible, true);

  let time = 0;
  view.update(0.05, (time += 0.05), { x: 16, y: 64, z: -15, yaw: 0.7 });
  assert.ok(view.group.position.x > 12, 'update must smoothly interpolate toward follow transform');

  // Verify rich sculpted mesh count & multiple HDR cyan-diamond materials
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
  assert.ok(meshCount >= 55, `FrostView rig should have rich sculpted geometry (got ${meshCount} meshes)`);
  assert.ok(hdrMatCount >= 6, `FrostView must include multiple clamped HDR bloom materials (got ${hdrMatCount})`);

  // Exercise all 6 stances (0..5) and capture key articulation signatures
  const rig = view.group.children[0] as THREE.Group;
  const stateY: Record<number, number> = {};
  let spinDelta = 0;

  for (let atk = 0; atk <= 5; atk++) {
    const phase = atk >= 4 ? 2 : 1;
    const hp = phase === 2 ? 360 : 810;
    view.sync(true, 77, phase, atk, 16, 64, -15, 0.7, hp, 900);
    const startSpin = rig.rotation.y;
    for (let step = 0; step < 10; step++) {
      time += 0.05;
      view.update(0.05, time, { x: 16 + step * 0.14, y: 64, z: -15 - step * 0.14, yaw: 0.7 });
    }
    stateY[atk] = rig.position.y;
    if (atk === 2) spinDelta = Math.abs(rig.rotation.y - startSpin);
    assert.ok(Number.isFinite(rig.position.y), `atkState ${atk} rig.position.y must be finite`);
    assert.ok(Number.isFinite(rig.rotation.y), `atkState ${atk} rig.rotation.y must be finite`);
  }

  // Distinct animated choreography assertions
  assert.ok(spinDelta > 4.0, `atkState 2 Permafrost Crescent Sweep must spin rig continuously (got delta=${spinDelta.toFixed(2)})`);
  assert.ok(
    stateY[3] > stateY[0] + 0.6,
    `atkState 3 Absolute Zero Hail-Spears leap (y=${stateY[3].toFixed(2)}) must vault above idle (y=${stateY[0].toFixed(2)})`,
  );
  assert.ok(
    stateY[4] > stateY[0] + 0.8,
    `atkState 4 Phase-2 Frost Ascension (y=${stateY[4].toFixed(2)}) must levitate markedly above idle (y=${stateY[0].toFixed(2)})`,
  );
  assert.ok(
    stateY[5] > stateY[0] + 0.4,
    `atkState 5 Glacial Crown Cataclysm (y=${stateY[5].toFixed(2)}) must levitate above idle (y=${stateY[0].toFixed(2)})`,
  );

  // Verify Phase-2 cyan-diamond HDR intensity is vibrant yet strictly clamped <= 2.2 RGB
  view.sync(true, 77, 2, 4, 16, 64, -15, 0.7, 220, 900);
  for (let i = 0; i < 14; i++) {
    time += 0.05;
    view.update(0.05, time);
  }
  let foundCyanDiamond = false;
  let maxEmissive = 0;
  view.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshBasicMaterial && obj.material.toneMapped === false) {
      const c = obj.material.color;
      maxEmissive = Math.max(maxEmissive, c.r, c.g, c.b);
      if (c.b > 1.6 && c.g > 1.4 && c.b > c.r) foundCyanDiamond = true;
    }
  });
  assert.equal(foundCyanDiamond, true, 'Phase 2 must drive crystalline cyan-diamond HDR materials into high intensity');
  assert.ok(maxEmissive <= 2.2, `Phase 2 HDR emissives must stay strictly clamped <= 2.2 (got ${maxEmissive.toFixed(3)})`);

  // Explicit hide() cleanly deactivates and hides the rig
  view.hide();
  assert.equal(view.active, false);
  assert.equal(view.mobId, -1);
  assert.equal(view.group.visible, false);
  view.update(0.05, (time += 0.05));
  assert.equal(view.group.visible, false);

  view.dispose();
  assert.equal(scene.children.includes(view.group), false);
  assert.equal(scene.children.length, 0, 'dispose() must remove both FrostView group and WeaponTrailRibbon from scene');
  // Idempotent dispose
  view.dispose();
  assert.equal(scene.children.length, 0);
});

test('FrostView has zero BoxGeometry, ~4.1-block sovereign height, 6 floating ice-blades, multi-joint articulation, and live WeaponTrailRibbon', () => {
  const scene = new THREE.Scene();
  const view = new FrostView(scene);

  // Scene holds boss group + world-space WeaponTrailRibbon mesh
  assert.equal(scene.children.length, 2, 'scene should hold FrostView group and WeaponTrailRibbon mesh');
  const trailMesh = scene.children.find((c) => c !== view.group) as THREE.Mesh;
  assert.ok(trailMesh instanceof THREE.Mesh, 'WeaponTrailRibbon mesh must be attached to scene');
  assert.equal(trailMesh.visible, false, 'WeaponTrailRibbon starts hidden');

  // Verify zero raw BoxGeometry usage & finite vertex coordinates across all sculpted meshes
  let boxGeoCount = 0;
  let totalVerts = 0;
  view.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (obj.geometry instanceof THREE.BoxGeometry) boxGeoCount++;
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
  assert.equal(boxGeoCount, 0, 'FrostView must use zero raw BoxGeometry blocks');
  assert.ok(totalVerts >= 3500, `FrostView should have high-detail sculpted vertices (got ${totalVerts})`);

  // Verify ~4.1-block sovereign standing silhouette height (ground sole to soaring antler crown)
  view.group.updateMatrixWorld(true);
  const head = view.group.getObjectByName('head')!;
  const headBox = new THREE.Box3().setFromObject(head);
  assert.ok(
    headBox.max.y >= 3.9 && headBox.max.y <= 4.35,
    `soaring antlered crown height should be ~4.1 blocks tall (got maxY=${headBox.max.y.toFixed(2)})`,
  );

  // Verify 5.4-block Glacial Halberd-Scythe span
  const halberd = view.group.getObjectByName('glacialHalberdScythe')!;
  const halberdBox = new THREE.Box3().setFromObject(halberd);
  const halberdSpan = halberdBox.max.y - halberdBox.min.y;
  assert.ok(
    halberdSpan >= 5.1 && halberdSpan <= 5.7,
    `Glacial Halberd-Scythe should span ~5.4 blocks (got ${halberdSpan.toFixed(2)})`,
  );

  // Verify complete multi-joint skeletal hierarchy + 6 floating dorsal ice-blades + astrolabe + snowflake guard
  const requiredNames = [
    'pelvis', 'spine', 'chest', 'neck', 'head', 'backMount',
    'pauldronL', 'pauldronR',
    'shoulderL', 'elbowL', 'wristL', 'offhandMount',
    'shoulderR', 'elbowR', 'wristR', 'weaponMount',
    'hipL', 'kneeL', 'ankleL',
    'hipR', 'kneeR', 'ankleR',
    'tassetL', 'tassetR', 'tassetFront',
    'cape1', 'cape2', 'cape3',
    'wingBlade_0', 'wingBlade_1', 'wingBlade_2',
    'wingBlade_3', 'wingBlade_4', 'wingBlade_5',
    'astrolabeOuter', 'astrolabeInner', 'snowflakeGuard',
  ];
  for (const name of requiredNames) {
    assert.ok(view.group.getObjectByName(name), `missing articulated joint/ornament "${name}"`);
  }

  const kneeL = view.group.getObjectByName('kneeL')!;
  const kneeR = view.group.getObjectByName('kneeR')!;
  const elbowL = view.group.getObjectByName('elbowL')!;
  const elbowR = view.group.getObjectByName('elbowR')!;
  const spine = view.group.getObjectByName('spine')!;
  const cape3 = view.group.getObjectByName('cape3')!;
  const wingBlade0 = view.group.getObjectByName('wingBlade_0')!;
  const astrolabeOuter = view.group.getObjectByName('astrolabeOuter')!;
  const astrolabeInner = view.group.getObjectByName('astrolabeInner')!;
  const snowflakeGuard = view.group.getObjectByName('snowflakeGuard')!;

  // 1. Settle into idle ice-dancer combat poise (atkState = 0)
  view.sync(true, 102, 1, 0, 0, 0, 0, 0, 7200, 7200);
  let t = 0;
  for (let i = 0; i < 20; i++) {
    t += 0.05;
    view.update(0.05, t);
  }
  assert.ok(kneeL.rotation.x > 0.30, `idle stance must visibly bend left knee (got ${kneeL.rotation.x.toFixed(3)})`);
  assert.ok(kneeR.rotation.x > 0.22, `idle stance must visibly bend right knee (got ${kneeR.rotation.x.toFixed(3)})`);
  assert.ok(elbowR.rotation.x < -0.60, `idle stance must bend weapon elbow in scythe poise (got ${elbowR.rotation.x.toFixed(3)})`);
  assert.ok(elbowL.rotation.x < -0.60, `idle stance must bend off-hand elbow (got ${elbowL.rotation.x.toFixed(3)})`);
  assert.ok(cape3.rotation.x > 0.01, `3-segment royal frost cape must articulate dynamically (got ${cape3.rotation.x.toFixed(3)})`);
  assert.ok(astrolabeOuter.rotation.z > 0.5 && astrolabeInner.rotation.z < -0.5, 'astrolabe rings must counter-rotate');
  assert.ok(snowflakeGuard.rotation.x > 1.0, 'snowflake halberd guard must spin continuously');
  const idleBladeX = wingBlade0.position.x;

  // 2. Verify live WeaponTrailRibbon emits during Glacial Thrust Dash (atkState = 1)
  view.sync(true, 102, 1, 1, 0, 0, 0, 0, 7200, 7200);
  for (let i = 0; i < 14; i++) {
    t += 0.04;
    view.update(0.04, t);
  }
  assert.equal(trailMesh.visible, true, 'WeaponTrailRibbon must emit during Glacial Thrust Dash lunge (atkState = 1)');
  assert.ok(trailMesh.geometry.drawRange.count > 0, 'WeaponTrailRibbon drawRange must be populated during thrust lunge');

  // 3. Verify live circular WeaponTrailRibbon emits during Permafrost Crescent Sweep (atkState = 2)
  view.sync(true, 102, 1, 2, 0, 0, 0, 0, 7200, 7200);
  for (let i = 0; i < 8; i++) {
    t += 0.04;
    view.update(0.04, t);
  }
  assert.equal(trailMesh.visible, true, 'WeaponTrailRibbon must emit during Permafrost Crescent Sweep (atkState = 2)');
  assert.ok(trailMesh.geometry.drawRange.count > 0, 'WeaponTrailRibbon drawRange must be populated during 360-deg sweep');

  // 4. Verify Absolute Zero Hail-Spears (atkState = 3) fans dorsal blades outward & arches spine backward
  view.sync(true, 102, 1, 3, 0, 0, 0, 0, 7200, 7200);
  for (let i = 0; i < 10; i++) {
    t += 0.05;
    view.update(0.05, t);
  }
  assert.ok(wingBlade0.position.x > idleBladeX + 0.18, `atkState 3 must fan dorsal ice-blades outward (idle=${idleBladeX.toFixed(2)}, hail=${wingBlade0.position.x.toFixed(2)})`);
  assert.ok(spine.rotation.x < -0.10, `atkState 3 aerial leap must arch spine backward (got ${spine.rotation.x.toFixed(3)})`);

  // 5. Verify Phase-2 Frost Ascension (atkState = 4) iconic asymmetric hovering pose (zero T-pose!)
  view.sync(true, 102, 2, 4, 0, 0, 0, 0, 3200, 7200);
  for (let i = 0; i < 20; i++) {
    t += 0.05;
    view.update(0.05, t);
  }
  assert.ok(
    kneeL.rotation.x > 1.0 && kneeL.rotation.x > kneeR.rotation.x + 0.6,
    `Phase-2 Frost Ascension must tuck left knee sharply high vs right leg (kneeL=${kneeL.rotation.x.toFixed(2)}, kneeR=${kneeR.rotation.x.toFixed(2)})`,
  );
  assert.ok(elbowR.rotation.x < -0.40 && elbowL.rotation.x < -0.40, 'Phase-2 Ascension must keep bent athletic elbows (zero T-pose)');
  assert.ok(wingBlade0.position.x > idleBladeX + 0.22, 'Phase-2 Ascension must fan 6 floating blades wide into a grand crystal halo');

  // 6. Verify Glacial Crown Cataclysm (atkState = 5) double-arc slash emits blazing WeaponTrailRibbon
  view.sync(true, 102, 2, 5, 0, 0, 0, 0, 2200, 7200);
  for (let i = 0; i < 16; i++) {
    t += 0.04;
    view.update(0.04, t);
  }
  assert.equal(trailMesh.visible, true, 'WeaponTrailRibbon must emit during Glacial Crown Cataclysm double-arc slash (atkState = 5)');
  assert.ok(trailMesh.geometry.drawRange.count > 0, 'WeaponTrailRibbon drawRange must be populated during cataclysm slash');

  // Verify hide() clears trail ribbon and dispose() frees scene resources cleanly
  view.hide();
  assert.equal(trailMesh.visible, false, 'hide() must clear and hide WeaponTrailRibbon');
  assert.equal(trailMesh.geometry.drawRange.count, 0, 'hide() must reset WeaponTrailRibbon drawRange to 0');

  view.dispose();
  assert.equal(scene.children.length, 0, 'dispose() must remove both FrostView group and WeaponTrailRibbon from scene');
});
