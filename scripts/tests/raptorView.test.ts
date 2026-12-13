/// <reference lib="dom" />
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { MOBS } from '../../src/data/mobs';
import { BoxBatch } from '../../src/render/batches';
import { MobRender, MobView, type MobHost } from '../../src/render/mobView';

for (const key of ['b_regent', 'b_harrier']) {
  test(`${key} draws a single sculpt, tracks its wing tips and releases its scene resources`, () => {
    const scene = new THREE.Scene(), batch = new BoxBatch(1024);
    const render = new MobRender({
      gfx: { scene, dayAmt: 1 }, paused: false, time: 0,
      world: { getBlock: () => 0, getLight: () => 240 },
      player: { x: 0, y: 0, z: 20, shake() {} }, audio: { play() {} }, particles: { spawn() {} },
    } as unknown as MobHost);
    const def = MOBS.get(key)!;
    const mob = Object.assign(new MobView(), {
      def, id: 7, active: true, age: 5, hp: def.hp, maxHp: def.hp, hw: def.hw, h: def.h, noclip: true,
    });
    const boss = mob.boss = {
      phase: 0, kind: 'charge', rage: 0, wind: 0, pwind: 0, strike: 0, pstrike: 0, pose: 0, ppose: 0,
      pitch: 0, ppitch: 0, roll: 0, proll: 0, aim: 0, paim: 0, spin: 0, pspin: 0,
      ax: 0, ay: 0, az: 1, fxm: 0, segs: null, psegs: null,
    };
    let frame = 0;
    function draw() {
      batch.begin();
      render.render(batch, [mob], 1, 2 + frame++ / 30);
      scene.updateMatrixWorld(true);
    }
    draw();
    assert.equal(batch.count, 0, 'no duplicate body in BoxBatch');
    const root = scene.getObjectByName(key)!;
    const joints = ['neck', 'neck2', 'head', 'leg', 'knee', 'ankle', 'tail', 'tail2',
      ...(key === 'b_regent' ? ['wing', 'mid', 'tip', 'jaw'] : ['fw1', 'fw2', 'fw3', 'rw1', 'rw2', 'upperJaw', 'lowerJaw'])];
    const rest = joints.map(name => root.getObjectByName(name)!.matrixWorld.clone());
    const trails = scene.children.filter(child => child instanceof THREE.Mesh);
    assert.equal(trails.length, 2);
    assert.ok(trails.every(t => !t.visible));
    boss.pose = boss.wind = 0.85;
    draw();
    boss.wind = 0;
    mob.open = 0.55;
    for (const strike of [1, 0.94, 0.88, 0.82, 0.76]) {
      boss.strike = strike;
      mob.z += 0.3;
      draw();
      const forward = new THREE.Vector3(0, 0, 1).transformDirection(root.getObjectByName('head')!.matrixWorld);
      assert.ok(forward.z > 0.55, 'gaze stays forward during the dive');
    }
    joints.forEach((name, i) => {
      const matrix = root.getObjectByName(name)!.matrixWorld;
      assert.ok(matrix.elements.every(Number.isFinite));
      assert.ok(!matrix.equals(rest[i]), name);
    });
    assert.ok(trails.every(t => t.visible && t.geometry.drawRange.count > 0));
    assert.ok(render.activeTrailSegments > 0);
    mob.stagger = 1;
    draw();
    assert.ok(trails.every(t => !t.visible));
    assert.equal(render.activeTrailSegments, 0);
    mob.stagger = 0;
    boss.phase = 1;
    draw();
    assert.ok(root.getObjectByName('streamers')!.visible);
    assert.ok(!root.getObjectByName('corona')!.visible);
    boss.phase = 2;
    draw();
    assert.ok(root.getObjectByName('corona')!.visible);
    let disposed = 0, geometries = 0;
    scene.traverse(obj => {
      if (!(obj instanceof THREE.Mesh)) return;
      assert.ok(!(obj.geometry instanceof THREE.BoxGeometry));
      geometries++;
      obj.geometry.addEventListener('dispose', () => disposed++);
    });
    render.render(batch, [mob], 1, 3, new Set([mob.id]));
    assert.equal(scene.children.length, 0);
    assert.equal(disposed, geometries);
    render.dispose();
    render.dispose();
  });
}
