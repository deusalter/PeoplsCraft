/// <reference lib="dom" />
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { MOBS, type Part } from '../../src/data/mobs';
import type { BoxBatch } from '../../src/render/batches';
import { type BossView, type MobHost, MobRender, MobView } from '../../src/render/mobView';

const QUADRUPED_KEYS = ['frost_stalker', 'elder_stalker', 'woolback', 'burrowhog', 'glowmaw'] as const;
const FLYER_KEYS = ['crag_bat', 'elder_bat', 'rift_ray', 'elder_ray', 'umbral_moth', 'lunar_howler'] as const;
const ELDER_KEYS = [
  'elder_shade',
  'elder_lurker',
  'elder_gnawer',
  'elder_knight',
  'elder_stalker',
  'elder_thorn',
  'elder_bat',
  'elder_ray',
  'elder_shard',
] as const;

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

interface CapturedBox {
  m: Float32Array;
  c: number;
  flash: number;
  e: number;
}

interface FrameOpts {
  moving?: number;
  anim?: number;
  atk?: number;
  hurt?: number;
  vy?: number;
  flee?: number;
  id?: number;
  yaw?: number;
  ry?: number;
  pry?: number;
  onGround?: boolean;
  boss?: Partial<BossView> | null;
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

function captureFrame(
  key: string,
  time: number,
  playerPos: readonly [number, number, number] = [0, 64, 24],
  opts: FrameOpts = {},
): CapturedBox[] {
  const def = MOBS.get(key);
  assert.ok(def, `unknown mob ${key}`);
  const host = makeMobHost(playerPos[0], playerPos[1], playerPos[2], time);
  const mr = new MobRender(host);
  const mv = new MobView();
  mv.active = true;
  mv.def = def;
  mv.id = opts.id ?? 11;
  mv.x = mv.px = 0;
  mv.y = mv.py = 64;
  mv.z = mv.pz = 0;
  mv.vy = opts.vy ?? 0;
  mv.hw = def.hw;
  mv.h = def.h;
  mv.onGround = opts.onGround ?? def.ai !== 'flyer';
  mv.age = 5;
  mv.yaw = opts.yaw ?? 0;
  mv.ry = opts.ry ?? mv.yaw;
  mv.pry = opts.pry ?? mv.ry;
  mv.moving = opts.moving ?? 0;
  mv.anim = opts.anim ?? 0;
  mv.atk = opts.atk ?? 0;
  mv.hurt = opts.hurt ?? 0;
  mv.flee = opts.flee ?? 0;
  mv.ls = 1;
  mv.lb = 0;
  mv.boss = opts.boss ? makeBossView(opts.boss) : null;

  const captured: CapturedBox[] = [];
  const batch = {
    add(mat: THREE.Matrix4, c: number, _sky: number, _blk: number, flash: number, e: number) {
      captured.push({ m: Float32Array.from(mat.elements), c, flash, e });
    },
  } as unknown as BoxBatch;

  mr.render(batch, [mv], 1, time);
  return captured;
}

function assertAllFinite(boxes: readonly CapturedBox[], label: string): void {
  assert.ok(boxes.length > 0, `${label}: expected rendered boxes`);
  for (let i = 0; i < boxes.length; i++) {
    const m = boxes[i].m;
    for (let j = 0; j < 16; j++) {
      assert.ok(Number.isFinite(m[j]), `${label} box ${i} element ${j} is non-finite (${m[j]})`);
    }
    assert.ok(Number.isFinite(boxes[i].flash), `${label} box ${i} flash is non-finite`);
    assert.ok(Number.isFinite(boxes[i].e), `${label} box ${i} emissive is non-finite`);
  }
}

function maxMatrixDelta(a: readonly CapturedBox[], b: readonly CapturedBox[]): number {
  assert.equal(a.length, b.length, 'part counts should match across frames');
  let maxD = 0;
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < 16; j++) {
      const d = Math.abs(a[i].m[j] - b[i].m[j]);
      if (d > maxD) maxD = d;
    }
  }
  return maxD;
}

function findPartIndex(parts: readonly Part[], pred: (p: Part, i: number) => boolean): number {
  for (let i = 0; i < parts.length; i++) if (pred(parts[i], i)) return i;
  return -1;
}

/** Extract normalized local-up vector (column 1) from a 4x4 matrix. */
function upVec(m: Float32Array): [number, number, number] {
  const len = Math.hypot(m[4], m[5], m[6]) || 1;
  return [m[4] / len, m[5] / len, m[6] / len];
}

test('quadrupeds exhibit galloping spine flex, suspension lift, and fore/hind leg pairing at gallop speed vs trot', () => {
  for (const key of QUADRUPED_KEYS) {
    const def = MOBS.get(key)!;
    const parts = def.parts;
    const torsoIdx = findPartIndex(parts, (p) => p.a === 'breath' || p.a === 'body');
    const foreAIdx = findPartIndex(parts, (p) => p.a === 'legA' && p.p[2] > 0.05);
    const foreBIdx = findPartIndex(parts, (p) => p.a === 'legB' && p.p[2] > 0.05);
    assert.ok(torsoIdx >= 0, `${key} should have a torso part`);
    assert.ok(foreAIdx >= 0 && foreBIdx >= 0, `${key} should have left and right foreleg joints`);

    // Compare trot (moving = 1.4) vs full gallop (moving = 4.8) across one stride cycle
    let trotMinY = Infinity, trotMaxY = -Infinity;
    let galMinY = Infinity, galMaxY = -Infinity;
    let trotMinPitch = Infinity, trotMaxPitch = -Infinity;
    let galMinPitch = Infinity, galMaxPitch = -Infinity;
    let trotForeCorr = 0, galForeCorr = 0;
    let maxTrotVsGalDelta = 0;

    // Sample 16 stride phases at fixed time so breathing does not confound spine-flex measurement
    const N = 16;
    const trotFA: number[] = [], trotFB: number[] = [];
    const galFA: number[] = [], galFB: number[] = [];
    for (let s = 0; s < N; s++) {
      const anim = (s / N) * Math.PI * 4;
      const trot = captureFrame(key, 1.0, [25, 64, 25], { moving: 1.4, anim });
      const gal = captureFrame(key, 1.0, [25, 64, 25], { moving: 4.8, anim });
      assertAllFinite(trot, `${key} trot`);
      assertAllFinite(gal, `${key} gallop`);

      const d = maxMatrixDelta(trot, gal);
      if (d > maxTrotVsGalDelta) maxTrotVsGalDelta = d;

      const tY = trot[torsoIdx].m[13];
      const gY = gal[torsoIdx].m[13];
      if (tY < trotMinY) trotMinY = tY;
      if (tY > trotMaxY) trotMaxY = tY;
      if (gY < galMinY) galMinY = gY;
      if (gY > galMaxY) galMaxY = gY;

      // Pitch proxy from torso up-vector Z component
      const tPitch = upVec(trot[torsoIdx].m)[2];
      const gPitch = upVec(gal[torsoIdx].m)[2];
      if (tPitch < trotMinPitch) trotMinPitch = tPitch;
      if (tPitch > trotMaxPitch) trotMaxPitch = tPitch;
      if (gPitch < galMinPitch) galMinPitch = gPitch;
      if (gPitch > galMaxPitch) galMaxPitch = gPitch;

      // Fore-pair leg swing angle proxy (column 1 Z component of leg matrix)
      trotFA.push(upVec(trot[foreAIdx].m)[2]);
      trotFB.push(upVec(trot[foreBIdx].m)[2]);
      galFA.push(upVec(gal[foreAIdx].m)[2]);
      galFB.push(upVec(gal[foreBIdx].m)[2]);
    }

    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    const mTA = mean(trotFA), mTB = mean(trotFB), mGA = mean(galFA), mGB = mean(galFB);
    let nT = 0, dTA = 0, dTB = 0, nG = 0, dGA = 0, dGB = 0;
    for (let s = 0; s < N; s++) {
      const aT = trotFA[s] - mTA, bT = trotFB[s] - mTB;
      nT += aT * bT; dTA += aT * aT; dTB += bT * bT;
      const aG = galFA[s] - mGA, bG = galFB[s] - mGB;
      nG += aG * bG; dGA += aG * aG; dGB += bG * bG;
    }
    trotForeCorr = nT / (Math.sqrt(dTA * dTB) || 1);
    galForeCorr = nG / (Math.sqrt(dGA * dGB) || 1);

    const trotLiftRange = trotMaxY - trotMinY;
    const galLiftRange = galMaxY - galMinY;
    const trotPitchRange = trotMaxPitch - trotMinPitch;
    const galPitchRange = galMaxPitch - galMinPitch;

    assert.ok(maxTrotVsGalDelta > 0.25, `${key}: trot vs gallop matrices should differ strongly (${maxTrotVsGalDelta.toFixed(3)})`);
    assert.ok(galLiftRange > trotLiftRange + 0.05, `${key}: gallop suspension lift (${galLiftRange.toFixed(4)}) should exceed trot (${trotLiftRange.toFixed(4)})`);
    assert.ok(galPitchRange > trotPitchRange + 0.08, `${key}: gallop spine pitch flex (${galPitchRange.toFixed(4)}) should exceed trot (${trotPitchRange.toFixed(4)})`);
    assert.ok(trotForeCorr < -0.5, `${key}: trot forelegs should alternate in anti-phase (corr=${trotForeCorr.toFixed(3)})`);
    assert.ok(galForeCorr > 0.7, `${key}: gallop forelegs should bound together as a fore-pair (corr=${galForeCorr.toFixed(3)})`);
  }
});

test('winged flyers alternate between power-flap bursts and low-amplitude soaring glides and bank sharply into turns', () => {
  for (const key of FLYER_KEYS) {
    const def = MOBS.get(key)!;
    const parts = def.parts;
    const wingIdx = findPartIndex(parts, (p) => p.a === 'wingA2') >= 0
      ? findPartIndex(parts, (p) => p.a === 'wingA2')
      : findPartIndex(parts, (p) => p.a === 'wingA');
    const bodyIdx = findPartIndex(parts, (p) => !p.a || p.a === 'breath');
    assert.ok(wingIdx >= 0, `${key} should have an articulated wing part`);
    assert.ok(bodyIdx >= 0, `${key} should have a central body part`);

    // Measure wingtip Y-range across sliding 0.55s windows over a full 3.5s cycle (id = 7)
    const id = 7;
    const samples = 70;
    const ys: number[] = [];
    for (let i = 0; i < samples; i++) {
      const t = i * 0.05;
      const frame = captureFrame(key, t, [24, 64, 24], { id, moving: 3.4, vy: 0, onGround: false });
      assertAllFinite(frame, `${key} flight t=${t.toFixed(2)}`);
      ys.push(frame[wingIdx].m[13]);
    }
    const win = 10; // 0.50s window
    let maxWinRange = 0;
    let minWinRange = Infinity;
    let minWinTime = 0;
    for (let i = 0; i <= samples - win; i++) {
      let lo = Infinity, hi = -Infinity;
      for (let j = i; j < i + win; j++) {
        if (ys[j] < lo) lo = ys[j];
        if (ys[j] > hi) hi = ys[j];
      }
      const range = hi - lo;
      if (range > maxWinRange) maxWinRange = range;
      if (range < minWinRange) { minWinRange = range; minWinTime = (i + win * 0.5) * 0.05; }
    }
    assert.ok(maxWinRange > 0.15, `${key}: power-flap window should show active wingbeat amplitude (${maxWinRange.toFixed(4)})`);
    assert.ok(
      minWinRange < maxWinRange * 0.35,
      `${key}: soaring glide window (${minWinRange.toFixed(4)}) should be much calmer than power-flap burst (${maxWinRange.toFixed(4)})`,
    );

    // Climbing sharply during the glide window must suppress glide and restore power-flapping
    let climbLo = Infinity, climbHi = -Infinity;
    for (let j = -5; j <= 5; j++) {
      const t = Math.max(0, minWinTime + j * 0.05);
      const frame = captureFrame(key, t, [24, 64, 24], { id, moving: 3.4, vy: 2.6, onGround: false });
      const y = frame[wingIdx].m[13];
      if (y < climbLo) climbLo = y;
      if (y > climbHi) climbHi = y;
    }
    assert.ok(
      climbHi - climbLo > minWinRange * 1.8,
      `${key}: sharp climb should suppress soaring glide into power-flap (${(climbHi - climbLo).toFixed(4)} vs glide ${minWinRange.toFixed(4)})`,
    );

    // Sharp turn banking: turning left (ry > pry) vs right (ry < pry) must produce opposite-signed roll
    const leftTurn = captureFrame(key, 1.0, [24, 64, 24], { id, moving: 3.6, ry: 0.18, pry: 0, onGround: false });
    const rightTurn = captureFrame(key, 1.0, [24, 64, 24], { id, moving: 3.6, ry: -0.18, pry: 0, onGround: false });
    const uL = upVec(leftTurn[bodyIdx].m);
    const uR = upVec(rightTurn[bodyIdx].m);
    const rollL = Math.atan2(uL[0], uL[1]);
    const rollR = Math.atan2(uR[0], uR[1]);
    assert.ok(Math.abs(rollL) > 0.25 && Math.abs(rollR) > 0.25, `${key}: turning should bank sharply (L=${rollL.toFixed(3)}, R=${rollR.toFixed(3)})`);
    assert.ok(rollL * rollR < 0, `${key}: left and right turns must bank in opposite directions (L=${rollL.toFixed(3)}, R=${rollR.toFixed(3)})`);
  }
});

test('all 9 elders render cleanly with clamped glow, exhibit threat posture when player approaches, and articulate attack choreography', () => {
  for (const key of ELDER_KEYS) {
    const def = MOBS.get(key)!;
    assert.ok(def.elder, `${key} should have ElderSpec`);
    const attackKind = def.elder.attacks[0]?.t ?? 'slam';

    // Far idle vs near threat posture
    const far = captureFrame(key, 1.2, [28, 64, 28]);
    const near = captureFrame(key, 1.2, [2.5, 64, 4.0]);
    assertAllFinite(far, `${key} far idle`);
    assertAllFinite(near, `${key} near threat`);
    assert.equal(far.length, def.parts.length);

    // Emissive strictly clamped <= 1.15 so zero white-out bloom
    for (const box of near) {
      assert.ok(box.e <= 1.15 + 1e-6, `${key}: near threat emissive (${box.e.toFixed(3)}) exceeded 1.15 clamp`);
    }

    const threatDelta = maxMatrixDelta(far, near);
    assert.ok(threatDelta > 0.04, `${key}: elder should shift into threat posture as player approaches (delta=${threatDelta.toFixed(4)})`);

    // Active ElderState attack choreography: windup and strike must both articulate distinctly and stay finite/clamped
    const windup = captureFrame(key, 1.2, [2.5, 64, 4.0], {
      boss: { kind: attackKind, pose: 1, ppose: 1, wind: 0.88, pwind: 0.88, strike: 0, pstrike: 0 },
    });
    const strike = captureFrame(key, 1.2, [2.5, 64, 4.0], {
      boss: { kind: attackKind, pose: 1, ppose: 1, wind: 0, pwind: 0, strike: 0.85, pstrike: 0.85 },
    });
    assertAllFinite(windup, `${key} windup (${attackKind})`);
    assertAllFinite(strike, `${key} strike (${attackKind})`);

    for (const box of windup) {
      assert.ok(box.e <= 1.15 + 1e-6, `${key}: windup emissive (${box.e.toFixed(3)}) exceeded 1.15 clamp`);
    }
    for (const box of strike) {
      assert.ok(box.e <= 1.15 + 1e-6, `${key}: strike emissive (${box.e.toFixed(3)}) exceeded 1.15 clamp`);
    }

    const windDelta = maxMatrixDelta(near, windup);
    const strikeDelta = maxMatrixDelta(windup, strike);
    assert.ok(windDelta > 0.12, `${key}: elder ${attackKind} windup should articulate strongly (delta=${windDelta.toFixed(4)})`);
    assert.ok(strikeDelta > 0.12, `${key}: elder ${attackKind} strike should snap distinctly from windup (delta=${strikeDelta.toFixed(4)})`);
  }
});

test('dynamic combat hit-flash and directional knockback recoil tilt away from strike vector and decay cleanly to zero', () => {
  const testKeys = ['frost_stalker', 'gloomshade', 'crag_bat', 'elder_knight'] as const;
  for (const key of testKeys) {
    const def = MOBS.get(key)!;
    const headIdx = findPartIndex(def.parts, (p) => p.a === 'head');
    assert.ok(headIdx >= 0, `${key} should have a head part`);

    // Neutral unhurt frames from each side (keep player far enough to avoid cLook differences confounding directional recoil)
    const baseFront = captureFrame(key, 1.0, [0, 64, 20], { hurt: 0 });
    const baseBack = captureFrame(key, 1.0, [0, 64, -20], { hurt: 0 });
    const baseLeft = captureFrame(key, 1.0, [20, 64, 0], { hurt: 0 });
    const baseRight = captureFrame(key, 1.0, [-20, 64, 0], { hurt: 0 });

    // Fresh hit (hurt = 0.22) from front (+Z), back (-Z), left (+X), right (-X)
    const hitFront = captureFrame(key, 1.0, [0, 64, 20], { hurt: 0.22 });
    const hitBack = captureFrame(key, 1.0, [0, 64, -20], { hurt: 0.22 });
    const hitLeft = captureFrame(key, 1.0, [20, 64, 0], { hurt: 0.22 });
    const hitRight = captureFrame(key, 1.0, [-20, 64, 0], { hurt: 0.22 });

    assertAllFinite(hitFront, `${key} hitFront`);
    assertAllFinite(hitBack, `${key} hitBack`);
    assertAllFinite(hitLeft, `${key} hitLeft`);
    assertAllFinite(hitRight, `${key} hitRight`);

    // Peak hit-flash on fresh hit + smooth decay to 0 at hurt = 0
    assert.ok(hitFront[0].flash >= 0.95, `${key}: fresh hit flash should peak >= 0.95, got ${hitFront[0].flash.toFixed(3)}`);
    assert.equal(baseFront[0].flash, 0, `${key}: unhurt flash must be exactly 0`);
    const hitMid = captureFrame(key, 1.0, [0, 64, 20], { hurt: 0.11 });
    assert.ok(
      hitMid[0].flash > 0.15 && hitMid[0].flash < hitFront[0].flash,
      `${key}: mid-recovery flash (${hitMid[0].flash.toFixed(3)}) should decay smoothly below peak (${hitFront[0].flash.toFixed(3)})`,
    );

    // Non-boss rim-glow kick on hit (clamped <= 1.15 on elders)
    const baseMaxE = Math.max(...baseFront.map((b) => b.e));
    const hitMaxE = Math.max(...hitFront.map((b) => b.e));
    if (def.elder) {
      assert.ok(hitMaxE <= 1.15 + 1e-6, `${key}: elder hit glow must stay <= 1.15 (${hitMaxE.toFixed(3)})`);
    } else {
      assert.ok(hitMaxE > baseMaxE + 0.05, `${key}: fresh hit should add crisp rim-glow kick (${baseMaxE.toFixed(3)} -> ${hitMaxE.toFixed(3)})`);
    }

    // Front hit knocks head toward -Z; back hit knocks head toward +Z (opposite signs!)
    const dzFront = hitFront[headIdx].m[14] - baseFront[headIdx].m[14];
    const dzBack = hitBack[headIdx].m[14] - baseBack[headIdx].m[14];
    assert.ok(dzFront < -0.08, `${key}: front hit should recoil head backward (-Z), got dz=${dzFront.toFixed(4)}`);
    assert.ok(dzBack > 0.08, `${key}: back hit should recoil head forward (+Z), got dz=${dzBack.toFixed(4)}`);

    // Left (+X) hit rolls head toward -X; right (-X) hit rolls head toward +X (opposite signs!)
    const dxLeft = hitLeft[headIdx].m[12] - baseLeft[headIdx].m[12];
    const dxRight = hitRight[headIdx].m[12] - baseRight[headIdx].m[12];
    assert.ok(dxLeft < -0.06, `${key}: left (+X) hit should recoil head toward -X, got dx=${dxLeft.toFixed(4)}`);
    assert.ok(dxRight > 0.06, `${key}: right (-X) hit should recoil head toward +X, got dx=${dxRight.toFixed(4)}`);
  }

  // Weight-tier recoil scaling: agile creature tilts more sharply than its scaled Elder, and Boss recoils with heavy poise
  const agileBase = captureFrame('frost_stalker', 1.0, [0, 64, 20], { hurt: 0 });
  const agileHit = captureFrame('frost_stalker', 1.0, [0, 64, 20], { hurt: 0.22 });
  const elderBase = captureFrame('elder_stalker', 1.0, [0, 64, 20], { hurt: 0 });
  const elderHit = captureFrame('elder_stalker', 1.0, [0, 64, 20], { hurt: 0.22 });
  const bossBase = captureFrame('b_colossus', 1.0, [0, 64, 20], { hurt: 0, boss: { wind: 0, strike: 0, pose: 0 } });
  const bossHit = captureFrame('b_colossus', 1.0, [0, 64, 20], { hurt: 0.22, boss: { wind: 0, strike: 0, pose: 0 } });

  const agilePitch = Math.abs(upVec(agileHit[0].m)[2] - upVec(agileBase[0].m)[2]);
  const elderPitch = Math.abs(upVec(elderHit[0].m)[2] - upVec(elderBase[0].m)[2]);
  const bossPitch = Math.abs(upVec(bossHit[0].m)[2] - upVec(bossBase[0].m)[2]);
  assert.ok(
    agilePitch > elderPitch && elderPitch > bossPitch,
    `recoil pitch should scale by weight tier: agile (${agilePitch.toFixed(3)}) > elder (${elderPitch.toFixed(3)}) > boss (${bossPitch.toFixed(3)})`,
  );
});
