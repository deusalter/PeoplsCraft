/// <reference lib="dom" />
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { MOBS } from '../../src/data/mobs';
import { followSegs, segK } from '../../src/sim/mobhit';
import { BoxBatch } from '../../src/render/batches';
import { MobRender, MobView, type BossView, type MobHost } from '../../src/render/mobView';

test('Maruhar unrolls on its hit volumes, articulates four jaws and leaves two fang trails', () => {
  const scene = new THREE.Scene(), batch = new BoxBatch(2048);
  const render = new MobRender({
    gfx: { scene, dayAmt: 1 }, paused: false, time: 0,
    world: { getBlock: () => 0, getLight: () => 240 },
    player: { x: 0, y: 0, z: 20, shake() {} }, audio: { play() {} }, particles: { spawn() {} },
  } as unknown as MobHost);
  const def = MOBS.get('b_maw')!, n = def.boss!.segments!;
  const segs = new Float32Array(n * 3), psegs = segs.slice();
  const boss: BossView = {
    phase: 0, kind: 'charge', rage: 0, wind: 0, pwind: 0, strike: 0, pstrike: 0, pose: 0, ppose: 0,
    pitch: 0, ppitch: 0, roll: 0, proll: 0, aim: 0, paim: 0, spin: 0, pspin: 0,
    ax: 0, ay: 0, az: 1, fxm: 0, segs, psegs,
  };
  const mob = Object.assign(new MobView(), {
    def, boss, id: 7, active: true, age: 5, hp: def.hp, maxHp: def.hp, hw: def.hw, h: def.h,
    noclip: true, y: 64, py: 64, x: 12, px: 12,
  });
  let f = 0;
  function draw(alpha = 1) {
    batch.begin();
    render.render(batch, [mob], alpha, 2 + f++ / 60);
    scene.updateMatrixWorld(true);
  }
  followSegs(segs, 12, 64, 0);
  psegs.set(segs);
  draw();
  const root = scene.getObjectByName('b_maw')!;
  const joint = (name: string) => {
    const obj = root.getObjectByName(name);
    assert.ok(obj, name);
    return obj;
  };
  assert.equal(joint('vertebra0').visible, false);
  for (let z = 0; z < 24; z++) followSegs(segs, 12, 64, z);
  psegs.set(segs);
  mob.pz = 23;
  mob.z = 24;
  followSegs(segs, 12, 64, 24);
  draw(0.5);
  assert.equal(batch.count, 0);
  const at = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const link = joint('vertebra' + i);
    assert.ok(link.visible);
    link.getWorldPosition(at);
    assert.ok(Math.abs(at.z - (segs[i * 3 + 2] + psegs[i * 3 + 2]) / 2) < 0.001);
    assert.ok(Math.abs(at.y - (64 + def.h / 2)) < 0.001);
    assert.ok(Math.abs(link.getWorldScale(at).x - segK(i, n)) < 0.001);
  }
  assert.ok(!joint('fissures').visible);
  const parts = ['neck', 'head', 'gullet'];
  for (let i = 0; i < 4; i++) {
    assert.equal(joint('fang' + i).parent, joint('jaw' + i));
    parts.push('jaw' + i, 'fang' + i);
  }
  const rest = parts.map(name => joint(name).quaternion.clone());
  for (let i = 0; i <= 30; i++) {
    boss.wind = boss.pose = i / 30;
    draw();
  }
  parts.forEach((name, i) => assert.ok(joint(name).quaternion.angleTo(rest[i]) > 0.01, name));
  boss.wind = 0;
  for (let i = 0; i <= 8; i++) {
    boss.strike = 1 - i / 24;
    draw();
    assert.ok(new THREE.Box3().setFromObject(joint('head'), true).min.y > 64);
  }
  const trails = scene.children.filter(obj => obj instanceof THREE.Mesh);
  assert.equal(trails.length, 2);
  assert.ok(render.activeTrailSegments > 8);
  trails.forEach((trail, i) => {
    const tip = joint('fang' + (i * 2 + 1)).getObjectByName('trailTip')!;
    const lead = new THREE.Vector3().fromBufferAttribute(trail.geometry.attributes.position, 1);
    assert.ok(tip.getWorldPosition(at).distanceTo(lead) < 0.0001);
  });
  boss.phase = 1;
  mob.stagger = 1;
  draw();
  assert.equal(render.activeTrailSegments, 0);
  assert.ok(joint('fissures').visible);
  segs.fill(0);
  draw();
  assert.equal(joint('vertebra0').visible, false);
  const resources = new Set<THREE.BufferGeometry | THREE.Material>();
  scene.traverse(obj => {
    if (!(obj instanceof THREE.Mesh)) return;
    assert.ok(!(obj.geometry instanceof THREE.BoxGeometry));
    resources.add(obj.geometry);
    resources.add(obj.material);
  });
  let releases = 0;
  for (const resource of resources) resource.addEventListener('dispose', () => releases++);
  render.dispose();
  render.dispose();
  assert.equal(releases, resources.size);
  assert.equal(scene.children.length, 0);
});
