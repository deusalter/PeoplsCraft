import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ATTACK_HARM } from '../../src/data/harm';
import { MOBS } from '../../src/data/mobs';
import { harrier } from '../../src/data/models/boss-harrier';
import { seraph } from '../../src/data/models/boss-seraph';
import { abyssal } from '../../src/data/models/boss-abyssal';
import { arbiter } from '../../src/data/models/boss-arbiter';
import { rigOf } from '../../src/data/models/shared';
import { BOSS_KINDS } from '../../src/net/protocol';
import { bossTick, FXM } from '../../src/sim/boss';
import { crew, put } from './codexlib';

test('all 7 unique superboss attack kinds are wired in protocol, harm table, and move kits', () => {
  const expected: Record<string, string | null> = {
    vortex: 'weight',
    lanceWall: null,
    crossGrid: 'loose',
    gravityWell: 'loose',
    voidRifts: 'edge',
    judgementPillars: 'fire',
    solarOrbital: 'fire',
  };
  for (const [kind, harm] of Object.entries(expected)) {
    assert.ok((BOSS_KINDS as readonly string[]).includes(kind), `BOSS_KINDS contains ${kind}`);
    assert.equal(ATTACK_HARM[kind], harm, `ATTACK_HARM[${kind}]`);
  }

  // Each of the 4 optional bosses owns distinct signature mechanics without sharing copy-paste kits
  const kitOf = (key: string) => new Set(MOBS.get(key)!.boss!.phases.flatMap((p) => p.attacks.map((a) => a.t)));
  const harrierKit = kitOf('b_harrier');
  const seraphKit = kitOf('b_seraph');
  const abyssalKit = kitOf('b_abyssal');
  const arbiterKit = kitOf('b_arbiter');

  assert.ok(harrierKit.has('vortex') && !harrierKit.has('beam'));
  assert.ok(seraphKit.has('lanceWall') && seraphKit.has('crossGrid') && !seraphKit.has('beam') && !seraphKit.has('slam'));
  assert.ok(abyssalKit.has('gravityWell') && abyssalKit.has('voidRifts') && !abyssalKit.has('beam'));
  assert.ok(arbiterKit.has('judgementPillars') && arbiterKit.has('solarOrbital') && arbiterKit.has('beam'));
});

test('all 4 optional boss models have valid hierarchical rigs and high solid-armor ratios', () => {
  for (const [name, parts] of [
    ['harrier', harrier],
    ['seraph', seraph],
    ['abyssal', abyssal],
    ['arbiter', arbiter],
  ] as const) {
    assert.ok(parts.length >= 100, `${name} should have rich sculpted anatomy (${parts.length} parts)`);
    const rig = rigOf(parts);
    const names = new Map<string, number>();
    let emissive = 0;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (p.n) names.set(p.n, i);
      if ((p.e ?? 0) > 0) emissive++;
      if (p.par) {
        const pi = names.get(p.par);
        assert.ok(pi !== undefined && pi < i, `${name}[${i}] parent ${p.par} must precede child`);
        assert.equal(rig?.[i], pi, `${name}[${i}] rigOf parent index matches`);
      }
    }
    const solidRatio = 1 - emissive / parts.length;
    assert.ok(solidRatio >= 0.72, `${name} solid armor ratio should be >= 72% (got ${(solidRatio * 100).toFixed(1)}%)`);
  }
});

test('all 7 unique superboss attacks execute end-to-end with telegraphs, physics, and projectiles', () => {
  const cases = [
    ['b_harrier', 'vortex'],
    ['b_seraph', 'lanceWall'],
    ['b_seraph', 'crossGrid'],
    ['b_abyssal', 'gravityWell'],
    ['b_abyssal', 'voidRifts'],
    ['b_arbiter', 'judgementPillars'],
    ['b_arbiter', 'solarOrbital'],
  ] as const;

  for (const [bossKey, atkType] of cases) {
    const r = crew();
    const top = r.store.top;
    r.a.body.teleport(8.5, top, 0.5);
    r.a.body.onGround = true;
    r.a.modes.god = true;
    r.b.body.teleport(-30.5, top, 30.5);

    const def = MOBS.get(bossKey)!;
    const lastPhase = def.boss!.phases.length - 1;
    const atk = def.boss!.phases[lastPhase].attacks.find((a) => a.t === atkType)!;
    assert.ok(atk, `${bossKey} has ${atkType}`);

    const m = put(r, bossKey, 0.5, top + 3, 0.5);
    const b = m.boss!;
    m.hp = Math.max(10, Math.floor(m.maxHp * Math.min(1, def.boss!.phases[lastPhase].below - 0.01)));
    b.altar = [0, top - 1, 0];
    b.init = true;
    b.parts.add(r.a.id);
    b.phase = lastPhase;
    b.atk = atk;
    b.t = 0;
    b.step = 0;
    b.cd = 0;

    let maxProj = 0;
    let pulled = false;
    let sawTelegraph = false;
    let sawMarks = false;
    let completed = false;
    for (let i = 0; i < 480; i++) {
      bossTick(r.realm, m, 1 / 60);
      maxProj = Math.max(maxProj, r.realm.proj.alive);
      if ((b.fxm & FXM.telegraph) !== 0) sawTelegraph = true;
      if (b.marks.length > 0) sawMarks = true;
      if (Math.hypot(r.a.body.kbx, r.a.body.kbz) > 0.05) pulled = true;
      if (b.atk === null) {
        completed = true;
        break;
      }
    }

    assert.ok(completed, `${bossKey} ${atkType} completed cleanly`);
    assert.ok(sawTelegraph, `${bossKey} ${atkType} emitted telegraph flag`);
    if (atkType === 'vortex' || atkType === 'gravityWell') {
      assert.ok(pulled, `${bossKey} ${atkType} applied radial pull force`);
    }
    if (atkType === 'crossGrid' || atkType === 'voidRifts' || atkType === 'judgementPillars') {
      assert.ok(sawMarks, `${bossKey} ${atkType} placed ground danger marks`);
    }
    if (atkType === 'vortex' || atkType === 'lanceWall' || atkType === 'gravityWell' || atkType === 'voidRifts' || atkType === 'solarOrbital') {
      assert.ok(maxProj > 0, `${bossKey} ${atkType} spawned projectiles`);
    }
  }
});

test('slam packs landing zone offset into b.ax/ay/az and floorHazard burns grounded targets only', () => {
  const r = crew();
  const top = r.store.top;
  r.a.body.teleport(6.5, top, 0.5);
  r.a.body.onGround = true;
  r.a.stats.maxHp = 500;
  r.a.stats.hp = 500;
  r.b.body.teleport(12.5, top + 6, 0.5);
  r.b.body.onGround = false;
  r.b.stats.maxHp = 500;
  r.b.stats.hp = 500;

  const def = MOBS.get('b_abyssal')!;
  const slam = def.boss!.phases[0].attacks.find((a) => a.t === 'slam')!;
  const m = put(r, 'b_abyssal', 0.5, top, 0.5);
  const b = m.boss!;
  b.altar = [0, top - 1, 0];
  b.init = true;
  b.parts.add(r.a.id);
  b.parts.add(r.b.id);
  b.phase = 0;
  b.atk = slam;
  b.t = 0;
  b.step = 0;
  b.cd = 0;

  let sawPacked = false;
  let sawHazard = false;
  for (let i = 0; i < 300; i++) {
    bossTick(r.realm, m, 1 / 60);
    if (b.wind > 0.1 && b.ay > 0.15 && Math.hypot(b.ax, b.az) > 0.05) sawPacked = true;
    if ((b.fxm & FXM.floorHazard) !== 0) sawHazard = true;
    if (b.atk === null && b.burnT <= 0) break;
  }

  assert.ok(sawPacked, 'slam windup packs normalized landing offset & radius into b.ax/ay/az');
  assert.ok(sawHazard, 'superboss slam activates FXM.floorHazard');
  assert.ok(r.a.stats.hp < 500, 'grounded player takes slam/floorHazard damage');
  assert.equal(r.b.stats.hp, 500, 'airborne player 6 blocks above arena dodges floorHazard');
});
