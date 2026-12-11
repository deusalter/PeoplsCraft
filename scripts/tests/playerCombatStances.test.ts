// Milestone B9 unit & integration tests:
// Weapon-class combat stances, active bow draw, parry-guard + shield-deflect brace & parry-impact snap,
// heavy-art windup -> explosive cleave -> overshoot -> follow-through + slash trail & cape whip,
// smooth grounded wing-fold vs airborne flare transitions across 6-tier WingRigs, and hard craft audit.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  PF_GLIDE,
  PF_GROUND,
  PF_USING,
  type PlayerInfo,
} from '../../src/net/protocol';
import type { World } from '../../src/world/world';
import type { BoxBatch } from '../../src/render/batches';
import type { ItemModels } from '../../src/render/itemModel';
import {
  PlayerRender,
  PlayerView,
  weaponClassOf,
} from '../../src/render/playerView';

const HERO_SETS: Record<string, [string, string, string]> = {
  skydancer: ['skydancer_0', 'skydancer_1', 'skydancer_2'],
  stormcaller: ['stormcaller_0', 'stormcaller_1', 'stormcaller_2'],
  duelist: ['duelist_0', 'duelist_1', 'duelist_2'],
  crucible: ['crucible_0', 'crucible_1', 'crucible_2'],
};

const BARE_SET: [string, string, string] = ['', '', ''];

type CombatViewPatch = Partial<PlayerView> & {
  guard?: number;
  parryImpact?: number;
  bowDraw?: number;
  heavyArt?: number;
  heavyArtT?: number;
};

/** Lightweight non-BoxGeometry weapon stub with safe [0..1] vertex colors for headless Node tests. */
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

function makeView(patch: CombatViewPatch = {}): PlayerView {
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
    guard: 0,
    parryImpact: 0,
    bowDraw: 0,
    heavyArt: 0,
    heavyArtT: 0,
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

function findSlashTrail(renderer: PlayerRender): THREE.Mesh | null {
  let found: THREE.Mesh | null = null;
  renderer.group.traverse((obj) => {
    if (!found && obj instanceof THREE.Mesh && obj.name === 'player_slash_trail') {
      found = obj;
    }
  });
  return found;
}

function findHeldWeaponMesh(renderer: PlayerRender): THREE.Mesh {
  const mesh = renderer.group.children.find(
    (obj): obj is THREE.Mesh => obj instanceof THREE.Mesh && obj.visible && obj.name !== 'player_slash_trail',
  );
  assert.ok(mesh, 'expected a visible held weapon THREE.Mesh directly under PlayerRender.group');
  return mesh;
}

function getJoint(rig: THREE.Object3D, name: string): THREE.Object3D {
  const joint = rig.getObjectByName(name);
  assert.ok(joint, `missing required skeletal joint "${name}" inside player_rig`);
  return joint;
}

function isDescendantOf(node: THREE.Object3D, ancestor: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = node.parent;
  while (cur) {
    if (cur === ancestor) return true;
    cur = cur.parent;
  }
  return false;
}

function isInsideWingAnchor(obj: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (cur.name === 'wing_anchor') return true;
    cur = cur.parent;
  }
  return false;
}

function worldRelAngle(a: THREE.Object3D, b: THREE.Object3D): number {
  const qa = new THREE.Quaternion();
  const qb = new THREE.Quaternion();
  a.getWorldQuaternion(qa);
  b.getWorldQuaternion(qb);
  return qa.angleTo(qb);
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

function auditSceneGraphHardCraft(
  root: THREE.Object3D,
  label: string,
  opts: { strictPlayerHdr?: number; wingHdr?: number } = {},
): { meshCount: number; materialCount: number; maxPlayerHdr: number; maxWingHdr: number } {
  const strictPlayerHdr = opts.strictPlayerHdr ?? 1.8001;
  const wingHdr = opts.wingHdr ?? 2.2001;
  const seenMats = new Map<THREE.Material, boolean>();
  let meshCount = 0;
  let maxPlayerHdr = 0;
  let maxWingHdr = 0;

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    meshCount++;
    const inWing = isInsideWingAnchor(obj);
    const hdrCap = inWing ? wingHdr : strictPlayerHdr;
    const geo = obj.geometry as THREE.BufferGeometry;

    assert.equal(
      geo instanceof THREE.BoxGeometry || geo.type === 'BoxGeometry',
      false,
      `${label}: mesh "${obj.name || '<unnamed>'}" uses forbidden BoxGeometry`,
    );

    const posAttr = geo.attributes.position;
    if (posAttr) {
      const arr = posAttr.array;
      for (let i = 0; i < arr.length; i++) {
        assert.equal(Number.isFinite(arr[i]), true, `${label}: non-finite position on "${obj.name}"`);
      }
    }

    const colAttr = geo.attributes.color;
    if (colAttr) {
      const normalized = (colAttr as THREE.BufferAttribute).normalized;
      const arr = colAttr.array;
      const scale = normalized ? (arr instanceof Uint8Array || arr instanceof Uint8ClampedArray ? 1 / 255 : 1) : 1;
      for (let i = 0; i < arr.length; i++) {
        const val = arr[i] * scale;
        assert.equal(Number.isFinite(val), true, `${label}: non-finite vertex color on "${obj.name}"`);
        assert.ok(
          val >= -1e-4 && val <= hdrCap,
          `${label}: vertex color out of [0, ${hdrCap.toFixed(2)}] on "${obj.name}" (got ${val.toFixed(4)})`,
        );
        if (inWing) maxWingHdr = Math.max(maxWingHdr, val);
        else maxPlayerHdr = Math.max(maxPlayerHdr, val);
      }
    }

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (!m) continue;
      // If a material is used anywhere outside wing_anchor, audit it at strictPlayerHdr.
      const prev = seenMats.get(m);
      seenMats.set(m, prev === undefined ? inWing : (prev && inWing));
    }
  });

  assert.ok(seenMats.size > 0, `${label}: expected at least one material`);

  const SCALAR_HDR_KEYS = ['uGain', 'uHdr', 'uEmissiveGain'] as const;
  const COLOR_HDR_KEYS = ['uCoreColor', 'uRimColor'] as const;

  for (const [m, onlyInWing] of seenMats.entries()) {
    const hdrCap = onlyInWing ? wingHdr : strictPlayerHdr;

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
          ch >= 0 && ch <= hdrCap,
          `${label}: material.color channel out of [0, ${hdrCap.toFixed(2)}] (r=${r.toFixed(3)}, g=${g.toFixed(3)}, b=${b.toFixed(3)})`,
        );
        if (onlyInWing) maxWingHdr = Math.max(maxWingHdr, ch);
        else maxPlayerHdr = Math.max(maxPlayerHdr, ch);
      }
    }

    if (m instanceof THREE.ShaderMaterial && m.uniforms) {
      const uniforms = m.uniforms as Record<string, THREE.IUniform<unknown> | undefined>;
      for (const uKey of SCALAR_HDR_KEYS) {
        const u = uniforms[uKey];
        if (!u) continue;
        const val = u.value;
        if (typeof val === 'number') {
          assert.equal(Number.isFinite(val), true, `${label}: non-finite uniform ${uKey}`);
          assert.ok(
            val >= 0 && val <= strictPlayerHdr,
            `${label}: uniform ${uKey} out of [0, ${strictPlayerHdr.toFixed(2)}] (got ${val.toFixed(4)})`,
          );
          maxPlayerHdr = Math.max(maxPlayerHdr, val);
        }
      }
      for (const uKey of COLOR_HDR_KEYS) {
        const u = uniforms[uKey];
        if (!u) continue;
        const val = u.value;
        if (val instanceof THREE.Color) {
          for (const ch of [val.r, val.g, val.b]) {
            assert.equal(Number.isFinite(ch), true, `${label}: non-finite uniform ${uKey}`);
            assert.ok(
              ch >= 0 && ch <= strictPlayerHdr,
              `${label}: uniform ${uKey} out of [0, ${strictPlayerHdr.toFixed(2)}] (r=${val.r.toFixed(3)}, g=${val.g.toFixed(3)}, b=${val.b.toFixed(3)})`,
            );
            maxPlayerHdr = Math.max(maxPlayerHdr, ch);
          }
        } else if (val instanceof THREE.Vector3) {
          for (const ch of [val.x, val.y, val.z]) {
            assert.equal(Number.isFinite(ch), true, `${label}: non-finite uniform ${uKey}`);
            assert.ok(
              ch >= 0 && ch <= strictPlayerHdr,
              `${label}: uniform ${uKey} out of [0, ${strictPlayerHdr.toFixed(2)}] (${val.x.toFixed(3)}, ${val.y.toFixed(3)}, ${val.z.toFixed(3)})`,
            );
            maxPlayerHdr = Math.max(maxPlayerHdr, ch);
          }
        }
      }
    }
  }

  return { meshCount, materialCount: seenMats.size, maxPlayerHdr, maxWingHdr };
}

function measureBootMinY(bootObj: THREE.Object3D): number {
  bootObj.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  let minY = Infinity;
  let foundVert = false;

  bootObj.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !obj.visible) return;
    const pos = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
    if (!pos || pos.count === 0) return;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
      if (v.y < minY) minY = v.y;
      foundVert = true;
    }
  });

  if (!foundVert) {
    bootObj.getWorldPosition(v);
    return v.y;
  }
  return minY;
}

function measureWingSpan(wingAnchor: THREE.Object3D): number {
  wingAnchor.updateMatrixWorld(true);
  const tipL = wingAnchor.getObjectByName('wingTipL');
  const tipR = wingAnchor.getObjectByName('wingTipR');
  assert.ok(tipL && tipR, 'expected sculpted WingRig children "wingTipL" and "wingTipR" inside wing_anchor');
  const pL = new THREE.Vector3();
  const pR = new THREE.Vector3();
  tipL.getWorldPosition(pL);
  tipR.getWorldPosition(pR);
  return pL.distanceTo(pR);
}

// ============================================================================
// 1. Hard Craft Audit (Zero BoxGeometry, Zero AdditiveBlending, HDR <= 1.8)
// ============================================================================

test('Hard craft audit: zero BoxGeometry, zero AdditiveBlending, and HDR <= 1.8 across all B9 combat states', (t) => {
  const src = fs.readFileSync(path.resolve(process.cwd(), 'src/render/playerView.ts'), 'utf8');
  assert.equal(/\bBoxGeometry\b/.test(src), false, 'src/render/playerView.ts must contain ZERO BoxGeometry references');
  assert.equal(/\bAdditiveBlending\b/.test(src), false, 'src/render/playerView.ts must contain ZERO AdditiveBlending references');

  const { items, dispose: disposeItems } = makeDummyItems();
  const world = makeDummyWorld();
  const renderer = new PlayerRender(items);
  const { batch } = makeDummyBatch();

  let simTime = 1.0;
  let peakPlayerHdr = 0;

  const stepAndAudit = (label: string, viewPatch: CombatViewPatch, infoPatch: Partial<PlayerInfo>, dt = 0.03): THREE.Group => {
    simTime += dt;
    const v = makeView(viewPatch);
    const info = makeInfo({ armor: HERO_SETS.duelist, ...infoPatch });
    renderer.render(batch, [v], 1, simTime, () => info, world, null, 1);
    const rig = findActiveRig(renderer);
    assertAllMatricesFinite(renderer.group, label);
    const res = auditSceneGraphHardCraft(renderer.group, label);
    peakPlayerHdr = Math.max(peakPlayerHdr, res.maxPlayerHdr);
    return rig;
  };

  stepAndAudit('blade_poise', { flags: PF_GROUND }, { held: 'iron_sword', armor: HERO_SETS.duelist });
  stepAndAudit('greatsword_poise', { flags: PF_GROUND }, { held: 'eclipse_cleaver', armor: HERO_SETS.crucible });
  stepAndAudit('bow_draw', { flags: PF_GROUND | PF_USING, bowDraw: 1 }, { held: 'lunar_longbow', armor: HERO_SETS.skydancer });
  stepAndAudit('staff_poise', { flags: PF_GROUND }, { held: 'prism_star_focus', armor: HERO_SETS.stormcaller });
  stepAndAudit('polearm_poise', { flags: PF_GROUND }, { held: 'solstice_halberd', armor: HERO_SETS.stormcaller });

  // Parry-guard state with sculpted parryBuckler visible on forearmL
  const guardRig = stepAndAudit(
    'parry_guard',
    { flags: PF_GROUND, guard: 1, parryImpact: 0.25 },
    { held: 'ward_aegis_blade', armor: HERO_SETS.duelist },
  );
  const buckler = getJoint(guardRig, 'parryBuckler');
  assert.equal(buckler.visible, true, 'parryBuckler must be visible during active parry-guard audit');
  auditSceneGraphHardCraft(buckler, 'parry_buckler');

  // Heavy-art mid-swing with live PlayerSlashTrail ribbon visible
  stepAndAudit('heavy_art_wind', { flags: PF_GROUND, heavyArt: 0.25 }, { held: 'eclipse_cleaver', armor: HERO_SETS.crucible, cape: 'prism_blink' }, 0.02);
  for (const h of [0.42, 0.46, 0.50, 0.54]) {
    stepAndAudit(`heavy_art_${h.toFixed(2)}`, { flags: PF_GROUND, heavyArt: h }, { held: 'eclipse_cleaver', armor: HERO_SETS.crucible, cape: 'prism_blink' }, 0.016);
  }
  const trail = findSlashTrail(renderer);
  assert.ok(trail, 'expected live PlayerSlashTrail mesh named "player_slash_trail"');
  assert.equal(trail.visible, true, 'PlayerSlashTrail must be visible during heavy-art mid-swing audit');
  assert.ok(trail.geometry.drawRange.count > 0, 'PlayerSlashTrail drawRange.count must be > 0 during heavy-art mid-swing');

  // Airborne wing-flare pose with 6-tier wings
  for (let i = 0; i < 10; i++) {
    stepAndAudit(
      `airborne_wing_flare_${i}`,
      { flags: PF_GLIDE, moving: 9.0, y: 12, py: 12 },
      { held: 'solstice_halberd', armor: HERO_SETS.stormcaller, wings: 'solar_cairn_wings', cape: 'prism_blink' },
      0.04,
    );
  }

  t.diagnostic(`peakPlayerHdr=${peakPlayerHdr.toFixed(4)}`);
  renderer.dispose();
  disposeItems();
});

// ============================================================================
// 2. Weapon-Class Poise Classifier & Distinct Coiled Combat Stances + Bow Draw
// ============================================================================

test('Weapon-class classifier & 5 distinct coiled grounded combat stances + active bow draw', (t) => {
  assert.equal(weaponClassOf('iron_sword'), 'blade');
  assert.equal(weaponClassOf('eclipse_cleaver'), 'greatsword');
  assert.equal(weaponClassOf('lunar_longbow'), 'bow');
  assert.equal(weaponClassOf('prism_crossbow'), 'bow');
  assert.equal(weaponClassOf('prism_star_focus'), 'staff');
  assert.equal(weaponClassOf('cairn_staff'), 'staff');
  assert.equal(weaponClassOf('solstice_halberd'), 'polearm');
  assert.equal(weaponClassOf(''), 'unarmed');

  const { items, dispose: disposeItems } = makeDummyItems();
  const world = makeDummyWorld();
  const renderer = new PlayerRender(items);
  const { batch } = makeDummyBatch();

  const GROUND_Y = 10;
  const classes: Array<{ cls: string; held: string; armor: [string, string, string] }> = [
    { cls: 'blade', held: 'iron_sword', armor: HERO_SETS.duelist },
    { cls: 'greatsword', held: 'eclipse_cleaver', armor: HERO_SETS.crucible },
    { cls: 'bow', held: 'lunar_longbow', armor: HERO_SETS.skydancer },
    { cls: 'staff', held: 'prism_star_focus', armor: HERO_SETS.stormcaller },
    { cls: 'polearm', held: 'solstice_halberd', armor: HERO_SETS.stormcaller },
  ];

  interface StanceSnap {
    cls: string;
    qChest: THREE.Quaternion;
    qUpperR: THREE.Quaternion;
    qForeR: THREE.Quaternion;
    qUpperL: THREE.Quaternion;
    qForeL: THREE.Quaternion;
  }

  const snaps: StanceSnap[] = [];
  let simTime = 1.0;

  for (const spec of classes) {
    simTime += 0.05;
    const v = makeView({ flags: PF_GROUND, moving: 0, y: GROUND_Y, py: GROUND_Y });
    const info = makeInfo({ held: spec.held, armor: spec.armor });
    renderer.render(batch, [v], 1, simTime, () => info, world, null, 1);

    const rig = findActiveRig(renderer);
    assertAllMatricesFinite(rig, `poise:${spec.cls}`);

    const pelvis = getJoint(rig, 'pelvis');
    const spine = getJoint(rig, 'spine');
    const chest = getJoint(rig, 'chest');
    const upperArmR = getJoint(rig, 'upperArmR');
    const forearmR = getJoint(rig, 'forearmR');
    const upperArmL = getJoint(rig, 'upperArmL');
    const forearmL = getJoint(rig, 'forearmL');
    const thighR = getJoint(rig, 'thighR');
    const shinR = getJoint(rig, 'shinR');
    const thighL = getJoint(rig, 'thighL');
    const shinL = getJoint(rig, 'shinL');
    const bootR = getJoint(rig, 'bootR');
    const bootL = getJoint(rig, 'bootL');

    const kneeR = worldRelAngle(thighR, shinR);
    const kneeL = worldRelAngle(thighL, shinL);
    const elbowR = worldRelAngle(upperArmR, forearmR);
    const elbowL = worldRelAngle(upperArmL, forearmL);
    const torsoTwist = Math.abs(pelvis.rotation.y) + Math.abs(spine.rotation.y) + Math.abs(chest.rotation.y);
    const bootRMinY = measureBootMinY(bootR);
    const bootLMinY = measureBootMinY(bootL);

    assert.ok(
      kneeR > 0.12 && kneeL > 0.12,
      `${spec.cls} poise must have coiled knees > 0.12 rad (R=${kneeR.toFixed(3)}, L=${kneeL.toFixed(3)})`,
    );
    assert.ok(
      Math.max(elbowR, elbowL) > 0.14 && elbowR > 0.14,
      `${spec.cls} poise must have bent weapon elbow > 0.14 rad (R=${elbowR.toFixed(3)}, L=${elbowL.toFixed(3)})`,
    );
    assert.ok(
      torsoTwist > 0.03,
      `${spec.cls} poise must have non-zero spine/chest yaw twist (got ${torsoTwist.toFixed(3)})`,
    );
    assert.ok(
      bootRMinY >= GROUND_Y - 0.04 && bootRMinY <= GROUND_Y + 0.05,
      `${spec.cls} bootR minY must stay cleanly grounded without sink near y=${GROUND_Y} (got ${bootRMinY.toFixed(4)})`,
    );
    assert.ok(
      bootLMinY >= GROUND_Y - 0.04 && bootLMinY <= GROUND_Y + 0.05,
      `${spec.cls} bootL minY must stay cleanly grounded without sink near y=${GROUND_Y} (got ${bootLMinY.toFixed(4)})`,
    );

    snaps.push({
      cls: spec.cls,
      qChest: chest.getWorldQuaternion(new THREE.Quaternion()),
      qUpperR: upperArmR.getWorldQuaternion(new THREE.Quaternion()),
      qForeR: forearmR.getWorldQuaternion(new THREE.Quaternion()),
      qUpperL: upperArmL.getWorldQuaternion(new THREE.Quaternion()),
      qForeL: forearmL.getWorldQuaternion(new THREE.Quaternion()),
    });
  }

  // Every pair of weapon classes must differ measurably across torso/arm joint orientations
  let minPairDiff = Infinity;
  for (let i = 0; i < snaps.length; i++) {
    for (let j = i + 1; j < snaps.length; j++) {
      const a = snaps[i];
      const b = snaps[j];
      const diff =
        a.qChest.angleTo(b.qChest)
        + a.qUpperR.angleTo(b.qUpperR)
        + a.qForeR.angleTo(b.qForeR)
        + a.qUpperL.angleTo(b.qUpperL)
        + a.qForeL.angleTo(b.qForeL);
      minPairDiff = Math.min(minPairDiff, diff);
      assert.ok(
        diff > 0.22,
        `weapon poises "${a.cls}" vs "${b.cls}" must be visibly distinct across torso/arm joints (diff=${diff.toFixed(3)})`,
      );
    }
  }

  // Active Bow Draw (`bowDraw: 1` and `PF_USING`)
  for (const [label, patch] of [
    ['bowDraw=1', { flags: PF_GROUND, bowDraw: 1 }],
    ['PF_USING', { flags: PF_GROUND | PF_USING, bowDraw: 0 }],
    ['PF_USING+bowDraw=1', { flags: PF_GROUND | PF_USING, bowDraw: 1 }],
  ] as const) {
    simTime += 0.05;
    const v = makeView({ moving: 0, y: GROUND_Y, py: GROUND_Y, ...patch });
    const info = makeInfo({ held: 'lunar_longbow', armor: HERO_SETS.skydancer });
    renderer.render(batch, [v], 1, simTime, () => info, world, null, 1);

    const rig = findActiveRig(renderer);
    assertAllMatricesFinite(rig, `bow_draw:${label}`);

    const pelvis = getJoint(rig, 'pelvis');
    const chest = getJoint(rig, 'chest');
    const shoulderL = getJoint(rig, 'shoulderL');
    const wristL = getJoint(rig, 'wristL');
    const wristR = getJoint(rig, 'wristR');
    const leftWeaponMount = getJoint(rig, 'leftWeaponMount');
    const upperArmR = getJoint(rig, 'upperArmR');
    const forearmR = getJoint(rig, 'forearmR');
    const bootR = getJoint(rig, 'bootR');
    const bootL = getJoint(rig, 'bootL');

    assert.equal(isDescendantOf(leftWeaponMount, wristL), true, `bow draw (${label}): leftWeaponMount must be mounted on wristL`);

    const sidewaysYaw = pelvis.rotation.y + chest.rotation.y;
    const stringElbow = worldRelAngle(upperArmR, forearmR);
    assert.ok(
      sidewaysYaw < -0.55,
      `bow draw (${label}) must turn torso sharply sideways (pelvis.y+chest.y=${sidewaysYaw.toFixed(3)}, expected < -0.55)`,
    );
    assert.ok(
      shoulderL.rotation.x < -1.0,
      `bow draw (${label}) must extend left bow arm forward (shoulderL.x=${shoulderL.rotation.x.toFixed(3)}, expected < -1.0)`,
    );
    assert.ok(
      stringElbow > 1.0,
      `bow draw (${label}) must pull right string elbow tightly back (elbowR=${stringElbow.toFixed(3)}, expected > 1.0)`,
    );

    // Audit lock: bow must be held forward in the extended left hand (close to wristL, NOT behind back on wristR)
    const invRoot = rig.matrixWorld.clone().invert();
    const wpL = wristL.getWorldPosition(new THREE.Vector3()).applyMatrix4(invRoot);
    const wpR = wristR.getWorldPosition(new THREE.Vector3()).applyMatrix4(invRoot);
    const leftMountLocal = leftWeaponMount.getWorldPosition(new THREE.Vector3()).applyMatrix4(invRoot);
    const heldBow = findHeldWeaponMesh(renderer);
    const bowLocalMat = new THREE.Matrix4().multiplyMatrices(invRoot, heldBow.matrix);
    const bowGripLocal = new THREE.Vector3(0.16, 0.14, 0).applyMatrix4(bowLocalMat);
    const distToWristL = bowGripLocal.distanceTo(wpL);
    const distToWristR = bowGripLocal.distanceTo(wpR);

    assert.ok(
      leftMountLocal.z > 0.45,
      `bow draw (${label}) leftWeaponMount must sit forward in extended bow arm (localZ=${leftMountLocal.z.toFixed(3)}, expected > 0.45)`,
    );
    assert.ok(
      bowGripLocal.z > 0.35,
      `bow draw (${label}) held bow riser must sit forward ahead of torso (weaponLocalZ=${bowGripLocal.z.toFixed(3)}, expected > 0.35)`,
    );
    assert.ok(
      distToWristL < 0.20 && distToWristL < distToWristR * 0.35,
      `bow draw (${label}) held bow must sit tightly in wristL, not wristR (dL=${distToWristL.toFixed(3)}, dR=${distToWristR.toFixed(3)})`,
    );

    const bR = measureBootMinY(bootR);
    const bL = measureBootMinY(bootL);
    assert.ok(bR >= GROUND_Y - 0.04 && bR <= GROUND_Y + 0.05, `bow draw (${label}) bootR grounded without sink (got ${bR.toFixed(4)})`);
    assert.ok(bL >= GROUND_Y - 0.04 && bL <= GROUND_Y + 0.05, `bow draw (${label}) bootL grounded without sink (got ${bL.toFixed(4)})`);
  }

  t.diagnostic(`minPairwisePoiseDiff=${minPairDiff.toFixed(3)}`);
  renderer.dispose();
  disposeItems();
});

// ============================================================================
// 3. Active Parry-Guard & Shield-Deflect Brace + Parry-Impact Snap
// ============================================================================

test('Parry-guard brace drops hips, twists obliquely, raises sculpted parryBuckler, and snaps on parryImpact', (t) => {
  const { items, dispose: disposeItems } = makeDummyItems();
  const world = makeDummyWorld();
  const renderer = new PlayerRender(items);
  const { batch } = makeDummyBatch();

  const renderPose = (patch: CombatViewPatch, time: number): THREE.Group => {
    const v = makeView({ flags: PF_GROUND, moving: 0, ...patch });
    const info = makeInfo({ held: 'iron_sword', armor: HERO_SETS.duelist });
    renderer.render(batch, [v], 1, time, () => info, world, null, 1);
    const rig = findActiveRig(renderer);
    assertAllMatricesFinite(rig, `parry(t=${time.toFixed(2)})`);
    return rig;
  };

  // Grounded idle reference (`guard = 0, parryImpact = 0`)
  const rigIdle = renderPose({ guard: 0, parryImpact: 0 }, 1.0);
  const pelvis = getJoint(rigIdle, 'pelvis');
  const spine = getJoint(rigIdle, 'spine');
  const chest = getJoint(rigIdle, 'chest');
  const shoulderL = getJoint(rigIdle, 'shoulderL');
  const upperArmL = getJoint(rigIdle, 'upperArmL');
  const forearmL = getJoint(rigIdle, 'forearmL');
  const buckler = getJoint(rigIdle, 'parryBuckler');

  const bootR = getJoint(rigIdle, 'bootR');
  const bootL = getJoint(rigIdle, 'bootL');
  const GROUND_Y = 10;
  const assertFeetGrounded = (phase: string): void => {
    const minFootY = Math.min(measureBootMinY(bootR), measureBootMinY(bootL)) - GROUND_Y;
    assert.ok(
      minFootY >= -0.04 && minFootY <= 0.05,
      `${phase} must keep grounded boots within [-0.04, +0.05] (got minFootY=${minFootY.toFixed(4)})`,
    );
  };

  assert.equal(isDescendantOf(buckler, forearmL), true, 'parryBuckler must be mounted on forearmL');
  assert.equal(buckler.visible, false, 'parryBuckler must stay hidden when guard = 0 and parryImpact = 0');

  const idlePelvisY = pelvis.position.y;
  const idleTorsoRy = pelvis.rotation.y + spine.rotation.y + chest.rotation.y;

  // Active parry-guard brace (`guard = 1`)
  renderPose({ guard: 1, parryImpact: 0 }, 1.1);
  assertFeetGrounded('parry_guard');
  const guardPelvisY = pelvis.position.y;
  const guardTorsoRy = pelvis.rotation.y + spine.rotation.y + chest.rotation.y;
  const guardElbowL = worldRelAngle(upperArmL, forearmL);

  assert.ok(
    guardPelvisY < idlePelvisY - 0.03,
    `guard brace must drop hips measurably (guard=${guardPelvisY.toFixed(4)}, idle=${idlePelvisY.toFixed(4)})`,
  );
  assert.ok(
    guardTorsoRy < idleTorsoRy - 0.35,
    `guard brace must rotate torso obliquely (guard=${guardTorsoRy.toFixed(3)}, idle=${idleTorsoRy.toFixed(3)})`,
  );
  assert.ok(
    shoulderL.rotation.x < -0.9,
    `guard brace must raise left buckler shoulder forward (shoulderL.x=${shoulderL.rotation.x.toFixed(3)}, expected < -0.9)`,
  );
  assert.ok(
    guardElbowL > 1.0,
    `guard brace must bend left buckler elbow across chest (elbowL=${guardElbowL.toFixed(3)}, expected > 1.0)`,
  );
  assert.equal(buckler.visible, true, 'parryBuckler must become visible when guard = 1');

  const bucklerAudit = auditSceneGraphHardCraft(buckler, 'parryBuckler_active');
  assert.ok(bucklerAudit.meshCount >= 1, 'parryBuckler must contain sculpted mesh geometry');

  // Parry-Impact fresh backward recoil (`parryImpact = 0.90`)
  renderPose({ guard: 1, parryImpact: 0.90 }, 1.2);
  assertFeetGrounded('parry_recoil');
  const recoilChestRx = chest.rotation.x;
  const recoilChestRy = chest.rotation.y;
  const qRecoilForearmL = forearmL.getWorldQuaternion(new THREE.Quaternion());
  const qRecoilShoulderL = shoulderL.getWorldQuaternion(new THREE.Quaternion());
  assert.equal(buckler.visible, true, 'parryBuckler must remain visible during parryImpact recoil');

  // Parry-Impact forward counter-deflect snap (`parryImpact = 0.28`)
  renderPose({ guard: 1, parryImpact: 0.28 }, 1.3);
  assertFeetGrounded('parry_deflect');
  const deflectChestRx = chest.rotation.x;
  const deflectChestRy = chest.rotation.y;
  const qDeflectForearmL = forearmL.getWorldQuaternion(new THREE.Quaternion());
  const qDeflectShoulderL = shoulderL.getWorldQuaternion(new THREE.Quaternion());
  assert.equal(buckler.visible, true, 'parryBuckler must remain visible during counter-deflect snap');

  assert.ok(
    deflectChestRx > recoilChestRx + 0.18,
    `parryImpact must reverse chest pitch from backward recoil to forward snap (recoil=${recoilChestRx.toFixed(3)}, deflect=${deflectChestRx.toFixed(3)})`,
  );
  assert.ok(
    deflectChestRy < recoilChestRy - 0.35,
    `parryImpact must snap chest yaw into counter-deflect (recoil=${recoilChestRy.toFixed(3)}, deflect=${deflectChestRy.toFixed(3)})`,
  );
  const leftArmFling = Math.max(
    qRecoilForearmL.angleTo(qDeflectForearmL),
    qRecoilShoulderL.angleTo(qDeflectShoulderL),
  );
  assert.ok(
    leftArmFling > 0.25,
    `parryImpact must fling left buckler arm into counter-deflect (delta=${leftArmFling.toFixed(3)} rad)`,
  );

  // Returning to unguarded idle hides parryBuckler again
  renderPose({ guard: 0, parryImpact: 0 }, 1.4);
  assert.equal(buckler.visible, false, 'parryBuckler must hide once guard = 0 and parryImpact = 0');

  t.diagnostic(
    `pelvisDrop=${(idlePelvisY - guardPelvisY).toFixed(4)}, guardTorsoDelta=${(guardTorsoRy - idleTorsoRy).toFixed(3)}, `
    + `impactPitchDelta=${(deflectChestRx - recoilChestRx).toFixed(3)}, impactYawDelta=${(deflectChestRy - recoilChestRy).toFixed(3)}, `
    + `leftArmFling=${leftArmFling.toFixed(3)}`,
  );

  renderer.dispose();
  disposeItems();
});

// ============================================================================
// 4. Heavy-Art Windup -> Explosive Strike -> Follow-Through & Cape Whip
// ============================================================================

test('Heavy-art windup, explosive strike torque, live slash trail, cape whip, recovery, and heavyArtT timer', (t) => {
  const { items, dispose: disposeItems } = makeDummyItems();
  const world = makeDummyWorld();
  const renderer = new PlayerRender(items);
  const { batch } = makeDummyBatch();

  let simTime = 1.0;
  const renderStep = (patch: CombatViewPatch, dt = 0.025): THREE.Group => {
    simTime += dt;
    const v = makeView({ flags: PF_GROUND, moving: 0, ...patch });
    const info = makeInfo({ held: 'eclipse_cleaver', armor: HERO_SETS.crucible, cape: 'prism_blink' });
    renderer.render(batch, [v], 1, simTime, () => info, world, null, 1);
    const rig = findActiveRig(renderer);
    assertAllMatricesFinite(rig, `heavyArt(t=${simTime.toFixed(3)})`);
    return rig;
  };

  // Settle idle reference for pelvis, weapon arm, and 3-segment cape
  let rig = renderStep({ heavyArt: 0, heavyArtT: 0 }, 0.03);
  for (let i = 0; i < 10; i++) {
    rig = renderStep({ heavyArt: 0, heavyArtT: 0 }, 0.03);
  }

  const pelvis = getJoint(rig, 'pelvis');
  const spine = getJoint(rig, 'spine');
  const chest = getJoint(rig, 'chest');
  const shoulderR = getJoint(rig, 'shoulderR');
  const forearmR = getJoint(rig, 'forearmR');
  const capeSeg1 = getJoint(rig, 'capeSeg1');
  const capeSeg2 = getJoint(rig, 'capeSeg2');
  const capeSeg3 = getJoint(rig, 'capeSeg3');
  const bootR = getJoint(rig, 'bootR');
  const bootL = getJoint(rig, 'bootL');
  const GROUND_Y = 10;
  let worstHeavyFootY = Infinity;
  const sampleHeavyFeet = (phase: string): void => {
    const minFootY = Math.min(measureBootMinY(bootR), measureBootMinY(bootL)) - GROUND_Y;
    worstHeavyFootY = Math.min(worstHeavyFootY, minFootY);
    assert.ok(
      minFootY >= -0.04 && minFootY <= 0.05,
      `${phase} must keep grounded boots within [-0.04, +0.05] without deep floor sink (got ${minFootY.toFixed(4)})`,
    );
  };

  const capeBend = (): number =>
    Math.abs(capeSeg1.rotation.x) + Math.abs(capeSeg2.rotation.x) + Math.abs(capeSeg3.rotation.x);
  const capeLat = (): number =>
    Math.abs(capeSeg1.rotation.z) + Math.abs(capeSeg2.rotation.z) + Math.abs(capeSeg3.rotation.z);

  const idlePelvisY = pelvis.position.y;
  const idleCapeBend = capeBend();
  const idleCapeLat = capeLat();
  const qArmIdle = forearmR.getWorldQuaternion(new THREE.Quaternion());

  // Windup phase (`heavyArt = 0.25`)
  renderStep({ heavyArt: 0.22 }, 0.02);
  renderStep({ heavyArt: 0.25 }, 0.02);
  sampleHeavyFeet('heavy_wind');

  const windPelvisY = pelvis.position.y;
  const windTorsoRy = pelvis.rotation.y + spine.rotation.y + chest.rotation.y;
  const windShoulderRx = shoulderR.rotation.x;
  const qArmWind = forearmR.getWorldQuaternion(new THREE.Quaternion());

  assert.ok(
    windPelvisY < idlePelvisY - 0.04,
    `heavy-art windup must drop pelvis > 0.04 (wind=${windPelvisY.toFixed(4)}, idle=${idlePelvisY.toFixed(4)})`,
  );
  assert.ok(
    windTorsoRy > 0.45,
    `heavy-art windup must counter-coil torso > 0.45 rad (got ${windTorsoRy.toFixed(3)})`,
  );
  assert.ok(
    windShoulderRx < -1.1,
    `heavy-art windup must cock weapon arm high (shoulderR.x=${windShoulderRx.toFixed(3)}, expected < -1.1)`,
  );

  // Explosive strike phase (`heavyArt = 0.42 -> 0.50 -> 0.56`)
  let minStrikeTorsoRy = Infinity;
  let maxArmCleaveDelta = 0;
  let maxCapeBend = 0;
  let maxCapeLat = 0;
  let trailVisible = false;
  let maxTrailCount = 0;

  for (const h of [0.42, 0.46, 0.50, 0.54, 0.56]) {
    renderStep({ heavyArt: h }, 0.018);
    sampleHeavyFeet(`heavy_strike_${h.toFixed(2)}`);
    const torsoRy = pelvis.rotation.y + spine.rotation.y + chest.rotation.y;
    const qArmNow = forearmR.getWorldQuaternion(new THREE.Quaternion());
    minStrikeTorsoRy = Math.min(minStrikeTorsoRy, torsoRy);
    maxArmCleaveDelta = Math.max(maxArmCleaveDelta, qArmWind.angleTo(qArmNow));
    maxCapeBend = Math.max(maxCapeBend, capeBend());
    maxCapeLat = Math.max(maxCapeLat, capeLat());

    const trail = findSlashTrail(renderer);
    if (trail && trail.visible) {
      trailVisible = true;
      maxTrailCount = Math.max(maxTrailCount, trail.geometry.drawRange.count);
    }
  }

  const totalTorsoTorque = windTorsoRy - minStrikeTorsoRy;
  assert.ok(
    minStrikeTorsoRy < -1.05 && minStrikeTorsoRy >= -1.65,
    `heavy-art strike must drive torso cleanly into [-1.65, -1.05] rad without spinning backwards (got ${minStrikeTorsoRy.toFixed(3)})`,
  );
  assert.ok(
    totalTorsoTorque >= 1.60 && totalTorsoTorque <= 2.20,
    `heavy-art total torso torque delta must stay in explosive [1.60, 2.20] rad range (got ${totalTorsoTorque.toFixed(3)})`,
  );
  assert.ok(
    maxArmCleaveDelta > 1.2,
    `heavy-art weapon arm cleave delta must exceed 1.2 rad (got ${maxArmCleaveDelta.toFixed(3)})`,
  );
  assert.equal(trailVisible, true, 'heavy-art strike must emit visible live PlayerSlashTrail ribbon');
  assert.ok(maxTrailCount > 0, `PlayerSlashTrail drawRange.count must be > 0 during heavy-art strike (got ${maxTrailCount})`);
  assert.ok(
    maxCapeBend > idleCapeBend + 0.10,
    `heavy-art strike must whip segmented cape bend above idle (strike=${maxCapeBend.toFixed(3)}, idle=${idleCapeBend.toFixed(3)})`,
  );
  assert.ok(
    maxCapeLat > idleCapeLat + 0.03,
    `heavy-art strike must impart lateral cape whip lag above idle (strike=${maxCapeLat.toFixed(3)}, idle=${idleCapeLat.toFixed(3)})`,
  );

  // Recovery phase (`heavyArt = 0.92`)
  renderStep({ heavyArt: 0.92 }, 0.04);
  const qArmRecov = forearmR.getWorldQuaternion(new THREE.Quaternion());
  assert.ok(
    qArmRecov.angleTo(qArmIdle) < qArmWind.angleTo(qArmIdle),
    `heavy-art recovery must settle weapon arm back toward idle (recov=${qArmRecov.angleTo(qArmIdle).toFixed(3)}, wind=${qArmWind.angleTo(qArmIdle).toFixed(3)})`,
  );

  // Countdown timer path (`heavyArtT` alone, with `heavyArt = 0`)
  renderStep({ heavyArt: 0, heavyArtT: 0 }, 0.05);
  let timerMaxTorsoRy = -Infinity;
  let timerMinTorsoRy = Infinity;
  let timerTrailVisible = false;
  let timerTrailCount = 0;

  for (let rem = 0.72; rem >= 0.02; rem -= 0.04) {
    renderStep({ heavyArt: 0, heavyArtT: rem }, 0.018);
    const torsoRy = pelvis.rotation.y + spine.rotation.y + chest.rotation.y;
    timerMaxTorsoRy = Math.max(timerMaxTorsoRy, torsoRy);
    timerMinTorsoRy = Math.min(timerMinTorsoRy, torsoRy);
    const trail = findSlashTrail(renderer);
    if (trail && trail.visible && trail.geometry.drawRange.count > 0) {
      timerTrailVisible = true;
      timerTrailCount = Math.max(timerTrailCount, trail.geometry.drawRange.count);
    }
  }

  assert.ok(
    timerMaxTorsoRy > 0.35 && timerMinTorsoRy < -1.0 && timerMinTorsoRy >= -1.65 && (timerMaxTorsoRy - timerMinTorsoRy) >= 1.60,
    `heavyArtT countdown must drive full windup -> strike torso torque >= 1.60 rad without over-spinning past -1.65 rad (max=${timerMaxTorsoRy.toFixed(3)}, min=${timerMinTorsoRy.toFixed(3)})`,
  );
  assert.equal(timerTrailVisible, true, 'heavyArtT countdown strike must emit visible live PlayerSlashTrail ribbon');
  assert.ok(timerTrailCount > 0, `heavyArtT countdown trail drawRange.count must be > 0 (got ${timerTrailCount})`);

  t.diagnostic(
    `windRy=${windTorsoRy.toFixed(2)}, strikeRy=${minStrikeTorsoRy.toFixed(2)}, torque=${totalTorsoTorque.toFixed(2)}, `
    + `worstFootY=${worstHeavyFootY.toFixed(4)}, armCleave=${maxArmCleaveDelta.toFixed(2)}, trailVerts=${maxTrailCount}, `
    + `cape=(bend:${idleCapeBend.toFixed(2)}->${maxCapeBend.toFixed(2)}, lat:${idleCapeLat.toFixed(2)}->${maxCapeLat.toFixed(2)})`,
  );

  renderer.dispose();
  disposeItems();
});

// ============================================================================
// 5. Smooth Grounded Wing Fold vs Airborne Flare Transition & Idempotent dispose()
// ============================================================================

test('6-tier wings smoothly fold when grounded, flare monotonically when airborne/gliding, refold on landing, and dispose cleanly', (t) => {
  const { items, dispose: disposeItems } = makeDummyItems();
  const world = makeDummyWorld();
  const renderer = new PlayerRender(items);
  const { batch } = makeDummyBatch();

  const summaries: string[] = [];
  let simTime = 1.0;

  for (const wingKey of ['solar_cairn_wings', 'stormplume_wings'] as const) {
    let curY = 10.0;
    const renderWing = (patch: CombatViewPatch, dt = 0.04): THREE.Group => {
      simTime += dt;
      const v = makeView({ y: curY, py: curY, ...patch });
      const info = makeInfo({
        armor: HERO_SETS.stormcaller,
        held: 'solstice_halberd',
        wings: wingKey,
        cape: 'prism_blink',
      });
      renderer.render(batch, [v], 1, simTime, () => info, world, null, 1);
      const rig = findActiveRig(renderer);
      assertAllMatricesFinite(rig, `${wingKey}(t=${simTime.toFixed(2)})`);
      return rig;
    };

    // 1. Grounded idle settle -> wings folded neatly along back
    let rig = renderWing({ flags: PF_GROUND, moving: 0 }, 0.04);
    for (let i = 0; i < 14; i++) {
      rig = renderWing({ flags: PF_GROUND, moving: 0 }, 0.04);
    }
    const wingAnchor = getJoint(rig, 'wing_anchor');
    assert.equal(wingAnchor.visible, true, `${wingKey}: wing_anchor must be visible`);
    const foldedFlare = Number(wingAnchor.userData.wingFlare);
    assert.equal(Number.isFinite(foldedFlare), true, `${wingKey}: wingAnchor.userData.wingFlare must be a finite number`);
    assert.ok(
      foldedFlare <= 0.08,
      `${wingKey}: grounded idle wingFlare must be <= 0.08 (got ${foldedFlare.toFixed(4)})`,
    );
    const foldedSpan = measureWingSpan(wingAnchor);

    // 2. Smoothly transition into airborne jump (rising y, flags = 0) then glide (PF_GLIDE, moving = 9.0)
    const flareSamples: number[] = [foldedFlare];
    for (let i = 0; i < 4; i++) {
      const prevY = curY;
      curY += 0.18;
      renderWing({ flags: 0, moving: 3.5, py: prevY, y: curY }, 0.03);
      flareSamples.push(Number(wingAnchor.userData.wingFlare));
    }
    for (let i = 0; i < 20; i++) {
      renderWing({ flags: PF_GLIDE, moving: 9.0, py: curY, y: curY }, 0.04);
      flareSamples.push(Number(wingAnchor.userData.wingFlare));
    }

    // Verify monotonic smooth ramp (no sudden downward dips, and genuine intermediate values before peak)
    let hasIntermediate = false;
    for (let i = 1; i < flareSamples.length; i++) {
      assert.ok(
        flareSamples[i] >= flareSamples[i - 1] - 1e-4,
        `${wingKey}: airborne wingFlare must ramp monotonically (step ${i - 1}=${flareSamples[i - 1].toFixed(4)} -> step ${i}=${flareSamples[i].toFixed(4)})`,
      );
      if (flareSamples[i] > 0.08 && flareSamples[i] < 0.75) {
        hasIntermediate = true;
      }
    }
    assert.equal(hasIntermediate, true, `${wingKey}: wingFlare must ramp smoothly through intermediate states, not snap in 1 frame`);

    const airborneFlare = flareSamples[flareSamples.length - 1];
    assert.ok(
      airborneFlare > 0.75,
      `${wingKey}: airborne/glide wingFlare must exceed 0.75 (got ${airborneFlare.toFixed(4)})`,
    );
    const airborneSpan = measureWingSpan(wingAnchor);
    assert.ok(
      airborneSpan > foldedSpan + 0.35,
      `${wingKey}: airborne wingspan must expand markedly over folded span (airborne=${airborneSpan.toFixed(3)}, folded=${foldedSpan.toFixed(3)})`,
    );

    // 3. Return to grounded idle -> wings fold smoothly back along the back
    curY = 10.0;
    for (let i = 0; i < 25; i++) {
      renderWing({ flags: PF_GROUND, moving: 0, py: curY, y: curY }, 0.04);
    }
    const refoldedFlare = Number(wingAnchor.userData.wingFlare);
    const finalSpan = measureWingSpan(wingAnchor);
    assert.ok(
      refoldedFlare < 0.15,
      `${wingKey}: landing must refold wingFlare back below 0.15 (got ${refoldedFlare.toFixed(4)})`,
    );
    assert.ok(
      finalSpan < airborneSpan - 0.25,
      `${wingKey}: landing must narrow wingspan cleanly (final=${finalSpan.toFixed(3)}, airborne=${airborneSpan.toFixed(3)})`,
    );

    summaries.push(
      `${wingKey}[flare:${foldedFlare.toFixed(2)}->${airborneFlare.toFixed(2)}->${refoldedFlare.toFixed(2)}, span:${foldedSpan.toFixed(2)}->${airborneSpan.toFixed(2)}->${finalSpan.toFixed(2)}]`,
    );
  }

  // Clean & idempotent disposal
  assert.ok(renderer.group.children.length > 0, 'renderer.group should have children before dispose()');
  renderer.dispose();
  assert.equal(renderer.group.children.length, 0, 'renderer.dispose() must remove all children cleanly');
  assert.doesNotThrow(() => renderer.dispose(), 'calling renderer.dispose() twice must not throw');

  t.diagnostic(summaries.join(' | '));
  disposeItems();
});

// ============================================================================
// 6. Tiered Offhand Shields, Arcane Focuses, Back-Gear Props & Clean Swap Disposal
// ============================================================================

test('Tiered offhand shields, arcane focuses, ranger_quiver, sovereign_scabbard, caching & clean swap disposal on PlayerRender', (t) => {
  const { items, dispose: disposeItems } = makeDummyItems();
  const world = makeDummyWorld();
  const renderer = new PlayerRender(items);
  const { batch } = makeDummyBatch();

  const GROUND_Y = 10;
  let simTime = 1.0;

  const renderStep = (viewPatch: CombatViewPatch, infoPatch: Partial<PlayerInfo>, dt = 0.03): THREE.Group => {
    simTime += dt;
    const v = makeView({ flags: PF_GROUND, moving: 0, y: GROUND_Y, py: GROUND_Y, ...viewPatch });
    const info = makeInfo(infoPatch);
    renderer.render(batch, [v], 1, simTime, () => info, world, null, 1);
    const rig = findActiveRig(renderer);
    assertAllMatricesFinite(renderer.group, `offhand(t=${simTime.toFixed(2)})`);
    return rig;
  };

  // --- 6a. All 6 Tiered Sculpted Shields & Bucklers on wristL/parryBuckler during parry-guard ---
  const shieldTiers: ReadonlyArray<{ label: string; armor: [string, string, string]; expected: string }> = [
    { label: 'iron', armor: ['iron_melee_0', 'iron_melee_1', 'iron_melee_2'], expected: 'iron_kite_shield' },
    { label: 'cinder', armor: ['cinder_melee_0', 'cinder_melee_1', 'cinder_melee_2'], expected: 'gold_aegis_buckler' },
    { label: 'lumenite', armor: ['lumenite_melee_0', 'lumenite_melee_1', 'lumenite_melee_2'], expected: 'lumenite_bulwark' },
    { label: 'skydancer', armor: HERO_SETS.skydancer, expected: 'aetherium_star_buckler' },
    { label: 'umbrite', armor: ['umbrite_melee_0', 'umbrite_melee_1', 'umbrite_melee_2'], expected: 'hollow_obsidian_bastion' },
    { label: 'duelist', armor: HERO_SETS.duelist, expected: 'eclipse_rift_ward' },
  ];

  let prevShieldGroup: THREE.Object3D | null = null;
  for (const tier of shieldTiers) {
    const rig = renderStep({ guard: 1, parryImpact: 0.30 }, { held: 'iron_sword', armor: tier.armor });
    const chest = getJoint(rig, 'chest');
    const forearmL = getJoint(rig, 'forearmL');
    const wristL = getJoint(rig, 'wristL');
    const parryBuckler = getJoint(rig, 'parryBuckler');
    const focusMount = getJoint(rig, 'offhandFocusMount');

    assert.equal(isDescendantOf(parryBuckler, wristL), true, `${tier.label}: parryBuckler must be mounted on wristL`);
    assert.equal(isDescendantOf(parryBuckler, forearmL), true, `${tier.label}: parryBuckler must remain a descendant of forearmL`);
    assert.equal(parryBuckler.visible, true, `${tier.label}: parryBuckler must be visible during parry-guard`);
    assert.equal(focusMount.visible, false, `${tier.label}: offhandFocusMount must stay hidden for melee shield`);

    const shieldGroup = parryBuckler.getObjectByName(tier.expected);
    assert.ok(shieldGroup, `${tier.label}: expected sculpted shield "${tier.expected}" attached under parryBuckler`);
    assert.equal(shieldGroup.userData.offhandDisposed, false, `${tier.label}: active shield must not be disposed`);

    if (prevShieldGroup) {
      assert.equal(
        prevShieldGroup.userData.offhandDisposed,
        true,
        `${tier.label}: previous shield must be cleanly disposed on tier swap`,
      );
      assert.equal(prevShieldGroup.parent, null, `${tier.label}: previous shield must be detached on tier swap`);
    }

    // Zero-allocation cache check: consecutive frame with identical loadout reuses exact same THREE.Group
    renderStep({ guard: 1, parryImpact: 0.25 }, { held: 'iron_sword', armor: tier.armor });
    assert.equal(
      parryBuckler.getObjectByName(tier.expected),
      shieldGroup,
      `${tier.label}: cached shield group must be reused with zero per-frame rebuilds`,
    );

    // Chest clearance check in rig-local space during active guard
    const invRoot = rig.matrixWorld.clone().invert();
    const chestLocal = chest.getWorldPosition(new THREE.Vector3()).applyMatrix4(invRoot);
    const shieldLocal = parryBuckler.getWorldPosition(new THREE.Vector3()).applyMatrix4(invRoot);
    assert.ok(
      shieldLocal.z > chestLocal.z + 0.12,
      `${tier.label}: raised parry shield must clear chest forward (shieldZ=${shieldLocal.z.toFixed(3)}, chestZ=${chestLocal.z.toFixed(3)})`,
    );

    const audit = auditSceneGraphHardCraft(renderer.group, `offhand_shield_${tier.expected}`);
    assert.ok(audit.maxPlayerHdr <= 1.8001, `${tier.label}: shield HDR must stay <= 1.80 (got ${audit.maxPlayerHdr.toFixed(4)})`);
    prevShieldGroup = shieldGroup;
  }

  // --- 6b. All 4 Sculpted Arcane Focuses on wristL/offhandFocusMount during caster idle & channel ---
  const focusLoadouts: ReadonlyArray<{ held: string; armor: [string, string, string]; expected: string }> = [
    { held: 'ember_staff', armor: ['iron_melee_0', 'iron_melee_1', 'iron_melee_2'], expected: 'ember_grimoire' },
    { held: 'frost_staff', armor: ['lumenite_melee_0', 'lumenite_melee_1', 'lumenite_melee_2'], expected: 'frost_astrolabe' },
    { held: 'storm_staff', armor: HERO_SETS.stormcaller, expected: 'storm_conduit_orb' },
    { held: 'prism_star_focus', armor: HERO_SETS.stormcaller, expected: 'void_reliquary_lantern' },
  ];

  let prevWristGroup: THREE.Object3D | null = prevShieldGroup;
  for (const spec of focusLoadouts) {
    const rigIdle = renderStep({ flags: PF_GROUND, guard: 0 }, { held: spec.held, armor: spec.armor });
    const wristL = getJoint(rigIdle, 'wristL');
    const parryBuckler = getJoint(rigIdle, 'parryBuckler');
    const focusMount = getJoint(rigIdle, 'offhandFocusMount');

    assert.equal(isDescendantOf(focusMount, wristL), true, `${spec.expected}: offhandFocusMount must be mounted on wristL`);
    assert.equal(focusMount.visible, true, `${spec.expected}: offhandFocusMount must be visible for caster staff/focus`);
    assert.equal(parryBuckler.visible, false, `${spec.expected}: parryBuckler must stay hidden for caster staff/focus`);

    const focusGroup = focusMount.getObjectByName(spec.expected);
    assert.ok(focusGroup, `${spec.expected}: expected sculpted focus attached under offhandFocusMount`);

    if (prevWristGroup) {
      assert.equal(prevWristGroup.userData.offhandDisposed, true, `${spec.expected}: previous wrist offhand must be disposed on swap`);
      assert.equal(prevWristGroup.parent, null, `${spec.expected}: previous wrist offhand must be detached on swap`);
    }

    const sigil = focusGroup.getObjectByName('sigil');
    const ringOuter = focusGroup.getObjectByName('ringOuter');
    assert.ok(sigil && ringOuter, `${spec.expected}: sculpted focus must contain animated "sigil" and "ringOuter" children`);
    const idleSnap = [
      sigil.position.y, sigil.position.z, sigil.rotation.y, sigil.rotation.z, sigil.scale.x,
      ringOuter.rotation.x, ringOuter.rotation.y, ringOuter.rotation.z,
      focusMount.scale.x,
    ];

    // Active caster channel (`PF_USING`) at the same timestamp reuses cached group and drives updateOffhandAnim response
    renderStep({ flags: PF_GROUND | PF_USING, guard: 0 }, { held: spec.held, armor: spec.armor }, 0);
    assert.equal(
      focusMount.getObjectByName(spec.expected),
      focusGroup,
      `${spec.expected}: cached focus group must be reused across idle -> channel`,
    );
    const chanSnap = [
      sigil.position.y, sigil.position.z, sigil.rotation.y, sigil.rotation.z, sigil.scale.x,
      ringOuter.rotation.x, ringOuter.rotation.y, ringOuter.rotation.z,
      focusMount.scale.x,
    ];
    let channelPoseDelta = 0;
    for (let i = 0; i < idleSnap.length; i++) {
      channelPoseDelta = Math.max(channelPoseDelta, Math.abs(chanSnap[i] - idleSnap[i]));
    }
    assert.ok(
      channelPoseDelta > 0.05,
      `${spec.expected}: caster channel must visibly articulate focus via updateOffhandAnim (delta=${channelPoseDelta.toFixed(4)})`,
    );

    const audit = auditSceneGraphHardCraft(renderer.group, `offhand_focus_${spec.expected}`);
    assert.ok(audit.maxPlayerHdr <= 1.8001, `${spec.expected}: focus HDR must stay <= 1.80 (got ${audit.maxPlayerHdr.toFixed(4)})`);
    prevWristGroup = focusGroup;
  }

  // --- 6c. Bow Draw hides wristL offhand & mounts ranger_quiver cleanly on upper back ---
  const bowRig = renderStep(
    { flags: PF_GROUND | PF_USING, bowDraw: 1 },
    { held: 'lunar_longbow', armor: HERO_SETS.skydancer, wings: 'solar_cairn_wings' },
  );
  const bowChest = getJoint(bowRig, 'chest');
  const bowBuckler = getJoint(bowRig, 'parryBuckler');
  const bowFocus = getJoint(bowRig, 'offhandFocusMount');
  const backMount = getJoint(bowRig, 'backGearMount');
  const hipMount = getJoint(bowRig, 'hipGearMount');
  const leftWeaponMount = getJoint(bowRig, 'leftWeaponMount');
  const bootR = getJoint(bowRig, 'bootR');
  const bootL = getJoint(bowRig, 'bootL');

  assert.equal(bowBuckler.visible, false, 'bow draw must hide wristL parryBuckler');
  assert.equal(bowFocus.visible, false, 'bow draw must hide wristL offhandFocusMount');
  assert.equal(prevWristGroup?.userData.offhandDisposed, true, 'swapping to bow must dispose previous wristL focus');
  assert.equal(isDescendantOf(backMount, bowChest), true, 'backGearMount must be mounted on chest');
  assert.equal(backMount.visible, true, 'bow draw must show backGearMount with ranger_quiver');
  assert.equal(hipMount.visible, false, 'bow draw must keep hipGearMount hidden');

  const quiverGroup = backMount.getObjectByName('ranger_quiver');
  assert.ok(quiverGroup, 'bow draw must mount sculpted "ranger_quiver" under backGearMount');

  const invBowRoot = bowRig.matrixWorld.clone().invert();
  const quiverLocal = backMount.getWorldPosition(new THREE.Vector3()).applyMatrix4(invBowRoot);
  const chestLocalBow = bowChest.getWorldPosition(new THREE.Vector3()).applyMatrix4(invBowRoot);
  const bowLeftMountLocal = leftWeaponMount.getWorldPosition(new THREE.Vector3()).applyMatrix4(invBowRoot);
  assert.ok(
    quiverLocal.z < chestLocalBow.z - 0.12,
    `ranger_quiver must sit cleanly behind chest armor (quiverZ=${quiverLocal.z.toFixed(3)}, chestZ=${chestLocalBow.z.toFixed(3)})`,
  );
  assert.ok(
    bowLeftMountLocal.z > 0.45,
    `bow leftWeaponMount must remain cleanly extended forward (localZ=${bowLeftMountLocal.z.toFixed(3)})`,
  );
  const minBowFootY = Math.min(measureBootMinY(bootR), measureBootMinY(bootL)) - GROUND_Y;
  assert.ok(
    minBowFootY >= -0.04 && minBowFootY <= 0.05,
    `bow draw with quiver must keep boots grounded (minFootY=${minBowFootY.toFixed(4)})`,
  );
  auditSceneGraphHardCraft(renderer.group, 'offhand_bow_quiver');

  // --- 6d. Greatsword sovereign_scabbard on back (no wings) -> hip shift (with wings) & clean dispose() ---
  renderStep({ flags: PF_GROUND, guard: 0 }, { held: 'eclipse_cleaver', armor: HERO_SETS.crucible, wings: '' });
  assert.equal(quiverGroup.userData.offhandDisposed, true, 'swapping from bow to greatsword must dispose ranger_quiver');
  assert.equal(quiverGroup.parent, null, 'disposed ranger_quiver must be detached');

  const scabbardGroup = backMount.getObjectByName('sovereign_scabbard');
  assert.ok(scabbardGroup, 'greatsword without wings must mount "sovereign_scabbard" on backGearMount');
  assert.equal(backMount.visible, true, 'backGearMount must be visible for greatsword without wings');
  assert.equal(hipMount.visible, false, 'hipGearMount must stay hidden when wings are absent');

  // Equipping wings reparents cached sovereign_scabbard to hipGearMount (zero rebuild, zero wing overlap)
  renderStep(
    { flags: PF_GROUND, guard: 0 },
    { held: 'eclipse_cleaver', armor: HERO_SETS.crucible, wings: 'solar_cairn_wings' },
  );
  assert.equal(backMount.visible, false, 'backGearMount must hide sovereign_scabbard when wings are equipped');
  assert.equal(hipMount.visible, true, 'hipGearMount must carry sovereign_scabbard clear of wings');
  assert.equal(
    hipMount.getObjectByName('sovereign_scabbard'),
    scabbardGroup,
    'wing toggle must reparent cached sovereign_scabbard without rebuilding',
  );

  // Also grab the cached greatsword parry shield before full disposal
  renderStep(
    { flags: PF_GROUND, guard: 1 },
    { held: 'eclipse_cleaver', armor: HERO_SETS.crucible, wings: 'solar_cairn_wings' },
  );
  const finalShield = bowBuckler.getObjectByName('eclipse_rift_ward');
  assert.ok(finalShield, 'crucible greatsword parry-guard must mount tier-matched "eclipse_rift_ward"');
  auditSceneGraphHardCraft(renderer.group, 'offhand_greatsword_scabbard_and_ward');

  // Full PlayerRender.dispose() must cleanly dispose both active wrist & back offhand groups
  renderer.dispose();
  assert.equal(scabbardGroup.userData.offhandDisposed, true, 'PlayerRender.dispose() must dispose active back-gear model');
  assert.equal(scabbardGroup.parent, null, 'PlayerRender.dispose() must detach active back-gear model');
  assert.equal(finalShield.userData.offhandDisposed, true, 'PlayerRender.dispose() must dispose active wrist offhand model');
  assert.equal(finalShield.parent, null, 'PlayerRender.dispose() must detach active wrist offhand model');
  assert.doesNotThrow(() => renderer.dispose(), 'double PlayerRender.dispose() must remain idempotent');

  t.diagnostic('verified 6 tiered shields + 4 arcane focuses + ranger_quiver + sovereign_scabbard + clean swap & dispose');
  disposeItems();
});
