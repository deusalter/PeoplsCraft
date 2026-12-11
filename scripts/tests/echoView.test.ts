// Unit tests for Articulated 3D Floating Echo Companions (`EchoView`).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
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

test('EchoView B4 craft audit: zero BoxGeometry, zero AdditiveBlending, strictly clamped HDR <= 1.8', (ctx) => {
  const srcPath = path.resolve(process.cwd(), 'src/render/echoView.ts');
  const source = fs.readFileSync(srcPath, 'utf8');
  assert.equal(/BoxGeometry/.test(source), false, 'src/render/echoView.ts must not reference BoxGeometry');
  assert.equal(/AdditiveBlending/.test(source), false, 'src/render/echoView.ts must not reference AdditiveBlending');

  const scene = new THREE.Scene();
  const echo = new EchoView(scene);
  let peakHdrObserved = 0;
  let uniqueMatCount = 0;

  const checkAllMaterials = (label: string): void => {
    const seen = new Set<THREE.Material>();
    echo.group.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      assert.notEqual(obj.geometry.type, 'BoxGeometry', `${label}: mesh "${obj.name}" must not use BoxGeometry`);
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (seen.has(m)) continue;
        seen.add(m);
        assert.equal(
          m.blending,
          THREE.NormalBlending,
          `${label}: material must use NormalBlending (got ${m.blending})`,
        );
        const col = (m as THREE.MeshBasicMaterial).color;
        if (col) {
          peakHdrObserved = Math.max(peakHdrObserved, col.r, col.g, col.b);
          assert.ok(
            col.r <= 1.85 && col.g <= 1.85 && col.b <= 1.85,
            `${label}: HDR material color exceeds 1.85 (${col.r.toFixed(3)}, ${col.g.toFixed(3)}, ${col.b.toFixed(3)})`,
          );
          assert.ok(
            col.r <= 1.8001 && col.g <= 1.8001 && col.b <= 1.8001,
            `${label}: HDR material color exceeds strict 1.8 cap (${col.r.toFixed(3)}, ${col.g.toFixed(3)}, ${col.b.toFixed(3)})`,
          );
          assert.ok(
            Number.isFinite(col.r) && Number.isFinite(col.g) && Number.isFinite(col.b),
            `${label}: material color must be finite`,
          );
        }
      }
    });
    uniqueMatCount = seen.size;
    assert.ok(seen.size >= 15, `${label}: expected rich per-echo material palette (got ${seen.size})`);
  };

  // Audit constructor state before any update()
  checkAllMaterials('constructor');

  // Audit across idle, moving, and pulse() peak frames for all 5 echoes
  let t = 0;
  for (const key of ECHO_KEYS) {
    // Idle frames
    for (let i = 0; i < 4; i++) {
      t += 0.05;
      echo.update(0.05, t, key, 0, 5, 0, 0);
    }
    checkAllMaterials(`${key}:idle`);

    // Moving / dash + yaw turn frames
    for (let i = 0; i < 6; i++) {
      t += 0.04;
      echo.update(0.04, t, key, i * 1.8, 5 + i * 0.2, -i * 1.1, i * 0.35);
    }
    checkAllMaterials(`${key}:moving`);

    // Pulse peak & follow-through frames
    echo.pulse();
    for (let i = 0; i < 10; i++) {
      t += 0.035;
      echo.update(0.035, t, key, 10 + i * 0.4, 6, -6, 1.8 + i * 0.12);
      checkAllMaterials(`${key}:pulse[${i}]`);
    }
  }

  ctx.diagnostic(`materials=${uniqueMatCount}, allNormalBlending=true, peakHDR=${peakHdrObserved.toFixed(3)}`);
  echo.dispose();
});

test('EchoView B4 distinct sculpted silhouettes, rune rings, ribbons, and NaN-free animation across all 5 echoes', (ctx) => {
  const scene = new THREE.Scene();
  const echo = new EchoView(scene);

  const countTrisAndMeshes = (root: THREE.Object3D): { tris: number; meshes: number } => {
    let tris = 0;
    let meshes = 0;
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      meshes++;
      const geo = obj.geometry;
      if (geo.index) {
        tris += geo.index.count / 3;
      } else if (geo.attributes.position) {
        tris += geo.attributes.position.count / 3;
      }
    });
    return { tris: Math.round(tris), meshes };
  };

  const signatures = new Set<string>();
  let t = 0;

  // Expected bespoke rune-ring / ribbon nodes on each archetype
  const expectedNodes: Record<EchoKey, readonly string[]> = {
    wisp_lantern_echo: ['wispCore', 'wispRuneRing', 'wispTassel1', 'wispTassel2', 'wispCloakSeg1', 'wispCloakSeg2'],
    spore_sprite_echo: ['wingL', 'wingR', 'sporeRuneRing', 'sporeVeilL1', 'sporeVeilL2', 'sporeVeilR1', 'sporeVeilR2'],
    storm_owl_echo: ['wingL', 'wingR', 'stormCrown', 'owlStreamerL1', 'owlStreamerL2', 'owlStreamerR1', 'owlStreamerR2'],
    prism_seraph_echo: ['prismCore', 'astrolabeRingA', 'astrolabeRingB', 'seraphWing0', 'seraphRibbonL1', 'seraphRibbonR2'],
    cleft_moon_echo: ['moonHalfL', 'moonHalfR', 'moonAstrolabe', 'moonRibbonL1', 'moonRibbonR2', 'crescentSword0', 'crescentSword1'],
  };

  for (const key of ECHO_KEYS) {
    const sub = echo.group.getObjectByName(key);
    assert.ok(sub, `missing sub-group "${key}"`);

    for (const nodeName of expectedNodes[key]) {
      assert.ok(sub.getObjectByName(nodeName), `${key}: expected sculpted node "${nodeName}"`);
    }

    const { tris, meshes } = countTrisAndMeshes(sub);
    assert.ok(tris >= 600, `${key}: expected rich sculpted triangle count >= 600 (got ${tris})`);
    assert.ok(meshes >= 15, `${key}: expected detailed multi-part mesh assembly >= 15 (got ${meshes})`);

    // Activate & run through idle -> dash -> yaw turn -> cast-surge pulse, verifying zero NaN
    echo.update(0.05, (t += 0.05), key, 0, 10, 0, 0);
    echo.update(0.05, (t += 0.05), key, 8, 10.5, -5, 0.9);
    echo.pulse();
    for (let i = 0; i < 8; i++) {
      echo.update(0.05, (t += 0.05), key, 8 + i * 0.5, 10.5, -5 - i * 0.3, 0.9 + i * 0.2);
    }

    sub.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(sub);
    const size = new THREE.Vector3();
    box.getSize(size);
    assert.ok(
      size.x > 0.25 && size.y > 0.25 && size.z > 0.25,
      `${key}: expected non-degenerate 3D silhouette extent (got ${size.x.toFixed(2)}x${size.y.toFixed(2)}x${size.z.toFixed(2)})`,
    );

    // Every transform and matrix element must stay finite (zero NaN/Infinity)
    echo.group.traverse((obj) => {
      assert.ok(
        Number.isFinite(obj.position.x) && Number.isFinite(obj.position.y) && Number.isFinite(obj.position.z),
        `${key}: non-finite position on "${obj.name}"`,
      );
      assert.ok(
        Number.isFinite(obj.rotation.x) && Number.isFinite(obj.rotation.y) && Number.isFinite(obj.rotation.z),
        `${key}: non-finite rotation on "${obj.name}"`,
      );
      assert.ok(
        Number.isFinite(obj.scale.x) && Number.isFinite(obj.scale.y) && Number.isFinite(obj.scale.z),
        `${key}: non-finite scale on "${obj.name}"`,
      );
    });

    signatures.add(`${meshes}:${tris}:${size.x.toFixed(2)}:${size.y.toFixed(2)}`);
    ctx.diagnostic(`${key}: tris=${tris}, meshes=${meshes}, bbox=${size.x.toFixed(2)}x${size.y.toFixed(2)}x${size.z.toFixed(2)}`);
  }

  assert.equal(signatures.size, ECHO_KEYS.length, 'all 5 echoes must have distinct sculpted silhouette signatures');

  echo.dispose();
  assert.equal(scene.children.includes(echo.group), false, 'clean dispose removes echo.group from scene');
});
