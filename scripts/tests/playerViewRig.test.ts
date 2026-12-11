// Comprehensive sculpted geometry, NormalBlending/HDR-clamp audit, true nested multi-joint
// skeletal hierarchy verification, and dynamic pose kinematics tests for Milestone B5 (`PlayerRender`).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { PF_FLY, PF_GLIDE, PF_GROUND, PF_SPRINT, type PlayerInfo } from '../../src/net/protocol';
import type { World } from '../../src/world/world';
import type { BoxBatch } from '../../src/render/batches';
import type { ItemModels } from '../../src/render/itemModel';
import {
  armorArchetypeOf,
  armorPartsFor,
  buildSculptedArmorBundle,
  gauntletColorsOf,
  type SculptedArmorBundle,
  type SculptedArmorPiece,
} from '../../src/render/armorModels';
import {
  CHIP_T,
  DEAD_HIDE,
  HURT_T,
  PlayerRender,
  PlayerView,
  SWING_T,
  TOPPLE_T,
  crackStage,
} from '../../src/render/playerView';

const HERO_SETS: Record<string, [string, string, string]> = {
  skydancer: ['skydancer_0', 'skydancer_1', 'skydancer_2'],
  stormcaller: ['stormcaller_0', 'stormcaller_1', 'stormcaller_2'],
  duelist: ['duelist_0', 'duelist_1', 'duelist_2'],
  crucible: ['crucible_0', 'crucible_1', 'crucible_2'],
};

const IRON_MELEE_SET: [string, string, string] = ['iron_melee_0', 'iron_melee_1', 'iron_melee_2'];
const BARE_SET: [string, string, string] = ['', '', ''];

/** Build a lightweight non-BoxGeometry weapon stub with safe [0..1] vertex colors for headless Node tests. */
function makeSafeWeaponGeo(): THREE.BufferGeometry {
  const geo = new THREE.OctahedronGeometry(0.18, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    col[i * 3] = 0.72;
    col[i * 3 + 1] = 0.78;
    col[i * 3 + 2] = 0.88;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

function makeDummyItems(): { items: ItemModels; dispose: () => void } {
  const geo = makeSafeWeaponGeo();
  const items = {
    isCube: () => false,
    isSculpted: () => true,
    glowColor: () => ({ color: 0x6ceeff, strength: 0.9 }),
    get: () => geo,
  } as unknown as ItemModels;
  return { items, dispose: () => geo.dispose() };
}

function makeDummyWorld(): World {
  return {
    getBlock: () => 0,
    getLight: () => 0xf0,
  } as unknown as World;
}

function makeDummyBatch(): { batch: BoxBatch; count: () => number } {
  let count = 0;
  const batch = {
    add(m: THREE.Matrix4) {
      count++;
      for (let i = 0; i < 16; i++) {
        assert.equal(Number.isFinite(m.elements[i]), true, `BoxBatch matrix element[${i}] must be finite`);
      }
    },
  } as unknown as BoxBatch;
  return { batch, count: () => count };
}

function makeInfo(patch: Partial<PlayerInfo> = {}): PlayerInfo {
  return {
    slot: 1,
    name: 'Hero',
    dim: 0,
    held: '',
    armor: BARE_SET,
    level: 10,
    sk: '',
    bed: null,
    wings: '',
    trinket: '',
    cape: '',
    ...patch,
  };
}

function makeView(patch: Partial<PlayerView> = {}): PlayerView {
  return Object.assign(new PlayerView(), {
    active: true,
    slot: 1,
    x: 0,
    y: 10,
    z: 0,
    px: 0,
    py: 10,
    pz: 0,
    yaw: 0,
    pyaw: 0,
    by: 0,
    pby: 0,
    pitch: 0,
    ppitch: 0,
    flags: PF_GROUND,
    moving: 0,
    anim: 0,
    swing: 0,
    hurt: 0,
    deadT: -1,
    ls: 1,
    lb: 0,
    ...patch,
  });
}

function findActiveRig(renderer: PlayerRender): THREE.Group {
  const found: THREE.Group[] = [];
  renderer.group.traverse((obj) => {
    if (obj.name === 'player_rig' && obj.visible) {
      found.push(obj as THREE.Group);
    }
  });
  assert.ok(found.length > 0, 'expected an active visible THREE.Group named "player_rig" inside PlayerRender.group');
  return found[0];
}

function countVisibleTriangles(root: THREE.Object3D): number {
  let tris = 0;
  const walk = (obj: THREE.Object3D): void => {
    if (!obj.visible) return;
    if (obj instanceof THREE.Mesh) {
      const geo = obj.geometry as THREE.BufferGeometry;
      if (geo.index) {
        tris += geo.index.count / 3;
      } else if (geo.attributes.position) {
        tris += geo.attributes.position.count / 3;
      }
    }
    for (const child of obj.children) walk(child);
  };
  walk(root);
  return Math.round(tris);
}

function assertAllMatricesFinite(root: THREE.Object3D, label: string): void {
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    for (const v of [
      obj.position.x, obj.position.y, obj.position.z,
      obj.rotation.x, obj.rotation.y, obj.rotation.z,
      obj.scale.x, obj.scale.y, obj.scale.z,
    ]) {
      assert.equal(Number.isFinite(v), true, `${label}: non-finite local transform on "${obj.name || obj.type}"`);
    }
    for (let i = 0; i < 16; i++) {
      assert.equal(
        Number.isFinite(obj.matrixWorld.elements[i]),
        true,
        `${label}: non-finite matrixWorld[${i}] on "${obj.name || obj.type}"`,
      );
    }
  });
}

function auditSceneGraphGeometryMaterialsAndHdr(root: THREE.Object3D, label: string): {
  meshCount: number;
  materialCount: number;
  maxHdr: number;
} {
  const seenMats = new Set<THREE.Material>();
  let meshCount = 0;
  let maxHdr = 0;

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    meshCount++;
    const geo = obj.geometry as THREE.BufferGeometry;
    assert.equal(
      geo instanceof THREE.BoxGeometry || geo.type === 'BoxGeometry',
      false,
      `${label}: mesh "${obj.name || '<unnamed>'}" uses forbidden BoxGeometry`,
    );

    // Position attribute must be finite
    const posAttr = geo.attributes.position;
    if (posAttr) {
      const arr = posAttr.array;
      for (let i = 0; i < arr.length; i++) {
        assert.equal(Number.isFinite(arr[i]), true, `${label}: non-finite position on "${obj.name}"`);
      }
    }

    // Vertex color attribute must be finite, non-negative, and strictly <= 1.85
    const colAttr = geo.attributes.color;
    if (colAttr) {
      const normalized = (colAttr as THREE.BufferAttribute).normalized;
      const arr = colAttr.array;
      const scale = normalized ? (arr instanceof Uint8Array || arr instanceof Uint8ClampedArray ? 1 / 255 : 1) : 1;
      for (let i = 0; i < arr.length; i++) {
        const val = arr[i] * scale;
        assert.equal(Number.isFinite(val), true, `${label}: non-finite vertex color on "${obj.name}"`);
        assert.ok(
          val >= -1e-4 && val <= 1.85,
          `${label}: vertex color out of [0, 1.85] on "${obj.name}" (got ${val.toFixed(4)})`,
        );
        if (val > maxHdr) maxHdr = val;
      }
    }

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (!m) continue;
      seenMats.add(m);
    }
  });

  assert.ok(seenMats.size > 0, `${label}: expected at least one material`);
  const HDR_UNIFORM_KEYS = ['uGain', 'uHdr', 'uEmissiveGain'] as const;

  for (const m of seenMats) {
    assert.equal(
      m.blending,
      THREE.NormalBlending,
      `${label}: material "${m.name || m.type}" must use NormalBlending (got blending=${m.blending})`,
    );

    if ('color' in m && m.color instanceof THREE.Color) {
      const { r, g, b } = m.color;
      for (const ch of [r, g, b]) {
        assert.equal(Number.isFinite(ch), true, `${label}: non-finite material.color`);
        assert.ok(
          ch >= 0 && ch <= 1.85,
          `${label}: material.color HDR channel out of [0, 1.85] (r=${r.toFixed(3)}, g=${g.toFixed(3)}, b=${b.toFixed(3)})`,
        );
        if (ch > maxHdr) maxHdr = ch;
      }
    }

    if (m instanceof THREE.ShaderMaterial && m.uniforms) {
      const uniforms = m.uniforms as Record<string, THREE.IUniform<unknown> | undefined>;
      for (const uKey of HDR_UNIFORM_KEYS) {
        const u: THREE.IUniform<unknown> | undefined = uniforms[uKey];
        if (!u) continue;
        const val: unknown = u.value;
        if (typeof val === 'number') {
          assert.equal(Number.isFinite(val), true, `${label}: non-finite uniform ${uKey}`);
          assert.ok(val >= 0 && val <= 1.85, `${label}: uniform ${uKey} out of [0, 1.85] (got ${val.toFixed(4)})`);
          if (val > maxHdr) maxHdr = val;
        }
      }
    }
  }

  return { meshCount, materialCount: seenMats.size, maxHdr };
}

function isDescendantOf(node: THREE.Object3D, ancestor: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = node.parent;
  while (cur) {
    if (cur === ancestor) return true;
    cur = cur.parent;
  }
  return false;
}

function collectGeometriesDeep(val: unknown, out: THREE.BufferGeometry[], seen = new Set<unknown>()): void {
  if (!val || typeof val !== 'object' || seen.has(val)) return;
  seen.add(val);
  if (val instanceof THREE.BufferGeometry) {
    out.push(val);
    return;
  }
  if (Array.isArray(val)) {
    for (const item of val) collectGeometriesDeep(item, out, seen);
    return;
  }
  if (val instanceof Map) {
    for (const item of val.values()) collectGeometriesDeep(item, out, seen);
    return;
  }
  if (val instanceof Set) {
    for (const item of val.values()) collectGeometriesDeep(item, out, seen);
    return;
  }
  for (const v of Object.values(val as Record<string, unknown>)) {
    collectGeometriesDeep(v, out, seen);
  }
}

function getJoint(rig: THREE.Object3D, name: string): THREE.Object3D {
  const joint = rig.getObjectByName(name);
  assert.ok(joint, `missing required skeletal joint "${name}" inside player_rig`);
  return joint;
}

function worldRelAngle(a: THREE.Object3D, b: THREE.Object3D): number {
  const qa = new THREE.Quaternion();
  const qb = new THREE.Quaternion();
  a.getWorldQuaternion(qa);
  b.getWorldQuaternion(qb);
  return qa.angleTo(qb);
}

// ============================================================================
// 1. Static & Runtime Zero-BoxGeometry / Zero-AdditiveBlending / HDR / Triangle Audit
// ============================================================================

test('Static & runtime audit: zero BoxGeometry, zero AdditiveBlending, HDR <= 1.85, and rich sculpted triangle counts', (t) => {
  // Static source audit on both B5 files
  for (const rel of ['src/render/playerView.ts', 'src/render/armorModels.ts']) {
    const src = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
    assert.equal(/BoxGeometry/.test(src), false, `${rel} must contain ZERO BoxGeometry references`);
    assert.equal(/AdditiveBlending/.test(src), false, `${rel} must contain ZERO AdditiveBlending references`);
  }

  // Contract exports check
  assert.equal(typeof SWING_T, 'number');
  assert.equal(typeof HURT_T, 'number');
  assert.equal(typeof TOPPLE_T, 'number');
  assert.equal(typeof DEAD_HIDE, 'number');
  assert.equal(typeof CHIP_T, 'number');
  assert.equal(typeof crackStage, 'function');
  assert.equal(typeof armorArchetypeOf, 'function');
  assert.equal(typeof armorPartsFor, 'function');
  assert.equal(typeof gauntletColorsOf, 'function');
  assert.equal(typeof buildSculptedArmorBundle, 'function');

  const { items, dispose: disposeItems } = makeDummyItems();
  const world = makeDummyWorld();
  const triSummary: Record<string, number> = {};
  let peakHdr = 0;

  // Bare sculpted avatar check on a clean PlayerRender instance
  {
    const renderer = new PlayerRender(items);
    const { batch } = makeDummyBatch();
    const v = makeView({ flags: PF_GROUND });
    const info = makeInfo({ armor: BARE_SET, held: '' });
    renderer.render(batch, [v], 1, 1.0, () => info, world, null, 1);

    const rig = findActiveRig(renderer);
    assertAllMatricesFinite(renderer.group, 'bare');
    const audit = auditSceneGraphGeometryMaterialsAndHdr(renderer.group, 'bare');
    peakHdr = Math.max(peakHdr, audit.maxHdr);

    const bareTris = countVisibleTriangles(rig);
    triSummary.bare = bareTris;
    assert.ok(
      bareTris >= 1500,
      `bare sculpted player avatar must have >= 1500 visible triangles (got ${bareTris})`,
    );
    renderer.dispose();
  }

  // All 4 Hero Armor sets + iron_melee set
  const loadouts: Array<[string, [string, string, string], boolean]> = [
    ['skydancer', HERO_SETS.skydancer, true],
    ['stormcaller', HERO_SETS.stormcaller, true],
    ['duelist', HERO_SETS.duelist, true],
    ['crucible', HERO_SETS.crucible, true],
    ['iron_melee', IRON_MELEE_SET, false],
  ];

  const renderer = new PlayerRender(items);
  for (const [label, armor, isHero] of loadouts) {
    const { batch } = makeDummyBatch();
    const v = makeView({ flags: PF_GROUND });
    const info = makeInfo({ armor, held: 'iron_sword' });
    renderer.render(batch, [v], 1, 1.2, () => info, world, null, 1);

    const rig = findActiveRig(renderer);
    assertAllMatricesFinite(renderer.group, label);
    const audit = auditSceneGraphGeometryMaterialsAndHdr(renderer.group, label);
    peakHdr = Math.max(peakHdr, audit.maxHdr);

    const tris = countVisibleTriangles(rig);
    triSummary[label] = tris;
    if (isHero) {
      assert.ok(
        tris >= 2500,
        `Hero Armor set "${label}" must have >= 2500 visible triangles (got ${tris})`,
      );
    } else {
      assert.ok(
        tris >= 1500,
        `Armored set "${label}" must have >= 1500 visible triangles (got ${tris})`,
      );
    }
  }

  // Verify sculpted armor bundle builder directly for all 4 hero sets
  for (const [label, armor] of Object.entries(HERO_SETS)) {
    const bundle: SculptedArmorBundle = buildSculptedArmorBundle(armor);
    const _pieceTypeCheck: SculptedArmorPiece | undefined = undefined;
    assert.equal(_pieceTypeCheck, undefined);
    const geos: THREE.BufferGeometry[] = [];
    collectGeometriesDeep(bundle, geos);
    assert.ok(geos.length > 0, `buildSculptedArmorBundle("${label}") must contain sculpted BufferGeometries`);
    for (const geo of geos) {
      assert.equal(
        geo instanceof THREE.BoxGeometry || geo.type === 'BoxGeometry',
        false,
        `buildSculptedArmorBundle("${label}") geometry must not use BoxGeometry`,
      );
    }
  }

  t.diagnostic(`triangles=${JSON.stringify(triSummary)}, peakHDR=${peakHdr.toFixed(4)}`);
  renderer.dispose();
  disposeItems();
});

// ============================================================================
// 2. True Nested Multi-Joint Skeletal Hierarchy Audit
// ============================================================================

test('True nested multi-joint skeletal hierarchy matches exact parent-child joint chains', () => {
  const { items, dispose: disposeItems } = makeDummyItems();
  const world = makeDummyWorld();
  const renderer = new PlayerRender(items);
  const { batch } = makeDummyBatch();

  const v = makeView({ flags: PF_GROUND });
  const info = makeInfo({ armor: HERO_SETS.skydancer, held: 'iron_sword' });
  renderer.render(batch, [v], 1, 1.0, () => info, world, null, 1);

  const rig = findActiveRig(renderer);
  const pelvis = getJoint(rig, 'pelvis');

  const chains: readonly (readonly string[])[] = [
    ['pelvis', 'spine', 'chest', 'neck', 'head'],
    ['chest', 'shoulderR', 'upperArmR', 'elbowR', 'forearmR', 'wristR', 'weaponMount'],
    ['chest', 'shoulderL', 'upperArmL', 'elbowL', 'forearmL', 'wristL'],
    ['chest', 'capeRoot', 'capeSeg1', 'capeSeg2', 'capeSeg3'],
    ['pelvis', 'hipR', 'thighR', 'kneeR', 'shinR', 'ankleR', 'bootR'],
    ['pelvis', 'hipL', 'thighL', 'kneeL', 'shinL', 'ankleL', 'bootL'],
  ];

  for (const chain of chains) {
    for (let i = 0; i < chain.length; i++) {
      const node = getJoint(rig, chain[i]);
      if (i > 0) {
        const expectedParent = getJoint(rig, chain[i - 1]);
        assert.equal(
          node.parent,
          expectedParent,
          `expected direct parent of "${chain[i]}" to be "${chain[i - 1]}" (got "${node.parent?.name || '<none>'}")`,
        );
      }
      if (node !== pelvis) {
        assert.equal(
          isDescendantOf(node, pelvis),
          true,
          `joint "${chain[i]}" must be a nested descendant of "pelvis"`,
        );
      }
    }
  }

  renderer.dispose();
  disposeItems();
});

// ============================================================================
// 3. True Multi-Joint Articulation Across All Core Poses
// ============================================================================

test('Multi-joint articulation across coiled idle, sprint stride, combat swing, airborne glide/fly, and velocity-reactive cape', (t) => {
  const { items, dispose: disposeItems } = makeDummyItems();
  const world = makeDummyWorld();
  const renderer = new PlayerRender(items);
  const { batch } = makeDummyBatch();

  const renderFrame = (patch: Partial<PlayerView>, infoPatch: Partial<PlayerInfo>, time: number): THREE.Group => {
    const v = makeView(patch);
    const info = makeInfo({ armor: HERO_SETS.stormcaller, held: 'iron_sword', cape: 'prism_blink', ...infoPatch });
    renderer.render(batch, [v], 1, time, () => info, world, null, 1);
    const rig = findActiveRig(renderer);
    assertAllMatricesFinite(rig, `frame(t=${time.toFixed(2)})`);
    return rig;
  };

  // ---- 3a. Coiled Athletic Idle ----
  const rigIdleA = renderFrame({ flags: PF_GROUND, moving: 0 }, {}, 1.0);
  const pelvis = getJoint(rigIdleA, 'pelvis');
  const spine = getJoint(rigIdleA, 'spine');
  const chest = getJoint(rigIdleA, 'chest');
  const neck = getJoint(rigIdleA, 'neck');
  const head = getJoint(rigIdleA, 'head');
  const shoulderR = getJoint(rigIdleA, 'shoulderR');
  const upperArmR = getJoint(rigIdleA, 'upperArmR');
  const forearmR = getJoint(rigIdleA, 'forearmR');
  const upperArmL = getJoint(rigIdleA, 'upperArmL');
  const forearmL = getJoint(rigIdleA, 'forearmL');
  const hipR = getJoint(rigIdleA, 'hipR');
  const thighR = getJoint(rigIdleA, 'thighR');
  const shinR = getJoint(rigIdleA, 'shinR');
  const thighL = getJoint(rigIdleA, 'thighL');
  const shinL = getJoint(rigIdleA, 'shinL');
  const capeRoot = getJoint(rigIdleA, 'capeRoot');
  const capeSeg1 = getJoint(rigIdleA, 'capeSeg1');
  const capeSeg2 = getJoint(rigIdleA, 'capeSeg2');
  const capeSeg3 = getJoint(rigIdleA, 'capeSeg3');

  const idleKneeR = worldRelAngle(thighR, shinR);
  const idleKneeL = worldRelAngle(thighL, shinL);
  const idleElbowR = worldRelAngle(upperArmR, forearmR);
  const idleYawTwist = Math.abs(pelvis.rotation.y) + Math.abs(spine.rotation.y) + Math.abs(chest.rotation.y);
  assert.ok(idleKneeR > 0.10 && idleKneeL > 0.10, `coiled idle knees must be bent > 0.10 rad (R=${idleKneeR.toFixed(3)}, L=${idleKneeL.toFixed(3)})`);
  assert.ok(idleElbowR > 0.20, `coiled idle weapon elbow must be bent > 0.20 rad (got ${idleElbowR.toFixed(3)})`);
  assert.ok(idleYawTwist > 0.03, `coiled idle must have subtle spine/chest yaw twist (got ${idleYawTwist.toFixed(3)})`);

  // Breathing variation across timestamps
  const qChestIdle1 = new THREE.Quaternion();
  const pChestIdle1 = new THREE.Vector3();
  chest.getWorldQuaternion(qChestIdle1);
  chest.getWorldPosition(pChestIdle1);

  renderFrame({ flags: PF_GROUND, moving: 0 }, {}, 2.7);
  const qChestIdle2 = new THREE.Quaternion();
  const pChestIdle2 = new THREE.Vector3();
  chest.getWorldQuaternion(qChestIdle2);
  chest.getWorldPosition(pChestIdle2);
  const breathRotDelta = qChestIdle1.angleTo(qChestIdle2);
  const breathPosDelta = pChestIdle1.distanceTo(pChestIdle2);
  assert.ok(
    breathRotDelta > 0.002 || breathPosDelta > 0.0005,
    `idle breathing must vary torso across timestamps (rotDelta=${breathRotDelta.toFixed(5)}, posDelta=${breathPosDelta.toFixed(5)})`,
  );

  // ---- 3b. Forward-Leaning Sprint Stride ----
  let maxSprintPitch = -Infinity;
  let maxSprintKneeR = 0;
  let maxSprintKneeL = 0;
  let maxSprintElbowR = 0;
  let maxSprintElbowL = 0;
  let minHipR = Infinity;
  let maxHipR = -Infinity;
  let sprintT = 3.0;
  for (let i = 0; i < 16; i++) {
    sprintT += 0.04;
    const anim = (i / 16) * Math.PI * 2;
    renderFrame({ flags: PF_GROUND | PF_SPRINT, moving: 6.5, anim }, {}, sprintT);
    const spineChestPitch = spine.rotation.x + chest.rotation.x;
    const combinedLean = Math.max(spineChestPitch, worldRelAngle(pelvis, chest));
    if (combinedLean > maxSprintPitch) maxSprintPitch = combinedLean;
    maxSprintKneeR = Math.max(maxSprintKneeR, worldRelAngle(thighR, shinR));
    maxSprintKneeL = Math.max(maxSprintKneeL, worldRelAngle(thighL, shinL));
    maxSprintElbowR = Math.max(maxSprintElbowR, worldRelAngle(upperArmR, forearmR));
    maxSprintElbowL = Math.max(maxSprintElbowL, worldRelAngle(upperArmL, forearmL));
    const hipSwing = hipR.rotation.x + thighR.rotation.x;
    minHipR = Math.min(minHipR, hipSwing);
    maxHipR = Math.max(maxHipR, hipSwing);
  }
  const hipStrideRange = maxHipR - minHipR;
  assert.ok(maxSprintPitch > 0.16, `sprint must have forward spine+chest pitch > 0.16 rad (got ${maxSprintPitch.toFixed(3)})`);
  assert.ok(maxSprintKneeR > 0.70 && maxSprintKneeL > 0.70, `sprint must flex knees strongly > 0.70 rad (R=${maxSprintKneeR.toFixed(3)}, L=${maxSprintKneeL.toFixed(3)})`);
  assert.ok(maxSprintElbowR > 0.45 && maxSprintElbowL > 0.45, `sprint must drive elbow arm pump > 0.45 rad (R=${maxSprintElbowR.toFixed(3)}, L=${maxSprintElbowL.toFixed(3)})`);
  assert.ok(hipStrideRange > 0.60, `sprint must swing hips across stride cycle > 0.60 rad (got ${hipStrideRange.toFixed(3)})`);

  // ---- 3c. Melee Combat Swing (Windup -> Explosive Snap -> Recovery) ----
  // Settle idle reference quaternion for comparison
  renderFrame({ flags: PF_GROUND, moving: 0, swing: 0 }, {}, 4.0);
  const qChestIdleRef = new THREE.Quaternion();
  const qArmIdleRef = new THREE.Quaternion();
  chest.getWorldQuaternion(qChestIdleRef);
  forearmR.getWorldQuaternion(qArmIdleRef);

  // Windup phase (SWING_T * 0.90 -> SWING_T * 0.78)
  let maxWindupElbow = 0;
  const qChestWind = new THREE.Quaternion();
  const qArmWind = new THREE.Quaternion();
  let swTime = 4.1;
  for (const frac of [0.90, 0.85, 0.80]) {
    swTime += 0.015;
    renderFrame({ flags: PF_GROUND, moving: 0, swing: SWING_T * frac }, {}, swTime);
    const elb = worldRelAngle(upperArmR, forearmR);
    if (elb >= maxWindupElbow) {
      maxWindupElbow = elb;
      chest.getWorldQuaternion(qChestWind);
      forearmR.getWorldQuaternion(qArmWind);
    }
  }
  assert.ok(maxWindupElbow > 0.50, `melee windup must cock right elbow tightly > 0.50 rad (got ${maxWindupElbow.toFixed(3)})`);

  // Explosive strike phase (SWING_T * 0.52 -> SWING_T * 0.44)
  let maxTorsoSnap = 0;
  let maxArmSnap = 0;
  for (const frac of [0.54, 0.48, 0.44]) {
    swTime += 0.015;
    renderFrame({ flags: PF_GROUND, moving: 0, swing: SWING_T * frac }, {}, swTime);
    const qChestStrike = new THREE.Quaternion();
    const qArmStrike = new THREE.Quaternion();
    chest.getWorldQuaternion(qChestStrike);
    forearmR.getWorldQuaternion(qArmStrike);
    maxTorsoSnap = Math.max(maxTorsoSnap, qChestWind.angleTo(qChestStrike));
    maxArmSnap = Math.max(maxArmSnap, qArmWind.angleTo(qArmStrike));
  }
  assert.ok(
    maxTorsoSnap > 0.45,
    `melee strike must snap torso from windup with angular delta > 0.45 rad (got ${maxTorsoSnap.toFixed(3)})`,
  );
  assert.ok(
    maxArmSnap > 0.45,
    `melee strike must snap weapon arm from windup with angular delta > 0.45 rad (got ${maxArmSnap.toFixed(3)})`,
  );

  // Recovery settle phase (SWING_T * 0.10)
  renderFrame({ flags: PF_GROUND, moving: 0, swing: SWING_T * 0.10 }, {}, swTime + 0.05);
  const qChestRecov = new THREE.Quaternion();
  const qArmRecov = new THREE.Quaternion();
  chest.getWorldQuaternion(qChestRecov);
  forearmR.getWorldQuaternion(qArmRecov);
  assert.ok(
    Number.isFinite(qChestRecov.angleTo(qChestIdleRef)),
    'melee recovery torso orientation must be finite',
  );
  assert.ok(
    qArmRecov.angleTo(qArmIdleRef) < qArmWind.angleTo(qArmIdleRef),
    `melee recovery must settle weapon arm back toward idle guard (recov=${qArmRecov.angleTo(qArmIdleRef).toFixed(3)}, wind=${qArmWind.angleTo(qArmIdleRef).toFixed(3)})`,
  );

  // ---- 3d. Airborne Glide & Fly Tuck ----
  renderFrame({ flags: PF_GLIDE, moving: 9.0 }, { armor: HERO_SETS.skydancer, wings: 'solar_cairn_wings' }, 5.0);
  const glideBodyPitch = pelvis.rotation.x + spine.rotation.x + chest.rotation.x;
  const glideLeadKnee = Math.max(worldRelAngle(thighL, shinL), worldRelAngle(thighR, shinR));
  const glideArmSweep = worldRelAngle(chest, upperArmR);
  const glideHeadCounterPitch = neck.rotation.x + head.rotation.x;
  assert.ok(glideBodyPitch > 0.35, `glide must pitch body forward aerodynamically > 0.35 rad (got ${glideBodyPitch.toFixed(3)})`);
  assert.ok(glideLeadKnee > 0.70, `glide must tuck lead knee > 0.70 rad (got ${glideLeadKnee.toFixed(3)})`);
  assert.ok(glideArmSweep > 0.30, `glide must sweep arms back/out > 0.30 rad (got ${glideArmSweep.toFixed(3)}, shR.z=${shoulderR.rotation.z.toFixed(3)})`);
  assert.ok(glideHeadCounterPitch < -0.15, `glide head pitch must counter-compensate upward < -0.15 rad (got ${glideHeadCounterPitch.toFixed(3)})`);

  renderFrame({ flags: PF_FLY, moving: 5.0 }, { armor: HERO_SETS.skydancer, wings: 'solar_cairn_wings' }, 5.2);
  const flyLeadKnee = Math.max(worldRelAngle(thighL, shinL), worldRelAngle(thighR, shinR));
  assert.ok(flyLeadKnee > 0.60, `fly hover must tuck lead knee > 0.60 rad (got ${flyLeadKnee.toFixed(3)})`);

  // ---- 3e. Velocity-Reactive Segmented Hero Cape (capeSeg1 -> capeSeg2 -> capeSeg3) ----
  const capeTotalBend = (): number =>
    Math.abs(capeRoot.rotation.x) + Math.abs(capeSeg1.rotation.x) + Math.abs(capeSeg2.rotation.x) + Math.abs(capeSeg3.rotation.x);

  // Settle idle cape
  let capeT = 6.0;
  for (let i = 0; i < 10; i++) {
    capeT += 0.04;
    renderFrame({ flags: PF_GROUND, moving: 0 }, { armor: HERO_SETS.stormcaller, cape: 'prism_blink' }, capeT);
  }
  const idleCapeBend = capeTotalBend();

  // Stream cape under sprint velocity
  for (let i = 0; i < 12; i++) {
    capeT += 0.04;
    renderFrame({ flags: PF_GROUND | PF_SPRINT, moving: 6.5, anim: i * 0.45 }, { armor: HERO_SETS.stormcaller, cape: 'prism_blink' }, capeT);
  }
  const sprintCapeBend = capeTotalBend();
  const sprintSeg1 = Math.abs(capeSeg1.rotation.x);
  const sprintSeg2 = Math.abs(capeSeg2.rotation.x);
  const sprintSeg3 = Math.abs(capeSeg3.rotation.x);
  const capeProg1 = worldRelAngle(capeRoot, capeSeg1);
  const capeProg3 = worldRelAngle(capeRoot, capeSeg3);

  assert.ok(
    sprintCapeBend > idleCapeBend + 0.25,
    `cape must lift/stream back significantly more while sprinting (sprint=${sprintCapeBend.toFixed(3)}, idle=${idleCapeBend.toFixed(3)})`,
  );
  assert.ok(
    sprintSeg1 > 0.04 && sprintSeg2 > 0.03 && sprintSeg3 > 0.02,
    `each cape segment must bend during sprint (s1=${sprintSeg1.toFixed(3)}, s2=${sprintSeg2.toFixed(3)}, s3=${sprintSeg3.toFixed(3)})`,
  );
  assert.ok(
    capeProg3 > capeProg1 + 0.05,
    `segmented cape must show progressive cumulative bend from seg1 to seg3 (seg1=${capeProg1.toFixed(3)}, seg3=${capeProg3.toFixed(3)})`,
  );

  // Stream cape under glide velocity
  for (let i = 0; i < 10; i++) {
    capeT += 0.04;
    renderFrame({ flags: PF_GLIDE, moving: 9.0 }, { armor: HERO_SETS.stormcaller, cape: 'prism_blink', wings: 'solar_cairn_wings' }, capeT);
  }
  const glideCapeBend = capeTotalBend();
  assert.ok(
    glideCapeBend > idleCapeBend + 0.25,
    `cape must lift/stream back significantly more while gliding (glide=${glideCapeBend.toFixed(3)}, idle=${idleCapeBend.toFixed(3)})`,
  );

  t.diagnostic(
    `idleKnee=(${idleKneeR.toFixed(2)},${idleKneeL.toFixed(2)}), sprintPitch=${maxSprintPitch.toFixed(2)}, `
    + `sprintKnee=${maxSprintKneeR.toFixed(2)}, swingSnap=(torso:${maxTorsoSnap.toFixed(2)},arm:${maxArmSnap.toFixed(2)}), `
    + `cape=(idle:${idleCapeBend.toFixed(2)},sprint:${sprintCapeBend.toFixed(2)},glide:${glideCapeBend.toFixed(2)})`,
  );

  renderer.dispose();
  disposeItems();
});

// ============================================================================
// 4. Switching All 4 Hero Sets + Bare & Clean Idempotent Disposal
// ============================================================================

test('Switching between all 4 Hero Armor sets and bare avatar stays finite and disposes cleanly', () => {
  const { items, dispose: disposeItems } = makeDummyItems();
  const world = makeDummyWorld();
  const renderer = new PlayerRender(items);
  const { batch } = makeDummyBatch();

  const sequence: Array<[string, [string, string, string], string]> = [
    ['bare_initial', BARE_SET, ''],
    ['skydancer', HERO_SETS.skydancer, 'iron_sword'],
    ['stormcaller', HERO_SETS.stormcaller, ''],
    ['duelist', HERO_SETS.duelist, 'iron_sword'],
    ['crucible', HERO_SETS.crucible, 'iron_sword'],
    ['bare_return', BARE_SET, ''],
    ['duelist_again', HERO_SETS.duelist, 'iron_sword'],
  ];

  let t = 0.5;
  for (const [label, armor, held] of sequence) {
    t += 0.05;
    const v = makeView({ flags: PF_GROUND, moving: 0 });
    const info = makeInfo({ armor, held });
    renderer.render(batch, [v], 1, t, () => info, world, null, 1);
    assertAllMatricesFinite(renderer.group, `switch:${label}`);
  }

  assert.ok(renderer.group.children.length > 0, 'renderer.group should have children before dispose');
  renderer.dispose();
  assert.equal(renderer.group.children.length, 0, 'renderer.dispose() must remove all children from renderer.group');

  // Calling dispose a second time must be a safe no-op
  assert.doesNotThrow(() => renderer.dispose(), 'calling renderer.dispose() twice must not throw');
  disposeItems();
});
