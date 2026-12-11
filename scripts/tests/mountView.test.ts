// Comprehensive sculpted geometry, NormalBlending/HDR-clamp audit, and multi-joint kinematics tests for `MountView`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { MountView, type MountKey } from '../../src/render/mountView';

const ALL_MOUNTS: readonly MountKey[] = ['ash_hound_whistle', 'cloud_strider_bridle', 'astral_hoverboard'];

function countTriangles(root: THREE.Object3D): number {
  let tris = 0;
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      const geo = obj.geometry as THREE.BufferGeometry;
      if (geo.index) {
        tris += geo.index.count / 3;
      } else if (geo.attributes.position) {
        tris += geo.attributes.position.count / 3;
      }
    }
  });
  return Math.round(tris);
}

function collectMaterials(root: THREE.Object3D): THREE.Material[] {
  const seen = new Set<THREE.Material>();
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) seen.add(m);
    }
  });
  return [...seen];
}

function assertAllMatricesFinite(root: THREE.Object3D, label: string): void {
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    for (const v of [obj.position.x, obj.position.y, obj.position.z, obj.rotation.x, obj.rotation.y, obj.rotation.z, obj.scale.x, obj.scale.y, obj.scale.z]) {
      assert.equal(Number.isFinite(v), true, `${label}: non-finite transform on "${obj.name || obj.type}"`);
    }
    for (let i = 0; i < 16; i++) {
      assert.equal(Number.isFinite(obj.matrixWorld.elements[i]), true, `${label}: non-finite matrixWorld[${i}] on "${obj.name || obj.type}"`);
    }
  });
}

function assertMaterialsClampedAndNormalBlending(root: THREE.Object3D, label: string): void {
  const mats = collectMaterials(root);
  assert.ok(mats.length > 0, `${label}: expected materials`);
  for (const m of mats) {
    assert.equal(
      m.blending,
      THREE.NormalBlending,
      `${label}: material must use NormalBlending (got blending=${m.blending})`,
    );
    if ('color' in m && m.color instanceof THREE.Color) {
      const { r, g, b } = m.color;
      assert.ok(
        r <= 1.85 && g <= 1.85 && b <= 1.85 && r >= 0 && g >= 0 && b >= 0,
        `${label}: HDR channel out of [0, 1.85] (r=${r.toFixed(3)}, g=${g.toFixed(3)}, b=${b.toFixed(3)})`,
      );
    }
  }
}

test('MountView source and runtime audit: zero BoxGeometry, zero AdditiveBlending, rich sculpted triangle counts (>= 800/mount)', (t) => {
  const srcPath = path.resolve(process.cwd(), 'src/render/mountView.ts');
  const src = fs.readFileSync(srcPath, 'utf8');
  assert.equal(/BoxGeometry/.test(src), false, 'src/render/mountView.ts must contain ZERO BoxGeometry');
  assert.equal(/AdditiveBlending/.test(src), false, 'src/render/mountView.ts must contain ZERO AdditiveBlending');

  const scene = new THREE.Scene();
  const mount = new MountView(scene);

  // Runtime geometry audit: zero BoxGeometry instances
  let meshCount = 0;
  mount.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      meshCount++;
      assert.equal(
        obj.geometry instanceof THREE.BoxGeometry || obj.geometry.type === 'BoxGeometry',
        false,
        `Mesh "${obj.name}" uses forbidden BoxGeometry`,
      );
    }
  });
  assert.ok(meshCount >= 80, `expected rich multi-part sculpted mounts (got ${meshCount} meshes)`);

  // Triangle count audit per mount (>= 800 triangles each)
  const triCounts: Record<string, number> = {};
  for (const key of ALL_MOUNTS) {
    const sub = mount.group.getObjectByName(key);
    assert.ok(sub, `missing mount sub-group "${key}"`);
    const tris = countTriangles(sub);
    triCounts[key] = tris;
    assert.ok(tris >= 800, `mount "${key}" must have >= 800 triangles (got ${tris})`);
  }

  // Constructor material audit
  assertMaterialsClampedAndNormalBlending(mount.group, 'constructor');
  const mats = collectMaterials(mount.group);
  let maxInitHdr = 0;
  for (const m of mats) {
    if ('color' in m && m.color instanceof THREE.Color) {
      maxInitHdr = Math.max(maxInitHdr, m.color.r, m.color.g, m.color.b);
    }
  }
  t.diagnostic(`triangles: ${JSON.stringify(triCounts)}, meshes: ${meshCount}, uniqueMaterials: ${mats.length}, maxInitHDR: ${maxInitHdr.toFixed(4)}`);

  mount.dispose();
  assert.equal(scene.children.includes(mount.group), false, 'mount.group removed on dispose');
});

test('MountView HDR clamp (<= 1.85), NormalBlending, and finite transforms hold across idle, trot, gallop, sprint, midair, and landing for all 3 mounts', (ctx) => {
  const scene = new THREE.Scene();
  const mount = new MountView(scene);

  const states: Array<{
    name: string;
    vx: number;
    vy: number;
    vz: number;
    onGround: boolean;
    yawStep: number;
    steps: number;
  }> = [
    { name: 'idle', vx: 0, vy: 0, vz: 0, onGround: true, yawStep: 0, steps: 6 },
    { name: 'trot', vx: 0, vy: 0, vz: -3.2, onGround: true, yawStep: 0.05, steps: 8 },
    { name: 'gallop', vx: 0, vy: 0, vz: -8.5, onGround: true, yawStep: 0.12, steps: 10 },
    { name: 'sprint', vx: 0, vy: 0, vz: -15.0, onGround: true, yawStep: -0.14, steps: 10 },
    { name: 'midair_rise', vx: 0, vy: 5.5, vz: -11.0, onGround: false, yawStep: 0.08, steps: 6 },
    { name: 'midair_fall', vx: 0, vy: -6.5, vz: -11.0, onGround: false, yawStep: -0.08, steps: 6 },
    { name: 'landing', vx: 0, vy: 0, vz: -6.0, onGround: true, yawStep: 0.02, steps: 6 },
  ];

  let t = 0;
  let yaw = 0;
  let peakHdr = 0;
  for (const key of ALL_MOUNTS) {
    for (const st of states) {
      for (let i = 0; i < st.steps; i++) {
        t += 0.04;
        yaw += st.yawStep;
        mount.update(0.04, t, key, i * 0.2, 64, -i * 0.5, yaw, st.vx, st.vy, st.vz, st.onGround, false);
        assertMaterialsClampedAndNormalBlending(mount.group, `${key}:${st.name}[${i}]`);
        for (const m of collectMaterials(mount.group)) {
          if ('color' in m && m.color instanceof THREE.Color) {
            peakHdr = Math.max(peakHdr, m.color.r, m.color.g, m.color.b);
          }
        }
      }
      assertAllMatricesFinite(mount.group, `${key}:${st.name}`);
    }
  }
  assert.ok(peakHdr <= 1.8001, `peak runtime HDR exceeded 1.8 (got ${peakHdr.toFixed(4)})`);
  ctx.diagnostic(`peakRuntimeHDR across all 3 mounts & 7 states: ${peakHdr.toFixed(4)}`);

  mount.dispose();
});

test('Cinder Hound 4-joint articulated legs, trot/gallop/leap/landing squash, and 4-joint velocity-lagged whip tail', () => {
  const scene = new THREE.Scene();
  const mount = new MountView(scene);

  // Verify 4-joint leg hierarchy & 4-segment tail hierarchy exist
  for (const legName of ['legFL', 'legFR', 'legBL', 'legBR']) {
    const hip = mount.group.getObjectByName(legName);
    const thigh = mount.group.getObjectByName(`${legName}_thigh`);
    const knee = mount.group.getObjectByName(`${legName}_knee`);
    const shin = mount.group.getObjectByName(`${legName}_shin`);
    const paw = mount.group.getObjectByName(`${legName}_paw`);
    assert.ok(hip && thigh && knee && shin && paw, `expected full 4-joint chain for ${legName}`);
    assert.equal(thigh.parent, hip);
    assert.equal(knee.parent, thigh);
    assert.equal(shin.parent, knee);
    assert.equal(paw.parent, shin);
  }
  const tail1 = mount.group.getObjectByName('houndTail');
  const tail2 = mount.group.getObjectByName('houndTail2');
  const tail3 = mount.group.getObjectByName('houndTail3');
  const tail4 = mount.group.getObjectByName('houndTail4');
  assert.ok(tail1 && tail2 && tail3 && tail4, 'expected 4-segment whip tail');
  assert.equal(tail2.parent, tail1);
  assert.equal(tail3.parent, tail2);
  assert.equal(tail4.parent, tail3);

  const flHip = mount.group.getObjectByName('legFL')!;
  const flThigh = mount.group.getObjectByName('legFL_thigh')!;
  const flKnee = mount.group.getObjectByName('legFL_knee')!;
  const flShin = mount.group.getObjectByName('legFL_shin')!;
  const flPaw = mount.group.getObjectByName('legFL_paw')!;

  // 1. Coiled athletic idle (non-zero bent knees)
  let t = 0;
  mount.update(0.05, (t += 0.05), 'ash_hound_whistle', 0, 64, 0, 0, 0, 0, 0, true, false);
  assert.ok(Math.abs(flKnee.rotation.x) > 0.15, `idle front knee must be coiled/bent (got ${flKnee.rotation.x.toFixed(3)})`);

  // 2. Trot vs 4-beat gallop articulation across all 4 joints
  const hipSamples: number[] = [];
  const thighSamples: number[] = [];
  const kneeSamples: number[] = [];
  const shinSamples: number[] = [];
  const pawSamples: number[] = [];
  for (let i = 0; i < 20; i++) {
    t += 0.04;
    mount.update(0.04, t, 'ash_hound_whistle', 0, 64, -i * 0.4, 0, 0, 0, -9.5, true, false);
    hipSamples.push(flHip.rotation.x);
    thighSamples.push(flThigh.rotation.x);
    kneeSamples.push(flKnee.rotation.x);
    shinSamples.push(flShin.rotation.x);
    pawSamples.push(flPaw.rotation.x);
  }
  const range = (arr: number[]): number => Math.max(...arr) - Math.min(...arr);
  assert.ok(range(hipSamples) > 0.45, `gallop hip range too small (${range(hipSamples).toFixed(3)})`);
  assert.ok(range(thighSamples) > 0.15, `gallop thigh range too small (${range(thighSamples).toFixed(3)})`);
  assert.ok(range(kneeSamples) > 0.45, `gallop knee range too small (${range(kneeSamples).toFixed(3)})`);
  assert.ok(range(shinSamples) > 0.20, `gallop shin range too small (${range(shinSamples).toFixed(3)})`);
  assert.ok(range(pawSamples) > 0.25, `gallop paw range too small (${range(pawSamples).toFixed(3)})`);

  // 3. Leap takeoff -> fall -> landing squash compression
  for (let i = 0; i < 5; i++) {
    t += 0.04;
    mount.update(0.04, t, 'ash_hound_whistle', 0, 66, -10, 0, 0, 5.0 - i * 2.5, -8.0, false, false);
  }
  const airKnee = flKnee.rotation.x;
  // Touchdown landing frame -> strong knee compression & body drop
  t += 0.04;
  mount.update(0.04, t, 'ash_hound_whistle', 0, 64, -10.3, 0, 0, 0, -2.0, true, false);
  const landKnee = flKnee.rotation.x;
  assert.ok(landKnee < -0.55, `landing squash must compress front knee deeply (got ${landKnee.toFixed(3)}, air=${airKnee.toFixed(3)})`);

  // 4. Velocity-lagged tail whip when turning sharply
  let yaw = 0;
  for (let i = 0; i < 12; i++) {
    t += 0.04;
    yaw += 0.22; // positive left turn
    mount.update(0.04, t, 'ash_hound_whistle', 0, 64, -12, yaw, 0, 0, -8.0, true, false);
  }
  // All 4 tail segments whip opposite the turn direction (negative Y) with cascading amplitude
  assert.ok(tail1.rotation.y < -0.05 && tail4.rotation.y < tail1.rotation.y,
    `4-joint tail must whip opposite turn with cascading lag (t1=${tail1.rotation.y.toFixed(3)}, t4=${tail4.rotation.y.toFixed(3)})`);

  mount.dispose();
});

test('Sky-Strider 2-segment wing articulation, 4-joint digitigrade legs, and Astral Hoverboard 2-segment wake & thrusters', () => {
  const scene = new THREE.Scene();
  const mount = new MountView(scene);

  // Sky-Strider wing outer joints & 4-joint legs
  const wingL = mount.group.getObjectByName('wingL')!;
  const wingOuterL = mount.group.getObjectByName('wingL_outer')!;
  const legL = mount.group.getObjectByName('striderLegL')!;
  const kneeL = mount.group.getObjectByName('striderLegL_knee')!;
  const ankleL = mount.group.getObjectByName('striderLegL_ankle')!;
  const talonL = mount.group.getObjectByName('striderLegL_talon')!;
  assert.ok(wingL && wingOuterL && legL && kneeL && ankleL && talonL, 'Sky-Strider full rig joints exist');

  let t = 0;
  for (let i = 0; i < 6; i++) {
    t += 0.05;
    mount.update(0.05, t, 'cloud_strider_bridle', 0, 64, -i * 0.3, 0, 0, 0, -7.5, true, false);
  }
  const groundOuterY = wingOuterL.rotation.y;

  const outerZSamples: number[] = [];
  for (let i = 0; i < 12; i++) {
    t += 0.04;
    mount.update(0.04, t, 'cloud_strider_bridle', 0, 67, -2 - i * 0.4, 0, 0, 2.0, -9.0, false, false);
    outerZSamples.push(wingOuterL.rotation.z);
  }
  assert.ok(
    wingOuterL.rotation.y < groundOuterY - 0.35,
    `outer pinion must unfold midair (ground=${groundOuterY.toFixed(2)}, air=${wingOuterL.rotation.y.toFixed(2)})`,
  );
  const outerFlapRange = Math.max(...outerZSamples) - Math.min(...outerZSamples);
  assert.ok(outerFlapRange > 0.35, `outer wing pinion must flex dynamically during flaps (range=${outerFlapRange.toFixed(2)})`);

  // Astral Hoverboard wake curvature & sprint thruster elongation
  const wake1 = mount.group.getObjectByName('boardWake')!;
  const wake2 = mount.group.getObjectByName('boardWakeSeg2')!;
  const thrusterL = mount.group.getObjectByName('thrusterL')!;
  assert.ok(wake1 && wake2 && thrusterL, 'Astral Hoverboard wake segments & thrusters exist');

  mount.update(0.05, (t += 0.05), 'astral_hoverboard', 0, 65, 0, 0, 0, 0, 0, true, false);
  const idleZ = thrusterL.scale.z;
  let yaw = 0;
  for (let i = 0; i < 10; i++) {
    t += 0.04;
    yaw += 0.20;
    mount.update(0.04, t, 'astral_hoverboard', 0, 65.5, -i * 0.5, yaw, 0, 0.2, -14.0, false, false);
  }
  assert.ok(thrusterL.scale.z > idleZ * 2.0, `sprint thruster scale.z must elongate sharply (idle=${idleZ.toFixed(2)}, sprint=${thrusterL.scale.z.toFixed(2)})`);
  assert.ok(wake1.rotation.y < -0.05 && wake2.rotation.y < -0.05, `2-segment wake must bend into turns (w1=${wake1.rotation.y.toFixed(3)}, w2=${wake2.rotation.y.toFixed(3)})`);

  mount.dispose();
});
