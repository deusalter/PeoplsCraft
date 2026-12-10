// Unit tests for Sundered Moon Domain Shift cutscene/skybox state machine & 3D Kinetic Slash Arcs.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DomainShift, type DomainAudio, type DomainBoss } from '../../src/render/domainShift';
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

test('DomainShift full lifecycle: idle -> cutscene -> cleave impact -> active -> dissolving -> idle', () => {
  const scene = new THREE.Scene();
  const domain = new DomainShift(scene);
  const { audio, played } = mockAudio();
  const camPos = { x: 10, y: 64, z: -20 };

  assert.equal(domain.phase, 'idle');
  assert.equal(domain.intensity, 0);
  assert.equal(domain.root.visible, false);

  // Trigger cutscene
  const ok = domain.trigger({ x: 10, y: 64, z: -50 }, 0, 'preview', audio);
  assert.equal(ok, true);
  assert.equal(domain.phase, 'cutscene');
  assert.equal(domain.root.visible, true);
  assert.deepEqual(played, ['moon_charge']);

  // Advance just before cleave impact (t = 2.0s)
  let t = 0;
  for (let i = 0; i < 20; i++) {
    t += 0.1;
    domain.update(0.1, t, camPos, null, audio);
  }
  assert.equal(domain.phase, 'cutscene');
  assert.equal(domain.splitAmt, 0);
  assert.ok(domain.letterbox > 0.1, `letterbox should be active during cutscene (got ${domain.letterbox})`);
  assert.equal(played.filter((s) => s === 'moon_cleave').length, 0);

  // Cross cleave impact (t = 2.25s -> 2.35s): hit-stop flash spikes & 'moon_cleave' fires once
  for (let i = 0; i < 4; i++) {
    t += 0.1;
    domain.update(0.1, t, camPos, null, audio);
  }
  assert.equal(played.filter((s) => s === 'moon_cleave').length, 1, 'moon_cleave must fire exactly once');
  assert.ok(domain.flash > 0, `cleave impact must trigger flash spike (got ${domain.flash})`);

  // Advance further past cleave (t = 3.2s): splitAmt > 0.5 and moon_cleave still fired only once
  for (let i = 0; i < 8; i++) {
    t += 0.1;
    domain.update(0.1, t, camPos, null, audio);
  }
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

test('DomainShift auto-triggers on boss <= 55% HP, never re-triggers same boss, and auto-dissolves on boss death', () => {
  const scene = new THREE.Scene();
  const domain = new DomainShift(scene);
  const { audio, played } = mockAudio();
  const camPos = { x: 0, y: 64, z: 0 };

  // Low maxHp (< 180) mob never auto-triggers
  const weakMob: DomainBoss = { id: 1, hp: 50, maxHp: 120, x: 0, y: 64, z: -20 };
  domain.update(0.1, 0.1, camPos, weakMob, audio);
  assert.equal(domain.phase, 'idle');

  // Real boss above 55% HP does not trigger yet
  const boss: DomainBoss = { id: 42, hp: 200, maxHp: 300, x: 20, y: 64, z: -20 };
  domain.update(0.1, 0.2, camPos, boss, audio);
  assert.equal(domain.phase, 'idle');

  // Boss drops to 55% HP -> auto-triggers immediately
  boss.hp = 165;
  domain.update(0.1, 0.3, camPos, boss, audio);
  assert.equal(domain.phase, 'cutscene');
  assert.equal(domain.sourceId, 42);
  assert.equal(domain.triggeredIds.has(42), true);
  assert.equal(played.includes('moon_charge'), true);

  // Finish cutscene while boss stays alive
  let t = 0.3;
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

test('DomainShift applyCamera overrides FOV/pitch during cutscene and yields back once active', () => {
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
});

test('SlashArcs spawns combo beats 1/2/3 and parry rings, then cleans them up on expiry', () => {
  const scene = new THREE.Scene();
  const arcs = new SlashArcs(scene);

  assert.equal(arcs.activeCount(), 0);

  // Spawn all 3 combo beats + a parry ring
  arcs.spawnSlash(0, 1.5, 0, 0, 0, 1, 0x88d8ff, 1.0);
  arcs.spawnSlash(0, 1.5, 0, 0.2, 0.1, 2, 0x88d8ff, 1.0);
  arcs.spawnSlash(0, 1.5, 0, -0.1, 0, 3, 0xffaa44, 1.0);
  arcs.spawnParryRing(0, 1.2, -1.5, 0xffd252);
  assert.equal(arcs.activeCount(), 4);

  // Mid-animation (0.12s): all 4 still active
  arcs.update(0.12);
  assert.equal(arcs.activeCount(), 4);

  // Past combo 1 & 2 duration (0.26s total): beats 1 & 2 expire, finisher & parry ring remain
  arcs.update(0.14);
  assert.equal(arcs.activeCount(), 2);

  // Past finisher & parry ring duration (0.40s total): all slots cleanly hidden & inactive
  arcs.update(0.14);
  assert.equal(arcs.activeCount(), 0);

  // Verify pool reuse works cleanly without throwing
  for (let i = 0; i < 20; i++) {
    arcs.spawnSlash(i, 1, 0, 0, 0, (i % 3) + 1, 0xffffff, 1.1);
  }
  assert.equal(arcs.activeCount(), 12);
  arcs.update(0.5);
  assert.equal(arcs.activeCount(), 0);

  arcs.dispose();
  assert.equal(scene.children.includes(arcs.group), false);
});
