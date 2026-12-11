// Wave M1: 6 Endgame Boss-Prep Combat Flasks & Pre-Boss Alchemy test suite.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B } from '../../src/data/blocks';
import { ITEMS } from '../../src/data/items';
import { LOOT } from '../../src/data/loot';
import { RECIPES } from '../../src/data/recipes';
import { validateData } from '../../src/dev/validate';
import { MV_PARRY, type S2C } from '../../src/net/protocol';
import { encodeMove } from '../../src/net/snapshot';
import { attack, consume, onItem } from '../../src/sim/actions';
import { castActiveSkill, getSkillState, learnActiveSkill, tickActiveSkills } from '../../src/sim/activeSkills';
import { cheat } from '../../src/sim/cheats';
import type { ChunkSource } from '../../src/sim/chunksource';
import type { Fx, Scope, Sink } from '../../src/sim/fx';
import { triggerHeavyArt } from '../../src/sim/heavyArts';
import { handleMove } from '../../src/sim/movement';
import { hurtPlayer, type SimPlayer } from '../../src/sim/player';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import { BUFFS } from '../../src/sim/stats';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { concertoOf, gainConcerto } from '../../src/sim/synergy';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';

const FLASK_KEYS = [
  'flask_resonance',
  'flask_gale',
  'flask_aegis',
  'flask_crit',
  'flask_starlight',
  'flask_voidward',
] as const;

const GROUND = 64;
const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };

class Flat implements RealmStore {
  onChange: RealmStore['onChange'] = null;
  cells = new Map<string, number>();
  ents = new Map<string, BlockEnt>();
  getBlock(x: number, y: number, z: number): number {
    return this.cells.get(`${x},${y},${z}`) ?? (y >= 0 && y < GROUND ? B.stone : 0);
  }
  ready(): boolean { return true; }
  topY(): number { return GROUND - 1; }
  biomeAt(): number { return 0; }
  setBlock(x: number, y: number, z: number, id: number): boolean {
    this.cells.set(`${x},${y},${z}`, id);
    return true;
  }
  getEnt(x: number, y: number, z: number): BlockEnt | null {
    return this.ents.get(`${x},${y},${z}`) ?? null;
  }
  setEnt(x: number, y: number, z: number, kind: string, data: unknown): BlockEnt {
    const e = { x, y, z, kind, data };
    this.ents.set(`${x},${y},${z}`, e);
    return e;
  }
  removeEnt(x: number, y: number, z: number): void { this.ents.delete(`${x},${y},${z}`); }
  sky(): number { return 15; }
  block(): number { return 0; }
  chunkEnts(): null { return null; }
  areaReady(): boolean { return true; }
  touch(): void {}
}

const worldRecord = (): WorldRecord => ({
  format: 2,
  id: 'flasks',
  name: 'FlaskTest',
  seed: 101,
  seedText: '101',
  created: 0,
  played: 0,
  owner: 'local',
  palettes: [],
  names: {},
  state: {
    clock: 0.25,
    tick: 120,
    rnd: 98765,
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

interface Rig {
  sim: Sim;
  p: SimPlayer;
  ev: [Scope, Fx][];
  sent: [number, S2C][];
}

function rig(): Rig {
  const store = new Flat();
  const ev: [Scope, Fx][] = [];
  const sent: [number, S2C][] = [];
  const sink: Sink = {
    emit: (to, e) => { ev.push([to, e]); },
    send: (slot, m) => { sent.push([slot, m]); },
    broadcast: () => {},
  };
  const sim = new Sim(
    worldRecord(),
    { cheats: true, maxPlayers: 4, solo: true, manual: true },
    {
      sink,
      chunks: NO_SOURCE,
      edits: new EditMaps(new MemStorage(), []),
      store: () => store,
      log: () => {},
      requestSave: () => {},
    },
  );
  const p = sim.join('local', 'Alchemist', null, true);
  p.loading = false;
  p.clientReady = true;
  p.arriving = -1;
  p.grounded = true;
  p.body.teleport(0.5, GROUND, 0.5);
  p.body.onGround = true;
  p.riseY = GROUND;
  p.riseTick = sim.tick;
  p.useCredit = 5;
  p.actCredit = 5;
  p.stats.recompute(p.inv);
  return { sim, p, ev, sent };
}

test('all 6 flasks exist in ITEMS, BUFFS, RECIPES (<= 9 cells), and LOOT, and validateData() passes', () => {
  for (const key of FLASK_KEYS) {
    const def = ITEMS.get(key);
    assert.ok(def, `ITEMS missing ${key}`);
    assert.ok(def.rarity >= 3 && def.rarity <= 5, `${key} rarity should be 3..5`);
    assert.ok(def.stack >= 10, `${key} should be stackable`);
    assert.equal(def.icon?.t, 'flask', `${key} should use flask icon`);
    assert.deepEqual(def.buff, [key, 180], `${key} should apply 180s timed buff`);
    assert.ok(def.desc && def.desc.length > 10 && def.desc.length <= 120, `${key} desc invalid`);
    assert.ok(BUFFS[key], `BUFFS missing ${key}`);

    const rec = RECIPES.find((r) => r.out === key);
    assert.ok(rec, `RECIPES missing ${key}`);
    assert.ok(rec.in, `${key} recipe should be shapeless`);
    const cells = rec.in.reduce((sum, [, n]) => sum + n, 0);
    assert.ok(cells > 0 && cells <= 9, `${key} recipe cells ${cells} must be <= 9`);
  }

  const looted = new Set<string>();
  for (const tbl of Object.values(LOOT)) {
    for (const [k] of tbl.entries) if ((FLASK_KEYS as readonly string[]).includes(k)) looted.add(k);
  }
  for (const key of FLASK_KEYS) {
    assert.ok(looted.has(key), `${key} should appear in chest loot tables`);
  }

  const faults = validateData();
  const flaskFaults = faults.filter((line) => FLASK_KEYS.some((k) => line.includes(k)));
  assert.deepEqual(flaskFaults, [], `validateData() returned flask faults: ${flaskFaults.join('; ')}`);
});

test('/kit flasks grants a stack of all 6 flasks', () => {
  const { sim, p } = rig();
  cheat(sim, p, 'kit flasks');
  for (const key of FLASK_KEYS) {
    assert.equal(p.inv.count(key), 20, `expected 20 of ${key} from /kit flasks`);
  }
});

test('drinking applies distinct timed buffs, stacks different flasks, refreshes duration, and expires cleanly', () => {
  const { sim, p } = rig();
  p.inv.slots[0] = { k: 'flask_aegis', n: 3 };
  p.inv.slots[1] = { k: 'flask_crit', n: 2 };
  p.inv.touch();

  // Drink Aegis Ironflask via onItem (right-click/use path)
  const r1 = onItem(sim, p, { t: 'item', seq: 1, slot: 0 });
  assert.equal(r1, 2);
  assert.equal(p.inv.slots[0]?.n, 2);
  assert.equal(p.stats.buffs.get('flask_aegis'), 180);
  assert.equal(p.stats.d.def, 14);

  // Advance 50 seconds
  p.stats.tick(50, p.inv, false);
  assert.ok(Math.abs((p.stats.buffs.get('flask_aegis') ?? 0) - 130) < 1e-6);

  // Drink Crit-Edge Elixir -> both buffs stack simultaneously
  const r2 = onItem(sim, p, { t: 'item', seq: 2, slot: 1 });
  assert.equal(r2, 2);
  assert.equal(p.stats.buffs.has('flask_aegis'), true);
  assert.equal(p.stats.buffs.has('flask_crit'), true);
  assert.equal(p.stats.d.def, 14);
  assert.ok(p.stats.d.crit >= 0.179); // 0.04 base + 0.14 flask_crit

  // Re-drink Aegis Ironflask -> refreshes timer back to 180s while keeping Crit-Edge intact
  const r3 = onItem(sim, p, { t: 'item', seq: 3, slot: 0 });
  assert.equal(r3, 2);
  assert.equal(p.inv.slots[0]?.n, 1);
  assert.equal(p.stats.buffs.get('flask_aegis'), 180);
  assert.equal(p.stats.buffs.get('flask_crit'), 180);

  // Expire both after 181s -> bonuses revert cleanly
  p.stats.tick(181, p.inv, false);
  assert.equal(p.stats.buffs.has('flask_aegis'), false);
  assert.equal(p.stats.buffs.has('flask_crit'), false);
  assert.equal(p.stats.d.def, 0);
  assert.equal(p.stats.flasks.critDmgMul, 1);
});

test('flask_resonance boosts Resonance & Concerto gain (+30%) and Active Skill / Heavy Art damage (+12%)', () => {
  // Compare Concerto & Resonance gain with and without flask_resonance
  const base = rig();
  const buffed = rig();
  buffed.p.inv.slots[5] = { k: 'flask_resonance', n: 1 };
  assert.equal(consume(buffed.sim, buffed.p, 5), 2);

  // Concerto gain (+30%)
  gainConcerto(base.sim, base.p, 20);
  gainConcerto(buffed.sim, buffed.p, 20);
  assert.equal(concertoOf(base.p), 20);
  assert.ok(Math.abs(concertoOf(buffed.p) - 26) < 1e-6);

  // Melee hit Resonance gain (+30%)
  base.p.inv.slots[0] = { k: 'iron_sword', n: 1 };
  buffed.p.inv.slots[0] = { k: 'iron_sword', n: 1 };
  base.p.inv.sel = 0;
  buffed.p.inv.sel = 0;
  const mBase = base.sim.realms[0].mobs.spawn('gloomshade', 2.0, GROUND, 0.5)!;
  const mBuff = buffed.sim.realms[0].mobs.spawn('gloomshade', 2.0, GROUND, 0.5)!;
  mBase.hp = mBase.maxHp = 500;
  mBuff.hp = mBuff.maxHp = 500;
  assert.equal(attack(base.sim, base.p, mBase.id, 1, 0), true);
  assert.equal(attack(buffed.sim, buffed.p, mBuff.id, 1, 0), true);
  assert.ok(Math.abs(buffed.p.resCharge / base.p.resCharge - 1.3) < 1e-6);

  // Heavy Art damage (+12%) & Resonance gain (+30%)
  const hbBase = rig();
  const hbBuff = rig();
  hbBase.p.inv.slots[0] = { k: 'ashen_katana', n: 1 };
  hbBuff.p.inv.slots[0] = { k: 'ashen_katana', n: 1 };
  hbBuff.p.inv.slots[1] = { k: 'flask_resonance', n: 1 };
  consume(hbBuff.sim, hbBuff.p, 1);
  hbBase.p.stats.mana = 100;
  hbBuff.p.stats.mana = 100;
  const hmBase = hbBase.sim.realms[0].mobs.spawn('gloomshade', 0.5, GROUND, 3.5)!;
  const hmBuff = hbBuff.sim.realms[0].mobs.spawn('gloomshade', 0.5, GROUND, 3.5)!;
  hmBase.hp = hmBase.maxHp = 500;
  hmBuff.hp = hmBuff.maxHp = 500;
  assert.equal(triggerHeavyArt(hbBase.sim, hbBase.p, 0, 0, 1).ok, true);
  assert.equal(triggerHeavyArt(hbBuff.sim, hbBuff.p, 0, 0, 1).ok, true);
  const dmgBase = 500 - hmBase.hp;
  const dmgBuff = 500 - hmBuff.hp;
  assert.ok(dmgBuff > dmgBase, `expected boosted Heavy Art dmg (${dmgBuff}) > base (${dmgBase})`);
  assert.ok(Math.abs(hbBuff.p.resCharge / hbBase.p.resCharge - 1.3) < 1e-6);

  // Active Skill damage (+12%)
  const skBase = rig();
  const skBuff = rig();
  learnActiveSkill(skBase.sim, skBase.p, 'scroll_root_snare');
  learnActiveSkill(skBuff.sim, skBuff.p, 'scroll_root_snare');
  skBuff.p.inv.slots[1] = { k: 'flask_resonance', n: 1 };
  consume(skBuff.sim, skBuff.p, 1);
  skBase.p.stats.mana = 100;
  skBuff.p.stats.mana = 100;
  const smBase = skBase.sim.realms[0].mobs.spawn('gloomshade', 2.5, GROUND, 0.5)!;
  const smBuff = skBuff.sim.realms[0].mobs.spawn('gloomshade', 2.5, GROUND, 0.5)!;
  smBase.hp = smBase.maxHp = 500;
  smBuff.hp = smBuff.maxHp = 500;
  assert.equal(castActiveSkill(skBase.sim, skBase.p, 1, 0, 0).ok, true);
  assert.equal(castActiveSkill(skBuff.sim, skBuff.p, 1, 0, 0).ok, true);
  assert.ok(500 - smBuff.hp > 500 - smBase.hp, 'Active Skill should deal more damage with flask_resonance');
});

test('flask_gale boosts wing glide/lift (+22%), dash recharge (-25% cd), and airborne damage (+18%)', () => {
  const { sim, p } = rig();
  p.inv.acc[0] = { k: 'stormplume_wings', n: 1 };
  p.inv.acc[1] = { k: 'grit_sash', n: 1 };
  p.inv.touch();
  p.stats.recompute(p.inv);

  const baseWing = { ...p.stats.wing! };
  const baseDashCd = p.stats.dash!.cd;

  p.inv.slots[2] = { k: 'flask_gale', n: 1 };
  assert.equal(consume(sim, p, 2), 2);

  assert.ok(Math.abs(p.stats.wing!.horizMul / baseWing.horizMul - 1.22) < 0.01);
  assert.ok(Math.abs(p.stats.wing!.ascent / baseWing.ascent - 1.22) < 0.01);
  assert.ok(Math.abs(p.stats.wing!.maxVy / baseWing.maxVy - 1.22) < 0.01);
  assert.ok(Math.abs(p.stats.wing!.glideVy - baseWing.glideVy / 1.22) < 0.01);
  assert.ok(Math.abs(p.stats.dash!.cd / baseDashCd - 0.75) < 0.01);

  // Airborne melee damage (+18%) with deterministic RNG
  const gBase = rig();
  const gBuff = rig();
  gBase.p.inv.slots[0] = { k: 'cinder_sword', n: 1 };
  gBuff.p.inv.slots[0] = { k: 'cinder_sword', n: 1 };
  gBuff.p.inv.slots[1] = { k: 'flask_gale', n: 1 };
  consume(gBuff.sim, gBuff.p, 1);
  gBase.p.grounded = false;
  gBuff.p.grounded = false;
  gBase.p.stats.d.crit = 0;
  gBuff.p.stats.d.crit = 0;
  const mb = gBase.sim.realms[0].mobs.spawn('gloomshade', 2.0, GROUND, 0.5)!;
  const mf = gBuff.sim.realms[0].mobs.spawn('gloomshade', 2.0, GROUND, 0.5)!;
  mb.hp = mb.maxHp = 500;
  mf.hp = mf.maxHp = 500;
  attack(gBase.sim, gBase.p, mb.id, 1, 0);
  attack(gBuff.sim, gBuff.p, mf.id, 1, 0);
  const dBase = 500 - mb.hp;
  const dBuff = 500 - mf.hp;
  assert.ok(dBuff > dBase, `expected airborne dmg with flask_gale (${dBuff}) > base (${dBase})`);
});

test('flask_aegis grants +14 Armor, general damage reduction, wider parry guard window, and stronger parry counter', () => {
  const base = rig();
  const buffed = rig();
  buffed.p.inv.slots[0] = { k: 'flask_aegis', n: 1 };
  assert.equal(consume(buffed.sim, buffed.p, 0), 2);
  assert.equal(buffed.p.stats.d.def, 14);

  // Incoming damage reduced by armor + DR
  const tookBase = hurtPlayer(base.sim, base.p, 40, 2, 0.5, 'test', null, 0, 'edge');
  const tookBuff = hurtPlayer(buffed.sim, buffed.p, 40, 2, 0.5, 'test', null, 0, 'edge');
  assert.ok(tookBuff < tookBase, `expected Aegis damage (${tookBuff}) < base (${tookBase})`);
  // 40 * 0.88 - 14 * 0.5 = 35.2 - 7 = 28.2 -> 28
  assert.equal(tookBuff, 28);

  // Wider parry window via MV_PARRY
  const pb = rig();
  const pf = rig();
  pf.p.inv.slots[0] = { k: 'flask_aegis', n: 1 };
  consume(pf.sim, pf.p, 0);
  const mvB = encodeMove({ seq: 1, tp: pb.p.tp, x: pb.p.body.x, y: pb.p.body.y, z: pb.p.body.z, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, flags: MV_PARRY });
  const mvF = encodeMove({ seq: 1, tp: pf.p.tp, x: pf.p.body.x, y: pf.p.body.y, z: pf.p.body.z, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, flags: MV_PARRY });
  assert.equal(handleMove(pb.sim, pb.p, mvB), 'ok');
  assert.equal(handleMove(pf.sim, pf.p, mvF), 'ok');
  assert.equal(pf.p.parryTick - pb.p.parryTick, 8);

  // Stronger parry counter-damage against attacker
  const foeB = pb.sim.realms[0].mobs.spawn('gloomshade', 2.0, GROUND, 0.5)!;
  const foeF = pf.sim.realms[0].mobs.spawn('gloomshade', 2.0, GROUND, 0.5)!;
  foeB.hp = foeB.maxHp = 500;
  foeF.hp = foeF.maxHp = 500;
  assert.equal(hurtPlayer(pb.sim, pb.p, 40, foeB.x, foeB.z, foeB.def.name, foeB, 6, 'edge'), 0);
  assert.equal(hurtPlayer(pf.sim, pf.p, 40, foeF.x, foeF.z, foeF.def.name, foeF, 6, 'edge'), 0);
  assert.ok(500 - foeF.hp > 500 - foeB.hp, 'Aegis Ironflask should deal stronger parry counter-damage');
});

test('flask_crit grants +14% Crit Chance and +25% Crit Damage', () => {
  const base = rig();
  const buffed = rig();
  base.p.inv.slots[0] = { k: 'cinder_sword', n: 1 };
  buffed.p.inv.slots[0] = { k: 'cinder_sword', n: 1 };
  buffed.p.inv.slots[1] = { k: 'flask_crit', n: 1 };
  const critBefore = buffed.p.stats.d.crit;
  assert.equal(consume(buffed.sim, buffed.p, 1), 2);
  assert.ok(Math.abs(buffed.p.stats.d.crit - (critBefore + 0.14)) < 1e-6);
  assert.equal(buffed.p.stats.flasks.critDmgMul, 1.25);

  // Force 100% crit on both to compare critical hit damage directly
  base.p.stats.d.crit = 1.0;
  buffed.p.stats.d.crit = 1.0;
  const mBase = base.sim.realms[0].mobs.spawn('gloomshade', 2.0, GROUND, 0.5)!;
  const mBuff = buffed.sim.realms[0].mobs.spawn('gloomshade', 2.0, GROUND, 0.5)!;
  mBase.hp = mBase.maxHp = 500;
  mBuff.hp = mBuff.maxHp = 500;
  attack(base.sim, base.p, mBase.id, 1, 0);
  attack(buffed.sim, buffed.p, mBuff.id, 1, 0);
  const dBase = 500 - mBase.hp;
  const dBuff = 500 - mBuff.hp;
  assert.ok(dBuff > dBase * 1.15, `expected crit damage with flask_crit (${dBuff}) to be ~1.25x base (${dBase})`);
});

test('flask_starlight grants +35% Active Skill cooldown recovery and stamina/Arm regeneration', () => {
  const base = rig();
  const buffed = rig();
  learnActiveSkill(base.sim, base.p, 'scroll_root_snare');
  learnActiveSkill(buffed.sim, buffed.p, 'scroll_root_snare');
  buffed.p.inv.slots[1] = { k: 'flask_starlight', n: 1 };
  assert.equal(consume(buffed.sim, buffed.p, 1), 2);

  base.p.stats.mana = 100;
  buffed.p.stats.mana = 100;
  assert.equal(castActiveSkill(base.sim, base.p, 1, 0, 0).ok, true);
  assert.equal(castActiveSkill(buffed.sim, buffed.p, 1, 0, 0).ok, true);
  const initialCd = getSkillState(base.p).cd;
  assert.ok(initialCd > 4);

  tickActiveSkills(base.sim, 2.0);
  tickActiveSkills(buffed.sim, 2.0);
  const baseRem = getSkillState(base.p).cd;
  const buffRem = getSkillState(buffed.p).cd;
  assert.ok(Math.abs((initialCd - baseRem) - 2.0) < 1e-6);
  assert.ok(Math.abs((initialCd - buffRem) - 2.7) < 1e-6); // 2.0 * 1.35

  // Stamina/Arm regen & exhaustion drain
  base.p.stats.mana = 0;
  buffed.p.stats.mana = 0;
  base.p.stats.exhaustion = 0;
  buffed.p.stats.exhaustion = 0;
  base.p.stats.tick(2.0, base.p.inv, true);
  buffed.p.stats.tick(2.0, buffed.p.inv, true);
  assert.ok(buffed.p.stats.mana > base.p.stats.mana * 1.35, 'Starlight Flask should strongly boost Arm/stamina regen');
  assert.ok(buffed.p.stats.exhaustion < base.p.stats.exhaustion, 'Starlight Flask should reduce sprint exhaustion');
});

test('flask_voidward grants +25 Max HP and +25% Boss/Void/Rift damage mitigation (stacking with Aegis)', () => {
  const base = rig();
  const ward = rig();
  ward.p.inv.slots[0] = { k: 'flask_voidward', n: 2 };
  const hpBefore = ward.p.stats.maxHp;
  assert.equal(consume(ward.sim, ward.p, 0), 2);
  assert.equal(ward.p.stats.maxHp, hpBefore + 25);
  assert.equal(ward.p.stats.hp, hpBefore + 25);

  // Re-drinking while damaged does not act as a free heal exploit
  ward.p.stats.hp = 60;
  assert.equal(consume(ward.sim, ward.p, 0), 2);
  assert.equal(ward.p.stats.hp, 60);
  assert.equal(ward.p.stats.buffs.get('flask_voidward'), 180);

  // Boss melee blow: mitigated by 25%
  base.p.stats.hp = base.p.stats.maxHp;
  ward.p.stats.hp = ward.p.stats.maxHp;
  const bossBase = base.sim.realms[0].mobs.spawn('b_colossus', 3, GROUND, 0.5)!;
  const bossWard = ward.sim.realms[0].mobs.spawn('b_colossus', 3, GROUND, 0.5)!;
  const bossDmgBase = hurtPlayer(base.sim, base.p, 40, bossBase.x, bossBase.z, bossBase.def.name, bossBase, 0, 'edge');
  const bossDmgWard = hurtPlayer(ward.sim, ward.p, 40, bossWard.x, bossWard.z, bossWard.def.name, bossWard, 0, 'edge');
  assert.equal(bossDmgBase, 40);
  assert.equal(bossDmgWard, 30); // 40 * 0.75

  // Rift / Void mob blow: mitigated by 25%
  base.p.stats.hurtT = 0;
  ward.p.stats.hurtT = 0;
  base.p.stats.hp = base.p.stats.maxHp;
  ward.p.stats.hp = ward.p.stats.maxHp;
  const voidBase = base.sim.realms[0].mobs.spawn('moonspawn', 3, GROUND, 0.5)!;
  const voidWard = ward.sim.realms[0].mobs.spawn('moonspawn', 3, GROUND, 0.5)!;
  assert.equal(hurtPlayer(base.sim, base.p, 40, voidBase.x, voidBase.z, voidBase.def.name, voidBase, 0, 'edge'), 40);
  assert.equal(hurtPlayer(ward.sim, ward.p, 40, voidWard.x, voidWard.z, voidWard.def.name, voidWard, 0, 'edge'), 30);

  // Ordinary overworld non-boss mob edge blow: NOT mitigated by Void-Ward
  base.p.stats.hurtT = 0;
  ward.p.stats.hurtT = 0;
  base.p.stats.hp = base.p.stats.maxHp;
  ward.p.stats.hp = ward.p.stats.maxHp;
  const shadeBase = base.sim.realms[0].mobs.spawn('gloomshade', 3, GROUND, 0.5)!;
  const shadeWard = ward.sim.realms[0].mobs.spawn('gloomshade', 3, GROUND, 0.5)!;
  assert.equal(hurtPlayer(base.sim, base.p, 20, shadeBase.x, shadeBase.z, shadeBase.def.name, shadeBase, 0, 'edge'), 20);
  assert.equal(hurtPlayer(ward.sim, ward.p, 20, shadeWard.x, shadeWard.z, shadeWard.def.name, shadeWard, 0, 'edge'), 20);

  // Stacking Void-Ward + Aegis against a boss blow reduces damage even further
  ward.p.stats.hurtT = 0;
  ward.p.stats.hp = ward.p.stats.maxHp;
  ward.p.inv.slots[1] = { k: 'flask_aegis', n: 1 };
  assert.equal(consume(ward.sim, ward.p, 1), 2);
  const stackedDmg = hurtPlayer(ward.sim, ward.p, 40, bossWard.x, bossWard.z, bossWard.def.name, bossWard, 0, 'edge');
  // 40 * 0.88 * 0.75 - 14 * 0.5 = 26.4 - 7 = 19.4 -> 19
  assert.equal(stackedDmg, 19);
});
