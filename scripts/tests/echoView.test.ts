// Unit tests for Articulated 3D Floating Echo Companions (`EchoView`).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EchoView, ECHO_KEYS, type EchoKey } from '../../src/render/echoView';

test('EchoView switches cleanly across all 5 Echo Companions and animates bespoke articulated parts', () => {
  const scene = new THREE.Scene();
  const echo = new EchoView(scene);

  assert.equal(scene.children.includes(echo.group), true, 'echo.group added to scene');
  assert.equal(echo.group.frustumCulled, false, 'echo.group has frustumCulled = false');
  assert.equal(echo.group.visible, false, 'starts hidden');
  assert.equal(echo.activeEcho, null, 'starts with no active echo');

  const getSubGroup = (k: EchoKey): THREE.Object3D => {
    const found = echo.group.getObjectByName(k);
    assert.ok(found, `expected sub-group named "${k}"`);
    return found;
  };

  for (const k of ECHO_KEYS) {
    assert.equal(getSubGroup(k).visible, false, `${k} starts hidden`);
  }

  let t = 0;

  // 1. Hearth-Wisp Echo (`wisp_lantern_echo`): core flickers/spins & 3 ember motes orbit
  const wispGroup = getSubGroup('wisp_lantern_echo');
  const wispCore = wispGroup.getObjectByName('wispCore');
  const ember0 = wispGroup.getObjectByName('emberMote0');
  const ember1 = wispGroup.getObjectByName('emberMote1');
  const ember2 = wispGroup.getObjectByName('emberMote2');
  assert.ok(wispCore && ember0 && ember1 && ember2, 'Hearth-Wisp core and 3 ember motes exist');

  echo.update(0.05, (t += 0.05), 'wisp_lantern_echo', 0, 10, 0, 0);
  const ember0StartX = ember0.position.x;
  const ember0StartZ = ember0.position.z;
  const coreStartRotY = wispCore.rotation.y;
  for (let i = 0; i < 6; i++) {
    echo.update(0.05, (t += 0.05), 'wisp_lantern_echo', 0, 10, 0, 0);
  }
  assert.equal(echo.activeEcho, 'wisp_lantern_echo');
  assert.equal(echo.group.visible, true);
  for (const k of ECHO_KEYS) assert.equal(getSubGroup(k).visible, k === 'wisp_lantern_echo');
  assert.ok(
    Math.hypot(ember0.position.x - ember0StartX, ember0.position.z - ember0StartZ) > 0.05,
    'Hearth-Wisp ember motes orbit over time',
  );
  assert.notEqual(wispCore.rotation.y, coreStartRotY, 'Hearth-Wisp core rotates');

  // 2. Hollow Spore-Sprite (`spore_sprite_echo`): articulated crystal wings (`wingL`, `wingR`) flutter
  const sporeGroup = getSubGroup('spore_sprite_echo');
  const sporeWingL = sporeGroup.getObjectByName('wingL');
  const sporeWingR = sporeGroup.getObjectByName('wingR');
  assert.ok(sporeWingL && sporeWingR, 'Spore-Sprite wingL and wingR exist');

  const sporeFlaps: number[] = [];
  for (let i = 0; i < 8; i++) {
    echo.update(0.04, (t += 0.04), 'spore_sprite_echo', 0, 10, 0, 0);
    sporeFlaps.push(sporeWingL.rotation.y);
  }
  assert.equal(echo.activeEcho, 'spore_sprite_echo');
  for (const k of ECHO_KEYS) assert.equal(getSubGroup(k).visible, k === 'spore_sprite_echo');
  assert.ok(
    Math.max(...sporeFlaps) - Math.min(...sporeFlaps) > 0.4,
    'Spore-Sprite crystal wings flutter actively',
  );
  assert.ok(
    Math.abs(sporeWingL.rotation.y + sporeWingR.rotation.y) < 1e-6,
    'Spore-Sprite left and right wings mirror each other',
  );

  // 3. Tempest Owl Echo (`storm_owl_echo`): feathered wings (`wingL`, `wingR`) flap & lightning crown spins
  const owlGroup = getSubGroup('storm_owl_echo');
  const owlWingL = owlGroup.getObjectByName('wingL');
  const owlWingR = owlGroup.getObjectByName('wingR');
  const stormCrown = owlGroup.getObjectByName('stormCrown');
  assert.ok(owlWingL && owlWingR && stormCrown, 'Tempest Owl wings and stormCrown exist');

  const owlFlaps: number[] = [];
  echo.update(0.05, (t += 0.05), 'storm_owl_echo', 0, 10, 0, 0);
  const crownRotStart = stormCrown.rotation.y;
  for (let i = 0; i < 10; i++) {
    echo.update(0.05, (t += 0.05), 'storm_owl_echo', 0, 10, 0, 0);
    owlFlaps.push(owlWingL.rotation.z);
  }
  assert.equal(echo.activeEcho, 'storm_owl_echo');
  for (const k of ECHO_KEYS) assert.equal(getSubGroup(k).visible, k === 'storm_owl_echo');
  assert.ok(
    Math.max(...owlFlaps) - Math.min(...owlFlaps) > 0.5,
    'Tempest Owl wings flap clearly',
  );
  assert.ok(
    Math.abs(stormCrown.rotation.y - crownRotStart) > 0.5,
    'Tempest Owl lightning crown rotates',
  );

  // 4. Prism Seraph Echo (`prism_seraph_echo`): counter-rotating astrolabe rings & 4 crystal wings
  const seraphGroup = getSubGroup('prism_seraph_echo');
  const ringA = seraphGroup.getObjectByName('astrolabeRingA');
  const ringB = seraphGroup.getObjectByName('astrolabeRingB');
  const seraphWing0 = seraphGroup.getObjectByName('seraphWing0');
  const seraphWing3 = seraphGroup.getObjectByName('seraphWing3');
  assert.ok(ringA && ringB && seraphWing0 && seraphWing3, 'Prism Seraph rings and 4 wings exist');

  echo.update(0.05, (t += 0.05), 'prism_seraph_echo', 0, 10, 0, 0);
  const ringAStart = ringA.rotation.y;
  const ringBStart = ringB.rotation.y;
  for (let i = 0; i < 6; i++) {
    echo.update(0.05, (t += 0.05), 'prism_seraph_echo', 0, 10, 0, 0);
  }
  assert.equal(echo.activeEcho, 'prism_seraph_echo');
  for (const k of ECHO_KEYS) assert.equal(getSubGroup(k).visible, k === 'prism_seraph_echo');
  assert.ok(ringA.rotation.y > ringAStart, 'astrolabeRingA rotates forward');
  assert.ok(ringB.rotation.y < ringBStart, 'astrolabeRingB counter-rotates opposite to ringA');

  // 5. Sundered-Moon Echo (`cleft_moon_echo`): split hemispheres & 2 orbiting crescent swords
  const moonGroup = getSubGroup('cleft_moon_echo');
  const moonHalfL = moonGroup.getObjectByName('moonHalfL');
  const moonHalfR = moonGroup.getObjectByName('moonHalfR');
  const sword0 = moonGroup.getObjectByName('crescentSword0');
  const sword1 = moonGroup.getObjectByName('crescentSword1');
  assert.ok(moonHalfL && moonHalfR && sword0 && sword1, 'Sundered-Moon halves and 2 crescent swords exist');

  echo.update(0.05, (t += 0.05), 'cleft_moon_echo', 0, 10, 0, 0);
  const sw0StartX = sword0.position.x;
  const sw0StartZ = sword0.position.z;
  for (let i = 0; i < 8; i++) {
    echo.update(0.05, (t += 0.05), 'cleft_moon_echo', 0, 10, 0, 0);
  }
  assert.equal(echo.activeEcho, 'cleft_moon_echo');
  for (const k of ECHO_KEYS) assert.equal(getSubGroup(k).visible, k === 'cleft_moon_echo');
  assert.ok(moonHalfL.position.x < -0.02 && moonHalfR.position.x > 0.02, 'split moon hemispheres remain separated');
  assert.ok(
    Math.hypot(sword0.position.x - sw0StartX, sword0.position.z - sw0StartZ) > 0.1,
    'crescent swords orbit around the split moon',
  );
  assert.ok(
    Math.abs(sword0.position.x + sword1.position.x) < 1e-5,
    'the 2 crescent swords orbit on opposite sides of the moon',
  );

  // Hides cleanly when echoKey === null
  echo.update(0.05, (t += 0.05), null, 0, 10, 0, 0);
  assert.equal(echo.activeEcho, null);
  assert.equal(echo.group.visible, false);
  for (const k of ECHO_KEYS) assert.equal(getSubGroup(k).visible, false);

  echo.dispose();
  assert.equal(scene.children.includes(echo.group), false, 'echo.group removed from scene on dispose');
});

test('EchoView performs exponential spring-damped shoulder follow and 0.35s pulse() flare', () => {
  const scene = new THREE.Scene();
  const echo = new EchoView(scene);

  // Initial update snaps cleanly beside the left-rear shoulder at py + 1.65 + bob
  const t0 = 0.0;
  echo.update(0.05, t0, 'wisp_lantern_echo', 10, 20, -4, 0);
  assert.ok(echo.group.position.x < 10 - 0.5, 'offset to player left at yaw=0');
  assert.ok(echo.group.position.z > -4, 'offset slightly rear-side at yaw=0');
  assert.ok(
    Math.abs(echo.group.position.y - (20 + 1.65)) < 1e-5,
    `hover Y matches py + 1.65 at t=0 (got ${echo.group.position.y.toFixed(4)})`,
  );

  // Player dashes +10 units on X: first step follows exponentially (~1 - exp(-0.05 * 8) ~= 0.3297)
  const startX = echo.group.position.x;
  const expectedTargetX = startX + 10;
  echo.update(0.05, 0.05, 'wisp_lantern_echo', 20, 20, -4, 0);
  const movedFrac = (echo.group.position.x - startX) / (expectedTargetX - startX);
  const expectedFrac = 1 - Math.exp(-0.05 * 8);
  assert.ok(
    Math.abs(movedFrac - expectedFrac) < 1e-4,
    `spring follow factor matches 1 - exp(-dt * 8) (got ${movedFrac.toFixed(5)}, expected ${expectedFrac.toFixed(5)})`,
  );
  assert.ok(echo.group.position.x < expectedTargetX - 1, 'trails smoothly behind sudden dash');

  // After ~1.2s of steady frames, converges close to the new shoulder target
  let t = 0.05;
  for (let i = 0; i < 24; i++) {
    t += 0.05;
    echo.update(0.05, t, 'wisp_lantern_echo', 20, 20, -4, 0);
  }
  assert.ok(
    Math.abs(echo.group.position.x - expectedTargetX) < 0.05,
    'converges smoothly to new player shoulder target',
  );

  // Rotating yaw by PI/2 shifts left-shoulder offset to +Z side
  for (let i = 0; i < 30; i++) {
    t += 0.05;
    echo.update(0.05, t, 'wisp_lantern_echo', 20, 20, -4, Math.PI * 0.5);
  }
  assert.ok(echo.group.position.z > -4 + 0.5, 'yaw rotation rotates shoulder offset cleanly around player');

  // Pulse flare test: 0.35s scale & spin flare that settles back to 1.0 / 0
  const pivot = echo.group.getObjectByName('echoPivot');
  assert.ok(pivot, 'echoPivot exists');
  assert.equal(pivot.scale.x, 1, 'rest scale is 1.0 before pulse()');
  assert.equal(pivot.rotation.y, 0, 'rest spin is 0 before pulse()');

  echo.pulse();
  t += 0.05;
  echo.update(0.05, t, 'wisp_lantern_echo', 20, 20, -4, Math.PI * 0.5);
  assert.ok(pivot.scale.x > 1.2, `pulse() flares scale clearly above 1.2 (got ${pivot.scale.x.toFixed(3)})`);
  assert.ok(pivot.rotation.y > 0.5, `pulse() adds spin burst (got ${pivot.rotation.y.toFixed(3)})`);

  // Step past 0.35s pulse duration (total 0.40s elapsed since pulse())
  for (let i = 0; i < 7; i++) {
    t += 0.05;
    echo.update(0.05, t, 'wisp_lantern_echo', 20, 20, -4, Math.PI * 0.5);
  }
  assert.equal(pivot.scale.x, 1, 'scale returns cleanly to 1.0 after 0.35s pulse');
  assert.equal(pivot.rotation.y, 0, 'spin returns cleanly to 0 after 0.35s pulse');

  // Dispose cleans up and makes subsequent updates no-ops
  echo.dispose();
  assert.equal(scene.children.includes(echo.group), false);
  echo.update(0.05, (t += 0.05), 'cleft_moon_echo', 20, 20, -4, 0);
  assert.equal(echo.activeEcho, null, 'remains inactive after dispose');
  assert.equal(echo.group.visible, false, 'remains hidden after dispose');
  // Calling dispose twice is safe
  echo.dispose();
});
