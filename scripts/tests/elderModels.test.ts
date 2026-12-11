/// <reference lib="dom" />
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { MAX_PARTS, MOBS, type Part, rigOf } from '../../src/data/mobs';
import { facelessFaults, validateData } from '../../src/dev/validate';
import type { BoxBatch } from '../../src/render/batches';
import { type MobHost, MobRender, MobView } from '../../src/render/mobView';

const ELDERS = [
  { key: 'elder_shade', base: 'gloomshade', grounded: true, faceless: true },
  { key: 'elder_lurker', base: 'bog_lurker', grounded: true, faceless: true },
  { key: 'elder_gnawer', base: 'stonegnawer', grounded: true, faceless: false },
  { key: 'elder_knight', base: 'mycelid_knight', grounded: true, faceless: true },
  { key: 'elder_stalker', base: 'frost_stalker', grounded: true, faceless: false },
  { key: 'elder_thorn', base: 'thornling', grounded: true, faceless: true },
  { key: 'elder_bat', base: 'crag_bat', grounded: false, faceless: false },
  { key: 'elder_ray', base: 'rift_ray', grounded: false, faceless: false },
  { key: 'elder_shard', base: 'shardling', grounded: true, faceless: true },
] as const;

const AURA_TAGS = new Set(['halo', 'orbitY', 'orbitX', 'orbitZ', 'pulse', 'drift']);

/** Evaluate bind-pose world Y bounds for a Part[] rig (accounting for parent joints and local rotations). */
function bindBoundsY(parts: Part[]): { minY: number; maxY: number } {
  const rig = rigOf(parts);
  const joints: THREE.Matrix4[] = [];
  const mPart = new THREE.Matrix4();
  const mTmp = new THREE.Matrix4();
  const mBox = new THREE.Matrix4();
  const eul = new THREE.Euler();
  const vS = new THREE.Vector3();
  const corner = new THREE.Vector3();
  let minY = Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < parts.length; i++) {
    const q = parts[i];
    const par = rig ? rig[i] : -1;
    mPart.makeTranslation(q.p[0], q.p[1], q.p[2]);
    const J = new THREE.Matrix4();
    if (par >= 0) J.multiplyMatrices(joints[par], mPart);
    else J.copy(mPart);
    joints.push(J);

    if (q.r) {
      eul.set(q.r[0], q.r[1], q.r[2]);
      mTmp.makeRotationFromEuler(eul);
    } else {
      mTmp.identity();
    }
    mTmp.scale(vS.set(q.s[0], q.s[1], q.s[2]));
    if (q.o) mTmp.setPosition(q.o[0], q.o[1], q.o[2]);
    mBox.multiplyMatrices(J, mTmp);

    for (const sx of [-0.5, 0.5]) {
      for (const sy of [-0.5, 0.5]) {
        for (const sz of [-0.5, 0.5]) {
          corner.set(sx, sy, sz).applyMatrix4(mBox);
          if (corner.y < minY) minY = corner.y;
          if (corner.y > maxY) maxY = corner.y;
        }
      }
    }
  }
  return { minY, maxY };
}

function makeMobRenderHost(): MobHost {
  return {
    world: {
      getBlock: () => 0,
      getLight: () => 0xf0,
    },
    particles: {
      alive: 0,
      spawn() {},
    },
    audio: {
      play() {},
    },
    player: {
      x: 18,
      y: 64,
      z: 18,
      shake() {},
    },
    gfx: { dayAmt: 1 },
    paused: false,
    time: 0,
  } as unknown as MobHost;
}

interface CapturedBox {
  m: Float32Array;
  c: number;
  e: number;
}

function captureElderFrame(key: string, time: number): CapturedBox[] {
  const def = MOBS.get(key);
  assert.ok(def, `unknown mob ${key}`);
  const host = makeMobRenderHost();
  host.time = time;
  const mr = new MobRender(host);
  const mv = new MobView();
  mv.active = true;
  mv.def = def;
  mv.id = 42;
  mv.x = mv.px = 0;
  mv.y = mv.py = 64;
  mv.z = mv.pz = 0;
  mv.hw = def.hw;
  mv.h = def.h;
  mv.onGround = true;
  mv.age = 5;
  mv.moving = 0;
  mv.anim = 0;
  mv.atk = 0;
  mv.ls = 1;
  mv.lb = 0;

  const captured: CapturedBox[] = [];
  const batch = {
    add(mat: THREE.Matrix4, c: number, _sky: number, _blk: number, _flash: number, e: number) {
      captured.push({ m: Float32Array.from(mat.elements), c, e });
    },
  } as unknown as BoxBatch;

  mr.render(batch, [mv], 1, time);
  return captured;
}

function maxMatrixDelta(a: readonly CapturedBox[], b: readonly CapturedBox[]): number {
  assert.equal(a.length, b.length, 'part counts should match across frames');
  let maxD = 0;
  for (let i = 0; i < a.length; i++) {
    const ma = a[i].m;
    const mb = b[i].m;
    for (let j = 0; j < 16; j++) {
      const d = Math.abs(ma[j] - mb[j]);
      if (d > maxD) maxD = d;
    }
  }
  return maxD;
}

test('all 9 elders exist, respect MAX_PARTS, add rich crown/crest/aura silhouettes over base species, and have valid rigs', () => {
  for (const { key, base } of ELDERS) {
    const def = MOBS.get(key);
    const baseDef = MOBS.get(base);
    assert.ok(def, `missing MobDef for ${key}`);
    assert.ok(baseDef, `missing base MobDef for ${base}`);
    assert.ok(def.elder, `${key} should carry an elder spec`);
    assert.equal(def.elder.kind, base, `${key} elder kind should match ${base}`);

    const parts = def.parts;
    assert.ok(parts.length <= MAX_PARTS, `${key} exceeds MAX_PARTS (${parts.length} > ${MAX_PARTS})`);
    assert.ok(
      parts.length >= baseDef.parts.length + 25,
      `${key} should add rich sculpted crown/crest/aura parts (>= +25 over ${base}'s ${baseDef.parts.length}, got ${parts.length})`,
    );

    const rig = rigOf(parts);
    assert.ok(rig, `${key} should have parent-child rig links for its elder crown/mantle/aura`);
    parts.forEach((q, i) => {
      if (q.par) {
        assert.ok(rig[i] >= 0 && rig[i] < i, `${key} box ${i} has unresolved or forward par "${q.par}"`);
      }
    });
  }
});

test('every elder has animated orbiting/pulsing Elder Aura elements and angled sculpted crown/crest geometry', () => {
  for (const { key } of ELDERS) {
    const parts = MOBS.get(key)!.parts;

    const auraParts = parts.filter((q) => q.a && AURA_TAGS.has(q.a));
    assert.ok(
      auraParts.length >= 6,
      `${key} should have >= 6 animated aura/orbit/halo/pulse/drift parts, got ${auraParts.length}`,
    );

    const angledParts = parts.filter((q) => q.r && (q.r[0] !== 0 || q.r[1] !== 0 || q.r[2] !== 0));
    assert.ok(
      angledParts.length >= 25,
      `${key} should have >= 25 sculpted angled parts, got ${angledParts.length}`,
    );
  }
});

test('all 9 elders and their base species clamp emissive values cleanly <= 0.95 (no HDR bloom blowout)', () => {
  for (const { key, base } of ELDERS) {
    for (const k of [key, base]) {
      const parts = MOBS.get(k)!.parts;
      for (let i = 0; i < parts.length; i++) {
        const e = parts[i].e ?? 0;
        assert.ok(e <= 0.95 + 1e-9, `${k} box ${i} has excessive emissive e=${e} (limit 0.95)`);
        assert.ok(e <= 1.0, `${k} box ${i} exceeds 1.0 emissive`);
      }
    }
  }
});

test('grounded elders stand cleanly with no parts clipping far underground (minY >= -0.25)', () => {
  for (const { key, grounded } of ELDERS) {
    if (!grounded) continue;
    const parts = MOBS.get(key)!.parts;
    const { minY, maxY } = bindBoundsY(parts);
    assert.ok(minY >= -0.25, `${key} clips underground in bind pose: minY=${minY.toFixed(4)}`);
    assert.ok(minY <= 0.15, `${key} floats too high in bind pose: minY=${minY.toFixed(4)}`);
    assert.ok(maxY > 1.2, `${key} bind pose height unexpectedly low: maxY=${maxY.toFixed(3)}`);
  }
});

test('faceless elders remain strictly faceless (no ornaments on the front face of the head)', () => {
  for (const { key, faceless } of ELDERS) {
    if (!faceless) continue;
    const parts = MOBS.get(key)!.parts;
    const head = parts.find((q) => q.a === 'head' && !q.o);
    assert.ok(head, `${key} must retain its faceless head box`);

    const headFrontZ = head.s[2] * 0.5;
    const headCrownY = head.s[1] * 0.40;
    for (let i = 0; i < parts.length; i++) {
      const q = parts[i];
      if (q === head) continue;
      if (q.a === 'head' && q.o) {
        assert.ok(
          q.o[2] < headFrontZ - 1e-6 || q.o[1] >= headCrownY,
          `${key} box ${i} sits on the front face of the head (o=${JSON.stringify(q.o)})`,
        );
      }
      if (head.n && q.par === head.n) {
        const ly = q.p[1] + (q.o?.[1] ?? 0);
        const lz = q.p[2] + (q.o?.[2] ?? 0);
        assert.ok(
          ly >= headCrownY || lz <= headFrontZ * 0.35,
          `${key} head-child box ${i} sits in front of the faceless head (ly=${ly.toFixed(3)}, lz=${lz.toFixed(3)})`,
        );
      }
    }
  }
});

test('MobRender animates every elder aura smoothly across frames', () => {
  for (const { key } of ELDERS) {
    const f0 = captureElderFrame(key, 0.25);
    const f1 = captureElderFrame(key, 1.35);
    assert.equal(f0.length, MOBS.get(key)!.parts.length);
    const delta = maxMatrixDelta(f0, f1);
    assert.ok(delta > 0.05, `${key} aura/body should animate noticeably across frames (delta=${delta.toFixed(4)})`);
  }
});

test('validateData() mob/boss/npc checks and facelessFaults() are 100% green', () => {
  assert.deepEqual(facelessFaults(), []);
  const mobFaults = validateData().filter((line) => /^(mob |boss |npc |faceless)/.test(line));
  assert.deepEqual(mobFaults, []);
});
