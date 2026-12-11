/// <reference lib="dom" />
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { MAX_PARTS, MOBS, type Part, rigOf } from '../../src/data/mobs';
import { LIVING_MODELS } from '../../src/data/models/mobs-living';
import { REALM_MODELS } from '../../src/data/models/mobs-realms';
import { facelessFaults, validateData } from '../../src/dev/validate';
import type { BoxBatch } from '../../src/render/batches';
import { type MobHost, MobRender, MobView } from '../../src/render/mobView';

const EXPECTED_LIVING_KEYS = [
  'woolback',
  'gobblet',
  'burrowhog',
  'dune_skipper',
  'glimmerfin',
  'gloomshade',
  'thornling',
  'gelcap',
  'bog_lurker',
  'frost_stalker',
  'cinder_wisp',
  'stonegnawer',
  'cave_skitter',
  'crag_bat',
  'rustbound',
  'sproutling',
  'dune_mite',
] as const;

const EXPECTED_REALM_KEYS = [
  'sporeling',
  'mycelid_knight',
  'umbral_moth',
  'glowmaw',
  'rift_ray',
  'shardling',
  'aether_wisp',
  'ashen_raider',
  'ashen_hexer',
  'siege_brute',
  'moonspawn',
  'lunar_howler',
] as const;

const ZERO_GLOW_KEYS = [
  'woolback',
  'gobblet',
  'burrowhog',
  'dune_skipper',
  'ashen_raider',
  'ashen_hexer',
  'siege_brute',
] as const;

const ALL_CREATURE_ENTRIES: readonly [string, Part[]][] = [
  ...Object.entries(LIVING_MODELS),
  ...Object.entries(REALM_MODELS),
];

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
      x: 4,
      y: 64,
      z: 6,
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

function captureCreatureFrame(
  key: string,
  time: number,
  opts: { moving?: number; anim?: number; atk?: number; vy?: number; onGround?: boolean } = {},
): CapturedBox[] {
  const def = MOBS.get(key);
  assert.ok(def, `unknown mob ${key}`);
  const host = makeMobRenderHost();
  host.time = time;
  const mr = new MobRender(host);
  const mv = new MobView();
  mv.active = true;
  mv.def = def;
  mv.id = 73;
  mv.x = mv.px = 0;
  mv.y = mv.py = 64;
  mv.z = mv.pz = 0;
  mv.hw = def.hw;
  mv.h = def.h;
  mv.onGround = opts.onGround ?? (def.ai !== 'flyer' && def.ai !== 'fish');
  mv.vy = opts.vy ?? 0;
  mv.age = 5;
  mv.moving = opts.moving ?? 0;
  mv.anim = opts.anim ?? 0;
  mv.atk = opts.atk ?? 0;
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

test('LIVING_MODELS (17) and REALM_MODELS (12) cover all 29 creatures and stay within sculpted density & MAX_PARTS budgets (including derived elders)', () => {
  assert.deepEqual(Object.keys(LIVING_MODELS).sort(), [...EXPECTED_LIVING_KEYS].sort());
  assert.deepEqual(Object.keys(REALM_MODELS).sort(), [...EXPECTED_REALM_KEYS].sort());
  assert.equal(ALL_CREATURE_ENTRIES.length, 29);

  const faults: string[] = [];
  for (const [key, parts] of ALL_CREATURE_ENTRIES) {
    const def = MOBS.get(key);
    if (!def) {
      faults.push(`missing MobDef for ${key}`);
      continue;
    }
    if (def.parts !== parts) faults.push(`${key} MobDef.parts does not reference its model entry`);
    if (parts.length < 90) faults.push(`${key} has ${parts.length} parts (need >= 90)`);
    if (parts.length > MAX_PARTS) faults.push(`${key} exceeds MAX_PARTS (${parts.length} > ${MAX_PARTS})`);
  }

  // Every elder derived from LIVING_MODELS or REALM_MODELS must also stay within MAX_PARTS
  const baseKeys = new Set(ALL_CREATURE_ENTRIES.map(([k]) => k));
  const derivedElders = [...MOBS.values()].filter((m) => m.elder && baseKeys.has(m.elder.kind));
  assert.ok(derivedElders.length >= 9, `expected >= 9 derived elders, found ${derivedElders.length}`);
  for (const elder of derivedElders) {
    if (elder.parts.length > MAX_PARTS) {
      faults.push(`elder ${elder.key} (from ${elder.elder!.kind}) exceeds MAX_PARTS (${elder.parts.length} > ${MAX_PARTS})`);
    }
  }
  assert.deepEqual(faults, []);
});

test('every creature in LIVING_MODELS and REALM_MODELS uses rich angled/sculpted geometry (>= 35 rotated parts)', () => {
  const faults: string[] = [];
  for (const [key, parts] of ALL_CREATURE_ENTRIES) {
    const angledCount = parts.filter(
      (q) => q.r && (q.r[0] !== 0 || q.r[1] !== 0 || q.r[2] !== 0),
    ).length;
    if (angledCount < 35) {
      faults.push(`${key} has ${angledCount} angled parts (need >= 35)`);
    }
  }
  assert.deepEqual(faults, []);
});

test('every creature has valid rig parent links (when using par) and animated tags (a)', () => {
  const faults: string[] = [];
  for (const [key, parts] of ALL_CREATURE_ENTRIES) {
    const hasPar = parts.some((q) => Boolean(q.par));
    if (hasPar) {
      const rig = rigOf(parts);
      if (!rig) {
        faults.push(`${key} uses par links but rigOf(parts) returned null`);
      } else {
        parts.forEach((q, i) => {
          if (q.par && !(rig[i] >= 0 && rig[i] < i)) {
            faults.push(`${key} box ${i} has unresolved or forward par "${q.par}" (resolved=${rig[i]})`);
          }
        });
      }
    }

    const animCount = parts.filter((q) => Boolean(q.a)).length;
    if (animCount === 0) faults.push(`${key} has zero animated part tags (a)`);
  }
  assert.deepEqual(faults, []);
});

test('every creature has clean bind-pose grounding (minY >= -0.25; grounded non-flyers/non-fish within [-0.15, 0.12])', () => {
  const faults: string[] = [];
  for (const [key, parts] of ALL_CREATURE_ENTRIES) {
    const def = MOBS.get(key)!;
    const { minY } = bindBoundsY(parts);
    if (!Number.isFinite(minY) || minY < -0.25) {
      faults.push(`${key} clips underground in bind pose: minY=${minY.toFixed(4)} (limit >= -0.25)`);
    } else if (def.ai !== 'flyer' && def.ai !== 'fish' && (minY < -0.15 || minY > 0.12)) {
      faults.push(`grounded ${key} (ai=${def.ai}) minY=${minY.toFixed(4)} outside [-0.15, 0.12]`);
    }
  }
  assert.deepEqual(faults, []);
});

test('every creature clamps emissive <= 0.95 and mortal beasts / warband have strictly zero glow', () => {
  const zeroGlowSet = new Set<string>(ZERO_GLOW_KEYS);
  const faults: string[] = [];
  for (const [key, parts] of ALL_CREATURE_ENTRIES) {
    for (let i = 0; i < parts.length; i++) {
      const e = parts[i].e ?? 0;
      if (e > 0.95 + 1e-9) {
        faults.push(`${key} box ${i} has emissive e=${e} (limit <= 0.95)`);
      }
      if (zeroGlowSet.has(key) && e !== 0) {
        faults.push(`${key} box ${i} must have zero glow (e === 0), got e=${e}`);
      }
    }
  }
  assert.deepEqual(faults, []);
});

test('facelessFaults() and validateData() mob/boss/npc/faceless checks are 100% green', () => {
  assert.deepEqual(facelessFaults(), []);
  const mobFaults = validateData().filter((line) => /^(mob |boss |npc |faceless)/.test(line));
  assert.deepEqual(mobFaults, []);
});

test('MobRender renders every creature without throwing and articulates measurably across idle/moving/attacking frames', () => {
  for (const [key, parts] of ALL_CREATURE_ENTRIES) {
    const def = MOBS.get(key)!;
    const isAirOrFish = def.ai === 'flyer' || def.ai === 'fish';

    let idle0: CapturedBox[] = [];
    let idle1: CapturedBox[] = [];
    let movingFrame: CapturedBox[] = [];
    let attackFrame: CapturedBox[] = [];

    assert.doesNotThrow(() => {
      idle0 = captureCreatureFrame(key, 0.25, { moving: 0, anim: 0, atk: 0, onGround: !isAirOrFish });
      idle1 = captureCreatureFrame(key, 1.45, { moving: 0, anim: 0, atk: 0, onGround: !isAirOrFish });
      movingFrame = captureCreatureFrame(key, 1.45, {
        moving: 3.0,
        anim: 1.25,
        atk: 0,
        vy: isAirOrFish ? 1.4 : def.ai === 'hopper' ? 2.4 : 0,
        onGround: !isAirOrFish && def.ai !== 'hopper',
      });
      attackFrame = captureCreatureFrame(key, 1.45, {
        moving: 1.4,
        anim: 0.75,
        atk: 0.16,
        onGround: !isAirOrFish,
      });
    }, `MobRender threw while rendering ${key}`);

    assert.equal(idle0.length, parts.length, `${key} rendered box count mismatch (idle0)`);
    assert.equal(idle1.length, parts.length, `${key} rendered box count mismatch (idle1)`);
    assert.equal(movingFrame.length, parts.length, `${key} rendered box count mismatch (moving)`);
    assert.equal(attackFrame.length, parts.length, `${key} rendered box count mismatch (attack)`);

    for (const frame of [idle0, idle1, movingFrame, attackFrame]) {
      for (let i = 0; i < frame.length; i++) {
        for (let j = 0; j < 16; j++) {
          assert.ok(Number.isFinite(frame[i].m[j]), `${key} box ${i} produced non-finite matrix element`);
        }
      }
    }

    const delta = Math.max(
      maxMatrixDelta(idle0, idle1),
      maxMatrixDelta(idle0, movingFrame),
      maxMatrixDelta(idle0, attackFrame),
    );
    assert.ok(
      delta > 0.015,
      `${key} should animate measurably across idle/moving/attacking frames (maxMatrixDelta=${delta.toFixed(4)} <= 0.015)`,
    );
  }
});
