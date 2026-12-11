// Unit tests & AAA craft audit for First-Person Left-Hand Offhand Viewmodel System
// (`src/render/firstPersonOffhand.ts`).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  FIRST_PERSON_OFFHAND_MAX_HDR,
  FirstPersonOffhandView,
  type FirstPersonOffhandState,
} from '../../src/render/firstPersonOffhand';
import { type OffhandKey, type OffhandRigData } from '../../src/render/offhandModels';

const SHIELD_KEYS: readonly OffhandKey[] = [
  'iron_kite_shield',
  'gold_aegis_buckler',
  'lumenite_bulwark',
  'aetherium_star_buckler',
  'hollow_obsidian_bastion',
  'eclipse_rift_ward',
];

const FOCUS_KEYS: readonly OffhandKey[] = [
  'ember_grimoire',
  'frost_astrolabe',
  'storm_conduit_orb',
  'void_reliquary_lantern',
];

const ALL_FP_KEYS: readonly OffhandKey[] = [...SHIELD_KEYS, ...FOCUS_KEYS];

const HDR_LIMIT = 1.8001;
const RETICLE_MAX_X = -0.05;

function makeState(overrides: Partial<FirstPersonOffhandState> = {}): FirstPersonOffhandState {
  return {
    firstPerson: true,
    heldId: 'iron_sword',
    armorTier: 2,
    relicId: undefined,
    isBow: false,
    guardK: 0,
    deflectK: 0,
    channelK: 0,
    moveSpeed: 0,
    grounded: true,
    ...overrides,
  };
}

function stepFrames(
  view: FirstPersonOffhandView,
  state: FirstPersonOffhandState,
  frames = 24,
  dt = 0.016,
  startTime = 0,
): number {
  let t = startTime;
  for (let i = 0; i < frames; i++) {
    t += dt;
    view.update(dt, t, state);
  }
  return t;
}

function assertCraftInvariants(root: THREE.Object3D, label: string): void {
  root.updateMatrixWorld(true);
  let meshCount = 0;

  root.traverse((obj) => {
    const vals = [
      obj.position.x, obj.position.y, obj.position.z,
      obj.rotation.x, obj.rotation.y, obj.rotation.z,
      obj.scale.x, obj.scale.y, obj.scale.z,
    ];
    for (const v of vals) {
      assert.ok(Number.isFinite(v), `${label}: non-finite local transform on "${obj.name || obj.type}"`);
    }
    for (let i = 0; i < obj.matrixWorld.elements.length; i++) {
      assert.ok(
        Number.isFinite(obj.matrixWorld.elements[i]),
        `${label}: non-finite matrixWorld[${i}] on "${obj.name || obj.type}"`,
      );
    }

    if (!(obj instanceof THREE.Mesh)) return;
    meshCount++;
    assert.equal(obj.geometry instanceof THREE.BoxGeometry, false, `${label}: mesh "${obj.name}" must not use BoxGeometry`);
    assert.notEqual(obj.geometry.type, 'BoxGeometry', `${label}: mesh "${obj.name}" geometry.type must not be BoxGeometry`);

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      assert.ok(mat, `${label}: mesh material must exist`);
      assert.equal(
        mat.blending,
        THREE.NormalBlending,
        `${label}: mesh "${obj.name}" must use THREE.NormalBlending`,
      );
      assert.notEqual(
        mat.blending,
        THREE.AdditiveBlending,
        `${label}: mesh "${obj.name}" must never use AdditiveBlending`,
      );
      const col = (mat as THREE.MeshBasicMaterial).color;
      if (col instanceof THREE.Color) {
        assert.ok(
          Number.isFinite(col.r) && Number.isFinite(col.g) && Number.isFinite(col.b) &&
          col.r >= 0 && col.g >= 0 && col.b >= 0 &&
          col.r <= HDR_LIMIT && col.g <= HDR_LIMIT && col.b <= HDR_LIMIT,
          `${label}: material color exceeded HDR <= 1.80 (${col.r.toFixed(4)}, ${col.g.toFixed(4)}, ${col.b.toFixed(4)})`,
        );
      }
    }
  });

  assert.ok(meshCount >= 6, `${label}: expected >= 6 sculpted meshes (got ${meshCount})`);
}

function measureWorldBounds(root: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(root);
}

// ============================================================================
// Test 1 — Static & Runtime AAA Craft Audit (All 10 First-Person Archetypes)
// ============================================================================
test('static & runtime AAA craft audit passes and mounts all 6 shields + 4 arcane focuses in left camera space', () => {
  const srcPath = path.resolve(process.cwd(), 'src/render/firstPersonOffhand.ts');
  const source = fs.readFileSync(srcPath, 'utf8');

  assert.equal(/\bBoxGeometry\b/.test(source), false, 'firstPersonOffhand.ts must contain ZERO BoxGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(source), false, 'firstPersonOffhand.ts must contain ZERO AdditiveBlending');
  assert.equal(FIRST_PERSON_OFFHAND_MAX_HDR, 1.8, 'FIRST_PERSON_OFFHAND_MAX_HDR must be strictly 1.8');

  const view = new FirstPersonOffhandView();
  assert.equal(view.currentKey(), null, 'fresh view starts with null currentKey');
  assert.equal(view.group.visible, false, 'fresh view starts hidden');

  const cases: readonly { key: OffhandKey; state: FirstPersonOffhandState }[] = [
    { key: 'iron_kite_shield', state: makeState({ heldId: 'iron_sword', armorTier: 2 }) },
    { key: 'gold_aegis_buckler', state: makeState({ heldId: 'iron_sword', armorTier: 4 }) },
    { key: 'lumenite_bulwark', state: makeState({ heldId: 'iron_sword', armorTier: 5 }) },
    { key: 'aetherium_star_buckler', state: makeState({ heldId: 'iron_sword', armorTier: 7 }) },
    { key: 'hollow_obsidian_bastion', state: makeState({ heldId: 'iron_sword', armorTier: 8 }) },
    { key: 'eclipse_rift_ward', state: makeState({ heldId: 'iron_sword', armorTier: 10 }) },
    { key: 'ember_grimoire', state: makeState({ heldId: 'ember_staff', armorTier: 4 }) },
    { key: 'frost_astrolabe', state: makeState({ heldId: 'frost_staff', armorTier: 5 }) },
    { key: 'storm_conduit_orb', state: makeState({ heldId: 'storm_staff', armorTier: 7 }) },
    { key: 'void_reliquary_lantern', state: makeState({ heldId: 'void_staff', armorTier: 9 }) },
  ];

  const center = new THREE.Vector3();
  const size = new THREE.Vector3();

  for (const c of cases) {
    stepFrames(view, c.state, 12, 0.016, 1.0);
    assert.equal(view.group.visible, true, `${c.key}: must be visible in first-person`);
    assert.equal(view.currentKey(), c.key, `${c.key}: currentKey must match resolved archetype`);
    assertCraftInvariants(view.group, `${c.key}@rest`);

    const box = measureWorldBounds(view.group);
    assert.equal(box.isEmpty(), false, `${c.key}: world bounds must be non-empty`);
    box.getCenter(center);
    box.getSize(size);

    // Must sit cleanly in front of camera (-Z) and strictly on the left half keeping center reticle clear
    assert.ok(center.z < -0.25 && center.z > -1.2, `${c.key}: must sit in camera view frustum (-Z), got z=${center.z.toFixed(3)}`);
    assert.ok(center.x < -0.20, `${c.key}: center must sit in left half, got x=${center.x.toFixed(3)}`);
    assert.ok(
      box.max.x < RETICLE_MAX_X,
      `${c.key}: right edge must stay clear of center reticle (< ${RETICLE_MAX_X}), got max.x=${box.max.x.toFixed(3)}`,
    );
    assert.ok(
      size.x > 0.06 && size.y > 0.08 && size.z > 0.05,
      `${c.key}: scaled viewmodel volume must be substantial, got ${size.x.toFixed(3)}x${size.y.toFixed(3)}x${size.z.toFixed(3)}`,
    );
  }

  view.dispose();
});

// ============================================================================
// Test 2 — Automatic Hiding for 3rd-Person, Bows & Back-Gear Props
// ============================================================================
test('hides cleanly for 3rd-person, bows, and backgear (ranger_quiver / sovereign_scabbard)', () => {
  const view = new FirstPersonOffhandView();

  // Start mounted with a shield
  stepFrames(view, makeState({ heldId: 'iron_sword', armorTier: 4 }), 6, 0.016, 0);
  assert.equal(view.group.visible, true);
  assert.equal(view.currentKey(), 'gold_aegis_buckler');
  const cachedChild = view.mountPivot.children[0];
  assert.ok(cachedChild, 'mounted child must exist');

  // 1. 3rd-person hides immediately without discarding cached model
  view.update(0.016, 0.2, makeState({ firstPerson: false, heldId: 'iron_sword', armorTier: 4 }));
  assert.equal(view.group.visible, false, 'must hide when firstPerson is false');

  // Returning to 1st-person reuses exact cached model
  view.update(0.016, 0.22, makeState({ firstPerson: true, heldId: 'iron_sword', armorTier: 4 }));
  assert.equal(view.group.visible, true, 'must show again when firstPerson is true');
  assert.equal(view.mountPivot.children[0], cachedChild, 'returning from 3rd-person must reuse cached model');

  // 2. isBow=true hides and clears
  view.update(0.016, 0.25, makeState({ heldId: 'iron_sword', armorTier: 4, isBow: true }));
  assert.equal(view.group.visible, false, 'must hide when isBow is true');
  assert.equal(view.currentKey(), null, 'isBow must clear mounted offhand');
  assert.equal(view.mountPivot.children.length, 0, 'mountPivot must be empty when isBow is true');
  assert.equal(cachedChild.userData.offhandDisposed, true, 'switching to bow must cleanly dispose previous model');

  // 3. Back-gear archetypes (ranger_quiver via bow id or relic, sovereign_scabbard via greatsword/odachi or relic)
  const backgearCases: readonly FirstPersonOffhandState[] = [
    makeState({ heldId: 'oak_bow', armorTier: 5, isBow: false }),
    makeState({ heldId: 'eclipse_odachi', armorTier: 10 }),
    makeState({ heldId: 'iron_greatsword', armorTier: 2 }),
    makeState({ heldId: 'iron_sword', armorTier: 2, relicId: 'ranger_quiver' }),
    makeState({ heldId: 'iron_sword', armorTier: 2, relicId: 'sovereign_scabbard' }),
  ];

  for (const bg of backgearCases) {
    // First mount a valid shield, then switch to backgear
    view.update(0.016, 0.4, makeState({ heldId: 'iron_sword', armorTier: 2 }));
    assert.equal(view.group.visible, true);
    const prev = view.mountPivot.children[0];

    view.update(0.016, 0.42, bg);
    assert.equal(view.group.visible, false, `backgear (${bg.heldId}/${bg.relicId ?? ''}) must stay hidden`);
    assert.equal(view.currentKey(), null, `backgear (${bg.heldId}/${bg.relicId ?? ''}) must not mount into FP hand`);
    assert.equal(view.mountPivot.children.length, 0, 'mountPivot must remain empty for backgear');
    assert.equal(prev.userData.offhandDisposed, true, 'previous model must be disposed when switching to backgear');
  }

  view.dispose();
});

// ============================================================================
// Test 3 — Shield Guard-Brace, Deflect-Recoil & Reticle Clearance Trajectories
// ============================================================================
test('all 6 shields animate distinct rest -> guard-brace -> deflect-recoil trajectories without crossing center reticle', () => {
  for (const key of SHIELD_KEYS) {
    const view = new FirstPersonOffhandView();
    const baseState = makeState({ heldId: 'steel_sword', armorTier: 2, relicId: key });

    // Rest pose
    let t = stepFrames(view, baseState, 30, 0.016, 0);
    assert.equal(view.currentKey(), key);
    const restX = view.armPivot.position.x;
    const restY = view.armPivot.position.y;
    const restZ = view.armPivot.position.z;
    const restRY = view.wristPivot.rotation.y;
    const restRZ = view.wristPivot.rotation.z;
    const restBox = measureWorldBounds(view.group);
    assert.ok(restBox.max.x < RETICLE_MAX_X, `${key}@rest crossed reticle: max.x=${restBox.max.x.toFixed(3)}`);

    // Guard-brace pose (guardK = 1): sweeps inward (+X) and upward (+Y) with angled ward tilt
    t = stepFrames(view, { ...baseState, guardK: 1 }, 30, 0.016, t);
    assertCraftInvariants(view.group, `${key}@guard`);
    const guardX = view.armPivot.position.x;
    const guardY = view.armPivot.position.y;
    const guardZ = view.armPivot.position.z;
    const guardRY = view.wristPivot.rotation.y;
    const guardRZ = view.wristPivot.rotation.z;
    const guardBox = measureWorldBounds(view.group);

    assert.ok(guardX > restX + 0.07, `${key}: guard-brace must sweep inward (+X) (${restX.toFixed(3)} -> ${guardX.toFixed(3)})`);
    assert.ok(guardY > restY + 0.06, `${key}: guard-brace must lift upward (+Y) (${restY.toFixed(3)} -> ${guardY.toFixed(3)})`);
    assert.ok(Math.abs(guardRY - restRY) > 0.18, `${key}: guard-brace must angle ward yaw`);
    assert.ok(Math.abs(guardRZ - restRZ) > 0.14, `${key}: guard-brace must tilt ward roll`);
    assert.ok(
      guardBox.max.x < RETICLE_MAX_X,
      `${key}@guard must keep center reticle clear (< ${RETICLE_MAX_X}), got max.x=${guardBox.max.x.toFixed(3)}`,
    );

    // Parry-deflect recoil (deflectK = 1 while guarding): explosive outward-left snap-kick (-X) & wrist roll (+RZ)
    t = stepFrames(view, { ...baseState, guardK: 0.85, deflectK: 1 }, 12, 0.016, t);
    assertCraftInvariants(view.group, `${key}@deflect`);
    const deflectX = view.armPivot.position.x;
    const deflectRZ = view.wristPivot.rotation.z;
    const deflectRY = view.wristPivot.rotation.y;
    const deflectBox = measureWorldBounds(view.group);

    assert.ok(
      deflectX < guardX - 0.06,
      `${key}: deflect-recoil must kick crisply outward-left (-X) (${guardX.toFixed(3)} -> ${deflectX.toFixed(3)})`,
    );
    assert.ok(
      deflectRZ > guardRZ + 0.18,
      `${key}: deflect-recoil must drive outward wrist roll (${guardRZ.toFixed(3)} -> ${deflectRZ.toFixed(3)})`,
    );
    assert.ok(
      deflectRY < guardRY - 0.20,
      `${key}: deflect-recoil must snap yaw outward (${guardRY.toFixed(3)} -> ${deflectRY.toFixed(3)})`,
    );
    assert.ok(
      deflectBox.max.x < RETICLE_MAX_X,
      `${key}@deflect must keep center reticle clear (< ${RETICLE_MAX_X}), got max.x=${deflectBox.max.x.toFixed(3)}`,
    );

    // Damped recovery back toward guard when deflectK returns to 0
    t = stepFrames(view, { ...baseState, guardK: 1, deflectK: 0 }, 35, 0.016, t);
    const recoverX = view.armPivot.position.x;
    assert.ok(
      recoverX > deflectX + 0.05 && Math.abs(recoverX - guardX) < 0.03,
      `${key}: deflect must recover smoothly back to guard (${deflectX.toFixed(3)} -> ${recoverX.toFixed(3)} vs guard ${guardX.toFixed(3)})`,
    );
    assert.ok(Math.abs(guardZ - restZ) > 0.02, `${key}: guard must brace depth cleanly`);

    view.dispose();
  }
});

// ============================================================================
// Test 4 — Arcane Focus Channeling Levitation, Accelerated Rig Motion & Stride Bob
// ============================================================================
test('all 4 arcane focuses levitate forward/upward with accelerated rig animation and idle/stride sway', () => {
  for (const key of FOCUS_KEYS) {
    const view = new FirstPersonOffhandView();
    const restState = makeState({ heldId: 'oak_staff', armorTier: 5, relicId: key });

    // Settle rest pose & verify breathing motion
    let t = stepFrames(view, restState, 24, 0.016, 0);
    assert.equal(view.currentKey(), key);
    const restA = view.armPivot.position.clone();
    t = stepFrames(view, restState, 40, 0.016, t);
    const restB = view.armPivot.position.clone();
    assert.ok(
      restA.distanceTo(restB) > 0.002,
      `${key}: idle breathing poise must continuously animate`,
    );

    // Verify stride figure-8 bob + airborne dip
    const strideMinX = { v: Infinity };
    const strideMaxX = { v: -Infinity };
    const strideMinY = { v: Infinity };
    const strideMaxY = { v: -Infinity };
    for (let i = 0; i < 60; i++) {
      t += 0.016;
      view.update(0.016, t, { ...restState, moveSpeed: 5.2, grounded: true });
      strideMinX.v = Math.min(strideMinX.v, view.armPivot.position.x);
      strideMaxX.v = Math.max(strideMaxX.v, view.armPivot.position.x);
      strideMinY.v = Math.min(strideMinY.v, view.armPivot.position.y);
      strideMaxY.v = Math.max(strideMaxY.v, view.armPivot.position.y);
    }
    assert.ok(strideMaxX.v - strideMinX.v > 0.02, `${key}: stride must produce horizontal sway`);
    assert.ok(strideMaxY.v - strideMinY.v > 0.015, `${key}: stride must produce vertical figure-8 bob`);

    // Settle back to still rest before comparing channel levitation
    t = stepFrames(view, restState, 40, 0.016, t);
    const stillY = view.armPivot.position.y;
    const stillZ = view.armPivot.position.z;

    const activeModel = view.mountPivot.children[0] as THREE.Group;
    const rig = activeModel.userData.offhandRig as OffhandRigData;
    assert.ok(rig, `${key}: offhandRig must be populated`);

    // Measure idle rig delta over 10 frames vs channel rig delta over 10 frames
    const snapRig = (): number[] => [
      rig.ringOuter.rotation.x, rig.ringOuter.rotation.y, rig.ringOuter.rotation.z,
      rig.ringInner.rotation.x, rig.ringInner.rotation.y, rig.ringInner.rotation.z,
      rig.sigil.rotation.x, rig.sigil.rotation.y, rig.sigil.rotation.z,
      rig.sigil.position.y,
    ];
    const beforeIdle = snapRig();
    t = stepFrames(view, restState, 10, 0.016, t);
    const afterIdle = snapRig();
    const idleRigDelta = beforeIdle.reduce((acc, v, i) => acc + Math.abs(afterIdle[i] - v), 0);

    // Channel pose (channelK = 1): levitates forward (-Z) and upward (+Y) with accelerated gimbal/page/halo motion
    t = stepFrames(view, { ...restState, channelK: 1 }, 28, 0.016, t);
    const beforeChan = snapRig();
    t = stepFrames(view, { ...restState, channelK: 1 }, 10, 0.016, t);
    const afterChan = snapRig();
    const chanRigDelta = beforeChan.reduce((acc, v, i) => acc + Math.abs(afterChan[i] - v), 0);

    assertCraftInvariants(view.group, `${key}@channel`);
    const chanY = view.armPivot.position.y;
    const chanZ = view.armPivot.position.z;
    const chanBox = measureWorldBounds(view.group);

    assert.ok(chanY > stillY + 0.07, `${key}: channel must levitate upward (+Y) (${stillY.toFixed(3)} -> ${chanY.toFixed(3)})`);
    assert.ok(chanZ < stillZ - 0.05, `${key}: channel must levitate forward (-Z) (${stillZ.toFixed(3)} -> ${chanZ.toFixed(3)})`);
    assert.ok(
      chanRigDelta > idleRigDelta * 1.4,
      `${key}: channel must accelerate gimbal/page/halo animation (idle=${idleRigDelta.toFixed(4)} vs chan=${chanRigDelta.toFixed(4)})`,
    );
    assert.ok(
      chanBox.max.x < RETICLE_MAX_X,
      `${key}@channel must keep center reticle clear (< ${RETICLE_MAX_X}), got max.x=${chanBox.max.x.toFixed(3)}`,
    );

    view.dispose();
  }
});

// ============================================================================
// Test 5 — Zero-Allocation Steady Caching, Clean Swap Disposal & clear()
// ============================================================================
test('caches model across steady frames without rebuilding and cleanly disposes GPU resources on swap & clear()', () => {
  const view = new FirstPersonOffhandView();
  const stateA = makeState({ heldId: 'iron_sword', armorTier: 2 });

  view.update(0.016, 0.016, stateA);
  assert.equal(view.currentKey(), 'iron_kite_shield');
  const modelA = view.mountPivot.children[0] as THREE.Group;
  assert.ok(modelA, 'modelA must be mounted');

  const geosA = new Set<THREE.BufferGeometry>();
  const matsA = new Set<THREE.Material>();
  const geoDisposes = new Map<THREE.BufferGeometry, number>();
  const matDisposes = new Map<THREE.Material, number>();

  modelA.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj.geometry && !geosA.has(obj.geometry)) {
      const g = obj.geometry;
      geosA.add(g);
      const orig = g.dispose.bind(g);
      g.dispose = () => {
        geoDisposes.set(g, (geoDisposes.get(g) ?? 0) + 1);
        orig();
      };
    }
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (m && !matsA.has(m)) {
        matsA.add(m);
        const orig = m.dispose.bind(m);
        m.dispose = () => {
          matDisposes.set(m, (matDisposes.get(m) ?? 0) + 1);
          orig();
        };
      }
    }
  });

  // 120 steady frames must keep the exact same cached THREE.Group with zero disposals
  stepFrames(view, stateA, 120, 0.016, 0.016);
  assert.equal(view.mountPivot.children.length, 1);
  assert.equal(view.mountPivot.children[0], modelA, 'steady frames must reuse cached THREE.Group');
  assert.equal(geoDisposes.size, 0, 'steady frames must not dispose geometries');
  assert.equal(matDisposes.size, 0, 'steady frames must not dispose materials');

  // Swap to eclipse_rift_ward -> modelA must be cleanly disposed once & detached
  view.update(0.016, 2.5, makeState({ heldId: 'iron_sword', armorTier: 10 }));
  assert.equal(view.currentKey(), 'eclipse_rift_ward');
  assert.equal(view.mountPivot.children.length, 1);
  const modelB = view.mountPivot.children[0] as THREE.Group;
  assert.notEqual(modelB, modelA, 'swap must mount new model');
  assert.equal(modelA.parent, null, 'previous model must be detached on swap');
  assert.equal(modelA.userData.offhandDisposed, true, 'previous model must be marked disposed');

  for (const g of geosA) {
    assert.equal(geoDisposes.get(g), 1, 'every unique geometry of swapped-out model must dispose once');
  }
  for (const m of matsA) {
    assert.equal(matDisposes.get(m), 1, 'every unique material of swapped-out model must dispose once');
  }

  // clear() disposes active model, hides view, and allows re-mounting cleanly afterwards
  view.clear();
  assert.equal(view.currentKey(), null);
  assert.equal(view.group.visible, false);
  assert.equal(view.mountPivot.children.length, 0);
  assert.equal(modelB.userData.offhandDisposed, true);

  view.update(0.016, 3.0, makeState({ heldId: 'ember_staff', armorTier: 4 }));
  assert.equal(view.currentKey(), 'ember_grimoire');
  assert.equal(view.group.visible, true);
  assert.equal(view.mountPivot.children.length, 1);

  view.dispose();
});

// ============================================================================
// Test 6 — NaN / Negative / Huge dt Safety & Idempotent dispose()
// ============================================================================
test('maintains finite transforms under NaN/negative/huge dt and supports idempotent dispose()', () => {
  const scene = new THREE.Scene();
  const view = new FirstPersonOffhandView();
  scene.add(view.group);

  for (const key of ALL_FP_KEYS) {
    const state = makeState({ heldId: 'iron_sword', armorTier: 5, relicId: key });
    view.update(0.016, 1.0, state);
    view.update(Number.NaN, Number.NaN, { ...state, guardK: Number.NaN, deflectK: Number.POSITIVE_INFINITY, channelK: -5, moveSpeed: Number.NaN });
    view.update(-10, -50, { ...state, guardK: 2, deflectK: -1, channelK: 1.5, moveSpeed: -99 });
    view.update(1e6, 1e9, { ...state, guardK: 1, deflectK: 1, channelK: 1, moveSpeed: 1e6, grounded: false });
    view.update(Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, state);
    assertCraftInvariants(view.group, `${key}@adversarial_dt`);
  }

  const finalModel = view.mountPivot.children[0] as THREE.Group;
  assert.ok(finalModel);

  const uniqueGeos = new Set<THREE.BufferGeometry>();
  const uniqueMats = new Set<THREE.Material>();
  const geoCount = new Map<THREE.BufferGeometry, number>();
  const matCount = new Map<THREE.Material, number>();
  finalModel.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj.geometry && !uniqueGeos.has(obj.geometry)) {
      const g = obj.geometry;
      uniqueGeos.add(g);
      const orig = g.dispose.bind(g);
      g.dispose = () => {
        geoCount.set(g, (geoCount.get(g) ?? 0) + 1);
        orig();
      };
    }
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (m && !uniqueMats.has(m)) {
        uniqueMats.add(m);
        const orig = m.dispose.bind(m);
        m.dispose = () => {
          matCount.set(m, (matCount.get(m) ?? 0) + 1);
          orig();
        };
      }
    }
  });

  // Double dispose must be safe and idempotent
  assert.doesNotThrow(() => {
    view.dispose();
    view.dispose();
  });
  assert.equal(view.group.parent, null, 'dispose must detach group from parent scene');
  assert.equal(scene.children.length, 0);
  assert.equal(view.currentKey(), null);
  assert.equal(view.group.visible, false);
  assert.equal(finalModel.userData.offhandDisposed, true);

  for (const g of uniqueGeos) {
    assert.equal(geoCount.get(g), 1, 'each geometry must be disposed exactly once across double dispose()');
  }
  for (const m of uniqueMats) {
    assert.equal(matCount.get(m), 1, 'each material must be disposed exactly once across double dispose()');
  }

  // Post-dispose updates are safe no-ops
  assert.doesNotThrow(() => {
    view.update(0.016, 5.0, makeState({ heldId: 'iron_sword', armorTier: 10 }));
  });
  assert.equal(view.currentKey(), null);
  assert.equal(view.group.visible, false);
  assert.equal(view.mountPivot.children.length, 0);
});

// ============================================================================
// Test 7 — P2 16:9 62° Hand-Camera Framing: In-Frame Deflect & Bolder Focuses
// ============================================================================
interface ProjectedBounds {
  minNdcX: number;
  maxNdcX: number;
  minNdcY: number;
  maxNdcY: number;
  nearZ: number;
}

function measureProjectedBounds(root: THREE.Object3D, camera: THREE.PerspectiveCamera): ProjectedBounds {
  root.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);
  camera.updateProjectionMatrix();

  let minNdcX = Infinity;
  let maxNdcX = -Infinity;
  let minNdcY = Infinity;
  let maxNdcY = -Infinity;
  let nearZ = Infinity;

  const v = new THREE.Vector3();
  const ndc = new THREE.Vector3();

  root.traverse((obj) => {
    if (!obj.visible || !(obj instanceof THREE.Mesh)) return;
    const pos = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
    if (!pos) return;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
      const distZ = -v.z;
      if (distZ < nearZ) nearZ = distZ;
      ndc.copy(v).project(camera);
      if (ndc.x < minNdcX) minNdcX = ndc.x;
      if (ndc.x > maxNdcX) maxNdcX = ndc.x;
      if (ndc.y < minNdcY) minNdcY = ndc.y;
      if (ndc.y > maxNdcY) maxNdcY = ndc.y;
    }
  });

  return { minNdcX, maxNdcX, minNdcY, maxNdcY, nearZ };
}

test('P2 framing: all 6 shields stay in [-0.98, -0.24] NDC X during deflect=0.75..1.0 and all 4 focuses stay bold, clear & nearZ >= 0.42m', () => {
  const handCamera = new THREE.PerspectiveCamera(62, 16 / 9, 0.02, 10);
  handCamera.position.set(0, 0, 0);
  handCamera.lookAt(0, 0, -1);

  const failures: string[] = [];

  // 1. All 6 shields during rest, guard, and deflect = 0.75..1.0 (both guarded & unguarded deflect)
  for (const key of SHIELD_KEYS) {
    const view = new FirstPersonOffhandView();
    const baseState = makeState({ heldId: 'steel_sword', armorTier: 2, relicId: key });
    let t = stepFrames(view, baseState, 30, 0.016, 0);
    const bRest = measureProjectedBounds(view.group, handCamera);
    if (bRest.minNdcX < -0.98 || bRest.maxNdcX > -0.24 || bRest.nearZ < 0.42) {
      failures.push(`${key}@rest: ndcX=[${bRest.minNdcX.toFixed(3)}, ${bRest.maxNdcX.toFixed(3)}] nearZ=${bRest.nearZ.toFixed(3)}`);
    }

    t = stepFrames(view, { ...baseState, guardK: 1, deflectK: 0 }, 30, 0.016, t);
    const bGuard = measureProjectedBounds(view.group, handCamera);
    if (bGuard.minNdcX < -0.98 || bGuard.maxNdcX > -0.24 || bGuard.nearZ < 0.42) {
      failures.push(`${key}@guard=1: ndcX=[${bGuard.minNdcX.toFixed(3)}, ${bGuard.maxNdcX.toFixed(3)}] nearZ=${bGuard.nearZ.toFixed(3)}`);
    }

    for (const guardK of [1.0, 0.85, 0.5, 0.0]) {
      for (const deflectK of [0.75, 0.88, 1.0]) {
        t = stepFrames(view, { ...baseState, guardK, deflectK }, 24, 0.016, t);
        const b = measureProjectedBounds(view.group, handCamera);
        if (b.minNdcX < -0.98 || b.maxNdcX > -0.24 || b.nearZ < 0.42) {
          failures.push(`${key}@g=${guardK},d=${deflectK}: ndcX=[${b.minNdcX.toFixed(3)}, ${b.maxNdcX.toFixed(3)}] nearZ=${b.nearZ.toFixed(3)}`);
        }
      }
    }
    view.dispose();
  }

  // 2. All 4 arcane focuses with +12% bolder scale: maxNdcX <= -0.24 & nearZ >= 0.42m across rest & channel
  for (const key of FOCUS_KEYS) {
    const view = new FirstPersonOffhandView();
    const baseState = makeState({ heldId: 'oak_staff', armorTier: 5, relicId: key });
    let t = stepFrames(view, baseState, 24, 0.016, 0);
    assert.ok(
      view.mountPivot.scale.x >= 0.33,
      `${key}: bolder +12% arcane focus scale must be >= 0.33 (got ${view.mountPivot.scale.x.toFixed(3)})`,
    );

    for (const channelK of [0, 0.5, 1.0]) {
      t = stepFrames(view, { ...baseState, channelK }, 24, 0.016, t);
      const b = measureProjectedBounds(view.group, handCamera);
      if (b.minNdcX < -0.98 || b.maxNdcX > -0.24 || b.nearZ < 0.42) {
        failures.push(`${key}@ch=${channelK}: ndcX=[${b.minNdcX.toFixed(3)}, ${b.maxNdcX.toFixed(3)}] nearZ=${b.nearZ.toFixed(3)}`);
      }
    }
    view.dispose();
  }

  assert.deepEqual(failures, [], `P2 framing violations:\n${failures.join('\n')}`);
});
