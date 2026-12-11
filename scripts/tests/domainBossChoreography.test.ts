// Milestone B7: Unit tests for all 5 Domain Boss Views
// (MoonswordView, TempestView, SolarView, FrostView, VoidView):
// 1. Hard Craft Audit (zero BoxGeometry, zero AdditiveBlending, HDR <= 1.8, full multi-joint hierarchy)
// 2. Stagger-Break / Posture-Broken Kneel Articulation (trackedPos.stagger, atkState = 6, setStagger(1))
// 3. Cinematic 3-Phase Phase-2 Awakening Roar Choreography (atkState = 4: crouch -> roar -> settle)
// 4. Live World-Space WeaponTrailRibbon, hide(), & idempotent dispose()
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MoonswordView } from '../../src/render/moonswordView';
import { TempestView } from '../../src/render/tempestView';
import { SolarView } from '../../src/render/solarView';
import { FrostView } from '../../src/render/frostView';
import { VoidView } from '../../src/render/voidView';

const HDR_LIMIT = 1.801;

interface DomainBossViewLike {
  readonly group: THREE.Group;
  readonly active: boolean;
  readonly mobId: number;
  readonly phase: number;
  readonly atkState: number;
  sync(
    active: boolean,
    mobId: number,
    phase: number,
    atkState: number,
    x: number,
    y: number,
    z: number,
    yaw: number,
    hp: number,
    maxHp: number,
  ): void;
  update(
    dt: number,
    time: number,
    trackedPos?: { x: number; y: number; z: number; yaw: number; stagger?: number } | null,
  ): void;
  setStagger(amount: number): void;
  hide(): void;
  dispose(): void;
}

interface BossSpec {
  name: string;
  mobId: number;
  maxHp: number;
  swingAtk: number;
  Ctor: new (scene: THREE.Scene) => DomainBossViewLike;
}

const BOSS_SPECS: readonly BossSpec[] = [
  { name: 'MoonswordView', mobId: 701, maxHp: 6000, swingAtk: 2, Ctor: MoonswordView },
  { name: 'TempestView', mobId: 702, maxHp: 6800, swingAtk: 2, Ctor: TempestView },
  { name: 'SolarView', mobId: 703, maxHp: 7200, swingAtk: 1, Ctor: SolarView },
  { name: 'FrostView', mobId: 704, maxHp: 7400, swingAtk: 2, Ctor: FrostView },
  { name: 'VoidView', mobId: 705, maxHp: 12000, swingAtk: 2, Ctor: VoidView },
];

const REQUIRED_JOINTS = [
  'pelvis', 'spine', 'chest', 'neck', 'head',
  'shoulderL', 'elbowL', 'wristL',
  'shoulderR', 'elbowR', 'wristR', 'weaponMount',
  'hipL', 'kneeL', 'ankleL',
  'hipR', 'kneeR', 'ankleR',
  'cape1', 'cape2', 'cape3',
  'staggerFractureHalo',
] as const;

function forEachMaterial(root: THREE.Object3D, fn: (mat: THREE.Material, obj: THREE.Object3D) => void): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
      const m = obj.material;
      if (Array.isArray(m)) {
        for (const item of m) fn(item, obj);
      } else if (m) {
        fn(m, obj);
      }
    }
  });
}

function getTrailMesh(scene: THREE.Scene, view: DomainBossViewLike, bossName: string): THREE.Mesh {
  const trail = scene.children.find((c) => c !== view.group);
  assert.ok(trail instanceof THREE.Mesh, `${bossName}: expected world-space WeaponTrailRibbon mesh in scene`);
  return trail;
}

function assertCleanHdrAndBlending(
  view: DomainBossViewLike,
  trailMesh: THREE.Mesh,
  bossName: string,
  context: string,
): void {
  let maxRgb = 0;

  forEachMaterial(view.group, (mat, obj) => {
    assert.notEqual(
      mat.blending,
      THREE.AdditiveBlending,
      `${bossName} (${context}): material on "${obj.name || obj.type}" must never use AdditiveBlending`,
    );
    if (mat instanceof THREE.MeshBasicMaterial && mat.toneMapped === false) {
      const c = mat.color;
      assert.ok(
        Number.isFinite(c.r) && Number.isFinite(c.g) && Number.isFinite(c.b),
        `${bossName} (${context}): non-finite HDR color on "${obj.name || obj.type}"`,
      );
      maxRgb = Math.max(maxRgb, c.r, c.g, c.b);
      assert.ok(
        c.r <= HDR_LIMIT && c.g <= HDR_LIMIT && c.b <= HDR_LIMIT,
        `${bossName} (${context}): HDR MeshBasicMaterial on "${obj.name || obj.type}" exceeds 1.8 (rgb=${c.r.toFixed(3)},${c.g.toFixed(3)},${c.b.toFixed(3)})`,
      );
    }
  });

  // Audit WeaponTrailRibbon blending & ShaderMaterial uCoreColor / uRimColor uniforms
  const trailMat = trailMesh.material;
  assert.ok(trailMat instanceof THREE.ShaderMaterial, `${bossName} (${context}): trail must use ShaderMaterial`);
  assert.notEqual(
    trailMat.blending,
    THREE.AdditiveBlending,
    `${bossName} (${context}): WeaponTrailRibbon must never use AdditiveBlending`,
  );
  for (const key of ['uCoreColor', 'uRimColor'] as const) {
    const uniform = trailMat.uniforms[key];
    assert.ok(uniform && uniform.value instanceof THREE.Color, `${bossName} (${context}): trail missing ${key} uniform`);
    const c = uniform.value as THREE.Color;
    assert.ok(
      Number.isFinite(c.r) && Number.isFinite(c.g) && Number.isFinite(c.b),
      `${bossName} (${context}): non-finite trail ${key}`,
    );
    assert.ok(
      c.r <= HDR_LIMIT && c.g <= HDR_LIMIT && c.b <= HDR_LIMIT,
      `${bossName} (${context}): WeaponTrailRibbon ${key} exceeds 1.8 (rgb=${c.r.toFixed(3)},${c.g.toFixed(3)},${c.b.toFixed(3)})`,
    );
  }

  assert.ok(maxRgb <= HDR_LIMIT, `${bossName} (${context}): max HDR channel ${maxRgb.toFixed(3)} exceeds 1.8`);
}

function assertStaggerHaloHealthy(halo: THREE.Object3D, bossName: string, context: string): void {
  assert.equal(halo.visible, true, `${bossName} (${context}): staggerFractureHalo must be visible during stagger`);
  let haloMeshes = 0;
  forEachMaterial(halo, (mat, obj) => {
    haloMeshes++;
    assert.equal(
      mat.blending,
      THREE.NormalBlending,
      `${bossName} (${context}): staggerFractureHalo material on "${obj.name || obj.type}" must use NormalBlending`,
    );
    if (mat instanceof THREE.MeshBasicMaterial && mat.toneMapped === false) {
      const c = mat.color;
      assert.ok(
        c.r <= HDR_LIMIT && c.g <= HDR_LIMIT && c.b <= HDR_LIMIT,
        `${bossName} (${context}): staggerFractureHalo HDR exceeds 1.8 (rgb=${c.r.toFixed(3)},${c.g.toFixed(3)},${c.b.toFixed(3)})`,
      );
    }
  });
  assert.ok(haloMeshes > 0, `${bossName} (${context}): staggerFractureHalo must contain rendered mesh geometry`);
}

/**
 * Advances an active swing until the world-space WeaponTrailRibbon becomes visible with populated drawRange.
 * Returns the updated simulation time.
 */
function advanceUntilTrailActive(
  view: DomainBossViewLike,
  trailMesh: THREE.Mesh,
  startTime: number,
  bossName: string,
  atkState: number,
): number {
  let t = startTime;
  const dt = 0.025;
  let becameActive = false;
  for (let i = 0; i < 40; i++) {
    t += dt;
    view.update(dt, t);
    if (trailMesh.visible && trailMesh.geometry.drawRange.count > 0) {
      // Step 2 more ticks so multiple ribbon cross-sections populate cleanly
      for (let extra = 0; extra < 2; extra++) {
        t += dt;
        view.update(dt, t);
      }
      if (trailMesh.visible && trailMesh.geometry.drawRange.count > 0) {
        becameActive = true;
        break;
      }
    }
  }
  assert.equal(
    becameActive,
    true,
    `${bossName}: WeaponTrailRibbon must become visible with drawRange.count > 0 during atkState = ${atkState}`,
  );
  return t;
}

for (const spec of BOSS_SPECS) {
  test(`${spec.name}: Hard Craft Audit (zero BoxGeometry, zero AdditiveBlending, HDR <= 1.8 across all states, full multi-joint rig)`, () => {
    const scene = new THREE.Scene();
    const view = new spec.Ctor(scene);
    const trailMesh = getTrailMesh(scene, view, spec.name);

    // 1. Zero BoxGeometry + finite vertices everywhere
    let boxCount = 0;
    let meshCount = 0;
    view.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        meshCount++;
        if (obj.geometry instanceof THREE.BoxGeometry) boxCount++;
        const pos = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
        assert.ok(pos && pos.count > 0, `${spec.name}: mesh "${obj.name || obj.type}" must have position vertices`);
        for (let i = 0; i < pos.count; i++) {
          assert.ok(
            Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)),
            `${spec.name}: non-finite vertex coordinate on "${obj.name || obj.type}"`,
          );
        }
      }
    });
    assert.equal(boxCount, 0, `${spec.name}: must contain ZERO THREE.BoxGeometry meshes`);
    assert.ok(meshCount >= 35, `${spec.name}: expected sculpted high-detail rig (got ${meshCount} meshes)`);

    // 2. Complete multi-joint skeletal hierarchy + staggerFractureHalo
    for (const jointName of REQUIRED_JOINTS) {
      assert.ok(
        view.group.getObjectByName(jointName),
        `${spec.name}: missing required skeletal joint/node "${jointName}"`,
      );
    }

    let t = 0;

    // 3. Audit HDR <= 1.8 & zero AdditiveBlending in Phase-1 Idle
    view.sync(true, spec.mobId, 1, 0, 0, 0, 0, 0, spec.maxHp, spec.maxHp);
    for (let i = 0; i < 16; i++) {
      t += 0.05;
      view.update(0.05, t);
    }
    assertCleanHdrAndBlending(view, trailMesh, spec.name, 'Phase-1 Idle');

    // 4. Audit HDR <= 1.8 & zero AdditiveBlending in Phase-1 Active Swing
    view.sync(true, spec.mobId, 1, spec.swingAtk, 0, 0, 0, 0, spec.maxHp, spec.maxHp);
    t = advanceUntilTrailActive(view, trailMesh, t, spec.name, spec.swingAtk);
    assertCleanHdrAndBlending(view, trailMesh, spec.name, `Phase-1 Active Swing atkState=${spec.swingAtk}`);

    // 5. Audit HDR <= 1.8 & zero AdditiveBlending across Phase-2 Awakening Roar (crouch, peak roar, settle)
    view.sync(true, spec.mobId, 2, 4, 0, 0, 0, 0, spec.maxHp * 0.45, spec.maxHp);
    for (let i = 0; i < 8; i++) {
      t += 0.025;
      view.update(0.025, t);
    }
    assertCleanHdrAndBlending(view, trailMesh, spec.name, 'Phase-2 Roar Crouch (0.20s)');

    for (let i = 0; i < 14; i++) {
      t += 0.025;
      view.update(0.025, t);
    }
    assertCleanHdrAndBlending(view, trailMesh, spec.name, 'Phase-2 Roar Peak (0.55s)');

    for (let i = 0; i < 29; i++) {
      t += 0.05;
      view.update(0.05, t);
    }
    assertCleanHdrAndBlending(view, trailMesh, spec.name, 'Phase-2 Roar Settle (2.00s)');

    // 6. Audit HDR <= 1.8 & zero AdditiveBlending in Stagger-Break Kneel
    view.sync(true, spec.mobId, 2, 6, 0, 0, 0, 0, spec.maxHp * 0.35, spec.maxHp);
    for (let i = 0; i < 16; i++) {
      t += 0.05;
      view.update(0.05, t, { x: 0, y: 0, z: 0, yaw: 0, stagger: 1 });
    }
    assertCleanHdrAndBlending(view, trailMesh, spec.name, 'Stagger-Break Kneel');

    view.dispose();
    assert.equal(scene.children.length, 0);
  });

  test(`${spec.name}: Stagger-Break Kneel via trackedPos.stagger, atkState = 6, and setStagger(1)`, () => {
    const scene = new THREE.Scene();
    const view = new spec.Ctor(scene);
    const trailMesh = getTrailMesh(scene, view, spec.name);

    const pelvis = view.group.getObjectByName('pelvis')!;
    const spine = view.group.getObjectByName('spine')!;
    const chest = view.group.getObjectByName('chest')!;
    const kneeL = view.group.getObjectByName('kneeL')!;
    const kneeR = view.group.getObjectByName('kneeR')!;
    const staggerHalo = view.group.getObjectByName('staggerFractureHalo')!;

    // Settle in Phase-1 idle to establish baseline posture
    view.sync(true, spec.mobId, 1, 0, 0, 0, 0, 0, spec.maxHp, spec.maxHp);
    let t = 0;
    for (let i = 0; i < 20; i++) {
      t += 0.05;
      view.update(0.05, t);
    }
    const idlePelvisY = pelvis.position.y;
    const idleSpineRx = spine.rotation.x;
    const idleChestRx = chest.rotation.x;
    assert.equal(staggerHalo.visible, false, `${spec.name}: staggerFractureHalo must start hidden in idle`);

    const assertStaggerPosture = (label: string): void => {
      const staggerPelvisY = pelvis.position.y;
      const staggerHunch = spine.rotation.x + chest.rotation.x;
      const idleHunch = idleSpineRx + idleChestRx;

      assert.ok(
        staggerPelvisY < idlePelvisY - 0.30,
        `${spec.name} (${label}): pelvis must drop >= 0.30 in stagger kneel (idle=${idlePelvisY.toFixed(3)}, stagger=${staggerPelvisY.toFixed(3)})`,
      );
      assert.ok(
        staggerHunch > idleHunch + 0.35,
        `${spec.name} (${label}): spine+chest must hunch forward >= 0.35 rad (idle=${idleHunch.toFixed(3)}, stagger=${staggerHunch.toFixed(3)})`,
      );
      assert.ok(
        kneeL.rotation.x > 1.0 && kneeR.rotation.x > 1.0,
        `${spec.name} (${label}): both knees must bend deeply > 1.0 rad (kneeL=${kneeL.rotation.x.toFixed(3)}, kneeR=${kneeR.rotation.x.toFixed(3)})`,
      );
      assertStaggerHaloHealthy(staggerHalo, spec.name, label);

      // World-space floor-clearance & grounding assertions during stagger-break kneel (boss rooted at y = 0)
      view.group.updateMatrixWorld(true);
      const bodyBox = new THREE.Box3().setFromObject(view.group);
      const ankleLBox = new THREE.Box3().setFromObject(view.group.getObjectByName('ankleL')!);
      const kneeRBox = new THREE.Box3().setFromObject(view.group.getObjectByName('kneeR')!);
      const weaponBox = new THREE.Box3().setFromObject(view.group.getObjectByName('weaponMount')!);
      const haloBox = new THREE.Box3().setFromObject(staggerHalo);
      assert.ok(
        bodyBox.min.y >= -0.05,
        `${spec.name} (${label}): full boss minY must stay grounded >= -0.05 during kneel (got ${bodyBox.min.y.toFixed(3)})`,
      );
      assert.ok(
        ankleLBox.min.y >= -0.05 && kneeRBox.min.y >= -0.05,
        `${spec.name} (${label}): planted left foot & kneeling right knee must not sink below -0.05 (ankleL=${ankleLBox.min.y.toFixed(3)}, kneeR=${kneeRBox.min.y.toFixed(3)})`,
      );
      assert.ok(
        weaponBox.min.y >= -0.02,
        `${spec.name} (${label}): weapon must stay above arena floor >= -0.02 during kneel (got ${weaponBox.min.y.toFixed(3)})`,
      );
      assert.ok(
        haloBox.min.y >= 0.02,
        `${spec.name} (${label}): staggerFractureHalo must stay clear above arena floor >= 0.02 during kneel (got ${haloBox.min.y.toFixed(3)})`,
      );

      assert.equal(
        trailMesh.visible,
        false,
        `${spec.name} (${label}): WeaponTrailRibbon must stop emitting and hide during stagger`,
      );
      assert.equal(
        trailMesh.geometry.drawRange.count,
        0,
        `${spec.name} (${label}): WeaponTrailRibbon drawRange.count must reach 0 during stagger`,
      );
      assertCleanHdrAndBlending(view, trailMesh, spec.name, label);
    };

    // Path A: Active swing -> interrupted by update(..., { x, y, z, yaw, stagger: 1 })
    view.sync(true, spec.mobId, 1, spec.swingAtk, 0, 0, 0, 0, spec.maxHp, spec.maxHp);
    t = advanceUntilTrailActive(view, trailMesh, t, spec.name, spec.swingAtk);

    for (let i = 0; i < 18; i++) {
      t += 0.05;
      view.update(0.05, t, { x: 0, y: 0, z: 0, yaw: 0, stagger: 1 });
    }
    assertStaggerPosture('trackedPos.stagger = 1');

    // Recover back to idle -> staggerFractureHalo hides cleanly
    view.sync(true, spec.mobId, 1, 0, 0, 0, 0, 0, spec.maxHp, spec.maxHp);
    for (let i = 0; i < 18; i++) {
      t += 0.05;
      view.update(0.05, t, { x: 0, y: 0, z: 0, yaw: 0, stagger: 0 });
    }
    assert.equal(
      staggerHalo.visible,
      false,
      `${spec.name}: staggerFractureHalo must hide cleanly when returning to idle from trackedPos.stagger`,
    );

    // Path B: atkState = 6 (Stagger-Break Kneel combat state)
    view.sync(true, spec.mobId, 1, 6, 0, 0, 0, 0, spec.maxHp * 0.6, spec.maxHp);
    for (let i = 0; i < 18; i++) {
      t += 0.05;
      view.update(0.05, t);
    }
    assertStaggerPosture('atkState = 6');

    // Return to atkState = 0 -> staggerFractureHalo hides cleanly
    view.sync(true, spec.mobId, 1, 0, 0, 0, 0, 0, spec.maxHp * 0.6, spec.maxHp);
    for (let i = 0; i < 18; i++) {
      t += 0.05;
      view.update(0.05, t);
    }
    assert.equal(
      staggerHalo.visible,
      false,
      `${spec.name}: staggerFractureHalo must hide cleanly when leaving atkState = 6`,
    );

    // Path C: setStagger(1) / setStagger(0)
    view.setStagger(1);
    for (let i = 0; i < 18; i++) {
      t += 0.05;
      view.update(0.05, t);
    }
    assertStaggerPosture('setStagger(1)');

    view.setStagger(0);
    for (let i = 0; i < 18; i++) {
      t += 0.05;
      view.update(0.05, t);
    }
    assert.equal(
      staggerHalo.visible,
      false,
      `${spec.name}: staggerFractureHalo must hide cleanly after setStagger(0)`,
    );

    view.dispose();
    assert.equal(scene.children.length, 0);
  });

  test(`${spec.name}: Cinematic 3-Phase Phase-2 Awakening Roar Choreography (atkState = 4)`, () => {
    const scene = new THREE.Scene();
    const view = new spec.Ctor(scene);
    const trailMesh = getTrailMesh(scene, view, spec.name);

    const pelvis = view.group.getObjectByName('pelvis')!;
    const rig = pelvis.parent as THREE.Group;
    const spine = view.group.getObjectByName('spine')!;
    const chest = view.group.getObjectByName('chest')!;
    const head = view.group.getObjectByName('head')!;
    assert.ok(rig instanceof THREE.Group, `${spec.name}: pelvis.parent must be the articulated rig group`);

    // Baseline Phase-1 idle stance
    view.sync(true, spec.mobId, 1, 0, 0, 0, 0, 0, spec.maxHp, spec.maxHp);
    let t = 0;
    for (let i = 0; i < 20; i++) {
      t += 0.05;
      view.update(0.05, t);
    }
    const idlePelvisY = pelvis.position.y;
    const idleRigY = rig.position.y;

    // Trigger Phase-2 Awakening Roar (atkState = 4 resets atkTimer = 0)
    view.sync(true, spec.mobId, 2, 4, 0, 0, 0, 0, spec.maxHp * 0.45, spec.maxHp);

    // Stage 1: Anticipation Crouch (atkTimer ≈ 0.20s)
    for (let i = 0; i < 8; i++) {
      t += 0.025;
      view.update(0.025, t);
    }
    assert.ok(
      pelvis.position.y < idlePelvisY - 0.15,
      `${spec.name}: Awakening Roar anticipation crouch (0.20s) must lower pelvis >= 0.15 (idle=${idlePelvisY.toFixed(3)}, crouch=${pelvis.position.y.toFixed(3)})`,
    );
    assert.ok(
      spine.rotation.x > 0.08,
      `${spec.name}: Awakening Roar anticipation crouch (0.20s) must coil spine forward > 0.08 rad (got ${spine.rotation.x.toFixed(3)})`,
    );
    assertCleanHdrAndBlending(view, trailMesh, spec.name, 'Roar Stage 1 Crouch');

    // Stage 2: Explosive Skyward Roar (atkTimer ≈ 0.55s)
    for (let i = 0; i < 14; i++) {
      t += 0.025;
      view.update(0.025, t);
    }
    const roarRigY = rig.position.y;
    assert.ok(
      roarRigY > idleRigY + 0.85,
      `${spec.name}: Explosive Skyward Roar (0.55s) must elevate rig.position.y > idle + 0.85 (idle=${idleRigY.toFixed(3)}, roar=${roarRigY.toFixed(3)})`,
    );
    assert.ok(
      chest.rotation.x < -0.15,
      `${spec.name}: Explosive Skyward Roar (0.55s) must arch chest skyward < -0.15 rad (got ${chest.rotation.x.toFixed(3)})`,
    );
    assert.ok(
      head.rotation.x < -0.22,
      `${spec.name}: Explosive Skyward Roar (0.55s) must tilt head skyward < -0.22 rad (got ${head.rotation.x.toFixed(3)})`,
    );
    assertCleanHdrAndBlending(view, trailMesh, spec.name, 'Roar Stage 2 Peak');

    // Stage 3: Weighted Drop into Phase-2 Stance (atkTimer ≈ 2.00s)
    for (let i = 0; i < 29; i++) {
      t += 0.05;
      view.update(0.05, t);
    }
    const settleRigY = rig.position.y;
    assert.ok(
      settleRigY < roarRigY - 0.35,
      `${spec.name}: Weighted Drop (2.00s) must settle markedly below roar peak (roar=${roarRigY.toFixed(3)}, settle=${settleRigY.toFixed(3)})`,
    );
    assertCleanHdrAndBlending(view, trailMesh, spec.name, 'Roar Stage 3 Settle');

    view.dispose();
    assert.equal(scene.children.length, 0);
  });

  test(`${spec.name}: Live WeaponTrailRibbon, hide(), and idempotent dispose()`, () => {
    const scene = new THREE.Scene();
    const view = new spec.Ctor(scene);
    const trailMesh = getTrailMesh(scene, view, spec.name);

    assert.equal(trailMesh.visible, false, `${spec.name}: WeaponTrailRibbon must start hidden`);
    assert.equal(trailMesh.geometry.drawRange.count, 0, `${spec.name}: WeaponTrailRibbon drawRange starts at 0`);

    // Activate boss in idle then enter active swing
    let t = 0;
    view.sync(true, spec.mobId, 1, 0, 4, 12, -6, 0.35, spec.maxHp, spec.maxHp);
    for (let i = 0; i < 6; i++) {
      t += 0.04;
      view.update(0.04, t);
    }

    view.sync(true, spec.mobId, 1, spec.swingAtk, 4, 12, -6, 0.35, spec.maxHp, spec.maxHp);
    t = advanceUntilTrailActive(view, trailMesh, t, spec.name, spec.swingAtk);

    assert.equal(trailMesh.visible, true, `${spec.name}: trail must be visible during active swing`);
    const drawCount = trailMesh.geometry.drawRange.count;
    assert.ok(drawCount > 0, `${spec.name}: trail drawRange.count must be > 0 during active swing`);

    // Verify world-space ribbon vertex positions are finite & non-degenerate
    const posAttr = trailMesh.geometry.attributes.position as THREE.BufferAttribute;
    assert.ok(posAttr, `${spec.name}: trail geometry must have position attribute`);
    const activeVerts = Math.min(posAttr.count, Math.floor(drawCount / 6) * 2 + 2);
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < activeVerts; i++) {
      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i);
      const vz = posAttr.getZ(i);
      assert.ok(
        Number.isFinite(vx) && Number.isFinite(vy) && Number.isFinite(vz),
        `${spec.name}: trail vertex ${i} must have finite world position`,
      );
      minX = Math.min(minX, vx); maxX = Math.max(maxX, vx);
      minY = Math.min(minY, vy); maxY = Math.max(maxY, vy);
      minZ = Math.min(minZ, vz); maxZ = Math.max(maxZ, vz);
    }
    const span = Math.hypot(maxX - minX, maxY - minY, maxZ - minZ);
    assert.ok(span > 0.5, `${spec.name}: active weapon trail ribbon must span real world distance (got ${span.toFixed(3)})`);
    assertCleanHdrAndBlending(view, trailMesh, spec.name, 'Active Trail Ribbon');

    // hide() cleanly hides boss group and clears trail ribbon
    view.hide();
    assert.equal(view.active, false, `${spec.name}: hide() must set active = false`);
    assert.equal(view.group.visible, false, `${spec.name}: hide() must hide view.group`);
    assert.equal(trailMesh.visible, false, `${spec.name}: hide() must hide WeaponTrailRibbon`);
    assert.equal(trailMesh.geometry.drawRange.count, 0, `${spec.name}: hide() must reset trail drawRange.count to 0`);

    // dispose() removes ALL meshes from scene and is strictly idempotent
    view.dispose();
    assert.equal(scene.children.length, 0, `${spec.name}: dispose() must remove all meshes from scene`);
    view.dispose();
    assert.equal(scene.children.length, 0, `${spec.name}: second dispose() must be a safe no-op`);
    view.update(0.05, (t += 0.05));
    assert.equal(scene.children.length, 0, `${spec.name}: update() after dispose() must not re-add objects`);
  });
}
