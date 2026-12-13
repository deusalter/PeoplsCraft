/// <reference lib="dom" />
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { MOBS } from '../../src/data/mobs';
import { BoxBatch } from '../../src/render/batches';
import { MobRender, MobView, type MobHost } from '../../src/render/mobView';

for (const [key, attack, phaseTwo, phaseThree, ...ends] of [
  ['b_hart', 'slam', 'eclipse', 'zodiac', 'antler-1', 'antler1'],
  ['b_sporemother', 'ring', 'vents', 'whip0', 'pod-1', 'pod1'],
  ['b_luminarch', 'lanceWall', 'petals', 'nova', 'prism2', 'prism6'],
  ['b_sovereign', 'slam', 'crestL', 'corona', 'forearmL', 'forearmR'],
  ['b_seraph', 'lanceWall', 'ophanim', 'judgement', 'weaponL', 'weaponR'],
  ['b_arbiter', 'slam', 'ophanim', 'judgement', 'weaponL', 'weaponR', 'weaponAuxL', 'weaponAuxR'],
  ['b_abyssal', 'voidRifts', 'rifts', 'fork', 'claw-1', 'claw1', 'stinger'],
]) {
  test(`${key} articulation, phase changes and world-space trails`, () => {
    const scene = new THREE.Scene(), batch = new BoxBatch(1024);
    const render = new MobRender({
      gfx: { scene, dayAmt: 1 }, paused: false, time: 0,
      world: { getBlock: () => 0, getLight: () => 240 },
      player: { x: 0, y: 0, z: 20, shake() {} }, audio: { play() {} }, particles: { spawn() {} },
    } as unknown as MobHost);
    const def = MOBS.get(key)!, walking = key === 'b_hart';
    const mob = Object.assign(new MobView(), {
      def, id: 7, active: true, age: 5, hp: def.hp, maxHp: def.hp, hw: def.hw, h: def.h,
      noclip: !walking, onGround: walking, y: 64, py: 64, x: 12, px: 12,
    });
    const boss = mob.boss = {
      phase: 0, kind: attack, rage: 0, wind: 0, pwind: 0, strike: 0, pstrike: 0, pose: 0, ppose: 0,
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
    const names = [...ends];
    if (walking) {
      names.push('haunch', 'neck', 'poll', 'head', 'jaw', 'tail', 'tuft', 'chain', 'ear1', 'ear-1');
      for (const leg of ['frontL', 'frontR', 'hindL', 'hindR']) {
        for (const part of ['Hip', 'Knee', 'Ankle', 'Hoof']) names.push(leg + part);
        assert.ok(Math.abs(floor(leg + 'Hoof') - 64) < 0.001);
      }
    } else if (key === 'b_sporemother') {
      names.push('stem', 'cap', 'brood', 'arm-1', 'arm1', 'elbow-1', 'elbow1');
      for (let j = 0; j < 12; j++) names.push('veil' + j, 'dew' + j);
      for (let j = 0; j < 9; j++) names.push('root' + j, 'radicle' + j);
    } else if (key === 'b_luminarch') {
      names.push('arch', 'oculus', 'pupil', 'astro-1', 'astro1', 'rose', 'halo');
      for (const s of [-1, 1]) names.push('gate' + s, 'chain' + s, 'pendant' + s);
      for (let j = 0; j < 8; j++) names.push('bearing' + j, 'prism' + j);
    } else if (key === 'b_abyssal') {
      names.push('thorax', 'neck', 'head');
      for (let j = 0; j < 6; j++) names.push('tail' + j);
      for (const s of [-1, 1]) {
        names.push('shoulder' + s, 'elbow' + s, 'thumb' + s, 'mandible' + s);
        for (let i = 1; i <= 3; i++) for (const part of ['coxa', 'leg', 'knee', 'ankle']) names.push(part + s * i);
      }
    } else if (key === 'b_seraph' || key === 'b_arbiter') {
      function chain(...parts: string[]) {
        parts.forEach((part, i) => {
          names.push(part);
          if (i) assert.equal(joint(part).parent, joint(parts[i - 1]));
        });
      }
      chain('pelvis', 'spine', 'chest', 'neck', 'head');
      chain('capeRoot', 'capeSeg1', 'capeSeg2', 'capeSeg3');
      for (const side of ['L', 'R']) {
        chain(...['hip', 'thigh', 'knee', 'shin', 'ankle', 'foot'].map(n => n + side));
        assert.ok(joint('knee' + side).rotation.x > 0);
        names.push('tasset' + side);
      }
      for (const end of ends) {
        const id = end.slice('weapon'.length);
        chain(...['shoulder', 'upperArm', 'elbow', 'forearm', 'wrist', 'weapon'].map(n => n + id));
        assert.ok(joint('elbow' + id).rotation.x < 0);
        names.push('pauldron' + id);
      }
      for (const i of [-2, -1, 1, 2]) chain('wing' + i, 'pinion' + i);
    } else {
      names.push('plinth', 'axis', 'vault', 'astrolabe', 'meridian', 'rubble-1', 'rubble1');
      for (let j = 0; j < 8; j++) names.push('menhir' + j);
      for (let j = 1; j <= 6; j++) names.push('s' + j);
      for (const s of ['L', 'R']) {
        names.push('shoulder' + s, 'pauldron' + s, 'upperArm' + s, 'elbow' + s);
        assert.ok(joint('elbow' + s).rotation.x < 0);
      }
      joint('s4').traverse(obj => {
        if (obj instanceof THREE.Mesh) assert.ok(obj.geometry.attributes.surface.array.every((v: number) => v <= 0));
      });
    }
    const second = joint(phaseTwo);
    const final = joint(phaseThree);
    assert.equal(second.visible, false);
    assert.equal(final.visible, false);
    const rest = names.map(name => joint(name).matrixWorld.clone());
    const tip = joint('trailTip'), ready = new THREE.Vector3();
    for (let f = 1; f <= 42; f++) {
      boss.wind = f < 38 ? Math.max(0, (f - 8) / 29) : 0;
      boss.strike = f >= 38 ? 1 - (f - 38) / 12 : 0;
      boss.pose = boss.wind || boss.strike;
      draw(f);
      if (f === 37) tip.getWorldPosition(ready);
      if (f === 38) assert.ok(tip.getWorldPosition(new THREE.Vector3()).distanceTo(ready) < 0.2,
        'release starts in the fully coiled pose');
      if (walking) for (const side of ['L', 'R']) {
        assert.ok(Math.abs(floor('hind' + side + 'Hoof') - 64) < 0.001, 'planted hind hoof on frame ' + f);
        if (f === 37) assert.ok(floor('front' + side + 'Hoof') > 65.2);
      }
    }
    names.forEach((name, i) => {
      const matrix = joint(name).matrixWorld;
      assert.ok(matrix.elements.every(Number.isFinite));
      assert.ok(!matrix.equals(rest[i]), name);
    });
    const trails = scene.children.filter(obj => obj instanceof THREE.Mesh);
    assert.equal(trails.length, ends.length);
    assert.ok(render.activeTrailSegments > 8);
    trails.forEach((trail, i) => {
      const end = joint(ends[i]);
      const tip = end.getObjectByName('trailTip')!.getWorldPosition(new THREE.Vector3());
      const vertex = new THREE.Vector3().fromBufferAttribute(trail.geometry.attributes.position, 1);
      assert.ok(vertex.distanceTo(tip) < 0.0001);
    });
    // A new pulse can arrive during follow-through, even between trail samples.
    const prior = tip.getWorldPosition(new THREE.Vector3());
    boss.pstrike = boss.strike;
    boss.strike = 1;
    draw(42.25);
    const current = tip.getWorldPosition(new THREE.Vector3());
    assert.ok(prior.distanceTo(current) < 0.22, 'retrigger must preserve the in-flight pose');
    const lead = new THREE.Vector3().fromBufferAttribute(trails[0].geometry.attributes.position, 1);
    assert.ok(current.distanceTo(lead) < 0.0001, '120 Hz trail lead follows the moving tip');
    boss.pstrike = 0;
    boss.phase = 1;
    boss.wind = boss.strike = boss.pose = 0;
    draw(43);
    assert.equal(second.visible, true);
    assert.equal(final.visible, false);
    boss.phase = 2;
    draw(44);
    assert.equal(final.visible, true);
    boss.kind = key === 'b_luminarch' ? 'beam' : 'charge';
    boss.aim = boss.paim = 1;
    mob.open = mob.popen = 1;
    for (let f = 45; f <= 48; f++) {
      mob.z = mob.pz = f - 44;
      draw(f);
    }
    assert.ok(render.activeTrailSegments > 0);
    if (key === 'b_luminarch') assert.ok(joint('prism2').rotation.x > 0.94);
    if (key === 'b_luminarch' || key === 'b_sovereign') {
      assert.ok(final.scale.x < second.scale.x && second.scale.x < 1);
    }
    mob.stagger = 1;
    draw(49);
    assert.equal(render.activeTrailSegments, 0);
    assert.ok(batch.count >= 24);
    if (key === 'b_luminarch' || key === 'b_sovereign') {
      mob.stagger = 0;
      boss.kind = 'beam';
      boss.wind = boss.pose = 1;
      draw(50);
      if (key === 'b_luminarch') {
        for (let j = 0; j < 8; j++) {
          const angle = joint('prism' + j).rotation.x;
          assert.ok(angle > 0.94 && angle < 1.68, 'the focused prisms still point forward at full windup');
        }
      } else {
        assert.ok(joint('upperArmR').rotation.x > -1.71);
        for (const side of ['L', 'R']) {
          const stone = joint('forearm' + side).children.find(o => o instanceof THREE.Mesh)!;
          stone.geometry.computeBoundingBox();
          assert.ok(stone.geometry.boundingBox!.min.y >= -1.441);
        }
      }
    }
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
