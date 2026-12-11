// Comprehensive unit tests for Era III Weapon-Tech:
// 1. Refractor Prism-Beam Focus (multi-pylon refraction + 35%/bounce damage scaling)
// 2. Deployable Floating Crystal Sentry Totems (cap, auto-target/fire, cooldown, expiry)
// 3. Wing Altitude-Scaled Meteor Dive-Slam (radius/damage curves, MS_LOOSE, launch, seismic FX)
// 4. BeamView GPU shader rendering (dark-core + clamped HDR <= 2.2, 0 BoxGeometry, clean disposal)
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { B } from '../../src/data/blocks';
import { wingOf } from '../../src/data/mobility';
import { MS_LOOSE } from '../../src/data/states';
import { BEAM_HDR_CAP, BeamView } from '../../src/render/beamView';
import { STEP } from '../../src/sim/clock';
import type { ChunkSource } from '../../src/sim/chunksource';
import { BURST, type Fx, type Sink } from '../../src/sim/fx';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { sendTp } from '../../src/sim/travel';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';
import {
  DIVE_SLAM_MAX_RADIUS,
  DIVE_SLAM_MIN_RADIUS,
  REFRACTOR_BOUNCE_AMP,
  REFRACTOR_MAX_BOUNCES,
  SENTRY_DURATION_S,
  SENTRY_FIRE_CD_S,
  SENTRY_MAX_PER_PLAYER,
  deploySentryTotem,
  fireRefractorBeam,
  getPlayerSentries,
  resolveMeteorDiveSlam,
  tickSentryTotems,
  type DiveSlamFx,
  type PrismBeamFx,
} from '../../src/sim/weaponTech';

const NO_SOURCE: ChunkSource = {
  request() {},
  cancel() {},
  poll: () => [],
  pending: 0,
  dispose() {},
};

function mapStore(blocks: Map<string, number>, floorY = 10): RealmStore {
  return {
    onChange: null,
    getBlock: (x, y, z) => blocks.get(`${x},${y},${z}`) ?? (y >= 0 && y <= floorY ? B.stone : 0),
    ready: () => true,
    topY: () => floorY,
    biomeAt: () => 0,
    setBlock: (x, y, z, id) => {
      blocks.set(`${x},${y},${z}`, id);
      return true;
    },
    getEnt: (): BlockEnt | null => null,
    setEnt: (): BlockEnt | null => null,
    removeEnt() {},
    sky: () => 15,
    block: () => 0,
    chunkEnts: () => null,
    areaReady: () => true,
    touch() {},
  };
}

const worldRecord = (): WorldRecord => ({
  format: 2,
  id: 'w_tech',
  name: 'WeaponTechTest',
  seed: 42,
  seedText: '42',
  created: 0,
  played: 0,
  owner: 'local',
  palettes: [],
  names: {},
  state: {
    clock: 0.25,
    tick: 1200,
    rnd: 7777,
    flags: [],
    quest: 0,
    events: { a: null, k: 0, g: 0, l: -10 },
    homes: [],
    worldSpawn: [0, 0],
    gates: [],
    summons: [],
    owed: {},
  },
});

function setupSim(blocks: Map<string, number>) {
  const fx: Fx[] = [];
  const store = mapStore(blocks, 10);
  const sink: Sink = {
    emit(_to, e) {
      fx.push(e);
    },
    send() {},
    broadcast() {},
  };
  const sim = new Sim(
    worldRecord(),
    { cheats: true, maxPlayers: 8, solo: false, manual: true },
    {
      sink,
      chunks: NO_SOURCE,
      edits: new EditMaps(new MemStorage(), []),
      store: () => store,
      log() {},
      requestSave() {},
    },
  );
  const p = sim.join('p1', 'PrismMage', null, false);
  p.loading = false;
  p.clientReady = true;
  p.arriving = -1;
  p.body.teleport(0.5, 11, 0.5);
  sendTp(sim, p, false);
  p.grounded = true;
  p.fallPeak = 11;
  p.riseY = 11;
  p.riseTick = sim.tick;
  return { sim, p, fx };
}

test('Refractor Prism-Beam with 0 pylons pierces multiple hostiles along 24-block laser and emits pbm FX', () => {
  const blocks = new Map<string, number>();
  const { sim, p, fx } = setupSim(blocks);
  const realm = sim.realms[0];

  const m1 = realm.mobs.spawn('ashen_raider', 6.5, 11, 0.5)!;
  const m2 = realm.mobs.spawn('ashen_raider', 14.5, 11, 0.5)!;
  const mFar = realm.mobs.spawn('ashen_raider', 32.5, 11, 0.5)!;
  for (const m of [m1, m2, mFar]) m.hp = m.maxHp = 500;

  const beamEvents: PrismBeamFx[] = [];
  const segs = fireRefractorBeam(sim, p, 0.5, 11.8, 0.5, 1, 0, 0, 40, {
    emitBeam: (ev) => beamEvents.push(ev),
  });

  assert.equal(segs.length, 1, '0 pylons produces exactly 1 straight beam segment');
  assert.equal(segs[0].bounces, 0);
  assert.equal(segs[0].damage, 40);
  assert.ok(Math.abs(segs[0].bx - 24.5) < 0.05, 'unobstructed beam reaches 24 blocks');
  assert.ok(m1.hp < 500 && m2.hp < 500, 'beam must pierce both hostiles along the 24-block segment');
  assert.equal(mFar.hp, 500, 'hostile beyond 24-block range must not be hit');

  assert.equal(beamEvents.length, 1, 'emitBeam callback receives pbm packet');
  assert.equal(beamEvents[0][0], 'pbm');
  assert.equal(beamEvents[0][8], 0);
  assert.ok(
    fx.some((e) => (e as unknown as PrismBeamFx)[0] === 'pbm'),
    'sim.sink receives pbm FX packet',
  );
});

test('Refractor Prism-Beam bounces through 1, 2, 3, and capped 4 unique resonance_pylons with +35%/bounce damage scaling', () => {
  // Pylon chain spaced within 18 blocks of each previous node
  const pylonCoords: readonly [number, number, number][] = [
    [8, 11, 0],   // P1
    [8, 11, 10],  // P2 (10 blocks from P1)
    [18, 11, 10], // P3 (10 blocks from P2)
    [18, 11, 0],  // P4 (10 blocks from P3)
    [28, 11, 0],  // P5 (10 blocks from P4 — must be ignored because maxBounces = 4)
  ];

  // Target placed 6 blocks past the last active pylon in each trial so only the final segment hits it
  const targetByCount: readonly [number, number, number][] = [
    [10.5, 11, 0.5],   // 0 pylons: straight ahead on +X ray
    [8.5, 11, -6.5],   // 1 pylon (P1 at 8,11,0): off the initial +X ray, 7 blocks from P1
    [2.5, 11, 16.5],   // 2 pylons (P2 at 8,11,10): off P1->P2, ~8.8 blocks from P2
    [24.5, 11, 16.5],  // 3 pylons (P3 at 18,11,10): ~8.8 blocks from P3
    [24.5, 11, -6.5],  // 4+ pylons (P4 at 18,11,0): ~8.8 blocks from P4
  ];

  const baseDmg = 100;
  const dmgTakenByBounce: number[] = [];

  for (const pylonCount of [0, 1, 2, 3, 4, 5]) {
    const blocks = new Map<string, number>();
    for (let i = 0; i < pylonCount; i++) {
      const [px, py, pz] = pylonCoords[i];
      blocks.set(`${px},${py},${pz}`, B.resonance_pylon);
    }
    const { sim, p } = setupSim(blocks);
    const realm = sim.realms[0];

    const expectedBounces = Math.min(pylonCount, REFRACTOR_MAX_BOUNCES);
    const [tx, ty, tz] = targetByCount[expectedBounces];
    // Flesh mob (ashen_raider) has 1.0x multiplier against 'loose' harm, giving crisp linear damage check
    const target = realm.mobs.spawn('ashen_raider', tx, ty, tz)!;
    target.hp = target.maxHp = 2000;

    const emitted: PrismBeamFx[] = [];
    const segs = fireRefractorBeam(sim, p, 0.5, 11.8, 0.5, 1, 0, 0, baseDmg, {
      emitBeam: (ev) => emitted.push(ev),
    });

    assert.equal(
      segs.length,
      expectedBounces + 1,
      `${pylonCount} pylons -> ${expectedBounces} bounces -> ${expectedBounces + 1} beam segments`,
    );
    assert.equal(emitted.length, segs.length, 'every beam segment emits a pbm FX packet');

    const lastSeg = segs[segs.length - 1];
    assert.equal(lastSeg.bounces, expectedBounces, `final segment reports bounces=${expectedBounces}`);
    const expectedRaw = baseDmg * (1 + expectedBounces * REFRACTOR_BOUNCE_AMP);
    assert.ok(
      Math.abs(lastSeg.damage - expectedRaw) < 1e-6,
      `bounce ${expectedBounces} damage=${lastSeg.damage} must equal ${expectedRaw}`,
    );

    const dealt = 2000 - target.hp;
    assert.ok(dealt > 0, `target must be damaged at ${pylonCount} pylons (dealt=${dealt})`);
    if (pylonCount <= 4) {
      dmgTakenByBounce.push(dealt);
    } else {
      // 5 placed pylons caps at 4 unique bounces -> identical damage to 4 pylons
      assert.equal(dealt, dmgTakenByBounce[4], '5th placed pylon must not exceed 4-bounce cap');
    }

    // Verify all visited pylon endpoints are unique
    const visitedVertices = new Set<string>();
    for (let i = 0; i < segs.length - 1; i++) {
      const k = `${segs[i].bx.toFixed(2)},${segs[i].by.toFixed(2)},${segs[i].bz.toFixed(2)}`;
      assert.equal(visitedVertices.has(k), false, `pylon vertex ${k} must not be revisited`);
      visitedVertices.add(k);
    }
  }

  // Strictly increasing damage from 0 -> 1 -> 2 -> 3 -> 4 bounces (1.00x -> 1.35x -> 1.70x -> 2.05x -> 2.40x)
  for (let i = 1; i < dmgTakenByBounce.length; i++) {
    assert.ok(
      dmgTakenByBounce[i] > dmgTakenByBounce[i - 1],
      `bounce ${i} dealt ${dmgTakenByBounce[i]} must exceed bounce ${i - 1} dealt ${dmgTakenByBounce[i - 1]}`,
    );
  }
});

test('Refractor Prism-Beam terminal bounce prioritizes bosses over regular hostiles', () => {
  const blocks = new Map<string, number>();
  blocks.set('8,11,0', B.resonance_pylon);
  const { sim, p } = setupSim(blocks);
  const realm = sim.realms[0];

  // Closer regular mob vs slightly farther boss: boss must win priority!
  const grunt = realm.mobs.spawn('ashen_raider', 8.5, 11, 5.5)!;
  const boss = realm.mobs.spawn('b_sovereign', 8.5, 11, -10.5)!;
  grunt.hp = grunt.maxHp = 1000;
  boss.hp = boss.maxHp = 5000;

  const segs = fireRefractorBeam(sim, p, 0.5, 11.8, 0.5, 1, 0, 0, 80);
  assert.equal(segs.length, 2);
  assert.ok(boss.hp < 5000, 'terminal refracted segment must prioritize and strike the boss');
  assert.equal(grunt.hp, 1000, 'off-axis regular hostile should not steal priority from boss');
});

test('Deployable Sentry Totems enforce max-3 cap, auto-target/fire within 16 blocks, respect 0.85s cooldown, and expire after 25s', () => {
  const blocks = new Map<string, number>();
  const { sim, p } = setupSim(blocks);
  const realm = sim.realms[0];

  const s1 = deploySentryTotem(sim, p, 2.5, 11, 0.5);
  const s2 = deploySentryTotem(sim, p, 4.5, 11, 0.5);
  const s3 = deploySentryTotem(sim, p, 6.5, 11, 0.5);
  assert.equal(getPlayerSentries(sim, p.id).length, SENTRY_MAX_PER_PLAYER);
  assert.equal(s1.life, SENTRY_DURATION_S);

  // Deploying a 4th sentry evicts the oldest (s1)
  const s4 = deploySentryTotem(sim, p, 8.5, 11, 0.5);
  const activeList = getPlayerSentries(sim, p.id);
  assert.equal(activeList.length, SENTRY_MAX_PER_PLAYER, 'player is capped at 3 active Sentry Totems');
  assert.equal(activeList.some((s) => s.id === s1.id), false, 'oldest sentry s1 must be evicted');
  assert.deepEqual(
    activeList.map((s) => s.id),
    [s2.id, s3.id, s4.id],
  );

  // Hostile outside 16-block range should not be fired upon
  const outOfRange = realm.mobs.spawn('stonegnawer', 40.5, 11, 0.5)!;
  outOfRange.hp = outOfRange.maxHp = 300;
  assert.equal(tickSentryTotems(sim, 0.05), 0, 'sentries do not fire at hostiles beyond 16 blocks');

  // Hostile within 16 blocks gets targeted and fired upon by all 3 sentries
  const foe = realm.mobs.spawn('stonegnawer', 12.5, 11, 0.5)!;
  foe.hp = foe.maxHp = 400;
  const firedFirst = tickSentryTotems(sim, 0.05);
  assert.equal(firedFirst, 3, 'all 3 active sentries auto-fire crystal bolts at nearby hostile');
  assert.equal(realm.proj.alive, 3, '3 crystal bolt projectiles are in flight');

  // Cooldown check: 0.3s later (< 0.85s) must NOT fire again
  assert.equal(tickSentryTotems(sim, 0.3), 0, 'sentries respect 0.85s fire cooldown');

  // Advance projectiles so bolts strike the hostile
  for (let i = 0; i < 30; i++) realm.proj.tick(STEP);
  assert.ok(foe.hp < 400, 'sentry crystal bolts damage the targeted hostile');

  // Remaining cooldown passes -> fires again
  const firedSecond = tickSentryTotems(sim, SENTRY_FIRE_CD_S);
  assert.equal(firedSecond, 3, 'sentries fire again once 0.85s cooldown elapses');

  // Advance past 25s lifetime -> all sentries expire cleanly
  tickSentryTotems(sim, SENTRY_DURATION_S + 1);
  assert.equal(getPlayerSentries(sim, p.id).length, 0, 'sentries expire cleanly after 25s duration');
  assert.equal(tickSentryTotems(sim, 1.0), 0, 'expired sentries no longer fire');
});

test('Wing Altitude-Scaled Meteor Dive-Slam scales radius & damage, applies MS_LOOSE, launches non-bosses, and emits seismic FX', () => {
  const blocks = new Map<string, number>();
  const { sim, p, fx } = setupSim(blocks);
  const realm = sim.realms[0];

  // Without wings -> does not trigger
  const noWingRes = resolveMeteorDiveSlam(sim, p, 14);
  assert.equal(noWingRes.triggered, false, 'dive-slam requires equipped wings');

  // Equip Stormplume wings
  const stormWings = wingOf('stormplume_wings');
  assert.ok(stormWings, 'stormplume_wings spec exists');
  p.body.wing = stormWings;

  // Drop height < 8 -> does not trigger
  const tooLow = resolveMeteorDiveSlam(sim, p, 7.5);
  assert.equal(tooLow.triggered, false, 'dive-slam requires dropHeight >= 8');

  // Compare radius & damage scaling across dropHeight = 8, 20, 60
  const baseDmg = 50;
  const res8 = resolveMeteorDiveSlam(sim, p, 8, { baseDmg });
  assert.equal(res8.triggered, true);
  assert.equal(res8.radius, DIVE_SLAM_MIN_RADIUS);
  assert.ok(Math.abs(res8.damage - baseDmg * (1 + 8 / 18)) < 1e-6);

  // Spawn an armored non-boss hostile (stonegnawer), a boss (b_sovereign), and a distant hostile
  const armoredMob = realm.mobs.spawn('stonegnawer', 4.5, 11, 0.5)!;
  armoredMob.hp = armoredMob.maxHp = 2000;
  armoredMob.onGround = true;
  armoredMob.vy = 0;

  const boss = realm.mobs.spawn('b_sovereign', -4.5, 11, 0.5)!;
  boss.hp = boss.maxHp = 8000;
  boss.onGround = true;
  boss.vy = 0;

  const farMob = realm.mobs.spawn('stonegnawer', 25.5, 11, 0.5)!;
  farMob.hp = farMob.maxHp = 2000;

  const diveEvents: DiveSlamFx[] = [];
  fx.length = 0;
  const res20 = resolveMeteorDiveSlam(sim, p, 20, {
    baseDmg,
    emitDive: (ev) => diveEvents.push(ev),
  });

  assert.equal(res20.triggered, true);
  assert.ok(Math.abs(res20.radius - (4.5 + 12 * 0.24)) < 1e-6, 'radius scales linearly with altitude above 8');
  assert.ok(Math.abs(res20.damage - baseDmg * (1 + 20 / 18)) < 1e-6, 'damage scales with altitude');
  assert.ok(res20.radius > res8.radius && res20.damage > res8.damage, 'higher dive yields larger radius & damage');

  assert.equal(res20.hits, 2, 'hits both armored hostile and boss inside shockwave radius');
  assert.ok(armoredMob.hp < 2000 && boss.hp < 8000, 'targets inside radius take dive-slam damage');
  assert.equal(farMob.hp, 2000, 'target outside shockwave radius is untouched');

  assert.ok((armoredMob.st & MS_LOOSE) !== 0, 'non-boss armored hostile receives MS_LOOSE armor-break');
  assert.ok((boss.st & MS_LOOSE) !== 0, 'boss receives MS_LOOSE armor-break');
  assert.ok(armoredMob.vy > 5 && !armoredMob.onGround, 'non-boss hostile is launched upward');
  assert.equal(boss.vy, 0, 'boss must not be launched upward');

  // Verify seismic FX: BURST.slamRing + dm_dive + slam sound
  assert.ok(
    fx.some((e) => e[0] === 'p' && e[1] === BURST.slamRing),
    'emits BURST.slamRing seismic shockwave',
  );
  assert.equal(diveEvents.length, 1, 'emitDive callback receives dm_dive packet');
  assert.equal(diveEvents[0][0], 'dm_dive');
  assert.ok(
    fx.some((e) => e[0] === 's' && e[1] === 'slam'),
    'emits slam sound FX',
  );

  // Extreme altitude clamps cleanly at max radius (12.0) and max altitude multiplier (1 + 2.5 = 3.5x)
  const res60 = resolveMeteorDiveSlam(sim, p, 60, { baseDmg });
  assert.equal(res60.radius, DIVE_SLAM_MAX_RADIUS, 'shockwave radius clamps at 12.0 blocks');
  assert.ok(Math.abs(res60.damage - baseDmg * 3.5) < 1e-6, 'damage altitude multiplier clamps at 3.5x');
});

test('BeamView renders dark-core clamped HDR <= 2.2 prism beams and sculpted BoxGeometry-free Sentry Totems with clean disposal', () => {
  const scene = new THREE.Scene();
  const view = new BeamView(scene, 8, 6);

  assert.ok(scene.children.includes(view.root), 'BeamView attaches root group to scene');

  // Spawn multi-bounce beams (bounce 0, 1, 2, 4)
  view.spawnBeam(0, 12, 0, 8, 12, 0, 0x6ce8ff, 0);
  view.spawnBeam(8, 12, 0, 8, 12, 10, 0x6ce8ff, 1);
  view.spawnBeam(8, 12, 10, 18, 12, 10, 0x6ce8ff, 2);
  view.spawnBeam(18, 12, 10, 24, 12, 10, 0x6ce8ff, 4);
  assert.equal(view.activeBeamCount, 4);

  // Spawn sculpted crystalline Sentry Totems
  view.spawnSentry(1, 2, 11, 2, 0x72f0ff);
  view.spawnSentry(2, -3, 11, 5, 0xf27dff);
  assert.equal(view.activeSentryCount, 2);
  assert.equal(view.hasSentry(1), true);

  // Inspect every mesh in BeamView: ZERO BoxGeometry, clamped HDR <= 2.2 ShaderMaterials!
  let meshCount = 0;
  let shaderCount = 0;
  view.root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    meshCount++;
    assert.equal(
      obj.geometry instanceof THREE.BoxGeometry,
      false,
      'BeamView must never use BoxGeometry',
    );
    assert.ok(
      obj.material instanceof THREE.ShaderMaterial,
      'BeamView meshes use custom GLSL ShaderMaterials',
    );
    const mat = obj.material as THREE.ShaderMaterial;
    shaderCount++;
    assert.equal(mat.toneMapped, false, 'HDR ShaderMaterial disables toneMapping');
    assert.ok(mat.uniforms.uPeakCap, 'ShaderMaterial declares uPeakCap uniform');
    assert.ok(
      (mat.uniforms.uPeakCap.value as number) <= BEAM_HDR_CAP,
      `uPeakCap must be <= ${BEAM_HDR_CAP}`,
    );
    assert.ok(
      mat.fragmentShader.includes('2.2'),
      'fragment shader enforces strict <= 2.2 HDR ceiling',
    );
    for (const key of ['uCoreColor', 'uBaseColor', 'uRimColor', 'uAccentColor']) {
      const u = mat.uniforms[key];
      if (u && u.value instanceof THREE.Color) {
        const c = u.value as THREE.Color;
        assert.ok(
          c.r <= BEAM_HDR_CAP + 1e-4 && c.g <= BEAM_HDR_CAP + 1e-4 && c.b <= BEAM_HDR_CAP + 1e-4,
          `${key} RGB channels must stay <= ${BEAM_HDR_CAP}`,
        );
      }
    }
  });
  assert.ok(meshCount >= 20, `expected pooled beam + sentry meshes (got ${meshCount})`);
  assert.equal(shaderCount, meshCount, 'every BeamView mesh is shader-driven');

  // Verify Sentry Totem hovers and rotates cleanly over update(dt, time)
  const sentryGroup = view.getSentryGroup(1)!;
  const hoverChild = sentryGroup.children[0];
  const y0 = hoverChild.position.y;
  view.update(0.1, 0.5);
  const y1 = hoverChild.position.y;
  view.update(0.1, 1.1);
  const y2 = hoverChild.position.y;
  assert.ok(y0 !== y1 || y1 !== y2, 'Sentry Totem hovers smoothly on update()');

  // Beams expire back to pool after lifetime elapses
  view.update(1.0, 2.1);
  assert.equal(view.activeBeamCount, 0, 'expired beams return cleanly to pool');

  // Removing a sentry decrements active count
  view.removeSentry(1);
  assert.equal(view.activeSentryCount, 1);
  assert.equal(view.hasSentry(1), false);

  // Clean GPU disposal (and idempotent second call)
  view.dispose();
  assert.equal(view.activeBeamCount, 0);
  assert.equal(view.activeSentryCount, 0);
  assert.equal(scene.children.includes(view.root), false, 'dispose removes root from scene');
  assert.doesNotThrow(() => view.dispose(), 'dispose is idempotent');
});
