// Unit tests for the pure deterministic Terraria-style Armor Set Active Proc Engine (src/sim/setBonuses.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEM_LIST, STYLES, TIERS } from '../../src/data/items';
import { Inventory } from '../../src/sim/inventory';
import {
  HERO_ARMOR_SET_KEYS,
  type SetProcDef,
  type SetProcKind,
  activeSetProc,
  allSetProcs,
  evalAstralSiphon,
  evalBastionShock,
  evalCrucibleNova,
  evalDuelistBlink,
  evalGaleSurge,
  evalPackBlitz,
  evalSkydancerAir,
  evalStormcallerZap,
  setProcFor,
} from '../../src/sim/setBonuses';
import { PlayerStats } from '../../src/sim/stats';

const TIER_KEYS = TIERS.slice(2).map((t) => t.key);

test('every real armor set defined in src/data/items.ts resolves cleanly via setProcFor with valid positive stats', () => {
  const realSets = new Set<string>();
  for (const def of ITEM_LIST) {
    if (def.armor?.set) realSets.add(def.armor.set);
  }
  assert.ok(realSets.size >= 34, `expected at least 34 armor sets (hide + hunter + 8x4 tiers), found ${realSets.size}`);

  const seenKinds = new Set<SetProcKind>();
  for (const setKey of realSets) {
    const proc = setProcFor(setKey);
    assert.ok(proc, `armor set '${setKey}' must resolve in setProcFor`);
    assert.equal(proc.set, setKey);
    assert.ok(proc.tier >= 1 && Number.isInteger(proc.tier), `${setKey} must have positive integer tier`);
    assert.ok(proc.cd > 0, `${setKey} must have positive cooldown`);
    seenKinds.add(proc.kind);

    if (proc.kind === 'bastion_shock') {
      assert.ok((proc.radius ?? 0) > 0 && (proc.dmgMult ?? 0) > 0 && (proc.knock ?? 0) > 0 && (proc.fortifySec ?? 0) > 0);
    } else if (proc.kind === 'gale_surge') {
      assert.ok((proc.buffSec ?? 0) > 0 && (proc.bonusSpeed ?? 0) > 0 && (proc.everyN ?? 0) >= 2);
    } else if (proc.kind === 'astral_siphon') {
      assert.ok((proc.armRestore ?? 0) > 0 && (proc.seekBoltMult ?? 0) > 0 && (proc.range ?? 0) > 0 && (proc.everyN ?? 0) >= 2);
    } else if (proc.kind === 'pack_blitz') {
      assert.ok((proc.blitzSec ?? 0) > 0 && (proc.minionDmgMult ?? 0) > 1 && (proc.healHp ?? 0) > 0);
    } else if (proc.kind === 'skydancer_air') {
      assert.ok((proc.airDmgMul ?? 0) > 1 && (proc.glideDmgMul ?? 0) > (proc.airDmgMul ?? 0) && (proc.wingRefillOnKill ?? 0) > 0);
    } else if (proc.kind === 'duelist_blink') {
      assert.ok((proc.radius ?? 0) > 0 && (proc.resBonus ?? 0) > 0 && (proc.color ?? 0) > 0);
    } else if (proc.kind === 'stormcaller_zap') {
      assert.ok((proc.radius ?? 0) > 0 && (proc.jumps ?? 0) >= 1 && (proc.interval ?? 0) > 0 && (proc.color ?? 0) > 0);
    } else if (proc.kind === 'crucible_nova') {
      assert.ok((proc.radius ?? 0) > 0 && (proc.burnSec ?? 0) > 0 && (proc.healHp ?? 0) > 0 && (proc.knock ?? 0) > 0 && (proc.color ?? 0) > 0);
    }
  }

  for (const coreKind of ['astral_siphon', 'bastion_shock', 'gale_surge', 'pack_blitz'] as const) {
    assert.ok(seenKinds.has(coreKind), `missing core set proc kind '${coreKind}'`);
  }

  // Registry integrity & null-safety
  const all = allSetProcs();
  assert.equal(all.length, new Set(all.map((d) => d.set)).size, 'allSetProcs must not contain duplicate set keys');
  for (const d of all) assert.equal(setProcFor(d.set), d);
  assert.equal(setProcFor(null), null);
  assert.equal(setProcFor(undefined), null);
  assert.equal(setProcFor(''), null);
  assert.equal(setProcFor('does_not_exist'), null);
});

test('equipped full armor sets in PlayerStats.recompute map directly to activeSetProc', () => {
  const cases: [string, [string, string, string], SetProcKind, number][] = [
    ['hide', ['hide_0', 'hide_1', 'hide_2'], 'gale_surge', 1],
    ['iron_melee', ['iron_melee_0', 'iron_melee_1', 'iron_melee_2'], 'bastion_shock', 2],
    ['noctrium_ranged', ['noctrium_ranged_0', 'noctrium_ranged_1', 'noctrium_ranged_2'], 'gale_surge', 6],
    ['prism_magic', ['prism_magic_0', 'prism_magic_1', 'prism_magic_2'], 'astral_siphon', 8],
    ['eclipse_summon', ['eclipse_summon_0', 'eclipse_summon_1', 'eclipse_summon_2'], 'pack_blitz', 9],
  ];
  for (const [expectedSet, pieces, expectedKind, expectedTier] of cases) {
    const inv = new Inventory();
    pieces.forEach((k, i) => { inv.armor[i] = { k, n: 1 }; });
    const stats = new PlayerStats();
    stats.recompute(inv);
    assert.deepEqual(stats.sets, [expectedSet]);
    const proc = activeSetProc(stats.sets);
    assert.ok(proc);
    assert.equal(proc.set, expectedSet);
    assert.equal(proc.kind, expectedKind);
    assert.equal(proc.tier, expectedTier);
  }
  assert.equal(activeSetProc([]), null);
  assert.equal(activeSetProc(null), null);
});

test('evalBastionShock scales monotonically across melee tiers and distinguishes hurt vs Beat-3 finisher', () => {
  const defs: SetProcDef[] = TIER_KEYS.map((k) => setProcFor(`${k}_melee`)!);
  assert.equal(defs.length, 8);

  let prevHurt = evalBastionShock(defs[0], 30, 15, 'hurt');
  let prevFin = evalBastionShock(defs[0], 30, 15, 'finisher');
  assert.ok(prevFin.dmg > prevHurt.dmg, 'Beat-3 finisher shockwave should hit harder than retaliatory hurt proc');
  assert.ok(prevFin.cd < prevHurt.cd, 'Beat-3 finisher shockwave should have a shorter cooldown than hurt proc');
  assert.ok(prevHurt.fortifySec > prevFin.fortifySec, 'retaliatory hurt proc should grant longer fortify');

  for (let i = 1; i < defs.length; i++) {
    const hurt = evalBastionShock(defs[i], 30, 15, 'hurt');
    const fin = evalBastionShock(defs[i], 30, 15, 'finisher');
    assert.ok(defs[i].tier > defs[i - 1].tier);
    assert.ok(hurt.radius > prevHurt.radius, `radius must scale at ${defs[i].set}`);
    assert.ok(hurt.dmg > prevHurt.dmg, `hurt dmg must scale at ${defs[i].set}`);
    assert.ok(hurt.knock > prevHurt.knock, `knock must scale at ${defs[i].set}`);
    assert.ok(hurt.fortifySec > prevHurt.fortifySec, `fortifySec must scale at ${defs[i].set}`);
    assert.ok(hurt.cd < prevHurt.cd, `hurt cd must decrease at ${defs[i].set}`);
    assert.ok(fin.dmg > prevFin.dmg && fin.radius > prevFin.radius && fin.cd < prevFin.cd);
    prevHurt = hurt;
    prevFin = fin;
  }

  // Wrong archetype returns zeroed shockwave safely
  const wrong = evalBastionShock(setProcFor('iron_magic')!, 30, 15, 'hurt');
  assert.deepEqual(wrong, { radius: 0, dmg: 0, knock: 0, fortifySec: 0, cd: 0 });
});

test('evalGaleSurge triggers deterministically on crits or cadence hits and scales monotonically from hide to eclipse', () => {
  const rangedKeys = ['hide', ...TIER_KEYS.map((k) => `${k}_ranged`)];
  const defs = rangedKeys.map((k) => setProcFor(k)!);
  assert.equal(defs.length, 9);

  // Early/mid tier cadence: every 3rd hit (or any crit)
  const iron = setProcFor('iron_ranged')!;
  assert.equal(evalGaleSurge(iron, false, 0).trigger, false);
  assert.equal(evalGaleSurge(iron, false, 1).trigger, false);
  assert.equal(evalGaleSurge(iron, false, 2).trigger, false);
  assert.equal(evalGaleSurge(iron, false, 3).trigger, true);
  assert.equal(evalGaleSurge(iron, false, 4).trigger, false);
  assert.equal(evalGaleSurge(iron, false, 6).trigger, true);
  assert.equal(evalGaleSurge(iron, true, 1).trigger, true);
  assert.equal(evalGaleSurge(iron, true, 1).twinVolley, false);

  // Apex tier cadence: every 2nd hit + twinVolley enabled
  const eclipse = setProcFor('eclipse_ranged')!;
  assert.equal(evalGaleSurge(eclipse, false, 1).trigger, false);
  assert.equal(evalGaleSurge(eclipse, false, 2).trigger, true);
  assert.equal(evalGaleSurge(eclipse, true, 1).twinVolley, true);

  let prev = evalGaleSurge(defs[0], true, 1);
  for (let i = 1; i < defs.length; i++) {
    const cur = evalGaleSurge(defs[i], true, 1);
    assert.equal(cur.trigger, true);
    assert.ok(cur.buffSec > prev.buffSec, `buffSec must scale at ${defs[i].set}`);
    assert.ok(cur.bonusSpeed > prev.bonusSpeed, `bonusSpeed must scale at ${defs[i].set}`);
    assert.ok(cur.bonusCrit > prev.bonusCrit, `bonusCrit must scale at ${defs[i].set}`);
    assert.ok(cur.cd < prev.cd, `cd must decrease at ${defs[i].set}`);
    assert.ok(Number(cur.twinVolley) >= Number(prev.twinVolley), 'twinVolley must be monotonic with tier');
    prev = cur;
  }

  assert.equal(evalGaleSurge(setProcFor('iron_melee')!, true, 3).trigger, false);
});

test('evalAstralSiphon fires deterministically on cast cadence and scales monotonically across magic tiers', () => {
  const defs = TIER_KEYS.map((k) => setProcFor(`${k}_magic`)!);
  assert.equal(defs.length, 8);

  // Early tier: every 3rd cast
  const iron = defs[0];
  assert.equal(evalAstralSiphon(iron, 25, 0).trigger, false);
  assert.equal(evalAstralSiphon(iron, 25, 1).trigger, false);
  assert.equal(evalAstralSiphon(iron, 25, 2).trigger, false);
  assert.equal(evalAstralSiphon(iron, 25, 3).trigger, true);
  assert.equal(evalAstralSiphon(iron, 25, 4).trigger, false);
  assert.equal(evalAstralSiphon(iron, 25, 6).trigger, true);

  // High tier (aether/prism/eclipse, tier >= 7): every 2nd cast
  const prism = setProcFor('prism_magic')!;
  assert.equal(evalAstralSiphon(prism, 25, 1).trigger, false);
  assert.equal(evalAstralSiphon(prism, 25, 2).trigger, true);
  assert.equal(evalAstralSiphon(prism, 25, 3).trigger, false);
  assert.equal(evalAstralSiphon(prism, 25, 4).trigger, true);

  // Cast 6 triggers both every-2 and every-3 cadences cleanly for cross-tier comparison
  let prev = evalAstralSiphon(defs[0], 30, 6);
  assert.equal(prev.trigger, true);
  for (let i = 1; i < defs.length; i++) {
    const cur = evalAstralSiphon(defs[i], 30, 6);
    assert.equal(cur.trigger, true);
    assert.ok(cur.armRestore > prev.armRestore, `armRestore must scale at ${defs[i].set}`);
    assert.ok(cur.seekDmg > prev.seekDmg, `seekDmg must scale at ${defs[i].set}`);
    assert.ok(cur.seekBoltSpeed > prev.seekBoltSpeed, `seekBoltSpeed must scale at ${defs[i].set}`);
    assert.ok(cur.range > prev.range, `range must scale at ${defs[i].set}`);
    assert.ok(cur.cd < prev.cd, `cd must decrease at ${defs[i].set}`);
    prev = cur;
  }

  assert.equal(evalAstralSiphon(setProcFor('iron_summon')!, 30, 6).trigger, false);
});

test('evalPackBlitz requires active minions and scales monotonically across summon tiers and pack size', () => {
  const defs = TIER_KEYS.map((k) => setProcFor(`${k}_summon`)!);
  assert.equal(defs.length, 8);

  // Zero or negative minions never trigger a blitz
  assert.equal(evalPackBlitz(defs[0], 0).trigger, false);
  assert.equal(evalPackBlitz(defs[0], -2).trigger, false);

  let prev = evalPackBlitz(defs[0], 2);
  assert.equal(prev.trigger, true);
  for (let i = 1; i < defs.length; i++) {
    const cur = evalPackBlitz(defs[i], 2);
    assert.equal(cur.trigger, true);
    assert.ok(cur.blitzSec > prev.blitzSec, `blitzSec must scale at ${defs[i].set}`);
    assert.ok(cur.minionDmgMult > prev.minionDmgMult, `minionDmgMult must scale at ${defs[i].set}`);
    assert.ok(cur.speedMult > prev.speedMult, `speedMult must scale at ${defs[i].set}`);
    assert.ok(cur.healHp > prev.healHp, `healHp must scale at ${defs[i].set}`);
    assert.ok(cur.cd < prev.cd, `cd must decrease at ${defs[i].set}`);
    prev = cur;
  }

  // Pack-size synergy scales up to 6 minions and caps cleanly
  const pack1 = evalPackBlitz(defs[4], 1);
  const pack3 = evalPackBlitz(defs[4], 3);
  const pack6 = evalPackBlitz(defs[4], 6);
  const pack12 = evalPackBlitz(defs[4], 12);
  assert.ok(pack3.blitzSec > pack1.blitzSec && pack3.minionDmgMult > pack1.minionDmgMult && pack3.healHp > pack1.healHp);
  assert.ok(pack6.blitzSec > pack3.blitzSec && pack6.minionDmgMult > pack3.minionDmgMult && pack6.healHp > pack3.healHp);
  assert.deepEqual(pack12, pack6, 'pack synergy should cap cleanly at 6 active minions');

  assert.equal(evalPackBlitz(setProcFor('iron_ranged')!, 3).trigger, false);
});

test('all four set proc evaluators are 100% deterministic across repeated invocations', () => {
  const m = setProcFor('aether_melee')!;
  const r = setProcFor('aether_ranged')!;
  const g = setProcFor('aether_magic')!;
  const s = setProcFor('aether_summon')!;

  for (let i = 0; i < 5; i++) {
    assert.deepEqual(evalBastionShock(m, 42, 24, 'finisher'), evalBastionShock(m, 42, 24, 'finisher'));
    assert.deepEqual(evalGaleSurge(r, false, 3), evalGaleSurge(r, false, 3));
    assert.deepEqual(evalAstralSiphon(g, 42, 4), evalAstralSiphon(g, 42, 4));
    assert.deepEqual(evalPackBlitz(s, 3), evalPackBlitz(s, 3));
  }

  // Verify every STYLES entry has complete coverage across all TIERS >= 2
  for (const st of STYLES) {
    for (const tk of TIER_KEYS) {
      assert.ok(setProcFor(`${tk}_${st}`), `missing generated set proc for ${tk}_${st}`);
    }
  }
});

test('HERO_ARMOR_SET_KEYS registers all four weapon-agnostic hero playstyle sets with expected tiers and kinds', () => {
  assert.deepEqual(HERO_ARMOR_SET_KEYS, ['skydancer', 'duelist', 'stormcaller', 'crucible']);

  const expected: Record<(typeof HERO_ARMOR_SET_KEYS)[number], { kind: SetProcKind; tier: number }> = {
    skydancer: { kind: 'skydancer_air', tier: 6 },
    stormcaller: { kind: 'stormcaller_zap', tier: 7 },
    duelist: { kind: 'duelist_blink', tier: 8 },
    crucible: { kind: 'crucible_nova', tier: 9 },
  };

  for (const key of HERO_ARMOR_SET_KEYS) {
    const def = setProcFor(key);
    assert.ok(def, `hero armor set '${key}' must resolve in setProcFor`);
    assert.equal(def.set, key);
    assert.equal(def.kind, expected[key].kind);
    assert.equal(def.tier, expected[key].tier);
    assert.equal(def.hero, true);
    assert.ok(def.cd > 0, `hero armor set '${key}' must have positive cooldown`);
    assert.equal(activeSetProc([key]), def);
  }

  // Tier precedence across mixed classic + hero sets
  assert.equal(activeSetProc(['hide', 'skydancer'])?.set, 'skydancer');
  assert.equal(activeSetProc(['skydancer', 'stormcaller', 'duelist', 'crucible'])?.set, 'crucible');

  // Registry contains all 34 classic sets + 4 hero sets = 38 total, covering all 8 proc kinds
  const all = allSetProcs();
  assert.equal(all.length, 38);
  const allKinds = new Set(all.map((d) => d.kind));
  assert.deepEqual([...allKinds].sort(), [
    'astral_siphon',
    'bastion_shock',
    'crucible_nova',
    'duelist_blink',
    'gale_surge',
    'pack_blitz',
    'skydancer_air',
    'stormcaller_zap',
  ]);
});

test('evalSkydancerAir boosts airborne & gliding all-weapon damage/crit and refills wing fuel on kill', () => {
  const grounded = evalSkydancerAir(false, false);
  const airborne = evalSkydancerAir(true, false);
  const gliding = evalSkydancerAir(true, true);
  const glidingOnly = evalSkydancerAir(false, true);

  assert.deepEqual(grounded, { dmgMul: 1, critAdd: 0, wingRefillOnKill: 2.5 });
  assert.deepEqual(airborne, { dmgMul: 1.28, critAdd: 0.1, wingRefillOnKill: 2.5 });
  assert.deepEqual(gliding, { dmgMul: 1.38, critAdd: 0.15, wingRefillOnKill: 2.5 });
  assert.deepEqual(glidingOnly, gliding);

  assert.ok(gliding.dmgMul > airborne.dmgMul && airborne.dmgMul > grounded.dmgMul);
  assert.ok(gliding.critAdd > airborne.critAdd && airborne.critAdd > grounded.critAdd);
});

test('evalDuelistBlink emits crimson phantom slash wave with +18 Resonance Ult charge and scales with baseDmg', () => {
  const zero = evalDuelistBlink(0);
  const neg = evalDuelistBlink(-25);
  const nan = evalDuelistBlink(Number.NaN);
  assert.deepEqual(neg, zero);
  assert.deepEqual(nan, zero);
  assert.ok(zero.waveDmg >= 1);
  assert.equal(zero.radius, 6.5);
  assert.equal(zero.resBonus, 18);
  assert.ok(zero.cd > 0);
  assert.equal(zero.color, 0xe84aff);

  const low = evalDuelistBlink(20);
  const mid = evalDuelistBlink(50);
  const high = evalDuelistBlink(90);
  assert.ok(high.waveDmg > mid.waveDmg && mid.waveDmg > low.waveDmg && low.waveDmg > zero.waveDmg);
  assert.equal(mid.radius, 6.5);
  assert.equal(mid.resBonus, 18);
  assert.equal(mid.color, 0xe84aff);
});

test('evalStormcallerZap chains across 3 hostiles within 9 blocks every 1.6s and scales monotonically with level', () => {
  const lvl1 = evalStormcallerZap(1);
  assert.deepEqual(evalStormcallerZap(0), lvl1);
  assert.deepEqual(evalStormcallerZap(-5), lvl1);
  assert.deepEqual(evalStormcallerZap(Number.NaN), lvl1);

  assert.equal(lvl1.radius, 9);
  assert.equal(lvl1.jumps, 3);
  assert.equal(lvl1.interval, 1.6);
  assert.equal(lvl1.color, 0x68c4ff);
  assert.ok(lvl1.dmg > 0);

  let prev = lvl1;
  for (const lvl of [2, 5, 10, 20, 30]) {
    const cur = evalStormcallerZap(lvl);
    assert.ok(cur.dmg > prev.dmg, `stormcaller dmg must scale at level ${lvl}`);
    assert.equal(cur.radius, 9);
    assert.equal(cur.jumps, 3);
    assert.equal(cur.interval, 1.6);
    assert.equal(cur.color, 0x68c4ff);
    prev = cur;
  }
});

test('evalCrucibleNova erupts 6.5-block blazing nova healing +8 HP and scaling with maxHp and def', () => {
  const base = evalCrucibleNova(0, 0);
  assert.deepEqual(evalCrucibleNova(-100, -20), base);
  assert.deepEqual(evalCrucibleNova(Number.NaN, Number.NaN), base);
  assert.equal(base.radius, 6.5);
  assert.equal(base.heal, 8);
  assert.ok(base.burnSec > 0 && base.knock > 0 && base.cd > 0 && base.dmg > 0);
  assert.equal(base.color, 0xff9a38);

  const hpScale = evalCrucibleNova(200, 0);
  const defScale = evalCrucibleNova(200, 35);
  const apex = evalCrucibleNova(320, 60);
  assert.ok(hpScale.dmg > base.dmg, 'crucible nova dmg must scale with maxHp');
  assert.ok(defScale.dmg > hpScale.dmg, 'crucible nova dmg must scale with def');
  assert.ok(apex.dmg > defScale.dmg, 'crucible nova dmg must scale at endgame stats');
  assert.equal(apex.radius, 6.5);
  assert.equal(apex.heal, 8);
  assert.equal(apex.color, 0xff9a38);
});

test('all four hero set proc evaluators are 100% deterministic across repeated invocations', () => {
  for (let i = 0; i < 5; i++) {
    assert.deepEqual(evalSkydancerAir(true, true), evalSkydancerAir(true, true));
    assert.deepEqual(evalDuelistBlink(64), evalDuelistBlink(64));
    assert.deepEqual(evalStormcallerZap(18), evalStormcallerZap(18));
    assert.deepEqual(evalCrucibleNova(260, 48), evalCrucibleNova(260, 48));
  }
});
