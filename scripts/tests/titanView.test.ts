/// <reference lib="dom" />
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { MOBS } from '../../src/data/mobs';
import { BoxBatch } from '../../src/render/batches';
import { MobRender, MobView, type MobHost } from '../../src/render/mobView';

for (const key of ['b_colossus', 'b_warden']) {
  test(`${key} ground contact, articulation, phase changes and world-space trails`, () => {
    const scene = new THREE.Scene(), batch = new BoxBatch(1024);
    const render = new MobRender({
      gfx: { scene, dayAmt: 1 }, paused: false, time: 0,
      world: { getBlock: () => 0, getLight: () => 240 },
      player: { x: 0, y: 0, z: 20, shake() {} }, audio: { play() {} }, particles: { spawn() {} },
    } as unknown as MobHost);
    const def = MOBS.get(key)!, walking = key === 'b_colossus';
    const mob = Object.assign(new MobView(), {
      def, id: 7, active: true, age: 5, hp: def.hp, maxHp: def.hp, hw: def.hw, h: def.h,
      noclip: !walking, onGround: walking, y: 64, py: 64, x: 12, px: 12,
    });
    const boss = mob.boss = {
      phase: 0, kind: walking ? 'slam' : 'crossGrid', rage: 0, wind: 0, pwind: 0, strike: 0, pstrike: 0, pose: 0, ppose: 0,
      pitch: 0, ppitch: 0, roll: 0, proll: 0, aim: 0, paim: 0, spin: 0, pspin: 0,
      ax: 0, ay: 0, az: 1, fxm: 0, segs: null, psegs: null,
    };
    function draw(f: number) {
      batch.begin();
      render.render(batch, [mob], 1, 2 + f / 30);
      scene.updateMatrixWorld(true);
    }
    draw(0);
    assert.equal(batch.count, 0);
    const root = scene.getObjectByName(key)!;
    const joint = (name: string) => {
      const pivot = root.getObjectByName(name);
      assert.ok(pivot, name);
      return pivot;
    };
    const floor = (name: string) => new THREE.Box3().setFromObject(joint(name), true).min.y;
    const names = ['pelvis', 'spine', 'chest', 'neck', 'head'];
    for (const side of ['L', 'R']) {
      for (const name of ['shoulder', 'upperArm', 'elbow', 'forearm', 'wrist', 'hip', 'thigh', 'knee', 'shin', 'ankle', 'foot'])
        names.push(name + side);
      assert.ok(joint('knee' + side).rotation.x > 0);
      assert.ok(joint('elbow' + side).rotation.x < 0);
    }
    const rest = names.map(name => joint(name).matrixWorld.clone());
    for (let f = 1; f <= 42; f++) {
      boss.wind = f < 38 ? Math.max(0, (f - 8) / 29) : 0;
      boss.strike = f >= 38 ? 1 - (f - 38) / 12 : 0;
      boss.pose = boss.wind || boss.strike;
      draw(f);
      if (walking) for (const side of ['L', 'R']) assert.ok(Math.abs(floor('foot' + side) - 64) < 0.001);
    }
    names.forEach((name, i) => {
      const matrix = joint(name).matrixWorld;
      assert.ok(matrix.elements.every(Number.isFinite));
      assert.ok(!matrix.equals(rest[i]), name);
    });
    if (walking) {
      for (const side of ['L', 'R']) assert.ok(Math.abs(floor('fist' + side) - 64) < 0.09);
      assert.equal(joint('briar1').visible, false);
    }
    const trails = scene.children.filter(obj => obj instanceof THREE.Mesh);
    assert.equal(trails.length, 2);
    assert.ok(render.activeTrailSegments > 8);
    trails.forEach((trail, i) => {
      const end = joint((walking ? 'fist' : 'focus') + (i ? 'R' : 'L'));
      const tip = end.getObjectByName('trailTip')!.getWorldPosition(new THREE.Vector3());
      const vertex = new THREE.Vector3().fromBufferAttribute(trail.geometry.attributes.position, 1);
      assert.ok(vertex.distanceTo(tip) < 0.0001);
    });
    boss.phase = 1;
    boss.wind = boss.strike = boss.pose = 0;
    draw(43);
    if (walking) assert.equal(joint('briar1').visible, true);
    else assert.ok(joint('seal1').scale.x > 1);
    if (walking) {
      mob.onGround = false;
      mob.vy = -34;
      for (let f = 44; f <= 47; f++) draw(f);
      const descending = joint('upperArmL').rotation.x;
      mob.onGround = true;
      mob.vy = 0;
      boss.strike = 1;
      // A release signal landing between two snapshots must not rewind the arms.
      render.render(batch, [mob], 0.21, 2 + 48 / 30);
      assert.ok(Math.abs(joint('upperArmL').rotation.x - descending) < 0.1);
      assert.ok(Math.abs(floor('fistL') - 64) < 0.12);
    }
    mob.stagger = 1;
    draw(49);
    assert.equal(render.activeTrailSegments, 0);
    assert.ok(batch.count >= 24);
    let releases = 0;
    const resources = new Set<THREE.BufferGeometry | THREE.Material>();
    scene.traverse(obj => {
      if (!(obj instanceof THREE.Mesh)) return;
      assert.ok(!(obj.geometry instanceof THREE.BoxGeometry));
      resources.add(obj.geometry);
      resources.add(obj.material);
    });
    for (const resource of resources) resource.addEventListener('dispose', () => releases++);
    render.dispose();
    render.dispose();
    assert.equal(releases, resources.size);
    assert.equal(scene.children.length, 0);
  });
}
