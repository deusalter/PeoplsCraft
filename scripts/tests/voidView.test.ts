// Unit tests for Kāla-Nāśa, Void-Rift Sovereign (`VoidView` — Nightlord / Shape of Night 3-arm silhouette)
// and DomainShift Domain 5 (*The Astral Singularity* / Sky-Rift Cleave) cutscene & persistent arena backdrop.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { VoidView } from '../../src/render/voidView';
import { DomainShift, type DomainAudio } from '../../src/render/domainShift';

function mockAudio(): { audio: DomainAudio; played: string[] } {
  const played: string[] = [];
  return {
    played,
    audio: {
      play(name: string) {
        played.push(name);
      },
    },
  };
}

test('VoidView activates on sync, animates all 6 atkState stances (0..5) & Phase-2 crimson-violet overdrive, and hides/disposes cleanly', () => {
  const scene = new THREE.Scene();
  const view = new VoidView(scene);

  assert.equal(view.active, false);
  assert.equal(view.mobId, -1);
  assert.equal(view.group.visible, false);
  assert.equal(scene.children.includes(view.group), true);

  // Activate in Phase 1 gaunt coiled Nightlord poise (atkState = 0)
  view.sync(true, 95, 1, 0, 10, 64, -20, 0.4, 12000, 12000);
  assert.equal(view.active, true);
  assert.equal(view.mobId, 95);
  assert.equal(view.phase, 1);
  assert.equal(view.atkState, 0);
  assert.equal(view.group.visible, true);

  let time = 0;
  view.update(0.05, (time += 0.05), { x: 14, y: 64, z: -16, yaw: 0.75 });
  assert.ok(view.group.position.x > 10, 'update must smoothly interpolate toward follow transform');

  // Verify rich sculpted mesh count, starry cosmic-void inner cloak ShaderMaterial, zero additive whiteout, & clamped HDR materials
  let meshCount = 0;
  let hdrMatCount = 0;
  let additiveHdrCount = 0;
  let starShaderCount = 0;
  const seenMats = new Set<THREE.Material>();
  view.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      meshCount++;
      if (obj.material instanceof THREE.ShaderMaterial) {
        starShaderCount++;
      }
      if (obj.material instanceof THREE.MeshBasicMaterial && obj.material.toneMapped === false && !seenMats.has(obj.material)) {
        seenMats.add(obj.material);
        hdrMatCount++;
        if (obj.material.blending === THREE.AdditiveBlending) additiveHdrCount++;
      }
    }
  });
  assert.ok(meshCount >= 65, `Nightlord VoidView rig should have ultra-detailed sculpted geometry (got ${meshCount} meshes)`);
  assert.ok(hdrMatCount >= 6, `VoidView must include multiple clamped HDR bloom materials (got ${hdrMatCount})`);
  assert.ok(starShaderCount >= 3, `VoidView inner tattered mantle must use the starry cosmic-void ShaderMaterial (got ${starShaderCount})`);
  assert.equal(additiveHdrCount, 0, 'VoidView HDR materials must avoid additive whiteout');

  // Exercise all 6 stances (0..5) and capture key articulation signatures
  const rig = view.group.children[0] as THREE.Group;
  const stateY: Record<number, number> = {};
  let spinDelta = 0;

  for (let atk = 0; atk <= 5; atk++) {
    const phase = atk >= 4 ? 2 : 1;
    const hp = phase === 2 ? 4200 : 10200;
    view.sync(true, 95, phase, atk, 14, 64, -16, 0.75, hp, 12000);
    const startSpin = rig.rotation.y;
    for (let step = 0; step < 10; step++) {
      time += 0.05;
      view.update(0.05, time, { x: 14 + step * 0.14, y: 64, z: -16 - step * 0.14, yaw: 0.75 });
    }
    stateY[atk] = rig.position.y;
    if (atk === 2) spinDelta = Math.abs(rig.rotation.y - startSpin);
    assert.ok(Number.isFinite(rig.position.y), `atkState ${atk} rig.position.y must be finite`);
    assert.ok(Number.isFinite(rig.rotation.y), `atkState ${atk} rig.rotation.y must be finite`);
  }

  // Distinct animated choreography assertions
  assert.ok(spinDelta > 4.0, `atkState 2 Abyssal Twin-Blade Cyclone must spin rig continuously (got delta=${spinDelta.toFixed(2)})`);
  assert.ok(
    stateY[3] > stateY[0] + 0.6,
    `atkState 3 Gravity Implosion / Sky-Rend leap (y=${stateY[3].toFixed(2)}) must vault above idle (y=${stateY[0].toFixed(2)})`,
  );
  assert.ok(
    stateY[4] > stateY[0] + 0.8,
    `atkState 4 Phase-2 Shape of Night Ascension (y=${stateY[4].toFixed(2)}) must levitate markedly above idle (y=${stateY[0].toFixed(2)})`,
  );
  assert.ok(
    stateY[5] > stateY[0] + 0.4,
    `atkState 5 Heolstor Sky-Rift Cataclysm (y=${stateY[5].toFixed(2)}) must levitate above idle (y=${stateY[0].toFixed(2)})`,
  );

  // Verify Phase-2 crimson-violet overdrive is vibrant yet strictly clamped <= 2.2 RGB
  view.sync(true, 95, 2, 4, 14, 64, -16, 0.75, 2800, 12000);
  for (let i = 0; i < 14; i++) {
    time += 0.05;
    view.update(0.05, time);
  }
  let foundCrimsonViolet = false;
  let maxEmissive = 0;
  view.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshBasicMaterial && obj.material.toneMapped === false) {
      const c = obj.material.color;
      maxEmissive = Math.max(maxEmissive, c.r, c.g, c.b);
      if (c.r > 1.7 && c.b > 1.0 && c.r > c.g * 3.0) foundCrimsonViolet = true;
    }
  });
  assert.equal(foundCrimsonViolet, true, 'Phase 2 must drive crimson-violet HDR blade-vein & orb materials into overdrive');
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
  assert.equal(scene.children.length, 0, 'dispose() must remove both VoidView group and WeaponTrailRibbon from scene');
  // Idempotent dispose
  view.dispose();
  assert.equal(scene.children.length, 0);
});

test('VoidView has zero BoxGeometry, ~4.3-block Nightlord height, 3 articulated arms, crooked shattered crown, chipped Night-Greatsword, star-lined cape whip & live WeaponTrailRibbon', () => {
  const scene = new THREE.Scene();
  const view = new VoidView(scene);

  assert.equal(scene.children.length, 2, 'scene should hold VoidView group and WeaponTrailRibbon mesh');
  const trailMesh = scene.children.find((c) => c !== view.group) as THREE.Mesh;
  assert.ok(trailMesh instanceof THREE.Mesh, 'WeaponTrailRibbon mesh must be attached to scene');
  assert.equal(trailMesh.visible, false, 'WeaponTrailRibbon starts hidden');

  // Verify ZERO raw BoxGeometry & finite vertex coordinates across every mesh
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
  assert.equal(boxGeoCount, 0, 'VoidView must contain ZERO BoxGeometry');
  assert.ok(totalVerts >= 4200, `Nightlord VoidView should have ultra-detailed sculpted vertices (got ${totalVerts})`);

  // Verify ~4.3-block tall gaunt Nightlord standing silhouette height
  view.group.updateMatrixWorld(true);
  const head = view.group.getObjectByName('head')!;
  const headBox = new THREE.Box3().setFromObject(head);
  assert.ok(
    headBox.max.y >= 4.1 && headBox.max.y <= 4.75,
    `tall gaunt hooded Nightlord with crooked shattered crown should stand ~4.3 blocks tall (got maxY=${headBox.max.y.toFixed(2)})`,
  );

  // Verify ~5.5-block colossal chipped Night-Greatsword span
  const weapon = view.group.getObjectByName('nightGreatsword')!;
  const weaponBox = new THREE.Box3().setFromObject(weapon);
  const weaponSpan = weaponBox.max.y - weaponBox.min.y;
  assert.ok(
    weaponSpan >= 5.2 && weaponSpan <= 5.9,
    `colossal Night-Greatsword should span ~5.5 blocks (got ${weaponSpan.toFixed(2)})`,
  );

  // Verify complete multi-joint skeletal hierarchy + 3rd skeletal arm + crooked crown + shattered offhand dagger + reliquary
  const requiredNames = [
    'pelvis', 'spine', 'chest', 'neck', 'head', 'backMount',
    'pauldronL', 'pauldronR',
    'shoulderL', 'elbowL', 'wristL', 'offhandMount',
    'shoulderR', 'elbowR', 'wristR', 'weaponMount',
    'thirdShoulder', 'thirdElbow', 'thirdWrist', 'nightTearOrb',
    'shatteredNightDagger', 'singularityReliquary', 'nightGreatsword',
    'eyeSlitL', 'eyeSlitR', 'fracturedCrown', 'nightHaloGroup',
    'hipL', 'kneeL', 'ankleL',
    'hipR', 'kneeR', 'ankleR',
    'tassetL', 'tassetR', 'tassetFront',
    'cape1', 'cape2', 'cape3',
  ];
  for (const name of requiredNames) {
    assert.ok(view.group.getObjectByName(name), `missing Nightlord articulated joint/ornament "${name}"`);
  }

  const kneeL = view.group.getObjectByName('kneeL')!;
  const kneeR = view.group.getObjectByName('kneeR')!;
  const elbowL = view.group.getObjectByName('elbowL')!;
  const elbowR = view.group.getObjectByName('elbowR')!;
  const thirdShoulder = view.group.getObjectByName('thirdShoulder')!;
  const thirdElbow = view.group.getObjectByName('thirdElbow')!;
  const spine = view.group.getObjectByName('spine')!;
  const cape3 = view.group.getObjectByName('cape3')!;
  const crown = view.group.getObjectByName('fracturedCrown')!;
  assert.ok(Math.abs(crown.rotation.z) > 0.08, 'fractured crown must sit crookedly tilted on the cowl');

  // 1. Coiled idle combat poise (atkState = 0) + 3rd arm poised + angular-velocity cape lag
  view.sync(true, 105, 1, 0, 0, 0, 0, 0, 12000, 12000);
  let t = 0;
  for (let i = 0; i < 20; i++) {
    t += 0.05;
    view.update(0.05, t, { x: 0, y: 0, z: 0, yaw: i * 0.14 });
  }
  assert.ok(kneeL.rotation.x > 0.30, `idle stance must visibly bend left knee (got ${kneeL.rotation.x.toFixed(3)})`);
  assert.ok(kneeR.rotation.x > 0.24, `idle stance must visibly bend right knee (got ${kneeR.rotation.x.toFixed(3)})`);
  assert.ok(elbowR.rotation.x < -0.60, `idle stance must bend greatsword elbow (got ${elbowR.rotation.x.toFixed(3)})`);
  assert.ok(elbowL.rotation.x < -0.60, `idle stance must bend off-hand elbow (got ${elbowL.rotation.x.toFixed(3)})`);
  assert.ok(thirdElbow.rotation.x < -0.60, `3rd skeletal arm must bend sinuously cradling the Night-Tear Orb (got ${thirdElbow.rotation.x.toFixed(3)})`);
  assert.ok(cape3.rotation.x > 0.02, `3-segment star-lined tattered cape must lift dynamically (got ${cape3.rotation.x.toFixed(3)})`);
  assert.ok(Math.abs(cape3.rotation.z) > 0.05, `3-segment cape must whip laterally with angular velocity lag (got rz=${cape3.rotation.z.toFixed(3)})`);
  const idleThirdShRx = thirdShoulder.rotation.x;

  // 2. Night-Cleaver Lunge (atkState = 1) emits live WeaponTrailRibbon
  view.sync(true, 105, 1, 1, 0, 0, 0, 0, 12000, 12000);
  for (let i = 0; i < 14; i++) {
    t += 0.04;
    view.update(0.04, t);
  }
  assert.equal(trailMesh.visible, true, 'WeaponTrailRibbon must emit during Night-Cleaver Lunge (atkState = 1)');
  assert.ok(trailMesh.geometry.drawRange.count > 0, 'WeaponTrailRibbon drawRange must populate during lunge');

  // 3. Abyssal Twin-Blade Cyclone (atkState = 2) emits continuous 360-deg circular trail
  view.sync(true, 105, 1, 2, 0, 0, 0, 0, 12000, 12000);
  for (let i = 0; i < 8; i++) {
    t += 0.04;
    view.update(0.04, t);
  }
  assert.equal(trailMesh.visible, true, 'WeaponTrailRibbon must emit during Abyssal Twin-Blade Cyclone (atkState = 2)');
  assert.ok(trailMesh.geometry.drawRange.count > 0, 'WeaponTrailRibbon drawRange must populate during spin');

  // 4. Gravity Implosion / Sky-Rend Leap (atkState = 3) arches spine back & thrusts 3rd arm skyward
  view.sync(true, 105, 1, 3, 0, 0, 0, 0, 12000, 12000);
  for (let i = 0; i < 8; i++) {
    t += 0.05;
    view.update(0.05, t);
  }
  assert.ok(spine.rotation.x < -0.10, `atkState 3 aerial vault must arch spine backward (got ${spine.rotation.x.toFixed(3)})`);
  assert.ok(thirdShoulder.rotation.x < idleThirdShRx - 0.8, `atkState 3 must thrust 3rd arm skyward with the Night-Tear Orb (idle=${idleThirdShRx.toFixed(2)}, cast=${thirdShoulder.rotation.x.toFixed(2)})`);

  // 5. Phase-2 Shape of Night Ascension (atkState = 4) iconic asymmetric hovering pose (zero T-pose!)
  view.sync(true, 105, 2, 4, 0, 0, 0, 0, 4800, 12000);
  for (let i = 0; i < 20; i++) {
    t += 0.05;
    view.update(0.05, t);
  }
  assert.ok(
    kneeL.rotation.x > 1.0 && kneeL.rotation.x > kneeR.rotation.x + 0.6,
    `Phase-2 Shape of Night Ascension must tuck left knee sharply high vs right leg (kneeL=${kneeL.rotation.x.toFixed(2)}, kneeR=${kneeR.rotation.x.toFixed(2)})`,
  );
  assert.ok(elbowR.rotation.x < -0.40 && elbowL.rotation.x < -0.40, 'Phase-2 Ascension must keep bent athletic elbows (zero T-pose)');

  // 6. Heolstor Sky-Rift Cataclysm (atkState = 5) twin-arc X-cleave emits blazing trail
  view.sync(true, 105, 2, 5, 0, 0, 0, 0, 3200, 12000);
  for (let i = 0; i < 16; i++) {
    t += 0.04;
    view.update(0.04, t);
  }
  assert.equal(trailMesh.visible, true, 'WeaponTrailRibbon must emit during Heolstor Sky-Rift Cataclysm (atkState = 5)');
  assert.ok(trailMesh.geometry.drawRange.count > 0, 'WeaponTrailRibbon drawRange must populate during cataclysm slash');

  // Verify hide() clears trail ribbon and dispose() frees scene resources cleanly
  view.hide();
  assert.equal(trailMesh.visible, false, 'hide() must clear and hide WeaponTrailRibbon');
  assert.equal(trailMesh.geometry.drawRange.count, 0, 'hide() must reset WeaponTrailRibbon drawRange to 0');

  view.dispose();
  assert.equal(scene.children.length, 0, 'dispose() must remove both VoidView group and WeaponTrailRibbon from scene');
});

test('DomainShift Domain 5 (The Astral Singularity / Sky-Rift Cleave): 5.4s cutscene slices open a starry cosmos sky-rift, zero BoxGeometry, clamped HDR <= 2.2 & persistent Phase-2 arena', () => {
  const scene = new THREE.Scene();
  const domain = new DomainShift(scene);
  const { audio, played } = mockAudio();
  const cam = new THREE.PerspectiveCamera(75, 16 / 9, 0.08, 1400);
  const camPos = { x: 6, y: 66, z: -10 };
  const baseYaw = 0.2;
  const basePitch = 0.0;
  const baseFov = 75;

  // Trigger Domain 5: The Astral Singularity / Sky-Rift Cleave
  const ok = domain.trigger({ x: 6, y: 66, z: -40 }, 0, 'astral_singularity_preview', audio, undefined, 5);
  assert.equal(ok, true);
  assert.equal(domain.domainId, 5);
  assert.equal(domain.phase, 'cutscene');
  assert.equal(domain.root.visible, true);
  assert.deepEqual(played, ['moon_charge']);

  // Advance to pre-cleave raise & star-glint window (t = 1.90s)
  let t = 0;
  for (let i = 0; i < 19; i++) {
    t += 0.1;
    domain.update(0.1, t, camPos, null, audio);
  }
  assert.equal(domain.phase, 'cutscene');
  assert.equal(domain.splitAmt, 0);
  assert.equal(domain.swordProgress, 0, 'swordProgress must stay 0 before cleave starts at 1.98s');
  assert.ok(domain.letterbox > 0.1, `letterbox should be active during cutscene (got ${domain.letterbox})`);
  assert.equal(played.filter((s) => s === 'moon_cleave').length, 0);

  // Verify sky-rift halves & starry cosmos gash before impact
  const voidRoot = domain.root.getObjectByName('voidRoot')!;
  const halfL = domain.root.getObjectByName('voidEclipseHalfL')!;
  const halfR = domain.root.getObjectByName('voidEclipseHalfR')!;
  const cosmosGash = domain.root.getObjectByName('voidCosmosGash') as THREE.Mesh;
  const sovereignGroup = domain.root.getObjectByName('voidSovereignGroup')!;
  const voidThirdArm = domain.root.getObjectByName('voidThirdArm')!;
  const monolithRoot = domain.root.getObjectByName('voidMonolithRoot')!;
  assert.ok(voidRoot && voidRoot.visible, 'voidRoot must exist and be visible when domainId = 5');
  assert.ok(halfL && halfR, 'separating sky-rift tear lips & halves must exist');
  assert.ok(cosmosGash && cosmosGash.material instanceof THREE.ShaderMaterial, 'exposed starry cosmos sky-rift gash must use custom ShaderMaterial');
  assert.equal(cosmosGash.visible, false, 'starry cosmos sky-rift gash must stay hidden before sky-cleave impact');
  assert.equal(halfL.position.x, 0, 'left sky-rift half stays unified before impact');
  assert.equal(halfR.position.x, 0, 'right sky-rift half stays unified before impact');
  assert.ok(sovereignGroup, 'voidSovereignGroup must exist');
  assert.ok(voidThirdArm, 'cutscene Nightlord silhouette must feature the 3rd skeletal-armored arm');
  assert.ok(monolithRoot, 'voidMonolithRoot must exist');
  assert.equal(monolithRoot.children.length, 16, 'The Astral Singularity must have 16 floating shattered sky-shards');

  // Audit ZERO BoxGeometry & clamped HDR <= 2.2 across the entire Domain 5 scene graph
  let boxGeoCount = 0;
  let sovereignMeshCount = 0;
  let maxVoidHdr = 0;
  sovereignGroup.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      sovereignMeshCount++;
      if (obj.geometry instanceof THREE.BoxGeometry) boxGeoCount++;
    }
  });
  voidRoot.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (obj.geometry instanceof THREE.BoxGeometry) boxGeoCount++;
      if (obj.material instanceof THREE.MeshBasicMaterial && obj.material.toneMapped === false) {
        const c = obj.material.color;
        maxVoidHdr = Math.max(maxVoidHdr, c.r, c.g, c.b);
      }
    }
  });
  assert.equal(boxGeoCount, 0, 'Domain 5 scene graph & Nightlord silhouette must contain ZERO BoxGeometry');
  assert.ok(sovereignMeshCount >= 30, `Nightlord cutscene silhouette must have rich sculpted geometry (got ${sovereignMeshCount})`);
  assert.ok(maxVoidHdr <= 2.201, `Domain 5 HDR emissives must stay strictly clamped <= 2.2 (got ${maxVoidHdr.toFixed(3)})`);

  // Camera zoom-in before impact (t = 2.10s)
  for (let i = 0; i < 2; i++) {
    t += 0.1;
    domain.update(0.1, t, camPos, null, audio);
  }
  assert.equal(domain.applyCamera(cam, camPos, baseYaw, basePitch, baseFov), true);
  assert.ok(cam.rotation.x > 0.35, `camera pitch must look skyward toward the overhead sky-rift (got ${cam.rotation.x.toFixed(3)})`);
  assert.ok(cam.fov < baseFov - 5, `camera must zoom in before sky-rift cleave (got fov=${cam.fov.toFixed(1)})`);

  // Cross impact at t = 2.25s -> 2.40s: flash spikes, FOV punches outward, moon_cleave fires once
  for (let i = 0; i < 3; i++) {
    t += 0.1;
    domain.update(0.1, t, camPos, null, audio);
  }
  assert.equal(played.filter((s) => s === 'moon_cleave').length, 1, 'moon_cleave must fire exactly once at t = 2.25s');
  assert.ok(domain.flash > 0, `sky-rift cleave impact must trigger flash spike (got ${domain.flash})`);
  assert.ok(domain.swordProgress > 0.7, `swordProgress must progress rapidly through cleave (got ${domain.swordProgress})`);
  assert.equal(domain.applyCamera(cam, camPos, baseYaw, basePitch, baseFov), true);
  assert.ok(cam.fov > baseFov + 5, `sky-rift impact must punch FOV outward (got fov=${cam.fov.toFixed(1)})`);

  // Advance post-cleave (t = 3.20s): sky-rift lips peel wide open exposing the dark-core starry cosmos gash!
  for (let i = 0; i < 8; i++) {
    t += 0.1;
    domain.update(0.1, t, camPos, null, audio);
  }
  assert.ok(domain.swordProgress >= 0.99, `swordProgress must complete at 1.0 post-cleave (got ${domain.swordProgress})`);
  assert.ok(domain.splitAmt > 0.5, `splitAmt must grow past 0.5 post-cleave (got ${domain.splitAmt})`);
  assert.equal(cosmosGash.visible, true, 'exposed starry cosmos sky-rift gash must open visibly after sky-cleave');
  assert.ok(halfL.position.x < -8 && halfR.position.x > 8, `jagged sky-rift lips must peel apart cleanly (L=${halfL.position.x.toFixed(1)}, R=${halfR.position.x.toFixed(1)})`);

  // Complete 5.4s cutscene -> persistent Phase-2 'active' Astral Singularity arena backdrop
  for (let i = 0; i < 25; i++) {
    t += 0.1;
    domain.update(0.1, t, camPos, null, audio);
  }
  assert.equal(domain.phase, 'active');
  assert.equal(domain.intensity, 1);
  assert.equal(domain.letterbox, 0);
  assert.equal(domain.swordProgress, 0);
  assert.ok(domain.splitAmt >= 0.95);
  assert.equal(cosmosGash.visible, true, 'starry cosmos sky-rift gash must remain torn open overhead throughout Phase 2');
  assert.equal(domain.applyCamera(cam, camPos, baseYaw, basePitch, baseFov), false, 'applyCamera must release in active phase');

  // Verify Astral Singularity atmosphere
  const atm = domain.getAtmosphere();
  assert.equal(atm.intensity, 1);
  assert.equal(atm.letterbox, 0);
  assert.deepEqual(atm.flashColor, [0.88, 0.24, 0.96]);
  assert.ok(atm.zenith[2] > atm.zenith[0] && atm.zenith[0] > atm.zenith[1], 'zenith must be deep obsidian-violet');
  assert.ok(atm.aurora[0] > atm.aurora[1] * 3 && atm.aurora[2] > atm.aurora[1] * 3, 'aurora must be crimson-violet');
  assert.ok(atm.bloomBoost > 0);
  assert.ok(atm.vignetteBoost > 0);

  // Smooth 1.4s dissolve back to idle
  domain.endDomain(audio);
  assert.equal(domain.phase, 'dissolving');
  assert.equal(played.filter((s) => s === 'domain_shatter').length, 1);

  for (let i = 0; i < 16; i++) {
    t += 0.1;
    domain.update(0.1, t, camPos, null, audio);
  }
  assert.equal(domain.phase, 'idle');
  assert.equal(domain.intensity, 0);
  assert.equal(domain.root.visible, false);

  // Clean dispose removes scene root and blocks further triggers
  domain.dispose();
  assert.equal(scene.children.includes(domain.root), false);
  assert.equal(domain.trigger(camPos, 0, 'after_dispose', audio, undefined, 5), false);
});
