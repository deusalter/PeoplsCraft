/// <reference lib="dom" />
// Milestone B8: Choreography, Rig Integrity, Phase-2 Fury, Live Combat Trails,
// and Stagger-Break Golden Fracture-Ring verification for all 8 Story Bosses ("The Eight").
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { MAX_PARTS, MOBS, type MobDef, type Part, rigOf } from '../../src/data/mobs';
import { validateData } from '../../src/dev/validate';
import type { BoxBatch } from '../../src/render/batches';
import { type BossView, type MobHost, MobRender, MobView } from '../../src/render/mobView';

const STORY_BOSS_KEYS = [
  'b_colossus',
  'b_maw',
  'b_warden',
  'b_sporemother',
  'b_regent',
  'b_luminarch',
  'b_hart',
  'b_sovereign',
] as const;

type StoryBossKey = (typeof STORY_BOSS_KEYS)[number];

const GROUNDED_STORY_BOSSES: readonly StoryBossKey[] = ['b_colossus', 'b_hart'];

const PRIMARY_ATTACK: Record<StoryBossKey, string> = {
  b_colossus: 'slam',
  b_maw: 'vortex',
  b_warden: 'crossGrid',
  b_sporemother: 'gravityWell',
  b_regent: 'charge',
  b_luminarch: 'beam',
  b_hart: 'voidRifts',
  b_sovereign: 'judgementPillars',
};

const EMISSIVE_CAP = 0.95;
const EMISSIVE_EPS = 1e-6;
const BASE_Y = 64;

interface CapturedBox {
  m: Float32Array;
  c: number;
  flash: number;
  e: number;
  pat: number;
  sx: number;
  sy: number;
  sz: number;
}

interface BossFrameOpts {
  id?: number;
  hp?: number;
  yaw?: number;
  ry?: number;
  pry?: number;
  moving?: number;
  anim?: number;
  hurt?: number;
  stagger?: number;
  shatteredPhase?: number;
  onGround?: boolean;
  boss?: Partial<BossView>;
}

function makeMobHost(playerX: number, playerY: number, playerZ: number, time = 0): MobHost {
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
    time,
  } as unknown as MobHost;
}

function makeBossView(over: Partial<BossView> = {}): BossView {
  return {
    phase: 0,
    kind: 'slam',
    wind: 0,
    strike: 0,
    pose: 0,
    aim: 0,
    rage: 0,
    pitch: 0,
    roll: 0,
    spin: 0,
    ax: 0,
    ay: 0,
    az: 1,
    fxm: 0,
    segs: null,
    ppose: over.pose ?? 0,
    pwind: over.wind ?? 0,
    pstrike: over.strike ?? 0,
    paim: over.aim ?? 0,
    ppitch: over.pitch ?? 0,
    proll: over.roll ?? 0,
    pspin: over.spin ?? 0,
    psegs: null,
    ...over,
  };
}

function makeBossMobView(def: MobDef, opts: BossFrameOpts = {}): MobView {
  const mv = new MobView();
  mv.active = true;
  mv.def = def;
  mv.id = opts.id ?? 71;
  mv.x = mv.px = 0;
  mv.y = mv.py = BASE_Y;
  mv.z = mv.pz = 0;
  mv.vy = 0;
  mv.hw = def.hw;
  mv.h = def.h;
  mv.hp = opts.hp ?? def.hp;
  mv.maxHp = def.hp;
  mv.onGround = opts.onGround ?? def.boss?.move === 'walk';
  mv.noclip = !!def.boss && def.boss.move !== 'walk';
  mv.age = 5;
  mv.yaw = opts.yaw ?? 0;
  mv.ry = opts.ry ?? mv.yaw;
  mv.pry = opts.pry ?? mv.ry;
  mv.moving = opts.moving ?? 0;
  mv.anim = opts.anim ?? 0;
  mv.atk = 0;
  mv.hurt = opts.hurt ?? 0;
  mv.stagger = opts.stagger ?? 0;
  mv.shatteredPhase = opts.shatteredPhase ?? 0;
  mv.flee = 0;
  mv.ls = 1;
  mv.lb = 0;
  mv.boss = makeBossView(opts.boss);
  return mv;
}

function makeCaptureBatch(out: CapturedBox[]): BoxBatch {
  return {
    add(
      mat: THREE.Matrix4,
      c: number,
      _sky: number,
      _blk: number,
      flash: number,
      e: number,
      pat = 0,
      sx = 1,
      sy = 1,
      sz = 1,
    ) {
      out.push({ m: Float32Array.from(mat.elements), c, flash, e, pat, sx, sy, sz });
    },
  } as unknown as BoxBatch;
}

function captureBossFrame(
  key: StoryBossKey,
  time: number,
  opts: BossFrameOpts = {},
  playerPos: readonly [number, number, number] = [0, BASE_Y, 16],
): { boxes: CapturedBox[]; mr: MobRender; mv: MobView } {
  const def = MOBS.get(key);
  assert.ok(def, `unknown story boss ${key}`);
  const host = makeMobHost(playerPos[0], playerPos[1], playerPos[2], time);
  const mr = new MobRender(host);
  const mv = makeBossMobView(def, opts);
  const boxes: CapturedBox[] = [];
  mr.render(makeCaptureBatch(boxes), [mv], 1, time);
  return { boxes, mr, mv };
}

function assertAllFiniteAndClamped(boxes: readonly CapturedBox[], label: string): void {
  assert.ok(boxes.length > 0, `${label}: expected rendered boxes`);
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    for (let j = 0; j < 16; j++) {
      assert.ok(Number.isFinite(b.m[j]), `${label} box ${i} element ${j} is non-finite (${b.m[j]})`);
    }
    assert.ok(Number.isFinite(b.flash), `${label} box ${i} flash is non-finite`);
    assert.ok(Number.isFinite(b.e), `${label} box ${i} emissive is non-finite`);
    assert.ok(
      b.e <= EMISSIVE_CAP + EMISSIVE_EPS,
      `${label} box ${i} emissive (${b.e.toFixed(4)}) exceeded ${EMISSIVE_CAP} clamp`,
    );
  }
}

/** Exact element-wise max matrix delta for two frames sharing the same body part prefix. */
function maxMatrixDelta(a: readonly CapturedBox[], b: readonly CapturedBox[], count?: number): number {
  const n = count ?? Math.min(a.length, b.length);
  if (count === undefined) assert.equal(a.length, b.length, 'box counts should match across same-phase frames');
  assert.ok(a.length >= n && b.length >= n, `expected at least ${n} boxes (got ${a.length}, ${b.length})`);
  let maxD = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 16; j++) {
      const d = Math.abs(a[i].m[j] - b[i].m[j]);
      if (d > maxD) maxD = d;
    }
  }
  return maxD;
}

function boxSignature(b: CapturedBox): string {
  return `${b.c}|${b.pat}|${b.sx.toFixed(3)}|${b.sy.toFixed(3)}|${b.sz.toFixed(3)}`;
}

/**
 * Computes maximum genuine posture displacement between two frames even when phase transitions
 * toggle `part.ph` visibility or skip shattered outer plates. Only compares boxes whose
 * `(color, pattern, restSize)` multiset count in `target` does not exceed `base`, guaranteeing
 * zero false positives from newly added phase-only parts.
 */
function matchedPostureDelta(base: readonly CapturedBox[], target: readonly CapturedBox[]): number {
  if (base.length === target.length) return maxMatrixDelta(base, target);
  const baseBySig = new Map<string, CapturedBox[]>();
  for (const b of base) {
    const k = boxSignature(b);
    let arr = baseBySig.get(k);
    if (!arr) {
      arr = [];
      baseBySig.set(k, arr);
    }
    arr.push(b);
  }
  const targetCounts = new Map<string, number>();
  for (const b of target) {
    const k = boxSignature(b);
    targetCounts.set(k, (targetCounts.get(k) ?? 0) + 1);
  }
  let maxMinD = 0;
  for (const b of target) {
    const k = boxSignature(b);
    const cands = baseBySig.get(k);
    if (!cands || (targetCounts.get(k) ?? 0) > cands.length) continue;
    let bestD = Infinity;
    for (const a of cands) {
      let d = 0;
      for (let j = 0; j < 16; j++) {
        const diff = Math.abs(a.m[j] - b.m[j]);
        if (diff > d) d = diff;
      }
      if (d < bestD) bestD = d;
    }
    if (bestD > maxMinD) maxMinD = bestD;
  }
  return maxMinD;
}

/** World-space minimum and maximum Y across all 8 corners of every captured unit box transform. */
function computeWorldYBounds(boxes: readonly CapturedBox[]): { minY: number; maxY: number } {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const b of boxes) {
    const m = b.m;
    for (const sx of [-0.5, 0.5]) {
      for (const sy of [-0.5, 0.5]) {
        for (const sz of [-0.5, 0.5]) {
          const wy = m[1] * sx + m[5] * sy + m[9] * sz + m[13];
          if (wy < minY) minY = wy;
          if (wy > maxY) maxY = wy;
        }
      }
    }
  }
  return { minY, maxY };
}

/** World-space minimum Y across all 8 corners of every captured unit box transform. */
function computeWorldMinY(boxes: readonly CapturedBox[]): number {
  return computeWorldYBounds(boxes).minY;
}

/** Mean and maximum box-center Y across the first `count` boxes. */
function bodyYStats(boxes: readonly CapturedBox[], count: number): { meanY: number; maxY: number } {
  let sumY = 0;
  let maxY = -Infinity;
  for (let i = 0; i < count; i++) {
    const y = boxes[i].m[13];
    sumY += y;
    if (y > maxY) maxY = y;
  }
  return { meanY: sumY / Math.max(1, count), maxY };
}

function assertValidRig(parts: readonly Part[], label: string): void {
  assert.ok(parts.length > 0, `${label}: expected non-empty part list`);
  assert.ok(parts.length <= MAX_PARTS, `${label}: part count ${parts.length} exceeds MAX_PARTS (${MAX_PARTS})`);
  const rig = rigOf(parts as Part[]);
  if (rig) {
    assert.equal(rig.length, parts.length, `${label}: rig length mismatch`);
    for (let i = 0; i < rig.length; i++) {
      const p = rig[i];
      assert.ok(
        p === -1 || (p >= 0 && p < i),
        `${label}: part ${i} has invalid parent index ${p} (must be -1 or < ${i})`,
      );
    }
  }
  for (let i = 0; i < parts.length; i++) {
    const e = parts[i].e ?? 0;
    assert.ok(
      Number.isFinite(e) && e <= EMISSIVE_CAP + EMISSIVE_EPS,
      `${label}: part ${i} (${parts[i].n ?? parts[i].a ?? 'anon'}) raw emissive ${e} exceeds ${EMISSIVE_CAP}`,
    );
  }
}

function resolvePrimaryAttack(def: MobDef, key: StoryBossKey): string {
  const preferred = PRIMARY_ATTACK[key];
  const allAttacks = def.boss?.phases.flatMap((ph) => ph.attacks) ?? [];
  if (allAttacks.some((a) => a.t === preferred)) return preferred;
  return def.boss?.phases[0]?.attacks[0]?.t ?? preferred;
}

test('1. All 8 Story Bosses pass model integrity, parent rig validity, emissive <= 0.95, and validateData()', () => {
  for (const key of STORY_BOSS_KEYS) {
    const def = MOBS.get(key);
    assert.ok(def, `Story Boss ${key} must exist in MOBS`);
    assert.equal(def.ai, 'boss', `${key} must have ai === 'boss'`);
    assert.ok(def.boss, `${key} must define a BossSpec`);
    assert.ok(def.boss.phases.length >= 2, `${key} must define at least 2 phases`);

    assertValidRig(def.parts, key);
    if (def.boss.seg) {
      assertValidRig(def.boss.seg, `${key}.seg`);
    }
  }

  const allFaults = validateData();
  const bossMobFaults = allFaults.filter((msg) =>
    /\b(mob|boss|faceless)\b/i.test(msg) || STORY_BOSS_KEYS.some((k) => msg.includes(k)),
  );
  assert.deepEqual(
    bossMobFaults,
    [],
    `validateData() reported mob/boss faults:\n${bossMobFaults.join('\n')}`,
  );
});

test('2. All 8 Story Bosses articulate distinctly from Phase-1 idle into Phase-2 Fury (phase=1 & low-HP triggers) and grounded bosses stay grounded', () => {
  for (const key of STORY_BOSS_KEYS) {
    const def = MOBS.get(key)!;
    const attack = resolvePrimaryAttack(def, key);

    const idle = captureBossFrame(key, 1.25, {
      hp: def.hp,
      shatteredPhase: 0,
      boss: { phase: 0, rage: 0, kind: attack, wind: 0, strike: 0, pose: 0 },
    });
    const furyPhase2 = captureBossFrame(key, 1.25, {
      hp: def.hp,
      shatteredPhase: 1,
      boss: { phase: 1, rage: 0.85, kind: attack, wind: 0, strike: 0, pose: 0 },
    });
    const furyLowHp = captureBossFrame(key, 1.25, {
      hp: def.hp * 0.35,
      shatteredPhase: 0,
      boss: { phase: 0, rage: 0, kind: attack, wind: 0, strike: 0, pose: 0 },
    });

    assertAllFiniteAndClamped(idle.boxes, `${key} idle`);
    assertAllFiniteAndClamped(furyPhase2.boxes, `${key} phase-2 fury`);
    assertAllFiniteAndClamped(furyLowHp.boxes, `${key} low-HP fury`);

    const deltaPhase2 = matchedPostureDelta(idle.boxes, furyPhase2.boxes);
    const deltaLowHp = maxMatrixDelta(idle.boxes, furyLowHp.boxes);

    assert.ok(
      deltaPhase2 > 0.12,
      `${key}: Phase-2 fury (phase=1, rage=0.85) should shift posture strongly vs idle (delta=${deltaPhase2.toFixed(4)})`,
    );
    assert.ok(
      deltaLowHp > 0.12,
      `${key}: Low-HP fury (hp=35%) should shift posture strongly vs idle (delta=${deltaLowHp.toFixed(4)})`,
    );

    if (GROUNDED_STORY_BOSSES.includes(key)) {
      const stagger = captureBossFrame(key, 1.25, {
        hp: def.hp,
        stagger: 1,
        boss: { phase: 0, rage: 0, kind: attack, wind: 0, strike: 0, pose: 0 },
      });
      assertAllFiniteAndClamped(stagger.boxes, `${key} grounded stagger`);

      const idleMinY = computeWorldMinY(idle.boxes) - BASE_Y;
      const furyP2MinY = computeWorldMinY(furyPhase2.boxes) - BASE_Y;
      const furyHpMinY = computeWorldMinY(furyLowHp.boxes) - BASE_Y;
      const staggerMinY = computeWorldMinY(stagger.boxes) - BASE_Y;

      assert.ok(idleMinY >= -0.25, `${key} idle sank below ground (minY=${idleMinY.toFixed(3)})`);
      assert.ok(furyP2MinY >= -0.25, `${key} Phase-2 fury sank below ground (minY=${furyP2MinY.toFixed(3)})`);
      assert.ok(furyHpMinY >= -0.25, `${key} low-HP fury sank below ground (minY=${furyHpMinY.toFixed(3)})`);
      assert.ok(staggerMinY >= -0.25, `${key} stagger kneel sank below ground (minY=${staggerMinY.toFixed(3)})`);

      // Verify active P2 Fury strike frames across strike in 0..1 stay strictly grounded (minY >= -0.20, no underground plunging)
      const activeStrikes = [0.95, 0.85, 0.72, 0.58, 0.42, 0.25, 0.10];
      for (const sv of activeStrikes) {
        const strikeFrame = captureBossFrame(key, 1.5, {
          hp: def.hp * 0.4,
          shatteredPhase: 1,
          boss: { phase: 1, rage: 1, kind: attack, pose: 1, ppose: 1, wind: 0, pwind: 0, strike: sv, pstrike: sv },
        });
        assertAllFiniteAndClamped(strikeFrame.boxes, `${key} active P2 strike=${sv}`);
        const sMinY = computeWorldMinY(strikeFrame.boxes) - BASE_Y;
        assert.ok(
          sMinY >= -0.20,
          `${key} (${attack}) active P2 Fury strike=${sv} plunged below ground (minY=${sMinY.toFixed(3)}, expected >= -0.20)`,
        );
      }
    }
  }
});

test('3. All 8 Story Bosses articulate windup -> explosive strike -> Phase-2 amplified strike and emit live combat motion-trail ribbons', () => {
  for (const key of STORY_BOSS_KEYS) {
    const def = MOBS.get(key)!;
    const attack = resolvePrimaryAttack(def, key);

    const idle = captureBossFrame(key, 1.5, {
      boss: { phase: 0, rage: 0, kind: attack, pose: 0, wind: 0, strike: 0 },
    });
    const windup = captureBossFrame(key, 1.5, {
      boss: { phase: 0, rage: 0, kind: attack, pose: 1, wind: 0.85, strike: 0 },
    });
    const strikeP1 = captureBossFrame(key, 1.5, {
      boss: { phase: 0, rage: 0, kind: attack, pose: 1, wind: 0, strike: 0.85 },
    });
    const strikeP2 = captureBossFrame(key, 1.5, {
      shatteredPhase: 1,
      boss: { phase: 1, rage: 1, kind: attack, pose: 1, wind: 0, strike: 0.85 },
    });

    assertAllFiniteAndClamped(idle.boxes, `${key} idle`);
    assertAllFiniteAndClamped(windup.boxes, `${key} windup (${attack})`);
    assertAllFiniteAndClamped(strikeP1.boxes, `${key} P1 strike (${attack})`);
    assertAllFiniteAndClamped(strikeP2.boxes, `${key} P2 strike (${attack})`);

    const baseCount = idle.boxes.length;
    const windDelta = maxMatrixDelta(idle.boxes, windup.boxes, baseCount);
    const strikeDelta = maxMatrixDelta(windup.boxes, strikeP1.boxes, baseCount);
    const furyAmpDelta = matchedPostureDelta(strikeP1.boxes.slice(0, baseCount), strikeP2.boxes);

    assert.ok(
      windDelta > 0.2,
      `${key} (${attack}): windup should articulate distinctly from idle (delta=${windDelta.toFixed(4)})`,
    );
    assert.ok(
      strikeDelta > 0.2,
      `${key} (${attack}): strike should snap distinctly from windup (delta=${strikeDelta.toFixed(4)})`,
    );
    assert.ok(
      furyAmpDelta > 0.08,
      `${key} (${attack}): Phase-2 strike should articulate with amplified fury vs Phase-1 strike (delta=${furyAmpDelta.toFixed(4)})`,
    );

    // Multi-frame active strike sweep (6 frames: strike 0.98 -> 0.58) emitting live combat motion-trail ribbons
    const host = makeMobHost(0, BASE_Y, 16, 2.0);
    const mr = new MobRender(host);
    const mv = makeBossMobView(def, {
      id: 201 + STORY_BOSS_KEYS.indexOf(key),
      boss: { phase: 0, rage: 0.5, kind: attack, pose: 1, ppose: 1, wind: 0, pwind: 0, strike: 0.98, pstrike: 1.0 },
    });

    const strikes = [0.98, 0.90, 0.82, 0.74, 0.66, 0.58];
    let lastCaptured: CapturedBox[] = [];
    let prevStrike = 1.0;
    for (let f = 0; f < strikes.length; f++) {
      const t = 2.0 + f * 0.032;
      host.time = t;
      mv.age = 5 + f * 0.032;
      mv.pry = mv.ry;
      mv.ry = -0.30 + f * 0.12;
      mv.yaw = mv.ry;
      mv.boss!.pstrike = prevStrike;
      mv.boss!.strike = strikes[f];
      prevStrike = strikes[f];

      const frameBoxes: CapturedBox[] = [];
      mr.render(makeCaptureBatch(frameBoxes), [mv], 1, t);
      assertAllFiniteAndClamped(frameBoxes, `${key} sweep frame ${f}`);
      lastCaptured = frameBoxes;
    }

    assert.ok(
      lastCaptured.length > baseCount,
      `${key}: 6-frame active strike sweep should emit motion-trail boxes beyond body count (${lastCaptured.length} vs base ${baseCount})`,
    );
    assert.ok(
      mr.activeTrailSegments >= 8 && mr.activeTrailSegments <= 10,
      `${key}: expected 8..10 live combat motion-trail segments after 6-frame sweep (got ${mr.activeTrailSegments})`,
    );
    // Verify trail ribbons have bold dark-core + HDR-rim pairs and stay anchored to non-peripheral strike limbs
    const trailBoxes = lastCaptured.slice(baseCount);
    assert.equal(
      trailBoxes.length,
      mr.activeTrailSegments * 2,
      `${key}: expected 2 boxes (dark core + HDR rim) per trail segment`,
    );
    let maxCoreW = 0;
    for (let ti = 0; ti < trailBoxes.length; ti += 2) {
      const darkCore = trailBoxes[ti];
      const hdrRim = trailBoxes[ti + 1];
      assert.equal(darkCore.c, 0x110d1b, `${key}: trail core box must use dark obsidian core color`);
      assert.ok(hdrRim.e > 0.5 && hdrRim.e <= EMISSIVE_CAP + EMISSIVE_EPS, `${key}: trail HDR rim emissive out of bounds (${hdrRim.e})`);
      if (darkCore.sx > maxCoreW) maxCoreW = darkCore.sx;
    }
    assert.ok(
      maxCoreW >= 0.25,
      `${key}: expected bold motion-trail ribbon core width >= 0.25 (got ${maxCoreW.toFixed(3)})`,
    );
    // Verify newest motion-trail segments stay anchored to the boss's striking limbs (not detached out in empty space)
    const bodyOnly = lastCaptured.slice(0, baseCount);
    const newestIdx = [trailBoxes.length - 2, Math.max(0, Math.floor(trailBoxes.length / 2) - 2)];
    for (const ni of newestIdx) {
      const tb = trailBoxes[ni];
      let bestDist = Infinity;
      for (const bb of bodyOnly) {
        const d = Math.hypot(bb.m[12] - tb.m[12], bb.m[13] - tb.m[13], bb.m[14] - tb.m[14]);
        if (d < bestDist) bestDist = d;
      }
      assert.ok(
        bestDist < 1.25,
        `${key}: active motion-trail tip must remain anchored to a real striking limb (nearest body box dist=${bestDist.toFixed(2)})`,
      );
    }

    mr.dispose();
  }
});

test('4. All 8 Story Bosses enter dramatic Stagger-Break Recoil with micro-tremor, Golden Fracture-Ring Pulse, trail suppression, and instant recovery', () => {
  for (const key of STORY_BOSS_KEYS) {
    const def = MOBS.get(key)!;
    const attack = resolvePrimaryAttack(def, key);

    const idle = captureBossFrame(key, 1.0, {
      boss: { phase: 0, rage: 0, kind: attack, pose: 0, wind: 0, strike: 0 },
    });
    const baseCount = idle.boxes.length;

    // Normal single hit (hurt = 0.22, stagger = 0) must NOT prematurely trigger the stagger fracture ring
    const normalHit = captureBossFrame(key, 1.0, {
      hurt: 0.22,
      stagger: 0,
      boss: { phase: 0, rage: 0, kind: attack, pose: 0, wind: 0, strike: 0 },
    });
    assertAllFiniteAndClamped(normalHit.boxes, `${key} normal single hit`);
    assert.equal(
      normalHit.boxes.length,
      baseCount,
      `${key}: single hit (hurt=0.22, stagger=0) must not emit stagger fracture ring (${normalHit.boxes.length} vs ${baseCount})`,
    );

    // Trigger A: mv.stagger = 1
    const stagFlag = captureBossFrame(key, 1.0, {
      stagger: 1,
      boss: { phase: 0, rage: 0, kind: attack, pose: 0, wind: 0, strike: 0 },
    });
    // Trigger B: boss.kind = 'stagger'
    const stagKind = captureBossFrame(key, 1.0, {
      stagger: 0,
      boss: { phase: 0, rage: 0, kind: 'stagger', pose: 1, wind: 0, strike: 0 },
    });

    for (const [label, res] of [
      [`${key} stagger=1`, stagFlag],
      [`${key} kind='stagger'`, stagKind],
    ] as const) {
      assertAllFiniteAndClamped(res.boxes, label);

      // Weighted recoil/hunch delta vs idle
      const recoilDelta = maxMatrixDelta(idle.boxes, res.boxes, baseCount);
      assert.ok(
        recoilDelta > 0.25,
        `${label}: stagger recoil posture delta (${recoilDelta.toFixed(4)}) should exceed 0.25 vs idle`,
      );

      // Visible vertical drop in core/head height during stagger kneel/droop
      const idleStats = bodyYStats(idle.boxes, baseCount);
      const stagStats = bodyYStats(res.boxes, baseCount);
      assert.ok(
        stagStats.meanY < idleStats.meanY - 0.04 || stagStats.maxY < idleStats.maxY - 0.08,
        `${label}: expected visible core/head Y drop (meanY ${idleStats.meanY.toFixed(3)} -> ${stagStats.meanY.toFixed(3)}, maxY ${idleStats.maxY.toFixed(3)} -> ${stagStats.maxY.toFixed(3)})`,
      );

      // Glowing Golden Fracture-Ring Pulse: >= 24 extra boxes with golden emissives (0.5 < e <= 0.95) + dark obsidian core segments
      const extraCount = res.boxes.length - baseCount;
      assert.ok(
        extraCount >= 24,
        `${label}: expected >= 24 golden fracture-ring boxes beyond body parts (got +${extraCount})`,
      );

      const ringBoxes = res.boxes.slice(baseCount);
      let goldenGlowCount = 0;
      let darkCoreCount = 0;
      for (const rb of ringBoxes) {
        const r = ((rb.c >> 16) & 255) / 255;
        const g = ((rb.c >> 8) & 255) / 255;
        const bl = (rb.c & 255) / 255;
        if (rb.e > 0.5 && rb.e <= EMISSIVE_CAP + EMISSIVE_EPS && r > 0.65 && g > 0.42 && r > bl) {
          goldenGlowCount++;
        }
        if (rb.e <= 0.25 && r < 0.32 && g < 0.32 && bl < 0.36) {
          darkCoreCount++;
        }
      }
      assert.ok(
        goldenGlowCount >= 8,
        `${label}: expected golden emissive fracture-ring boxes with 0.5 < e <= 0.95 (found ${goldenGlowCount})`,
      );
      assert.ok(
        darkCoreCount >= 8,
        `${label}: expected dark obsidian core ring segments (found ${darkCoreCount})`,
      );

      // Overhead riposte halo must sit strictly clear above the boss's staggered crown (zero body clipping)
      const bodyY = computeWorldYBounds(res.boxes.slice(0, baseCount));
      const ringY = computeWorldYBounds(ringBoxes);
      assert.ok(
        ringY.minY > bodyY.maxY + 0.35,
        `${label}: golden fracture halo must clear boss crown cleanly (ringMinY=${ringY.minY.toFixed(3)} vs bodyMaxY=${bodyY.maxY.toFixed(3)}, clearance=${(ringY.minY - bodyY.maxY).toFixed(3)})`,
      );
    }

    // Micro-tremor shiver across adjacent timestamps (t = 1.00 vs t = 1.04)
    const shiverB = captureBossFrame(key, 1.04, {
      stagger: 1,
      boss: { phase: 0, rage: 0, kind: attack, pose: 0, wind: 0, strike: 0 },
    });
    const shiverDelta = maxMatrixDelta(stagFlag.boxes, shiverB.boxes, baseCount);
    assert.ok(
      shiverDelta > 0.002,
      `${key}: stagger pose should exhibit micro-tremor shiver between t=1.00 and t=1.04 (delta=${shiverDelta.toFixed(5)})`,
    );

    // Trail suppression during stagger + immediate fracture-ring clear when stagger returns to 0
    const host = makeMobHost(0, BASE_Y, 16, 3.0);
    const mr = new MobRender(host);
    const mv = makeBossMobView(def, {
      id: 301 + STORY_BOSS_KEYS.indexOf(key),
      boss: { phase: 0, rage: 0.5, kind: attack, pose: 1, ppose: 1, wind: 0, pwind: 0, strike: 0.92, pstrike: 0.96 },
    });
    const strikes = [0.92, 0.84, 0.76, 0.68, 0.6];
    let prev = 0.96;
    for (let f = 0; f < strikes.length; f++) {
      const t = 3.0 + f * 0.035;
      host.time = t;
      mv.pry = mv.ry;
      mv.ry = f * 0.14;
      mv.yaw = mv.ry;
      mv.boss!.pstrike = prev;
      mv.boss!.strike = strikes[f];
      prev = strikes[f];
      mr.render(makeCaptureBatch([]), [mv], 1, t);
    }
    assert.ok(mr.activeTrailSegments > 0, `${key}: expected active trails prior to stagger`);

    // Entering stagger suppresses combat trails and shows fracture ring
    mv.stagger = 1;
    const staggeredBoxes: CapturedBox[] = [];
    mr.render(makeCaptureBatch(staggeredBoxes), [mv], 1, 3.22);
    assert.equal(
      mr.activeTrailSegments,
      0,
      `${key}: active combat trails must be suppressed during stagger (got ${mr.activeTrailSegments})`,
    );
    assert.ok(
      staggeredBoxes.length >= baseCount + 24,
      `${key}: golden fracture ring must emit while staggered`,
    );

    // Exiting stagger clears the fracture ring immediately
    mv.stagger = 0;
    mv.boss!.strike = 0;
    mv.boss!.pstrike = 0;
    mv.boss!.pose = 0;
    mv.boss!.ppose = 0;
    const recoveredBoxes: CapturedBox[] = [];
    mr.render(makeCaptureBatch(recoveredBoxes), [mv], 1, 3.26);
    assert.equal(
      recoveredBoxes.length,
      baseCount,
      `${key}: fracture ring must clear immediately when m.stagger = 0 (${recoveredBoxes.length} vs ${baseCount})`,
    );

    mr.dispose();
  }
});

test('5. MobRender clearCorpses() and idempotent dispose() cleanly release shards and combat trail segments', () => {
  const def = MOBS.get('b_colossus')!;
  const host = makeMobHost(0, BASE_Y, 16, 1.0);
  const mr = new MobRender(host);
  const mv = makeBossMobView(def, {
    id: 501,
    shatteredPhase: 0,
    boss: { phase: 1, rage: 1, kind: 'slam', pose: 1, ppose: 1, wind: 0, pwind: 0, strike: 0.92, pstrike: 0.96 },
  });

  // Trigger phase-break armor shards + active strike motion-trail segments
  const strikes = [0.92, 0.84, 0.76, 0.68, 0.6];
  let prev = 0.96;
  for (let f = 0; f < strikes.length; f++) {
    const t = 1.0 + f * 0.035;
    host.time = t;
    mv.pry = mv.ry;
    mv.ry = f * 0.15;
    mv.yaw = mv.ry;
    mv.boss!.pstrike = prev;
    mv.boss!.strike = strikes[f];
    prev = strikes[f];
    mr.render(makeCaptureBatch([]), [mv], 1, t);
  }
  assert.ok(mr.activeShards > 0, `expected phase-break armor shards before clearCorpses() (got ${mr.activeShards})`);
  assert.ok(
    mr.activeTrailSegments > 0,
    `expected active trail segments before clearCorpses() (got ${mr.activeTrailSegments})`,
  );

  // clearCorpses() must reset both activeShards and activeTrailSegments to 0
  mr.clearCorpses();
  assert.equal(mr.activeShards, 0, 'clearCorpses() must clear all active shards');
  assert.equal(mr.activeTrailSegments, 0, 'clearCorpses() must clear all active trail segments');

  // Re-populate shards & trails, then verify dispose() clears them and is safely idempotent
  mv.shatteredPhase = 0;
  prev = 0.96;
  for (let f = 0; f < strikes.length; f++) {
    const t = 2.0 + f * 0.035;
    host.time = t;
    mv.pry = mv.ry;
    mv.ry = f * 0.15;
    mv.yaw = mv.ry;
    mv.boss!.pstrike = prev;
    mv.boss!.strike = strikes[f];
    prev = strikes[f];
    mr.render(makeCaptureBatch([]), [mv], 1, t);
  }
  assert.ok(mr.activeTrailSegments > 0, 'expected active trail segments before dispose()');

  mr.dispose();
  assert.equal(mr.activeShards, 0, 'dispose() must clear all active shards');
  assert.equal(mr.activeTrailSegments, 0, 'dispose() must clear all active trail segments');
  assert.doesNotThrow(() => mr.dispose(), 'calling dispose() a second time must be safely idempotent');
});
