// Unit tests for Sundered Moon Domain Shift cutscene/skybox state machine,
// Colossal Moon-Cleaver Greatsword choreography, 3D Kinetic Slash Arcs, and live MoonswordView renderer.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DomainShift, type DomainAudio, type DomainBoss } from '../../src/render/domainShift';
import { MoonswordView } from '../../src/render/moonswordView';
import { SlashArcs } from '../../src/render/slashArc';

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

test('DomainShift full lifecycle: idle -> cutscene -> sword draw/glint/cleave -> active -> dissolving -> idle', () => {
  const scene = new THREE.Scene();
  const domain = new DomainShift(scene);
  const { audio, played } = mockAudio();
  const camPos = { x: 10, y: 64, z: -20 };

  assert.equal(domain.phase, 'idle');
  assert.equal(domain.intensity, 0);
  assert.equal(domain.swordProgress, 0);
  assert.equal(domain.root.visible, false);

  // Trigger cutscene
  const ok = domain.trigger({ x: 10, y: 64, z: -50 }, 0, 'preview', audio);
  assert.equal(ok, true);
  assert.equal(domain.phase, 'cutscene');
  assert.equal(domain.root.visible, true);
  assert.deepEqual(played, ['moon_charge']);

  // Advance to sword draw & glint window before cleave impact (t = 2.0s)
  let t = 0;
  for (let i = 0; i < 20; i++) {
    t += 0.1;
    domain.update(0.1, t, camPos, null, audio);
  }
  assert.equal(domain.phase, 'cutscene');
  assert.equal(domain.splitAmt, 0);
  assert.equal(domain.swordProgress, 0, 'swordProgress must stay 0 before cleave starts at 2.20s');
  assert.ok(domain.letterbox > 0.1, `letterbox should be active during cutscene (got ${domain.letterbox})`);
  assert.equal(played.filter((s) => s === 'moon_cleave').length, 0);

  // Cross cleave impact (t = 2.25s -> 2.40s): sword whips through cleave arc, flash spikes, & 'moon_cleave' fires once
  for (let i = 0; i < 4; i++) {
    t += 0.1;
    domain.update(0.1, t, camPos, null, audio);
  }
  assert.equal(played.filter((s) => s === 'moon_cleave').length, 1, 'moon_cleave must fire exactly once');
  assert.ok(domain.flash > 0, `cleave impact must trigger flash spike (got ${domain.flash})`);
  assert.ok(domain.swordProgress > 0.5, `swordProgress must exceed 0.5 during moon-cleave (got ${domain.swordProgress})`);

  // Advance further past cleave (t = 3.2s): sword follow-through complete, splitAmt > 0.5
  for (let i = 0; i < 8; i++) {
    t += 0.1;
    domain.update(0.1, t, camPos, null, audio);
  }
  assert.ok(domain.swordProgress >= 0.99, `swordProgress must complete at 1.0 post-cleave (got ${domain.swordProgress})`);
  assert.ok(domain.splitAmt > 0.5, `splitAmt must grow past 0.5 after cleave (got ${domain.splitAmt})`);
  assert.equal(played.filter((s) => s === 'moon_cleave').length, 1);

  // Advance to completion (t >= 5.4s): enters persistent 'active' domain state
  for (let i = 0; i < 25; i++) {
    t += 0.1;
    domain.update(0.1, t, camPos, null, audio);
  }
  assert.equal(domain.phase, 'active');
  assert.equal(domain.intensity, 1);
  assert.equal(domain.letterbox, 0);
  assert.equal(domain.swordProgress, 0);
  assert.ok(domain.splitAmt >= 0.95, `splitAmt must reach >= 0.95 in active phase (got ${domain.splitAmt})`);
  assert.equal(played.filter((s) => s === 'moon_cleave').length, 1);

  const atm = domain.getAtmosphere();
  assert.equal(atm.intensity, 1);
  assert.equal(atm.letterbox, 0);
  assert.ok(atm.bloomBoost > 0);
  assert.ok(atm.vignetteBoost > 0);

  // End domain -> smooth 1.4s dissolve back to idle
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

  domain.dispose();
  assert.equal(scene.children.includes(domain.root), false);
});

test('DomainShift NEVER auto-triggers on ordinary bosses; ONLY b_moonsword auto-triggers <= 55% HP and auto-dissolves on defeat', () => {
  const scene = new THREE.Scene();
  const domain = new DomainShift(scene);
  const { audio, played } = mockAudio();
  const camPos = { x: 0, y: 64, z: 0 };

  // Ordinary bosses MUST NEVER auto-trigger DomainShift even at 10% HP!
  const otherBossKeys = [
    'b_colossus',
    'b_maw',
    'b_warden',
    'b_sporemother',
    'b_regent',
    'b_luminarch',
    'b_hart',
    'b_sovereign',
  ];
  let t = 0;
  for (let i = 0; i < otherBossKeys.length; i++) {
    const key = otherBossKeys[i];
    const otherBoss: DomainBoss = { id: 10 + i, key, hp: 40, maxHp: 400, x: 15, y: 64, z: -20 };
    t += 0.1;
    domain.update(0.1, t, camPos, otherBoss, audio);
    assert.equal(domain.phase, 'idle', `${key} at 10% HP must NEVER auto-trigger DomainShift`);
  }
  assert.equal(played.length, 0);

  // Low maxHp (< 180) b_moonsword mob does not auto-trigger
  const weakMob: DomainBoss = { id: 1, key: 'b_moonsword', hp: 50, maxHp: 120, x: 0, y: 64, z: -20 };
  t += 0.1;
  domain.update(0.1, t, camPos, weakMob, audio);
  assert.equal(domain.phase, 'idle');

  // True b_moonsword above 55% HP does not trigger yet
  const boss: DomainBoss = { id: 42, key: 'b_moonsword', hp: 200, maxHp: 300, x: 20, y: 64, z: -20 };
  t += 0.1;
  domain.update(0.1, t, camPos, boss, audio);
  assert.equal(domain.phase, 'idle');

  // b_moonsword drops to 55% HP -> auto-triggers immediately
  boss.hp = 165;
  t += 0.1;
  domain.update(0.1, t, camPos, boss, audio);
  assert.equal(domain.phase, 'cutscene');
  assert.equal(domain.sourceId, 42);
  assert.equal(domain.triggeredIds.has(42), true);
  assert.equal(played.includes('moon_charge'), true);

  // Finish cutscene while boss stays alive
  for (let i = 0; i < 60; i++) {
    t += 0.1;
    domain.update(0.1, t, camPos, boss, audio);
  }
  assert.equal(domain.phase, 'active');

  // Boss dies -> auto-dissolves
  boss.hp = 0;
  t += 0.1;
  domain.update(0.1, t, camPos, boss, audio);
  assert.equal(domain.phase, 'dissolving');
  assert.equal(played.includes('domain_shatter'), true);

  // Finish dissolving back to idle
  for (let i = 0; i < 16; i++) {
    t += 0.1;
    domain.update(0.1, t, camPos, null, audio);
  }
  assert.equal(domain.phase, 'idle');

  // Same boss ID with HP <= 55% must never re-trigger
  boss.hp = 100;
  t += 0.1;
  domain.update(0.1, t, camPos, boss, audio);
  assert.equal(domain.phase, 'idle');

  // Preview/totem string sourceId supports optional maxActiveSec auto-expiry
  assert.equal(domain.trigger(camPos, 0, 'seam_beacon', audio, 2.0), true);
  for (let i = 0; i < 55; i++) { t += 0.1; domain.update(0.1, t, camPos, null, audio); }
  assert.equal(domain.phase, 'active');
  for (let i = 0; i < 21; i++) { t += 0.1; domain.update(0.1, t, camPos, null, audio); }
  assert.equal(domain.phase, 'dissolving');

  domain.dispose();
});

test('DomainShift applyCamera cutscene choreography and SlashArcs beats 1/2/3 & parry rings', () => {
  const scene = new THREE.Scene();
  const domain = new DomainShift(scene);
  const cam = new THREE.PerspectiveCamera(75, 16 / 9, 0.08, 1400);
  const basePos = { x: 5, y: 70, z: 5 };
  const baseYaw = 0.2;
  const basePitch = 0.0;
  const baseFov = 75;

  // Idle: does not override
  assert.equal(domain.applyCamera(cam, basePos, baseYaw, basePitch, baseFov), false);

  domain.trigger({ x: 5, y: 70, z: -25 }, 0, 'cam_test');

  // Tight zoom-in around t = 2.1s: skyward pitch & narrowed FOV (< baseFov)
  for (let i = 0; i < 21; i++) domain.update(0.1, i * 0.1, basePos, null);
  assert.equal(domain.applyCamera(cam, basePos, baseYaw, basePitch, baseFov), true);
  assert.ok(cam.rotation.x > 0.35, `camera pitch must look skyward toward moon (got ${cam.rotation.x.toFixed(3)})`);
  assert.ok(cam.fov < baseFov - 6, `camera must zoom in before cleave (got fov=${cam.fov.toFixed(1)})`);

  // Cleave impact punch around t = 2.35s: FOV bursts wide (> baseFov + 5)
  for (let i = 0; i < 3; i++) domain.update(0.1, 2.1 + i * 0.1, basePos, null);
  assert.equal(domain.applyCamera(cam, basePos, baseYaw, basePitch, baseFov), true);
  assert.ok(cam.fov > baseFov + 5, `cleave impact must punch FOV outward (got fov=${cam.fov.toFixed(1)})`);

  // Advance to active phase (t >= 5.4s): applyCamera stops overriding
  for (let i = 0; i < 35; i++) domain.update(0.1, 2.4 + i * 0.1, basePos, null);
  assert.equal(domain.phase, 'active');
  assert.equal(domain.applyCamera(cam, basePos, baseYaw, basePitch, baseFov), false);
  domain.dispose();

  // SlashArcs combo beats 1/2/3 + parry ring lifecycle
  const arcs = new SlashArcs(scene);
  assert.equal(arcs.activeCount(), 0);

  arcs.spawnSlash(0, 1.5, 0, 0, 0, 1, 0x88d8ff, 1.0);
  arcs.spawnSlash(0, 1.5, 0, 0.2, 0.1, 2, 0x88d8ff, 1.0);
  arcs.spawnSlash(0, 1.5, 0, -0.1, 0, 3, 0xffaa44, 1.0);
  arcs.spawnParryRing(0, 1.2, -1.5, 0xffd252);
  assert.equal(arcs.activeCount(), 4);

  arcs.update(0.12);
  assert.equal(arcs.activeCount(), 4);

  arcs.update(0.14);
  assert.equal(arcs.activeCount(), 2);

  arcs.update(0.14);
  assert.equal(arcs.activeCount(), 0);

  for (let i = 0; i < 20; i++) {
    arcs.spawnSlash(i, 1, 0, 0, 0, (i % 3) + 1, 0xffffff, 1.1);
  }
  assert.equal(arcs.activeCount(), 12);
  arcs.update(0.5);
  assert.equal(arcs.activeCount(), 0);

  arcs.dispose();
  assert.equal(scene.children.includes(arcs.group), false);
});

test('MoonswordView activates on sync, animates all atkState poses (0..5) & Phase-2 crimson overdrive, and hides cleanly', () => {
  const scene = new THREE.Scene();
  const view = new MoonswordView(scene);

  assert.equal(view.active, false);
  assert.equal(view.mobId, -1);
  assert.equal(view.group.visible, false);
  assert.equal(scene.children.includes(view.group), true);

  // Activate in Phase 1 idle/stalk (atkState = 0)
  view.sync(true, 77, 1, 0, 12, 64, -18, 0.5, 500, 500);
  assert.equal(view.active, true);
  assert.equal(view.mobId, 77);
  assert.equal(view.group.visible, true);

  let time = 0;
  view.update(0.05, (time += 0.05), { x: 14, y: 64, z: -16, yaw: 0.7 });
  assert.ok(view.group.position.x > 12, 'update must interpolate toward trackedPos');

  // Exercise all attack states 0..5 in Phase 1 & Phase 2 without NaNs or exceptions
  const rig = view.group.children[0] as THREE.Group;
  const stateY: Record<number, number> = {};
  for (let atk = 0; atk <= 5; atk++) {
    const phase = atk >= 4 ? 2 : 1;
    const hp = phase === 2 ? 210 : 420;
    view.sync(true, 77, phase, atk, 14, 64, -16, 0.7, hp, 500);
    for (let step = 0; step < 8; step++) {
      time += 0.05;
      view.update(0.05, time, { x: 14 + step * 0.2, y: 64, z: -16 - step * 0.2, yaw: 0.7 + atk * 0.1 });
    }
    stateY[atk] = rig.position.y;
    assert.ok(Number.isFinite(rig.position.y), `atkState ${atk} rig.position.y must be finite`);
    assert.ok(Number.isFinite(rig.rotation.y), `atkState ${atk} rig.rotation.y must be finite`);
  }

  // Verify Phase-2 domain-shift levitation (atkState 4) floats markedly higher than idle (atkState 0)
  assert.ok(
    stateY[4] > stateY[0] + 0.6,
    `Phase-2 levitation (atkState 4, y=${stateY[4].toFixed(2)}) must rise clearly above idle (y=${stateY[0].toFixed(2)})`,
  );

  // Verify Phase-2 crimson overdrive shifts HDR materials to crimson (r > b * 2.0) while strictly clamped <= 2.2
  view.sync(true, 77, 2, 4, 14, 64, -16, 0.7, 150, 500);
  for (let i = 0; i < 12; i++) {
    time += 0.05;
    view.update(0.05, time);
  }
  let foundCrimsonOverdrive = false;
  let maxEmissive = 0;
  let boxGeoCount = 0;
  let meshCount = 0;
  view.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      meshCount++;
      if (obj.geometry instanceof THREE.BoxGeometry) boxGeoCount++;
      if (obj.material instanceof THREE.MeshBasicMaterial && obj.material.toneMapped === false) {
        const c = obj.material.color;
        maxEmissive = Math.max(maxEmissive, c.r, c.g, c.b);
        if (c.r >= 1.75 && c.r <= 1.805 && c.r > c.b * 2.0) {
          foundCrimsonOverdrive = true;
        }
      }
    }
  });
  assert.equal(boxGeoCount, 0, 'MoonswordView must contain zero raw BoxGeometry box-man anatomy');
  assert.ok(meshCount >= 40, `MoonswordView must have rich sculpted multi-piece geometry (got ${meshCount} meshes)`);
  assert.equal(foundCrimsonOverdrive, true, 'Phase 2 must drive HDR blade/halo/visor materials into molten crimson overdrive');
  assert.ok(maxEmissive <= 2.201, `Phase 2 HDR emissives must stay clamped <= 2.2 to prevent bloom white-out (got ${maxEmissive.toFixed(2)})`);

  // Verify asymmetric Phase-2 levitation knee tuck (no stiff T-pose!)
  assert.ok(view.skel.kneeL.rotation.x > 0.9, `Phase-2 levitation must tuck left knee sharply (got ${view.skel.kneeL.rotation.x.toFixed(2)})`);
  assert.ok(view.skel.elbowR.rotation.x < -0.45, `Phase-2 levitation must bend sword elbow dramatically (got ${view.skel.elbowR.rotation.x.toFixed(2)})`);

  // Verify coiled idle combat stance (bent knees + bent sword elbow)
  view.sync(true, 77, 1, 0, 14, 64, -16, 0.7, 450, 500);
  for (let i = 0; i < 14; i++) {
    time += 0.05;
    view.update(0.05, time, { x: 14, y: 64, z: -16, yaw: 0.7 });
  }
  assert.ok(view.skel.kneeL.rotation.x > 0.25, `Idle stance must bend left knee (got ${view.skel.kneeL.rotation.x.toFixed(2)})`);
  assert.ok(view.skel.kneeR.rotation.x > 0.20, `Idle stance must bend right knee (got ${view.skel.kneeR.rotation.x.toFixed(2)})`);
  assert.ok(view.skel.elbowR.rotation.x < -0.55, `Idle stance must bend sword elbow (got ${view.skel.elbowR.rotation.x.toFixed(2)})`);

  // Verify live WeaponTrailRibbon emits during active spin/slash frames & clears on hide()
  view.sync(true, 77, 2, 3, 14, 64, -16, 0.7, 200, 500);
  for (let i = 0; i < 6; i++) {
    time += 0.03;
    view.update(0.03, time, { x: 14, y: 64, z: -16, yaw: 0.7 });
  }
  const trailMesh = scene.children.find((c) => c !== view.group && c instanceof THREE.Mesh) as THREE.Mesh | undefined;
  assert.ok(trailMesh, 'WeaponTrailRibbon mesh must be added to scene');
  assert.equal(trailMesh.visible, true, 'WeaponTrailRibbon must actively emit during cross-slash spin');

  // Explicit hide() cleanly deactivates, hides rig, and clears trail ribbon
  view.hide();
  assert.equal(view.active, false);
  assert.equal(view.mobId, -1);
  assert.equal(view.group.visible, false);
  assert.equal(trailMesh.visible, false, 'hide() must clear WeaponTrailRibbon');

  // Deactivate on sync(false, ...)
  view.sync(true, 77, 1, 0, 14, 64, -16, 0.7, 450, 500);
  view.sync(false, -1, 1, 0, 0, 0, 0, 0, 0, 1);
  assert.equal(view.active, false);
  assert.equal(view.mobId, -1);
  assert.equal(view.group.visible, false);

  view.update(0.05, (time += 0.05));
  assert.equal(view.group.visible, false);

  view.dispose();
  assert.equal(scene.children.includes(view.group), false);
  assert.equal(scene.children.includes(trailMesh), false, 'dispose() must remove WeaponTrailRibbon from scene');
});

test('DomainShift Domain 4 (Glacial Abyssal Spire): 5.4s lifecycle, sculpted zero-BoxGeometry silhouette, camera choreography, glacial atmosphere & clean dispose', () => {
  const scene = new THREE.Scene();
  const domain = new DomainShift(scene);
  const { audio, played } = mockAudio();
  const cam = new THREE.PerspectiveCamera(75, 16 / 9, 0.08, 1400);
  const camPos = { x: 8, y: 66, z: -12 };
  const baseYaw = 0.25;
  const basePitch = 0.0;
  const baseFov = 75;

  // Trigger Domain 4: Glacial Abyssal Spire
  const ok = domain.trigger({ x: 8, y: 66, z: -42 }, 0, 'glacial_preview', audio, undefined, 4);
  assert.equal(ok, true);
  assert.equal(domain.domainId, 4);
  assert.equal(domain.phase, 'cutscene');
  assert.equal(domain.root.visible, true);
  assert.deepEqual(played, ['moon_charge']);

  // Advance to overhead raise & diamond star-glint window before cleave (t = 1.90s)
  let t = 0;
  for (let i = 0; i < 19; i++) {
    t += 0.1;
    domain.update(0.1, t, camPos, null, audio);
  }
  assert.equal(domain.phase, 'cutscene');
  assert.equal(domain.splitAmt, 0);
  assert.equal(domain.swordProgress, 0, 'swordProgress must stay 0 before glacial cleave starts at 1.98s');
  assert.ok(domain.letterbox > 0.1, `letterbox should be active during cutscene (got ${domain.letterbox})`);
  assert.equal(played.filter((s) => s === 'moon_cleave').length, 0);

  // Inspect camera choreography during pre-cleave zoom-in (t = 2.10s)
  for (let i = 0; i < 2; i++) {
    t += 0.1;
    domain.update(0.1, t, camPos, null, audio);
  }
  assert.equal(domain.applyCamera(cam, camPos, baseYaw, basePitch, baseFov), true);
  assert.ok(cam.rotation.x > 0.35, `camera pitch must look skyward toward Frozen Aurora Eclipse Crown (got ${cam.rotation.x.toFixed(3)})`);
  assert.ok(cam.fov < baseFov - 5, `camera must zoom in before glacial cleave (got fov=${cam.fov.toFixed(1)})`);

  // Inspect sculpted Frost Sovereign silhouette, 6 dorsal wing-blades, 14 spires, zero BoxGeometry & clamped HDR <= 2.2
  const glacialRoot = domain.root.getObjectByName('glacialRoot');
  const sovereignGroup = domain.root.getObjectByName('glacialSovereignGroup');
  const spireRoot = domain.root.getObjectByName('glacialSpireRoot');
  assert.ok(glacialRoot, 'glacialRoot must exist in domain.root');
  assert.equal(glacialRoot.visible, true, 'glacialRoot must be visible when domainId = 4');
  assert.ok(sovereignGroup, 'glacialSovereignGroup must exist');
  assert.ok(spireRoot, 'glacialSpireRoot must exist');
  assert.equal(spireRoot.children.length, 14, 'Glacial Abyssal Spire must have 14 Glacier Spire Monoliths');

  let boxGeoCount = 0;
  let sovereignMeshCount = 0;
  let wingBladeCount = 0;
  let maxGlacialHdr = 0;
  sovereignGroup.traverse((obj) => {
    if (obj.name.startsWith('frostWingBlade_')) wingBladeCount++;
    if (obj instanceof THREE.Mesh) {
      sovereignMeshCount++;
      if (obj.geometry instanceof THREE.BoxGeometry) boxGeoCount++;
    }
  });
  glacialRoot.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (obj.geometry instanceof THREE.BoxGeometry) boxGeoCount++;
      if (obj.material instanceof THREE.MeshBasicMaterial && obj.material.toneMapped === false) {
        const c = obj.material.color;
        maxGlacialHdr = Math.max(maxGlacialHdr, c.r, c.g, c.b);
      }
    }
  });
  assert.equal(boxGeoCount, 0, 'Domain 4 Frost Sovereign & scene graph must contain zero raw BoxGeometry');
  assert.equal(wingBladeCount, 6, 'Frost Sovereign must have 6 fanned dorsal crystalline wing-blades');
  assert.ok(sovereignMeshCount >= 30, `Frost Sovereign must have rich sculpted multi-piece geometry (got ${sovereignMeshCount})`);
  assert.ok(maxGlacialHdr <= 2.201, `Domain 4 HDR emissives must stay strictly clamped <= 2.2 (got ${maxGlacialHdr.toFixed(3)})`);

  // Cross glacial sky-cleave impact at t = 2.25s -> 2.35s: flash spikes, FOV punches outward, & moon_cleave fires once
  for (let i = 0; i < 3; i++) {
    t += 0.1;
    domain.update(0.1, t, camPos, null, audio);
  }
  assert.equal(played.filter((s) => s === 'moon_cleave').length, 1, 'moon_cleave must fire exactly once at t = 2.25s');
  assert.ok(domain.flash > 0, `glacial cleave impact must trigger flash spike (got ${domain.flash})`);
  assert.ok(domain.swordProgress > 0.7, `swordProgress must progress rapidly through cleave (got ${domain.swordProgress})`);
  assert.equal(domain.applyCamera(cam, camPos, baseYaw, basePitch, baseFov), true);
  assert.ok(cam.fov > baseFov + 5, `glacial impact must punch FOV outward (got fov=${cam.fov.toFixed(1)})`);

  // Advance post-cleave (t = 3.20s): cleave complete & Frozen Crown / Aurora Halo expanded
  for (let i = 0; i < 8; i++) {
    t += 0.1;
    domain.update(0.1, t, camPos, null, audio);
  }
  assert.ok(domain.swordProgress >= 0.99, `swordProgress must complete at 1.0 post-cleave (got ${domain.swordProgress})`);
  assert.ok(domain.splitAmt > 0.5, `splitAmt must grow past 0.5 after sky-cleave (got ${domain.splitAmt})`);
  assert.equal(played.filter((s) => s === 'moon_cleave').length, 1);

  // Complete 5.4s cutscene -> persistent 'active' Glacial Abyssal Spire domain
  for (let i = 0; i < 25; i++) {
    t += 0.1;
    domain.update(0.1, t, camPos, null, audio);
  }
  assert.equal(domain.phase, 'active');
  assert.equal(domain.intensity, 1);
  assert.equal(domain.letterbox, 0);
  assert.equal(domain.swordProgress, 0);
  assert.ok(domain.splitAmt >= 0.95, `splitAmt must reach >= 0.95 in active phase (got ${domain.splitAmt})`);
  assert.equal(domain.applyCamera(cam, camPos, baseYaw, basePitch, baseFov), false, 'applyCamera must stop overriding in active phase');

  // Verify glacial-midnight + aurora-cyan atmosphere & ice-cyan flashColor
  const atm = domain.getAtmosphere();
  assert.equal(atm.intensity, 1);
  assert.equal(atm.letterbox, 0);
  assert.deepEqual(atm.flashColor, [0.45, 0.92, 1.0]);
  assert.ok(atm.zenith[2] > atm.zenith[0] && atm.zenith[2] > atm.zenith[1], 'zenith must be deep glacial-midnight blue');
  assert.ok(atm.aurora[2] > atm.aurora[0] && atm.aurora[1] > atm.aurora[0], 'aurora must be aurora-cyan');
  assert.ok(atm.tint[2] > atm.tint[0], 'tint must carry a cool glacial ice-cyan bias');
  assert.ok(atm.bloomBoost > 0);
  assert.ok(atm.vignetteBoost > 0);

  // End domain -> smooth 1.4s dissolve back to idle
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
  assert.equal(domain.trigger(camPos, 0, 'after_dispose', audio, undefined, 4), false);
});
