/// <reference lib="dom" />
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import * as THREE from 'three';
import { MAX_PARTS, MOBS, type Part, rigOf } from '../../src/data/mobs';
import { NPC_MODELS } from '../../src/data/models/mobs-folk';
import { facelessFaults, validateData } from '../../src/dev/validate';
import type { BoxBatch } from '../../src/render/batches';
import { type MobHost, MobRender, MobView } from '../../src/render/mobView';
import { MAX_EMOTE_HDR, MAX_EMOTES, NPC_EMOTE_ROLES, NpcEmoteView } from '../../src/render/npcEmotes';

const TOWNSFOLK_KEYS = [
  'n_wayfinder',
  'n_provisioner',
  'n_smith',
  'n_apothecary',
  'n_tinker',
  'n_runescribe',
  'n_beastcaller',
  'n_deserter',
  'n_walker',
] as const;

const WARBAND_KEYS = ['ashen_raider', 'ashen_hexer', 'siege_brute'] as const;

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

function makeMobRenderHost(playerX: number, playerY: number, playerZ: number): MobHost {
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
      x: playerX,
      y: playerY,
      z: playerZ,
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

function captureMobFrame(
  key: string,
  time: number,
  playerPos: readonly [number, number, number],
  opts: { moving?: number; anim?: number; atk?: number; id?: number } = {},
): CapturedBox[] {
  const def = MOBS.get(key);
  assert.ok(def, `unknown mob ${key}`);
  const host = makeMobRenderHost(playerPos[0], playerPos[1], playerPos[2]);
  host.time = time;
  const mr = new MobRender(host);
  const mv = new MobView();
  mv.active = true;
  mv.def = def;
  mv.id = opts.id ?? 17;
  mv.x = mv.px = 0;
  mv.y = mv.py = 64;
  mv.z = mv.pz = 0;
  mv.hw = def.hw;
  mv.h = def.h;
  mv.onGround = true;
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

test('all 9 townsfolk NPCs meet sculpted anatomy, part budget, articulation, grounding, and zero-glow invariants', () => {
  assert.deepEqual(Object.keys(NPC_MODELS).sort(), [...TOWNSFOLK_KEYS].sort());

  for (const key of TOWNSFOLK_KEYS) {
    const def = MOBS.get(key);
    assert.ok(def, `missing MobDef for ${key}`);
    const parts = def.parts;

    assert.ok(parts.length >= 100, `${key} should be richly sculpted (>= 100 parts), got ${parts.length}`);
    assert.ok(parts.length <= MAX_PARTS, `${key} exceeds MAX_PARTS (${parts.length} > ${MAX_PARTS})`);

    // Valid parent links (no forward/missing par references)
    const rig = rigOf(parts);
    assert.ok(rig, `${key} must have articulated parent-child rig`);
    parts.forEach((q, i) => {
      if (q.par) {
        assert.ok(rig[i] >= 0 && rig[i] < i, `${key} box ${i} has unresolved par "${q.par}"`);
      }
    });

    // Multi-joint hierarchy required: leg->shin->foot, body->chest->neck->head, arm->fore
    const tags = new Set(parts.map((q) => q.a).filter(Boolean));
    for (const req of ['body', 'breath', 'neck', 'head', 'legA', 'legB', 'shinA', 'shinB', 'footA', 'footB', 'armA', 'armB', 'foreA', 'foreB']) {
      assert.ok(tags.has(req), `${key} missing required articulated joint tag "${req}"`);
    }

    // Grounded cleanly on y = 0 and no glowing boxes
    const { minY, maxY } = bindBoundsY(parts);
    assert.ok(Math.abs(minY) <= 0.04, `${key} should stand cleanly on y=0, got minY=${minY.toFixed(4)}`);
    assert.ok(maxY >= 1.75 && maxY <= 2.35, `${key} height out of expected human+hat range: maxY=${maxY.toFixed(3)}`);
    assert.equal(parts.filter((q) => q.e && q.e > 0).length, 0, `${key} must have zero glowing boxes`);

    // Must contain angled/sculpted geometry (non-zero rotations — not raw 90-degree box-men)
    const rotated = parts.filter((q) => q.r && (q.r[0] !== 0 || q.r[1] !== 0 || q.r[2] !== 0)).length;
    assert.ok(rotated >= 20, `${key} should have >= 20 angled sculpted parts, got ${rotated}`);
  }
});

test('all Sand-Country Warband fighters meet sculpted anatomy, part budget, articulation, and zero-glow invariants', () => {
  for (const key of WARBAND_KEYS) {
    const def = MOBS.get(key);
    assert.ok(def, `missing MobDef for ${key}`);
    const parts = def.parts;

    assert.ok(parts.length >= 100, `${key} should be richly sculpted (>= 100 parts), got ${parts.length}`);
    assert.ok(parts.length <= MAX_PARTS, `${key} exceeds MAX_PARTS (${parts.length} > ${MAX_PARTS})`);
    assert.equal(parts.filter((q) => q.e && q.e > 0).length, 0, `${key} must have strictly zero glow`);

    const rig = rigOf(parts);
    assert.ok(rig, `${key} must have articulated parent-child rig`);
    parts.forEach((q, i) => {
      if (q.par) {
        assert.ok(rig[i] >= 0 && rig[i] < i, `${key} box ${i} has unresolved par "${q.par}"`);
      }
    });

    const tags = new Set(parts.map((q) => q.a).filter(Boolean));
    for (const req of ['breath', 'head', 'legA', 'legB', 'shinA', 'shinB', 'footA', 'footB', 'armA', 'armB', 'foreA', 'foreB']) {
      assert.ok(tags.has(req), `${key} missing required articulated joint tag "${req}"`);
    }
    if (key !== 'siege_brute') {
      assert.ok(tags.has('body') && tags.has('neck'), `${key} missing body/neck joint`);
    }

    const { minY } = bindBoundsY(parts);
    assert.ok(Math.abs(minY) <= 0.04, `${key} should stand cleanly on y=0, got minY=${minY.toFixed(4)}`);

    const rotated = parts.filter((q) => q.r && (q.r[0] !== 0 || q.r[1] !== 0 || q.r[2] !== 0)).length;
    assert.ok(rotated >= 25, `${key} should have >= 25 angled sculpted parts, got ${rotated}`);
  }
});

test('validateData() mob/npc checks and facelessFaults() remain 100% green', () => {
  assert.deepEqual(facelessFaults(), []);
  const mobNpcFaults = validateData().filter((line) => /^(mob |boss |npc |faceless)/.test(line));
  assert.deepEqual(mobNpcFaults, []);
});

test('MobRender animates all 9 townsfolk naturally while idle and engages expressively when player approaches', () => {
  for (const key of TOWNSFOLK_KEYS) {
    // Far idle across two timestamps must animate (breathing + weight shift + craft motion — never frozen!)
    const farT0 = captureMobFrame(key, 0.2, [18, 64, 18]);
    const farT1 = captureMobFrame(key, 1.55, [18, 64, 18]);
    assert.equal(farT0.length, MOBS.get(key)!.parts.length);
    const idleMotion = maxMatrixDelta(farT0, farT1);
    assert.ok(idleMotion > 0.025, `${key} idle animation too static (delta=${idleMotion.toFixed(4)})`);

    // Player standing close and off to one side triggers warm torso/head gaze & conversational talk posture
    const nearFrame = captureMobFrame(key, 1.55, [2.2, 64, 2.0]);
    const engageDelta = maxMatrixDelta(farT1, nearFrame);
    assert.ok(engageDelta > 0.04, `${key} should respond expressively when player approaches (delta=${engageDelta.toFixed(4)})`);

    // Zero emissive bloom emitted on mortal townsfolk boxes
    assert.ok(nearFrame.every((b) => b.e === 0), `${key} rendered boxes must not glow`);
  }
});

test('MobRender animates Sand-Country Warband fighters with coiled guard idle and snappy melee swings', () => {
  for (const key of WARBAND_KEYS) {
    const idleA = captureMobFrame(key, 0.3, [14, 64, 14]);
    const idleB = captureMobFrame(key, 1.6, [14, 64, 14]);
    assert.ok(maxMatrixDelta(idleA, idleB) > 0.015, `${key} idle guard should breathe/shift subtly`);

    const midSwing = captureMobFrame(key, 1.6, [1.5, 64, 2.5], { atk: 0.16 });
    const swingDelta = maxMatrixDelta(idleB, midSwing);
    assert.ok(swingDelta > 0.18, `${key} attack swing should articulate strongly (delta=${swingDelta.toFixed(4)})`);
    assert.ok(midSwing.every((b) => b.e === 0), `${key} must render with zero glow`);
  }
});

test('npcEmotes.ts uses ZERO BoxGeometry, covers all 9 townsfolk, clamps HDR <= 1.8, and disposes cleanly', () => {
  const srcPath = resolve(process.cwd(), 'src/render/npcEmotes.ts');
  const src = readFileSync(srcPath, 'utf8');
  assert.equal(/\bBoxGeometry\b/.test(src), false, 'npcEmotes.ts must contain ZERO BoxGeometry references');
  assert.ok(MAX_EMOTE_HDR <= 1.8, `MAX_EMOTE_HDR must be <= 1.8, got ${MAX_EMOTE_HDR}`);
  assert.ok(MAX_EMOTES >= TOWNSFOLK_KEYS.length, 'emote pool must hold all townsfolk');

  // All 9 townsfolk keys present with distinct role icons
  assert.deepEqual(Object.keys(NPC_EMOTE_ROLES).sort(), [...TOWNSFOLK_KEYS].sort());
  const icons = new Set(Object.values(NPC_EMOTE_ROLES).map((r) => r.iconKind));
  assert.equal(icons.size, TOWNSFOLK_KEYS.length, 'every townsperson should have a distinct guild emblem iconKind');
  for (const [key, role] of Object.entries(NPC_EMOTE_ROLES)) {
    assert.ok(role.maxHdr <= 1.8, `${key} emote maxHdr (${role.maxHdr}) must be <= 1.8`);
  }
  assert.ok(NPC_EMOTE_ROLES.n_deserter.maxHdr <= 1.2, 'n_deserter emote must stay restrained');

  const view = new NpcEmoteView();
  try {
    // Verify runtime scene graph has ZERO BoxGeometry meshes
    let meshCount = 0;
    view.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        meshCount++;
        assert.equal(obj.geometry instanceof THREE.BoxGeometry, false, 'NpcEmoteView must never instantiate BoxGeometry');
      }
    });
    assert.ok(meshCount > 0, 'NpcEmoteView should construct sculpted 3D meshes');

    // Feed all 9 townsfolk + 3 hostile warband fighters + 1 far NPC
    const mobs = [
      ...TOWNSFOLK_KEYS.map((key, i) => ({
        active: true,
        id: 100 + i,
        x: (i - 4) * 2.2,
        y: 64,
        z: -3,
        px: (i - 4) * 2.2,
        py: 64,
        pz: -3,
        def: { key, ai: 'npc' },
      })),
      ...WARBAND_KEYS.map((key, i) => ({
        active: true,
        id: 200 + i,
        x: i * 2,
        y: 64,
        z: 2,
        px: i * 2,
        py: 64,
        pz: 2,
        def: { key, ai: 'melee' },
      })),
      {
        active: true,
        id: 300,
        x: 60,
        y: 64,
        z: 60,
        px: 60,
        py: 64,
        pz: 60,
        def: { key: 'n_smith', ai: 'npc' },
      },
    ];

    view.update(0.016, 1.25, mobs, 1, 0, 64, 0, 102);
    assert.equal(view.activeCount, TOWNSFOLK_KEYS.length, 'only the 9 in-range townsfolk should display emotes');

    // Verify all HDR emissive/rim material RGB channels remain strictly <= 1.8
    let maxChannel = 0;
    view.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (mat instanceof THREE.MeshBasicMaterial) {
            maxChannel = Math.max(maxChannel, mat.color.r, mat.color.g, mat.color.b);
          }
        }
      }
    });
    assert.ok(maxChannel > 0 && maxChannel <= 1.8 + 1e-6, `Emote HDR channel exceeded 1.8: ${maxChannel}`);
  } finally {
    assert.doesNotThrow(() => view.dispose());
  }
});
